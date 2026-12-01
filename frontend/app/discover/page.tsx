'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import ProductPublicView, { type PublicProduct } from '@/app/products/[id]/product-public-view';
import WorkOrderPublicView, { type PublicWorkOrder } from '@/app/work-order/view/work-order-public-view';
import { isWorkOrderItemBarcodeToken, workOrderItemBarcodeIsStart } from '@/lib/item-barcode-scan';
import { printItemBarcodes } from '@/lib/work-order-item-barcodes';
import { getPublicFetchApiBase } from '@/lib/api';
import { parsePublicApiJson } from '@/lib/public-scan-api';

/** Internal token: last 6 digits only (wand / numeric barcode). */
function sixDigitToken(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 6);
}

/** Work order barcode WR##### */
function isWorkOrderBarcode(trimmed: string): boolean {
  return /^WR\d{5}$/i.test(trimmed);
}

/** Item barcode: PR-12345 / PD-12345 or legacy IS-xxxxxxxx / ID-xxxxxxxx */
function isItemBarcode(trimmed: string): boolean {
  return isWorkOrderItemBarcodeToken(trimmed);
}

/** Long codes, vendor barcodes, or 8+ chars → unified product lookup API (debounced). */
function prefersManufacturerLookup(trimmed: string): boolean {
  if (trimmed.length < 6) return false;
  if (isWorkOrderBarcode(trimmed)) return false;
  if (isItemBarcode(trimmed)) return false;
  return /[a-zA-Z\u0600-\u06FF]/.test(trimmed) || trimmed.length >= 8;
}

// ─── Item scan result types ───────────────────────────────────────────────────

interface ItemScanSuccess {
  success: true
  scanType?: 'start' | 'done'
  message: string
  item_id: number
  item_name: string
  item_status: string
  invoice_number: string | null
  machine_slot_label: string | null
  slot_released?: string | null
  unlocked_next?: Array<{
    id: number
    item_name: string
    machine_slot_label: string | null
    barcode_start?: string | null
    barcode_done?: string | null
    invoice_number?: string | null
  }>
}

interface ItemScanFailure {
  success: false
  message: string
  item_status?: string
}

type ItemScanResult = ItemScanSuccess | ItemScanFailure

export default function DiscoverPage() {
  const [input, setInput] = useState('');
  const trimmed = useMemo(() => input.trim(), [input]);
  const digitToken = useMemo(() => sixDigitToken(input), [input]);
  const useLookup = useMemo(() => prefersManufacturerLookup(trimmed), [trimmed]);
  const isWoScan = useMemo(() => isWorkOrderBarcode(trimmed), [trimmed]);
  const isItemScan = useMemo(() => isItemBarcode(trimmed), [trimmed]);

  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [workOrder, setWorkOrder] = useState<PublicWorkOrder | null>(null);
  const [itemScanResult, setItemScanResult] = useState<ItemScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const lastKeyDownAt = useRef(0);

  const clearResults = () => {
    setProduct(null);
    setWorkOrder(null);
    setItemScanResult(null);
    setNotFound(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      return;
    }
    if (e.key.length !== 1) return;

    const now = Date.now();
    const prev = lastKeyDownAt.current;
    lastKeyDownAt.current = now;
    const gap = prev ? now - prev : 0;

    if ((product || workOrder || itemScanResult || notFound) && gap > 45 && input.length > 0) {
      e.preventDefault();
      setInput(e.key);
      clearResults();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text').trim().slice(0, 128);
    setInput(text);
    clearResults();
    lastKeyDownAt.current = Date.now();
  };

  // —— Item barcode PR-/PD- (or legacy IS-/ID-) ——
  useEffect(() => {
    if (!isItemScan) {
      setItemScanResult(null);
      return;
    }

    const ac = new AbortController();
    clearResults();
    setLoading(true);

    const upperToken = trimmed.toUpperCase();
    const isStart = workOrderItemBarcodeIsStart(upperToken);
    const endpoint = isStart
      ? `/public/items/scan-start/${encodeURIComponent(upperToken)}`
      : `/public/items/scan-done/${encodeURIComponent(upperToken)}`;

    fetch(`${getPublicFetchApiBase()}${endpoint}`, {
      method: 'POST',
      signal: ac.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (r) => {
        const raw = await r.text();
        const parsed = parsePublicApiJson(raw);
        if (!ac.signal.aborted) {
          if (!parsed) {
            setItemScanResult({ success: false, message: 'رد غير صالح من الخادم' });
            setNotFound(false);
            return;
          }
          const data = parsed as unknown as ItemScanResult;
          setItemScanResult({ ...data, scanType: isStart ? 'start' : 'done' } as ItemScanResult);
          setNotFound(false);
          // Auto-print next step barcodes after a done scan that unlocks next items
          if (!isStart && data.success) {
            const next = (data as ItemScanSuccess).unlocked_next ?? [];
            const printable = next.filter((n) => n.barcode_start && n.barcode_done).map((n) => ({
              id: n.id,
              item_name: n.item_name,
              invoice_number: n.invoice_number ?? (data as ItemScanSuccess).invoice_number ?? '',
              machine_slot_label: n.machine_slot_label,
              barcode_start: n.barcode_start!,
              barcode_done: n.barcode_done!,
            }));
            if (printable.length) void printItemBarcodes(printable);
          }
        }
      })
      .catch(() => {
        if (!ac.signal.aborted) {
          setItemScanResult({ success: false, message: 'خطأ في الاتصال بالخادم' });
        }
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoading(false);
      });

    return () => ac.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmed, isItemScan]);

  // —— Work order WR##### ——
  useEffect(() => {
    if (!isWoScan || isItemScan) {
      if (!isWoScan) setWorkOrder(null);
      return;
    }

    const ac = new AbortController();
    setProduct(null);
    setItemScanResult(null);
    setNotFound(false);
    setLoading(true);

    const code = trimmed.toUpperCase();
    fetch(`${getPublicFetchApiBase()}/public/work-orders/by-barcode/${encodeURIComponent(code)}`, {
      signal: ac.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (r) => {
        if (r.ok) {
          setWorkOrder((await r.json()) as PublicWorkOrder);
          setNotFound(false);
        } else {
          setWorkOrder(null);
          setNotFound(true);
        }
      })
      .catch(() => {
        if (!ac.signal.aborted) {
          setWorkOrder(null);
          setNotFound(true);
        }
      })
      .finally(() => {
        if (!ac.signal.aborted) {
          setLoading(false);
        }
      });

    return () => ac.abort();
  }, [trimmed, isWoScan]);

  // —— 6-digit internal token (product) ——
  useEffect(() => {
    if (isWoScan || isItemScan) {
      return;
    }
    if (useLookup) {
      return;
    }
    if (trimmed === '') {
      setProduct(null);
      setNotFound(false);
      setLoading(false);
      return;
    }
    if (digitToken.length !== 6) {
      setProduct(null);
      setNotFound(false);
      setLoading(false);
      return;
    }

    const ac = new AbortController();
    setProduct(null);
    setNotFound(false);
    setLoading(true);

    fetch(`${getPublicFetchApiBase()}/public/products/by-token/${digitToken}`, {
      signal: ac.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (r) => {
        if (r.ok) {
          setProduct((await r.json()) as PublicProduct);
          setNotFound(false);
        } else {
          setProduct(null);
          setNotFound(true);
        }
      })
      .catch(() => {
        if (!ac.signal.aborted) {
          setProduct(null);
          setNotFound(true);
        }
      })
      .finally(() => {
        if (!ac.signal.aborted) {
          setLoading(false);
        }
      });

    return () => ac.abort();
  }, [trimmed, digitToken, useLookup, isWoScan]);

  // —— Vendor / long codes (debounced product lookup) ——
  useEffect(() => {
    if (isWoScan || isItemScan) {
      return;
    }
    if (!useLookup) {
      return;
    }
    if (trimmed.length < 6) {
      setProduct(null);
      setNotFound(false);
      setLoading(false);
      return;
    }

    setProduct(null);
    setNotFound(false);

    const ac = new AbortController();
    const debounceId = setTimeout(() => {
      setLoading(true);
      const q = encodeURIComponent(trimmed);
      fetch(`${getPublicFetchApiBase()}/public/products/lookup?code=${q}`, {
        signal: ac.signal,
        headers: { Accept: 'application/json' },
      })
        .then(async (r) => {
          if (r.ok) {
            setProduct((await r.json()) as PublicProduct);
            setNotFound(false);
          } else {
            setProduct(null);
            setNotFound(true);
          }
        })
        .catch(() => {
          if (!ac.signal.aborted) {
            setProduct(null);
            setNotFound(true);
          }
        })
        .finally(() => {
          if (!ac.signal.aborted) {
            setLoading(false);
          }
        });
    }, 420);

    return () => {
      clearTimeout(debounceId);
      ac.abort();
    };
  }, [trimmed, useLookup, isWoScan]);

  const showNotFound =
    notFound &&
    !loading &&
    !isItemScan &&
    trimmed.length > 0 &&
    (isWoScan || (useLookup ? trimmed.length >= 6 : digitToken.length === 6));

  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh',
        fontFamily: "'Segoe UI', 'Cairo', Arial, sans-serif",
        background: '#F4F5F7',
      }}
    >
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '32px 24px 16px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 800, margin: '0 0 8px', color: '#111827' }}>
          استعلام عن منتج أو أمر شغل
        </h1>
        <p style={{ color: '#6B7280', margin: '0 0 24px', lineHeight: 1.6, fontSize: 15 }}>
          امسح الباركود أو اكتب الرمز: ال٦ أرقام الداخلية للمنتج، أو رمز المورد الطويل، أو باركود أمر الشغل (WR00042)،
          أو باركود عنصر إنتاج (PR-12345 للبدء، PD-12345 للإتمام؛ القديم IS-/ID- ما زال يعمل). تظهر التفاصيل تلقائياً عند اكتمال الرمز.
        </p>

        <label
          htmlFor="discover-token"
          style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 8 }}
        >
          الرمز أو الباركود
        </label>
        <input
          id="discover-token"
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          value={input}
          maxLength={128}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder="123456 أو WR00123 أو PR-12345 أو XPK260L-BM2303180580"
          aria-busy={loading}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            fontSize: useLookup || isWoScan ? 20 : 32,
            letterSpacing: useLookup || isWoScan ? '0.02em' : '0.35em',
            padding: '18px 22px',
            borderRadius: 14,
            border: '2px solid #E5E7EB',
            fontFamily: 'ui-monospace, monospace',
            background: '#FFFFFF',
            color: '#111827',
            outline: 'none',
          }}
        />

        {loading && (
          <p style={{ marginTop: 20, color: '#6B7280', fontSize: 15 }}>جاري تحميل التفاصيل…</p>
        )}

        {showNotFound && (
          <p style={{ marginTop: 20, color: '#B91C1C', fontSize: 15, fontWeight: 600 }}>
            لا يوجد منتج أو أمر شغل بهذا الرمز.
          </p>
        )}
      </div>

      {product && !loading && !workOrder && (
        <div key={`p-${product.id}`} style={{ borderTop: '1px solid #E5E7EB' }}>
          <ProductPublicView product={product} />
        </div>
      )}

      {workOrder && !loading && (
        <div key={`w-${workOrder.id}`} style={{ borderTop: '1px solid #E5E7EB' }}>
          <WorkOrderPublicView order={workOrder} />
        </div>
      )}

      {itemScanResult && !loading && (
        <div
          dir="rtl"
          style={{
            maxWidth: 560,
            margin: '0 auto',
            padding: '0 24px 32px',
          }}
        >
          {itemScanResult.success ? (
            <div
              style={{
                borderRadius: 16,
                border: '2px solid',
                borderColor: itemScanResult.item_status === 'completed' ? '#22C55E' : '#3B82F6',
                background: itemScanResult.item_status === 'completed' ? '#F0FDF4' : '#EFF6FF',
                padding: '20px 24px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                <span style={{
                  fontSize: 32,
                  lineHeight: 1,
                  color: itemScanResult.item_status === 'completed' ? '#15803D' : '#1D4ED8',
                }}>
                  {itemScanResult.item_status === 'completed' ? '✓' : '▶'}
                </span>
                <div>
                  <p style={{ fontWeight: 700, fontSize: 18, margin: 0, color: '#111827' }}>
                    {itemScanResult.message}
                  </p>
                  <p style={{ margin: '2px 0 0', fontSize: 14, color: '#6B7280' }}>
                    {itemScanResult.item_name}
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {itemScanResult.invoice_number && (
                  <span style={{ background: '#1E293B', color: '#fff', borderRadius: 20, padding: '4px 12px', fontSize: 13, fontFamily: 'monospace' }}>
                    {itemScanResult.invoice_number}
                  </span>
                )}
                {itemScanResult.machine_slot_label && (
                  <span style={{ background: '#DBEAFE', color: '#1D4ED8', borderRadius: 20, padding: '4px 10px', fontSize: 12, fontWeight: 600 }}>
                    رف: {itemScanResult.machine_slot_label}
                  </span>
                )}
                {itemScanResult.slot_released && (
                  <span style={{ background: '#DCFCE7', color: '#15803D', borderRadius: 20, padding: '4px 10px', fontSize: 12, fontWeight: 600 }}>
                    ✓ تم تحرير: {itemScanResult.slot_released}
                  </span>
                )}
              </div>
              {itemScanResult.unlocked_next && itemScanResult.unlocked_next.length > 0 && (
                <div style={{ marginTop: 12, padding: '10px 14px', background: '#FEF3C7', borderRadius: 10 }}>
                  <p style={{ fontWeight: 700, fontSize: 13, color: '#92400E', margin: '0 0 6px' }}>
                    تم فتح المرحلة التالية:
                  </p>
                  {itemScanResult.unlocked_next.map((n) => (
                    <div key={n.id} style={{ fontSize: 13, color: '#78350F', display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span>▶</span>
                      <span>{n.item_name}</span>
                      {n.machine_slot_label && (
                        <span style={{ background: '#FDE68A', borderRadius: 8, padding: '2px 8px', fontSize: 11, fontWeight: 600 }}>
                          {n.machine_slot_label}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div
              style={{
                borderRadius: 16,
                border: '2px solid #FCA5A5',
                background: '#FEF2F2',
                padding: '20px 24px',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <span style={{ fontSize: 32, color: '#DC2626' }}>✗</span>
              <div>
                <p style={{ fontWeight: 700, fontSize: 16, margin: 0, color: '#B91C1C' }}>
                  {itemScanResult.message}
                </p>
                {itemScanResult.item_status && (
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: '#6B7280' }}>
                    الحالة الحالية: {itemScanResult.item_status}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

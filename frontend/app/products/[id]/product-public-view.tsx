'use client';

import React, { Fragment, useEffect, useMemo, useRef } from 'react';
import {
  normalizeProductionStepsOrder,
  type ProductionStepOrderEntry,
} from '@/lib/production-steps-order';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { printHtmlAuto } from '@/lib/qz-tray-print';

const STEP_STYLES: Record<string, { bg: string; text: string; border: string; label: string }> = {
  'طباعة':  { bg: '#DBEAFE', text: '#1D4ED8', border: '#93C5FD', label: 'الطباعة'  },
  'تجليد':  { bg: '#DCFCE7', text: '#15803D', border: '#86EFAC', label: 'التجليد'  },
  'غلاف':   { bg: '#FEF3C7', text: '#B45309', border: '#FCD34D', label: 'الغلاف'   },
  'سلوفان': { bg: '#FCE7F3', text: '#9D174D', border: '#F9A8D4', label: 'السلوفان' },
  'ريجة':   { bg: '#EDE9FE', text: '#6D28D9', border: '#C4B5FD', label: 'الريجة'   },
};

type FinishKey = 'slovan' | 'rig' | 'binding' | 'cover';

interface PartStep {
  value?: string;
  machine_id?: number | null;
  machine_name?: string | null;
  faces?: string | null;
  colors?: string | null;
}

interface ProductPart {
  description: string;
  printer_group?: string | null;
  material?: string | null;
  size?: string | null;
  print_faces?: string | null;
  print_colors?: string | null;
  material_name?: string | null;
  size_name?: string | null;
  printer_group_name?: string | null;
  print_types?: string[];
  slovan?: PartStep;
  rig?: PartStep;
  binding?: PartStep;
  cover?: PartStep;
  steps_order?: string[];
}

interface ProductPublicViewProps {
  product: {
    id: number;
    name: string;
    barcode_value?: string | null;
    manufacturer_code?: string | null;
    status?: string | null;
    total_price?: number | string | null;
    materials?: unknown;
    sizes?: unknown;
    printer_group?: string | null;
    min_quantity?: number | null;
    product_unit?: string | null;
    production_steps_order?: ProductionStepOrderEntry[] | null;
    parts?: ProductPart[] | null;
    assembly?: { steps_flags?: Record<string, boolean>; steps_order?: string[] } | null;
    notes?: string | null;
  };
}

function isFinishStepEmpty(value: string | undefined | null): boolean {
  const v = (value ?? '').trim();
  return v === '' || v.startsWith('بدون');
}

function escapeHtmlText(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Print-optimized CODE128 for the 6-character product token (thick modules, quiet zones).
 */
function buildScannerOptimizedBarcodeSvg(code: string): string | null {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  try {
    JsBarcode(svg, code, {
      format: 'CODE128',
      width: 2.5,
      height: 120,
      displayValue: true,
      fontSize: 16,
      textMargin: 8,
      margin: 20,
      background: '#ffffff',
      lineColor: '#000000',
    });
  } catch (e) {
    console.error(e);
    return null;
  }
  return svg.outerHTML;
}

const PART_FINISH_META: { key: FinishKey; label: string; accent: string }[] = [
  { key: 'slovan',  label: 'السلوفان', accent: '#EC4899' },
  { key: 'rig',     label: 'الريجة',   accent: '#8B5CF6' },
  { key: 'binding', label: 'التجليد',  accent: '#F59E0B' },
  { key: 'cover',   label: 'الغلاف',   accent: '#10B981' },
];

const ASSEMBLY_FLAG_ORDER: { key: string; label: string }[] = [
  { key: 'bashr', label: 'البشر' },
  { key: 'tiba3a', label: 'الطباعة' },
  { key: 'slofan', label: 'السلوفان' },
  { key: 'rega', label: 'الريجة' },
  { key: 'tajleed', label: 'التجليد' },
  { key: 'taghlef', label: 'التغليف' },
  { key: 'qas_taarish', label: 'القص تعريش' },
  { key: 'raqabet_jawda', label: 'رقابة الجودة' },
];

function publicAssemblyBadgeLabels(
  assembly: NonNullable<ProductPublicViewProps['product']['assembly']>
): string[] {
  const order =
    Array.isArray(assembly.steps_order) ?
      assembly.steps_order.filter((x) => typeof x === 'string' && x.trim() !== '')
    : [];
  if (order.length > 0) return order;
  const flags = assembly.steps_flags;
  if (!flags || typeof flags !== 'object') return [];
  const out: string[] = [];
  for (const { key, label } of ASSEMBLY_FLAG_ORDER) {
    if (flags[key]) out.push(label);
  }
  return out;
}

function publicAssemblyHasContent(
  assembly: ProductPublicViewProps['product']['assembly']
): boolean {
  if (!assembly || typeof assembly !== 'object') return false;
  const labels = publicAssemblyBadgeLabels(assembly);
  return labels.length > 0;
}

function partNewStepLabels(part: ProductPart): string[] {
  const o = part.steps_order;
  if (!Array.isArray(o)) return [];
  return o.filter((x): x is string => typeof x === 'string' && x.trim() !== '');
}

function PartCard({ part, idx }: { part: ProductPart; idx: number }) {
  const material = part.material ?? part.material_name ?? '';
  const size = part.size ?? part.size_name ?? '';
  const printer = part.printer_group ?? part.printer_group_name ?? '';
  const newStepLabels = partNewStepLabels(part);

  const printSpecs = [
    { label: 'الخامة', value: material },
    { label: 'المقاس', value: size },
    { label: 'ماكينة الطباعة', value: printer },
    { label: 'اوجه الطباعة', value: part.print_faces ?? '' },
    { label: 'الوان الطباعة', value: part.print_colors ?? '' },
  ].filter((s) => s.value && s.value.trim() !== '');

  return (
    <div style={{ background: '#FFFFFF', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.07)', marginBottom: '24px' }}>

      <div style={{ background: '#111827', padding: '20px 32px', display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{
          width: '44px', height: '44px', borderRadius: '50%', background: '#3B82F6', color: '#FFFFFF',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', fontWeight: 800, flexShrink: 0,
        }}>
          {idx + 1}
        </div>
        <h3 style={{ fontSize: '22px', fontWeight: 700, color: '#FFFFFF', margin: 0 }}>
          {part.description || ('الجزء ' + (idx + 1))}
        </h3>
      </div>

      <div className="ppv-part-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0' }}>

        <div style={{ padding: '24px 28px', borderLeft: '1px solid #F3F4F6' }}>
          <p style={{ fontSize: '12px', fontWeight: 700, color: '#9CA3AF', margin: '0 0 16px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            مواصفات الطباعة
          </p>

          <div className="ppv-spec-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: printSpecs.length > 0 ? '16px' : '0' }}>
            {printSpecs.map((spec, si) => (
              <div key={si} style={{ background: '#F9FAFB', borderRadius: '10px', padding: '12px 14px' }}>
                <p style={{ fontSize: '11px', fontWeight: 600, color: '#9CA3AF', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{spec.label}</p>
                <p style={{ fontSize: '16px', fontWeight: 700, color: '#111827', margin: 0, lineHeight: 1.2 }}>{spec.value}</p>
              </div>
            ))}
          </div>

          {Array.isArray(part.print_types) && part.print_types.filter(Boolean).length > 0 && (
            <div>
              <p style={{ fontSize: '11px', fontWeight: 600, color: '#9CA3AF', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>أنواع الطباعة</p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {part.print_types!.filter(Boolean).map((pt, pi) => (
                  <span key={pi} style={{
                    background: '#DBEAFE', color: '#1D4ED8', border: '1.5px solid #93C5FD', borderRadius: '8px', padding: '6px 16px', fontSize: '15px', fontWeight: 600,
                  }}>
                    {pt}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={{ padding: '24px 28px' }}>
          <p style={{ fontSize: '12px', fontWeight: 700, color: '#9CA3AF', margin: '0 0 16px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            {newStepLabels.length > 0 ? 'مراحل هذا الجزء' : 'الفنش'}
          </p>
          {newStepLabels.length > 0 ? (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {newStepLabels.map((lab, li) => (
                <span
                  key={`${li}-${lab}`}
                  style={{
                    background: '#EDE9FE',
                    color: '#5B21B6',
                    border: '1.5px solid #C4B5FD',
                    borderRadius: '999px',
                    padding: '6px 16px',
                    fontSize: '15px',
                    fontWeight: 600,
                  }}
                >
                  {lab}
                </span>
              ))}
            </div>
          ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {PART_FINISH_META.map(({ key, label, accent }) => {
              const step = part[key];
              const isEmpty = isFinishStepEmpty(step?.value);
              const borderColor = isEmpty ? '#E5E7EB' : accent;
              return (
                <div key={key} style={{
                  borderRadius: '10px', border: '1px solid #F3F4F6',
                  borderRight: '4px solid ' + borderColor,
                  padding: '14px 16px', background: isEmpty ? '#FAFAFA' : '#FFFFFF',
                }}>
                  <p style={{ fontSize: '11px', fontWeight: 700, color: '#9CA3AF', margin: '0 0 6px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {label}
                  </p>
                  <p style={{ fontSize: '18px', fontWeight: isEmpty ? 400 : 700, color: isEmpty ? '#9CA3AF' : '#111827', margin: 0 }}>
                    {isEmpty ? (
                      <span style={{ display: 'inline-block', background: '#F3F4F6', color: '#9CA3AF', borderRadius: '8px', padding: '4px 12px', fontSize: '15px', fontWeight: 500 }}>
                        لا يوجد
                      </span>
                    ) : (
                      step!.value
                    )}
                  </p>
                  {!isEmpty && key === 'slovan' && step?.faces && String(step.faces).trim() !== '' && (
                    <p style={{ fontSize: '13px', color: '#6B7280', margin: '4px 0 0' }}>
                      {step.faces}
                    </p>
                  )}
                  {!isEmpty && key === 'binding' && step?.colors && String(step.colors).trim() !== '' && (
                    <p style={{ fontSize: '13px', color: '#6B7280', margin: '4px 0 0' }}>
                      ألوان التجليد: {step.colors}
                    </p>
                  )}
                  {!isEmpty && step?.machine_name && (
                    <span style={{ display: 'inline-block', marginTop: '6px', background: '#F3F4F6', color: '#4B5563', borderRadius: '6px', padding: '3px 10px', fontSize: '12px', fontWeight: 500 }}>
                      {step.machine_name}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default function ProductPublicView({ product }: ProductPublicViewProps) {
  const barcodeRef = useRef<SVGSVGElement>(null);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const productPageUrl = useMemo(() => {
    const base = (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
    return `${base}/products/${product.id}`;
  }, [product.id]);

  /** 6-digit token in barcode_value — linear barcode; QR uses product URL */
  const barcodeToken = useMemo(() => {
    const t = (product.barcode_value ?? '').toString().replace(/\D/g, '').slice(0, 6);
    return t.length === 6 ? t : '';
  }, [product.barcode_value]);

  useEffect(() => {
    if (!barcodeRef.current || !barcodeToken) return;
    const el = barcodeRef.current;
    while (el.firstChild) el.removeChild(el.firstChild);
    try {
      JsBarcode(el, barcodeToken, {
        format: 'CODE128',
        width: 2.2,
        height: 88,
        displayValue: true,
        fontSize: 16,
        margin: 10,
        background: '#ffffff',
        lineColor: '#111827',
      });
    } catch (e) {
      console.error(e);
    }
  }, [barcodeToken]);

  useEffect(() => {
    if (!qrRef.current) return;
    QRCode.toCanvas(qrRef.current, productPageUrl, {
      width: 180,
      margin: 2,
      color: { dark: '#111827', light: '#ffffff' },
    }, (err) => { if (err) console.error(err); });
  }, [productPageUrl]);

  const printBarcode = () => {
    if (!barcodeToken) return;
    const svgHtml = buildScannerOptimizedBarcodeSvg(barcodeToken);
    if (!svgHtml) return;
    const codeText = barcodeToken;
    void printHtmlAuto(
      `<!DOCTYPE html><html dir="rtl"><head><meta charset="utf-8"/><title>الباركود</title>
      <style>
        * { box-sizing: border-box; }
        @page { margin: 0; size: auto; }
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          width: 100%;
        }
        body {
          font-family: 'Segoe UI', Cairo, Arial, sans-serif;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .wrap {
          display: block;
          width: 100%;
          margin: 0;
          padding: 0;
          text-align: center;
          line-height: 0;
        }
        .wrap svg {
          display: inline-block !important;
          max-width: 100% !important;
          width: auto !important;
          height: auto !important;
          image-rendering: -webkit-optimize-contrast;
          image-rendering: crisp-edges;
        }
        p.code {
          font-family: monospace;
          margin: 0;
          padding: 6px 8px 0;
          font-size: 10px;
          color:rgb(147, 31, 31);
          word-break: break-all;
          width: 100%;
          line-height: 1.35;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
      </style></head><body>
      <div class="wrap">${svgHtml}</div>
      <p class="code">${escapeHtmlText(codeText)}</p>
      </body></html>`,
      { jobName: 'Dorra — product barcode' }
    );
  };

  const printQr = () => {
    QRCode.toDataURL(productPageUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#111827', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    })
      .then(async (dataUrl) => {
        await printHtmlAuto(
          `<!DOCTYPE html><html dir="rtl"><head><meta charset="utf-8"/><title>رمز QR</title>
          <style>
            * { box-sizing: border-box; }
            body { margin: 0; padding: 24px; font-family: 'Segoe UI', Cairo, Arial, sans-serif; text-align: center; }
            h1 { font-size: 14px; color: #6b7280; margin: 0 0 16px; font-weight: 600; }
            img { display: block; margin: 0 auto; max-width: 100%; height: auto; border-radius: 8px; }
            p { margin: 16px 0 0; font-size: 12px; color: #6b7280; word-break: break-all; }
          </style></head><body>
          <h1>رمز QR — رابط المنتج</h1>
          <img src="${dataUrl}" alt="QR" width="280" height="280" />
          <p>${escapeHtmlText(productPageUrl)}</p>
          <p style="margin-top:8px;color:#9ca3af;font-size:13px;">امسح الرمز لعرض صفحة المنتج</p>
          </body></html>`,
          { jobName: 'Dorra — product QR' }
        );
      })
      .catch((err) => { console.error(err); });
  };

  const stepSlots = normalizeProductionStepsOrder(product.production_steps_order);
  const parts = product.parts ?? [];

  const statusLabel  = product.status === 'active' ? 'نشط' : product.status === 'inactive' ? 'غير نشط' : (product.status ?? '');
  const statusBg     = product.status === 'active' ? '#DCFCE7' : '#F3F4F6';
  const statusColor  = product.status === 'active' ? '#15803D' : '#6B7280';
  const hasPrice     = product.total_price != null && Number(product.total_price) > 0;

  return (
    <div style={{ minHeight: '100vh', background: '#F4F5F7', fontFamily: "'Segoe UI', 'Cairo', Arial, sans-serif", direction: 'rtl', margin: 0, padding: 0 }}>

      <style>{`
        .ppv-hero { padding: 48px; }
        .ppv-section { padding: 40px 48px; }
        .ppv-barcode-grid { grid-template-columns: 1fr 1fr; }
        .ppv-part-body { grid-template-columns: 1fr 1fr; }
        .ppv-spec-grid { grid-template-columns: 1fr 1fr; }
        @media (max-width: 900px) {
          .ppv-hero { padding: 28px 20px !important; }
          .ppv-hero-title { font-size: 36px !important; }
          .ppv-section { padding: 28px 20px !important; }
          .ppv-barcode-grid { grid-template-columns: 1fr !important; }
          .ppv-step-label { font-size: 18px !important; padding: 12px 18px !important; min-width: 100px !important; }
          .ppv-step-num { width: 32px !important; height: 32px !important; font-size: 14px !important; }
          .ppv-part-body { grid-template-columns: 1fr !important; }
          .ppv-spec-grid { grid-template-columns: 1fr 1fr !important; }
        }
      `}</style>

      {/* ─── HERO ─── */}
      <div className="ppv-hero" style={{
        background: '#111827',
      }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
          flexWrap: 'wrap', gap: '24px',
        }}>
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <h1 className="ppv-hero-title" style={{
              fontSize: '52px', fontWeight: 800, color: '#FFFFFF',
              lineHeight: 1.1, margin: 0, letterSpacing: '-0.02em',
            }}>
              {product.name}
            </h1>
            {(product.manufacturer_code ?? '').trim() !== '' && (
              <p style={{
                marginTop: '12px', marginBottom: 0, fontSize: '15px', fontWeight: 500,
                color: '#9CA3AF', fontFamily: 'ui-monospace, monospace', letterSpacing: '0.04em',
                direction: 'ltr', textAlign: 'right',
              }}>
                {product.manufacturer_code}
              </p>
            )}
            {statusLabel && (
              <span style={{
                display: 'inline-block', marginTop: '16px',
                padding: '6px 20px', borderRadius: '999px',
                fontSize: '15px', fontWeight: 600,
                background: statusBg, color: statusColor,
              }}>
                {statusLabel}
              </span>
            )}
          </div>
          {hasPrice && (
            <div style={{ textAlign: 'center', minWidth: '160px' }}>
              <p style={{ fontSize: '13px', color: '#9CA3AF', margin: 0, letterSpacing: '0.06em', textTransform: 'uppercase' }}>السعر</p>
              <p style={{ fontSize: '44px', fontWeight: 800, color: '#FFFFFF', margin: '4px 0 0', lineHeight: 1 }}>
                {Number(product.total_price).toFixed(2)}
                <span style={{ fontSize: '20px', fontWeight: 500, marginRight: '6px' }}>ج.م</span>
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ─── PRODUCTION STEPS ─── */}
      {stepSlots.length > 0 && (
        <div className="ppv-section" style={{ background: '#FFFFFF', borderTop: '1px solid #E5E7EB' }}>
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#374151', marginBottom: '28px', marginTop: 0 }}>
            مراحل الإنتاج
          </h2>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '12px', flexWrap: 'wrap' }}>
            {stepSlots.map((entry, idx) => {
              const keys = typeof entry === 'string' ? [entry] : entry;
              const firstStyle = STEP_STYLES[keys[0] ?? ''] ?? { bg: '#F3F4F6', text: '#374151', border: '#D1D5DB', label: keys[0] ?? '' };
              return (
                <Fragment key={`slot-${idx}`}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                    <div className="ppv-step-num" style={{
                      width: '40px', height: '40px', borderRadius: '50%',
                      background: firstStyle.text, color: '#FFFFFF',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '18px', fontWeight: 800,
                    }}>
                      {idx + 1}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      {keys.map((key, ki) => {
                        const s = STEP_STYLES[key] ?? { bg: '#F3F4F6', text: '#374151', border: '#D1D5DB', label: key };
                        return (
                          <Fragment key={`${key}-${ki}`}>
                            {ki > 0 && (
                              <span style={{ fontSize: '20px', fontWeight: 800, color: '#A78BFA', userSelect: 'none' }}>+</span>
                            )}
                            <div className="ppv-step-label" style={{
                              background: s.bg, color: s.text,
                              border: '2px solid ' + s.border,
                              borderRadius: '14px', padding: '16px 32px',
                              fontSize: '22px', fontWeight: 700,
                              minWidth: '130px', textAlign: 'center',
                            }}>
                              {s.label}
                            </div>
                          </Fragment>
                        );
                      })}
                    </div>
                  </div>
                  {idx < stepSlots.length - 1 && (
                    <div style={{ fontSize: '28px', color: '#D1D5DB', paddingBottom: '12px', userSelect: 'none' }}>
                      ←
                    </div>
                  )}
                </Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── PARTS ─── */}
      {parts.length > 0 && (
        <div className="ppv-section" style={{ background: '#F4F5F7', borderTop: '1px solid #E5E7EB' }}>
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#374151', marginBottom: '24px', marginTop: 0 }}>
            أجزاء المنتج
          </h2>
          <div>
            {parts.map((part, idx) => (
              <PartCard key={idx} part={part} idx={idx} />
            ))}
          </div>
        </div>
      )}

      {publicAssemblyHasContent(product.assembly) && (
        <div className="ppv-section" style={{ background: '#FFFFFF', borderTop: '1px solid #E5E7EB' }}>
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#374151', marginBottom: '20px', marginTop: 0 }}>
            التجميع
          </h2>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {publicAssemblyBadgeLabels(product.assembly!).map((lab, ai) => (
              <span
                key={`${ai}-${lab}`}
                style={{
                  background: '#E0F2FE',
                  color: '#0369A1',
                  border: '1.5px solid #7DD3FC',
                  borderRadius: '999px',
                  padding: '8px 18px',
                  fontSize: '16px',
                  fontWeight: 600,
                }}
              >
                {lab}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ─── NOTES ─── */}
      {product.notes && (
        <div className="ppv-section" style={{ background: '#F4F5F7', borderTop: '1px solid #E5E7EB' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#374151', marginBottom: '14px', marginTop: 0 }}>ملاحظات</h2>
          <div style={{
            background: '#FFFFFF', borderRight: '5px solid #3B82F6',
            borderRadius: '0 12px 12px 0', padding: '20px 24px',
            fontSize: '17px', color: '#374151', lineHeight: 1.8,
          }}>
            {product.notes}
          </div>
        </div>
      )}

      {/* ─── BARCODE + QR — رابط صفحة المنتج (آخر قسم) ─── */}
      <div className="ppv-section" style={{ background: '#FFFFFF', borderTop: '1px solid #E5E7EB' }}>
        <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#374151', marginBottom: '20px', marginTop: 0 }}>
          الباركود ورمز QR
        </h2>
        <p style={{ fontSize: '14px', color: '#6B7280', margin: '0 0 24px', lineHeight: 1.5 }}>
          الباركود يعرض رمز المنتج (٦ أرقام) للبحث في صفحة الاستعلام. رمز QR يفتح صفحة المنتج مباشرة.
        </p>
        <div className="ppv-barcode-grid" style={{ display: 'grid', gap: '24px' }}>

          <div style={{
            background: '#F9FAFB', borderRadius: '16px', border: '1px solid #E5E7EB',
            padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px',
          }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#9CA3AF', margin: 0, textTransform: 'uppercase', letterSpacing: '0.07em' }}>الباركود — رمز المنتج</p>
            <svg ref={barcodeRef} style={{ maxWidth: '100%', background: '#fff', minHeight: barcodeToken ? undefined : 48 }} />
            <p style={{
              fontSize: '20px', fontFamily: 'monospace', color: '#374151', margin: 0, fontWeight: 700,
              letterSpacing: '0.15em', textAlign: 'center',
            }}>
              {barcodeToken || '—'}
            </p>
            <button
              type="button"
              onClick={printBarcode}
              disabled={!barcodeToken}
              style={{
                marginTop: '4px', cursor: barcodeToken ? 'pointer' : 'not-allowed', border: 'none', borderRadius: '10px',
                padding: '10px 24px', fontSize: '15px', fontWeight: 600,
                background: barcodeToken ? '#3B82F6' : '#9CA3AF', color: '#FFFFFF', fontFamily: 'inherit',
              }}
            >
              طباعة الباركود
            </button>
          </div>

          <div className="ppv-qr-col" style={{
            background: '#F9FAFB', borderRadius: '16px', border: '1px solid #E5E7EB',
            padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px',
          }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#9CA3AF', margin: 0, textTransform: 'uppercase', letterSpacing: '0.07em' }}>رمز QR</p>
            <canvas ref={qrRef} style={{ borderRadius: '8px' }} />
            <p style={{ fontSize: '14px', color: '#9CA3AF', margin: 0, textAlign: 'center' }}>امسح الرمز لعرض صفحة المنتج</p>
            <button
              type="button"
              onClick={printQr}
              style={{
                marginTop: '4px', cursor: 'pointer', border: 'none', borderRadius: '10px',
                padding: '10px 24px', fontSize: '15px', fontWeight: 600,
                background: '#10B981', color: '#FFFFFF', fontFamily: 'inherit',
              }}
            >
              طباعة QR
            </button>
          </div>

        </div>
      </div>

    </div>
  );
}

export type PublicProduct = ProductPublicViewProps['product'];
export { ProductPublicView };

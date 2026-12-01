'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { format, isValid, parseISO } from 'date-fns';
import { arEG } from 'date-fns/locale';
import type { WorkOrderSection, WorkOrderPart } from '@/lib/api';
import { hideWorkOrderDescriptionLine } from '@/lib/work-order-description-filters';
import { printHtmlAuto } from '@/lib/qz-tray-print';
import { exportWorkOrderProcessMapPdf } from '@/lib/work-order-process-map-pdf';

export type PublicWorkOrder = {
  id: number;
  invoice_number: string;
  barcode_value?: string | null;
  client?: {
    id: number;
    code?: string | null;
    name: string;
    email?: string | null;
    phone?: string | null;
    mobile?: string | null;
    company?: string | null;
    address?: string | null;
  } | null;
  creator?: { id: number; name: string } | null;
  delivery_date?: string | null;
  delivery_after_minutes?: number | null;
  notes?: string | null;
  without_files: boolean;
  print_option?: string | null;
  service_option?: string | null;
  sections: WorkOrderSection[];
  inventory_deduction?: Record<string, unknown> | null;
  total: number;
  status: string;
  production_status?: string;
  work_order_items?: {
    id: number;
    item_name: string;
    quantity: number;
    item_status: string;
    sort_order: number;
    printer_group?: { id: number; name: string } | null;
    machine?: { id: number; name: string } | null;
    process_steps?: unknown[];
  }[];
  production_steps?: {
    id: number;
    step_name: string;
    step_order: number;
    status: string;
    completed_at?: string | null;
  }[];
  steps_progress?: { id: string; title: string; status: string; completedAt: string | null }[] | null;
  execution_status?: string;
  execution_started_at?: string | null;
  created_at: string;
  updated_at: string;
};

function isInventoryDeduction(
  v: Record<string, unknown>
): v is { farkh_type?: string; product_size_id?: number; sheet_quantity?: number; deduct_from_client?: boolean } {
  return (
    typeof v === 'object' &&
    v !== null &&
    ('farkh_type' in v || 'product_size_id' in v || 'sheet_quantity' in v || 'deduct_from_client' in v)
  );
}

function statusLabel(status: string): string {
  const m: Record<string, string> = {
    draft: 'مسودة',
    confirmed: 'مؤكد',
    completed: 'مكتمل',
    cancelled: 'ملغي',
    not_started: 'لم يبدأ',
    in_progress: 'قيد التنفيذ',
    pending: 'معلق',
    active: 'نشط',
  };
  return m[status] ?? status;
}

function escapeHtmlText(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** CODE128 — wide modules, tall bars, large quiet zones (matches product label scan reliability). */
const SCANNER_BARCODE_OPTS = {
  format: 'CODE128' as const,
  width: 3,
  height: 128,
  displayValue: true,
  fontSize: 18,
  textMargin: 10,
  margin: 24,
  background: '#ffffff',
  lineColor: '#000000',
};

function buildBarcodeSvg(code: string): string | null {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  try {
    JsBarcode(svg, code, SCANNER_BARCODE_OPTS);
  } catch (e) {
    console.error(e);
    return null;
  }
  return svg.outerHTML;
}

/** Narrower CODE128 for 72mm thermal paper — still scannable. */
function buildBarcodeSvgThermal(code: string): string | null {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  try {
    JsBarcode(svg, code, {
      format: 'CODE128',
      width: 2,
      height: 64,
      displayValue: true,
      fontSize: 10,
      textMargin: 4,
      margin: 10,
      background: '#ffffff',
      lineColor: '#000000',
    });
  } catch (e) {
    console.error(e);
    return null;
  }
  return svg.outerHTML;
}

function fmtMoney(n: number): string {
  return Number(n || 0).toLocaleString('ar-EG');
}

function orderBarcodeText(order: PublicWorkOrder): string {
  const raw = (order.barcode_value ?? '').trim().toUpperCase();
  return /^WR\d{5}$/.test(raw) ? raw : '';
}

/** Shared receipt body (thermal + PDF) — plain HTML, escaped. */
function buildReceiptCoreHtml(order: PublicWorkOrder, opts?: { skipBrand?: boolean }): string {
  const sections = order.sections ?? [];
  const lines: string[] = [];
  for (const sec of sections) {
    const title = escapeHtmlText(sec.sectionTitle || '—');
    lines.push(`<div class="sec">${title}</div>`);
    for (const part of sec.parts ?? []) {
      const label = escapeHtmlText(part.label || '—');
      const qty = Number(part.quantity ?? 0);
      const lineTotal = Number(part.total ?? 0);
      lines.push(
        `<div class="item"><span class="lbl">${label}</span> · كمية ${fmtMoney(qty)} · ${fmtMoney(lineTotal)} ج.م</div>`
      );
    }
  }
  let grand = 0;
  for (const s of sections) {
    for (const p of s.parts ?? []) grand += Number(p.total) || 0;
  }
  const totalNum = Number(order.total ?? grand);
  const notes = order.notes?.trim()
    ? `<div class="notes">${escapeHtmlText(order.notes)}</div>`
    : '';

  const brandBlock = opts?.skipBrand
    ? ''
    : `<div class="brand"><img src="/logo.png" alt="دراء للطباعة" width="100" height="100" /></div>`;

  return `
    ${brandBlock}
    <div class="doc">أمر شغل</div>
    <div class="inv">${escapeHtmlText(order.invoice_number)}</div>
    <div class="bc">${escapeHtmlText(orderBarcodeText(order) || '—')}</div>
    <div class="line"></div>
    <div class="kv"><span>العميل</span><span>${escapeHtmlText(order.client?.name ?? '—')}</span></div>
    <div class="kv"><span>الهاتف</span><span>${escapeHtmlText(order.client?.phone || order.client?.mobile || '—')}</span></div>
    <div class="kv"><span>التسليم</span><span>${order.delivery_date ? escapeHtmlText(fmtDateStatic(order.delivery_date)) : '—'}</span></div>
    <div class="kv"><span>الحالة</span><span>${escapeHtmlText(statusLabel(order.status))}</span></div>
    <div class="line"></div>
    ${lines.join('')}
    <div class="line"></div>
    <div class="tot">الإجمالي: ${fmtMoney(totalNum)} ج.م</div>
    ${notes}
    <div class="foot">${escapeHtmlText(fmtDateTimeStatic(order.created_at))}</div>
  `;
}

/** Same output on Node (SSR) and browser — avoids `toLocaleString('ar-EG')` hydration mismatches. */
function parsePublicIsoDate(iso: string): Date | null {
  try {
    const d = parseISO(iso);
    return isValid(d) ? d : null;
  } catch {
    return null;
  }
}

function formatPublicDate(iso: string): string {
  const d = parsePublicIsoDate(iso);
  return d ? format(d, 'P', { locale: arEG }) : iso;
}

function formatPublicDateTime(iso: string): string {
  const d = parsePublicIsoDate(iso);
  if (!d) return iso;
  return `${format(d, 'P', { locale: arEG })} — ${format(d, 'p', { locale: arEG })}`;
}

function fmtDateStatic(iso: string): string {
  return formatPublicDate(iso);
}

function fmtDateTimeStatic(iso: string): string {
  return formatPublicDateTime(iso);
}

/** `logoUrl` must be absolute (e.g. https://host/logo.png) so print iframe loads `public/logo.png`. */
function buildThermalLogoSectionHtml(logoUrl: string): string {
  const src = escapeHtmlText(logoUrl);
  return `
    <div class="logo-block">
      <img src="${src}" alt="دراء للطباعة" class="logo-img" width="200" height="56" />
    </div>`;
}

function buildThermalScanSectionHtml(barcodeBlockHtml: string, qrDataUrl: string, pageUrl: string): string {
  const url = escapeHtmlText(pageUrl);
  return `
    <div class="line"></div>
    <div class="scan-block">
      <div class="scan-title">مسح سريع — باركود و QR</div>
      <div class="scan-barcode">${barcodeBlockHtml}</div>
      <img class="scan-qr" src="${qrDataUrl}" width="140" height="140" alt="" />
      <div class="scan-url">${url}</div>
    </div>`;
}

function buildThermalReceiptDocument(
  order: PublicWorkOrder,
  assets: { barcodeBlockHtml: string; qrDataUrl: string; pageUrl: string; logoUrl: string }
): string {
  const core = buildReceiptCoreHtml(order, { skipBrand: true });
  const logo = buildThermalLogoSectionHtml(assets.logoUrl);
  const scan = buildThermalScanSectionHtml(assets.barcodeBlockHtml, assets.qrDataUrl, assets.pageUrl);
  const body = `${logo}${core}${scan}`;
  return `<!DOCTYPE html><html dir="rtl"><head><meta charset="utf-8"/><title>إيصال ${escapeHtmlText(order.invoice_number)}</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body {
    overflow: visible !important;
    max-width: 100%;
  }
  body {
    font-family: Tahoma, 'Segoe UI', Arial, sans-serif;
    font-size: 12px;
    line-height: 1.48;
    color: #000;
    background: #fff;
    margin: 0;
    padding: 2.5mm 2mm;
    width: 100%;
    -webkit-font-smoothing: antialiased;
  }
  .logo-block {
    text-align: center;
    margin-bottom: 8px;
    padding-bottom: 0;
  }
  .logo-img {
    display: block;
    margin: 0 auto;
    max-width: 100%;
    width: auto;
    max-height: 52px;
    height: auto;
    object-fit: contain;
  }
  .brand { font-weight: 800; text-align: center; font-size: 13px; margin-bottom: 4px; }
  .doc { text-align: center; font-size: 11px; color: #333; }
  .inv { text-align: center; font-weight: 700; font-size: 14px; margin: 4px 0; line-height: 1.35; word-wrap: break-word; }
  .bc { text-align: center; font-family: ui-monospace, monospace; letter-spacing: 0.06em; font-size: 11px; margin-bottom: 4px; word-break: break-all; }
  .line { border-top: 1px dashed #000; margin: 6px 0; }
  .kv {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
    font-size: 11px;
    line-height: 1.45;
    margin: 4px 0;
  }
  .kv > span:first-child {
    flex: 0 1 auto;
    color: #333;
    max-width: 42%;
  }
  .kv > span:last-child {
    flex: 1 1 auto;
    min-width: 0;
    text-align: start;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  .sec { font-weight: 700; margin-top: 8px; font-size: 11px; line-height: 1.4; word-wrap: break-word; }
  .item {
    font-size: 10.5px;
    line-height: 1.5;
    margin: 5px 0;
    padding-right: 0;
    max-width: 100%;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  .item .lbl { font-weight: 600; }
  .tot { font-weight: 800; font-size: 13px; text-align: center; margin-top: 8px; line-height: 1.4; }
  .notes { font-size: 10px; margin-top: 8px; line-height: 1.5; white-space: pre-wrap; padding-top: 4px; overflow-wrap: anywhere; word-break: break-word; }
  .foot { text-align: center; font-size: 10px; color: #555; margin-top: 8px; line-height: 1.4; }
  .scan-block { text-align: center; margin-top: 4px; padding-top: 4px; max-width: 100%; }
  .scan-title { font-weight: 700; font-size: 11px; margin-bottom: 8px; line-height: 1.35; }
  .scan-barcode { display: inline-block; max-width: 100%; overflow: visible; }
  .scan-barcode svg { display: block; max-width: 100%; height: auto; margin: 0 auto; }
  .no-bc { font-size: 10px; margin: 4px 0; color: #666; }
  .scan-qr { display: block; margin: 8px auto 4px; image-rendering: pixelated; max-width: 100%; height: auto; }
  .scan-url { font-size: 8px; color: #444; word-break: break-all; line-height: 1.4; font-family: ui-monospace, monospace; }
</style></head><body>${body}</body></html>`;
}

/** Wider styled block for html2canvas → PDF (A4-style width, readable Arabic). */
function buildPdfExportHtml(order: PublicWorkOrder): string {
  const core = buildReceiptCoreHtml(order);
  return `<div class="pdf-root">
<style>
  .pdf-root { width: 560px; max-width: 100%; padding: 28px 24px; background: #ffffff !important; direction: rtl;
    font-family: Tahoma, 'Segoe UI', Arial, sans-serif; color: #111; box-sizing: border-box; }
  .pdf-root * { box-sizing: border-box; }
  .pdf-root .brand { font-weight: 800; text-align: center; font-size: 20px; margin-bottom: 8px; color: #0f172a; }
  .pdf-root .doc { text-align: center; font-size: 13px; color: #475569; }
  .pdf-root .inv { text-align: center; font-weight: 800; font-size: 18px; margin: 8px 0; }
  .pdf-root .bc { text-align: center; font-family: ui-monospace, monospace; letter-spacing: 0.12em; font-size: 14px; margin-bottom: 8px; }
  .pdf-root .line { border-top: 1px solid #cbd5e1; margin: 12px 0; }
  .pdf-root .kv { display: flex; justify-content: space-between; gap: 12px; font-size: 13px; margin: 6px 0; }
  .pdf-root .sec { font-weight: 700; margin-top: 12px; font-size: 13px; color: #0f172a; }
  .pdf-root .item { font-size: 12px; margin: 6px 0; line-height: 1.45; word-break: break-word; }
  .pdf-root .tot { font-weight: 800; font-size: 16px; text-align: center; margin-top: 16px; color: #0369a1; }
  .pdf-root .notes { font-size: 12px; margin-top: 14px; white-space: pre-wrap; border-top: 1px solid #e2e8f0; padding-top: 12px; }
  .pdf-root .foot { text-align: center; font-size: 11px; color: #64748b; margin-top: 14px; }
</style>
${core}
</div>`;
}

export default function WorkOrderPublicView({ order }: { order: PublicWorkOrder }) {
  const barcodeRef = useRef<SVGSVGElement>(null);
  const qrRef = useRef<HTMLCanvasElement>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [processMapBusy, setProcessMapBusy] = useState(false);

  const pageUrl = useMemo(() => {
    const base = (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
    return `${base}/work-order/view/${order.id}`;
  }, [order.id]);

  const barcodeText = useMemo(() => {
    const raw = (order.barcode_value ?? '').trim().toUpperCase();
    return /^WR\d{5}$/.test(raw) ? raw : '';
  }, [order.barcode_value]);

  useEffect(() => {
    if (!barcodeRef.current || !barcodeText) return;
    const el = barcodeRef.current;
    while (el.firstChild) el.removeChild(el.firstChild);
    try {
      JsBarcode(el, barcodeText, SCANNER_BARCODE_OPTS);
    } catch (e) {
      console.error(e);
    }
  }, [barcodeText]);

  useEffect(() => {
    if (!qrRef.current) return;
    QRCode.toCanvas(
      qrRef.current,
      pageUrl,
      {
        width: 240,
        margin: 4,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#ffffff' },
      },
      (err) => {
        if (err) console.error(err);
      }
    );
  }, [pageUrl]);

  const printLabel = () => {
    const svgHtml = barcodeText ? buildBarcodeSvg(barcodeText) : null;
    QRCode.toDataURL(pageUrl, {
      width: 300,
      margin: 4,
      color: { dark: '#000000', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    })
      .then(async (dataUrl) => {
        await printHtmlAuto(
          `<!DOCTYPE html><html dir="rtl"><head><meta charset="utf-8"/><title>أمر شغل ${escapeHtmlText(
            order.invoice_number
          )}</title>
          <style>
            * { box-sizing: border-box; }
            @page { margin: 12mm; size: auto; }
            body {
              font-family: 'Segoe UI', Cairo, Arial, sans-serif;
              text-align: center;
              padding: 16px;
              margin: 0;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            h1 { font-size: 18px; margin: 0 0 4px; }
            .sub { color: #6b7280; font-size: 13px; margin-bottom: 16px; }
            .row { display: flex; justify-content: center; align-items: flex-end; gap: 32px; flex-wrap: wrap; }
            .bc-wrap { display: inline-block; padding: 8px 12px; background: #fff; }
            .bc-wrap svg { display: block; max-width: 100%; height: auto; }
            .qr { width: 280px; height: 280px; }
            p.url { font-size: 10px; color: #9ca3af; word-break: break-all; margin-top: 12px; }
          </style></head><body>
            <h1>${escapeHtmlText(order.invoice_number)}</h1>
            <div class="sub">${escapeHtmlText(barcodeText || '')}</div>
            <div class="row">
              ${svgHtml ? `<div class="bc-wrap">${svgHtml}</div>` : ''}
              <div><img class="qr" src="${dataUrl}" alt="" /></div>
            </div>
            <p class="url">${escapeHtmlText(pageUrl)}</p>
          </body></html>`,
          { jobName: `Dorra — أمر شغل ${order.invoice_number}` }
        );
      })
      .catch((e) => console.error(e));
  };

  const printReceipt = useCallback(async () => {
    const base = (
      process.env.NEXT_PUBLIC_APP_URL ?? (typeof window !== 'undefined' ? window.location.origin : '')
    ).replace(/\/$/, '');
    const logoUrl = `${base}/logo.png`;
    const pageUrl = `${base}/work-order/view/${order.id}`;
    const bc = orderBarcodeText(order);
    const barcodeSvg = bc ? buildBarcodeSvgThermal(bc) : null;
    const barcodeBlock = barcodeSvg ?? '<p class="no-bc">لا يوجد باركود مسجّل</p>';
    let qrDataUrl: string;
    try {
      qrDataUrl = await QRCode.toDataURL(pageUrl, {
        width: 140,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#ffffff' },
      });
    } catch (e) {
      console.error(e);
      return;
    }
    await printHtmlAuto(
      buildThermalReceiptDocument(order, { barcodeBlockHtml: barcodeBlock, qrDataUrl, pageUrl, logoUrl }),
      { jobName: `Dorra — إيصال ${order.invoice_number}` }
    );
  }, [order]);

  const exportPdf = useCallback(async () => {
    setPdfBusy(true);
    const holder = document.createElement('div');
    holder.innerHTML = buildPdfExportHtml(order);
    const root = holder.firstElementChild as HTMLElement | null;
    if (!root) {
      setPdfBusy(false);
      return;
    }
    root.style.position = 'fixed';
    root.style.left = '-10000px';
    root.style.top = '0';
    root.style.width = '560px';
    root.style.opacity = '1';
    root.style.visibility = 'visible';
    root.style.pointerEvents = 'none';
    root.style.zIndex = '2147483646';
    document.body.appendChild(root);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      await new Promise<void>((resolve) => setTimeout(resolve, 80));
      void root.offsetHeight;
      const canvas = await html2canvas(root, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        foreignObjectRendering: false,
      });
      const w = canvas.width;
      const h = canvas.height;
      const pdf = new jsPDF({
        unit: 'px',
        format: [w, h],
        orientation: h >= w ? 'portrait' : 'landscape',
        compress: true,
      });
      const img = canvas.toDataURL('image/png', 1.0);
      pdf.addImage(img, 'PNG', 0, 0, w, h, undefined, 'FAST');
      const safe = String(order.invoice_number).replace(/[^\w\u0600-\u06FF\-]+/g, '_');
      pdf.save(`work-order-${safe}.pdf`);
    } catch (e) {
      console.error(e);
      if (typeof window !== 'undefined') {
        window.alert('تعذر إنشاء ملف PDF. تحقق من المتصفح أو حاول مرة أخرى.');
      }
    } finally {
      document.body.removeChild(root);
      setPdfBusy(false);
    }
  }, [order]);

  const exportProcessMapPdf = useCallback(async () => {
    setProcessMapBusy(true);
    try {
      await exportWorkOrderProcessMapPdf(order);
    } catch (e) {
      console.error(e);
      if (typeof window !== 'undefined') {
        window.alert('تعذر إنشاء ملف خارطة المسار. حاول مرة أخرى.');
      }
    } finally {
      setProcessMapBusy(false);
    }
  }, [order]);

  const sections = order.sections ?? [];
  let sectionGrand = 0;
  for (const s of sections) {
    for (const p of s.parts ?? []) {
      sectionGrand += Number(p.total) || 0;
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        boxSizing: 'border-box',
        fontFamily: "'Segoe UI', 'Cairo', Arial, sans-serif",
        background: 'linear-gradient(180deg, #0f172a 0%, #1e293b 12%, #f4f5f7 12%)',
        color: '#111827',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '100%',
          margin: 0,
          padding: '24px clamp(16px, 3vw, 48px) 48px',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '100%',
            background: '#fff',
            borderRadius: 16,
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)',
            overflow: 'hidden',
            border: '1px solid #e5e7eb',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              background: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%)',
              color: '#fff',
              padding: 'clamp(20px, 3vw, 36px) clamp(20px, 4vw, 48px)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, opacity: 0.9, letterSpacing: '0.05em', marginBottom: 6 }}>أمر شغل</div>
                <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>{order.invoice_number}</h1>
                <div style={{ marginTop: 8, fontSize: 14, opacity: 0.95 }}>
                  {order.client?.name ?? '—'} {order.client?.company ? `· ${order.client.company}` : ''}
                </div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 12, opacity: 0.9, marginBottom: 6 }}>الحالة</div>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '8px 14px',
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.2)',
                    fontWeight: 700,
                    fontSize: 14,
                  }}
                >
                  {statusLabel(order.status)}
                </span>
                {order.production_status ? (
                  <div style={{ marginTop: 8, fontSize: 12, opacity: 0.9 }}>
                    الإنتاج: {statusLabel(order.production_status)}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div style={{ padding: 'clamp(20px, 3vw, 32px) clamp(20px, 4vw, 48px)', display: 'grid', gap: 20, width: '100%', boxSizing: 'border-box' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                alignItems: 'center',
                paddingBottom: 16,
                marginBottom: 4,
                borderBottom: '1px solid #e2e8f0',
              }}
            >
              <button
                type="button"
                onClick={() => void exportPdf()}
                disabled={pdfBusy}
                style={{
                  padding: '10px 18px',
                  borderRadius: 10,
                  border: '1px solid #0ea5e9',
                  background: pdfBusy ? '#e0f2fe' : '#fff',
                  color: '#0369a1',
                  fontWeight: 700,
                  cursor: pdfBusy ? 'wait' : 'pointer',
                  fontSize: 14,
                }}
              >
                {pdfBusy ? 'جاري التصدير…' : 'تصدير PDF'}
              </button>
              <button
                type="button"
                onClick={() => void exportProcessMapPdf()}
                disabled={processMapBusy}
                style={{
                  padding: '10px 18px',
                  borderRadius: 10,
                  border: '1px solid #7c3aed',
                  background: processMapBusy ? '#f3e8ff' : '#fff',
                  color: '#6d28d9',
                  fontWeight: 700,
                  cursor: processMapBusy ? 'wait' : 'pointer',
                  fontSize: 14,
                }}
              >
                {processMapBusy ? 'جاري التصدير…' : 'تصدير خارطة المسار (PDF)'}
              </button>
              <button
                type="button"
                onClick={() => void printReceipt()}
                style={{
                  padding: '10px 18px',
                  borderRadius: 10,
                  border: '1px solid #111827',
                  background: '#fff',
                  color: '#111827',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: 14,
                }}
              >
                طباعة إيصال (حراري)
              </button>
              <span style={{ fontSize: 12, color: '#64748b' }}>
                الإيصال مبسّط لطابعات الإيصالات · PDF نسخة كاملة للأرشفة
              </span>
            </div>

            <section>
              <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 12px', color: '#0f172a' }}>بيانات العميل والتسليم</h2>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(220px, 100%), 1fr))',
                  gap: 12,
                  fontSize: 14,
                  width: '100%',
                }}
              >
                <InfoCell label="العميل" value={order.client?.name ?? '—'} />
                <InfoCell label="الكود" value={order.client?.code ?? '—'} />
                <InfoCell label="الهاتف" value={order.client?.phone || order.client?.mobile || '—'} />
                <InfoCell label="البريد" value={order.client?.email ?? '—'} />
                <InfoCell label="تاريخ التسليم" value={order.delivery_date ? fmtDate(order.delivery_date) : '—'} />
                <InfoCell
                  label="وقت التسليم (دقيقة)"
                  value={order.delivery_after_minutes != null ? String(order.delivery_after_minutes) : '—'}
                />
                <InfoCell label="خيار الطباعة" value={order.print_option ?? '—'} />
                <InfoCell label="خيار الخدمة" value={order.service_option ?? '—'} />
                <InfoCell label="بدون ملفات" value={order.without_files ? 'نعم' : 'لا'} />
                <InfoCell label="تاريخ الإنشاء" value={fmtDateTime(order.created_at)} />
                <InfoCell label="آخر تحديث" value={fmtDateTime(order.updated_at)} />
              </div>
            </section>

            {order.notes?.trim() ? (
              <section>
                <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 12px', color: '#0f172a' }}>ملاحظات</h2>
                <div
                  style={{
                    background: '#f1f5f9',
                    borderRadius: 12,
                    padding: 16,
                    whiteSpace: 'pre-wrap',
                    fontSize: 14,
                    lineHeight: 1.6,
                  }}
                >
                  {order.notes}
                </div>
              </section>
            ) : null}

            {order.inventory_deduction && isInventoryDeduction(order.inventory_deduction) ? (
              <section>
                <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 12px', color: '#0f172a' }}>خصم المخزون</h2>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                    gap: 12,
                    fontSize: 14,
                    background: '#f8fafc',
                    padding: 16,
                    borderRadius: 12,
                  }}
                >
                  <InfoCell label="نوع الفرخ" value={String(order.inventory_deduction.farkh_type ?? '—')} />
                  <InfoCell label="رقم المقاس" value={String(order.inventory_deduction.product_size_id ?? '—')} />
                  <InfoCell label="عدد الأفرخ" value={String(order.inventory_deduction.sheet_quantity ?? '—')} />
                  <InfoCell
                    label="خصم من العميل"
                    value={order.inventory_deduction.deduct_from_client ? 'نعم' : 'لا'}
                  />
                </div>
              </section>
            ) : null}

            <section>
              <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 12px', color: '#0f172a' }}>أقسام الفاتورة والبنود</h2>
              {sections.length === 0 ? (
                <p style={{ color: '#64748b' }}>لا توجد أقسام.</p>
              ) : (
                sections.map((section, sIdx) => (
                  <SectionBlock key={sIdx} section={section} index={sIdx} />
                ))
              )}
            </section>

            {order.work_order_items && order.work_order_items.length > 0 ? (
              <section>
                <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 12px', color: '#0f172a' }}>بنود الإنتاج (ماكينات)</h2>
                <div style={{ overflowX: 'auto', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', textAlign: 'right' }}>
                        <th style={{ padding: 12 }}>#</th>
                        <th style={{ padding: 12 }}>البند</th>
                        <th style={{ padding: 12 }}>الكمية</th>
                        <th style={{ padding: 12 }}>مجموعة الطابعات</th>
                        <th style={{ padding: 12 }}>الماكينة</th>
                        <th style={{ padding: 12 }}>الحالة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.work_order_items
                        .slice()
                        .sort((a, b) => a.sort_order - b.sort_order)
                        .map((it, i) => (
                          <tr key={it.id} style={{ borderTop: '1px solid #e2e8f0' }}>
                            <td style={{ padding: 12 }}>{i + 1}</td>
                            <td style={{ padding: 12, fontWeight: 600 }}>{it.item_name}</td>
                            <td style={{ padding: 12 }}>{it.quantity}</td>
                            <td style={{ padding: 12 }}>{it.printer_group?.name ?? '—'}</td>
                            <td style={{ padding: 12 }}>{it.machine?.name ?? '—'}</td>
                            <td style={{ padding: 12 }}>{statusLabel(it.item_status)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            {order.production_steps && order.production_steps.length > 0 ? (
              <section>
                <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 12px', color: '#0f172a' }}>مراحل الإنتاج (الترتيب)</h2>
                <ol style={{ margin: 0, paddingRight: 20, fontSize: 14, lineHeight: 1.8 }}>
                  {order.production_steps
                    .slice()
                    .sort((a, b) => a.step_order - b.step_order)
                    .map((st) => (
                      <li key={st.id}>
                        <strong>{st.step_name}</strong> — {statusLabel(st.status)}
                        {st.completed_at ? ` · ${st.completed_at}` : ''}
                      </li>
                    ))}
                </ol>
              </section>
            ) : null}

            {order.execution_status && order.execution_status !== 'not_started' ? (
              <section>
                <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 12px', color: '#0f172a' }}>تنفيذ سير العمل</h2>
                <div style={{ fontSize: 14 }}>
                  <div>الحالة: {statusLabel(order.execution_status)}</div>
                  {order.execution_started_at ? (
                    <div style={{ marginTop: 6 }}>بدء التنفيذ: {fmtDateTime(order.execution_started_at)}</div>
                  ) : null}
                  {order.steps_progress && order.steps_progress.length > 0 ? (
                    <ul style={{ marginTop: 12, paddingRight: 18 }}>
                      {order.steps_progress.map((p) => (
                        <li key={p.id}>
                          {p.title}: {statusLabel(p.status)}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </section>
            ) : null}

            <section
              style={{
                borderTop: '2px solid #e2e8f0',
                paddingTop: 20,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <span style={{ fontSize: 15, color: '#64748b' }}>الإجمالي</span>
              <span style={{ fontSize: 26, fontWeight: 800, color: '#0369a1' }}>
                {Number(order.total ?? sectionGrand).toLocaleString('ar-EG')} ج.م
              </span>
            </section>

            <section
              style={{
                marginTop: 12,
                padding: 24,
                background: '#f0f9ff',
                borderRadius: 16,
                border: '1px solid #bae6fd',
              }}
            >
              <h2 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 8px', color: '#0f172a' }}>
                مسح الباركود ورمز QR
              </h2>
              <p style={{ margin: '0 0 20px', fontSize: 13, color: '#64748b', lineHeight: 1.5 }}>
                يُفضّل مسح الباركود الخطي من مسافة 10–20 سم بإضاءة جيدة. الرمز يعرض{' '}
                <strong style={{ fontFamily: 'ui-monospace, monospace', letterSpacing: '0.12em' }}>{barcodeText || '—'}</strong>
                {barcodeText ? ' (CODE128).' : ''}
              </p>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 28,
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    display: 'inline-block',
                    padding: '12px 16px',
                    background: '#ffffff',
                    borderRadius: 12,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                  }}
                >
                  {barcodeText ? (
                    <svg ref={barcodeRef} role="img" aria-label={`Barcode ${barcodeText}`} style={{ display: 'block', maxWidth: '100%', height: 'auto' }} />
                  ) : (
                    <span style={{ color: '#94a3b8', fontSize: 14 }}>لا يوجد باركود مسجّل</span>
                  )}
                </div>
                <div style={{ textAlign: 'center' }}>
                  <canvas ref={qrRef} style={{ display: 'block', borderRadius: 8, maxWidth: '100%' }} />
                  <span style={{ fontSize: 11, color: '#64748b', display: 'block', marginTop: 8, maxWidth: 260, wordBreak: 'break-all' }}>
                    رابط الصفحة العامة
                  </span>
                </div>
              </div>
              <div style={{ marginTop: 20, display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={printLabel}
                  style={{
                    padding: '12px 22px',
                    borderRadius: 12,
                    border: 'none',
                    background: '#0ea5e9',
                    color: '#fff',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: 15,
                  }}
                >
                  طباعة ملصق الباركود والـ QR
                </button>
              </div>
            </section>
          </div>
        </div>

        <p style={{ textAlign: 'center', marginTop: 24, fontSize: 12, color: '#94a3b8' }}>
          دراء للطباعة — صفحة عامة لأمر الشغل · {barcodeText || order.invoice_number}
        </p>
      </div>
    </div>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>{label}</div>
      <div style={{ fontWeight: 600 }}>{value}</div>
    </div>
  );
}

function fmtDate(iso: string): string {
  return formatPublicDate(iso);
}

function fmtDateTime(iso: string): string {
  return formatPublicDateTime(iso);
}

function SectionBlock({ section, index }: { section: WorkOrderSection; index: number }) {
  const parts = section.parts ?? [];
  const secTotal = parts.reduce((s, p) => s + (Number(p.total) || 0), 0);

  return (
    <div
      style={{
        marginBottom: 20,
        border: '1px solid #e2e8f0',
        borderRadius: 14,
        overflow: 'hidden',
        background: '#fff',
      }}
    >
      <div
        style={{
          padding: '14px 16px',
          background: '#f8fafc',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div style={{ fontWeight: 800, fontSize: 15 }}>{section.sectionTitle || `قسم ${index + 1}`}</div>
        <div style={{ fontSize: 14, color: '#0369a1', fontWeight: 700 }}>{secTotal.toLocaleString('ar-EG')} ج.م</div>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', textAlign: 'right' }}>
              <th style={{ padding: 10 }}>البيان</th>
              <th style={{ padding: 10 }}>الوصف</th>
              <th style={{ padding: 10 }}>الكمية</th>
              <th style={{ padding: 10 }}>سعر الوحدة</th>
              <th style={{ padding: 10 }}>الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((part: WorkOrderPart, pIdx: number) => (
              <tr key={pIdx} style={{ borderBottom: '1px solid #f1f5f9', verticalAlign: 'top' }}>
                <td style={{ padding: 10 }}>
                  <div style={{ fontWeight: 700 }}>{part.label || '—'}</div>
                  {(part.descriptionLines ?? []).filter((line) => !hideWorkOrderDescriptionLine(line.label)).map((line, li) => (
                    <div key={li} style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                      {line.label}: {line.value}
                    </div>
                  ))}
                </td>
                <td style={{ padding: 10, color: '#475569' }}>{part.notes || '—'}</td>
                <td style={{ padding: 10 }}>{Number(part.quantity || 0).toLocaleString('ar-EG')}</td>
                <td style={{ padding: 10 }}>{Number(part.unitPrice || 0).toLocaleString('ar-EG')} ج.م</td>
                <td style={{ padding: 10, fontWeight: 700 }}>{Number(part.total || 0).toLocaleString('ar-EG')} ج.م</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

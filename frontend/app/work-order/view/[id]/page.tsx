import type { Metadata } from 'next';
import WorkOrderPublicView, { type PublicWorkOrder } from '../work-order-public-view';

function getApiBase(): string {
  const backend = process.env.BACKEND_URL;
  if (backend && backend.startsWith('http')) {
    return `${backend.replace(/\/$/, '')}/api`;
  }
  const pub = process.env.NEXT_PUBLIC_API_URL;
  if (pub && pub.startsWith('http')) {
    return pub.replace(/\/$/, '');
  }
  return 'http://127.0.0.1:8000/api';
}

async function getPublicWorkOrder(id: string): Promise<PublicWorkOrder | null> {
  const base = getApiBase();
  const res = await fetch(`${base}/public/work-orders/${encodeURIComponent(id)}`, {
    next: { revalidate: 30 },
  });
  if (!res.ok) return null;
  return (await res.json()) as PublicWorkOrder;
}

function NotFound() {
  return (
    <div style={{ textAlign: 'center', padding: '4rem 1rem', fontFamily: 'Arial, sans-serif' }} dir="rtl">
      <p style={{ fontSize: '48px', marginBottom: '1rem' }}>404</p>
      <h1 style={{ fontSize: '20px', color: '#444', marginBottom: '0.5rem' }}>أمر الشغل غير موجود</h1>
      <p style={{ color: '#888', fontSize: '14px' }}>تعذر العثور على أمر الشغل أو الرابط غير صالح.</p>
    </div>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const order = await getPublicWorkOrder(id);
  return {
    title: order ? `${order.invoice_number} — أمر شغل — Dorra CRM` : 'أمر شغل غير موجود',
    description: order?.notes?.trim() ? order.notes.slice(0, 160) : 'تفاصيل أمر الشغل',
  };
}

export default async function WorkOrderPublicPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await getPublicWorkOrder(id);
  if (!order) {
    return <NotFound />;
  }
  return <WorkOrderPublicView order={order} />;
}

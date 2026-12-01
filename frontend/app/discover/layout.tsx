import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'استعلام منتج — Dorra CRM',
  description: 'ابحث عن منتج برمز الباركود (٦ أرقام)',
};

export default function DiscoverLayout({ children }: { children: ReactNode }) {
  return children;
}

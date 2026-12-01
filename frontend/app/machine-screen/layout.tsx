import type { ReactNode } from 'react'

/** Full viewport width — no dashboard sidebar max-width. */
export default function MachineScreenLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen w-full max-w-none overflow-x-hidden bg-slate-50">
      {children}
    </div>
  )
}

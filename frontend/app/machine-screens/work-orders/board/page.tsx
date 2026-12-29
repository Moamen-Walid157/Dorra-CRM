import { Suspense } from 'react'
import TrackingBoardPage from '@/components/dashboard/machine-screens/tracking-board/TrackingBoardPage'

export default function WorkOrdersTrackingBoardRoute() {
  return (
    <Suspense
      fallback={
        <div dir="rtl" className="min-h-screen bg-slate-50 px-4 py-6 text-slate-600">
          لوحة تتبع أوامر الشغل
        </div>
      }
    >
      <TrackingBoardPage />
    </Suspense>
  )
}

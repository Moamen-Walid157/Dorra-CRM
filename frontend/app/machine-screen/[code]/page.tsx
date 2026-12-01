'use client'

import { useParams } from 'next/navigation'
import MachineScreenView from '@/components/dashboard/machine-screens/MachineScreenView'
import { usePageAuth } from '@/hooks/use-page-auth'
import { AccessDenied } from '@/components/ui/access-denied'

export default function MachineScreenPage() {
  const { isAdmin, hasPermission, ready } = usePageAuth()
  const params = useParams()
  const raw = params?.code
  const segment = Array.isArray(raw) ? raw[0] : raw
  const machineCode = segment ? decodeURIComponent(segment) : ''

  if (!machineCode) {
    return (
      <div dir="rtl" className="flex min-h-screen w-full items-center justify-center p-8 text-slate-600">
        رابط الماكينة غير صالح.
      </div>
    )
  }

  if (
    ready &&
    !isAdmin &&
    !hasPermission('screens.machines_tracking') &&
    !hasPermission(`screens.machine.${machineCode}`)
  ) {
    return (
      <AccessDenied
        message={`ليس لديك صلاحية للوصول إلى شاشة الماكينة: ${machineCode}`}
      />
    )
  }

  return <MachineScreenView machineCode={machineCode} />
}

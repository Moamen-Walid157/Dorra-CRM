import { PermissionProvider } from '@/hooks/use-permissions'

export default function WorkOrderLayout({ children }: { children: React.ReactNode }) {
  return <PermissionProvider>{children}</PermissionProvider>
}

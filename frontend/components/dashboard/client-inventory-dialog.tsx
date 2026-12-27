"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Package } from "lucide-react"
import { MaterialInventory } from "@/components/dashboard/material-inventory"

interface ClientInventoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientId: number
  clientName: string
}

export function ClientInventoryDialog({
  open,
  onOpenChange,
  clientId,
  clientName,
}: ClientInventoryDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[85vh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto bg-background">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold">
            <Package className="h-6 w-6" />
            مخزون العميل — {clientName}
          </DialogTitle>
          <DialogDescription>
            خامات هذا العميل من نفس قائمة الخامات في إعدادات ما قبل الانتاج.
          </DialogDescription>
        </DialogHeader>
        {open && clientId ? (
          <MaterialInventory key={clientId} fixedClient={{ id: Number(clientId), name: clientName }} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

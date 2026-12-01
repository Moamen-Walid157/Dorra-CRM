import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#4e2775] focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[#4e2775] text-white hover:bg-[#7d4db5]",
        secondary:
          "border-transparent bg-[#24b094] text-white hover:bg-[#1d9078]",
        destructive:
          "border-transparent bg-red-500 text-white hover:bg-red-600",
        outline:
          "border-[#e2d8f0] text-[#4e2775] bg-transparent hover:bg-[#f0eaf8] hover:border-[#4e2775]",
        success:
          "border-transparent bg-[#e0f8f2] text-[#1a7a62] hover:bg-[#c8f2e8]",
        warning:
          "border-transparent bg-amber-100 text-amber-800 hover:bg-amber-200",
        danger:
          "border-transparent bg-red-100 text-red-700 hover:bg-red-200",
        "primary-soft":
          "border-[#d4c4ea] bg-[#f0eaf8] text-[#4e2775] hover:bg-[#e2d8f0]",
        "secondary-soft":
          "border-[#b8ece0] bg-[#e0f8f2] text-[#1d9078] hover:bg-[#c8f2e8]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }

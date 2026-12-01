import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold ring-offset-background transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "btn-primary-gradient shadow-[0_4px_14px_rgba(78,39,117,0.28)] hover:shadow-[0_6px_20px_rgba(78,39,117,0.4)]",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-red-600 hover:shadow-[0_4px_14px_rgba(239,68,68,0.3)] hover:-translate-y-0.5",
        outline:
          "border-2 border-[#e2d8f0] bg-white text-[#4e2775] hover:bg-[#f0eaf8] hover:border-[#4e2775] hover:shadow-[0_2px_8px_rgba(78,39,117,0.12)]",
        secondary:
          "btn-secondary-gradient shadow-[0_4px_14px_rgba(36,176,148,0.28)] hover:shadow-[0_6px_20px_rgba(36,176,148,0.4)]",
        ghost:
          "text-[#4e2775] hover:bg-[#f0eaf8] hover:text-[#4e2775]",
        link: "text-[#4e2775] underline-offset-4 hover:text-[#7d4db5] hover:underline p-0 h-auto",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-xl px-8 text-base",
        icon: "h-10 w-10 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }

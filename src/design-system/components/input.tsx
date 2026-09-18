import * as React from "react"

import { fieldVariants, type FieldVariant } from "@/design-system/components/field"
import { cn } from "@/lib/utils"

function Input({
  className,
  type,
  variant = "filled",
  ...props
}: React.ComponentProps<"input"> & { variant?: FieldVariant }) {
  return (
    <input
      type={type}
      data-slot="input"
      data-variant={variant}
      className={cn(
        "h-control w-full min-w-0 rounded-lg border border-transparent px-4 transition-colors outline-none file:inline-flex file:h-8 file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive",
        fieldVariants[variant],
        className
      )}
      {...props}
    />
  )
}

export { Input }

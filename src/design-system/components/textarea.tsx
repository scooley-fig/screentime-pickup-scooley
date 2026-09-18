import * as React from "react"

import { fieldVariants, type FieldVariant } from "@/design-system/components/field"
import { cn } from "@/lib/utils"

function Textarea({
  className,
  variant = "filled",
  ...props
}: React.ComponentProps<"textarea"> & { variant?: FieldVariant }) {
  return (
    <textarea
      data-slot="textarea"
      data-variant={variant}
      className={cn(
        "flex field-sizing-content min-h-24 w-full rounded-lg border border-transparent px-4 py-3 transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive",
        fieldVariants[variant],
        className
      )}
      {...props}
    />
  )
}

export { Textarea }

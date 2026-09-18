"use client";

import {
  MagnifyingGlassIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { Slot } from "radix-ui";

import { IconButton } from "@/design-system/components/icon-button";
import { cn } from "@/lib/utils";

const fieldClassName =
  "flex h-control w-full items-center gap-2 rounded-full bg-card px-4 text-muted-foreground transition-colors outline-none hover:bg-card-hover focus-visible:ring-3 focus-visible:ring-ring";

type SearchFieldProps = Omit<
  React.ComponentProps<"input">,
  "className" | "type"
> & {
  className?: string;
  onClear?: () => void;
  clearLabel?: string;
  asChild?: boolean;
  children?: React.ReactNode;
};

/** Browse search: input, or `asChild` to compose a link without a nested box. */
export function SearchField({
  className,
  onClear,
  clearLabel = "Clear search",
  value,
  asChild = false,
  children,
  ...inputProps
}: SearchFieldProps) {
  if (asChild) {
    return (
      <Slot.Root className={cn(fieldClassName, className)}>
        {children}
      </Slot.Root>
    );
  }

  const hasValue = typeof value === "string" && value.length > 0;

  return (
    <div className={cn("relative w-full", className)}>
      <MagnifyingGlassIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 size-icon -translate-y-1/2 text-muted-foreground"
      />
      <input
        {...inputProps}
        value={value}
        type="search"
        className={cn(
          fieldClassName,
          "pr-12 pl-12 text-foreground placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden",
        )}
      />
      {hasValue && onClear && (
        <IconButton
          type="button"
          size="compact"
          variant="ghost"
          icon={XMarkIcon}
          aria-label={clearLabel}
          onClick={onClear}
          className="absolute inset-y-0 right-2 my-auto"
        />
      )}
    </div>
  );
}

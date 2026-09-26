"use client";

import * as React from "react";
import {
  MagnifyingGlassIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

import { type FieldVariant } from "@/design-system/components/field";
import { IconButton } from "@/design-system/components/icon-button";
import { Input } from "@/design-system/components/input";
import { cn } from "@/lib/utils";

type SearchFieldProps = Omit<React.ComponentProps<"input">, "type"> & {
  variant?: FieldVariant;
  onClear?: () => void;
  clearLabel?: string;
};

/**
 * A text field with pill corners, a leading search icon, and a clear button
 * that appears once there is a value.
 */
export function SearchField({
  className,
  variant = "filled",
  onClear,
  clearLabel = "Clear search",
  value,
  defaultValue,
  disabled,
  onChange,
  ...props
}: SearchFieldProps) {
  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = React.useState(
    () => (typeof defaultValue === "string" ? defaultValue : ""),
  );
  const currentValue = isControlled ? String(value ?? "") : uncontrolledValue;
  const showClear = !disabled && currentValue.length > 0;

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    if (!isControlled) setUncontrolledValue(event.target.value);
    onChange?.(event);
  }

  function handleClear() {
    if (!isControlled) setUncontrolledValue("");
    onClear?.();
    onChange?.({
      target: { value: "" },
      currentTarget: { value: "" },
    } as React.ChangeEvent<HTMLInputElement>);
  }

  return (
    <div data-slot="search-field" className={cn("relative w-full", className)}>
      <MagnifyingGlassIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 z-10 size-icon -translate-y-1/2 text-muted-foreground"
      />
      <Input
        {...props}
        type="search"
        variant={variant}
        value={currentValue}
        disabled={disabled}
        onChange={handleChange}
        className="rounded-full pr-12 pl-12 [&::-webkit-search-cancel-button]:hidden"
      />
      {showClear && (
        <IconButton
          type="button"
          size="compact"
          variant="ghost"
          icon={XMarkIcon}
          aria-label={clearLabel}
          onClick={handleClear}
          className="absolute inset-y-0 right-2 z-10 my-auto"
        />
      )}
    </div>
  );
}

import type { ComponentType, ReactNode } from "react";

import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 px-6 py-16 text-center",
        className,
      )}
    >
      <span className="flex size-control items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Icon className="size-icon" />
      </span>
      <div className="flex flex-col gap-1">
        <p>{title}</p>
        <p className="max-w-xs text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

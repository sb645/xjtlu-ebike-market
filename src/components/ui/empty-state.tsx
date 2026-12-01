import { Inbox, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps extends Omit<ComponentProps<"div">, "title"> {
  /** Any Lucide icon component; defaults to `Inbox`. */
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  /** Optional action slot, typically a `<Button>` or `<Link>`. */
  action?: ReactNode;
  /** `compact` for in-table/in-card empties, `default` for full sections. */
  size?: "default" | "compact";
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  size = "default",
  className,
  ...props
}: EmptyStateProps) {
  const compact = size === "compact";
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "gap-2 px-4 py-8" : "gap-3 rounded-xl border border-dashed border-border bg-surface px-6 py-14",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex items-center justify-center rounded-full bg-canvas text-muted ring-1 ring-border",
          compact ? "size-9 [&_svg]:size-4" : "size-12 [&_svg]:size-5",
        )}
      >
        <Icon strokeWidth={1.75} />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className={cn("font-semibold text-ink", compact ? "text-sm" : "text-base")}>{title}</p>
        {description ? (
          <p className="text-sm leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

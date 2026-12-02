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
        compact
          ? "gap-2 px-4 py-8"
          : "relative isolate gap-3 overflow-hidden rounded-2xl border border-dashed border-border bg-surface/80 px-6 py-14",
        className,
      )}
      {...props}
    >
      {compact ? null : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-24 -z-10 mx-auto h-48 max-w-md rounded-full bg-[radial-gradient(closest-side,rgba(206,87,193,0.12),transparent)]"
        />
      )}
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex items-center justify-center rounded-2xl bg-surface text-iris",
          "shadow-[0_1px_2px_rgba(1,5,68,0.06),0_8px_20px_-10px_rgba(109,40,217,0.45)] ring-1 ring-border",
          compact ? "size-10 [&_svg]:size-4" : "size-12 [&_svg]:size-5",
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

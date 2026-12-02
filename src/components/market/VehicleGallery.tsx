"use client";

import { Bike, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { focusRingClass } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface VehicleGalleryProps {
  images: string[];
  title: string;
}

/**
 * Detail-page gallery: 4:3 stage + thumbnail strip. ←/→ (and Home/End) switch
 * photos while the stage or any thumbnail has focus; clicks work everywhere.
 */
export function VehicleGallery({ images, title }: VehicleGalleryProps) {
  const [index, setIndex] = useState(0);
  const count = images.length;

  if (count === 0) {
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-canvas text-muted">
        <Bike aria-hidden="true" strokeWidth={1.25} className="size-14 text-muted/60" />
        <p className="text-sm">卖家暂未上传实拍图</p>
      </div>
    );
  }

  const safeIndex = Math.min(index, count - 1);
  const go = (next: number) => setIndex(((next % count) + count) % count);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (count < 2) return;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => go(safeIndex - 1),
      ArrowRight: () => go(safeIndex + 1),
      Home: () => go(0),
      End: () => go(count - 1),
    };
    const action = actions[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  return (
    <section
      aria-roledescription="图集"
      aria-label={`${title} 实拍图集`}
      className="flex flex-col gap-3"
    >
      <div
        tabIndex={count > 1 ? 0 : -1}
        onKeyDown={handleKeyDown}
        className={cn(
          "group relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-canvas",
          focusRingClass,
        )}
        aria-label={count > 1 ? "按左右方向键切换图片" : undefined}
      >
        <img
          key={images[safeIndex]}
          src={images[safeIndex]}
          alt={`${title} 第 ${safeIndex + 1} 张实拍图`}
          className="size-full object-cover"
          decoding="async"
          fetchPriority={safeIndex === 0 ? "high" : "auto"}
        />

        {count > 1 ? (
          <>
            <StageButton side="left" onClick={() => go(safeIndex - 1)} label="上一张" />
            <StageButton side="right" onClick={() => go(safeIndex + 1)} label="下一张" />
            <span
              aria-live="polite"
              className="absolute right-3 bottom-3 rounded-md bg-ink/70 px-2 py-0.5 text-xs font-medium text-white tabular-nums"
            >
              {safeIndex + 1} / {count}
            </span>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        <ul aria-label="缩略图" className="grid grid-cols-5 gap-2 sm:grid-cols-6">
          {images.map((src, i) => (
            <li key={`${src}-${i}`}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                onKeyDown={handleKeyDown}
                aria-label={`查看第 ${i + 1} 张`}
                aria-current={i === safeIndex ? "true" : undefined}
                className={cn(
                  "block aspect-[4/3] w-full overflow-hidden rounded-lg border bg-canvas transition-[border-color,opacity]",
                  focusRingClass,
                  i === safeIndex
                    ? "border-brand ring-1 ring-brand"
                    : "border-border opacity-70 hover:opacity-100",
                )}
              >
                <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function StageButton({
  side,
  onClick,
  label,
}: {
  side: "left" | "right";
  onClick: () => void;
  label: string;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      tabIndex={-1}
      className={cn(
        "absolute top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface/90 text-ink shadow-sm transition-opacity",
        "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100",
        focusRingClass,
        side === "left" ? "left-3" : "right-3",
      )}
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  );
}

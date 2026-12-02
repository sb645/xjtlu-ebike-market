"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Bike, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { EASE_OUT_EXPO } from "@/components/motion/MotionPrimitives";
import { focusRingClass } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface VehicleGalleryProps {
  images: string[];
  title: string;
}

/**
 * Detail-page gallery: 4:3 stage + thumbnail strip. ←/→ (and Home/End) switch
 * photos while the stage or any thumbnail has focus; clicks work everywhere.
 * Photos crossfade (no crossfade on first paint, so the LCP image is instant).
 */
export function VehicleGallery({ images, title }: VehicleGalleryProps) {
  const [index, setIndex] = useState(0);
  const count = images.length;

  if (count === 0) {
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-iris/25 bg-[radial-gradient(circle_at_30%_20%,rgba(206,87,193,0.12),transparent_55%),linear-gradient(160deg,#f1effa,#e8e6f5)] text-muted">
        <Bike aria-hidden="true" strokeWidth={1.25} className="size-14 text-iris/40" />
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
          "group relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-border/80 bg-canvas shadow-[0_1px_2px_rgba(1,5,68,0.05),0_24px_60px_-36px_rgba(1,5,68,0.45)]",
          focusRingClass,
        )}
        aria-label={count > 1 ? "按左右方向键切换图片" : undefined}
      >
        <AnimatePresence initial={false}>
          <motion.img
            key={images[safeIndex]}
            src={images[safeIndex]}
            alt={`${title} 第 ${safeIndex + 1} 张实拍图`}
            className="absolute inset-0 size-full object-cover"
            decoding="async"
            fetchPriority={safeIndex === 0 ? "high" : "auto"}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
          />
        </AnimatePresence>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#010544]/35 to-transparent"
        />

        {count > 1 ? (
          <>
            <StageButton side="left" onClick={() => go(safeIndex - 1)} label="上一张" />
            <StageButton side="right" onClick={() => go(safeIndex + 1)} label="下一张" />
            <span
              aria-live="polite"
              className="absolute right-4 bottom-4 rounded-full border border-white/20 bg-[#010544]/55 px-2.5 py-0.5 text-xs font-medium text-white tabular-nums backdrop-blur-md"
            >
              {safeIndex + 1} / {count}
            </span>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        <ul aria-label="缩略图" className="grid grid-cols-5 gap-2 sm:grid-cols-6">
          {images.map((src, i) => {
            const active = i === safeIndex;
            return (
              <li key={`${src}-${i}`}>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  onKeyDown={handleKeyDown}
                  aria-label={`查看第 ${i + 1} 张`}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "relative block aspect-[4/3] w-full overflow-hidden rounded-xl border bg-canvas transition-[border-color,opacity,transform,box-shadow] duration-200",
                    focusRingClass,
                    active
                      ? "border-transparent opacity-100 shadow-[0_0_0_2px_#ffffff,0_0_0_4px_rgba(109,40,217,0.85),0_10px_20px_-12px_rgba(109,40,217,0.7)]"
                      : "border-border opacity-65 hover:-translate-y-0.5 hover:opacity-100",
                  )}
                >
                  <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                </button>
              </li>
            );
          })}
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
        "absolute top-1/2 z-10 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-white/85 text-brand shadow-[0_6px_18px_-8px_rgba(1,5,68,0.55)] backdrop-blur-md transition-[opacity,transform] duration-200 active:scale-95",
        "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100",
        focusRingClass,
        side === "left" ? "left-4" : "right-4",
      )}
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  );
}

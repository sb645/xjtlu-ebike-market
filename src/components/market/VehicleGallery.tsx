"use client";

import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import { Bike, ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { EASE_OUT_EXPO } from "@/components/motion/MotionPrimitives";
import { focusRingClass } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface VehicleGalleryProps {
  images: string[];
  title: string;
}

/** Magnification of the hover zoom viewport. */
const ZOOM = 2.5;
/** Half the lens size as a fraction of the stage (lens = 1 / ZOOM = 40%). */
const HALF = 1 / ZOOM / 2;
const LENS_SPRING = { stiffness: 700, damping: 50, mass: 0.35 } as const;

const clampCenter = (v: number) => Math.min(Math.max(v, HALF), 1 - HALF);

/**
 * Detail-page gallery: 4:3 stage + thumbnail strip. ←/→ (and Home/End) switch
 * photos while the stage or any thumbnail has focus; clicks work everywhere.
 * Photos crossfade (no crossfade on first paint, so the LCP image is instant).
 *
 * Desktop (`lg+`, mouse only) adds a Taobao-style dual-pane magnifier: a 40%
 * frosted lens follows the cursor over the stage while a 2.5× viewport pops out
 * to the right (over the sticky sidebar). The viewport image is `ZOOM × 100%`
 * of the box, so translating it by `(cx − HALF) × 100%` of its own size lands
 * the lens's top-left corner exactly at the viewport's top-left corner.
 * Hovering the prev/next buttons or leaving the stage pauses the zoom.
 */
export function VehicleGallery({ images, title }: VehicleGalleryProps) {
  const [index, setIndex] = useState(0);
  const [zooming, setZooming] = useState(false);
  const count = images.length;

  // Lens centre in [HALF, 1 − HALF]; springs keep the lens and the zoom pane in lockstep.
  const rawX = useMotionValue(0.5);
  const rawY = useMotionValue(0.5);
  const cx = useSpring(rawX, LENS_SPRING);
  const cy = useSpring(rawY, LENS_SPRING);
  const lensLeft = useTransform(cx, (v) => `${(v - HALF) * 100}%`);
  const lensTop = useTransform(cy, (v) => `${(v - HALF) * 100}%`);
  const shiftX = useTransform(cx, (v) => (v - HALF) * 100);
  const shiftY = useTransform(cy, (v) => (v - HALF) * 100);
  const zoomTransform = useMotionTemplate`translate3d(-${shiftX}%, -${shiftY}%, 0)`;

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

  function handleStagePointer(event: PointerEvent<HTMLDivElement>) {
    const onControl = (event.target as HTMLElement).closest("button") !== null;
    if (
      event.pointerType !== "mouse" ||
      onControl ||
      !window.matchMedia("(min-width: 1024px)").matches
    ) {
      if (zooming) setZooming(false);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nextX = clampCenter((event.clientX - rect.left) / rect.width);
    const nextY = clampCenter((event.clientY - rect.top) / rect.height);
    if (!zooming) {
      // Appear under the cursor instead of sweeping in from the last position.
      cx.jump(nextX);
      cy.jump(nextY);
      setZooming(true);
    }
    rawX.set(nextX);
    rawY.set(nextY);
  }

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
      <div className="relative">
        <div
          tabIndex={count > 1 ? 0 : -1}
          onKeyDown={handleKeyDown}
          onPointerEnter={handleStagePointer}
          onPointerMove={handleStagePointer}
          onPointerLeave={() => setZooming(false)}
          className={cn(
            "group relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-border/80 bg-canvas shadow-[0_1px_2px_rgba(1,5,68,0.05),0_24px_60px_-36px_rgba(1,5,68,0.45)]",
            zooming && "cursor-crosshair",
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

          <AnimatePresence>
            {zooming ? (
              <motion.div
                key="lens"
                aria-hidden="true"
                className="pointer-events-none absolute z-[5] h-[40%] w-[40%] rounded-xl border border-white/85 bg-white/20 shadow-[0_0_0_1px_rgba(206,87,193,0.45),0_10px_30px_-10px_rgba(1,5,68,0.55),inset_0_0_0_1px_rgba(255,255,255,0.25)] backdrop-blur-[1px]"
                style={{ left: lensLeft, top: lensTop }}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
              >
                <LensCorners />
                <span className="absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_2px_rgba(206,87,193,0.6)]" />
              </motion.div>
            ) : null}
          </AnimatePresence>

          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute bottom-4 left-4 hidden items-center gap-1.5 rounded-full border border-white/25 bg-[#010544]/55 px-2.5 py-1 text-xs font-medium text-white shadow-[0_6px_16px_-8px_rgba(1,5,68,0.6)] backdrop-blur-md transition-opacity duration-200 lg:inline-flex",
              zooming ? "opacity-0" : "opacity-100",
            )}
          >
            <ZoomIn className="size-3.5" />
            悬停放大看细节
          </span>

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

        <AnimatePresence>
          {zooming ? (
            <motion.div
              key="zoom-pane"
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-[calc(100%+1.5rem)] z-40 hidden aspect-[4/3] w-[400px] overflow-hidden rounded-3xl border border-white/90 bg-canvas shadow-[0_24px_60px_-16px_rgba(1,5,68,0.45),0_0_0_1px_rgba(109,40,217,0.16)] lg:block"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              style={{ transformOrigin: "left top" }}
            >
              <motion.img
                src={images[safeIndex]}
                alt=""
                decoding="async"
                className="absolute top-0 left-0 max-w-none object-cover"
                style={{
                  width: `${ZOOM * 100}%`,
                  height: `${ZOOM * 100}%`,
                  transform: zoomTransform,
                }}
              />
              <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#010544]/60 px-2.5 py-1 text-xs font-medium text-white tabular-nums shadow-[0_6px_16px_-8px_rgba(1,5,68,0.6)] backdrop-blur-md">
                <ZoomIn className="size-3.5" />
                细节放大 · {ZOOM}×
              </span>
            </motion.div>
          ) : null}
        </AnimatePresence>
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
                  <img
                    src={src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

/** Four orchid-tinted corner ticks framing the magnifier lens. */
function LensCorners() {
  const tick = "absolute size-3 border-white";
  return (
    <>
      <span className={cn(tick, "-top-px -left-px rounded-tl-xl border-t-2 border-l-2")} />
      <span className={cn(tick, "-top-px -right-px rounded-tr-xl border-t-2 border-r-2")} />
      <span className={cn(tick, "-bottom-px -left-px rounded-bl-xl border-b-2 border-l-2")} />
      <span className={cn(tick, "-right-px -bottom-px rounded-br-xl border-r-2 border-b-2")} />
    </>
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

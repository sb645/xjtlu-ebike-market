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
import { useEffect, useState, type KeyboardEvent, type PointerEvent } from "react";
import { EASE_OUT_EXPO } from "@/components/motion/MotionPrimitives";
import { focusRingClass } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface VehicleGalleryProps {
  images: string[];
  title: string;
}

/** True on-screen magnification: 1 stage px → 2.8 preview px on both axes. */
const MAGNIFICATION = 2.8;
/** Distance between the stage and the floating zoom pane (matches `lg:gap-8`). */
const GAP = 32;
/** Breathing room kept between the zoom pane and the viewport's right edge. */
const EDGE = 16;
/** Total horizontal/vertical border thickness (`border-2` on both sides with `content-box`). */
const PANE_BORDER_TOTAL = 4;
const LENS_SPRING = { stiffness: 700, damping: 50, mass: 0.35 } as const;

interface ZoomGeometry {
  stageW: number;
  stageH: number;
  lensW: number;
  lensH: number;
  /** Zoom pane size; always exactly `lens × MAGNIFICATION`. */
  paneW: number;
  paneH: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/**
 * Size the zoom pane from the room actually left to the right of the stage,
 * then derive the lens from the pane so the on-screen ratio is exactly
 * `MAGNIFICATION` no matter how wide the stage renders.
 */
function measureZoom(stage: HTMLElement, rect: DOMRect): ZoomGeometry | null {
  // Inner (padding-box) size: the photo and lens are positioned inside the 1px border.
  const stageW = stage.clientWidth;
  const stageH = stage.clientHeight;
  const roomRight = window.innerWidth - (rect.right + GAP) - EDGE - PANE_BORDER_TOTAL;
  if (roomRight < 240) return null;
  const previewW = Math.min(540, Math.floor(roomRight));
  const previewH = Math.min(Math.round(stageH), Math.max(460, Math.round(previewW * 1.05)));
  const lensW = Math.min(stageW * 0.65, previewW / MAGNIFICATION);
  const lensH = Math.min(stageH * 0.65, previewH / MAGNIFICATION);
  return {
    stageW,
    stageH,
    lensW,
    lensH,
    paneW: Math.round(lensW * MAGNIFICATION),
    paneH: Math.round(lensH * MAGNIFICATION),
  };
}

const sameGeometry = (a: ZoomGeometry | null, b: ZoomGeometry) =>
  a !== null &&
  a.stageW === b.stageW &&
  a.stageH === b.stageH &&
  a.paneW === b.paneW &&
  a.paneH === b.paneH;

/**
 * Detail-page gallery: 4:3 stage + thumbnail strip. ←/→ (and Home/End) switch
 * photos while the stage or any thumbnail has focus; clicks work everywhere.
 * Photos crossfade (no crossfade on first paint, so the LCP image is instant).
 *
 * Desktop (`lg+`, mouse only) adds a Taobao-style dual-pane magnifier. The
 * zoom pane is sized from the live room to the right of the stage (≤ 540px,
 * never overflowing the viewport) and the lens is `pane / MAGNIFICATION`, so
 * the pane shows the lens region at a true 2.8× on screen. The pane image is
 * the stage size × 2.8 (same aspect, so `object-cover` crops identically) and
 * is shifted by `lens top-left × 2.8`, landing the lens's top-left corner on
 * the pane's top-left corner pixel-for-pixel. The lens stays crystal clear;
 * the rest of the stage dims like a spotlight. Hovering the prev/next buttons
 * or leaving the stage pauses the zoom.
 */
export function VehicleGallery({ images, title }: VehicleGalleryProps) {
  const [index, setIndex] = useState(0);
  const [zooming, setZooming] = useState(false);
  const [geom, setGeom] = useState<ZoomGeometry | null>(null);
  const count = images.length;

  // Lens top-left in stage px; springs keep the lens and the zoom pane in lockstep.
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const lensX = useSpring(rawX, LENS_SPRING);
  const lensY = useSpring(rawY, LENS_SPRING);
  const shiftX = useTransform(lensX, (v) => v * MAGNIFICATION);
  const shiftY = useTransform(lensY, (v) => v * MAGNIFICATION);
  const zoomTransform = useMotionTemplate`translate3d(-${shiftX}px, -${shiftY}px, 0)`;

  useEffect(() => {
    if (!zooming) return;
    const dismiss = () => setZooming(false);
    window.addEventListener("scroll", dismiss, { passive: true, capture: true });
    window.addEventListener("resize", dismiss, { passive: true });
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [zooming]);

  if (count === 0) {
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-iris/25 bg-[radial-gradient(circle_at_30%_20%,rgba(206,87,193,0.12),transparent_55%),linear-gradient(160deg,#f1effa,#e8e6f5)] text-muted">
        <Bike aria-hidden="true" strokeWidth={1.25} className="size-14 text-iris/40" />
        <p className="text-sm">卖家暂未上传实拍图</p>
      </div>
    );
  }

  const safeIndex = Math.min(index, count - 1);
  const go = (next: number) => {
    setZooming(false);
    setIndex(((next % count) + count) % count);
  };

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
    const stage = event.currentTarget;
    const rect = stage.getBoundingClientRect();
    if (stage.clientWidth === 0 || stage.clientHeight === 0) return;
    const next = measureZoom(stage, rect);
    if (!next) {
      if (zooming) setZooming(false);
      return;
    }
    if (!sameGeometry(geom, next)) setGeom(next);
    const { stageW, stageH, lensW, lensH } = next;
    const pointerX = event.clientX - rect.left - stage.clientLeft;
    const pointerY = event.clientY - rect.top - stage.clientTop;
    const nextX = clamp(pointerX - lensW / 2, 0, Math.max(0, stageW - lensW));
    const nextY = clamp(pointerY - lensH / 2, 0, Math.max(0, stageH - lensH));
    if (!zooming) {
      // Appear under the cursor instead of sweeping in from the last position.
      lensX.jump(nextX);
      lensY.jump(nextY);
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
            {zooming && geom ? (
              <motion.div
                key="lens"
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 z-[5] rounded-xl border-[1.5px] border-white/95 bg-transparent shadow-[0_0_0_9999px_rgba(1,5,68,0.28),0_0_0_1px_rgba(206,87,193,0.55),0_0_22px_2px_rgba(206,87,193,0.35)]"
                style={{ x: lensX, y: lensY, width: geom.lensW, height: geom.lensH }}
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
          {zooming && geom ? (
            <motion.div
              key="zoom-pane"
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-[calc(100%+32px)] z-40 hidden overflow-hidden rounded-3xl border-2 border-white/95 bg-canvas shadow-[0_28px_70px_-16px_rgba(1,5,68,0.52),0_0_0_1px_rgba(109,40,217,0.22)] lg:block"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              style={{
                transformOrigin: "left top",
                width: geom.paneW,
                height: geom.paneH,
                boxSizing: "content-box",
              }}
            >
              <motion.img
                src={images[safeIndex]}
                alt=""
                decoding="async"
                className="absolute top-0 left-0 object-cover"
                style={{
                  width: geom.stageW * MAGNIFICATION,
                  height: geom.stageH * MAGNIFICATION,
                  maxWidth: "none",
                  transform: zoomTransform,
                }}
              />
              <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#010544]/60 px-2.5 py-1 text-xs font-medium text-white tabular-nums shadow-[0_6px_16px_-8px_rgba(1,5,68,0.6)] backdrop-blur-md">
                <ZoomIn className="size-3.5" />
                细节放大 · {MAGNIFICATION}×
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

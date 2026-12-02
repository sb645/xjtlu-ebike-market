"use client";

import {
  animate,
  motion,
  MotionConfig,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  type HTMLMotionProps,
  type Transition,
  type Variants,
} from "framer-motion";
import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*                                Motion tokens                               */
/* -------------------------------------------------------------------------- */

/** `cubic-bezier(0.22, 1, 0.36, 1)` — the house "ease-out-expo" curve. */
export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

/** Entrance choreography spring (cards, sections, panels). */
export const SPRING_SOFT: Transition = { type: "spring", stiffness: 260, damping: 24 };

/** Shared-element spring for sliding pills / indicators. */
export const SPRING_SNAPPY: Transition = { type: "spring", stiffness: 420, damping: 32 };

/** Default stagger between sibling entrances (seconds). */
export const STAGGER = 0.04;

/* -------------------------------------------------------------------------- */
/*                                  Provider                                  */
/* -------------------------------------------------------------------------- */

/**
 * Root motion context. `reducedMotion="user"` makes every Framer animation
 * honour `prefers-reduced-motion` (transforms/layout snap, opacity still fades).
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/* -------------------------------------------------------------------------- */
/*                                Spotlight card                              */
/* -------------------------------------------------------------------------- */

export interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  /** Spotlight radius in px. */
  size?: number;
  /** Spring-lift the card by a few pixels while hovered. */
  lift?: boolean;
  /** `dark` softens the surface sheen for Midnight tiles. */
  tone?: "light" | "dark";
}

/**
 * 21st.dev-style spotlight: a mouse-tracked radial aura painted on the card
 * border (masked padding ring) plus a faint surface sheen. Pointer position is
 * stored in motion values, so tracking never re-renders React. Overlays are
 * `pointer-events-none`; touch/pen input is ignored and Tailwind's `hover`
 * variants only apply on hover-capable devices.
 */
export function SpotlightCard({
  children,
  className,
  size = 320,
  lift = true,
  tone = "light",
}: SpotlightCardProps) {
  const x = useMotionValue(-size);
  const y = useMotionValue(-size);
  const ring = useMotionTemplate`radial-gradient(${size}px circle at ${x}px ${y}px, rgba(206,87,193,0.95), rgba(124,58,237,0.7) 26%, rgba(13,148,136,0.45) 50%, transparent 72%)`;
  const sheen = useMotionTemplate`radial-gradient(${Math.round(size * 0.85)}px circle at ${x}px ${y}px, ${
    tone === "dark" ? "rgba(255,255,255,0.09)" : "rgba(206,87,193,0.075)"
  }, transparent 65%)`;

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    x.set(event.clientX - rect.left);
    y.set(event.clientY - rect.top);
  }

  return (
    <motion.div
      onPointerMove={handlePointerMove}
      whileHover={lift ? { y: -3 } : undefined}
      transition={SPRING_SOFT}
      className={cn("group/spotlight relative isolate rounded-2xl", className)}
    >
      {children}
      <motion.div
        aria-hidden="true"
        className="xj-ring-mask pointer-events-none absolute inset-0 z-20 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/spotlight:opacity-100"
        style={{ backgroundImage: ring }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] opacity-0 transition-opacity duration-500 group-hover/spotlight:opacity-100"
        style={{ backgroundImage: sheen }}
      />
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Border beam                                */
/* -------------------------------------------------------------------------- */

export interface BorderBeamProps {
  className?: string;
  /** Length of the travelling comet in px. */
  size?: number;
  /** Seconds per lap. */
  duration?: number;
  /** Start offset in seconds (lets multiple beams interleave). */
  delay?: number;
  /** Must match the host's border radius in px. */
  radius?: number;
  borderWidth?: number;
  colorFrom?: string;
  colorTo?: string;
}

/**
 * CSS-only light beam gliding around a rounded container (`@keyframes
 * border-beam` + `offset-path`). Place inside a `relative` host; the beam is
 * clipped to a masked padding ring with `overflow-hidden`, so it can never add
 * horizontal scroll. Hidden under `prefers-reduced-motion`.
 */
export function BorderBeam({
  className,
  size = 180,
  duration = 10,
  delay = 0,
  radius = 24,
  borderWidth = 1.5,
  colorFrom = "#ce57c1",
  colorTo = "#7c3aed",
}: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "xj-ring-mask pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]",
        className,
      )}
      style={{ "--xj-ring-width": `${borderWidth}px` } as CSSProperties}
    >
      <div
        className="xj-beam"
        style={
          {
            width: size,
            backgroundImage: `linear-gradient(to left, ${colorFrom}, ${colorTo}, transparent)`,
            "--xj-beam-radius": `${radius}px`,
            "--xj-beam-duration": `${duration}s`,
            "--xj-beam-delay": `${-delay}s`,
          } as CSSProperties
        }
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Entrance choreography                              */
/* -------------------------------------------------------------------------- */

type MotionTag = "div" | "section" | "header" | "ul" | "ol" | "li" | "span" | "p";

type MotionElementProps = HTMLMotionProps<"div">;

/** Render a Framer element for a fixed set of tags (lint-safe, no dynamic components). */
function renderMotionTag(tag: MotionTag, props: MotionElementProps) {
  switch (tag) {
    case "section":
      return <motion.section {...(props as HTMLMotionProps<"section">)} />;
    case "header":
      return <motion.header {...(props as HTMLMotionProps<"header">)} />;
    case "ul":
      return <motion.ul {...(props as HTMLMotionProps<"ul">)} />;
    case "ol":
      return <motion.ol {...(props as HTMLMotionProps<"ol">)} />;
    case "li":
      return <motion.li {...(props as HTMLMotionProps<"li">)} />;
    case "span":
      return <motion.span {...(props as HTMLMotionProps<"span">)} />;
    case "p":
      return <motion.p {...(props as HTMLMotionProps<"p">)} />;
    default:
      return <motion.div {...props} />;
  }
}

export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: SPRING_SOFT },
};

type ChoreographyProps = Omit<
  MotionElementProps,
  "initial" | "animate" | "whileInView" | "viewport" | "variants" | "transition"
>;

export interface FadeInStaggerProps extends ChoreographyProps {
  as?: MotionTag;
  /** Start when scrolled into view (once) instead of on mount. */
  inView?: boolean;
  /** Seconds between children. */
  stagger?: number;
  /** Seconds before the first child. */
  delay?: number;
}

/**
 * Parent of a staggered entrance. Mount mode (`initial → animate`) is meant for
 * above-the-fold content; `inView` uses `viewport={{ once: true, amount: "some" }}`.
 */
export function FadeInStagger({
  as = "div",
  inView = false,
  stagger = STAGGER,
  delay = 0.04,
  ...props
}: FadeInStaggerProps) {
  const variants: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: stagger, delayChildren: delay } },
  };
  const trigger: MotionElementProps = inView
    ? { whileInView: "show", viewport: { once: true, amount: "some" } }
    : { animate: "show" };
  return renderMotionTag(as, { ...props, ...trigger, variants, initial: "hidden" });
}

export interface FadeInItemProps extends ChoreographyProps {
  as?: MotionTag;
  /** Vertical travel in px. */
  y?: number;
}

/** Child of `FadeInStagger`; inherits the parent's `hidden → show` state. */
export function FadeInItem({ as = "div", y = 14, ...props }: FadeInItemProps) {
  const variants: Variants =
    y === 14
      ? fadeUpVariants
      : { hidden: { opacity: 0, y }, show: { opacity: 1, y: 0, transition: SPRING_SOFT } };
  return renderMotionTag(as, { ...props, variants });
}

export interface MotionSectionProps extends ChoreographyProps {
  as?: MotionTag;
  /** Seconds before the entrance starts. */
  delay?: number;
  /** Vertical travel in px. */
  y?: number;
  /**
   * `inView` (default) reveals once when scrolled into view; `mount` animates
   * immediately — use it for above-the-fold items so they never wait on an
   * IntersectionObserver.
   */
  trigger?: "inView" | "mount";
}

/** Standalone reveal block (scroll-triggered once, or on mount). */
export function MotionSection({
  as = "section",
  delay = 0,
  y = 18,
  trigger = "inView",
  ...props
}: MotionSectionProps) {
  const target = { opacity: 1, y: 0 };
  const reveal: MotionElementProps =
    trigger === "mount"
      ? { animate: target }
      : { whileInView: target, viewport: { once: true, amount: "some" } };
  return renderMotionTag(as, {
    ...props,
    ...reveal,
    initial: { opacity: 0, y },
    transition: { ...SPRING_SOFT, delay },
  });
}

export interface RevealProps {
  children: ReactNode;
  className?: string;
  /**
   * Animate on mount. Pass `false` for the server-rendered first paint (e.g. the
   * initially selected tab) so content is never hidden before hydration.
   */
  active?: boolean;
  y?: number;
}

/** Mount-only fade-up used for tab panels and swapped content (no exit phase). */
export function Reveal({ children, className, active = true, y = 8 }: RevealProps) {
  return (
    <motion.div
      initial={active ? { opacity: 0, y } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_SOFT}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Sliding tab pill                             */
/* -------------------------------------------------------------------------- */

export interface SlidingTabPillProps {
  /** Unique per tab group (derive from `useId()`). */
  layoutId: string;
  className?: string;
  /** Radius in px — set via style so Framer can scale-correct it mid-flight. */
  radius?: number;
}

/**
 * Shared-element indicator. Render it inside the selected tab only; Framer
 * springs it between tabs (`stiffness: 420, damping: 32`). Keep the tab labels
 * in a `relative z-10` span and give the pill `z-0` so labels stay on top.
 */
export function SlidingTabPill({ layoutId, className, radius = 10 }: SlidingTabPillProps) {
  return (
    <motion.span
      aria-hidden="true"
      layoutId={layoutId}
      transition={SPRING_SNAPPY}
      style={{ borderRadius: radius }}
      className={cn("absolute inset-0", className)}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*                               Animated number                              */
/* -------------------------------------------------------------------------- */

function formatAnimatedValue(value: number, decimals: number, prefix: string, suffix: string) {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Number(safe.toFixed(decimals));
  const text = rounded.toLocaleString("zh-CN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${prefix}${text}${suffix}`;
}

export interface AnimatedNumberProps {
  value: number;
  /** Fraction digits kept while counting (default 0). */
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  /** Count duration in seconds. */
  duration?: number;
}

/**
 * Count-up numeral with tabular figures. Counts from 0 the first time it is in
 * view, then eases between later values (e.g. after a range switch). Frames are
 * written straight to the text node, so React never re-renders mid-count; under
 * reduced motion it jumps to the final value.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
  duration = 1.4,
}: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const displayed = useRef(0);
  const inView = useInView(ref, { once: true, amount: "some" });
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node || !inView) return;

    const write = (latest: number) => {
      displayed.current = latest;
      const text = formatAnimatedValue(latest, decimals, prefix, suffix);
      const textNode = node.firstChild;
      if (textNode && textNode.nodeType === Node.TEXT_NODE) {
        textNode.nodeValue = text;
      } else {
        node.textContent = text;
      }
    };

    if (reduceMotion) {
      write(value);
      return;
    }

    const controls = animate(displayed.current, value, {
      duration,
      ease: EASE_OUT_EXPO,
      onUpdate: write,
      onComplete: () => write(value),
    });
    return () => controls.stop();
  }, [inView, value, decimals, prefix, suffix, duration, reduceMotion]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {formatAnimatedValue(0, decimals, prefix, suffix)}
    </span>
  );
}

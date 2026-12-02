import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*                         Official XJTLU lockups (public/brand)              */
/* -------------------------------------------------------------------------- */

/**
 * Official XJTLU horizontal logo — Midnight Navy `#010544` artwork for LIGHT
 * surfaces (header, white cards). Intrinsic size 201 × 28.
 */
export function XjtluHeaderLogo({
  className,
  decorative = false,
}: {
  className?: string;
  /** Hide from assistive tech when an adjacent label already names the brand. */
  decorative?: boolean;
}) {
  return (
    <img
      src="/brand/xjtlu-header-logo.svg"
      alt={decorative ? "" : "西交利物浦大学 XJTLU"}
      aria-hidden={decorative || undefined}
      width={201}
      height={28}
      decoding="async"
      draggable={false}
      className={cn("h-6 w-auto select-none", className)}
    />
  );
}

/**
 * Official crest + bilingual wordmark (white artwork with Midnight details) for
 * DARK Midnight surfaces only — hero, auth showcase, footer. Intrinsic 207 × 37.
 */
export function XjtluCrestLockup({
  className,
  decorative = false,
}: {
  className?: string;
  decorative?: boolean;
}) {
  return (
    <img
      src="/brand/xjtlu-crest-light.svg"
      alt={decorative ? "" : "西交利物浦大学校徽与中英文校名"}
      aria-hidden={decorative || undefined}
      width={207}
      height={37}
      decoding="async"
      draggable={false}
      className={cn("h-9 w-auto select-none", className)}
    />
  );
}

/**
 * XJTLU 20th-anniversary motif (2006–2026 · 融合 SYNTEGRATION). Dark ink by
 * default; `inverted` renders it white for Midnight surfaces.
 */
export function Xjtlu20thMark({
  className,
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <img
      src="/brand/xjtlu-20th.svg"
      alt="西交利物浦大学建校二十周年标识 2006–2026"
      width={47}
      height={28}
      decoding="async"
      draggable={false}
      className={cn("h-7 w-auto select-none", inverted && "brightness-0 invert", className)}
    />
  );
}

/** 2px tri-tone XJTLU hairline: Midnight → Iris → Orchid → Jade. */
export function XjtluHairline({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("xj-hairline h-0.5 w-full", className)} />;
}

/* -------------------------------------------------------------------------- */
/*                   Central Building (中心楼) perforated lattice               */
/* -------------------------------------------------------------------------- */

const LATTICE_W = 1200;
const LATTICE_H = 640;
const CELL = 52;

const r0 = Math.round;
const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Deterministic facade generator. Staggered rows of elliptical perforations
 * swell into two "scholar-rock" voids — the Taihu-stone openings of XJTLU's
 * Central Building — and lean along a slow flow field. Built once per module.
 */
function buildPerforations(): string {
  const parts: string[] = [];
  const rows = Math.ceil(LATTICE_H / CELL) + 1;
  const cols = Math.ceil(LATTICE_W / CELL) + 1;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cx = col * CELL + (row % 2 === 1 ? CELL / 2 : 0);
      const cy = row * CELL + CELL / 2;
      const flow =
        0.5 + 0.5 * Math.sin(cx * 0.0085 + cy * 0.0045) * Math.cos(cy * 0.013 - cx * 0.0032);
      const voidA = Math.exp(-(((cx - 860) / 250) ** 2 + ((cy - 240) / 170) ** 2));
      const voidB = Math.exp(-(((cx - 290) / 230) ** 2 + ((cy - 480) / 150) ** 2));
      const t = Math.min(1, flow * 0.5 + voidA * 0.62 + voidB * 0.5);
      const rx = CELL * (0.05 + 0.4 * t);
      if (rx < 3.2) continue;
      const ry = rx * (0.56 + 0.3 * Math.cos(cx * 0.01 + cy * 0.02));
      const deg = 28 + 22 * Math.sin(cx * 0.006 - cy * 0.009);
      const theta = (deg * Math.PI) / 180;
      const dx = rx * Math.cos(theta);
      const dy = rx * Math.sin(theta);
      const arc = `a${r1(rx)} ${r1(ry)} ${r0(deg)} 1 0`;
      const ex = r0(2 * dx);
      const ey = r0(2 * dy);
      parts.push(`M${r0(cx - dx)} ${r0(cy - dy)}${arc} ${ex} ${ey}${arc} ${-ex} ${-ey}Z`);
    }
  }
  return parts.join("");
}

/** Crystalline facet lines — the façade's faceted panelisation. */
function buildFacets(): string {
  const parts: string[] = [];
  const run = 370;
  for (let x = -run; x <= LATTICE_W + run; x += 150) {
    parts.push(`M${x} 0L${x + run} ${LATTICE_H}`, `M${x} 0L${x - run} ${LATTICE_H}`);
  }
  return parts.join("");
}

const PERFORATIONS = buildPerforations();
const FACETS = buildFacets();

/**
 * Low-opacity architectural backdrop for Midnight sections, inspired by the
 * perforated, scholar-rock façade of XJTLU's Central Building (中心楼). Strokes
 * use `currentColor` and stay 1px at any scale; set colour/opacity via classes.
 */
export function CenterBuildingLattice({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${LATTICE_W} ${LATTICE_H}`}
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      className={cn("pointer-events-none overflow-hidden", className)}
    >
      <path
        d={FACETS}
        stroke="currentColor"
        strokeOpacity={0.45}
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={PERFORATIONS}
        stroke="currentColor"
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*                           Midnight ambient backdrop                        */
/* -------------------------------------------------------------------------- */

/**
 * Layered ambience for `#010544` surfaces: Orchid / Royal Iris / Jade radial
 * spotlights drifting slowly, the Central Building lattice, and a specular top
 * edge. Fully clipped (`overflow-hidden`) so it can never widen the page.
 */
export function MidnightAurora({
  className,
  lattice = true,
  latticeClassName,
}: {
  className?: string;
  lattice?: boolean;
  latticeClassName?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div className="absolute -top-[35%] -left-[18%] h-[90%] w-[70%] rounded-full bg-[radial-gradient(closest-side,rgba(206,87,193,0.42),rgba(206,87,193,0))] animate-aurora motion-reduce:animate-none" />
      <div className="absolute top-[5%] -right-[22%] h-[95%] w-[68%] rounded-full bg-[radial-gradient(closest-side,rgba(109,40,217,0.5),rgba(109,40,217,0))] animate-aurora [animation-delay:-6s] motion-reduce:animate-none" />
      <div className="absolute -bottom-[40%] left-[18%] h-[80%] w-[62%] rounded-full bg-[radial-gradient(closest-side,rgba(13,148,136,0.34),rgba(13,148,136,0))] animate-aurora [animation-delay:-12s] motion-reduce:animate-none" />
      {lattice ? (
        <CenterBuildingLattice
          className={cn(
            "absolute inset-0 size-full text-white opacity-[0.085] [mask-image:radial-gradient(ellipse_at_72%_35%,#000_15%,transparent_78%)]",
            latticeClassName,
          )}
        />
      ) : null}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />
    </div>
  );
}

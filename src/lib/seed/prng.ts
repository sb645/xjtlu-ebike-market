/**
 * Deterministic pseudo random number generator for seed data.
 *
 * `mulberry32` is a tiny 32-bit generator with good statistical quality for
 * simulation purposes. It uses only integer arithmetic (`Math.imul`, shifts),
 * so the same seed yields the same sequence on every JS engine and platform.
 */

/** Clamp `value` into the closed interval `[min, max]`. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export interface Prng {
  /** The normalized 32-bit unsigned seed this generator started from. */
  readonly seed: number;
  /** Uniform float in `[0, 1)`. */
  nextFloat(): number;
  /** Uniform float in `[min, max)`. */
  nextRange(min: number, max: number): number;
  /** Uniform integer in the closed interval `[min, max]`. */
  nextInt(min: number, max: number): number;
  /** `true` with probability `p`. */
  chance(p: number): boolean;
  /** Uniformly pick one element of a non-empty array. */
  pick<T>(items: readonly T[]): T;
  /** Pick one element proportionally to its non-negative weight. */
  weightedPick<T>(items: readonly T[], weight: (item: T, index: number) => number): T;
  /** Return a new Fisher–Yates shuffled copy (input is never mutated). */
  shuffle<T>(items: readonly T[]): T[];
  /** Clamp helper re-exposed for fluent call sites. */
  clamp(value: number, min: number, max: number): number;
  /**
   * Approximately normal sample (Irwin–Hall sum of 6 uniforms, rescaled to
   * unit variance). Bounded to ±~4.24σ, which avoids absurd outliers in seeds.
   */
  normalish(mean?: number, stdDev?: number): number;
}

/** Normalize any finite number into an unsigned 32-bit integer seed. */
export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 0x9e3779b9;
  return Math.trunc(seed) >>> 0;
}

export function createPrng(seed: number): Prng {
  const initial = normalizeSeed(seed);
  let state = initial;

  const nextFloat = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const nextInt = (min: number, max: number): number => {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return lo + Math.floor(nextFloat() * (hi - lo + 1));
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) throw new Error("prng.pick: cannot pick from an empty array");
    return items[Math.floor(nextFloat() * items.length)] as T;
  };

  const weightedPick = <T>(
    items: readonly T[],
    weight: (item: T, index: number) => number,
  ): T => {
    if (items.length === 0) throw new Error("prng.weightedPick: empty array");
    const weights = items.map((item, i) => Math.max(0, weight(item, i)));
    const total = weights.reduce((sum, w) => sum + w, 0);
    if (total <= 0) return pick(items);
    let threshold = nextFloat() * total;
    for (let i = 0; i < items.length; i += 1) {
      threshold -= weights[i] as number;
      if (threshold < 0) return items[i] as T;
    }
    return items[items.length - 1] as T;
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(nextFloat() * (i + 1));
      const tmp = copy[i] as T;
      copy[i] = copy[j] as T;
      copy[j] = tmp;
    }
    return copy;
  };

  const normalish = (mean = 0, stdDev = 1): number => {
    let sum = 0;
    for (let i = 0; i < 6; i += 1) sum += nextFloat();
    // Irwin–Hall(6): mean 3, variance 0.5 → rescale to N(0, 1)-ish.
    return mean + (sum - 3) * Math.SQRT2 * stdDev;
  };

  return {
    seed: initial,
    nextFloat,
    nextRange: (min, max) => min + nextFloat() * (max - min),
    nextInt,
    chance: (p) => nextFloat() < p,
    pick,
    weightedPick,
    shuffle,
    clamp,
    normalish,
  };
}

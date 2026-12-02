import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  MidnightAurora,
  Xjtlu20thMark,
  XjtluCrestLockup,
} from "@/components/brand/XjtluBrandMarks";
import { BorderBeam, FadeInItem, FadeInStagger } from "@/components/motion/MotionPrimitives";
import { cn } from "@/lib/utils";

export interface AuthShowcaseFeature {
  icon: LucideIcon;
  title: string;
  detail: string;
}

export interface AuthShowcaseProps {
  eyebrow: string;
  /** Large editorial statement (rendered as text, not a heading). */
  statement: ReactNode;
  description: string;
  features: readonly AuthShowcaseFeature[];
  className?: string;
}

/**
 * Midnight XJTLU brand panel for the split-screen auth pages: official crest,
 * 20th-anniversary mark, Central Building lattice, aurora light and three
 * capability cards. Purely presentational — it holds no form controls.
 */
export function AuthShowcase({
  eyebrow,
  statement,
  description,
  features,
  className,
}: AuthShowcaseProps) {
  return (
    <aside
      aria-label="平台亮点"
      className={cn(
        "relative isolate flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-brand p-6 text-white shadow-[0_40px_90px_-48px_rgba(1,5,68,0.9)] sm:p-8",
        className,
      )}
    >
      <MidnightAurora />
      <BorderBeam radius={24} size={220} duration={16} />

      <FadeInStagger className="relative flex h-full flex-col gap-8">
        <FadeInItem className="flex items-center justify-between gap-4">
          <XjtluCrestLockup className="h-8 sm:h-9" />
          <Xjtlu20thMark inverted className="h-7 opacity-80" />
        </FadeInItem>

        <FadeInItem className="space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-white/80 uppercase backdrop-blur-md">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-gradient-to-br from-[#e48ad9] to-[#2dd4bf]" />
            {eyebrow}
          </span>
          <p className="text-[28px] leading-[1.15] font-semibold tracking-[-0.03em] sm:text-4xl">
            {statement}
          </p>
          <p className="max-w-md text-sm leading-relaxed text-white/70">{description}</p>
        </FadeInItem>

        <FadeInItem as="ul" className="grid gap-3">
          {features.map(({ icon: Icon, title, detail }) => (
            <li key={title} className="xj-glass-dark flex gap-3.5 rounded-2xl p-4">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ce57c1]/40 via-[#7c3aed]/35 to-[#0d9488]/30 ring-1 ring-white/15">
                <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-white">{title}</span>
                <span className="mt-1 block text-xs leading-relaxed text-white/60">{detail}</span>
              </span>
            </li>
          ))}
        </FadeInItem>

        <FadeInItem className="mt-auto">
          <figure className="border-l-2 border-[#ce57c1]/70 pl-4">
            <blockquote className="text-lg font-semibold tracking-[-0.01em]">
              <span className="xj-gradient-text">Light and Wings</span>
            </blockquote>
            <figcaption className="mt-1 text-xs text-white/55">
              博学明道，笃行任事 · 西交利物浦大学校训
            </figcaption>
          </figure>
        </FadeInItem>
      </FadeInStagger>
    </aside>
  );
}

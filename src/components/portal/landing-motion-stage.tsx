"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { ArrowRight } from "lucide-react";
import { money } from "@/lib/domain";
import type { PublicPortalData } from "@/lib/portal";

const SAMPLE_RUBRIC_SCORES: readonly [number, number, number][] = [
  [92, 89, 95],
  [90, 93, 88],
  [94, 91, 96],
  [91, 94, 90],
];

/**
 * Scroll-reactive geometric Islamic 8-point Khatam (Rub el Hizb) vector accent.
 * Pure mathematical geometry using GPU-only transform rotation linked to scroll progress.
 */
export function IslamicGeometryScrollAccent({
  size = 240,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const rawRotate = useTransform(scrollYProgress, [0, 1], [0, 36]);
  const rotate = useSpring(rawRotate, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      aria-hidden="true"
      style={{ rotate: reducedMotion ? 0 : rotate }}
      className={`pointer-events-none select-none will-change-transform ${className}`}
    >
      <circle cx="100" cy="100" r="88" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 5" />
      <circle cx="100" cy="100" r="70" stroke="currentColor" strokeWidth="1" />
      <rect
        x="48"
        y="48"
        width="104"
        height="104"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.15"
      />
      <rect
        x="48"
        y="48"
        width="104"
        height="104"
        rx="2"
        transform="rotate(45 100 100)"
        stroke="currentColor"
        strokeWidth="1.15"
      />
      <polygon
        points="100,42 141,59 158,100 141,141 100,158 59,141 42,100 59,59"
        stroke="currentColor"
        strokeWidth="0.9"
      />
      <circle cx="100" cy="100" r="18" stroke="currentColor" strokeWidth="1.1" />
      <circle cx="100" cy="100" r="4" fill="currentColor" />
    </motion.svg>
  );
}

/**
 * Interactive Hero focal previewer: lets visitors inspect real program indicators
 * and illustrative automatic rapor scoring with Motion layoutId spring transitions.
 */
export function LandingMotionStage({ portalData }: { portalData: PublicPortalData }) {
  const programs = portalData.programs.slice(0, 4);
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (programs.length <= 1 || paused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % programs.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [programs.length, paused, prefersReducedMotion]);

  if (programs.length === 0) return null;

  const safeIdx = activeIdx % programs.length;
  const activeProgram = programs[safeIdx];
  const sampleScores = SAMPLE_RUBRIC_SCORES[safeIdx % SAMPLE_RUBRIC_SCORES.length];
  const avgScore = Math.round(
    (sampleScores[0] + sampleScores[1] + sampleScores[2]) / 3,
  );

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
    >
      {/* Subtle geometric ornament anchored behind upper-right corner */}
      <IslamicGeometryScrollAccent
        size={210}
        className="hidden sm:block absolute -top-12 -right-10 text-emeraldDeep/15 dark:text-amber-300/15"
      />

      <motion.div
        initial={{ opacity: 0.94, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 rounded-2xl border border-stone-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-none p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-200/80 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight">
                Indikator belajar
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800">
                
                Ilustrasi
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Contoh skor rubrik 0–100 dari catatan Ustadz/Ustadzah
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              Iuran / bln
            </span>
            <span className="font-heading font-extrabold text-sm theme-primary-text tabular-nums">
              {money(activeProgram.monthlyFee)}
            </span>
          </div>
        </div>

        {/* Program Switcher Tabs with Motion layoutId */}
        <div
          className="mt-4 grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 p-1 rounded-xl bg-sandWarm dark:bg-slate-950 border border-stone-200/80 dark:border-slate-800"
          role="tablist"
          aria-label="Pilih pratinjau program ngaji"
        >
          {programs.map((prog, idx) => {
            const isActive = idx === safeIdx;
            const shortLabel = prog.name.replace(/^Ngaji\s+/i, "");
            return (
              <button
                key={prog.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setPaused(true);
                  setActiveIdx(idx);
                }}
                className={`relative min-h-11 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors text-center sm:flex-1 ${
                  isActive
                    ? "text-white"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="hero-stage-tab"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg theme-primary-bg shadow-xs"
                  />
                )}
                <span className="relative z-10">{shortLabel}</span>
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-xs text-slate-600 dark:text-slate-300">{activeProgram.learningMethods.join(" · ")} · 2x / 3x per minggu</p>
        {/* Animated 3 Rubric Indicators */}
        <div className="mt-5" role="tabpanel" aria-label={activeProgram.name}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeProgram.id}
              initial={{ opacity: 0.7, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0.6, y: -4 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-3.5"
            >
              {activeProgram.indicators.slice(0, 3).map((indicator, idx) => {
                const score = sampleScores[idx] ?? 90;
                return (
                  <div key={indicator}>
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {indicator}
                      </span>
                      <span className="font-heading font-bold theme-primary-text tabular-nums shrink-0">
                        {score}/100
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
                      <motion.div
                        initial={{ scaleX: 0.18 }}
                        animate={{ scaleX: score / 100 }}
                        transition={{
                          type: "spring",
                          stiffness: 180,
                          damping: 26,
                          delay: idx * 0.05,
                        }}
                        className="h-full rounded-full theme-primary-bg origin-left"
                      />
                    </div>
                  </div>
                );
              })}

              <div className="pt-4 mt-4 border-t border-stone-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 block">
                    Rata-rata Rapor Contoh
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="font-heading font-extrabold text-lg theme-primary-text tabular-nums">
                      {avgScore}/100
                    </span>
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      • Mumtaz
                    </span>
                  </div>
                </div>
                <Link
                  href={`/daftar?program=${encodeURIComponent(activeProgram.id)}`}
                  className="group/cta inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl theme-soft-badge border text-xs font-bold hover:opacity-90 transition shrink-0"
                >
                  <span>Daftar Program Ini</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Award,
  CalendarClock,
  FileSpreadsheet,
  Sparkles,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { money } from "@/lib/domain";
import type { PublicPortalData } from "@/lib/portal";

const SAMPLE_RUBRIC_SCORES: readonly [number, number, number][] = [
  [92, 89, 95],
  [90, 93, 88],
  [94, 91, 96],
  [91, 94, 90],
];

/**
 * Safe kinetic line entrance: never hides text behind overflow clipping traps.
 */
export function KineticHeadingLine({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.span
      className={`block will-change-transform ${className}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.45,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </motion.span>
  );
}

/**
 * Smooth vertical word switcher for kinetic emphasis in headlines.
 */
export function KineticRotatingWord({
  words,
  intervalMs = 3000,
  className = "",
}: {
  words: readonly string[];
  intervalMs?: number;
  className?: string;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (words.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % words.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [words.length, intervalMs]);

  const current = words[index % words.length] ?? "";

  return (
    <span className={`inline-flex align-bottom ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={current}
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -10, opacity: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="inline-block will-change-transform"
        >
          {current}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * Kinetic text ticker for the Hero eyebrow subtitle.
 */
export function KineticEyebrowTicker({
  phrases,
  intervalMs = 3600,
}: {
  phrases: readonly string[];
  intervalMs?: number;
}) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (phrases.length <= 1) return;
    const timer = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % phrases.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [phrases.length, intervalMs]);

  const text = phrases[idx % phrases.length] ?? "";

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={text}
        initial={{ y: 6, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -6, opacity: 0 }}
        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300"
      >
        {text}
      </motion.span>
    </AnimatePresence>
  );
}

/**
 * Crisp section heading with clear typographic hierarchy (Eyebrow -> H2 -> Accent Rule -> Subtitle).
 * Always visible without overflow-clipping traps.
 */
export function KineticSectionHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0.92, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="text-left"
    >
      {eyebrow && (
        <span className="text-[11px] font-bold uppercase tracking-widest theme-primary-text block mb-1">
          {eyebrow}
        </span>
      )}
      <h2 className="font-heading font-extrabold text-xl sm:text-3xl text-slate-900 dark:text-white tracking-[-0.02em] leading-tight">
        {title}
      </h2>
      <motion.div
        initial={{ scaleX: 0.35 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="h-[3px] w-11 rounded-full bg-amber-400/90 mt-2 origin-left"
        aria-hidden="true"
      />
      {subtitle && (
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed max-w-lg">
          {subtitle}
        </p>
      )}
    </motion.div>
  );
}

/**
 * Smoothly animates integer score changes when switching programs.
 */
function AnimatedScoreCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    let frameId = 0;
    const start = display;
    const diff = value - start;
    if (diff === 0) return;

    const duration = 400;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + diff * eased));
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <span className="tabular-nums">{display}</span>;
}

/**
 * Interactive Hero rapor previewer with spring tab switches and animated rubric indicators.
 */
export function LandingMotionStage({ portalData }: { portalData: PublicPortalData }) {
  const programs = portalData.programs.slice(0, 5);
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (programs.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % programs.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [programs.length, paused]);

  if (programs.length === 0) return null;

  const safeIdx = activeIdx % programs.length;
  const activeProgram = programs[safeIdx];
  const sampleScores = SAMPLE_RUBRIC_SCORES[safeIdx % SAMPLE_RUBRIC_SCORES.length];
  const avgScore = Math.round(
    (sampleScores[0] + sampleScores[1] + sampleScores[2]) / 3,
  );
  const methods =
    activeProgram.learningMethods && activeProgram.learningMethods.length > 0
      ? activeProgram.learningMethods
      : ["Online", "Offline"];

  const ringRadius = 21;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - avgScore / 100);

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
    >
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 rounded-2xl sm:rounded-3xl border border-stone-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-soft-xl overflow-hidden"
      >
        {programs.length > 1 && (
          <div className="h-[3px] w-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
            <motion.div
              key={`${activeProgram.id}-${paused ? "paused" : "play"}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{
                duration: paused ? 0.2 : 5.2,
                ease: "linear",
              }}
              className="h-full theme-primary-bg origin-left opacity-85"
            />
          </div>
        )}

        <div className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-stone-200/80 dark:border-slate-800">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                  Pratinjau Penilaian Santri
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800">
                  <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                  PDF &amp; Excel
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Pilih program untuk melihat indikator penilaian
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Iuran / bln
              </span>
              <AnimatePresence mode="wait">
                <motion.span
                  key={activeProgram.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="font-heading font-extrabold text-sm sm:text-base theme-primary-text tabular-nums block"
                >
                  {money(activeProgram.monthlyFee)}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>

          <div
            className="mt-3.5 grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 p-1 rounded-xl bg-sandWarm dark:bg-slate-950 border border-stone-200/80 dark:border-slate-800"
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
                  className={`relative px-2.5 py-2 rounded-lg text-[11px] font-bold transition-colors text-center sm:flex-1 ${
                    isActive
                      ? "text-white"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="hero-stage-tab"
                      transition={{ type: "spring", stiffness: 440, damping: 32 }}
                      className="absolute inset-0 rounded-lg theme-primary-bg shadow-xs"
                    />
                  )}
                  <span className="relative z-10 truncate block">{shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeProgram.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 bg-stone-50 dark:bg-slate-800/60 px-3 py-2 rounded-xl border border-stone-200/70 dark:border-slate-700/70">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <CalendarClock className="w-3.5 h-3.5 theme-primary-text" aria-hidden="true" />
                    <span>2x / 3x pertemuan per minggu</span>
                  </span>
                  <span className="font-bold theme-primary-text">
                    {methods.join(" • ")}
                  </span>
                </div>

                {activeProgram.indicators.slice(0, 3).map((indicator, idx) => {
                  const score = sampleScores[idx] ?? 90;
                  return (
                    <div key={indicator}>
                      <div className="flex items-center justify-between gap-2 text-xs mb-1">
                        <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                          {indicator}
                        </span>
                        <span className="font-heading font-bold theme-primary-text tabular-nums shrink-0">
                          {score}/100
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
                        <motion.div
                          initial={{ scaleX: 0.12 }}
                          animate={{ scaleX: score / 100 }}
                          transition={{
                            type: "spring",
                            stiffness: 180,
                            damping: 22,
                            delay: idx * 0.06,
                          }}
                          className="h-full rounded-full theme-primary-bg origin-left"
                        />
                      </div>
                    </div>
                  );
                })}

                <div className="pt-3.5 mt-3.5 border-t border-stone-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
                      <svg className="w-11 h-11 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                        <circle
                          cx="28"
                          cy="28"
                          r={ringRadius}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="4.5"
                          className="text-stone-200 dark:text-slate-800"
                        />
                        <motion.circle
                          cx="28"
                          cy="28"
                          r={ringRadius}
                          fill="none"
                          stroke="var(--nc-primary)"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          animate={{ strokeDashoffset: ringOffset }}
                          transition={{ type: "spring", stiffness: 140, damping: 20 }}
                        />
                      </svg>
                      <span className="absolute font-heading font-extrabold text-xs theme-primary-text">
                        <AnimatedScoreCounter value={avgScore} />
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <FileSpreadsheet className="w-3 h-3" aria-hidden="true" />
                        <span>Nilai Akhir Contoh</span>
                      </span>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="font-heading font-extrabold text-sm text-slate-900 dark:text-white tabular-nums">
                          {avgScore}/100
                        </span>
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          • Mumtaz
                        </span>
                      </div>
                    </div>
                  </div>

                  <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}>
                    <Link
                      href={`/daftar?program=${encodeURIComponent(activeProgram.id)}`}
                      className="group/cta inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl theme-soft-badge border text-xs font-bold hover:opacity-90 transition shrink-0"
                    >
                      <span>Pilih Program</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
                    </Link>
                  </motion.div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Compact 3-Step Learning Flow with crisp horizontal hierarchy and zero wasted whitespace.
 */
export function LearningJourneyMotion() {
  const steps = [
    {
      num: "01",
      title: "Daftar 1 Menit",
      desc: "Pilih program & jadwal belajar, akun santri langsung aktif otomatis.",
      icon: UserPlus,
    },
    {
      num: "02",
      title: "Dipasangkan Pembina",
      desc: "Santri Putra bersama Ustadz, Santri Putri bersama Ustadzah.",
      icon: UserCheck,
    },
    {
      num: "03",
      title: "Rapor Otomatis",
      desc: "Catatan bacaan & skor setiap pertemuan siap diunduh PDF/Excel.",
      icon: Award,
    },
  ];

  return (
    <section className="py-7 sm:py-11 bg-white dark:bg-slate-950 border-b border-stone-200/80 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-5">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.num}
                initial={{ opacity: 0.92, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: 0.36,
                  delay: idx * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex items-start gap-3.5 p-4 rounded-2xl bg-sandWarm/75 dark:bg-slate-900/80 border border-stone-200/85 dark:border-slate-800"
              >
                <span className="w-10 h-10 rounded-xl theme-primary-bg text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider theme-accent-text tabular-nums">
                      Langkah {step.num}
                    </span>
                  </div>
                  <h3 className="font-heading font-extrabold text-base text-slate-900 dark:text-white leading-snug mt-0.5">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

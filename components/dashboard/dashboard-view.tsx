"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  FlaskConical,
  X,
  ExternalLink,
  CheckCircle2,
  Lock,
  Bookmark,
  Sparkles,
} from "lucide-react";
import { useProgress } from "@/lib/storage/progress";
import { getSavedPrompts } from "@/lib/storage/library";
import { getStorageItem, STORAGE_KEYS, CompareExperimentRecord } from "@/lib/storage/index";
import { getCurriculumStats } from "@/lib/dashboard/recommend";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";
import { CURRICULUM_MODULES } from "@/content/modules";
import { cn } from "@/lib/utils";

interface ExperimentTelemetryItem {
  techniqueId?: string;
  formatComplianceSpread?: { mean?: number };
  latencySpread?: { mean?: number };
  outputTokensSpread?: { mean?: number };
}

interface ProgressRingProps {
  percentage: number;
  strokeColor?: string;
  size?: number;
}

function ProgressRing({
  percentage,
  strokeColor = "stroke-ultramarine",
  size = 68,
}: ProgressRingProps) {
  const prefersReduced = useReducedMotion();
  const radius = size >= 100 ? 42 : size >= 64 ? 26 : 18;
  const strokeWidth = size >= 100 ? 8 : size >= 64 ? 5 : 3.5;
  const circumference = 2 * Math.PI * radius;
  const clampedPercent = Math.min(100, Math.max(0, percentage));
  const offset = circumference - (clampedPercent / 100) * circumference;
  const center = size / 2;

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg
        className="-rotate-90 transform"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          className="stroke-navy/10"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <motion.circle
          cx={center}
          cy={center}
          r={radius}
          className={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={prefersReduced ? { duration: 0 } : { duration: 0.8, ease: "easeOut" }}
          strokeLinecap="round"
          fill="transparent"
        />
      </svg>

      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-mono text-xs font-bold text-navy">{clampedPercent}%</span>
      </div>
    </div>
  );
}

export function DashboardView() {
  const { progress, isHydrated } = useProgress();
  const [selectedExperiment, setSelectedExperiment] = useState<CompareExperimentRecord | null>(null);

  const stats = useMemo(() => getCurriculumStats(progress), [progress]);

  // 1. Welcome sentence derived from real progress
  const welcomeSentence = useMemo(() => {
    if (stats.completedLessons === 0) {
      return `Welcome to PromptForge. Start your first lesson across ${CURRICULUM_MODULES.length} hands-on modules.`;
    }
    if (stats.completedLessons >= stats.totalLessons) {
      return `You finished all ${stats.totalLessons} lessons across ${CURRICULUM_MODULES.length} modules.`;
    }
    return `You have finished ${stats.completedLessons} of ${stats.totalLessons} lessons (${stats.completionPercentage}% complete).`;
  }, [stats]);

  // 2. Continue button: first incomplete lesson
  const nextStep = useMemo(() => {
    for (const m of CURRICULUM_MODULES) {
      for (const l of m.lessons) {
        if (!progress.completedLessonIds.includes(l.id)) {
          return {
            module: m,
            lesson: l,
            lessonHref: `/academy/${m.id}/${l.id}`,
          };
        }
      }
    }
    return null;
  }, [progress.completedLessonIds]);

  // 3. 12 Module Progress Rings from modules.ts + localStorage
  const moduleRingsData = useMemo(() => {
    return CURRICULUM_MODULES.map((m) => {
      const completedCount = m.lessons.filter((l) =>
        progress.completedLessonIds.includes(l.id)
      ).length;
      const totalCount = m.lessons.length;
      const percentage = Math.min(100, Math.round((completedCount / (totalCount || 1)) * 100));
      return {
        module: m,
        completedCount,
        totalCount,
        percentage,
        isCompleted: percentage === 100,
      };
    });
  }, [progress.completedLessonIds]);

  // 4. Last three experiments from localStorage
  const recentExperiments = useMemo(() => {
    if (!isHydrated) return [];
    const exps = getStorageItem(STORAGE_KEYS.COMPARE_EXPERIMENTS);
    if (!Array.isArray(exps) || exps.length === 0) {
      return [];
    }
    return (exps as CompareExperimentRecord[]).slice(-3).reverse();
  }, [isHydrated]);

  // 5. Data-driven badges
  const unlockedBadgesCount = useMemo(
    () => moduleRingsData.filter((m) => m.isCompleted).length,
    [moduleRingsData]
  );

  // 6. Saved prompts count linking to My Prompts
  const savedPromptsCount = useMemo(() => {
    if (!isHydrated) return 0;
    try {
      return getSavedPrompts().length;
    } catch {
      return 0;
    }
  }, [isHydrated]);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16 space-y-14">
      {/* 1. Welcome sentence from real progress */}
      <section aria-labelledby="dashboard-welcome" className="space-y-2">
        <h1
          id="dashboard-welcome"
          className="font-sans text-3xl sm:text-4xl font-black tracking-tight text-navy"
        >
          Dashboard
        </h1>
        <p className="text-base sm:text-lg text-navy/75 max-w-[65ch] leading-relaxed">
          {welcomeSentence}
        </p>
      </section>

      {/* 2. Continue button: the next lesson, one clear primary action */}
      <section aria-labelledby="continue-heading">
        <div className="rounded-2xl border border-navy/10 bg-white p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 id="continue-heading" className="font-sans text-xl font-bold text-navy">
              {nextStep ? "Continue learning" : "All lessons finished"}
            </h2>
            <p className="text-sm text-navy/70">
              {nextStep
                ? `Module ${nextStep.module.number}: ${nextStep.lesson.title}`
                : "You completed every lesson. Open a lab to test your own prompts."}
            </p>
          </div>

          <Link
            href={nextStep ? nextStep.lessonHref : "/labs"}
            className="inline-flex items-center justify-center rounded-xl bg-ultramarine px-6 py-3 text-sm font-bold text-white shadow-xs hover:bg-ultramarine/90 transition-colors shrink-0"
          >
            {nextStep ? "Continue" : "Open Labs"}
          </Link>
        </div>
      </section>

      {/* 3. Twelve progress rings, from modules.ts */}
      <section aria-labelledby="rings-heading" className="space-y-5">
        <div className="space-y-1">
          <h2 id="rings-heading" className="font-sans text-xl font-bold text-navy">
            Module progress
          </h2>
          <p className="text-sm text-navy/70">
            Your progress across all {CURRICULUM_MODULES.length} modules. Click any module to open its lessons.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {moduleRingsData.map((item) => (
            <Link
              key={item.module.id}
              href={`/academy/${item.module.id}`}
              className="flex flex-col items-center justify-between rounded-2xl border border-navy/10 bg-white p-4 text-center shadow-xs transition-colors hover:border-ultramarine/40"
            >
              <div className="w-full flex items-center justify-between text-xs font-mono text-navy/60 mb-2">
                <span className="font-bold text-navy">M{String(item.module.number).padStart(2, "0")}</span>
                {item.isCompleted ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-mint-700" />
                ) : (
                  <span>
                    {item.completedCount}/{item.totalCount}
                  </span>
                )}
              </div>

              <ProgressRing
                percentage={item.percentage}
                size={68}
                strokeColor={item.isCompleted ? "stroke-mint" : "stroke-ultramarine"}
              />

              <h3 className="mt-3 font-sans text-xs font-bold text-navy line-clamp-2" title={item.module.title}>
                {item.module.title}
              </h3>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Last three experiments */}
      <section aria-labelledby="experiments-heading" className="space-y-5">
        <div className="space-y-1">
          <h2 id="experiments-heading" className="font-sans text-xl font-bold text-navy">
            Last three experiments
          </h2>
          <p className="text-sm text-navy/70">
            Recent prompt comparisons you ran in the labs.
          </p>
        </div>

        {recentExperiments.length === 0 ? (
          <div className="rounded-2xl border border-navy/10 bg-white p-8 text-center space-y-3 shadow-xs">
            <p className="text-sm font-semibold text-navy">
              You have not run any experiments yet.
            </p>
            <p className="text-sm text-navy/65">
              Compare two prompting techniques side by side to see speed, length, and quality.
            </p>
            <div className="pt-1">
              <Link
                href="/labs/compare"
                className="inline-flex items-center justify-center rounded-xl bg-ultramarine px-5 py-2.5 text-xs font-bold text-white hover:bg-ultramarine/90 transition-colors"
              >
                Run an experiment
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recentExperiments.map((exp) => (
              <div
                key={exp.id}
                className="flex flex-col justify-between rounded-2xl border border-navy/10 bg-white p-6 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-bold text-ultramarine">{exp.model}</span>
                    <span className="text-navy/50" suppressHydrationWarning>
                      {new Date(exp.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                  <h3 className="font-sans text-sm font-bold text-navy line-clamp-2">
                    {exp.task || "Prompt comparison"}
                  </h3>
                  <div className="space-y-2 pt-1">
                    {exp.results?.slice(0, 2).map((rawRes, rIdx) => {
                      const res = rawRes as ExperimentTelemetryItem;
                      const compliance = Math.round((res.formatComplianceSpread?.mean ?? 0.8) * 100);
                      const latency = Math.round(res.latencySpread?.mean ?? 500);
                      return (
                        <div key={rIdx} className="space-y-1 font-mono text-xs">
                          <div className="flex justify-between text-navy/80">
                            <span className="font-semibold">{res.techniqueId}</span>
                            <span>{compliance}% · {latency}ms</span>
                          </div>
                          <div className="h-1.5 w-full bg-navy/10 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-ultramarine rounded-full"
                              style={{ width: `${Math.max(10, compliance)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedExperiment(exp)}
                  className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-navy/15 bg-daylight py-2 text-xs font-bold text-navy hover:border-ultramarine/40 hover:text-ultramarine transition-colors"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  <span>View details</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Badges */}
      <section id="badges" aria-labelledby="badges-heading" className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h2 id="badges-heading" className="font-sans text-xl font-bold text-navy">
              Badges
            </h2>
            <p className="text-sm text-navy/70">
              Finish all lessons in a module to unlock its badge ({unlockedBadgesCount} of {moduleRingsData.length} unlocked).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {moduleRingsData.map((item) => (
            <div
              key={`badge-${item.module.id}`}
              className={cn(
                "rounded-2xl p-4 border flex flex-col justify-between gap-3",
                item.isCompleted
                  ? "bg-white border-marigold/50 shadow-xs"
                  : "bg-white/60 border-navy/10 opacity-75"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-navy">
                  M{String(item.module.number).padStart(2, "0")}
                </span>
                {item.isCompleted ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-marigold/20 px-2 py-0.5 font-mono text-[11px] font-bold text-navy">
                    <Sparkles className="h-3 w-3 text-marigold-600" />
                    Unlocked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-navy/50">
                    <Lock className="h-3 w-3" />
                    Locked
                  </span>
                )}
              </div>

              <div className="space-y-0.5">
                <h3 className="font-sans text-xs font-bold text-navy line-clamp-1">
                  {item.module.title}
                </h3>
                <p className="font-mono text-[11px] text-navy/60">
                  {item.isCompleted ? "Completed" : `${item.completedCount}/${item.totalCount} lessons`}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Saved prompts count linking to My Prompts */}
      <section aria-labelledby="saved-prompts-heading">
        <div className="rounded-2xl border border-navy/10 bg-white p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-ultramarine/10 text-ultramarine shrink-0">
              <Bookmark className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 id="saved-prompts-heading" className="font-sans text-xl font-bold text-navy">
                My Prompts ({savedPromptsCount} saved)
              </h2>
              <p className="text-sm text-navy/70">
                Prompts you saved. Compare versions or restore an older one.
              </p>
            </div>
          </div>

          <Link
            href="/my-prompts"
            className="inline-flex items-center justify-center rounded-xl border border-navy/15 bg-daylight px-5 py-2.5 text-sm font-bold text-navy hover:border-ultramarine/40 hover:text-ultramarine transition-colors shrink-0"
          >
            Open My Prompts
          </Link>
        </div>
      </section>

      {/* Drawer for Experiment Details */}
      <AnimatePresence>
        {selectedExperiment && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            className="fixed inset-0 z-50 flex justify-end"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedExperiment(null)}
              className="fixed inset-0 bg-navy/40 backdrop-blur-sm"
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: "0%" }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-navy/10 bg-daylight p-8 shadow-2xl overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-navy/10 pb-4">
                <h3 id="drawer-title" className="font-sans text-lg font-bold text-navy">
                  Experiment Details
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedExperiment(null)}
                  className="rounded-lg p-1.5 text-navy/60 hover:bg-navy/5 hover:text-navy"
                  aria-label="Close details drawer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-6 space-y-6">
                <div>
                  <span className="font-mono text-xs text-navy/60 block mb-1">Task</span>
                  <p className="font-sans text-base font-semibold text-navy">
                    {selectedExperiment.task}
                  </p>
                </div>

                <div className="space-y-3">
                  {selectedExperiment.results?.map((rawItem, i: number) => {
                    const res = rawItem as ExperimentTelemetryItem;
                    return (
                      <div key={i} className="rounded-xl border border-navy/10 bg-white p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-navy">
                            {res.techniqueId}
                          </span>
                          <span className="font-mono text-xs font-bold text-mint-700">
                            {Math.round((res.formatComplianceSpread?.mean ?? 1) * 100)}% format match
                          </span>
                        </div>
                        <div className="flex gap-6 text-xs font-mono text-navy/70">
                          <span>Latency: {Math.round(res.latencySpread?.mean ?? 0)} ms</span>
                          <span>Tokens: {Math.round(res.outputTokensSpread?.mean ?? 0)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Link
                  href="/labs/compare"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ultramarine px-5 py-3 text-xs font-bold text-white hover:bg-ultramarine/90 transition-colors"
                >
                  <span>Open in Comparison Lab</span>
                  <ExternalLink className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

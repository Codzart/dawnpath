"use client";

/**
 * DAWNPATH.SOLAR — GradeBadge
 *
 * Circular opportunity-grade badge used in lead packets, admin tables, and
 * partner dashboards. The grade letter sits in the center; an SVG ring uses
 * `stroke-dasharray` to indicate the score (0–100). Color coding:
 *   A grades → dawn-gold
 *   B grades → dawn-cyan
 *   C       → dawn-muted
 *   Review Needed → dawn-danger
 */

import * as React from "react";
import { cn } from "@/lib/utils";

export type Grade = "A+" | "A" | "A-" | "B+" | "B" | "B-" | "C" | "Review Needed";

export interface GradeBadgeProps {
  grade: Grade;
  score?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeMap = {
  sm: { box: 44, stroke: 4, font: "text-xs", scoreFont: "text-[8px]" },
  md: { box: 64, stroke: 5, font: "text-base", scoreFont: "text-[10px]" },
  lg: { box: 88, stroke: 6, font: "text-2xl", scoreFont: "text-xs" },
} as const;

function gradeColor(grade: Grade): { ring: string; label: string } {
  if (grade.startsWith("A")) {
    return { ring: "#f5b642", label: "text-dawn-ivory" };
  }
  if (grade.startsWith("B")) {
    return { ring: "#16c8f3", label: "text-dawn-ivory" };
  }
  if (grade === "C") {
    return { ring: "#9fb2c2", label: "text-dawn-ivory" };
  }
  return { ring: "#ff6b5f", label: "text-dawn-ivory" };
}

export function GradeBadge({
  grade,
  score,
  size = "md",
  className,
}: GradeBadgeProps) {
  const s = sizeMap[size];
  const { ring, label } = gradeColor(grade);
  const radius = (s.box - s.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = typeof score === "number" ? Math.max(0, Math.min(100, score)) : 0;
  const dash = (pct / 100) * circumference;

  const centerLabel =
    grade === "Review Needed" ? "RN" : grade.replace("+", "").replace("-", "");

  return (
    <div
      className={cn("inline-flex flex-col items-center justify-center", className)}
      style={{ width: s.box }}
    >
      <div className="relative" style={{ width: s.box, height: s.box }}>
        <svg
          width={s.box}
          height={s.box}
          viewBox={`0 0 ${s.box} ${s.box}`}
          className="-rotate-90"
          aria-hidden
        >
          <circle
            cx={s.box / 2}
            cy={s.box / 2}
            r={radius}
            fill="rgba(7,24,39,0.85)"
            stroke="rgba(255,255,255,0.10)"
            strokeWidth={s.stroke}
          />
          <circle
            cx={s.box / 2}
            cy={s.box / 2}
            r={radius}
            fill="none"
            stroke={ring}
            strokeWidth={s.stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference}`}
            style={{ filter: `drop-shadow(0 0 4px ${ring}66)` }}
          />
        </svg>
        <div
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center",
            label,
            s.font,
            "font-semibold leading-none"
          )}
        >
          <span>{centerLabel}</span>
        </div>
      </div>
      {typeof score === "number" && (
        <div
          className={cn(
            "mt-1 font-mono text-dawn-muted tabular-nums",
            s.scoreFont
          )}
        >
          {Math.round(score)}/100
        </div>
      )}
    </div>
  );
}

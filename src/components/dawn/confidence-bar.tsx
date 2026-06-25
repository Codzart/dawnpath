"use client";

/**
 * DAWNPATH.SOLAR — ConfidenceBar
 *
 * Simple linear confidence bar. Renders an optional label above the bar and a
 * colored fill whose width equals `value`%. Used for confidence scores across
 * the discover flow, lead packets, and admin panels.
 */

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ConfidenceBarProps {
  value: number;
  label?: string;
  color?: "cyan" | "gold" | "success" | "danger";
  className?: string;
  /** Show the numeric value at the right of the label row. */
  showValue?: boolean;
}

const colorMap: Record<NonNullable<ConfidenceBarProps["color"]>, string> = {
  cyan: "bg-dawn-cyan",
  gold: "bg-dawn-gold",
  success: "bg-dawn-success",
  danger: "bg-dawn-danger",
};

const glowMap: Record<NonNullable<ConfidenceBarProps["color"]>, string> = {
  cyan: "shadow-[0_0_10px_rgba(22,200,243,0.45)]",
  gold: "shadow-[0_0_10px_rgba(245,182,66,0.45)]",
  success: "shadow-[0_0_10px_rgba(73,211,138,0.45)]",
  danger: "shadow-[0_0_10px_rgba(255,107,95,0.45)]",
};

export function ConfidenceBar({
  value,
  label,
  color = "cyan",
  className,
  showValue = true,
}: ConfidenceBarProps) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("w-full", className)}>
      {(label || showValue) && (
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          {label ? (
            <span className="text-xs font-medium uppercase tracking-wider text-dawn-muted">
              {label}
            </span>
          ) : (
            <span />
          )}
          {showValue && (
            <span className="font-mono text-xs tabular-nums text-dawn-ivory">
              {Math.round(pct)}%
            </span>
          )}
        </div>
      )}
      <div
        className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/8"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || "confidence"}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-700 ease-out",
            colorMap[color],
            glowMap[color]
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

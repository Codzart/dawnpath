"use client";

/**
 * DAWNPATH.SOLAR — GlassCard
 *
 * A small wrapper that applies the `.dawn-glass` (or `.dawn-glass-2`) panel
 * surface plus optional gold/cyan glow rings. Use to compose the various
 * panels, cards, and readouts that make up the Dawn UI.
 */

import * as React from "react";
import { cn } from "@/lib/utils";

export interface GlassCardProps extends React.ComponentProps<"div"> {
  variant?: "panel" | "panel-2";
  glow?: "gold" | "cyan" | "none";
  padding?: "none" | "sm" | "md" | "lg";
}

const paddingMap: Record<NonNullable<GlassCardProps["padding"]>, string> = {
  none: "p-0",
  sm: "p-3",
  md: "p-5",
  lg: "p-7",
};

const glowMap: Record<NonNullable<GlassCardProps["glow"]>, string> = {
  none: "",
  gold: "dawn-glow-gold",
  cyan: "dawn-glow-cyan",
};

export function GlassCard({
  variant = "panel",
  glow = "none",
  padding = "md",
  className,
  children,
  ...props
}: GlassCardProps) {
  return (
    <div
      className={cn(
        "rounded-xl",
        variant === "panel" ? "dawn-glass" : "dawn-glass-2",
        glowMap[glow],
        paddingMap[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

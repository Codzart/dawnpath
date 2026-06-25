"use client";

/**
 * DAWNPATH.SOLAR — Logo
 *
 * Brand mark: "DAWNPATH" in the dawn-headline serif, with ".SOLAR" in dawn-gold.
 * The full variant also renders a small SVG mark — a circular pre-dawn horizon
 * with a rising sun arc and a golden path line.
 */

import * as React from "react";
import { cn } from "@/lib/utils";

export interface LogoProps {
  variant?: "compact" | "full";
  className?: string;
  /** Hide the ".SOLAR" suffix (e.g. for very tight spaces). */
  hideSolar?: boolean;
}

function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      role="img"
      aria-label="DawnPath solar horizon"
      className={cn("size-7", className)}
    >
      <defs>
        <linearGradient id="dawnLogoGold" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#f5b642" stopOpacity="0.0" />
          <stop offset="100%" stopColor="#f5b642" stopOpacity="1" />
        </linearGradient>
        <radialGradient id="dawnLogoSun" cx="50%" cy="100%" r="55%">
          <stop offset="0%" stopColor="#ffcc68" />
          <stop offset="60%" stopColor="#f5b642" />
          <stop offset="100%" stopColor="#f5b642" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Outer horizon ring */}
      <circle
        cx="20"
        cy="20"
        r="18"
        fill="none"
        stroke="rgba(120,220,255,0.35)"
        strokeWidth="1"
      />

      {/* Pre-dawn sky fill */}
      <circle cx="20" cy="20" r="17" fill="#041018" />

      {/* Rising sun glow */}
      <circle cx="20" cy="22" r="11" fill="url(#dawnLogoSun)" opacity="0.85" />

      {/* Horizon line */}
      <line
        x1="2"
        y1="22"
        x2="38"
        y2="22"
        stroke="rgba(244,239,229,0.5)"
        strokeWidth="0.75"
      />

      {/* Golden path — rising diagonal */}
      <path
        d="M3 30 C 12 26, 18 22, 20 18 S 30 9, 37 6"
        fill="none"
        stroke="url(#dawnLogoGold)"
        strokeWidth="1.6"
        strokeLinecap="round"
        style={{ filter: "drop-shadow(0 0 4px rgba(245,182,66,0.7))" }}
      />
    </svg>
  );
}

export function Logo({
  variant = "full",
  className,
  hideSolar = false,
}: LogoProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 select-none",
        className
      )}
    >
      {variant === "full" && <LogoMark />}
      <span className="dawn-headline text-lg leading-none">
        <span className="text-dawn-ivory">DAWNPATH</span>
        {!hideSolar && <span className="text-dawn-gold">.SOLAR</span>}
      </span>
    </span>
  );
}

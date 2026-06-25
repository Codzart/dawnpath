"use client";

/**
 * DAWNPATH.SOLAR — DawnMap
 *
 * A lightweight, Leaflet-free "tactical / intelligence" map canvas. We avoid
 * pulling in a tile library (no reliable in-browser tile access during builds
 * or for offline preview). Instead we render an SVG-stylized map with a
 * cyan analysis grid, a golden horizon glow, a pulsing golden marker at the
 * target lat/lng, crosshair guides, and a diagonal animated golden path
 * line. Monospace readouts at the bottom-left show the lat/lng + property
 * name; a non-functional "Satellite • Map • 3D" tab strip sits top-right.
 */

import * as React from "react";
import { cn } from "@/lib/utils";

export interface DawnMapProps {
  lat: number;
  lng: number;
  propertyName?: string;
  address?: string;
  zoom?: number;
  className?: string;
}

type Tab = "Satellite" | "Map" | "3D";

export function DawnMap({
  lat,
  lng,
  propertyName,
  address,
  zoom = 17,
  className,
}: DawnMapProps) {
  const [tab, setTab] = React.useState<Tab>("Map");
  const latStr = lat.toFixed(5);
  const lngStr = lng.toFixed(5);

  return (
    <div
      className={cn(
        "relative h-[360px] w-full overflow-hidden rounded-xl border border-dawn-border bg-dawn-night",
        className
      )}
      role="figure"
      aria-label={`Tactical map for ${propertyName ?? "property"} at ${latStr}, ${lngStr}`}
    >
      {/* Background grid + night sky */}
      <div className="absolute inset-0 dawn-grid-bg bg-dawn-night" />

      {/* Cyan crosshair guides */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-dawn-cyan/20" />
        <div className="absolute top-1/2 left-0 h-px w-full -translate-y-1/2 bg-dawn-cyan/20" />
        {/* concentric targeting rings */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dawn-cyan/25 h-40 w-40" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dawn-cyan/15 h-64 w-64" />
      </div>

      {/* Diagonal animated golden path line */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <linearGradient id="dawnMapPath" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#f5b642" stopOpacity="0.0" />
            <stop offset="40%" stopColor="#f5b642" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#f5b642" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <path
          d="M-2 78 C 18 70, 35 60, 50 50 S 80 22, 102 8"
          fill="none"
          stroke="url(#dawnMapPath)"
          strokeWidth="0.6"
          strokeLinecap="round"
          className="dawn-flow"
          style={{ filter: "drop-shadow(0 0 3px rgba(245,182,66,0.6))" }}
        />
      </svg>

      {/* Horizon glow at the bottom */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24"
        style={{
          background:
            "linear-gradient(180deg, transparent 0%, rgba(245,182,66,0.10) 60%, rgba(245,182,66,0.22) 100%)",
        }}
      />

      {/* Center marker */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="relative flex h-4 w-4 items-center justify-center">
          <span className="absolute inline-flex h-10 w-10 rounded-full border border-dawn-gold/40 dawn-pulse" />
          <span className="absolute inline-flex h-6 w-6 rounded-full bg-dawn-gold/20 dawn-pulse" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-dawn-gold shadow-[0_0_12px_rgba(245,182,66,0.8)]" />
        </div>
      </div>

      {/* Top-right tab strip */}
      <div className="absolute right-3 top-3 flex items-center gap-1 rounded-md dawn-glass-2 px-1 py-1 text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
        {(["Satellite", "Map", "3D"] as Tab[]).map((tb) => (
          <button
            key={tb}
            type="button"
            onClick={() => setTab(tb)}
            className={cn(
              "rounded px-2 py-1 transition-colors",
              tab === tb
                ? "bg-dawn-cyan/20 text-dawn-cyan"
                : "hover:text-dawn-ivory"
            )}
          >
            {tb}
          </button>
        ))}
      </div>

      {/* Top-left zoom chip */}
      <div className="absolute left-3 top-3 rounded-md dawn-glass-2 px-2 py-1 text-[10px] font-mono text-dawn-muted">
        Z{zoom} • {tab.toUpperCase()}
      </div>

      {/* Bottom-left readout */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-col gap-0.5 rounded-md dawn-glass-2 px-3 py-2 font-mono text-[11px] text-dawn-ivory">
        <div className="flex items-center gap-2">
          <span className="text-dawn-gold">◉</span>
          <span className="text-dawn-ivory">{latStr}, {lngStr}</span>
        </div>
        {propertyName && (
          <div className="truncate text-dawn-ivory/90">
            <span className="text-dawn-muted">SITE</span> {propertyName}
          </div>
        )}
        {address && (
          <div className="truncate text-dawn-muted">
            <span className="text-dawn-cyan">ADDR</span> {address}
          </div>
        )}
      </div>
    </div>
  );
}

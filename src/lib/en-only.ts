// DAWNPATH.SOLAR — English-only content
//
// Per spec: all disclaimers and copyright text are English-only regardless
// of the active locale. This module provides the canonical English strings
// that views import directly (bypassing the t() translator) so they never
// change with the locale.

export const DISCLAIMER_SHORT_EN =
  "Preliminary AI-assisted findings are public-data assisted, confidence-scored, and prepared for expert review. They are not engineering, construction, financial, tax, or interconnection determinations.";

export const COPYRIGHT_EN = (year: number) =>
  `© ${year} DawnPath.Solar. All rights reserved.`;

// Packet disclaimers (page 3 footer) — English-only
export const PACKET_DISCLAIMERS_EN: string[] = [
  "Preliminary findings are not engineering, construction, or interconnection determinations.",
  "Solar production estimates assume 14% system efficiency and may vary ±15% based on actual conditions.",
  "Financial estimates use blended utility rates; actual tariffs and net-metering terms may differ.",
  "Confidence score reflects data completeness from public sources, not site-verified engineering certainty.",
];

// Data layers disclaimer (discovery flow) — English-only
export const DATA_LAYERS_DISCLAIMER_EN =
  "Findings are public-data-assisted and confidence-scored. Layer availability varies by region; where 3D data is unavailable, estimates rely on 2D footprints and solar resource models.";

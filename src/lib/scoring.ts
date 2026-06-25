// DAWNPATH.SOLAR — Lead scoring & routing engine
// Static deterministic scoring (0–100) with 5 sub-scores per spec §6.
// Confidence, opportunity grade, route category, recommended partner type,
// auto-route eligibility, and assessment summary are all derived here.

export type Scenario = "warehouse" | "commercial" | "residential" | "multi_unit";
export type LeadStatus =
  | "review_hold"
  | "auto_routed"
  | "routed"
  | "qualified"
  | "disqualified"
  | "in_progress"
  | "proposal_submitted"
  | "won";
export type RouteCategory =
  | "active_surfaces_candidate"
  | "traditional_ci"
  | "residential_installer"
  | "multi_unit_partner"
  | "carport_ev_storage"
  | "review_hold";

export interface LeadInput {
  scenario: Scenario;
  propertyType?: string;
  roofType?: string;
  yearBuilt?: number;
  buildingSqft?: number;
  lotSqft?: number;
  estimatedRoofAreaSqft?: number;
  estimatedUsableAreaSqft?: number;
  estimatedSolarKwdc?: number;
  estimatedAnnualKwh?: number;
  estimatedAnnualValue?: number;
  estimatedCarbonOffsetTons?: number;
  priorSolarAttempt?: boolean;
  blockerRoofWeight?: boolean;
  blockerStructural?: boolean;
  blockerRacking?: boolean;
  blockerCrane?: boolean;
  blockerMembrane?: boolean;
  blockerShade?: boolean;
  consentToContact?: boolean;
  consentToRoute?: boolean;
  contactEmail?: string;
  contactName?: string;
  contactPhone?: string;
  notes?: string;
  // --- 3D building / structure data (from public LiDAR / 3D tiles / OSM 3D) ---
  // When available, these materially improve scoring precision.
  threeDReadiness?: "high" | "medium" | "low";
  roofPitchDeg?: number;       // from LiDAR DSM or 3D mesh — precise pitch
  roofAzimuthDeg?: number;     // 0=N, 180=S — ideal 180±30
  parapetHeightIn?: number;    // affects snow/wind load + racking
  buildingHeightFt?: number;   // from OSM levels or 3D extrusion
  shadeLossPct?: number;       // from LiDAR canopy + 3D shadow casting (0–100)
  dataLayersConsulted?: number; // count of public layers consulted
}

export interface ScoringResult {
  score: number;
  confidence: number;          // 0–100 (separate from sub-score)
  opportunityGrade: string;    // A+ | A | A- | B+ | B | B- | C | Review Needed
  routeCategory: RouteCategory;
  recommendedPartnerType: string;
  autoRouteEligible: boolean;
  autoRouteReason?: string;
  assessmentSummary: string;
  breakdown: ScoreBreakdown;
  hardStops: string[];
  // 3D data contribution summary
  threeDContribution?: {
    readiness: "high" | "medium" | "low" | "none";
    layersUsed: string[];
    adjustments: string[];
    surfaceBonus: number;
    constructabilityBonus: number;
    confidenceBonus: number;
  };
}

export interface ScoreBreakdown {
  surface: number;        // 0–25
  commercialValue: number; // 0–25
  constructability: number; // 0–20
  buyerFit: number;        // 0–20
  confidence: number;      // 0–10
  total: number;           // 0–100
}

export interface ScoringResult {
  score: number;
  confidence: number;          // 0–100 (separate from sub-score)
  opportunityGrade: string;    // A+ | A | A- | B+ | B | B- | C | Review Needed
  routeCategory: RouteCategory;
  recommendedPartnerType: string;
  autoRouteEligible: boolean;
  autoRouteReason?: string;
  assessmentSummary: string;
  breakdown: ScoreBreakdown;
  hardStops: string[];
}

// --- Helpers ---
function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function gradeFromScore(score: number): string {
  if (score >= 93) return "A+";
  if (score >= 87) return "A";
  if (score >= 82) return "A-";
  if (score >= 76) return "B+";
  if (score >= 70) return "B";
  if (score >= 64) return "B-";
  if (score >= 50) return "C";
  return "Review Needed";
}

function categoryForScenario(scenario: Scenario): RouteCategory {
  switch (scenario) {
    case "warehouse":
      return "active_surfaces_candidate";
    case "commercial":
      return "traditional_ci";
    case "residential":
      return "residential_installer";
    case "multi_unit":
      return "multi_unit_partner";
  }
}

function recommendedPartnerForScenario(scenario: Scenario, blockers: { weight?: boolean; structural?: boolean }): string {
  // If roof-weight or structural blockers exist on a large-roof scenario,
  // recommend specialty lightweight/flexible solar partner.
  if ((blockers.weight || blockers.structural) && (scenario === "warehouse" || scenario === "commercial")) {
    return "specialty_lightweight";
  }
  switch (scenario) {
    case "warehouse":
      return "commercial_ci";
    case "commercial":
      return "commercial_ci";
    case "residential":
      return "residential_installer";
    case "multi_unit":
      return "multi_unit_partner";
  }
}

// --- Main scoring function ---
export function scoreLead(input: LeadInput): ScoringResult {
  const hardStops: string[] = [];

  // ===== Surface score (0–25) =====
  // Based on usable area and roof type compatibility.
  let surface = 0;
  const usable = input.estimatedUsableAreaSqft ?? 0;
  if (usable >= 50_000) surface = 25;
  else if (usable >= 25_000) surface = 22;
  else if (usable >= 10_000) surface = 18;
  else if (usable >= 5_000) surface = 14;
  else if (usable >= 2_000) surface = 11;
  else if (usable >= 800) surface = 8;
  else if (usable > 0) surface = 5;
  else surface = 0;

  // Roof type modifier — low-slope / flat / standing-seam metal favor solar.
  const roofType = (input.roofType || "").toLowerCase();
  if (/flat|low.?slope|standing.?seam|metal/.test(roofType)) surface = clamp(surface + 3, 0, 25);
  if (/slate|tile|wood.?shake|copper/.test(roofType)) surface = clamp(surface - 4, 0, 25);

  // --- 3D data: roof orientation bonus ---
  // A south-facing roof (azimuth 180° ± 30°) is optimal in the northern hemisphere.
  let surface3dBonus = 0;
  if (input.roofAzimuthDeg !== undefined) {
    const azimuthDelta = Math.abs(input.roofAzimuthDeg - 180);
    if (azimuthDelta <= 15) surface3dBonus = 2;
    else if (azimuthDelta <= 30) surface3dBonus = 1;
    else if (azimuthDelta > 90) surface3dBonus = -2;
  }
  // Precise roof pitch from LiDAR/3D confirms flat vs pitched assumptions.
  if (input.roofPitchDeg !== undefined) {
    if (input.roofPitchDeg <= 5) surface3dBonus += 1; // low-slope = easy install
    else if (input.roofPitchDeg >= 30) surface3dBonus -= 1; // steep = harder
  }
  surface = clamp(surface + surface3dBonus, 0, 25);

  // ===== Commercial / value score (0–25) =====
  // Based on estimated annual value (USD-equivalent).
  let commercialValue = 0;
  const annualValue = input.estimatedAnnualValue ?? 0;
  if (annualValue >= 250_000) commercialValue = 25;
  else if (annualValue >= 100_000) commercialValue = 21;
  else if (annualValue >= 50_000) commercialValue = 17;
  else if (annualValue >= 20_000) commercialValue = 13;
  else if (annualValue >= 8_000) commercialValue = 9;
  else if (annualValue > 0) commercialValue = 5;

  // Multi-unit & commercial get a scenario bump (higher value density).
  if (input.scenario === "commercial" || input.scenario === "warehouse") {
    commercialValue = clamp(commercialValue + 2, 0, 25);
  }

  // ===== Constructability score (0–20) =====
  // Start high, subtract for blockers.
  let constructability = 20;
  if (input.blockerRoofWeight) constructability -= 6;
  if (input.blockerStructural) constructability -= 6;
  if (input.blockerRacking) constructability -= 3;
  if (input.blockerCrane) constructability -= 2;
  if (input.blockerMembrane) constructability -= 2;
  if (input.blockerShade) constructability -= 4;

  // --- 3D data: precise shade loss from LiDAR canopy + 3D shadow casting ---
  let constructability3dBonus = 0;
  if (input.shadeLossPct !== undefined) {
    // If we have a measured shade loss, replace the crude blocker penalty
    // with a precise one. shadeLossPct 0–100.
    if (input.blockerShade) {
      constructability += 4; // refund the crude penalty
      constructability -= Math.min(6, Math.round(input.shadeLossPct / 4)); // precise penalty
    }
    if (input.shadeLossPct < 3) constructability3dBonus += 1; // confirmed minimal shade
  }
  // --- 3D data: parapet height informs racking/snow load ---
  if (input.parapetHeightIn !== undefined) {
    if (input.parapetHeightIn >= 24) constructability3dBonus += 1; // high parapet = good wind screen
    else if (input.parapetHeightIn < 12) constructability3dBonus -= 1; // low parapet = more ballast needed
  }
  constructability = clamp(constructability + constructability3dBonus, 0, 20);

  // Older buildings slightly reduce constructability.
  if (input.yearBuilt && input.yearBuilt < 1970) constructability = clamp(constructability - 1, 0, 20);

  // ===== Buyer-fit score (0–20) =====
  // Higher for scenarios with stronger partner demand.
  let buyerFit = 14;
  if (input.scenario === "warehouse") buyerFit = 18;
  if (input.scenario === "commercial") buyerFit = 17;
  if (input.scenario === "residential") buyerFit = 13;
  if (input.scenario === "multi_unit") buyerFit = 15;
  // Prior solar attempt reduces buyer-fit (more friction, but also signals latent demand).
  if (input.priorSolarAttempt) buyerFit = clamp(buyerFit - 3, 0, 20);

  // ===== Confidence sub-score (0–10) =====
  // Reflects completeness of submitted data + 3D data availability.
  let confSub = 4;
  if (input.contactEmail) confSub += 1;
  if (input.contactPhone) confSub += 1;
  if (input.contactName) confSub += 1;
  if (input.buildingSqft) confSub += 1;
  if (input.estimatedUsableAreaSqft) confSub += 1;
  if (input.roofType) confSub += 1;
  // 3D data boosts confidence — verified geometry > inferred geometry
  let confidence3dBonus = 0;
  if (input.threeDReadiness === "high") confidence3dBonus = 3;
  else if (input.threeDReadiness === "medium") confidence3dBonus = 2;
  else if (input.threeDReadiness === "low") confidence3dBonus = 0;
  if (input.roofPitchDeg !== undefined) confidence3dBonus = Math.min(confidence3dBonus + 1, 4);
  confSub = clamp(confSub + confidence3dBonus, 0, 10);

  // ===== Total =====
  const total = surface + commercialValue + constructability + buyerFit + confSub;

  // ===== Confidence (0–100) — separate metric, mirrors sub-score scaled up
  // with a small floor and influenced by hard-stop presence. =====
  let confidence = clamp(confSub * 10 - 5, 30, 100);
  if (!input.consentToContact) confidence = clamp(confidence - 10, 0, 100);

  // ===== Hard stops =====
  if (!input.consentToContact) hardStops.push("missing_consent");
  if (!input.consentToRoute) hardStops.push("missing_routing_consent");
  if (!input.contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.contactEmail)) {
    hardStops.push("invalid_contact_email");
  }
  // Spam/test heuristic
  const name = (input.contactName || "").toLowerCase();
  if (/test|sample|example|john doe|jane doe|asdf|qqqq/.test(name)) {
    hardStops.push("obvious_test_data");
  }
  // High-risk flag combination
  if (input.blockerStructural && input.blockerRoofWeight) {
    hardStops.push("dual_structural_blocker_requires_manual_review");
  }
  if (confidence < 55) hardStops.push("confidence_below_55");

  // ===== Auto-route eligibility =====
  const routeCategory = categoryForScenario(input.scenario);
  const recommendedPartnerType = recommendedPartnerForScenario(input.scenario, {
    weight: input.blockerRoofWeight,
    structural: input.blockerStructural,
  });

  // Auto-route eligibility is decided against partner thresholds at routing time;
  // here we compute the lead's *potential* eligibility (no hard stops, score >= 70).
  const autoRouteEligible =
    hardStops.length === 0 &&
    total >= 70 &&
    confidence >= 55 &&
    input.consentToContact === true &&
    input.consentToRoute === true;

  const autoRouteReason = !autoRouteEligible
    ? hardStops[0] || (total < 70 ? "score_below_threshold" : confidence < 55 ? "confidence_below_55" : "policy_hold")
    : undefined;

  // ===== Assessment summary =====
  const grade = gradeFromScore(total);
  const scenarioLabel =
    input.scenario === "warehouse" ? "Warehouse / large-roof" :
    input.scenario === "commercial" ? "Commercial building" :
    input.scenario === "residential" ? "Single-family residential" :
    "Multi-unit residential";

  const summaryParts: string[] = [];
  summaryParts.push(`${scenarioLabel} property scored ${total}/100 (Grade ${grade}, Confidence ${confidence}%).`);
  if (input.priorSolarAttempt) {
    summaryParts.push("Prior solar attempt noted — DawnPath re-examines surfaces conventional bids may have dismissed.");
  }
  if (input.blockerRoofWeight || input.blockerStructural) {
    summaryParts.push("Structural/weight considerations present — lightweight/flexible solar candidate recommended for expert review.");
  } else {
    summaryParts.push("No structural hard-stops detected in preliminary review.");
  }
  summaryParts.push(
    autoRouteEligible
      ? "Lead is eligible for auto-routing once a matched partner threshold is met."
      : `Lead held for review: ${autoRouteReason}.`
  );

  const breakdown: ScoreBreakdown = {
    surface,
    commercialValue,
    constructability,
    buyerFit,
    confidence: confSub,
    total,
  };

  // ===== 3D data contribution summary =====
  const threeDContribution: ScoringResult["threeDContribution"] = {
    readiness: input.threeDReadiness || "none",
    layersUsed: input.dataLayersConsulted ? [`${input.dataLayersConsulted} public data layers consulted`] : [],
    adjustments: [
      ...(surface3dBonus !== 0 ? [`Surface ${surface3dBonus > 0 ? "+" : ""}${surface3dBonus} from roof orientation/pitch`] : []),
      ...(constructability3dBonus !== 0 ? [`Constructability ${constructability3dBonus > 0 ? "+" : ""}${constructability3dBonus} from shade/parapet data`] : []),
      ...(confidence3dBonus !== 0 ? [`Confidence +${confidence3dBonus} from 3D structural verification`] : []),
    ],
    surfaceBonus: surface3dBonus,
    constructabilityBonus: constructability3dBonus,
    confidenceBonus: confidence3dBonus,
  };

  if (input.threeDReadiness === "high" || input.threeDReadiness === "medium") {
    summaryParts.push(`3D building data (${input.threeDReadiness} readiness) consulted — roof geometry, orientation, and shade verified from public LiDAR / 3D tiles.`);
  }

  return {
    score: total,
    confidence,
    opportunityGrade: grade,
    routeCategory,
    recommendedPartnerType,
    autoRouteEligible,
    autoRouteReason,
    assessmentSummary: summaryParts.join(" "),
    breakdown,
    hardStops,
    threeDContribution,
  };
}

// --- Auto-route decision (run after scoring, against partner threshold) ---
export interface PartnerForRouting {
  id: string;
  name: string;
  partnerType: string;
  autoRouteEnabled: boolean;
  autoRouteIfAbove: number;
  acceptedScenarios: Scenario[];
}

export interface RouteDecision {
  autoRouted: boolean;
  partnerId?: string;
  partnerName?: string;
  reason: string;
}

export function decideRoute(
  result: ScoringResult,
  partners: PartnerForRouting[],
  scenario: Scenario
): RouteDecision {
  // Hard stops block auto-route regardless of partner.
  if (result.hardStops.length > 0) {
    return { autoRouted: false, reason: `hard_stops: ${result.hardStops.join(",")}` };
  }
  if (!result.autoRouteEligible) {
    return { autoRouted: false, reason: result.autoRouteReason || "not_eligible" };
  }

  // Find best-fit partner: accepts scenario, partner type matches recommendation,
  // auto-route enabled, threshold met. Prefer highest threshold satisfied (best partner).
  const candidates = partners.filter(
    (p) =>
      p.autoRouteEnabled &&
      p.acceptedScenarios.includes(scenario) &&
      result.score >= p.autoRouteIfAbove &&
      // type match: prefer recommended partner type, but fall back to any type that accepts the scenario
      (p.partnerType === result.recommendedPartnerType ||
        (scenario === "warehouse" && p.partnerType === "commercial_ci"))
  );

  // Prefer exact type match first
  const exactType = candidates.find((p) => p.partnerType === result.recommendedPartnerType);
  const chosen = exactType || candidates[0];

  if (!chosen) {
    return { autoRouted: false, reason: "no_matched_active_partner" };
  }

  return {
    autoRouted: true,
    partnerId: chosen.id,
    partnerName: chosen.name,
    reason: `auto_routed_to_${chosen.partnerType}_threshold_${chosen.autoRouteIfAbove}`,
  };
}

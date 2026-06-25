"use client";

/**
 * DAWNPATH.SOLAR — Discovery Flow view
 *
 * Prospect-facing 5-step intelligence workflow:
 *   Locate → Discover Details → Analyze Surfaces → Build Scenarios → Review & Submit
 *
 * Designed to feel like an intelligence workflow (not a form): live input-type
 * detection with confidence, tactical map, surface-candidate grid, scenario
 * comparison, and a preliminary opportunity-grade reveal — all backed by the
 * /api/geocode and /api/leads endpoints.
 */

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Warehouse,
  Home,
  Building,
  Search,
  Loader2,
  MapPin,
  ShieldCheck,
  Pencil,
  Check,
  Radar,
  Layers,
  Sun,
  Battery,
  PiggyBank,
  Feather,
  Zap,
  Sparkles,
  Route as RouteIcon,
  Lock,
  ArrowUpRight,
  AlertTriangle,
  Database,
  Box,
  FileText,
  Camera,
  Trees,
  Users,
  ChevronDown,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

import { GlassCard } from "@/components/dawn/glass-card";
import { DawnButton } from "@/components/dawn/dawn-button";
import { GradeBadge, type Grade } from "@/components/dawn/grade-badge";
import { ConfidenceBar } from "@/components/dawn/confidence-bar";
import { SensitiveContentBanner } from "@/components/dawn/sensitive-content-banner";
import { useLocale } from "@/components/dawn/locale-provider";
import { useViewStore } from "@/lib/view-store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import dynamic from "next/dynamic";

// Real Leaflet map — client-only (Leaflet touches `window` at import).
const LeafletMap = dynamic(() => import("@/components/dawn/leaflet-map"), {
  ssr: false,
  loading: LeafletMapLoader,
});

function LeafletMapLoader() {
  const { t } = useLocale();
  return (
    <div className="flex h-full min-h-[280px] items-center justify-center text-xs text-dawn-muted">
      <Loader2 className="mr-2 size-4 animate-spin" /> {t("discover.locate.loadingMap")}
    </div>
  );
}

import {
  detectInputType,
  generateSurfaceCandidates,
  type AddressInputType,
  type DetectedInput,
  type PropertyPreview,
  type SurfaceCandidate,
} from "@/lib/addressFinder";
import { detectSensitiveContent, type SensitiveContentFlag } from "@/lib/i18n";
import { scoreLead, type LeadInput, type ScoringResult } from "@/lib/scoring";
import {
  DATA_LAYERS,
  CATEGORY_META,
  assess3DDataAvailability,
  simulateVerification,
  type DataLayer,
  type VerifiedLayer,
} from "@/lib/dataLayers";
import { DATA_LAYERS_DISCLAIMER_EN } from "@/lib/en-only";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DiscoverViewProps {
  initialScenario: string | null;
  onNavigate: (view: "landing" | "discover" | "admin" | "partner") => void;
}

type ScenarioKey = "warehouse" | "commercial" | "residential" | "multi_unit";

interface BlockersState {
  roofWeight: boolean;
  structural: boolean;
  racking: boolean;
  crane: boolean;
  membrane: boolean;
  shade: boolean;
}

interface ContactState {
  name: string;
  email: string;
  phone: string;
  role: string;
  notes: string;
  consentToContact: boolean;
  consentToRoute: boolean;
}

type SubmitState = "idle" | "submitting" | "success" | "error";

interface SubmittedLeadResponse {
  lead: {
    id: string;
    publicId: string;
    status: string;
    scenario: string;
    score: number;
    confidence: number;
    opportunityGrade: string;
    assessmentSummary?: string | null;
    assignedPartner?: { id: string; name: string; partnerType: string } | null;
  };
  scoringResult: ScoringResult;
  routeDecision: {
    autoRouted: boolean;
    partnerName?: string;
    reason: string;
  };
}

// ---------------------------------------------------------------------------
// Static config
// ---------------------------------------------------------------------------

const SCENARIOS: Array<{
  key: ScenarioKey;
  icon: React.ComponentType<{ className?: string }>;
  titleKey: string;
  descKey: string;
}> = [
  { key: "warehouse", icon: Warehouse, titleKey: "scenario.warehouse", descKey: "scenario.warehouse.desc" },
  { key: "commercial", icon: Building2, titleKey: "scenario.commercial", descKey: "scenario.commercial.desc" },
  { key: "residential", icon: Home, titleKey: "scenario.residential", descKey: "scenario.residential.desc" },
  { key: "multi_unit", icon: Building, titleKey: "scenario.multi_unit", descKey: "scenario.multi_unit.desc" },
];

const STEPS = [
  { n: 1, key: "discover.step.locate" },
  { n: 2, key: "discover.step.discover" },
  { n: 3, key: "discover.step.analyze" },
  { n: 4, key: "discover.step.build" },
  { n: 5, key: "discover.step.review" },
];

// Maps UI chip → AddressInputType
const INPUT_CHIPS: Array<{ type: AddressInputType; labelKey: string }> = [
  { type: "street_address", labelKey: "discover.inputChip.address" },
  { type: "business", labelKey: "discover.inputChip.business" },
  { type: "website", labelKey: "discover.inputChip.website" },
  { type: "phone", labelKey: "discover.inputChip.phone" },
  { type: "parcel", labelKey: "discover.inputChip.parcel" },
  { type: "coords", labelKey: "discover.inputChip.coords" },
  { type: "pluscode", labelKey: "discover.inputChip.pluscode" },
  { type: "what3words", labelKey: "discover.inputChip.what3words" },
  { type: "zip", labelKey: "discover.inputChip.zip" },
  { type: "free_text", labelKey: "discover.inputChip.free_text" },
];

const BLOCKER_FIELDS: Array<{ key: keyof BlockersState; labelKey: string }> = [
  { key: "roofWeight", labelKey: "discover.blocker.roofWeight" },
  { key: "structural", labelKey: "discover.blocker.structural" },
  { key: "racking", labelKey: "discover.blocker.racking" },
  { key: "crane", labelKey: "discover.blocker.crane" },
  { key: "membrane", labelKey: "discover.blocker.membrane" },
  { key: "shade", labelKey: "discover.blocker.shade" },
];

const SURFACE_LEGEND: Array<{ type: SurfaceCandidate["type"]; labelKey: string; color: string }> = [
  { type: "roof", labelKey: "discover.surface.roof", color: "#16c8f3" },
  { type: "secondary_roof", labelKey: "discover.surface.secondary_roof", color: "#3dd9ff" },
  { type: "parking", labelKey: "discover.surface.parking", color: "#f5b642" },
  { type: "glass_facade", labelKey: "discover.surface.glass_facade", color: "#ffcc68" },
  { type: "land", labelKey: "discover.surface.land", color: "#49d38a" },
];

const CONTACT_ROLES: Array<{ value: string; labelKey: string }> = [
  { value: "Owner", labelKey: "discover.role.owner" },
  { value: "Property Manager", labelKey: "discover.role.propertyManager" },
  { value: "Facilities", labelKey: "discover.role.facilities" },
  { value: "Developer", labelKey: "discover.role.developer" },
  { value: "Broker", labelKey: "discover.role.broker" },
  { value: "Other", labelKey: "discover.role.other" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isScenarioKey(s: string | null | undefined): s is ScenarioKey {
  return s === "warehouse" || s === "commercial" || s === "residential" || s === "multi_unit";
}

function suitabilityColor(s: SurfaceCandidate["suitability"]): {
  text: string;
  badge: string;
} {
  switch (s) {
    case "Excellent":
      return { text: "text-dawn-gold", badge: "border-dawn-gold/50 bg-dawn-gold/15 text-dawn-gold" };
    case "Good":
      return { text: "text-dawn-cyan", badge: "border-dawn-cyan/50 bg-dawn-cyan/15 text-dawn-cyan" };
    case "Fair":
      return { text: "text-dawn-warning", badge: "border-dawn-warning/50 bg-dawn-warning/15 text-dawn-warning" };
    case "Poor":
      return { text: "text-dawn-muted", badge: "border-dawn-muted/40 bg-dawn-muted/10 text-dawn-muted" };
    case "Obstructed":
      return { text: "text-dawn-danger", badge: "border-dawn-danger/50 bg-dawn-danger/15 text-dawn-danger" };
  }
}

function surfaceTypeColor(t: SurfaceCandidate["type"]): string {
  switch (t) {
    case "roof": return "#16c8f3";
    case "secondary_roof": return "#3dd9ff";
    case "parking": return "#f5b642";
    case "glass_facade": return "#ffcc68";
    case "land": return "#49d38a";
  }
}

function surfaceTypeLabel(type: SurfaceCandidate["type"], t: (k: string) => string): string {
  const found = SURFACE_LEGEND.find((s) => s.type === type);
  return found ? t(found.labelKey) : type;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function DiscoverView({ initialScenario, onNavigate }: DiscoverViewProps) {
  const { t, locale, formatCurrency, formatArea, formatNumber } = useLocale();
  const { openPacket } = useViewStore();
  const { toast } = useToast();

  // --- Step / scenario state ---
  const [currentStep, setCurrentStep] = React.useState(1);
  const [scenario, setScenario] = React.useState<ScenarioKey>(
    isScenarioKey(initialScenario) ? initialScenario : "commercial"
  );

  // --- Step 1: locate state ---
  const [rawQuery, setRawQuery] = React.useState("");
  const [detected, setDetected] = React.useState<DetectedInput | null>(null);
  const [geocodeLoading, setGeocodeLoading] = React.useState(false);
  const [geocodeResults, setGeocodeResults] = React.useState<
    Array<{ display_name: string; lat: string; lon: string; type: string; importance: number }>
  >([]);
  const [preview, setPreview] = React.useState<PropertyPreview | null>(null);

  // --- Step 2: blockers + prior solar ---
  const [priorSolarAttempt, setPriorSolarAttempt] = React.useState(false);
  const [blockers, setBlockers] = React.useState<BlockersState>({
    roofWeight: false,
    structural: false,
    racking: false,
    crane: false,
    membrane: false,
    shade: false,
  });
  const [editingDetails, setEditingDetails] = React.useState(false);
  const [editedPreview, setEditedPreview] = React.useState<PropertyPreview | null>(null);

  // --- Step 3: selected surface IDs ---
  const [selectedSurfaceIds, setSelectedSurfaceIds] = React.useState<Set<string>>(new Set());
  const [surfaces, setSurfaces] = React.useState<SurfaceCandidate[]>([]);

  // --- Step 4: selected scenario card ---
  const [selectedScenarioKey, setSelectedScenarioKey] = React.useState<string>("max_production");
  const [expandedScenario, setExpandedScenario] = React.useState<string | null>(null);

  // --- Step 5: contact + submit ---
  const [contact, setContact] = React.useState<ContactState>({
    name: "",
    email: "",
    phone: "",
    role: "Owner",
    notes: "",
    consentToContact: false,
    consentToRoute: false,
  });
  const [submitState, setSubmitState] = React.useState<SubmitState>("idle");
  const [submittedLead, setSubmittedLead] = React.useState<SubmittedLeadResponse | null>(null);

  // --- Live preview score (debounced) ---
  const [previewScore, setPreviewScore] = React.useState<ScoringResult | null>(null);

  // ----- Live input-type detection (250 ms debounce) -----
  React.useEffect(() => {
    if (!rawQuery.trim()) {
      setDetected(null);
      return;
    }
    const handle = window.setTimeout(() => {
      setDetected(detectInputType(rawQuery));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [rawQuery]);

  // ----- Generate surface candidates when preview becomes available -----
  React.useEffect(() => {
    if (!preview) {
      setSurfaces([]);
      setSelectedSurfaceIds(new Set());
      return;
    }
    const cands = generateSurfaceCandidates(scenario, preview.estimatedUsableAreaSqft);
    setSurfaces(cands);
    // Default-select Excellent and Good candidates.
    const defaultIds = new Set<string>(
      cands.filter((c) => c.suitability === "Excellent" || c.suitability === "Good").map((c) => c.id)
    );
    setSelectedSurfaceIds(defaultIds);
  }, [preview, scenario]);

  // ----- Recompute preview score (debounced) whenever inputs change -----
  React.useEffect(() => {
    if (!preview) {
      setPreviewScore(null);
      return;
    }
    const handle = window.setTimeout(() => {
      const input: LeadInput = {
        scenario,
        propertyType: preview.propertyType,
        roofType: preview.roofType,
        yearBuilt: preview.yearBuilt,
        buildingSqft: preview.buildingSqft,
        lotSqft: preview.lotSqft,
        estimatedRoofAreaSqft: preview.estimatedRoofAreaSqft,
        estimatedUsableAreaSqft: preview.estimatedUsableAreaSqft,
        estimatedSolarKwdc: preview.estimatedSolarKwdc,
        estimatedAnnualKwh: preview.estimatedAnnualKwh,
        estimatedAnnualValue: preview.estimatedAnnualValue,
        estimatedCarbonOffsetTons: preview.estimatedCarbonOffsetTons,
        priorSolarAttempt,
        blockerRoofWeight: blockers.roofWeight,
        blockerStructural: blockers.structural,
        blockerRacking: blockers.racking,
        blockerCrane: blockers.crane,
        blockerMembrane: blockers.membrane,
        blockerShade: blockers.shade,
        consentToContact: contact.consentToContact,
        consentToRoute: contact.consentToRoute,
        contactEmail: contact.email,
        contactName: contact.name,
        contactPhone: contact.phone,
      };
      setPreviewScore(scoreLead(input));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [preview, scenario, priorSolarAttempt, blockers, contact]);

  // ----- Editable preview sync -----
  const displayPreview = editedPreview || preview;

  // ----- Sensitive content flags (Step 2) -----
  const sensitiveFlags: SensitiveContentFlag[] = React.useMemo(() => {
    if (!displayPreview) return [];
    const text = `${displayPreview.address || ""} ${displayPreview.propertyName || ""} ${contact.notes || ""}`;
    return detectSensitiveContent(text, locale);
  }, [displayPreview, contact.notes, locale]);

  // ----- Action handlers -----
  async function handleLocate() {
    if (!rawQuery.trim()) {
      toast({
        title: t("discover.toast.enterQuery.title"),
        description: t("discover.toast.enterQuery.desc"),
        variant: "destructive",
      });
      return;
    }
    setGeocodeLoading(true);
    try {
      const res = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: rawQuery,
          detectedType: detected?.type,
          scenario,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || `geocode_failed (${res.status})`);
      }
      const data = await res.json();
      setPreview(data.preview as PropertyPreview);
      setEditedPreview(null);
      setGeocodeResults(data.results || []);
      setCurrentStep(2);
      toast({
        title: t("discover.toast.located.title"),
        description:
          data.source === "nominatim"
            ? t("discover.toast.located.desc.live")
            : t("discover.toast.located.desc.fallback"),
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown_error";
      toast({
        title: t("discover.toast.locateFailed.title"),
        description: msg,
        variant: "destructive",
      });
    } finally {
      setGeocodeLoading(false);
    }
  }

  function handleScenarioChange(next: ScenarioKey) {
    setScenario(next);
    // If a preview already exists for the old scenario, regenerate by re-running geocode is heavy;
    // we keep the existing preview (most fields are scenario-agnostic), but regenerate surfaces
    // via the effect tied to `scenario`.
  }

  function toggleSurface(id: string) {
    setSelectedSurfaceIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleBlocker(key: keyof BlockersState) {
    setBlockers((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  // ----- Scenario card (Step 4) builders -----
  const selectedSurfaces = surfaces.filter((s) => selectedSurfaceIds.has(s.id));
  const totalSelectedArea = selectedSurfaces.reduce((sum, s) => sum + s.areaSqft, 0);
  const totalSelectedKwh = selectedSurfaces.reduce((sum, s) => sum + s.estimatedKwh, 0);
  const totalSelectedKw = +(totalSelectedArea / 100).toFixed(1);
  const totalSelectedValue = Math.floor(totalSelectedKwh * 0.12);

  const hasStructuralBlocker = blockers.roofWeight || blockers.structural;

  // Compute recommended scenario key
  const recommendedScenarioKey: string = React.useMemo(() => {
    if (hasStructuralBlocker) return "lightweight";
    if ((preview?.estimatedUsableAreaSqft ?? 0) > 20_000) return "max_production";
    return "best_roi";
  }, [hasStructuralBlocker, preview]);

  // Auto-select recommended on entering Step 4
  React.useEffect(() => {
    if (currentStep === 4) {
      setSelectedScenarioKey(recommendedScenarioKey);
    }
  }, [currentStep, recommendedScenarioKey]);

  interface ScenarioCard {
    key: string;
    titleKey: string;
    icon: React.ComponentType<{ className?: string }>;
    kwdc: number;
    annualKwh: number;
    annualValue: number;
    paybackYears: number;
    surfaces: SurfaceCandidate[];
    show: boolean;
    blurbKey: string;
  }

  const scenarioCards: ScenarioCard[] = React.useMemo(() => {
    if (!preview) return [];
    const all = surfaces;
    const excellent = all.filter((s) => s.suitability === "Excellent");
    const excellentOrGood = all.filter((s) => s.suitability === "Excellent" || s.suitability === "Good");
    const lowCapexSurfaces = excellent.slice(0, 1);
    const lightweightSurfaces = excellentOrGood.slice(0, 1);

    const card = (
      key: string,
      titleKey: string,
      icon: ScenarioCard["icon"],
      sel: SurfaceCandidate[],
      blurbKey: string,
      payback: number
    ): ScenarioCard => {
      const area = sel.reduce((a, b) => a + b.areaSqft, 0);
      const kwh = sel.reduce((a, b) => a + b.estimatedKwh, 0);
      const kw = +(area / 100).toFixed(1);
      const value = Math.floor(kwh * 0.12);
      return { key, titleKey, icon, kwdc: kw, annualKwh: kwh, annualValue: value, paybackYears: payback, surfaces: sel, show: true, blurbKey };
    };

    return [
      card("max_production", "discover.build.maxProduction", Zap, selectedSurfaces, "discover.scenarioCard.blurb.maxProduction", 6),
      card("best_roi", "discover.build.bestRoi", PiggyBank, excellentOrGood, "discover.scenarioCard.blurb.bestRoi", 5),
      card("low_capex", "discover.build.lowCapex", Layers, lowCapexSurfaces, "discover.scenarioCard.blurb.lowCapex", 4),
      card("resilience", "discover.build.resilience", Battery, selectedSurfaces, "discover.scenarioCard.blurb.resilience", 7),
      {
        ...card("lightweight", "discover.build.lightweight", Feather, lightweightSurfaces, "discover.scenarioCard.blurb.lightweight", 8),
        show: hasStructuralBlocker,
      },
    ].filter((c) => c.show);
  }, [preview, surfaces, selectedSurfaces, hasStructuralBlocker]);

  // ----- Submit handler -----
  async function handleSubmit() {
    if (!preview) return;
    if (!contact.consentToContact || !contact.consentToRoute) {
      toast({
        title: t("discover.toast.consentRequired.title"),
        description: t("discover.toast.consentRequired.desc"),
        variant: "destructive",
      });
      return;
    }
    if (!contact.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
      toast({
        title: t("discover.toast.emailRequired.title"),
        description: t("discover.toast.emailRequired.desc"),
        variant: "destructive",
      });
      return;
    }
    setSubmitState("submitting");
    try {
      const payload = {
        scenario,
        source: "website",
        rawQuery,
        inputType: detected?.type,
        // Contact
        contactName: contact.name,
        contactEmail: contact.email,
        contactPhone: contact.phone,
        contactRole: contact.role,
        consentToContact: contact.consentToContact,
        consentToRoute: contact.consentToRoute,
        notes: contact.notes,
        // Property identity
        propertyName: displayPreview?.propertyName,
        address: displayPreview?.address,
        city: displayPreview?.city,
        state: displayPreview?.state,
        postalCode: displayPreview?.postalCode,
        country: displayPreview?.country,
        lat: displayPreview?.lat,
        lng: displayPreview?.lng,
        // Property attributes
        propertyType: displayPreview?.propertyType,
        roofType: displayPreview?.roofType,
        yearBuilt: displayPreview?.yearBuilt,
        buildingSqft: displayPreview?.buildingSqft,
        lotSqft: displayPreview?.lotSqft,
        estimatedRoofAreaSqft: displayPreview?.estimatedRoofAreaSqft,
        estimatedUsableAreaSqft: displayPreview?.estimatedUsableAreaSqft,
        estimatedSolarKwdc: displayPreview?.estimatedSolarKwdc,
        estimatedAnnualKwh: displayPreview?.estimatedAnnualKwh,
        estimatedAnnualValue: displayPreview?.estimatedAnnualValue,
        estimatedCarbonOffsetTons: displayPreview?.estimatedCarbonOffsetTons,
        priorSolarAttempt,
        // Blockers
        blockerRoofWeight: blockers.roofWeight,
        blockerStructural: blockers.structural,
        blockerRacking: blockers.racking,
        blockerCrane: blockers.crane,
        blockerMembrane: blockers.membrane,
        blockerShade: blockers.shade,
        // Selected scenario + surfaces (stored as packetJson server-side via leads route? we pass them as extra context)
        selectedScenarioKey,
        selectedSurfaces: selectedSurfaces.map((s) => ({
          id: s.id,
          label: s.label,
          type: s.type,
          areaSqft: s.areaSqft,
          suitability: s.suitability,
          estimatedKwh: s.estimatedKwh,
        })),
      };
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || `submit_failed (${res.status})`);
      }
      const data = (await res.json()) as SubmittedLeadResponse;
      setSubmittedLead(data);
      setSubmitState("success");
      toast({
        title: t("discover.toast.submitted.title"),
        description: t("discover.toast.submitted.desc")
          .replace("{grade}", data.scoringResult.opportunityGrade)
          .replace("{score}", String(data.scoringResult.score)),
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown_error";
      setSubmitState("error");
      toast({
        title: t("discover.toast.submitFailed.title"),
        description: msg,
        variant: "destructive",
      });
    }
  }

  // ----- Step navigation -----
  function nextStep() {
    setCurrentStep((s) => Math.min(5, s + 1));
  }
  function prevStep() {
    setCurrentStep((s) => Math.max(1, s - 1));
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="relative">
      {/* Horizon background */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] dawn-horizon-soft" aria-hidden />

      <div className="relative mx-auto w-full max-w-7xl px-4 pb-24 pt-10 sm:px-6 lg:px-8 lg:pt-14">
        {/* ===================== HEADER ===================== */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="dawn-eyebrow mb-3 flex items-center gap-2">
              <Radar className="size-3.5 text-dawn-cyan" />
              <span>{t("discover.header.eyebrow")}</span>
            </div>
            <h1 className="dawn-headline text-3xl text-dawn-ivory sm:text-4xl lg:text-5xl">
              {t("discover.title")}
            </h1>
            <p className="mt-3 text-sm text-dawn-muted sm:text-base">
              {t("discover.header.subtitle")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {currentStep > 1 && submitState !== "success" && (
              <DawnButton variant="ghost-gold" size="sm" onClick={prevStep}>
                <ArrowLeft className="size-4" />
                {t("discover.back")}
              </DawnButton>
            )}
            <DawnButton variant="ghost-gold" size="sm" onClick={() => onNavigate("landing")}>
              {t("discover.saveExit")}
            </DawnButton>
          </div>
        </div>

        {/* ===================== STEP INDICATOR ===================== */}
        <StepIndicator currentStep={currentStep} />

        {/* ===================== STEP CONTENT ===================== */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep + (submitState === "success" ? "-success" : "")}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
          >
            {submitState === "success" && submittedLead ? (
              <SuccessState
                lead={submittedLead}
                onViewPacket={() => openPacket(submittedLead.lead.id, "owner")}
                onHome={() => onNavigate("landing")}
              />
            ) : currentStep === 1 ? (
              <LocateStep
                scenario={scenario}
                onScenarioChange={handleScenarioChange}
                rawQuery={rawQuery}
                onRawQueryChange={setRawQuery}
                detected={detected}
                geocodeLoading={geocodeLoading}
                onLocate={handleLocate}
                preview={preview}
                geocodeResults={geocodeResults}
                t={t}
              />
            ) : currentStep === 2 ? (
              displayPreview ? (
                <DiscoverStep
                  preview={displayPreview}
                  editing={editingDetails}
                  onToggleEdit={() => setEditingDetails((v) => !v)}
                  onEdit={(patch) =>
                    setEditedPreview((prev) => ({ ...(prev || preview), ...patch } as PropertyPreview))
                  }
                  onResetEdit={() => {
                    setEditedPreview(null);
                    setEditingDetails(false);
                  }}
                  priorSolarAttempt={priorSolarAttempt}
                  onPriorSolarAttemptChange={setPriorSolarAttempt}
                  blockers={blockers}
                  onToggleBlocker={toggleBlocker}
                  sensitiveFlags={sensitiveFlags}
                  onContinue={nextStep}
                  t={t}
                  formatArea={formatArea}
                  formatCurrency={formatCurrency}
                  formatNumber={formatNumber}
                />
              ) : (
                <EmptyStep onBack={prevStep} label={t("discover.empty.locateFirst")} />
              )
            ) : currentStep === 3 ? (
              displayPreview ? (
                <AnalyzeStep
                  surfaces={surfaces}
                  selectedSurfaceIds={selectedSurfaceIds}
                  onToggleSurface={toggleSurface}
                  onContinue={nextStep}
                  t={t}
                  formatArea={formatArea}
                  formatNumber={formatNumber}
                />
              ) : (
                <EmptyStep onBack={prevStep} label={t("discover.empty.analyzeFirst")} />
              )
            ) : currentStep === 4 ? (
              <BuildStep
                cards={scenarioCards}
                selectedKey={selectedScenarioKey}
                onSelect={setSelectedScenarioKey}
                recommendedKey={recommendedScenarioKey}
                expandedKey={expandedScenario}
                onToggleExpand={(k) => setExpandedScenario((prev) => (prev === k ? null : k))}
                onContinue={nextStep}
                t={t}
                formatCurrency={formatCurrency}
                formatNumber={formatNumber}
              />
            ) : currentStep === 5 ? (
              <ReviewStep
                previewScore={previewScore}
                contact={contact}
                onContactChange={(patch) => setContact((prev) => ({ ...prev, ...patch }))}
                submitState={submitState}
                onSubmit={handleSubmit}
                t={t}
                formatCurrency={formatCurrency}
              />
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

// ===========================================================================
// Step indicator
// ===========================================================================

function StepIndicator({ currentStep }: { currentStep: number }) {
  const { t } = useLocale();
  return (
    <div className="mt-8 flex flex-wrap items-center gap-2 sm:gap-3">
      {STEPS.map((s, i) => {
        const isCurrent = s.n === currentStep;
        const isComplete = s.n < currentStep;
        return (
          <React.Fragment key={s.n}>
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                isCurrent && "border-dawn-gold/60 bg-dawn-gold/15 text-dawn-gold dawn-glow-gold",
                isComplete && "border-dawn-cyan/50 bg-dawn-cyan/10 text-dawn-cyan",
                !isCurrent && !isComplete && "border-dawn-border bg-dawn-night/40 text-dawn-muted"
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[10px] font-mono",
                  isCurrent && "bg-dawn-gold text-dawn-void",
                  isComplete && "bg-dawn-cyan text-dawn-void",
                  !isCurrent && !isComplete && "bg-white/8 text-dawn-muted"
                )}
              >
                {isComplete ? <Check className="size-3" /> : s.n}
              </span>
              <span className="hidden sm:inline">{t(s.key)}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={cn(
                  "h-px w-4 sm:w-8",
                  s.n < currentStep ? "bg-dawn-cyan/40" : "bg-dawn-border/60"
                )}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ===========================================================================
// Empty step (defensive fallback)
// ===========================================================================

function EmptyStep({ onBack, label }: { onBack: () => void; label: string }) {
  const { t } = useLocale();
  return (
    <GlassCard padding="lg" className="flex flex-col items-center gap-4 text-center">
      <AlertTriangle className="size-6 text-dawn-warning" />
      <p className="text-sm text-dawn-muted">{label}</p>
      <DawnButton variant="ghost-gold" size="sm" onClick={onBack}>
        <ArrowLeft className="size-4" />
        {t("discover.empty.backToLocate")}
      </DawnButton>
    </GlassCard>
  );
}

// ===========================================================================
// Step 1 — LOCATE
// ===========================================================================

interface LocateStepProps {
  scenario: ScenarioKey;
  onScenarioChange: (s: ScenarioKey) => void;
  rawQuery: string;
  onRawQueryChange: (v: string) => void;
  detected: DetectedInput | null;
  geocodeLoading: boolean;
  onLocate: () => void;
  preview: PropertyPreview | null;
  geocodeResults: Array<{ display_name: string; lat: string; lon: string; type: string; importance: number }>;
  t: (k: string) => string;
}

function LocateStep({
  scenario,
  onScenarioChange,
  rawQuery,
  onRawQueryChange,
  detected,
  geocodeLoading,
  onLocate,
  preview,
  t,
}: LocateStepProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      {/* Scenario + Finder */}
      <div className="lg:col-span-3">
        <GlassCard padding="lg" glow="cyan">
          {/* Scenario selector */}
          <div className="mb-6">
            <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
              <Layers className="size-3.5" />
              {t("discover.locate.scenarioLabel")}
            </div>
            <RadioGroup
              value={scenario}
              onValueChange={(v) => isScenarioKey(v) && onScenarioChange(v)}
              className="grid gap-3 sm:grid-cols-2"
            >
              {SCENARIOS.map(({ key, icon: Icon, titleKey, descKey }) => (
                <label
                  key={key}
                  className={cn(
                    "group relative flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-all",
                    scenario === key
                      ? "border-dawn-gold/60 bg-dawn-gold/8 dawn-glow-gold"
                      : "border-dawn-border bg-dawn-night/40 hover:border-dawn-cyan/40"
                  )}
                >
                  <RadioGroupItem value={key} className="sr-only" />
                  <span
                    className={cn(
                      "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md",
                      scenario === key ? "bg-dawn-gold/20 text-dawn-gold" : "bg-white/5 text-dawn-muted"
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-medium text-dawn-ivory">{t(titleKey)}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-dawn-muted">{t(descKey)}</span>
                  </span>
                  {scenario === key && (
                    <Check className="absolute right-2 top-2 size-3.5 text-dawn-gold" />
                  )}
                </label>
              ))}
            </RadioGroup>
          </div>

          <Separator className="my-2 bg-dawn-border/60" />

          {/* Intelligent address finder */}
          <div className="mt-5">
            <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
              <Search className="size-3.5" />
              {t("discover.locate.finderLabel")}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Input
                  value={rawQuery}
                  onChange={(e) => onRawQueryChange(e.target.value)}
                  placeholder={t("discover.locate.inputPlaceholder")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !geocodeLoading) onLocate();
                  }}
                  className="h-11 border-dawn-border bg-dawn-void/60 text-sm text-dawn-ivory placeholder:text-dawn-muted/70 focus-visible:border-dawn-gold/60 focus-visible:ring-dawn-gold/30"
                  aria-label={t("discover.locate.propertyQueryAria")}
                />
                {detected && (
                  <div className="absolute -bottom-5 right-1 flex items-center gap-1.5 text-[10px] font-mono text-dawn-muted">
                    <span className="capitalize">{detected.type.replace(/_/g, " ")}</span>
                    <span>·</span>
                    <span>{Math.round(detected.confidence * 100)}%</span>
                  </div>
                )}
              </div>
              <DawnButton
                variant="gold"
                size="lg"
                onClick={onLocate}
                disabled={geocodeLoading || !rawQuery.trim()}
                className="shrink-0"
              >
                {geocodeLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Search className="size-4" />
                )}
                {t("discover.locate.cta")}
              </DawnButton>
            </div>

            {/* Detected hint + confidence */}
            {detected && (
              <div className="mt-7 rounded-md border border-dawn-cyan/30 bg-dawn-cyan/5 p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge className="border-dawn-cyan/40 bg-dawn-cyan/15 text-dawn-cyan">
                    {t("discover.locate.detected")}: {detected.type.replace(/_/g, " ")}
                  </Badge>
                  <span className="font-mono text-[10px] text-dawn-muted">
                    {t("discover.locate.confidencePct").replace("{n}", String(Math.round(detected.confidence * 100)))}
                  </span>
                </div>
                <p className="text-xs text-dawn-ivory/90">{detected.hint}</p>
                <div className="mt-2">
                  <Progress
                    value={Math.round(detected.confidence * 100)}
                    className="h-1 bg-white/8 [&_[data-slot=progress-indicator]]:bg-dawn-cyan"
                  />
                </div>
              </div>
            )}

            {/* Input type chips */}
            <div className="mt-5">
              <div className="mb-2 text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
                {t("discover.locate.acceptedTypes")}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {INPUT_CHIPS.map((chip) => {
                  const active = detected?.type === chip.type;
                  return (
                    <span
                      key={chip.type}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition-all",
                        active
                          ? "border-dawn-gold/60 bg-dawn-gold/15 text-dawn-gold"
                          : "border-dawn-border bg-dawn-night/40 text-dawn-muted"
                      )}
                    >
                      {t(chip.labelKey)}
                    </span>
                  );
                })}
              </div>
            </div>

            <p className="mt-4 text-xs text-dawn-muted">
              {t("discover.locate.tryExamples")}
            </p>
          </div>
        </GlassCard>
      </div>

      {/* Map preview */}
      <div className="lg:col-span-2">
        <GlassCard padding="md" variant="panel-2" glow={preview ? "gold" : "none"}>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
              <MapPin className="size-3.5 text-dawn-gold" />
              {t("discover.locate.sitePreview")}
            </div>
            {preview && (
              <Badge className="border-dawn-success/40 bg-dawn-success/10 text-dawn-success">
                <ShieldCheck className="mr-1 size-3" />
                {t("discover.locate.verified")}
              </Badge>
            )}
          </div>
          {preview ? (
            <div className="relative h-[320px] overflow-hidden rounded-xl border border-dawn-border">
              <LeafletMap
                lat={preview.lat}
                lng={preview.lng}
                propertyName={preview.propertyName}
                address={preview.address}
                zoom={17}
              />
            </div>
          ) : (
            <div className="relative h-[320px] overflow-hidden rounded-xl border border-dawn-border bg-dawn-void/60 text-center">
              <div className="absolute inset-0 dawn-grid-bg opacity-30" />
              <div className="relative flex h-full flex-col items-center justify-center gap-3">
                <MapPin className="size-8 text-dawn-muted/60" />
                <p className="max-w-[220px] text-xs text-dawn-muted">
                  {t("discover.locate.mapEmpty")}
                </p>
              </div>
            </div>
          )}
          {preview && (
            <div className="mt-3 space-y-1">
              <div className="truncate text-sm font-medium text-dawn-ivory">{preview.propertyName}</div>
              <div className="truncate text-xs text-dawn-muted">{preview.address}</div>
              <div className="font-mono text-[10px] text-dawn-cyan">
                {preview.lat.toFixed(5)}, {preview.lng.toFixed(5)}
              </div>
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}

// ===========================================================================
// Step 2 — DISCOVER DETAILS
// ===========================================================================

interface DiscoverStepProps {
  preview: PropertyPreview;
  editing: boolean;
  onToggleEdit: () => void;
  onEdit: (patch: Partial<PropertyPreview>) => void;
  onResetEdit: () => void;
  priorSolarAttempt: boolean;
  onPriorSolarAttemptChange: (v: boolean) => void;
  blockers: BlockersState;
  onToggleBlocker: (k: keyof BlockersState) => void;
  sensitiveFlags: SensitiveContentFlag[];
  onContinue: () => void;
  t: (k: string) => string;
  formatArea: (n: number) => string;
  formatCurrency: (n: number) => string;
  formatNumber: (n: number) => string;
}

function DiscoverStep({
  preview,
  editing,
  onToggleEdit,
  onEdit,
  onResetEdit,
  priorSolarAttempt,
  onPriorSolarAttemptChange,
  blockers,
  onToggleBlocker,
  sensitiveFlags,
  onContinue,
  t,
  formatArea,
  formatCurrency,
  formatNumber,
}: DiscoverStepProps) {
  // Detail rows derived from preview.
  const rows: Array<{ label: string; value: string; field?: keyof PropertyPreview; raw?: number; isArea?: boolean; isCurrency?: boolean; isNumber?: boolean }> = [
    { label: t("discover.detail.propertyType"), value: preview.propertyType, field: "propertyType" },
    { label: t("discover.detail.roofType"), value: preview.roofType, field: "roofType" },
    { label: t("discover.detail.yearBuilt"), value: String(preview.yearBuilt), field: "yearBuilt" },
    { label: t("discover.detail.buildingArea"), value: formatArea(preview.buildingSqft), raw: preview.buildingSqft, field: "buildingSqft", isArea: true },
    { label: t("discover.detail.lotArea"), value: formatArea(preview.lotSqft), raw: preview.lotSqft, field: "lotSqft", isArea: true },
    { label: t("discover.detail.roofArea"), value: formatArea(preview.estimatedRoofAreaSqft), raw: preview.estimatedRoofAreaSqft, field: "estimatedRoofAreaSqft", isArea: true },
    { label: t("discover.detail.usableArea"), value: formatArea(preview.estimatedUsableAreaSqft), raw: preview.estimatedUsableAreaSqft, field: "estimatedUsableAreaSqft", isArea: true },
    { label: t("discover.detail.solarKwdc"), value: `${formatNumber(preview.estimatedSolarKwdc)} kW`, raw: preview.estimatedSolarKwdc, field: "estimatedSolarKwdc", isNumber: true },
    { label: t("discover.detail.annualProduction"), value: `${formatNumber(preview.estimatedAnnualKwh)} kWh`, raw: preview.estimatedAnnualKwh, field: "estimatedAnnualKwh", isNumber: true },
    { label: t("discover.detail.annualValue"), value: formatCurrency(preview.estimatedAnnualValue), raw: preview.estimatedAnnualValue, field: "estimatedAnnualValue", isCurrency: true },
    { label: t("discover.detail.carbonOffset"), value: `${formatNumber(preview.estimatedCarbonOffsetTons)} t/yr`, raw: preview.estimatedCarbonOffsetTons, field: "estimatedCarbonOffsetTons", isNumber: true },
    { label: t("discover.detail.utilityProvider"), value: preview.utilityProvider, field: "utilityProvider" },
  ];

  return (
    <div className="space-y-4">
      {sensitiveFlags.length > 0 && <SensitiveContentBanner flags={sensitiveFlags} />}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* LEFT: Property identity */}
        <GlassCard padding="md" variant="panel-2">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
              <Building2 className="size-3.5 text-dawn-gold" />
              {t("discover.identity.title")}
            </div>
            <Badge className="border-dawn-success/40 bg-dawn-success/10 text-dawn-success">
              <ShieldCheck className="mr-1 size-3" />
              {t("discover.identity.verified")}
            </Badge>
          </div>
          {editing ? (
            <div className="space-y-2">
              <LabeledInput label={t("discover.identity.propertyName")} value={preview.propertyName} onChange={(v) => onEdit({ propertyName: v })} />
              <LabeledInput label={t("discover.identity.address")} value={preview.address} onChange={(v) => onEdit({ address: v })} />
              <div className="grid grid-cols-2 gap-2">
                <LabeledInput label={t("discover.identity.city")} value={preview.city} onChange={(v) => onEdit({ city: v })} />
                <LabeledInput label={t("discover.identity.state")} value={preview.state} onChange={(v) => onEdit({ state: v })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <LabeledInput label={t("discover.identity.postal")} value={preview.postalCode} onChange={(v) => onEdit({ postalCode: v })} />
                <LabeledInput label={t("discover.identity.country")} value={preview.country} onChange={(v) => onEdit({ country: v })} />
              </div>
              <div className="flex gap-2 pt-1">
                <DawnButton variant="cyan" size="sm" onClick={onToggleEdit}>
                  <Check className="size-3.5" />
                  {t("discover.identity.done")}
                </DawnButton>
                <DawnButton variant="ghost-gold" size="sm" onClick={onResetEdit}>
                  {t("discover.identity.reset")}
                </DawnButton>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-base font-semibold text-dawn-ivory">{preview.propertyName}</div>
              <div className="mt-1 text-sm text-dawn-muted">{preview.address}</div>
              <div className="mt-0.5 text-sm text-dawn-muted">
                {preview.city}, {preview.state} {preview.postalCode}
              </div>
              <div className="mt-0.5 text-xs font-mono text-dawn-cyan">
                {preview.lat.toFixed(5)}, {preview.lng.toFixed(5)}
              </div>
              <button
                type="button"
                onClick={onToggleEdit}
                className="mt-3 inline-flex items-center gap-1 text-xs text-dawn-gold hover:underline"
              >
                <Pencil className="size-3" />
                {t("discover.identity.edit")}
              </button>
            </div>
          )}
        </GlassCard>

        {/* CENTER: Map */}
        <div className="lg:col-span-1">
          <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-dawn-border">
            <LeafletMap
              lat={preview.lat}
              lng={preview.lng}
              propertyName={preview.propertyName}
              address={preview.address}
              zoom={18}
            />
          </div>
        </div>

        {/* RIGHT: Discovered details */}
        <GlassCard padding="md" variant="panel-2" glow="cyan">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
              <Radar className="size-3.5 text-dawn-cyan" />
              {t("discover.discover.title")}
            </div>
            <button
              type="button"
              onClick={onToggleEdit}
              className="inline-flex items-center gap-1 text-xs text-dawn-gold hover:underline"
            >
              <Pencil className="size-3" />
              {editing ? t("discover.identity.editing") : t("discover.identity.editAll")}
            </button>
          </div>

          <div className="space-y-1.5">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-start justify-between gap-3 border-b border-dawn-border/40 py-1.5 last:border-b-0"
              >
                <span className="text-xs text-dawn-muted">{row.label}</span>
                <span className="flex items-center gap-1.5 text-right text-xs font-medium text-dawn-ivory">
                  {row.value}
                  <Check className="size-3 shrink-0 text-dawn-success" />
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-md border border-dawn-cyan/20 bg-dawn-cyan/5 p-2.5 text-[11px] leading-snug text-dawn-muted">
            {t("discover.discover.autofillNote")}
          </div>

          <div className="mt-3">
            <ConfidenceBar
              value={preview.confidence}
              label={t("discover.discover.confidence")}
              color="cyan"
            />
          </div>
        </GlassCard>
      </div>

      {/* Blockers + prior solar */}
      <div className="grid gap-4 lg:grid-cols-3">
        <GlassCard padding="md" className="lg:col-span-2">
          <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
            <AlertTriangle className="size-3.5 text-dawn-warning" />
            {t("discover.blockers.title")}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {BLOCKER_FIELDS.map(({ key, labelKey }) => (
              <label
                key={key}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-md border p-2.5 transition-all",
                  blockers[key]
                    ? "border-dawn-warning/50 bg-dawn-warning/10"
                    : "border-dawn-border bg-dawn-night/30 hover:border-dawn-cyan/30"
                )}
              >
                <Checkbox
                  checked={blockers[key]}
                  onCheckedChange={() => onToggleBlocker(key)}
                  className="border-dawn-border data-[state=checked]:bg-dawn-warning data-[state=checked]:text-dawn-void"
                />
                <span className="text-xs text-dawn-ivory">{t(labelKey)}</span>
              </label>
            ))}
          </div>
        </GlassCard>

        <GlassCard padding="md" variant="panel-2">
          <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
            <Sparkles className="size-3.5 text-dawn-gold" />
            {t("discover.history.title")}
          </div>
          <label
            className={cn(
              "flex cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-all",
              priorSolarAttempt
                ? "border-dawn-gold/50 bg-dawn-gold/8"
                : "border-dawn-border bg-dawn-night/30"
            )}
          >
            <Checkbox
              checked={priorSolarAttempt}
              onCheckedChange={(v) => onPriorSolarAttemptChange(Boolean(v))}
              className="mt-0.5 border-dawn-border data-[state=checked]:bg-dawn-gold data-[state=checked]:text-dawn-void"
            />
            <span className="text-xs text-dawn-ivory">
              <span className="block font-medium">{t("discover.history.question")}</span>
              <span className="mt-0.5 block text-dawn-muted">
                {t("discover.history.answer")}
              </span>
            </span>
          </label>
        </GlassCard>
      </div>

      {/* Public data layers consulted — verification transparency panel */}
      <DataLayersPanel preview={preview} t={t} />

      {/* Continue */}
      <div className="flex justify-end">
        <DawnButton variant="gold" size="lg" onClick={onContinue}>
          {t("discover.continue.toAnalyze")}
          <ArrowRight className="size-4" />
        </DawnButton>
      </div>
    </div>
  );
}

function LabeledInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Label className="block">
      <span className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
        {label}
      </span>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 border-dawn-border bg-dawn-void/60 text-xs text-dawn-ivory focus-visible:border-dawn-gold/50 focus-visible:ring-dawn-gold/30"
      />
    </Label>
  );
}

// ===========================================================================
// Public Data Layers verification panel
// ===========================================================================

const CATEGORY_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  MapPin,
  FileText,
  Building2,
  Box,
  Radar,
  Sun,
  Zap,
  Trees,
  Users,
  Camera,
};

function DataLayersPanel({
  preview,
  t,
}: {
  preview: PropertyPreview;
  t: (k: string) => string;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [verified, setVerified] = React.useState<VerifiedLayer[] | null>(null);

  // Run verification (simulated) on mount
  React.useEffect(() => {
    setVerifying(true);
    const timer = setTimeout(() => {
      const results = simulateVerification(preview, preview.propertyType || "commercial");
      setVerified(results);
      setVerifying(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [preview.lat, preview.lng, preview.propertyName]);

  const threeD = assess3DDataAvailability(preview.lat, preview.lng, preview.country);
  const consultedCount = verified ? verified.filter((v) => v.status !== "unavailable").length : 0;
  const totalCount = DATA_LAYERS.length;

  return (
    <GlassCard padding="md" variant="panel-2">
      {/* Header */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between text-left"
      >
        <div className="flex items-center gap-2">
          <Database className="size-4 text-dawn-cyan" />
          <span className="text-xs font-medium uppercase tracking-wider text-dawn-muted">
            {t("discover.datalayers.title")}
          </span>
          {verifying ? (
            <span className="flex items-center gap-1 text-[10px] text-dawn-cyan">
              <Loader2 className="size-3 animate-spin" />
              {t("discover.datalayers.verifying")}
            </span>
          ) : verified ? (
            <span className="rounded-full border border-dawn-success/40 bg-dawn-success/10 px-2 py-0.5 text-[10px] font-medium text-dawn-success">
              {consultedCount}/{totalCount} {t("discover.datalayers.consulted")}
            </span>
          ) : null}
        </div>
        {expanded ? <ChevronDown className="size-4 text-dawn-muted" /> : <ChevronRight className="size-4 text-dawn-muted" />}
      </button>

      <p className="mt-2 text-xs text-dawn-muted">
        {t("discover.datalayers.subtitle")}
      </p>

      {/* 3D readiness badge */}
      {!verifying && (
        <div className={cn(
          "mt-3 flex items-start gap-2.5 rounded-md border p-2.5",
          threeD.readiness === "high"
            ? "border-dawn-gold/40 bg-dawn-gold/8"
            : threeD.readiness === "medium"
            ? "border-dawn-cyan/30 bg-dawn-cyan/5"
            : "border-dawn-border bg-dawn-night/30"
        )}>
          <Box className={cn(
            "mt-0.5 size-4 shrink-0",
            threeD.readiness === "high" ? "text-dawn-gold" : "text-dawn-cyan"
          )} />
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-dawn-ivory">
                {t("discover.datalayers.3dReadiness")}
              </span>
              <span className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-medium uppercase",
                threeD.readiness === "high"
                  ? "bg-dawn-gold/20 text-dawn-gold"
                  : threeD.readiness === "medium"
                  ? "bg-dawn-cyan/20 text-dawn-cyan"
                  : "bg-dawn-muted/20 text-dawn-muted"
              )}>
                {threeD.readiness}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-dawn-muted">{threeD.readinessLabel}</p>
            {threeD.enables.length > 0 && (
              <ul className="mt-1.5 space-y-0.5">
                {threeD.enables.map((e, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[11px] text-dawn-ivory/80">
                    <Check className="mt-0.5 size-2.5 shrink-0 text-dawn-success" />
                    {e}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Expanded layers list */}
      {expanded && (
        <div className="mt-3 max-h-96 space-y-1.5 overflow-y-auto pr-1">
          {verifying ? (
            <div className="space-y-1.5">
              {DATA_LAYERS.slice(0, 6).map((layer) => (
                <div
                  key={layer.id}
                  className="flex items-center gap-2.5 rounded-md border border-dawn-border/50 bg-dawn-night/30 p-2"
                >
                  <Loader2 className="size-3 animate-spin text-dawn-cyan" />
                  <div className="flex-1">
                    <div className="text-xs font-medium text-dawn-ivory">{layer.name}</div>
                    <div className="text-[10px] text-dawn-muted">{layer.source}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : verified ? (
            verified.map((v) => {
              const meta = CATEGORY_META[v.layer.category];
              const Icon = CATEGORY_ICON[meta.icon] || Database;
              const isUnavailable = v.status === "unavailable";
              return (
                <div
                  key={v.layer.id}
                  className={cn(
                    "rounded-md border p-2.5 transition-colors",
                    isUnavailable
                      ? "border-dawn-border/30 bg-dawn-night/20 opacity-60"
                      : "border-dawn-border/50 bg-dawn-night/40"
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <Icon
                      className="mt-0.5 size-3.5 shrink-0"
                      style={{ color: meta.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-medium text-dawn-ivory">
                          {v.layer.name}
                        </span>
                        {v.layer.is3D && (
                          <span className="rounded bg-dawn-gold/15 px-1 py-0.5 text-[9px] font-bold uppercase text-dawn-gold">
                            3D
                          </span>
                        )}
                        {v.status === "verified" && (
                          <Check className="size-3 text-dawn-success" />
                        )}
                      </div>
                      <div className="text-[10px] text-dawn-muted">
                        {v.layer.source} · {v.layer.coverage}
                      </div>
                      <div className="mt-1 text-[11px] leading-snug text-dawn-ivory/80">
                        {isUnavailable ? (
                          <span className="italic text-dawn-muted">{v.finding}</span>
                        ) : (
                          v.finding
                        )}
                      </div>
                      {!isUnavailable && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {v.layer.feeds.slice(0, 4).map((f) => (
                            <span
                              key={f}
                              className="rounded border border-dawn-border/40 bg-dawn-void/40 px-1.5 py-0.5 text-[9px] text-dawn-muted"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {v.layer.url && v.layer.url !== "#" && !isUnavailable && (
                      <a
                        href={v.layer.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-dawn-muted transition-colors hover:text-dawn-cyan"
                        aria-label={`Open ${v.layer.name}`}
                      >
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          ) : null}
        </div>
      )}

      {/* Footer note */}
      {!verifying && verified && (
        <div className="mt-3 border-t border-dawn-border/40 pt-2.5 text-[10px] leading-snug text-dawn-muted">
          {DATA_LAYERS_DISCLAIMER_EN}
        </div>
      )}
    </GlassCard>
  );
}

// ===========================================================================
// Step 3 — ANALYZE SURFACES
// ===========================================================================

interface AnalyzeStepProps {
  surfaces: SurfaceCandidate[];
  selectedSurfaceIds: Set<string>;
  onToggleSurface: (id: string) => void;
  onContinue: () => void;
  t: (k: string) => string;
  formatArea: (n: number) => string;
  formatNumber: (n: number) => string;
}

function AnalyzeStep({
  surfaces,
  selectedSurfaceIds,
  onToggleSurface,
  onContinue,
  t,
  formatArea,
  formatNumber,
}: AnalyzeStepProps) {
  const selected = surfaces.filter((s) => selectedSurfaceIds.has(s.id));
  const totalUsable = selected.reduce((sum, s) => sum + s.areaSqft, 0);
  const totalKwh = selected.reduce((sum, s) => sum + s.estimatedKwh, 0);
  const avgSuitability =
    selected.length > 0
      ? Math.round(selected.reduce((sum, s) => sum + s.suitabilityScore, 0) / selected.length)
      : 0;

  const suitabilityTierKey =
    avgSuitability >= 85 ? "grade.high" : avgSuitability >= 70 ? "grade.strong" : avgSuitability >= 50 ? "grade.fair" : "grade.low";
  const tierColor =
    suitabilityTierKey === "grade.high" ? "text-dawn-gold" :
    suitabilityTierKey === "grade.strong" ? "text-dawn-cyan" :
    suitabilityTierKey === "grade.fair" ? "text-dawn-warning" : "text-dawn-muted";

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      {/* LEFT: summary */}
      <div className="lg:col-span-2">
        <GlassCard padding="lg" glow="cyan" className="h-full">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
            <Radar className="size-3.5 text-dawn-cyan" />
            {t("discover.analyze.title")}
          </div>
          <p className="mt-2 text-sm text-dawn-muted">{t("discover.analyze.desc")}</p>

          {/* Legend */}
          <div className="mt-5 flex flex-wrap gap-2">
            {SURFACE_LEGEND.map((l) => (
              <div key={l.type} className="flex items-center gap-1.5 text-[10px] text-dawn-muted">
                <span className="size-2.5 rounded-sm" style={{ background: l.color }} />
                {t(l.labelKey)}
              </div>
            ))}
          </div>

          <Separator className="my-5 bg-dawn-border/60" />

          {/* Big number */}
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
              {t("discover.analyze.totalUsable")} ({t("discover.analyze.selected")}: {selected.length})
            </div>
            <div className="mt-1 font-mono text-3xl text-dawn-ivory">
              {formatArea(totalUsable)}
            </div>
          </div>

          <div className="mt-5 flex items-end justify-between gap-4">
            <div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
                {t("discover.analyze.suitability")}
              </div>
              <div className={cn("mt-1 text-2xl font-semibold", tierColor)}>{t(suitabilityTierKey)}</div>
            </div>
            {/* Circular percentage */}
            <CircularPercentage value={avgSuitability} />
          </div>

          <Separator className="my-5 bg-dawn-border/60" />

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-dawn-muted">{t("discover.analyze.estProduction")}</div>
              <div className="font-mono text-dawn-ivory">{formatNumber(totalKwh)} kWh/yr</div>
            </div>
            <div>
              <div className="text-dawn-muted">{t("discover.analyze.avgSuitability")}</div>
              <div className="font-mono text-dawn-ivory">{avgSuitability}/100</div>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* RIGHT: surface candidate grid */}
      <div className="lg:col-span-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {surfaces.map((s) => {
            const selected = selectedSurfaceIds.has(s.id);
            const colors = suitabilityColor(s.suitability);
            return (
              <GlassCard
                key={s.id}
                padding="md"
                variant="panel-2"
                glow={selected ? "gold" : "none"}
                className={cn(
                  "transition-all",
                  selected ? "ring-1 ring-dawn-gold/40" : "opacity-90"
                )}
              >
                <div className="flex items-start gap-3">
                  {/* SVG thumbnail */}
                  <SurfaceThumb type={s.type} area={s.areaSqft} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-dawn-ivory">{s.label}</div>
                        <div className="text-[10px] text-dawn-muted">{surfaceTypeLabel(s.type, t)}</div>
                      </div>
                      <Badge className={cn("shrink-0 border", colors.badge)}>
                        {s.suitability}
                      </Badge>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1 text-[11px]">
                      <div>
                        <div className="text-dawn-muted">{t("discover.analyze.area")}</div>
                        <div className="font-mono text-dawn-ivory">{formatArea(s.areaSqft)}</div>
                      </div>
                      <div>
                        <div className="text-dawn-muted">{t("discover.analyze.production")}</div>
                        <div className="font-mono text-dawn-ivory">{formatNumber(s.estimatedKwh)} kWh</div>
                      </div>
                    </div>
                    <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-dawn-ivory">
                      <Checkbox
                        checked={selected}
                        onCheckedChange={() => onToggleSurface(s.id)}
                        className="border-dawn-border data-[state=checked]:bg-dawn-gold data-[state=checked]:text-dawn-void"
                      />
                      {selected ? t("discover.analyze.included") : t("discover.analyze.include")}
                    </label>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>

        <div className="mt-4 flex justify-end">
          <DawnButton variant="gold" size="lg" onClick={onContinue} disabled={selected.length === 0}>
            {t("discover.analyze.continue")}
            <ArrowRight className="size-4" />
          </DawnButton>
        </div>
      </div>
    </div>
  );
}

function SurfaceThumb({ type, area }: { type: SurfaceCandidate["type"]; area: number }) {
  const color = surfaceTypeColor(type);
  // Scale thumbnail area roughly to the surface area.
  const pct = Math.min(1, Math.max(0.18, Math.sqrt(area) / 220));
  return (
    <div className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dawn-border bg-dawn-void/70">
      <div className="absolute inset-0 dawn-grid-bg opacity-40" />
      <svg viewBox="0 0 40 40" className="relative size-12" aria-hidden>
        {type === "roof" && (
          <rect x={20 - 14 * pct} y={20 - 10 * pct} width={28 * pct} height={20 * pct} fill={color} opacity={0.85} rx="1" />
        )}
        {type === "secondary_roof" && (
          <g>
            <rect x={20 - 10 * pct} y={20 - 7 * pct} width={20 * pct} height={14 * pct} fill={color} opacity={0.7} rx="1" />
            <rect x={22} y={22} width={8} height={6} fill={color} opacity={0.4} rx="1" />
          </g>
        )}
        {type === "parking" && (
          <g>
            <rect x={20 - 12 * pct} y={18} width={24 * pct} height={3} fill={color} opacity={0.9} />
            <rect x={20 - 10 * pct} y={21} width={3} height={8} fill={color} opacity={0.5} />
            <rect x={20 + 7 * pct} y={21} width={3} height={8} fill={color} opacity={0.5} />
          </g>
        )}
        {type === "glass_facade" && (
          <g>
            <rect x={20 - 6 * pct} y={20 - 12 * pct} width={12 * pct} height={24 * pct} fill={color} opacity={0.6} rx="0.5" />
            <line x1="20" y1={20 - 12 * pct} x2="20" y2={20 + 12 * pct} stroke={color} strokeWidth="0.4" />
            <line x1={20 - 6 * pct} y1="20" x2={20 + 6 * pct} y2="20" stroke={color} strokeWidth="0.4" />
          </g>
        )}
        {type === "land" && (
          <g>
            <rect x={20 - 14 * pct} y={24} width={28 * pct} height={6} fill={color} opacity={0.4} rx="1" />
            <circle cx={20 - 8 * pct} cy={20} r="2" fill={color} opacity={0.8} />
            <circle cx={20 + 4 * pct} cy={18} r="2.4" fill={color} opacity={0.9} />
            <circle cx={20 + 10 * pct} cy={22} r="1.6" fill={color} opacity={0.7} />
          </g>
        )}
      </svg>
    </div>
  );
}

function CircularPercentage({ value }: { value: number }) {
  const { t } = useLocale();
  const pct = Math.max(0, Math.min(100, value));
  const r = 30;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  const color = pct >= 85 ? "#f5b642" : pct >= 70 ? "#16c8f3" : pct >= 50 ? "#ffcc68" : "#9fb2c2";
  return (
    <div className="relative size-20">
      <svg width="80" height="80" viewBox="0 0 80 80" className="-rotate-90">
        <circle cx="40" cy="40" r={r} fill="rgba(7,24,39,0.6)" stroke="rgba(255,255,255,0.10)" strokeWidth="6" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          style={{ filter: `drop-shadow(0 0 4px ${color}66)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-sm font-semibold text-dawn-ivory">{Math.round(pct)}%</span>
        <span className="text-[8px] uppercase tracking-wider text-dawn-muted">{t("discover.analyze.fit")}</span>
      </div>
    </div>
  );
}

// ===========================================================================
// Step 4 — BUILD SCENARIOS
// ===========================================================================

interface BuildStepProps {
  cards: Array<{
    key: string;
    titleKey: string;
    icon: React.ComponentType<{ className?: string }>;
    kwdc: number;
    annualKwh: number;
    annualValue: number;
    paybackYears: number;
    surfaces: SurfaceCandidate[];
    blurbKey: string;
  }>;
  selectedKey: string;
  onSelect: (k: string) => void;
  recommendedKey: string;
  expandedKey: string | null;
  onToggleExpand: (k: string) => void;
  onContinue: () => void;
  t: (k: string) => string;
  formatCurrency: (n: number) => string;
  formatNumber: (n: number) => string;
}

function BuildStep({
  cards,
  selectedKey,
  onSelect,
  recommendedKey,
  expandedKey,
  onToggleExpand,
  onContinue,
  t,
  formatCurrency,
  formatNumber,
}: BuildStepProps) {
  return (
    <div>
      <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
        <Layers className="size-3.5 text-dawn-gold" />
        {t("discover.build.title")}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const isSelected = card.key === selectedKey;
          const isRecommended = card.key === recommendedKey;
          const isExpanded = expandedKey === card.key;
          const Icon = card.icon;
          return (
            <GlassCard
              key={card.key}
              padding="md"
              variant="panel"
              glow={isSelected ? "gold" : "none"}
              className={cn(
                "relative cursor-pointer transition-all",
                isSelected ? "ring-1 ring-dawn-gold/60" : "hover:border-dawn-cyan/40"
              )}
              onClick={() => onSelect(card.key)}
            >
              {isRecommended && (
                <div className="absolute -top-2 left-4">
                  <Badge className="border-dawn-gold/60 bg-dawn-gold/20 text-dawn-gold">
                    <Sparkles className="mr-1 size-3" />
                    {t("discover.build.recommended")}
                  </Badge>
                </div>
              )}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-md bg-dawn-gold/15 text-dawn-gold">
                    <Icon className="size-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-dawn-ivory">{t(card.titleKey)}</div>
                    <div className="text-[10px] text-dawn-muted">{card.surfaces.length} surface{card.surfaces.length === 1 ? "" : "s"}</div>
                  </div>
                </div>
                <div
                  className={cn(
                    "flex size-5 items-center justify-center rounded-full border",
                    isSelected ? "border-dawn-gold bg-dawn-gold text-dawn-void" : "border-dawn-border"
                  )}
                >
                  {isSelected && <Check className="size-3" />}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-dawn-muted">System size</div>
                  <div className="font-mono text-dawn-ivory">{formatNumber(card.kwdc)} kW DC</div>
                </div>
                <div>
                  <div className="text-dawn-muted">Annual kWh</div>
                  <div className="font-mono text-dawn-ivory">{formatNumber(card.annualKwh)}</div>
                </div>
                <div>
                  <div className="text-dawn-muted">Annual value</div>
                  <div className="font-mono text-dawn-gold">{formatCurrency(card.annualValue)}</div>
                </div>
                <div>
                  <div className="text-dawn-muted">Payback est.</div>
                  <div className="font-mono text-dawn-ivory">{card.paybackYears} yrs</div>
                </div>
              </div>

              <p className="mt-3 text-[11px] leading-snug text-dawn-muted">{card.blurb}</p>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleExpand(card.key);
                }}
                className="mt-3 inline-flex items-center gap-1 text-[11px] text-dawn-cyan hover:underline"
              >
                {isExpanded ? "Hide details" : "View details"}
                <ArrowUpRight className={cn("size-3 transition-transform", isExpanded && "rotate-90")} />
              </button>

              {isExpanded && (
                <div className="mt-2 space-y-1 border-t border-dawn-border/40 pt-2">
                  {card.surfaces.map((s) => (
                    <div key={s.id} className="flex items-center justify-between text-[11px]">
                      <span className="truncate text-dawn-ivory">{s.label}</span>
                      <span className="ml-2 shrink-0 font-mono text-dawn-muted">{formatNumber(s.estimatedKwh)} kWh</span>
                    </div>
                  ))}
                  {card.key === "resilience" && (
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-dawn-warning">
                      <Battery className="size-3" />
                      Includes battery storage add-on
                    </div>
                  )}
                  {card.key === "lightweight" && (
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-dawn-gold">
                      <Feather className="size-3" />
                      Lightweight / flexible PV — for roofs with weight or structural concerns
                    </div>
                  )}
                </div>
              )}
            </GlassCard>
          );
        })}
      </div>

      <div className="mt-6 flex justify-end">
        <DawnButton variant="gold" size="lg" onClick={onContinue}>
          Reveal My Opportunity Grade
          <ArrowRight className="size-4" />
        </DawnButton>
      </div>
    </div>
  );
}

// ===========================================================================
// Step 5 — REVIEW & SUBMIT
// ===========================================================================

interface ReviewStepProps {
  previewScore: ScoringResult | null;
  contact: ContactState;
  onContactChange: (patch: Partial<ContactState>) => void;
  submitState: SubmitState;
  onSubmit: () => void;
  t: (k: string) => string;
  formatCurrency: (n: number) => string;
}

function ReviewStep({
  previewScore,
  contact,
  onContactChange,
  submitState,
  onSubmit,
  t,
}: ReviewStepProps) {
  const breakdown = previewScore?.breakdown;
  const grade = (previewScore?.opportunityGrade ?? "Review Needed") as Grade;
  const score = previewScore?.score ?? 0;

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      {/* LEFT: Opportunity Grade */}
      <div className="lg:col-span-2">
        <GlassCard padding="lg" glow="gold" className="h-full">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
            <Sparkles className="size-3.5 text-dawn-gold" />
            {t("discover.review.title")}
          </div>

          <div className="mt-4 flex flex-col items-center">
            <GradeBadge grade={grade} score={score} size="lg" />
            <div className="mt-3 text-center text-sm text-dawn-ivory">
              Grade <span className="font-semibold text-dawn-gold">{grade}</span> · Score{" "}
              <span className="font-mono">{score}/100</span>
            </div>
            <div className="mt-1 text-center text-xs text-dawn-muted">
              Confidence{" "}
              <span className="font-mono text-dawn-cyan">
                {previewScore?.confidence ?? 0}%
              </span>
            </div>
          </div>

          {previewScore && (
            <p className="mt-4 rounded-md border border-dawn-border/50 bg-dawn-void/40 p-3 text-[11px] leading-snug text-dawn-ivory/90">
              {previewScore.assessmentSummary}
            </p>
          )}

          <Separator className="my-4 bg-dawn-border/60" />

          {/* Breakdown */}
          {breakdown && (
            <div className="space-y-3">
              <div className="text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
                Score breakdown
              </div>
              <ConfidenceBar
                value={(breakdown.surface / 25) * 100}
                label="Surface"
                color="gold"
                showValue={false}
              />
              <ConfidenceBar
                value={(breakdown.commercialValue / 25) * 100}
                label="Commercial value"
                color="gold"
                showValue={false}
              />
              <ConfidenceBar
                value={(breakdown.constructability / 20) * 100}
                label="Constructability"
                color="cyan"
                showValue={false}
              />
              <ConfidenceBar
                value={(breakdown.buyerFit / 20) * 100}
                label="Buyer fit"
                color="cyan"
                showValue={false}
              />
              <ConfidenceBar
                value={(breakdown.confidence / 10) * 100}
                label="Confidence"
                color="cyan"
                showValue={false}
              />
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-md border border-dawn-border/50 bg-dawn-void/30 p-2">
              <div className="text-dawn-muted">Route category</div>
              <div className="font-mono text-dawn-ivory">{previewScore?.routeCategory.replace(/_/g, " ") ?? "—"}</div>
            </div>
            <div className="rounded-md border border-dawn-border/50 bg-dawn-void/30 p-2">
              <div className="text-dawn-muted">Auto-route eligible</div>
              <div className={cn("font-mono", previewScore?.autoRouteEligible ? "text-dawn-success" : "text-dawn-warning")}>
                {previewScore?.autoRouteEligible ? "Yes" : "Hold for review"}
              </div>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* RIGHT: Contact form */}
      <div className="lg:col-span-3">
        <GlassCard padding="lg" variant="panel-2">
          <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
            <RouteIcon className="size-3.5 text-dawn-cyan" />
            Contact &amp; Consent
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name">
              <Input
                value={contact.name}
                onChange={(e) => onContactChange({ name: e.target.value })}
                placeholder="Jane Developer"
                className="h-10 border-dawn-border bg-dawn-void/60 text-sm text-dawn-ivory focus-visible:border-dawn-gold/50 focus-visible:ring-dawn-gold/30"
              />
            </Field>
            <Field label="Email" required>
              <Input
                type="email"
                value={contact.email}
                onChange={(e) => onContactChange({ email: e.target.value })}
                placeholder="jane@property.com"
                className="h-10 border-dawn-border bg-dawn-void/60 text-sm text-dawn-ivory focus-visible:border-dawn-gold/50 focus-visible:ring-dawn-gold/30"
              />
            </Field>
            <Field label="Phone">
              <Input
                value={contact.phone}
                onChange={(e) => onContactChange({ phone: e.target.value })}
                placeholder="+1 512-555-0199"
                className="h-10 border-dawn-border bg-dawn-void/60 text-sm text-dawn-ivory focus-visible:border-dawn-gold/50 focus-visible:ring-dawn-gold/30"
              />
            </Field>
            <Field label="Role / authority">
              <Select
                value={contact.role}
                onValueChange={(v) => onContactChange({ role: v })}
              >
                <SelectTrigger className="h-10 w-full border-dawn-border bg-dawn-void/60 text-sm text-dawn-ivory focus-visible:border-dawn-gold/50 focus-visible:ring-dawn-gold/30">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent className="border-dawn-border bg-dawn-night text-dawn-ivory">
                  {CONTACT_ROLES.map((r) => (
                    <SelectItem key={r.value} value={r.value} className="text-sm">
                      {t(r.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="mt-3">
            <Field label="Best next step (optional)">
              <Textarea
                value={contact.notes}
                onChange={(e) => onContactChange({ notes: e.target.value })}
                placeholder="Anything specific you want reviewed — urgency, constraints, prior quotes, etc."
                rows={3}
                className="border-dawn-border bg-dawn-void/60 text-sm text-dawn-ivory focus-visible:border-dawn-gold/50 focus-visible:ring-dawn-gold/30"
              />
            </Field>
          </div>

          <Separator className="my-4 bg-dawn-border/60" />

          {/* Consents */}
          <div className="space-y-2.5">
            <ConsentRow
              checked={contact.consentToContact}
              onCheckedChange={(v) => onContactChange({ consentToContact: v })}
              label="I consent to be contacted about my solar path review."
              hint="We respect your privacy. Your information is never shared or sold."
            />
            <ConsentRow
              checked={contact.consentToRoute}
              onCheckedChange={(v) => onContactChange({ consentToRoute: v })}
              label="I consent to share my property details with matched regional partners for routing."
              hint="Required for auto-routing to the best-fit installer."
            />
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-dawn-muted">
              <Lock className="size-3" />
              Encrypted in transit. Stored on a private, audit-logged system.
            </div>
            <DawnButton
              variant="gold"
              size="lg"
              onClick={onSubmit}
              disabled={submitState === "submitting"}
            >
              {submitState === "submitting" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {t("discover.review.cta")}
            </DawnButton>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Label className="block">
      <span className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
        {label} {required && <span className="text-dawn-danger">*</span>}
      </span>
      {children}
    </Label>
  );
}

function ConsentRow({
  checked,
  onCheckedChange,
  label,
  hint,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <TooltipProvider delayDuration={200}>
      <label
        className={cn(
          "flex cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-all",
          checked ? "border-dawn-success/40 bg-dawn-success/8" : "border-dawn-border bg-dawn-night/30"
        )}
      >
        <Checkbox
          checked={checked}
          onCheckedChange={(v) => onCheckedChange(Boolean(v))}
          className="mt-0.5 border-dawn-border data-[state=checked]:bg-dawn-success data-[state=checked]:text-dawn-void"
        />
        <span className="text-xs text-dawn-ivory">
          <span className="block font-medium">{label}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="mt-0.5 block cursor-help text-dawn-muted underline decoration-dotted">
                {hint}
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-[260px] border-dawn-border bg-dawn-night text-xs text-dawn-ivory">
              {hint}
            </TooltipContent>
          </Tooltip>
        </span>
      </label>
    </TooltipProvider>
  );
}

// ===========================================================================
// Success state
// ===========================================================================

function SuccessState({
  lead,
  onViewPacket,
  onHome,
}: {
  lead: SubmittedLeadResponse;
  onViewPacket: () => void;
  onHome: () => void;
}) {
  const autoRouted = lead.routeDecision.autoRouted;
  const partnerName = lead.routeDecision.partnerName;
  return (
    <div className="mx-auto max-w-3xl">
      <GlassCard padding="lg" glow="gold" className="text-center">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-dawn-success/15 text-dawn-success">
          <Check className="size-7" />
        </div>
        <div className="dawn-eyebrow mb-2 flex items-center justify-center gap-2">
          <Sparkles className="size-3.5 text-dawn-gold" />
          Lead Received
        </div>
        <h2 className="dawn-headline text-2xl text-dawn-ivory sm:text-3xl">
          Your Solar Path is Under Review
        </h2>
        <p className="mt-2 text-sm text-dawn-muted">
          Your opportunity has been logged. You'll receive your preliminary path
          review within 48 hours.
        </p>

        <div className="mt-6 inline-flex items-center gap-2 rounded-md border border-dawn-border/60 bg-dawn-void/40 px-3 py-1.5 font-mono text-xs text-dawn-cyan">
          <span className="text-dawn-muted">Public ID</span>
          {lead.lead.publicId}
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-dawn-border/50 bg-dawn-void/30 p-3 text-left">
            <div className="text-[10px] uppercase tracking-wider text-dawn-muted">Grade</div>
            <div className="mt-1 flex items-center gap-2">
              <GradeBadge grade={lead.scoringResult.opportunityGrade as Grade} score={lead.scoringResult.score} size="sm" />
              <span className="text-sm font-semibold text-dawn-gold">{lead.scoringResult.opportunityGrade}</span>
            </div>
          </div>
          <div className="rounded-md border border-dawn-border/50 bg-dawn-void/30 p-3 text-left">
            <div className="text-[10px] uppercase tracking-wider text-dawn-muted">Score</div>
            <div className="mt-1 font-mono text-lg text-dawn-ivory">{lead.scoringResult.score}/100</div>
          </div>
          <div className="rounded-md border border-dawn-border/50 bg-dawn-void/30 p-3 text-left">
            <div className="text-[10px] uppercase tracking-wider text-dawn-muted">Route decision</div>
            {autoRouted ? (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-dawn-success">
                <RouteIcon className="size-3.5" />
                <span>Auto-routed to <span className="font-semibold">{partnerName}</span></span>
              </div>
            ) : (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-dawn-warning">
                <AlertTriangle className="size-3.5" />
                <span>Held for expert review</span>
              </div>
            )}
          </div>
        </div>

        {lead.lead.assessmentSummary && (
          <p className="mt-4 rounded-md border border-dawn-border/50 bg-dawn-void/40 p-3 text-[11px] leading-snug text-dawn-ivory/90">
            {lead.lead.assessmentSummary}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <DawnButton variant="gold" size="lg" onClick={onViewPacket}>
            View My Packet
            <ArrowRight className="size-4" />
          </DawnButton>
          <DawnButton variant="ghost-gold" size="lg" onClick={onHome}>
            Back to Home
          </DawnButton>
        </div>
      </GlassCard>
    </div>
  );
}

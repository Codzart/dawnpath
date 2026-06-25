"use client";

/**
 * DAWNPATH.SOLAR — PacketView
 *
 * The printable / downloadable lead packet. Two variants share the same engine:
 *   • owner   — property-owner-facing (reassuring, preliminary, confidence-scored)
 *   • partner — partner-facing (operational, sales-focused, includes contact
 *               details when the lead is assigned)
 *
 * Layout is a 3-page printable report (mirrors the "Preliminary Solar Path Review"
 * reference image):
 *   Page 1 — Cover + hero metrics
 *   Page 2 — Executive summary / lead snapshot + surfaces + what we found
 *   Page 3 — Risk flags + assumptions + path forward + next steps + footer
 *
 * On screen the three pages stack vertically with spacing; in print they break
 * to separate physical pages via the `.print-page` class handled in globals.css.
 * The top action bar carries `no-print` so it disappears in the PDF output.
 */

import * as React from "react";
import {
  Sun,
  Layers,
  DollarSign,
  Globe2,
  MapPin,
  Building2,
  Warehouse,
  Home,
  Building,
  Car,
  CheckCircle2,
  AlertTriangle,
  Route,
  Calendar,
  Phone,
  Mail,
  ArrowRight,
  Download,
  Printer,
  FileText,
  ShieldCheck,
  TrendingUp,
  Clock,
  Lightbulb,
  Info,
} from "lucide-react";

import { GlassCard } from "@/components/dawn/glass-card";
import { DawnButton } from "@/components/dawn/dawn-button";
import { GradeBadge, type Grade } from "@/components/dawn/grade-badge";
import { ConfidenceBar } from "@/components/dawn/confidence-bar";
import { useLocale } from "@/components/dawn/locale-provider";
import { useViewStore, type PacketType } from "@/lib/view-store";
import { useAuthStore, getAuthHeader } from "@/lib/auth-store";
import { Logo } from "@/components/dawn/logo";
import {
  generateSurfaceCandidates,
  type SurfaceCandidate,
} from "@/lib/addressFinder";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { DISCLAIMER_SHORT_EN, PACKET_DISCLAIMERS_EN } from "@/lib/en-only";

export interface PacketViewProps {
  onNavigate: (view: "landing" | "discover" | "admin" | "partner") => void;
}

// ===== Types (mirrors Prisma Lead shape — only fields we consume) =====

interface Partner {
  id: string;
  name: string;
  partnerType: string;
  territory: string;
  email: string;
}

interface AuditLog {
  id: string;
  createdAt: string;
  actorType: string;
  action: string;
  detailsJson?: string | null;
}

interface Lead {
  id: string;
  publicId: string;
  createdAt: string;
  status: string;
  scenario: string;
  source: string;
  score: number;
  confidence: number;
  opportunityGrade: string;
  routeCategory?: string | null;
  recommendedPartnerType?: string | null;
  assessmentSummary?: string | null;
  scoreBreakdownJson?: string | null;
  packetJson?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  contactRole?: string | null;
  consentToContact: boolean;
  consentToRoute: boolean;
  propertyName?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country: string;
  lat?: number | null;
  lng?: number | null;
  inputType?: string | null;
  rawQuery?: string | null;
  propertyType?: string | null;
  website?: string | null;
  businessPhone?: string | null;
  roofType?: string | null;
  yearBuilt?: number | null;
  buildingSqft?: number | null;
  lotSqft?: number | null;
  estimatedRoofAreaSqft?: number | null;
  estimatedUsableAreaSqft?: number | null;
  estimatedSolarKwdc?: number | null;
  estimatedAnnualKwh?: number | null;
  estimatedAnnualValue?: number | null;
  estimatedCarbonOffsetTons?: number | null;
  priorSolarAttempt: boolean;
  blockerRoofWeight: boolean;
  blockerStructural: boolean;
  blockerRacking: boolean;
  blockerCrane: boolean;
  blockerMembrane: boolean;
  blockerShade: boolean;
  notes?: string | null;
  autoRouteEligible: boolean;
  autoRouteReason?: string | null;
  assignedPartner?: Partner | null;
  auditLogs?: AuditLog[];
}

interface ScoreBreakdown {
  surface: number;
  commercialValue: number;
  constructability: number;
  buyerFit: number;
  confidence: number;
  total: number;
}

interface PacketScenario {
  key: string;
  kwdc: number;
  annualKwh: number;
  annualValue: number;
  payback?: number;
}

interface PacketJsonShape {
  surfaces?: SurfaceCandidate[];
  scenarios?: PacketScenario[];
}

// ===== Label helpers =====

function partnerTypeLabel(type: string | null | undefined, t: (k: string) => string): string {
  if (!type) return "—";
  switch (type) {
    case "commercial_ci":
      return t("packet.partnerType.commercial_ci");
    case "residential_installer":
      return t("packet.partnerType.residential_installer");
    case "multi_unit_partner":
      return t("packet.partnerType.multi_unit_partner");
    case "carport_ev_storage":
      return t("packet.partnerType.carport_ev_storage");
    case "specialty_lightweight":
      return t("packet.partnerType.specialty_lightweight");
    default:
      return type;
  }
}

function routeCategoryLabel(cat: string | null | undefined, t: (k: string) => string): string {
  if (!cat) return "—";
  switch (cat) {
    case "active_surfaces_candidate":
      return t("packet.routeCategory.active_surfaces_candidate");
    case "traditional_ci":
      return t("packet.routeCategory.traditional_ci");
    case "residential_installer":
      return t("packet.routeCategory.residential_installer");
    case "multi_unit_partner":
      return t("packet.routeCategory.multi_unit_partner");
    case "carport_ev_storage":
      return t("packet.routeCategory.carport_ev_storage");
    case "review_hold":
      return t("packet.routeCategory.review_hold");
    default:
      return cat;
  }
}

function scenarioLabel(s: string | null | undefined, t: (k: string) => string): string {
  switch (s) {
    case "warehouse":
      return t("packet.scenarioLabel.warehouse");
    case "commercial":
      return t("packet.scenarioLabel.commercial");
    case "residential":
      return t("packet.scenarioLabel.residential");
    case "multi_unit":
      return t("packet.scenarioLabel.multi_unit");
    default:
      return s ?? "—";
  }
}

function scenarioIcon(scenario: string, className?: string): React.ReactNode {
  switch (scenario) {
    case "warehouse":
      return <Warehouse className={className} />;
    case "commercial":
      return <Building2 className={className} />;
    case "residential":
      return <Home className={className} />;
    case "multi_unit":
      return <Building className={className} />;
    default:
      return <Building2 className={className} />;
  }
}

function asGrade(s: string): Grade {
  const valid: Grade[] = [
    "A+",
    "A",
    "A-",
    "B+",
    "B",
    "B-",
    "C",
    "Review Needed",
  ];
  return (valid as string[]).includes(s) ? (s as Grade) : "Review Needed";
}

function parseBreakdown(json?: string | null): ScoreBreakdown | null {
  if (!json) return null;
  try {
    const obj = JSON.parse(json) as Partial<ScoreBreakdown>;
    if (
      typeof obj?.surface === "number" &&
      typeof obj?.commercialValue === "number" &&
      typeof obj?.constructability === "number" &&
      typeof obj?.buyerFit === "number" &&
      typeof obj?.confidence === "number" &&
      typeof obj?.total === "number"
    ) {
      return obj as ScoreBreakdown;
    }
  } catch {
    /* ignore malformed JSON */
  }
  return null;
}

function parsePacketJson(json?: string | null): PacketJsonShape | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as PacketJsonShape;
  } catch {
    return null;
  }
}

function deriveSurfaces(lead: Lead): SurfaceCandidate[] {
  const pj = parsePacketJson(lead.packetJson);
  if (pj?.surfaces && pj.surfaces.length > 0) return pj.surfaces;
  const usable = lead.estimatedUsableAreaSqft ?? 0;
  // Avoid degenerate (zero-area) surfaces if usable area is missing.
  const effectiveUsable = usable > 0 ? usable : 10_000;
  return generateSurfaceCandidates(lead.scenario, effectiveUsable);
}

function deriveScenarios(lead: Lead, t: (k: string) => string): PacketScenario[] {
  const pj = parsePacketJson(lead.packetJson);
  if (pj?.scenarios && pj.scenarios.length >= 3) return pj.scenarios.slice(0, 3);
  const base = lead.estimatedSolarKwdc ?? 0;
  const annualKwh = lead.estimatedAnnualKwh ?? 0;
  const annualValue = lead.estimatedAnnualValue ?? 0;
  return [
    {
      key: t("discover.build.maxProduction"),
      kwdc: base,
      annualKwh,
      annualValue,
      payback: 7.4,
    },
    {
      key: t("discover.build.bestRoi"),
      kwdc: +(base * 0.72).toFixed(1),
      annualKwh: Math.floor(annualKwh * 0.72),
      annualValue: Math.floor(annualValue * 0.72),
      payback: 6.1,
    },
    {
      key: t("discover.build.lowCapex"),
      kwdc: +(base * 0.5).toFixed(1),
      annualKwh: Math.floor(annualKwh * 0.5),
      annualValue: Math.floor(annualValue * 0.5),
      payback: 5.2,
    },
  ];
}

const suitabilityColor: Record<SurfaceCandidate["suitability"], string> = {
  Excellent: "#f5b642",
  Good: "#16c8f3",
  Fair: "#ffcc68",
  Poor: "#9fb2c2",
  Obstructed: "#ff6b5f",
};

// ====================================================================
// Main component
// ====================================================================

export function PacketView({ onNavigate }: PacketViewProps) {
  const { t, formatCurrency, formatNumber, formatArea, formatDate } =
    useLocale();
  const activeLeadId = useViewStore((s) => s.activeLeadId);
  const storePacketType = useViewStore((s) => s.packetType);

  const [lead, setLead] = React.useState<Lead | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [localPacketType, setLocalPacketType] = React.useState<PacketType>(
    storePacketType ?? "owner",
  );

  // Re-sync to the store's packetType when it changes externally.
  React.useEffect(() => {
    if (storePacketType) setLocalPacketType(storePacketType);
  }, [storePacketType]);

  // Fetch lead on mount / whenever activeLeadId changes.
  React.useEffect(() => {
    if (!activeLeadId) {
      setLead(null);
      setError(null);
      return;
    }
    let cancelled = false;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    fetch(`/api/leads/${activeLeadId}`, {
      signal: ctrl.signal,
      headers: { Authorization: getAuthHeader() },
    })
      .then(async (r) => {
        if (!r.ok) {
          const body = (await r.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(body?.error || `request_failed_${r.status}`);
        }
        return r.json() as Promise<{ lead: Lead }>;
      })
      .then((data) => {
        if (cancelled) return;
        setLead(data.lead);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "unknown_error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [activeLeadId]);

  // --- Empty state: no lead selected ---
  if (!activeLeadId) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
        <GlassCard
          variant="panel"
          padding="lg"
          glow="gold"
          className="max-w-md text-center"
        >
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full border border-dawn-gold/30 bg-dawn-gold/5">
            <FileText className="size-6 text-dawn-gold" />
          </div>
          <h2 className="dawn-headline text-2xl text-dawn-ivory">
            {t("packet.empty.title")}
          </h2>
          <p className="mt-2 text-sm text-dawn-muted">
            {t("packet.empty.body")}
          </p>
          <DawnButton
            variant="gold"
            className="mt-6"
            onClick={() => onNavigate("admin")}
          >
            {t("packet.empty.cta")}
            <ArrowRight className="size-4" />
          </DawnButton>
        </GlassCard>
      </div>
    );
  }

  // --- Loading state ---
  if (loading && !lead) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="no-print mb-6 flex items-center justify-between">
          <DawnButton
            variant="ghost-gold"
            size="sm"
            onClick={() => onNavigate("admin")}
          >
            <ArrowRight className="size-4 rotate-180" /> {t("packet.back")}
          </DawnButton>
          <div className="h-9 w-40 animate-pulse rounded-md bg-white/5" />
        </div>
        <div className="space-y-6">
          <div className="h-64 animate-pulse rounded-xl bg-white/5" />
          <div className="h-96 animate-pulse rounded-xl bg-white/5" />
          <div className="h-96 animate-pulse rounded-xl bg-white/5" />
        </div>
      </div>
    );
  }

  // --- Error state ---
  if (error && !lead) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
        <GlassCard variant="panel" padding="lg" className="max-w-md text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full border border-dawn-danger/30 bg-dawn-danger/5">
            <AlertTriangle className="size-6 text-dawn-danger" />
          </div>
          <h2 className="dawn-headline text-2xl text-dawn-ivory">
            {t("packet.error.title")}
          </h2>
          <p className="mt-2 break-words text-sm text-dawn-muted">{error}</p>
          <DawnButton
            variant="ghost-gold"
            className="mt-6"
            onClick={() => onNavigate("admin")}
          >
            <ArrowRight className="size-4 rotate-180" /> {t("packet.error.back")}
          </DawnButton>
        </GlassCard>
      </div>
    );
  }

  if (!lead) return null;

  const isPartner = localPacketType === "partner";
  const breakdown = parseBreakdown(lead.scoreBreakdownJson);
  const surfaces = deriveSurfaces(lead);
  const scenarios = deriveScenarios(lead, t);
  const grade = asGrade(lead.opportunityGrade);
  const kwdc = lead.estimatedSolarKwdc ?? 0;
  const annualKwh = lead.estimatedAnnualKwh ?? 0;
  const annualValue = lead.estimatedAnnualValue ?? 0;
  const carbonTons = lead.estimatedCarbonOffsetTons ?? 0;
  const backTarget: "admin" | "landing" = isPartner ? "admin" : "landing";

  const blockers: { key: string; label: string }[] = [];
  if (lead.blockerRoofWeight)
    blockers.push({
      key: "roof_weight",
      label: t("packet.riskFlag.roofWeight"),
    });
  if (lead.blockerStructural)
    blockers.push({
      key: "structural",
      label: t("packet.riskFlag.structural"),
    });
  if (lead.blockerRacking)
    blockers.push({
      key: "racking",
      label: t("packet.riskFlag.racking"),
    });
  if (lead.blockerCrane)
    blockers.push({
      key: "crane",
      label: t("packet.riskFlag.crane"),
    });
  if (lead.blockerMembrane)
    blockers.push({
      key: "membrane",
      label: t("packet.riskFlag.membrane"),
    });
  if (lead.blockerShade)
    blockers.push({
      key: "shade",
      label: t("packet.riskFlag.shade"),
    });

  const addressLine = [
    lead.address,
    [lead.city, lead.state].filter(Boolean).join(", "),
    lead.postalCode,
    lead.country,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* ===================== TOP ACTION BAR (no-print) ===================== */}
      <div className="no-print mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <DawnButton
          variant="ghost-gold"
          size="sm"
          onClick={() => onNavigate(backTarget)}
        >
          <ArrowRight className="size-4 rotate-180" /> {t("packet.back")}
        </DawnButton>
        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            value={localPacketType}
            onValueChange={(v) => setLocalPacketType(v as PacketType)}
          >
            <TabsList>
              <TabsTrigger value="owner">{t("packet.variant.owner")}</TabsTrigger>
              <TabsTrigger value="partner">{t("packet.variant.partner")}</TabsTrigger>
            </TabsList>
          </Tabs>
          <DawnButton
            variant="gold"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="size-4" />
            {t("packet.print")}
          </DawnButton>
        </div>
      </div>

      {/* ===================== PAGE 1 — COVER + HERO ===================== */}
      <div className="print-page">
        <GlassCard variant="panel" padding="lg" className="overflow-hidden">
          <div className="relative -m-5 lg:-m-7">
            <div className="absolute inset-0 dawn-horizon" aria-hidden />
            <div className="relative p-6 sm:p-10 lg:p-14">
              {/* Brand row */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <Logo variant="full" />
                <div className="dawn-eyebrow">
                  {isPartner
                    ? t("packet.partner.title")
                    : t("packet.owner.title")}
                </div>
              </div>

              <Separator className="my-6 bg-dawn-border" />

              {/* Headline */}
              <div className="space-y-3">
                <div className="dawn-eyebrow text-dawn-gold">
                  {t("packet.preparedFor")}{" "}
                  {isPartner ? t("packet.preparedFor.partner") : t("packet.preparedFor.owner")}
                </div>
                <h1 className="dawn-headline text-3xl text-dawn-ivory sm:text-4xl lg:text-5xl">
                  <span className="inline-flex items-center gap-3">
                    <span className="text-dawn-cyan">
                      {scenarioIcon(lead.scenario, "size-7 sm:size-9")}
                    </span>
                    {lead.propertyName || t("packet.untitledProperty")}
                  </span>
                </h1>
                <p className="flex items-start gap-2 text-sm text-dawn-muted sm:text-base">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-dawn-cyan" />
                  <span className="min-w-0 break-words">{addressLine}</span>
                </p>
              </div>

              {/* Hero metrics strip */}
              <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <HeroMetric label={t("packet.metric.opportunityGrade")} accent="gold">
                  <GradeBadge grade={grade} score={lead.score} size="lg" />
                </HeroMetric>
                <HeroMetric label={t("packet.metric.confidenceScore")} accent="cyan">
                  <div className="w-full max-w-[120px]">
                    <ConfidenceBar
                      value={lead.confidence}
                      color="cyan"
                      showValue
                    />
                  </div>
                </HeroMetric>
                <HeroMetric
                  label={t("packet.metric.systemSize")}
                  accent="gold"
                  value={`${formatNumber(kwdc)} ${t("packet.metric.kwDc")}`}
                  icon={<Sun className="size-4" />}
                />
                <HeroMetric
                  label={t("packet.metric.annualProduction")}
                  accent="cyan"
                  value={`${formatNumber(annualKwh)} kWh/yr`}
                  icon={<TrendingUp className="size-4" />}
                />
                <HeroMetric
                  label={t("packet.metric.annualValue")}
                  accent="gold"
                  value={formatCurrency(annualValue)}
                  icon={<DollarSign className="size-4" />}
                />
                <HeroMetric
                  label={t("packet.metric.carbonOffset")}
                  accent="cyan"
                  value={`${formatNumber(carbonTons)} tons`}
                  icon={<Globe2 className="size-4" />}
                />
              </div>

              <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-dawn-border pt-6">
                <p className="max-w-xl text-xs text-dawn-muted sm:text-sm">
                  {t("packet.publicDataNote")}
                </p>
                <div className="font-mono text-[11px] text-dawn-muted">
                  <div>{lead.publicId}</div>
                  <div>{formatDate(lead.createdAt)}</div>
                </div>
              </div>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* ===================== PAGE 2 — EXEC SUMMARY / LEAD SNAPSHOT ===================== */}
      <div className="print-page mt-6">
        <PageTitle
          eyebrow={isPartner ? t("packet.page2.partner.eyebrow") : t("packet.page2.owner.eyebrow")}
          title={
            isPartner
              ? t("packet.page2.partner.title")
              : t("packet.page2.owner.title")
          }
        />

        {/* Metric cards row */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MetricCard label={t("packet.metric.opportunityGrade")} accent="gold">
            <div className="flex flex-col items-center gap-2">
              <GradeBadge grade={grade} score={lead.score} size="md" />
              <span className="text-xs text-dawn-muted">
                {t("packet.metric.scoreLabel").replace("{n}", String(lead.score))}
              </span>
            </div>
          </MetricCard>
          <MetricCard label={t("packet.metric.confidence")} accent="cyan">
            <div className="font-mono text-2xl text-dawn-cyan">
              {lead.confidence}%
            </div>
            <ConfidenceBar
              value={lead.confidence}
              color="cyan"
              showValue={false}
              className="mt-3"
            />
          </MetricCard>
          <MetricCard label={t("packet.metric.systemSize")} accent="gold">
            <div className="font-mono text-2xl text-dawn-gold">
              {formatNumber(kwdc)}
            </div>
            <div className="text-xs text-dawn-muted">{t("packet.metric.kwDc")}</div>
          </MetricCard>
          <MetricCard label={t("packet.metric.productionValueCarbon")} accent="cyan">
            <div className="space-y-1 text-xs text-dawn-ivory">
              <div className="font-mono">{formatNumber(annualKwh)} kWh/yr</div>
              <div className="font-mono text-dawn-gold">
                {formatCurrency(annualValue)}
              </div>
              <div className="font-mono">{formatNumber(carbonTons)} tons CO₂e</div>
            </div>
          </MetricCard>
        </div>

        {/* Variant-specific page-2 content */}
        {isPartner ? (
          <PartnerPage2 lead={lead} breakdown={breakdown} surfaces={surfaces} />
        ) : (
          <OwnerPage2
            lead={lead}
            surfaces={surfaces}
            scenarios={scenarios}
            kwdc={kwdc}
            annualKwh={annualKwh}
          />
        )}
      </div>

      {/* ===================== PAGE 3 — RISK / ASSUMPTIONS / PATH FORWARD ===================== */}
      <div className="print-page mt-6">
        <PageTitle
          eyebrow={
            isPartner ? t("packet.page3.partner.eyebrow") : t("packet.page3.owner.eyebrow")
          }
          title={isPartner ? t("packet.page3.partner.title") : t("packet.page3.owner.title")}
        />

        {isPartner ? (
          <PartnerPage3 lead={lead} blockers={blockers} onNavigate={onNavigate} />
        ) : (
          <OwnerPage3 lead={lead} blockers={blockers} onNavigate={onNavigate} />
        )}

        {/* Footer (both variants) */}
        <GlassCard variant="panel-2" padding="md" className="mt-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <Logo variant="compact" />
            <div className="flex flex-wrap items-center gap-4 text-xs text-dawn-muted">
              <span className="flex items-center gap-1.5">
                <Mail className="size-3.5" /> hello@dawnpath.solar
              </span>
              <span className="flex items-center gap-1.5">
                <Phone className="size-3.5" /> +1 (512) 555-0149
              </span>
              <span className="flex items-center gap-1.5">
                <Globe2 className="size-3.5" /> dawnpath.solar
              </span>
            </div>
          </div>
          <Separator className="my-4 bg-dawn-border" />
          <p className="text-[11px] leading-relaxed text-dawn-muted">
            {DISCLAIMER_SHORT_EN}
          </p>
        </GlassCard>
      </div>
    </div>
  );
}

// ====================================================================
// Sub-components
// ====================================================================

function HeroMetric({
  label,
  value,
  icon,
  accent,
  children,
}: {
  label: string;
  value?: string;
  icon?: React.ReactNode;
  accent: "gold" | "cyan";
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dawn-border bg-dawn-night/50 p-3 backdrop-blur-sm">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
        {icon && (
          <span className={accent === "gold" ? "text-dawn-gold" : "text-dawn-cyan"}>
            {icon}
          </span>
        )}
        {label}
      </div>
      <div className="mt-2">
        {value ? (
          <div
            className={cn(
              "dawn-headline text-xl sm:text-2xl",
              accent === "gold" ? "text-dawn-gold" : "text-dawn-cyan",
            )}
          >
            {value}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function MetricCard({
  label,
  accent,
  children,
}: {
  label: string;
  accent: "gold" | "cyan";
  children: React.ReactNode;
}) {
  return (
    <GlassCard variant="panel" padding="md" glow={accent}>
      <div className="text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
        {label}
      </div>
      <div className="mt-3">{children}</div>
    </GlassCard>
  );
}

function PageTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <div className="dawn-eyebrow">{eyebrow}</div>
      <h2 className="dawn-headline mt-1 text-2xl text-dawn-ivory sm:text-3xl">
        {title}
      </h2>
    </div>
  );
}

function SnapshotRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
        {label}
      </div>
      <div className="mt-0.5 text-sm text-dawn-ivory">{value}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-xs uppercase tracking-wider text-dawn-muted">
        {label}
      </dt>
      <dd className="text-right text-sm font-medium text-dawn-ivory">{value}</dd>
    </div>
  );
}

function MiniTag({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-dawn-border bg-dawn-night/40 p-2.5">
      <div className="text-[10px] font-medium uppercase tracking-wider text-dawn-muted">
        {label}
      </div>
      <div className="mt-1 text-xs font-medium text-dawn-ivory">{value}</div>
    </div>
  );
}

function ContactRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-dawn-border bg-dawn-night/40 px-3 py-2">
      <span className="text-dawn-cyan">{icon}</span>
      <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-wider text-dawn-muted">
          {label}
        </div>
        <div className="truncate text-sm text-dawn-ivory">{value}</div>
      </div>
    </div>
  );
}

function ScoreBar({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number;
  max: number;
  color: "cyan" | "gold";
}) {
  const pct = Math.round((value / max) * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-dawn-muted">{label}</span>
        <span className="font-mono text-dawn-ivory">
          {value}/{max}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-dawn-void">
        <div
          className={cn(
            "h-full rounded-full",
            color === "gold" ? "bg-dawn-gold" : "bg-dawn-cyan",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function SurfaceThumbnail({ surface }: { surface: SurfaceCandidate }) {
  const color = suitabilityColor[surface.suitability];
  const cls = "absolute inset-0 h-full w-full";
  if (surface.type === "roof" || surface.type === "secondary_roof") {
    return (
      <svg viewBox="0 0 120 80" className={cls} preserveAspectRatio="xMidYMid slice">
        <rect width="120" height="80" fill="#041018" />
        <polygon
          points="10,55 60,25 110,55 110,70 10,70"
          fill="#0a2030"
          stroke={color}
          strokeWidth="1.5"
          opacity="0.9"
        />
        <polygon
          points="10,55 60,25 110,55"
          fill="none"
          stroke={color}
          strokeWidth="1"
          opacity="0.5"
        />
        <g stroke={color} strokeWidth="0.6" fill={color} opacity="0.55">
          <polygon points="20,53 60,25 70,30 30,57" />
          <polygon points="70,30 100,53 90,57 60,30" />
        </g>
      </svg>
    );
  }
  if (surface.type === "parking") {
    return (
      <svg viewBox="0 0 120 80" className={cls} preserveAspectRatio="xMidYMid slice">
        <rect width="120" height="80" fill="#041018" />
        <rect x="10" y="50" width="100" height="20" fill="#0a2030" />
        <polygon
          points="10,50 60,25 110,50"
          fill={color}
          opacity="0.12"
          stroke={color}
          strokeWidth="1.4"
        />
        <g stroke={color} strokeWidth="0.6" fill="none" opacity="0.7">
          <rect x="22" y="55" width="14" height="10" />
          <rect x="42" y="55" width="14" height="10" />
          <rect x="62" y="55" width="14" height="10" />
          <rect x="82" y="55" width="14" height="10" />
        </g>
      </svg>
    );
  }
  if (surface.type === "glass_facade") {
    return (
      <svg viewBox="0 0 120 80" className={cls} preserveAspectRatio="xMidYMid slice">
        <rect width="120" height="80" fill="#041018" />
        <rect
          x="25"
          y="15"
          width="70"
          height="55"
          fill="#0a2030"
          stroke={color}
          strokeWidth="1.2"
          opacity="0.85"
        />
        <g fill={color} opacity="0.25">
          {Array.from({ length: 4 }).map((_, r) =>
            Array.from({ length: 5 }).map((__, c) => (
              <rect
                key={`${r}-${c}`}
                x={32 + c * 12}
                y={22 + r * 12}
                width="8"
                height="8"
              />
            )),
          )}
        </g>
      </svg>
    );
  }
  // land
  return (
    <svg viewBox="0 0 120 80" className={cls} preserveAspectRatio="xMidYMid slice">
      <rect width="120" height="80" fill="#041018" />
      <rect x="5" y="50" width="110" height="20" fill="#0a2030" />
      <g stroke={color} strokeWidth="0.8" fill="none" opacity="0.85">
        <line x1="20" y1="50" x2="20" y2="35" />
        <line x1="40" y1="50" x2="40" y2="32" />
        <line x1="60" y1="50" x2="60" y2="30" />
        <line x1="80" y1="50" x2="80" y2="32" />
        <line x1="100" y1="50" x2="100" y2="35" />
      </g>
      <g fill={color} opacity="0.45">
        <polygon points="15,50 25,40 25,50" />
        <polygon points="35,50 45,37 45,50" />
        <polygon points="55,50 65,35 65,50" />
        <polygon points="75,50 85,37 85,50" />
        <polygon points="95,50 105,40 105,50" />
      </g>
    </svg>
  );
}

function SurfaceTile({ surface }: { surface: SurfaceCandidate }) {
  const { t, formatArea, formatNumber } = useLocale();
  const color = suitabilityColor[surface.suitability];
  return (
    <GlassCard variant="panel" padding="none" className="overflow-hidden">
      <div className="relative h-28 overflow-hidden border-b border-dawn-border">
        <SurfaceThumbnail surface={surface} />
        <div
          className="absolute right-2 top-2 rounded-md px-2 py-0.5 text-[10px] font-semibold"
          style={{
            backgroundColor: `${color}22`,
            color,
            border: `1px solid ${color}55`,
          }}
        >
          {surface.suitability}
        </div>
        {surface.selected && (
          <div className="absolute left-2 top-2 flex items-center gap-1 rounded-md bg-dawn-night/80 px-1.5 py-0.5 text-[10px] text-dawn-gold">
            <CheckCircle2 className="size-3" /> {t("packet.surfaces.selected")}
          </div>
        )}
      </div>
      <div className="p-3">
        <div className="text-sm font-medium text-dawn-ivory">{surface.label}</div>
        <div className="mt-1 flex items-center justify-between text-xs text-dawn-muted">
          <span className="flex items-center gap-1">
            <Layers className="size-3" />
            {formatArea(surface.areaSqft)}
          </span>
          <span className="font-mono text-dawn-cyan">
            {formatNumber(surface.estimatedKwh)} kWh
          </span>
        </div>
      </div>
    </GlassCard>
  );
}

// ====================================================================
// OWNER — Page 2 content
// ====================================================================

function OwnerPage2({
  lead,
  surfaces,
  scenarios,
  kwdc,
  annualKwh,
}: {
  lead: Lead;
  surfaces: SurfaceCandidate[];
  scenarios: PacketScenario[];
  kwdc: number;
  annualKwh: number;
}) {
  const { t, formatArea, formatNumber, formatCurrency } = useLocale();
  const parkingKwh =
    surfaces.find((s) => s.type === "parking")?.estimatedKwh ?? 0;

  const insights: { icon: React.ReactNode; text: string }[] = [
    {
      icon: <Sun className="size-4 text-dawn-gold" />,
      text: t("packet.found.excellent"),
    },
    {
      icon: <Building2 className="size-4 text-dawn-cyan" />,
      text: t("packet.found.roofSuitable").replace("{n}", String(formatNumber(kwdc))),
    },
    {
      icon: <Car className="size-4 text-dawn-cyan" />,
      text: t("packet.found.parkingAdds").replace("{n}", String(formatNumber(parkingKwh))),
    },
    {
      icon: <CheckCircle2 className="size-4 text-dawn-success" />,
      text: t("packet.found.noHardStops"),
    },
  ];
  if (lead.priorSolarAttempt) {
    insights.push({
      icon: <Info className="size-4 text-dawn-cyan" />,
      text: t("packet.found.priorAttempt"),
    });
  }
  if (lead.blockerRoofWeight) {
    insights.push({
      icon: <Lightbulb className="size-4 text-dawn-amber" />,
      text: t("packet.found.lightweight"),
    });
  }
  insights.push({
    icon: <Clock className="size-4 text-dawn-gold" />,
    text: t("packet.found.payback").replace("{n}", (scenarios[1]?.payback ?? 6.5).toFixed(1)),
  });

  return (
    <>
      {/* Property Snapshot */}
      <GlassCard variant="panel" padding="md" className="mt-6">
        <div className="flex items-center gap-2">
          <Building2 className="size-4 text-dawn-cyan" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">
            {t("packet.snapshot.title")}
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3 lg:grid-cols-4">
          <SnapshotRow
            label={t("packet.snapshot.propertyType")}
            value={lead.propertyType || "—"}
          />
          <SnapshotRow label={t("packet.snapshot.roofType")} value={lead.roofType || "—"} />
          <SnapshotRow
            label={t("packet.snapshot.yearBuilt")}
            value={lead.yearBuilt ? String(lead.yearBuilt) : "—"}
          />
          <SnapshotRow
            label={t("packet.snapshot.buildingArea")}
            value={lead.buildingSqft ? formatArea(lead.buildingSqft) : "—"}
          />
          <SnapshotRow
            label={t("packet.snapshot.lotArea")}
            value={lead.lotSqft ? formatArea(lead.lotSqft) : "—"}
          />
          <SnapshotRow
            label={t("packet.snapshot.roofArea")}
            value={
              lead.estimatedRoofAreaSqft
                ? formatArea(lead.estimatedRoofAreaSqft)
                : "—"
            }
          />
          <SnapshotRow
            label={t("packet.snapshot.usableArea")}
            value={formatArea(lead.estimatedUsableAreaSqft ?? 0)}
          />
          <SnapshotRow
            label={t("packet.snapshot.scenario")}
            value={scenarioLabel(lead.scenario, t)}
          />
        </div>
      </GlassCard>

      {/* What DawnPath Found */}
      <GlassCard variant="panel" padding="md" className="mt-6">
        <div className="flex items-center gap-2">
          <Lightbulb className="size-4 text-dawn-gold" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">
            {t("packet.found.title")}
          </h3>
        </div>
        <ul className="mt-4 space-y-2.5">
          {insights.map((item, i) => (
            <li
              key={i}
              className="flex items-start gap-2.5 text-sm text-dawn-ivory"
            >
              <span className="mt-0.5 shrink-0">{item.icon}</span>
              <span>{item.text}</span>
            </li>
          ))}
        </ul>
      </GlassCard>

      {/* Candidate Surfaces */}
      <GlassCard variant="panel" padding="md" className="mt-6">
        <div className="flex items-center gap-2">
          <Layers className="size-4 text-dawn-cyan" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">
            {t("packet.surfaces.title")}
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {surfaces.slice(0, 4).map((s) => (
            <SurfaceTile key={s.id} surface={s} />
          ))}
        </div>
      </GlassCard>

      {/* Preliminary Scenarios table */}
      <GlassCard variant="panel" padding="md" className="mt-6">
        <div className="flex items-center gap-2">
          <TrendingUp className="size-4 text-dawn-gold" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">
            {t("packet.scenarios.title")}
          </h3>
        </div>
        <p className="mt-1 text-xs text-dawn-muted">
          {t("packet.scenarios.subtitle")}
        </p>
        <div className="mt-4">
          <Table>
            <TableHeader>
              <TableRow className="border-dawn-border hover:bg-transparent">
                <TableHead className="text-dawn-muted">{t("packet.scenarios.scenario")}</TableHead>
                <TableHead className="text-dawn-muted">{t("packet.scenarios.sizeDc")}</TableHead>
                <TableHead className="text-dawn-muted">
                  {t("packet.scenarios.annualProduction")}
                </TableHead>
                <TableHead className="text-dawn-muted">{t("packet.scenarios.annualValue")}</TableHead>
                <TableHead className="text-dawn-muted">{t("packet.scenarios.payback")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scenarios.map((s) => (
                <TableRow key={s.key} className="border-dawn-border">
                  <TableCell className="font-medium text-dawn-ivory">
                    {s.key}
                  </TableCell>
                  <TableCell className="font-mono text-dawn-cyan">
                    {formatNumber(s.kwdc)} kW
                  </TableCell>
                  <TableCell className="font-mono text-dawn-ivory">
                    {formatNumber(s.annualKwh)} kWh
                  </TableCell>
                  <TableCell className="font-mono text-dawn-gold">
                    {formatCurrency(s.annualValue)}
                  </TableCell>
                  <TableCell className="font-mono text-dawn-muted">
                    {s.payback ? `${s.payback.toFixed(1)} yr` : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="mt-3 text-[11px] text-dawn-muted">
          {t("packet.scenarios.baseline").replace("{n}", String(formatNumber(annualKwh)))}
        </p>
      </GlassCard>
    </>
  );
}

// ====================================================================
// PARTNER — Page 2 content
// ====================================================================

function PartnerPage2({
  lead,
  breakdown,
  surfaces,
}: {
  lead: Lead;
  breakdown: ScoreBreakdown | null;
  surfaces: SurfaceCandidate[];
}) {
  const { t, formatArea, formatNumber } = useLocale();
  return (
    <>
      {/* Route Category & Lead Value Score */}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <GlassCard variant="panel" padding="md">
          <div className="flex items-center gap-2">
            <Route className="size-4 text-dawn-cyan" />
            <h3 className="dawn-headline text-lg text-dawn-ivory">
              {t("packet.route.title")}
            </h3>
          </div>
          <dl className="mt-4 space-y-2.5 text-sm">
            <Field
              label={t("packet.route.category")}
              value={routeCategoryLabel(lead.routeCategory, t)}
            />
            <Field
              label={t("packet.route.recommendedPartnerType")}
              value={partnerTypeLabel(lead.recommendedPartnerType, t)}
            />
            <Field
              label={t("packet.route.autoRouteEligible")}
              value={lead.autoRouteEligible ? t("packet.route.yes") : t("packet.route.no")}
            />
            {!lead.autoRouteEligible && lead.autoRouteReason && (
              <Field
                label={t("packet.route.holdReason")}
                value={lead.autoRouteReason.replace(/_/g, " ")}
              />
            )}
            <Field
              label={t("packet.route.leadStatus")}
              value={lead.status.replace(/_/g, " ")}
            />
            <Field label={t("packet.route.source")} value={lead.source} />
          </dl>
        </GlassCard>

        <GlassCard variant="panel" padding="md">
          <div className="flex items-center gap-2">
            <TrendingUp className="size-4 text-dawn-gold" />
            <h3 className="dawn-headline text-lg text-dawn-ivory">
              {t("packet.valueScore.title")}
            </h3>
          </div>
          {breakdown ? (
            <div className="mt-4 space-y-3">
              <ScoreBar
                label={t("packet.valueScore.surfacePotential")}
                value={breakdown.surface}
                max={25}
                color="cyan"
              />
              <ScoreBar
                label={t("packet.valueScore.commercialValue")}
                value={breakdown.commercialValue}
                max={25}
                color="gold"
              />
              <ScoreBar
                label={t("packet.valueScore.constructability")}
                value={breakdown.constructability}
                max={20}
                color="cyan"
              />
              <ScoreBar
                label={t("packet.valueScore.buyerFit")}
                value={breakdown.buyerFit}
                max={20}
                color="gold"
              />
              <ScoreBar
                label={t("packet.valueScore.confidenceSubScore")}
                value={breakdown.confidence}
                max={10}
                color="cyan"
              />
              <Separator className="my-3 bg-dawn-border" />
              <div className="flex items-baseline justify-between">
                <span className="text-xs uppercase tracking-wider text-dawn-muted">
                  {t("packet.valueScore.totalScore")}
                </span>
                <span className="font-mono text-2xl text-dawn-gold">
                  {breakdown.total}/100
                </span>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-dawn-muted">
              {t("packet.valueScore.unavailable")}
            </p>
          )}
        </GlassCard>
      </div>

      {/* Buyer-Fit Rationale */}
      <GlassCard variant="panel" padding="md" className="mt-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-dawn-success" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">
            {t("packet.buyerFit.title")}
          </h3>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-dawn-ivory">
          {lead.assessmentSummary || t("packet.buyerFit.unavailable")}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniTag label={t("packet.snapshot.scenario")} value={scenarioLabel(lead.scenario, t)} />
          <MiniTag
            label={t("packet.buyerFit.priorSolar")}
            value={lead.priorSolarAttempt ? t("packet.route.yes") : t("packet.route.no")}
          />
          <MiniTag
            label={t("packet.buyerFit.consentToRoute")}
            value={lead.consentToRoute ? t("packet.buyerFit.captured") : t("packet.buyerFit.missing")}
          />
          <MiniTag
            label={t("packet.buyerFit.recommendedPartner")}
            value={partnerTypeLabel(lead.recommendedPartnerType, t)}
          />
        </div>
      </GlassCard>

      {/* Lead Contact Details (if assigned) */}
      {lead.assignedPartner && (
        <GlassCard variant="panel" padding="md" className="mt-4">
          <div className="flex items-center gap-2">
            <Mail className="size-4 text-dawn-cyan" />
            <h3 className="dawn-headline text-lg text-dawn-ivory">
              {t("packet.contact.title")}
            </h3>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ContactRow
              icon={<Mail className="size-3.5" />}
              label={t("packet.contact.email")}
              value={lead.contactEmail || "—"}
            />
            <ContactRow
              icon={<Phone className="size-3.5" />}
              label={t("packet.contact.phone")}
              value={lead.contactPhone || "—"}
            />
            <ContactRow
              icon={<FileText className="size-3.5" />}
              label={t("packet.contact.name")}
              value={lead.contactName || "—"}
            />
            <ContactRow
              icon={<Info className="size-3.5" />}
              label={t("packet.contact.role")}
              value={lead.contactRole || "—"}
            />
            <ContactRow
              icon={<Building2 className="size-3.5" />}
              label={t("packet.contact.property")}
              value={lead.propertyName || "—"}
            />
            <ContactRow
              icon={<Globe2 className="size-3.5" />}
              label={t("packet.contact.website")}
              value={lead.website || "—"}
            />
          </div>
          <Separator className="my-3 bg-dawn-border" />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-dawn-muted">{t("packet.contact.assignedTo")}</span>
            <span className="font-medium text-dawn-gold">
              {lead.assignedPartner.name} •{" "}
              {partnerTypeLabel(lead.assignedPartner.partnerType, t)} •{" "}
              {lead.assignedPartner.territory}
            </span>
          </div>
        </GlassCard>
      )}

      {/* Surface Breakdown */}
      <GlassCard variant="panel" padding="md" className="mt-4">
        <div className="flex items-center gap-2">
          <Layers className="size-4 text-dawn-cyan" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">
            {t("packet.surfaces.breakdownTitle")}
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {surfaces.slice(0, 4).map((s) => (
            <SurfaceTile key={s.id} surface={s} />
          ))}
        </div>
        <div className="mt-4">
          <Table>
            <TableHeader>
              <TableRow className="border-dawn-border hover:bg-transparent">
                <TableHead className="text-dawn-muted">{t("packet.surfaces.surface")}</TableHead>
                <TableHead className="text-dawn-muted">{t("packet.surfaces.type")}</TableHead>
                <TableHead className="text-dawn-muted">{t("packet.surfaces.area")}</TableHead>
                <TableHead className="text-dawn-muted">{t("packet.surfaces.suitability")}</TableHead>
                <TableHead className="text-dawn-muted">{t("packet.surfaces.estProduction")}</TableHead>
                <TableHead className="text-dawn-muted">{t("packet.surfaces.selectedCol")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {surfaces.map((s) => (
                <TableRow key={s.id} className="border-dawn-border">
                  <TableCell className="text-dawn-ivory">{s.label}</TableCell>
                  <TableCell className="text-dawn-muted">
                    {s.type.replace(/_/g, " ")}
                  </TableCell>
                  <TableCell className="font-mono text-dawn-ivory">
                    {formatArea(s.areaSqft)}
                  </TableCell>
                  <TableCell className="text-dawn-ivory">
                    {s.suitability}
                  </TableCell>
                  <TableCell className="font-mono text-dawn-cyan">
                    {formatNumber(s.estimatedKwh)} kWh
                  </TableCell>
                  <TableCell>
                    {s.selected ? (
                      <CheckCircle2 className="size-4 text-dawn-success" />
                    ) : (
                      <span className="text-dawn-muted">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </GlassCard>
    </>
  );
}

// ====================================================================
// OWNER — Page 3 content
// ====================================================================

function OwnerPage3({
  lead,
  blockers,
  onNavigate,
}: {
  lead: Lead;
  blockers: { key: string; label: string }[];
  onNavigate: (view: "landing" | "discover" | "admin" | "partner") => void;
}) {
  const { t } = useLocale();
  const timeline = [
    {
      icon: <Phone className="size-4" />,
      label: t("packet.timeline.discoveryCall.label"),
      desc: t("packet.timeline.discoveryCall.desc"),
    },
    {
      icon: <MapPin className="size-4" />,
      label: t("packet.timeline.siteValidation.label"),
      desc: t("packet.timeline.siteValidation.desc"),
    },
    {
      icon: <FileText className="size-4" />,
      label: t("packet.timeline.customProposal.label"),
      desc: t("packet.timeline.customProposal.desc"),
    },
    {
      icon: <Sun className="size-4" />,
      label: t("packet.timeline.decision.label"),
      desc: t("packet.timeline.decision.desc"),
    },
  ];
  return (
    <>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* Risk Flags */}
        <GlassCard variant="panel" padding="md">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-dawn-warning" />
            <h3 className="dawn-headline text-lg text-dawn-ivory">{t("packet.risk.title")}</h3>
          </div>
          {blockers.length === 0 ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-md border border-dawn-success/30 bg-dawn-success/5 p-3 text-sm text-dawn-ivory">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-dawn-success" />
              <span>
                {t("packet.risk.none")}
              </span>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {blockers.map((b) => (
                <li
                  key={b.key}
                  className="flex items-start gap-2.5 text-sm text-dawn-ivory"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-dawn-warning" />
                  <span>{b.label}</span>
                </li>
              ))}
            </ul>
          )}
          <Separator className="my-4 bg-dawn-border" />
          <ul className="space-y-2 text-sm text-dawn-muted">
            <li className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-dawn-warning" />
              <span>{t("packet.risk.structural")}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-dawn-warning" />
              <span>{t("packet.risk.electrical")}</span>
            </li>
          </ul>
        </GlassCard>

        {/* Key Assumptions */}
        <GlassCard variant="panel" padding="md">
          <div className="flex items-center gap-2">
            <Info className="size-4 text-dawn-cyan" />
            <h3 className="dawn-headline text-lg text-dawn-ivory">
              {t("packet.assumptions.title")}
            </h3>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-dawn-ivory">
            {[
              t("packet.assumptions.solar"),
              t("packet.assumptions.efficiency"),
              t("packet.assumptions.rate"),
              t("packet.assumptions.footprint"),
              t("packet.assumptions.confidence"),
            ].map((a) => (
              <li
                key={a}
                className="flex items-start gap-2.5"
              >
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-dawn-cyan" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </GlassCard>
      </div>

      {/* Recommended Path Forward */}
      <GlassCard variant="panel" padding="md" className="mt-4">
        <div className="flex items-center gap-2">
          <Route className="size-4 text-dawn-gold" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">
            {t("packet.path.title")}
          </h3>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-dawn-ivory">
          {lead.assessmentSummary ||
            t("packet.path.default")}
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {timeline.map((step, i) => (
            <div
              key={step.label}
              className="relative rounded-lg border border-dawn-border bg-dawn-night/40 p-4"
            >
              <div className="absolute left-4 top-4 font-mono text-[10px] text-dawn-muted">
                {t("packet.nextSteps.step")} {i + 1}
              </div>
              <div className="mt-4 flex size-9 items-center justify-center rounded-full border border-dawn-gold/30 bg-dawn-gold/5 text-dawn-gold">
                {step.icon}
              </div>
              <div className="mt-3 text-sm font-medium text-dawn-ivory">
                {step.label}
              </div>
              <div className="mt-1 text-xs text-dawn-muted">{step.desc}</div>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Next Steps CTAs */}
      <GlassCard variant="panel" padding="md" glow="gold" className="mt-4">
        <div className="flex items-center gap-2">
          <Calendar className="size-4 text-dawn-gold" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">{t("packet.nextSteps.title")}</h3>
        </div>
        <p className="mt-2 text-sm text-dawn-muted">
          {t("packet.nextSteps.subtitle")}
        </p>
        <div className="no-print mt-4 flex flex-col gap-3 sm:flex-row">
          <DawnButton
            variant="gold"
            size="lg"
            onClick={() => onNavigate("discover")}
          >
            <Sun className="size-4" />
            {t("packet.nextSteps.ctaReview")}
            <ArrowRight className="size-4" />
          </DawnButton>
          <DawnButton
            variant="ghost-gold"
            size="lg"
            onClick={() => onNavigate("discover")}
          >
            <Calendar className="size-4" />
            {t("packet.nextSteps.ctaCall")}
          </DawnButton>
        </div>
      </GlassCard>

      {/* Disclaimers */}
      <GlassCard variant="panel-2" padding="md" className="mt-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-dawn-muted" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">{t("packet.disclaimers.title")}</h3>
        </div>
        <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-dawn-muted">
          {PACKET_DISCLAIMERS_EN.map((d, i) => (
            <li key={i}>• {d}</li>
          ))}
        </ul>
      </GlassCard>
    </>
  );
}

// ====================================================================
// PARTNER — Page 3 content
// ====================================================================

function PartnerPage3({
  lead,
  blockers,
  onNavigate,
}: {
  lead: Lead;
  blockers: { key: string; label: string }[];
  onNavigate: (view: "landing" | "discover" | "admin" | "partner") => void;
}) {
  const { t, formatCurrency, formatNumber } = useLocale();
  const timeline = [
    {
      icon: <Phone className="size-4" />,
      label: t("packet.timeline.reachOut.label"),
      desc: t("packet.timeline.reachOut.desc"),
    },
    {
      icon: <MapPin className="size-4" />,
      label: t("packet.timeline.siteValidationPartner.label"),
      desc: t("packet.timeline.siteValidationPartner.desc"),
    },
    {
      icon: <FileText className="size-4" />,
      label: t("packet.timeline.submitProposal.label"),
      desc: t("packet.timeline.submitProposal.desc"),
    },
    {
      icon: <CheckCircle2 className="size-4" />,
      label: t("packet.timeline.updateStatus.label"),
      desc: t("packet.timeline.updateStatus.desc"),
    },
  ];
  const attractive = [
    {
      icon: <TrendingUp className="size-4 text-dawn-gold" />,
      text: t("packet.attractive.score").replace("{score}", String(lead.score)).replace("{grade}", lead.opportunityGrade),
    },
    {
      icon: <Building2 className="size-4 text-dawn-cyan" />,
      text: t("packet.attractive.scenario").replace("{scenario}", scenarioLabel(lead.scenario, t)),
    },
    {
      icon: <Layers className="size-4 text-dawn-cyan" />,
      text: t("packet.attractive.surfaces").replace("{n}", String(formatNumber(lead.estimatedUsableAreaSqft ?? 0))),
    },
    {
      icon: <DollarSign className="size-4 text-dawn-gold" />,
      text: t("packet.attractive.value").replace("{value}", formatCurrency(lead.estimatedAnnualValue ?? 0)),
    },
  ];

  return (
    <>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* What Makes This Lead Attractive */}
        <GlassCard variant="panel" padding="md">
          <div className="flex items-center gap-2">
            <TrendingUp className="size-4 text-dawn-gold" />
            <h3 className="dawn-headline text-lg text-dawn-ivory">
              {t("packet.attractive.title")}
            </h3>
          </div>
          <ul className="mt-4 space-y-2.5">
            {attractive.map((item, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 text-sm text-dawn-ivory"
              >
                <span className="mt-0.5 shrink-0">{item.icon}</span>
                <span>{item.text}</span>
              </li>
            ))}
          </ul>
        </GlassCard>

        {/* Objections / Risk Flags */}
        <GlassCard variant="panel" padding="md">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-dawn-warning" />
            <h3 className="dawn-headline text-lg text-dawn-ivory">
              {t("packet.objections.title")}
            </h3>
          </div>
          {blockers.length === 0 ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-md border border-dawn-success/30 bg-dawn-success/5 p-3 text-sm text-dawn-ivory">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-dawn-success" />
              <span>{t("packet.risk.noneShort")}</span>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {blockers.map((b) => (
                <li
                  key={b.key}
                  className="flex items-start gap-2.5 text-sm text-dawn-ivory"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-dawn-warning" />
                  <span>{b.label}</span>
                </li>
              ))}
            </ul>
          )}
          <Separator className="my-4 bg-dawn-border" />
          <ul className="space-y-2 text-sm text-dawn-muted">
            <li className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-dawn-warning" />
              <span>{t("packet.risk.structural")}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-dawn-warning" />
              <span>{t("packet.risk.electrical")}</span>
            </li>
          </ul>
        </GlassCard>
      </div>

      {/* Recommended Partner Next Steps */}
      <GlassCard variant="panel" padding="md" className="mt-4">
        <div className="flex items-center gap-2">
          <Route className="size-4 text-dawn-gold" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">
            {t("packet.partnerNextSteps.title")}
          </h3>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {timeline.map((step, i) => (
            <div
              key={step.label}
              className="relative rounded-lg border border-dawn-border bg-dawn-night/40 p-4"
            >
              <div className="absolute left-4 top-4 font-mono text-[10px] text-dawn-muted">
                {t("packet.nextSteps.step")} {i + 1}
              </div>
              <div className="mt-4 flex size-9 items-center justify-center rounded-full border border-dawn-gold/30 bg-dawn-gold/5 text-dawn-gold">
                {step.icon}
              </div>
              <div className="mt-3 text-sm font-medium text-dawn-ivory">
                {step.label}
              </div>
              <div className="mt-1 text-xs text-dawn-muted">{step.desc}</div>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Partner-Readiness Notes */}
      <GlassCard variant="panel" padding="md" className="mt-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-dawn-success" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">
            {t("packet.readiness.title")}
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniTag
            label={t("packet.readiness.leadConsent")}
            value={lead.consentToContact ? t("packet.buyerFit.captured") : t("packet.buyerFit.missing")}
          />
          <MiniTag
            label={t("packet.readiness.contactDetails")}
            value={lead.contactEmail ? t("packet.readiness.verified") : t("packet.readiness.incomplete")}
          />
          <MiniTag
            label={t("packet.route.autoRouteEligible")}
            value={lead.autoRouteEligible ? t("packet.route.yes") : t("packet.route.no")}
          />
          <MiniTag
            label={t("packet.readiness.recommendedPartnerType")}
            value={partnerTypeLabel(lead.recommendedPartnerType, t)}
          />
        </div>
      </GlassCard>

      {/* Internal Notes */}
      <GlassCard variant="panel-2" padding="md" className="mt-4">
        <div className="flex items-center gap-2">
          <FileText className="size-4 text-dawn-muted" />
          <h3 className="dawn-headline text-lg text-dawn-ivory">
            {t("packet.internalNotes.title")}
          </h3>
        </div>
        {lead.notes ? (
          <p className="mt-3 whitespace-pre-wrap text-sm text-dawn-ivory">
            {lead.notes}
          </p>
        ) : (
          <p className="mt-3 text-sm text-dawn-muted">
            {t("packet.internalNotes.empty")}
          </p>
        )}
        {(lead.auditLogs ?? []).length > 0 && (
          <>
            <Separator className="my-3 bg-dawn-border" />
            <div className="text-xs text-dawn-muted">{t("packet.internalNotes.recentActivity")}</div>
            <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-2 text-xs text-dawn-muted">
              {(lead.auditLogs ?? []).slice(0, 5).map((log) => (
                <li key={log.id} className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-dawn-cyan">
                    {new Date(log.createdAt).toLocaleDateString()}
                  </span>
                  <span className="text-dawn-ivory">
                    {log.action.replace(/_/g, " ")}
                  </span>
                  <span className="text-dawn-muted">{t("packet.internalNotes.by").replace("{actor}", log.actorType)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </GlassCard>

      {/* CTAs */}
      <div className="no-print mt-4 flex flex-col gap-3 sm:flex-row">
        <DawnButton
          variant="gold"
          size="lg"
          onClick={() => onNavigate("admin")}
        >
          <Building2 className="size-4" />
          {t("packet.cta.openAdmin")}
          <ArrowRight className="size-4" />
        </DawnButton>
        <DawnButton
          variant="ghost-gold"
          size="lg"
          onClick={() => window.print()}
        >
          <Download className="size-4" />
          {t("packet.cta.downloadPartner")}
        </DawnButton>
      </div>
    </>
  );
}

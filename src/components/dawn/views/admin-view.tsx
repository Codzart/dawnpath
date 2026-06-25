"use client";

/**
 * DAWNPATH.SOLAR — Admin Route Control Center view
 *
 * Internal command center for all leads, scoring, review, partner routing,
 * and CSV export. Mirrors the reference image labeled "Route Control Center":
 *  - Top header strip (eyebrow + title + tagline + date-range select +
 *    Export CSV + Seed demo data).
 *  - KPI cards row (Total Leads / Review Hold / Auto-Routed / Active Partners)
 *    each with a 30px sparkline.
 *  - Charts row (Leads Over Time line chart, Leads by Scenario donut,
 *    Source Breakdown horizontal bar chart).
 *  - AI Scoring & Routing row (Scoring Configuration, AI Score Overview,
 *    Score Distribution).
 *  - Queues/Controls row (Review Hold Queue, Routing Controls,
 *    Auto-Routed Overview, Partner Network).
 *  - Manage Partners dialog (table with active/auto-route toggles + threshold
 *    inputs, PATCH /api/partners/[id] on change, debounced for the threshold).
 *  - Recent Leads table with status/scenario/search filters, status-preset
 *    Tabs, pagination, row actions (View / Approve Route / Qualified /
 *    Disqualified / Hold for Review).
 *
 * Data sources:
 *   GET  /api/stats          -> Stats
 *   GET  /api/leads          -> { leads: Lead[] }
 *   GET  /api/partners       -> { partners: Partner[] }
 *   POST /api/seed           -> seed demo data
 *   POST /api/leads/[id]/route-action
 *   PATCH /api/partners/[id]
 *
 * Navigation: clicking a row (or the row's "View" eye) calls
 *   `openPacket(lead.id, 'partner')` from the view-store.
 */

import * as React from "react";
import {
  TrendingUp,
  Clock,
  Route,
  Users,
  Download,
  Filter,
  Brain,
  Activity,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Eye,
  Settings2,
  Zap,
  ShieldCheck,
  CircleDot,
} from "lucide-react";

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

import { GlassCard } from "@/components/dawn/glass-card";
import { DawnButton } from "@/components/dawn/dawn-button";
import { GradeBadge, type Grade } from "@/components/dawn/grade-badge";
import { useLocale } from "@/components/dawn/locale-provider";
import { useViewStore } from "@/lib/view-store";
import { useAuthStore, getAuthHeader } from "@/lib/auth-store";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface AdminViewProps {
  onNavigate: (view: "landing" | "discover" | "admin" | "partner") => void;
}

// ---------------------------------------------------------------------------
// Domain types (mirror API responses)
// ---------------------------------------------------------------------------

type LeadStatus =
  | "review_hold"
  | "auto_routed"
  | "routed"
  | "qualified"
  | "disqualified"
  | "in_progress"
  | "proposal_submitted"
  | "won";

interface Lead {
  id: string;
  publicId: string;
  createdAt: string;
  updatedAt: string;
  status: LeadStatus;
  scenario: string;
  source: string;
  assignedPartnerId: string | null;
  assignedPartner?: { id: string; name: string } | null;
  score: number;
  confidence: number;
  opportunityGrade: string;
  routeCategory?: string | null;
  recommendedPartnerType?: string | null;
  assessmentSummary?: string | null;
  estimatedAnnualValue?: number | null;
  contactName?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  autoRouteReason?: string | null;
  notes?: string | null;
}

interface Partner {
  id: string;
  name: string;
  partnerType: string;
  territory: string;
  email?: string | null;
  loginEmail: string;
  active: boolean;
  autoRouteEnabled: boolean;
  autoRouteIfAbove: number;
  acceptedScenarios: string[];
  leadCount: number;
  createdAt: string;
}

interface StatsOverTimePoint {
  date: string;
  count: number;
  autoRouted: number;
}
interface StatsScenarioPoint {
  scenario: string;
  count: number;
}
interface StatsSourcePoint {
  source: string;
  count: number;
}
interface StatsBucketPoint {
  bucket: string;
  count: number;
}
interface StatsRouteCatPoint {
  category: string;
  count: number;
}

interface Stats {
  totalLeads: number;
  reviewHold: number;
  autoRouted: number;
  activePartners: number;
  leadsOverTime: StatsOverTimePoint[];
  leadsByScenario: StatsScenarioPoint[];
  sourceBreakdown: StatsSourcePoint[];
  scoreDistribution: StatsBucketPoint[];
  avgScore: number;
  routeCategories: StatsRouteCatPoint[];
  recentLeads: Lead[];
}

// ---------------------------------------------------------------------------
// Constants & helpers
// ---------------------------------------------------------------------------

const BRAND = {
  gold: "#f5b642",
  cyan: "#16c8f3",
  success: "#49d38a",
  amber: "#ffcc68",
  danger: "#ff6b5f",
  purple: "#b48bff",
  muted: "#9fb2c2",
} as const;

const SCENARIO_COLORS: Record<string, string> = {
  warehouse: BRAND.gold,
  commercial: BRAND.cyan,
  residential: BRAND.success,
  multi_unit: BRAND.amber,
};

const SCENARIO_LABEL: Record<string, string> = {
  warehouse: "Warehouse",
  commercial: "Commercial",
  residential: "Residential",
  multi_unit: "Multi-Unit",
};

function scenarioColor(s: string): string {
  return SCENARIO_COLORS[s] ?? BRAND.muted;
}
function scenarioLabel(s: string): string {
  return SCENARIO_LABEL[s] ?? s;
}

interface StatusMeta {
  label: string;
  text: string;
  bg: string;
  dot: string;
}

const STATUS_META: Record<string, StatusMeta> = {
  review_hold: {
    label: "Review Hold",
    text: BRAND.amber,
    bg: "rgba(255,204,104,0.14)",
    dot: BRAND.amber,
  },
  auto_routed: {
    label: "Auto-Routed",
    text: BRAND.cyan,
    bg: "rgba(22,200,243,0.14)",
    dot: BRAND.cyan,
  },
  routed: {
    label: "Routed",
    text: BRAND.cyan,
    bg: "rgba(22,200,243,0.14)",
    dot: BRAND.cyan,
  },
  qualified: {
    label: "Qualified",
    text: BRAND.success,
    bg: "rgba(73,211,138,0.14)",
    dot: BRAND.success,
  },
  disqualified: {
    label: "Disqualified",
    text: BRAND.danger,
    bg: "rgba(255,107,95,0.14)",
    dot: BRAND.danger,
  },
  in_progress: {
    label: "In Progress",
    text: BRAND.gold,
    bg: "rgba(245,182,66,0.14)",
    dot: BRAND.gold,
  },
  proposal_submitted: {
    label: "Proposal",
    text: BRAND.purple,
    bg: "rgba(180,139,255,0.16)",
    dot: BRAND.purple,
  },
  won: {
    label: "Won",
    text: BRAND.success,
    bg: "rgba(73,211,138,0.14)",
    dot: BRAND.success,
  },
};

function statusMeta(s: string): StatusMeta {
  return (
    STATUS_META[s] ?? {
      label: s,
      text: BRAND.muted,
      bg: "rgba(159,178,194,0.14)",
      dot: BRAND.muted,
    }
  );
}

const SOURCE_COLORS: Record<string, string> = {
  website: BRAND.cyan,
  partner: BRAND.gold,
  referral: BRAND.success,
  direct: BRAND.amber,
  phone: BRAND.purple,
};

function sourceColor(s: string): string {
  return SOURCE_COLORS[s] ?? BRAND.muted;
}

const PARTNER_TYPE_LABELS: Record<string, string> = {
  commercial_ci: "Commercial & Industrial",
  residential_installer: "Residential Installer",
  multi_unit_partner: "Multi-Unit Partner",
  carport_ev_storage: "Carport / EV / Storage",
  specialty_lightweight: "Specialty / Lightweight",
};

function partnerTypeLabel(t: string): string {
  return PARTNER_TYPE_LABELS[t] ?? t;
}

function gradeFromString(g: string): Grade {
  if (
    g === "A+" ||
    g === "A" ||
    g === "A-" ||
    g === "B+" ||
    g === "B" ||
    g === "B-" ||
    g === "C" ||
    g === "Review Needed"
  ) {
    return g;
  }
  return "Review Needed";
}

// ---------------------------------------------------------------------------
// CSV export helpers
// ---------------------------------------------------------------------------

function leadsToCsv(leads: Lead[]): string {
  const headers = [
    "publicId",
    "createdAt",
    "status",
    "scenario",
    "source",
    "score",
    "opportunityGrade",
    "confidence",
    "routeCategory",
    "assignedPartner",
    "estimatedAnnualValue",
    "contactName",
    "city",
    "state",
    "address",
    "autoRouteReason",
  ];
  const rows = leads.map((l) => [
    l.publicId,
    l.createdAt,
    l.status,
    l.scenario,
    l.source,
    String(l.score),
    l.opportunityGrade,
    String(l.confidence),
    l.routeCategory ?? "",
    l.assignedPartner?.name ?? "",
    l.estimatedAnnualValue != null ? String(l.estimatedAnnualValue) : "",
    l.contactName ?? "",
    l.city ?? "",
    l.state ?? "",
    l.address ?? "",
    l.autoRouteReason ?? "",
  ]);
  const esc = (s: string): string => {
    if (/[",\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  return [headers, ...rows].map((r) => r.map(esc).join(",")).join("\n");
}

function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ---------------------------------------------------------------------------
// Recharts custom tooltip
// ---------------------------------------------------------------------------

interface TooltipEntry {
  name?: string | number;
  value?: number | string;
  color?: string;
  fill?: string;
  payload?: Record<string, unknown>;
}
interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
}

function ChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      style={{
        background: "rgba(7,24,39,0.95)",
        border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: 8,
        padding: "8px 10px",
        fontSize: 12,
        color: "#f4efe5",
        boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
      }}
    >
      {label !== undefined && label !== "" && (
        <div
          style={{
            color: "#9fb2c2",
            fontSize: 10,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            marginBottom: 4,
            fontWeight: 600,
          }}
        >
          {label}
        </div>
      )}
      {payload.map((p, i) => {
        const color = p.color || p.fill || BRAND.cyan;
        const name = typeof p.name === "string" ? p.name : "";
        return (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginTop: i === 0 ? 0 : 2,
            }}
          >
            <span
              style={{
                display: "inline-block",
                width: 8,
                height: 8,
                borderRadius: 999,
                background: color,
              }}
            />
            <span style={{ color: "#f4efe5" }}>{name}:</span>
            <span
              style={{
                color: "#f4efe5",
                fontVariantNumeric: "tabular-nums",
                fontWeight: 600,
                marginLeft: "auto",
              }}
            >
              {p.value}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tiny sub-components
// ---------------------------------------------------------------------------

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const chartData = React.useMemo(
    () => data.map((v, i) => ({ i, v })),
    [data]
  );
  if (chartData.length === 0) {
    return <div style={{ height: 30 }} />;
  }
  return (
    <ResponsiveContainer width="100%" height={30}>
      <LineChart data={chartData} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
        <Line
          type="monotone"
          dataKey="v"
          stroke={color}
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function StatusBadge({ status }: { status: string }) {
  const m = statusMeta(status);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium"
      style={{ background: m.bg, color: m.text }}
    >
      <span
        style={{
          display: "inline-block",
          width: 6,
          height: 6,
          borderRadius: 999,
          background: m.dot,
        }}
      />
      {m.label}
    </span>
  );
}

function ScenarioBadge({ scenario }: { scenario: string }) {
  const color = scenarioColor(scenario);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium"
      style={{
        background: `${color}22`,
        color,
      }}
    >
      {scenarioLabel(scenario)}
    </span>
  );
}

function SourceBadge({ source }: { source: string }) {
  const color = sourceColor(source);
  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium capitalize"
      style={{
        background: `${color}22`,
        color,
      }}
    >
      {source}
    </span>
  );
}

function ScoreRing({
  value,
  max = 100,
  label,
  sublabel,
  color = BRAND.gold,
  size = 140,
}: {
  value: number;
  max?: number;
  label?: string;
  sublabel?: string;
  color?: string;
  size?: number;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (pct / 100) * circumference;
  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="rgba(7,24,39,0.85)"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          style={{ filter: `drop-shadow(0 0 8px ${color}66)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-3xl font-semibold tabular-nums text-dawn-ivory">
          {Math.round(value)}
        </span>
        <span className="text-[10px] uppercase tracking-wider text-dawn-muted">
          / {max}
        </span>
        {label && (
          <span className="mt-1 text-xs font-medium text-dawn-ivory">{label}</span>
        )}
        {sublabel && <span className="text-[10px] text-dawn-muted">{sublabel}</span>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Skeleton helper
// ---------------------------------------------------------------------------

function SkeletonCard({ className }: { className?: string }) {
  return (
    <GlassCard padding="md" className={cn("animate-pulse", className)}>
      <div className="h-3 w-24 rounded bg-white/10" />
      <div className="mt-4 h-7 w-16 rounded bg-white/10" />
      <div className="mt-3 h-2 w-32 rounded bg-white/5" />
      <div className="mt-4 h-8 rounded bg-white/5" />
    </GlassCard>
  );
}

// ---------------------------------------------------------------------------
// KPI Card
// ---------------------------------------------------------------------------

interface KpiCardProps {
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  label: string;
  value: number;
  sub: string;
  subTone?: "up" | "neutral";
  sparkData: number[];
  sparkColor: string;
}

function KpiCard({
  icon: Icon,
  iconColor,
  label,
  value,
  sub,
  subTone = "up",
  sparkData,
  sparkColor,
}: KpiCardProps) {
  return (
    <GlassCard padding="md" className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div
          className="flex size-10 items-center justify-center rounded-full"
          style={{
            background: `${iconColor}1f`,
            color: iconColor,
            boxShadow: `0 0 16px ${iconColor}33`,
          }}
        >
          <Icon className="size-5" />
        </div>
        <div className="w-24 max-w-[40%]">
          <Sparkline data={sparkData} color={sparkColor} />
        </div>
      </div>
      <div>
        <div className="text-xs font-medium uppercase tracking-wider text-dawn-muted">
          {label}
        </div>
        <div className="mt-1 font-mono text-3xl font-semibold tabular-nums text-dawn-ivory">
          {value}
        </div>
        <div
          className={cn(
            "mt-1 text-xs",
            subTone === "up" ? "text-dawn-success" : "text-dawn-muted"
          )}
        >
          {sub}
        </div>
      </div>
    </GlassCard>
  );
}

// ---------------------------------------------------------------------------
// Charts
// ---------------------------------------------------------------------------

function LeadsOverTimeChart({ data }: { data: StatsOverTimePoint[] }) {
  const { t } = useLocale();
  const fmt = useLocaleFormatter();
  const chartData = React.useMemo(
    () =>
      data.map((p) => ({
        ...p,
        label: fmt.shortDate(p.date),
      })),
    [data, fmt]
  );
  return (
    <GlassCard padding="md" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-dawn-muted">
            {t("admin.chart.leadsOverTime.title")}
          </div>
          <div className="text-base font-semibold text-dawn-ivory">
            {t("admin.chart.leadsOverTime.subtitle")}
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs text-dawn-muted">
          <span className="inline-flex items-center gap-1.5">
            <span
              style={{
                display: "inline-block",
                width: 8,
                height: 8,
                borderRadius: 999,
                background: BRAND.cyan,
              }}
            />
            {t("admin.chart.leadsOverTime.total")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              style={{
                display: "inline-block",
                width: 8,
                height: 8,
                borderRadius: 999,
                background: BRAND.gold,
              }}
            />
            {t("admin.chart.leadsOverTime.autoRouted")}
          </span>
        </div>
      </div>
      <div style={{ width: "100%", height: 220 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
          >
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis
              dataKey="label"
              stroke={BRAND.muted}
              tick={{ fill: BRAND.muted, fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
            />
            <YAxis
              stroke={BRAND.muted}
              tick={{ fill: BRAND.muted, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip content={<ChartTooltip />} />
            <Line
              type="monotone"
              dataKey="count"
              name={t("admin.chart.leadsOverTime.total")}
              stroke={BRAND.cyan}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: BRAND.cyan }}
            />
            <Line
              type="monotone"
              dataKey="autoRouted"
              name={t("admin.chart.leadsOverTime.autoRouted")}
              stroke={BRAND.gold}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: BRAND.gold }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  );
}

function ScenarioDonutChart({ data }: { data: StatsScenarioPoint[] }) {
  const { t } = useLocale();
  const total = data.reduce((sum, d) => sum + d.count, 0);
  const chartData = data.map((d) => ({
    name: scenarioLabel(d.scenario),
    value: d.count,
    color: scenarioColor(d.scenario),
  }));
  return (
    <GlassCard padding="md" className="flex flex-col gap-3">
      <div>
        <div className="text-xs font-medium uppercase tracking-wider text-dawn-muted">
          {t("admin.chart.leadsByScenario.title")}
        </div>
        <div className="text-base font-semibold text-dawn-ivory">
          {t("admin.chart.leadsByScenario.subtitle")}
        </div>
      </div>
      <div className="relative" style={{ width: "100%", height: 220 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={80}
              paddingAngle={2}
              stroke="rgba(7,24,39,0.85)"
              strokeWidth={2}
            >
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
            <Legend
              iconType="circle"
              wrapperStyle={{ fontSize: 11, color: BRAND.muted }}
              formatter={(v: string) => (
                <span style={{ color: BRAND.muted }}>{v}</span>
              )}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-semibold tabular-nums text-dawn-ivory">
            {total}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-dawn-muted">
            {t("admin.chart.total")}
          </span>
        </div>
      </div>
    </GlassCard>
  );
}

function SourceBreakdownChart({ data }: { data: StatsSourcePoint[] }) {
  const { t } = useLocale();
  const total = data.reduce((sum, d) => sum + d.count, 0) || 1;
  const chartData = React.useMemo(
    () =>
      data
        .map((d) => ({
          source: d.source,
          count: d.count,
          color: sourceColor(d.source),
          pct: Math.round((d.count / total) * 100),
        }))
        .sort((a, b) => b.count - a.count),
    [data, total]
  );
  return (
    <GlassCard padding="md" className="flex flex-col gap-3">
      <div>
        <div className="text-xs font-medium uppercase tracking-wider text-dawn-muted">
          {t("admin.chart.sourceBreakdown.title")}
        </div>
        <div className="text-base font-semibold text-dawn-ivory">
          {t("admin.chart.sourceBreakdown.subtitle")}
        </div>
      </div>
      <div style={{ width: "100%", height: 220 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 36, left: 8, bottom: 0 }}
          >
            <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
            <XAxis
              type="number"
              stroke={BRAND.muted}
              tick={{ fill: BRAND.muted, fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey="source"
              stroke={BRAND.muted}
              tick={{ fill: BRAND.muted, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={70}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
            <Bar dataKey="count" name={t("admin.chart.leads")} radius={[0, 4, 4, 0]} barSize={18}>
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-dawn-muted">
        {chartData.map((d) => (
          <span key={d.source} className="inline-flex items-center gap-1.5 capitalize">
            <span
              style={{
                display: "inline-block",
                width: 8,
                height: 8,
                borderRadius: 999,
                background: d.color,
              }}
            />
            {d.source} · {d.pct}%
          </span>
        ))}
      </div>
    </GlassCard>
  );
}

function ScoreDistributionChart({ data }: { data: StatsBucketPoint[] }) {
  const { t } = useLocale();
  const BUCKET_META: Record<string, { label: string; color: string }> = {
    "90-100": { label: t("admin.chart.scoreDistribution.excellent"), color: BRAND.gold },
    "70-89": { label: t("admin.chart.scoreDistribution.strong"), color: BRAND.cyan },
    "50-69": { label: t("admin.chart.scoreDistribution.fair"), color: BRAND.amber },
    "below-50": { label: t("admin.chart.scoreDistribution.low"), color: BRAND.danger },
  };
  const order = ["90-100", "70-89", "50-69", "below-50"];
  const total = data.reduce((s, d) => s + d.count, 0) || 1;
  const chartData = React.useMemo(
    () =>
      order
        .map((b) => {
          const found = data.find((d) => d.bucket === b);
          const meta = BUCKET_META[b];
          return {
            bucket: b,
            label: meta?.label ?? b,
            count: found?.count ?? 0,
            color: meta?.color ?? BRAND.muted,
            pct: Math.round(((found?.count ?? 0) / total) * 100),
          };
        })
        .filter((d) => d.count > 0),
    [data, total, BUCKET_META]
  );
  return (
    <GlassCard padding="md" className="flex flex-col gap-3">
      <div>
        <div className="text-xs font-medium uppercase tracking-wider text-dawn-muted">
          {t("admin.chart.scoreDistribution.title")}
        </div>
        <div className="text-base font-semibold text-dawn-ivory">
          {t("admin.chart.scoreDistribution.subtitle")}
        </div>
      </div>
      <div style={{ width: "100%", height: 160 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis
              dataKey="bucket"
              stroke={BRAND.muted}
              tick={{ fill: BRAND.muted, fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
            />
            <YAxis
              stroke={BRAND.muted}
              tick={{ fill: BRAND.muted, fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
            <Bar dataKey="count" name={t("admin.chart.leads")} radius={[4, 4, 0, 0]} barSize={36}>
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {chartData.map((d) => (
          <div
            key={d.bucket}
            className="flex items-center justify-between rounded-md border border-white/8 bg-white/4 px-2.5 py-1.5"
          >
            <div className="flex items-center gap-2">
              <span
                style={{
                  display: "inline-block",
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  background: d.color,
                }}
              />
              <span className="text-xs text-dawn-ivory">{d.label}</span>
              <span className="text-[10px] text-dawn-muted">{d.bucket}</span>
            </div>
            <div className="text-right">
              <span className="font-mono text-xs font-semibold tabular-nums text-dawn-ivory">
                {d.count}
              </span>
              <span className="ml-1 text-[10px] text-dawn-muted">{d.pct}%</span>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

// ---------------------------------------------------------------------------
// Hook: locale formatter (stable short-date for charts)
// ---------------------------------------------------------------------------

function useLocaleFormatter() {
  const { formatDate } = useLocale();
  return React.useMemo(() => {
    return {
      shortDate(iso: string): string {
        try {
          const d = new Date(iso);
          return new Intl.DateTimeFormat("en-US", {
            month: "short",
            day: "numeric",
          }).format(d);
        } catch {
          return iso;
        }
      },
      longDate(d: Date | string): string {
        return formatDate(d);
      },
    };
  }, [formatDate]);
}

// ---------------------------------------------------------------------------
// Small inline "live dot" used by the Scoring Configuration panel
// ---------------------------------------------------------------------------

function LiveDot({ color = BRAND.success }: { color?: string }) {
  return (
    <span className="relative inline-flex size-2.5">
      <span
        className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
        style={{ background: color }}
      />
      <span
        className="relative inline-flex size-2.5 rounded-full"
        style={{ background: color }}
      />
    </span>
  );
}

// ---------------------------------------------------------------------------
// Manage Partners dialog (with PATCH-on-change)
// ---------------------------------------------------------------------------

interface ManagePartnersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partners: Partner[];
  onPatchPartner: (
    id: string,
    patch: {
      active?: boolean;
      autoRouteEnabled?: boolean;
      autoRouteIfAbove?: number;
    }
  ) => Promise<void>;
  patchingId: string | null;
}

function ManagePartnersDialog({
  open,
  onOpenChange,
  partners,
  onPatchPartner,
  patchingId,
}: ManagePartnersDialogProps) {
  const { t } = useLocale();
  // Local input state for the threshold Inputs (so typing doesn't jump).
  const [thresholdInputs, setThresholdInputs] = React.useState<
    Record<string, string>
  >({});
  // Per-row debounce timers.
  const debounceRef = React.useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {}
  );

  // Initialize / sync threshold inputs whenever partners load.
  React.useEffect(() => {
    setThresholdInputs((prev) => {
      const next: Record<string, string> = { ...prev };
      for (const p of partners) {
        if (next[p.id] === undefined) {
          next[p.id] = String(p.autoRouteIfAbove);
        }
      }
      // Remove ids no longer present.
      for (const k of Object.keys(next)) {
        if (!partners.some((p) => p.id === k)) delete next[k];
      }
      return next;
    });
  }, [partners]);

  const handleThresholdChange = (id: string, raw: string) => {
    setThresholdInputs((prev) => ({ ...prev, [id]: raw }));
    // Clear existing timer.
    const existing = debounceRef.current[id];
    if (existing) clearTimeout(existing);
    // Schedule a debounced PATCH.
    debounceRef.current[id] = setTimeout(() => {
      const n = parseInt(raw, 10);
      if (Number.isFinite(n) && n >= 0 && n <= 100) {
        void onPatchPartner(id, { autoRouteIfAbove: n });
      }
    }, 600);
  };

  // Cleanup timers on unmount.
  React.useEffect(() => {
    const refs = debounceRef.current;
    return () => {
      for (const k of Object.keys(refs)) {
        if (refs[k]) clearTimeout(refs[k]);
      }
    };
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="dawn-glass max-h-[88vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle className="text-dawn-ivory">
            {t("admin.managePartners.title")}
          </DialogTitle>
          <DialogDescription className="text-dawn-muted">
            {t("admin.managePartners.desc")}
          </DialogDescription>
        </DialogHeader>
        <Separator className="bg-white/8" />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-white/8 hover:bg-transparent">
                <TableHead className="text-dawn-muted">{t("admin.managePartners.name")}</TableHead>
                <TableHead className="text-dawn-muted">{t("admin.managePartners.type")}</TableHead>
                <TableHead className="text-dawn-muted">{t("admin.managePartners.territory")}</TableHead>
                <TableHead className="text-dawn-muted">{t("admin.managePartners.active")}</TableHead>
                <TableHead className="text-dawn-muted">{t("admin.managePartners.autoRoute")}</TableHead>
                <TableHead className="text-dawn-muted">{t("admin.managePartners.threshold")}</TableHead>
                <TableHead className="text-dawn-muted">{t("admin.managePartners.scenarios")}</TableHead>
                <TableHead className="text-right text-dawn-muted">{t("admin.managePartners.leads")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {partners.length === 0 && (
                <TableRow className="border-white/8 hover:bg-transparent">
                  <TableCell
                    colSpan={8}
                    className="py-8 text-center text-dawn-muted"
                  >
                    {t("admin.managePartners.empty")}
                  </TableCell>
                </TableRow>
              )}
              {partners.map((p) => (
                <TableRow
                  key={p.id}
                  className="border-white/8 hover:bg-white/4"
                >
                  <TableCell className="font-medium text-dawn-ivory">
                    {p.name}
                  </TableCell>
                  <TableCell className="text-dawn-muted">
                    {partnerTypeLabel(p.partnerType)}
                  </TableCell>
                  <TableCell className="text-dawn-muted">{p.territory}</TableCell>
                  <TableCell>
                    <Switch
                      checked={p.active}
                      onCheckedChange={(v) =>
                        void onPatchPartner(p.id, { active: v })
                      }
                      disabled={patchingId === p.id}
                    />
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={p.autoRouteEnabled}
                      onCheckedChange={(v) =>
                        void onPatchPartner(p.id, { autoRouteEnabled: v })
                      }
                      disabled={patchingId === p.id}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={thresholdInputs[p.id] ?? String(p.autoRouteIfAbove)}
                      onChange={(e) =>
                        handleThresholdChange(p.id, e.target.value)
                      }
                      disabled={patchingId === p.id}
                      className="h-8 w-20 font-mono text-xs text-dawn-ivory"
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {p.acceptedScenarios.map((s) => (
                        <span
                          key={s}
                          className="inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium"
                          style={{
                            background: `${scenarioColor(s)}22`,
                            color: scenarioColor(s),
                          }}
                        >
                          {scenarioLabel(s)}
                        </span>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-dawn-ivory">
                    {p.leadCount}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <DialogFooter>
          <DawnButton variant="ghost-gold" onClick={() => onOpenChange(false)}>
            {t("admin.managePartners.close")}
          </DawnButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Approve Route dialog (POST /api/leads/[id]/route-action)
// ---------------------------------------------------------------------------

interface ApproveRouteDialogProps {
  lead: Lead | null;
  partners: Partner[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApprove: (
    leadId: string,
    action: "approve_route" | "assign_partner",
    partnerId?: string
  ) => Promise<void>;
  busy: boolean;
}

function ApproveRouteDialog({
  lead,
  partners,
  open,
  onOpenChange,
  onApprove,
  busy,
}: ApproveRouteDialogProps) {
  const { t } = useLocale();
  const [partnerId, setPartnerId] = React.useState<string>("");
  // Eligible partners: those that accept this lead's scenario and are active.
  const eligible = React.useMemo(() => {
    if (!lead) return [];
    return partners.filter(
      (p) =>
        p.active &&
        p.acceptedScenarios.includes(lead.scenario)
    );
  }, [lead, partners]);

  React.useEffect(() => {
    if (open) setPartnerId(eligible[0]?.id ?? "");
  }, [open, eligible]);

  if (!lead) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="dawn-glass sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-dawn-ivory">{t("admin.approveRoute.title")}</DialogTitle>
          <DialogDescription className="text-dawn-muted">
            {t("admin.approveRoute.desc")
              .replace("{publicId}", lead.publicId)
              .replace("{score}", String(lead.score))
              .replace("{scenario}", scenarioLabel(lead.scenario))}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-dawn-muted">
              {t("admin.approveRoute.assignTo")}
            </label>
            <Select value={partnerId} onValueChange={setPartnerId}>
              <SelectTrigger className="w-full bg-white/4 text-dawn-ivory">
                <SelectValue placeholder={t("admin.approveRoute.selectPartner")} />
              </SelectTrigger>
              <SelectContent>
                {eligible.length === 0 && (
                  <SelectItem value="__none" disabled>
                    {t("admin.approveRoute.noEligible")}
                  </SelectItem>
                )}
                {eligible.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} — {p.territory}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="rounded-md border border-dawn-gold/20 bg-dawn-gold/8 p-3 text-xs text-dawn-muted">
            <div className="flex items-center gap-2 text-dawn-gold">
              <ShieldCheck className="size-4" />
              <span className="font-medium">{t("admin.approveRoute.approveAssignShort")}</span>
            </div>
            <p className="mt-1">
              {t("admin.approveRoute.body")}
            </p>
          </div>
        </div>
        <DialogFooter>
          <DawnButton
            variant="ghost-gold"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            {t("admin.approveRoute.cancel")}
          </DawnButton>
          <DawnButton
            variant="gold"
            disabled={busy || !partnerId}
            onClick={() => {
              if (!partnerId) return;
              void onApprove(lead.id, "assign_partner", partnerId);
            }}
          >
            {busy ? t("admin.approveRoute.approving") : t("admin.approveRoute.approveAssign")}
          </DawnButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Routing Controls panel (local demo toggles)
// ---------------------------------------------------------------------------

interface RoutingControlsProps {
  toggles: {
    autoRouting: boolean;
    aiScoring: boolean;
    partnerMatching: boolean;
    duplicateDetection: boolean;
  };
  setToggles: React.Dispatch<
    React.SetStateAction<RoutingControlsProps["toggles"]>
  >;
}

function RoutingControlsPanel({ toggles, setToggles }: RoutingControlsProps) {
  const { t } = useLocale();
  const rows: {
    key: keyof RoutingControlsProps["toggles"];
    label: string;
    desc: string;
  }[] = [
    {
      key: "autoRouting",
      label: t("admin.routing.toggle.autoRouting"),
      desc: t("admin.routing.toggle.autoRouting.desc"),
    },
    {
      key: "aiScoring",
      label: t("admin.routing.toggle.aiScoring"),
      desc: t("admin.routing.toggle.aiScoring.desc"),
    },
    {
      key: "partnerMatching",
      label: t("admin.routing.toggle.partnerMatching"),
      desc: t("admin.routing.toggle.partnerMatching.desc"),
    },
    {
      key: "duplicateDetection",
      label: t("admin.routing.toggle.duplicateDetection"),
      desc: t("admin.routing.toggle.duplicateDetection.desc"),
    },
  ];
  return (
    <GlassCard padding="md" className="flex h-full flex-col gap-3">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
            <Activity className="size-3.5 text-dawn-cyan" />
            {t("admin.routingControls")}
          </div>
          <div className="mt-1 text-base font-semibold text-dawn-ivory">
            {t("admin.routingControls.subtitle")}
          </div>
        </div>
        <Badge
          variant="outline"
          className="border-dawn-amber/30 bg-dawn-amber/8 text-dawn-amber"
        >
          {t("admin.routingControls.demoToggles")}
        </Badge>
      </div>
      <Separator className="bg-white/8" />
      <div className="flex flex-col gap-3">
        {rows.map((r) => (
          <div
            key={r.key}
            className="flex items-start justify-between gap-3"
          >
            <div>
              <div className="text-sm font-medium text-dawn-ivory">
                {r.label}
              </div>
              <div className="text-xs text-dawn-muted">{r.desc}</div>
            </div>
            <Switch
              checked={toggles[r.key]}
              onCheckedChange={(v) =>
                setToggles((prev) => ({ ...prev, [r.key]: v }))
              }
            />
          </div>
        ))}
      </div>
      <div className="mt-auto pt-2">
        <button
          type="button"
          className="inline-flex items-center gap-1 text-xs font-medium text-dawn-cyan hover:underline"
        >
          <Settings2 className="size-3.5" />
          {t("admin.manageRoutingRules")}
          <ArrowRight className="size-3.5" />
        </button>
      </div>
    </GlassCard>
  );
}

// ---------------------------------------------------------------------------
// Main AdminView
// ---------------------------------------------------------------------------

export function AdminView({ onNavigate }: AdminViewProps) {
  const { t, formatCurrency, formatDate, formatNumber } = useLocale();
  const { openPacket } = useViewStore();
  const { user } = useAuthStore();
  const fmt = useLocaleFormatter();

  // --- State -------------------------------------------------------------
  const [stats, setStats] = React.useState<Stats | null>(null);
  const [leads, setLeads] = React.useState<Lead[]>([]);
  const [partners, setPartners] = React.useState<Partner[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [dateRange, setDateRange] = React.useState("30d");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [scenarioFilter, setScenarioFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const pageSize = 8;

  const [managePartnersOpen, setManagePartnersOpen] = React.useState(false);
  const [approveLead, setApproveLead] = React.useState<Lead | null>(null);
  const [approveBusy, setApproveBusy] = React.useState(false);
  const [actionLoadingId, setActionLoadingId] = React.useState<string | null>(
    null
  );
  const [partnerPatchId, setPartnerPatchId] = React.useState<string | null>(
    null
  );
  const [seeding, setSeeding] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);

  const [routingToggles, setRoutingToggles] = React.useState({
    autoRouting: true,
    aiScoring: true,
    partnerMatching: true,
    duplicateDetection: true,
  });

  // --- Data loaders ------------------------------------------------------
  const loadStats = React.useCallback(async () => {
    try {
      const res = await fetch("/api/stats", { cache: "no-store" });
      if (!res.ok) throw new Error(`stats ${res.status}`);
      const data: Stats = await res.json();
      setStats(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "stats_error");
    }
  }, []);

  const loadLeads = React.useCallback(async () => {
    try {
      const res = await fetch("/api/leads", { cache: "no-store" });
      if (!res.ok) throw new Error(`leads ${res.status}`);
      const data: { leads: Lead[] } = await res.json();
      setLeads(data.leads);
    } catch (e) {
      setError(e instanceof Error ? e.message : "leads_error");
    }
  }, []);

  const loadPartners = React.useCallback(async () => {
    try {
      const res = await fetch("/api/partners", { cache: "no-store" });
      if (!res.ok) throw new Error(`partners ${res.status}`);
      const data: { partners: Partner[] } = await res.json();
      setPartners(data.partners);
    } catch (e) {
      setError(e instanceof Error ? e.message : "partners_error");
    }
  }, []);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    await Promise.all([loadStats(), loadLeads(), loadPartners()]);
    setLoading(false);
  }, [loadStats, loadLeads, loadPartners]);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // --- Actions -----------------------------------------------------------
  const handleSeed = React.useCallback(async () => {
    setSeeding(true);
    try {
      await fetch("/api/seed", { method: "POST" });
      await loadAll();
    } finally {
      setSeeding(false);
    }
  }, [loadAll]);

  const handleExportCsv = React.useCallback(async () => {
    setExporting(true);
    try {
      const res = await fetch("/api/leads", { cache: "no-store" });
      const data: { leads: Lead[] } = await res.json();
      const csv = leadsToCsv(data.leads);
      const today = new Date().toISOString().slice(0, 10);
      downloadCsv(`dawnpath-leads-${today}.csv`, csv);
    } finally {
      setExporting(false);
    }
  }, []);

  const runRouteAction = React.useCallback(
    async (
      leadId: string,
      action:
        | "approve_route"
        | "assign_partner"
        | "review_hold"
        | "qualified"
        | "disqualified",
      partnerId?: string
    ) => {
      setActionLoadingId(leadId);
      try {
        await fetch(`/api/leads/${leadId}/route-action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, partnerId }),
        });
        await Promise.all([loadStats(), loadLeads()]);
      } finally {
        setActionLoadingId(null);
      }
    },
    [loadStats, loadLeads]
  );

  const handleApprove = React.useCallback(
    async (
      leadId: string,
      action: "approve_route" | "assign_partner",
      partnerId?: string
    ) => {
      setApproveBusy(true);
      try {
        await runRouteAction(leadId, action, partnerId);
        setApproveLead(null);
      } finally {
        setApproveBusy(false);
      }
    },
    [runRouteAction]
  );

  const patchPartner = React.useCallback(
    async (
      id: string,
      patch: {
        active?: boolean;
        autoRouteEnabled?: boolean;
        autoRouteIfAbove?: number;
      }
    ) => {
      setPartnerPatchId(id);
      try {
        await fetch(`/api/partners/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        await loadPartners();
      } finally {
        setPartnerPatchId(null);
      }
    },
    [loadPartners]
  );

  // --- Derived data ------------------------------------------------------
  const totalLeads = stats?.totalLeads ?? 0;
  const reviewHold = stats?.reviewHold ?? 0;
  const autoRouted = stats?.autoRouted ?? 0;
  const activePartners = stats?.activePartners ?? 0;
  const avgScore = stats?.avgScore ?? 0;

  const sparkTotal = React.useMemo(
    () => (stats?.leadsOverTime ?? []).map((p) => p.count),
    [stats?.leadsOverTime]
  );
  const sparkReview = React.useMemo(() => {
    // Approximation: derive a flat-ish trend from recentLeads statuses.
    const arr = stats?.leadsOverTime ?? [];
    return arr.map((_, i) =>
      Math.max(0, Math.round((reviewHold / Math.max(1, arr.length)) * (i % 3 === 0 ? 1.4 : 1)))
    );
  }, [stats?.leadsOverTime, reviewHold]);
  const sparkAuto = React.useMemo(
    () => (stats?.leadsOverTime ?? []).map((p) => p.autoRouted),
    [stats?.leadsOverTime]
  );
  const sparkPartners = React.useMemo(() => {
    // Synthetic partner activity sparkline derived from active partner count.
    return Array.from({ length: 14 }, (_, i) =>
      Math.max(0, activePartners - (i % 4))
    );
  }, [activePartners]);

  // Queue breakdowns
  const reviewHoldLeads = React.useMemo(
    () => leads.filter((l) => l.status === "review_hold"),
    [leads]
  );
  const reviewHoldOldest = React.useMemo(() => {
    if (reviewHoldLeads.length === 0) return null;
    const oldest = reviewHoldLeads.reduce((acc, l) => {
      const d = new Date(l.createdAt).getTime();
      return d < acc ? d : acc;
    }, Date.now());
    return new Date(oldest);
  }, [reviewHoldLeads]);
  const reviewPriority = React.useMemo(() => {
    let high = 0;
    let medium = 0;
    let low = 0;
    for (const l of reviewHoldLeads) {
      if (l.score >= 80) high++;
      else if (l.score >= 60) medium++;
      else low++;
    }
    return { high, medium, low };
  }, [reviewHoldLeads]);

  // Auto-routed overview counts (today/week/month)
  const autoRoutedBreakdown = React.useMemo(() => {
    const now = Date.now();
    let today = 0;
    let week = 0;
    let month = 0;
    for (const l of leads) {
      if (l.status !== "auto_routed" && l.status !== "routed") continue;
      const ts = new Date(l.createdAt).getTime();
      const dayMs = 24 * 60 * 60 * 1000;
      if (now - ts < dayMs) today++;
      if (now - ts < 7 * dayMs) week++;
      if (now - ts < 30 * dayMs) month++;
    }
    return { today, week, month };
  }, [leads]);

  // Partner network type breakdown
  const partnerTypeBreakdown = React.useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    for (const p of partners) {
      if (!p.active) continue;
      counts[p.partnerType] = (counts[p.partnerType] ?? 0) + 1;
      total++;
    }
    const entries = Object.entries(counts)
      .map(([type, count]) => ({
        type,
        label: partnerTypeLabel(type),
        count,
        pct: total === 0 ? 0 : Math.round((count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count);
    return { entries, total };
  }, [partners]);

  // Filtered leads (table)
  const filteredLeads = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (scenarioFilter !== "all" && l.scenario !== scenarioFilter) return false;
      if (q) {
        const hay = [
          l.publicId,
          l.scenario,
          l.source,
          l.status,
          l.contactName ?? "",
          l.address ?? "",
          l.city ?? "",
          l.state ?? "",
          l.assignedPartner?.name ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, statusFilter, scenarioFilter, search]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageEnd = Math.min(filteredLeads.length, pageStart + pageSize);
  const pageLeads = filteredLeads.slice(pageStart, pageEnd);

  // Reset page when filters change.
  React.useEffect(() => {
    setPage(1);
  }, [statusFilter, scenarioFilter, search]);

  // Status preset tabs
  const statusTabs: { value: string; label: string }[] = [
    { value: "all", label: t("admin.statusTabs.all") },
    { value: "review_hold", label: t("admin.statusTabs.review_hold") },
    { value: "auto_routed", label: t("admin.statusTabs.auto_routed") },
    { value: "in_progress", label: t("admin.statusTabs.in_progress") },
    { value: "won", label: t("admin.statusTabs.won") },
  ];

  // --- Render ------------------------------------------------------------
  const showSeedCta = !loading && totalLeads === 0;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      {/* Top header strip */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="dawn-eyebrow flex items-center gap-2">
            <CircleDot className="size-3.5" />
            {t("admin.eyebrow")}
          </div>
          <h1 className="dawn-headline mt-1 text-3xl font-semibold text-dawn-ivory sm:text-4xl">
            {t("admin.title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-dawn-muted">
            {t("admin.tagline")}
          </p>
          {user && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-dawn-cyan/30 bg-dawn-cyan/10 px-2.5 py-1 text-xs text-dawn-cyan">
              <ShieldCheck className="size-3" />
              {user.email}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger
              size="sm"
              className="h-9 w-[150px] bg-white/4 text-dawn-ivory"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">{t("admin.dateRange.7d")}</SelectItem>
              <SelectItem value="30d">{t("admin.dateRange.30d")}</SelectItem>
              <SelectItem value="90d">{t("admin.dateRange.90d")}</SelectItem>
              <SelectItem value="ytd">{t("admin.dateRange.ytd")}</SelectItem>
              <SelectItem value="all">{t("admin.dateRange.all")}</SelectItem>
            </SelectContent>
          </Select>
          <DawnButton
            variant="ghost-gold"
            size="sm"
            onClick={handleExportCsv}
            disabled={exporting}
          >
            <Download className="size-4" />
            {exporting ? t("admin.exporting") : t("admin.exportCsv")}
          </DawnButton>
          {showSeedCta && (
            <DawnButton
              variant="cyan"
              size="sm"
              onClick={handleSeed}
              disabled={seeding}
            >
              <Zap className="size-4" />
              {seeding ? t("admin.seeding") : t("admin.seedDemo")}
            </DawnButton>
          )}
        </div>
      </div>

      <Separator className="my-6 bg-white/8" />

      {/* Seed CTA card */}
      {showSeedCta && (
        <GlassCard
          padding="lg"
          glow="cyan"
          className="mb-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <div
              className="flex size-10 items-center justify-center rounded-full"
              style={{
                background: `${BRAND.cyan}1f`,
                color: BRAND.cyan,
                boxShadow: `0 0 16px ${BRAND.cyan}33`,
              }}
            >
              <Brain className="size-5" />
            </div>
            <div>
              <div className="text-base font-semibold text-dawn-ivory">
                {t("admin.noLeadsTitle")}
              </div>
              <p className="mt-1 max-w-xl text-sm text-dawn-muted">
                {t("admin.noLeadsBody")}
              </p>
            </div>
          </div>
          <DawnButton
            variant="cyan"
            onClick={handleSeed}
            disabled={seeding}
          >
            <Zap className="size-4" />
            {seeding ? t("admin.seeding") : t("admin.seedDemo")}
          </DawnButton>
        </GlassCard>
      )}

      {error && (
        <GlassCard
          padding="md"
          className="mb-6 border border-dawn-danger/30 bg-dawn-danger/8"
        >
          <div className="flex items-center gap-2 text-sm text-dawn-danger">
            <AlertTriangle className="size-4" />
            <span>
              {t("admin.failedToLoad").replace("{error}", error)}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto text-dawn-danger hover:bg-dawn-danger/10"
              onClick={() => void loadAll()}
            >
              {t("admin.retry")}
            </Button>
          </div>
        </GlassCard>
      )}

      {/* KPI cards row */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : (
          <>
            <KpiCard
              icon={TrendingUp}
              iconColor={BRAND.cyan}
              label={t("admin.totalLeads")}
              value={totalLeads}
              sub={t("admin.kpi.sub.totalLeads")}
              sparkData={sparkTotal}
              sparkColor={BRAND.cyan}
            />
            <KpiCard
              icon={Clock}
              iconColor={BRAND.amber}
              label={t("admin.reviewHold")}
              value={reviewHold}
              sub={t("admin.kpi.sub.reviewHold")}
              sparkData={sparkReview}
              sparkColor={BRAND.amber}
            />
            <KpiCard
              icon={Route}
              iconColor={BRAND.gold}
              label={t("admin.autoRouted")}
              value={autoRouted}
              sub={t("admin.kpi.sub.autoRouted")}
              sparkData={sparkAuto}
              sparkColor={BRAND.gold}
            />
            <KpiCard
              icon={Users}
              iconColor={BRAND.success}
              label={t("admin.activePartners")}
              value={activePartners}
              sub={t("admin.kpi.sub.activePartners")}
              subTone="neutral"
              sparkData={sparkPartners}
              sparkColor={BRAND.success}
            />
          </>
        )}
      </section>

      {/* Charts row */}
      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {loading ? (
          <>
            <SkeletonCard className="h-[300px]" />
            <SkeletonCard className="h-[300px]" />
            <SkeletonCard className="h-[300px]" />
          </>
        ) : (
          <>
            <LeadsOverTimeChart data={stats?.leadsOverTime ?? []} />
            <ScenarioDonutChart data={stats?.leadsByScenario ?? []} />
            <SourceBreakdownChart data={stats?.sourceBreakdown ?? []} />
          </>
        )}
      </section>

      {/* AI Scoring & Routing row */}
      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {loading ? (
          <>
            <SkeletonCard className="h-[280px]" />
            <SkeletonCard className="h-[280px]" />
            <SkeletonCard className="h-[280px]" />
          </>
        ) : (
          <>
            {/* Scoring Configuration */}
            <GlassCard padding="md" className="flex flex-col gap-4">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
                <Brain className="size-3.5 text-dawn-gold" />
                {t("admin.scoringConfig.title")}
              </div>
              <div className="flex flex-col gap-3">
                <ConfigRow label={t("admin.scoringConfig.defaultMode")}>
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-dawn-amber/10 px-2 py-0.5 text-xs font-medium text-dawn-amber">
                    <Clock className="size-3" />
                    {t("admin.scoringConfig.reviewHold")}
                  </span>
                </ConfigRow>
                <ConfigRow label={t("admin.scoringConfig.autoRouteThreshold")}>
                  <span className="font-mono text-sm font-semibold text-dawn-gold">
                    {t("admin.scoringConfig.thresholdPoints")}
                  </span>
                </ConfigRow>
                <ConfigRow label={t("admin.scoringConfig.scoringMode")}>
                  <Badge
                    variant="outline"
                    className="border-dawn-cyan/30 bg-dawn-cyan/8 text-dawn-cyan"
                  >
                    {t("admin.scoringConfig.scoringModeValue")}
                  </Badge>
                </ConfigRow>
                <ConfigRow label={t("admin.scoringConfig.scoringEngine")}>
                  <span className="inline-flex items-center gap-2 text-sm text-dawn-ivory">
                    <LiveDot color={BRAND.success} />
                    <span className="font-mono">{t("admin.scoringConfig.scoringEngineValue")}</span>
                    <span className="text-xs font-medium text-dawn-success">
                      {t("admin.scoringConfig.live")}
                    </span>
                  </span>
                </ConfigRow>
                <ConfigRow label={t("admin.scoringConfig.modelConfidence")}>
                  <Badge
                    variant="outline"
                    className="border-dawn-cyan/30 bg-dawn-cyan/8 text-dawn-cyan"
                  >
                    {t("admin.scoringConfig.high")}
                  </Badge>
                </ConfigRow>
              </div>
              <Separator className="bg-white/8" />
              <div className="text-xs text-dawn-muted">
                {t("admin.scoringConfig.body")}
              </div>
            </GlassCard>

            {/* AI Score Overview */}
            <GlassCard
              padding="md"
              glow="gold"
              className="flex flex-col items-center gap-3"
            >
              <div className="flex w-full items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
                <Brain className="size-3.5 text-dawn-gold" />
                {t("admin.aiScoreOverview")}
              </div>
              <ScoreRing
                value={avgScore}
                max={100}
                label={t("admin.aiScore.avgScore")}
                sublabel={t("admin.aiScore.sublabel")}
                color={BRAND.gold}
              />
              <div className="grid w-full grid-cols-2 gap-2">
                <ScoreStat label={t("admin.aiScore.confidence")} value={t("admin.scoringConfig.high")} tone="cyan" />
                <ScoreStat label={t("admin.aiScore.coverage")} value="98%" tone="success" />
                <ScoreStat label={t("admin.aiScore.aiInfluence")} value="72%" tone="gold" />
                <ScoreStat
                  label={t("admin.aiScore.trend")}
                  value={t("admin.aiScore.trendValue")}
                  tone="success"
                />
              </div>
            </GlassCard>

            {/* Score Distribution */}
            <ScoreDistributionChart data={stats?.scoreDistribution ?? []} />
          </>
        )}
      </section>

      {/* Queues / Controls row */}
      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          <>
            <SkeletonCard className="h-[220px]" />
            <SkeletonCard className="h-[220px]" />
            <SkeletonCard className="h-[220px]" />
            <SkeletonCard className="h-[220px]" />
          </>
        ) : (
          <>
            {/* Review Hold Queue */}
            <GlassCard padding="md" className="flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
                <AlertTriangle className="size-3.5 text-dawn-amber" />
                {t("admin.reviewHoldQueue")}
              </div>
              <div>
                <div className="font-mono text-3xl font-semibold tabular-nums text-dawn-ivory">
                  {reviewHold}
                </div>
                <div className="mt-1 text-xs text-dawn-muted">
                  {t("admin.oldestInQueue").replace("{date}", reviewHoldOldest ? formatDate(reviewHoldOldest) : "—")}
                </div>
              </div>
              <Separator className="bg-white/8" />
              <div className="flex flex-col gap-2 text-xs">
                <QueuePriorityRow
                  label={t("admin.priority.high")}
                  count={reviewPriority.high}
                  color={BRAND.danger}
                />
                <QueuePriorityRow
                  label={t("admin.priority.medium")}
                  count={reviewPriority.medium}
                  color={BRAND.amber}
                />
                <QueuePriorityRow
                  label={t("admin.priority.low")}
                  count={reviewPriority.low}
                  color={BRAND.muted}
                />
              </div>
              <button
                type="button"
                onClick={() => setStatusFilter("review_hold")}
                className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-dawn-cyan hover:underline"
              >
                {t("admin.viewReviewHold")}
                <ArrowRight className="size-3.5" />
              </button>
            </GlassCard>

            {/* Routing Controls */}
            <RoutingControlsPanel
              toggles={routingToggles}
              setToggles={setRoutingToggles}
            />

            {/* Auto-Routed Overview */}
            <GlassCard padding="md" className="flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
                <Zap className="size-3.5 text-dawn-gold" />
                {t("admin.autoRoutedOverview")}
              </div>
              <div>
                <div className="font-mono text-3xl font-semibold tabular-nums text-dawn-ivory">
                  {autoRouted}
                </div>
                <div className="mt-1 text-xs text-dawn-muted">
                  {t("admin.totalAutoRouted")}
                </div>
              </div>
              <Separator className="bg-white/8" />
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md bg-white/4 p-2">
                  <div className="font-mono text-lg font-semibold tabular-nums text-dawn-gold">
                    {autoRoutedBreakdown.today}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-dawn-muted">
                    {t("admin.time.today")}
                  </div>
                </div>
                <div className="rounded-md bg-white/4 p-2">
                  <div className="font-mono text-lg font-semibold tabular-nums text-dawn-cyan">
                    {autoRoutedBreakdown.week}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-dawn-muted">
                    {t("admin.time.week")}
                  </div>
                </div>
                <div className="rounded-md bg-white/4 p-2">
                  <div className="font-mono text-lg font-semibold tabular-nums text-dawn-ivory">
                    {autoRoutedBreakdown.month}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-dawn-muted">
                    {t("admin.time.month")}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatusFilter("auto_routed")}
                className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-dawn-gold hover:underline"
              >
                {t("admin.viewAutoRouted")}
                <ArrowRight className="size-3.5" />
              </button>
            </GlassCard>

            {/* Partner Network */}
            <GlassCard padding="md" className="flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
                <Users className="size-3.5 text-dawn-success" />
                {t("admin.partnerNetwork")}
              </div>
              <div>
                <div className="font-mono text-3xl font-semibold tabular-nums text-dawn-ivory">
                  {partnerTypeBreakdown.total}
                </div>
                <div className="mt-1 text-xs text-dawn-muted">
                  {t("admin.activePartnersLabel")}
                </div>
              </div>
              <Separator className="bg-white/8" />
              <div className="flex max-h-32 flex-col gap-1.5 overflow-y-auto pr-1 text-xs">
                {partnerTypeBreakdown.entries.length === 0 && (
                  <div className="text-dawn-muted">{t("admin.noActivePartners")}</div>
                )}
                {partnerTypeBreakdown.entries.map((e) => (
                  <div
                    key={e.type}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-dawn-ivory">{e.label}</span>
                    <span className="font-mono tabular-nums text-dawn-muted">
                      {e.pct}%
                    </span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setManagePartnersOpen(true)}
                className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-dawn-success hover:underline"
              >
                {t("admin.viewAllPartners")}
                <ArrowRight className="size-3.5" />
              </button>
            </GlassCard>
          </>
        )}
      </section>

      {/* Partners management bar */}
      <section className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-dawn-muted">
            <ShieldCheck className="size-3.5 text-dawn-success" />
            {t("admin.partnerNetwork")}
          </div>
          <div className="mt-1 text-base font-semibold text-dawn-ivory">
            {t("admin.partnerCount")
              .replace("{n}", String(partners.length))
              .replace("{m}", String(partnerTypeBreakdown.total))}
          </div>
        </div>
        <DawnButton
          variant="glass"
          size="sm"
          onClick={() => setManagePartnersOpen(true)}
        >
          <Settings2 className="size-4" />
          {t("admin.managePartners")}
        </DawnButton>
      </section>

      {/* Recent Leads table */}
      <section className="mt-6">
        <GlassCard padding="md" className="flex flex-col gap-4">
          {/* Header + tabs */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-base font-semibold text-dawn-ivory">
                {t("admin.recentLeads")}
              </div>
              <div className="text-xs text-dawn-muted">
                {filteredLeads.length === 1
                  ? t("admin.leads.matchFilters.one").replace("{n}", String(filteredLeads.length))
                  : t("admin.leads.matchFilters").replace("{n}", String(filteredLeads.length))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setStatusFilter("all");
                setScenarioFilter("all");
                setSearch("");
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-dawn-cyan hover:underline"
            >
              {t("admin.leads.viewAll")}
              <ArrowRight className="size-3.5" />
            </button>
          </div>

          <Tabs
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v)}
            className="w-full"
          >
            <TabsList className="flex w-full flex-wrap justify-start gap-1 bg-white/4">
              {statusTabs.map((tab) => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className="data-[state=active]:bg-dawn-cyan/15 data-[state=active]:text-dawn-cyan"
                >
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          {/* Filters row */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-dawn-muted">
              <Filter className="size-3.5" />
              {t("admin.filters")}
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger
                size="sm"
                className="h-8 w-full bg-white/4 text-dawn-ivory sm:w-[170px]"
              >
                <SelectValue placeholder={t("admin.filters.status")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("admin.filters.allStatuses")}</SelectItem>
                <SelectItem value="review_hold">{t("admin.status.review_hold")}</SelectItem>
                <SelectItem value="auto_routed">{t("admin.status.auto_routed")}</SelectItem>
                <SelectItem value="routed">{t("admin.status.routed")}</SelectItem>
                <SelectItem value="qualified">{t("admin.status.qualified")}</SelectItem>
                <SelectItem value="in_progress">{t("admin.status.in_progress")}</SelectItem>
                <SelectItem value="proposal_submitted">
                  {t("admin.status.proposal_submitted")}
                </SelectItem>
                <SelectItem value="won">{t("admin.status.won")}</SelectItem>
                <SelectItem value="disqualified">{t("admin.status.disqualified")}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={scenarioFilter} onValueChange={setScenarioFilter}>
              <SelectTrigger
                size="sm"
                className="h-8 w-full bg-white/4 text-dawn-ivory sm:w-[170px]"
              >
                <SelectValue placeholder={t("admin.filters.scenario")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("admin.filters.allScenarios")}</SelectItem>
                <SelectItem value="warehouse">{t("admin.scenario.warehouse")}</SelectItem>
                <SelectItem value="commercial">{t("admin.scenario.commercial")}</SelectItem>
                <SelectItem value="residential">{t("admin.scenario.residential")}</SelectItem>
                <SelectItem value="multi_unit">{t("admin.scenario.multi_unit")}</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder={t("admin.filters.search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 w-full bg-white/4 text-dawn-ivory sm:flex-1"
            />
          </div>

          <Separator className="bg-white/8" />

          {/* Table */}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/8 hover:bg-transparent">
                  <TableHead className="text-dawn-muted">{t("admin.table.id")}</TableHead>
                  <TableHead className="text-dawn-muted">{t("admin.table.submitted")}</TableHead>
                  <TableHead className="text-dawn-muted">{t("admin.table.scenario")}</TableHead>
                  <TableHead className="text-dawn-muted">{t("admin.table.source")}</TableHead>
                  <TableHead className="text-dawn-muted">{t("admin.table.status")}</TableHead>
                  <TableHead className="text-dawn-muted">{t("admin.table.score")}</TableHead>
                  <TableHead className="text-right text-dawn-muted">
                    {t("admin.table.potential")}
                  </TableHead>
                  <TableHead className="text-dawn-muted">{t("admin.table.partner")}</TableHead>
                  <TableHead className="text-right text-dawn-muted">
                    {t("admin.table.actions")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && (
                  <TableRow className="border-white/8 hover:bg-transparent">
                    <TableCell
                      colSpan={9}
                      className="py-10 text-center text-dawn-muted"
                    >
                      {t("admin.leads.loading")}
                    </TableCell>
                  </TableRow>
                )}
                {!loading && pageLeads.length === 0 && (
                  <TableRow className="border-white/8 hover:bg-transparent">
                    <TableCell
                      colSpan={9}
                      className="py-10 text-center text-dawn-muted"
                    >
                      {t("admin.leads.noMatches")}
                    </TableCell>
                  </TableRow>
                )}
                {!loading &&
                  pageLeads.map((lead) => {
                    const sm = statusMeta(lead.status);
                    const busy = actionLoadingId === lead.id;
                    return (
                      <TableRow
                        key={lead.id}
                        onClick={() => openPacket(lead.id, "partner")}
                        className="cursor-pointer border-white/8 hover:bg-white/4"
                      >
                        <TableCell className="font-mono text-xs text-dawn-cyan">
                          {lead.publicId}
                        </TableCell>
                        <TableCell className="text-xs text-dawn-muted">
                          {formatDate(lead.createdAt)}
                        </TableCell>
                        <TableCell>
                          <ScenarioBadge scenario={lead.scenario} />
                        </TableCell>
                        <TableCell>
                          <SourceBadge source={lead.source} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={lead.status} />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <GradeBadge
                              grade={gradeFromString(lead.opportunityGrade)}
                              score={lead.score}
                              size="sm"
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums text-dawn-ivory">
                          {lead.estimatedAnnualValue != null
                            ? formatCurrency(lead.estimatedAnnualValue)
                            : "—"}
                        </TableCell>
                        <TableCell className="text-xs text-dawn-ivory">
                          {lead.assignedPartner?.name ?? (
                            <span className="text-dawn-muted">—</span>
                          )}
                        </TableCell>
                        <TableCell
                          className="text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7 text-dawn-muted hover:bg-white/8 hover:text-dawn-cyan"
                              onClick={() => openPacket(lead.id, "partner")}
                              aria-label={t("admin.table.viewPacket")}
                              title={t("admin.table.view")}
                            >
                              <Eye className="size-4" />
                            </Button>
                            {lead.status === "review_hold" && (
                              <DawnButton
                                variant="ghost-gold"
                                size="sm"
                                disabled={busy}
                                onClick={() => setApproveLead(lead)}
                              >
                                {t("admin.table.approveRoute")}
                              </DawnButton>
                            )}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-7 text-dawn-muted hover:bg-white/8 hover:text-dawn-ivory"
                                  aria-label={t("admin.table.moreActions")}
                                  disabled={busy}
                                >
                                  <Activity className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="dawn-glass border-white/10"
                              >
                                <DropdownMenuItem
                                  className="text-dawn-ivory focus:bg-dawn-success/10 focus:text-dawn-success"
                                  onClick={() =>
                                    void runRouteAction(lead.id, "qualified")
                                  }
                                >
                                  <CheckCircle2 className="size-4" />
                                  {t("admin.table.markQualified")}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-dawn-ivory focus:bg-dawn-amber/10 focus:text-dawn-amber"
                                  onClick={() =>
                                    void runRouteAction(lead.id, "review_hold")
                                  }
                                >
                                  <Clock className="size-4" />
                                  {t("admin.table.holdForReview")}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="bg-white/8" />
                                <DropdownMenuItem
                                  className="text-dawn-ivory focus:bg-dawn-danger/10 focus:text-dawn-danger"
                                  onClick={() =>
                                    void runRouteAction(
                                      lead.id,
                                      "disqualified"
                                    )
                                  }
                                >
                                  <AlertTriangle className="size-4" />
                                  {t("admin.table.disqualify")}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          </div>

          {/* Pagination footer */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-dawn-muted">
              {filteredLeads.length === 0
                ? t("admin.leads.showingZero")
                : t("admin.leads.showing")
                    .replace("{start}", String(pageStart + 1))
                    .replace("{end}", String(pageEnd))
                    .replace("{total}", String(formatNumber(filteredLeads.length)))}
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-dawn-muted hover:bg-white/8 hover:text-dawn-ivory"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t("admin.leads.prev")}
              </Button>
              <span className="font-mono text-xs tabular-nums text-dawn-ivory">
                {safePage} / {totalPages}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-dawn-muted hover:bg-white/8 hover:text-dawn-ivory"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {t("admin.leads.next")}
              </Button>
            </div>
          </div>
        </GlassCard>
      </section>

      {/* Manage Partners dialog */}
      <ManagePartnersDialog
        open={managePartnersOpen}
        onOpenChange={setManagePartnersOpen}
        partners={partners}
        onPatchPartner={patchPartner}
        patchingId={partnerPatchId}
      />

      {/* Approve Route dialog */}
      <ApproveRouteDialog
        lead={approveLead}
        partners={partners}
        open={approveLead !== null}
        onOpenChange={(o) => {
          if (!o) setApproveLead(null);
        }}
        onApprove={handleApprove}
        busy={approveBusy}
      />

      {/* Bottom action: jump to discover or partner view */}
      <section className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => onNavigate("discover")}
          className="inline-flex items-center gap-1 text-xs font-medium text-dawn-cyan hover:underline"
        >
          {t("admin.openDiscovery")}
          <ArrowRight className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate("partner")}
          className="inline-flex items-center gap-1 text-xs font-medium text-dawn-gold hover:underline"
        >
          {t("admin.partnerDashboard")}
          <ArrowRight className="size-3.5" />
        </button>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small presentational helpers used inside the AdminView
// ---------------------------------------------------------------------------

function ConfigRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-dawn-muted">{label}</span>
      <div>{children}</div>
    </div>
  );
}

function ScoreStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "cyan" | "gold" | "success";
}) {
  const toneMap: Record<typeof tone, string> = {
    cyan: "border-dawn-cyan/30 bg-dawn-cyan/8 text-dawn-cyan",
    gold: "border-dawn-gold/30 bg-dawn-gold/8 text-dawn-gold",
    success: "border-dawn-success/30 bg-dawn-success/8 text-dawn-success",
  };
  return (
    <div
      className={cn(
        "rounded-md border px-2.5 py-1.5",
        toneMap[tone]
      )}
    >
      <div className="text-[10px] uppercase tracking-wider text-dawn-muted">
        {label}
      </div>
      <div className="text-sm font-semibold">{value}</div>
    </div>
  );
}

function QueuePriorityRow({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="inline-flex items-center gap-2 text-dawn-ivory">
        <span
          style={{
            display: "inline-block",
            width: 8,
            height: 8,
            borderRadius: 999,
            background: color,
          }}
        />
        {label}
      </span>
      <span className="font-mono tabular-nums text-dawn-ivory">{count}</span>
    </div>
  );
}

export default AdminView;

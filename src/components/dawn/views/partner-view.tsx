"use client";

/**
 * DAWNPATH.SOLAR — Partner Dashboard view
 *
 * The partner portal. A logged-in solar partner sees only the leads assigned
 * to them, plus KPIs, charts, resources, and packet actions. Mirrors the
 * reference image "Partner Dashboard / Good morning, Austin Solar Pros".
 *
 * Data sources:
 *   GET /api/partners              — partner list for the "Viewing as:" selector
 *   GET /api/stats?partnerId=X     — partner KPIs + scenario breakdown
 *   GET /api/leads                 — full lead list, filtered client-side by
 *                                    assignedPartnerId for the activity chart
 *                                    and the leads table
 *   POST /api/seed                 — one-click demo data seeding when DB empty
 */

import * as React from "react";
import {
  Sun,
  TrendingUp,
  Clock,
  FileText,
  CheckCircle2,
  DollarSign,
  Download,
  Eye,
  Search,
  Calendar,
  ArrowRight,
  HelpCircle,
  BookOpen,
  FileBarChart,
  Megaphone,
  FileSignature,
  Mail,
  Award,
  Warehouse,
  Building2,
  Home,
  Building,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  UserRound,
} from "lucide-react";

import {
  LineChart,
  Line,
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
import { cn } from "@/lib/utils";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";

export interface PartnerViewProps {
  onNavigate: (view: "landing" | "discover" | "admin" | "partner") => void;
}

// ============================================================
// Types
// ============================================================

interface Partner {
  id: string;
  name: string;
  partnerType: string;
  territory?: string | null;
  email?: string | null;
  loginEmail: string;
  active: boolean;
  leadCount?: number;
  acceptedScenarios?: string[];
}

interface Lead {
  id: string;
  publicId: string;
  createdAt: string;
  updatedAt?: string;
  status: string;
  scenario: string;
  source: string;
  assignedPartnerId: string | null;
  score: number;
  confidence: number;
  opportunityGrade: string;
  routeCategory?: string | null;
  recommendedPartnerType?: string | null;
  assessmentSummary?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  propertyName?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string;
  propertyType?: string | null;
  estimatedAnnualValue?: number | null;
  estimatedSolarKwdc?: number | null;
}

interface StatusCounts {
  new?: number;
  in_progress?: number;
  proposal_submitted?: number;
  won?: number;
}

interface ScenarioCount {
  scenario: string;
  count: number;
}

interface PartnerStatsPayload {
  partnerId?: string;
  partnerName?: string;
  totalLeads?: number;
  statusCounts?: StatusCounts;
  valueWonSum?: number;
  leadsByScenario?: ScenarioCount[];
  recentLeads?: Lead[];
  // Alternate shape (spec mentions the API may return a `partnerStats` object).
  partnerStats?: {
    newLeads?: number;
    inProgress?: number;
    proposalsSubmitted?: number;
    won?: number;
    valueWon?: number;
    leadsByScenario?: ScenarioCount[];
    leadActivity?: ActivityPoint[];
  };
}

interface ActivityPoint {
  date: string;
  newLeads?: number;
  inProgress?: number;
  won?: number;
}

interface DerivedStats {
  newLeads: number;
  inProgress: number;
  proposalsSubmitted: number;
  won: number;
  valueWon: number;
  leadsByScenario: ScenarioCount[];
  leadActivity: ActivityPoint[];
  recentLeads: Lead[];
}

// ============================================================
// Constants & helpers
// ============================================================

const COLORS = {
  cyan: "#16c8f3",
  gold: "#f5b642",
  success: "#49d38a",
  amber: "#ffcc68",
  danger: "#ff6b5f",
  purple: "#a78bfa",
  ivory: "#f4efe5",
  muted: "#9fb2c2",
} as const;

const SCENARIO_META: Record<
  string,
  { label: string; Icon: typeof Warehouse; color: string }
> = {
  warehouse: { label: "Warehouse", Icon: Warehouse, color: COLORS.gold },
  commercial: { label: "Commercial", Icon: Building2, color: COLORS.cyan },
  residential: { label: "Residential", Icon: Home, color: COLORS.success },
  multi_unit: { label: "Multi-Unit", Icon: Building, color: COLORS.amber },
};

function scenarioMeta(scenario: string) {
  return (
    SCENARIO_META[scenario] ?? {
      label: scenario.charAt(0).toUpperCase() + scenario.slice(1),
      Icon: Building2,
      color: COLORS.muted,
    }
  );
}

function statusBadgeMeta(status: string): {
  label: string;
  className: string;
} {
  switch (status) {
    case "review_hold":
    case "auto_routed":
    case "routed":
      return {
        label: "New",
        className:
          "bg-dawn-cyan/15 text-dawn-cyan border-dawn-cyan/30",
      };
    case "in_progress":
    case "qualified":
      return {
        label: "In Progress",
        className:
          "bg-dawn-gold/15 text-dawn-gold border-dawn-gold/30",
      };
    case "proposal_submitted":
      return {
        label: "Proposal",
        className: "border-purple-400/30 bg-[#a78bfa]/15 text-[#c4b5fd]",
      };
    case "won":
      return {
        label: "Won",
        className:
          "bg-dawn-success/15 text-dawn-success border-dawn-success/30",
      };
    case "disqualified":
      return {
        label: "Lost",
        className:
          "bg-dawn-danger/15 text-dawn-danger border-dawn-danger/30",
      };
    default:
      return {
        label: status,
        className: "bg-white/10 text-dawn-muted border-white/20",
      };
  }
}

const ALLOWED_GRADES: Grade[] = [
  "A+",
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C",
  "Review Needed",
];

function normalizeGrade(grade: string): Grade {
  return (ALLOWED_GRADES as string[]).includes(grade) ? (grade as Grade) : "Review Needed";
}

function shortDate(s: string): string {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${mm}/${dd}`;
}

function greetingPrefix(d: Date, t: (k: string) => string): string {
  const h = d.getHours();
  if (h < 12) return t("partner.greeting.morning");
  if (h < 18) return t("partner.greeting.afternoon");
  return t("partner.greeting.evening");
}

function propertyInitial(lead: Lead): string {
  const name = lead.propertyName || lead.address || lead.publicId || "P";
  return (name[0] || "P").toUpperCase();
}

function ymd(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `-${String(date.getUTCMonth() + 1).padStart(2, "0")}` +
    `-${String(date.getUTCDate()).padStart(2, "0")}`
  );
}

/**
 * Build a 14-day rolling activity series from a list of leads. Each point has
 * `date`, `newLeads`, `inProgress`, and `won` counts. Leads whose createdAt
 * falls outside the window are folded into the earliest bucket so the chart
 * still reflects total volume even if the data is older.
 */
function buildLeadActivity(leads: Lead[]): ActivityPoint[] {
  const today = new Date();
  const days: ActivityPoint[] = [];
  const indexByDate = new Map<string, number>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const key = ymd(d);
    indexByDate.set(key, days.length);
    days.push({ date: key, newLeads: 0, inProgress: 0, won: 0 });
  }
  const earliestKey = days[0]?.date ?? ymd(today);

  for (const lead of leads) {
    const created = new Date(lead.createdAt);
    const key = ymd(created);
    const idx = indexByDate.get(key) ?? 0;
    const point = days[idx];
    if (!point) continue;
    switch (lead.status) {
      case "review_hold":
      case "auto_routed":
      case "routed":
      case "qualified":
        point.newLeads = (point.newLeads ?? 0) + 1;
        break;
      case "in_progress":
        point.inProgress = (point.inProgress ?? 0) + 1;
        break;
      case "proposal_submitted":
        point.inProgress = (point.inProgress ?? 0) + 1;
        break;
      case "won":
        point.won = (point.won ?? 0) + 1;
        break;
      default:
        break;
    }
    // Fold older leads into the earliest visible bucket so volume is preserved.
    if (key < earliestKey && idx === 0) {
      // already counted in days[0]
    }
  }

  return days;
}

function deriveStats(
  payload: PartnerStatsPayload | null,
  allLeads: Lead[]
): DerivedStats {
  // Prefer explicit partner stats shape, fall back to deriving from allLeads.
  const ps = payload?.partnerStats;
  const sc = payload?.statusCounts;

  const newLeads =
    ps?.newLeads ?? sc?.new ?? allLeads.filter((l) => isStatus(l, "new")).length;
  const inProgress =
    ps?.inProgress ??
    sc?.in_progress ??
    allLeads.filter((l) => isStatus(l, "in_progress")).length;
  const proposalsSubmitted =
    ps?.proposalsSubmitted ??
    sc?.proposal_submitted ??
    allLeads.filter((l) => l.status === "proposal_submitted").length;
  const won =
    ps?.won ??
    sc?.won ??
    allLeads.filter((l) => l.status === "won").length;
  const valueWon =
    ps?.valueWon ??
    payload?.valueWonSum ??
    allLeads
      .filter((l) => l.status === "won")
      .reduce((sum, l) => sum + (l.estimatedAnnualValue ?? 0), 0);

  const leadsByScenario =
    ps?.leadsByScenario ??
    payload?.leadsByScenario ??
    aggregateByScenario(allLeads);

  const leadActivity =
    ps?.leadActivity ?? buildLeadActivity(allLeads);

  const recentLeads = payload?.recentLeads ?? allLeads.slice(0, 8);

  return {
    newLeads,
    inProgress,
    proposalsSubmitted,
    won,
    valueWon,
    leadsByScenario,
    leadActivity,
    recentLeads,
  };
}

function isStatus(l: Lead, bucket: "new" | "in_progress"): boolean {
  if (bucket === "new") {
    return (
      l.status === "review_hold" ||
      l.status === "auto_routed" ||
      l.status === "routed" ||
      l.status === "qualified"
    );
  }
  return l.status === "in_progress" || l.status === "proposal_submitted";
}

function aggregateByScenario(leads: Lead[]): ScenarioCount[] {
  const map: Record<string, number> = {};
  for (const l of leads) {
    map[l.scenario] = (map[l.scenario] ?? 0) + 1;
  }
  return Object.entries(map).map(([scenario, count]) => ({ scenario, count }));
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function leadsToCsv(leads: Lead[]): string {
  const headers = [
    "PublicID",
    "Status",
    "Scenario",
    "Score",
    "Grade",
    "PropertyName",
    "Address",
    "City",
    "State",
    "PostalCode",
    "EstimatedAnnualValue",
    "CreatedAt",
  ];
  const escape = (v: unknown): string => {
    const s = v == null ? "" : String(v);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const rows = leads.map((l) =>
    [
      l.publicId,
      l.status,
      l.scenario,
      l.score,
      l.opportunityGrade,
      l.propertyName ?? "",
      l.address ?? "",
      l.city ?? "",
      l.state ?? "",
      l.postalCode ?? "",
      l.estimatedAnnualValue ?? "",
      new Date(l.createdAt).toISOString(),
    ]
      .map(escape)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

// ============================================================
// Small presentational sub-components
// ============================================================

function KPICard({
  label,
  value,
  delta,
  deltaTone,
  Icon,
  iconColor,
  spark,
  sparkColor,
  loading,
}: {
  label: string;
  value: string;
  delta?: string;
  deltaTone?: "up" | "neutral";
  Icon: typeof Sun;
  iconColor: string;
  spark: { date: string; v: number }[];
  sparkColor: string;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <GlassCard padding="md" className="h-full">
        <div className="flex animate-pulse flex-col gap-3">
          <div className="h-8 w-8 rounded-full bg-white/8" />
          <div className="h-3 w-20 rounded bg-white/8" />
          <div className="h-7 w-16 rounded bg-white/10" />
          <div className="h-10 w-full rounded bg-white/5" />
        </div>
      </GlassCard>
    );
  }

  return (
    <GlassCard padding="md" className="group relative h-full overflow-hidden">
      <div
        className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full opacity-20 blur-2xl transition-opacity group-hover:opacity-35"
        style={{ background: iconColor }}
        aria-hidden
      />
      <div className="flex items-start justify-between gap-3">
        <div
          className="flex size-9 items-center justify-center rounded-full"
          style={{
            background: `${iconColor}1f`,
            border: `1px solid ${iconColor}40`,
          }}
        >
          <Icon
            className="size-4"
            style={{ color: iconColor }}
            aria-hidden
          />
        </div>
        {delta && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium tabular-nums",
              deltaTone === "up"
                ? "bg-dawn-success/15 text-dawn-success"
                : "bg-white/5 text-dawn-muted"
            )}
          >
            <TrendingUp className="size-3" aria-hidden />
            {delta}
          </span>
        )}
      </div>
      <div className="mt-3 text-[11px] font-medium uppercase tracking-wider text-dawn-muted">
        {label}
      </div>
      <div className="mt-1 font-serif text-2xl font-medium text-dawn-ivory tabular-nums">
        {value}
      </div>
      <div className="mt-3 h-8 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={spark} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
            <Line
              type="monotone"
              dataKey="v"
              stroke={sparkColor}
              strokeWidth={1.75}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  );
}

function ChartTooltipContent({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; color?: string }>;
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-md border border-white/15 bg-dawn-night/95 px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-dawn-muted">
        {label}
      </div>
      <div className="flex flex-col gap-1">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center gap-2">
            <span
              className="inline-block size-2 rounded-full"
              style={{ background: p.color }}
              aria-hidden
            />
            <span className="text-dawn-ivory">{p.name}</span>
            <span className="ml-auto font-mono tabular-nums text-dawn-ivory">
              {p.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SkeletonPanel({ height = 240 }: { height?: number }) {
  return (
    <GlassCard padding="md" className="w-full">
      <div className="flex animate-pulse flex-col gap-3">
        <div className="h-4 w-40 rounded bg-white/8" />
        <div className="h-3 w-24 rounded bg-white/5" />
        <div
          className="w-full rounded bg-white/5"
          style={{ height: `${height - 60}px` }}
        />
      </div>
    </GlassCard>
  );
}

function PropertyThumbnail({ lead }: { lead: Lead }) {
  const meta = scenarioMeta(lead.scenario);
  const Icon = meta.Icon;
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex size-9 shrink-0 items-center justify-center rounded-md"
        style={{
          background: `${meta.color}1f`,
          border: `1px solid ${meta.color}33`,
        }}
        aria-hidden
      >
        <Icon className="size-4" style={{ color: meta.color }} />
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-dawn-ivory">
          {lead.propertyName || lead.address || lead.publicId}
        </div>
        <div className="truncate text-xs text-dawn-muted">
          {[lead.address, lead.city, lead.state]
            .filter(Boolean)
            .join(", ") || "—"}
        </div>
      </div>
    </div>
  );
}

function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  Icon = Sparkles,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  Icon?: typeof Sparkles;
}) {
  return (
    <GlassCard padding="lg" className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-full border border-dawn-gold/30 bg-dawn-gold/10">
        <Icon className="size-5 text-dawn-gold" aria-hidden />
      </div>
      <div className="font-serif text-lg text-dawn-ivory">{title}</div>
      <div className="max-w-md text-sm text-dawn-muted">{description}</div>
      {actionLabel && onAction && (
        <DawnButton variant="gold" className="mt-2" onClick={onAction}>
          {actionLabel}
          <ArrowRight className="size-4" aria-hidden />
        </DawnButton>
      )}
    </GlassCard>
  );
}

// ============================================================
// Resources sidebar
// ============================================================

const RESOURCES: {
  titleKey: string;
  descKey: string;
  Icon: typeof BookOpen;
  filename: string;
}[] = [
  {
    titleKey: "partner.resources.leadPacketGuide.title",
    descKey: "partner.resources.leadPacketGuide.desc",
    Icon: BookOpen,
    filename: "lead-packet-guide.txt",
  },
  {
    titleKey: "partner.resources.technicalOverview.title",
    descKey: "partner.resources.technicalOverview.desc",
    Icon: FileBarChart,
    filename: "technical-overview.txt",
  },
  {
    titleKey: "partner.resources.caseStudies.title",
    descKey: "partner.resources.caseStudies.desc",
    Icon: FileSignature,
    filename: "case-studies.txt",
  },
  {
    titleKey: "partner.resources.marketing.title",
    descKey: "partner.resources.marketing.desc",
    Icon: Megaphone,
    filename: "marketing-materials.txt",
  },
  {
    titleKey: "partner.resources.proposals.title",
    descKey: "partner.resources.proposals.desc",
    Icon: FileText,
    filename: "proposal-templates.txt",
  },
];

function ResourcesSidebar({ partnerName }: { partnerName: string }) {
  const { t } = useLocale();
  const handleDownload = (filename: string, title: string) => {
    const content = `DAWNPATH.SOLAR — ${title}\n\nThis is a sample resource file generated for ${partnerName}.\nIn production this would be a polished PDF asset.\n\n— The DawnPath partner team`;
    downloadTextFile(filename, content);
  };

  return (
    <div className="flex flex-col gap-4">
      <GlassCard padding="md">
        <div className="flex items-center gap-2">
          <Award className="size-4 text-dawn-gold" aria-hidden />
          <h3 className="font-serif text-base text-dawn-ivory">
            {t("partner.resources.title")}
          </h3>
        </div>
        <p className="mt-1 text-xs text-dawn-muted">
          {t("partner.resources.subtitle")}
        </p>
        <Separator className="my-3 bg-white/10" />
        <ul className="flex flex-col gap-2">
          {RESOURCES.map(({ titleKey, descKey, Icon, filename }) => {
            const title = t(titleKey);
            const desc = t(descKey);
            return (
            <li key={filename}>
              <button
                type="button"
                onClick={() => handleDownload(filename, title)}
                className="group flex w-full items-start gap-3 rounded-md border border-transparent px-2 py-2 text-left transition-colors hover:border-white/10 hover:bg-white/5"
              >
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-dawn-cyan/10 text-dawn-cyan">
                  <Icon className="size-3.5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-dawn-ivory">
                      {title}
                    </span>
                    <Download
                      className="size-3.5 text-dawn-muted transition-colors group-hover:text-dawn-gold"
                      aria-hidden
                    />
                  </div>
                  <div className="text-[11px] leading-snug text-dawn-muted">
                    {desc}
                  </div>
                </div>
              </button>
            </li>
            );
          })}
        </ul>
      </GlassCard>

      <GlassCard padding="md" glow="gold">
        <div className="flex items-center gap-2">
          <HelpCircle className="size-4 text-dawn-gold" aria-hidden />
          <h3 className="font-serif text-base text-dawn-ivory">
            {t("partner.success.title")}
          </h3>
        </div>
        <p className="mt-2 text-xs text-dawn-muted">
          {t("partner.success.body")}
        </p>
        <DawnButton variant="gold" className="mt-3 w-full" size="sm">
          <Mail className="size-4" aria-hidden />
          {t("partner.success.contact")}
        </DawnButton>
      </GlassCard>

      <GlassCard variant="panel-2" padding="md">
        <div className="flex items-center gap-2">
          <Sun className="size-4 text-dawn-gold" aria-hidden />
          <span className="dawn-eyebrow">{t("partner.everyLead.eyebrow")}</span>
        </div>
        <p className="mt-2 font-serif text-base leading-snug text-dawn-ivory">
          {t("partner.everyLead.title")}
        </p>
        <p className="mt-1 text-xs text-dawn-muted">
          {t("partner.everyLead.body")}
        </p>
        <DawnButton
          variant="ghost-gold"
          size="sm"
          className="mt-3 w-full"
          onClick={() => downloadTextFile("prospect-packet-guide.txt", t("partner.everyLead.download"))}
        >
          <Download className="size-4" aria-hidden />
          {t("partner.everyLead.download")}
        </DawnButton>
      </GlassCard>
    </div>
  );
}

// ============================================================
// Main PartnerView
// ============================================================

const DATE_RANGES = [
  { value: "7", labelKey: "partner.dateRange.7" },
  { value: "30", labelKey: "partner.dateRange.30" },
  { value: "90", labelKey: "partner.dateRange.90" },
  { value: "year", labelKey: "partner.dateRange.year" },
] as const;

const STATUS_FILTERS = [
  { value: "all", labelKey: "partner.statusFilter.all" },
  { value: "new", labelKey: "partner.statusFilter.new" },
  { value: "in_progress", labelKey: "partner.statusFilter.in_progress" },
  { value: "proposal_submitted", labelKey: "partner.statusFilter.proposal_submitted" },
  { value: "won", labelKey: "partner.statusFilter.won" },
] as const;

const PAGE_SIZE = 6;

export function PartnerView({ onNavigate }: PartnerViewProps) {
  const { t, formatCurrency, formatNumber, formatDate } = useLocale();
  const openPacket = useViewStore((s) => s.openPacket);
  const { user } = useAuthStore();

  // Use authenticated partner's ID from the auth store (no more dropdown selector)
  const activePartnerId = user?.partnerId ?? null;

  // State
  const [partners, setPartners] = React.useState<Partner[]>([]);
  const [statsPayload, setStatsPayload] = React.useState<PartnerStatsPayload | null>(null);
  const [allLeads, setAllLeads] = React.useState<Lead[]>([]);
  const [loadingPartners, setLoadingPartners] = React.useState(true);
  const [loadingStats, setLoadingStats] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [seeding, setSeeding] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [dateRange, setDateRange] = React.useState<string>("30");
  const [page, setPage] = React.useState(0);

  // ---- Fetch partners on mount ----
  React.useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setLoadingPartners(true);
      setError(null);
      try {
        const res = await fetch("/api/partners", { cache: "no-store", headers: { Authorization: getAuthHeader() } });
        if (!res.ok) throw new Error(`partners_failed (${res.status})`);
        const json = await res.json();
        const list: Partner[] = Array.isArray(json.partners) ? json.partners : [];
        if (cancelled) return;
        setPartners(list);
        if (list.length > 0) {
          setActivePartnerId((prev) => prev ?? list[0].id);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "unknown_error");
        }
      } finally {
        if (!cancelled) setLoadingPartners(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  // Re-fetch partners after seeding (manual trigger only).
  const refetchPartners = React.useCallback(async () => {
    setLoadingPartners(true);
    setError(null);
    try {
      const res = await fetch("/api/partners", { cache: "no-store", headers: { Authorization: getAuthHeader() } });
      if (!res.ok) throw new Error(`partners_failed (${res.status})`);
      const json = await res.json();
      const list: Partner[] = Array.isArray(json.partners) ? json.partners : [];
      setPartners(list);
      if (list.length > 0) {
        setActivePartnerId(list[0].id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "unknown_error");
    } finally {
      setLoadingPartners(false);
    }
  }, []);

  // ---- Fetch stats + leads when active partner changes ----
  React.useEffect(() => {
    if (!activePartnerId) return;
    let cancelled = false;
    const run = async () => {
      setLoadingStats(true);
      setError(null);
      try {
        const authHeaders: Record<string, string> = {
          Authorization: getAuthHeader(),
        };
        const [statsRes, leadsRes] = await Promise.all([
          fetch(`/api/stats?partnerId=${encodeURIComponent(activePartnerId)}`, {
            cache: "no-store",
            headers: authHeaders,
          }),
          fetch("/api/leads", { cache: "no-store", headers: authHeaders }),
        ]);
        if (!statsRes.ok) throw new Error(`stats_failed (${statsRes.status})`);
        if (!leadsRes.ok) throw new Error(`leads_failed (${leadsRes.status})`);
        const statsJson = (await statsRes.json()) as PartnerStatsPayload;
        const leadsJson = await leadsRes.json();
        const allLeadsList: Lead[] = Array.isArray(leadsJson.leads)
          ? leadsJson.leads
          : [];
        if (cancelled) return;
        setStatsPayload(statsJson);
        // Filter to this partner's assigned leads
        setAllLeads(
          allLeadsList.filter(
            (l) => l.assignedPartnerId === activePartnerId
          )
        );
        setPage(0);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "unknown_error");
        }
      } finally {
        if (!cancelled) setLoadingStats(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [activePartnerId]);

  // ---- Seed demo data ----
  const handleSeed = async () => {
    setSeeding(true);
    setError(null);
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      if (!res.ok) throw new Error(`seed_failed (${res.status})`);
      await res.json();
      // Reset activePartnerId so refetchPartners picks the first partner fresh.
      setActivePartnerId(null);
      await refetchPartners();
    } catch (e) {
      setError(e instanceof Error ? e.message : "unknown_error");
    } finally {
      setSeeding(false);
    }
  };

  // ---- Derived stats ----
  const derived = React.useMemo(
    () => deriveStats(statsPayload, allLeads),
    [statsPayload, allLeads]
  );

  const activePartner = React.useMemo(
    () => partners.find((p) => p.id === activePartnerId) ?? null,
    [partners, activePartnerId]
  );

  // ---- Sparkline data per KPI (14-day rolling) ----
  const sparkNew = React.useMemo(
    () =>
      derived.leadActivity.map((p) => ({
        date: p.date,
        v: p.newLeads ?? 0,
      })),
    [derived.leadActivity]
  );
  const sparkInProgress = React.useMemo(
    () =>
      derived.leadActivity.map((p) => ({
        date: p.date,
        v: p.inProgress ?? 0,
      })),
    [derived.leadActivity]
  );
  const sparkProposals = React.useMemo(
    () =>
      derived.leadActivity.map((p, i) => ({
        date: p.date,
        v: i === derived.leadActivity.length - 1 ? derived.proposalsSubmitted : Math.round((p.inProgress ?? 0) * 0.4),
      })),
    [derived.leadActivity, derived.proposalsSubmitted]
  );
  const sparkWon = React.useMemo(
    () =>
      derived.leadActivity.map((p) => ({
        date: p.date,
        v: p.won ?? 0,
      })),
    [derived.leadActivity]
  );
  const sparkValue = React.useMemo(
    () =>
      derived.leadActivity.map((p, i) => ({
        date: p.date,
        v: i === derived.leadActivity.length - 1 ? derived.valueWon : (p.won ?? 0) * 8000,
      })),
    [derived.leadActivity, derived.valueWon]
  );

  // ---- Filtered + paginated leads for the table ----
  const filteredLeads = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLeads.filter((l) => {
      if (statusFilter !== "all") {
        if (statusFilter === "new") {
          if (!isStatus(l, "new")) return false;
        } else if (statusFilter === "in_progress") {
          if (l.status !== "in_progress" && l.status !== "qualified") return false;
        } else if (l.status !== statusFilter) {
          return false;
        }
      }
      if (!q) return true;
      const hay = [
        l.publicId,
        l.propertyName,
        l.address,
        l.city,
        l.state,
        l.postalCode,
        l.scenario,
        l.opportunityGrade,
        l.contactName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allLeads, search, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pagedLeads = filteredLeads.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE
  );
  const rangeStart = filteredLeads.length === 0 ? 0 : safePage * PAGE_SIZE + 1;
  const rangeEnd = Math.min(filteredLeads.length, safePage * PAGE_SIZE + PAGE_SIZE);

  // ---- Export handler ----
  const handleExport = () => {
    if (allLeads.length === 0) return;
    const csv = leadsToCsv(allLeads);
    const stamp = new Date().toISOString().slice(0, 10);
    const partnerSlug =
      activePartner?.name?.toLowerCase().replace(/[^a-z0-9]+/g, "-") ?? "partner";
    downloadTextFile(`dawnpath-leads-${partnerSlug}-${stamp}.csv`, csv);
  };

  // ---- Render ----

  // 1) Loading partners (initial mount)
  if (loadingPartners) {
    return (
      <div className="dawn-horizon-soft min-h-screen px-4 py-8 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1400px]">
          <div className="mb-6 h-10 w-72 animate-pulse rounded bg-white/8" />
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <KPICard
                key={i}
                label=""
                value=""
                Icon={Sun}
                iconColor={COLORS.gold}
                spark={[]}
                sparkColor={COLORS.gold}
                loading
              />
            ))}
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SkeletonPanel height={240} />
            <SkeletonPanel height={240} />
          </div>
        </div>
      </div>
    );
  }

  // 2) No partners → seed CTA
  if (partners.length === 0) {
    return (
      <div className="dawn-horizon-soft flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg">
          <EmptyState
            title={t("partner.empty.noPartners.title")}
            description={t("partner.empty.noPartners.desc")}
            actionLabel={seeding ? t("partner.seeding") : t("partner.seedCta")}
            onAction={handleSeed}
            Icon={Sparkles}
          />
          {error && (
            <div className="mt-4 rounded-md border border-dawn-danger/30 bg-dawn-danger/10 px-3 py-2 text-xs text-dawn-danger">
              {error}
            </div>
          )}
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => onNavigate("landing")}
              className="text-xs text-dawn-muted underline-offset-4 hover:text-dawn-ivory hover:underline"
            >
              {t("partner.empty.backHome")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const greeting = activePartner
    ? `${greetingPrefix(new Date(), t)}, ${activePartner.name}`
    : t("partner.greeting");

  // Pie chart data
  const pieData = derived.leadsByScenario.map((s) => ({
    name: scenarioMeta(s.scenario).label,
    value: s.count,
    color: scenarioMeta(s.scenario).color,
  }));
  const pieTotal = pieData.reduce((sum, p) => sum + p.value, 0);

  // Activity chart data
  const activityData = derived.leadActivity.map((p) => ({
    date: shortDate(p.date),
    "New Leads": p.newLeads ?? 0,
    "In Progress": p.inProgress ?? 0,
    Won: p.won ?? 0,
  }));

  return (
    <div className="dawn-horizon-soft min-h-screen pb-12">
      <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        {/* ========================================================
            TOP HEADER — greeting + partner selector + date range + export
            ======================================================== */}
        <GlassCard padding="lg" className="mb-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            {/* Left: brand + greeting */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Sun className="size-4 text-dawn-gold" aria-hidden />
                <span className="font-serif text-sm tracking-wide text-dawn-ivory/80">
                  DAWNPATH<span className="text-dawn-gold">.SOLAR</span>
                </span>
                <span className="hidden text-[10px] uppercase tracking-[0.22em] text-dawn-cyan sm:inline">
                  {t("partner.portal")}
                </span>
              </div>
              <div>
                <h1 className="dawn-headline text-2xl text-dawn-ivory sm:text-3xl">
                  {greeting}
                </h1>
                <p className="mt-1 text-sm text-dawn-muted">
                  {t("partner.greeting")}
                </p>
              </div>

              {/* Authenticated partner badge (replaces selector dropdown) */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-dawn-gold/30 bg-dawn-gold/10 px-2.5 py-1 text-xs text-dawn-gold">
                  <UserRound className="size-3" />
                  {activePartner?.name ?? user?.name ?? "Partner"}
                </span>
                {activePartner?.territory && (
                  <span className="hidden text-xs text-dawn-muted sm:inline">
                    · {activePartner.territory}
                  </span>
                )}
                {user?.email && (
                  <span className="hidden text-xs text-dawn-muted sm:inline">
                    · {user.email}
                  </span>
                )}
              </div>
            </div>

            {/* Right: date range + export */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="size-4 text-dawn-muted" aria-hidden />
                <Select value={dateRange} onValueChange={setDateRange}>
                  <SelectTrigger className="h-9 w-[170px] bg-white/5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DATE_RANGES.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {t(r.labelKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <DawnButton variant="gold" size="sm" onClick={handleExport}>
                <Download className="size-4" aria-hidden />
                {t("partner.exportReport")}
              </DawnButton>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-md border border-dawn-danger/30 bg-dawn-danger/10 px-3 py-2 text-xs text-dawn-danger">
              {error}
            </div>
          )}
        </GlassCard>

        {/* ========================================================
            MAIN LAYOUT — left content + right sidebar
            ======================================================== */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* ===== LEFT: KPIs + charts + table ===== */}
          <div className="flex flex-col gap-6">
            {/* ----- KPI ROW ----- */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <KPICard
                label={t("partner.newLeads")}
                value={formatNumber(derived.newLeads)}
                delta={t("partner.kpi.newLeads.delta")}
                deltaTone="up"
                Icon={TrendingUp}
                iconColor={COLORS.cyan}
                spark={sparkNew}
                sparkColor={COLORS.cyan}
                loading={loadingStats}
              />
              <KPICard
                label={t("partner.inProgress")}
                value={formatNumber(derived.inProgress)}
                delta={t("partner.kpi.inProgress.delta")}
                deltaTone="up"
                Icon={Clock}
                iconColor={COLORS.gold}
                spark={sparkInProgress}
                sparkColor={COLORS.gold}
                loading={loadingStats}
              />
              <KPICard
                label={t("partner.proposals")}
                value={formatNumber(derived.proposalsSubmitted)}
                delta={t("partner.kpi.proposals.delta")}
                deltaTone="up"
                Icon={FileText}
                iconColor={COLORS.success}
                spark={sparkProposals}
                sparkColor={COLORS.success}
                loading={loadingStats}
              />
              <KPICard
                label={t("partner.won")}
                value={formatNumber(derived.won)}
                delta={t("partner.kpi.won.delta")}
                deltaTone="up"
                Icon={CheckCircle2}
                iconColor={COLORS.gold}
                spark={sparkWon}
                sparkColor={COLORS.gold}
                loading={loadingStats}
              />
              <KPICard
                label={t("partner.valueWon")}
                value={formatCurrency(derived.valueWon)}
                delta={t("partner.kpi.valueWon.delta")}
                deltaTone="up"
                Icon={DollarSign}
                iconColor={COLORS.success}
                spark={sparkValue}
                sparkColor={COLORS.success}
                loading={loadingStats}
              />
            </div>

            {/* ----- CHARTS ROW ----- */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Lead Activity Overview */}
              <GlassCard padding="md">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-base text-dawn-ivory">
                      {t("partner.chart.leadActivity.title")}
                    </h3>
                    <p className="text-xs text-dawn-muted">
                      {t("partner.chart.leadActivity.subtitle")}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="border-white/15 text-dawn-muted"
                  >
                    {DATE_RANGES.find((r) => r.value === dateRange)?.labelKey ? t(DATE_RANGES.find((r) => r.value === dateRange)!.labelKey) : ""}
                  </Badge>
                </div>
                <div className="mt-4" style={{ height: 240 }}>
                  {loadingStats ? (
                    <div className="h-full w-full animate-pulse rounded bg-white/5" />
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={activityData}
                        margin={{ top: 6, right: 8, bottom: 0, left: -16 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="rgba(255,255,255,0.06)"
                        />
                        <XAxis
                          dataKey="date"
                          stroke={COLORS.muted}
                          tick={{ fontSize: 10, fill: COLORS.muted }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke={COLORS.muted}
                          tick={{ fontSize: 10, fill: COLORS.muted }}
                          tickLine={false}
                          axisLine={false}
                          allowDecimals={false}
                        />
                        <Tooltip
                          content={<ChartTooltipContent />}
                          cursor={{
                            stroke: "rgba(255,255,255,0.15)",
                            strokeWidth: 1,
                          }}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
                          iconType="circle"
                          formatter={(v) => (
                            <span className="text-dawn-ivory">{v}</span>
                          )}
                        />
                        <Line
                          type="monotone"
                          dataKey="New Leads"
                          name={t("partner.chart.newLeads")}
                          stroke={COLORS.cyan}
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 3 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="In Progress"
                          name={t("partner.chart.inProgress")}
                          stroke={COLORS.gold}
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 3 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="Won"
                          name={t("partner.status.won")}
                          stroke={COLORS.success}
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 3 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleExport}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-dawn-cyan transition-colors hover:text-dawn-ivory"
                >
                  {t("partner.chart.viewFullReport")}
                  <ArrowRight className="size-3" aria-hidden />
                </button>
              </GlassCard>

              {/* Leads by Scenario (donut) */}
              <GlassCard padding="md">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-base text-dawn-ivory">
                      {t("partner.chart.leadsByScenario.title")}
                    </h3>
                    <p className="text-xs text-dawn-muted">
                      {t("partner.chart.leadsByScenario.subtitle")}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="border-white/15 text-dawn-muted"
                  >
                    {pieTotal} {t("partner.chart.total")}
                  </Badge>
                </div>
                <div className="relative mt-4" style={{ height: 240 }}>
                  {loadingStats ? (
                    <div className="h-full w-full animate-pulse rounded bg-white/5" />
                  ) : pieData.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-dawn-muted">
                      {t("partner.chart.noScenarioData")}
                    </div>
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={56}
                            outerRadius={88}
                            paddingAngle={2}
                            stroke="rgba(7,24,39,0.6)"
                            strokeWidth={1}
                          >
                            {pieData.map((entry, i) => (
                              <Cell key={i} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip content={<ChartTooltipContent />} />
                          <Legend
                            wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
                            iconType="circle"
                            formatter={(v) => (
                              <span className="text-dawn-ivory">{v}</span>
                            )}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      {/* Center total overlay — sits over the donut hole */}
                      <div
                        className="pointer-events-none absolute left-0 right-0 top-0 flex flex-col items-center justify-center"
                        style={{ height: 180 }}
                      >
                        <span className="font-serif text-3xl text-dawn-ivory tabular-nums">
                          {pieTotal}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-dawn-muted">
                          {t("partner.chart.leads")}
                        </span>
                      </div>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleExport}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-dawn-cyan transition-colors hover:text-dawn-ivory"
                >
                  {t("partner.chart.viewFullReport")}
                  <ArrowRight className="size-3" aria-hidden />
                </button>
              </GlassCard>
            </div>

            {/* ----- MY LEADS TABLE ----- */}
            <GlassCard padding="md">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-serif text-base text-dawn-ivory">
                    {t("partner.myLeads")}
                  </h3>
                  <p className="text-xs text-dawn-muted">
                    {t("partner.table.leadCount")
                      .replace("{shown}", String(filteredLeads.length))
                      .replace("{total}", String(allLeads.length))}
                    {activePartner ? ` · ${activePartner.name}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-1 self-start text-xs font-medium text-dawn-cyan transition-colors hover:text-dawn-ivory sm:self-auto"
                >
                  {t("partner.table.viewAll")}
                  <ArrowRight className="size-3" aria-hidden />
                </button>
              </div>

              {/* Search + status filter */}
              <div className="mb-4 flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dawn-muted"
                    aria-hidden
                  />
                  <Input
                    type="search"
                    placeholder={t("partner.table.searchPlaceholder")}
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(0);
                    }}
                    className="h-9 bg-white/5 pl-9 text-dawn-ivory placeholder:text-dawn-muted"
                  />
                </div>
                <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
                  <SelectTrigger className="h-9 w-full bg-white/5 sm:w-[180px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_FILTERS.map((f) => (
                      <SelectItem key={f.value} value={f.value}>
                        {t(f.labelKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Table or empty states */}
              {loadingStats ? (
                <div className="flex flex-col gap-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-12 w-full animate-pulse rounded bg-white/5"
                    />
                  ))}
                </div>
              ) : allLeads.length === 0 ? (
                <EmptyState
                  title={t("partner.empty.noLeads.title")}
                  description={t("partner.empty.noLeads.desc")}
                  actionLabel={t("partner.empty.browse")}
                  onAction={() => onNavigate("discover")}
                  Icon={Sun}
                />
              ) : filteredLeads.length === 0 ? (
                <EmptyState
                  title={t("partner.empty.noMatches.title")}
                  description={t("partner.empty.noMatches.desc")}
                  Icon={Search}
                />
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-white/10 hover:bg-transparent">
                          <TableHead className="text-[10px] uppercase tracking-wider text-dawn-muted">
                            {t("partner.table.property")}
                          </TableHead>
                          <TableHead className="text-[10px] uppercase tracking-wider text-dawn-muted">
                            {t("partner.table.scenario")}
                          </TableHead>
                          <TableHead className="text-[10px] uppercase tracking-wider text-dawn-muted">
                            {t("partner.table.score")}
                          </TableHead>
                          <TableHead className="text-[10px] uppercase tracking-wider text-dawn-muted">
                            {t("partner.table.status")}
                          </TableHead>
                          <TableHead className="text-[10px] uppercase tracking-wider text-dawn-muted">
                            {t("partner.table.received")}
                          </TableHead>
                          <TableHead className="text-right text-[10px] uppercase tracking-wider text-dawn-muted">
                            {t("partner.table.actions")}
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pagedLeads.map((lead) => {
                          const meta = scenarioMeta(lead.scenario);
                          const SIcon = meta.Icon;
                          const sb = statusBadgeMeta(lead.status);
                          return (
                            <TableRow
                              key={lead.id}
                              className="cursor-pointer border-white/8 transition-colors hover:bg-white/5"
                              onClick={() => openPacket(lead.id, "owner")}
                            >
                              <TableCell className="py-3">
                                <PropertyThumbnail lead={lead} />
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <SIcon
                                    className="size-3.5"
                                    style={{ color: meta.color }}
                                    aria-hidden
                                  />
                                  <span className="text-sm text-dawn-ivory">
                                    {meta.label}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell>
                                <GradeBadge
                                  grade={normalizeGrade(lead.opportunityGrade)}
                                  score={lead.score}
                                  size="sm"
                                />
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className={cn("text-[10px]", sb.className)}
                                >
                                  {sb.label}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs text-dawn-muted">
                                {formatDate(lead.createdAt)}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    aria-label={t("partner.table.property")}
                                    className="rounded-md p-1.5 text-dawn-muted transition-colors hover:bg-white/10 hover:text-dawn-cyan"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openPacket(lead.id, "owner");
                                    }}
                                  >
                                    <Eye className="size-4" aria-hidden />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={t("packet.variant.partner")}
                                    className="rounded-md p-1.5 text-dawn-muted transition-colors hover:bg-white/10 hover:text-dawn-gold"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openPacket(lead.id, "partner");
                                    }}
                                  >
                                    <Download className="size-4" aria-hidden />
                                  </button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Pagination */}
                  <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
                    <div className="text-xs text-dawn-muted">
                      {t("partner.table.pagination.showing")
                        .replace("{start}", String(rangeStart))
                        .replace("{end}", String(rangeEnd))
                        .replace("{total}", String(filteredLeads.length))}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={safePage === 0}
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                        className="rounded-md border border-white/10 p-1.5 text-dawn-muted transition-colors hover:bg-white/5 hover:text-dawn-ivory disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={t("admin.leads.prev")}
                      >
                        <ChevronLeft className="size-4" aria-hidden />
                      </button>
                      {Array.from({ length: pageCount }).map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setPage(i)}
                          className={cn(
                            "min-w-[28px] rounded-md border px-2 py-1 text-xs font-mono transition-colors",
                            i === safePage
                              ? "border-dawn-gold/40 bg-dawn-gold/15 text-dawn-gold"
                              : "border-white/10 text-dawn-muted hover:bg-white/5 hover:text-dawn-ivory"
                          )}
                        >
                          {i + 1}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={safePage >= pageCount - 1}
                        onClick={() =>
                          setPage((p) => Math.min(pageCount - 1, p + 1))
                        }
                        className="rounded-md border border-white/10 p-1.5 text-dawn-muted transition-colors hover:bg-white/5 hover:text-dawn-ivory disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label={t("admin.leads.next")}
                      >
                        <ChevronRight className="size-4" aria-hidden />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </GlassCard>
          </div>

          {/* ===== RIGHT: Resources sidebar ===== */}
          <aside className="flex flex-col gap-4">
            <ResourcesSidebar
              partnerName={activePartner?.name ?? "Partner"}
            />
          </aside>
        </div>
      </div>
    </div>
  );
}

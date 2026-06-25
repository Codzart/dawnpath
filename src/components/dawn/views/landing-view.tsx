"use client";

/**
 * DAWNPATH.SOLAR — Landing view
 *
 * Premium pre-dawn intelligence landing experience. Mirrors the reference
 * image structure: hero with dawn glow + data overlays, authority strip,
 * scenario selector, trust/intelligence strip, how-the-path-is-found,
 * and final conversion card.
 */

import * as React from "react";
import {
  ArrowRight,
  ShieldCheck,
  Building2,
  Warehouse,
  Home,
  Building,
  Layers,
  Radar,
  Brain,
  Network,
  Target,
  BarChart3,
  Route,
  Lock,
  Sparkles,
  Sun,
  Globe2,
} from "lucide-react";

import { GlassCard } from "@/components/dawn/glass-card";
import { DawnButton } from "@/components/dawn/dawn-button";
import { useLocale } from "@/components/dawn/locale-provider";
import { cn } from "@/lib/utils";
import { DISCLAIMER_SHORT_EN } from "@/lib/en-only";

export interface LandingViewProps {
  onNavigate: (view: "discover" | "admin" | "partner") => void;
  onPickScenario: (scenario: string) => void;
}

const SCENARIOS = [
  {
    key: "warehouse",
    icon: Warehouse,
    titleKey: "scenario.warehouse",
    descKey: "scenario.warehouse.desc",
    accent: "gold" as const,
    metric: "1.87 MW DC",
    metricLabelKey: "landing.scenarios.metric.warehouse",
  },
  {
    key: "commercial",
    icon: Building2,
    titleKey: "scenario.commercial",
    descKey: "scenario.commercial.desc",
    accent: "cyan" as const,
    metric: "412k kWh/yr",
    metricLabelKey: "landing.scenarios.metric.commercial",
  },
  {
    key: "residential",
    icon: Home,
    titleKey: "scenario.residential",
    descKey: "scenario.residential.desc",
    accent: "gold" as const,
    metric: "9 / 10",
    metricLabelKey: "landing.scenarios.metric.residential",
  },
  {
    key: "multi_unit",
    icon: Building,
    titleKey: "scenario.multi_unit",
    descKey: "scenario.multi_unit.desc",
    accent: "cyan" as const,
    metric: "Multi-roof",
    metricLabelKey: "landing.scenarios.metric.multi_unit",
  },
];

const AUTHORITY = [
  { icon: Target, key: "authority.review" },
  { icon: Layers, key: "authority.scenarios" },
  { icon: Radar, key: "authority.scan" },
  { icon: Network, key: "authority.routing" },
];

const INTEL = [
  { icon: Layers, stat: "250+", key: "intel.layers" },
  { icon: Globe2, stat: "98%", key: "intel.coverage" },
  { icon: Brain, stat: "AI", key: "intel.scoring" },
  { icon: Network, stat: "National", key: "intel.network" },
];

const PROCESS = [
  { n: "01", icon: Target, titleKey: "process.locate", descKey: "process.locate.desc" },
  { n: "02", icon: Radar, titleKey: "process.analyze", descKey: "process.analyze.desc" },
  { n: "03", icon: BarChart3, titleKey: "process.score", descKey: "process.score.desc" },
  { n: "04", icon: Route, titleKey: "process.route", descKey: "process.route.desc" },
];

export function LandingView({ onNavigate, onPickScenario }: LandingViewProps) {
  const { t, formatNumber, formatCurrency, formatArea } = useLocale();

  const handleScenario = (key: string) => {
    onPickScenario(key);
    onNavigate("discover");
  };

  return (
    <div className="flex flex-col">
      {/* ===================== HERO ===================== */}
      <section className="relative overflow-hidden">
        {/* Cinematic pre-dawn hero photograph */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url(/hero/hero-dawn.jpg)" }}
          aria-hidden
        />
        {/* Dark gradient overlay for text readability — top darker, horizon glow preserved */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(4,16,24,0.86) 0%, rgba(4,16,24,0.55) 38%, rgba(4,16,24,0.72) 100%), linear-gradient(90deg, rgba(4,16,24,0.78) 0%, rgba(4,16,24,0.18) 55%, transparent 100%)",
          }}
          aria-hidden
        />
        {/* Subtle dawn glow accent upper-right */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 50% at 82% 18%, rgba(245,182,66,0.18) 0%, transparent 70%)",
          }}
          aria-hidden
        />

        {/* Content */}
        <div className="relative mx-auto w-full max-w-7xl px-4 pb-24 pt-16 sm:px-6 sm:pt-24 lg:px-8 lg:pb-32 lg:pt-32">
          <div className="max-w-3xl">
            <div className="dawn-eyebrow mb-5 flex items-center gap-2 dawn-rise">
              <Sparkles className="size-3.5 text-dawn-gold" />
              <span>{t("brand.tagline")}</span>
            </div>

            <h1
              className="dawn-headline text-balance text-4xl text-dawn-ivory sm:text-5xl lg:text-6xl dawn-rise"
              style={{ animationDelay: "0.08s" }}
            >
              {t("hero.headline")}
            </h1>

            <p
              className="mt-6 max-w-2xl text-balance text-base text-dawn-muted sm:text-lg dawn-rise"
              style={{ animationDelay: "0.16s" }}
            >
              {t("hero.subtext")}
            </p>

            <div
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center dawn-rise"
              style={{ animationDelay: "0.24s" }}
            >
              <DawnButton
                variant="gold"
                size="lg"
                onClick={() => onNavigate("discover")}
                className="group"
              >
                <Sun className="size-4" />
                {t("nav.findPath")}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </DawnButton>
              <DawnButton
                variant="ghost-gold"
                size="lg"
                onClick={() => {
                  const el = document.getElementById("scenarios");
                  el?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                {t("hero.cta.secondary")}
                <ArrowRight className="size-4" />
              </DawnButton>
            </div>

            <div
              className="mt-6 flex items-center gap-2 text-xs text-dawn-muted dawn-rise"
              style={{ animationDelay: "0.32s" }}
            >
              <ShieldCheck className="size-4 text-dawn-success" />
              <span>{t("hero.trust")}</span>
            </div>
          </div>

          {/* Floating data overlays */}
          <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:absolute lg:bottom-24 lg:right-8 lg:mt-0 lg:max-w-md lg:grid-cols-2">
            <DataOverlay
              label={t("landing.hero.overlay.roofArea")}
              value={formatArea(128560)}
              icon={<Layers className="size-3.5" />}
              accent="cyan"
            />
            <DataOverlay
              label={t("landing.hero.overlay.solarPotential")}
              value="1.87 MW DC"
              icon={<Sun className="size-3.5" />}
              accent="gold"
            />
            <DataOverlay
              label={t("landing.hero.overlay.annualValue")}
              value={formatCurrency(482000)}
              icon={<BarChart3 className="size-3.5" />}
              accent="gold"
            />
            <DataOverlay
              label={t("landing.hero.overlay.carbonOffset")}
              value={`${formatNumber(1246)} TONS`}
              icon={<Globe2 className="size-3.5" />}
              accent="cyan"
            />
          </div>
        </div>
      </section>

      {/* ===================== AUTHORITY STRIP ===================== */}
      <section className="border-y border-dawn-border bg-dawn-night/60">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-2 divide-x divide-dawn-border/50 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
          {AUTHORITY.map(({ icon: Icon, key }) => (
            <div
              key={key}
              className="flex items-center gap-3 px-3 py-5 sm:px-6"
            >
              <Icon className="size-5 shrink-0 text-dawn-gold" />
              <span className="text-xs font-medium text-dawn-ivory sm:text-sm">
                {t(key)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ===================== SCENARIO SELECTOR ===================== */}
      <section id="scenarios" className="relative scroll-mt-20 py-20 lg:py-28">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow={t("landing.scenarios.eyebrow")}
            title={t("landing.scenarios.title")}
            subtitle={t("landing.scenarios.subtitle")}
          />

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SCENARIOS.map(({ icon: Icon, titleKey, descKey, accent, metric, metricLabelKey }, i) => (
              <button
                key={titleKey}
                type="button"
                onClick={() => handleScenario(SCENARIOS[i].key)}
                className="group text-left"
              >
                <GlassCard
                  variant="panel"
                  padding="none"
                  glow={accent}
                  className="h-full overflow-hidden transition-transform duration-300 group-hover:-translate-y-1"
                >
                  <div className="relative h-32 overflow-hidden border-b border-dawn-border bg-dawn-void">
                    <div className="absolute inset-0 dawn-grid-bg opacity-50" />
                    <ScenarioArtwork scenario={SCENARIOS[i].key} />
                    <div className="absolute right-3 top-3 rounded-md dawn-glass-2 px-2 py-1 text-[10px] font-mono text-dawn-cyan">
                      {metric}
                    </div>
                  </div>
                  <div className="p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <Icon
                        className={cn(
                          "size-5",
                          accent === "gold" ? "text-dawn-gold" : "text-dawn-cyan"
                        )}
                      />
                      <span className="dawn-eyebrow text-[10px]">{t(metricLabelKey)}</span>
                    </div>
                    <h3 className="dawn-headline text-lg text-dawn-ivory">
                      {t(titleKey)}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-dawn-muted">
                      {t(descKey)}
                    </p>
                    <div className="mt-4 flex items-center gap-1.5 text-xs font-medium text-dawn-gold opacity-0 transition-opacity group-hover:opacity-100">
                      {t("landing.scenarios.findPath")}
                      <ArrowRight className="size-3.5" />
                    </div>
                  </div>
                </GlassCard>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ===================== TRUST / INTELLIGENCE STRIP ===================== */}
      <section className="border-y border-dawn-border bg-dawn-night/60 py-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 sm:gap-8">
            {INTEL.map(({ icon: Icon, stat, key }) => (
              <div key={key} className="flex flex-col items-center text-center sm:items-start sm:text-left">
                <Icon className="size-6 text-dawn-gold" />
                <div className="mt-3 dawn-headline text-3xl text-dawn-ivory sm:text-4xl">
                  {stat}
                </div>
                <div className="mt-1 text-xs text-dawn-muted sm:text-sm">
                  {t(key)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================== HOW THE PATH IS FOUND ===================== */}
      <section className="relative overflow-hidden py-20 lg:py-28">
        <div className="absolute inset-0 dawn-horizon-soft" aria-hidden />
        <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow={t("process.title")}
            title={t("landing.process.flow")}
            subtitle={t("landing.process.subtitle")}
          />

          <div className="mt-14 grid gap-4 md:grid-cols-4">
            {PROCESS.map(({ n, icon: Icon, titleKey, descKey }, i) => (
              <div key={n} className="relative">
                {i < PROCESS.length - 1 && (
                  <div className="absolute left-[calc(50%+2rem)] top-12 hidden h-px w-[calc(100%-4rem)] bg-gradient-to-r from-dawn-gold/40 to-transparent md:block" />
                )}
                <GlassCard variant="panel" className="h-full text-center">
                  <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full border border-dawn-gold/30 bg-dawn-gold/5">
                    <Icon className="size-5 text-dawn-gold" />
                  </div>
                  <div className="dawn-eyebrow mb-2">{n}</div>
                  <h3 className="dawn-headline text-lg text-dawn-ivory">
                    {t(titleKey)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-dawn-muted">
                    {t(descKey)}
                  </p>
                </GlassCard>
              </div>
            ))}
          </div>

          {/* Sample scoring visualization */}
          <GlassCard variant="panel-2" className="mt-12">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex-1">
                <div className="dawn-eyebrow mb-2">{t("landing.sample.eyebrow")}</div>
                <h3 className="dawn-headline text-xl text-dawn-ivory">
                  Innovatech Logistics — Austin, TX
                </h3>
                <p className="mt-1 text-sm text-dawn-muted">
                  {t("landing.sample.scoreSummary")}
                </p>
              </div>
              <div className="grid w-full max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
                <ScoreRow label={t("landing.sample.scoreLabel.surface")} value={23} max={25} color="gold" />
                <ScoreRow label={t("landing.sample.scoreLabel.commercialValue")} value={21} max={25} color="gold" />
                <ScoreRow label={t("landing.sample.scoreLabel.constructability")} value={18} max={20} color="cyan" />
                <ScoreRow label={t("landing.sample.scoreLabel.buyerFit")} value={17} max={20} color="cyan" />
                <ScoreRow label={t("landing.sample.scoreLabel.confidence")} value={8} max={10} color="gold" />
                <div className="flex items-center justify-between rounded-md border border-dawn-gold/30 bg-dawn-gold/5 px-3 py-2">
                  <span className="text-xs font-medium text-dawn-muted">{t("landing.sample.scoreLabel.total")}</span>
                  <span className="font-mono text-sm font-semibold text-dawn-gold">87 / 100</span>
                </div>
              </div>
            </div>
          </GlassCard>
        </div>
      </section>

      {/* ===================== FINAL CONVERSION CARD ===================== */}
      <section className="relative overflow-hidden py-20 lg:py-28">
        <div className="absolute inset-0 dawn-horizon" aria-hidden />
        <div className="relative mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8">
          <GlassCard variant="panel" glow="gold" padding="lg" className="text-center">
            <div className="dawn-eyebrow mb-4 flex items-center justify-center gap-2">
              <Sparkles className="size-3.5 text-dawn-gold" />
              {t("convert.eyebrow")}
            </div>
            <h2 className="dawn-headline text-balance text-3xl text-dawn-ivory sm:text-4xl">
              {t("convert.title")}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm text-dawn-muted sm:text-base">
              {t("hero.subtext")}
            </p>

            <div className="mx-auto mt-8 flex max-w-md flex-col gap-3">
              <DawnButton
                variant="gold"
                size="lg"
                onClick={() => onNavigate("discover")}
                className="group w-full"
              >
                <Sun className="size-4" />
                {t("convert.cta")}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </DawnButton>
              <div className="flex items-center justify-center gap-2 text-xs text-dawn-muted">
                <Lock className="size-3.5 text-dawn-cyan" />
                {t("convert.privacy")}
              </div>
            </div>

            <div className="mt-10 grid grid-cols-3 divide-x divide-dawn-border/60">
              <MiniStat label="48 hr" sub={t("landing.ministat.review.sub")} />
              <MiniStat label="$0" sub={t("landing.ministat.scan.sub")} />
              <MiniStat label="98%" sub={t("landing.ministat.coverage.sub")} />
            </div>
          </GlassCard>

          <p className="mx-auto mt-8 max-w-2xl text-center text-xs leading-relaxed text-dawn-muted">
            {DISCLAIMER_SHORT_EN}
          </p>
        </div>
      </section>
    </div>
  );
}

// --- Sub-components ---

function DataOverlay({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  accent: "gold" | "cyan";
}) {
  return (
    <div
      className={cn(
        "dawn-glass-2 rounded-lg border px-3 py-2.5 backdrop-blur-md transition-transform hover:-translate-y-0.5",
        accent === "gold" ? "border-dawn-gold/30" : "border-dawn-cyan/30"
      )}
    >
      <div className="flex items-center gap-1.5">
        <span className={accent === "gold" ? "text-dawn-gold" : "text-dawn-cyan"}>
          {icon}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-dawn-muted">
          {label}
        </span>
      </div>
      <div
        className={cn(
          "mt-1 font-mono text-sm font-semibold tabular-nums sm:text-base",
          accent === "gold" ? "text-dawn-gold" : "text-dawn-cyan"
        )}
      >
        {value}
      </div>
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="max-w-3xl">
      <div className="dawn-eyebrow mb-3">{eyebrow}</div>
      <h2 className="dawn-headline text-balance text-3xl text-dawn-ivory sm:text-4xl lg:text-5xl">
        {title}
      </h2>
      <p className="mt-4 text-balance text-sm text-dawn-muted sm:text-base">
        {subtitle}
      </p>
    </div>
  );
}

function ScenarioArtwork({ scenario }: { scenario: string }) {
  if (scenario === "warehouse") {
    return (
      <svg viewBox="0 0 200 128" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
        <rect x="20" y="60" width="160" height="50" fill="#0a2030" />
        <polygon points="20,60 180,60 170,48 30,48" fill="#0e2f44" />
        <rect x="30" y="68" width="140" height="6" fill="#16c8f3" opacity="0.4" />
        <g stroke="#16c8f3" strokeWidth="1" fill="none" opacity="0.7">
          <rect x="30" y="80" width="40" height="24" />
          <rect x="78" y="80" width="40" height="24" />
          <rect x="126" y="80" width="40" height="24" />
        </g>
        <path d="M0 110 C 60 100, 90 92, 110 78 S 170 60, 200 52" stroke="#f5b642" strokeWidth="1.6" fill="none" />
      </svg>
    );
  }
  if (scenario === "commercial") {
    return (
      <svg viewBox="0 0 200 128" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
        <rect x="60" y="30" width="80" height="80" fill="#0a2030" />
        <rect x="60" y="30" width="80" height="80" fill="none" stroke="#16c8f3" strokeWidth="1" opacity="0.5" />
        <g fill="#16c8f3" opacity="0.25">
          {Array.from({ length: 4 }).map((_, r) =>
            Array.from({ length: 4 }).map((_, c) => (
              <rect key={`${r}-${c}`} x={68 + c * 17} y={38 + r * 17} width="11" height="11" />
            ))
          )}
        </g>
        <rect x="60" y="30" width="80" height="20" fill="#f5b642" opacity="0.15" />
        <path d="M0 110 C 50 95, 90 80, 120 60 S 180 35, 200 25" stroke="#f5b642" strokeWidth="1.6" fill="none" />
      </svg>
    );
  }
  if (scenario === "residential") {
    return (
      <svg viewBox="0 0 200 128" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
        <polygon points="40,70 100,30 160,70 160,110 40,110" fill="#0a2030" />
        <polygon points="40,70 100,30 160,70" fill="#0e2f44" stroke="#16c8f3" strokeWidth="1" opacity="0.5" />
        <rect x="92" y="80" width="16" height="30" fill="#041018" />
        <g stroke="#f5b642" strokeWidth="0.8" fill="#f5b642" opacity="0.45">
          <polygon points="60,68 100,38 110,42 70,72" />
          <polygon points="110,42 140,68 130,72 100,42" />
        </g>
        <path d="M0 115 C 40 110, 80 100, 100 80 S 160 50, 200 38" stroke="#f5b642" strokeWidth="1.6" fill="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 128" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
      <rect x="20" y="50" width="50" height="60" fill="#0a2030" />
      <rect x="78" y="40" width="50" height="70" fill="#0a2030" />
      <rect x="136" y="55" width="44" height="55" fill="#0a2030" />
      <g fill="#16c8f3" opacity="0.25">
        {Array.from({ length: 3 }).map((_, r) =>
          Array.from({ length: 3 }).map((_, c) => (
            <rect key={`a-${r}-${c}`} x={26 + c * 14} y={56 + r * 16} width="8" height="10" />
          ))
        )}
        {Array.from({ length: 3 }).map((_, r) =>
          Array.from({ length: 3 }).map((_, c) => (
            <rect key={`b-${r}-${c}`} x={84 + c * 14} y={46 + r * 18} width="8" height="10" />
          ))
        )}
      </g>
      <g stroke="#f5b642" strokeWidth="0.9" fill="none" opacity="0.7">
        <rect x="22" y="52" width="46" height="6" />
        <rect x="80" y="42" width="46" height="6" />
      </g>
      <path d="M0 118 C 50 105, 80 95, 100 80 S 170 50, 200 42" stroke="#f5b642" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

function ScoreRow({
  label,
  value,
  max,
  color,
}: {
  label: string;
  value: number;
  max: number;
  color: "gold" | "cyan";
}) {
  const pct = Math.round((value / max) * 100);
  return (
    <div className="rounded-md border border-dawn-border bg-dawn-night/40 px-3 py-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-dawn-muted">{label}</span>
        <span className="font-mono text-dawn-ivory">
          {value}/{max}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-dawn-void">
        <div
          className={cn(
            "h-full rounded-full",
            color === "gold" ? "bg-dawn-gold" : "bg-dawn-cyan"
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function MiniStat({ label, sub }: { label: string; sub: string }) {
  return (
    <div className="px-4 py-3">
      <div className="dawn-headline text-2xl text-dawn-gold sm:text-3xl">{label}</div>
      <div className="mt-1 text-xs text-dawn-muted">{sub}</div>
    </div>
  );
}

# Task ID 5 — Admin Route Control Center view

Agent: general-purpose
File: `src/components/dawn/views/admin-view.tsx`

## Summary
Built the internal Route Control Center (`AdminView`) — a single client-side
component mirroring the "Route Control Center" reference image. Lint + TS
clean. No new packages.

## Infrastructure reused
- `GlassCard`, `DawnButton`, `GradeBadge`, `useLocale` (`t`, `formatCurrency`,
  `formatNumber`, `formatDate`), `useViewStore` (`openPacket`).
- shadcn: `Table`, `Badge`, `Tabs`, `Select`, `Input`, `Switch`, `Button`,
  `Separator`, `Dialog`, `DropdownMenu`.
- `recharts`: `LineChart`, `BarChart`, `PieChart`, `Cell`, `XAxis`, `YAxis`,
  `CartesianGrid`, `Tooltip`, `ResponsiveContainer`, `Legend`.
- `lucide-react`: `TrendingUp`, `Clock`, `Route`, `Users`, `Download`,
  `Filter`, `Brain`, `Activity`, `AlertTriangle`, `CheckCircle2`, `ArrowRight`,
  `Eye`, `Settings2`, `Zap`, `ShieldCheck`, `CircleDot`.

## API usage
- `GET /api/stats`, `GET /api/leads`, `GET /api/partners` fetched in parallel
  on mount with `cache: "no-store"`.
- `POST /api/seed` invoked from the empty-state CTA and the header button
  (only shown when `totalLeads === 0`).
- `POST /api/leads/[id]/route-action` for `approve_route`, `assign_partner`,
  `review_hold`, `qualified`, `disqualified`.
- `PATCH /api/partners/[id]` for `active`, `autoRouteEnabled`,
  `autoRouteIfAbove` (debounced 600ms on the threshold Input).
- After every route-action or partner PATCH: re-fetch stats + leads (or
  partners for PATCH).

## Layout (matches spec)
1. Header strip: eyebrow + `t('admin.title')` + `t('admin.tagline')`; right
   cluster = date-range `Select` (default "Last 30 days") + "Export CSV"
   `DawnButton variant="ghost-gold"` (fetches `/api/leads`, builds CSV client
   side, downloads via temporary `<a>` Blob) + conditional "Seed demo data"
   button.
2. KPI strip (4 GlassCards, `1 / sm:2 / xl:4`): Total Leads (cyan
   `TrendingUp`), Review Hold (amber `Clock`), Auto-Routed (gold `Route`),
   Active Partners (success `Users`). Each shows icon in tinted circle, big
   mono number, delta subtext, and a 30px recharts `LineChart` sparkline.
3. Charts row (3 panels, stack on mobile): Leads Over Time (`LineChart`,
   220px, two lines — count cyan, autoRouted gold); Leads by Scenario donut
   (`PieChart`, color-coded per scenario, absolute-positioned total in
   center); Source Breakdown horizontal `BarChart` (vertical layout, per-cell
   colors, percentage legend below).
4. AI Scoring & Routing row (3 panels): Scoring Configuration (read-only
   Review Hold label, 85-pt threshold, AI+Static Hybrid badge, "Static
   Deterministic v1" engine with green pulsing LiveDot, High confidence
   badge); AI Score Overview (140px SVG `ScoreRing` with avgScore/100 + gold
   stroke + "Confidence High / Coverage 98% / AI Influence 72% / Trend +6"
   stat tiles); Score Distribution (`BarChart` with 4 color-coded buckets
   90-100 gold / 70-89 cyan / 50-69 amber / below-50 danger, plus a 2-col
   stat list with count + percentage).
5. Queues/Controls row (4 GlassCards): Review Hold Queue (count + oldest-in-
   queue date + High/Medium/Low priority breakdown + "View Review Hold →"
   that sets the table status filter); Routing Controls (4 demo Switches +
   "Demo toggles" amber badge + "Manage Routing Rules →" link); Auto-Routed
   Overview (count + Today/Week/Month tiles + "View Auto-Routed →");
   Partner Network (active count + per-type percentage breakdown with
   friendly labels + "View All Partners →").
6. Partners management bar with a `DawnButton variant="glass"` "Manage
   Partners" that opens a `Dialog` containing the full partner `Table`
   (Name, Type, Territory, Active Switch, Auto-Route Switch, Threshold
   Input 0-100, Accepted Scenarios badges, Lead count). Switches PATCH
   immediately; threshold Input is debounced 600ms.
7. Recent Leads table (`t('admin.recentLeads')` + "View All Leads →"):
   - Status preset `Tabs` (All / Review Hold / Auto-Routed / In Pipeline /
     Won) synced with the status `Select`.
   - Filters row: status `Select`, scenario `Select`, search `Input`.
   - Columns: ID (mono cyan publicId), Submitted (formatDate), Scenario
     badge, Source badge, Status badge (color-coded per spec), Score (mini
     `GradeBadge size="sm"`), Potential (formatCurrency if
     estimatedAnnualValue), Assigned Partner (name or "—"), Actions.
   - Actions per row: View eye (opens partner packet via
     `openPacket(lead.id,'partner')`); "Approve Route" button (only when
     `status === 'review_hold'`) opens `ApproveRouteDialog` with partner
     `Select` filtered to active partners accepting the lead's scenario;
     "More" dropdown (Mark Qualified / Hold for Review / Disqualify).
   - Row click opens partner packet (Actions cell calls `stopPropagation`).
   - Pagination footer: "Showing X to Y of Z leads" + Prev/Next + page
     counter (PAGE_SIZE = 8).

## Data flow & state
- `useState`: `stats`, `leads`, `partners`, `loading`, `error`, `dateRange`,
  `statusFilter`, `scenarioFilter`, `search`, `page`, `managePartnersOpen`,
  `approveLead`, `approveBusy`, `actionLoadingId`, `partnerPatchId`,
  `seeding`, `exporting`, `routingToggles`.
- `useEffect` (mount): `loadAll()` = `Promise.all([loadStats, loadLeads,
  loadPartners])`.
- `useEffect` (filter change): reset page to 1.
- `loadStats / loadLeads / loadPartners` are `useCallback`-memoised so they
  can be reused as deps for the action handlers.
- `runRouteAction` sets `actionLoadingId` to disable row actions while
  in-flight, then re-fetches stats + leads.
- `patchPartner` sets `partnerPatchId` to disable the row while PATCH is in
  flight, then re-fetches partners.
- `handleExportCsv` re-fetches `/api/leads` (so the export reflects current
  DB state regardless of table filters) and triggers a CSV download.
- `handleSeed` calls `POST /api/seed` then `loadAll()`.

## Helpers
- `BRAND` palette constants (gold/cyan/success/amber/danger/purple/muted).
- `STATUS_META` and `statusMeta()` map statuses to label/text/bg/dot colors
  per spec.
- `SCENARIO_COLORS`, `SCENARIO_LABEL`, `SOURCE_COLORS`,
  `PARTNER_TYPE_LABELS` for color + label resolution.
- `gradeFromString()` narrows a `string` to the `Grade` union with fallback
  to "Review Needed".
- `leadsToCsv()` (RFC-4180 escape) + `downloadCsv()` (Blob + temp `<a>` +
  revoke URL after 1.5s).
- `ChartTooltip` — recharts custom tooltip with dark `rgba(7,24,39,0.95)`
  background, ivory text, color dots, tabular-nums.
- `Sparkline` — 30px recharts `LineChart` for KPI cards.
- `ScoreRing` — 140px SVG ring with stroke-dasharray progress, gold stroke,
  glow filter, and centered `value / max` + label.
- `SkeletonCard` — pulsing GlassCard placeholder shown while loading.
- `LiveDot` — small pulsing colored dot for the "Live" engine indicator.
- `useLocaleFormatter` — memoised short-date for chart x-axis + long-date
  for table.

## Sub-components (in-file)
- `KpiCard`, `StatusBadge`, `ScenarioBadge`, `SourceBadge`, `ScoreRing`,
  `SkeletonCard`, `LeadsOverTimeChart`, `ScenarioDonutChart`,
  `SourceBreakdownChart`, `ScoreDistributionChart`, `LiveDot`,
  `RoutingControlsPanel`, `ManagePartnersDialog`, `ApproveRouteDialog`,
  `ConfigRow`, `ScoreStat`, `QueuePriorityRow`.

## Empty / error states
- If `totalLeads === 0` after load: prominent cyan-glow "Seed demo data"
  CTA GlassCard at top + a smaller cyan "Seed demo data" button in the
  header strip.
- If any fetch rejects: amber-bordered error GlassCard with the message and
  a "Retry" button calling `loadAll()`.
- Empty filtered-leads table: "No leads match these filters." cell.

## Responsive
- KPI / queues rows: `grid-cols-1 sm:grid-cols-2 xl:grid-cols-4`.
- Charts / AI scoring rows: `grid-cols-1 lg:grid-cols-3`.
- Header right cluster: `flex-wrap`.
- Table: wrapped in `overflow-x-auto`.
- Partners Dialog: `max-w-5xl` with internal `overflow-y-auto`.

## Verification
- `bun run lint 2>&1 | tail -50` → **0 errors, 0 warnings**.
- `bunx tsc --noEmit 2>&1 | grep admin-view` → **0 errors** (residual
  errors are pre-existing in `examples/`, `skills/`, and the not-yet-built
  `packet-view` reference in `src/app/page.tsx`).
- Dev server log shows continued `GET / 200` responses with no compile
  errors.

## Notes for orchestrator
- Component exports both `AdminView` (named) and `default`.
- Signature: `function AdminView({ onNavigate }: AdminViewProps)` where
  `onNavigate: (view: "landing" | "discover" | "admin" | "partner") => void`.
- The bottom of the view includes two jump buttons — "Open Discovery Flow"
  (calls `onNavigate('discover')`) and "Partner Dashboard"
  (`onNavigate('partner')`) — to keep the multi-experience loop closed.
- The `packet-view` reference error in `src/app/page.tsx` is from a future
  task; not in scope here.

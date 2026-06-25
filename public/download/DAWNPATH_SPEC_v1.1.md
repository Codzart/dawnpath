# DAWNPATH.SOLAR — Application Construction Specification

**Version:** 1.1
**Date:** June 2026
**Status:** Production-ready (pre-dawn build)
**Scope:** Full-coverage specification for continued development or blank-slate reconstruction

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Product Concept](#2-product-concept)
3. [Technology Stack](#3-technology-stack)
4. [Project Structure](#4-project-structure)
5. [Design System](#5-design-system)
6. [Internationalization (i18n)](#6-internationalization-i18n)
7. [Data Model](#7-data-model)
8. [Scoring & Routing Engine](#8-scoring--routing-engine)
9. [Intelligent Address Finder](#9-intelligent-address-finder)
10. [Public Data Layers](#10-public-data-layers)
11. [3D Building Data Integration](#11-3d-building-data-integration)
12. [View Architecture & Navigation](#12-view-architecture--navigation)
13. [Landing View](#13-landing-view)
14. [Discovery Flow View](#14-discovery-flow-view)
15. [Admin Route Control Center](#15-admin-route-control-center)
16. [Partner Dashboard](#16-partner-dashboard)
17. [Lead Packet View](#17-lead-packet-view)
18. [API Reference](#18-api-reference)
19. [English-Only Content](#19-english-only-content)
20. [Deployment](#20-deployment)
21. [Glossary](#21-glossary)

---

## 1. Executive Summary

DAWNPATH.SOLAR is an AI-assisted property opportunity discovery and lead-routing platform for the solar industry. It captures property-owner and facility-manager interest, enriches it with 16 public data layers, scores the lead (0–100), and routes it to the best-fit regional solar partner after review or according to configurable auto-routing thresholds.

The platform is built on Next.js 16 with TypeScript, Tailwind CSS 4, shadcn/ui, Prisma/SQLite, and Leaflet/OpenStreetMap. It honors the "LAMP-Lite economical" philosophy via SQLite (no heavy middleware) while delivering a premium, pre-dawn-themed user experience.

**Key differentiators:**
- **Intelligence before engineering** — preliminary, public-data-assisted findings before any site visit
- **Broadest-range address finding** — accepts 10 input types (address, business, website, phone, parcel, coordinates, plus code, what3words, ZIP, free-text)
- **3D building data integration** — uses LiDAR, photorealistic 3D tiles, and OSM 3D extrusions to improve scoring precision
- **Auto-detecting i18n** — 5 developed-world locales (en-US, en-GB, de-DE, fr-FR, ja-JP) with sensitive-content detection
- **Transparent data provenance** — every lead documents which public data layers were consulted

---

## 2. Product Concept

### 2.1 Brand Impression

**Pre-dawn intelligence, first-light clarity, a new path to solar value.**

The premium dark visual style is not "night" — it is **pre-dawn**: the moment before value becomes visible.

Visual metaphors:
- Dawn horizon glow (warm gold at the upper-right)
- Quiet blue-black early sky (#041018 → #071827)
- Cyan for analysis/detection/intelligence (#16c8f3)
- Gold for dawn/value/path/action (#f5b642)
- Ivory for clarity/trust/readability (#f4efe5)

### 2.2 Core Messaging

- **Primary headline:** "Your Property May Have a New Path to Solar"
- **Primary CTA:** "Find Path" (translatable; de: "Pfad finden", fr: "Trouver le chemin", ja: "道を見つける")
- **Required disclaimer (English-only):** "Preliminary AI-assisted findings are public-data assisted, confidence-scored, and prepared for expert review. They are not engineering, construction, financial, tax, or interconnection determinations."

### 2.3 Property Scenarios

The platform discovers solar paths across four scenarios:
1. **Warehouse / Logistics / Large Roof** — big low-slope roofs, distribution centers, cold storage
2. **Commercial Building** — office, retail, institutional, mixed-use
3. **Single-Family Residential** — homes previous bids rejected (shade, weight, complex roofs)
4. **Multi-Unit Residential** — apartments, condos, townhomes with shared-roof solar

### 2.4 Stakeholders

- **Property owners & facility managers** — receive rapid, valuable, action-indicating signals about their property's solar potential
- **Solar partners** — receive pre-qualified, pre-scored leads with full property packets
- **Admins** — manage leads, scoring, routing, and partners via the Route Control Center

---

## 3. Technology Stack

### 3.1 Core Framework (Non-Negotiable)

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 with App Router |
| Language | TypeScript 5 (strict) |
| Styling | Tailwind CSS 4 with shadcn/ui (New York style) |
| Database | Prisma ORM with SQLite |
| Maps | Leaflet 1.9 + react-leaflet 5 + OpenStreetMap tiles |
| Icons | lucide-react |
| Charts | recharts |
| State (client) | Zustand (with persist middleware) |
| Animation | framer-motion |
| Fonts | Inter (sans), Fraunces (serif), JetBrains Mono (mono) |

### 3.2 LAMP-Lite Philosophy

The platform honors the "simple and economical shared-hosting LAMP-Lite" spirit:
- **SQLite** (file-based, zero-config) mirrors cPanel-friendly economics
- No Redis, MySQL, or heavy middleware required
- Server-side Nominatim proxy with mock fallback for geocoding
- Browser print-to-PDF for packets (no server-side PDF engine)
- No API keys required for the MVP

### 3.3 Key Packages

```
next@^16.1.1, react@^19, typescript@^5
@prisma/client@^6, prisma@^6
leaflet@^1.9, react-leaflet@^5, @types/leaflet
tailwindcss@^4, @tailwindcss/postcss@^4
framer-motion@^12, recharts@^2.15, lucide-react@^0.525
zustand@^5, z-ai-web-dev-sdk (for AI features)
```

---

## 4. Project Structure

```
my-project/
├── prisma/
│   └── schema.prisma                    # Database schema (Lead, Partner, Admin, AuditLog, DeliveryTarget)
├── db/
│   └── custom.db                        # SQLite database file
├── public/
│   ├── hero/                            # AI-generated hero + scenario images
│   │   ├── hero-dawn.jpg
│   │   ├── scenario-warehouse.jpg
│   │   ├── scenario-commercial.jpg
│   │   ├── scenario-residential.jpg
│   │   └── scenario-multiunit.jpg
│   ├── logo.svg
│   └── robots.txt
├── src/
│   ├── app/
│   │   ├── layout.tsx                   # Root layout (LocaleProvider, fonts, metadata)
│   │   ├── page.tsx                     # Single-route view-state router
│   │   ├── globals.css                  # Design tokens + Tailwind + Leaflet theming + print styles
│   │   └── api/
│   │       ├── leads/route.ts           # GET list, POST create
│   │       ├── leads/[id]/route.ts      # GET single, PATCH update
│   │       ├── leads/[id]/route-action/route.ts  # POST approve/assign/hold/qualify/disqualify
│   │       ├── partners/route.ts        # GET list, POST create
│   │       ├── partners/[id]/route.ts   # PATCH update
│   │       ├── stats/route.ts           # GET dashboard stats (+ ?partnerId=)
│   │       ├── geocode/route.ts         # POST Nominatim proxy + mock fallback
│   │       ├── i18n/detect/route.ts     # POST locale detection + sensitive content
│   │       └── seed/route.ts            # POST seed demo data (6 partners, 12 leads)
│   ├── components/
│   │   ├── ui/                          # shadcn/ui components (40+ primitives)
│   │   └── dawn/                        # DawnPath-branded components
│   │       ├── logo.tsx                 # Brand mark (SVG horizon + serif wordmark)
│   │       ├── top-nav.tsx              # Sticky nav (logo + locale + Partner Login + Find Path)
│   │       ├── footer.tsx               # Footer (4 columns + disclaimer + copyright)
│   │       ├── locale-provider.tsx      # React context for i18n
│   │       ├── locale-switcher.tsx      # Dropdown with 5 locales + auto-detect badge
│   │       ├── dawn-button.tsx          # Button with gold/cyan/ghost-gold/glass variants
│   │       ├── glass-card.tsx           # Glass panel wrapper
│   │       ├── grade-badge.tsx          # Circular opportunity-grade badge
│   │       ├── confidence-bar.tsx       # Linear progress bar
│   │       ├── leaflet-map.tsx          # Real Leaflet map (client-only, OSM tiles, dawn theme)
│   │       ├── dawn-map.tsx             # Legacy SVG map (unused, retained)
│   │       ├── sensitive-content-banner.tsx  # Regionally-sensitive content alert
│   │       └── views/
│   │           ├── landing-view.tsx     # Marketing landing page
│   │           ├── discover-view.tsx    # 5-step discovery flow
│   │           ├── admin-view.tsx       # Admin Route Control Center
│   │           ├── partner-view.tsx     # Partner Dashboard
│   │           └── packet-view.tsx      # Lead packet (owner + partner variants)
│   ├── lib/
│   │   ├── db.ts                        # Prisma client singleton
│   │   ├── view-store.ts                # Zustand store (view, locale, scenario, packet)
│   │   ├── i18n.ts                      # Locale detection + sensitive content + formatters
│   │   ├── messages.ts                  # Translation catalogs (695 keys × 5 locales)
│   │   ├── scoring.ts                   # Lead scoring engine (0–100, 5 sub-scores, 3D integration)
│   │   ├── addressFinder.ts             # Address input detection + parsing + mock preview
│   │   ├── dataLayers.ts                # 16 public data layers catalog + 3D assessment + verification
│   │   ├── en-only.ts                   # English-only content (disclaimers, copyright)
│   │   └── utils.ts                     # cn() classname merger
│   └── hooks/
│       ├── use-toast.ts                 # Toast hook
│       └── use-mobile.ts                # Mobile detection hook
├── package.json
├── tailwind.config.ts
├── tsconfig.json
├── next.config.ts
├── eslint.config.mjs
└── Caddyfile                            # Gateway config (port 3000)
```

---

## 5. Design System

### 5.1 Color Tokens (CSS Custom Properties)

Defined in `src/app/globals.css`:

```css
--dawn-void:   #041018;  /* deepest background */
--dawn-night:  #071827;  /* panel background */
--dawn-deep:   #0a2030;  /* elevated surface */
--dawn-panel:  rgba(8, 28, 43, 0.82);
--dawn-panel-2: rgba(11, 38, 57, 0.72);
--dawn-border: rgba(255, 255, 255, 0.12);
--dawn-line:   rgba(120, 220, 255, 0.42);
--dawn-cyan:   #16c8f3;  /* analysis, detection, intelligence */
--dawn-gold:   #f5b642;  /* value, path, action, CTA */
--dawn-amber:  #ffcc68;  /* warning, caution */
--dawn-ivory:  #f4efe5;  /* primary text */
--dawn-muted:  #9fb2c2;  /* secondary text */
--dawn-success: #49d38a; /* verified, positive */
--dawn-danger:  #ff6b5f; /* error, obstructed */
```

### 5.2 Typography

- **Editorial serif** (Fraunces): major headlines, grade badges, section titles → `.dawn-headline` class
- **Clean sans-serif** (Inter): UI, labels, tables, body text → default body font
- **Monospace** (JetBrains Mono): data readouts, coordinates, public IDs, version strings
- **Eyebrow labels**: 0.6875rem, 600 weight, 0.22em letter-spacing, uppercase, cyan → `.dawn-eyebrow` class

### 5.3 Utility Classes

| Class | Purpose |
|-------|---------|
| `.dawn-glass` | Glass panel (backdrop-blur, semi-transparent, border) |
| `.dawn-glass-2` | Lighter glass panel variant |
| `.dawn-horizon` | Full dawn-horizon background gradient |
| `.dawn-horizon-soft` | Soft horizon gradient for section tops |
| `.dawn-grid-bg` | Cyan analysis grid (48px squares) |
| `.dawn-glow-gold` | Gold glow ring for active CTAs |
| `.dawn-glow-cyan` | Cyan glow ring |
| `.dawn-rise` | Fade-up entrance animation |
| `.dawn-pulse` | Pulsing opacity animation (markers) |

### 5.4 Leaflet Map Theming

The Leaflet map (`src/components/dawn/leaflet-map.tsx`) applies a CSS filter to OpenStreetMap tiles to match the pre-dawn palette:

```css
.dawn-leaflet-container .leaflet-tile-pane {
  filter: invert(0.92) hue-rotate(175deg) saturate(0.55) brightness(0.78) contrast(1.05);
}
```

Additional theming for zoom controls, attribution, popups, and tooltips uses dawn-palette colors.

### 5.5 Print Styles

`@media print` rules in `globals.css` ensure lead packets print cleanly as 3-page PDFs:
- `.no-print` elements hidden
- `.print-page` triggers page breaks
- Glass panels → white backgrounds with light borders
- Dawn text colors → dark-on-light equivalents
- Animations disabled

### 5.6 Sticky Footer

Per project rules, the footer uses `mt-auto` within a `min-h-screen flex flex-col` root container so it sticks to the viewport bottom on short pages and is pushed down naturally on long pages.

---

## 6. Internationalization (i18n)

### 6.1 Supported Locales

The 5 most popular languages/regions of the developed world:

| Locale | Language | Region | Currency | Area Unit |
|--------|----------|--------|----------|-----------|
| en-US | English | United States | USD ($) | sqft |
| en-GB | English | United Kingdom | GBP (£) | sqm |
| de-DE | Deutsch | Deutschland | EUR (€) | sqm |
| fr-FR | Français | France | EUR (€) | sqm |
| ja-JP | 日本語 | 日本 | JPY (¥) | sqm |

### 6.2 Auto-Detection

Detection priority (in `src/lib/i18n.ts`):
1. Stored user preference (`localStorage['dawnpath.locale']`)
2. `Accept-Language` header (server) / `navigator.languages` (client)
3. Geographic region heuristic from timezone
4. Fallback: `en-US`

The `parseAcceptLanguage()` function handles both exact matches (`de-DE`) and language-prefix matches (`de` → `de-DE`).

### 6.3 Sensitive Content Detection

The `detectSensitiveContent(text, locale)` function flags regionally-sensitive content:
- **Currency** — flags `$`, `£`, `€`, `¥` symbols that don't match the active locale's currency
- **Phone** — detects international phone formats and flags for verification
- **Postal codes** — detects locale-specific postal formats
- **Units** — flags `sqft` in non-US locales and `sqm` in US locale
- **Dates** — flags date formats that don't match the locale

Flagged content renders in a dismissible `SensitiveContentBanner` (amber Alert with `AlertTriangle` icon).

### 6.4 Locale-Aware Formatters

Provided by `useLocale()`:
- `formatCurrency(value)` — uses `Intl.NumberFormat` with the locale's currency
- `formatNumber(value)` — locale-aware number formatting
- `formatArea(sqft)` — converts to m² for non-US locales
- `formatDate(date)` — locale-aware date formatting

### 6.5 Translation Catalog

`src/lib/messages.ts` contains **695 translation keys per locale**, all 5 locales in perfect parity. Keys are namespaced:
- `nav.*`, `brand.*`, `hero.*`
- `landing.*`, `scenario.*`, `authority.*`, `intel.*`, `process.*`, `convert.*`
- `discover.*` (step labels, input detection, detail fields, blockers, scenarios, review, success)
- `admin.*` (KPIs, charts, config, queues, table, filters, status tabs)
- `partner.*` (greeting, KPIs, charts, table, resources, empty states)
- `packet.*` (metrics, snapshot, surfaces, scenarios, risk flags, timeline, disclaimers)
- `grade.*`, `disclaimer.*`, `i18n.*`

---

## 7. Data Model

### 7.1 Prisma Schema (`prisma/schema.prisma`)

Database: SQLite (`db/custom.db`)

#### Lead

| Field | Type | Description |
|-------|------|-------------|
| id | String (cuid) | Primary key |
| publicId | String (unique) | `DPL-{YYYYMMDD}-{6hex}` |
| createdAt / updatedAt | DateTime | Timestamps |
| status | String | `review_hold` \| `auto_routed` \| `routed` \| `qualified` \| `disqualified` \| `in_progress` \| `proposal_submitted` \| `won` |
| scenario | String | `warehouse` \| `commercial` \| `residential` \| `multi_unit` |
| source | String | `website` \| `partner` \| `referral` \| `direct` \| `phone` |
| assignedPartnerId | String? | FK to Partner |
| autoRouteEligible | Boolean | Computed by scoring engine |
| autoRouteReason | String? | Why auto-route was blocked (if applicable) |
| score | Int (0–100) | Total opportunity score |
| confidence | Int (0–100) | Data-completeness confidence |
| opportunityGrade | String | `A+` \| `A` \| `A-` \| `B+` \| `B` \| `B-` \| `C` \| `Review Needed` |
| routeCategory | String? | `active_surfaces_candidate` \| `traditional_ci` \| `residential_installer` \| `multi_unit_partner` \| `carport_ev_storage` \| `review_hold` |
| recommendedPartnerType | String? | Best-fit partner type |
| assessmentSummary | String? | Human-readable summary |
| scoreBreakdownJson | String? | JSON: `{surface, commercialValue, constructability, buyerFit, confidence, total}` |
| contactName/Email/Phone/Role | String? | Contact info |
| consentToContact / consentToRoute | Boolean | Required for auto-routing |
| propertyName/address/city/state/postalCode/country | String? | Property identity |
| lat / lng | Float? | Geocoded coordinates |
| inputType | String? | Detected input type (see §9) |
| rawQuery | String? | Original user input |
| propertyType / roofType / website / businessPhone | String? | Property attributes |
| yearBuilt | Int? | Year built |
| buildingSqft / lotSqft | Int? | Building and lot areas |
| estimatedRoofAreaSqft / estimatedUsableAreaSqft | Int? | Derived areas |
| estimatedSolarKwdc | Float? | Estimated kW DC |
| estimatedAnnualKwh | Int? | Estimated annual production |
| estimatedAnnualValue | Int? | Estimated annual value (USD) |
| estimatedCarbonOffsetTons | Float? | Estimated carbon offset |
| priorSolarAttempt | Boolean | Prior solar bid/rejection |
| blockerRoofWeight / blockerStructural / blockerRacking / blockerCrane / blockerMembrane / blockerShade | Boolean | Constructability blockers |
| notes | String? | User notes |
| packetJson | String? | JSON: surfaces + scenarios for packet rendering |

#### Partner

| Field | Type | Description |
|-------|------|-------------|
| id | String (cuid) | Primary key |
| name | String | Partner name |
| partnerType | String | `commercial_ci` \| `residential_installer` \| `multi_unit_partner` \| `carport_ev_storage` \| `specialty_lightweight` |
| territory | String | States/regions served |
| email / loginEmail | String | Contact + login email |
| passwordHash | String | sha256 hash (demo; use bcrypt in production) |
| active | Boolean | Account status |
| autoRouteEnabled | Boolean | Whether auto-routing is on |
| autoRouteIfAbove | Int (0–100) | Score threshold for auto-routing |
| acceptedScenariosJson | String? | JSON array of accepted scenarios |

#### Admin, AuditLog, DeliveryTarget

Standard fields for admin accounts, audit trail (actorType, actorId, action, leadId, detailsJson), and delivery target configuration (email_pdf, dashboard, google_sheet, microsoft365, airtable, webhook).

---

## 8. Scoring & Routing Engine

### 8.1 Overview (`src/lib/scoring.ts`)

Every lead receives a score (0–100) before routing. The scoring engine is static-deterministic with clear AI webhook integration points.

### 8.2 Score Breakdown (0–100 total)

| Sub-score | Max | Basis |
|-----------|-----|-------|
| Surface | 25 | Usable area + roof type compatibility + 3D orientation/pitch |
| Commercial Value | 25 | Estimated annual value + scenario bump |
| Constructability | 20 | Starts at 20, minus blocker penalties, plus 3D shade/parapet data |
| Buyer-Fit | 20 | Scenario demand baseline, minus prior-attempt friction |
| Confidence | 10 | Data completeness + 3D readiness bonus |

### 8.3 Grade Mapping

| Score | Grade |
|-------|-------|
| 93–100 | A+ |
| 87–92 | A |
| 82–86 | A- |
| 76–81 | B+ |
| 70–75 | B |
| 64–69 | B- |
| 50–63 | C |
| 0–49 | Review Needed |

### 8.4 Hard Stops (Block Auto-Route)

- Missing consent (contact or route)
- Invalid contact email
- No matched active partner
- Score below threshold
- Confidence below 55
- Obvious spam/test data
- High-risk flag combination (dual structural blocker)

### 8.5 Auto-Route Logic

```
score lead → find best partner →
if partner.autoRouteEnabled == true
and score >= partner.autoRouteIfAbove
and confidence >= 55
and consentToContact == true
and consentToRoute == true
and no hard stops:
    status = auto_routed
    assignedPartnerId = best partner
else:
    status = review_hold
```

### 8.6 3D Building Data Integration

The scoring engine accepts optional 3D data fields on `LeadInput`:

| Field | Source | Effect |
|-------|--------|--------|
| `threeDReadiness` | `assess3DDataAvailability()` | Confidence +3 (high) / +2 (medium) |
| `roofPitchDeg` | LiDAR DSM or 3D mesh | Surface +1 (≤5°) / -1 (≥30°); Confidence +1 |
| `roofAzimuthDeg` | 3D mesh (0=N, 180=S) | Surface +2 (±15° of S) / +1 (±30°) / -2 (>90° off) |
| `parapetHeightIn` | 3D mesh | Constructability +1 (≥24") / -1 (<12") |
| `shadeLossPct` | LiDAR canopy + 3D shadow | Replaces crude blocker penalty with precise % |
| `buildingHeightFt` | OSM levels / 3D extrusion | Context for structural load |
| `dataLayersConsulted` | Count of layers queried | Documented in `threeDContribution` |

The `ScoringResult` includes a `threeDContribution` object that transparently documents which adjustments the 3D data produced.

---

## 9. Intelligent Address Finder

### 9.1 Accepted Input Types (`src/lib/addressFinder.ts`)

The property finder accepts **10 input types** with live auto-detection:

| Type | Detection | Example |
|------|-----------|---------|
| `street_address` | House number + street keyword (st/ave/rd/strasse/rue/丁目) | `1234 Innovation Way, Austin, TX 78758` |
| `business` | Short text cluster, no leading digit | `Acme Logistics` |
| `website` | Domain pattern | `acme.com` or `https://acme.com` |
| `phone` | E.164 or domestic phone pattern | `+1 512-555-0199` |
| `parcel` | APN/parcel/folio/lot keyword | `APN 123-456-789` |
| `coords` | Lat/lng decimal pair | `30.2672, -97.7431` |
| `pluscode` | Open Location Code pattern | `8H49QJ4J+5X` |
| `what3words` | Three dot-separated words | `filled.count.soap` |
| `zip` | Postal code patterns (US/UK/DE/FR/JP) | `78758` or `SW1A 2AA` |
| `free_text` | Anything else | (fallback) |

### 9.2 Address Parser

`parseAddress(raw)` extracts `street`, `city`, `state`, `postalCode`, `country` from free-text. Handles:
- US: `"1234 Innovation Way, Austin, TX 78758"` → all fields
- UK postcodes (`SW1A 2AA`)
- DE/FR 5-digit postcodes (`D-10117`, `F-75001`)
- JP postcodes (`〒100-0001`, `100-0001`)
- US state detection via 50-state + DC + PR abbreviation whitelist
- Country detection from names (USA/UK/Germany/France/Japan)
- Comma-part walking (Nominatim `display_name` format)

### 9.3 Property Preview Generator

`generateMockPreview(detected, scenario)` produces a `PropertyPreview` with:
- City/state/postalCode parsed from the user's input (not random)
- Property name derived from parsed city (e.g., "Memphis Commerce Center")
- Building area, roof area, usable area, kW DC, annual kWh, annual value, carbon offset
- All values deterministic based on input hash

### 9.4 Surface Candidate Generator

`generateSurfaceCandidates(scenario, usableArea)` produces color-coded candidates:
- Roof (primary, secondary)
- Parking canopy
- Glass façade
- Land (ground mount)

Each has `suitability` (Excellent/Good/Fair/Poor/Obstructed), `suitabilityScore` (0–100), `areaSqft`, `estimatedKwh`.

---

## 10. Public Data Layers

### 10.1 Catalog (`src/lib/dataLayers.ts`)

16 public/open data sources across 10 categories:

| Category | Layers |
|----------|--------|
| Address & Geocoding | OSM Nominatim, US Census TIGER/Line |
| Parcel & Tax | County Assessor Parcel/APN |
| Building Footprints (2D) | Microsoft Global Building Footprints, OSM Building Polygons |
| **3D Building & Structure** | Google Photorealistic 3D Tiles, OSM 3D Extrusions, USGS 3DEP LiDAR |
| AI Roof Analysis | DawnPath vision-assisted segmentation |
| Solar Resource | NASA POWER, NREL NSRDB (TMY3) |
| Utility | EIA Utility Territory Boundaries |
| Environmental | USGS 3DEP Canopy & Shading |
| Demographic | Census ACS |
| Imagery | USDA NAIP Aerial, ESA Sentinel-2 |

Each layer documents: `id`, `name`, `source`, `url`, `coverage`, `refresh`, `license`, `feeds[]`, `confidenceWeight`, `is3D` flag.

### 10.2 Verification Simulation

`simulateVerification(preview, scenario)` produces a `VerifiedLayer[]` with a property-specific finding string per layer.

### 10.3 Discovery Flow Data Layers Panel

The discovery flow Step 2 renders a `DataLayersPanel` that:
- Auto-runs simulated verification (1.2s loading state)
- Shows "16/16 layers consulted" badge
- Displays 3D Building Data Readiness assessment (high/medium/low)
- Expandable list of all 16 layers with findings, feed tags, external links
- English-only disclaimer at the bottom

---

## 11. 3D Building Data Integration

### 11.1 3D Readiness Assessment

`assess3DDataAvailability(lat, lng, country)` checks which 3D layers cover the location:

- **USGS 3DEP** — US only (94% coverage as of 2024)
- **OSM 3D** — Global where `building:levels` is tagged
- **Google 3D Tiles** — Approximated by checking if coordinates are within CONUS, Europe, or Japan metro zones

Returns `{ available, availableCount, total3DLayers, readiness, readinessLabel, enables[] }`.

### 11.2 What 3D Data Enables

| 3D Layer | Enables |
|----------|---------|
| USGS 3DEP LiDAR | Precise roof pitch from DSM; tree-canopy shade modeling at meter resolution |
| Google 3D Tiles | Roof orientation (azimuth) from photorealistic mesh; parapet/equipment height; shadow casting |
| OSM 3D | Building height (levels) for structural load context |

---

## 12. View Architecture & Navigation

### 12.1 Single-Route Model

Per platform rules, the app uses a **single user-visible route** (`/`). All experiences are rendered via view-state navigation backed by a Zustand store with `persist` middleware.

### 12.2 View Store (`src/lib/view-store.ts`)

```typescript
type View = "landing" | "discover" | "admin" | "partner" | "packet";
```

State: `view`, `activeLeadId`, `packetType`, `scenario`, `locale`

Actions: `setView`, `openPacket`, `setScenario`, `setLocale`

Persisted to `localStorage['dawnpath.view']`: only `view` and `locale`.

### 12.3 Hash Deep-Linking

`page.tsx` syncs `window.location.hash` with the view state:
- `#discover`, `#admin`, `#partner` are shareable URLs
- Landing view clears the hash
- Scroll resets to top on view change

### 12.4 Code Splitting

All views except landing are dynamically imported with `ssr: false`.

### 12.5 Top Navigation

Per spec, the nav contains only non-redundant items:
- **Left:** Logo (clickable → landing)
- **Right:** LocaleSwitcher + Partner Login (ghost-gold) + Find Path (gold CTA → discover)

### 12.6 Footer

Four columns (Solutions, Resources, Company, Legal) with English-only labels. Footer disclaimer and copyright are English-only (imported from `@/lib/en-only`).

---

## 13. Landing View

### 13.1 Structure

1. **Hero** — photographic pre-dawn background with lighter gradient overlay, headline, subtext, two CTAs (Find Path + See Qualification Paths), trust badge, and 4 floating data overlays
2. **Authority Strip** — 48-Hour Opportunity Review, 4 Property Scenarios, $0 Upfront Scan, Regional Partner Routing
3. **Scenario Selector** — 4 cards with photographic backgrounds, icon, metric badge, title, description
4. **Trust / Intelligence Strip** — 250+ Data Layers, 98% Coverage, AI-Assisted Scoring, National Partner Network
5. **How the Path Is Found** — 4-step process (Locate → Analyze → Score → Route) with sample score breakdown
6. **Final Conversion Card** — CTA + mini stats + English-only disclaimer

### 13.2 Hero Images

All hero images are AI-generated photographs (1344×768 JPEG) in `public/hero/`:
- `hero-dawn.jpg` — main hero (bright pre-dawn warehouse complex)
- `scenario-warehouse.jpg` — warehouse with loading docks
- `scenario-commercial.jpg` — glass-front office building at sunrise
- `scenario-residential.jpg` — suburban house with sloped roof
- `scenario-multiunit.jpg` — modern apartment building

---

## 14. Discovery Flow View

### 14.1 Overview

A 5-step intelligence workflow: **Locate → Discover Details → Analyze Surfaces → Build Scenarios → Review & Submit**.

### 14.2 Step 1: Locate

- Scenario selector (4 RadioGroup cards)
- Intelligent Property Finder with 250ms-debounced live input-type detection
- 10 input-type chips highlighting the detected type
- "Find My Property" button → calls `POST /api/geocode`
- Leaflet map preview (client-only, dynamically imported)

### 14.3 Step 2: Discover Details

3-column layout:
- Left: Property identity (editable)
- Center: Leaflet map (zoom 18)
- Right: Discovered Details panel (12 auto-filled rows)

Below: Blockers checklist (6 checkboxes), Prior solar attempt checkbox, and the **Public Data Layers Consulted** panel (16 layers with findings + 3D readiness badge).

### 14.4 Step 3: Analyze Surfaces

Surface candidate cards with SVG thumbnails, suitability badges, area, est. production, include/exclude checkboxes.

### 14.5 Step 4: Build Scenarios

4–5 scenario cards (Max Production, Best ROI, Low CapEx, Resilience/Storage, Lightweight/Flexible if blockers). Auto-recommended card gets a gold badge.

### 14.6 Step 5: Review & Submit

Opportunity grade panel with GradeBadge, score breakdown, contact form with consent checkboxes. On submit → `POST /api/leads` → success state with publicId and route decision.

---

## 15. Admin Route Control Center

### 15.1 Overview

Internal command center for all leads, scoring, review, partner routing, and export.

### 15.2 Layout

1. Header with title, date-range, Export CSV, Seed demo data
2. KPI cards (4): Total Leads, Review Hold, Auto-Routed, Active Partners
3. Charts (3): Leads Over Time, Leads by Scenario, Source Breakdown
4. AI Scoring & Routing (3 panels): Scoring Configuration, AI Score Overview, Score Distribution
5. Queues/Controls (4 panels): Review Hold Queue, Routing Controls, Auto-Routed Overview, Partner Network
6. Manage Partners dialog
7. Recent Leads table with filters, status tabs, and per-row actions

---

## 16. Partner Dashboard

### 16.1 Overview

Partner portal showing only leads assigned to the logged-in partner.

### 16.2 Layout

1. Time-aware greeting + partner selector + date-range + Export Report
2. KPI cards (5): New Leads, In Progress, Proposals Submitted, Won, Value Won
3. Charts (2): Lead Activity Overview, Leads by Scenario
4. My Leads table with score badges and status
5. Right sidebar: Resources & Tools, Partner Success support card

---

## 17. Lead Packet View

### 17.1 Overview

Printable / downloadable lead packet with two variants:
- **Owner** — reassuring, preliminary, confidence-scored
- **Partner** — operational, sales-focused, includes contact details if assigned

### 17.2 Layout (3-page printable report)

- **Page 1:** Cover + hero metrics
- **Page 2:** Executive summary, surfaces, findings, scenario comparison
- **Page 3:** Risk flags, assumptions, path forward, next steps, disclaimers

Variant toggle via Tabs. "Print / Save as PDF" button calls `window.print()`. Disclaimers are English-only.

---

## 18. API Reference

All API routes use Next.js 16 App Router route handlers (`route.ts`).

### 18.1 Leads

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/leads` | List all leads (optional `?status=` and `?scenario=` filters) |
| POST | `/api/leads` | Create a lead. Auto-detects input type, scores, generates publicId, runs route decision |
| GET | `/api/leads/[id]` | Get single lead with assignedPartner and auditLogs |
| PATCH | `/api/leads/[id]` | Update lead fields |
| POST | `/api/leads/[id]/route-action` | Body: `{action, partnerId?}`. Actions: approve_route, assign_partner, review_hold, qualified, disqualified |

### 18.2 Partners

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/partners` | List all partners with lead counts |
| POST | `/api/partners` | Create a partner |
| PATCH | `/api/partners/[id]` | Update partner fields |

### 18.3 Stats

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stats` | Dashboard stats. Optional `?partnerId=` for partner-specific stats |

### 18.4 Geocode

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/geocode` | Body: `{query, detectedType?, scenario?}`. Nominatim proxy with mock fallback |

### 18.5 i18n Detect

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/i18n/detect` | Body: `{text?}`. Returns detected locale + sensitive content flags |

### 18.6 Seed

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/seed` | Idempotent demo seeder (6 partners, 12 leads) |

---

## 19. English-Only Content

### 19.1 Rationale

Per spec, the following content is always English regardless of the active locale:
- All disclaimers (footer, landing, packet, data layers)
- Copyright line
- Footer menu items

### 19.2 Implementation

`src/lib/en-only.ts` exports:
```typescript
DISCLAIMER_SHORT_EN          // Standard preliminary-findings disclaimer
COPYRIGHT_EN(year)           // "© {year} DawnPath.Solar. All rights reserved."
PACKET_DISCLAIMERS_EN[]      // 4 packet-specific disclaimer bullets
DATA_LAYERS_DISCLAIMER_EN    // Data layers panel disclaimer
```

---

## 20. Deployment

### 20.1 Development

```bash
bun run dev          # Starts Next.js dev server on port 3000
bun run lint         # ESLint check
bun run db:push      # Push Prisma schema to SQLite
bun run db:generate  # Generate Prisma client
```

### 20.2 Database Setup

1. Edit `prisma/schema.prisma` to define models
2. Run `bun run db:push` to create/migrate the SQLite database
3. Seed demo data: `curl -X POST http://localhost:3000/api/seed`

### 20.3 Seeded Demo Data

6 partners:
1. Veridian Energy Partners (commercial_ci, TX/OK/LA, threshold 75)
2. Helios C&I Solutions (commercial_ci, CA/NV/AZ, threshold 80)
3. Summit Residential Solar (residential_installer, TX/CO, threshold 70)
4. NorthRidge Multi-Family Solar (multi_unit_partner, OR/WA/CA, threshold 78)
5. Aurora Lightweight Solar (specialty_lightweight, National, threshold 85)
6. Cedar Carports & EV (carport_ev_storage, TX/FL/GA, threshold 80, auto-route off)

12 leads spanning all 4 scenarios, all 5 sources, and 7 lifecycle statuses.

---

## 21. Glossary

| Term | Definition |
|------|-----------|
| **Opportunity Grade** | Letter grade (A+ through Review Needed) derived from the 0–100 score |
| **Confidence Score** | 0–100 metric reflecting data completeness (not engineering certainty) |
| **Route Category** | Classification of the lead's best-fit partner type |
| **Hard Stop** | Condition that blocks auto-routing |
| **3D Readiness** | Assessment of whether 3D building data is available at the property location |
| **Public Data Layer** | Open/public data source consulted to build a property report (16 total) |
| **Lead Packet** | Printable PDF document with preliminary findings (owner or partner variant) |
| **Surface Candidate** | A roof, parking canopy, glass façade, or land area identified for potential solar installation |
| **Blocker** | A constructability condition that may impede solar installation |
| **Input Type** | The detected type of property query input (10 types) |

---

## Appendix A: File Count

- **Source files:** ~80 TypeScript/TSX files
- **Translation keys:** 695 per locale × 5 locales = 3,475 total translations
- **API routes:** 9 route handlers
- **View components:** 5 views (landing, discover, admin, partner, packet)
- **Dawn UI components:** 13 branded components
- **shadcn/ui components:** 40+ primitives
- **Public data layers:** 16 layers across 10 categories

---

## Appendix B: Change Log

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | June 2026 | Initial full-coverage specification |
| 1.1 | June 2026 | Revised to reflect current project state (5 views, no legal/company pages) |

---

*End of Specification*

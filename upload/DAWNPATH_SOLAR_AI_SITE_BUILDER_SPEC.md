# DAWNPATH.SOLAR — AI Site Builder Specification Prompt

## 0. How to Use This Prompt

You are building **DAWNPATH.SOLAR**, a premium SaaS-like lead-intelligence website for solar/property opportunity discovery. Construct a complete website/app, not a generic landing page. The implementation should be suitable for a lean first deployment, but the product should feel sophisticated, high-value, and intentionally art-directed.

The product is an **AI-assisted property opportunity discovery and lead-routing platform**. It captures property-owner and facility-manager interest, enriches/structures a lead packet, scores the lead, and routes it to the best-fit partner after review or according to configurable auto-routing thresholds.

Primary implementation target: **shared-hosting LAMP-Lite**.

Preferred stack:
- PHP 8+
- SQLite by default, MySQL optional
- Vanilla JS
- CSS custom properties/design tokens
- Leaflet/OpenStreetMap for the MVP map canvas
- No heavy build system required
- No framework lock-in
- Must run economically on cPanel shared hosting

## 1. Product Category

Do not build “a solar quote website.” Build a **Property Intelligence Canvas**.

The user experience should make the visitor feel:

> “My property may have a new solar path that previous bids or conventional panels missed.”

DAWNPATH.SOLAR discovers and packages solar paths across:
- warehouse / logistics / large low-slope roof
- commercial office / retail / institutional / mixed-use buildings
- single-family residential homes
- multi-unit residential / apartments / condos / townhomes
- future expansion: architectural glass, parking canopies, ground mount, EV charging, storage, roof replacement, specialty lightweight/flexible solar

## 2. Brand Impression

Brand concept: **pre-dawn intelligence, first-light clarity, a new path to solar value.**

The premium dark visual style is not “night.” It is **pre-dawn**: the moment before value becomes visible.

Visual metaphors:
- dawn horizon glow
- golden route/path line emerging across property surfaces
- quiet blue-black early sky
- precision overlays on roofs, parking, glass, and land
- cyan for analysis/detection/intelligence
- gold for dawn/value/path/action
- ivory for clarity/trust/readability

Emotional tone:
- authoritative
- calm
- high-trust
- premium
- technically advanced
- reassuring after prior rejection
- optimistic and value-oriented

Avoid:
- generic solar installer look
- generic SaaS gradient blobs
- cheap neon cyberpunk
- stock-icon grid as the main experience
- vague CTA text like “Get Started”
- overclaims such as guaranteed savings or engineering conclusions

## 3. Core Messaging

Primary headline options:
- **Your Property May Have a New Path to Solar**
- **Reveal the Solar Path Hidden in Your Property**
- **Pre-dawn Intelligence. First-Light Clarity.**

Primary subtext:
> DawnPath uses public-data-assisted site intelligence to identify solar opportunities across roofs, glass, parking, land, and properties traditional solar could not serve.

Primary CTA:
- **Find My Solar Path**

CTA ladder:
1. Before address: **Find My Solar Path**
2. Property found: **Confirm This Property**
3. Surface candidates shown: **Reveal My Opportunity Grade**
4. Score shown: **Request My 48-Hour Path Review**
5. Admin: **Approve Route** / **Auto-Route If Above**
6. Partner: **Open Lead Packet** / **Download Partner Packet**

Required disclaimer language:
> Preliminary AI-assisted findings are public-data assisted, confidence-scored, and prepared for expert review. They are not engineering, construction, financial, tax, or interconnection determinations.

## 4. Pages / Experiences to Build

### 4.1 Prospect-Facing Landing Page

Route: `/index.php`

Purpose: Convince visitor that DawnPath can find paths conventional solar did not, and start them into discovery.

Sections:
1. Header/navigation
   - Logo: DAWNPATH.SOLAR
   - Nav: Solutions, How the Path Is Found, Partners, Insights, About
   - Partner Login button
2. Hero
   - Dawn/pre-dawn cinematic building/site visual treatment
   - Headline: “Your Property May Have a New Path to Solar”
   - CTA: Find My Solar Path
   - Secondary CTA: See Qualification Paths
   - Data overlays: roof area, solar potential, annual value, carbon offset
3. Authority strip
   - 48-Hour Opportunity Review
   - 4 Property Scenarios
   - $0 Upfront Scan
   - Regional Partner Routing
4. Scenario selector
   - Warehouse / Logistics / Large Roof
   - Commercial Building
   - Single-Family Residential
   - Multi-Unit Residential
5. Trust/intelligence strip
   - 250+ Data Layers
   - 98% Coverage
   - AI-Assisted Scoring
   - National Partner Network
6. “How the Path Is Found”
   - Locate → Analyze → Score → Route
7. Final conversion card
   - “Request My 48-Hour Path Review”
   - minimal form: name, email, address, property type, exploration objective

### 4.2 Prospect Discovery / Capture Page

Can be integrated into `/index.php` as a progressive modal/section or routed as `/discover.php`.

The interaction must feel like an intelligence workflow, not a form.

Required flow:
1. Locate
   - Ask for address, business name, website, or phone
   - Button: Find My Property
   - Show map canvas
   - Display provisional property preview
2. Discover Details
   - Auto-fill known/discoverable fields where possible
   - Allow edit/amend
   - Fields: business/property name, address, website, phone, property type, roof type, year built, estimated building size, estimated lot size, utility provider, prior solar attempt, known blockers
3. Analyze Surfaces
   - Candidate cards for roof, secondary roof, parking, glass/façade, land
   - Show confidence labels
   - Let user select/de-select candidates
4. Build Scenarios
   - Max Production
   - Best ROI
   - Low CapEx
   - Resilience / Storage Add-on
   - Lightweight/Flexible Solar Candidate when roof-weight or structural blockers appear
5. Review & Submit
   - Show preliminary opportunity grade
   - Gather name, email, phone, role/authority, consent, best next step
   - Submit lead packet

Important: Every manually entered element should feed real-time discovery if possible. Do not force manual entry of data that can be inferred or discovered.

### 4.3 Admin Route Control Center

Route: `/admin/dashboard.php`

Purpose: Internal command center for all leads, scoring, review, partner routing, and export.

Must include:
- Total leads
- Review Hold count
- Auto-Routed count
- Active partners
- Leads over time
- Leads by scenario
- Source breakdown
- AI/static scoring overview
- Score distribution
- Review Hold Queue
- Routing controls
- Recent leads table

Admin actions:
- View lead packet
- Approve route
- Assign partner
- Mark review_hold
- Mark qualified
- Mark disqualified
- Export CSV
- Manage partners
- Set partner `auto_route_enabled`
- Set partner `auto_route_if_above` threshold, 0–100
- Switch scoring mode: static, AI-assisted, hybrid/mock

### 4.4 Partner Dashboard / Portal

Route: `/partner/dashboard.php`

Purpose: Allow solar partners, specialty companies, and regional installers to see assigned/accepted lead packets.

Must include:
- Partner greeting
- New leads
- In progress
- Proposals submitted
- Won
- Value won
- My leads table
- Score, scenario, status, received date
- Lead source breakdown
- Download packet links
- Resources/tools panel
- Contact support

Partners see only leads assigned to them.

### 4.5 Prospect PDF / Lead Packet

Route: `/packet.php?id={id}&type=owner`

This is the property-owner-facing packet. It should be printable/downloadable as PDF using browser print to PDF in the LAMP-Lite MVP.

Tone: helpful, reassuring, preliminary, confidence-scored.

Include:
- Cover: Preliminary Solar Path Review
- Address and scenario
- Opportunity grade
- Solar potential estimate
- Annual value estimate
- Confidence score
- Property snapshot
- What DawnPath found
- Candidate surfaces
- Preliminary scenarios
- Risk flags
- Key assumptions
- Recommended path forward
- Next steps
- Disclaimers

CTA at bottom:
- Request 48-Hour Path Review
- Schedule discovery call

### 4.6 Partner Packet

Route: `/packet.php?id={id}&type=partner`

It may reuse the same packet engine/layout to economize, but must differ in framing and fields. Partner packet is more operational and sales-focused.

Include:
- Partner Opportunity Packet
- Route category
- Lead Value Score
- Auto-route/review status
- Buyer-fit rationale
- Lead contact details if permitted and assigned
- Surface breakdown
- What makes this lead attractive
- Objections/risk flags
- Recommended partner next steps
- Internal notes

Important: Do not confuse owner-facing and partner-facing packets. Same engine is acceptable; visible labels and field sets must differ.

## 5. Lead Data Model

Minimum tables:

### leads
- id
- public_id
- created_at
- updated_at
- status: review_hold, auto_routed, routed, qualified, disqualified, in_progress, proposal_submitted, won
- scenario: warehouse, commercial, residential, multi_unit
- source
- assigned_partner_id
- auto_route_eligible
- auto_route_reason
- score 0–100
- confidence 0–100
- opportunity_grade A+, A, A-, B+, B, B-, C, Review Needed
- route_category
- recommended_partner_type
- assessment_summary
- score_breakdown_json
- contact_name
- contact_email
- contact_phone
- contact_role
- consent_to_contact
- consent_to_route
- property_name
- address
- city
- state
- postal_code
- country
- lat
- lng
- property_type
- website
- business_phone
- roof_type
- year_built
- building_sqft
- lot_sqft
- estimated_roof_area_sqft
- estimated_usable_area_sqft
- estimated_solar_kwdc
- estimated_annual_kwh
- estimated_annual_value
- estimated_carbon_offset_tons
- prior_solar_attempt
- blocker_roof_weight
- blocker_structural
- blocker_racking
- blocker_crane
- blocker_membrane
- blocker_shade
- notes
- packet_json

### partners
- id
- name
- partner_type
- territory
- email
- login_email
- password_hash
- active
- auto_route_enabled
- auto_route_if_above
- accepted_scenarios_json
- created_at

### admins
- id
- email
- password_hash
- created_at

### audit_log
- id
- created_at
- actor_type
- actor_id
- action
- lead_id
- details_json

### delivery_targets
- id
- partner_id
- delivery_type: email_pdf, dashboard, google_sheet, microsoft365, airtable, webhook
- config_json
- active

## 6. Scoring and Routing Rules

Every lead is recorded. Every lead receives a score before routing.

Default behavior:
- All leads start as `review_hold` unless auto-route is explicitly enabled for a matched partner and the lead passes threshold and policy checks.

Scoring modes:
1. Static deterministic scoring
2. AI webhook scoring
3. Hybrid AI + static fallback

MVP should implement static scoring and leave clear AI webhook integration points.

Recommended static score, 0–100:
- Surface score, 0–25
- Commercial/value score, 0–25
- Constructability score, 0–20
- Buyer-fit score, 0–20
- Confidence score, 0–10

Hard stops for auto-route:
- missing consent
- invalid contact email
- no matched active partner
- score below threshold
- confidence below 55
- obvious spam/test data
- high-risk flags requiring manual review

Auto-route logic:
```
score lead
find best partner
if partner.auto_route_enabled == true
and score >= partner.auto_route_if_above
and confidence >= 55
and consent_to_contact == true
and consent_to_route == true
and no hard stops:
    status = auto_routed
    assigned_partner_id = best partner
else:
    status = review_hold
```

Routing categories:
- active_surfaces_candidate
- traditional_ci
- residential_installer
- multi_unit_partner
- carport_ev_storage
- review_hold

Example thresholds:
- Specialty lightweight/flexible C&I partner: 85
- Traditional C&I regional installer: 75
- Residential partner: 70
- Multi-unit partner: 78

## 7. Data and Integrations

MVP integrations:
- Leaflet map
- OpenStreetMap tiles
- Nominatim geocoding through a server-side proxy/cache
- Browser print-to-PDF packet generation
- CSV export

Future-ready integrations:
- Google Maps / Places / Address Validation
- Mapbox or Google Photorealistic 3D Tiles
- county parcel APIs
- building footprints
- solar resource/PV production models
- utility territory data
- tax parcel data
- AI vision roof/surface assessment
- Airtable append
- Google Sheet append
- Microsoft 365/Excel append
- CRM webhooks
- PDF generation engine

## 8. UI Design Tokens

Use semantic tokens, not random styling.

Colors:
- `--dawn-void`: #041018
- `--dawn-night`: #071827
- `--dawn-panel`: rgba(8, 28, 43, .82)
- `--dawn-panel-2`: rgba(11, 38, 57, .72)
- `--dawn-border`: rgba(255,255,255,.12)
- `--dawn-line`: rgba(120,220,255,.42)
- `--dawn-cyan`: #16c8f3
- `--dawn-gold`: #f5b642
- `--dawn-amber`: #ffcc68
- `--dawn-ivory`: #f4efe5
- `--dawn-muted`: #9fb2c2
- `--dawn-success`: #49d38a
- `--dawn-danger`: #ff6b5f

Typography:
- Editorial serif for major headlines
- Clean sans-serif for UI, labels, tables
- Wide letterspacing for eyebrow labels

Layout:
- generous negative space
- cinematic hero
- glass panels with subtle borders
- precise line overlays
- restrained motion
- mobile designed, not merely stacked

## 9. Security and Compliance Requirements

MVP basics:
- password hashing
- session auth
- prepared statements
- server-side validation
- CSRF token for state-changing admin/partner actions where practical
- `.htaccess` deny access to `/app` and `/data`
- no API keys committed
- config file outside public directory
- privacy and disclaimer copy visible
- admin/partner portals require login

## 10. Required Deliverables

Create a complete implementation with:
- `/public/index.php`
- `/public/discover.php` or integrated discovery UI
- `/public/thank-you.php`
- `/public/packet.php`
- `/public/admin/login.php`
- `/public/admin/dashboard.php`
- `/public/admin/lead.php`
- `/public/admin/partners.php`
- `/public/admin/logout.php`
- `/public/partner/login.php`
- `/public/partner/dashboard.php`
- `/public/partner/logout.php`
- `/public/api/lead_submit.php`
- `/public/api/geocode.php`
- `/app/config.example.php`
- `/app/bootstrap.php`
- `/app/db.php`
- `/app/auth.php`
- `/app/lead_scoring.php`
- `/app/functions.php`
- `/app/deliveries.php`
- `/schema.sqlite.sql`
- `/schema.mysql.sql`
- `/README.md`
- `/docs/APP_BUILDER_SPEC.md`
- `/docs/ROUTING_RULES.md`
- `/docs/PACKET_FORMATS.md`
- `/docs/DEPLOYMENT.md`

## 11. Completion Gate

Do not mark complete until:
- public landing page looks premium and specific to DawnPath
- discovery flow captures all four scenarios
- map/geocode affordance exists
- lead submission creates a stored lead
- scoring creates score, confidence, grade, route category, and assessment summary
- auto-route threshold logic exists
- admin can see, review, and route leads
- partner can see assigned leads
- owner packet and partner packet can be opened/downloaded via print to PDF
- the site states that findings are preliminary and confidence-scored
- PHP syntax lint passes
- README includes deployment steps for cPanel shared hosting

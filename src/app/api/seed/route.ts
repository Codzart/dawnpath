import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  scoreLead,
  decideRoute,
  type Scenario,
  type ScoringResult,
  type RouteDecision,
  type PartnerForRouting,
  type LeadInput,
} from "@/lib/scoring";
import crypto from "node:crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

function generatePublicId(seed: number): string {
  const d = new Date();
  // Vary the date slightly per lead so IDs differ even within a single
  // seeding pass.
  d.setUTCMinutes(d.getUTCMinutes() - seed);
  const ymd =
    `${d.getUTCFullYear()}` +
    `${String(d.getUTCMonth() + 1).padStart(2, "0")}` +
    `${String(d.getUTCDate()).padStart(2, "0")}`;
  const rand = crypto
    .createHash("md5")
    .update(`${seed}-${Math.random()}`)
    .digest("hex")
    .slice(0, 6);
  return `DPL-${ymd}-${rand}`;
}

interface PartnerSeed {
  name: string;
  partnerType: string;
  territory: string;
  email: string;
  loginEmail: string;
  autoRouteEnabled: boolean;
  autoRouteIfAbove: number;
  acceptedScenarios: Scenario[];
}

const PARTNER_SEEDS: PartnerSeed[] = [
  {
    name: "Veridian Energy Partners",
    partnerType: "commercial_ci",
    territory: "TX, OK, LA",
    email: "ops@veridian-energy.com",
    loginEmail: "ops@veridian-energy.com",
    autoRouteEnabled: true,
    autoRouteIfAbove: 75,
    acceptedScenarios: ["warehouse", "commercial"],
  },
  {
    name: "Helios C&I Solutions",
    partnerType: "commercial_ci",
    territory: "CA, NV, AZ",
    email: "hello@helios-ci.com",
    loginEmail: "hello@helios-ci.com",
    autoRouteEnabled: true,
    autoRouteIfAbove: 80,
    acceptedScenarios: ["warehouse", "commercial"],
  },
  {
    name: "Summit Residential Solar",
    partnerType: "residential_installer",
    territory: "TX, CO",
    email: "contact@summit-residential.com",
    loginEmail: "contact@summit-residential.com",
    autoRouteEnabled: true,
    autoRouteIfAbove: 70,
    acceptedScenarios: ["residential"],
  },
  {
    name: "NorthRidge Multi-Family Solar",
    partnerType: "multi_unit_partner",
    territory: "OR, WA, CA",
    email: "projects@northridge-mfu.com",
    loginEmail: "projects@northridge-mfu.com",
    autoRouteEnabled: true,
    autoRouteIfAbove: 78,
    acceptedScenarios: ["multi_unit"],
  },
  {
    name: "Aurora Lightweight Solar",
    partnerType: "specialty_lightweight",
    territory: "National",
    email: "engineering@aurora-lightweight.com",
    loginEmail: "engineering@aurora-lightweight.com",
    autoRouteEnabled: true,
    autoRouteIfAbove: 85,
    acceptedScenarios: ["warehouse", "commercial", "multi_unit"],
  },
  {
    name: "Cedar Carports & EV",
    partnerType: "carport_ev_storage",
    territory: "TX, FL, GA",
    email: "estimates@cedar-carports.com",
    loginEmail: "estimates@cedar-carports.com",
    autoRouteEnabled: false,
    autoRouteIfAbove: 80,
    acceptedScenarios: ["warehouse", "commercial"],
  },
];

interface LeadSeed {
  // Identity
  rawQuery: string;
  scenario: Scenario;
  source: string;
  // Contact
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  contactRole?: string;
  consentToContact: boolean;
  consentToRoute: boolean;
  // Property
  propertyName: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  lat: number;
  lng: number;
  // Property attributes
  propertyType: string;
  roofType: string;
  yearBuilt: number;
  buildingSqft: number;
  lotSqft: number;
  estimatedRoofAreaSqft: number;
  estimatedUsableAreaSqft: number;
  estimatedSolarKwdc: number;
  estimatedAnnualKwh: number;
  estimatedAnnualValue: number;
  estimatedCarbonOffsetTons: number;
  priorSolarAttempt: boolean;
  // Blockers
  blockerRoofWeight: boolean;
  blockerStructural: boolean;
  blockerRacking: boolean;
  blockerCrane: boolean;
  blockerMembrane: boolean;
  blockerShade: boolean;
  // Override status + assigned partner name (manual override; if undefined and
  // decideRoute auto-routes, status=auto_routed)
  overrideStatus?:
    | "review_hold"
    | "auto_routed"
    | "routed"
    | "qualified"
    | "disqualified"
    | "in_progress"
    | "proposal_submitted"
    | "won";
  overridePartnerName?: string;
}

const LEAD_SEEDS: LeadSeed[] = [
  // 1 — Warehouse, TX, auto_routed → Veridian
  {
    rawQuery: "1200 Logistics Pkwy, Dallas, TX 75247",
    scenario: "warehouse",
    source: "website",
    contactName: "Marcus Reilly",
    contactEmail: "m.reilly@innovatech-logistics.com",
    contactPhone: "+1 512-555-0142",
    contactRole: "Facilities Director",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Innovatech Logistics Center",
    address: "1200 Logistics Pkwy",
    city: "Dallas",
    state: "TX",
    postalCode: "75247",
    country: "US",
    lat: 32.7934,
    lng: -96.8055,
    propertyType: "Industrial / Warehouse",
    roofType: "TPO Low-Slope Membrane",
    yearBuilt: 2014,
    buildingSqft: 80000,
    lotSqft: 192000,
    estimatedRoofAreaSqft: 73600,
    estimatedUsableAreaSqft: 57000,
    estimatedSolarKwdc: 570,
    estimatedAnnualKwh: 826500,
    estimatedAnnualValue: 99180,
    estimatedCarbonOffsetTons: 570,
    priorSolarAttempt: false,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
  },
  // 2 — Residential, CO, auto_routed → Summit
  {
    rawQuery: "45 Maple Court, Boulder, CO 80302",
    scenario: "residential",
    source: "referral",
    contactName: "Emily Carter",
    contactEmail: "emily.carter@gmail.com",
    contactPhone: "+1 303-555-0123",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Carter Estate",
    address: "45 Maple Court",
    city: "Boulder",
    state: "CO",
    postalCode: "80302",
    country: "US",
    lat: 40.015,
    lng: -105.2705,
    propertyType: "Single-Family Detached",
    roofType: "Asphalt Shingle",
    yearBuilt: 2011,
    buildingSqft: 8500,
    lotSqft: 25000,
    estimatedRoofAreaSqft: 7800,
    estimatedUsableAreaSqft: 7000,
    estimatedSolarKwdc: 70,
    estimatedAnnualKwh: 101500,
    estimatedAnnualValue: 24360,
    estimatedCarbonOffsetTons: 70,
    priorSolarAttempt: false,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
  },
  // 3 — Multi-Unit, OR, auto_routed → NorthRidge
  {
    rawQuery: "1200 Cedar Ave, Portland, OR 97212",
    scenario: "multi_unit",
    source: "partner",
    contactName: "Daniel Osei",
    contactEmail: "daniel@cedarcommons.com",
    contactPhone: "+1 503-555-0177",
    contactRole: "Property Manager",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Cedar Commons Apartments",
    address: "1200 Cedar Ave",
    city: "Portland",
    state: "OR",
    postalCode: "97212",
    country: "US",
    lat: 45.5318,
    lng: -122.655,
    propertyType: "Multi-Family Residential",
    roofType: "Built-Up Gravel",
    yearBuilt: 1998,
    buildingSqft: 36000,
    lotSqft: 50000,
    estimatedRoofAreaSqft: 33000,
    estimatedUsableAreaSqft: 26000,
    estimatedSolarKwdc: 260,
    estimatedAnnualKwh: 377000,
    estimatedAnnualValue: 45240,
    estimatedCarbonOffsetTons: 260,
    priorSolarAttempt: false,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
  },
  // 4 — Warehouse, TX, review_hold (score below 70)
  {
    rawQuery: "210 Old Mill Rd, Houston, TX 77040",
    scenario: "warehouse",
    source: "phone",
    contactName: "Sandra Lin",
    contactEmail: "sandra@oldmillstorage.com",
    contactPhone: "+1 713-555-0144",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Old Mill Storage",
    address: "210 Old Mill Rd",
    city: "Houston",
    state: "TX",
    postalCode: "77040",
    country: "US",
    lat: 29.8362,
    lng: -95.4585,
    propertyType: "Industrial / Warehouse",
    roofType: "Modified Bitumen",
    yearBuilt: 1985,
    buildingSqft: 12000,
    lotSqft: 24000,
    estimatedRoofAreaSqft: 10800,
    estimatedUsableAreaSqft: 6000,
    estimatedSolarKwdc: 60,
    estimatedAnnualKwh: 87000,
    estimatedAnnualValue: 7000,
    estimatedCarbonOffsetTons: 60,
    priorSolarAttempt: false,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
  },
  // 5 — Commercial, MA, review_hold (missing routing consent)
  {
    rawQuery: "75 State St, Boston, MA 02109",
    scenario: "commercial",
    source: "website",
    contactName: "James Whitman",
    contactEmail: "jwhitman@meridian-boston.com",
    contactPhone: "+1 617-555-0150",
    contactRole: "Building Owner",
    consentToContact: true,
    consentToRoute: false,
    propertyName: "Meridian Commerce Center",
    address: "75 State St",
    city: "Boston",
    state: "MA",
    postalCode: "02109",
    country: "US",
    lat: 42.3588,
    lng: -71.0568,
    propertyType: "Commercial / Mixed-Use",
    roofType: "Modified Bitumen",
    yearBuilt: 2005,
    buildingSqft: 35000,
    lotSqft: 52500,
    estimatedRoofAreaSqft: 31000,
    estimatedUsableAreaSqft: 24000,
    estimatedSolarKwdc: 240,
    estimatedAnnualKwh: 348000,
    estimatedAnnualValue: 41760,
    estimatedCarbonOffsetTons: 240,
    priorSolarAttempt: false,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
  },
  // 6 — Residential, CO, review_hold (low score)
  {
    rawQuery: "12 Birch St, Denver, CO 80205",
    scenario: "residential",
    source: "direct",
    contactName: "Olivia Park",
    contactEmail: "olivia.park@example.com",
    contactPhone: "+1 720-555-0119",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Park Residence",
    address: "12 Birch St",
    city: "Denver",
    state: "CO",
    postalCode: "80205",
    country: "US",
    lat: 39.7619,
    lng: -104.9617,
    propertyType: "Single-Family Detached",
    roofType: "Asphalt Shingle",
    yearBuilt: 1962,
    buildingSqft: 1500,
    lotSqft: 4500,
    estimatedRoofAreaSqft: 1300,
    estimatedUsableAreaSqft: 950,
    estimatedSolarKwdc: 9.5,
    estimatedAnnualKwh: 13775,
    estimatedAnnualValue: 1653,
    estimatedCarbonOffsetTons: 9,
    priorSolarAttempt: false,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
  },
  // 7 — Multi-Unit, OR, review_hold (dual structural blocker)
  {
    rawQuery: "340 Brookside Dr, Eugene, OR 97401",
    scenario: "multi_unit",
    source: "referral",
    contactName: "Karen Vale",
    contactEmail: "karen@brookside-mgmt.com",
    contactPhone: "+1 541-555-0162",
    contactRole: "HOA President",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Brookside Apartments",
    address: "340 Brookside Dr",
    city: "Eugene",
    state: "OR",
    postalCode: "97401",
    country: "US",
    lat: 44.0521,
    lng: -123.0868,
    propertyType: "Multi-Family Residential",
    roofType: "Built-Up Gravel",
    yearBuilt: 1972,
    buildingSqft: 28000,
    lotSqft: 40000,
    estimatedRoofAreaSqft: 25000,
    estimatedUsableAreaSqft: 18000,
    estimatedSolarKwdc: 180,
    estimatedAnnualKwh: 261000,
    estimatedAnnualValue: 31320,
    estimatedCarbonOffsetTons: 180,
    priorSolarAttempt: false,
    blockerRoofWeight: true,
    blockerStructural: true,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
  },
  // 8 — Warehouse, TN, in_progress (Veridian)
  {
    rawQuery: "9500 Distribution Way, Memphis, TN 38118",
    scenario: "warehouse",
    source: "website",
    contactName: "Robert Chen",
    contactEmail: "rchen@mid-south-dist.com",
    contactPhone: "+1 901-555-0133",
    contactRole: "VP Operations",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Mid-South Distribution Center",
    address: "9500 Distribution Way",
    city: "Memphis",
    state: "TN",
    postalCode: "38118",
    country: "US",
    lat: 35.0477,
    lng: -89.9346,
    propertyType: "Industrial / Warehouse",
    roofType: "Standing Seam Metal",
    yearBuilt: 2010,
    buildingSqft: 55000,
    lotSqft: 132000,
    estimatedRoofAreaSqft: 50000,
    estimatedUsableAreaSqft: 40000,
    estimatedSolarKwdc: 400,
    estimatedAnnualKwh: 580000,
    estimatedAnnualValue: 69600,
    estimatedCarbonOffsetTons: 400,
    priorSolarAttempt: false,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
    overrideStatus: "in_progress",
    overridePartnerName: "Veridian Energy Partners",
  },
  // 9 — Commercial, AZ, in_progress (Helios)
  {
    rawQuery: "1500 Desert Ridge Dr, Phoenix, AZ 85032",
    scenario: "commercial",
    source: "partner",
    contactName: "Lucia Romano",
    contactEmail: "lucia@romano-retail.com",
    contactPhone: "+1 602-555-0166",
    contactRole: "Owner",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Romano Retail Center",
    address: "1500 Desert Ridge Dr",
    city: "Phoenix",
    state: "AZ",
    postalCode: "85032",
    country: "US",
    lat: 33.5722,
    lng: -111.9979,
    propertyType: "Commercial / Mixed-Use",
    roofType: "TPO Low-Slope Membrane",
    yearBuilt: 2016,
    buildingSqft: 28000,
    lotSqft: 50000,
    estimatedRoofAreaSqft: 25000,
    estimatedUsableAreaSqft: 19000,
    estimatedSolarKwdc: 190,
    estimatedAnnualKwh: 275500,
    estimatedAnnualValue: 33060,
    estimatedCarbonOffsetTons: 190,
    priorSolarAttempt: false,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
    overrideStatus: "in_progress",
    overridePartnerName: "Helios C&I Solutions",
  },
  // 10 — Commercial, CA, proposal_submitted (Helios)
  {
    rawQuery: "800 Wilshire Blvd, Los Angeles, CA 90017",
    scenario: "commercial",
    source: "direct",
    contactName: "Henry Wallace",
    contactEmail: "hwallace@wilshire-plaza.com",
    contactPhone: "+1 213-555-0145",
    contactRole: "Asset Manager",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Wilshire Plaza Offices",
    address: "800 Wilshire Blvd",
    city: "Los Angeles",
    state: "CA",
    postalCode: "90017",
    country: "US",
    lat: 34.0493,
    lng: -118.2576,
    propertyType: "Commercial / Mixed-Use",
    roofType: "Modified Bitumen",
    yearBuilt: 2002,
    buildingSqft: 40000,
    lotSqft: 60000,
    estimatedRoofAreaSqft: 36000,
    estimatedUsableAreaSqft: 28000,
    estimatedSolarKwdc: 280,
    estimatedAnnualKwh: 406000,
    estimatedAnnualValue: 48720,
    estimatedCarbonOffsetTons: 280,
    priorSolarAttempt: true,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
    overrideStatus: "proposal_submitted",
    overridePartnerName: "Helios C&I Solutions",
  },
  // 11 — Warehouse, FL, won (Cedar Carports — manual override)
  {
    rawQuery: "4400 Tradeport Dr, Orlando, FL 32827",
    scenario: "warehouse",
    source: "referral",
    contactName: "Angela Brooks",
    contactEmail: "a.brooks@tradeport-fl.com",
    contactPhone: "+1 407-555-0122",
    contactRole: "Director of Facilities",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Tradeport Logistics Hub",
    address: "4400 Tradeport Dr",
    city: "Orlando",
    state: "FL",
    postalCode: "32827",
    country: "US",
    lat: 28.4312,
    lng: -81.3081,
    propertyType: "Industrial / Warehouse",
    roofType: "TPO Low-Slope Membrane",
    yearBuilt: 2019,
    buildingSqft: 90000,
    lotSqft: 225000,
    estimatedRoofAreaSqft: 82000,
    estimatedUsableAreaSqft: 64000,
    estimatedSolarKwdc: 640,
    estimatedAnnualKwh: 928000,
    estimatedAnnualValue: 111360,
    estimatedCarbonOffsetTons: 640,
    priorSolarAttempt: false,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: false,
    overrideStatus: "won",
    overridePartnerName: "Cedar Carports & EV",
  },
  // 12 — Residential, GA, disqualified
  {
    rawQuery: "88 Pinegrove Ln, Atlanta, GA 30319",
    scenario: "residential",
    source: "phone",
    contactName: "Marcus Delgado",
    contactEmail: "mdelgado@pinegrove.org",
    contactPhone: "+1 404-555-0188",
    consentToContact: true,
    consentToRoute: true,
    propertyName: "Delgado Residence",
    address: "88 Pinegrove Ln",
    city: "Atlanta",
    state: "GA",
    postalCode: "30319",
    country: "US",
    lat: 33.8753,
    lng: -84.3733,
    propertyType: "Single-Family Detached",
    roofType: "Wood Shake",
    yearBuilt: 1955,
    buildingSqft: 2200,
    lotSqft: 6600,
    estimatedRoofAreaSqft: 1900,
    estimatedUsableAreaSqft: 1200,
    estimatedSolarKwdc: 12,
    estimatedAnnualKwh: 17400,
    estimatedAnnualValue: 2088,
    estimatedCarbonOffsetTons: 12,
    priorSolarAttempt: true,
    blockerRoofWeight: false,
    blockerStructural: false,
    blockerRacking: false,
    blockerCrane: false,
    blockerMembrane: false,
    blockerShade: true,
    overrideStatus: "disqualified",
  },
];

// --- POST /api/seed ---
export async function POST(_req: NextRequest) {
  try {
    // Idempotency check.
    const existingPartners = await db.partner.count();
    if (existingPartners > 0) {
      return NextResponse.json(
        { seeded: false, message: "already_seeded" },
        { status: 200 }
      );
    }

    // --- Seed partners ---
    const passwordHash = hashPassword("demo1234");
    const partnerIdByName: Record<string, string> = {};

    // --- Seed admin account ---
    await db.admin.create({
      data: {
        email: "admin@dawnpath.solar",
        passwordHash: hashPassword("admin1234"),
      },
    });

    for (const seed of PARTNER_SEEDS) {
      const created = await db.partner.create({
        data: {
          name: seed.name,
          partnerType: seed.partnerType,
          territory: seed.territory,
          email: seed.email,
          loginEmail: seed.loginEmail,
          passwordHash,
          active: true,
          autoRouteEnabled: seed.autoRouteEnabled,
          autoRouteIfAbove: seed.autoRouteIfAbove,
          acceptedScenariosJson: JSON.stringify(seed.acceptedScenarios),
        },
      });
      partnerIdByName[seed.name] = created.id;

      await db.auditLog.create({
        data: {
          actorType: "system",
          actorId: null,
          action: "partner_created",
          leadId: null,
          detailsJson: JSON.stringify({
            source: "seed",
            name: seed.name,
            partnerType: seed.partnerType,
            territory: seed.territory,
            autoRouteEnabled: seed.autoRouteEnabled,
            autoRouteIfAbove: seed.autoRouteIfAbove,
            acceptedScenarios: seed.acceptedScenarios,
          }),
        },
      });
    }

    // Load all partners (active) for routing.
    const allPartners = await db.partner.findMany({ where: { active: true } });
    const partnersForRouting: PartnerForRouting[] = allPartners.map((p) => {
      let accepted: Scenario[] = [];
      try {
        const v = p.acceptedScenariosJson ? JSON.parse(p.acceptedScenariosJson) : [];
        if (Array.isArray(v)) accepted = v as Scenario[];
      } catch {
        accepted = [];
      }
      return {
        id: p.id,
        name: p.name,
        partnerType: p.partnerType,
        autoRouteEnabled: p.autoRouteEnabled,
        autoRouteIfAbove: p.autoRouteIfAbove,
        acceptedScenarios: accepted,
      };
    });

    // --- Seed leads ---
    let leadsCreated = 0;
    for (let i = 0; i < LEAD_SEEDS.length; i++) {
      const s = LEAD_SEEDS[i];
      const leadInput: LeadInput = {
        scenario: s.scenario,
        propertyType: s.propertyType,
        roofType: s.roofType,
        yearBuilt: s.yearBuilt,
        buildingSqft: s.buildingSqft,
        lotSqft: s.lotSqft,
        estimatedRoofAreaSqft: s.estimatedRoofAreaSqft,
        estimatedUsableAreaSqft: s.estimatedUsableAreaSqft,
        estimatedSolarKwdc: s.estimatedSolarKwdc,
        estimatedAnnualKwh: s.estimatedAnnualKwh,
        estimatedAnnualValue: s.estimatedAnnualValue,
        estimatedCarbonOffsetTons: s.estimatedCarbonOffsetTons,
        priorSolarAttempt: s.priorSolarAttempt,
        blockerRoofWeight: s.blockerRoofWeight,
        blockerStructural: s.blockerStructural,
        blockerRacking: s.blockerRacking,
        blockerCrane: s.blockerCrane,
        blockerMembrane: s.blockerMembrane,
        blockerShade: s.blockerShade,
        consentToContact: s.consentToContact,
        consentToRoute: s.consentToRoute,
        contactEmail: s.contactEmail,
        contactName: s.contactName,
        contactPhone: s.contactPhone,
        notes: undefined,
      };

      const scoringResult: ScoringResult = scoreLead(leadInput);
      const routeDecision: RouteDecision = decideRoute(
        scoringResult,
        partnersForRouting,
        s.scenario
      );

      // Determine final status + assigned partner.
      let finalStatus: string = routeDecision.autoRouted
        ? "auto_routed"
        : "review_hold";
      let assignedPartnerId: string | null = routeDecision.partnerId ?? null;

      if (s.overrideStatus) {
        finalStatus = s.overrideStatus;
      }
      if (s.overridePartnerName) {
        const pid = partnerIdByName[s.overridePartnerName];
        if (pid) assignedPartnerId = pid;
      }

      const publicId = generatePublicId(i);

      const created = await db.lead.create({
        data: {
          publicId,
          status: finalStatus,
          scenario: s.scenario,
          source: s.source,
          assignedPartnerId,
          autoRouteEligible: scoringResult.autoRouteEligible,
          autoRouteReason: scoringResult.autoRouteReason ?? null,
          score: scoringResult.score,
          confidence: scoringResult.confidence,
          opportunityGrade: scoringResult.opportunityGrade,
          routeCategory: scoringResult.routeCategory,
          recommendedPartnerType: scoringResult.recommendedPartnerType,
          assessmentSummary: scoringResult.assessmentSummary,
          scoreBreakdownJson: JSON.stringify(scoringResult.breakdown),
          // Contact
          contactName: s.contactName,
          contactEmail: s.contactEmail,
          contactPhone: s.contactPhone,
          contactRole: s.contactRole ?? null,
          consentToContact: s.consentToContact,
          consentToRoute: s.consentToRoute,
          // Property
          propertyName: s.propertyName,
          address: s.address,
          city: s.city,
          state: s.state,
          postalCode: s.postalCode,
          country: s.country,
          lat: s.lat,
          lng: s.lng,
          inputType: "street_address",
          rawQuery: s.rawQuery,
          // Property attributes
          propertyType: s.propertyType,
          website: null,
          businessPhone: null,
          roofType: s.roofType,
          yearBuilt: s.yearBuilt,
          buildingSqft: s.buildingSqft,
          lotSqft: s.lotSqft,
          estimatedRoofAreaSqft: s.estimatedRoofAreaSqft,
          estimatedUsableAreaSqft: s.estimatedUsableAreaSqft,
          estimatedSolarKwdc: s.estimatedSolarKwdc,
          estimatedAnnualKwh: s.estimatedAnnualKwh,
          estimatedAnnualValue: s.estimatedAnnualValue,
          estimatedCarbonOffsetTons: s.estimatedCarbonOffsetTons,
          priorSolarAttempt: s.priorSolarAttempt,
          // Blockers
          blockerRoofWeight: s.blockerRoofWeight,
          blockerStructural: s.blockerStructural,
          blockerRacking: s.blockerRacking,
          blockerCrane: s.blockerCrane,
          blockerMembrane: s.blockerMembrane,
          blockerShade: s.blockerShade,
          notes: null,
        },
      });

      await db.auditLog.create({
        data: {
          actorType: "system",
          actorId: null,
          action:
            finalStatus === "auto_routed"
              ? "lead_auto_routed"
              : finalStatus === "review_hold"
              ? "lead_created_review_hold"
              : `lead_seeded_status_${finalStatus}`,
          leadId: created.id,
          detailsJson: JSON.stringify({
            source: "seed",
            publicId,
            scenario: s.scenario,
            score: scoringResult.score,
            grade: scoringResult.opportunityGrade,
            confidence: scoringResult.confidence,
            finalStatus,
            assignedPartnerId,
            routeDecision,
          }),
        },
      });

      leadsCreated++;
    }

    return NextResponse.json({
      seeded: true,
      partnersCreated: PARTNER_SEEDS.length,
      leadsCreated,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

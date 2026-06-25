import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  scoreLead,
  decideRoute,
  type Scenario,
  type ScoringResult,
  type RouteDecision,
  type PartnerForRouting,
} from "@/lib/scoring";
import { detectInputType } from "@/lib/addressFinder";
import { getAuthFromRequest } from "@/lib/auth-server";
import crypto from "node:crypto";

// --- Helpers ---
function generatePublicId(): string {
  const d = new Date();
  const ymd =
    `${d.getUTCFullYear()}` +
    `${String(d.getUTCMonth() + 1).padStart(2, "0")}` +
    `${String(d.getUTCDate()).padStart(2, "0")}`;
  const rand = crypto.randomBytes(3).toString("hex"); // 6 hex chars
  return `DPL-${ymd}-${rand}`;
}

function isScenario(s: unknown): s is Scenario {
  return (
    s === "warehouse" ||
    s === "commercial" ||
    s === "residential" ||
    s === "multi_unit"
  );
}

function parseJsonArray(raw: string | null | undefined): unknown[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// --- GET /api/leads ---
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const scenario = searchParams.get("scenario") || undefined;
    const status = searchParams.get("status") || undefined;

    // Auth: partners can only see their own leads; admins see all;
    // unauthenticated requests see all (public discovery flow — but the
    // admin/partner dashboards check auth client-side before calling this).
    const auth = getAuthFromRequest(req);

    const where: { scenario?: string; status?: string; assignedPartnerId?: string | null } = {};
    if (scenario) where.scenario = scenario;
    if (status) where.status = status;
    if (auth?.role === "partner" && auth.partnerId) {
      where.assignedPartnerId = auth.partnerId;
    }

    const leads = await db.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { assignedPartner: true },
    });
    return NextResponse.json({ leads });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// --- POST /api/leads ---
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const scenarioRaw = body.scenario;
    if (!isScenario(scenarioRaw)) {
      return NextResponse.json(
        { error: "invalid_or_missing_scenario" },
        { status: 400 }
      );
    }
    const scenario: Scenario = scenarioRaw;

    const rawQuery: string | undefined =
      typeof body.rawQuery === "string"
        ? body.rawQuery
        : typeof body.address === "string"
        ? body.address
        : undefined;
    const detected = rawQuery ? detectInputType(rawQuery) : undefined;

    // Build scoring input from body (with sensible defaults).
    const scoringInput = {
      scenario,
      propertyType: body.propertyType,
      roofType: body.roofType,
      yearBuilt: typeof body.yearBuilt === "number" ? body.yearBuilt : undefined,
      buildingSqft:
        typeof body.buildingSqft === "number" ? body.buildingSqft : undefined,
      lotSqft: typeof body.lotSqft === "number" ? body.lotSqft : undefined,
      estimatedRoofAreaSqft:
        typeof body.estimatedRoofAreaSqft === "number"
          ? body.estimatedRoofAreaSqft
          : undefined,
      estimatedUsableAreaSqft:
        typeof body.estimatedUsableAreaSqft === "number"
          ? body.estimatedUsableAreaSqft
          : undefined,
      estimatedSolarKwdc:
        typeof body.estimatedSolarKwdc === "number"
          ? body.estimatedSolarKwdc
          : undefined,
      estimatedAnnualKwh:
        typeof body.estimatedAnnualKwh === "number"
          ? body.estimatedAnnualKwh
          : undefined,
      estimatedAnnualValue:
        typeof body.estimatedAnnualValue === "number"
          ? body.estimatedAnnualValue
          : undefined,
      estimatedCarbonOffsetTons:
        typeof body.estimatedCarbonOffsetTons === "number"
          ? body.estimatedCarbonOffsetTons
          : undefined,
      priorSolarAttempt: Boolean(body.priorSolarAttempt),
      blockerRoofWeight: Boolean(body.blockerRoofWeight),
      blockerStructural: Boolean(body.blockerStructural),
      blockerRacking: Boolean(body.blockerRacking),
      blockerCrane: Boolean(body.blockerCrane),
      blockerMembrane: Boolean(body.blockerMembrane),
      blockerShade: Boolean(body.blockerShade),
      consentToContact: Boolean(body.consentToContact),
      consentToRoute: Boolean(body.consentToRoute),
      contactEmail: body.contactEmail,
      contactName: body.contactName,
      contactPhone: body.contactPhone,
      notes: body.notes,
    };

    const scoringResult: ScoringResult = scoreLead(scoringInput);

    // Load active partners that accept this scenario.
    const allPartners = await db.partner.findMany({ where: { active: true } });
    const partnersForRouting: PartnerForRouting[] = allPartners
      .filter((p) => {
        const accepted = parseJsonArray(p.acceptedScenariosJson) as string[];
        return accepted.includes(scenario);
      })
      .map((p) => {
        const accepted = parseJsonArray(p.acceptedScenariosJson) as Scenario[];
        return {
          id: p.id,
          name: p.name,
          partnerType: p.partnerType,
          autoRouteEnabled: p.autoRouteEnabled,
          autoRouteIfAbove: p.autoRouteIfAbove,
          acceptedScenarios: accepted,
        };
      });

    const routeDecision: RouteDecision = decideRoute(
      scoringResult,
      partnersForRouting,
      scenario
    );

    const publicId = generatePublicId();
    const status = routeDecision.autoRouted ? "auto_routed" : "review_hold";

    const created = await db.lead.create({
      data: {
        publicId,
        status,
        scenario,
        source: typeof body.source === "string" ? body.source : "website",
        assignedPartnerId: routeDecision.partnerId ?? null,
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
        contactName: body.contactName ?? null,
        contactEmail: body.contactEmail ?? null,
        contactPhone: body.contactPhone ?? null,
        contactRole: body.contactRole ?? null,
        consentToContact: Boolean(body.consentToContact),
        consentToRoute: Boolean(body.consentToRoute),
        // Property
        propertyName: body.propertyName ?? null,
        address: body.address ?? null,
        city: body.city ?? null,
        state: body.state ?? null,
        postalCode: body.postalCode ?? null,
        country: typeof body.country === "string" ? body.country : "US",
        lat: typeof body.lat === "number" ? body.lat : null,
        lng: typeof body.lng === "number" ? body.lng : null,
        inputType: detected?.type ?? null,
        rawQuery: rawQuery ?? null,
        // Property attributes
        propertyType: body.propertyType ?? null,
        website: body.website ?? null,
        businessPhone: body.businessPhone ?? null,
        roofType: body.roofType ?? null,
        yearBuilt: typeof body.yearBuilt === "number" ? body.yearBuilt : null,
        buildingSqft:
          typeof body.buildingSqft === "number" ? body.buildingSqft : null,
        lotSqft: typeof body.lotSqft === "number" ? body.lotSqft : null,
        estimatedRoofAreaSqft:
          typeof body.estimatedRoofAreaSqft === "number"
            ? body.estimatedRoofAreaSqft
            : null,
        estimatedUsableAreaSqft:
          typeof body.estimatedUsableAreaSqft === "number"
            ? body.estimatedUsableAreaSqft
            : null,
        estimatedSolarKwdc:
          typeof body.estimatedSolarKwdc === "number"
            ? body.estimatedSolarKwdc
            : null,
        estimatedAnnualKwh:
          typeof body.estimatedAnnualKwh === "number"
            ? body.estimatedAnnualKwh
            : null,
        estimatedAnnualValue:
          typeof body.estimatedAnnualValue === "number"
            ? body.estimatedAnnualValue
            : null,
        estimatedCarbonOffsetTons:
          typeof body.estimatedCarbonOffsetTons === "number"
            ? body.estimatedCarbonOffsetTons
            : null,
        priorSolarAttempt: Boolean(body.priorSolarAttempt),
        // Blockers
        blockerRoofWeight: Boolean(body.blockerRoofWeight),
        blockerStructural: Boolean(body.blockerStructural),
        blockerRacking: Boolean(body.blockerRacking),
        blockerCrane: Boolean(body.blockerCrane),
        blockerMembrane: Boolean(body.blockerMembrane),
        blockerShade: Boolean(body.blockerShade),
        notes: body.notes ?? null,
      },
      include: { assignedPartner: true },
    });

    // Audit log entry.
    await db.auditLog.create({
      data: {
        actorType: "system",
        actorId: null,
        action: routeDecision.autoRouted
          ? "lead_auto_routed"
          : "lead_created_review_hold",
        leadId: created.id,
        detailsJson: JSON.stringify({
          publicId,
          scenario,
          score: scoringResult.score,
          grade: scoringResult.opportunityGrade,
          confidence: scoringResult.confidence,
          routeDecision,
          detectedInputType: detected?.type ?? null,
        }),
      },
    });

    return NextResponse.json(
      { lead: created, scoringResult, routeDecision },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

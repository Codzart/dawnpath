import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAuthFromRequest } from "@/lib/auth-server";

// --- GET /api/leads/[id] ---
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const lead = await db.lead.findUnique({
      where: { id },
      include: {
        assignedPartner: true,
        auditLogs: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!lead) {
      return NextResponse.json({ error: "lead_not_found" }, { status: 404 });
    }

    // Access control: partners can only view their own assigned leads.
    // Admins and unauthenticated (owner packet) can view.
    const auth = getAuthFromRequest(req);
    if (auth?.role === "partner" && auth.partnerId) {
      if (lead.assignedPartnerId !== auth.partnerId) {
        return NextResponse.json({ error: "forbidden" }, { status: 403 });
      }
    }

    return NextResponse.json({ lead });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// --- PATCH /api/leads/[id] ---
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Access control: only admins can update leads.
    const auth = getAuthFromRequest(req);
    if (!auth || auth.role !== "admin") {
      return NextResponse.json({ error: "forbidden: admin access required" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));

    const existing = await db.lead.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "lead_not_found" }, { status: 404 });
    }

    // Build update payload from permitted fields.
    const data: Record<string, unknown> = {};
    const allowedKeys: Array<string> = [
      "status",
      "scenario",
      "source",
      "assignedPartnerId",
      "contactName",
      "contactEmail",
      "contactPhone",
      "contactRole",
      "consentToContact",
      "consentToRoute",
      "propertyName",
      "address",
      "city",
      "state",
      "postalCode",
      "country",
      "lat",
      "lng",
      "inputType",
      "rawQuery",
      "propertyType",
      "website",
      "businessPhone",
      "roofType",
      "yearBuilt",
      "buildingSqft",
      "lotSqft",
      "estimatedRoofAreaSqft",
      "estimatedUsableAreaSqft",
      "estimatedSolarKwdc",
      "estimatedAnnualKwh",
      "estimatedAnnualValue",
      "estimatedCarbonOffsetTons",
      "priorSolarAttempt",
      "blockerRoofWeight",
      "blockerStructural",
      "blockerRacking",
      "blockerCrane",
      "blockerMembrane",
      "blockerShade",
      "notes",
      "autoRouteEligible",
      "autoRouteReason",
      "score",
      "confidence",
      "opportunityGrade",
      "routeCategory",
      "recommendedPartnerType",
      "assessmentSummary",
      "scoreBreakdownJson",
      "packetJson",
    ];

    const changedKeys: string[] = [];
    for (const key of allowedKeys) {
      if (key in body) {
        // Treat assignedPartnerId empty string as null.
        if (key === "assignedPartnerId" && body[key] === "") {
          data[key] = null;
        } else {
          data[key] = body[key];
        }
        changedKeys.push(key);
      }
    }

    const updated = await db.lead.update({
      where: { id },
      data,
      include: { assignedPartner: true },
    });

    await db.auditLog.create({
      data: {
        actorType: "admin",
        actorId: null,
        action: "lead_updated",
        leadId: id,
        detailsJson: JSON.stringify({
          changedFields: changedKeys,
          before: pick(existing, changedKeys),
          after: pick(updated, changedKeys),
        }),
      },
    });

    return NextResponse.json({ lead: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function pick(obj: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    if (k in obj) out[k] = obj[k];
  }
  return out;
}

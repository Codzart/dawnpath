import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAuthFromRequest } from "@/lib/auth-server";

type RouteAction =
  | "approve_route"
  | "assign_partner"
  | "review_hold"
  | "qualified"
  | "disqualified";

function isRouteAction(a: unknown): a is RouteAction {
  return (
    a === "approve_route" ||
    a === "assign_partner" ||
    a === "review_hold" ||
    a === "qualified" ||
    a === "disqualified"
  );
}

// --- POST /api/leads/[id]/route-action ---
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Access control: only admins can approve or direct routing decisions.
    const auth = getAuthFromRequest(req);
    if (!auth || auth.role !== "admin") {
      return NextResponse.json(
        { error: "forbidden: admin access required to route leads" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (!isRouteAction(action)) {
      return NextResponse.json(
        { error: "invalid_action" },
        { status: 400 }
      );
    }

    const existing = await db.lead.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "lead_not_found" }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    let actionLabel: string = action;

    if (action === "approve_route") {
      // Approve the recommended/auto-route-eligible path.
      // Keep current assignedPartnerId if set; otherwise leave unassigned.
      data.status = "routed";
      data.autoRouteEligible = true;
      actionLabel = "route_approved";
    } else if (action === "assign_partner") {
      const partnerId = typeof body.partnerId === "string" ? body.partnerId : null;
      if (!partnerId) {
        return NextResponse.json(
          { error: "partnerId_required_for_assign_partner" },
          { status: 400 }
        );
      }
      const partner = await db.partner.findUnique({ where: { id: partnerId } });
      if (!partner) {
        return NextResponse.json(
          { error: "partner_not_found" },
          { status: 404 }
        );
      }
      data.assignedPartnerId = partnerId;
      data.status = "routed";
      actionLabel = "partner_manually_assigned";
    } else if (action === "review_hold") {
      data.status = "review_hold";
      actionLabel = "route_held_for_review";
    } else if (action === "qualified") {
      data.status = "qualified";
      actionLabel = "lead_qualified";
    } else if (action === "disqualified") {
      data.status = "disqualified";
      actionLabel = "lead_disqualified";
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
        action: actionLabel,
        leadId: id,
        detailsJson: JSON.stringify({
          action,
          partnerId: body.partnerId ?? null,
          previousStatus: existing.status,
          previousAssignedPartnerId: existing.assignedPartnerId,
          newStatus: data.status,
          newAssignedPartnerId: data.assignedPartnerId ?? existing.assignedPartnerId,
        }),
      },
    });

    return NextResponse.json({ lead: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

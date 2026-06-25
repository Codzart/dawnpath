import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// --- PATCH /api/partners/[id] ---
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));

    const existing = await db.partner.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "partner_not_found" }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    const changedKeys: string[] = [];

    if (typeof body.name === "string") {
      data.name = body.name.trim();
      changedKeys.push("name");
    }
    if (typeof body.territory === "string") {
      data.territory = body.territory.trim();
      changedKeys.push("territory");
    }
    if (typeof body.active === "boolean") {
      data.active = body.active;
      changedKeys.push("active");
    }
    if (typeof body.autoRouteEnabled === "boolean") {
      data.autoRouteEnabled = body.autoRouteEnabled;
      changedKeys.push("autoRouteEnabled");
    }
    if (typeof body.autoRouteIfAbove === "number") {
      data.autoRouteIfAbove = body.autoRouteIfAbove;
      changedKeys.push("autoRouteIfAbove");
    }
    if (typeof body.email === "string") {
      data.email = body.email.trim();
      changedKeys.push("email");
    }
    if (Array.isArray(body.acceptedScenarios)) {
      const acceptedScenarios = body.acceptedScenarios.filter(
        (s: unknown) => typeof s === "string"
      );
      data.acceptedScenariosJson = JSON.stringify(acceptedScenarios);
      changedKeys.push("acceptedScenariosJson");
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "no_fields_to_update" },
        { status: 400 }
      );
    }

    const updated = await db.partner.update({ where: { id }, data });

    await db.auditLog.create({
      data: {
        actorType: "admin",
        actorId: null,
        action: "partner_updated",
        leadId: null,
        detailsJson: JSON.stringify({
          partnerId: id,
          changedFields: changedKeys,
        }),
      },
    });

    const { passwordHash: _omit, ...safe } = updated;
    return NextResponse.json({ partner: safe });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

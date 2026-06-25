import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import crypto from "node:crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

// --- GET /api/partners ---
export async function GET() {
  try {
    const partners = await db.partner.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { leads: true } },
      },
    });

    const result = partners.map((p) => {
      let acceptedScenarios: string[] = [];
      try {
        const v = p.acceptedScenariosJson ? JSON.parse(p.acceptedScenariosJson) : [];
        if (Array.isArray(v)) acceptedScenarios = v as string[];
      } catch {
        acceptedScenarios = [];
      }
      // Omit passwordHash from response.
      const { passwordHash: _omitHash, ...safe } = p;
      return {
        ...safe,
        acceptedScenarios,
        leadCount: p._count.leads,
      };
    });

    return NextResponse.json({ partners: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// --- POST /api/partners ---
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const partnerType =
      typeof body.partnerType === "string" ? body.partnerType.trim() : "";
    const territory =
      typeof body.territory === "string" ? body.territory.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const loginEmail =
      typeof body.loginEmail === "string" ? body.loginEmail.trim() : "";
    const password =
      typeof body.password === "string" ? body.password : "demo1234";

    if (!name || !partnerType || !loginEmail) {
      return NextResponse.json(
        { error: "missing_required_fields" },
        { status: 400 }
      );
    }

    const autoRouteEnabled = Boolean(body.autoRouteEnabled);
    const autoRouteIfAbove =
      typeof body.autoRouteIfAbove === "number"
        ? body.autoRouteIfAbove
        : 85;

    const acceptedScenarios: string[] = Array.isArray(body.acceptedScenarios)
      ? body.acceptedScenarios.filter((s: unknown) => typeof s === "string")
      : [];

    const passwordHash = hashPassword(password);
    const acceptedScenariosJson = JSON.stringify(acceptedScenarios);

    // Unique login email check.
    const existing = await db.partner.findUnique({
      where: { loginEmail },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "login_email_already_registered" },
        { status: 409 }
      );
    }

    const created = await db.partner.create({
      data: {
        name,
        partnerType,
        territory,
        email,
        loginEmail,
        passwordHash,
        active: true,
        autoRouteEnabled,
        autoRouteIfAbove,
        acceptedScenariosJson,
      },
    });

    await db.auditLog.create({
      data: {
        actorType: "admin",
        actorId: null,
        action: "partner_created",
        leadId: null,
        detailsJson: JSON.stringify({
          partnerId: created.id,
          name,
          partnerType,
          territory,
          autoRouteEnabled,
          autoRouteIfAbove,
          acceptedScenarios,
        }),
      },
    });

    const { passwordHash: _omit, ...safe } = created;
    return NextResponse.json(
      {
        partner: {
          ...safe,
          acceptedScenarios,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

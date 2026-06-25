import { NextRequest, NextResponse } from "next/server";
import { authenticatePartner, authenticateAdmin } from "@/lib/auth-server";

// POST /api/auth/login
// Body: { email, password, role: "partner" | "admin" }
// Returns: { user, token }
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email: string = (body.email || "").toString().trim().toLowerCase();
    const password: string = (body.password || "").toString();
    const role: "partner" | "admin" = body.role === "admin" ? "admin" : "partner";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const result =
      role === "admin"
        ? await authenticateAdmin(email, password)
        : await authenticatePartner(email, password);

    if (!result) {
      return NextResponse.json(
        { error: "Invalid credentials. Please check your email and password." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      user: result.user,
      token: result.token,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

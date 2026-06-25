import { NextRequest, NextResponse } from "next/server";
import { getAuthFromRequest } from "@/lib/auth-server";

// GET /api/auth/me
// Returns the current authenticated user based on the Bearer token.
// Used by the client to verify the session is still valid on app load.
export async function GET(req: NextRequest) {
  const payload = getAuthFromRequest(req);
  if (!payload) {
    return NextResponse.json({ user: null, authenticated: false }, { status: 200 });
  }

  return NextResponse.json({
    user: {
      id: payload.sub,
      role: payload.role,
      email: payload.email,
      name: payload.name,
      partnerId: payload.partnerId || null,
      partnerType: payload.partnerType || null,
    },
    authenticated: true,
  });
}

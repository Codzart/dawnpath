import { NextResponse } from "next/server";

// POST /api/auth/logout
// Client-side logout is primarily clearing localStorage, but this endpoint
// exists for API completeness and future server-side session invalidation.
export async function POST() {
  return NextResponse.json({ success: true });
}

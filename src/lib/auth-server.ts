// DAWNPATH.SOLAR — Server-side auth utilities
//
// Simple JWT-like token system using HMAC-SHA256. Tokens are base64-encoded
// JSON with a signature. This is NOT production-grade crypto — it's a demo
// auth layer for the MVP. For production, use NextAuth.js or a real JWT lib.

import crypto from "node:crypto";
import { db } from "@/lib/db";

export interface TokenPayload {
  sub: string;       // user ID
  role: "admin" | "partner";
  email: string;
  name: string;
  partnerId?: string | null;
  partnerType?: string;
  iat: number;       // issued at (epoch seconds)
  exp: number;       // expiration (epoch seconds)
}

const SECRET = process.env.DAWNPATH_AUTH_SECRET || "dawnpath-dev-secret-change-in-production";
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function sign(payload: string): string {
  return crypto.createHmac("sha256", SECRET).update(payload).digest("hex");
}

export function createToken(payload: Omit<TokenPayload, "iat" | "exp">): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: TokenPayload = {
    ...payload,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const payloadJson = JSON.stringify(fullPayload);
  const payloadB64 = Buffer.from(payloadJson).toString("base64url");
  const signature = sign(payloadJson);
  return `${payloadB64}.${signature}`;
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const [payloadB64, signature] = token.split(".");
    if (!payloadB64 || !signature) return null;

    const payloadJson = Buffer.from(payloadB64, "base64url").toString("utf-8");
    const expectedSig = sign(payloadJson);

    // Constant-time comparison
    if (signature.length !== expectedSig.length) return null;
    const a = Buffer.from(signature);
    const b = Buffer.from(expectedSig);
    if (!crypto.timingSafeEqual(a, b)) return null;

    const payload = JSON.parse(payloadJson) as TokenPayload;

    // Check expiration
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) return null;

    return payload;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

/**
 * Extract and verify the bearer token from a Request's Authorization header.
 * Returns the TokenPayload if valid, or null if not authenticated.
 */
export function getAuthFromRequest(req: Request): TokenPayload | null {
  const authHeader = req.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/);
  if (!match) return null;
  return verifyToken(match[1]);
}

/**
 * Verify a partner login attempt. Returns a token + user object, or null.
 */
export async function authenticatePartner(
  email: string,
  password: string
): Promise<{ token: string; user: { id: string; role: "partner"; email: string; name: string; partnerId: string; partnerType: string } } | null> {
  const partner = await db.partner.findUnique({
    where: { loginEmail: email.toLowerCase() },
  });
  if (!partner) return null;
  if (!partner.active) return null;

  const passwordHash = hashPassword(password);
  if (partner.passwordHash !== passwordHash) return null;

  const token = createToken({
    sub: partner.id,
    role: "partner",
    email: partner.loginEmail,
    name: partner.name,
    partnerId: partner.id,
    partnerType: partner.partnerType,
  });

  return {
    token,
    user: {
      id: partner.id,
      role: "partner",
      email: partner.loginEmail,
      name: partner.name,
      partnerId: partner.id,
      partnerType: partner.partnerType,
    },
  };
}

/**
 * Verify an admin login attempt. Returns a token + user object, or null.
 */
export async function authenticateAdmin(
  email: string,
  password: string
): Promise<{ token: string; user: { id: string; role: "admin"; email: string; name: string } } | null> {
  const admin = await db.admin.findUnique({
    where: { email: email.toLowerCase() },
  });
  if (!admin) return null;

  const passwordHash = hashPassword(password);
  if (admin.passwordHash !== passwordHash) return null;

  const token = createToken({
    sub: admin.id,
    role: "admin",
    email: admin.email,
    name: "Administrator",
  });

  return {
    token,
    user: {
      id: admin.id,
      role: "admin",
      email: admin.email,
      name: "Administrator",
    },
  };
}

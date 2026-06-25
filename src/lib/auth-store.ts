"use client";

/**
 * DAWNPATH.SOLAR — Auth store
 *
 * Client-side auth state backed by Zustand + persist. The session token
 * (a signed JWT-like string) is stored in localStorage and sent to the
 * server via the `Authorization: Bearer <token>` header on every API call
 * that requires auth.
 *
 * Roles:
 *   - "admin"   — full access to all leads, partners, routing decisions
 *   - "partner" — access only to leads assigned to their partner account
 *
 * The token is validated server-side on every protected request via
 * /api/auth/me. If the token is invalid or expired, the user is logged out.
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type AuthRole = "admin" | "partner";

export interface AuthUser {
  id: string;
  role: AuthRole;
  email: string;
  name: string;
  partnerId?: string | null; // only for partner role
  partnerType?: string;      // only for partner role
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;

  login: (user: AuthUser, token: string) => void;
  logout: () => void;
  updateUser: (patch: Partial<AuthUser>) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,

      login: (user, token) => set({ user, token, isAuthenticated: true }),
      logout: () => set({ user: null, token: null, isAuthenticated: false }),
      updateUser: (patch) =>
        set((s) => (s.user ? { user: { ...s.user, ...patch } } : s)),
    }),
    {
      name: "dawnpath.auth",
      storage: createJSONStorage(() => localStorage),
    }
  )
);

/**
 * Helper: get the Authorization header value for API calls.
 * Returns an empty string if not authenticated.
 */
export function getAuthHeader(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = localStorage.getItem("dawnpath.auth");
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    const token = parsed?.state?.token;
    return token ? `Bearer ${token}` : "";
  } catch {
    return "";
  }
}

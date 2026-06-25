"use client";

/**
 * DAWNPATH.SOLAR — view-store
 *
 * Zustand store backing the single-route, multi-experience navigation model.
 * The visible route is always `/`, but the app switches between view states
 * (landing / discover / admin / partner / packet) via this store. Hash-based
 * deep-linking (handled in the root page) reads & writes `view`.
 *
 * `view` is persisted to localStorage so a refresh keeps the user in place.
 * The active locale is also mirrored here for tools that need it outside the
 * React tree (though LocaleProvider remains the source of truth for UI).
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type View = "landing" | "discover" | "admin" | "partner" | "packet" | "login";
export type PacketType = "owner" | "partner";
export type Locale = "en-US" | "en-GB" | "de-DE" | "fr-FR" | "ja-JP";

interface ViewState {
  view: View;
  activeLeadId: string | null;
  packetType: PacketType | null;
  scenario: string | null;
  locale: Locale | null;

  setView: (view: View) => void;
  openPacket: (leadId: string, type: PacketType) => void;
  setScenario: (scenario: string | null) => void;
  setLocale: (locale: Locale) => void;
  reset: () => void;
}

const initialState = {
  view: "landing" as View,
  activeLeadId: null as string | null,
  packetType: null as PacketType | null,
  scenario: null as string | null,
  locale: null as Locale | null,
};

export const useViewStore = create<ViewState>()(
  persist(
    (set) => ({
      ...initialState,
      setView: (view) => set({ view }),
      openPacket: (leadId, type) =>
        set({ view: "packet", activeLeadId: leadId, packetType: type }),
      setScenario: (scenario) => set({ scenario }),
      setLocale: (locale) => set({ locale }),
      reset: () => set({ ...initialState }),
    }),
    {
      name: "dawnpath.view",
      storage: createJSONStorage(() => localStorage),
      // Only persist the route-critical bits.
      partialize: (s) => ({
        view: s.view,
        locale: s.locale,
      }),
    }
  )
);

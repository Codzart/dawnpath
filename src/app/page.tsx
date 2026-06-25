"use client";

/**
 * DAWNPATH.SOLAR — root page
 *
 * Single user-visible route (`/`) per platform rules. View-state navigation
 * switches between landing / discover / admin / partner / packet / login
 * experiences using the Zustand view-store. Hash deep-linking is supported.
 *
 * Auth guards:
 *   - Admin view requires admin role
 *   - Partner view requires partner role (or admin)
 *   - Login view redirects to appropriate dashboard if already authenticated
 */

import * as React from "react";
import { useViewStore } from "@/lib/view-store";
import { useAuthStore } from "@/lib/auth-store";
import { TopNav } from "@/components/dawn/top-nav";
import { Footer } from "@/components/dawn/footer";
import { LandingView } from "@/components/dawn/views/landing-view";
import { useLocale } from "@/components/dawn/locale-provider";

export default function Home() {
  const { view, setView, openPacket, setScenario, scenario } = useViewStore();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { t } = useLocale();
  const [hydrated, setHydrated] = React.useState(false);

  // Sync hash <-> view
  React.useEffect(() => {
    setHydrated(true);
    const applyHash = () => {
      const h = window.location.hash.replace("#", "");
      if (["landing", "discover", "admin", "partner", "packet", "login"].includes(h)) {
        setView(h as never);
      }
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, [setView]);

  React.useEffect(() => {
    if (!hydrated) return;
    if (view !== "landing") {
      history.replaceState(null, "", `#${view}`);
    } else {
      history.replaceState(null, "", window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [view, hydrated]);

  // Auth guard: redirect away from protected views if not authenticated
  React.useEffect(() => {
    if (!hydrated) return;

    // Admin view requires admin role
    if (view === "admin" && (!isAuthenticated || user?.role !== "admin")) {
      setView("login");
    }

    // Partner view requires partner or admin role
    if (view === "partner" && !isAuthenticated) {
      setView("login");
    }

    // Login view: if already authenticated, redirect to dashboard
    if (view === "login" && isAuthenticated) {
      if (user?.role === "admin") {
        setView("admin");
      } else if (user?.role === "partner") {
        setView("partner");
      }
    }
  }, [view, hydrated, isAuthenticated, user, setView]);

  const handleNavigate = (v: string) => {
    if (v === "landing" || v === "discover" || v === "admin" || v === "partner" || v === "login") {
      setView(v);
    }
  };

  const handlePickScenario = (s: string) => setScenario(s);

  // Defer view rendering until hydration
  const activeView = hydrated ? view : "landing";

  return (
    <div className="flex min-h-screen flex-col bg-dawn-void">
      <TopNav currentView={activeView} onNavigate={handleNavigate} />

      <main className="flex-1">
        {activeView === "landing" && (
          <LandingView onNavigate={handleNavigate} onPickScenario={handlePickScenario} />
        )}
        {activeView === "discover" && (
          <DiscoverViewLoader initialScenario={scenario} onNavigate={handleNavigate} />
        )}
        {activeView === "login" && <LoginViewLoader onNavigate={handleNavigate} />}
        {activeView === "admin" && isAuthenticated && user?.role === "admin" && (
          <AdminViewLoader onNavigate={handleNavigate} />
        )}
        {activeView === "partner" && isAuthenticated && (
          <PartnerViewLoader onNavigate={handleNavigate} />
        )}
        {activeView === "packet" && <PacketViewLoader onNavigate={handleNavigate} />}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}

// --- Lazy view loaders (code-split each view) ---
import dynamic from "next/dynamic";

const DiscoverViewLoader = dynamic(
  () => import("@/components/dawn/views/discover-view").then((m) => m.DiscoverView),
  { ssr: false, loading: () => <ViewLoading label="Discovery" /> }
);

const LoginViewLoader = dynamic(
  () => import("@/components/dawn/views/login-view").then((m) => m.LoginView),
  { ssr: false, loading: () => <ViewLoading label="Sign In" /> }
);

const AdminViewLoader = dynamic(
  () => import("@/components/dawn/views/admin-view").then((m) => m.AdminView),
  { ssr: false, loading: () => <ViewLoading label="Route Control" /> }
);

const PartnerViewLoader = dynamic(
  () => import("@/components/dawn/views/partner-view").then((m) => m.PartnerView),
  { ssr: false, loading: () => <ViewLoading label="Partner Desk" /> }
);

const PacketViewLoader = dynamic(
  () => import("@/components/dawn/views/packet-view").then((m) => m.PacketView),
  { ssr: false, loading: () => <ViewLoading label="Lead Packet" /> }
);

function ViewLoading({ label }: { label: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-dawn-muted">
        <div className="size-2 animate-pulse rounded-full bg-dawn-gold dawn-glow-gold" />
        <div className="dawn-eyebrow">{label}</div>
      </div>
    </div>
  );
}

"use client";

/**
 * DAWNPATH.SOLAR — TopNav
 *
 * Sticky top navigation. Left: brand logo. Right: LocaleSwitcher +
 * (when logged out) Login button + Find Path CTA; (when logged in)
 * user name/role badge + Sign Out button.
 *
 * Auth-aware: shows Sign Out when authenticated, Login when not.
 */

import * as React from "react";
import { Menu, UserRound, LogOut, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Logo } from "./logo";
import { LocaleSwitcher } from "./locale-switcher";
import { DawnButton } from "./dawn-button";
import { useLocale } from "./locale-provider";
import { useAuthStore } from "@/lib/auth-store";
import { useViewStore } from "@/lib/view-store";
import { cn } from "@/lib/utils";

export interface TopNavProps {
  currentView?: string;
  onNavigate?: (view: string) => void;
}

export function TopNav({ currentView, onNavigate }: TopNavProps) {
  const { t } = useLocale();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { user, isAuthenticated, logout } = useAuthStore();
  const { setView } = useViewStore();

  const handleCta = () => {
    onNavigate?.("discover");
    setMobileOpen(false);
  };

  const handleNav = (view: string) => {
    onNavigate?.(view);
    setMobileOpen(false);
  };

  const handleLogin = () => {
    setView("login");
    setMobileOpen(false);
  };

  const handleSignOut = () => {
    logout();
    setView("landing");
    setMobileOpen(false);
  };

  const handleDashboard = () => {
    if (user?.role === "admin") {
      setView("admin");
    } else if (user?.role === "partner") {
      setView("partner");
    }
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-dawn-border dawn-glass">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand (left) */}
        <button
          type="button"
          onClick={() => onNavigate?.("landing")}
          className="flex items-center"
          aria-label="DAWNPATH.SOLAR home"
        >
          <Logo variant="full" />
        </button>

        {/* Right cluster */}
        <div className="flex items-center gap-1 sm:gap-2">
          <LocaleSwitcher />

          {isAuthenticated && user ? (
            <>
              {/* User badge + dashboard link */}
              <button
                type="button"
                onClick={handleDashboard}
                className={cn(
                  "hidden items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-all sm:inline-flex",
                  user.role === "admin"
                    ? "border-dawn-cyan/40 bg-dawn-cyan/10 text-dawn-cyan"
                    : "border-dawn-gold/40 bg-dawn-gold/10 text-dawn-gold"
                )}
                title={`Signed in as ${user.name} (${user.role})`}
              >
                {user.role === "admin" ? (
                  <ShieldCheck className="size-3.5" />
                ) : (
                  <UserRound className="size-3.5" />
                )}
                <span className="max-w-[120px] truncate">{user.name}</span>
              </button>

              {/* Sign Out button */}
              <DawnButton
                variant="ghost-gold"
                size="sm"
                onClick={handleSignOut}
                className="hidden sm:inline-flex"
              >
                <LogOut className="size-4" />
                Sign Out
              </DawnButton>

              {/* Find Path CTA (always visible) */}
              <DawnButton
                variant="gold"
                size="sm"
                onClick={handleCta}
                className="hidden lg:inline-flex"
              >
                {t("nav.findPath")}
              </DawnButton>
            </>
          ) : (
            <>
              {/* Login button */}
              <DawnButton
                variant="ghost-gold"
                size="sm"
                onClick={handleLogin}
                className="hidden sm:inline-flex"
              >
                <UserRound className="size-4" />
                {t("nav.partnerLogin")}
              </DawnButton>

              {/* Find Path CTA */}
              <DawnButton
                variant="gold"
                size="sm"
                onClick={handleCta}
                className="hidden sm:inline-flex"
              >
                {t("nav.findPath")}
              </DawnButton>
            </>
          )}

          {/* Mobile sheet trigger */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="sm:hidden text-dawn-ivory hover:bg-white/5 hover:text-dawn-ivory"
                aria-label="Open menu"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="dawn-glass-2 w-80 border-dawn-border bg-dawn-night/95 text-dawn-ivory"
            >
              <SheetHeader>
                <SheetTitle className="text-dawn-ivory">
                  <Logo variant="full" />
                </SheetTitle>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-3">
                {isAuthenticated && user ? (
                  <>
                    {/* User info */}
                    <div className="rounded-md border border-dawn-border/60 bg-dawn-void/40 p-3">
                      <div className="flex items-center gap-2">
                        {user.role === "admin" ? (
                          <ShieldCheck className="size-4 text-dawn-cyan" />
                        ) : (
                          <UserRound className="size-4 text-dawn-gold" />
                        )}
                        <span className="text-sm font-medium text-dawn-ivory">
                          {user.name}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-dawn-muted">
                        {user.email}
                      </div>
                      <div className="mt-1">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-medium uppercase",
                            user.role === "admin"
                              ? "bg-dawn-cyan/15 text-dawn-cyan"
                              : "bg-dawn-gold/15 text-dawn-gold"
                          )}
                        >
                          {user.role}
                        </span>
                      </div>
                    </div>

                    <SheetClose asChild>
                      <DawnButton
                        variant="ghost-gold"
                        size="default"
                        onClick={handleDashboard}
                        className="w-full"
                      >
                        {user.role === "admin" ? "Admin Dashboard" : "Partner Dashboard"}
                      </DawnButton>
                    </SheetClose>

                    <SheetClose asChild>
                      <DawnButton
                        variant="glass"
                        size="default"
                        onClick={handleSignOut}
                        className="w-full"
                      >
                        <LogOut className="size-4" />
                        Sign Out
                      </DawnButton>
                    </SheetClose>

                    <SheetClose asChild>
                      <DawnButton
                        variant="gold"
                        size="default"
                        onClick={handleCta}
                        className="w-full"
                      >
                        {t("nav.findPath")}
                      </DawnButton>
                    </SheetClose>
                  </>
                ) : (
                  <>
                    <SheetClose asChild>
                      <DawnButton
                        variant="ghost-gold"
                        size="default"
                        onClick={handleLogin}
                        className="w-full"
                      >
                        <UserRound className="size-4" />
                        {t("nav.partnerLogin")}
                      </DawnButton>
                    </SheetClose>
                    <SheetClose asChild>
                      <DawnButton
                        variant="gold"
                        size="default"
                        onClick={handleCta}
                        className="w-full"
                      >
                        {t("nav.findPath")}
                      </DawnButton>
                    </SheetClose>
                  </>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

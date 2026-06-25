"use client";

/**
 * DAWNPATH.SOLAR — Login view
 *
 * Email/password login for partners and admins. Partners see only their
 * own routed leads after login; admins see everything and can approve or
 * direct routing decisions.
 *
 * Demo credentials (seeded):
 *   Admin:   admin@dawnpath.solar / admin1234
 *   Partner: ops@veridian-energy.com / demo1234 (and all other partners)
 */

import * as React from "react";
import { ArrowLeft, Lock, Mail, UserRound, Loader2, ShieldCheck, AlertTriangle } from "lucide-react";

import { GlassCard } from "@/components/dawn/glass-card";
import { DawnButton } from "@/components/dawn/dawn-button";
import { Logo } from "@/components/dawn/logo";
import { useAuthStore } from "@/lib/auth-store";
import { useViewStore } from "@/lib/view-store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface LoginViewProps {
  onNavigate: (view: "landing" | "discover" | "admin" | "partner") => void;
}

export function LoginView({ onNavigate }: LoginViewProps) {
  const { login } = useAuthStore();
  const { setView } = useViewStore();
  const { toast } = useToast();

  const [role, setRole] = React.useState<"partner" | "admin">("partner");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password.trim()) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          role,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Login failed. Please try again.");
      }

      // Log in the user
      login(data.user, data.token);

      toast({
        title: `Welcome, ${data.user.name}`,
        description:
          data.user.role === "admin"
            ? "Admin access granted. You can view all leads and approve routing decisions."
            : "Partner access granted. You can view your assigned leads and packets.",
      });

      // Navigate to the appropriate dashboard
      if (data.user.role === "admin") {
        setView("admin");
      } else {
        setView("partner");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Login failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      {/* Horizon background */}
      <div className="pointer-events-none absolute inset-0 dawn-horizon" aria-hidden />

      <div className="relative w-full max-w-md">
        {/* Back button */}
        <button
          type="button"
          onClick={() => onNavigate("landing")}
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-dawn-muted transition-colors hover:text-dawn-ivory"
        >
          <ArrowLeft className="size-4" />
          Back to Home
        </button>

        <GlassCard padding="lg" glow="gold">
          {/* Header */}
          <div className="mb-6 flex flex-col items-center text-center">
            <Logo variant="full" className="mb-4" />
            <div className="dawn-eyebrow mb-2 flex items-center gap-2">
              <Lock className="size-3.5 text-dawn-gold" />
              Secure Sign In
            </div>
            <h1 className="dawn-headline text-2xl text-dawn-ivory">
              Access Your Dashboard
            </h1>
            <p className="mt-2 text-sm text-dawn-muted">
              Partners see only their routed leads. Admins see everything and
              can approve routing decisions.
            </p>
          </div>

          {/* Role tabs */}
          <Tabs
            value={role}
            onValueChange={(v) => setRole(v as "partner" | "admin")}
            className="mb-5"
          >
            <TabsList className="grid w-full grid-cols-2 bg-dawn-void/60">
              <TabsTrigger
                value="partner"
                className="data-[state=active]:bg-dawn-gold/15 data-[state=active]:text-dawn-gold text-dawn-muted"
              >
                <UserRound className="mr-1.5 size-3.5" />
                Partner
              </TabsTrigger>
              <TabsTrigger
                value="admin"
                className="data-[state=active]:bg-dawn-cyan/15 data-[state=active]:text-dawn-cyan text-dawn-muted"
              >
                <ShieldCheck className="mr-1.5 size-3.5" />
                Admin
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-dawn-muted">
                Email
              </Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dawn-muted" />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={role === "admin" ? "admin@dawnpath.solar" : "ops@veridian-energy.com"}
                  className="h-11 border-dawn-border bg-dawn-void/60 pl-10 text-sm text-dawn-ivory placeholder:text-dawn-muted/60 focus-visible:border-dawn-gold/50 focus-visible:ring-dawn-gold/30"
                  autoComplete="email"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <Label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-dawn-muted">
                Password
              </Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dawn-muted" />
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={role === "admin" ? "admin1234" : "demo1234"}
                  className="h-11 border-dawn-border bg-dawn-void/60 pl-10 text-sm text-dawn-ivory placeholder:text-dawn-muted/60 focus-visible:border-dawn-gold/50 focus-visible:ring-dawn-gold/30"
                  autoComplete="current-password"
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 rounded-md border border-dawn-danger/40 bg-dawn-danger/10 p-3 text-xs text-dawn-danger">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Submit */}
            <DawnButton
              type="submit"
              variant="gold"
              size="lg"
              disabled={loading}
              className="w-full"
            >
              {loading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Lock className="size-4" />
              )}
              {loading ? "Signing in…" : "Sign In"}
            </DawnButton>
          </form>

          {/* Demo credentials hint */}
          <div className="mt-5 rounded-md border border-dawn-border/50 bg-dawn-void/40 p-3 text-[11px] leading-relaxed text-dawn-muted">
            <div className="mb-1 font-semibold text-dawn-ivory">Demo credentials:</div>
            {role === "admin" ? (
              <div>
                Admin: <span className="font-mono text-dawn-cyan">admin@dawnpath.solar</span> /{" "}
                <span className="font-mono text-dawn-cyan">admin1234</span>
              </div>
            ) : (
              <div>
                Partner: <span className="font-mono text-dawn-cyan">ops@veridian-energy.com</span> /{" "}
                <span className="font-mono text-dawn-cyan">demo1234</span>
                <div className="mt-0.5 text-dawn-muted/80">(all partners use password: demo1234)</div>
              </div>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

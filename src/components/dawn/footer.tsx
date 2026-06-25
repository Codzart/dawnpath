"use client";

/**
 * DAWNPATH.SOLAR — Footer
 *
 * Site footer. Includes the brand mark + tagline, four nav columns
 * (Solutions / Resources / Company / Legal), the short disclaimer, the
 * locale switcher, and the copyright line. Uses `mt-auto` so a parent with
 * `min-h-screen flex flex-col` pins it to the bottom (per project rules).
 *
 * Per spec: footer menu items are rendered in English (may be added to
 * dictionaries later). Disclaimers and copyright are English-only.
 */

import * as React from "react";
import { Linkedin, Mail, Rss } from "lucide-react";

import { Logo } from "./logo";
import { LocaleSwitcher } from "./locale-switcher";
import { useLocale } from "./locale-provider";
import { DISCLAIMER_SHORT_EN, COPYRIGHT_EN } from "@/lib/en-only";

interface FooterLink {
  label: string;
  view?: string;
  href?: string;
}

// Footer menu items are English-only for now (per spec).
const columns: { title: string; links: FooterLink[] }[] = [
  {
    title: "Solutions",
    links: [
      { label: "Warehouse / Logistics", view: "discover" },
      { label: "Commercial Building", view: "discover" },
      { label: "Mixed-Use Property", view: "discover" },
      { label: "Parking + Solar Carport", view: "discover" },
      { label: "Ground-Mount / Land", view: "discover" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Find Path", view: "discover" },
      { label: "Opportunity Grading", view: "landing" },
      { label: "Confidence Scoring", view: "landing" },
      { label: "Sample Lead Packet", view: "packet" },
      { label: "API Reference", href: "#" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About DawnPath", view: "landing" },
      { label: "Partners", view: "partner" },
      { label: "Insights", view: "landing" },
      { label: "Careers", href: "#" },
      { label: "Contact", href: "mailto:hello@dawnpath.solar" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of Service", href: "#" },
      { label: "Privacy Policy", href: "#" },
      { label: "Data Processing", href: "#" },
      { label: "Cookie Policy", href: "#" },
      { label: "Disclaimer", href: "#" },
    ],
  },
];

// Disclaimer text is English-only per spec (imported from @/lib/en-only).

export interface FooterProps {
  onNavigate?: (view: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { t } = useLocale();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto w-full border-t border-dawn-border dawn-glass-2">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-6">
          {/* Brand block */}
          <div className="lg:col-span-2">
            <Logo variant="full" />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-dawn-muted">
              {t("brand.tagline")}
            </p>
            <div className="mt-4 flex items-center gap-2">
              <LocaleSwitcher />
            </div>
            <div className="mt-4 flex items-center gap-3 text-dawn-muted">
              <a
                href="https://www.linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="transition-colors hover:text-dawn-ivory"
              >
                <Linkedin className="size-4" />
              </a>
              <a
                href="mailto:hello@dawnpath.solar"
                aria-label="Email"
                className="transition-colors hover:text-dawn-ivory"
              >
                <Mail className="size-4" />
              </a>
              <a
                href="#"
                aria-label="Insights feed"
                className="transition-colors hover:text-dawn-ivory"
              >
                <Rss className="size-4" />
              </a>
            </div>
          </div>

          {/* Nav columns — English-only labels per spec */}
          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="dawn-eyebrow mb-3">{col.title}</h3>
              <ul className="space-y-2">
                {col.links.map((link) => (
                  <li key={link.label}>
                    {link.view && onNavigate ? (
                      <button
                        type="button"
                        onClick={() => onNavigate(link.view!)}
                        className="text-left text-sm text-dawn-muted transition-colors hover:text-dawn-ivory"
                      >
                        {link.label}
                      </button>
                    ) : (
                      <a
                        href={link.href || "#"}
                        className="text-sm text-dawn-muted transition-colors hover:text-dawn-ivory"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Disclaimer — English-only per spec */}
        <p className="mt-8 border-t border-dawn-border/60 pt-4 text-xs leading-relaxed text-dawn-muted">
          {DISCLAIMER_SHORT_EN}
        </p>

        {/* Copyright — English-only per spec */}
        <div className="mt-4 flex flex-col items-start justify-between gap-2 text-xs text-dawn-muted sm:flex-row sm:items-center">
          <p>{COPYRIGHT_EN(year)}</p>
          <p className="font-mono">v0.1.0 • pre-dawn build</p>
        </div>
      </div>
    </footer>
  );
}

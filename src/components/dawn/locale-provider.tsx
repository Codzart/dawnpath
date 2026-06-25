"use client";

/**
 * DAWNPATH.SOLAR — LocaleProvider
 *
 * Client-side i18n context. Wraps the app in a provider that exposes the active
 * Locale, the locale metadata, a `t(key)` translator with en-US fallback, and
 * locale-aware formatters (`formatCurrency`, `formatNumber`, `formatArea`,
 * `formatDate`). On mount, it calls `detectLocaleClient()` to pick the initial
 * locale (honoring any stored user preference). `setLocale` both updates the
 * context state and writes the choice to `localStorage['dawnpath.locale']`.
 */

import * as React from "react";

import {
  detectLocaleClient,
  formatArea as formatAreaBase,
  formatCurrency as formatCurrencyBase,
  formatDate as formatDateBase,
  formatNumber as formatNumberBase,
  LOCALE_META,
  type Locale,
} from "@/lib/i18n";
import { MESSAGES } from "@/lib/messages";

interface LocaleContextValue {
  locale: Locale;
  meta: (typeof LOCALE_META)[Locale];
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
  formatCurrency: (value: number) => string;
  formatNumber: (value: number) => string;
  formatArea: (sqft: number) => string;
  formatDate: (date: Date | string) => string;
}

const LocaleContext = React.createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  // Start from en-US on the server / first paint to keep markup deterministic.
  const [locale, setLocaleState] = React.useState<Locale>("en-US");

  // On mount, detect the client locale and adopt it.
  React.useEffect(() => {
    const detected = detectLocaleClient();
    setLocaleState(detected);
  }, []);

  // Stable callbacks ----------------------------------------------------
  const setLocale = React.useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem("dawnpath.locale", next);
    } catch {
      /* localStorage may be unavailable (private mode) — ignore. */
    }
  }, []);

  const t = React.useCallback(
    (key: string): string => {
      const fromActive = MESSAGES[locale]?.[key];
      if (fromActive) return fromActive;
      const fromFallback = MESSAGES["en-US"]?.[key];
      return fromFallback ?? key;
    },
    [locale]
  );

  const formatCurrency = React.useCallback(
    (value: number) => formatCurrencyBase(value, locale),
    [locale]
  );
  const formatNumber = React.useCallback(
    (value: number) => formatNumberBase(value, locale),
    [locale]
  );
  const formatArea = React.useCallback(
    (sqft: number) => formatAreaBase(sqft, locale),
    [locale]
  );
  const formatDate = React.useCallback(
    (date: Date | string) => formatDateBase(date, locale),
    [locale]
  );

  const value = React.useMemo<LocaleContextValue>(
    () => ({
      locale,
      meta: LOCALE_META[locale],
      setLocale,
      t,
      formatCurrency,
      formatNumber,
      formatArea,
      formatDate,
    }),
    [locale, setLocale, t, formatCurrency, formatNumber, formatArea, formatDate]
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = React.useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within a <LocaleProvider>.");
  }
  return ctx;
}

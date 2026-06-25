// DAWNPATH.SOLAR — i18n / l10n auto-detection
//
// Supports the 5 most popular languages/regions of the developed world:
//   en-US (United States), en-GB (United Kingdom), de-DE (Germany),
//   fr-FR (France), ja-JP (Japan)
//
// Auto-detection strategy (in priority order):
//   1. Stored user preference (localStorage 'dawnpath.locale')
//   2. Accept-Language header (server-side) / navigator.languages (client)
//   3. Geographic region heuristic from timezone
//   4. Fallback: en-US

export type Locale = "en-US" | "en-GB" | "de-DE" | "fr-FR" | "ja-JP";

export const LOCALES: Locale[] = ["en-US", "en-GB", "de-DE", "fr-FR", "ja-JP"];

export const LOCALE_META: Record<Locale, {
  label: string;
  nativeLabel: string;
  region: string;
  flag: string;
  currency: string;
  currencySymbol: string;
  distanceUnit: "imperial" | "metric";
  areaUnit: "sqft" | "sqm";
  dateLocale: string;
}> = {
  "en-US": {
    label: "English (United States)",
    nativeLabel: "English (US)",
    region: "United States",
    flag: "🇺🇸",
    currency: "USD",
    currencySymbol: "$",
    distanceUnit: "imperial",
    areaUnit: "sqft",
    dateLocale: "en-US",
  },
  "en-GB": {
    label: "English (United Kingdom)",
    nativeLabel: "English (UK)",
    region: "United Kingdom",
    flag: "🇬🇧",
    currency: "GBP",
    currencySymbol: "£",
    distanceUnit: "metric",
    areaUnit: "sqm",
    dateLocale: "en-GB",
  },
  "de-DE": {
    label: "Deutsch (Deutschland)",
    nativeLabel: "Deutsch",
    region: "Deutschland",
    flag: "🇩🇪",
    currency: "EUR",
    currencySymbol: "€",
    distanceUnit: "metric",
    areaUnit: "sqm",
    dateLocale: "de-DE",
  },
  "fr-FR": {
    label: "Français (France)",
    nativeLabel: "Français",
    region: "France",
    flag: "🇫🇷",
    currency: "EUR",
    currencySymbol: "€",
    distanceUnit: "metric",
    areaUnit: "sqm",
    dateLocale: "fr-FR",
  },
  "ja-JP": {
    label: "日本語 (日本)",
    nativeLabel: "日本語",
    region: "日本",
    flag: "🇯🇵",
    currency: "JPY",
    currencySymbol: "¥",
    distanceUnit: "metric",
    areaUnit: "sqm",
    dateLocale: "ja-JP",
  },
};

// --- Server-side detection from request headers ---
export function detectLocaleFromHeaders(headers: Headers): Locale {
  // 1. Cookie override
  const cookie = headers.get("cookie") || "";
  const match = cookie.match(/(?:^|;\s*)dawnpath\.locale=([a-z]{2}-[A-Z]{2})/);
  if (match && LOCALES.includes(match[1] as Locale)) {
    return match[1] as Locale;
  }

  // 2. Accept-Language
  const accept = headers.get("accept-language") || "";
  return parseAcceptLanguage(accept);
}

export function parseAcceptLanguage(accept: string): Locale {
  if (!accept) return "en-US";
  const ranked = accept
    .split(",")
    .map((part) => {
      const [tag, qStr] = part.trim().split(";q=");
      const q = qStr ? parseFloat(qStr) : 1;
      return { tag: tag.trim(), q };
    })
    .filter((x) => x.tag)
    .sort((a, b) => b.q - a.q);

  for (const { tag } of ranked) {
    const lower = tag.toLowerCase();
    // Exact match (e.g. en-US, de-DE)
    const exact = LOCALES.find((l) => l.toLowerCase() === lower);
    if (exact) return exact;
    // Language-prefix match (e.g. "de" → de-DE, "ja" → ja-JP)
    const lang = lower.split("-")[0];
    const byLang: Record<string, Locale> = {
      en: "en-US",
      de: "de-DE",
      fr: "fr-FR",
      ja: "ja-JP",
    };
    if (byLang[lang]) return byLang[lang];
  }
  return "en-US";
}

// --- Client-side detection ---
export function detectLocaleClient(): Locale {
  if (typeof window === "undefined") return "en-US";

  // 1. Stored preference
  try {
    const stored = localStorage.getItem("dawnpath.locale");
    if (stored && LOCALES.includes(stored as Locale)) {
      return stored as Locale;
    }
  } catch {}

  // 2. navigator.languages
  const langs = navigator.languages || [navigator.language];
  const accept = langs.join(",");
  return parseAcceptLanguage(accept);
}

// --- Sensitive content detection ---
// Detects culturally/regionally sensitive content that should be flagged for review
// or localized differently (currency, units, addresses, dates, phone numbers, disclaimers).
export interface SensitiveContentFlag {
  type:
    | "currency"
    | "phone"
    | "postal_code"
    | "date"
    | "address_format"
    | "disclaimer_legal"
    | "unit";
  value: string;
  locale: Locale;
  note: string;
}

export function detectSensitiveContent(
  text: string,
  activeLocale: Locale
): SensitiveContentFlag[] {
  const flags: SensitiveContentFlag[] = [];

  // Currency symbols
  const currencyPatterns: Array<{ re: RegExp; locale: Locale; sym: string }> = [
    { re: /\$\s?\d[\d,]*(?:\.\d+)?/g, locale: "en-US", sym: "$" },
    { re: /£\s?\d[\d,]*(?:\.\d+)?/g, locale: "en-GB", sym: "£" },
    { re: /€\s?\d[\d,]*(?:[.,]\d+)?/g, locale: "de-DE", sym: "€" },
    { re: /¥\s?\d[\d,]*/g, locale: "ja-JP", sym: "¥" },
  ];
  for (const { re, locale, sym } of currencyPatterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (locale !== activeLocale) {
        flags.push({
          type: "currency",
          value: m[0],
          locale,
          note: `Currency symbol "${sym}" is associated with ${LOCALE_META[locale].region}; active locale is ${activeLocale}. Convert if needed.`,
        });
      }
    }
  }

  // Phone numbers (very loose)
  const phoneRe = /(?:\+1\s?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})|(?:\+44\s?\d{4}\s?\d{6})|(?:\+49[\s\d./-]{8,})|(?:\+33\s?\d[\s\d./-]{8,})|(?:\+81[\s\d-]{8,})/g;
  let pm: RegExpExecArray | null;
  while ((pm = phoneRe.exec(text))) {
    flags.push({
      type: "phone",
      value: pm[0],
      locale: activeLocale,
      note: `Phone number detected. Verify country code and format for ${LOCALE_META[activeLocale].region}.`,
    });
  }

  // Postal codes (loose, region-aware)
  const postalRe =
    activeLocale === "en-US" ? /\b\d{5}(?:-\d{4})?\b/g :
    activeLocale === "en-GB" ? /\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/g :
    activeLocale === "de-DE" ? /\b\d{5}\b/g :
    activeLocale === "fr-FR" ? /\b\d{5}\b/g :
    activeLocale === "ja-JP" ? /\b\d{3}-\d{4}\b/g : /\b\d{3,10}\b/g;
  let psm: RegExpExecArray | null;
  while ((psm = postalRe.exec(text))) {
    flags.push({
      type: "postal_code",
      value: psm[0],
      locale: activeLocale,
      note: `Postal code format for ${LOCALE_META[activeLocale].region}.`,
    });
  }

  // Unit hints (sqft vs sqm, miles vs km)
  if (activeLocale !== "en-US") {
    const sqftRe = /\b\d[\d,]*\s?sq\s?ft\b/gi;
    let sm: RegExpExecArray | null;
    while ((sm = sqftRe.exec(text))) {
      flags.push({
        type: "unit",
        value: sm[0],
        locale: "en-US",
        note: `Imperial unit "${sm[0]}" — convert to m² for ${LOCALE_META[activeLocale].region}.`,
      });
    }
  }
  if (activeLocale === "en-US") {
    const sqmRe = /\b\d[\d,]*\s?(?:sq\s?m|m²)\b/gi;
    let sm: RegExpExecArray | null;
    while ((sm = sqmRe.exec(text))) {
      flags.push({
        type: "unit",
        value: sm[0],
        locale: "de-DE",
        note: `Metric unit "${sm[0]}" — convert to sq ft for US audience.`,
      });
    }
  }

  return flags;
}

// --- Formatting helpers (locale-aware) ---
export function formatCurrency(value: number, locale: Locale): string {
  const meta = LOCALE_META[locale];
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: meta.currency,
      maximumFractionDigits: meta.currency === "JPY" ? 0 : 0,
    }).format(value);
  } catch {
    return `${meta.currencySymbol}${value.toLocaleString()}`;
  }
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatArea(sqft: number, locale: Locale): string {
  const meta = LOCALE_META[locale];
  if (meta.areaUnit === "sqm") {
    const sqm = sqft * 0.092903;
    return `${formatNumber(Math.round(sqm), locale)} m²`;
  }
  return `${formatNumber(sqft, locale)} sq ft`;
}

export function formatDate(date: Date | string, locale: Locale): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

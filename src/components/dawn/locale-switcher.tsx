"use client";

/**
 * DAWNPATH.SOLAR — LocaleSwitcher
 *
 * Compact dropdown button that shows the active locale (flag + native label)
 * and lists every supported locale. A small cyan "Auto-detected" badge is
 * displayed when the active locale still matches what `detectLocaleClient()`
 * would pick on its own — i.e. the user hasn't manually overridden the choice.
 */

import * as React from "react";
import { Languages, Check } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  detectLocaleClient,
  LOCALES,
  LOCALE_META,
  type Locale,
} from "@/lib/i18n";
import { useLocale } from "./locale-provider";

export function LocaleSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useLocale();
  const meta = LOCALE_META[locale];

  // Track whether the active locale is still the auto-detected one.
  // Computed lazily and refreshed when locale changes.
  const isAutoDetected = React.useMemo(() => {
    if (typeof window === "undefined") return false;
    try {
      const stored = localStorage.getItem("dawnpath.locale");
      if (stored && LOCALES.includes(stored as Locale)) return false;
    } catch {
      /* ignore */
    }
    return detectLocaleClient() === locale;
  }, [locale]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "gap-2 px-2 text-dawn-ivory hover:bg-white/5 hover:text-dawn-ivory",
            className
          )}
          aria-label="Switch language / region"
        >
          <Languages className="size-4 text-dawn-cyan" />
          <span className="hidden sm:inline-flex sm:items-center sm:gap-1.5">
            <span aria-hidden className="text-base leading-none">
              {meta.flag}
            </span>
            <span className="text-sm">{meta.nativeLabel}</span>
          </span>
          <span aria-hidden className="text-base leading-none sm:hidden">
            {meta.flag}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-64 dawn-glass-2 border-dawn-border bg-dawn-night/95 text-dawn-ivory"
      >
        <DropdownMenuLabel className="text-dawn-muted">
          Language &amp; Region
        </DropdownMenuLabel>

        {isAutoDetected && (
          <>
            <div className="px-2 py-1.5">
              <Badge
                variant="outline"
                className="gap-1.5 border-dawn-cyan/40 bg-dawn-cyan/10 text-dawn-cyan"
              >
                <span aria-hidden className="text-xs leading-none">
                  {meta.flag}
                </span>
                {t("i18n.detected")}
              </Badge>
            </div>
            <DropdownMenuSeparator className="bg-dawn-border/60" />
          </>
        )}

        {LOCALES.map((l) => {
          const m = LOCALE_META[l];
          const active = l === locale;
          return (
            <DropdownMenuItem
              key={l}
              onSelect={() => setLocale(l)}
              className={cn(
                "cursor-pointer gap-2.5 focus:bg-dawn-cyan/10 focus:text-dawn-ivory",
                active && "bg-dawn-cyan/5"
              )}
            >
              <span aria-hidden className="text-base leading-none">
                {m.flag}
              </span>
              <span className="flex flex-1 flex-col">
                <span className="text-sm font-medium text-dawn-ivory">
                  {m.nativeLabel}
                </span>
                <span className="text-xs text-dawn-muted">{m.region}</span>
              </span>
              {active && <Check className="size-4 text-dawn-gold" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

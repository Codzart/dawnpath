"use client";

/**
 * DAWNPATH.SOLAR — SensitiveContentBanner
 *
 * Renders an amber Alert when one or more regionally-sensitive content flags
 * have been detected for the current locale. Each flag's `note` is listed
 * (max 5). Dismissible via an X button (local state only — re-mounted banner
 * re-appears on next render, which is the intended transient behavior).
 */

import * as React from "react";
import { AlertTriangle, X } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { SensitiveContentFlag } from "@/lib/i18n";
import { useLocale } from "./locale-provider";

export interface SensitiveContentBannerProps {
  flags: SensitiveContentFlag[];
  className?: string;
}

export function SensitiveContentBanner({
  flags,
  className,
}: SensitiveContentBannerProps) {
  const { t } = useLocale();
  const [dismissed, setDismissed] = React.useState(false);

  if (dismissed || !flags || flags.length === 0) return null;

  const visible = flags.slice(0, 5);

  return (
    <Alert
      className={[
        "relative border-dawn-warning/40 bg-dawn-warning/10 text-dawn-ivory",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <AlertTriangle className="text-dawn-warning" />
      <AlertTitle className="text-dawn-warning">
        {t("i18n.sensitiveDetected")}
      </AlertTitle>
      <AlertDescription>
        <ul className="ml-1 list-disc space-y-1 pl-4 text-sm text-dawn-ivory/90">
          {visible.map((f, i) => (
            <li key={`${f.type}-${i}`}>
              <span className="text-dawn-warning/90">[{f.type}]</span>{" "}
              {f.note}
            </li>
          ))}
        </ul>
      </AlertDescription>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss banner"
        className="absolute right-2 top-2 rounded p-1 text-dawn-muted transition-colors hover:bg-white/5 hover:text-dawn-ivory"
      >
        <X className="size-4" />
      </button>
    </Alert>
  );
}

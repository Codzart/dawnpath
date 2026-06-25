"use client";

/**
 * DAWNPATH.SOLAR — DawnButton
 *
 * Thin wrapper around the shadcn `Button` that exposes convenience variants
 * tinted with the Dawn brand palette (gold / cyan / ghost-gold / glass).
 * The variants are layered on top of the base shadcn `ghost` variant so the
 * existing focus / disabled / size plumbing keeps working.
 */

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dawnButtonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-dawn-gold/40",
  {
    variants: {
      variant: {
        gold:
          "bg-dawn-gold text-dawn-void hover:bg-dawn-amber dawn-glow-gold font-semibold",
        cyan:
          "bg-dawn-cyan text-dawn-void hover:brightness-110 dawn-glow-cyan font-semibold",
        "ghost-gold":
          "bg-transparent border border-dawn-gold/40 text-dawn-gold hover:bg-dawn-gold/10",
        glass: "dawn-glass text-dawn-ivory hover:bg-white/5",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 gap-1.5 px-3",
        lg: "h-11 px-6 text-base",
        icon: "size-9",
      },
    },
    defaultVariants: {
      variant: "gold",
      size: "default",
    },
  }
);

export interface DawnButtonProps
  extends React.ComponentProps<"button">,
    VariantProps<typeof dawnButtonVariants> {
  asChild?: boolean;
}

export function DawnButton({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: DawnButtonProps) {
  // Use shadcn Button for slot/asChild + base a11y, but override variant via
  // our own classes (we pass `ghost` so the base doesn't paint a background
  // that would fight the dawn variant classes).
  return (
    <Button
      asChild={asChild}
      variant="ghost"
      size="default"
      className={cn(dawnButtonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { DawnButton as Button };

"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const choiceChipVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-full border font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--surface-base)] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      tone: {
        neutral: "",
        emerald: "",
        amber: "",
      },
      state: {
        selected: "text-white",
        unselected: "text-[color:var(--text-primary)]",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-10 px-4 text-sm",
      },
    },
    compoundVariants: [
      {
        tone: "neutral",
        state: "unselected",
        class: "glass-neutral border-white/10 hover:bg-white/15",
      },
      {
        tone: "emerald",
        state: "unselected",
        class: "glass-neutral border-white/10 hover:border-emerald-400/30 hover:bg-white/15",
      },
      {
        tone: "amber",
        state: "unselected",
        class: "glass-neutral border-white/10 hover:border-amber-400/30 hover:bg-white/15",
      },
      {
        tone: "neutral",
        state: "selected",
        class: "glass-selected border-white/20 shadow-soft",
      },
      {
        tone: "emerald",
        state: "selected",
        class: "glass-green bg-emerald-500/20 border-emerald-500/50 shadow-[0_4px_20px_rgba(16,185,129,0.3)] hover:bg-emerald-500/30",
      },
      {
        tone: "amber",
        state: "selected",
        class:
          "bg-amber-500/25 backdrop-blur-xl border-amber-400/40 shadow-[0_10px_30px_rgba(245,158,11,0.3)] hover:bg-amber-500/30",
      },
    ],
    defaultVariants: {
      tone: "neutral",
      state: "unselected",
      size: "sm",
    },
  }
);

export interface ChoiceChipProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  Omit<VariantProps<typeof choiceChipVariants>, "state"> {
  selected?: boolean;
}

export const ChoiceChip = React.forwardRef<HTMLButtonElement, ChoiceChipProps>(
  ({ className, tone, selected, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-pressed={selected}
      className={cn(
        choiceChipVariants({
          tone,
          size,
          state: selected ? "selected" : "unselected",
        }),
        className
      )}
      {...props}
    />
  )
);

ChoiceChip.displayName = "ChoiceChip";

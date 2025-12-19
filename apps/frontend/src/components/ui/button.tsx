"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary/90",
        primary:
          "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline:
          "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        glass:
          "border border-[color:var(--glass-border)] bg-[color:var(--glass-bg)] backdrop-blur-xl shadow-[var(--glass-shadow)] hover:bg-[color:var(--glass-bg)]/90 hover:shadow-[0_12px_40px_rgba(0,0,0,0.15)] transition-shadow",
        "glass-enhanced":
          "border border-white/30 bg-white/25 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.12)] hover:bg-white/35 hover:shadow-[0_12px_40px_rgba(0,0,0,0.15)] transition-all duration-300",
        "glass-green":
          "border border-emerald-400/30 bg-emerald-500/20 backdrop-blur-xl shadow-[0_8px_32px_rgba(16,185,129,0.25)] hover:bg-emerald-500/30 hover:shadow-[0_12px_40px_rgba(16,185,129,0.35)] hover:scale-105 transition-all duration-300",
        "glass-red":
          "border border-red-400/30 bg-red-500/20 backdrop-blur-xl shadow-[0_8px_32px_rgba(239,68,68,0.25)] hover:bg-red-500/30 hover:shadow-[0_12px_40px_rgba(239,68,68,0.35)] hover:scale-105 transition-all duration-300",
        "glass-circle":
          "glass-circle border border-white/20 bg-white/10 hover:bg-white/15 hover:scale-105 transition-all duration-300",
        ghost:
          "hover:bg-accent hover:text-accent-foreground",
        success:
          "bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-[0_10px_24px_rgba(16,185,129,0.25),inset_0_1px_0_rgba(255,255,255,0.25)] transition-all hover:from-emerald-400 hover:to-emerald-600 hover:shadow-[0_14px_34px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.25)] active:translate-y-px active:shadow-[0_8px_18px_rgba(16,185,129,0.2),inset_0_1px_0_rgba(255,255,255,0.18)]",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        brown:
          "bg-[#8B4513] text-white hover:bg-[#A0522D] shadow-[0_4px_14px_rgba(139,69,19,0.3)] hover:shadow-[0_6px_20px_rgba(139,69,19,0.4)] transition-all active:scale-95",
        "glass-brown":
          "border border-[#8B4513]/30 bg-[#8B4513]/20 backdrop-blur-xl shadow-[0_8px_32px_rgba(139,69,19,0.25)] hover:bg-[#8B4513]/30 hover:shadow-[0_12px_40px_rgba(139,69,19,0.35)] hover:scale-105 transition-all duration-300",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-lg px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";

    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

export { Button, buttonVariants };

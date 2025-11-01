"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-semibold tracking-tight transition-all duration-200 ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-[color:var(--surface-base)] disabled:pointer-events-none disabled:opacity-60",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--btn-primary-bg)] text-white shadow-soft hover:shadow-glow hover:bg-[var(--btn-primary-hover)]",
        primary:
          "bg-[var(--btn-primary-bg)] text-white shadow-soft hover:shadow-glow hover:bg-[var(--btn-primary-hover)]",
        secondary:
          "bg-[var(--btn-secondary-bg)] text-[color:var(--text-primary)] shadow-soft hover:bg-[var(--btn-secondary-hover)]",
        outline:
          "border-2 border-[color:var(--outline-strong)] bg-transparent text-[color:var(--text-primary)] hover:bg-[var(--control-hover)]",
        glass:
          "border border-[color:var(--card-border)] bg-[color:var(--surface-muted)]/80 text-[color:var(--text-primary)] shadow-soft backdrop-blur-md hover:bg-[var(--surface-muted)]",
        ghost:
          "text-[color:var(--text-secondary)] hover:text-[color:var(--text-primary)] hover:bg-[var(--control-hover)]",
        success:
          "bg-[var(--success)] text-white shadow-soft hover:shadow-glow",
        destructive:
          "bg-[var(--error)] text-white shadow-soft hover:shadow-glow",
      },
      size: {
        default: "h-11 px-5",
        sm: "h-9 rounded-lg px-4 text-xs",
        md: "h-11 px-6 text-sm",
        lg: "h-12 rounded-[1.1rem] px-8 text-base",
        icon: "h-11 w-11",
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
        className={cn("group", buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

export { Button, buttonVariants };

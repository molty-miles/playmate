"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        primary: "shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]",
        secondary: "bg-white/10 text-white hover:bg-white/15 backdrop-blur-sm",
        outline: "border-2 border-white/30 bg-transparent text-white hover:bg-white/10 hover:border-white/50",
        glass: "bg-white/15 border border-white/25 text-white backdrop-blur-md hover:bg-white/20 shadow-lg",
        ghost: "text-white hover:bg-white/10",
        success: "bg-green-500 text-white hover:bg-green-600 shadow-lg",
        destructive: "bg-red-500 text-white hover:bg-red-600 shadow-lg",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        md: "h-10 px-5 py-2.5",
        lg: "h-12 rounded-lg px-8 text-base",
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

    // Apply gradient background for primary variant
    const primaryStyle = variant === "primary" ? {
      background: "var(--btn-primary-bg)",
      color: "white",
    } : undefined;

    return (
      <Comp
        className={cn("relative overflow-hidden", buttonVariants({ variant, size }), className)}
        style={primaryStyle}
        ref={ref}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

export { Button, buttonVariants };

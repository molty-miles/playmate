import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface BrutalistInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

export const BrutalistInput = forwardRef<HTMLInputElement, BrutalistInputProps>(
  ({ className, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <input
          ref={ref}
          className={cn(
            "flex h-12 w-full border-2 border-neo-black bg-neo-black px-3 py-2 font-mono text-sm text-neo-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neo-white focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
          {...props}
        />
        <div className="pointer-events-none absolute right-3 top-1/2 h-2 w-2 -translate-y-1/2 bg-green-500 animate-pulse"></div>
      </div>
    );
  }
);

BrutalistInput.displayName = "BrutalistInput";

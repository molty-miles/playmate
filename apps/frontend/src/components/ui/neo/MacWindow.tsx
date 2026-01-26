import React from "react";
import { cn } from "@/lib/utils";
import { X, Minus } from "lucide-react";

interface MacWindowProps {
  title: string;
  children: React.ReactNode;
  className?: string;
  onClose?: () => void;
  onMinimize?: () => void;
}

export const MacWindow: React.FC<MacWindowProps> = ({
  title,
  children,
  className,
  onClose,
  onMinimize,
}) => {
  return (
    <div
      className={cn(
        "relative flex flex-col overflow-hidden border-2 border-neo-black bg-neo-platinum shadow-neo transition-all",
        className
      )}
    >
      {/* Title Bar */}
      <div className="flex h-8 md:h-10 items-center justify-between border-b-2 border-neo-black bg-neo-black px-2 md:px-3 py-1">
        <h3 className="font-mono text-xs md:text-sm font-bold uppercase tracking-wider text-neo-white truncate">
          {title}
        </h3>
        <div className="flex items-center gap-2">
          {onMinimize && (
            <button
              onClick={onMinimize}
              className="flex h-6 w-6 items-center justify-center border-2 border-neo-white bg-neo-black text-neo-white hover:bg-neo-white hover:text-neo-black transition-colors"
            >
              <Minus className="h-4 w-4" />
            </button>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="flex h-6 w-6 items-center justify-center border-2 border-neo-white bg-neo-black text-neo-white hover:bg-neo-white hover:text-neo-black transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Pinstripe Header Area (Decorative) */}
      <div className="h-4 w-full border-b-2 border-neo-black bg-[repeating-linear-gradient(45deg,#000,#000_1px,#fff_1px,#fff_4px)] opacity-20"></div>

      {/* Content */}
      <div className="flex-1 p-4">{children}</div>
    </div>
  );
};

"use client";

import { useCallback, useEffect, useState } from "react";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface CarouselSectionProps {
  sections: React.ReactNode[];
  sectionLabels: string[];
  className?: string;
}

export function CarouselSection({
  sections,
  sectionLabels,
  className = "",
}: CarouselSectionProps) {
  const [api, setApi] = useState<CarouselApi>();
  const [selectedIndex, setSelectedIndex] = useState(0);

  const scrollTo = useCallback(
    (index: number) => api && api.scrollTo(index),
    [api]
  );

  useEffect(() => {
    if (!api) {
      return;
    }

    setSelectedIndex(api.selectedScrollSnap());

    api.on("select", () => {
      setSelectedIndex(api.selectedScrollSnap());
    });
  }, [api]);

  return (
    <div className={`w-full h-full flex flex-col ${className}`}>
      {/* Tab Navigation */}
      <div className="mb-3 flex flex-shrink-0 gap-2 sm:mb-4">
        {sectionLabels.map((label, index) => (
          <Button
            key={index}
            type="button"
            variant={index === selectedIndex ? "glass" : "ghost"}
            className={cn(
              "flex-1 py-2.5 text-sm font-semibold transition-all sm:text-base",
              index === selectedIndex
                ? "bg-white/20 text-white shadow-lg"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            )}
            aria-label={`Go to ${label}`}
            aria-current={index === selectedIndex ? "true" : "false"}
            onClick={() => scrollTo(index)}
          >
            {label}
          </Button>
        ))}
      </div>

      {/* Carousel Container */}
      <Carousel setApi={setApi} className="flex-1">
        <CarouselContent className="h-full">
          {sections.map((section, index) => (
            <CarouselItem
              key={index}
              className="h-full"
            >
              <div className="h-full overflow-y-auto">
                {section}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>

      {/* Dot Indicators */}
      <div
        className="flex justify-center gap-2 mt-3 sm:mt-4 flex-shrink-0"
        role="tablist"
        aria-label="Section navigation"
      >
        {sections.map((_, index) => (
          <button
            key={index}
            onClick={() => scrollTo(index)}
            className={`h-2 rounded-full transition-all ${
              index === selectedIndex ? "w-8 bg-white" : "w-2 bg-white/30"
            }`}
            aria-label={`Go to ${sectionLabels[index]}`}
            aria-selected={index === selectedIndex}
            role="tab"
          />
        ))}
      </div>
    </div>
  );
}

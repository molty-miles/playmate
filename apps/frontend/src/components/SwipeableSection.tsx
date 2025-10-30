"use client";

import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";

interface SwipeableSectionProps {
  sections: React.ReactNode[];
  sectionLabels: string[];
  className?: string;
}

export function SwipeableSection({
  sections,
  sectionLabels,
  className = "",
}: SwipeableSectionProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    align: "start",
    skipSnaps: false,
    dragFree: false,
  });

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const scrollTo = useCallback(
    (index: number) => emblaApi && emblaApi.scrollTo(index),
    [emblaApi]
  );

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;

    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);

    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  // Keyboard navigation
  useEffect(() => {
    if (!emblaApi) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" && canScrollPrev) {
        emblaApi.scrollPrev();
      } else if (event.key === "ArrowRight" && canScrollNext) {
        emblaApi.scrollNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [emblaApi, canScrollPrev, canScrollNext]);

  return (
    <div className={`w-full h-full flex flex-col ${className}`}>
      {/* Tab Navigation */}
      <div className="flex gap-2 mb-3 sm:mb-4 flex-shrink-0">
        {sectionLabels.map((label, index) => (
          <button
            key={index}
            onClick={() => scrollTo(index)}
            className={`flex-1 py-2.5 px-4 rounded-xl font-heading font-semibold text-sm sm:text-base transition-all transform ${
              index === selectedIndex
                ? "bg-white text-purple-600 scale-105 shadow-lg"
                : "bg-white/10 text-white/70 hover:bg-white/20"
            }`}
            aria-label={`Go to ${label}`}
            aria-current={index === selectedIndex ? "true" : "false"}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Swipeable Container */}
      <div className="overflow-hidden flex-1" ref={emblaRef}>
        <div className="flex touch-pan-y h-full">
          {sections.map((section, index) => (
            <div
              key={index}
              className="flex-[0_0_100%] min-w-0 h-full"
              role="tabpanel"
              aria-labelledby={`tab-${index}`}
              aria-hidden={index !== selectedIndex}
            >
              {section}
            </div>
          ))}
        </div>
      </div>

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

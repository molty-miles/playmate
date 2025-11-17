"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "music_enabled";
const VOLUME = 0.2; // Between 0.15-0.25 as specified
const FADE_IN_DURATION = 1.5; // 1.5 seconds fade-in

export function BackgroundMusic() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const [showEnablePrompt, setShowEnablePrompt] = useState(false);
  const fadeIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Mount check for client-side only rendering
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Load persisted preference from localStorage
  useEffect(() => {
    if (!isMounted) return;

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "false") {
      setIsPlaying(false);
    }
  }, [isMounted]);

  // Handle audio playback with fade-in effect
  useEffect(() => {
    if (!isMounted || !audioRef.current) return;

    const audio = audioRef.current;

    if (isPlaying) {
      // Start with volume at 0 for fade-in
      audio.volume = 0;

      // Attempt to play
      const playPromise = audio.play();

      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            // Successfully started playing, apply fade-in
            fadeIn(audio);
            setShowEnablePrompt(false);
          })
          .catch((error) => {
            // Auto-play was blocked (common on mobile)
            console.log("Auto-play blocked, waiting for user interaction:", error);
            setShowEnablePrompt(true);

            // Set up one-time click listener to enable audio
            const enableAudio = () => {
              audio.play().then(() => {
                fadeIn(audio);
                setShowEnablePrompt(false);
              });
              document.removeEventListener("click", enableAudio);
              document.removeEventListener("touchstart", enableAudio);
            };

            document.addEventListener("click", enableAudio, { once: true });
            document.addEventListener("touchstart", enableAudio, { once: true });
          });
      }
    } else {
      // Clear any ongoing fade
      if (fadeIntervalRef.current) {
        clearInterval(fadeIntervalRef.current);
        fadeIntervalRef.current = null;
      }
      audio.pause();
    }

    // Persist preference
    localStorage.setItem(STORAGE_KEY, isPlaying.toString());

    // Cleanup fade interval on unmount
    return () => {
      if (fadeIntervalRef.current) {
        clearInterval(fadeIntervalRef.current);
      }
    };
  }, [isPlaying, isMounted]);

  // Fade-in implementation
  const fadeIn = (audio: HTMLAudioElement) => {
    // Clear any existing fade interval
    if (fadeIntervalRef.current) {
      clearInterval(fadeIntervalRef.current);
    }

    const steps = 30; // Number of volume increments
    const stepDuration = (FADE_IN_DURATION * 1000) / steps; // ms per step
    const volumeIncrement = VOLUME / steps;
    let currentStep = 0;

    fadeIntervalRef.current = setInterval(() => {
      currentStep++;
      const newVolume = Math.min(volumeIncrement * currentStep, VOLUME);
      audio.volume = newVolume;

      if (currentStep >= steps) {
        if (fadeIntervalRef.current) {
          clearInterval(fadeIntervalRef.current);
          fadeIntervalRef.current = null;
        }
      }
    }, stepDuration);
  };

  const toggleMusic = () => {
    setIsPlaying((prev) => !prev);
    setShowEnablePrompt(false);
  };

  // Don't render until mounted (avoid hydration issues)
  if (!isMounted) {
    return null;
  }

  return (
    <>
      {/* Enable Sound Prompt (mobile graceful degradation) */}
      {showEnablePrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-[color:var(--surface-base)] rounded-lg p-6 max-w-sm shadow-xl border border-[color:var(--border-subtle)]">
            <div className="flex flex-col items-center text-center space-y-4">
              <Volume2 className="h-12 w-12 text-[color:var(--text-accent)]" />
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-[color:var(--text-primary)]">
                  Enable Background Music
                </h3>
                <p className="text-sm text-[color:var(--text-muted)]">
                  Tap anywhere to start ambient music
                </p>
              </div>
              <Button
                onClick={() => {
                  setShowEnablePrompt(false);
                  if (audioRef.current) {
                    audioRef.current.play().then(() => {
                      fadeIn(audioRef.current!);
                    });
                  }
                }}
                variant="default"
                className="w-full"
              >
                Enable Sound
              </Button>
              <Button
                onClick={toggleMusic}
                variant="ghost"
                size="sm"
                className="text-xs text-[color:var(--text-muted)]"
              >
                Keep Muted
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Toggle Button - Position based on screen size */}
      <div
        className={cn(
          "fixed z-40",
          // Mobile: bottom-left floating (opposite side from chat button)
          "bottom-20 left-4",
          // Desktop: top-right near theme toggle
          "md:top-4 md:right-20 md:bottom-auto md:left-auto"
        )}
      >
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleMusic}
          title={isPlaying ? "Mute music" : "Unmute music"}
          className={cn(
            "rounded-full shadow-lg transition-all",
            "bg-[color:var(--surface-base)]/80 backdrop-blur-md",
            "border border-[color:var(--border-subtle)]",
            "hover:bg-[color:var(--surface-hover)]",
            "hover:scale-110 active:scale-95"
          )}
        >
          {isPlaying ? (
            <Volume2 className="h-4 w-4 text-[color:var(--text-primary)]" />
          ) : (
            <VolumeX className="h-4 w-4 text-[color:var(--text-muted)]" />
          )}
        </Button>
      </div>

      {/* Hidden audio element */}
      <audio ref={audioRef} src="/audio/idea10.mp3" loop preload="auto" />
    </>
  );
}

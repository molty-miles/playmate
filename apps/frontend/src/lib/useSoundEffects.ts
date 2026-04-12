"use client";

import { useCallback } from "react";

// ─── Singleton AudioContext ────────────────────────────────────────────────────
// Creating a new AudioContext on every sound play is extremely expensive (OS-level
// audio graph allocation). A module-level singleton is created once and reused.
let _sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!_sharedCtx || _sharedCtx.state === "closed") {
      _sharedCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    // Resume if suspended by browser autoplay policy (requires user gesture first)
    if (_sharedCtx.state === "suspended") {
      _sharedCtx.resume().catch(() => {});
    }
    return _sharedCtx;
  } catch {
    return null;
  }
}

// Simple sound effects using Web Audio API
export function useSoundEffects() {
  const playMoveSound = useCallback(() => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.frequency.value = 440; // A4 note
      oscillator.type = "sine";

      gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);

      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 0.1);
    } catch (error) {
      console.error("Error playing move sound:", error);
    }
  }, []);

  const playCaptureSound = useCallback(() => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.frequency.value = 220; // A3 note
      oscillator.type = "square";

      gainNode.gain.setValueAtTime(0.4, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 0.15);
    } catch (error) {
      console.error("Error playing capture sound:", error);
    }
  }, []);

  const playKingSound = useCallback(() => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      // Triumphant chord: C5, E5, G5
      const notes = [523, 659, 784];
      notes.forEach((freq, index) => {
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator.frequency.value = freq;
        oscillator.type = "triangle";

        const startTime = ctx.currentTime + (index * 0.1);
        gainNode.gain.setValueAtTime(0.3, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.2);

        oscillator.start(startTime);
        oscillator.stop(startTime + 0.2);
      });
    } catch (error) {
      console.error("Error playing king sound:", error);
    }
  }, []);

  const playClickSound = useCallback(() => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.frequency.value = 800;
      oscillator.type = "sine";

      gainNode.gain.setValueAtTime(0.2, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);

      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 0.05);
    } catch (error) {
      console.error("Error playing click sound:", error);
    }
  }, []);

  return {
    playMoveSound,
    playCaptureSound,
    playKingSound,
    playClickSound,
  };
}

// Haptic feedback utility
export function useHapticFeedback() {
  const vibrateLight = useCallback(() => {
    if ('vibrate' in navigator) {
      navigator.vibrate(50);
    }
  }, []);

  const vibrateMedium = useCallback(() => {
    if ('vibrate' in navigator) {
      navigator.vibrate(100);
    }
  }, []);

  const vibrateHeavy = useCallback(() => {
    if ('vibrate' in navigator) {
      navigator.vibrate([30, 10, 30]);
    }
  }, []);

  const vibrateError = useCallback(() => {
    if ('vibrate' in navigator) {
      navigator.vibrate([50, 50, 50]);
    }
  }, []);

  return {
    vibrateLight,
    vibrateMedium,
    vibrateHeavy,
    vibrateError,
  };
}

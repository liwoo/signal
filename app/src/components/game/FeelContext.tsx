"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { hapticFor, type FeelCue } from "@/lib/game/feel";
import { playSynth } from "@/lib/audio/synth";

interface Feel {
  /**
   * Fire a cue: a vibration (phones) and/or a synthesized sound.
   * `pitch` in semitones lets a run of cues climb; `silent` skips the sound
   * when a recorded sting already covers the moment.
   */
  cue: (cue: FeelCue, opts?: { pitch?: number; volume?: number; silent?: boolean; still?: boolean }) => void;
}

const FeelCtx = createContext<Feel | null>(null);

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

function vibrate(pattern: number[] | null) {
  if (!pattern || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  // Chrome refuses (and logs) vibration before the first tap on the page.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Some browsers throw when vibration is blocked (no user gesture yet).
  }
}

function makeFeel(soundEnabled: boolean, hapticsEnabled: boolean): Feel {
  return {
    cue(cue, opts = {}) {
      if (!opts.still) vibrate(hapticFor(cue, { enabled: hapticsEnabled, reducedMotion: prefersReducedMotion() }));
      if (soundEnabled && !opts.silent) {
        try {
          playSynth(cue, { pitch: opts.pitch, volume: opts.volume });
        } catch {
          // Audio is a nicety; never let it break input.
        }
      }
    },
  };
}

/** One touch-and-sound vocabulary for the game (see lib/game/feel.ts). */
export function FeelProvider({
  soundEnabled,
  hapticsEnabled,
  children,
}: {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  children: ReactNode;
}) {
  const feel = useMemo(() => makeFeel(soundEnabled, hapticsEnabled), [soundEnabled, hapticsEnabled]);
  return <FeelCtx.Provider value={feel}>{children}</FeelCtx.Provider>;
}

const SILENT: Feel = { cue: () => {} };

/** The game's feel. Outside a provider (dev pages, tests) it does nothing. */
export function useFeel(): Feel {
  return useContext(FeelCtx) ?? SILENT;
}

// ── Game feel: one vocabulary for touch and sound ──
// Every interaction that should be *felt* names one of these cues. A cue maps
// to a vibration pattern (Android Chrome honours navigator.vibrate; iOS ignores
// it) and to a synthesized sound. Keeping the vocabulary small and shared is
// what makes the phone feel like one game rather than a pile of effects. Pure.

export type FeelCue =
  /** A piece passes over a slot, a value scrubs, a key is nudged. */
  | "tick"
  /** A chip or line lands where it was put. */
  | "snap"
  /** Picking a piece up. */
  | "lift"
  /** A step clears. */
  | "success"
  /** A rejected transmit or a compile error. */
  | "error"
  /** A free TEST comes back all green. */
  | "ready"
  /** The slide-to-transmit bolt is thrown. */
  | "transmit"
  /** The level clock enters WARN. */
  | "danger"
  /** Each second while the level clock is CRIT. */
  | "crit"
  /** A world reaction in the transmit cam (a key lights, a door knocks). */
  | "knock"
  /** The transmit cam's payoff (door open, gate open). */
  | "unlock";

/** Vibration patterns in ms: on, off, on, … */
export const HAPTIC_PATTERNS: Record<FeelCue, number[]> = {
  tick: [8],
  snap: [12, 30, 14],
  lift: [6],
  success: [20, 40, 20, 40, 70],
  error: [70, 40, 70],
  ready: [10, 30, 10],
  transmit: [30, 20, 50],
  danger: [180],
  crit: [30, 90, 30],
  knock: [16],
  unlock: [40, 30, 90],
};

/** The vibration for a cue, or null when the player has turned it off or prefers reduced motion. */
export function hapticFor(cue: FeelCue, opts: { enabled: boolean; reducedMotion: boolean }): number[] | null {
  if (!opts.enabled || opts.reducedMotion) return null;
  return HAPTIC_PATTERNS[cue];
}

/**
 * Semitone offset for a combo-tracking sound: each correct piece in a row
 * climbs the scale, capped at an octave so it never gets shrill.
 */
export function comboPitch(streak: number): number {
  const scale = [0, 2, 4, 5, 7, 9, 11, 12];
  return scale[Math.max(0, Math.min(scale.length - 1, streak))];
}

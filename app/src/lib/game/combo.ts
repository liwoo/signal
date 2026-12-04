// ── Combo: clean transmissions in a row ──
// Every transmit Maya accepts extends the combo; a rejected one breaks it.
// From two in a row the step's XP is multiplied (STREAK_TIERS: ×1.2 … ×2.0),
// so getting it right feels like it builds toward something. TEST runs are
// free practice and never touch the combo. Pure.

import { getStreakMultiplier } from "./xp";

export type TransmitOutcome = "clear" | "miss";

/** The combo after a transmit. */
export function nextCombo(combo: number, outcome: TransmitOutcome): number {
  return outcome === "clear" ? combo + 1 : 0;
}

export interface ComboBonus {
  /** XP multiplier for the step that just cleared (1 = none). */
  multiplier: number;
  /** Tier name, e.g. "ON FIRE", or null below two in a row. */
  label: string | null;
}

/** The bonus for a clear that brought the combo to `combo`. */
export function comboBonus(combo: number): ComboBonus {
  const { multiplier, label } = getStreakMultiplier(combo);
  return { multiplier, label };
}

/** "×1.4" — the multiplier as the HUD shows it. */
export function formatMultiplier(multiplier: number): string {
  return `×${Number(multiplier.toFixed(1))}`;
}

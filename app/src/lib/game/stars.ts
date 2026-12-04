// ── Three-star steps ──
// ★ cleared · ★ first try · ★ clean code (every zen rule that applied passed).
// The best result per step is kept, so replaying a step is a reason to come
// back. Pure.

export const MAX_STEP_STARS = 3;

export interface StarInput {
  firstTry: boolean;
  /** Every relevant zen rule passed (no relevant rules counts as clean). */
  cleanCode: boolean;
}

export interface StarBreakdown {
  stars: number;
  /** Which of the three were earned, in display order. */
  earned: [cleared: boolean, firstTry: boolean, cleanCode: boolean];
}

export function starsFor({ firstTry, cleanCode }: StarInput): StarBreakdown {
  return {
    stars: 1 + (firstTry ? 1 : 0) + (cleanCode ? 1 : 0),
    earned: [true, firstTry, cleanCode],
  };
}

/** Keep the best result per step — a worse replay never lowers it. */
export function mergeStepStars(
  current: Record<string, number> | undefined,
  stepId: string,
  stars: number,
): Record<string, number> {
  const prev = current?.[stepId] ?? 0;
  if (prev >= stars) return current ?? {};
  return { ...(current ?? {}), [stepId]: Math.min(MAX_STEP_STARS, Math.max(1, Math.round(stars))) };
}

/** Stars earned across a chapter's steps, out of 3 per step. */
export function chapterStars(
  stepStars: Record<string, number> | undefined,
  stepIds: string[],
): { earned: number; max: number } {
  return {
    earned: stepIds.reduce((sum, id) => sum + (stepStars?.[id] ?? 0), 0),
    max: stepIds.length * MAX_STEP_STARS,
  };
}

/** "★★☆" */
export function starString(stars: number): string {
  const n = Math.max(0, Math.min(MAX_STEP_STARS, stars));
  return "★".repeat(n) + "☆".repeat(MAX_STEP_STARS - n);
}

// ── Story branches (Act IV onward) ──
// Kira's verdict (Boss 3) sets PlayerProgress.storyBranch: "a" trusted, "b"
// rejected. A chapter resolves against it here: branch-only story beats are
// kept or dropped, and the clock is retuned. The code the player writes is
// the same on both paths (docs/act-4-plan.md §2).

import type { Challenge, StoryBranch, TimedEvent } from "@/types/game";

/** No verdict yet (a fresh language that skipped Act III) plays the rejected path's beats. */
export function effectiveBranch(branch: StoryBranch | undefined): "a" | "b" {
  return branch === "a" ? "a" : "b";
}

function keep(events: TimedEvent[], branch: "a" | "b"): TimedEvent[] {
  return events.filter((e) => !e.branch || e.branch === branch).map(({ branch: _b, ...rest }) => {
    void _b;
    return rest;
  });
}

/** The chapter as played on `branch`. Chapters without branch content pass through untouched. */
export function applyStoryBranch(challenge: Challenge, branch: StoryBranch | undefined): Challenge {
  const hasBranchEvents =
    challenge.events.some((e) => e.branch) || challenge.steps.some((s) => s.events.some((e) => e.branch));
  if (!challenge.branches && !hasBranchEvents) return challenge;
  const b = effectiveBranch(branch);
  // Without a verdict the base timings stand; only the beats resolve.
  const tuning = branch === "a" || branch === "b" ? challenge.branches?.[b] : undefined;
  const delta = tuning?.rushDeltaSeconds ?? 0;
  return {
    ...challenge,
    timer: tuning?.timeLimitSeconds ? { ...challenge.timer, timeLimitSeconds: tuning.timeLimitSeconds } : challenge.timer,
    events: keep(challenge.events, b),
    steps: challenge.steps.map((s) => ({
      ...s,
      events: keep(s.events, b),
      rushMode: s.rushMode && delta
        ? { ...s.rushMode, durationSeconds: Math.max(20, s.rushMode.durationSeconds + delta) }
        : s.rushMode,
    })),
  };
}

import type { ChallengeRealization } from "@/types/game";
import type { BossPhaseRealization } from "../realizations";
import { JS_BOSS_01, JS_CHAPTER_01, JS_CHAPTER_02, JS_CHAPTER_03 } from "./act-1";
import { JS_CHAPTER_04, JS_CHAPTER_04_2 } from "./act-2";
import { JS_BOSS_03, JS_CHAPTER_07, JS_CHAPTER_08, JS_CHAPTER_09 } from "./act-3";
import { JS_CHAPTER_10, JS_CHAPTER_10_2, JS_CHAPTER_11 } from "./act-4";
import { JS_LOCKMASTER_PHASES } from "./boss-01";

/** Acts I–IV in JavaScript, keyed by challenge id. */
export const JAVASCRIPT_REALIZATIONS: Record<string, ChallengeRealization> = {
  "chapter-01": JS_CHAPTER_01,
  "chapter-02": JS_CHAPTER_02,
  "chapter-03": JS_CHAPTER_03,
  "boss-01": JS_BOSS_01,
  "chapter-04": JS_CHAPTER_04,
  "chapter-04.2": JS_CHAPTER_04_2,
  "chapter-07": JS_CHAPTER_07,
  "chapter-08": JS_CHAPTER_08,
  "chapter-09": JS_CHAPTER_09,
  "boss-03": JS_BOSS_03,
  "chapter-10": JS_CHAPTER_10,
  "chapter-10.2": JS_CHAPTER_10_2,
  "chapter-11": JS_CHAPTER_11,
};

/** Boss-arena coding phases, keyed by arena level id then phase id. */
export const JAVASCRIPT_BOSS_PHASES: Record<string, Record<string, BossPhaseRealization>> = {
  "boss-01-fight": JS_LOCKMASTER_PHASES,
};

// ── The Field Manual ──
// Dr. Eleanor Reeves wrote a Go primer for her students. Held in this facility
// before Maya, she tore it into chapters and hid one in every place she was
// moved through — for whoever they put in her cell next. Each intro level
// hides exactly one chapter; the player finds it before reaching the terminal
// and reads it (the beginner notes, typeset as a book) before the round.

import type { LanguageId } from "@/types/game";

export interface BookInfo {
  title: string;
  subtitle: string;
  author: string;
  edition: string;
  dedication: string;
  signature: string;
}

export const BOOK: BookInfo = {
  title: "GO",
  subtitle: "A FIELD MANUAL",
  author: "E. REEVES",
  edition: "second printing · annotated",
  dedication: "for whoever they put in this cell next.",
  signature: "— e.r.",
};

// One Reeves book, re-skinned per language: same chapters, same hiding places,
// the primer she wrote for the language the player is learning.
const BOOK_TITLES: Record<LanguageId, string> = {
  go: "GO",
  python: "PYTHON",
  javascript: "JAVASCRIPT",
  rust: "RUST",
};

/** Story text that names the manual ("'go: a field manual'") names the player's language's manual instead. */
export function localizeManualMention(text: string, language: LanguageId): string {
  if (language === "go") return text;
  return text.replace(/'go: a field manual'/g, `'${BOOK_TITLES[language].toLowerCase()}: a field manual'`);
}

export function bookFor(language: LanguageId = "go"): BookInfo {
  return language === "go" ? BOOK : { ...BOOK, title: BOOK_TITLES[language] };
}

export interface BookChapter {
  /** Challenge id this chapter teaches (key into beginner notes). */
  challengeId: string;
  /** 1-based chapter number in the manual. */
  number: number;
  numeral: string;
  /** Chapter title as printed in the book. */
  title: string;
  /** Where Reeves hid it — shown on the found card. */
  hiddenIn: string;
  /** Reeves' handwritten note in the margin of the first page. */
  marginNote: string;
  /** Maya's thought when she finds it (lowercase). */
  found: string;
  /** Per-language overrides where the Go wording doesn't fit (e.g. no "skeleton" outside Go). */
  byLanguage?: Partial<Record<LanguageId, Partial<Pick<BookChapter, "title" | "marginNote" | "found">>>>;
}

export const BOOK_CHAPTERS: BookChapter[] = [
  {
    challengeId: "chapter-01",
    number: 1,
    numeral: "I",
    title: "The Skeleton",
    hiddenIn: "tucked down beside the bunk · cell b-09",
    marginNote: "start with the skeleton. everything else hangs from it.",
    found: "a book chapter, torn out and folded small. 'go: a field manual' — chapter one. someone was in this cell before me.",
    byLanguage: {
      python: { title: "The First Line", marginNote: "one line that runs. everything else follows from it." },
      javascript: { title: "The First Line", marginNote: "one line that runs. everything else follows from it." },
    },
  },
  {
    challengeId: "chapter-02",
    number: 2,
    numeral: "II",
    title: "Loops & Branches",
    hiddenIn: "taped inside the light housing · cell b-09",
    marginNote: "the keypad counts. so can you.",
    found: "chapter two. same handwriting in the margins. whoever hid these was learning exactly what i need.",
  },
  {
    challengeId: "chapter-03",
    number: 3,
    numeral: "III",
    title: "Functions",
    hiddenIn: "behind the hatch grille · corridor b",
    marginNote: "a function is a door you can open twice.",
    found: "chapter three, behind the grille. they came this way too.",
  },
  {
    challengeId: "boss-01",
    number: 4,
    numeral: "IV",
    title: "Weapon Systems",
    hiddenIn: "under the bunk · cell b-10",
    marginNote: "when the lock cycles, don't chase it. predict it.",
    found: "chapter four, in b-10. reeves' handwriting. it was her all along — she hid them for whoever they put in her cell next.",
  },
  {
    challengeId: "chapter-04",
    number: 5,
    numeral: "V",
    title: "Maps & Sets",
    hiddenIn: "behind the rack · surveillance room",
    marginNote: "the roster is a map. keys first, then values.",
    found: "chapter five. reeves said it would be here. maps — keys and values.",
    byLanguage: {
      python: {
        title: "Dicts & Sets",
        marginNote: "the roster is a dictionary. keys first, then values.",
        found: "chapter five. reeves said it would be here. dictionaries — keys and values.",
      },
      javascript: {
        title: "Objects & Sets",
        marginNote: "the roster is an object. keys first, then values.",
        found: "chapter five. reeves said it would be here. objects — keys and values.",
      },
    },
  },
  {
    challengeId: "chapter-04.2",
    number: 6,
    numeral: "VI",
    title: "Strings & Runes",
    hiddenIn: "inside the relay cabinet · comms room",
    marginNote: "they read our words. make the words unreadable.",
    found: "chapter six. the last one she hid. strings, runes, the cipher.",
    byLanguage: {
      python: { title: "Strings & Slices", found: "chapter six. the last one she hid. strings, slices, the cipher." },
      javascript: { title: "Strings & Characters", found: "chapter six. the last one she hid. strings, characters, the cipher." },
      rust: { title: "Strings & Results", found: "chapter six. the last one she hid. strings, chars, the cipher." },
    },
  },
  // ── Act III: Kira's pages ──
  // Reeves' manual ends at chapter six. From here the pages are Kira's — loose
  // sheets in a sharper hand, left exactly where Maya is about to need them.
  // The player learns from the person they will have to judge (boss 3).
  {
    challengeId: "chapter-07",
    number: 7,
    numeral: "VII",
    title: "Closures & Recursion",
    hiddenIn: "clipped inside the archive rack · server room",
    marginNote: "a function that remembers what it saw. useful. so am i. — k.",
    found: "chapter seven. not reeves' handwriting. sharper. someone knew i'd come to this rack. kira.",
    byLanguage: {
      rust: { title: "Recursion & Drop", marginNote: "clean up on the way out, whatever happens. so do i. — k." },
    },
  },
  {
    challengeId: "chapter-08",
    number: 8,
    numeral: "VIII",
    title: "Goroutines & WaitGroups",
    hiddenIn: "taped behind breaker four · circuit array",
    marginNote: "four hands, one moment. the grid never sees you coming. — k.",
    found: "chapter eight. her handwriting again. she knew i'd be at the breakers before i did.",
    byLanguage: {
      python: { title: "Tasks & Gather" },
      javascript: { title: "Promises & the Event Loop" },
      rust: { title: "Threads & Join" },
    },
  },
  {
    challengeId: "chapter-09",
    number: 9,
    numeral: "IX",
    title: "Channels & Select",
    hiddenIn: "under the antenna housing · comms array",
    marginNote: "take the first voice that answers. never wait on a dead line. — k.",
    found: "chapter nine. she's teaching me to listen on her frequencies. that should worry me more than it does.",
    byLanguage: {
      python: { title: "Racing Tasks" },
      javascript: { title: "Racing Promises" },
      rust: { title: "Channels & Timeouts" },
    },
  },
  {
    challengeId: "boss-03",
    number: 10,
    numeral: "X",
    title: "Reading Code",
    hiddenIn: "folded into reeves' coat · dock relay",
    marginNote: "a slice is a window, not a copy. ask who else is looking through it. — e.r.",
    found: "reeves' hand again. she wrote this one for tonight. read before you run.",
    byLanguage: {
      python: { marginNote: "a view is a window, not a copy. ask who else is looking through it. — e.r." },
      javascript: { marginNote: "a subarray is a window, not a copy. ask who else is looking through it. — e.r." },
      rust: { marginNote: "an Arc is a handle, not a copy. ask who else is holding one. — e.r." },
    },
  },
  // ── Act IV: the appendix ──
  // Past the dock, Reeves writes new pages as they run — torn from her own
  // notebook and left at the next door, because the manual never planned for
  // a building that fights back.
  {
    challengeId: "chapter-10",
    number: 11,
    numeral: "XI",
    title: "Mutexes & Atomics",
    hiddenIn: "wedged in the sensor junction box · exit corridor",
    marginNote: "one writer at a time. the lock is the difference between a map and a lie. — e.r.",
    found: "chapter eleven. reeves wrote this one tonight. the ink is still wet.",
    byLanguage: {
      python: { title: "Locks & the Await", marginNote: "the danger lives between the read and the write — wherever you await. — e.r." },
      javascript: { title: "Locks & Atomics", marginNote: "one thread, still a race: the await is where someone cuts in. — e.r." },
      rust: { title: "Mutex, Arc & Atomics", marginNote: "rust puts the data inside the lock. no key, no data. — e.r." },
    },
  },
  {
    challengeId: "chapter-10.2",
    number: 12,
    numeral: "XII",
    title: "Time & Durations",
    hiddenIn: "under the master countdown console · security hub",
    marginNote: "never trust a clock you didn't compute. — e.r.",
    found: "chapter twelve. reeves again. she's been doing the math on ghost's clock since the cell.",
    byLanguage: {
      python: { title: "datetime & timedelta" },
      javascript: { title: "Dates & Milliseconds" },
      rust: { title: "Durations & Honest Clocks" },
    },
  },
  {
    challengeId: "chapter-11",
    number: 13,
    numeral: "XIII",
    title: "JSON & HTTP",
    hiddenIn: "behind the patch panel · uplink closet",
    marginNote: "whatever crossed the wire is a claim, not a fact. check it. — e.r.",
    found: "chapter thirteen. folded small, like she knew i'd be hiding in here.",
    byLanguage: {
      python: { title: "JSON & Requests" },
      javascript: { title: "JSON & fetch" },
      rust: { title: "JSON, Results & the Wire" },
    },
  },
  {
    challengeId: "boss-04",
    number: 14,
    numeral: "XIV",
    title: "Code That Lies",
    hiddenIn: "taped under the corridor terminal · exit corridor",
    marginNote: "it compiles. so did every bug that ever shipped. run it, read it, then believe it. — e.r.",
    found: "the last page she had time to write. four ways a program lies.",
  },
];

export function bookChapterFor(challengeId: string, language: LanguageId = "go"): BookChapter | null {
  const chapter = BOOK_CHAPTERS.find((c) => c.challengeId === challengeId) ?? null;
  if (!chapter || language === "go") return chapter;
  const local = chapter.byLanguage?.[language];
  return {
    ...chapter,
    ...local,
    found: localizeManualMention(local?.found ?? chapter.found, language),
  };
}

/** The chapter a level hands over: "chapter-01-intro" → chapter for "chapter-01". */
export function bookChapterForLevel(levelId: string, language: LanguageId = "go"): BookChapter | null {
  // Level ids can't carry a dot: "chapter-04-2-intro" is chapter "chapter-04.2".
  const challengeId = levelId.replace(/-(intro|complete)$/, "").replace(/^(chapter-\d\d)-(\d)$/, "$1.$2");
  return bookChapterFor(challengeId, language);
}

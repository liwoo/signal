"use client";

// ── Boss 4 · VASIK · TERMINAL 2 — the debugging duel ──
// Vasik's sabotaged route compiler on the left (read-only), the player's copy
// on the right. Every run goes to the real sandbox and is diagnosed bug by bug;
// every 25s without progress Vasik seals a door (−10s). Clear all four and the
// exact route prints → the corridor opens. Study pace: no clock, no seals.
// Rules: src/lib/game/debug-duel.ts · content: src/data/challenges/boss-04.ts.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CodeEditor, TOKEN_COLORS } from "@/components/game/CodeEditor";
import { TwistReveal } from "@/components/story/TwistReveal";
import { useAudio } from "@/hooks/useAudio";
import { getLanguageService } from "@/lib/lang/registry";
import {
  DUEL_BEATS,
  DUEL_BUGS,
  DUEL_DOOR_LINE,
  DUEL_EXPECTED_OUTPUT,
  DUEL_TWIST,
  VASIK_DUEL,
  type DuelBugId,
  type DuelLine,
} from "@/data/challenges/boss-04";
import {
  DOOR_COUNT,
  DUEL_SECONDS,
  RETRY_SECONDS,
  currentBug,
  diagnoseRun,
  fixedCount,
  isRouteDead,
  markProgress,
  mergeBugStates,
  startClock,
  tallyDuel,
  tickClock,
  type BugState,
  type DuelClock,
  type DuelTally,
} from "@/lib/game/debug-duel";
import type { LanguageId } from "@/types/game";

export interface DuelResult {
  won: boolean;
  tally: DuelTally;
  /** Seconds the winning encounter took (for analytics). */
  seconds: number;
}

interface DebugDuelBossProps {
  language: LanguageId;
  compact?: boolean;
  soundEnabled: boolean;
  loopsEnabled: boolean;
  vimEnabled: boolean;
  /** Study pace: no clock, no door seals. */
  study?: boolean;
  onFinish: (result: DuelResult) => void;
}

type Phase = "duel" | "won" | "dead" | "twist";

const VOICE_COLOR: Record<DuelLine["who"], string> = {
  VASIK: "var(--color-alert)",
  MAYA: "var(--color-signal)",
  REEVES: "var(--color-paper)",
  SYS: "var(--color-danger)",
};

const STATE_COLOR: Record<BugState, string> = {
  fixed: "var(--color-signal)",
  present: "var(--color-danger)",
  unknown: "var(--color-dim)",
};

const NONE_SEEN: Record<DuelBugId, BugState> = { crash: "unknown", hops: "unknown", clone: "unknown", missing: "unknown" };

/**
 * Vasik's program coloured with the language's own tokenizer, line by line.
 * Tokenizers may skip whitespace, so gaps between tokens are copied from the
 * source as plain text.
 */
function colorLines(source: string, tokens: { type: string; start: number; end: number }[]): { text: string; color: string }[][] {
  const plain = "var(--color-foreground)";
  const spans: { text: string; color: string }[] = [];
  let pos = 0;
  for (const tok of [...tokens].sort((a, b) => a.start - b.start)) {
    if (tok.start < pos) continue;
    if (tok.start > pos) spans.push({ text: source.slice(pos, tok.start), color: plain });
    spans.push({ text: source.slice(tok.start, tok.end), color: TOKEN_COLORS[tok.type] ?? plain });
    pos = tok.end;
  }
  if (pos < source.length) spans.push({ text: source.slice(pos), color: plain });
  const lines: { text: string; color: string }[][] = [[]];
  for (const span of spans) {
    span.text.split("\n").forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ text: part, color: span.color });
    });
  }
  return lines;
}

/** Maya's lines carry `inline code` — show it as code, not backticks. */
function withCode(text: string): React.ReactNode[] {
  return text.split(/(`[^`]+`)/g).map((part, i) =>
    part.startsWith("`") && part.endsWith("`") && part.length > 1 ? (
      <code key={i} className="px-1 text-[var(--color-foreground)]" style={{ background: "var(--color-code-bg)" }}>{part.slice(1, -1)}</code>
    ) : (
      part
    ),
  );
}

function mmss(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function DebugDuelBoss({ language, compact = false, soundEnabled, loopsEnabled, vimEnabled, study = false, onFinish }: DebugDuelBossProps) {
  const r = VASIK_DUEL[language];
  const lang = getLanguageService(language);
  const audio = useAudio(soundEnabled, loopsEnabled);

  const [phase, setPhase] = useState<Phase>("duel");
  const [code, setCode] = useState(r.program);
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState(0);
  const [bugs, setBugs] = useState<Record<DuelBugId, BugState>>(NONE_SEEN);
  const [output, setOutput] = useState<{ text: string; error: boolean } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [feed, setFeed] = useState<DuelLine[]>([]);
  const [clock, setClock] = useState<DuelClock>(() => startClock(DUEL_SECONDS));
  const [view, setView] = useState<"his" | "mine">("mine");
  const [tally, setTally] = useState<DuelTally | null>(null);
  const clockRef = useRef(clock);
  clockRef.current = clock;
  const nudged = useRef<Set<DuelBugId>>(new Set());
  const beatsSaid = useRef<Set<number>>(new Set());

  const say = useCallback((line: DuelLine) => setFeed((f) => [...f, line].slice(-14)), []);

  // Atmosphere.
  useEffect(() => {
    audio.startLoop("tension-drone", 0.12, 1500);
    audio.playSfx("dread-sting", 0.35);
    return () => audio.stopLoop("tension-drone", 800);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount/unmount only
  }, []);

  // The encounter clock: beats on elapsed time, seals on idle (thriller only).
  useEffect(() => {
    if (phase !== "duel") return;
    const iv = setInterval(() => {
      const prev = clockRef.current;
      if (study) {
        setClock({ ...prev, elapsed: prev.elapsed + 1 });
        return;
      }
      const { clock: next, sealedNow } = tickClock(prev, 1);
      setClock(next);
      if (sealedNow > 0) {
        audio.playSfx("alert-beep", 0.35);
        say(DUEL_DOOR_LINE);
      }
      if (isRouteDead(next)) {
        audio.playSfx("captured-impact", 0.45);
        setPhase("dead");
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [phase, study, audio, say]);

  useEffect(() => {
    for (const [i, b] of DUEL_BEATS.entries()) {
      if (clock.elapsed >= b.at && !beatsSaid.current.has(i)) {
        beatsSaid.current.add(i);
        if (b.line.who === "VASIK") audio.playSfx("keypress-2", 0.2);
        say(b.line);
      }
    }
  }, [clock.elapsed, audio, say]);

  const runCode = async () => {
    if (busy || phase !== "duel") return;
    setBusy(true);
    setNote(null);
    const res = await lang.run({ code });
    setBusy(false);
    setRuns((n) => n + 1);
    const d = diagnoseRun(r, code, { status: res.status, stdout: res.stdout, error: res.error }, lang.lineComment);
    if (d.offline) {
      setNote("the compiler is out of reach. try the run again in a moment.");
      return;
    }
    setOutput(res.status === "ok" ? { text: res.stdout.trimEnd() || "(no output)", error: false } : { text: res.error.trim(), error: true });

    const merged = mergeBugStates(bugs, d.bugs);
    const newlyFixed = DUEL_BUGS.filter((b) => merged[b.id] === "fixed" && bugs[b.id] !== "fixed");
    setBugs(merged);
    if (newlyFixed.length) {
      audio.playSfx("boss-hit", 0.4);
      setClock((c) => markProgress(c));
    }

    if (d.won) {
      const t = tallyDuel(merged, true, clockRef.current.elapsed);
      setTally(t);
      audio.playSfx("door-slide", 0.5);
      setPhase("won");
      return;
    }
    if (d.tampered) {
      setNote("that isn't the route compiler anymore. fix his program — don't replace it.");
      return;
    }
    if (d.otherError) {
      setNote(lang.explainError(res.error, !study));
      return;
    }
    // Maya names the first standing bug she hasn't explained yet.
    const next = DUEL_BUGS.find((b) => merged[b.id] === "present" && !nudged.current.has(b.id));
    if (next) {
      nudged.current.add(next.id);
      say({ who: "MAYA", text: r.nudges[next.id] });
    }
  };

  const retry = () => {
    setCode(r.program);
    setBugs(NONE_SEEN);
    setOutput(null);
    setNote(null);
    nudged.current = new Set();
    setClock(startClock(RETRY_SECONDS));
    setFeed([{ who: "VASIK", text: "Again, then. Same program. Less time." }]);
    setPhase("duel");
  };

  const vasikLines = useMemo(() => colorLines(r.program, lang.tokenize(r.program)), [r.program, lang]);
  const giveUpTally = useMemo(() => tallyDuel(bugs, false, clock.elapsed), [bugs, clock.elapsed]);

  // The win beat: the doors unbolt, Vasik goes quiet, then the twist.
  useEffect(() => {
    if (phase !== "won") return;
    const t = setTimeout(() => setPhase("twist"), 4000);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "twist" && tally) {
    return (
      <TwistReveal
        headline={DUEL_TWIST.headline}
        lines={[...DUEL_TWIST.lines]}
        onDone={() => onFinish({ won: true, tally, seconds: clock.elapsed })}
      />
    );
  }

  const fixed = fixedCount(bugs);
  const standing = currentBug(bugs);
  const urgent = !study && clock.remaining <= 30;

  const vasikPanel = (
    <div className="flex flex-col min-h-0 h-full">
      <div className="px-4 pt-3 pb-1 text-[10px] tracking-[3px] text-[var(--color-dim)]">VASIK&apos;S CODE · READ-ONLY</div>
      <pre className={`flex-1 min-h-0 overflow-auto px-3 pb-3 font-[family-name:var(--font-mono)] ${compact ? "text-[12px]" : "text-[13px]"} leading-[1.7]`}>
        {vasikLines.map((line, i) => (
          <div key={i} className="whitespace-pre">
            <span className="inline-block w-7 text-[var(--color-dim)] opacity-50 select-none">{i + 1}</span>
            {line.map((t, j) => (
              <span key={j} style={{ color: t.color }}>{t.text}</span>
            ))}
          </div>
        ))}
      </pre>
    </div>
  );

  const editorPanel = (
    <div className="flex flex-col min-h-0 h-full">
      <div className="flex-1 min-h-[300px]">
        <CodeEditor
          code={code}
          onCodeChange={setCode}
          onSubmit={runCode}
          onTest={runCode}
          busy={busy}
          testing={busy}
          attempts={runs}
          inRush={urgent}
          baseXP={0}
          rushBonus={0}
          vimEnabled={compact ? false : vimEnabled}
          isMobile={compact}
          language={language}
          disabled={phase !== "duel"}
        />
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[800] flex flex-col" style={{ background: "#020406" }} data-testid="duel-boss">
      {/* Header: title · bug counter · doors · clock */}
      <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-2 border-b border-[var(--color-border)]">
        <span className="text-[10px] tracking-[3px] font-[family-name:var(--font-display)] text-[var(--color-alert)] whitespace-nowrap">
          <span className="inline-block w-2 h-2 mr-2 align-middle" style={{ background: "var(--color-alert)", opacity: 0.8 }} />
          {compact ? "VASIK · T2" : "VASIK · TERMINAL 2 · ROUTE COMPILER"}
        </span>
        <div className="flex items-center gap-4 whitespace-nowrap">
          <span className="text-[10px] tracking-[2px] text-[var(--color-dim)]" data-testid="duel-bug-count">
            BUGS {fixed}/{DUEL_BUGS.length}
          </span>
          <span className="flex gap-1" aria-label={`${clock.sealed} of ${DOOR_COUNT} doors sealed`}>
            {Array.from({ length: DOOR_COUNT }, (_, i) => (
              <span
                key={i}
                className="inline-block w-3 h-3 border"
                style={{
                  borderColor: i < clock.sealed ? "var(--color-danger)" : "var(--color-signal)",
                  background: i < clock.sealed ? "var(--color-danger)" : phase === "won" ? "var(--color-signal)" : "transparent",
                  opacity: i < clock.sealed ? 0.9 : 0.7,
                }}
              />
            ))}
          </span>
          {!study && (
            <span
              className="text-[13px] tracking-[2px] font-[family-name:var(--font-display)]"
              style={{ color: urgent ? "var(--color-danger)" : "var(--color-alert)" }}
              data-testid="duel-clock"
            >
              {mmss(clock.remaining)}
            </span>
          )}
        </div>
      </div>

      {compact && (
        <div className="shrink-0 grid grid-cols-2 border-b border-[var(--color-border)]">
          {(["his", "mine"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className="py-2 text-[10px] tracking-[3px] font-[family-name:var(--font-display)] bg-transparent cursor-pointer"
              style={{ color: view === v ? "var(--color-signal)" : "var(--color-dim)", borderBottom: view === v ? "1px solid var(--color-signal)" : "1px solid transparent" }}
            >
              {v === "his" ? "VASIK'S CODE" : "YOUR CODE"}
            </button>
          ))}
        </div>
      )}

      <div className={`flex-1 min-h-0 ${compact ? "flex flex-col" : "grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.8fr)]"}`}>
        {compact ? (
          <div className="flex-1 min-h-0">{view === "his" ? vasikPanel : editorPanel}</div>
        ) : (
          <>
            <div className="min-h-0 border-r border-[var(--color-border)]">{vasikPanel}</div>
            <div className="min-h-0 border-r border-[var(--color-border)]">{editorPanel}</div>
          </>
        )}

        {/* Bugs · last run · the channel */}
        <div className={`flex flex-col min-h-0 ${compact ? "max-h-[42vh] border-t border-[var(--color-border)]" : ""}`}>
          <div className="shrink-0 px-4 pt-3 pb-2 flex flex-col gap-1.5" data-testid="duel-bugs">
            {DUEL_BUGS.map((b, i) => {
              const s = bugs[b.id];
              return (
                <div key={b.id} className="text-[12px] leading-[1.5]">
                  <span style={{ color: STATE_COLOR[s] }}>
                    {s === "fixed" ? "■" : s === "present" ? "▲" : "□"} {i + 1}. {b.title}
                  </span>
                  {s === "present" && <div className="text-[11px] text-[var(--color-dim)] pl-4">{b.symptom}</div>}
                  {s !== "fixed" && standing === b.id && s === "unknown" && runs > 0 && (
                    <div className="text-[11px] text-[var(--color-dim)] pl-4">hidden behind an earlier bug</div>
                  )}
                </div>
              );
            })}
          </div>

          {output && (
            <div className="shrink-0 mx-4 mb-2 border border-[var(--color-border)]">
              <div className="px-2 pt-1 text-[9px] tracking-[3px] text-[var(--color-dim)]">LAST RUN</div>
              <pre
                className="px-2 pb-2 max-h-[140px] overflow-auto text-[11px] leading-[1.5] whitespace-pre-wrap font-[family-name:var(--font-mono)]"
                style={{ color: output.error ? "var(--color-danger)" : "var(--color-foreground)" }}
                data-testid="duel-output"
              >
                {output.text}
              </pre>
            </div>
          )}
          {note && <div className="shrink-0 mx-4 mb-2 text-[12px] text-[var(--color-danger)]">{note}</div>}

          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-2 flex flex-col gap-2 border-t border-[var(--color-border)]" aria-live="polite">
            {feed.map((l, i) => (
              <div key={i} className="msg-enter text-[13px] leading-[1.55]">
                <div className="text-[9px] tracking-[2px] opacity-70" style={{ color: VOICE_COLOR[l.who] }}>{l.who}</div>
                <div style={{ color: VOICE_COLOR[l.who] }}>{withCode(l.text)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {phase === "won" && (
        <div className="absolute inset-0 z-10 flex items-center justify-center" style={{ background: "rgba(2,4,6,0.82)" }}>
          <div className="text-center flex flex-col gap-3 px-6">
            <div className="text-[11px] tracking-[5px] text-[var(--color-signal)] font-[family-name:var(--font-display)]">ROUTE COMPILED</div>
            <pre className="text-[12px] leading-[1.6] text-[var(--color-foreground)] font-[family-name:var(--font-mono)]">{DUEL_EXPECTED_OUTPUT}</pre>
            <div className="text-[11px] tracking-[3px] text-[var(--color-dim)]">THE DOORS UNBOLT · VASIK IS QUIET</div>
          </div>
        </div>
      )}

      {phase === "dead" && (
        <div className="absolute inset-0 z-10 flex items-center justify-center" style={{ background: "rgba(2,4,6,0.9)" }} data-testid="duel-dead">
          <div className="text-center flex flex-col items-center gap-4 px-6 max-w-[440px]">
            <div className="text-[14px] tracking-[6px] text-[var(--color-danger)] font-[family-name:var(--font-display)]">ROUTE DEAD</div>
            <div className="text-[13px] leading-[1.6] text-[var(--color-dim)]">
              {clock.sealed >= DOOR_COUNT ? "every door on the route is sealed." : "the window closed."} {fixed} of {DUEL_BUGS.length} bugs fixed
              {giveUpTally.total ? ` · ${giveUpTally.total} xp's worth of reading` : ""}. same program, same four bugs — you know where they are now.
            </div>
            <button
              type="button"
              onClick={retry}
              className="border border-[var(--color-alert)] text-[var(--color-alert)] px-6 py-2 text-[11px] tracking-[3px] font-[family-name:var(--font-display)] bg-transparent cursor-pointer"
            >
              RETRY · {mmss(RETRY_SECONDS)} ▸
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

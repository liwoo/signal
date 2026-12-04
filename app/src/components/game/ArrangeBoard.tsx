"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { ArrangePuzzle, LanguageId } from "@/types/game";
import {
  assembleArrangement,
  isArrangementSolved,
  moveTile,
  placementStatus,
  shuffledTiles,
  type ArrangeTile,
} from "@/lib/game/arrange";
import { comboPitch } from "@/lib/game/feel";
import { getLanguageService } from "@/lib/lang/registry";
import { TOKEN_COLORS } from "./token-colors";
import { useFeel } from "./FeelContext";

interface ArrangeBoardProps {
  puzzle: ArrangePuzzle;
  /** Stable per step, so the shuffle doesn't change under the player. */
  seed: number;
  language: LanguageId;
  disabled?: boolean;
  fontSize: number;
  onCodeChange: (code: string) => void;
  /** Leave the puzzle for the keyboard (the arranged code carries over). */
  onTypeInstead: () => void;
}

/** Drag distance (px) before a press on a placed line becomes a drag. */
const DRAG_SLOP = 6;

/**
 * The first program, built from its shuffled pieces: tap a piece in the tray
 * to place it, tap a placed piece to send it back, drag placed lines to
 * reorder. Every change is the player's code — TEST and TRANSMIT grade it.
 */
export function ArrangeBoard({ puzzle, seed, language, disabled, fontSize, onCodeChange, onTypeInstead }: ArrangeBoardProps) {
  const feel = useFeel();
  const lang = getLanguageService(language);
  const tray = useMemo(() => shuffledTiles(puzzle, seed), [puzzle, seed]);
  const byId = useMemo(() => new Map(tray.map((t) => [t.id, t])), [tray]);
  const [placed, setPlaced] = useState<string[]>([]);
  const lineMode = puzzle.unit === "line";
  const status = placementStatus(puzzle, placed);
  const solved = isArrangementSolved(puzzle, placed);

  // The arrangement is the code. Start from an empty editor like a typed step.
  const onCodeChangeRef = useRef(onCodeChange);
  useEffect(() => {
    onCodeChangeRef.current = onCodeChange;
  }, [onCodeChange]);
  useEffect(() => {
    onCodeChangeRef.current(assembleArrangement(puzzle, placed));
  }, [placed, puzzle]);

  const wasSolved = useRef(false);
  useEffect(() => {
    if (solved && !wasSolved.current) feel.cue("ready");
    wasSolved.current = solved;
  }, [solved, feel]);

  const place = (tile: ArrangeTile) => {
    if (disabled) return;
    setPlaced((p) => [...p, tile.id]);
    feel.cue("snap", { pitch: comboPitch(placed.length) });
  };
  const unplace = (index: number) => {
    if (disabled) return;
    setPlaced((p) => p.filter((_, i) => i !== index));
    feel.cue("lift");
  };

  // ── Drag-to-reorder for placed lines ──
  const drag = useRef<{ index: number; startY: number; moved: boolean; rowH: number; pointerId: number } | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragDy, setDragDy] = useState(0);

  const onLineDown = (e: ReactPointerEvent<HTMLButtonElement>, index: number) => {
    if (disabled) return;
    const row = e.currentTarget.getBoundingClientRect();
    drag.current = { index, startY: e.clientY, moved: false, rowH: row.height + 6, pointerId: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onLineMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.abs(dy) < DRAG_SLOP) return;
    if (!d.moved) {
      d.moved = true;
      setDragIndex(d.index);
      feel.cue("lift");
    }
    // Crossing half a row swaps with the neighbour; the drag origin follows.
    if (dy > d.rowH * 0.55 && d.index < placed.length - 1) {
      const from = d.index;
      setPlaced((p) => moveTile(p, from, from + 1));
      d.index += 1;
      d.startY += d.rowH;
      setDragIndex(d.index);
      feel.cue("tick");
    } else if (dy < -d.rowH * 0.55 && d.index > 0) {
      const from = d.index;
      setPlaced((p) => moveTile(p, from, from - 1));
      d.index -= 1;
      d.startY -= d.rowH;
      setDragIndex(d.index);
      feel.cue("tick");
    }
    setDragDy(e.clientY - d.startY);
  };
  const onLineUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    setDragIndex(null);
    setDragDy(0);
    if (d.moved) feel.cue("snap");
    else unplace(d.index);
  };

  const remaining = tray.filter((t) => !placed.includes(t.id));

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={{ background: "var(--color-code-bg)" }}>
      <div
        className="flex shrink-0 items-center justify-between gap-2 px-3 py-1.5 text-[10px] tracking-[2px] font-[family-name:var(--font-display)]"
        style={{ color: solved ? "var(--color-signal)" : "var(--color-dim)", borderBottom: "1px solid var(--color-border)" }}
      >
        <span>{solved ? "▸ READY TO TRANSMIT" : lineMode ? "TAP PIECES IN ORDER · DRAG TO FIX" : "TAP PIECES IN ORDER"}</span>
        <button
          type="button"
          onClick={onTypeInstead}
          className="min-h-9 bg-transparent px-2 text-[10px] tracking-[1.5px]"
          style={{ color: "var(--color-dim)", border: "1px solid var(--color-border)" }}
        >
          ⌨ TYPE IT
        </button>
      </div>

      {/* The program being built */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3" aria-label="Your program" role="list">
        {placed.length === 0 ? (
          <div className="py-6 text-center text-[12px]" style={{ color: "var(--color-dim)" }}>
            {lineMode ? "tap the first line of the program ↓" : "tap the first piece ↓"}
          </div>
        ) : lineMode ? (
          <div className="flex flex-col gap-1.5">
            {placed.map((id, i) => {
              const tile = byId.get(id)!;
              const dragging = dragIndex === i;
              return (
                <button
                  key={id}
                  type="button"
                  role="listitem"
                  aria-label={`${tile.text.trim()} — line ${i + 1}, tap to remove, drag to move`}
                  onPointerDown={(e) => onLineDown(e, i)}
                  onPointerMove={onLineMove}
                  onPointerUp={onLineUp}
                  onPointerCancel={onLineUp}
                  onClick={(e) => {
                    if (e.detail === 0) unplace(i); // keyboard
                  }}
                  className="arrange-tile flex min-h-11 w-full items-center gap-2 px-2 text-left"
                  style={{
                    touchAction: "none",
                    position: "relative",
                    zIndex: dragging ? 5 : 1,
                    // The reference program's blank lines show as breathing room.
                    marginBottom: tile.blankAfter && i < placed.length - 1 ? 10 : 0,
                    transform: dragging ? `translateY(${dragDy}px) scale(1.02)` : undefined,
                    transition: dragging ? "none" : "transform .18s cubic-bezier(.2,.9,.3,1.3)",
                    background: dragging ? "rgba(var(--signal-rgb),.08)" : "var(--color-panel)",
                    border: `1px solid ${status[i] ? "var(--color-signal)" : dragging ? "var(--color-signal)" : "var(--color-border)"}`,
                  }}
                >
                  <span aria-hidden="true" className="text-[10px]" style={{ color: "var(--color-dim)" }}>⋮⋮</span>
                  <Snippet text={tile.text} tokenize={lang.tokenize} fontSize={fontSize} />
                  {status[i] ? <span aria-hidden="true" className="ml-auto text-[12px]" style={{ color: "var(--color-signal)" }}>✓</span> : null}
                </button>
              );
            })}
          </div>
        ) : (
          <div
            className="flex flex-wrap items-center gap-1 p-2"
            style={{ border: `1px dashed ${solved ? "var(--color-signal)" : "var(--color-border)"}` }}
          >
            {placed.map((id, i) => (
              <button
                key={id}
                type="button"
                role="listitem"
                aria-label={`${byId.get(id)!.text} — tap to remove`}
                onClick={() => unplace(i)}
                className="arrange-tile min-h-11 bg-transparent px-1"
              >
                <Snippet text={byId.get(id)!.text} tokenize={lang.tokenize} fontSize={fontSize} />
              </button>
            ))}
            {!solved ? <span aria-hidden="true" className="inline-block h-5 w-[2px]" style={{ background: "var(--color-signal)", animation: "blink 1s step-end infinite" }} /> : null}
          </div>
        )}
      </div>

      {/* The tray */}
      <div
        className="flex shrink-0 flex-wrap gap-1.5 p-2"
        style={{ borderTop: "1px solid var(--color-border)", background: "#04090f", minHeight: 60 }}
        aria-label="Pieces"
      >
        {remaining.length === 0 ? (
          <span className="self-center px-1 text-[11px]" style={{ color: "var(--color-dim)" }}>
            {solved ? "all pieces in · transmit it to maya" : "every piece is in · tap one above to take it back"}
          </span>
        ) : (
          remaining.map((tile) => (
            <button
              key={tile.id}
              type="button"
              disabled={disabled}
              onClick={() => place(tile)}
              className={`arrange-tile min-h-11 px-2.5 text-left disabled:opacity-40 ${lineMode ? "w-full" : ""}`}
              style={{ background: "var(--color-panel)", border: "1px solid var(--color-border)" }}
            >
              <Snippet text={lineMode ? tile.text.trim() : tile.text} tokenize={lang.tokenize} fontSize={fontSize} />
            </button>
          ))
        )}
      </div>
    </div>
  );
}

/** A piece of code, syntax-coloured by the active language's tokenizer. */
function Snippet({ text, tokenize, fontSize }: { text: string; tokenize: (s: string) => { type: string; start: number; end: number }[]; fontSize: number }) {
  const parts = useMemo(() => {
    const out: { t: string; c: string }[] = [];
    let at = 0;
    for (const tok of tokenize(text)) {
      if (tok.start > at) out.push({ t: text.slice(at, tok.start), c: "var(--color-foreground)" });
      out.push({ t: text.slice(tok.start, tok.end), c: TOKEN_COLORS[tok.type] ?? "var(--color-foreground)" });
      at = tok.end;
    }
    if (at < text.length) out.push({ t: text.slice(at), c: "var(--color-foreground)" });
    return out;
  }, [text, tokenize]);
  return (
    <code className="whitespace-pre" style={{ fontSize: Math.min(fontSize, 16), tabSize: 4, fontFamily: "var(--font-mono)" }}>
      {parts.map((p, i) => (
        <span key={i} style={{ color: p.c === "transparent" ? "inherit" : p.c }}>{p.t}</span>
      ))}
    </code>
  );
}

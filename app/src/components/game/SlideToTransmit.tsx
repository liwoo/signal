"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useFeel } from "./FeelContext";

interface SlideToTransmitProps {
  onSubmit: () => void;
  disabled: boolean;
  busy: boolean;
  /** A passing TEST lit it up: sending is the obvious next move. */
  ready: boolean;
  inRush: boolean;
}

/** How far (fraction of the track) the bolt must travel to send. */
const THROW_AT = 0.8;

/**
 * TRANSMIT on a phone is a bolt you throw, not a button you brush: slide it
 * across to send to Maya. Sending is a moment (charge-up sound, buzz) and a
 * stray thumb can't spend an attempt. Keyboard and switch users still
 * activate it as a button.
 */
export function SlideToTransmit({ onSubmit, disabled, busy, ready, inRush }: SlideToTransmitProps) {
  const feel = useFeel();
  const trackRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ startX: number; max: number; pointerId: number; quarter: number } | null>(null);
  const [offset, setOffset] = useState(0);
  const [thrown, setThrown] = useState(false);
  const [nudge, setNudge] = useState(0);
  const [dragging, setDragging] = useState(false);

  // Once the transmission is over, the bolt returns (adjusted during render,
  // so it lands in the same paint as the busy flag).
  const [prevBusy, setPrevBusy] = useState(busy);
  if (busy !== prevBusy) {
    setPrevBusy(busy);
    if (!busy) {
      setThrown(false);
      setOffset(0);
    }
  }

  const accent = inRush ? "var(--color-alert)" : "var(--color-signal)";
  const knob = 40;

  const onDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || busy) return;
    const track = trackRef.current;
    if (!track) return;
    drag.current = { startX: e.clientX, max: Math.max(1, track.clientWidth - knob - 4), pointerId: e.pointerId, quarter: 0 };
    track.setPointerCapture(e.pointerId);
    setDragging(true);
    feel.cue("lift");
  };
  const onMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const next = Math.max(0, Math.min(d.max, e.clientX - d.startX));
    const quarter = Math.floor((next / d.max) * 4);
    if (quarter > d.quarter) feel.cue("tick", { pitch: quarter * 2 });
    d.quarter = quarter;
    setOffset(next);
  };
  const onUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (offset >= d.max * THROW_AT) {
      setOffset(d.max);
      setThrown(true);
      feel.cue("transmit");
      onSubmit();
    } else {
      // A tap (or a timid slide) springs back and shows which way to go.
      setOffset(0);
      if (offset < 8) setNudge((n) => n + 1);
    }
  };

  const label = busy ? "TRANSMITTING…" : "TRANSMIT TO MAYA ▸";
  const fill = ready ? accent : "rgba(var(--signal-rgb),.06)";

  return (
    <button
      ref={trackRef}
      type="button"
      data-tour="transmit-btn"
      aria-label={`${label} — slide right to send. Counts as a try.`}
      disabled={disabled}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onClick={(e) => {
        // Keyboard / switch access: a real click with no pointer travel.
        if (e.detail === 0 && !disabled && !busy) {
          feel.cue("transmit");
          onSubmit();
        }
      }}
      className="relative min-h-12 min-w-0 flex-1 overflow-hidden disabled:cursor-not-allowed disabled:opacity-35"
      style={{
        touchAction: "none",
        background: inRush ? "rgba(255,80,20,.1)" : "rgba(var(--signal-rgb),.04)",
        border: `1px solid ${inRush ? "#ff6a2a" : "var(--color-signal)"}`,
      }}
    >
      {/* The charge trail behind the bolt */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0"
        style={{
          width: offset + knob,
          background: ready ? fill : `linear-gradient(90deg, rgba(var(--signal-rgb),.04), rgba(var(--signal-rgb),${0.08 + (offset / 300) * 0.25}))`,
          transition: dragging ? "none" : "width .25s cubic-bezier(.2,.9,.3,1.2)",
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pl-10 text-[12px] tracking-[1.5px] font-[family-name:var(--font-display)] max-[374px]:text-[10px] max-[374px]:tracking-[0.5px]"
        style={{ color: ready ? "var(--color-background)" : accent, opacity: thrown ? 0.5 : 1 - Math.min(0.6, offset / 260) }}
      >
        <span className="whitespace-nowrap">{label}</span>
        <span className="text-[10px] tracking-[1px] opacity-70">{busy ? "COUNTS AS A TRY" : "SLIDE TO SEND →"}</span>
      </span>
      <span
        key={nudge}
        aria-hidden="true"
        className={`absolute inset-y-0.5 left-0.5 flex items-center justify-center text-[14px] font-bold${nudge ? " slide-nudge" : ""}`}
        style={{
          width: knob,
          transform: `translateX(${offset}px)`,
          transition: dragging ? "none" : "transform .25s cubic-bezier(.2,.9,.3,1.2)",
          background: accent,
          color: "var(--color-background)",
        }}
      >
        {busy ? "◉" : "▸▸"}
      </span>
    </button>
  );
}

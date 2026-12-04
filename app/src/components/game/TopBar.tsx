"use client";

import type { ReactNode } from "react";
import { LanguageMascot } from "@/components/ui/LanguageMascot";
import { useLanguage } from "@/components/game/LanguageContext";
import { LANGUAGE_OPTIONS } from "@/lib/lang/registry";
import { getStreakMultiplier } from "@/lib/game/xp";
import { formatMultiplier } from "@/lib/game/combo";

interface TopBarProps {
  xp: number;
  xpMax: number;
  level: number;
  inRush: boolean;
  busy: boolean;
  timerSlot?: ReactNode;
  hearts?: number;
  compact?: boolean;
  /** Background music state; renders the ♪ toggle when a handler is given. */
  musicEnabled?: boolean;
  onToggleMusic?: () => void;
  /** Phone vibration state; renders the ≋ toggle when a handler is given. */
  hapticsEnabled?: boolean;
  onToggleHaptics?: () => void;
  /** Clean transmits in a row — shown as the live multiplier from two. */
  combo?: number;
}

export function TopBar({ xp, xpMax, level, inRush, busy, timerSlot, hearts, compact = false, musicEnabled = true, onToggleMusic, hapticsEnabled = true, onToggleHaptics, combo = 0 }: TopBarProps) {
  const comboTier = getStreakMultiplier(combo);
  const pct = Math.min((xp / xpMax) * 100, 100);
  const language = useLanguage();
  const langLabel = LANGUAGE_OPTIONS.find((o) => o.id === language)?.label ?? "GO";

  return (
    <div
      className={`h-10 flex items-center shrink-0 transition-colors duration-500 ${compact ? "gap-2 px-2" : "gap-3.5 px-3.5"}`}
      style={{
        background: "var(--color-panel)",
        borderBottom: `1px solid ${inRush ? "#3a1a0a" : "var(--color-border)"}`,
      }}
    >
      {/* Logo */}
      <div className={`font-[family-name:var(--font-display)] text-[var(--color-signal)] shrink-0 glow-pulse ${compact ? "text-[10px] tracking-[2px]" : "text-[11px] tracking-[4px]"}`}>
        SIGNAL
      </div>

      {/* The language being learned — its mascot, always in view */}
      <div
        className="flex items-center gap-1.5 shrink-0"
        title={`learning in ${langLabel.toLowerCase()}`}
        aria-label={`learning in ${langLabel.toLowerCase()}`}
      >
        <LanguageMascot language={language} size={compact ? 18 : 20} />
        {!compact ? (
          <span className="font-[family-name:var(--font-display)] text-[var(--color-signal)] text-[9px] tracking-[2px]">
            {langLabel}
          </span>
        ) : null}
      </div>

      {/* XP Bar */}
      <div className="flex items-center gap-2 flex-1">
        <div className="font-[family-name:var(--font-display)] text-[var(--color-signal)] text-[10px] tracking-[2px] shrink-0">
          LV{level}
        </div>
        <div className="flex-1 h-1 border border-[#0a2a1a] overflow-hidden relative" style={{ background: "#061810" }}>
          <div
            className="h-full transition-[width] duration-900"
            style={{
              width: `${pct}%`,
              background: "linear-gradient(90deg, #2a8a4a, var(--color-signal))",
              boxShadow: "0 0 8px rgba(var(--signal-rgb),.5)",
              transitionTimingFunction: "cubic-bezier(.17,.67,.35,1.2)",
            }}
          />
        </div>
        {!compact ? <div
          className="text-[var(--color-signal)] text-[10px] font-bold shrink-0"
          style={{ textShadow: "0 0 8px rgba(var(--signal-rgb),.5), 0 0 20px rgba(var(--signal-rgb),.2)" }}
        >
          {xp} XP
        </div> : null}
      </div>

      {/* Hearts */}
      {hearts !== undefined && (compact ? (
        <span
          className="shrink-0 text-[10px]"
          aria-label={`${hearts} hearts remaining`}
          style={{ color: "var(--color-danger)" }}
        >
          ♥{hearts}
        </span>
      ) : (
        <div className="flex items-center gap-0.5 shrink-0">
          {Array.from({ length: hearts }).map((_, i) => (
            <span
              key={i}
              className="text-[10px]"
              style={{
                color: "var(--color-danger)",
                textShadow: "0 0 4px rgba(255,64,64,.3)",
              }}
            >
              ♥
            </span>
          ))}
        </div>
      ))}

      {/* Background music toggle — SFX stay on either way */}
      {onToggleMusic && (
        <button
          type="button"
          onClick={onToggleMusic}
          aria-pressed={musicEnabled}
          aria-label={musicEnabled ? "Mute background music" : "Unmute background music"}
          title={musicEnabled ? "Background music on · click to mute" : "Background music off · click to unmute"}
          className={`shrink-0 bg-transparent cursor-pointer tracking-[1px] transition-colors ${compact ? "h-7 px-2 text-[11px] leading-none" : "px-2 py-0.5 text-[10px] tracking-[2px]"}`}
          style={{
            color: musicEnabled ? "var(--color-signal)" : "var(--color-dim)",
            border: `1px solid ${musicEnabled ? "rgba(var(--signal-rgb),.25)" : "rgba(255,255,255,.12)"}`,
            textDecoration: musicEnabled ? "none" : "line-through",
          }}
        >
          {compact ? "\u266A" : musicEnabled ? "\u266A ON" : "\u266A OFF"}
        </button>
      )}

      {/* Phone vibration toggle */}
      {onToggleHaptics && (
        <button
          type="button"
          onClick={onToggleHaptics}
          aria-pressed={hapticsEnabled}
          aria-label={hapticsEnabled ? "Turn vibration off" : "Turn vibration on"}
          className="h-7 shrink-0 bg-transparent px-1.5 text-[12px] leading-none"
          style={{
            color: hapticsEnabled ? "var(--color-signal)" : "var(--color-dim)",
            border: `1px solid ${hapticsEnabled ? "rgba(var(--signal-rgb),.25)" : "rgba(255,255,255,.12)"}`,
            textDecoration: hapticsEnabled ? "none" : "line-through",
          }}
        >
          ≋
        </button>
      )}

      {/* Live combo — only once it's worth something */}
      {comboTier.label ? (
        <span
          key={combo}
          className="reward-badge shrink-0 font-[family-name:var(--font-display)] text-[11px] tracking-[1px]"
          title={`${comboTier.label} — ${combo} clean transmits in a row`}
          style={{ color: "var(--color-win)", textShadow: "0 0 8px color-mix(in srgb, var(--color-win) 50%, transparent)" }}
        >
          {formatMultiplier(comboTier.multiplier)}
        </span>
      ) : null}

      {/* Level Timer */}
      {timerSlot}

      {/* Status — only speaks up when something is happening (the timer already says LIVE) */}
      {(inRush || busy) && (
        <span
          className="text-[10px] tracking-[2px]"
          style={{
            color: inRush ? "var(--color-danger)" : "var(--color-alert)",
            animation: inRush ? "blink .5s step-end infinite" : "none",
          }}
        >
          {compact ? "●" : `● ${inRush ? "RUSH" : "TX"}`}
        </span>
      )}
    </div>
  );
}

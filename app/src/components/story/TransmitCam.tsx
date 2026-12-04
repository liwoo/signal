"use client";

import { useEffect, useRef, useState } from "react";
import {
  consequenceDurationMs,
  type AccessLevel,
  type ConsequenceScene,
} from "@/lib/game/consequence";
import { useFeel } from "@/components/game/FeelContext";

interface TransmitCamProps {
  scene: ConsequenceScene;
  onDone: () => void;
}

/** How often a new key / gauge lights. */
const BEAT_MS = 170;

const ACCESS_COLOR: Record<AccessLevel, string> = {
  DENY: "var(--color-danger)",
  WARN: "var(--color-alert)",
  GRANT: "var(--color-world)",
  OVERRIDE: "var(--color-win)",
};

/**
 * The first beat of a clear: a 2–3 second cut to Maya's side, where the
 * program's output happens to something — her terminal lights, the keypad
 * cycles, the door gives, the shaft gate opens. Tap to skip. Then the reward
 * card. (Playtests: non-coders cleared steps without knowing what the code
 * did. This shows them.)
 */
export function TransmitCam({ scene, onDone }: TransmitCamProps) {
  const feel = useFeel();
  const [beat, setBeat] = useState(0);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  const count = beatCount(scene);

  // Light one thing per beat, with a click for each; the payoff lands last.
  useEffect(() => {
    let n = 0;
    const iv = setInterval(() => {
      n += 1;
      setBeat(n);
      if (n <= count) feel.cue("knock", { pitch: Math.min(12, n), volume: 0.5 });
      if (n === count + 1) {
        const opens = "opens" in scene ? scene.opens : true;
        feel.cue(opens ? "unlock" : "error");
      }
    }, BEAT_MS);
    const done = setTimeout(() => doneRef.current(), consequenceDurationMs(scene));
    return () => {
      clearInterval(iv);
      clearTimeout(done);
    };
  }, [scene, count, feel]);

  const finished = beat > count;

  return (
    <button
      type="button"
      onClick={() => doneRef.current()}
      aria-label={`${scene.caption}. Tap to continue.`}
      className="cam-in fixed inset-0 z-[9998] flex cursor-pointer flex-col items-center justify-center gap-4 border-0 p-4"
      style={{ background: "rgba(2,5,9,.92)" }}
    >
      <div
        className="absolute left-3 top-3 flex items-center gap-2 text-[10px] tracking-[3px] font-[family-name:var(--font-display)]"
        style={{ color: "var(--color-danger)" }}
      >
        <span style={{ animation: "blink 1s step-end infinite" }}>●</span> REC · MAYA&apos;S CAM
      </div>
      <div className="absolute right-3 top-3 text-[10px] tracking-[2px]" style={{ color: "var(--color-dim)" }}>
        TAP TO SKIP
      </div>
      <div
        className="text-[12px] tracking-[4px] font-[family-name:var(--font-display)]"
        style={{ color: finished ? "var(--color-world)" : "var(--color-foreground)", textShadow: finished ? "0 0 12px color-mix(in srgb, var(--color-world) 60%, transparent)" : "none" }}
      >
        {scene.caption}
      </div>

      {/* A slightly tilted stage — depth without a second WebGL context. */}
      <div style={{ perspective: 760 }}>
        <div
          style={{ transform: "rotateX(14deg) rotateY(-8deg)", transformStyle: "preserve-3d", padding: 14, border: "1px solid var(--color-border)", background: "linear-gradient(180deg, #071421, #03080e)" }}
        >
          <Stage scene={scene} beat={beat} />
        </div>
      </div>

      <div className="text-[10px] tracking-[2px]" style={{ color: "var(--color-dim)" }}>
        YOUR CODE DID THIS
      </div>
      <div className="pointer-events-none absolute inset-0" style={{ background: "repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 1px, transparent 1px 3px)" }} />
    </button>
  );
}

function beatCount(scene: ConsequenceScene): number {
  switch (scene.kind) {
    case "signal":
      return 4;
    case "locate":
      return 3;
    case "keypad":
      return scene.codes.length;
    case "door":
      return scene.codes.length;
    case "shaft":
      return scene.sums.length * 2;
    case "gate":
      return scene.checks.length * 2;
  }
}

function Stage({ scene, beat }: { scene: ConsequenceScene; beat: number }) {
  switch (scene.kind) {
    case "signal":
      return (
        <div className="flex w-[260px] max-w-[78vw] flex-col gap-2">
          <div className="flex h-[96px] items-center px-3" style={{ background: "#020a06", border: "1px solid var(--color-world)" }}>
            <span
              className="overflow-hidden whitespace-nowrap text-[14px]"
              style={{
                color: "var(--color-world)",
                textShadow: "0 0 8px color-mix(in srgb, var(--color-world) 70%, transparent)",
                width: `${Math.min(100, (beat / 4) * 100)}%`,
                transition: `width ${BEAT_MS}ms steps(6)`,
              }}
            >
              &gt; {scene.line}
            </span>
          </div>
          <div className="flex items-end justify-center gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={beat > i ? "cam-key-on" : ""}
                style={{ width: 10, height: 8 + i * 6, background: beat > i ? "var(--color-world)" : "var(--color-border)" }}
              />
            ))}
            <span className="ml-2 text-[10px] tracking-[2px]" style={{ color: beat >= 4 ? "var(--color-world)" : "var(--color-dim)" }}>
              {beat >= 4 ? "LINK UP" : "LINKING"}
            </span>
          </div>
        </div>
      );
    case "locate": {
      const floors = Math.max(4, scene.sublevel);
      return (
        <div className="flex w-[260px] max-w-[78vw] flex-col gap-[3px]">
          <div className="mb-1 text-center text-[10px] tracking-[3px]" style={{ color: "var(--color-dim)" }}>
            FACILITY · SURFACE
          </div>
          {Array.from({ length: floors }, (_, i) => {
            const level = i + 1;
            const here = level === scene.sublevel;
            return (
              <div
                key={level}
                className="relative flex h-9 items-center justify-between px-2 text-[10px] tracking-[2px]"
                style={{
                  border: `1px solid ${here && beat >= 2 ? "var(--color-world)" : "var(--color-border)"}`,
                  background: here && beat >= 2 ? "color-mix(in srgb, var(--color-world) 10%, transparent)" : "rgba(255,255,255,.02)",
                  color: here ? "var(--color-world)" : "var(--color-dim)",
                }}
              >
                <span>SUBLEVEL {level}</span>
                {here && beat >= 1 ? (
                  <span className="cam-pin-drop flex items-center gap-1 font-[family-name:var(--font-display)] text-[11px]" style={{ color: "var(--color-win)" }}>
                    ▼ CELL {scene.cell}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      );
    }
    case "keypad":
    case "door": {
      const codes = scene.kind === "keypad" ? scene.codes.map((code) => ({ code, level: null as AccessLevel | null })) : scene.codes;
      const done = beat > codes.length;
      return (
        <div className="flex items-center gap-4">
          <div className="grid grid-cols-5 gap-1.5">
            {codes.map(({ code, level }, i) => {
              const on = beat > i;
              const color = level ? ACCESS_COLOR[level] : "var(--color-world)";
              return (
                <div
                  key={`${code}-${i}`}
                  className={`flex h-11 w-11 flex-col items-center justify-center ${on ? "cam-key-on" : ""}`}
                  style={{
                    border: `1px solid ${on ? color : "var(--color-border)"}`,
                    background: on ? `color-mix(in srgb, ${color} 22%, transparent)` : "rgba(255,255,255,.02)",
                    color: on ? color : "var(--color-dim)",
                  }}
                >
                  <span className="font-[family-name:var(--font-display)] text-[14px]">{code}</span>
                  {level && on ? <span className="text-[7px] tracking-[1px]">{level}</span> : null}
                </div>
              );
            })}
          </div>
          {scene.kind === "door" ? (
            <div style={{ perspective: 400 }}>
              <div
                className="relative flex h-[110px] w-[64px] items-start justify-center pt-2 text-[9px] tracking-[1px] font-[family-name:var(--font-display)]"
                style={{
                  transformOrigin: "left center",
                  transform: done && scene.opens ? "rotateY(-68deg)" : "none",
                  transition: "transform .8s cubic-bezier(.3,1.3,.5,1)",
                  background: "linear-gradient(90deg,#1b2b38,#24384a 50%,#1b2b38)",
                  border: "2px solid #2f4a60",
                  color: "var(--color-alert)",
                }}
              >
                B-10
                <span className="absolute right-2 top-[52px] h-2 w-2" style={{ background: done && scene.opens ? "var(--color-world)" : "var(--color-danger)" }} />
              </div>
            </div>
          ) : null}
        </div>
      );
    }
    case "shaft":
    case "gate": {
      const values = scene.kind === "shaft" ? scene.sums.map((total) => ({ total, valid: true })) : scene.checks;
      const scale = Math.max(150, ...values.map((v) => v.total));
      const threshold = scene.kind === "gate" ? scene.threshold : null;
      const done = beat > values.length * 2;
      return (
        <div className="flex items-end gap-4">
          <div className="relative flex h-[130px] items-end gap-3 px-2" style={{ borderBottom: "1px solid var(--color-border)" }}>
            {threshold !== null ? (
              <div
                className="absolute inset-x-0 text-right text-[8px] tracking-[1px]"
                style={{ bottom: `${(threshold / scale) * 100}%`, borderTop: "1px dashed var(--color-alert)", color: "var(--color-alert)" }}
              >
                &gt;{threshold}
              </div>
            ) : null}
            {values.map((v, i) => {
              const fill = beat > i * 2 ? v.total / scale : 0;
              const judged = beat > i * 2 + 1;
              // Shaft totals are the player's output (accent); gate totals stay
              // neutral until judged, then pass (accent) or fail (danger).
              const color =
                scene.kind === "shaft"
                  ? "var(--color-world)"
                  : judged
                    ? v.valid
                      ? "var(--color-world)"
                      : "var(--color-danger)"
                    : "color-mix(in srgb, var(--color-foreground) 55%, transparent)";
              return (
                <div key={i} className="flex h-full flex-col items-center justify-end gap-1">
                  <span className="text-[10px]" style={{ color: judged ? color : "var(--color-dim)" }}>{fill ? v.total : ""}</span>
                  <div
                    className="w-7"
                    style={{ height: `${fill * 100}%`, background: color, transition: "height .3s cubic-bezier(.2,.9,.3,1.2)" }}
                  />
                </div>
              );
            })}
          </div>
          {scene.kind === "gate" ? (
            <div className="relative h-[110px] w-[58px] overflow-hidden" style={{ border: "1px solid var(--color-border)" }}>
              <div
                className="absolute inset-0"
                style={{
                  background: "repeating-linear-gradient(90deg, #2f4a60 0 6px, transparent 6px 14px)",
                  transform: done && scene.opens ? "translateY(-100%)" : "none",
                  transition: "transform .7s cubic-bezier(.3,1.2,.5,1)",
                }}
              />
              <span className="absolute inset-x-0 bottom-1 text-center text-[8px] tracking-[1px]" style={{ color: done && scene.opens ? "var(--color-world)" : "var(--color-dim)" }}>
                {done ? (scene.opens ? "OPEN" : "SHUT") : "GATE"}
              </span>
            </div>
          ) : null}
        </div>
      );
    }
  }
}

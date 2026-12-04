// ── Synthesized UI sounds ──
// The high-frequency "feel" sounds (taps, snaps, ticks, the combo climb) are
// generated with Web Audio instead of shipped as files: zero bytes over a
// metered connection, and they can follow the game (pitch rises with the
// combo). Recorded .ogg stays for voices, ambience and big stingers.

import type { FeelCue } from "@/lib/game/feel";

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

interface Tone {
  f: number;
  f2?: number;
  t?: number;
  d?: number;
  type?: OscillatorType;
  g?: number;
}

function tone(c: AudioContext, out: AudioNode, { f, f2, t = 0, d = 0.08, type = "sine", g = 0.18 }: Tone) {
  const o = c.createOscillator();
  const v = c.createGain();
  const s = c.currentTime + t;
  o.type = type;
  o.frequency.setValueAtTime(f, s);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d);
  v.gain.setValueAtTime(0, s);
  v.gain.linearRampToValueAtTime(g, s + 0.004);
  v.gain.exponentialRampToValueAtTime(0.0001, s + d);
  o.connect(v).connect(out);
  o.start(s);
  o.stop(s + d + 0.02);
}

function noise(c: AudioContext, out: AudioNode, { t = 0, d = 0.06, g = 0.2, hp = 1200 }) {
  const n = Math.max(1, Math.floor(c.sampleRate * d));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const x = buf.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource();
  const filter = c.createBiquadFilter();
  const v = c.createGain();
  src.buffer = buf;
  filter.type = "highpass";
  filter.frequency.value = hp;
  v.gain.value = g;
  src.connect(filter).connect(v).connect(out);
  src.start(c.currentTime + t);
}

const semis = (base: number, n: number) => base * Math.pow(2, n / 12);

/**
 * Play a cue. `pitch` (semitones) lets a sound climb — chips placed in a row
 * rise up the scale. `volume` scales the whole cue (0–1).
 */
export function playSynth(cue: FeelCue, opts: { pitch?: number; volume?: number } = {}): void {
  const c = audio();
  if (!c) return;
  const out = c.createGain();
  out.gain.value = Math.max(0, Math.min(1, opts.volume ?? 0.6));
  out.connect(c.destination);
  const p = opts.pitch ?? 0;
  switch (cue) {
    case "tick":
      tone(c, out, { f: semis(1800, p), d: 0.025, type: "square", g: 0.04 });
      break;
    case "lift":
      tone(c, out, { f: 300, f2: 520, d: 0.07, g: 0.08 });
      break;
    case "snap":
      noise(c, out, { d: 0.025, g: 0.08, hp: 2500 });
      tone(c, out, { f: semis(620, p), d: 0.05, type: "triangle", g: 0.12 });
      tone(c, out, { f: semis(930, p), t: 0.03, d: 0.05, type: "square", g: 0.04 });
      break;
    case "ready":
      tone(c, out, { f: 784, d: 0.08, type: "triangle", g: 0.1 });
      tone(c, out, { f: 1175, t: 0.07, d: 0.12, type: "triangle", g: 0.1 });
      break;
    case "success":
      [523, 659, 784, 1047].forEach((f, i) => tone(c, out, { f: semis(f, p), t: i * 0.075, d: 0.22, type: "triangle", g: 0.13 }));
      tone(c, out, { f: semis(2093, p), t: 0.32, d: 0.5, g: 0.05 });
      break;
    case "error":
      tone(c, out, { f: 180, f2: 90, d: 0.22, type: "sawtooth", g: 0.09 });
      tone(c, out, { f: 186, f2: 92, t: 0.12, d: 0.2, type: "sawtooth", g: 0.07 });
      break;
    case "transmit":
      tone(c, out, { f: 200, f2: 1600, d: 0.32, type: "sawtooth", g: 0.05 });
      noise(c, out, { t: 0.05, d: 0.28, g: 0.04, hp: 3000 });
      break;
    case "danger":
      tone(c, out, { f: 70, f2: 45, d: 0.14, g: 0.35 });
      break;
    case "crit":
      tone(c, out, { f: 70, f2: 45, d: 0.14, g: 0.4 });
      tone(c, out, { f: 65, f2: 42, t: 0.2, d: 0.16, g: 0.3 });
      break;
    case "knock":
      tone(c, out, { f: semis(440, p), d: 0.06, type: "square", g: 0.05 });
      tone(c, out, { f: 110, f2: 60, d: 0.1, g: 0.25 });
      break;
    case "unlock":
      tone(c, out, { f: 400, d: 0.05, type: "square", g: 0.06 });
      tone(c, out, { f: 300, t: 0.06, d: 0.05, type: "square", g: 0.06 });
      tone(c, out, { f: 120, f2: 60, t: 0.14, d: 0.5, type: "sawtooth", g: 0.07 });
      noise(c, out, { t: 0.14, d: 0.45, g: 0.05, hp: 200 });
      break;
  }
}

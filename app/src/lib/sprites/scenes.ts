// ── Cinematic scene definitions ──
// Each scene describes what to render: background type, actors, camera path, duration.
// Actor positions are in scene coordinates (scene = viewport + padding).
// With viewport 640x400 and padding 200, scene is 1040x600.
//
// Floor bands (scene px, h=600) — actors' feet must sit inside these:
//   cell      far edge y≈339 (back wall / terminal)  → near edge 600
//   corridor  far edge y≈315 (heavy door at the VP)  → near edge 600
// Actors grow as they walk down the band toward the camera (depth scale).

import type { SceneType } from "./scene-painter";
import type { CharAnimation } from "./character-painter";
import type { ShakeSpec, FlashSpec, GlitchSpec } from "./scene-fx";
import { C } from "./palette";

export interface Actor {
  type: "maya" | "guard";
  x: number;              // position in pixels (at scene resolution)
  y: number;
  animation: CharAnimation;
  path?: Waypoint[];      // movement waypoints
  /** Animation to switch to once the path has been walked (e.g. walk → hack). */
  endAnimation?: CharAnimation;
  /** Extra size multiplier on top of depth scale. Default 1. */
  scale?: number;
}

export interface Waypoint {
  x: number;
  y: number;
  duration: number;       // ms to reach this point
}

export interface CameraKeyframe {
  x: number;              // world-space point centered in the viewport (scene coords, 0..1040)
  y: number;              // world-space point centered in the viewport (scene coords, 0..600)
  /** Multiplier on the base cinematic scale. Default 1.0, useful range 0.9–1.5. */
  zoom?: number;
  time: number;           // ms from scene start
}

/** Audio cue synced to scene timeline */
export interface AudioCue {
  /** When to fire (ms from scene start) */
  atMs: number;
  action: "sfx" | "loop-start" | "loop-stop" | "loop-volume" | "footsteps";
  /** Sound name — SfxName for sfx/footsteps, AmbienceName|MusicName for loops */
  sound?: string;
  volume?: number;
  /** For footsteps: how many steps, interval between them */
  count?: number;
  intervalMs?: number;
  /** Footstep variant: "metal" (Maya) or "boots" (guard) */
  variant?: "metal" | "boots";
  fadeMs?: number;
}

/** In-picture title reveal (big display type over the frame). */
export interface TitleCard {
  text: string;
  sub?: string;
  /** When it appears. Default 0. */
  atMs?: number;
  /** How long it stays. Default: until the shot ends. */
  durationMs?: number;
}

export interface SceneDefinition {
  background: SceneType;
  actors: Actor[];
  camera: CameraKeyframe[];
  durationMs: number;
  location: string;
  caption?: string;
  audio?: AudioCue[];
  /**
   * Transition into this shot. Default "cut". "dissolve" (720ms) for
   * time/place jumps; "flash" = cut under a bright frame; "glitch" = cut
   * through a burst of signal tearing.
   */
  transition?: "cut" | "dissolve" | "flash" | "glitch";
  /**
   * Shot pacing. "timed" (default) runs for durationMs. "on-action" ends at
   * max(last actor path end, caption typing end) + 600ms settle, with
   * durationMs as a hard ceiling.
   */
  advance?: "timed" | "on-action";
  /** Impact shakes (viewport px) at points in the shot. */
  shakes?: ShakeSpec[];
  /** Full-frame flashes at points in the shot. */
  flashes?: FlashSpec[];
  /** Signal-tear bursts at points in the shot. */
  glitches?: GlitchSpec[];
  /** Dutch tilt in radians, eased in over the first 700ms. */
  dutch?: number;
  titleCard?: TitleCard;
  /** Header tag over the picture. Default "LIVE FEED"; archive footage says so. */
  feed?: string;
}

// ── PROLOGUE ───────────────────────────────────────────────────────
// Plays once, before the first chapter: how Maya ended up in Cell B-09.
// Recovered campus footage → the raid → transit → the cell, live. Seven
// shots, ~27s (tap advances a shot). Three beats the player must leave with:
// she's brilliant, they took HER (not the laptop) for what's in her head,
// and once they have it she's expendable — so the terminal, and you, matter.

const LAB_FEED = "RECOVERED · CAM 02";

export const PROLOGUE_SCENES: SceneDefinition[] = [
  // Shot 1: the lab at 23:47. Rain on the glass, Maya behind her desk, lit
  // from below by her screens. Lightning, then thunder under the card.
  {
    background: "lab",
    transition: "dissolve",
    actors: [{ type: "maya", x: 562, y: 392, animation: "hack" }],
    camera: [
      { x: 560, y: 300, zoom: 1, time: 0 },
      { x: 566, y: 296, zoom: 1.12, time: 4400 },
    ],
    durationMs: 4400,
    location: "MERIDIAN UNIVERSITY · LAB 4 · 23:47",
    feed: LAB_FEED,
    caption: "maya chen. 22. the best cryptographer of her year.",
    titleCard: { text: "72 HOURS EARLIER", sub: "MERIDIAN UNIVERSITY · LAB 4", atMs: 400, durationMs: 2600 },
    flashes: [
      { atMs: 2900, durationMs: 420, color: C.lightWash, intensity: 0.3 },
      { atMs: 3080, durationMs: 300, color: C.lightWash, intensity: 0.18 },
    ],
    audio: [
      { atMs: 0, action: "loop-start", sound: "rain-loop", volume: 0.16, fadeMs: 1800 },
      { atMs: 0, action: "loop-start", sound: "tension-drone", volume: 0.06, fadeMs: 3000 },
      { atMs: 500, action: "sfx", sound: "maya-typing", volume: 0.2 },
      { atMs: 1600, action: "sfx", sound: "keypress-2", volume: 0.12 },
      { atMs: 3200, action: "sfx", sound: "thunder", volume: 0.4 },
    ],
  },
  // Shot 2: close on her face in the screen-light — the build goes green
  // across it. Then every light on the floor stutters and dies.
  {
    background: "lab",
    actors: [{ type: "maya", x: 562, y: 392, animation: "hack" }],
    camera: [
      { x: 566, y: 280, zoom: 1.7, time: 0 },
      { x: 562, y: 270, zoom: 1.92, time: 3600 },
    ],
    durationMs: 3600,
    location: "MERIDIAN UNIVERSITY · LAB 4 · 23:51",
    feed: LAB_FEED,
    caption: "her thesis: encryption no computer on earth can break.",
    flashes: [
      { atMs: 1900, durationMs: 520, color: C.termBright, intensity: 0.24 },
      { atMs: 2850, durationMs: 240, color: C.void, intensity: 1 },
      { atMs: 3100, durationMs: 180, color: C.void, intensity: 0.8 },
      { atMs: 3260, durationMs: 340, color: C.void, intensity: 1 },
    ],
    audio: [
      { atMs: 200, action: "sfx", sound: "keypress-1", volume: 0.14 },
      { atMs: 520, action: "sfx", sound: "keypress-3", volume: 0.14 },
      { atMs: 900, action: "sfx", sound: "keypress-2", volume: 0.14 },
      { atMs: 1900, action: "sfx", sound: "handshake-confirm", volume: 0.26 },
      { atMs: 2800, action: "sfx", sound: "power-down", volume: 0.5 },
      { atMs: 2850, action: "loop-volume", sound: "tension-drone", volume: 0.02, fadeMs: 200 },
    ],
  },
  // Shot 3: out of the black — the door kicked in, two silhouettes against
  // the corridor glare, the emergency beacon sweeping red.
  {
    background: "lab-raid",
    actors: [
      { type: "maya", x: 562, y: 392, animation: "idle" },
      {
        type: "guard",
        x: 880,
        y: 388,
        animation: "walk-left",
        path: [{ x: 770, y: 424, duration: 1700 }],
        endAnimation: "idle",
      },
      {
        type: "guard",
        x: 905,
        y: 390,
        animation: "walk-left",
        path: [
          { x: 905, y: 390, duration: 600 },
          { x: 830, y: 476, duration: 1600 },
        ],
        endAnimation: "idle",
      },
    ],
    camera: [
      { x: 640, y: 300, zoom: 1, time: 0 },
      { x: 660, y: 296, zoom: 1.1, time: 3800 },
    ],
    durationMs: 3800,
    location: "MERIDIAN UNIVERSITY · LAB 4 · 23:52",
    feed: LAB_FEED,
    caption: "23:52. the power died. they didn't knock.",
    dutch: 0.05,
    flashes: [
      { atMs: 0, durationMs: 1000, color: C.void, intensity: 1 },
      { atMs: 2600, durationMs: 380, color: C.lightWash, intensity: 0.2 },
    ],
    shakes: [{ atMs: 120, durationMs: 520, intensity: 7 }],
    audio: [
      { atMs: 100, action: "sfx", sound: "knock-heavy", volume: 0.6 },
      { atMs: 160, action: "sfx", sound: "door-slide", volume: 0.3 },
      { atMs: 380, action: "sfx", sound: "dread-sting", volume: 0.36 },
      { atMs: 420, action: "footsteps", count: 6, intervalMs: 300, volume: 0.36, variant: "boots" },
      { atMs: 700, action: "loop-start", sound: "heartbeat-fast", volume: 0.14, fadeMs: 600 },
      { atMs: 2700, action: "sfx", sound: "thunder", volume: 0.28 },
    ],
  },
  // Shot 4: she bolts out from behind the desk; the first guard cuts across
  // in front of it and closes the distance. White-out on the grab.
  {
    background: "lab-raid",
    actors: [
      { type: "maya", x: 562, y: 392, animation: "walk-left", path: [{ x: 340, y: 398, duration: 1500 }], endAnimation: "idle" },
      { type: "guard", x: 770, y: 424, animation: "walk-left", path: [{ x: 452, y: 430, duration: 1900 }], endAnimation: "idle" },
    ],
    camera: [
      { x: 560, y: 296, zoom: 1.42, time: 0 },
      { x: 446, y: 288, zoom: 1.6, time: 3000 },
    ],
    durationMs: 3000,
    location: "MERIDIAN UNIVERSITY · LAB 4 · 23:52",
    feed: LAB_FEED,
    caption: "they left the laptop. they took her.",
    flashes: [{ atMs: 2100, durationMs: 650, color: C.highlight, intensity: 0.9 }],
    shakes: [{ atMs: 2100, durationMs: 600, intensity: 9 }],
    audio: [
      { atMs: 300, action: "footsteps", count: 4, intervalMs: 380, volume: 0.32, variant: "boots" },
      { atMs: 2100, action: "sfx", sound: "grunt-hit-1", volume: 0.4 },
      { atMs: 2100, action: "sfx", sound: "captured-impact", volume: 0.5 },
    ],
  },
  // Shot 5: a corridor she's never seen, alarms washing the walls. A guard
  // hauls her away from the lens toward the heavy door.
  {
    background: "chase",
    transition: "glitch",
    actors: [
      { type: "maya", x: 548, y: 470, animation: "captured", path: [{ x: 548, y: 350, duration: 3400 }] },
      { type: "guard", x: 604, y: 500, animation: "walk-up", path: [{ x: 604, y: 370, duration: 3400 }] },
    ],
    camera: [
      { x: 570, y: 318, zoom: 1.05, time: 0 },
      { x: 570, y: 306, zoom: 1.16, time: 3600 },
    ],
    durationMs: 3600,
    location: "UNKNOWN FACILITY · SUBLEVEL 3",
    feed: "TRANSIT · CAM 11",
    caption: "no ransom. no witnesses. no trace.",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "rain-loop", fadeMs: 500 },
      { atMs: 0, action: "loop-stop", sound: "tension-drone", fadeMs: 500 },
      { atMs: 0, action: "loop-start", sound: "dark-drone-2", volume: 0.1, fadeMs: 800 },
      { atMs: 0, action: "loop-start", sound: "alarm-loop", volume: 0.05, fadeMs: 400 },
      { atMs: 100, action: "footsteps", count: 8, intervalMs: 420, volume: 0.3, variant: "boots" },
    ],
  },
  // Shot 6: the cell door slams. She's on the floor, knees drawn up. Time
  // jump. The stakes, said plainly.
  {
    background: "cell",
    transition: "dissolve",
    actors: [{ type: "maya", x: 770, y: 480, animation: "slumped" }],
    camera: [
      { x: 660, y: 340, zoom: 1.2, time: 0 },
      { x: 690, y: 352, zoom: 1.34, time: 3800 },
    ],
    durationMs: 3800,
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "once they have the key, they don't need her.",
    titleCard: { text: "72 HOURS LATER", sub: "SUBLEVEL 3 · CELL B-09", atMs: 900, durationMs: 2400 },
    shakes: [{ atMs: 200, durationMs: 460, intensity: 5 }],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "alarm-loop", fadeMs: 300 },
      { atMs: 200, action: "sfx", sound: "knock-heavy", volume: 0.5 },
      { atMs: 260, action: "sfx", sound: "game-over-slam", volume: 0.2 },
      { atMs: 800, action: "loop-stop", sound: "heartbeat-fast", fadeMs: 900 },
      { atMs: 900, action: "loop-start", sound: "heartbeat-slow", volume: 0.12, fadeMs: 900 },
      { atMs: 900, action: "loop-start", sound: "facility-hum", volume: 0.05, fadeMs: 1200 },
    ],
  },
  // Shot 7: the dead terminal flickers awake. Push in. Hand-off to the player.
  {
    background: "cell",
    actors: [{ type: "maya", x: 610, y: 440, animation: "idle" }],
    camera: [
      { x: 540, y: 320, zoom: 1.1, time: 0 },
      { x: 500, y: 290, zoom: 1.45, time: 4400 },
    ],
    durationMs: 4400,
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "one dead terminal. one open line. it just reached you.",
    titleCard: { text: "SIGNAL INCOMING", sub: "YOU ARE HER ONLY WAY OUT", atMs: 1500 },
    flashes: [{ atMs: 900, durationMs: 520, color: C.termBright, intensity: 0.3 }],
    audio: [
      { atMs: 900, action: "sfx", sound: "terminal-beep", volume: 0.3 },
      { atMs: 1500, action: "sfx", sound: "message-receive", volume: 0.3 },
      { atMs: 3000, action: "loop-stop", sound: "heartbeat-slow", fadeMs: 1200 },
    ],
  },
];

// ── INTRO SCENES ───────────────────────────────────────────────────
// Level 1 intro — six shots, ~17s (tap advances a shot; Esc skips). Wide → close → tracking → insert → threat →
// insert. The corridor guard walks straight at the camera (depth scale) and
// the whole thing ends on the terminal waiting for you.

export const INTRO_SCENES: SceneDefinition[] = [
  // Shot 1: establishing wide. Title card lands over the cell as the drone swells.
  {
    background: "cell",
    transition: "dissolve",
    actors: [
      { type: "maya", x: 610, y: 440, animation: "idle" },
    ],
    camera: [
      { x: 500, y: 330, zoom: 0.98, time: 0 },
      { x: 520, y: 326, zoom: 1.08, time: 3400 },
    ],
    durationMs: 3400,
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "72 hours missing. no contact.",
    titleCard: { text: "SIGNAL", sub: "FIRST CONTACT", atMs: 500, durationMs: 2400 },
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-1", volume: 0.12, fadeMs: 2000 },
      { atMs: 200, action: "loop-start", sound: "facility-hum", volume: 0.06, fadeMs: 1500 },
      { atMs: 700, action: "sfx", sound: "terminal-beep", volume: 0.22 },
      { atMs: 2000, action: "sfx", sound: "machinery", volume: 0.12 },
    ],
  },
  // Shot 2: close on Maya. Dust in the pendant light, a door slides somewhere far off.
  {
    background: "cell",
    actors: [
      { type: "maya", x: 610, y: 440, animation: "idle" },
    ],
    camera: [
      { x: 606, y: 366, zoom: 1.5, time: 0 },
      { x: 604, y: 360, zoom: 1.64, time: 2400 },
    ],
    durationMs: 2400,
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "sublevel 3. no windows. one terminal.",
    audio: [
      { atMs: 1100, action: "sfx", sound: "door-slide", volume: 0.1 },
    ],
  },
  // Shot 3: she crosses to the terminal — camera tracks, then she sits into the hack.
  {
    background: "cell",
    actors: [
      {
        type: "maya",
        x: 610,
        y: 440,
        animation: "walk-left",
        path: [{ x: 528, y: 348, duration: 1700 }],
        endAnimation: "hack",
      },
    ],
    camera: [
      { x: 590, y: 372, zoom: 1.25, time: 0 },
      { x: 520, y: 320, zoom: 1.36, time: 2000 },
    ],
    durationMs: 2600,
    advance: "on-action",
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "she found it on day two.",
    audio: [
      { atMs: 100, action: "footsteps", count: 4, intervalMs: 400, volume: 0.22 },
    ],
  },
  // Shot 4: insert on the terminal. Typing, then the send — a cyan flash and a jolt.
  {
    background: "cell",
    actors: [
      { type: "maya", x: 520, y: 345, animation: "hack" },
    ],
    camera: [
      { x: 515, y: 292, zoom: 1.7, time: 0 },
      { x: 512, y: 282, zoom: 1.86, time: 3000 },
    ],
    durationMs: 3000,
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "rigged a dead terminal. one shot at the outside.",
    flashes: [{ atMs: 2300, durationMs: 520, color: C.termBright, intensity: 0.35 }],
    shakes: [{ atMs: 2300, durationMs: 320, intensity: 3 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "maya-typing", volume: 0.3 },
      { atMs: 700, action: "sfx", sound: "keypress-1", volume: 0.16 },
      { atMs: 1000, action: "sfx", sound: "keypress-2", volume: 0.16 },
      { atMs: 1300, action: "sfx", sound: "keypress-3", volume: 0.16 },
      { atMs: 1700, action: "sfx", sound: "terminal-beep", volume: 0.3 },
      { atMs: 2300, action: "sfx", sound: "code-submit", volume: 0.38 },
    ],
  },
  // Shot 5: the threat. A guard walks the corridor straight at the lens, growing
  // with every step; boots and a dread sting under a slight dutch tilt.
  {
    background: "corridor",
    transition: "glitch",
    actors: [
      {
        type: "guard",
        x: 526,
        y: 328,
        animation: "walk-down",
        path: [{ x: 506, y: 578, duration: 3400 }],
      },
    ],
    camera: [
      { x: 520, y: 382, zoom: 1.05, time: 0 },
      { x: 514, y: 404, zoom: 1.16, time: 3400 },
    ],
    dutch: 0.022,
    durationMs: 3400,
    location: "SUBLEVEL 3 · CORRIDOR B",
    caption: "they check the cells every hour. it's been fifty minutes.",
    shakes: [
      { atMs: 2560, durationMs: 220, intensity: 1.6 },
      { atMs: 2960, durationMs: 240, intensity: 2.2 },
    ],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "dark-drone-1", fadeMs: 1200 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.12, fadeMs: 800 },
      { atMs: 200, action: "sfx", sound: "dread-sting", volume: 0.42 },
      { atMs: 300, action: "footsteps", count: 7, intervalMs: 440, volume: 0.42, variant: "boots" },
    ],
  },
  // Shot 6: back on the terminal under a flash — the signal is out. It wobbles once.
  {
    background: "cell",
    transition: "flash",
    actors: [
      { type: "maya", x: 520, y: 345, animation: "hack" },
    ],
    camera: [
      { x: 512, y: 286, zoom: 1.6, time: 0 },
      { x: 506, y: 272, zoom: 1.96, time: 2800 },
    ],
    durationMs: 2800,
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "signal sent. waiting for a programmer.",
    glitches: [{ atMs: 1900, durationMs: 220 }],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "corridor-ambient", fadeMs: 800 },
      { atMs: 0, action: "loop-start", sound: "dark-drone-1", volume: 0.1, fadeMs: 1500 },
      { atMs: 400, action: "sfx", sound: "message-receive", volume: 0.4 },
      { atMs: 1200, action: "sfx", sound: "terminal-beep", volume: 0.25 },
      { atMs: 1900, action: "sfx", sound: "warning-beep", volume: 0.2 },
    ],
  },
];

// ── CHAPTER 1 COMPLETE SCENES ──────────────────────────────────────
// Handshake lands → a guard heard it → the knock → the door is the next problem.

export const CHAPTER_01_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: the terminal confirms. Green flash, link card.
  {
    background: "cell",
    transition: "dissolve",
    actors: [
      { type: "maya", x: 520, y: 345, animation: "hack" },
    ],
    camera: [
      { x: 512, y: 290, zoom: 1.6, time: 0 },
      { x: 512, y: 284, zoom: 1.72, time: 3600 },
    ],
    durationMs: 3600,
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "handshake confirmed. she's not alone anymore.",
    titleCard: { text: "LINK ESTABLISHED", sub: "CELL B-09 ↔ YOU", atMs: 900, durationMs: 2300 },
    flashes: [{ atMs: 700, durationMs: 640, color: C.signalBright, intensity: 0.42 }],
    shakes: [{ atMs: 700, durationMs: 260, intensity: 2 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "cell-ambient", volume: 0.1, fadeMs: 1000 },
      { atMs: 200, action: "sfx", sound: "terminal-beep", volume: 0.35 },
      { atMs: 700, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
      { atMs: 1600, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
  // Win 2: the corridor. A guard heard the terminal wake up — and he's coming.
  {
    background: "corridor",
    transition: "glitch",
    actors: [
      {
        type: "guard",
        x: 530,
        y: 322,
        animation: "walk-down",
        path: [{ x: 500, y: 592, duration: 3400 }],
      },
    ],
    camera: [
      { x: 520, y: 380, zoom: 1.1, time: 0 },
      { x: 510, y: 424, zoom: 1.3, time: 3400 },
    ],
    dutch: 0.03,
    durationMs: 3600,
    location: "SUBLEVEL 3 · CORRIDOR B",
    caption: "but someone heard the terminal wake up.",
    shakes: [{ atMs: 2900, durationMs: 260, intensity: 3 }],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "cell-ambient", fadeMs: 600 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.12, fadeMs: 800 },
      { atMs: 0, action: "loop-start", sound: "heartbeat-slow", volume: 0.2, fadeMs: 1200 },
      { atMs: 300, action: "sfx", sound: "warning-beep", volume: 0.35 },
      { atMs: 200, action: "footsteps", count: 8, intervalMs: 430, volume: 0.45, variant: "boots" },
      { atMs: 2600, action: "sfx", sound: "alert-beep", volume: 0.4 },
    ],
  },
  // Win 3: the knock. The frame slams, the picture tears, the camera creeps to the door.
  {
    background: "cell",
    actors: [
      { type: "maya", x: 520, y: 345, animation: "idle" },
    ],
    camera: [
      { x: 600, y: 332, zoom: 1.3, time: 0 },
      { x: 700, y: 330, zoom: 1.36, time: 3400 },
    ],
    durationMs: 3600,
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "she kills the screen. holds her breath.",
    shakes: [
      { atMs: 900, durationMs: 520, intensity: 9 },
      { atMs: 1500, durationMs: 360, intensity: 5 },
    ],
    flashes: [{ atMs: 900, durationMs: 300, color: C.lightWarm, intensity: 0.22 }],
    glitches: [{ atMs: 900, durationMs: 190 }],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "corridor-ambient", fadeMs: 400 },
      { atMs: 0, action: "loop-start", sound: "cell-ambient", volume: 0.06, fadeMs: 800 },
      { atMs: 900, action: "sfx", sound: "knock-heavy", volume: 0.62 },
      { atMs: 900, action: "loop-volume", sound: "heartbeat-slow", volume: 0.32, fadeMs: 400 },
      { atMs: 1500, action: "sfx", sound: "knock-2", volume: 0.42 },
      { atMs: 1900, action: "sfx", sound: "dread-sting", volume: 0.5 },
    ],
  },
  // Win 4: the door, and the boots walking away. Chapter card over the keypad.
  {
    background: "cell",
    transition: "dissolve",
    actors: [
      { type: "maya", x: 520, y: 345, animation: "idle" },
    ],
    camera: [
      { x: 800, y: 300, zoom: 1.4, time: 0 },
      { x: 832, y: 290, zoom: 1.56, time: 4000 },
    ],
    durationMs: 4000,
    location: "SUBLEVEL 3 · CELL B-09 · DOOR",
    caption: "the door has a keypad. next: the code.",
    titleCard: { text: "CHAPTER 1 COMPLETE", sub: "NEXT · DOOR CODE", atMs: 1200, durationMs: 2600 },
    audio: [
      { atMs: 200, action: "footsteps", count: 3, intervalMs: 700, volume: 0.22, variant: "boots" },
      { atMs: 1500, action: "loop-stop", sound: "heartbeat-slow", fadeMs: 2000 },
      { atMs: 2800, action: "sfx", sound: "door-slide", volume: 0.18 },
      { atMs: 3000, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
];

// ── CHAPTER 2 INTRO SCENES ───────────────────────────────────────
// Level 2 intro — six shots, ~23s. Wide (title card) → keypad insert → tracking
// → reject insert → corridor threat → keypad insert. The guard walks straight at
// the lens under a dutch tilt; the sequence ends on the keypad, waiting for you.

export const CHAPTER_02_INTRO_SCENES: SceneDefinition[] = [
  // Shot 1: establishing wide on the cell and the heavy door. Title card lands.
  {
    background: "cell",
    transition: "dissolve",
    actors: [
      { type: "maya", x: 560, y: 440, animation: "idle" },
    ],
    camera: [
      { x: 520, y: 330, zoom: 0.98, time: 0 },
      { x: 560, y: 324, zoom: 1.1, time: 4600 },
    ],
    durationMs: 4600,
    location: "SUBLEVEL 3 · CELL B-09 · DOOR",
    caption: "one door out. one keypad on it.",
    titleCard: { text: "CHAPTER 2", sub: "DOOR CODE", atMs: 700, durationMs: 3000 },
    audio: [
      { atMs: 0, action: "loop-start", sound: "cell-ambient", volume: 0.1, fadeMs: 2000 },
      { atMs: 200, action: "loop-start", sound: "facility-hum", volume: 0.05, fadeMs: 1500 },
      { atMs: 700, action: "sfx", sound: "terminal-beep", volume: 0.2 },
      { atMs: 2600, action: "sfx", sound: "machinery", volume: 0.12 },
    ],
  },
  // Shot 2: insert — the camera pushes onto the keypad on the right wall, amber LED.
  {
    background: "cell",
    actors: [
      { type: "maya", x: 560, y: 440, animation: "idle" },
    ],
    camera: [
      { x: 800, y: 320, zoom: 1.4, time: 0 },
      { x: 828, y: 312, zoom: 1.54, time: 3400 },
    ],
    durationMs: 3400,
    location: "SUBLEVEL 3 · CELL B-09 · KEYPAD",
    caption: "it wants a ten-code sequence, in order.",
    flashes: [{ atMs: 1200, durationMs: 420, color: C.lightWarm, intensity: 0.2 }],
    audio: [
      { atMs: 900, action: "sfx", sound: "keypad-beep", volume: 0.22 },
      { atMs: 1200, action: "sfx", sound: "terminal-beep", volume: 0.18 },
    ],
  },
  // Shot 3: tracking — Maya crosses to the door and settles into the keypad.
  {
    background: "cell",
    actors: [
      {
        type: "maya",
        x: 400,
        y: 372,
        animation: "walk-right",
        path: [{ x: 700, y: 360, duration: 2200 }],
        endAnimation: "keypad",
      },
    ],
    camera: [
      { x: 520, y: 330, zoom: 1.2, time: 0 },
      { x: 640, y: 320, zoom: 1.32, time: 2500 },
    ],
    durationMs: 3400,
    advance: "on-action",
    location: "SUBLEVEL 3 · CELL B-09 · DOOR",
    caption: "she crosses to the panel.",
    audio: [
      { atMs: 100, action: "footsteps", count: 5, intervalMs: 440, volume: 0.22 },
    ],
  },
  // Shot 4: insert — she punches codes and the keypad rejects. Amber flash, jolt.
  {
    background: "cell",
    actors: [
      { type: "maya", x: 700, y: 360, animation: "keypad" },
    ],
    camera: [
      { x: 640, y: 312, zoom: 1.34, time: 0 },
      { x: 652, y: 306, zoom: 1.46, time: 4200 },
    ],
    durationMs: 4200,
    location: "SUBLEVEL 3 · CELL B-09 · KEYPAD",
    caption: "tried three. tried seven. wrong pattern.",
    flashes: [{ atMs: 3500, durationMs: 420, color: C.dangerBright, intensity: 0.28 }],
    shakes: [{ atMs: 3500, durationMs: 300, intensity: 2.4 }],
    audio: [
      { atMs: 400, action: "sfx", sound: "keypad-beep", volume: 0.3 },
      { atMs: 700, action: "sfx", sound: "keypad-beep", volume: 0.26 },
      { atMs: 1000, action: "sfx", sound: "keypad-beep", volume: 0.3 },
      { atMs: 1500, action: "sfx", sound: "warning-beep", volume: 0.4 },
      { atMs: 2400, action: "sfx", sound: "keypad-beep", volume: 0.28 },
      { atMs: 2700, action: "sfx", sound: "keypad-beep", volume: 0.3 },
      { atMs: 3000, action: "sfx", sound: "keypad-beep", volume: 0.3 },
      { atMs: 3500, action: "sfx", sound: "warning-beep", volume: 0.46 },
    ],
  },
  // Shot 5: the threat. A guard walks the corridor straight at the lens, growing
  // with every step; boots and a dread sting under a slight dutch tilt.
  {
    background: "corridor",
    transition: "glitch",
    actors: [
      {
        type: "guard",
        x: 526,
        y: 328,
        animation: "walk-down",
        path: [{ x: 506, y: 566, duration: 4000 }],
      },
    ],
    camera: [
      { x: 520, y: 382, zoom: 1.05, time: 0 },
      { x: 514, y: 404, zoom: 1.16, time: 4000 },
    ],
    dutch: 0.022,
    durationMs: 4000,
    location: "SUBLEVEL 3 · CORRIDOR B",
    caption: "patrol sweeps the block every hour.",
    shakes: [
      { atMs: 3000, durationMs: 220, intensity: 1.6 },
      { atMs: 3460, durationMs: 240, intensity: 2.2 },
    ],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "cell-ambient", fadeMs: 1200 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.12, fadeMs: 800 },
      { atMs: 200, action: "sfx", sound: "dread-sting", volume: 0.42 },
      { atMs: 300, action: "footsteps", count: 8, intervalMs: 470, volume: 0.42, variant: "boots" },
    ],
  },
  // Shot 6: back on the keypad under a flash — she needs the pattern, and you.
  {
    background: "cell",
    transition: "flash",
    actors: [
      { type: "maya", x: 700, y: 360, animation: "keypad" },
    ],
    camera: [
      { x: 680, y: 306, zoom: 1.44, time: 0 },
      { x: 700, y: 298, zoom: 1.6, time: 3800 },
    ],
    durationMs: 3800,
    location: "SUBLEVEL 3 · CELL B-09 · KEYPAD",
    caption: "she needs the pattern. she needs you.",
    flashes: [{ atMs: 400, durationMs: 500, color: C.termBright, intensity: 0.3 }],
    glitches: [{ atMs: 2600, durationMs: 200 }],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "corridor-ambient", fadeMs: 800 },
      { atMs: 0, action: "loop-start", sound: "cell-ambient", volume: 0.1, fadeMs: 1500 },
      { atMs: 400, action: "sfx", sound: "message-receive", volume: 0.4 },
      { atMs: 1500, action: "sfx", sound: "terminal-beep", volume: 0.25 },
    ],
  },
];

// ── CHAPTER 2 COMPLETE SCENES ────────────────────────────────────
// Handshake on the keypad → the lock turns → a knock from the next cell → her name
// in a stranger's mouth → the corridor to B-10 is sealed. Four shots, ~15s.

export const CHAPTER_02_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: the sequence lands. Keypad turns green, the lock turns over. Link card.
  {
    background: "cell",
    transition: "dissolve",
    actors: [
      { type: "maya", x: 700, y: 360, animation: "keypad" },
    ],
    camera: [
      { x: 680, y: 306, zoom: 1.4, time: 0 },
      { x: 700, y: 300, zoom: 1.52, time: 3800 },
    ],
    durationMs: 4000,
    location: "SUBLEVEL 3 · CELL B-09 · DOOR",
    caption: "all ten codes classified. the lock turns green.",
    titleCard: { text: "SEQUENCE ACCEPTED", sub: "CELL B-09 · DOOR", atMs: 900, durationMs: 2300 },
    flashes: [{ atMs: 1800, durationMs: 620, color: C.signalBright, intensity: 0.42 }],
    shakes: [{ atMs: 2600, durationMs: 300, intensity: 3 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "cell-ambient", volume: 0.1, fadeMs: 1000 },
      { atMs: 300, action: "sfx", sound: "keypad-beep", volume: 0.3 },
      { atMs: 600, action: "sfx", sound: "keypad-beep", volume: 0.3 },
      { atMs: 900, action: "sfx", sound: "keypad-beep", volume: 0.32 },
      { atMs: 1200, action: "sfx", sound: "keypad-beep", volume: 0.34 },
      { atMs: 1800, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
      { atMs: 2600, action: "sfx", sound: "machinery", volume: 0.32 },
      { atMs: 3200, action: "sfx", sound: "door-slide", volume: 0.45 },
    ],
  },
  // Win 2: the knock. Two slow, then three fast — from B-10. The frame slams, tears.
  {
    background: "cell",
    actors: [
      { type: "maya", x: 560, y: 360, animation: "idle" },
    ],
    camera: [
      { x: 560, y: 306, zoom: 1.15, time: 0 },
      { x: 640, y: 306, zoom: 1.24, time: 3600 },
    ],
    durationMs: 3600,
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "then — knocking. from cell b-10.",
    shakes: [
      { atMs: 700, durationMs: 520, intensity: 9 },
      { atMs: 1300, durationMs: 360, intensity: 5 },
    ],
    flashes: [{ atMs: 700, durationMs: 300, color: C.lightWarm, intensity: 0.2 }],
    glitches: [{ atMs: 700, durationMs: 190 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "heartbeat-slow", volume: 0.2, fadeMs: 1200 },
      { atMs: 700, action: "sfx", sound: "knock-heavy", volume: 0.6 },
      { atMs: 1300, action: "sfx", sound: "knock-2", volume: 0.42 },
      { atMs: 2100, action: "sfx", sound: "knock-1", volume: 0.5 },
      { atMs: 2400, action: "sfx", sound: "knock-2", volume: 0.46 },
      { atMs: 2700, action: "sfx", sound: "knock-heavy", volume: 0.52 },
    ],
  },
  // Win 3: the voice. Someone in B-10 says her name.
  {
    background: "cell",
    actors: [
      { type: "maya", x: 560, y: 360, animation: "idle" },
    ],
    camera: [
      { x: 600, y: 300, zoom: 1.3, time: 0 },
      { x: 604, y: 292, zoom: 1.42, time: 3200 },
    ],
    durationMs: 3200,
    location: "SUBLEVEL 3 · CELL B-09",
    caption: "\"Maya? Maya Chen?\" — someone knows her name.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-1", volume: 0.1, fadeMs: 2000 },
      { atMs: 1200, action: "sfx", sound: "message-receive", volume: 0.24 },
      { atMs: 2400, action: "sfx", sound: "dread-sting", volume: 0.32 },
    ],
  },
  // Win 4: she resolves. The corridor to B-10 is sealed. Chapter card over the walk.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 460,
        animation: "walk-right",
        path: [{ x: 520, y: 460, duration: 2600 }],
      },
    ],
    camera: [
      { x: 400, y: 300, zoom: 1.0, time: 0 },
      { x: 560, y: 296, zoom: 1.12, time: 4000 },
    ],
    durationMs: 4000,
    location: "SUBLEVEL 3 · CORRIDOR B",
    caption: "the corridor to b-10 is sealed. she needs another way.",
    titleCard: { text: "CHAPTER 2 COMPLETE", sub: "NEXT · SHAFT CODES", atMs: 1200, durationMs: 2600 },
    audio: [
      { atMs: 0, action: "loop-stop", sound: "cell-ambient", fadeMs: 1200 },
      { atMs: 0, action: "loop-stop", sound: "heartbeat-slow", fadeMs: 1500 },
      { atMs: 0, action: "loop-stop", sound: "dark-drone-1", fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 430, volume: 0.3 },
      { atMs: 3000, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
];

// ── CHAPTER 3 INTRO SCENES ──────────────────────────────────────

export const CHAPTER_03_INTRO_SCENES: SceneDefinition[] = [
  // Scene 0: Bridge — Maya stands in the corridor, processing what just happened
  {
    background: "corridor",
    actors: [
      { type: "maya", x: 420, y: 460, animation: "idle" },
    ],
    camera: [
      { x: 440, y: 300, zoom: 1.15, time: 0 },
      { x: 430, y: 295, zoom: 1.28, time: 3500 },
    ],
    durationMs: 4000,
    location: "SUBLEVEL 3 · CORRIDOR B",
    caption: "\"Maya? Maya Chen?\" — someone in B-10 knows her name.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-1", volume: 0.1, fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.06, fadeMs: 1000 },
      // Echo of the knocks from B-10 — haunting memory
      { atMs: 600, action: "sfx", sound: "knock-1", volume: 0.2 },
      { atMs: 1100, action: "sfx", sound: "knock-2", volume: 0.15 },
      { atMs: 1600, action: "sfx", sound: "knock-heavy", volume: 0.12 },
      // Tension builds
      { atMs: 2800, action: "sfx", sound: "dread-sting", volume: 0.15 },
    ],
  },
  // Scene 1: Maya walks the corridor — the direct path is blocked
  {
    background: "corridor",
    actors: [
      {
        type: "maya",
        x: 420,
        y: 460,
        animation: "walk-right",
        path: [{ x: 620, y: 460, duration: 2000 }],
      },
    ],
    camera: [
      { x: 460, y: 300, time: 0 },
      { x: 620, y: 300, time: 2500 },
    ],
    durationMs: 3500,
    location: "SUBLEVEL 3 · CORRIDOR B",
    caption: "the corridor to B-10 is sealed. but the ventilation shaft isn't.",
    audio: [
      // Maya's footsteps — purposeful, then stopping
      { atMs: 100, action: "footsteps", count: 5, intervalMs: 420, volume: 0.25 },
      // She spots the vent grate
      { atMs: 2400, action: "sfx", sound: "terminal-beep", volume: 0.2 },
      { atMs: 2800, action: "sfx", sound: "machinery", volume: 0.15 },
    ],
  },
  // Scene 2: Maya crawls into the ventilation shaft — tight, claustrophobic
  {
    background: "vent",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 445,
        animation: "crawl-right",
        path: [{ x: 450, y: 445, duration: 3200 }],
      },
    ],
    camera: [
      { x: 400, y: 320, zoom: 1.1, time: 0 },
      { x: 560, y: 320, zoom: 1.1, time: 3200 },
    ],
    durationMs: 4000,
    location: "VENTILATION SHAFT · SUBLEVEL 3",
    caption: "tight. dark. the only way to B-10.",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "dark-drone-1", fadeMs: 1000 },
      { atMs: 0, action: "loop-stop", sound: "corridor-ambient", fadeMs: 800 },
      { atMs: 0, action: "loop-start", sound: "dark-drone-2", volume: 0.1, fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.04, fadeMs: 1000 },
      // Maya crawling — slower, muffled, lower volume than walking
      { atMs: 100, action: "footsteps", count: 7, intervalMs: 520, volume: 0.1 },
    ],
  },
  // Scene 2: Maya reaches the junction panel — punches in a code, rejected
  {
    background: "vent",
    actors: [
      { type: "maya", x: 550, y: 460, animation: "keypad" },
    ],
    camera: [
      { x: 560, y: 310, zoom: 1.3, time: 0 },
      { x: 570, y: 305, zoom: 1.38, time: 3500 },
    ],
    durationMs: 4000,
    location: "VENTILATION SHAFT · JUNCTION A",
    caption: "a junction panel. each gate needs a computed code to pass.",
    audio: [
      { atMs: 300, action: "sfx", sound: "keypad-beep", volume: 0.25 },
      { atMs: 550, action: "sfx", sound: "keypad-beep", volume: 0.25 },
      { atMs: 800, action: "sfx", sound: "keypad-beep", volume: 0.28 },
      { atMs: 1200, action: "sfx", sound: "warning-beep", volume: 0.35 },
      // She studies the panel display
      { atMs: 2500, action: "sfx", sound: "keypad-beep", volume: 0.2 },
      { atMs: 3200, action: "sfx", sound: "terminal-beep", volume: 0.2 },
    ],
  },
];

// ── CHAPTER 3 COMPLETE SCENES ───────────────────────────────────

export const CHAPTER_03_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: Maya enters the correct codes at the junction panel — green confirmation
  {
    background: "vent",
    actors: [
      { type: "maya", x: 550, y: 460, animation: "keypad" },
    ],
    camera: [
      { x: 560, y: 310, zoom: 1.3, time: 0 },
    ],
    durationMs: 3000,
    location: "VENTILATION SHAFT · JUNCTION A",
    caption: "codes validated. the shaft gate opens.",
    audio: [
      { atMs: 200, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
      { atMs: 800, action: "sfx", sound: "terminal-beep", volume: 0.25 },
      { atMs: 1500, action: "sfx", sound: "machinery", volume: 0.25 },
      { atMs: 2200, action: "sfx", sound: "door-slide", volume: 0.35 },
    ],
  },
  // Win 2: Maya walks through to cell B-10
  {
    background: "corridor",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 460,
        animation: "walk-right",
        path: [{ x: 550, y: 460, duration: 2500 }],
      },
    ],
    camera: [
      { x: 400, y: 300, time: 0 },
      { x: 600, y: 300, time: 2500 },
    ],
    durationMs: 3000,
    location: "SUBLEVEL 3 · CELL B-10",
    caption: "cell B-10. someone's inside.",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "dark-drone-2", fadeMs: 1000 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 420, volume: 0.25 },
      // Knocks from inside B-10
      { atMs: 2200, action: "sfx", sound: "knock-1", volume: 0.5 },
      { atMs: 2600, action: "sfx", sound: "knock-2", volume: 0.45 },
    ],
  },
  // Win 3: Door opens — dramatic reveal moment
  {
    background: "corridor",
    actors: [
      { type: "maya", x: 550, y: 460, animation: "idle" },
    ],
    camera: [
      { x: 560, y: 300, zoom: 1.25, time: 0 },
    ],
    durationMs: 3500,
    location: "SUBLEVEL 3 · CELL B-10",
    caption: "\"Maya — I know exactly why they took us.\"",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "corridor-ambient", fadeMs: 1500 },
      { atMs: 300, action: "sfx", sound: "door-slide", volume: 0.45 },
      { atMs: 1200, action: "loop-start", sound: "dark-drone-1", volume: 0.12, fadeMs: 2000 },
      { atMs: 2500, action: "sfx", sound: "dread-sting", volume: 0.35 },
    ],
  },
];

// ── BOSS 01 INTRO SCENES ─────────────────────────────────────────

export const BOSS_01_INTRO_SCENES: SceneDefinition[] = [
  // ── ACT BREAK: Reeves told Maya everything ──
  // Scene 1: B-10 — heavy silence. Maya absorbing what she just learned.
  {
    background: "cell",
    actors: [
      { type: "maya", x: 480, y: 370, animation: "idle" },
    ],
    camera: [
      { x: 500, y: 300, zoom: 1.05, time: 0 },
      { x: 490, y: 290, zoom: 1.2, time: 5000 },
    ],
    durationMs: 5500,
    location: "SUBLEVEL 3 · CELL B-10",
    caption: "dr. reeves told her everything. the project. the subjects. why none of them remember.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-1", volume: 0.12, fadeMs: 3000 },
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.04, fadeMs: 2000 },
      { atMs: 3000, action: "loop-start", sound: "heartbeat-slow", volume: 0.06, fadeMs: 2000 },
    ],
  },
  // Scene 2: Reeves's last words — the server room is the way out
  {
    background: "cell",
    actors: [
      { type: "maya", x: 480, y: 370, animation: "idle" },
    ],
    camera: [
      { x: 490, y: 295, zoom: 1.25, time: 0 },
      { x: 490, y: 290, zoom: 1.35, time: 4000 },
    ],
    durationMs: 4500,
    location: "SUBLEVEL 3 · CELL B-10",
    caption: "\"there's a server room at the end of east wing. the lockmaster controls every door on this level. take it down, and you're out.\"",
    audio: [
      // Quiet — just the drone and heartbeat building
      { atMs: 2500, action: "sfx", sound: "knock-heavy", volume: 0.2 },
      { atMs: 3500, action: "sfx", sound: "knock-heavy", volume: 0.15 },
    ],
  },
  // Scene 3: ALARM — the quiet shatters. Sirens. Red.
  {
    background: "cell",
    actors: [
      { type: "maya", x: 480, y: 370, animation: "idle" },
    ],
    camera: [
      { x: 490, y: 295, zoom: 1.3, time: 0 },
      { x: 470, y: 305, zoom: 1.15, time: 800 },
    ],
    durationMs: 3000,
    location: "SUBLEVEL 3 · CELL B-10",
    caption: "then the sirens hit.",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "heartbeat-slow", fadeMs: 200 },
      { atMs: 0, action: "loop-stop", sound: "dark-drone-1", fadeMs: 300 },
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 200 },
      // Hard cut to alarm — violent contrast
      { atMs: 200, action: "sfx", sound: "alert-beep", volume: 0.65 },
      { atMs: 500, action: "loop-start", sound: "siren-loop", volume: 0.18, fadeMs: 200 },
      { atMs: 700, action: "loop-start", sound: "alarm-loop", volume: 0.12, fadeMs: 300 },
      // Boss music starts low under the alarm — builds from here
      { atMs: 800, action: "loop-start", sound: "boss-loop", volume: 0.06, fadeMs: 2000 },
      { atMs: 1500, action: "sfx", sound: "warning-beep", volume: 0.45 },
      { atMs: 2200, action: "sfx", sound: "alert-beep", volume: 0.3 },
    ],
  },
  // Scene 4: Maya runs through alarm corridor — desperate sprint
  {
    background: "chase",
    actors: [
      {
        type: "maya",
        x: 60,
        y: 460,
        animation: "walk-right",
        path: [{ x: 750, y: 460, duration: 2800 }],
      },
    ],
    camera: [
      { x: 400, y: 300, time: 0 },
      { x: 664, y: 300, time: 2800 },
    ],
    durationMs: 3500,
    location: "SUBLEVEL 3 · EAST WING",
    caption: "run.",
    audio: [
      // Running — fast pace, boots on metal
      { atMs: 50, action: "footsteps", count: 9, intervalMs: 300, volume: 0.45 },
      { atMs: 0, action: "loop-start", sound: "heartbeat-fast", volume: 0.12, fadeMs: 600 },
      // Alarm fades, boss music rises
      { atMs: 1000, action: "loop-stop", sound: "alarm-loop", fadeMs: 2000 },
      { atMs: 500, action: "loop-volume", sound: "boss-loop", volume: 0.1, fadeMs: 2000 },
    ],
  },
  // Scene 5: Door at the end — she reaches it
  {
    background: "corridor",
    actors: [
      {
        type: "maya",
        x: 400,
        y: 460,
        animation: "walk-right",
        path: [{ x: 620, y: 460, duration: 1200 }],
      },
    ],
    camera: [
      { x: 520, y: 300, time: 0 },
      { x: 620, y: 300, time: 1500 },
    ],
    durationMs: 3000,
    location: "SUBLEVEL 3 · EAST WING",
    caption: "end of the corridor. the server room door.",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "siren-loop", fadeMs: 1500 },
      { atMs: 100, action: "footsteps", count: 3, intervalMs: 400, volume: 0.35 },
      { atMs: 1400, action: "sfx", sound: "door-slide", volume: 0.55 },
      // Heartbeat drops, music dips for the reveal moment
      { atMs: 1600, action: "loop-stop", sound: "heartbeat-fast", fadeMs: 800 },
      { atMs: 1600, action: "loop-volume", sound: "boss-loop", volume: 0.04, fadeMs: 1000 },
      { atMs: 2000, action: "loop-start", sound: "tension-drone", volume: 0.04, fadeMs: 1500 },
    ],
  },
  // Scene 6: The boss arena — Maya steps in. Dark. Machinery hum.
  {
    background: "boss-arena",
    actors: [
      {
        type: "maya",
        x: 100,
        y: 460,
        animation: "walk-right",
        path: [{ x: 240, y: 460, duration: 2000 }],
      },
    ],
    camera: [
      { x: 420, y: 300, zoom: 1.0, time: 0 },
      { x: 440, y: 290, zoom: 1.1, time: 3000 },
    ],
    durationMs: 4000,
    location: "SERVER ROOM · SUBLEVEL 3",
    caption: "the room is cold. server racks line both walls. and at the center — mounted to the back wall like a steel eye —",
    audio: [
      { atMs: 500, action: "sfx", sound: "door-slide", volume: 0.3 },
      { atMs: 800, action: "footsteps", count: 4, intervalMs: 550, volume: 0.2 },
      { atMs: 1500, action: "sfx", sound: "machinery", volume: 0.3 },
      { atMs: 2200, action: "sfx", sound: "machinery", volume: 0.25 },
      { atMs: 2800, action: "loop-start", sound: "tension-drone", volume: 0.1, fadeMs: 1000 },
    ],
  },
  // Scene 7: LOCKMASTER REVEAL — camera pushes in on the mainframe
  {
    background: "boss-arena",
    actors: [],
    camera: [
      { x: 500, y: 280, zoom: 1.15, time: 0 },
      { x: 520, y: 250, zoom: 1.45, time: 4500 },
    ],
    durationMs: 5000,
    location: "SERVER ROOM · LOCKMASTER",
    caption: "the lockmaster.",
    audio: [
      // Accelerating beeps — it wakes up. Music rises with it.
      { atMs: 800, action: "sfx", sound: "terminal-beep", volume: 0.15 },
      { atMs: 800, action: "loop-volume", sound: "boss-loop", volume: 0.08, fadeMs: 1500 },
      { atMs: 1500, action: "sfx", sound: "terminal-beep", volume: 0.2 },
      { atMs: 2000, action: "sfx", sound: "terminal-beep", volume: 0.28 },
      { atMs: 2400, action: "sfx", sound: "warning-beep", volume: 0.3 },
      { atMs: 2400, action: "loop-volume", sound: "boss-loop", volume: 0.14, fadeMs: 1500 },
      { atMs: 2800, action: "sfx", sound: "terminal-beep", volume: 0.35 },
      { atMs: 3100, action: "sfx", sound: "terminal-beep", volume: 0.38 },
      { atMs: 3300, action: "sfx", sound: "alert-beep", volume: 0.4 },
      { atMs: 3500, action: "sfx", sound: "machinery", volume: 0.4 },
    ],
  },
  // Scene 8: It locks on — weapon systems arming. Music hits full.
  {
    background: "boss-arena",
    actors: [],
    camera: [
      { x: 520, y: 255, zoom: 1.4, time: 0 },
      { x: 520, y: 260, zoom: 1.5, time: 3500 },
    ],
    durationMs: 4000,
    location: "SERVER ROOM · LOCKMASTER",
    caption: "it sees her. arms extending. sector grid online. weapon systems hot.",
    audio: [
      // Music hits full — this is the fight
      { atMs: 0, action: "loop-volume", sound: "boss-loop", volume: 0.2, fadeMs: 1500 },
      // Mechanical activation sequence
      { atMs: 200, action: "sfx", sound: "machinery", volume: 0.45 },
      { atMs: 600, action: "sfx", sound: "alert-beep", volume: 0.45 },
      { atMs: 1000, action: "sfx", sound: "keypad-beep", volume: 0.3 },
      { atMs: 1300, action: "sfx", sound: "keypad-beep", volume: 0.33 },
      { atMs: 1500, action: "sfx", sound: "keypad-beep", volume: 0.36 },
      { atMs: 1700, action: "sfx", sound: "warning-beep", volume: 0.4 },
      { atMs: 2200, action: "sfx", sound: "dread-sting", volume: 0.35 },
      // Heartbeat — Maya's fear
      { atMs: 2500, action: "loop-start", sound: "heartbeat-fast", volume: 0.08, fadeMs: 1000 },
    ],
  },
];

// ── BOSS 01 COMPLETE SCENES ──────────────────────────────────────

export const BOSS_01_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: Lock mechanism accepting — terminal confirmation
  {
    background: "server",
    actors: [],
    camera: [
      { x: 520, y: 280, zoom: 1.3, time: 0 },
    ],
    durationMs: 2500,
    location: "SUBLEVEL 3 · LOCK CONTROLLER",
    caption: "codes aligned. lock disengaging.",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "tension-drone", fadeMs: 1200 },
      { atMs: 200, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
      { atMs: 800, action: "sfx", sound: "terminal-beep", volume: 0.3 },
      { atMs: 1400, action: "sfx", sound: "terminal-beep", volume: 0.25 },
    ],
  },
  // Win 2: Maya running through the door — victorious chase energy
  {
    background: "corridor",
    actors: [
      {
        type: "maya",
        x: 100,
        y: 460,
        animation: "walk-right",
        path: [{ x: 700, y: 460, duration: 2500 }],
      },
    ],
    camera: [
      { x: 400, y: 300, time: 0 },
      { x: 664, y: 300, time: 2500 },
    ],
    durationMs: 3000,
    location: "SUBLEVEL 3 · EAST WING",
    caption: "sublevel 3 — cleared.",
    audio: [
      { atMs: 0, action: "sfx", sound: "door-slide", volume: 0.4 },
      // Maya running — fast footsteps (360ms = running pace)
      { atMs: 100, action: "footsteps", count: 7, intervalMs: 360, volume: 0.35 },
      { atMs: 0, action: "loop-stop", sound: "alarm-loop", fadeMs: 800 },
    ],
  },
  // Win 3: Brief calm — Maya at far right, corridor behind her
  {
    background: "corridor",
    actors: [
      { type: "maya", x: 680, y: 460, animation: "idle" },
    ],
    camera: [
      { x: 600, y: 300, zoom: 1.2, time: 0 },
    ],
    durationMs: 2500,
    location: "SUBLEVEL 3 · CORRIDOR B",
    caption: "dr. reeves is on sublevel 2. she has to keep going.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-2", volume: 0.08, fadeMs: 2000 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.06, fadeMs: 1500 },
    ],
  },
];

// ── CHAPTER 4 INTRO SCENES ──────────────────────────────────────

export const CHAPTER_04_INTRO_SCENES: SceneDefinition[] = [
  // Scene 1: Aftermath — server room still smoking from lockmaster fight
  {
    background: "server",
    actors: [],
    camera: [
      { x: 100, y: 50, time: 0 },
      { x: 120, y: 60, time: 3500 },
    ],
    durationMs: 3500,
    location: "SUBLEVEL 3 · SERVER ROOM",
    caption: "lockmaster down. the server room is still humming. circuits fried, but the door is open.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.08, fadeMs: 1500 },
      { atMs: 800, action: "sfx", sound: "terminal-beep", volume: 0.2 },
      { atMs: 2000, action: "sfx", sound: "terminal-beep", volume: 0.15 },
    ],
  },
  // Scene 2: Maya climbs out of sublevel 3 — moving up through the facility
  {
    background: "corridor",
    actors: [
      {
        type: "maya",
        x: 80,
        y: 460,
        animation: "walk-right",
        path: [{ x: 600, y: 460, duration: 3000 }],
      },
    ],
    camera: [
      { x: 0, y: 10, time: 0 },
      { x: 250, y: 10, time: 3000 },
    ],
    durationMs: 3500,
    location: "STAIRWELL · SUBLEVEL 3 → FLOOR 1",
    caption: "she found reeves on sublevel 2. reeves handed her a photograph before the alarms hit.",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 8, intervalMs: 380, volume: 0.3 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.08, fadeMs: 1500 },
      { atMs: 2500, action: "sfx", sound: "door-slide", volume: 0.35 },
    ],
  },
  // Scene 3: Maya studying the photograph — guard schedule
  {
    background: "corridor",
    actors: [
      { type: "maya", x: 420, y: 460, animation: "idle" },
    ],
    camera: [
      { x: 120, y: 10, time: 0 },
      { x: 160, y: 20, time: 4500 },
    ],
    durationMs: 4500,
    location: "FLOOR 1-3 · SURVEILLANCE CORRIDOR",
    caption: "guard schedule. five names, four floors, shift windows. she needs to find the gap.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.04, fadeMs: 1000 },
      { atMs: 1500, action: "sfx", sound: "terminal-beep", volume: 0.25 },
      { atMs: 3000, action: "sfx", sound: "maya-typing", volume: 0.2 },
    ],
  },
  // Scene 4: Maya walks past surveillance monitors — tension building
  {
    background: "corridor",
    actors: [
      {
        type: "maya",
        x: 180,
        y: 460,
        animation: "walk-right",
        path: [{ x: 620, y: 460, duration: 2500 }],
      },
    ],
    camera: [
      { x: 0, y: 10, time: 0 },
      { x: 300, y: 10, time: 2500 },
    ],
    durationMs: 3500,
    location: "FLOOR 1-3 · SURVEILLANCE",
    caption: "but something else is watching. the facility knows she passed the lockmaster.",
    audio: [
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 420, volume: 0.25 },
      { atMs: 2200, action: "sfx", sound: "warning-beep", volume: 0.2 },
    ],
  },
  // Scene 5: GHOST's broadcast — acknowledges the lockmaster, raises the stakes
  {
    background: "server",
    actors: [],
    camera: [
      { x: 100, y: 40, time: 0 },
      { x: 120, y: 50, time: 4000 },
    ],
    durationMs: 4000,
    location: "FACILITY BROADCAST",
    caption: "[GHOST]: impressive. you beat the lockmaster. you have twelve hours. then the building burns.",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "corridor-ambient", fadeMs: 800 },
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 800 },
      { atMs: 0, action: "loop-start", sound: "dark-drone-1", volume: 0.12, fadeMs: 2000 },
      { atMs: 800, action: "sfx", sound: "alert-beep", volume: 0.4 },
      { atMs: 1500, action: "sfx", sound: "dread-sting", volume: 0.35 },
      { atMs: 2500, action: "sfx", sound: "terminal-beep", volume: 0.2 },
      { atMs: 3000, action: "sfx", sound: "warning-beep", volume: 0.3 },
    ],
  },
];

// ── CHAPTER 4 COMPLETE SCENES ───────────────────────────────────

export const CHAPTER_04_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: Maya at a terminal — schedule decoded, confirmation
  {
    background: "corridor",
    actors: [
      { type: "maya", x: 600, y: 460, animation: "hack" },
    ],
    camera: [
      { x: 260, y: 10, time: 0 },
    ],
    durationMs: 3000,
    location: "FLOOR 1-3 · SURVEILLANCE",
    caption: "guard schedule decoded. floor 4 is clear.",
    audio: [
      { atMs: 200, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
      { atMs: 800, action: "sfx", sound: "terminal-beep", volume: 0.3 },
      { atMs: 1500, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
  // Win 2: Maya moves toward the stairwell
  {
    background: "corridor",
    actors: [
      {
        type: "maya",
        x: 200,
        y: 460,
        animation: "walk-right",
        path: [{ x: 650, y: 460, duration: 2500 }],
      },
    ],
    camera: [
      { x: 0, y: 10, time: 0 },
      { x: 300, y: 10, time: 2500 },
    ],
    durationMs: 3500,
    location: "FLOOR 4 · STAIRWELL",
    caption: "floor 4. no guards for another forty minutes. enough time.",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "dark-drone-1", fadeMs: 1000 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 420, volume: 0.3 },
    ],
  },
  // Win 3: Static — tension. GHOST's presence lingers.
  {
    background: "server",
    actors: [],
    camera: [
      { x: 100, y: 40, time: 0 },
      { x: 110, y: 45, time: 3500 },
    ],
    durationMs: 3500,
    location: "FLOOR 4 · SERVER ACCESS",
    caption: "but who is GHOST? and what burns in twelve hours?",
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-2", volume: 0.08, fadeMs: 2000 },
      { atMs: 0, action: "loop-start", sound: "tension-drone", volume: 0.06, fadeMs: 1500 },
      { atMs: 2000, action: "sfx", sound: "dread-sting", volume: 0.25 },
    ],
  },
];

// ── CHAPTER 4.2 INTRO SCENES ─────────────────────────────────────

export const CHAPTER_04_2_INTRO_SCENES: SceneDefinition[] = [
  // Scene 1: Maya reaches the comms room
  {
    background: "server",
    actors: [
      {
        type: "maya",
        x: 80,
        y: 460,
        animation: "walk-right",
        path: [{ x: 450, y: 460, duration: 2500 }],
      },
    ],
    camera: [
      { x: 0, y: 10, time: 0 },
      { x: 200, y: 10, time: 2500 },
    ],
    durationMs: 3500,
    location: "FLOOR 2 · COMMS ROOM",
    caption: "floor 2. the comms room. relay equipment lines the walls — half of it still powered.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.06, fadeMs: 1500 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 420, volume: 0.3 },
      { atMs: 2000, action: "sfx", sound: "terminal-beep", volume: 0.2 },
    ],
  },
  // Scene 2: Maya at terminal — Reeves explains the cipher
  {
    background: "server",
    actors: [
      { type: "maya", x: 450, y: 460, animation: "hack" },
    ],
    camera: [
      { x: 200, y: 10, time: 0 },
      { x: 180, y: 20, time: 4000 },
    ],
    durationMs: 4000,
    location: "FLOOR 2 · COMMS ROOM",
    caption: "reeves on the line: \"GHOST's scanners intercept plain text. reverse each word — they can't parse that.\"",
    audio: [
      { atMs: 200, action: "sfx", sound: "message-receive", volume: 0.35 },
      { atMs: 1000, action: "sfx", sound: "maya-typing", volume: 0.2 },
      { atMs: 2500, action: "sfx", sound: "terminal-beep", volume: 0.15 },
    ],
  },
  // Scene 3: Keyword scanner sweep — tension
  {
    background: "server",
    actors: [],
    camera: [
      { x: 100, y: 40, time: 0 },
      { x: 120, y: 50, time: 3500 },
    ],
    durationMs: 3500,
    location: "FLOOR 2 · COMMS ROOM",
    caption: "the keyword scanners check every 30 seconds. the cipher has to be ready before the next sweep.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "tension-drone", volume: 0.08, fadeMs: 2000 },
      { atMs: 800, action: "sfx", sound: "warning-beep", volume: 0.25 },
      { atMs: 2000, action: "sfx", sound: "alert-beep", volume: 0.3 },
    ],
  },
];

// ── CHAPTER 4.2 COMPLETE SCENES ──────────────────────────────────

export const CHAPTER_04_2_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: First encoded message sent
  {
    background: "server",
    actors: [
      { type: "maya", x: 450, y: 460, animation: "hack" },
    ],
    camera: [
      { x: 180, y: 10, time: 0 },
    ],
    durationMs: 3500,
    location: "FLOOR 2 · COMMS ROOM",
    caption: "first encoded message through the relay: \"evom ot roolf 4 — raelc\"",
    audio: [
      { atMs: 200, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
      { atMs: 800, action: "sfx", sound: "terminal-beep", volume: 0.3 },
      { atMs: 1500, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
  // Win 2: Reeves confirms — relay live
  {
    background: "server",
    actors: [
      { type: "maya", x: 450, y: 460, animation: "idle" },
    ],
    camera: [
      { x: 200, y: 10, time: 0 },
      { x: 220, y: 20, time: 3500 },
    ],
    durationMs: 3500,
    location: "FLOOR 2 · COMMS ROOM",
    caption: "reeves decoded it on his end. the relay is live. they have a secure channel.",
    audio: [
      { atMs: 200, action: "sfx", sound: "handshake-confirm", volume: 0.35 },
      { atMs: 1500, action: "sfx", sound: "terminal-beep", volume: 0.2 },
    ],
  },
  // Win 3: Secure channel established
  {
    background: "corridor",
    actors: [],
    camera: [
      { x: 100, y: 10, time: 0 },
      { x: 120, y: 15, time: 3000 },
    ],
    durationMs: 3000,
    location: "FLOOR 2 · SECURE RELAY",
    caption: "encrypted. invisible to GHOST's scanners. now they can coordinate.",
    audio: [
      { atMs: 0, action: "loop-stop", sound: "tension-drone", fadeMs: 1000 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.08, fadeMs: 1500 },
      { atMs: 1500, action: "sfx", sound: "terminal-beep", volume: 0.15 },
    ],
  },
];

// ════════════════════════════════════════════════════════════════════
// ACT III · DEEPER IN — film fallbacks (WebGL off only; the playable
// beats in src/lib/adventure/levels.ts are the real intros/aftermaths).
// Intro: wide (title) → close → tracking → insert → threat → insert.
// Outro: confirm → reveal → consequence → walk-off (chapter card).
// Floor bands: corridor y ≥ 315, server y ≥ 327.
// ════════════════════════════════════════════════════════════════════

// ── CHAPTER 7 INTRO · SERVER ROOM · ARCHIVE ─────────────────────

export const CHAPTER_07_INTRO_SCENES: SceneDefinition[] = [
  // Shot 1: establishing wide on the rack hall. Title card.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 300, y: 470, animation: "idle" }],
    camera: [
      { x: 480, y: 330, zoom: 0.98, time: 0 },
      { x: 500, y: 324, zoom: 1.1, time: 4400 },
    ],
    durationMs: 4400,
    location: "SERVER ROOM · ARCHIVE",
    caption: "my thesis is somewhere in these racks.",
    titleCard: { text: "CHAPTER 7", sub: "FILE TREE", atMs: 700, durationMs: 2800 },
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.08, fadeMs: 1800 },
      { atMs: 200, action: "loop-start", sound: "dark-drone-1", volume: 0.05, fadeMs: 2000 },
      { atMs: 900, action: "sfx", sound: "terminal-beep", volume: 0.18 },
    ],
  },
  // Shot 2: close — an unregistered channel pings her.
  {
    background: "server",
    actors: [{ type: "maya", x: 300, y: 470, animation: "idle" }],
    camera: [
      { x: 320, y: 380, zoom: 1.35, time: 0 },
      { x: 330, y: 372, zoom: 1.48, time: 3600 },
    ],
    durationMs: 3600,
    location: "SERVER ROOM · ARCHIVE",
    caption: "an unregistered channel. \"last rack. read it first.\"",
    audio: [
      { atMs: 300, action: "sfx", sound: "message-receive", volume: 0.38 },
      { atMs: 2200, action: "sfx", sound: "dread-sting", volume: 0.22 },
    ],
  },
  // Shot 3: tracking — she crosses to the archive terminal and starts typing.
  {
    background: "server",
    actors: [
      {
        type: "maya",
        x: 260,
        y: 470,
        animation: "walk-right",
        path: [{ x: 560, y: 460, duration: 2400 }],
        endAnimation: "hack",
      },
    ],
    camera: [
      { x: 420, y: 340, zoom: 1.15, time: 0 },
      { x: 540, y: 336, zoom: 1.28, time: 2600 },
    ],
    durationMs: 3800,
    advance: "on-action",
    location: "SERVER ROOM · ARCHIVE",
    caption: "a page clipped to the rack. sharper handwriting.",
    audio: [{ atMs: 100, action: "footsteps", count: 5, intervalMs: 460, volume: 0.24 }],
  },
  // Shot 4: insert — the tree goes deep; a corrupted branch flickers red.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 360, zoom: 1.4, time: 0 },
      { x: 570, y: 352, zoom: 1.54, time: 3600 },
    ],
    durationMs: 3600,
    location: "SERVER ROOM · ARCHIVE TERMINAL",
    caption: "folders inside folders. some of them corrupted.",
    flashes: [{ atMs: 2400, durationMs: 380, color: C.dangerBright, intensity: 0.22 }],
    glitches: [{ atMs: 2400, durationMs: 180 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "maya-typing", volume: 0.22 },
      { atMs: 2400, action: "sfx", sound: "warning-beep", volume: 0.32 },
    ],
  },
  // Shot 5: threat — the rack patrol walks at the lens.
  {
    background: "corridor",
    transition: "glitch",
    actors: [
      {
        type: "guard",
        x: 526,
        y: 330,
        animation: "walk-down",
        path: [{ x: 508, y: 560, duration: 3800 }],
      },
    ],
    camera: [
      { x: 520, y: 382, zoom: 1.05, time: 0 },
      { x: 514, y: 402, zoom: 1.16, time: 3800 },
    ],
    dutch: 0.024,
    durationMs: 3800,
    location: "SERVER ROOM · RACK HALL",
    caption: "the rack patrol is coming back around.",
    shakes: [
      { atMs: 2800, durationMs: 220, intensity: 1.6 },
      { atMs: 3300, durationMs: 240, intensity: 2.2 },
    ],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 1000 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 200, action: "sfx", sound: "dread-sting", volume: 0.36 },
      { atMs: 300, action: "footsteps", count: 7, intervalMs: 460, volume: 0.4, variant: "boots" },
    ],
  },
  // Shot 6: back on the terminal — the scan is hers to write.
  {
    background: "server",
    transition: "flash",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 356, zoom: 1.46, time: 0 },
      { x: 572, y: 348, zoom: 1.6, time: 3400 },
    ],
    durationMs: 3400,
    location: "SERVER ROOM · ARCHIVE TERMINAL",
    caption: "count every file. find the thesis.",
    flashes: [{ atMs: 300, durationMs: 480, color: C.termBright, intensity: 0.28 }],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "corridor-ambient", fadeMs: 800 },
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.07, fadeMs: 1500 },
      { atMs: 300, action: "sfx", sound: "terminal-beep", volume: 0.3 },
    ],
  },
];

// ── CHAPTER 7 COMPLETE ──────────────────────────────────────────

export const CHAPTER_07_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: match on gamma.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 360, zoom: 1.36, time: 0 },
      { x: 570, y: 352, zoom: 1.48, time: 3800 },
    ],
    durationMs: 3800,
    location: "SERVER ROOM · ARCHIVE TERMINAL",
    caption: "thesis_v2. on the gamma server.",
    titleCard: { text: "THESIS LOCATED", sub: "SERVERS · GAMMA", atMs: 900, durationMs: 2400 },
    flashes: [{ atMs: 700, durationMs: 560, color: C.signalBright, intensity: 0.38 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.08, fadeMs: 1000 },
      { atMs: 700, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
    ],
  },
  // Win 2: Kira — the vault is being erased.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "idle" }],
    camera: [
      { x: 520, y: 350, zoom: 1.2, time: 0 },
      { x: 540, y: 344, zoom: 1.3, time: 3600 },
    ],
    durationMs: 3600,
    location: "SERVER ROOM · ARCHIVE",
    caption: "kira: GHOST isn't hiding evidence. he's erasing it.",
    glitches: [{ atMs: 1800, durationMs: 200 }],
    audio: [
      { atMs: 200, action: "sfx", sound: "message-receive", volume: 0.36 },
      { atMs: 1800, action: "sfx", sound: "dread-sting", volume: 0.3 },
    ],
  },
  // Win 3: "we copy it out tonight."
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "idle" }],
    camera: [
      { x: 560, y: 340, zoom: 1.42, time: 0 },
      { x: 566, y: 334, zoom: 1.52, time: 3200 },
    ],
    durationMs: 3200,
    location: "SERVER ROOM · ARCHIVE",
    caption: "\"we copy it out tonight.\" she said we.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-1", volume: 0.08, fadeMs: 1500 },
      { atMs: 300, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
  // Win 4: out toward the power plant. Chapter card.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 460,
        animation: "walk-right",
        path: [{ x: 520, y: 460, duration: 2600 }],
      },
    ],
    camera: [
      { x: 400, y: 300, zoom: 1.0, time: 0 },
      { x: 560, y: 296, zoom: 1.12, time: 4000 },
    ],
    durationMs: 4000,
    location: "SERVICE CORRIDOR · TO THE POWER PLANT",
    caption: "the archive runs on the alarm grid.",
    titleCard: { text: "CHAPTER 7 COMPLETE", sub: "NEXT · CIRCUIT CUT", atMs: 1200, durationMs: 2600 },
    audio: [
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 1200 },
      { atMs: 0, action: "loop-stop", sound: "dark-drone-1", fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 430, volume: 0.3 },
    ],
  },
];

// ── CHAPTER 8 INTRO · POWER PLANT · CIRCUIT ARRAY ───────────────

export const CHAPTER_08_INTRO_SCENES: SceneDefinition[] = [
  // Shot 1: wide on the humming plant. Title card.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 240, y: 480, animation: "idle" }],
    camera: [
      { x: 480, y: 330, zoom: 0.98, time: 0 },
      { x: 500, y: 322, zoom: 1.1, time: 4400 },
    ],
    durationMs: 4400,
    location: "POWER PLANT · CIRCUIT ARRAY",
    caption: "four breakers feed the alarm grid.",
    titleCard: { text: "CHAPTER 8", sub: "CIRCUIT CUT", atMs: 700, durationMs: 2800 },
    shakes: [{ atMs: 2600, durationMs: 260, intensity: 1.4 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.12, fadeMs: 1500 },
      { atMs: 200, action: "loop-start", sound: "dark-drone-2", volume: 0.05, fadeMs: 2000 },
      { atMs: 2600, action: "sfx", sound: "machinery", volume: 0.3 },
    ],
  },
  // Shot 2: close — one at a time and the grid seals the building.
  {
    background: "server",
    actors: [{ type: "maya", x: 240, y: 480, animation: "idle" }],
    camera: [
      { x: 280, y: 390, zoom: 1.36, time: 0 },
      { x: 290, y: 382, zoom: 1.5, time: 3600 },
    ],
    durationMs: 3600,
    location: "POWER PLANT · CIRCUIT ARRAY",
    caption: "one at a time, the grid seals everything.",
    audio: [
      { atMs: 1200, action: "sfx", sound: "warning-beep", volume: 0.24 },
    ],
  },
  // Shot 3: tracking — to the breaker console.
  {
    background: "server",
    actors: [
      {
        type: "maya",
        x: 220,
        y: 480,
        animation: "walk-right",
        path: [{ x: 540, y: 462, duration: 2400 }],
        endAnimation: "hack",
      },
    ],
    camera: [
      { x: 400, y: 340, zoom: 1.15, time: 0 },
      { x: 520, y: 336, zoom: 1.28, time: 2600 },
    ],
    durationMs: 3800,
    advance: "on-action",
    location: "POWER PLANT · BREAKER CONSOLE",
    caption: "her page, taped behind breaker four.",
    audio: [{ atMs: 100, action: "footsteps", count: 5, intervalMs: 460, volume: 0.24 }],
  },
  // Shot 4: insert — four lamps on the console.
  {
    background: "server",
    actors: [{ type: "maya", x: 540, y: 462, animation: "hack" }],
    camera: [
      { x: 540, y: 360, zoom: 1.42, time: 0 },
      { x: 552, y: 352, zoom: 1.56, time: 3400 },
    ],
    durationMs: 3400,
    location: "POWER PLANT · BREAKER CONSOLE",
    caption: "four breakers. one power cycle.",
    flashes: [{ atMs: 1600, durationMs: 400, color: C.lightWarm, intensity: 0.22 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "maya-typing", volume: 0.2 },
      { atMs: 1600, action: "sfx", sound: "terminal-beep", volume: 0.26 },
    ],
  },
  // Shot 5: threat — the plant engineer on his rounds.
  {
    background: "corridor",
    transition: "glitch",
    actors: [
      {
        type: "guard",
        x: 530,
        y: 328,
        animation: "walk-down",
        path: [{ x: 510, y: 562, duration: 3800 }],
      },
    ],
    camera: [
      { x: 520, y: 382, zoom: 1.05, time: 0 },
      { x: 514, y: 404, zoom: 1.16, time: 3800 },
    ],
    dutch: 0.022,
    durationMs: 3800,
    location: "POWER PLANT · ENGINEER'S WALK",
    caption: "an engineer on his rounds.",
    shakes: [
      { atMs: 2800, durationMs: 220, intensity: 1.6 },
      { atMs: 3300, durationMs: 240, intensity: 2.2 },
    ],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 1000 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 200, action: "sfx", sound: "dread-sting", volume: 0.36 },
      { atMs: 300, action: "footsteps", count: 7, intervalMs: 460, volume: 0.4, variant: "boots" },
    ],
  },
  // Shot 6: back on the console — all four have to drop together.
  {
    background: "server",
    transition: "flash",
    actors: [{ type: "maya", x: 540, y: 462, animation: "hack" }],
    camera: [
      { x: 540, y: 356, zoom: 1.46, time: 0 },
      { x: 552, y: 348, zoom: 1.6, time: 3200 },
    ],
    durationMs: 3200,
    location: "POWER PLANT · BREAKER CONSOLE",
    caption: "all four have to drop together.",
    flashes: [{ atMs: 300, durationMs: 480, color: C.termBright, intensity: 0.28 }],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "corridor-ambient", fadeMs: 800 },
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.1, fadeMs: 1500 },
      { atMs: 300, action: "sfx", sound: "terminal-beep", volume: 0.3 },
    ],
  },
];

// ── CHAPTER 8 COMPLETE ──────────────────────────────────────────

export const CHAPTER_08_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: all four down — the grid goes blind.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 540, y: 462, animation: "hack" }],
    camera: [
      { x: 540, y: 360, zoom: 1.36, time: 0 },
      { x: 552, y: 352, zoom: 1.48, time: 3800 },
    ],
    durationMs: 3800,
    location: "POWER PLANT · BREAKER CONSOLE",
    caption: "all four down. the grid is blind.",
    titleCard: { text: "GRID BLIND", sub: "ALL CIRCUITS DOWN", atMs: 900, durationMs: 2400 },
    flashes: [{ atMs: 600, durationMs: 600, color: C.signalBright, intensity: 0.4 }],
    shakes: [{ atMs: 600, durationMs: 320, intensity: 3 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-2", volume: 0.08, fadeMs: 1200 },
      { atMs: 600, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
      { atMs: 900, action: "sfx", sound: "machinery", volume: 0.25 },
    ],
  },
  // Win 2: Kira's file lands — a key and a zero-day.
  {
    background: "server",
    actors: [{ type: "maya", x: 540, y: 462, animation: "hack" }],
    camera: [
      { x: 540, y: 350, zoom: 1.44, time: 0 },
      { x: 548, y: 344, zoom: 1.56, time: 3800 },
    ],
    durationMs: 3800,
    location: "POWER PLANT · BREAKER CONSOLE",
    caption: "her file: the key. and a zero-day.",
    flashes: [{ atMs: 2200, durationMs: 400, color: C.dangerBright, intensity: 0.26 }],
    glitches: [{ atMs: 2200, durationMs: 200 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "message-receive", volume: 0.38 },
      { atMs: 2200, action: "sfx", sound: "warning-beep", volume: 0.36 },
      { atMs: 2500, action: "sfx", sound: "dread-sting", volume: 0.28 },
    ],
  },
  // Win 3: quarantined. Key extracted.
  {
    background: "server",
    actors: [{ type: "maya", x: 540, y: 462, animation: "idle" }],
    camera: [
      { x: 520, y: 344, zoom: 1.24, time: 0 },
      { x: 530, y: 338, zoom: 1.34, time: 3200 },
    ],
    durationMs: 3200,
    location: "POWER PLANT · BREAKER CONSOLE",
    caption: "file quarantined. key extracted. remember this.",
    audio: [
      { atMs: 400, action: "sfx", sound: "terminal-beep", volume: 0.26 },
      { atMs: 1400, action: "sfx", sound: "keypress-1", volume: 0.2 },
    ],
  },
  // Win 4: up to the comms array. Chapter card.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 460,
        animation: "walk-right",
        path: [{ x: 520, y: 460, duration: 2600 }],
      },
    ],
    camera: [
      { x: 400, y: 300, zoom: 1.0, time: 0 },
      { x: 560, y: 296, zoom: 1.12, time: 4000 },
    ],
    durationMs: 4000,
    location: "STAIRWELL · TO THE COMMS ARRAY",
    caption: "the comms array. before the grid heals.",
    titleCard: { text: "CHAPTER 8 COMPLETE", sub: "NEXT · CHANNEL OF ESCAPE", atMs: 1200, durationMs: 2600 },
    audio: [
      { atMs: 0, action: "loop-stop", sound: "dark-drone-2", fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 430, volume: 0.3 },
    ],
  },
];

// ── CHAPTER 9 INTRO · SERVER ROOM · COMMS ARRAY ─────────────────

export const CHAPTER_09_INTRO_SCENES: SceneDefinition[] = [
  // Shot 1: wide on the array room. Title card.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 260, y: 476, animation: "idle" }],
    camera: [
      { x: 480, y: 330, zoom: 0.98, time: 0 },
      { x: 500, y: 324, zoom: 1.1, time: 4400 },
    ],
    durationMs: 4400,
    location: "SERVER ROOM · COMMS ARRAY",
    caption: "the grid is blind. now, a way out.",
    titleCard: { text: "CHAPTER 9", sub: "CHANNEL OF ESCAPE", atMs: 700, durationMs: 2800 },
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.08, fadeMs: 1800 },
      { atMs: 200, action: "loop-start", sound: "tension-drone", volume: 0.04, fadeMs: 2000 },
      { atMs: 1000, action: "sfx", sound: "terminal-beep", volume: 0.18 },
    ],
  },
  // Shot 2: close — three frequencies, all from Kira.
  {
    background: "server",
    actors: [{ type: "maya", x: 260, y: 476, animation: "idle" }],
    camera: [
      { x: 300, y: 386, zoom: 1.36, time: 0 },
      { x: 310, y: 378, zoom: 1.5, time: 3600 },
    ],
    durationMs: 3600,
    location: "SERVER ROOM · COMMS ARRAY",
    caption: "three teams. three frequencies. all hers.",
    audio: [
      { atMs: 300, action: "sfx", sound: "message-receive", volume: 0.36 },
      { atMs: 2000, action: "sfx", sound: "terminal-beep", volume: 0.18 },
    ],
  },
  // Shot 3: tracking — to the comms terminal under the antenna housing.
  {
    background: "server",
    actors: [
      {
        type: "maya",
        x: 240,
        y: 476,
        animation: "walk-right",
        path: [{ x: 560, y: 460, duration: 2400 }],
        endAnimation: "hack",
      },
    ],
    camera: [
      { x: 420, y: 340, zoom: 1.15, time: 0 },
      { x: 540, y: 336, zoom: 1.28, time: 2600 },
    ],
    durationMs: 3800,
    advance: "on-action",
    location: "SERVER ROOM · ANTENNA HOUSING",
    caption: "paper under the antenna housing. hers again.",
    audio: [{ atMs: 100, action: "footsteps", count: 5, intervalMs: 460, volume: 0.24 }],
  },
  // Shot 4: insert — Reeves wants them burned unread.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 360, zoom: 1.4, time: 0 },
      { x: 570, y: 352, zoom: 1.54, time: 3400 },
    ],
    durationMs: 3400,
    location: "SERVER ROOM · COMMS TERMINAL",
    caption: "reeves: burn them unread. i can't afford to.",
    audio: [
      { atMs: 300, action: "sfx", sound: "message-receive", volume: 0.3 },
      { atMs: 1400, action: "sfx", sound: "maya-typing", volume: 0.2 },
    ],
  },
  // Shot 5: threat — a sweep in the hall.
  {
    background: "corridor",
    transition: "glitch",
    actors: [
      {
        type: "guard",
        x: 524,
        y: 330,
        animation: "walk-down",
        path: [{ x: 506, y: 560, duration: 3800 }],
      },
    ],
    camera: [
      { x: 520, y: 382, zoom: 1.05, time: 0 },
      { x: 514, y: 402, zoom: 1.16, time: 3800 },
    ],
    dutch: 0.024,
    durationMs: 3800,
    location: "SERVER ROOM · HALL",
    caption: "the grid is blind. the guards aren't.",
    shakes: [
      { atMs: 2800, durationMs: 220, intensity: 1.6 },
      { atMs: 3300, durationMs: 240, intensity: 2.2 },
    ],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 1000 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 200, action: "sfx", sound: "dread-sting", volume: 0.36 },
      { atMs: 300, action: "footsteps", count: 7, intervalMs: 460, volume: 0.4, variant: "boots" },
    ],
  },
  // Shot 6: back on the terminal — take whoever answers first.
  {
    background: "server",
    transition: "flash",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 356, zoom: 1.46, time: 0 },
      { x: 572, y: 348, zoom: 1.6, time: 3200 },
    ],
    durationMs: 3200,
    location: "SERVER ROOM · COMMS TERMINAL",
    caption: "call them all. take the first answer.",
    flashes: [{ atMs: 300, durationMs: 480, color: C.termBright, intensity: 0.28 }],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "corridor-ambient", fadeMs: 800 },
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.07, fadeMs: 1500 },
      { atMs: 300, action: "sfx", sound: "terminal-beep", volume: 0.3 },
    ],
  },
];

// ── CHAPTER 9 COMPLETE ──────────────────────────────────────────

export const CHAPTER_09_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: Bravo answers.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 360, zoom: 1.36, time: 0 },
      { x: 570, y: 352, zoom: 1.48, time: 3800 },
    ],
    durationMs: 3800,
    location: "SERVER ROOM · COMMS TERMINAL",
    caption: "bravo. dock 4, forty minutes, one passenger.",
    titleCard: { text: "BRAVO CONFIRMS", sub: "DOCK 4 · FORTY MINUTES", atMs: 900, durationMs: 2400 },
    flashes: [{ atMs: 600, durationMs: 560, color: C.termBright, intensity: 0.38 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.08, fadeMs: 1000 },
      { atMs: 600, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
    ],
  },
  // Win 2: Kira invoices — use my encoder.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 540, y: 350, zoom: 1.42, time: 0 },
      { x: 548, y: 344, zoom: 1.54, time: 3800 },
    ],
    durationMs: 3800,
    location: "SERVER ROOM · COMMS TERMINAL",
    caption: "kira: open air. use my encoder.",
    glitches: [{ atMs: 2000, durationMs: 200 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "message-receive", volume: 0.38 },
      { atMs: 2000, action: "sfx", sound: "dread-sting", volume: 0.32 },
    ],
  },
  // Win 3: six lines. reads clean.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "idle" }],
    camera: [
      { x: 560, y: 340, zoom: 1.44, time: 0 },
      { x: 566, y: 334, zoom: 1.54, time: 3200 },
    ],
    durationMs: 3200,
    location: "SERVER ROOM · COMMS ARRAY",
    caption: "six lines. almost too clean.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "heartbeat-slow", volume: 0.16, fadeMs: 1200 },
      { atMs: 400, action: "sfx", sound: "terminal-beep", volume: 0.22 },
    ],
  },
  // Win 4: to the dock relay. Chapter card.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 460,
        animation: "walk-right",
        path: [{ x: 520, y: 460, duration: 2600 }],
      },
    ],
    camera: [
      { x: 400, y: 300, zoom: 1.0, time: 0 },
      { x: 560, y: 296, zoom: 1.12, time: 4000 },
    ],
    durationMs: 4000,
    location: "SERVICE CORRIDOR · TO THE DOCK RELAY",
    caption: "six lines. i can read six lines.",
    titleCard: { text: "CHAPTER 9 COMPLETE", sub: "NEXT · KIRA · ALLEGIANCE", atMs: 1200, durationMs: 2600 },
    audio: [
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 1200 },
      { atMs: 0, action: "loop-stop", sound: "heartbeat-slow", fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 430, volume: 0.3 },
    ],
  },
];

// ── BOSS 3 INTRO · DOCK RELAY · KIRA'S CHANNEL ──────────────────
// The only silent boss: no guard, no threat shot — the threat is being wrong.

export const BOSS_03_INTRO_SCENES: SceneDefinition[] = [
  // Shot 1: wide, near-dark relay room. Title card.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 260, y: 476, animation: "idle" }],
    camera: [
      { x: 480, y: 330, zoom: 0.98, time: 0 },
      { x: 496, y: 324, zoom: 1.08, time: 4600 },
    ],
    durationMs: 4600,
    location: "DOCK RELAY · KIRA'S CHANNEL",
    caption: "dock 4 below. bravo is holding.",
    titleCard: { text: "BOSS", sub: "KIRA · ALLEGIANCE", atMs: 700, durationMs: 3000 },
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-1", volume: 0.1, fadeMs: 2000 },
      { atMs: 1400, action: "sfx", sound: "door-slide", volume: 0.1 },
    ],
  },
  // Shot 2: close — Reeves' loopback came back wrong.
  {
    background: "server",
    actors: [{ type: "maya", x: 260, y: 476, animation: "idle" }],
    camera: [
      { x: 300, y: 386, zoom: 1.36, time: 0 },
      { x: 310, y: 378, zoom: 1.5, time: 4400 },
    ],
    durationMs: 4400,
    location: "DOCK RELAY",
    caption: "reeves: the receiver log came back wrong.",
    audio: [
      { atMs: 300, action: "sfx", sound: "message-receive", volume: 0.32 },
      { atMs: 2400, action: "sfx", sound: "dread-sting", volume: 0.24 },
    ],
  },
  // Shot 3: tracking — to the relay console.
  {
    background: "server",
    actors: [
      {
        type: "maya",
        x: 240,
        y: 476,
        animation: "walk-right",
        path: [{ x: 560, y: 460, duration: 2600 }],
        endAnimation: "hack",
      },
    ],
    camera: [
      { x: 420, y: 340, zoom: 1.15, time: 0 },
      { x: 540, y: 336, zoom: 1.28, time: 2800 },
    ],
    durationMs: 4000,
    advance: "on-action",
    location: "DOCK RELAY · CONSOLE",
    caption: "her pages, from reeves' coat. read before you run.",
    audio: [{ atMs: 100, action: "footsteps", count: 5, intervalMs: 480, volume: 0.2 }],
  },
  // Shot 4: insert — Kira on the line.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 360, zoom: 1.42, time: 0 },
      { x: 570, y: 352, zoom: 1.56, time: 3800 },
    ],
    durationMs: 3800,
    location: "DOCK RELAY · KIRA'S CHANNEL",
    caption: "kira: take your time. bravo won't.",
    flashes: [{ atMs: 400, durationMs: 420, color: C.alertBright, intensity: 0.2 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "heartbeat-slow", volume: 0.16, fadeMs: 1500 },
      { atMs: 400, action: "sfx", sound: "message-receive", volume: 0.34 },
    ],
  },
  // Shot 5: the six lines — a single amber lamp, an interrogation table.
  {
    background: "server",
    transition: "glitch",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 572, y: 350, zoom: 1.6, time: 0 },
      { x: 580, y: 342, zoom: 1.76, time: 4200 },
    ],
    dutch: 0.02,
    durationMs: 4200,
    location: "DOCK RELAY · KIRA'S CHANNEL",
    caption: "six lines. one verdict.",
    glitches: [{ atMs: 2600, durationMs: 180 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "terminal-beep", volume: 0.24 },
      { atMs: 2600, action: "sfx", sound: "dread-sting", volume: 0.3 },
    ],
  },
];

// ── BOSS 3 COMPLETE ─────────────────────────────────────────────
// Verdict-neutral: plays the same after TRUST and REJECT.

export const BOSS_03_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: the verdict is sent.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 356, zoom: 1.4, time: 0 },
      { x: 570, y: 348, zoom: 1.5, time: 3800 },
    ],
    durationMs: 3800,
    location: "DOCK RELAY · KIRA'S CHANNEL",
    caption: "the verdict is sent.",
    titleCard: { text: "VERDICT GIVEN", sub: "KIRA · ALLEGIANCE", atMs: 900, durationMs: 2400 },
    flashes: [{ atMs: 500, durationMs: 500, color: C.alertBright, intensity: 0.3 }],
    shakes: [{ atMs: 500, durationMs: 320, intensity: 3 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-1", volume: 0.08, fadeMs: 1200 },
      { atMs: 500, action: "sfx", sound: "captured-impact", volume: 0.3 },
    ],
  },
  // Win 2: it's done.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "idle" }],
    camera: [
      { x: 520, y: 350, zoom: 1.2, time: 0 },
      { x: 534, y: 344, zoom: 1.3, time: 3600 },
    ],
    durationMs: 3600,
    location: "DOCK RELAY",
    caption: "it's done. whatever she is, we know now.",
    audio: [{ atMs: 600, action: "sfx", sound: "terminal-beep", volume: 0.18 }],
  },
  // Win 3: Reeves — bravo won't hold forever.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "idle" }],
    camera: [
      { x: 560, y: 340, zoom: 1.42, time: 0 },
      { x: 566, y: 334, zoom: 1.52, time: 3200 },
    ],
    durationMs: 3200,
    location: "DOCK RELAY",
    caption: "reeves: the exit corridor. bravo won't hold.",
    audio: [{ atMs: 300, action: "sfx", sound: "message-receive", volume: 0.3 }],
  },
  // Win 4: down toward the exit corridor. Act card.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 460,
        animation: "walk-right",
        path: [{ x: 520, y: 460, duration: 2600 }],
      },
    ],
    camera: [
      { x: 400, y: 300, zoom: 1.0, time: 0 },
      { x: 560, y: 296, zoom: 1.12, time: 4000 },
    ],
    durationMs: 4000,
    location: "EXIT CORRIDOR · UNDER DOCK 4",
    caption: "eyes open. whatever comes next.",
    titleCard: { text: "ACT III COMPLETE", sub: "NEXT · SENSOR SWEEP", atMs: 1200, durationMs: 2600 },
    audio: [
      { atMs: 0, action: "loop-stop", sound: "dark-drone-1", fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 430, volume: 0.3 },
    ],
  },
];

// ════════════════════════════════════════════════════════════════════
// ACT IV · THE BREACH — film fallbacks for the exit-corridor levels.
// Branch-neutral, like the levels: Kira is never on screen. Vasik is a
// voice on a terminal and is never seen.
// ════════════════════════════════════════════════════════════════════

// ── CHAPTER 10 INTRO · EXIT CORRIDOR · SENSOR GRID ──────────────

export const CHAPTER_10_INTRO_SCENES: SceneDefinition[] = [
  // Shot 1: wide down the exit corridor. Title card.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [{ type: "maya", x: 200, y: 470, animation: "idle" }],
    camera: [
      { x: 480, y: 320, zoom: 0.98, time: 0 },
      { x: 500, y: 314, zoom: 1.1, time: 4400 },
    ],
    durationMs: 4400,
    location: "EXIT CORRIDOR · SENSOR GRID",
    caption: "the only way out. and the floor is listening.",
    titleCard: { text: "CHAPTER 10", sub: "SENSOR SWEEP", atMs: 700, durationMs: 2800 },
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.08, fadeMs: 1800 },
      { atMs: 200, action: "loop-start", sound: "tension-drone", volume: 0.04, fadeMs: 2000 },
      { atMs: 1400, action: "sfx", sound: "keypad-beep", volume: 0.14 },
    ],
  },
  // Shot 2: close — ten plates, one log.
  {
    background: "corridor",
    actors: [{ type: "maya", x: 200, y: 470, animation: "idle" }],
    camera: [
      { x: 260, y: 390, zoom: 1.36, time: 0 },
      { x: 270, y: 382, zoom: 1.5, time: 3600 },
    ],
    durationMs: 3600,
    location: "EXIT CORRIDOR · SENSOR GRID",
    caption: "ten pressure plates. every one reports to ghost.",
    audio: [
      { atMs: 400, action: "sfx", sound: "keypad-beep", volume: 0.16 },
      { atMs: 1200, action: "sfx", sound: "keypad-beep", volume: 0.12 },
      { atMs: 2000, action: "sfx", sound: "keypad-beep", volume: 0.1 },
    ],
  },
  // Shot 3: threat — the sweep team walks the line.
  {
    background: "corridor",
    transition: "glitch",
    actors: [
      {
        type: "guard",
        x: 524,
        y: 330,
        animation: "walk-down",
        path: [{ x: 506, y: 560, duration: 3800 }],
      },
    ],
    camera: [
      { x: 520, y: 382, zoom: 1.05, time: 0 },
      { x: 514, y: 402, zoom: 1.16, time: 3800 },
    ],
    dutch: 0.024,
    durationMs: 3800,
    location: "EXIT CORRIDOR · SWEEP LANE",
    caption: "a sweep team walking the clear lanes. wait for his back.",
    shakes: [
      { atMs: 2800, durationMs: 220, intensity: 1.6 },
      { atMs: 3300, durationMs: 240, intensity: 2.2 },
    ],
    audio: [
      { atMs: 200, action: "sfx", sound: "dread-sting", volume: 0.34 },
      { atMs: 300, action: "footsteps", count: 7, intervalMs: 460, volume: 0.4, variant: "boots" },
    ],
  },
  // Shot 4: tracking — between the plates to the feed alcove.
  {
    background: "corridor",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 470,
        animation: "walk-right",
        path: [{ x: 560, y: 460, duration: 2800 }],
        endAnimation: "hack",
      },
    ],
    camera: [
      { x: 400, y: 330, zoom: 1.08, time: 0 },
      { x: 540, y: 330, zoom: 1.24, time: 3000 },
    ],
    durationMs: 4200,
    advance: "on-action",
    location: "EXIT CORRIDOR · FEED ALCOVE",
    caption: "between the plates. reeves' pages by the junction box.",
    audio: [{ atMs: 100, action: "footsteps", count: 6, intervalMs: 440, volume: 0.22 }],
  },
  // Shot 5: insert — Reeves wants the mirror exact.
  {
    background: "corridor",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 360, zoom: 1.4, time: 0 },
      { x: 570, y: 352, zoom: 1.54, time: 3600 },
    ],
    durationMs: 3600,
    location: "EXIT CORRIDOR · FEED LINES",
    caption: "reeves: a torn mirror shows an empty corridor that isn't.",
    audio: [
      { atMs: 300, action: "sfx", sound: "message-receive", volume: 0.3 },
      { atMs: 1500, action: "sfx", sound: "maya-typing", volume: 0.2 },
    ],
  },
  // Shot 6: on the feed — ten writers, one log.
  {
    background: "corridor",
    transition: "flash",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 356, zoom: 1.46, time: 0 },
      { x: 572, y: 348, zoom: 1.6, time: 3200 },
    ],
    durationMs: 3200,
    location: "EXIT CORRIDOR · FEED LINES",
    caption: "ten writers and one log. it needs a lock.",
    flashes: [{ atMs: 300, durationMs: 480, color: C.termBright, intensity: 0.28 }],
    audio: [{ atMs: 300, action: "sfx", sound: "terminal-beep", volume: 0.3 }],
  },
];

// ── CHAPTER 10 COMPLETE ─────────────────────────────────────────

export const CHAPTER_10_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: the mirror holds.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 360, zoom: 1.36, time: 0 },
      { x: 570, y: 352, zoom: 1.48, time: 3800 },
    ],
    durationMs: 3800,
    location: "EXIT CORRIDOR · FEED LINES",
    caption: "ten for ten. not one write torn.",
    titleCard: { text: "GRID MIRROR STABLE", sub: "10/10 SENSORS · 10000 PULSES", atMs: 900, durationMs: 2400 },
    flashes: [{ atMs: 600, durationMs: 560, color: C.signalBright, intensity: 0.34 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.08, fadeMs: 1000 },
      { atMs: 600, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
    ],
  },
  // Win 2: a timestamp from the future.
  {
    background: "corridor",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 540, y: 350, zoom: 1.42, time: 0 },
      { x: 548, y: 344, zoom: 1.56, time: 3800 },
    ],
    durationMs: 3800,
    location: "EXIT CORRIDOR · FEED LINES",
    caption: "sensor six logged forty minutes from now. sensors don't log the future.",
    glitches: [{ atMs: 1800, durationMs: 200 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "terminal-beep", volume: 0.22 },
      { atMs: 1800, action: "sfx", sound: "dread-sting", volume: 0.34 },
    ],
  },
  // Win 3: Reeves — what clock is GHOST on.
  {
    background: "corridor",
    actors: [{ type: "maya", x: 560, y: 460, animation: "idle" }],
    camera: [
      { x: 560, y: 340, zoom: 1.44, time: 0 },
      { x: 566, y: 334, zoom: 1.54, time: 3400 },
    ],
    durationMs: 3400,
    location: "EXIT CORRIDOR · SENSOR GRID",
    caption: "reeves: then the grid is not on our clock.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "heartbeat-slow", volume: 0.16, fadeMs: 1200 },
      { atMs: 300, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
  // Win 4: two doors east, to the security hub. Chapter card.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 460,
        animation: "walk-right",
        path: [{ x: 520, y: 460, duration: 2600 }],
      },
    ],
    camera: [
      { x: 400, y: 300, zoom: 1.0, time: 0 },
      { x: 560, y: 296, zoom: 1.12, time: 4000 },
    ],
    durationMs: 4000,
    location: "EXIT CORRIDOR · TO THE SECURITY HUB",
    caption: "we do the math ourselves. every timestamp.",
    titleCard: { text: "CHAPTER 10 COMPLETE", sub: "NEXT · COUNTDOWN CLOCK", atMs: 1200, durationMs: 2600 },
    audio: [
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 1200 },
      { atMs: 0, action: "loop-stop", sound: "heartbeat-slow", fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 430, volume: 0.3 },
    ],
  },
];

// ── CHAPTER 10.2 INTRO · EXIT CORRIDOR · SECURITY HUB ───────────

export const CHAPTER_10_2_INTRO_SCENES: SceneDefinition[] = [
  // Shot 1: wide on the hub — a wall of monitors. Title card.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 260, y: 476, animation: "idle" }],
    camera: [
      { x: 480, y: 330, zoom: 0.98, time: 0 },
      { x: 500, y: 324, zoom: 1.1, time: 4400 },
    ],
    durationMs: 4400,
    location: "EXIT CORRIDOR · SECURITY HUB",
    caption: "every clock in the building answers to one.",
    titleCard: { text: "CHAPTER 10.2", sub: "COUNTDOWN CLOCK", atMs: 700, durationMs: 2800 },
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.08, fadeMs: 1800 },
      { atMs: 200, action: "loop-start", sound: "tension-drone", volume: 0.04, fadeMs: 2000 },
      { atMs: 1000, action: "sfx", sound: "countdown-tick", volume: 0.16 },
    ],
  },
  // Shot 2: close — twelve hours, says GHOST.
  {
    background: "server",
    actors: [{ type: "maya", x: 260, y: 476, animation: "idle" }],
    camera: [
      { x: 300, y: 386, zoom: 1.36, time: 0 },
      { x: 310, y: 378, zoom: 1.5, time: 3600 },
    ],
    durationMs: 3600,
    location: "EXIT CORRIDOR · SECURITY HUB",
    caption: "twelve hours from the breach, it says. then the doors seal for good.",
    audio: [
      { atMs: 400, action: "sfx", sound: "countdown-tick", volume: 0.2 },
      { atMs: 1400, action: "sfx", sound: "countdown-tick", volume: 0.2 },
      { atMs: 2400, action: "sfx", sound: "countdown-tick", volume: 0.2 },
    ],
  },
  // Shot 3: threat — the operator on his rounds.
  {
    background: "corridor",
    transition: "glitch",
    actors: [
      {
        type: "guard",
        x: 524,
        y: 330,
        animation: "walk-down",
        path: [{ x: 506, y: 560, duration: 3800 }],
      },
    ],
    camera: [
      { x: 520, y: 382, zoom: 1.05, time: 0 },
      { x: 514, y: 402, zoom: 1.16, time: 3800 },
    ],
    dutch: 0.024,
    durationMs: 3800,
    location: "EXIT CORRIDOR · HUB FLOOR",
    caption: "the hub operator. stay out of his light.",
    shakes: [{ atMs: 3000, durationMs: 240, intensity: 2 }],
    audio: [
      { atMs: 200, action: "sfx", sound: "dread-sting", volume: 0.32 },
      { atMs: 300, action: "footsteps", count: 7, intervalMs: 460, volume: 0.4, variant: "boots" },
    ],
  },
  // Shot 4: tracking — past the monitor banks to the dais.
  {
    background: "server",
    actors: [
      {
        type: "maya",
        x: 240,
        y: 476,
        animation: "walk-right",
        path: [{ x: 560, y: 460, duration: 2400 }],
        endAnimation: "hack",
      },
    ],
    camera: [
      { x: 420, y: 340, zoom: 1.15, time: 0 },
      { x: 540, y: 336, zoom: 1.28, time: 2600 },
    ],
    durationMs: 3800,
    advance: "on-action",
    location: "EXIT CORRIDOR · COUNTDOWN DAIS",
    caption: "reeves' pages under the console. then the master clock.",
    audio: [{ atMs: 100, action: "footsteps", count: 5, intervalMs: 460, volume: 0.24 }],
  },
  // Shot 5: on the master countdown — trust arithmetic.
  {
    background: "server",
    transition: "flash",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 356, zoom: 1.46, time: 0 },
      { x: 572, y: 348, zoom: 1.6, time: 3600 },
    ],
    durationMs: 3600,
    location: "EXIT CORRIDOR · MASTER COUNTDOWN",
    caption: "reeves: trust arithmetic, not displays.",
    flashes: [{ atMs: 300, durationMs: 480, color: C.dangerBright, intensity: 0.24 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "warning-beep", volume: 0.26 },
      { atMs: 1400, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
];

// ── CHAPTER 10.2 COMPLETE ───────────────────────────────────────

export const CHAPTER_10_2_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: the log, in minutes since the breach.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 360, zoom: 1.36, time: 0 },
      { x: 570, y: 352, zoom: 1.48, time: 3800 },
    ],
    durationMs: 3800,
    location: "EXIT CORRIDOR · MASTER COUNTDOWN",
    caption: "shaft accessed, plus forty five. floor two, plus two twenty five.",
    flashes: [{ atMs: 600, durationMs: 560, color: C.termBright, intensity: 0.34 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.08, fadeMs: 1000 },
      { atMs: 600, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
    ],
  },
  // Win 2: three stolen hours.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 540, y: 350, zoom: 1.42, time: 0 },
      { x: 548, y: 344, zoom: 1.58, time: 3800 },
    ],
    durationMs: 3800,
    location: "EXIT CORRIDOR · MASTER COUNTDOWN",
    caption: "three hours between them. that climb took twenty minutes.",
    titleCard: { text: "THREE STOLEN HOURS", atMs: 1400, durationMs: 2200 },
    glitches: [{ atMs: 1200, durationMs: 220 }],
    audio: [{ atMs: 1200, action: "sfx", sound: "dread-sting", volume: 0.36 }],
  },
  // Win 3: Reeves — GHOST is playing with time.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "idle" }],
    camera: [
      { x: 560, y: 340, zoom: 1.44, time: 0 },
      { x: 566, y: 334, zoom: 1.54, time: 3400 },
    ],
    durationMs: 3400,
    location: "EXIT CORRIDOR · SECURITY HUB",
    caption: "reeves: ghost is playing with time. the twelve hours might not be real.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "heartbeat-slow", volume: 0.16, fadeMs: 1200 },
      { atMs: 300, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
  // Win 4: to the uplink closet. Chapter card.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 460,
        animation: "walk-right",
        path: [{ x: 520, y: 460, duration: 2600 }],
      },
    ],
    camera: [
      { x: 400, y: 300, zoom: 1.0, time: 0 },
      { x: 560, y: 296, zoom: 1.12, time: 4000 },
    ],
    durationMs: 4000,
    location: "EXIT CORRIDOR · TO UPLINK CLOSET 2",
    caption: "we stop waiting for his deadline.",
    titleCard: { text: "CHAPTER 10.2 COMPLETE", sub: "NEXT · CONTACT RETRIEVAL", atMs: 1200, durationMs: 2600 },
    audio: [
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 1200 },
      { atMs: 0, action: "loop-stop", sound: "heartbeat-slow", fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 430, volume: 0.3 },
    ],
  },
];

// ── CHAPTER 11 INTRO · EXIT CORRIDOR · UPLINK CLOSET 2 ──────────

export const CHAPTER_11_INTRO_SCENES: SceneDefinition[] = [
  // Shot 1: the corridor outside the closet. Title card.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [{ type: "maya", x: 200, y: 470, animation: "idle" }],
    camera: [
      { x: 480, y: 320, zoom: 0.98, time: 0 },
      { x: 500, y: 314, zoom: 1.1, time: 4400 },
    ],
    durationMs: 4400,
    location: "EXIT CORRIDOR · UPLINK CLOSET 2",
    caption: "the only line to the safe house runs through that closet.",
    titleCard: { text: "CHAPTER 11", sub: "CONTACT RETRIEVAL", atMs: 700, durationMs: 2800 },
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.07, fadeMs: 1800 },
      { atMs: 200, action: "loop-start", sound: "dark-drone-1", volume: 0.05, fadeMs: 2000 },
    ],
  },
  // Shot 2: threat — the audit sweep comes down the corridor.
  {
    background: "corridor",
    transition: "glitch",
    actors: [
      {
        type: "guard",
        x: 524,
        y: 330,
        animation: "walk-down",
        path: [{ x: 506, y: 560, duration: 3800 }],
      },
    ],
    camera: [
      { x: 520, y: 382, zoom: 1.05, time: 0 },
      { x: 514, y: 402, zoom: 1.16, time: 3800 },
    ],
    dutch: 0.024,
    durationMs: 3800,
    location: "EXIT CORRIDOR · AUDIT SWEEP",
    caption: "an audit sweep. he checks every door.",
    shakes: [{ atMs: 3000, durationMs: 240, intensity: 2 }],
    audio: [
      { atMs: 200, action: "sfx", sound: "warning-beep", volume: 0.28 },
      { atMs: 300, action: "footsteps", count: 7, intervalMs: 460, volume: 0.4, variant: "boots" },
    ],
  },
  // Shot 3: in the dark between the racks — hold still.
  {
    background: "server",
    actors: [{ type: "maya", x: 300, y: 470, animation: "idle" }],
    camera: [
      { x: 320, y: 380, zoom: 1.4, time: 0 },
      { x: 326, y: 372, zoom: 1.56, time: 4000 },
    ],
    durationMs: 4000,
    location: "UPLINK CLOSET 2 · BETWEEN THE RACKS",
    caption: "boots at the door. don't breathe.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "heartbeat-fast", volume: 0.18, fadeMs: 600 },
      { atMs: 300, action: "footsteps", count: 4, intervalMs: 520, volume: 0.2, variant: "boots" },
      { atMs: 3200, action: "loop-stop", sound: "heartbeat-fast", fadeMs: 800 },
    ],
  },
  // Shot 4: tracking — the pages, then the uplink console.
  {
    background: "server",
    actors: [
      {
        type: "maya",
        x: 300,
        y: 470,
        animation: "walk-right",
        path: [{ x: 560, y: 460, duration: 2200 }],
        endAnimation: "hack",
      },
    ],
    camera: [
      { x: 420, y: 340, zoom: 1.15, time: 0 },
      { x: 540, y: 336, zoom: 1.28, time: 2400 },
    ],
    durationMs: 3600,
    advance: "on-action",
    location: "UPLINK CLOSET 2 · CONSOLE",
    caption: "reeves' pages behind the patch panel. then the uplink.",
    audio: [{ atMs: 100, action: "footsteps", count: 4, intervalMs: 480, volume: 0.2 }],
  },
  // Shot 5: on the uplink — someone else is on this network.
  {
    background: "server",
    transition: "flash",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 356, zoom: 1.46, time: 0 },
      { x: 572, y: 348, zoom: 1.6, time: 3600 },
    ],
    durationMs: 3600,
    location: "UPLINK CLOSET 2 · CONSOLE",
    caption: "reeves: check every field. someone else is on this network.",
    flashes: [{ atMs: 300, durationMs: 480, color: C.termBright, intensity: 0.26 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "terminal-beep", volume: 0.28 },
      { atMs: 1200, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
];

// ── CHAPTER 11 COMPLETE ─────────────────────────────────────────

export const CHAPTER_11_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: rejected — the primary was rewritten.
  {
    background: "server",
    transition: "dissolve",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 360, zoom: 1.36, time: 0 },
      { x: 570, y: 352, zoom: 1.5, time: 3800 },
    ],
    durationMs: 3800,
    location: "UPLINK CLOSET 2 · CONSOLE",
    caption: "ferryman's primary was pier 9. someone rewrote it in flight.",
    titleCard: { text: "THE ADDRESS WAS REWRITTEN", sub: "REJECT · DISTRICT 4", atMs: 900, durationMs: 2400 },
    flashes: [{ atMs: 500, durationMs: 520, color: C.dangerBright, intensity: 0.3 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "facility-hum", volume: 0.07, fadeMs: 1000 },
      { atMs: 500, action: "sfx", sound: "warning-beep", volume: 0.36 },
    ],
  },
  // Win 2: Vasik on the wire.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 540, y: 350, zoom: 1.44, time: 0 },
      { x: 548, y: 344, zoom: 1.6, time: 3800 },
    ],
    durationMs: 3800,
    location: "UPLINK CLOSET 2 · CONSOLE",
    caption: "vasik: you'd have liked district 4. very few exits.",
    glitches: [{ atMs: 400, durationMs: 240 }],
    dutch: 0.02,
    audio: [
      { atMs: 400, action: "sfx", sound: "dread-sting", volume: 0.36 },
      { atMs: 600, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
  // Win 3: the backup.
  {
    background: "server",
    actors: [{ type: "maya", x: 560, y: 460, animation: "idle" }],
    camera: [
      { x: 560, y: 340, zoom: 1.44, time: 0 },
      { x: 566, y: 334, zoom: 1.54, time: 3400 },
    ],
    durationMs: 3400,
    location: "UPLINK CLOSET 2",
    caption: "we use the backup. rell foundry. tell no one on this channel.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "heartbeat-slow", volume: 0.16, fadeMs: 1200 },
      { atMs: 1800, action: "sfx", sound: "message-receive", volume: 0.24 },
    ],
  },
  // Win 4: back to the exit corridor. Chapter card.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 460,
        animation: "walk-right",
        path: [{ x: 520, y: 460, duration: 2600 }],
      },
    ],
    camera: [
      { x: 400, y: 300, zoom: 1.0, time: 0 },
      { x: 560, y: 296, zoom: 1.12, time: 4000 },
    ],
    durationMs: 4000,
    location: "EXIT CORRIDOR",
    caption: "reeves: then we stop trusting this network. completely.",
    titleCard: { text: "CHAPTER 11 COMPLETE", sub: "NEXT · VASIK · TERMINAL 2", atMs: 1200, durationMs: 2600 },
    audio: [
      { atMs: 0, action: "loop-stop", sound: "facility-hum", fadeMs: 1200 },
      { atMs: 0, action: "loop-stop", sound: "heartbeat-slow", fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 100, action: "footsteps", count: 6, intervalMs: 430, volume: 0.3 },
    ],
  },
];

// ── BOSS 4 INTRO · EXIT CORRIDOR · TERMINAL 2 ───────────────────
// Every screen goes black; Vasik opens a direct channel. Never seen.

export const BOSS_04_INTRO_SCENES: SceneDefinition[] = [
  // Shot 1: the corridor — and every screen dies at once. Title card.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [{ type: "maya", x: 200, y: 470, animation: "idle" }],
    camera: [
      { x: 480, y: 320, zoom: 0.98, time: 0 },
      { x: 500, y: 314, zoom: 1.1, time: 4600 },
    ],
    durationMs: 4600,
    location: "EXIT CORRIDOR · TERMINAL 2",
    caption: "every screen in the corridor just went black.",
    titleCard: { text: "BOSS", sub: "VASIK · TERMINAL 2", atMs: 1200, durationMs: 3000 },
    flashes: [{ atMs: 500, durationMs: 300, color: C.dangerBright, intensity: 0.4 }],
    shakes: [{ atMs: 500, durationMs: 280, intensity: 2.4 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "tension-drone", volume: 0.06, fadeMs: 1600 },
      { atMs: 500, action: "sfx", sound: "power-down", volume: 0.4 },
      { atMs: 900, action: "loop-start", sound: "dark-drone-2", volume: 0.08, fadeMs: 1800 },
    ],
  },
  // Shot 2: five sealed doors down the route.
  {
    background: "corridor",
    actors: [],
    camera: [
      { x: 520, y: 300, zoom: 1.2, time: 0 },
      { x: 520, y: 290, zoom: 1.42, time: 3800 },
    ],
    durationMs: 3800,
    location: "EXIT CORRIDOR · THE ROUTE",
    caption: "five doors between us and the city. all of them sealed.",
    audio: [
      { atMs: 300, action: "sfx", sound: "alert-beep", volume: 0.22 },
      { atMs: 2200, action: "sfx", sound: "knock-heavy", volume: 0.2 },
    ],
  },
  // Shot 3: tracking — the pages under Terminal 2.
  {
    background: "corridor",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 470,
        animation: "walk-right",
        path: [{ x: 560, y: 460, duration: 2600 }],
        endAnimation: "hack",
      },
    ],
    camera: [
      { x: 400, y: 330, zoom: 1.08, time: 0 },
      { x: 540, y: 330, zoom: 1.24, time: 2800 },
    ],
    durationMs: 4000,
    advance: "on-action",
    location: "EXIT CORRIDOR · TERMINAL 2",
    caption: "reeves' pages taped under the terminal. one screen still lit.",
    audio: [{ atMs: 100, action: "footsteps", count: 6, intervalMs: 440, volume: 0.22 }],
  },
  // Shot 4: the channel opens — Vasik.
  {
    background: "corridor",
    transition: "glitch",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 356, zoom: 1.46, time: 0 },
      { x: 572, y: 348, zoom: 1.62, time: 4200 },
    ],
    dutch: 0.024,
    durationMs: 4200,
    location: "EXIT CORRIDOR · VASIK'S CHANNEL",
    caption: "vasik: we haven't been properly introduced, ms. chen.",
    glitches: [{ atMs: 200, durationMs: 220 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "keypress-1", volume: 0.3 },
      { atMs: 600, action: "sfx", sound: "keypress-2", volume: 0.3 },
      { atMs: 900, action: "sfx", sound: "keypress-3", volume: 0.3 },
      { atMs: 1200, action: "sfx", sound: "dread-sting", volume: 0.34 },
    ],
  },
  // Shot 5: four improvements.
  {
    background: "corridor",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 572, y: 350, zoom: 1.6, time: 0 },
      { x: 580, y: 342, zoom: 1.76, time: 3800 },
    ],
    durationMs: 3800,
    location: "EXIT CORRIDOR · VASIK'S CHANNEL",
    caption: "vasik: your route compiler. improved. four improvements.",
    flashes: [{ atMs: 2400, durationMs: 420, color: C.dangerBright, intensity: 0.26 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "heartbeat-slow", volume: 0.16, fadeMs: 1200 },
      { atMs: 400, action: "sfx", sound: "message-receive", volume: 0.32 },
      { atMs: 2400, action: "sfx", sound: "warning-beep", volume: 0.26 },
    ],
  },
];

// ── BOSS 4 COMPLETE ─────────────────────────────────────────────

export const BOSS_04_COMPLETE_SCENES: SceneDefinition[] = [
  // Win 1: route compiled — then four seconds of nothing.
  {
    background: "corridor",
    transition: "dissolve",
    actors: [{ type: "maya", x: 560, y: 460, animation: "hack" }],
    camera: [
      { x: 560, y: 356, zoom: 1.4, time: 0 },
      { x: 570, y: 348, zoom: 1.5, time: 4000 },
    ],
    durationMs: 4000,
    location: "EXIT CORRIDOR · TERMINAL 2",
    caption: "route compiled. every hop.",
    titleCard: { text: "ROUTE COMPILED", sub: "VASIK · TERMINAL 2", atMs: 700, durationMs: 2600 },
    flashes: [{ atMs: 400, durationMs: 560, color: C.signalBright, intensity: 0.36 }],
    audio: [
      { atMs: 0, action: "loop-start", sound: "dark-drone-2", volume: 0.07, fadeMs: 1200 },
      { atMs: 400, action: "sfx", sound: "handshake-confirm", volume: 0.5 },
    ],
  },
  // Win 2: Vasik — not luck, then. Eleven checkpoints.
  {
    background: "corridor",
    actors: [{ type: "maya", x: 560, y: 460, animation: "idle" }],
    camera: [
      { x: 540, y: 350, zoom: 1.44, time: 0 },
      { x: 548, y: 344, zoom: 1.6, time: 4200 },
    ],
    durationMs: 4200,
    location: "EXIT CORRIDOR · VASIK'S CHANNEL",
    caption: "vasik: not luck, then. the grid outside is mine too. eleven checkpoints.",
    glitches: [{ atMs: 300, durationMs: 200 }],
    audio: [
      { atMs: 300, action: "sfx", sound: "keypress-1", volume: 0.28 },
      { atMs: 600, action: "sfx", sound: "message-receive", volume: 0.3 },
    ],
  },
  // Win 3: bring the same hands.
  {
    background: "corridor",
    actors: [{ type: "maya", x: 560, y: 460, animation: "idle" }],
    camera: [
      { x: 560, y: 340, zoom: 1.5, time: 0 },
      { x: 566, y: 334, zoom: 1.62, time: 3600 },
    ],
    durationMs: 3600,
    location: "EXIT CORRIDOR · VASIK'S CHANNEL",
    caption: "vasik: bring the same hands. i'll bring a keyboard.",
    audio: [
      { atMs: 0, action: "loop-start", sound: "heartbeat-slow", volume: 0.16, fadeMs: 1200 },
      { atMs: 500, action: "sfx", sound: "dread-sting", volume: 0.32 },
    ],
  },
  // Win 4: the doors unbolt in sequence; out toward the city. Act card.
  {
    background: "corridor",
    transition: "flash",
    actors: [
      {
        type: "maya",
        x: 120,
        y: 460,
        animation: "walk-right",
        path: [{ x: 520, y: 460, duration: 2800 }],
      },
    ],
    camera: [
      { x: 400, y: 300, zoom: 1.0, time: 0 },
      { x: 560, y: 296, zoom: 1.14, time: 4400 },
    ],
    durationMs: 4400,
    location: "EXIT CORRIDOR · ALL SEGMENTS GREEN",
    caption: "he's not defending anymore. he's challenging.",
    titleCard: { text: "ACT IV COMPLETE", sub: "NEXT · SCOUT NETWORK", atMs: 1600, durationMs: 2600 },
    shakes: [
      { atMs: 200, durationMs: 180, intensity: 1.4 },
      { atMs: 700, durationMs: 180, intensity: 1.4 },
      { atMs: 1200, durationMs: 180, intensity: 1.4 },
    ],
    audio: [
      { atMs: 0, action: "loop-stop", sound: "dark-drone-2", fadeMs: 1500 },
      { atMs: 0, action: "loop-stop", sound: "heartbeat-slow", fadeMs: 1500 },
      { atMs: 0, action: "loop-start", sound: "corridor-ambient", volume: 0.1, fadeMs: 800 },
      { atMs: 200, action: "sfx", sound: "door-slide", volume: 0.3 },
      { atMs: 700, action: "sfx", sound: "door-slide", volume: 0.26 },
      { atMs: 1200, action: "sfx", sound: "door-slide", volume: 0.22 },
      { atMs: 1700, action: "sfx", sound: "door-slide", volume: 0.18 },
      { atMs: 2200, action: "sfx", sound: "door-slide", volume: 0.14 },
      { atMs: 300, action: "footsteps", count: 7, intervalMs: 430, volume: 0.3 },
    ],
  },
];

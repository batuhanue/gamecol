// Ludex interface sounds. Each cue is the material of the surface it
// answers: the optical dock rings like glass, content and sheets answer
// like a game case, switches latch, awards ring like the crystal cup.
// Synthesized on demand from struck modes and shaped noise, tuned to an
// open set of fourths (D, E, G, A, C) instead of chime chords. Durations
// share the motion tokens; nothing plays before a gesture and every
// action works in silence.
import { timing } from "./motion";

export type Cue =
  | "move"
  | "tick"
  | "select"
  | "navigate"
  | "open"
  | "close"
  | "toggleOn"
  | "toggleOff"
  | "confirm"
  | "error"
  | "trophy";

// A resonant partial or a pitched body. `to` glides the pitch (a drop
// gives weight), `pan` offsets it inside the cue for doublet shimmer.
export type Tone = {
  freq: number;
  to?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
  pan?: number;
};
// Shaped noise: contact clicks, latches, breath and felt.
export type Grain = {
  filter: BiquadFilterType;
  freq: number;
  to?: number;
  q?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
};
export type Recipe = {
  // A stronger cue in the same moment replaces a weaker one.
  priority: number;
  tones: Tone[];
  grains: Grain[];
  // Loudness balance: frequent cues sit lowest, rare moments highest.
  level: number;
  // Share of the cue sent to the short room.
  space: number;
  // Random spread so repeated grains never sound identical.
  jitter?: number;
};

const s = (ms: number) => ms / 1000;
const pitch = { D5: 587.33, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.66 };
const E6 = 1318.51,
  A6 = 1760,
  D7 = 2349.32;
// Free bar modes (glass and wood bars) and measured wine glass modes.
const bar = [1, 2.756, 5.404];
// The fourth glass mode lies above the soft top and is left out.
const glass = [1, 2.32, 4.25];

function strike(
  freq: number,
  ratios: number[],
  gains: number[],
  decays: number[],
  at = 0,
  attack = 0.001,
): Tone[] {
  return ratios.map((r, i) => ({
    freq: freq * r,
    at,
    attack,
    decay: decays[i],
    gain: gains[i],
  }));
}
// Real glass splits its fundamental into two close modes that beat
// slowly; the pair is spread across the stereo field.
function crystal(freq: number, at: number, level: number, beat: number) {
  const body = strike(
    freq,
    glass.slice(1),
    [0.04, 0.018].map((g) => g * level),
    [0.35, 0.16],
    at,
  );
  return [
    { freq, at, attack: 0.001, decay: 0.9, gain: 0.07 * level, pan: -0.35 },
    {
      freq: freq + beat,
      at,
      attack: 0.001,
      decay: 0.85,
      gain: 0.07 * level,
      pan: 0.35,
    },
    ...body,
  ];
}
const click = (
  freq: number,
  gain: number,
  at = 0,
  decay = 0.006,
  q = 1.6,
): Grain => ({ filter: "bandpass", freq, q, at, attack: 0.0006, decay, gain });

// Open fourths for the dock: every main section has its own pitch.
export const sectionRatios = [1, 9 / 8, 4 / 3, 3 / 2, 16 / 9];
export function sectionPitch(index: number) {
  return sectionRatios[Math.max(0, index) % sectionRatios.length];
}

export const cues: Record<Cue, Recipe> = {
  // A fingertip skimming glass.
  move: {
    priority: 0,
    level: 1.8,
    space: 0.04,
    jitter: 0.05,
    grains: [click(3400, 0.2, 0, 0.012, 3)],
    tones: [{ freq: D7, attack: 0.001, decay: 0.02, gain: 0.03 }],
  },
  // A dial detent; the slider value sets the pitch.
  tick: {
    priority: 0,
    level: 1.4,
    space: 0.02,
    jitter: 0.02,
    grains: [
      {
        filter: "highpass",
        freq: 2400,
        q: 0.7,
        attack: 0.0005,
        decay: 0.005,
        gain: 0.16,
      },
    ],
    tones: [{ freq: 1400, attack: 0.001, decay: 0.012, gain: 0.05 }],
  },
  // A muted press on a game case: contact, inharmonic shell, small body.
  select: {
    priority: 1,
    level: 1,
    space: 0.06,
    jitter: 0.015,
    grains: [click(1900, 0.28, 0, 0.01, 1.4)],
    tones: [
      ...strike(410, [1, 1.59, 2.82], [0.12, 0.07, 0.04], [0.05, 0.032, 0.018]),
      { freq: 170, to: 120, attack: 0.002, decay: 0.035, gain: 0.08 },
    ],
  },
  // The glass dock: a short slide, then a struck glass bar.
  navigate: {
    priority: 1,
    level: 1.2,
    space: 0.14,
    grains: [
      {
        filter: "bandpass",
        freq: 1800,
        to: 3600,
        q: 1.2,
        attack: 0.02,
        decay: 0.05,
        gain: 0.06,
      },
      click(4200, 0.08, 0.025, 0.004, 2),
    ],
    tones: strike(
      pitch.D6,
      bar,
      [0.11, 0.03, 0.012],
      [s(timing.micro) - 0.025, 0.045, 0.015],
      0.025,
    ),
  },
  // A case lid lifts: latch, knock, then air.
  open: {
    priority: 2,
    level: 1.6,
    space: 0.2,
    grains: [
      click(2300, 0.22, 0, 0.007),
      click(1500, 0.16, 0.011, 0.01),
      {
        filter: "bandpass",
        freq: 500,
        to: 2400,
        q: 0.8,
        at: 0.02,
        attack: 0.08,
        decay: s(timing.sheet) * 0.6,
        gain: 0.045,
      },
    ],
    tones: strike(220, [1, bar[1]], [0.09, 0.03], [0.08, 0.03], 0.011),
  },
  // The lid settles: air falls and lands on a soft shut.
  close: {
    priority: 2,
    level: 1.25,
    space: 0.12,
    grains: [
      {
        filter: "bandpass",
        freq: 2000,
        to: 500,
        q: 0.8,
        attack: 0.03,
        decay: 0.13,
        gain: 0.04,
      },
      click(1200, 0.18, 0.12, 0.012, 1.3),
    ],
    tones: [
      { freq: 150, to: 95, at: 0.12, attack: 0.002, decay: 0.06, gain: 0.12 },
    ],
  },
  // A latch: brighter and higher when it opens.
  toggleOn: {
    priority: 1,
    level: 1.8,
    space: 0.08,
    grains: [click(2400, 0.2, 0, 0.006, 2), click(3600, 0.17, 0.022, 0.006, 2)],
    tones: [{ freq: A6, at: 0.022, attack: 0.001, decay: 0.05, gain: 0.05 }],
  },
  toggleOff: {
    priority: 1,
    level: 1.8,
    space: 0.08,
    grains: [
      click(2200, 0.18, 0, 0.006, 2),
      click(1300, 0.16, 0.022, 0.009, 2),
    ],
    tones: [
      { freq: pitch.A5, at: 0.022, attack: 0.001, decay: 0.04, gain: 0.045 },
    ],
  },
  // A disc seats with a click, then an open fourth blooms softly.
  confirm: {
    priority: 3,
    level: 1,
    space: 0.22,
    grains: [click(2600, 0.2, 0, 0.008, 1.5), click(1700, 0.12, 0.012, 0.006)],
    tones: [
      { freq: pitch.D5, at: 0.03, attack: 0.03, decay: 0.3, gain: 0.08 },
      { freq: pitch.G5, at: 0.03, attack: 0.04, decay: 0.28, gain: 0.07 },
      { freq: pitch.C6, at: 0.03, attack: 0.04, decay: 0.18, gain: 0.03 },
      { freq: D7, at: 0.03, attack: 0.001, decay: 0.06, gain: 0.02 },
    ],
  },
  // Two knocks on felt: a clear no without an alarm.
  error: {
    priority: 3,
    level: 1.2,
    space: 0.08,
    grains: [
      {
        filter: "lowpass",
        freq: 700,
        q: 0.7,
        attack: 0.001,
        decay: 0.03,
        gain: 0.3,
      },
      {
        filter: "lowpass",
        freq: 560,
        q: 0.7,
        at: 0.1,
        attack: 0.001,
        decay: 0.035,
        gain: 0.26,
      },
    ],
    tones: [
      { freq: 150, to: 110, attack: 0.002, decay: 0.05, gain: 0.14 },
      { freq: 480, attack: 0.001, decay: 0.03, gain: 0.06 },
      { freq: 130, to: 95, at: 0.1, attack: 0.002, decay: 0.06, gain: 0.12 },
      { freq: 400, at: 0.1, attack: 0.001, decay: 0.03, gain: 0.05 },
    ],
  },
  // Two crystal cups touch a fourth apart and ring.
  trophy: {
    priority: 4,
    level: 1,
    space: 0.32,
    grains: [
      {
        filter: "highpass",
        freq: 5000,
        q: 0.7,
        attack: 0.0005,
        decay: 0.003,
        gain: 0.1,
      },
      {
        filter: "highpass",
        freq: 5000,
        q: 0.7,
        at: 0.12,
        attack: 0.0005,
        decay: 0.003,
        gain: 0.09,
      },
      {
        filter: "highpass",
        freq: 6000,
        q: 0.7,
        at: 0.15,
        attack: 0.2,
        decay: 0.5,
        gain: 0.01,
      },
    ],
    tones: [...crystal(E6, 0, 1, 2.2), ...crystal(A6, 0.12, 0.85, 2.8)],
  },
};

export function cueLength(cue: Cue) {
  const r = cues[cue];
  return Math.max(
    ...[...r.tones, ...r.grains].map(
      (t) => (t.at ?? 0) + (t.attack ?? 0.001) + t.decay,
    ),
  );
}

export type SoundPreference = { enabled: boolean; volume: number };
export const defaultSound: SoundPreference = { enabled: true, volume: 0.5 };
export const soundKey = "ludex.sound.v1";
export const volumeRange = { min: 0.1, max: 1, step: 0.05 } as const;

export function readSoundPreference(raw: string | null): SoundPreference {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (
      v &&
      typeof v.enabled === "boolean" &&
      typeof v.volume === "number" &&
      Number.isFinite(v.volume)
    )
      return {
        enabled: v.enabled,
        volume: Math.min(volumeRange.max, Math.max(volumeRange.min, v.volume)),
      };
  } catch {}
  return defaultSound;
}

// Perceptual curve: the middle of the slider stays quiet.
export function level(p: SoundPreference) {
  return p.enabled ? 0.7 * p.volume * p.volume : 0;
}

export type Activation = {
  tag: string;
  type?: string | null;
  role?: string | null;
  checked?: boolean;
  ariaChecked?: string | null;
  ariaCurrent?: string | null;
  inNav?: boolean;
};

// Maps an activated control to its cue. Text entry, labels and native
// pickers stay silent; their own change events decide.
export function cueForActivation(a: Activation): Cue | null {
  if (a.tag === "input") {
    if (a.type === "checkbox") return a.checked ? "toggleOn" : "toggleOff";
    if (["radio", "button", "submit", "reset"].includes(a.type ?? ""))
      return "select";
    return null;
  }
  if (["select", "textarea", "label", "option"].includes(a.tag)) return null;
  // Read before the click is handled: the switch is about to flip.
  if (a.role === "switch")
    return a.ariaChecked === "true" ? "toggleOff" : "toggleOn";
  if (a.inNav) return a.ariaCurrent === "page" ? "select" : "navigate";
  return "select";
}

export type Last = { priority: number; at: number };
// After a stronger cue, weaker ones wait one micro interaction.
export const guard = timing.micro;
// Focus and slider ticks never repeat faster than this.
export const repeat = 45;

export function admit(cue: Cue, now: number, last: Last) {
  const p = cues[cue].priority,
    since = now - last.at;
  if (p < last.priority && since < guard) return false;
  if (p === 0 && since < repeat) return false;
  return true;
}

// One event can request several cues (a press that opens a sheet). The
// strongest wins; among equals the latest, so a new sheet beats the old one.
export function strongest<T extends { cue: Cue }>(batch: T[]) {
  let best: T | undefined;
  for (const r of batch)
    if (!best || cues[r.cue].priority >= cues[best.cue].priority) best = r;
  return best;
}

type Options = { pan?: number; pitch?: number };
export type CueGraph = {
  ctx: BaseAudioContext;
  bus: GainNode;
  send: GainNode;
  noise: AudioBuffer;
};

function noiseBuffer(ctx: BaseAudioContext, seconds: number, channels: number) {
  const length = Math.floor(ctx.sampleRate * seconds),
    buffer = ctx.createBuffer(channels, length, ctx.sampleRate);
  let seed = 20261215;
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
  }
  return buffer;
}

export function createCueGraph(
  ctx: BaseAudioContext,
  destination: AudioNode,
): CueGraph {
  const bus = ctx.createGain(),
    soften = ctx.createBiquadFilter(),
    limit = ctx.createDynamicsCompressor(),
    send = ctx.createGain(),
    room = ctx.createConvolver(),
    roomTone = ctx.createBiquadFilter(),
    roomLevel = ctx.createGain();
  bus.gain.value = 0;
  soften.type = "lowpass";
  soften.frequency.value = 8000;
  soften.Q.value = 0.5;
  limit.threshold.value = -18;
  limit.knee.value = 12;
  limit.ratio.value = 4;
  limit.attack.value = 0.003;
  limit.release.value = 0.12;
  // A short, dark room gives the cues air without a tail.
  const ir = noiseBuffer(ctx, 0.7, 2);
  for (let c = 0; c < 2; c++) {
    const data = ir.getChannelData(c);
    for (let i = 0; i < data.length; i++)
      data[i] *= Math.pow(1 - i / data.length, 3.2) * 0.5;
  }
  room.buffer = ir;
  roomTone.type = "lowpass";
  roomTone.frequency.value = 3200;
  roomLevel.gain.value = 0.5;
  send.connect(room).connect(roomTone).connect(roomLevel).connect(bus);
  bus.connect(soften).connect(limit).connect(destination);
  return { ctx, bus, send, noise: noiseBuffer(ctx, 2, 1) };
}

export function scheduleCue(
  graph: CueGraph,
  cue: Cue,
  { pan = 0, pitch = 1 }: Options = {},
  when = graph.ctx.currentTime + 0.005,
) {
  const { ctx } = graph,
    recipe = cues[cue],
    out = ctx.createGain(),
    roomSend = ctx.createGain(),
    canPan = typeof ctx.createStereoPanner === "function",
    vary = () =>
      recipe.jitter ? 1 + (Math.random() * 2 - 1) * recipe.jitter : 1;
  let tail: AudioScheduledSourceNode | null = null,
    end = 0;
  const track = (node: AudioScheduledSourceNode, stop: number) => {
    if (stop > end) {
      end = stop;
      tail = node;
    }
  };
  const place = (node: AudioNode, offset = 0) => {
    if (!canPan || !offset) return node.connect(out);
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, offset));
    return node.connect(p).connect(out);
  };
  const envelope = (
    amp: GainNode,
    start: number,
    attack: number,
    decay: number,
    gain: number,
  ) => {
    // Silent and settled before the start, not at the node defaults.
    amp.gain.value = 0;
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + attack);
    amp.gain.setTargetAtTime(0, start + attack, decay / 6);
  };
  if (canPan) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    out.connect(panner).connect(graph.bus);
  } else out.connect(graph.bus);
  out.gain.value = recipe.level;
  roomSend.gain.value = recipe.space;
  out.connect(roomSend).connect(graph.send);
  const spread = vary();
  for (const tone of recipe.tones) {
    const start = when + (tone.at ?? 0),
      attack = tone.attack ?? 0.001,
      stop = start + attack + tone.decay + 0.03,
      osc = ctx.createOscillator(),
      amp = ctx.createGain(),
      f = tone.freq * pitch * spread;
    osc.frequency.value = f;
    osc.frequency.setValueAtTime(f, start);
    if (tone.to)
      osc.frequency.exponentialRampToValueAtTime(
        tone.to * pitch * spread,
        start + attack + tone.decay * 0.7,
      );
    envelope(amp, start, attack, tone.decay, tone.gain);
    place(osc.connect(amp), tone.pan);
    osc.start(start);
    osc.stop(stop);
    track(osc, stop);
  }
  for (const grain of recipe.grains) {
    const start = when + (grain.at ?? 0),
      attack = grain.attack ?? 0.001,
      stop = start + attack + grain.decay + 0.03,
      src = ctx.createBufferSource(),
      shape = ctx.createBiquadFilter(),
      amp = ctx.createGain(),
      f = grain.freq * pitch * vary();
    src.buffer = graph.noise;
    shape.type = grain.filter;
    shape.Q.value = grain.q ?? 1;
    shape.frequency.value = f;
    shape.frequency.setValueAtTime(f, start);
    if (grain.to)
      shape.frequency.exponentialRampToValueAtTime(
        grain.to * pitch,
        start + attack + grain.decay,
      );
    envelope(amp, start, attack, grain.decay, grain.gain);
    src.connect(shape).connect(amp).connect(out);
    src.start(start, Math.random() * 0.5);
    src.stop(stop);
    track(src, stop);
  }
  const last = tail as AudioScheduledSourceNode | null;
  if (last) last.onended = () => out.disconnect();
}

// Browser engine: one lazily created context, created and resumed only
// inside a user gesture and suspended while sound is off.
let graph: (CueGraph & { ctx: AudioContext }) | null = null,
  prefs: SoundPreference = { ...defaultSound, enabled: false },
  batch: (Options & { cue: Cue })[] = [],
  pending = false,
  last: Last = { priority: -1, at: -Infinity };

export function configureUiSound(next: SoundPreference) {
  prefs = next;
  if (!graph) return;
  graph.bus.gain.setTargetAtTime(level(next), graph.ctx.currentTime, 0.015);
  if (!next.enabled && graph.ctx.state === "running")
    graph.ctx.suspend().catch(() => {});
}

export function unlockUiSound() {
  if (!prefs.enabled || typeof window === "undefined") return;
  const Context =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Context) return;
  if (!graph) {
    try {
      const ctx = new Context({ latencyHint: "interactive" });
      graph = { ...createCueGraph(ctx, ctx.destination), ctx };
      graph.bus.gain.value = level(prefs);
    } catch {
      return;
    }
  }
  if (graph.ctx.state !== "running") graph.ctx.resume().catch(() => {});
}

export function playUiSound(cue: Cue, options: Options = {}) {
  if (typeof window === "undefined") return;
  batch.push({ ...options, cue });
  if (pending) return;
  pending = true;
  setTimeout(flush, 0);
}

function flush() {
  pending = false;
  const chosen = strongest(batch);
  batch = [];
  if (!chosen || !prefs.enabled || !graph || document.hidden) return;
  const state = graph.ctx.state as AudioContextState | "interrupted";
  if (state === "closed" || state === "interrupted") return;
  // A suspended context only accepts cues while a gesture can resume it,
  // so nothing piles up and bursts later.
  if (state === "suspended" && navigator.userActivation?.isActive === false)
    return;
  const now = performance.now();
  if (!admit(chosen.cue, now, last)) return;
  last = { priority: cues[chosen.cue].priority, at: now };
  scheduleCue(graph, chosen.cue, chosen);
}

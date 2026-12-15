// Ludex interface sounds. Short synthesized cues share the rhythm of the
// motion tokens: no audio files, no network, nothing plays before a gesture.
// Sound only supplements visible feedback; every action works in silence.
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

type Tone = {
  freq: number;
  to?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
  type?: OscillatorType;
};
type Air = {
  from: number;
  to: number;
  at?: number;
  decay: number;
  gain: number;
};
export type Recipe = {
  // A stronger cue in the same moment replaces a weaker one.
  priority: number;
  tones: Tone[];
  air?: Air;
  // Share of the cue sent to the short room.
  space: number;
  // Random pitch spread so repeated ticks do not sound mechanical.
  jitter?: number;
};

const s = (ms: number) => ms / 1000;
const note = {
  C5: 523.25,
  E5: 659.25,
  G5: 783.99,
  B5: 987.77,
  C6: 1046.5,
  D6: 1174.66,
  G6: 1567.98,
};

export const cues: Record<Cue, Recipe> = {
  move: {
    priority: 0,
    space: 0.06,
    jitter: 0.012,
    tones: [
      { freq: 1760, attack: 0.002, decay: 0.032, gain: 0.16 },
      { freq: 3520, attack: 0.001, decay: 0.012, gain: 0.035 },
    ],
  },
  tick: {
    priority: 0,
    space: 0.03,
    tones: [{ freq: 1320, attack: 0.001, decay: 0.022, gain: 0.12 }],
  },
  select: {
    priority: 1,
    space: 0.08,
    tones: [
      { freq: 760, to: 600, attack: 0.003, decay: s(timing.press), gain: 0.2 },
      { freq: 1520, attack: 0.002, decay: 0.026, gain: 0.035 },
    ],
  },
  navigate: {
    priority: 1,
    space: 0.14,
    tones: [
      { freq: 988, attack: 0.003, decay: 0.06, gain: 0.24, type: "triangle" },
      {
        freq: 1480,
        at: 0.035,
        attack: 0.004,
        decay: s(timing.micro) - 0.035,
        gain: 0.2,
      },
    ],
  },
  open: {
    priority: 2,
    space: 0.24,
    air: { from: 700, to: 2600, decay: s(timing.sheet) * 0.6, gain: 0.05 },
    tones: [
      {
        freq: note.C5,
        to: note.G5,
        attack: 0.012,
        decay: s(timing.sheet),
        gain: 0.2,
      },
      {
        freq: note.C6,
        to: note.G6,
        at: 0.02,
        attack: 0.01,
        decay: s(timing.focus),
        gain: 0.045,
      },
    ],
  },
  close: {
    priority: 2,
    space: 0.2,
    air: { from: 2200, to: 600, decay: s(timing.focus), gain: 0.04 },
    tones: [
      {
        freq: note.G5,
        to: note.C5,
        attack: 0.006,
        decay: s(timing.focus),
        gain: 0.17,
      },
    ],
  },
  toggleOn: {
    priority: 1,
    space: 0.1,
    tones: [
      { freq: note.C6, attack: 0.002, decay: 0.06, gain: 0.17 },
      { freq: note.G6, at: 0.05, attack: 0.002, decay: 0.09, gain: 0.17 },
    ],
  },
  toggleOff: {
    priority: 1,
    space: 0.1,
    tones: [
      { freq: note.G6, attack: 0.002, decay: 0.06, gain: 0.13 },
      { freq: note.C6, at: 0.05, attack: 0.002, decay: 0.09, gain: 0.13 },
    ],
  },
  confirm: {
    priority: 3,
    space: 0.26,
    tones: [
      { freq: note.E5, attack: 0.004, decay: 0.2, gain: 0.18 },
      {
        freq: note.B5,
        at: 0.075,
        attack: 0.004,
        decay: s(timing.shared),
        gain: 0.18,
      },
      { freq: note.B5 * 2, at: 0.075, attack: 0.004, decay: 0.14, gain: 0.03 },
    ],
  },
  error: {
    priority: 3,
    space: 0.1,
    tones: [
      {
        freq: 233.08,
        attack: 0.004,
        decay: 0.09,
        gain: 0.24,
        type: "triangle",
      },
      {
        freq: 196,
        at: 0.1,
        attack: 0.004,
        decay: 0.14,
        gain: 0.24,
        type: "triangle",
      },
    ],
  },
  trophy: {
    priority: 4,
    space: 0.36,
    air: { from: 3000, to: 6500, at: 0.2, decay: 0.6, gain: 0.018 },
    tones: [
      { freq: note.G5, attack: 0.005, decay: 0.5, gain: 0.21 },
      { freq: note.B5, at: 0.07, attack: 0.005, decay: 0.55, gain: 0.2 },
      { freq: note.D6, at: 0.14, attack: 0.005, decay: 0.6, gain: 0.18 },
      {
        freq: note.G6,
        at: 0.21,
        attack: 0.006,
        decay: s(timing.award) - 0.21,
        gain: 0.17,
      },
      { freq: note.G6 * 2, at: 0.21, attack: 0.004, decay: 0.3, gain: 0.028 },
    ],
  },
};

export function cueLength(cue: Cue) {
  const r = cues[cue];
  const ends = r.tones.map((t) => (t.at ?? 0) + (t.attack ?? 0.004) + t.decay);
  if (r.air) ends.push((r.air.at ?? 0) + r.air.decay);
  return Math.max(...ends);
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
  soften.frequency.value = 6500;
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
  return { ctx, bus, send, noise: noiseBuffer(ctx, 1, 1) };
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
    spread = recipe.jitter ? 1 + (Math.random() * 2 - 1) * recipe.jitter : 1;
  let tail: AudioScheduledSourceNode | null = null,
    end = 0;
  const track = (node: AudioScheduledSourceNode, stop: number) => {
    if (stop > end) {
      end = stop;
      tail = node;
    }
  };
  if (typeof ctx.createStereoPanner === "function") {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    out.connect(panner).connect(graph.bus);
  } else out.connect(graph.bus);
  roomSend.gain.value = recipe.space;
  out.connect(roomSend).connect(graph.send);
  for (const tone of recipe.tones) {
    const start = when + (tone.at ?? 0),
      attack = tone.attack ?? 0.004,
      stop = start + attack + tone.decay + 0.03,
      osc = ctx.createOscillator(),
      amp = ctx.createGain(),
      f = tone.freq * pitch * spread;
    osc.type = tone.type ?? "sine";
    osc.frequency.setValueAtTime(f, start);
    if (tone.to)
      osc.frequency.exponentialRampToValueAtTime(
        tone.to * pitch * spread,
        start + attack + tone.decay * 0.7,
      );
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(tone.gain, start + attack);
    amp.gain.setTargetAtTime(0, start + attack, tone.decay / 6);
    osc.connect(amp).connect(out);
    osc.start(start);
    osc.stop(stop);
    track(osc, stop);
  }
  if (recipe.air) {
    const air = recipe.air,
      start = when + (air.at ?? 0),
      stop = start + air.decay + 0.03,
      src = ctx.createBufferSource(),
      band = ctx.createBiquadFilter(),
      amp = ctx.createGain();
    src.buffer = graph.noise;
    band.type = "bandpass";
    band.Q.value = 0.9;
    band.frequency.setValueAtTime(air.from, start);
    band.frequency.exponentialRampToValueAtTime(air.to, start + air.decay);
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(air.gain, start + air.decay * 0.35);
    amp.gain.setTargetAtTime(0, start + air.decay * 0.35, air.decay / 6);
    src.connect(band).connect(amp).connect(out);
    src.start(start, Math.random() * 0.2);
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

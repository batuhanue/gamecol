import { test } from "node:test";
import assert from "node:assert/strict";
import { arrival, spring, timing } from "../src/lib/motion";
import {
  admit,
  createCueGraph,
  crowding,
  crowdWindow,
  Cue,
  cueForActivation,
  cueLength,
  cues,
  defaultSound,
  guard,
  level,
  maxTravel,
  outputDelay,
  readSoundPreference,
  repeat,
  restTravel,
  scheduleCue,
  sectionPitch,
  sectionRatios,
  strongest,
} from "../src/lib/ui-sound";

test("cues stay short, soft and within the motion rhythm", () => {
  for (const [name, recipe] of Object.entries(cues) as [
    Cue,
    (typeof cues)[Cue],
  ][]) {
    assert.ok(cueLength(name) <= timing.award / 1000 + 0.01, name);
    assert.ok(recipe.space >= 0 && recipe.space < 0.5, name);
    assert.ok(recipe.level > 0 && recipe.level <= 2, name);
    // Every cue is struck and shaped, never a bare oscillator.
    assert.ok(recipe.tones.length > 0 && recipe.grains.length > 0, name);
    for (const tone of recipe.tones) {
      assert.ok(tone.gain > 0 && tone.gain * recipe.level <= 0.25, name);
      assert.ok(tone.freq >= 80 && tone.freq <= 8000, name);
      assert.ok(!tone.to || tone.to < tone.freq, name + " only drops");
    }
    for (const grain of recipe.grains) {
      assert.ok(grain.gain > 0 && grain.gain * recipe.level <= 0.4, name);
      assert.ok(grain.freq >= 200 && grain.freq <= 7000, name);
    }
  }
  // Frequent cues are the shortest.
  assert.ok(cueLength("move") < cueLength("select"));
  assert.ok(cueLength("select") <= timing.press / 1000 + 0.01);
  assert.ok(cueLength("open") <= timing.sheet / 1000 + 0.02);
  assert.ok(cueLength("close") <= timing.focus / 1000);
});

test("main sections ring on distinct steps of one scale", () => {
  const steps = [0, 1, 2, 3].map(sectionPitch);
  assert.equal(new Set(steps).size, 4);
  assert.deepEqual(
    steps,
    [...steps].sort((a, b) => a - b),
  );
  assert.equal(sectionPitch(-1), 1);
  assert.equal(sectionPitch(sectionRatios.length), 1);
  assert.ok(steps.every((r) => r >= 1 && r < 2));
});

test("cue priority follows importance", () => {
  const p = (c: Cue) => cues[c].priority;
  assert.ok(p("move") < p("select"));
  assert.ok(p("select") === p("navigate"));
  assert.ok(p("navigate") < p("open"));
  assert.ok(p("close") === p("open"));
  assert.ok(p("open") < p("confirm"));
  assert.ok(p("confirm") < p("trophy"));
});

test("controls map to their cue", () => {
  assert.equal(cueForActivation({ tag: "button" }), "select");
  assert.equal(cueForActivation({ tag: "a" }), "select");
  // The lens announces a new section itself when it lands.
  assert.equal(
    cueForActivation({ tag: "button", inNav: true, ariaCurrent: null }),
    null,
  );
  assert.equal(
    cueForActivation({ tag: "button", inNav: true, ariaCurrent: "page" }),
    "select",
  );
  assert.equal(
    cueForActivation({ tag: "button", role: "switch", ariaChecked: "false" }),
    "toggleOn",
  );
  assert.equal(
    cueForActivation({ tag: "button", role: "switch", ariaChecked: "true" }),
    "toggleOff",
  );
  assert.equal(
    cueForActivation({ tag: "input", type: "checkbox", checked: true }),
    "toggleOn",
  );
  assert.equal(
    cueForActivation({ tag: "input", type: "checkbox", checked: false }),
    "toggleOff",
  );
  assert.equal(cueForActivation({ tag: "input", type: "submit" }), "select");
  for (const quiet of [
    { tag: "input", type: "text" },
    { tag: "input", type: "range" },
    { tag: "input", type: "file" },
    { tag: "textarea" },
    { tag: "select" },
    { tag: "label" },
  ])
    assert.equal(cueForActivation(quiet), null, JSON.stringify(quiet));
});

test("stronger cues win and weaker ones wait", () => {
  assert.equal(
    strongest([{ cue: "select" }, { cue: "open" }, { cue: "move" }])?.cue,
    "open",
  );
  assert.equal(
    strongest([{ cue: "select" }, { cue: "close" }, { cue: "confirm" }])?.cue,
    "confirm",
  );
  // A sheet replacing another sheet sounds like opening.
  assert.equal(strongest([{ cue: "close" }, { cue: "open" }])?.cue, "open");
  assert.equal(strongest([]), undefined);
  const last = { priority: cues.open.priority, at: 1000 };
  assert.equal(admit("select", 1000 + guard - 1, last), false);
  assert.equal(admit("select", 1000 + guard, last), true);
  assert.equal(admit("trophy", 1001, last), true);
  const moved = { priority: 0, at: 1000 };
  assert.equal(admit("move", 1000 + repeat - 1, moved), false);
  assert.equal(admit("move", 1000 + repeat, moved), true);
  assert.equal(admit("select", 1001, moved), true);
});

test("sound preference is read safely and kept on this device", () => {
  assert.deepEqual(readSoundPreference(null), defaultSound);
  assert.deepEqual(readSoundPreference("not json"), defaultSound);
  assert.deepEqual(readSoundPreference('{"enabled":"yes"}'), defaultSound);
  assert.deepEqual(readSoundPreference('{"enabled":false,"volume":0.3}'), {
    enabled: false,
    volume: 0.3,
  });
  assert.deepEqual(readSoundPreference('{"enabled":true,"volume":9}'), {
    enabled: true,
    volume: 1,
  });
  assert.deepEqual(readSoundPreference('{"enabled":true,"volume":0}'), {
    enabled: true,
    volume: 0.1,
  });
  assert.equal(level({ enabled: false, volume: 1 }), 0);
  assert.ok(level(defaultSound) < level({ enabled: true, volume: 1 }));
  assert.ok(level({ enabled: true, volume: 1 }) <= 0.7);
});

test("the dock strike waits for the lens to land", () => {
  const still = { value: 120, velocity: 0 };
  assert.equal(arrival(still, 120, spring.snappy), 0);
  const near = arrival({ value: 0, velocity: 0 }, 120, spring.snappy),
    far = arrival({ value: 0, velocity: 0 }, 420, spring.snappy);
  // Lands visibly, well before the spring fully settles, and the same
  // spring lands in the same time whatever the distance.
  assert.ok(near > 0.1 && near < 0.25, String(near));
  assert.ok(Math.abs(far - near) < 0.02);
  // A lens already moving toward the target lands sooner.
  assert.ok(arrival({ value: 0, velocity: 900 }, 120, spring.snappy) < near);
  assert.ok(arrival({ value: 0, velocity: 0 }, 1e6, spring.flick) <= 0.4);

  const strikes = (travel?: number) =>
    cueLength("navigate", travel) - cueLength("navigate", 0);
  assert.ok(Math.abs(strikes() - restTravel) < 1e-9);
  assert.ok(Math.abs(strikes(near) - near) < 1e-9);
  assert.ok(Math.abs(strikes(5) - maxTravel) < 1e-9);
  // Cues without a moving surface ignore travel.
  assert.equal(cueLength("select", 0.3), cueLength("select"));
  assert.ok(cues.navigate.tones.every((t) => t.land));
  assert.ok(cues.navigate.grains.some((g) => g.glide && !g.land));
});

test("fast repeats crowd each other instead of piling up", () => {
  assert.deepEqual(crowding(0), { level: 1, space: 1 });
  let previous = crowding(0);
  for (let n = 1; n < 12; n++) {
    const c = crowding(n);
    assert.ok(c.level <= previous.level && c.space <= previous.space);
    assert.ok(c.level >= 0.55 && c.space >= 0.2);
    previous = c;
  }
  assert.ok(crowdWindow * 1000 > guard && crowdWindow < 0.5);
});

// A minimal audio graph that records automation instead of sounding.
function fakeContext() {
  const param = (value = 0) => {
    const p = {
      value,
      events: [] as [string, number, number?][],
      setValueAtTime(v: number, t: number) {
        p.events.push(["set", v, t]);
        return p;
      },
      linearRampToValueAtTime(v: number, t: number) {
        p.events.push(["ramp", v, t]);
        return p;
      },
      exponentialRampToValueAtTime(v: number, t: number) {
        p.events.push(["exp", v, t]);
        return p;
      },
      setTargetAtTime(v: number, t: number) {
        p.events.push(["target", v, t]);
        return p;
      },
      cancelScheduledValues(t: number) {
        p.events.push(["cancel", 0, t]);
        return p;
      },
    };
    return p;
  };
  const node = (extra: object = {}) => ({
    connect(next: unknown) {
      return next;
    },
    disconnect() {},
    ...extra,
  });
  const started: { kind: string; at: number; freq: number }[] = [];
  const source = (kind: string, freq: () => number) => {
    const n = node({
      frequency: param(),
      buffer: null,
      onended: null,
      start(at: number) {
        started.push({ kind, at, freq: freq() });
      },
      stop() {},
    });
    return n;
  };
  const ctx = {
    currentTime: 0,
    sampleRate: 8000,
    createGain: () => node({ gain: param(1) }),
    createBiquadFilter: () =>
      node({ type: "", frequency: param(350), Q: param(1) }),
    createDynamicsCompressor: () =>
      node({
        threshold: param(),
        knee: param(),
        ratio: param(),
        attack: param(),
        release: param(),
      }),
    createConvolver: () => node({ buffer: null }),
    createStereoPanner: () => node({ pan: param() }),
    createBuffer: (channels: number, length: number) => {
      const data = Array.from(
        { length: channels },
        () => new Float32Array(length),
      );
      return { getChannelData: (c: number) => data[c] };
    },
    createOscillator: (): unknown => {
      const osc = source("tone", () => osc.frequency.value) as ReturnType<
        typeof source
      > & { frequency: ReturnType<typeof param> };
      return osc;
    },
    createBufferSource: () => source("grain", () => 0),
  };
  return { ctx: ctx as unknown as BaseAudioContext, started };
}

test("one gesture, one voice: equal cues settle the ringing one", () => {
  const { ctx, started } = fakeContext(),
    graph = createCueGraph(ctx, {} as AudioNode);
  scheduleCue(graph, "navigate", { travel: 0.165 }, 1);
  const first = graph.voices[0];
  // Struck when the lens lands, not at the press.
  const strike = started.filter((s) => s.kind === "tone");
  assert.ok(strike.every((s) => Math.abs(s.at - 1.165) < 1e-9));
  // The lens is retargeted before it lands: the first strike never rings.
  scheduleCue(graph, "navigate", { travel: 0.165 }, 1.09);
  const gain = (
    first.out.gain as unknown as { events: [string, number, number][] }
  ).events;
  assert.deepEqual(gain.at(-1)?.slice(0, 1), ["target"]);
  assert.equal(gain.at(-1)?.[1], 0);
  assert.equal(gain.at(-1)?.[2], 1.09);
  // The repeat is quieter and drier than the first.
  const second = graph.voices[1].out.gain.value;
  assert.ok(second < cues.navigate.level);
  // A weaker cue never cuts a stronger tail.
  scheduleCue(graph, "trophy", {}, 2);
  const trophy = graph.voices.find((v) => v.cue === "trophy")!;
  scheduleCue(graph, "select", {}, 2.3);
  const kept = (trophy.out.gain as unknown as { events: [string][] }).events;
  assert.ok(!kept.some(([kind]) => kind === "target"));
  // Old voices are forgotten once they are silent and out of the window.
  scheduleCue(graph, "move", {}, 9);
  assert.equal(graph.voices.length, 1);
});

test("a landing is heard when it is seen, not one output latency later", () => {
  const strikeAt = (latency: {
    outputLatency?: number;
    baseLatency?: number;
  }) => {
    const { ctx, started } = fakeContext();
    Object.assign(ctx, latency);
    scheduleCue(
      createCueGraph(ctx, {} as AudioNode),
      "navigate",
      { travel: 0.165 },
      1,
    );
    return started.filter((s) => s.kind === "tone").map((s) => s.at);
  };
  // Without a reported latency the strike is where the lens lands.
  assert.ok(strikeAt({}).every((at) => Math.abs(at - 1.165) < 1e-9));
  // With one, it leaves that much earlier so it reaches the ear on time.
  assert.ok(
    strikeAt({ outputLatency: 0.032, baseLatency: 0.01 }).every(
      (at) => Math.abs(at - 1.123) < 1e-9,
    ),
  );
  // A long latency (a wireless headset) never moves it before the press.
  assert.ok(
    strikeAt({ outputLatency: 0.25 }).every((at) => Math.abs(at - 1) < 1e-9),
  );
  // Cues without a moving surface keep their own timing.
  const { ctx, started } = fakeContext();
  Object.assign(ctx, { outputLatency: 0.05 });
  scheduleCue(createCueGraph(ctx, {} as AudioNode), "navigate", {}, 1);
  assert.ok(
    started
      .filter((s) => s.kind === "tone")
      .every((s) => Math.abs(s.at - (1 + restTravel)) < 1e-9),
  );
  assert.equal(outputDelay({} as BaseAudioContext), 0);
});

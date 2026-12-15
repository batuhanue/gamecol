import { test } from "node:test";
import assert from "node:assert/strict";
import { timing } from "../src/lib/motion";
import {
  admit,
  Cue,
  cueForActivation,
  cueLength,
  cues,
  defaultSound,
  guard,
  level,
  readSoundPreference,
  repeat,
  strongest,
} from "../src/lib/ui-sound";

test("cues stay short, soft and within the motion rhythm", () => {
  for (const [name, recipe] of Object.entries(cues) as [
    Cue,
    (typeof cues)[Cue],
  ][]) {
    assert.ok(cueLength(name) <= timing.award / 1000 + 0.01, name);
    assert.ok(recipe.space >= 0 && recipe.space < 0.5, name);
    for (const tone of recipe.tones) {
      assert.ok(tone.gain > 0 && tone.gain <= 0.25, name);
      assert.ok(tone.freq >= 150 && tone.freq <= 4000, name);
    }
  }
  // Frequent cues are the shortest.
  assert.ok(cueLength("move") < cueLength("select"));
  assert.ok(cueLength("select") <= timing.press / 1000 + 0.01);
  assert.ok(cueLength("open") <= timing.sheet / 1000 + 0.02);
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
  assert.equal(
    cueForActivation({ tag: "button", inNav: true, ariaCurrent: null }),
    "navigate",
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

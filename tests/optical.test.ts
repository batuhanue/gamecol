import assert from "node:assert/strict";
import { test } from "node:test";
import { advance, spring } from "../src/lib/motion";
import {
  displacement,
  field,
  materials,
  roundedSdf,
  smoothUnion,
} from "../src/lib/optical";
test("rounded SDF and smooth union form a single connected interior", () => {
  assert.equal(roundedSdf(50, 0, 100, 50, 20), 0);
  assert.ok(roundedSdf(50, 25, 100, 50, 20) < 0);
  assert.ok(roundedSdf(0, 0, 100, 50, 20) > 0);
  assert.ok(smoothUnion(1, 1, 20) < 0);
  const close = field(300, 120, materials.Liquid, { kind: "union", gap: 100 });
  const apart = field(300, 120, materials.Liquid, { kind: "union", gap: 180 });
  assert.ok(close(150, 60) < 0);
  assert.ok(apart(150, 60) > 0);
  const map = displacement(
    300,
    120,
    materials.Liquid,
    { kind: "union", gap: 100 },
    2400,
  );
  assert.equal(map.rgba.length, map.width * map.height * 4);
  assert.ok(map.rgba.some((v, i) => i % 4 === 0 && v !== 128));
  assert.ok(map.alpha.some((v, i) => i % 4 === 3 && v === 0));
});
test("physical spring retains velocity when retargeted and settles", () => {
  let axis = { value: 0, velocity: 0 };
  for (let i = 0; i < 8; i++) axis = advance(axis, 200, 1 / 60, spring.default);
  assert.ok(axis.value > 0 && axis.velocity > 0);
  const before = axis.value;
  axis = advance(axis, 20, 1 / 60, spring.default);
  assert.ok(Math.abs(axis.value - before) < 50);
  for (let i = 0; i < 180; i++)
    axis = advance(axis, 20, 1 / 60, spring.default);
  assert.deepEqual(axis, { value: 20, velocity: 0 });
});

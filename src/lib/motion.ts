// Qore G4 motion presets, adapted as framework-neutral tokens for Ludex.
export const spring = {
  snappy: { stiffness: 630, damping: 50 },
  default: { stiffness: 440, damping: 42 },
  gentle: { stiffness: 250, damping: 32 },
  sheet: { stiffness: 440, damping: 34 },
  flick: { stiffness: 250, damping: 25 },
} as const;
export const timing = {
  press: 80,
  micro: 140,
  focus: 220,
  navigation: 300,
  sheet: 320,
  shared: 380,
  atmosphere: 550,
  award: 1100,
} as const;
export type Axis = { value: number; velocity: number };
export function advance(
  axis: Axis,
  target: number,
  dt: number,
  preset: { stiffness: number; damping: number },
): Axis {
  let { value, velocity } = axis;
  let remain = Math.min(dt, 0.05);
  while (remain > 0) {
    const h = Math.min(remain, 1 / 240);
    velocity +=
      (preset.stiffness * (target - value) - preset.damping * velocity) * h;
    value += velocity * h;
    remain -= h;
  }
  if (Math.abs(value - target) < 0.1 && Math.abs(velocity) < 1)
    return { value: target, velocity: 0 };
  return { value, velocity };
}
// The same spring as a CSS easing, for motion CSS owns (press release,
// switch thumb, sheets). Sampled from the integrator the frame loop runs,
// from rest until it settles within 0.1 %, so a transition and the lens
// share one physical character. CSS restarts an interrupted transition
// from where it is, not at its velocity: fine for short travel.
export function springCurve(
  preset: { stiffness: number; damping: number },
  points = 32,
) {
  const step = 1 / 240,
    trace = [0];
  let a: Axis = { value: 0, velocity: 0 },
    t = 0;
  while (t < 1.5) {
    a = advance(a, 100, step, preset);
    t += step;
    trace.push(a.value / 100);
    if (a.value === 100 && a.velocity === 0) break;
  }
  const last = trace.length - 1,
    stops = Array.from({ length: points + 1 }, (_, i) => {
      const v = trace[Math.round((i / points) * last)];
      return +v.toFixed(4);
    });
  return {
    easing: `linear(${stops.join(", ")})`,
    duration: Math.round(t * 1000),
  };
}
// When a moving edge visibly lands: the moment it has covered `share` of
// its remaining way, read from the same spring the frame loop runs. Sound
// and haptics use this to meet the motion instead of the press.
export function arrival(
  axis: Axis,
  target: number,
  preset: { stiffness: number; damping: number },
  share = 0.92,
  limit = 0.4,
) {
  const distance = Math.abs(target - axis.value);
  if (distance < 0.5) return 0;
  const near = Math.max(0.5, distance * (1 - share)),
    step = 1 / 240;
  let a = axis,
    t = 0;
  while (t < limit) {
    a = advance(a, target, step, preset);
    t += step;
    if (Math.abs(target - a.value) <= near) return t;
  }
  return limit;
}

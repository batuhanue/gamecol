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

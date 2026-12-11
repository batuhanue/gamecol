import { Library, Entry, allEntries } from "./model";
const equal = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
export function entryDelta(
  base: Library | null,
  next: Library,
): { entry: Entry; active: boolean; ranking: string[] } | null {
  if (
    !base ||
    !equal(base.awards, next.awards) ||
    !equal(base.ceremonies, next.ceremonies) ||
    !equal(base.bestHistory, next.bestHistory) ||
    !equal(base.preferences, next.preferences)
  )
    return null;
  const old = new Map(allEntries(base).map((e) => [e.game.id, e])),
    after = allEntries(next),
    active = new Set(next.entries.map((e) => e.game.id)),
    prevActive = new Set(base.entries.map((e) => e.game.id));
  if ([...old.keys()].some((id) => !after.some((e) => e.game.id === id)))
    return null;
  const changed = after.filter(
    (e) =>
      !equal(e, old.get(e.game.id)) ||
      active.has(e.game.id) !== prevActive.has(e.game.id),
  );
  if (changed.length !== 1) return null;
  return {
    entry: changed[0],
    active: active.has(changed[0].game.id),
    ranking: next.ranking,
  };
}

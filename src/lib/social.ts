import "server-only";
import { db } from "./db";
import { selectedActivity } from "./community";
import type { Library } from "./model";

/** Records the public moments of a save. Best effort: the archive is already
 *  saved, so a missing table or a slow database never fails the save. */
export async function recordActivity(
  uid: string,
  prior: Library | null,
  next: Library,
  choices?: unknown,
) {
  const events = selectedActivity(prior, next, choices);
  if (!events.length) return;
  try {
    await db()`SELECT ludex.social_record(${uid},${JSON.stringify(events)}::jsonb)`;
  } catch {
    // Topluluk is optional until migration 007 is applied.
  }
}

/** Postgres codes that mean the Topluluk migration has not been applied. */
export function socialMissing(e: unknown) {
  const code = (e as { code?: string })?.code;
  return code === "42P01" || code === "42883" || code === "42703";
}

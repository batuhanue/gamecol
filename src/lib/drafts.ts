import { z } from "zod";
import { Library, librarySchema } from "./model";
export const draftKey = "gamecol.cloud-draft.v2";
export const legacyDraftKey = "gamecol.cloud-draft.v1";
export const draftSchema = z.object({
  schemaVersion: z.literal(1),
  owner: z.string().regex(/^(owner|u_[a-f0-9]{64})$/),
  baseVersion: z.number().int().nonnegative(),
  updatedAt: z.string().datetime(),
  data: librarySchema,
});
export type CloudDraft = z.infer<typeof draftSchema>;
export const makeDraft = (
  data: Library,
  baseVersion: number,
  owner = "owner",
): CloudDraft => ({
  schemaVersion: 1,
  owner,
  baseVersion,
  updatedAt: new Date().toISOString(),
  data,
});
export function assessDraft(
  raw: string | null,
  version: number,
  owner = "owner",
) {
  if (!raw) return { state: "none" } as const;
  try {
    const draft = draftSchema.parse(JSON.parse(raw));
    if (draft.owner !== owner) return { state: "invalid" } as const;
    return {
      state: draft.baseVersion === version ? "resume" : "conflict",
      draft,
    } as const;
  } catch {
    return { state: "invalid" } as const;
  }
}

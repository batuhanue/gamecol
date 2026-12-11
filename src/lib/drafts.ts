import { z } from "zod";
import { Library, librarySchema } from "./model";
export const draftKey = "gamecol.cloud-draft.v2";
export const legacyDraftKey = "gamecol.cloud-draft.v1";
export const draftSchema = z.object({
  schemaVersion: z.literal(1),
  owner: z.literal("owner"),
  baseVersion: z.number().int().nonnegative(),
  updatedAt: z.string().datetime(),
  data: librarySchema,
});
export type CloudDraft = z.infer<typeof draftSchema>;
export const makeDraft = (data: Library, baseVersion: number): CloudDraft => ({
  schemaVersion: 1,
  owner: "owner",
  baseVersion,
  updatedAt: new Date().toISOString(),
  data,
});
export function assessDraft(raw: string | null, version: number) {
  if (!raw) return { state: "none" } as const;
  try {
    const draft = draftSchema.parse(JSON.parse(raw));
    return {
      state: draft.baseVersion === version ? "resume" : "conflict",
      draft,
    } as const;
  } catch {
    return { state: "invalid" } as const;
  }
}

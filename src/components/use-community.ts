"use client";
import { useCallback } from "react";
import type { CommunityAction } from "@/lib/community";

export class CommunityError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

/** One request shape for Topluluk: the account header rule of the library
 *  API, no caching, and readable Turkish errors. */
export function useCommunity(identity: string | null) {
  return useCallback(
    async function call<T>(query: string | null, action?: CommunityAction) {
      const r = await fetch("/api/community" + (query ? "?" + query : ""), {
        method: action ? "POST" : "GET",
        headers: {
          ...(identity ? { "x-ludex-account": identity } : {}),
          ...(action ? { "Content-Type": "application/json" } : {}),
        },
        body: action ? JSON.stringify(action) : undefined,
        cache: "no-store",
      });
      const data = await r.json().catch(() => null);
      if (!r.ok)
        throw new CommunityError(
          data?.error ??
            (r.status === 429
              ? "Biraz bekleyip yeniden dene."
              : "Topluluk şu an yanıt vermiyor. Tekrar dene."),
          r.status,
          data?.code,
        );
      return data as T;
    },
    [identity],
  );
}

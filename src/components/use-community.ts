"use client";
import { useCallback, useEffect, useState } from "react";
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

/** Unread Topluluk notices for the app shell: asked once a minute while the
 *  page is visible and again when it comes back into view. */
export function useUnread(identity: string | null, enabled: boolean) {
  const api = useCommunity(identity);
  const [unread, setUnread] = useState(0);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const r = await api<{ unread?: number }>("unread");
      setUnread(typeof r?.unread === "number" ? r.unread : 0);
    } catch {
      // Topluluk is optional; a quiet badge is the right failure.
    }
  }, [api, enabled]);
  useEffect(() => {
    if (!enabled) {
      setUnread(0);
      return;
    }
    void refresh();
    const tick = () => !document.hidden && void refresh();
    const id = window.setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [enabled, refresh]);
  return { unread, setUnread, refresh };
}

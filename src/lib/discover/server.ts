import "server-only";
import { databaseUrl, db } from "../db";
import { createEngine, Store } from "./engine";
import { client, fetchDiscovery } from "../igdb";

// Neon-backed shared cache. Only catalogue data is stored; personal
// requests never reach it. A missing table (migration 006 not applied)
// silently leaves each instance on its own memory.
let disabled = false;
const store: Store = {
  async get(key) {
    if (disabled || !databaseUrl()) return null;
    try {
      const rows =
        await db()`SELECT payload, fresh_until > now() AS fresh FROM ludex.discovery_cache WHERE key=${key} AND stale_until > now()`;
      return rows[0]
        ? { payload: rows[0].payload, fresh: !!rows[0].fresh }
        : null;
    } catch {
      disabled = true;
      return null;
    }
  },
  async put(key, payload, fresh, stale) {
    if (disabled || !databaseUrl()) return;
    try {
      await db()`INSERT INTO ludex.discovery_cache(key,payload,fresh_until,stale_until) VALUES(${key},${JSON.stringify(payload)}::jsonb,now()+${fresh}*interval '1 second',now()+${stale}*interval '1 second') ON CONFLICT(key) DO UPDATE SET payload=EXCLUDED.payload,fresh_until=EXCLUDED.fresh_until,stale_until=EXCLUDED.stale_until`;
    } catch {
      disabled = true;
    }
  },
};
export const engine = createEngine({
  post: (endpoint, body) => client.post(endpoint, body),
  map: (rows) => client.mapRows(rows),
  profiles: client.profiles,
  signals: fetchDiscovery,
  store,
});

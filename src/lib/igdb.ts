import "server-only";
import { createIgdbClient } from "./igdb-client";
const client = createIgdbClient({
  id: process.env.IGDB_CLIENT_ID ?? "",
  secret: process.env.IGDB_CLIENT_SECRET ?? "",
});
export const fetchGames = client.search;
export const fetchGame = client.game;
export const fetchDiscovery = client.discover;
export const fetchPlatformLogos = client.platformLogos;

import "server-only";
import { createSteamGridClient } from "./steamgriddb-client";
export const steamGrid = createSteamGridClient(
  process.env.STEAMGRIDDB_API_KEY ?? "",
);

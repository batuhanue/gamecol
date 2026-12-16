import "server-only";
import { authenticated } from "./auth";
import { takeLimit } from "./db";
import { apiError } from "./api-errors";
import { databaseError, ServiceError } from "./service-errors";

// The checks every IGDB-backed route makes, in order: configured, signed
// in, within the shared per-owner rate. Returns a response to send, or null.
export async function igdbGate(action: string) {
  if (!process.env.IGDB_CLIENT_ID || !process.env.IGDB_CLIENT_SECRET)
    return apiError(
      new ServiceError(
        "IGDB_NOT_CONFIGURED",
        503,
        "Oyun kataloğu henüz yapılandırılmadı.",
      ),
    );
  if (!(await authenticated()))
    return apiError(
      new ServiceError(
        "AUTH_REQUIRED",
        401,
        `${action} için Ludex hesabına giriş yap.`,
      ),
    );
  try {
    if (!(await takeLimit("igdb-owner", 3, 1)))
      return apiError(
        new ServiceError(
          "RATE_LIMITED",
          429,
          "Biraz hızlı ilerledin. Tekrar dene.",
        ),
      );
  } catch (e) {
    return apiError(databaseError(e));
  }
  return null;
}
export function igdbFailure(e: unknown) {
  return apiError(
    e instanceof ServiceError
      ? e
      : new ServiceError(
          "IGDB_UNAVAILABLE",
          502,
          "Oyun kataloğuna şu an ulaşılamıyor.",
        ),
  );
}

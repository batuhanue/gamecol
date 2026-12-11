export type ErrorCode =
  | "AUTH_REQUIRED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "DATABASE_UNAVAILABLE"
  | "MIGRATION_REQUIRED"
  | "IGDB_NOT_CONFIGURED"
  | "IGDB_AUTH_FAILED"
  | "IGDB_UNAVAILABLE"
  | "STEAMGRIDDB_NOT_CONFIGURED"
  | "STEAMGRIDDB_AUTH_FAILED"
  | "STEAMGRIDDB_UNAVAILABLE"
  | "RATE_LIMITED"
  | "VERSION_CONFLICT"
  | "INTERNAL_ERROR";
export class ServiceError extends Error {
  constructor(
    public code: ErrorCode,
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function databaseError(error: unknown) {
  const code = (error as { code?: string })?.code;
  return new ServiceError(
    code === "42P01" || code === "42883" || code === "3F000"
      ? "MIGRATION_REQUIRED"
      : "DATABASE_UNAVAILABLE",
    503,
    code === "42P01" || code === "42883" || code === "3F000"
      ? "Neon bağlı; veritabanı migration kurulumu gerekli."
      : "Veritabanına erişilemiyor.",
  );
}

/*===== Database Errors =====*/
// Postgres' code for a unique index violation. Drizzle wraps the driver's error, so the code may be on its `cause`.
const UNIQUE_VIOLATION = "23505";

function errorCode(value: unknown): unknown {
  return (value as { code?: unknown } | null)?.code;
}

/** Whether a write failed because a unique index already holds its value: a taken code or address, not a fault. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    errorCode(error) === UNIQUE_VIOLATION ||
    errorCode((error as { cause?: unknown } | null)?.cause) === UNIQUE_VIOLATION
  );
}

type ErrorRecord = Record<string, unknown>;

function asRecord(
  value: unknown
): ErrorRecord | undefined {
  if (
    value === null ||
    typeof value !== "object"
  ) {
    return undefined;
  }

  return value as ErrorRecord;
}

function asSqlState(
  value: unknown
): string | undefined {
  if (
    typeof value === "string" &&
    /^[0-9A-Z]{5}$/.test(value)
  ) {
    return value;
  }

  return undefined;
}

export function extractPostgresSqlState(
  error: unknown
): string | undefined {
  const root = asRecord(error);

  if (!root) {
    return undefined;
  }

  if (root.code !== "P2010") {
    return undefined;
  }

  const meta = asRecord(root.meta);

  if (!meta) {
    return undefined;
  }

  const adapter = asRecord(
    meta.driverAdapterError
  );

  const cause = asRecord(
    adapter?.cause
  );

  if (
    cause?.kind === "postgres" ||
    cause?.kind === "UniqueConstraintViolation"
  ) {
    const original = asSqlState(
      cause.originalCode
    );

    const code = asSqlState(cause.code);

    if (original && code && original !== code) {
      return undefined;
    }

    const legacy = asSqlState(meta.code);
    const nested = original ?? code;

    if (legacy && nested && legacy !== nested) {
      return undefined;
    }

    const sqlState = nested ?? legacy;

    if (
      cause.kind === "UniqueConstraintViolation" &&
      sqlState !== "23505"
    ) {
      return undefined;
    }

    return sqlState;
  }

  return asSqlState(meta.code);
}

export function isUniqueViolation(
  error: unknown
): boolean {
  const root = asRecord(error);

  return (
    root?.code === "P2002" ||
    extractPostgresSqlState(error) === "23505"
  );
}

export function isPermissionDenied(
  error: unknown
): boolean {
  return extractPostgresSqlState(error) === "42501";
}

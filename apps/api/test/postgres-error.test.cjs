"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  extractPostgresSqlState,
  isUniqueViolation,
  isPermissionDenied
} = require("../dist/database/utils/postgres-error.js");

function adapterError(sqlState) {
  return {
    code: "P2010",
    meta: {
      driverAdapterError: {
        cause: {
          kind: "postgres",
          originalCode: sqlState,
          code: sqlState
        }
      }
    }
  };
}

test("extracts nested permission SQLSTATE", () => {
  assert.equal(
    extractPostgresSqlState(adapterError("42501")),
    "42501"
  );
});

test("extracts nested unique SQLSTATE", () => {
  assert.equal(
    extractPostgresSqlState(adapterError("23505")),
    "23505"
  );
});

test("supports legacy Prisma metadata", () => {
  assert.equal(
    extractPostgresSqlState({
      code: "P2010",
      meta: { code: "23505" }
    }),
    "23505"
  );
});

test("recognizes Prisma P2002", () => {
  assert.equal(
    isUniqueViolation({ code: "P2002" }),
    true
  );
});

test("recognizes nested unique violation", () => {
  assert.equal(
    isUniqueViolation(adapterError("23505")),
    true
  );
});

test("recognizes permission denial", () => {
  assert.equal(
    isPermissionDenied(adapterError("42501")),
    true
  );
});

test("permission denial is not a duplicate", () => {
  assert.equal(
    isUniqueViolation(adapterError("42501")),
    false
  );
});

test("duplicate is not permission denial", () => {
  assert.equal(
    isPermissionDenied(adapterError("23505")),
    false
  );
});

test("unknown P2010 is not a duplicate", () => {
  assert.equal(
    isUniqueViolation({ code: "P2010" }),
    false
  );
});

test("handles malformed errors safely", () => {
  for (const error of [
    null,
    undefined,
    "error",
    {},
    { code: "P2010", meta: null }
  ]) {
    assert.equal(
      extractPostgresSqlState(error),
      undefined
    );
  }
});

test("rejects invalid SQLSTATE", () => {
  assert.equal(
    extractPostgresSqlState(adapterError("INVALID")),
    undefined
  );
});

test("database outage is not a duplicate", () => {
  assert.equal(
    isUniqueViolation({ code: "P1001" }),
    false
  );
});

test("rejects conflicting SQLSTATE values", () => {
  const error = adapterError("23505");

  error.meta.driverAdapterError.cause.code = "42501";

  assert.equal(
    extractPostgresSqlState(error),
    undefined
  );
});


function realUniqueConstraintError() {
  return {
    code: "P2010",
    meta: {
      driverAdapterError: {
        cause: {
          kind: "UniqueConstraintViolation",
          originalCode: "23505"
        }
      }
    }
  };
}

test("extracts real adapter unique constraint SQLSTATE", () => {
  assert.equal(
    extractPostgresSqlState(
      realUniqueConstraintError()
    ),
    "23505"
  );
});

test("recognizes real adapter unique constraint violation", () => {
  assert.equal(
    isUniqueViolation(
      realUniqueConstraintError()
    ),
    true
  );
});

test("real unique constraint is not permission denial", () => {
  assert.equal(
    isPermissionDenied(
      realUniqueConstraintError()
    ),
    false
  );
});

test("rejects unique constraint with incorrect SQLSTATE", () => {
  const error = realUniqueConstraintError();

  error.meta.driverAdapterError.cause.originalCode = "42501";

  assert.equal(
    extractPostgresSqlState(error),
    undefined
  );

  assert.equal(isUniqueViolation(error), false);
  assert.equal(isPermissionDenied(error), false);
});

test("rejects unique constraint without SQLSTATE", () => {
  const error = realUniqueConstraintError();

  delete error.meta.driverAdapterError.cause.originalCode;

  assert.equal(
    isUniqueViolation(error),
    false
  );
});

test("rejects contradictory unique constraint metadata", () => {
  const error = realUniqueConstraintError();

  error.meta.code = "42501";

  assert.equal(
    extractPostgresSqlState(error),
    undefined
  );
});

test("rejects unrelated adapter kind with unique SQLSTATE", () => {
  const error = realUniqueConstraintError();

  error.meta.driverAdapterError.cause.kind = "ConnectionClosed";

  assert.equal(
    isUniqueViolation(error),
    false
  );
});

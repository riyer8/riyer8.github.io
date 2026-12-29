// Minimal Jest-style expect() over node:assert, covering only the
// matchers the ported CRA tests use (toBe, toEqual incl.
// objectContaining/arrayContaining, toBeGreaterThan,
// toBeLessThanOrEqual, toBeUndefined, toHaveLength, not.toBe).
// Keeps the ported test bodies byte-identical to the Jest originals
// apart from imports, so future diffs against the CRA backup stay
// readable.
import assert from "node:assert/strict";

const OBJECT_CONTAINING = Symbol("objectContaining");
const ARRAY_CONTAINING = Symbol("arrayContaining");

const matches = (actual, expected) => {
  if (expected && typeof expected === "object") {
    if (expected[OBJECT_CONTAINING]) {
      return (
        actual !== null &&
        typeof actual === "object" &&
        Object.entries(expected[OBJECT_CONTAINING]).every(([key, value]) =>
          matches(actual[key], value)
        )
      );
    }
    if (expected[ARRAY_CONTAINING]) {
      return (
        Array.isArray(actual) &&
        expected[ARRAY_CONTAINING].every((item) =>
          actual.some((candidate) => matches(candidate, item))
        )
      );
    }
    if (Array.isArray(expected)) {
      return (
        Array.isArray(actual) &&
        actual.length === expected.length &&
        expected.every((item, index) => matches(actual[index], item))
      );
    }
    const expectedKeys = Object.keys(expected);
    return (
      actual !== null &&
      typeof actual === "object" &&
      Object.keys(actual).length === expectedKeys.length &&
      expectedKeys.every((key) => matches(actual[key], expected[key]))
    );
  }
  return Object.is(actual, expected);
};

export function expect(actual) {
  const check = (pass, message) => assert.ok(pass, message);
  return {
    toBe: (expected) => assert.strictEqual(actual, expected),
    toEqual: (expected) =>
      check(
        matches(actual, expected),
        `expected ${JSON.stringify(actual)} to equal ${JSON.stringify(expected)}`
      ),
    toBeGreaterThan: (expected) =>
      check(actual > expected, `expected ${actual} > ${expected}`),
    toBeLessThanOrEqual: (expected) =>
      check(actual <= expected, `expected ${actual} <= ${expected}`),
    toBeUndefined: () => assert.strictEqual(actual, undefined),
    toHaveLength: (expected) => assert.strictEqual(actual?.length, expected),
    not: {
      toBe: (expected) => assert.notStrictEqual(actual, expected),
      toEqual: (expected) =>
        check(!matches(actual, expected), "expected values not to be equal"),
    },
  };
}

expect.objectContaining = (subset) => ({ [OBJECT_CONTAINING]: subset });
expect.arrayContaining = (items) => ({ [ARRAY_CONTAINING]: items });

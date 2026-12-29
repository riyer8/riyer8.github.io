// Ported from the CRA Jest test src/pages/home/status/graphemes.test.js
// (backup: hidden_files/cra-backup-2026-12-28/) to node:test;
// body unchanged apart from import paths. Run via npm test.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.mjs";

import { splitGraphemes, takeGraphemes } from "../components/home/status/graphemes.js";

describe("splitGraphemes", () => {
  it("keeps ascii letters as one unit each", () => {
    expect(splitGraphemes("abc")).toEqual(["a", "b", "c"]);
  });

  it("keeps emoji sequences together", () => {
    expect(splitGraphemes("cafe ☕️")).toEqual(["c", "a", "f", "e", " ", "☕️"]);
    expect(splitGraphemes("hi 🍽️").at(-1)).toBe("🍽️");
  });

  it("returns an empty list for empty input", () => {
    expect(splitGraphemes("")).toEqual([]);
    expect(splitGraphemes(null)).toEqual([]);
  });
});

describe("takeGraphemes", () => {
  it("does not slice through an emoji", () => {
    expect(takeGraphemes("hi 🌈", 4)).toBe("hi 🌈");
    expect(takeGraphemes("hi 🌈", 3)).toBe("hi ");
  });
});

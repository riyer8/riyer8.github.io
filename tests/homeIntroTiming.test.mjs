// Ported from the CRA Jest test src/pages/home/landing/homeIntroTiming.test.js
// (backup: hidden_files/cra-backup-2026-12-28/) to node:test;
// body unchanged apart from import paths. Run via npm test.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.mjs";

import {
  getCondensedSwapMs,
  getHomeIntroFadeStartMs,
  HOME_INTRO,
  HOME_INTRO_SKIP,
} from "../components/chrome/homeIntroTiming.js";

describe("getCondensedSwapMs", () => {
  it("uses condensedSwapMs when provided", () => {
    expect(getCondensedSwapMs(HOME_INTRO_SKIP)).toBe(
      HOME_INTRO_SKIP.condensedSwapMs
    );
  });

  it("falls back to 45% of condenseMs", () => {
    expect(getCondensedSwapMs(HOME_INTRO)).toBe(
      Math.floor(HOME_INTRO.condenseMs * 0.45)
    );
  });
});

describe("getHomeIntroFadeStartMs", () => {
  it("sums typing, hold, condense, and condense-hold durations", () => {
    const fullText = "ramya iyer.";
    const expected =
      fullText.length * HOME_INTRO.charTypeIntervalMs +
      HOME_INTRO.holdAfterTypeMs +
      HOME_INTRO.condenseMs +
      HOME_INTRO.condenseHoldMs;

    expect(getHomeIntroFadeStartMs()).toBe(expected);
  });
});

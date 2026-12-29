// Ported from the CRA Jest test src/pages/about/principles/noteIds.test.js
// (backup: hidden_files/cra-backup-2026-12-28/) to node:test;
// body unchanged apart from import paths. Run via npm test.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.mjs";

import { slugifyPrinciple } from "../components/about/principles/noteIds.js";

describe("slugifyPrinciple", () => {
  it("builds a kebab-case slug with an index suffix", () => {
    expect(slugifyPrinciple("take swings early.", 0)).toBe("take-swings-early-0");
  });

  it("avoids collisions with the index suffix", () => {
    const a = slugifyPrinciple("be kind.", 0);
    const b = slugifyPrinciple("be kind.", 1);
    expect(a).not.toBe(b);
    expect(a).toBe("be-kind-0");
    expect(b).toBe("be-kind-1");
  });
});

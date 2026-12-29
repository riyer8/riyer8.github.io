// Ported from the CRA Jest test src/pages/not-found/adviceDealer.test.js
// (backup: hidden_files/cra-backup-2026-12-28/) to node:test;
// body unchanged apart from import paths. Run via npm test.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.mjs";

import { createAdviceDealer } from "../lib/adviceDealer.js";

describe("createAdviceDealer", () => {
  it("does not repeat until the pool is exhausted", () => {
    const pool = ["a", "b", "c"];
    const dealer = createAdviceDealer(pool, () => 0);
    const firstCycle = [dealer.next(), dealer.next(), dealer.next()];
    expect(new Set(firstCycle).size).toBe(3);
    expect(firstCycle.sort()).toEqual(["a", "b", "c"]);
  });

  it("reshuffles after the pool is exhausted", () => {
    const pool = ["a", "b"];
    const dealer = createAdviceDealer(pool, () => 0);
    const seen = [dealer.next(), dealer.next(), dealer.next(), dealer.next()];
    expect(seen).toHaveLength(4);
    expect(seen.every((item) => pool.includes(item))).toBe(true);
  });
});

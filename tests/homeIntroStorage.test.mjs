// Ported from the CRA Jest test src/pages/home/landing/homeIntroStorage.test.js
// (backup: hidden_files/cra-backup-2026-12-28/) to node:test;
// body unchanged apart from import paths. Run via npm test.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.mjs";

import {
  HOME_INTRO_STORAGE_KEY,
  clearHomeIntroCover,
  hasSeenHomeIntro,
  isHomePath,
  markHomeIntroSeen,
  shouldPlayHomeIntro,
  startHomeIntroCoverFade,
  stripIntroSkipFromHtml,
} from "../components/chrome/homeIntroStorage.js";


// Jest ran under jsdom; node:test has no DOM. The cover-flag helpers
// only touch document.documentElement attributes + one CSS custom
// property, so a minimal stub covers them without a DOM dependency.
const attributes = new Map();
const styleProperties = new Map();
globalThis.document = {
  documentElement: {
    setAttribute: (name, value) => attributes.set(name, String(value)),
    getAttribute: (name) =>
      attributes.has(name) ? attributes.get(name) : null,
    hasAttribute: (name) => attributes.has(name),
    removeAttribute: (name) => attributes.delete(name),
    style: {
      setProperty: (name, value) => styleProperties.set(name, String(value)),
      getPropertyValue: (name) => styleProperties.get(name) || "",
      removeProperty: (name) => styleProperties.delete(name),
    },
  },
};

const mockStorage = (initial = {}) => {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
  };
};

describe("isHomePath", () => {
  it("treats /, trailing slashes, and index.html as home", () => {
    expect(isHomePath("/")).toBe(true);
    expect(isHomePath("")).toBe(true);
    expect(isHomePath("/index.html")).toBe(true);
    expect(isHomePath("/ramya")).toBe(false);
    expect(isHomePath("/recent-reads")).toBe(false);
  });
});

describe("shouldPlayHomeIntro", () => {
  it("plays on home when this session has not seen the intro", () => {
    expect(shouldPlayHomeIntro("/", mockStorage())).toBe(true);
  });

  it("does not play after the intro has been seen this session", () => {
    const storage = mockStorage({ [HOME_INTRO_STORAGE_KEY]: "true" });
    expect(shouldPlayHomeIntro("/", storage)).toBe(false);
  });

  it("does not play on other routes even for first-time visitors", () => {
    expect(shouldPlayHomeIntro("/ramya", mockStorage())).toBe(false);
  });

  it("persists seen state", () => {
    const storage = mockStorage();
    expect(hasSeenHomeIntro(storage)).toBe(false);
    markHomeIntroSeen(storage);
    expect(hasSeenHomeIntro(storage)).toBe(true);
  });
});

describe("stripIntroSkipFromHtml", () => {
  it("removes crawler skip flags so first-time visitors still get the wall", () => {
    const html =
      '<html lang="en" data-skip-intro="true" data-prerender-ready="true">';
    expect(stripIntroSkipFromHtml(html)).toBe(
      '<html lang="en" data-prerender-ready="true">'
    );
  });
});

describe("intro cover flags", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-skip-intro");
    document.documentElement.removeAttribute("data-intro-fading");
    document.documentElement.removeAttribute("data-intro-theme");
    document.documentElement.style.removeProperty("--intro-cover-fade-ms");
  });

  it("fades the static wall without skipping it yet", () => {
    startHomeIntroCoverFade(420);
    expect(document.documentElement.getAttribute("data-intro-fading")).toBe(
      "true"
    );
    expect(
      document.documentElement.style.getPropertyValue("--intro-cover-fade-ms")
    ).toBe("420ms");
    expect(document.documentElement.hasAttribute("data-skip-intro")).toBe(
      false
    );
  });

  it("hides the wall after the intro finishes", () => {
    startHomeIntroCoverFade(650);
    clearHomeIntroCover();
    expect(document.documentElement.getAttribute("data-skip-intro")).toBe(
      "true"
    );
    expect(document.documentElement.hasAttribute("data-intro-fading")).toBe(
      false
    );
  });
});

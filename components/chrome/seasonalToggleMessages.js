// These are the little messages shown when the seasonal animation is
// toggled on or off. Edit the words below freely — they are just text.
// The "on" messages are picked by the current season; the "off" message
// is the same whatever the season.

export const SEASONAL_TOGGLE_ON_MESSAGES = {
  spring: "petals in the air 🌸",
  summer: "beach day ☀️",
  autumn: "the leaves are falling 🍂",
  winter: "let it snow ❄️",
};

export const SEASONAL_TOGGLE_OFF_MESSAGE = "back to just the background";

// Particles only render in light mode, so toggling on in dark mode
// saves the preference but shows nothing yet — say so instead of
// claiming the season arrived.
export const SEASONAL_TOGGLE_ON_DARK_MESSAGE =
  "saved — particles show in light mode, not dark";

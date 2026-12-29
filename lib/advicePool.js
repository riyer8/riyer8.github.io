import personal from "../components/about/principles/personal.json";
import ariana from "../components/about/principles/ariana.json";
import products from "../components/about/principles/products.json";

// Ported from CRA src/pages/about/principles/advicePool.js: the 12
// principles (personal 9, ariana 1, products 2) feed the 404 advice
// dealer. The JSON stays single-sourced with the About principles.
const CATEGORIES = [personal, ariana, products];

export const ADVICE_POOL = CATEGORIES.flatMap((category) =>
  (category.principles || [])
    .filter((entry) => String(entry.principle || "").trim())
    .map((entry) => ({
      quote: entry.principle.trim(),
      source: entry.source ? String(entry.source).trim() : "",
    }))
);

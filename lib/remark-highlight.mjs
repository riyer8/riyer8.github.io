/**
 * Remark plugin for Deep Dive MDX — the two CRA markdown.js behaviors
 * remark-gfm doesn't provide:
 *
 * 1. Highlight: `==text==` → <mark class="dd-highlight">text</mark>,
 *    inner markdown still formatted, never inside code (code/inlineCode
 *    nodes have no text children, so they're naturally skipped).
 * 2. Heading ids: h1–h4 get CRA-slugified ids, deduped per file with
 *    -2/-3 suffixes, so the mdx-components heading anchor links match
 *    the CRA ids. (Without this plugin the heading component slugifies
 *    on its own, just without dedupe.)
 *
 * COORDINATOR: wire into next.config.mjs next to remark-gfm —
 *   import remarkHighlight from "./lib/remark-highlight.mjs";
 *   remarkPlugins: [remarkGfm, remarkHighlight]
 * Until then ==highlight== renders literally.
 */

const slugify = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "section";

const nodeText = (node) => {
  if (!node) return "";
  if (node.type === "text" || node.type === "inlineCode") return node.value || "";
  if (Array.isArray(node.children)) return node.children.map(nodeText).join("");
  return "";
};

const markNode = (children) => ({
  type: "mark",
  children,
  data: {
    hName: "mark",
    hProperties: { className: ["dd-highlight"] },
  },
});

const textNode = (value) => ({ type: "text", value });

/**
 * Rewrite one children array, wrapping ==…== spans in mark nodes. A span
 * may cross sibling nodes (==**bold**== parses as text/strong/text), so
 * scan for an opening == in a text node and its closing == in the same
 * or a later text node.
 */
const highlightChildren = (children) => {
  const out = [];
  let i = 0;
  while (i < children.length) {
    const node = children[i];
    if (node.type !== "text" || !node.value.includes("==")) {
      out.push(node);
      i += 1;
      continue;
    }
    const open = node.value.indexOf("==");
    const before = node.value.slice(0, open);
    const rest = node.value.slice(open + 2);

    // Closing == in the same text node: ==plain text==.
    const closeHere = rest.indexOf("==");
    if (closeHere !== -1 && !rest.slice(0, closeHere).includes("\n")) {
      if (before) out.push(textNode(before));
      out.push(markNode([textNode(rest.slice(0, closeHere))]));
      const after = rest.slice(closeHere + 2);
      // The remainder may hold another highlight; reprocess it.
      children.splice(i, 1, ...(after ? [textNode(after)] : []));
      continue;
    }

    // Closing == in a later sibling: ==**formatted** text==.
    let j = i + 1;
    let closeNode = null;
    let closeIndex = -1;
    while (j < children.length) {
      const sibling = children[j];
      if (sibling.type === "text" && sibling.value.includes("==")) {
        closeNode = sibling;
        closeIndex = sibling.value.indexOf("==");
        break;
      }
      // A line break or another block-ish node ends the search; CRA's
      // regex also refused to cross newlines.
      if (sibling.type === "break") break;
      j += 1;
    }
    if (!closeNode) {
      out.push(node);
      i += 1;
      continue;
    }
    if (before) out.push(textNode(before));
    const inner = [];
    if (rest) inner.push(textNode(rest));
    inner.push(...children.slice(i + 1, j));
    const closeBefore = closeNode.value.slice(0, closeIndex);
    if (closeBefore) inner.push(textNode(closeBefore));
    out.push(markNode(inner));
    const after = closeNode.value.slice(closeIndex + 2);
    children.splice(i, j - i + 1, ...(after ? [textNode(after)] : []));
    // i now points at the remainder (or past the consumed span).
  }
  return out;
};

const walk = (node, headingCounts) => {
  if (!node || typeof node !== "object") return;
  if (node.type === "heading" && node.depth >= 1 && node.depth <= 4) {
    const base = slugify(nodeText(node));
    const seen = headingCounts.get(base) || 0;
    headingCounts.set(base, seen + 1);
    const id = seen ? `${base}-${seen + 1}` : base;
    node.data = node.data || {};
    node.data.hProperties = { ...(node.data.hProperties || {}), id };
  }
  if (Array.isArray(node.children)) {
    // Don't highlight inside headings' anchor text or footnote labels;
    // CRA did highlight everywhere outside code, headings included.
    node.children = highlightChildren(node.children);
    node.children.forEach((child) => walk(child, headingCounts));
  }
};

export default function remarkHighlight() {
  return (tree) => {
    walk(tree, new Map());
  };
}

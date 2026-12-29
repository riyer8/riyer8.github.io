/**
 * Remark plugin for Deep Dive MDX — CRA parity for raw HTML.
 *
 * CRA's markdown.js escaped raw HTML authored in an article: it showed
 * as literal text, never markup (marked renderer.html → escapeHtml,
 * then a DOMPurify allowlist). MDX instead parses every tag as JSX and
 * renders it, so `<div>`, `<script>`, `<a href=…>` in an article would
 * go live. This plugin restores the CRA behavior:
 *
 * - JSX elements other than the six directive components the MDX
 *   mapping provides (Callout/Aside/Quote/Sources/Figure/Animate —
 *   the :::directive replacements) become literal text: the opening
 *   tag as written, children still parsed as markdown, then the
 *   closing tag. That matches marked, which escaped the tag tokens
 *   and parsed the inner markdown.
 * - `html` nodes (e.g. comments the MDX parser leaves as HTML) and
 *   non-comment `{…}` expressions (which MDX would evaluate as JS at
 *   build time; CRA showed them as text) likewise become literal text.
 *   Comment-only expressions `{/* … *\/}` stay — the sample/template
 *   articles use them as author notes and they render nothing.
 * - `export const frontmatter = …` (mdxjsEsm) is untouched.
 *
 * React escapes the resulting text nodes, so no markup can slip
 * through. Link/image URLs in real markdown still get the safeUrl
 * treatment in components/deep-dive/mdx-components.jsx.
 */

const ALLOWED_COMPONENTS = new Set([
  "Callout",
  "Aside",
  "Quote",
  "Sources",
  "Figure",
  "Animate",
]);

const textNode = (value) => ({ type: "text", value });

/** Reconstruct an opening tag as written, for literal display. */
const openingTag = (node) => {
  const attrs = (node.attributes || [])
    .map((attr) => {
      if (attr.type === "mdxJsxExpressionAttribute") return `{${attr.value}}`;
      if (attr.value == null) return attr.name;
      if (typeof attr.value === "string") return `${attr.name}="${attr.value}"`;
      // Expression value: { type: 'mdxJsxAttributeValueExpression', value }
      return `${attr.name}={${attr.value.value}}`;
    })
    .join(" ");
  const name = node.name || "";
  return `<${name}${attrs ? ` ${attrs}` : ""}${node.children?.length ? "" : " /"}>`;
};

const isCommentExpression = (value) => {
  const trimmed = String(value || "").trim();
  return trimmed.startsWith("/*") && trimmed.endsWith("*/");
};

/**
 * Rewrite one children array, replacing raw-HTML/JSX/expression nodes
 * with literal text. Allowed components keep their (rewritten)
 * children; escaped elements splice their children between the
 * literal opening/closing tags, so inner markdown still formats.
 */
const rewriteChildren = (children) => {
  const out = [];
  for (const node of children) {
    if (
      node.type === "mdxJsxFlowElement" ||
      node.type === "mdxJsxTextElement"
    ) {
      const inner = rewriteChildren(node.children || []);
      if (node.name && ALLOWED_COMPONENTS.has(node.name)) {
        out.push({ ...node, children: inner });
      } else if (inner.length) {
        out.push(textNode(openingTag(node)), ...inner, textNode(`</${node.name || ""}>`));
      } else {
        out.push(textNode(openingTag(node)));
      }
      continue;
    }
    if (node.type === "html") {
      out.push(textNode(node.value));
      continue;
    }
    if (
      (node.type === "mdxFlowExpression" || node.type === "mdxTextExpression") &&
      !isCommentExpression(node.value)
    ) {
      out.push(textNode(`{${node.value}}`));
      continue;
    }
    if (Array.isArray(node.children)) {
      out.push({ ...node, children: rewriteChildren(node.children) });
      continue;
    }
    out.push(node);
  }
  return out;
};

export default function remarkEscapeRawHtml() {
  return (tree) => {
    if (Array.isArray(tree.children)) {
      tree.children = rewriteChildren(tree.children);
    }
  };
}

const decodeXml = (value = "") =>
  value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();

const stripTags = (value = "") =>
  decodeXml(value)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const firstTag = (block, tag) => {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(
    new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)</${escaped}>`, "i")
  );
  return match ? decodeXml(match[1]) : "";
};

const enclosureUrl = (block) => {
  const match = block.match(/<enclosure\b[^>]*\burl=["']([^"']+)["'][^>]*>/i);
  return match ? decodeXml(match[1]) : "";
};

const firstHtmlImage = (html) => {
  const match = String(html || "").match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  return match ? decodeXml(match[1]) : "";
};

export function extractPostImage(block) {
  return (
    enclosureUrl(block) ||
    firstHtmlImage(firstTag(block, "content:encoded")) ||
    firstHtmlImage(firstTag(block, "description")) ||
    ""
  );
}

/**
 * Pulls title/url/description/date/image from a Substack RSS document.
 * String parsing keeps this usable in tests without a DOMParser.
 *
 * The feed is fetched over the network, so every URL it carries is treated as
 * untrusted input. Post links must stay on her own Substack publication and
 * images must be plain https: URLs from hosts Substack itself uses. Anything
 * else (javascript:, data:, or an unexpected host) is dropped so it can never
 * reach an <a href> or <img src> in the page. The same validation is applied
 * to posts read back from the localStorage cache, so a corrupted or tampered
 * cache entry gets no more trust than the live feed.
 */
const SUBSTACK_PUBLICATION_HOST = "ramyai.substack.com";
const TRUSTED_IMAGE_HOSTS = new Set([
  "ramyai.substack.com",
  "substackcdn.com",
  "substack-post-media.s3.amazonaws.com",
]);

const MAX_POSTS = 10;
const MAX_TITLE_LENGTH = 300;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_URL_LENGTH = 2048;
const MAX_FEED_ITEMS_SCANNED = 50;
const MAX_FEED_BYTES = 10 * 1024 * 1024;

const parseAbsoluteUrl = (value) => {
  if (typeof value !== "string" || value.length > MAX_URL_LENGTH) return null;
  try {
    return new URL(value.trim());
  } catch {
    return null;
  }
};

const isTrustedPostUrl = (value) => {
  const parsed = parseAbsoluteUrl(value);
  return (
    parsed !== null &&
    parsed.protocol === "https:" &&
    parsed.host === SUBSTACK_PUBLICATION_HOST &&
    /^\/p\/[^/]+\/?$/.test(parsed.pathname)
  );
};

const isTrustedImageUrl = (value) => {
  const parsed = parseAbsoluteUrl(value);
  return (
    parsed !== null &&
    parsed.protocol === "https:" &&
    TRUSTED_IMAGE_HOSTS.has(parsed.host)
  );
};

/**
 * Ask Substack's CDN for a card-sized image instead of the original upload.
 * Only the documented fetch-transform form is touched
 * (substackcdn.com/image/fetch/<transforms>/<encoded original>): the width
 * is capped at 848, one of the widths Substack's own srcsets use, and
 * f_auto/q_auto:good are added only when no format/quality token is present.
 * The $s_!...! token is left untouched; Substack varies w_/f_ after it
 * across its own srcset entries. Any other URL shape is returned as-is.
 */
const CARD_IMAGE_WIDTH = 848;

export function optimizeSubstackImageUrl(value) {
  if (!isTrustedImageUrl(value)) return "";
  const trimmed = value.trim();
  const match = trimmed.match(
    /^https:\/\/substackcdn\.com\/image\/fetch\/([^/]+)\/([\s\S]+)$/
  );
  if (!match) return trimmed;

  const tokens = match[1].split(",").filter(Boolean);
  const looksLikeTransform = tokens.some((token) =>
    /^(?:\$s_!|w_\d+$|h_\d+$|c_|f_|q_|fl_)/.test(token)
  );
  if (!looksLikeTransform) return trimmed;

  let widthIndex = tokens.findIndex((token) => /^w_\d+$/.test(token));
  if (widthIndex >= 0) {
    if (Number(tokens[widthIndex].slice(2)) > CARD_IMAGE_WIDTH) {
      tokens[widthIndex] = `w_${CARD_IMAGE_WIDTH}`;
    }
  } else {
    const insertAt = tokens[0]?.startsWith("$s_!") ? 1 : 0;
    tokens.splice(insertAt, 0, `w_${CARD_IMAGE_WIDTH}`, "c_limit");
    widthIndex = insertAt;
  }
  if (!tokens.some((token) => token.startsWith("c_"))) {
    tokens.splice(widthIndex + 1, 0, "c_limit");
  }
  if (!tokens.some((token) => token.startsWith("f_"))) tokens.push("f_auto");
  if (!tokens.some((token) => token.startsWith("q_"))) {
    tokens.push("q_auto:good");
  }
  return `https://substackcdn.com/image/fetch/${tokens.join(",")}/${match[2]}`;
}

const cleanText = (value, maxLength) => {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength)
    .trim();
};

const cleanPubDate = (value, now) => {
  if (typeof value !== "string" || value.length > 64) return "";
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return "";
  // Reject implausible dates rather than rendering them; the post itself
  // can still show without a date label.
  if (time < Date.UTC(2000, 0, 1) || time > now + 48 * 60 * 60 * 1000) {
    return "";
  }
  return value.trim();
};

const DATE_LABEL_PATTERN =
  /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}$/;

const clampLimit = (limit, fallback) => {
  const parsed = Math.floor(Number(limit));
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, MAX_POSTS);
};

/**
 * Validates an untrusted post list (parsed feed or cache payload) into the
 * card shape. Entries without a usable title or a trusted post URL are
 * dropped, duplicates collapse, text is length-capped, and untrusted or
 * malformed image/date values are cleared instead of dropping the post.
 * Returns [] for anything that is not a usable list, so callers can keep
 * whatever they already show instead of blanking the section.
 */
export function normalizeSubstackPosts(
  posts,
  { limit = 2, now = Date.now() } = {}
) {
  if (!Array.isArray(posts)) return [];
  const safeLimit = clampLimit(limit, 2);
  const seenUrls = new Set();
  const normalized = [];

  for (const post of posts) {
    if (normalized.length >= safeLimit) break;
    if (!post || typeof post !== "object") continue;
    const title = cleanText(post.title, MAX_TITLE_LENGTH);
    const url = typeof post.url === "string" ? post.url.trim() : "";
    if (!title || !isTrustedPostUrl(url) || seenUrls.has(url)) continue;
    seenUrls.add(url);

    const entry = {
      title,
      url,
      description: cleanText(post.description, MAX_DESCRIPTION_LENGTH),
      pubDate: cleanPubDate(post.pubDate, now),
      image: post.image ? optimizeSubstackImageUrl(post.image) : "",
    };
    // Hardcoded fallback posts carry a preformatted label instead of a
    // pubDate; keep it only when it matches that exact shape.
    if (
      typeof post.dateLabel === "string" &&
      DATE_LABEL_PATTERN.test(post.dateLabel.trim())
    ) {
      entry.dateLabel = post.dateLabel.trim();
    }
    normalized.push(entry);
  }
  return normalized;
}

export function parseSubstackRss(xml, { limit = 3 } = {}) {
  if (!xml || typeof xml !== "string") return [];

  const items = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  // Scan past the limit before filtering, so one malformed or untrusted
  // item near the top cannot crowd out valid posts below it.
  const candidates = items.slice(0, MAX_FEED_ITEMS_SCANNED).map((block) => ({
    title: firstTag(block, "title"),
    url: firstTag(block, "link"),
    description: stripTags(firstTag(block, "description")),
    pubDate: firstTag(block, "pubDate"),
    image: extractPostImage(block),
  }));
  return normalizeSubstackPosts(candidates, { limit: clampLimit(limit, 3) });
}

/**
 * Last-successful-posts cache. The payload is versioned and tied to the
 * feed URL so a publication change invalidates it. There is deliberately
 * no age expiry for display: a stale cache still holds real, once-latest
 * posts, which beats the fixed hardcoded fallback, and every visit still
 * tries the live feed first and replaces the cache on success. The stored
 * timestamp is validated (finite, not from the future) so corrupt payloads
 * are rejected, and the serialized size is capped.
 */
export const SUBSTACK_CACHE_KEY = "riyer8:substack-posts:v1";
const SUBSTACK_CACHE_VERSION = 1;
const MAX_CACHE_BYTES = 16 * 1024;
const MAX_CACHE_RAW_LENGTH = 64 * 1024;

const byteLength = (value) => {
  try {
    return new TextEncoder().encode(value).length;
  } catch {
    return value.length;
  }
};

export function readCachedSubstackPosts(
  storage,
  { feedUrl, limit = 2, now = Date.now() } = {}
) {
  let raw;
  try {
    raw = storage?.getItem(SUBSTACK_CACHE_KEY);
  } catch {
    return []; // Private mode / blocked storage: behave as no cache.
  }
  if (typeof raw !== "string" || !raw || raw.length > MAX_CACHE_RAW_LENGTH) {
    return [];
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return [];
  }
  if (payload.version !== SUBSTACK_CACHE_VERSION) return [];
  if (feedUrl && payload.feedUrl !== feedUrl) return [];
  const { savedAt } = payload;
  if (
    typeof savedAt !== "number" ||
    !Number.isFinite(savedAt) ||
    savedAt <= 0 ||
    savedAt > now + 5 * 60 * 1000
  ) {
    return [];
  }
  if (!Array.isArray(payload.posts) || payload.posts.length > MAX_POSTS) {
    return [];
  }
  return normalizeSubstackPosts(payload.posts, { limit, now });
}

export function writeCachedSubstackPosts(
  storage,
  posts,
  { feedUrl, now = Date.now() } = {}
) {
  const normalized = normalizeSubstackPosts(posts, {
    limit: MAX_POSTS,
    now,
  });
  if (!normalized.length || !storage) return false;

  let kept = normalized;
  let serialized = "";
  while (kept.length) {
    serialized = JSON.stringify({
      version: SUBSTACK_CACHE_VERSION,
      feedUrl: feedUrl || "",
      savedAt: now,
      posts: kept,
    });
    if (byteLength(serialized) <= MAX_CACHE_BYTES) break;
    kept = kept.slice(0, -1);
  }
  if (!kept.length) return false;

  try {
    storage.setItem(SUBSTACK_CACHE_KEY, serialized);
    return true;
  } catch {
    return false; // Quota / private mode: the live posts still display.
  }
}

export const SUBSTACK_FETCH_TIMEOUT_MS = 8000;

/**
 * Fetches and parses the feed with a hard timeout. Resolves only with at
 * least one validated post; network errors, non-2xx responses, oversized
 * bodies, timeouts, and empty/malformed feeds all reject, so the caller
 * keeps showing the cache or hardcoded fallback instead of blanking.
 * An external signal (component unmount) aborts the same request.
 */
export async function fetchSubstackPosts({
  feedUrl,
  limit = 2,
  timeoutMs = SUBSTACK_FETCH_TIMEOUT_MS,
  fetchImpl,
  signal,
} = {}) {
  const doFetch = fetchImpl || globalThis.fetch;
  if (typeof doFetch !== "function" || !feedUrl) {
    throw new Error("Substack feed unavailable");
  }
  const safeTimeout =
    Number.isFinite(timeoutMs) && timeoutMs >= 100
      ? Math.min(timeoutMs, 30000)
      : SUBSTACK_FETCH_TIMEOUT_MS;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, safeTimeout);
  const forwardAbort = () => controller.abort();
  if (signal?.aborted) {
    controller.abort();
  } else if (typeof signal?.addEventListener === "function") {
    signal.addEventListener("abort", forwardAbort, { once: true });
  }

  try {
    const response = await doFetch(feedUrl, { signal: controller.signal });
    if (!response?.ok) {
      throw new Error(`Substack feed ${response?.status ?? "error"}`);
    }
    const xml = await response.text();
    if (typeof xml !== "string" || xml.length > MAX_FEED_BYTES) {
      throw new Error("Substack feed malformed");
    }
    const posts = parseSubstackRss(xml, { limit });
    if (!posts.length) throw new Error("Substack feed empty");
    return posts;
  } catch (error) {
    if (timedOut && !signal?.aborted) {
      const timeoutError = new Error("Substack feed timed out");
      timeoutError.name = "TimeoutError";
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
    if (typeof signal?.removeEventListener === "function") {
      signal.removeEventListener("abort", forwardAbort);
    }
  }
}

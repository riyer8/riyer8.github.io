import { useEffect, useState } from "react";
import {
  FALLBACK_SUBSTACK_POSTS,
  SUBSTACK_FEED_URL,
  formatMonthYear,
} from "./homeFeedData";
import {
  fetchSubstackPosts,
  normalizeSubstackPosts,
  optimizeSubstackImageUrl,
  readCachedSubstackPosts,
  writeCachedSubstackPosts,
} from "./parseSubstackRss";

const toCards = (posts) =>
  posts.map((post) => ({
    title: post.title,
    url: post.url,
    description: post.description || "",
    dateLabel: post.dateLabel || formatMonthYear(post.pubDate),
    image: post.image ? optimizeSubstackImageUrl(post.image) : "",
  }));

const fallbackCards = (limit) => {
  const normalized = normalizeSubstackPosts(FALLBACK_SUBSTACK_POSTS, {
    limit,
  });
  // The hardcoded posts are the last resort and must never blank the
  // section, even if validation rules tighten later.
  return toCards(
    normalized.length ? normalized : FALLBACK_SUBSTACK_POSTS.slice(0, limit)
  );
};

const getStorage = () => {
  try {
    return window.localStorage;
  } catch {
    return null; // Access itself can throw when storage is blocked.
  }
};

/**
 * Latest Substack posts, most resilient first paint to last resort:
 * hardcoded fallback renders immediately (and matches the prerendered
 * HTML), a validated cache of the last successful fetch replaces it, and
 * a fresh fetch replaces both and rewrites the cache. Any failure —
 * timeout, CORS/network error, non-2xx, empty or malformed feed — keeps
 * whatever is already showing, so the Writing section never blanks.
 */
const useSubstackPosts = ({ limit = 2 } = {}) => {
  const parsedLimit = Math.floor(Number(limit));
  const safeLimit =
    Number.isFinite(parsedLimit) && parsedLimit >= 1
      ? Math.min(parsedLimit, 10)
      : 2;
  const [posts, setPosts] = useState(() => fallbackCards(safeLimit));

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const storage = getStorage();

    const cached = readCachedSubstackPosts(storage, {
      feedUrl: SUBSTACK_FEED_URL,
      limit: safeLimit,
    });
    if (cached.length) setPosts(toCards(cached));

    fetchSubstackPosts({
      feedUrl: SUBSTACK_FEED_URL,
      limit: safeLimit,
      signal: controller.signal,
    })
      .then((fresh) => {
        // Cache even if this component just unmounted; only the state
        // update is gated on still being mounted.
        writeCachedSubstackPosts(storage, fresh, {
          feedUrl: SUBSTACK_FEED_URL,
        });
        if (!cancelled) setPosts(toCards(fresh));
      })
      .catch(() => {
        // Keep the cache if one was shown, otherwise the hardcoded
        // fallback. Nothing to surface in the UI for a feed hiccup.
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [safeLimit]);

  return posts;
};

export default useSubstackPosts;

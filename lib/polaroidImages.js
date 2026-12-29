import fs from "node:fs";
import path from "node:path";

/**
 * Intro polaroid pool — server-only (fs), called from app/layout.jsx
 * and threaded down through Providers → HomeLandingScreen →
 * LoadingPolaroids as a prop.
 *
 * CRA auto-discovered these with webpack require.context over
 * src/assets/profile + src/assets/intro (profile first, then intro,
 * keys sorted). This is the Next equivalent: scan the same two
 * folders under public/assets at build time, same extension filter,
 * sorted filenames. Dropping an image into either folder is the
 * whole workflow — no list to update.
 */
const IMAGE_FILE = /\.(png|jpe?g|gif|webp|avif)$/i;
const POOL_DIRS = ["profile", "intro"];

export function listPolaroidImages() {
  const images = [];
  for (const dir of POOL_DIRS) {
    let files;
    try {
      files = fs.readdirSync(path.join(process.cwd(), "public", "assets", dir));
    } catch {
      continue; // folder missing: pool just loses that half, as in CRA
    }
    for (const file of files.sort()) {
      if (IMAGE_FILE.test(file)) images.push(`/assets/${dir}/${file}`);
    }
  }
  return images;
}

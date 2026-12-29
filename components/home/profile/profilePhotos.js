import carouselPhotos from "./aboutCarouselPhotos.json";

/** Map filenames from aboutCarouselPhotos.json to public asset URLs.
 * Ported from CRA src/assets/profile/profilePhotos.js, where these were
 * webpack-bundled imports; in Next they are served from
 * public/assets/profile/. */
export const SRC_BY_FILENAME = {
  "stanford.png": "/assets/profile/stanford.png",
  "katla.png": "/assets/profile/katla.png",
  "palace_dark.jpg": "/assets/profile/palace_dark.jpg",
  "twin_peaks.jpg": "/assets/profile/twin_peaks.jpg",
};

/** Single source of truth: the photo list, alt text and captions all
 * live in aboutCarouselPhotos.json. Both the home sidebar (ProfilePhoto)
 * and the about page (AboutCarousel) read from it, so a caption is
 * entered once here and shows up in both places. Add a photo by adding
 * one entry to the JSON and one map line above. */
const PROFILE_ENTRIES = carouselPhotos.photos.filter(
  (entry) => SRC_BY_FILENAME[entry.file] != null
);

/** Ordered list for cycling profile photos on the home sidebar. */
export const PROFILE_PHOTOS = PROFILE_ENTRIES.map(
  (entry) => SRC_BY_FILENAME[entry.file]
);

/** Caption for each photo above, in the same order. */
export const PROFILE_PHOTO_CAPTIONS = PROFILE_ENTRIES.map((entry) =>
  typeof entry.caption === "string" ? entry.caption : ""
);

/** Alt text for each photo above, in the same order. */
export const PROFILE_PHOTO_ALTS = PROFILE_ENTRIES.map((entry) =>
  typeof entry.alt === "string" && entry.alt ? entry.alt : "Ramya Iyer"
);

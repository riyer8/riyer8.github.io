import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const out = path.join(root, "out");
let pass = 0;
const failures = [];
const check = (name, cond, extra = "") => {
  if (cond) pass += 1;
  else failures.push(`${name} ${extra}`);
};
const read = (rel) => fs.readFileSync(path.join(out, rel), "utf8");
const exists = (rel) => fs.existsSync(path.join(out, rel));

check("out exists (run npm run build first)", fs.existsSync(out));
if (!fs.existsSync(out)) {
  console.error(failures.join("\n"));
  process.exit(1);
}

// Routes
for (const rel of [
  "index.html",
  "ramya/index.html",
  "recent-reads/index.html",
  "deep-dive/index.html",
  "deep-dive/sample-every-feature/index.html",
  "deep-dive/sample-reading-notes/index.html",
  "deep-dive/sample-short-one/index.html",
  "404.html",
  "sitemap.xml",
  "robots.txt",
  "llms.txt",
]) check(`route/file ${rel}`, exists(rel));

const readDirs = fs
  .readdirSync(path.join(out, "recent-reads"), { withFileTypes: true })
  .filter((d) => d.isDirectory());
check("59 recent-reads detail routes", readDirs.length === 59, `got ${readDirs.length}`);

// Sitemap: 62 indexable, no deep-dive
const sitemap = read("sitemap.xml");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
check("sitemap 62 urls", locs.length === 62, `got ${locs.length}`);
check("sitemap excludes deep-dive", !sitemap.includes("deep-dive"));
check("sitemap home", locs.includes("https://riyer8.github.io/"));
check("sitemap ramya", locs.includes("https://riyer8.github.io/ramya/"));
check("sitemap reads lastmod", sitemap.includes("2026-11-17"));

// robots / llms exact-ish
check("robots exact", read("robots.txt").includes("Sitemap: https://riyer8.github.io/sitemap.xml"));
check("llms no deep-dive", !read("llms.txt").includes("deep-dive"));
check("llms profiles", read("llms.txt").includes("ramya_iyer1") || read("llms.txt").includes("Ramya_iyer1"));

// Home copy
const home = read("index.html");
for (const s of [
  "inspired by human connection.",
  "twitter",
  "ramya_iyer1",
  "ramya1@alumni.stanford.edu",
  "Selected builds",
  "nyc-tiny-world",
  "astra-paints",
  "knowledge-bases",
  "cs224r-ofcp",
  "cs229-stockvol",
  "trading_data",
  "all on github",
  "substack",
  "all reads",
  "currently",
  "building safety evals",
  "made with care",
  "Ramya Iyer",
]) check(`home contains ${s}`, home.includes(s));
check("home title", home.includes("<title>Ramya Iyer</title>"));
check("home canonical", home.includes('rel="canonical" href="https://riyer8.github.io/"'));
check("home no deep-dive link", !home.includes("/deep-dive"));
check("home GA", home.includes("G-DZFKV1JFFE"));

// About
const about = read("ramya/index.html");
for (const s of [
  "About | Ramya Iyer",
  "Meet Ramya Iyer.",
  "Things I keep coming back to",
  "take swings early",
  "celebrate openly. criticize privately.",
  "stanford graduation in june 2026.",
]) check(`about contains ${s}`, about.includes(s));
check("about canonical", about.includes("https://riyer8.github.io/ramya/"));

// Reads
const reads = read("recent-reads/index.html");
for (const s of [
  "Recent Reads | Ramya Iyer",
  "Every time I",
  "<strong>20</strong> entries",
  "Mason Wang",
  "Search reading notes",
]) check(`reads contains ${s}`, reads.includes(s));

// Deep dive hidden
const dd = read("deep-dive/index.html");
check("deep-dive noindex", dd.includes("noindex"));
check("deep-dive no canonical", !dd.includes('rel="canonical"'));
check("deep-dive title", dd.includes("Deep Dives | Ramya Iyer"));
for (const slug of ["sample-every-feature", "sample-reading-notes", "sample-short-one"]) {
  const html = read(`deep-dive/${slug}/index.html`);
  check(`${slug} noindex`, html.includes("noindex"));
  check(`${slug} no canonical`, !html.includes('rel="canonical"'));
}
const flagship = read("deep-dive/sample-every-feature/index.html");
check("flagship highlight mark", flagship.includes("dd-highlight") || flagship.includes("<mark"));
check("flagship callout", flagship.includes("dd-callout"));

// 404
const nf = read("404.html");
check("404 copy", nf.includes("daydreaming"));
check("404 noindex", nf.includes("noindex"));
// Next injects its own bare "noindex" meta on not-found; ours must
// also be present so the effective directives are noindex, nofollow.
check("404 robots noindex,nofollow", nf.includes('content="noindex, nofollow"'));
check("about twitter:image:alt", about.includes('name="twitter:image:alt"'));
check("reads twitter:image:alt", reads.includes('name="twitter:image:alt"'));
check("reads json-ld id", reads.includes('id="page-structured-data"'));
const firstReadSlug = readDirs[0].name;
const firstRead = read(`recent-reads/${firstReadSlug}/index.html`);
check("read detail json-ld id", firstRead.includes('id="page-structured-data"'));
// Alt is required only when the twitter:image is the default
// pageIcon (custom entry images intentionally carry no alt).
const firstReadTwitterImage =
  firstRead.match(/name="twitter:image" content="([^"]+)"/)?.[1] || "";
check(
  "read detail twitter:image:alt (default image)",
  !firstReadTwitterImage.endsWith("/assets/pageIcon.png") ||
    firstRead.includes('name="twitter:image:alt"')
);

// Counts from source data
const essay = fs.readFileSync(path.join(root, "lib/bookshelf/data/essayData.js"), "utf8");
check("essay data present", essay.length > 1000);

console.log(`parity-check: ${pass} passed, ${failures.length} failed`);
if (failures.length) {
  console.error(failures.map((f) => `FAIL ${f}`).join("\n"));
  process.exit(1);
}

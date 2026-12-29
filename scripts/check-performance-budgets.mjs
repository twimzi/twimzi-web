import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { getWebVitalRating } from "../src/lib/analytics/web-vitals.mjs";

const BUILD_DIR = resolve(".next");
const PUBLIC_DIR = resolve("public");
const MAX_TOTAL_CLIENT_JS_GZIP_BYTES = 1_000_000;
const MAX_SINGLE_CHUNK_GZIP_BYTES = 100_000;
const MAX_PUBLIC_IMAGE_BYTES = 2_000_000;
const MAX_FONT_BYTES = 250_000;
const CORE_WEB_VITAL_TARGETS = [
  { name: "LCP", metric: "lcp_ms", target: 2500, next: 2501, unit: "ms" },
  { name: "CLS", metric: "cls", target: 0.1, next: 0.101, unit: "" },
  { name: "INP", metric: "inp_ms", target: 200, next: 201, unit: "ms" },
];

function walk(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function formatBytes(value) {
  return (value / 1024).toFixed(1) + " KiB";
}

for (const vital of CORE_WEB_VITAL_TARGETS) {
  if (getWebVitalRating(vital.metric, vital.target) !== "good"
    || getWebVitalRating(vital.metric, vital.next) !== "needs-improvement") {
    throw new Error(vital.name + " field target does not match its Core Web Vitals rating thresholds.");
  }
}
console.log("Core Web Vitals field targets: LCP <= 2500ms, CLS <= 0.10, INP <= 200ms.");

const chunkFiles = walk(join(BUILD_DIR, "static", "chunks")).filter((path) => path.endsWith(".js"));
if (!chunkFiles.length) throw new Error("No client JavaScript chunks found after production build.");

let totalJsGzip = 0;
let largestChunk = { path: "", size: 0 };
for (const path of chunkFiles) {
  const size = gzipSync(readFileSync(path), { level: 9 }).byteLength;
  totalJsGzip += size;
  if (size > largestChunk.size) largestChunk = { path, size };
  if (size > MAX_SINGLE_CHUNK_GZIP_BYTES) {
    console.error("FAIL oversized JavaScript chunk " + relative(BUILD_DIR, path) + ": " + formatBytes(size));
    process.exitCode = 1;
  }
}
console.log("Client JavaScript: " + chunkFiles.length + " chunks, " + formatBytes(totalJsGzip) + " gzip total.");
console.log("Largest JS chunk: " + relative(BUILD_DIR, largestChunk.path) + " (" + formatBytes(largestChunk.size) + ").");
if (totalJsGzip > MAX_TOTAL_CLIENT_JS_GZIP_BYTES) {
  console.error("FAIL total client JS exceeds " + formatBytes(MAX_TOTAL_CLIENT_JS_GZIP_BYTES));
  process.exitCode = 1;
}

const imageFiles = walk(PUBLIC_DIR).filter((path) => /\.(?:png|jpe?g|webp|avif|gif)$/i.test(path));
for (const path of imageFiles) {
  const size = statSync(path).size;
  if (size > MAX_PUBLIC_IMAGE_BYTES) {
    console.error("FAIL oversized public image " + relative(PUBLIC_DIR, path) + ": " + formatBytes(size));
    process.exitCode = 1;
  }
}
console.log("Checked " + imageFiles.length + " public raster images (max " + formatBytes(MAX_PUBLIC_IMAGE_BYTES) + " each).");

const fontFiles = walk(join(BUILD_DIR, "static", "media")).filter((path) => /\.(?:woff2?|ttf|otf)$/i.test(path))
  .concat(walk(join(PUBLIC_DIR, "fonts")).filter((path) => /\.(?:woff2?|ttf|otf)$/i.test(path)));
for (const path of fontFiles) {
  const size = statSync(path).size;
  if (size > MAX_FONT_BYTES) {
    console.error("FAIL oversized font " + relative(process.cwd(), path) + ": " + formatBytes(size));
    process.exitCode = 1;
  }
}
console.log("Checked " + fontFiles.length + " font files (max " + formatBytes(MAX_FONT_BYTES) + " each).");

if (process.exitCode) process.exit(process.exitCode);
console.log("Performance bundle and static-asset budgets passed.");

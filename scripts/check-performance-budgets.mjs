import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const BUILD_DIR = resolve(".next");
const PUBLIC_DIR = resolve("public");
const MAX_INITIAL_JS_GZIP_BYTES = 400 * 1024;
const MAX_CRITICAL_ROUTE_JS_GZIP_BYTES = 250 * 1024;
const MAX_PUBLIC_IMAGE_BYTES = 2_000_000;
const MAX_FONT_BYTES = 250_000;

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

function collectGzipBytes(files) {
  const unique = [...new Set(files)].filter((file) => file.endsWith(".js"));
  return unique.reduce((total, file) => {
    const absolute = resolve(BUILD_DIR, file.replace(/^\/+/, ""));
    if (!existsSync(absolute)) throw new Error("Missing emitted JS chunk: " + file);
    return total + gzipSync(readFileSync(absolute), { level: 9 }).byteLength;
  }, 0);
}

const manifestPath = join(BUILD_DIR, "app-build-manifest.json");
if (!existsSync(manifestPath)) throw new Error("Next.js app-build-manifest.json is missing after build.");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const pages = manifest.pages ?? {};
const rootFiles = [...(manifest.rootMainFiles ?? []), ...(manifest.polyfillFiles ?? [])];

const criticalRoutes = [
  { route: "/", manifestKey: "/page" },
  { route: "/businesses", manifestKey: "/businesses/page" },
  { route: "/products", manifestKey: "/products/page" },
  { route: "/services", manifestKey: "/services/page" },
  { route: "/add-business", manifestKey: "/add-business/page" },
];

let failed = false;
const sharedGzip = collectGzipBytes(rootFiles);
console.log("Shared initial JavaScript (gzip): " + formatBytes(sharedGzip));
if (sharedGzip > MAX_INITIAL_JS_GZIP_BYTES) {
  console.error("FAIL shared JS exceeds " + formatBytes(MAX_INITIAL_JS_GZIP_BYTES));
  failed = true;
}

for (const item of criticalRoutes) {
  const routeFiles = pages[item.manifestKey];
  if (!Array.isArray(routeFiles)) {
    console.error("FAIL missing route bundle in app-build-manifest: " + item.manifestKey);
    failed = true;
    continue;
  }
  const gzipBytes = collectGzipBytes([...rootFiles, ...routeFiles]);
  console.log(item.route + " initial JavaScript (gzip): " + formatBytes(gzipBytes));
  if (gzipBytes > MAX_CRITICAL_ROUTE_JS_GZIP_BYTES) {
    console.error("FAIL " + item.route + " exceeds " + formatBytes(MAX_CRITICAL_ROUTE_JS_GZIP_BYTES));
    failed = true;
  }
}

const imageFiles = walk(PUBLIC_DIR).filter((path) => /\.(?:png|jpe?g|webp|avif|gif)$/i.test(path));
for (const path of imageFiles) {
  const size = statSync(path).size;
  if (size > MAX_PUBLIC_IMAGE_BYTES) {
    console.error("FAIL oversized public image " + relative(PUBLIC_DIR, path) + ": " + formatBytes(size));
    failed = true;
  }
}
console.log("Checked " + imageFiles.length + " public raster images (max " + formatBytes(MAX_PUBLIC_IMAGE_BYTES) + " each).");

const fontFiles = walk(join(BUILD_DIR, "static", "media")).filter((path) => /\.(?:woff2?|ttf|otf)$/i.test(path))
  .concat(walk(join(PUBLIC_DIR, "fonts")).filter((path) => /\.(?:woff2?|ttf|otf)$/i.test(path)));
for (const path of fontFiles) {
  const size = statSync(path).size;
  if (size > MAX_FONT_BYTES) {
    console.error("FAIL oversized font " + relative(process.cwd(), path) + ": " + formatBytes(size));
    failed = true;
  }
}
console.log("Checked " + fontFiles.length + " font files (max " + formatBytes(MAX_FONT_BYTES) + " each).");

if (failed) process.exit(1);
console.log("Performance bundle and static-asset budgets passed.");

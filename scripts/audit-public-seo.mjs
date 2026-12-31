#!/usr/bin/env node
import { writeFile } from "node:fs/promises";

const base = new URL(process.env.AUDIT_BASE_URL || "https://www.twimzi.com");
const timeoutMs = Number(process.env.AUDIT_TIMEOUT_MS || 15000);
const concurrency = Math.max(2, Math.min(20, Number(process.env.AUDIT_CONCURRENCY || 10)));
const report = { baseUrl: base.origin, startedAt: new Date().toISOString(), sitemapUrls: 0, pagesChecked: 0, internalLinksChecked: 0, stylesheetsChecked: 0, imagesChecked: 0, errors: [], warnings: [], pages: [] };

function decodeXml(value) {
  return value.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}
function getAttr(tag, name) {
  const pattern = new RegExp(name + "\\s*=\\s*[\\\"']([^\\\"']+)[\\\"']", "i");
  const match = tag.match(pattern);
  return match?.[1] ? decodeXml(match[1]) : null;
}
function internalUrl(value, source = base) {
  if (!value || /^(?:#|mailto:|tel:|javascript:|data:|blob:)/i.test(value)) return null;
  try {
    const url = new URL(decodeXml(value), source);
    if (url.origin !== base.origin || !["http:", "https:"].includes(url.protocol)) return null;
    url.hash = "";
    return url;
  } catch { return null; }
}
function absoluteImageUrl(value, source = base) {
  if (!value || /^(?:data:|blob:|javascript:)/i.test(value)) return null;
  try {
    const url = new URL(decodeXml(value), source);
    return ["http:", "https:"].includes(url.protocol) ? url : null;
  } catch { return null; }
}
async function request(url, options = {}) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs), headers: { "user-agent": "TwimziPublicSEOAudit/1.0", ...(options.headers || {}) } });
}
async function runPool(items, worker) {
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      try { await worker(items[index]); }
      catch (error) { report.errors.push({ type: "request_exception", url: String(items[index]), message: String(error) }); }
    }
  }));
}

const robotsUrl = new URL("/robots.txt", base);
const robotsResponse = await request(robotsUrl);
if (!robotsResponse.ok) report.errors.push({ type: "robots_http", url: robotsUrl.href, status: robotsResponse.status });
else {
  const robotsText = await robotsResponse.text();
  if (!/^Sitemap:\s*https:\/\/www\.twimzi\.com\/sitemap\.xml\s*$/im.test(robotsText)) report.errors.push({ type: "robots_missing_sitemap_directive", url: robotsUrl.href });
}
const sitemapUrl = new URL("/sitemap.xml", base);
const sitemapResponse = await request(sitemapUrl);
if (!sitemapResponse.ok) {
  report.errors.push({ type: "sitemap_http", url: sitemapUrl.href, status: sitemapResponse.status });
} else {
  const xml = await sitemapResponse.text();
  const sitemapUrls = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map(match => decodeXml(match[1].trim()));
  report.sitemapUrls = sitemapUrls.length;
  if (new Set(sitemapUrls).size !== sitemapUrls.length) report.errors.push({ type: "duplicate_sitemap_urls", count: sitemapUrls.length - new Set(sitemapUrls).size });
  if (!sitemapUrls.length) report.errors.push({ type: "empty_sitemap", url: sitemapUrl.href });

  const internalLinks = new Set();
  const canonicalTargets = new Set();
  const stylesheets = new Set();
  const images = new Set();

  await runPool(sitemapUrls, async rawUrl => {
    const target = internalUrl(rawUrl);
    if (!target) { report.errors.push({ type: "foreign_or_invalid_sitemap_url", url: rawUrl }); return; }
    const response = await request(target, { redirect: "manual" });
    if (response.status >= 300 && response.status < 400) {
      report.errors.push({ type: "sitemap_redirect", url: rawUrl, status: response.status, location: response.headers.get("location") });
      return;
    }
    if (!response.ok) { report.errors.push({ type: "sitemap_http_error", url: rawUrl, status: response.status }); return; }
    if (!(response.headers.get("content-type") || "").includes("text/html")) {
      report.errors.push({ type: "sitemap_not_html", url: rawUrl, contentType: response.headers.get("content-type") });
      return;
    }
    const html = await response.text();
    report.pagesChecked++;
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "").trim() || "";
    const metaTags = [...html.matchAll(/<meta\b[^>]*>/gi)].map(match => match[0]);
    const descriptionTag = metaTags.find(tag => (getAttr(tag, "name") || "").toLowerCase() === "description");
    const robotsTag = metaTags.find(tag => (getAttr(tag, "name") || "").toLowerCase() === "robots");
    const description = descriptionTag ? getAttr(descriptionTag, "content") || "" : "";
    const robots = ((robotsTag ? (getAttr(robotsTag, "content") || "") : "") + "," + (response.headers.get("x-robots-tag") || "")).toLowerCase();
    const canonicalTag = [...html.matchAll(/<link\b[^>]*>/gi)].map(match => match[0]).find(tag => (getAttr(tag, "rel") || "").toLowerCase().split(/\s+/).includes("canonical"));
    const canonical = canonicalTag ? getAttr(canonicalTag, "href") : null;
    if (/\bnoindex\b/i.test(robots)) report.errors.push({ type: "noindex_in_sitemap", url: rawUrl, robots });
    if (!title) report.errors.push({ type: "missing_title", url: rawUrl });
    else if (title.length < 15) report.warnings.push({ type: "short_title", url: rawUrl, length: title.length });
    if (!description) report.errors.push({ type: "missing_description", url: rawUrl });
    else if (description.length < 70) report.warnings.push({ type: "short_description", url: rawUrl, length: description.length });
    if (!canonical) report.errors.push({ type: "missing_canonical", url: rawUrl });
    else {
      const canonicalUrl = internalUrl(canonical, target);
      if (!canonicalUrl) report.errors.push({ type: "invalid_canonical", url: rawUrl, canonical });
      else {
        canonicalTargets.add(canonicalUrl.href);
        if (canonicalUrl.href !== target.href) report.errors.push({ type: "canonical_mismatch", url: rawUrl, canonical: canonicalUrl.href });
      }
    }
    for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
      const tag = match[0];
      if ((getAttr(tag, "rel") || "").toLowerCase().split(/\s+/).includes("stylesheet")) {
        const href = getAttr(tag, "href");
        if (href) stylesheets.add(new URL(href, target).href);
      }
    }
    for (const match of html.matchAll(/<a\b[^>]*>/gi)) {
      const url = internalUrl(getAttr(match[0], "href"), target);
      if (url && !url.pathname.startsWith("/api/")) internalLinks.add(url.href);
    }
    for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
      const tag = match[0];
      const src = absoluteImageUrl(getAttr(tag, "src"), target);
      if (src) images.add(src.href);
      const srcset = getAttr(tag, "srcset");
      if (srcset) {
        for (const candidate of srcset.split(",")) {
          const candidateUrl = absoluteImageUrl(candidate.trim().split(/\s+/)[0], target);
          if (candidateUrl) images.add(candidateUrl.href);
        }
      }
    }
    report.pages.push({ url: rawUrl, status: response.status, titleLength: title.length, descriptionLength: description.length, canonical, noindex: /\bnoindex\b/i.test(robots) });
  });

  report.internalLinksChecked = internalLinks.size;
  await runPool([...internalLinks], async url => {
    const response = await request(url, { redirect: "manual" });
    if (response.status >= 300 && response.status < 400) report.errors.push({ type: "internal_link_redirect", url, status: response.status, location: response.headers.get("location") });
    else if (!response.ok) report.errors.push({ type: "broken_internal_link", url, status: response.status });
    await response.body?.cancel();
  });

  await runPool([...canonicalTargets], async url => {
    const response = await request(url, { redirect: "manual" });
    if (response.status >= 300 && response.status < 400) report.errors.push({ type: "canonical_redirect", url, status: response.status, location: response.headers.get("location") });
    else if (!response.ok) report.errors.push({ type: "canonical_http_error", url, status: response.status });
    await response.body?.cancel();
  });

  report.stylesheetsChecked = stylesheets.size;
  await runPool([...stylesheets], async url => {
    const response = await request(url, { redirect: "manual" });
    const contentType = response.headers.get("content-type") || "";
    if (response.status >= 300 && response.status < 400) report.errors.push({ type: "stylesheet_redirect", url, status: response.status, location: response.headers.get("location") });
    else if (!response.ok) report.errors.push({ type: "stylesheet_http", url, status: response.status });
    else if (!/text\/css/i.test(contentType)) report.errors.push({ type: "stylesheet_content_type", url, contentType });
    await response.body?.cancel();
  });

  report.imagesChecked = images.size;
  await runPool([...images], async url => {
    try {
      const response = await request(url, { redirect: "manual" });
      const isExternal = new URL(url).origin !== base.origin;
      if (response.status >= 300 && response.status < 400) {
        (isExternal ? report.warnings : report.errors).push({ type: isExternal ? "external_image_redirect" : "image_redirect", url, status: response.status });
      } else if (!response.ok) {
        (isExternal ? report.warnings : report.errors).push({ type: isExternal ? "external_image_unavailable" : "broken_image", url, status: response.status });
      }
      const bytes = Number(response.headers.get("content-length") || 0);
      if (bytes > 500 * 1024) report.warnings.push({ type: "large_image", url, bytes });
      await response.body?.cancel();
    } catch (error) {
      const isExternal = new URL(url).origin !== base.origin;
      const entry = { type: "image_request_unverified", url, message: String(error) };
      (isExternal ? report.warnings : report.errors).push(entry);
    }
  });
}
report.finishedAt = new Date().toISOString();
report.errorCount = report.errors.length;
report.warningCount = report.warnings.length;
await writeFile("seo-audit-report.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify({ baseUrl: report.baseUrl, sitemapUrls: report.sitemapUrls, pagesChecked: report.pagesChecked, internalLinksChecked: report.internalLinksChecked, stylesheetsChecked: report.stylesheetsChecked, imagesChecked: report.imagesChecked, errorCount: report.errorCount, warningCount: report.warningCount, errors: report.errors.slice(0, 100), warnings: report.warnings.slice(0, 100) }, null, 2));
if (report.errors.length) process.exitCode = 1;

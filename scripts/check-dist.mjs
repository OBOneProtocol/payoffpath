// Scans the production build for anything that could send data off the
// device: remote URLs, analytics or tracking hosts, and browser network APIs
// the app has no reason to use. Run it after `npm run build`.
//
//   node scripts/check-dist.mjs [dist-dir]
//
// Exits 1 and lists each finding by file if anything turns up.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const distDir = process.argv[2] ?? "dist";

// URLs that appear in bundled library code but are never requested:
// XML namespace identifiers and links inside error message text.
const ALLOWED_URL_PREFIXES = [
  "http://www.w3.org/", // SVG, XLink, XHTML, MathML and XML namespaces
  "https://react.dev/errors/", // React's minified error messages
  "https://redux.js.org/Errors", // Redux error messages
  "https://redux-toolkit.js.org/Errors", // Redux Toolkit error messages
  "https://bit.ly/3cXEKWf", // Immer's minified error message
];

// Browser APIs that send data somewhere. The app uses none of them.
const FORBIDDEN_APIS = ["sendBeacon", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts"];

// Common analytics, tracking and error-reporting hosts and globals.
const FORBIDDEN_TRACKERS = [
  "google-analytics",
  "googletagmanager",
  "gtag(",
  "plausible.io",
  "posthog",
  "sentry",
  "mixpanel",
  "segment.io",
  "segment.com",
  "hotjar",
  "clarity.ms",
  "amplitude.com",
  "heap.io",
  "datadoghq",
  "newrelic",
  "fullstory",
];

const SCANNED_EXTENSIONS = new Set([".html", ".js", ".mjs", ".css", ".svg", ".json", ".webmanifest"]);

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

let files;
try {
  files = listFiles(distDir).filter((file) => SCANNED_EXTENSIONS.has(extname(file)));
} catch {
  console.error(`No build output at ${distDir}. Run npm run build first.`);
  process.exit(1);
}
if (files.length === 0) {
  console.error(`No files to scan in ${distDir}.`);
  process.exit(1);
}

const findings = [];

for (const file of files) {
  const text = readFileSync(file, "utf8");
  const name = relative(distDir, file);

  for (const match of text.matchAll(/(?:https?|wss?):\/\/[^\s"'`<>)\\]+/gi)) {
    const url = match[0];
    if (!ALLOWED_URL_PREFIXES.some((prefix) => url.startsWith(prefix))) {
      findings.push(`${name}: remote URL ${url}`);
    }
  }

  for (const api of FORBIDDEN_APIS) {
    if (text.includes(api)) findings.push(`${name}: network API ${api}`);
  }

  const lower = text.toLowerCase();
  for (const tracker of FORBIDDEN_TRACKERS) {
    if (lower.includes(tracker)) findings.push(`${name}: tracker reference ${tracker}`);
  }

  if (extname(file) === ".html") {
    // Every script, stylesheet and icon must come from this site.
    for (const match of text.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
      const target = match[1];
      if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(target)) {
        findings.push(`${name}: external resource ${target}`);
      }
    }
  }
}

const BASE_PATH = "/payoffpath/";

const indexHtml = files.find((file) => relative(distDir, file) === "index.html");
if (!indexHtml) {
  findings.push("index.html: missing");
} else {
  const html = readFileSync(indexHtml, "utf8");
  const csp = html.match(/<meta\b[^>]*http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*>/i);
  if (!csp) {
    findings.push("index.html: Content-Security-Policy meta tag is missing");
  } else if (!/connect-src (?:'none'|&#39;none&#39;)/.test(csp[0])) {
    findings.push("index.html: Content-Security-Policy with connect-src 'none' is missing");
  }

  // The hosted build lives under /payoffpath/, so root-relative asset paths
  // that skip the prefix would 404 there.
  for (const match of html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    const target = match[1];
    if (target.startsWith("/") && !target.startsWith("//") && !target.startsWith(BASE_PATH)) {
      findings.push(`index.html: asset path ${target} does not start with ${BASE_PATH}`);
    }
  }
}

if (findings.length > 0) {
  console.error(`Build output check failed (${findings.length}):`);
  for (const finding of findings) console.error(`  ${finding}`);
  process.exit(1);
}

console.log(`Build output check passed: ${files.length} files, no remote URLs, trackers or network APIs.`);

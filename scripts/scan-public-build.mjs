import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(".next/static");
const findings = [];
const secretPatterns = [
  ["Supabase secret key", /sb_secret_[A-Za-z0-9_-]{20,}/g],
  ["Live payment secret", /sk_live_[A-Za-z0-9]{20,}/g],
  ["GitHub access token", /gh[pousr]_[A-Za-z0-9]{30,}/g],
  ["Private key material", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g],
];

async function walk(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error && error.code === "ENOENT") return;
    throw error;
  }

  for (const entry of entries) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(filePath);
      continue;
    }
    if (!entry.isFile()) continue;

    if (entry.name.endsWith(".map")) {
      findings.push({ file: filePath, issue: "Unexpected public source map" });
      continue;
    }
    if (!/\.(?:js|mjs|cjs|css|json)$/.test(entry.name)) continue;

    const content = await readFile(filePath, "utf8");
    for (const [label, pattern] of secretPatterns) {
      if (pattern.test(content)) {
        findings.push({ file: filePath, issue: label });
        pattern.lastIndex = 0;
      }
    }
  }
}

const rootStats = await stat(".next").catch(() => null);
if (!rootStats?.isDirectory()) {
  throw new Error("Production build output .next was not found. Run npm run build first.");
}

await walk(root);

if (findings.length > 0) {
  for (const finding of findings) {
    process.stderr.write(`[security-scan] ${finding.issue}: ${finding.file}\n`);
  }
  process.exitCode = 1;
} else {
  process.stdout.write("Public build scan passed: no configured secret patterns or public source maps found.\n");
}

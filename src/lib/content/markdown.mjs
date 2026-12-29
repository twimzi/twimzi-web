const SAFE_LINK = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;
export function parseInlineMarkdown(input) {
  const text = String(input ?? "");
  const pattern = /(\[[^\]]+\]\((?:https?:\/\/|mailto:|tel:|\/(?!\/)|#)[^)]+\)|<https?:\/\/[^>\s]+>|https?:\/\/[^\s<>]+|`[^`\n]+`|\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|~~[^~]+~~)/g;
  const tokens = []; let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0, raw = match[0];
    if (index > cursor) tokens.push({ type: "text", text: text.slice(cursor, index) });
    const link = raw.match(/^\[([^\]]+)\]\((.+)\)$/);
    const auto = raw.match(/^<((?:https?:\/\/)[^>]+)>$/i);
    if (link || auto || /^https?:\/\//i.test(raw)) {
      const href = link?.[2] ?? auto?.[1] ?? raw.replace(/[.,!?;:]+$/, "");
      if (SAFE_LINK.test(href)) tokens.push({ type: "link", text: link?.[1] ?? href, href });
      else tokens.push({ type: "text", text: raw });
    } else if (raw.startsWith("`")) tokens.push({ type: "code", text: raw.slice(1, -1) });
    else if (raw.startsWith("**") || raw.startsWith("__")) tokens.push({ type: "strong", text: raw.slice(2, -2) });
    else if (raw.startsWith("~~")) tokens.push({ type: "delete", text: raw.slice(2, -2) });
    else tokens.push({ type: "em", text: raw.slice(1, -1) });
    cursor = index + raw.length;
  }
  if (cursor < text.length) tokens.push({ type: "text", text: text.slice(cursor) });
  return tokens;
}
function cells(line) { return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim()); }
function isDivider(line) { return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim()); }
function startsBlock(lines, index) {
  const line = lines[index] ?? "";
  return /^#{1,6}\s+/.test(line) || /^\x60\x60\x60/.test(line) || /^>\s?/.test(line) ||
    /^[-*+]\s+/.test(line) || /^\d+[.)]\s+/.test(line) || /^([-*_]\s*){3,}$/.test(line.trim()) ||
    (index + 1 < lines.length && line.includes("|") && isDivider(lines[index + 1]));
}
export function parseMarkdown(content) {
  const lines = String(content ?? "").replace(/\r\n?/g, "\n").split("\n"), blocks = []; let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }
    if (line.startsWith("```")) {
      const language = line.slice(3).trim(); i++; const code = [];
      while (i < lines.length && !lines[i].trim().startsWith("```")) code.push(lines[i++]);
      if (i < lines.length) i++;
      blocks.push({ type: "code", language, text: code.join("\n") }); continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) { blocks.push({ type: "heading", level: heading[1].length, tokens: parseInlineMarkdown(heading[2]) }); i++; continue; }
    if (/^([-*_]\s*){3,}$/.test(line)) { blocks.push({ type: "rule" }); i++; continue; }
    if (i + 1 < lines.length && line.includes("|") && isDivider(lines[i + 1])) {
      const headers = cells(line); i += 2; const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) rows.push(cells(lines[i++]));
      blocks.push({ type: "table", headers, rows }); continue;
    }
    if (/^>\s?/.test(line)) {
      const quote = []; while (i < lines.length && /^>\s?/.test(lines[i].trim())) quote.push(lines[i++].trim().replace(/^>\s?/, ""));
      blocks.push({ type: "quote", tokens: parseInlineMarkdown(quote.join(" ")) }); continue;
    }
    if (/^[-*+]\s+/.test(line)) {
      const items = []; while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) items.push(parseInlineMarkdown(lines[i++].trim().replace(/^[-*+]\s+/, "")));
      blocks.push({ type: "ul", items }); continue;
    }
    if (/^\d+[.)]\s+/.test(line)) {
      const items = []; while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) items.push(parseInlineMarkdown(lines[i++].trim().replace(/^\d+[.)]\s+/, "")));
      blocks.push({ type: "ol", items }); continue;
    }
    const paragraph = [line]; i++;
    while (i < lines.length && lines[i].trim() && !startsBlock(lines, i)) paragraph.push(lines[i++].trim());
    blocks.push({ type: "paragraph", tokens: parseInlineMarkdown(paragraph.join(" ")) });
  }
  return blocks;
}
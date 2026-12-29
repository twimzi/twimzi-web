import test from "node:test";
import assert from "node:assert/strict";
import { parseInlineMarkdown, parseMarkdown } from "./markdown.mjs";
test("parses headings, paragraphs, emphasis, links, lists, quotes, tables and fenced code", () => {
 const blocks = parseMarkdown("# Title\n\nA **bold** and *italic* paragraph with [safe link](https://example.com).\n\n- One\n- Two\n\n> A quote\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```js\nconst ok = true;\n```");
 assert.deepEqual(blocks.map(x => x.type), ["heading","paragraph","ul","quote","table","code"]);
 assert.equal(blocks[1].tokens.find(x => x.type === "strong").text, "bold");
 assert.equal(blocks[1].tokens.find(x => x.type === "link").href, "https://example.com");
 assert.equal(blocks[4].rows[0][1], "2");
});
test("unsafe schemes and protocol-relative URLs remain inert text", () => {
 const tokens = parseInlineMarkdown("[bad](javascript:alert(1)) [bad2](data:text/html,x) [ok](/businesses) //evil.example");
 assert.equal(tokens.filter(x => x.type === "link").length, 1);
 assert.ok(tokens.some(x => x.type === "text" && x.text.includes("javascript:")));
});
export type InlineToken = { type: "text" | "strong" | "em" | "delete" | "code" | "link"; text: string; href?: string };
export type MarkdownBlock =
 | { type: "heading"; level: number; tokens: InlineToken[] }
 | { type: "paragraph" | "quote"; tokens: InlineToken[] }
 | { type: "ul" | "ol"; items: InlineToken[][] }
 | { type: "code"; language: string; text: string }
 | { type: "rule" }
 | { type: "table"; headers: string[]; rows: string[][] };
export function parseInlineMarkdown(input: string): InlineToken[];
export function parseMarkdown(content: string): MarkdownBlock[];
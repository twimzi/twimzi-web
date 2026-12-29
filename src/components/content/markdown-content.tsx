import type { ReactNode } from "react";
import { parseMarkdown, type InlineToken, type MarkdownBlock } from "@/lib/content/markdown.mjs";
function Inline({ tokens }: { tokens: InlineToken[] }) {
 return <>{tokens.map((token, i) => {
  if (token.type === "strong") return <strong key={i}>{token.text}</strong>;
  if (token.type === "em") return <em key={i}>{token.text}</em>;
  if (token.type === "delete") return <del key={i}>{token.text}</del>;
  if (token.type === "code") return <code key={i} className="rounded bg-slate-100 px-1.5 py-0.5">{token.text}</code>;
  if (token.type === "link" && token.href) { const external = /^https?:\/\//i.test(token.href); return <a key={i} href={token.href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="break-words font-semibold text-[#1879FD] underline underline-offset-4">{token.text}</a>; }
  return <span key={i}>{token.text}</span>;
 })}</>;
}
export default function MarkdownContent({ content, className = "" }: { content: string; className?: string }) {
 return <div className={`twimzi-markdown-content ${className}`.trim()}>{parseMarkdown(content).map((block: MarkdownBlock, i): ReactNode => {
  if (block.type === "heading") { const child = <Inline tokens={block.tokens}/>; const cls = "mt-8 mb-4 font-bold leading-tight text-[#263d70]"; switch(block.level) { case 1: case 2: return <h2 key={i} className={cls+" text-2xl"}>{child}</h2>; case 3: return <h3 key={i} className={cls+" text-xl"}>{child}</h3>; case 4: return <h4 key={i} className={cls+" text-lg"}>{child}</h4>; case 5: return <h5 key={i} className={cls+" text-base"}>{child}</h5>; default: return <h6 key={i} className={cls+" text-sm"}>{child}</h6>; } }
  if (block.type === "paragraph") return <p key={i} className="my-5 text-[1.02rem] leading-8 text-slate-700"><Inline tokens={block.tokens}/></p>;
  if (block.type === "quote") return <blockquote key={i} className="my-7 border-l-4 border-[#1879FD] bg-blue-50 px-5 py-4 leading-8 text-slate-700"><Inline tokens={block.tokens}/></blockquote>;
  if (block.type === "ul" || block.type === "ol") { const Tag = block.type; return <Tag key={i} className={block.type === "ul" ? "my-6 list-disc pl-6 space-y-2" : "my-6 list-decimal pl-6 space-y-2"}>{block.items.map((item, j) => <li key={j} className="text-base leading-8 text-slate-700"><Inline tokens={item}/></li>)}</Tag>; }
  if (block.type === "code") return <pre key={i} className="my-5 overflow-x-auto rounded-xl bg-slate-950 p-4 text-sm leading-6 text-slate-100"><code>{block.text}</code></pre>;
  if (block.type === "rule") return <hr key={i} className="my-8 border-slate-200"/>;
  if (block.type === "table") return <div key={i} className="my-6 overflow-x-auto"><table className="w-full border-collapse text-left text-sm"><thead><tr>{block.headers.map((c,j)=><th key={j} className="border-b border-slate-300 px-3 py-2 font-bold">{c}</th>)}</tr></thead><tbody>{block.rows.map((row,j)=><tr key={j}>{block.headers.map((_,k)=><td key={k} className="border-b border-slate-100 px-3 py-2">{row[k] ?? ""}</td>)}</tr>)}</tbody></table></div>;
  return null;
 })}</div>;
}
import test from "node:test";
import assert from "node:assert/strict";
import { absoluteShareUrl, shareOrCopy } from "./share.mjs";
test("normalizes relative share links to the canonical production origin", () => {
 assert.equal(absoluteShareUrl("/news/story", "https://www.twimzi.com"), "https://www.twimzi.com/news/story");
});
test("uses native share when available and clipboard when it is not", async () => {
 let shared = null, copied = null;
 const native = await shareOrCopy({ share: async data => { shared = data; }, clipboard: { writeText: async value => { copied = value; } }, title:"Title", text:"Summary", url:"https://www.twimzi.com/blog/post" });
 assert.equal(native.status, "shared"); assert.equal(shared.url, "https://www.twimzi.com/blog/post"); assert.equal(copied, null);
 const fallback = await shareOrCopy({ clipboard: { writeText: async value => { copied = value; } }, title:"Title", url:"https://www.twimzi.com/news/post" });
 assert.equal(fallback.status, "copied"); assert.equal(copied, "https://www.twimzi.com/news/post");
});
test("returns a usable manual-copy state when clipboard access is unavailable", async () => {
 const result = await shareOrCopy({ clipboard: { writeText: async () => { throw new Error("blocked"); } }, url:"https://www.twimzi.com/a" });
 assert.equal(result.status, "manual-copy");
});

test("returns manual-copy when the clipboard API is absent", async () => {
 const result = await shareOrCopy({ url: "https://www.twimzi.com/blog/post" });
 assert.equal(result.status, "manual-copy");
 assert.equal(result.url, "https://www.twimzi.com/blog/post");
});

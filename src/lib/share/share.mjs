export function absoluteShareUrl(value, origin) {
  try { return new URL(value, origin).toString(); } catch { return origin; }
}
export async function shareOrCopy({ share, clipboard, title, text, url }) {
  if (typeof share === "function") {
    try { await share({ title, text, url }); return { status: "shared", url }; }
    catch (error) { if (error && error.name === "AbortError") return { status: "cancelled", url }; }
  }
  try { await clipboard.writeText(url); return { status: "copied", url }; }
  catch { return { status: "manual-copy", url }; }
}
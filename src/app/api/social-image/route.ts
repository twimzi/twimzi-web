import sharp from "sharp";
import type { NextRequest } from "next/server";
import { siteConfig } from "@/config/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SOURCE_BYTES = 12 * 1024 * 1024;
const ALLOWED_MEDIA_HOST = new URL(siteConfig.media.publicUrl).hostname;

export async function GET(request: NextRequest) {
  const rawSource = request.nextUrl.searchParams.get("src");
  if (!rawSource) return new Response("Missing image source", { status: 400 });

  let source: URL;
  try {
    source = new URL(rawSource);
  } catch {
    return new Response("Invalid image source", { status: 400 });
  }

  if (source.protocol !== "https:" || source.hostname !== ALLOWED_MEDIA_HOST || source.username || source.password) {
    return new Response("Image source is not allowed", { status: 400 });
  }

  try {
    const upstream = await fetch(source, {
      headers: { Accept: "image/avif,image/webp,image/png,image/jpeg" },
      signal: AbortSignal.timeout(8_000),
      cache: "force-cache",
      next: { revalidate: 86_400 },
    });
    if (!upstream.ok) return new Response("Source image unavailable", { status: 502 });

    const contentType = upstream.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(contentType)) {
      return new Response("Unsupported image type", { status: 415 });
    }

    const declaredLength = Number(upstream.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_SOURCE_BYTES) return new Response("Image is too large", { status: 413 });

    const sourceBytes = Buffer.from(await upstream.arrayBuffer());
    if (sourceBytes.byteLength === 0 || sourceBytes.byteLength > MAX_SOURCE_BYTES) {
      return new Response("Image is too large or empty", { status: 413 });
    }

    const image = await sharp(sourceBytes, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(1200, 630, { fit: "cover", position: "attention", withoutEnlargement: false })
      .jpeg({ quality: 86, mozjpeg: true })
      .toBuffer();

    return new Response(new Uint8Array(image), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(image.byteLength),
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Unable to create share image", { status: 502 });
  }
}

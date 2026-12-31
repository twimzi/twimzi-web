"use client";

import { useState } from "react";

type BusinessLogoProps = {
  src: string | null | undefined;
  alt: string;
  initials: string;
  className?: string;
  imageClassName?: string;
};

export default function BusinessLogo({
  src,
  alt,
  initials,
  className = "",
  imageClassName = "h-full w-full object-contain p-2",
}: BusinessLogoProps) {
  const [failed, setFailed] = useState(false);
  const source = typeof src === "string" ? src.trim() : "";
  const imageUrl = (() => {
    if (!source) return "";
    if (source.startsWith("/") && !source.startsWith("//")) {
      return source.split("/").some((segment) => segment.includes("..")) ? "" : source;
    }
    try {
      const url = new URL(source);
      return url.protocol === "https:" && !url.pathname.split("/").some((segment) => segment.includes(".."))
        ? source
        : "";
    } catch {
      return "";
    }
  })();

  return (
    <span className={className} aria-label={alt}>
      {imageUrl && !failed ? (
        // Business logos are served directly by the media edge worker. Bypass
        // Next's image proxy so worker responses, cache headers and formats
        // are handled by the browser without an optimizer fetch failure.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={imageClassName}
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
}

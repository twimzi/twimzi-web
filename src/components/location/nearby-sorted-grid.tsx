"use client";

import type { ReactNode } from "react";

type NearbySortedGridProps = {
  businessIds: string[];
  children: ReactNode;
  className: string;
};

/**
 * Compatibility wrapper for existing callers. Ordering is deliberately not
 * performed in the browser: the directory server ranks the full country-scoped
 * result set before slicing it into pages.
 */
export function NearbySortedGrid({ children, className }: NearbySortedGridProps) {
  return <div className={className}>{children}</div>;
}

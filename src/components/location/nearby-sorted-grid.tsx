"use client";

import { Children, type ReactNode } from "react";
import { useTwimziLocation } from "@/components/location/location-provider";

type NearbySortedGridProps = {
  businessIds: string[];
  children: ReactNode;
  className: string;
};

export function NearbySortedGrid({
  businessIds,
  children,
  className,
}: NearbySortedGridProps) {
  const { nearbyBusinessOrder, status } = useTwimziLocation();
  const childItems = Children.toArray(children);
  const orderedItems =
    status !== "granted" || Object.keys(nearbyBusinessOrder).length === 0
      ? childItems
      : childItems
          .map((child, index) => ({
            child,
            index,
            rank: nearbyBusinessOrder[businessIds[index]] ?? Number.MAX_SAFE_INTEGER,
          }))
          .sort((a, b) => a.rank - b.rank || a.index - b.index)
          .map(({ child }) => child);

  return (
    <div
      className={className}
      data-location-priority={status === "granted" ? "nearest-first" : "global"}
    >
      {orderedItems}
    </div>
  );
}

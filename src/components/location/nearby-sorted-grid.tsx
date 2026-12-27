"use client";

import { Children, type ReactNode } from "react";
import { useTwimziLocation } from "@/components/location/location-provider";

type NearbySortedGridProps = {
  businessIds: string[];
  children: ReactNode;
  className: string;
};

function formatDistance(meters: number) {
  if (meters < 1000) return meters < 100 ? "Very nearby" : `${Math.round(meters / 10) * 10} m away`;
  return `${(meters / 1000).toFixed(1)} km away`;
}

export function NearbySortedGrid({
  businessIds,
  children,
  className,
}: NearbySortedGridProps) {
  const { nearbyBusinessOrder, nearbyBusinessDistance, status } = useTwimziLocation();
  const childItems = Children.toArray(children);
  const indexedItems = childItems.map((child, index) => ({
    child,
    businessId: businessIds[index],
    index,
  }));
  const orderedItems =
    status !== "granted" || Object.keys(nearbyBusinessOrder).length === 0
      ? indexedItems
      : [...indexedItems].sort((a, b) =>
          (nearbyBusinessOrder[a.businessId] ?? Number.MAX_SAFE_INTEGER) -
            (nearbyBusinessOrder[b.businessId] ?? Number.MAX_SAFE_INTEGER) ||
          a.index - b.index,
        );

  return (
    <div
      className={className}
      data-location-priority={status === "granted" ? "nearest-first" : "global"}
    >
      {orderedItems.map(({ child, businessId }, index) => {
        const distance = businessId ? nearbyBusinessDistance[businessId] : undefined;
        return (
          <div className="min-w-0" key={index}>
            {distance !== undefined ? (
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-teal-600" />
                {formatDistance(distance)}
              </p>
            ) : null}
            {child}
          </div>
        );
      })}
    </div>
  );
}

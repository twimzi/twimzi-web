"use client";

import { Children, useMemo, type ReactNode } from "react";
import { useTwimziLocation } from "@/components/location/location-provider";

type NearbySortedGridProps = {
  businessIds: string[];
  children: ReactNode;
  className: string;
  itemClassName?: string;
};

export function NearbySortedGrid({
  businessIds,
  children,
  className,
  itemClassName,
}: NearbySortedGridProps) {
  const { nearbyBusinessOrder, status } = useTwimziLocation();
  const childItems = Children.toArray(children);

  const orderedItems = useMemo(() => {
    if (status !== "granted" || Object.keys(nearbyBusinessOrder).length === 0) {
      return childItems;
    }

    return childItems
      .map((child, index) => ({
        child,
        index,
        rank: nearbyBusinessOrder[businessIds[index]] ?? Number.MAX_SAFE_INTEGER,
      }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map(({ child }) => child);
  }, [businessIds, childItems, nearbyBusinessOrder, status]);

  return (
    <div className={className} data-location-priority={status === "granted" ? "nearest-first" : "global"}>
      {itemClassName
        ? orderedItems.map((item, index) => <div className={itemClassName} key={index}>{item}</div>)
        : orderedItems}
    </div>
  );
}

"use client";

import { useEffect } from "react";
import { trackAnalyticsEvent } from "@/lib/analytics";

export default function BusinessProfileAnalytics({ businessId }: { businessId: string }) {
  useEffect(() => {
    if (!businessId) return;
    void trackAnalyticsEvent("page_view", { business_id: businessId });
  }, [businessId]);

  return null;
}

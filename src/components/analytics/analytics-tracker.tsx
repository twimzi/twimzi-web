"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { captureAnalyticsAttribution, trackAnalyticsEvent } from "@/lib/analytics";
import { getClsValue, getInpValue, getWebVitalRating, updateClsSession } from "@/lib/analytics/web-vitals.mjs";

function wasTracked(key: string): boolean {
  try {
    if (window.sessionStorage.getItem(key) === "1") return true;
    window.sessionStorage.setItem(key, "1");
  } catch {
    // Tracking must continue if storage is unavailable.
  }
  return false;
}

function safeLabel(element: Element): string | undefined {
  const raw =
    element.getAttribute("aria-label") ||
    element.getAttribute("title") ||
    element.textContent ||
    "";
  const label = raw.replace(/\s+/g, " ").trim();
  return label ? label.slice(0, 100) : undefined;
}

export function AnalyticsTracker() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);
  const hasReportedNavigationPerformance = useRef(false);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    const isNewPath = lastPath.current !== pathname;
    if (isNewPath) {
      if (lastPath.current === null) captureAnalyticsAttribution();
      lastPath.current = pathname;
      void trackAnalyticsEvent("page_view");
      const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
      gtag?.("event", "page_view", {
        page_path: pathname,
        page_location: `${window.location.origin}${pathname}`,
      });
      if (pathname === "/add-business") {
        void trackAnalyticsEvent("business_registration_viewed");
      }
    }

    const scrollMarks = new Set<number>();
    const handleScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable <= 0) return;
      const depth = Math.min(100, Math.round((window.scrollY / scrollable) * 100));
      for (const mark of [25, 50, 75, 90, 100]) {
        if (depth >= mark && !scrollMarks.has(mark)) {
          scrollMarks.add(mark);
          void trackAnalyticsEvent("ux_scroll_depth", { scroll_depth: mark });
        }
      }
    };

    const handleFocus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const form = target.closest("form");
      if (!form) return;
      const formId = form.id || form.getAttribute("name") || "unnamed-form";
      if (!wasTracked("twimzi:form-started:" + pathname + ":" + formId)) {
        void trackAnalyticsEvent("ux_form_started", { form_id: formId });
      }
      if (pathname === "/add-business" && !wasTracked("twimzi:business-registration-started:v1")) {
        void trackAnalyticsEvent("business_registration_started");
      }
      if (pathname === "/add-business" && !wasTracked("twimzi:funnel:registration_start")) {
        void trackAnalyticsEvent("registration_start", { step_name: "registration_form_started" });
      }
      if (pathname === "/register" && !wasTracked("twimzi:signup-started:v1")) {
        void trackAnalyticsEvent("signup_started");
      }
    };

    const handleSubmit = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      const formId = form.id || form.getAttribute("name") || "unnamed-form";
      void trackAnalyticsEvent("ux_form_submitted", { form_id: formId });
      if (form.querySelector('input[type="search"],input[name*="search" i]')) {
        void trackAnalyticsEvent("ux_search", { form_id: formId });
      }
    };

    const handleInvalid = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)) return;
      const form = target.form;
      const formId = form?.id || form?.getAttribute("name") || "unnamed-form";
      const associatedLabel = target.id
        ? document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(target.id)}"]`)
        : target.closest("label");
      const fieldLabel = target.getAttribute("aria-label") || associatedLabel?.textContent?.replace(/\\s+/g, " ").trim() || target.id || target.name || target.tagName.toLowerCase();
      void trackAnalyticsEvent("ux_form_error", {
        form_id: formId,
        field_id: target.id || target.name || undefined,
        field_label: fieldLabel,
        input_type: target.type || target.tagName.toLowerCase(),
        error_code: target.validity.valueMissing ? "value_missing" :
          target.validity.typeMismatch ? "type_mismatch" :
          target.validity.tooShort ? "too_short" :
          target.validity.patternMismatch ? "pattern_mismatch" : "invalid_value",
      });
    };

    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const interactive = target.closest("button,a[href],[role='button'],[role='link']");
      if (!(interactive instanceof HTMLElement)) return;
      if (interactive.closest("form") && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(interactive.tagName)) return;

      const label = safeLabel(interactive);
      const elementType = interactive.tagName.toLowerCase();
      if (interactive instanceof HTMLAnchorElement) {
        try {
          const destination = new URL(interactive.href, window.location.origin);
          if (destination.origin !== window.location.origin) {
            void trackAnalyticsEvent("ux_outbound_click", {
              element_type: elementType,
              element_label: label,
              destination_host: destination.hostname.slice(0, 160),
              target_path: destination.pathname.slice(0, 200),
            });
          } else {
            void trackAnalyticsEvent("ux_click", {
              element_type: elementType,
              element_label: label,
              target_path: destination.pathname.slice(0, 200),
            });
          }
          if (destination.pathname === "/add-business") {
            void trackAnalyticsEvent("cta_click", {
              destination_host: destination.hostname,
              cta_label: label || "Register business",
            });
          }
          if (["wa.me", "whatsapp.com"].includes(destination.hostname) || destination.hostname.endsWith(".whatsapp.com")) {
            void trackAnalyticsEvent("whatsapp_click", {
              destination_host: destination.hostname,
              cta_label: label || "WhatsApp",
            });
          }
        } catch {
          // Ignore malformed links.
        }
        return;
      }
      void trackAnalyticsEvent("ux_click", {
        element_type: elementType,
        element_label: label,
      });
    };

    const handleError = (event: ErrorEvent) => {
      // Browser extensions execute in the page context and can dispatch window
      // errors even though their code is not part of Twimzi. Do not report those
      // injected-script failures as application JavaScript errors.
      if (event.filename && /^(?:chrome|moz|safari-web)-extension:\/\//i.test(event.filename)) return;
      const errorName = event.error?.name || "JavaScriptError";
      const errorMessage = event.message || "Unhandled browser error";
      if (wasTracked(`twimzi:js-error:${pathname}:${errorName}:${errorMessage.slice(0, 120)}`)) return;
      let errorHost: string | undefined;
      if (event.filename) {
        try { errorHost = new URL(event.filename, window.location.origin).hostname; } catch { errorHost = undefined; }
      }
      void trackAnalyticsEvent("ux_js_error", {
        error_name: errorName,
        error_message: [errorMessage, event.error instanceof Error ? event.error.stack : ""].filter(Boolean).join(" | ").slice(0, 300),
        destination_host: errorHost,
        target_path: event.filename ? (() => {
          try { return new URL(event.filename).pathname.slice(0, 200); } catch { return undefined; }
        })() : undefined,
      });
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message = reason instanceof Error ? reason.message : "Unhandled promise rejection";
      const errorName = reason instanceof Error ? reason.name : "UnhandledRejection";
      if (wasTracked(`twimzi:js-rejection:${pathname}:${errorName}:${message.slice(0, 120)}`)) return;
      void trackAnalyticsEvent("ux_js_error", {
        error_name: errorName,
        error_message: message.slice(0, 300),
      });
    };

    const handleResourceError = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement || target instanceof HTMLScriptElement || target instanceof HTMLLinkElement || target instanceof HTMLIFrameElement)) return;
      const resourceUrl = target instanceof HTMLLinkElement ? target.href : target.src;
      let resourcePath: string | undefined;
      let resourceHost: string | undefined;
      try {
        const parsedUrl = new URL(resourceUrl, window.location.origin);
        resourcePath = parsedUrl.pathname.slice(0, 200);
        resourceHost = parsedUrl.hostname.slice(0, 160);
      } catch {
        // Keep the page-level resource failure even if the URL cannot be parsed.
      }
      void trackAnalyticsEvent("ux_resource_error", {
        element_type: target.tagName.toLowerCase(),
        target_path: resourcePath,
        destination_host: resourceHost,
        error_name: "ResourceLoadError",
        error_message: "Browser could not load a page resource",
      });
    };

    const reportPagePerformance = () => {
      // Navigation Timing describes the document load, not each Next.js client-side route.
      // Emit it once per document so SPA route changes are not assigned a misleading load time.
      if (hasReportedNavigationPerformance.current) return;
      const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      if (!navigation) return;
      hasReportedNavigationPerformance.current = true;
      void trackAnalyticsEvent("ux_page_performance", {
        metric_name: "dom_content_loaded_ms",
        metric_value: Math.round(navigation.domContentLoadedEventEnd),
        duration_ms: Math.round(navigation.loadEventEnd || navigation.domContentLoadedEventEnd),
      });
    };

    if (document.readyState === "complete") reportPagePerformance();
    else window.addEventListener("load", reportPagePerformance, { once: true });

    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("focusin", handleFocus, true);
    document.addEventListener("submit", handleSubmit, true);
    document.addEventListener("invalid", handleInvalid, true);
    document.addEventListener("click", handleClick, true);
    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    document.addEventListener("error", handleResourceError, true);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("focusin", handleFocus, true);
      document.removeEventListener("submit", handleSubmit, true);
      document.removeEventListener("invalid", handleInvalid, true);
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
      document.removeEventListener("error", handleResourceError, true);
      window.removeEventListener("load", reportPagePerformance);
    };
  }, [pathname]);

  useEffect(() => {
    if (typeof PerformanceObserver === "undefined" || window.location.pathname.startsWith("/admin")) return;

    let lcpMs: number | null = null;
    let clsState = { sessionStart: null as number | null, lastStart: null as number | null, sessionValue: 0, maxSessionValue: 0 };
    const interactionDurations = new Map<number, number>();
    const observers: PerformanceObserver[] = [];
    let reported = false;

    const supported = PerformanceObserver.supportedEntryTypes ?? [];
    const observe = (
      type: string,
      onEntries: (entries: PerformanceEntry[]) => void,
      durationThreshold?: number,
    ) => {
      if (!supported.includes(type)) return;
      try {
        const observer = new PerformanceObserver((list) => onEntries(list.getEntries()));
        observer.observe({
          type,
          buffered: true,
          ...(durationThreshold ? { durationThreshold } : {}),
        } as PerformanceObserverInit);
        observers.push(observer);
      } catch {
        // Unsupported observer options must not affect page functionality.
      }
    };

    observe("largest-contentful-paint", (entries) => {
      for (const entry of entries) lcpMs = Math.max(lcpMs ?? 0, entry.startTime);
    });

    observe("layout-shift", (entries) => {
      for (const entry of entries) {
        const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
        clsState = updateClsSession(clsState, shift);
      }
    });

    observe("event", (entries) => {
      for (const entry of entries) {
        const interaction = entry as PerformanceEntry & { duration: number; interactionId: number };
        if (!interaction.interactionId || !Number.isFinite(interaction.duration)) continue;
        interactionDurations.set(
          interaction.interactionId,
          Math.max(interactionDurations.get(interaction.interactionId) ?? 0, interaction.duration),
        );
      }
    }, 40);

    const report = () => {
      if (reported || window.location.pathname.startsWith("/admin")) return;
      reported = true;
      const metrics: Array<{ name: string; value: number }> = [];
      if (lcpMs !== null) metrics.push({ name: "lcp_ms", value: Math.round(lcpMs) });
      metrics.push({ name: "cls", value: Number(getClsValue(clsState).toFixed(4)) });
      const inpMs = getInpValue(interactionDurations);
      if (inpMs !== null) metrics.push({ name: "inp_ms", value: Math.round(inpMs) });

      for (const metric of metrics) {
        void trackAnalyticsEvent("ux_page_performance", {
          metric_name: metric.name,
          metric_value: metric.value,
          metric_rating: getWebVitalRating(metric.name, metric.value) ?? undefined,
          target_path: window.location.pathname,
        });
      }
      for (const observer of observers) observer.disconnect();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") report();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", report);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", report);
      for (const observer of observers) observer.disconnect();
    };
  }, []);

  return null;
}

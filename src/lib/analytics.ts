import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type AnalyticsEventName =
  | "page_view"
  | "business_registration_viewed"
  | "business_registration_started"
  | "business_registration_auth_required"
  | "business_registration_submitted"
  | "business_registration_step_completed"
  | "business_registration_auth_failed"
  | "signup_started"
  | "signup_completed"
  | "whatsapp_click"
  | "cta_click"
  | "ux_click"
  | "ux_form_started"
  | "ux_form_submitted"
  | "ux_form_error"
  | "ux_js_error"
  | "ux_resource_error"
  | "ux_page_performance"
  | "ux_scroll_depth"
  | "ux_outbound_click"
  | "ux_search";

type Attribution = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  first_touch_source?: string;
  first_touch_referrer_host?: string;
  first_touch_landing_path?: string;
  last_touch_source?: string;
  last_touch_referrer_host?: string;
  last_touch_landing_path?: string;
};

type EventExtras = {
  cta_label?: string;
  destination_host?: string;
  step_name?: string;
  element_type?: string;
  element_label?: string;
  form_id?: string;
  error_message?: string;
  error_name?: string;
  error_code?: string;
  metric_name?: string;
  metric_value?: number;
  duration_ms?: number;
  scroll_depth?: number;
  target_path?: string;
  input_type?: string;
  status_code?: number;
};

const SESSION_KEY = "twimzi:analytics-session:v1";
const ATTRIBUTION_KEY = "twimzi:analytics-attribution:v2";
const ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

type StoredAttribution = Attribution & { captured_at: number };

function clean(
  value: string | null | undefined,
  maxLength: number,
): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized.slice(0, maxLength) : undefined;
}

export function setAnalyticsSessionId(sessionId: string): void {
  if (typeof window === "undefined" || !/^[0-9a-fA-F-]{36}$/.test(sessionId)) return;
  window.sessionStorage.setItem(SESSION_KEY, sessionId);
}

export function getAnalyticsSessionId(): string {
  let sessionId = window.sessionStorage.getItem(SESSION_KEY);

  if (!sessionId) {
    sessionId = window.crypto.randomUUID();
    window.sessionStorage.setItem(SESSION_KEY, sessionId);
  }

  return sessionId;
}

function classifyAcquisitionSource(
  utmSource: string | undefined,
  referrerHost: string | undefined,
): string {
  if (utmSource) return utmSource.toLowerCase();
  const host = referrerHost?.toLowerCase();
  if (!host) return "direct_or_unknown";
  if (host === "chatgpt.com" || host.endsWith(".chatgpt.com")) return "chatgpt";
  if (host === "openai.com" || host.endsWith(".openai.com")) return "openai";
  if (/^(www\\.)?google\\.[a-z.]+$/.test(host)) return "google";
  if (host === "bing.com" || host.endsWith(".bing.com")) return "bing";
  if (host === "yahoo.com" || host.endsWith(".yahoo.com")) return "yahoo";
  if (host === "accounts.google.com" || host.endsWith(".accounts.google.com")) return "authentication_referral";
  if (host === window.location.hostname || host.endsWith(".twimzi.com")) return "internal";
  return "referral";
}

function isExternalAcquisitionReferrer(host: string | undefined): boolean {
  if (!host) return false;
  const normalized = host.toLowerCase();
  if (normalized === window.location.hostname || normalized.endsWith(".twimzi.com")) return false;
  if (normalized === "accounts.google.com" || normalized.endsWith(".accounts.google.com")) return false;
  return true;
}

export function captureAnalyticsAttribution(): void {
  if (typeof window === "undefined") return;

  try {
    const params = new URLSearchParams(window.location.search);
    const utm: Attribution = {
      utm_source: clean(params.get("utm_source"), 100),
      utm_medium: clean(params.get("utm_medium"), 100),
      utm_campaign: clean(params.get("utm_campaign"), 120),
      utm_content: clean(params.get("utm_content"), 120),
      utm_term: clean(params.get("utm_term"), 120),
    };
    const referrerHost = getReferrerHost();
    const explicitCampaign = Object.values(utm).some(Boolean);
    const externalReferrer = isExternalAcquisitionReferrer(referrerHost);
    const incomingSource = classifyAcquisitionSource(utm.utm_source, externalReferrer ? referrerHost : undefined);
    const landingPath = clean(window.location.pathname, 200) ?? "/";

    let stored: StoredAttribution | undefined;
    try {
      const raw = window.localStorage.getItem(ATTRIBUTION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredAttribution;
        if (typeof parsed.captured_at === "number" && Date.now() - parsed.captured_at <= ATTRIBUTION_TTL_MS) {
          stored = parsed;
        }
      }
    } catch {
      stored = undefined;
    }

    const next: StoredAttribution = {
      ...(stored ?? {}),
      ...(stored ? {} : {
        first_touch_source: incomingSource,
        ...(externalReferrer && referrerHost ? { first_touch_referrer_host: referrerHost } : {}),
        first_touch_landing_path: landingPath,
        captured_at: Date.now(),
      }),
      ...(explicitCampaign || externalReferrer ? {
        last_touch_source: incomingSource,
        ...(externalReferrer && referrerHost ? { last_touch_referrer_host: referrerHost } : {}),
        last_touch_landing_path: landingPath,
      } : {}),
      ...(explicitCampaign ? utm : {}),
    };

    window.localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(next));
    // Keep the current session copy available for OAuth and email-verification returns.
    window.sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(next));
  } catch {
    // Analytics attribution is optional and must not interrupt navigation.
  }
}

export function getAnalyticsAttribution(): Attribution {
  try {
    const raw = window.localStorage.getItem(ATTRIBUTION_KEY) ??
      window.sessionStorage.getItem(ATTRIBUTION_KEY);
    if (!raw) return {};
    const stored = JSON.parse(raw) as StoredAttribution;
    if (typeof stored.captured_at === "number" && Date.now() - stored.captured_at > ATTRIBUTION_TTL_MS) return {};
    const { captured_at: _capturedAt, ...attribution } = stored;
    return attribution;
  } catch {
    return {};
  }
}


import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type AnalyticsEventName =
  | "page_view"
  | "registration_start"
  | "otp_request"
  | "verification_complete"
  | "business_submitted"
  | "business_created"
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
  first_touch_timestamp?: string;
  first_touch_landing_page?: string;
  first_touch_referrer_url?: string;
  last_touch_timestamp?: string;
  last_touch_landing_page?: string;
  last_touch_referrer_url?: string;
  first_touch_utm_source?: string;
  first_touch_utm_medium?: string;
  first_touch_utm_campaign?: string;
  first_touch_utm_term?: string;
  first_touch_utm_content?: string;
  last_touch_utm_source?: string;
  last_touch_utm_medium?: string;
  last_touch_utm_campaign?: string;
  last_touch_utm_term?: string;
  last_touch_utm_content?: string;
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
  metric_rating?: "good" | "needs-improvement" | "poor";
  duration_ms?: number;
  scroll_depth?: number;
  target_path?: string;
  input_type?: string;
  field_id?: string;
  field_label?: string;
  status_code?: number;
};

const SESSION_KEY = "twimzi:analytics-session:v1";
const ATTRIBUTION_KEY = "twimzi:analytics-attribution:v2";
const ATTRIBUTION_TTL_MS = 90 * 24 * 60 * 60 * 1000;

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

function classifyAcquisitionSource(utmSource: string | undefined, referrerHost: string | undefined): string {
  const source = utmSource?.trim().toLowerCase();
  if (source) {
    const aliases: Record<string, string> = { chatgpt: "chatgpt", openai: "chatgpt", quora: "quora", google: "google", bing: "bing", duckduckgo: "duckduckgo", facebook: "facebook", instagram: "instagram", linkedin: "linkedin", x: "x_twitter", twitter: "x_twitter", youtube: "youtube", whatsapp: "whatsapp", reddit: "reddit" };
    return aliases[source] ?? source;
  }
  const host = referrerHost?.toLowerCase().replace(/^www\./, "");
  if (!host) return "direct_none";
  if (host === "chatgpt.com" || host.endsWith(".chatgpt.com") || host === "chat.openai.com" || host.endsWith(".openai.com")) return "chatgpt";
  if (host === "quora.com" || host.endsWith(".quora.com")) return "quora";
  if (host === "google.com" || /^google\.[a-z.]+$/.test(host)) return "google";
  if (host === "bing.com" || host.endsWith(".bing.com")) return "bing";
  if (host === "duckduckgo.com" || host.endsWith(".duckduckgo.com")) return "duckduckgo";
  if (host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.com") return "facebook";
  if (host === "instagram.com" || host.endsWith(".instagram.com")) return "instagram";
  if (host === "linkedin.com" || host.endsWith(".linkedin.com")) return "linkedin";
  if (host === "x.com" || host.endsWith(".x.com") || host === "twitter.com" || host.endsWith(".twitter.com")) return "x_twitter";
  if (host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtu.be") return "youtube";
  if (host === "whatsapp.com" || host.endsWith(".whatsapp.com") || host === "wa.me") return "whatsapp";
  if (host === "reddit.com" || host.endsWith(".reddit.com")) return "reddit";
  if (host === window.location.hostname || host.endsWith(".twimzi.com")) return "internal";
  return `other_referral:${host}`;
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
      utm_source: clean(params.get("utm_source"), 100)?.toLowerCase(),
      utm_medium: clean(params.get("utm_medium"), 100)?.toLowerCase(),
      utm_campaign: clean(params.get("utm_campaign"), 120)?.toLowerCase(),
      utm_content: clean(params.get("utm_content"), 120)?.toLowerCase(),
      utm_term: clean(params.get("utm_term"), 120)?.toLowerCase(),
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
      captured_at: stored?.captured_at ?? Date.now(),
      ...(stored ? {} : {
        first_touch_source: incomingSource,
        ...(externalReferrer && referrerHost ? { first_touch_referrer_host: referrerHost } : {}),
        first_touch_landing_path: landingPath,
        first_touch_timestamp: new Date().toISOString(),
        first_touch_landing_page: `${window.location.origin}${landingPath}`.slice(0, 500),
        first_touch_referrer_url: getReferrerUrl(),
        first_touch_utm_source: utm.utm_source,
        first_touch_utm_medium: utm.utm_medium,
        first_touch_utm_campaign: utm.utm_campaign,
        first_touch_utm_term: utm.utm_term,
        first_touch_utm_content: utm.utm_content,
      }),
      ...(explicitCampaign || externalReferrer ? {
        last_touch_source: incomingSource,
        ...(externalReferrer && referrerHost ? { last_touch_referrer_host: referrerHost } : {}),
        last_touch_landing_path: landingPath,
        last_touch_timestamp: new Date().toISOString(),
        last_touch_landing_page: `${window.location.origin}${landingPath}`.slice(0, 500),
        last_touch_referrer_url: getReferrerUrl(),
        last_touch_utm_source: utm.utm_source,
        last_touch_utm_medium: utm.utm_medium,
        last_touch_utm_campaign: utm.utm_campaign,
        last_touch_utm_term: utm.utm_term,
        last_touch_utm_content: utm.utm_content,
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


function getReferrerUrl(): string | undefined {
  if (!document.referrer) return undefined;
  try { const url = new URL(document.referrer); return clean(`${url.origin}${url.pathname}`, 500); }
  catch { return undefined; }
}

function getReferrerHost(): string | undefined {
  if (!document.referrer) return undefined;
  try { return clean(new URL(document.referrer).hostname, 160); }
  catch { return undefined; }
}

export async function trackAnalyticsEvent(
  eventName: AnalyticsEventName,
  extras: EventExtras = {},
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const metadata = {
      session_id: getAnalyticsSessionId(),
      path: clean(window.location.pathname, 200) ?? "/",
      referrer_host: getReferrerHost(),
      ...getAnalyticsAttribution(),
      ...(extras.cta_label ? { cta_label: clean(extras.cta_label, 80) } : {}),
      ...(extras.destination_host ? { destination_host: clean(extras.destination_host, 160) } : {}),
      ...(extras.step_name ? { step_name: clean(extras.step_name, 80) } : {}),
      ...(extras.element_type ? { element_type: clean(extras.element_type, 40) } : {}),
      ...(extras.element_label ? { element_label: clean(extras.element_label, 100) } : {}),
      ...(extras.form_id ? { form_id: clean(extras.form_id, 100) } : {}),
      ...(extras.error_message ? { error_message: clean(extras.error_message.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[email]").replace(/(password|token|authorization|access_token|refresh_token)\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]"), 300) } : {}),
      ...(extras.error_name ? { error_name: clean(extras.error_name, 100) } : {}),
      ...(extras.error_code ? { error_code: clean(extras.error_code, 80) } : {}),
      ...(extras.metric_name ? { metric_name: clean(extras.metric_name, 40) } : {}),
      ...(typeof extras.metric_value === "number" && Number.isFinite(extras.metric_value) ? { metric_value: extras.metric_value } : {}),
      ...(extras.metric_rating ? { metric_rating: extras.metric_rating } : {}),
      ...(typeof extras.duration_ms === "number" && Number.isFinite(extras.duration_ms) ? { duration_ms: extras.duration_ms } : {}),
      ...(typeof extras.scroll_depth === "number" ? { scroll_depth: extras.scroll_depth } : {}),
      ...(extras.target_path ? { target_path: clean(extras.target_path, 200) } : {}),
      ...(extras.input_type ? { input_type: clean(extras.input_type, 40) } : {}),
      ...(extras.field_id ? { field_id: clean(extras.field_id, 100) } : {}),
      ...(extras.field_label ? { field_label: clean(extras.field_label, 100) } : {}),
      ...(typeof extras.status_code === "number" ? { status_code: extras.status_code } : {}),
    };
    const funnelEvents = ["registration_start", "otp_request", "verification_complete", "business_submitted", "business_created", "whatsapp_click"];
    const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
    if (eventName === "business_submitted") {
      // GA4's recommended lead event makes successful submissions measurable as a conversion.
      // Send only non-identifying funnel context; never include form values or contact details.
      gtag?.("event", "generate_lead", {
        currency: "USD",
        value: 0,
        source: metadata.last_touch_source ?? metadata.first_touch_source ?? "unknown",
        page_path: metadata.path,
      });
    }
    if (funnelEvents.includes(eventName)) {
      gtag?.("event", eventName, {
        source: metadata.last_touch_source ?? metadata.first_touch_source ?? "unknown",
        first_touch_source: metadata.first_touch_source ?? "unknown",
        last_touch_source: metadata.last_touch_source ?? "unknown",
        utm_source: metadata.utm_source,
        utm_medium: metadata.utm_medium,
        utm_campaign: metadata.utm_campaign,
        landing_page: metadata.last_touch_landing_path ?? metadata.first_touch_landing_path,
        page_path: metadata.path,
        ...(extras.step_name ? { step_name: clean(extras.step_name, 80) } : {}),
      });
    }
    const supabase = createSupabaseBrowserClient();
    await supabase.from("analytics_events").insert({
      profile_id: null,
      event_name: eventName,
      platform: "web",
      device_type: window.matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop",
      metadata,
    });
  } catch {
    // Analytics must never block sign-in, registration, navigation, or checkout.
  }
}

export async function trackRegistrationDiagnostic(input: {
  eventName: string;
  stage: string;
  httpStatus?: number;
  errorCode?: string;
  errorMessage?: string;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const supabase = createSupabaseBrowserClient();
    const safeMessage = input.errorMessage
      ?.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[email]")
      .replace(/(password|token|authorization|access_token|refresh_token)\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]")
      .slice(0, 500);
    const metadata = Object.fromEntries(Object.entries(input.metadata ?? {}).slice(0, 20));
    await supabase.from("registration_audit_events").insert({
      session_id: getAnalyticsSessionId(),
      profile_id: null,
      event_name: input.eventName.slice(0, 80),
      stage: input.stage.slice(0, 80),
      path: window.location.pathname.slice(0, 200),
      http_status: input.httpStatus ?? null,
      error_code: input.errorCode?.slice(0, 80) ?? null,
      error_message: safeMessage ?? null,
      metadata,
    });
  } catch {
    // Diagnostic logging must never interrupt a customer's registration.
  }
}

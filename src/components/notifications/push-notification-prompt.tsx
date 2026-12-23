"use client";

import { useEffect, useState } from "react";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const DISMISS_KEY = "twimzi-push-prompt-dismissed-v1";

function decodeVapidKey(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

/**
 * Registration can resolve while the worker is still installing. PushManager
 * requires an active worker, so always wait for the browser's ready registration.
 */
async function getActivePushRegistration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const registration = await navigator.serviceWorker.ready;

  if (!registration.active || new URL(registration.active.scriptURL).pathname !== "/sw.js") {
    throw new Error("Twimzi's notification service worker is not active yet. Please refresh and try again.");
  }

  return registration;
}

export function PushNotificationPrompt() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!VAPID_PUBLIC_KEY || !("serviceWorker" in navigator) ||
        !("PushManager" in window) || !("Notification" in window)) return;
    if (window.location.pathname.startsWith("/admin") ||
        window.location.pathname.startsWith("/login") ||
        window.location.pathname.startsWith("/add-business")) return;

    if (Notification.permission === "granted") {
      void getActivePushRegistration().then(async (registration) => {
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await fetch("/api/push/subscriptions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(subscription.toJSON()),
          });
        }
      }).catch(() => undefined);
      return;
    }
    if (Notification.permission !== "default") return;

    try {
      const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
      if (dismissedAt && Date.now() - dismissedAt < 30 * 24 * 60 * 60 * 1000) return;
    } catch { /* Storage may be unavailable in private browsing. */ }

    const timer = window.setTimeout(() => setVisible(true), 18000);
    return () => window.clearTimeout(timer);
  }, []);

  async function enableNotifications() {
    setBusy(true);
    setMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setVisible(false);
        return;
      }

      const registration = await getActivePushRegistration();
      const subscription = await registration.pushManager.getSubscription()
        ?? await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(VAPID_PUBLIC_KEY),
        });
      const response = await fetch("/api/push/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Could not enable Twimzi updates.");
      }
      setVisible(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not enable notifications.");
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    try { window.localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* no-op */ }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside className="fixed bottom-4 right-4 z-[90] w-[min(390px,calc(100vw-2rem))] rounded-2xl border border-teal-100 bg-white p-5 shadow-2xl shadow-slate-900/15" aria-label="Twimzi notification invitation">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-xl" aria-hidden="true">🔔</div>
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">Stay connected with Twimzi</p>
          <p className="mt-1 text-sm leading-5 text-slate-600">Get useful updates about new businesses, products and offers. You can turn notifications off anytime in your browser settings.</p>
        </div>
      </div>
      {message && <p role="alert" className="mt-3 text-xs text-red-600">{message}</p>}
      <div className="mt-4 flex items-center justify-end gap-2">
        <button type="button" onClick={dismiss} disabled={busy} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-50">Not now</button>
        <button type="button" onClick={() => void enableNotifications()} disabled={busy} className="rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-60">{busy ? "Enabling…" : "Enable updates"}</button>
      </div>
    </aside>
  );
}

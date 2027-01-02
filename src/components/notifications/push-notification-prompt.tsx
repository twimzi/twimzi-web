"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function decodeVapidKey(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

async function getActivePushRegistration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const registration = await navigator.serviceWorker.ready;

  if (!registration.active || new URL(registration.active.scriptURL).pathname !== "/sw.js") {
    throw new Error("Twimzi notifications are not ready yet. Please try again.");
  }

  return registration;
}

/**
 * Keep permission opt-in deliberately small: the browser's native permission
 * dialog is shown directly from this button's click handler. Browsers do not
 * allow notification permission prompts to be opened automatically on page load.
 */
export function PushNotificationPrompt() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (
      !VAPID_PUBLIC_KEY ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) return;

    if (
      window.location.pathname.startsWith("/admin") ||
      window.location.pathname.startsWith("/login") ||
      window.location.pathname.startsWith("/add-business")
    ) return;

    if (Notification.permission === "denied") return;

    if (Notification.permission === "granted") {
      void (async () => {
        try {
          const registration = await getActivePushRegistration();
          const subscription = await registration.pushManager.getSubscription();
          if (subscription) {
            await fetch("/api/push/subscriptions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(subscription.toJSON()),
            });
            return;
          }
          setVisible(true);
        } catch {
          setVisible(true);
        }
      })();
      return;
    }

    const timer = window.setTimeout(() => setVisible(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function enableNotifications() {
    if (busy || Notification.permission === "denied") return;

    setBusy(true);
    setStatus("");

    try {
      // Must remain directly inside the user-initiated click flow.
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
        throw new Error(result.error || "Could not enable Twimzi notifications.");
      }

      setVisible(false);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not enable notifications.");
    } finally {
      setBusy(false);
    }
  }

  if (!visible) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[90] flex flex-col items-end gap-2">
      {status && (
        <p role="alert" className="max-w-[280px] rounded-lg border border-red-100 bg-white px-3 py-2 text-xs text-red-700 shadow-lg">
          {status}
        </p>
      )}
      <button
        type="button"
        onClick={() => void enableNotifications()}
        disabled={busy}
        aria-label={busy ? "Enabling Twimzi notifications" : "Enable Twimzi notifications"}
        title={busy ? "Enabling notifications…" : "Enable Twimzi notifications"}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0D9488] text-white shadow-lg shadow-teal-900/20 transition hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-70"
      >
        <Bell aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  );
}

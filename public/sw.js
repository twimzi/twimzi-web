/* Twimzi Web Push service worker. */
self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data?.text() || "" }; }
  const title = typeof payload.title === "string" ? payload.title.slice(0, 120) : "Twimzi updates";
  const options = {
    body: typeof payload.body === "string" ? payload.body.slice(0, 240) : "Discover new businesses and opportunities on Twimzi.",
    icon: "/twimzi-mark.png",
    badge: "/twimzi-mark.png",
    data: {
      url: typeof payload.url === "string" ? payload.url : "/",
      campaignId: typeof payload.campaignId === "string" ? payload.campaignId : null,
    },
    renotify: false,
    tag: payload.campaignId ? `twimzi-${payload.campaignId}` : "twimzi-update",
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const rawUrl = typeof data.url === "string" ? data.url : "/";
  let target = "/";
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin) target = parsed.href;
  } catch { target = "/"; }

  event.waitUntil((async () => {
    if (data.campaignId) {
      try {
        await fetch("/api/push/click", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ campaignId: data.campaignId }),
        });
      } catch { /* Analytics must never block opening the notification. */ }
    }
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});

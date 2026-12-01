/* AlimaCare service worker: shows queue alerts while the site is closed. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const called = data.kind === "called";
  event.waitUntil(
    self.registration.showNotification(data.title || "AlimaCare", {
      body: data.body || "Please check your ticket.",
      tag: data.tag || "alimacare",
      renotify: true,
      requireInteraction: called,
      vibrate: called ? [400, 150, 400, 150, 400] : [250],
      data: { url: data.url || "/patient" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/patient";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});

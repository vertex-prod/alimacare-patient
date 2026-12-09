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
  const called = data.kind === "called" || data.kind === "reception";
  event.waitUntil(
    self.registration.showNotification(data.title || "AlimaCare", {
      body: data.body || "Please check your ticket.",
      tag: data.tag || "alimacare",
      renotify: true,
      requireInteraction: true,
      silent: false,
      vibrate: called
        ? [500, 200, 500, 200, 500, 200, 500]
        : [300, 150, 300],
      icon: "/icon-192.png",
      badge: "/icon-192.png",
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

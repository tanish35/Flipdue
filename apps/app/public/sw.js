// Shows reminders pushed by the server, whether or not Flipdue is open.
self.addEventListener("push", (event) => {
  const { title = "Flipdue", body = "" } = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(title, { body, icon: "/apple-touch-icon.png", badge: "/favicon.png" }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((tabs) => (tabs.length ? tabs[0].focus() : self.clients.openWindow("/"))),
  );
});

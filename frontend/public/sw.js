// Service worker tối giản: chỉ cache các tài nguyên tĩnh (icon, manifest)
// để hỗ trợ "Thêm vào màn hình chính". Không cache dữ liệu booking (luôn cần mới nhất).
const CACHE_NAME = "homestay-static-v1";
const STATIC_ASSETS = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const isStaticAsset = STATIC_ASSETS.some((path) => url.pathname === path);

  if (event.request.method !== "GET" || !isStaticAsset) {
    return; // Mọi request khác (trang, API, dữ liệu Supabase) luôn lấy từ mạng.
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

// Nhận thông báo đẩy từ server (booking mới, nhận/trả phòng, huỷ...) và
// hiển thị ra ngoài, kể cả khi app đang đóng.
self.addEventListener("push", (event) => {
  let data = { title: "Homestay Booking", body: "" };
  try {
    if (event.data) data = event.data.json();
  } catch {
    if (event.data) data = { title: "Homestay Booking", body: event.data.text() };
  }

  event.waitUntil(
    self.registration.showNotification(data.title || "Homestay Booking", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || "homestay-" + Date.now(),
      renotify: true,
      requireInteraction: true,
      vibrate: [200, 100, 200],
      data: { url: data.url || "/" },
    })
  );
});

// Bấm vào thông báo: mở lại app (hoặc lấy tab đang mở sẵn) đúng trang liên quan.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});

// Nexo PMS Service Worker
// Cache strategy + offline fallback + update notifications

// Bump this on every deploy that changes sw.js or PRECACHE_ASSETS
const CACHE_VERSION = "nexo-pms-v7";
const CACHE_NAME = CACHE_VERSION;

// ── Cache limits ─────────────────────────────────────────────────────────────
// Max entries before we evict oldest; max age in seconds (7 days)
const STATIC_CACHE_MAX = 60;
const STATIC_CACHE_MAX_AGE_S = 7 * 24 * 60 * 60;

// Image cache (Supabase Storage / CDN) — separate limits
const IMAGE_CACHE_NAME = `${CACHE_VERSION}-images`;
const IMAGE_CACHE_MAX = 40;
const IMAGE_CACHE_MAX_AGE_S = 3 * 24 * 60 * 60;

// Network-first timeout for navigation (ms) — after this, serve cache
const NAVIGATE_TIMEOUT_MS = 3000;

// App shell — only real routes (never redirects like "/")
const PRECACHE_ASSETS = [
  "/offline",
  "/dashboard",
  "/icon-96x96.png",
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/apple-touch-icon.png",
];

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Evict entries from a cache that exceed maxEntries or maxAgeSeconds.
 * Relies on a sidecar cache (`${cacheName}-timestamps`) to track insertion time.
 */
async function evictStaleEntries(cacheName, maxEntries, maxAgeSeconds) {
  const cache = await caches.open(cacheName);
  const tsCache = await caches.open(`${cacheName}-ts`);
  const requests = await cache.keys();

  const now = Date.now();
  const cutoffMs = maxAgeSeconds * 1000;

  // Expire by age
  for (const req of requests) {
    const tsRes = await tsCache.match(req);
    if (tsRes) {
      const ts = parseInt(await tsRes.text(), 10);
      if (now - ts > cutoffMs) {
        await cache.delete(req);
        await tsCache.delete(req);
      }
    }
  }

  // Expire by count — delete oldest first
  const remaining = await cache.keys();
  if (remaining.length > maxEntries) {
    const toDelete = remaining.slice(0, remaining.length - maxEntries);
    await Promise.all(toDelete.map((r) => cache.delete(r)));
    await Promise.all(toDelete.map((r) => tsCache.delete(r)));
  }
}

/** Store a response in a cache and record its timestamp for expiry checks. */
async function putWithTimestamp(cacheName, request, response) {
  const cache = await caches.open(cacheName);
  const tsCache = await caches.open(`${cacheName}-ts`);
  await cache.put(request, response);
  await tsCache.put(
    request,
    new Response(String(Date.now()), {
      headers: { "Content-Type": "text/plain" },
    })
  );
}

/** Race a fetch against a timeout; returns null if the timeout fires first. */
function fetchWithTimeout(request, timeoutMs) {
  return Promise.race([
    fetch(request),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), timeoutMs)
    ),
  ]);
}

// ── Install: pre-cache app shell ─────────────────────────────────────────────
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: clean up old caches + Navigation Preload + notify clients ───────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      // Delete every cache except the current version and its sidecar caches
      caches.keys().then((names) =>
        Promise.all(
          names
            .filter(
              (n) =>
                n !== CACHE_NAME &&
                n !== `${CACHE_NAME}-ts` &&
                n !== IMAGE_CACHE_NAME &&
                n !== `${IMAGE_CACHE_NAME}-ts`
            )
            .map((n) => caches.delete(n))
        )
      ),
      // Enable Navigation Preload — lets the browser start the network request
      // in parallel with the SW boot instead of waiting for it to boot first.
      self.registration.navigationPreload?.enable(),
    ])
      .then(() => self.clients.claim())
      .then(() =>
        self.clients
          .matchAll({ type: "window", includeUncontrolled: true })
          .then((clients) =>
            clients.forEach((c) =>
              c.postMessage({ type: "SW_UPDATED", version: CACHE_VERSION })
            )
          )
      )
  );
});

// ── Fetch strategy ───────────────────────────────────────────────────────────
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip: non-GET, non-http, chrome-extension
  if (request.method !== "GET") return;
  if (!url.protocol.startsWith("http")) return;

  // ── 1. Network-only: Supabase API, auth, analytics, Next.js image opt ──────
  if (
    url.hostname.includes("supabase.co") ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/image") ||
    url.pathname === "/favicon.ico"
  ) {
    // Let the browser handle it; no respondWith = default network
    return;
  }

  // ── 2. Cache-first: Next.js static assets (hashed, immutable) ───────────────
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            putWithTimestamp(CACHE_NAME, request, response.clone())
              .then(() =>
                evictStaleEntries(
                  CACHE_NAME,
                  STATIC_CACHE_MAX,
                  STATIC_CACHE_MAX_AGE_S
                )
              )
              .catch(() => {});
          }
          return response;
        });
      })
    );
    return;
  }

  // ── 3. StaleWhileRevalidate: Supabase Storage images ─────────────────────────
  if (url.hostname.includes("supabase.co") && url.pathname.includes("/storage/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request).then((response) => {
          // Skip opaque responses — 0-byte body from CORS failures would poison cache
          if (response.type === "opaque" || !response.ok) return response;
          putWithTimestamp(IMAGE_CACHE_NAME, request, response.clone())
            .then(() =>
              evictStaleEntries(
                IMAGE_CACHE_NAME,
                IMAGE_CACHE_MAX,
                IMAGE_CACHE_MAX_AGE_S
              )
            )
            .catch(() => {});
          return response;
        });
        // Serve cached immediately, revalidate in background
        return cached || networkFetch;
      })
    );
    return;
  }

  // ── 4. CacheFirst: icons and static public assets ───────────────────────────
  if (
    url.pathname.match(/\.(png|jpg|jpeg|gif|webp|svg|ico|woff2|woff|ttf)$/) &&
    url.hostname === self.location.hostname
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, response.clone()))
              .catch(() => {});
          }
          return response;
        });
      })
    );
    return;
  }

  // ── 5. Network-first with timeout: navigation (pages) ────────────────────────
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          // Use Navigation Preload response if available (browser started
          // the fetch in parallel with SW boot — saves ~50-100 ms)
          const preloaded = await event.preloadResponse;
          if (preloaded) {
            if (preloaded.ok) {
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(request, preloaded.clone()))
                .catch(() => {});
            }
            return preloaded;
          }

          // Fall back to timed network fetch
          const response = await fetchWithTimeout(request, NAVIGATE_TIMEOUT_MS);
          if (response.ok) {
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, response.clone()))
              .catch(() => {});
          }
          return response;
        } catch {
          // Network unavailable or timed out — serve cached version
          const cached = await caches.match(request);
          if (cached) return cached;

          // Generic offline page for unvisited routes
          const offline = await caches.match("/offline");
          if (offline) return offline;

          // Last resort inline fallback (should rarely be reached)
          return new Response(
            '<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ออฟไลน์</title></head><body style="font-family:sans-serif;padding:2rem;background:#f8fafc;color:#0f172a;text-align:center"><h2>ไม่มีอินเทอร์เน็ต</h2><p>กรุณาตรวจสอบการเชื่อมต่อ แล้วลองอีกครั้ง</p><a href="/dashboard">กลับหน้าหลัก</a></body></html>',
            { headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        }
      })()
    );
    return;
  }

  // ── 6. Network-first: everything else (fonts served by Next.js, etc.) ────────
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});

// ── Push notification handler ─────────────────────────────────────────────────
self.addEventListener("push", (event) => {
  if (!event.data) return;

  const data = event.data.json();
  const options = {
    body: data.body || "",
    icon: "/icon-192x192.png",
    badge: "/icon-96x96.png",
    vibrate: [100, 50, 100],
    data: {
      url: data.url || "/dashboard",
      dateOfArrival: Date.now(),
    },
  };

  event.waitUntil(
    self.registration.showNotification(data.title || "Nexo PMS", options)
  );
});

// ── Notification click: open or focus the app at the target URL ───────────────
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/dashboard";

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && "focus" in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
      })
  );
});

// ── Push subscription change: re-subscribe when subscription expires ──────────
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    self.registration.pushManager
      .subscribe(event.oldSubscription.options)
      .then((subscription) => {
        // TODO: relay updated subscription to backend when push API is wired up
        console.log("[SW] Push subscription renewed:", subscription.endpoint);
      })
  );
});

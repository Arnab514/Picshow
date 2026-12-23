const CACHE_NAME = "picshow-shell-v12";
const IMAGE_CACHE_NAME = "picshow-images-v2";
const MAX_CACHED_IMAGES = 60;

async function cacheImage(cache, request, response) {
  try {
    await cache.put(request, response.clone());
    const requests = await cache.keys();
    if (requests.length > MAX_CACHED_IMAGES) {
      await Promise.all(
        requests
          .slice(0, requests.length - MAX_CACHED_IMAGES)
          .map((entry) => cache.delete(entry)),
      );
    }
  } catch (error) {
    console.warn("Could not cache a pose thumbnail:", error);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.add("/"))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) =>
              (key.startsWith("picshow-") || key.startsWith("posely-shell-")) &&
              key !== CACHE_NAME &&
              key !== IMAGE_CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET") return;

  if (url.origin !== self.location.origin) {
    const width = Number(url.searchParams.get("w"));
    if (
      url.hostname !== "images.unsplash.com" ||
      request.destination !== "image" ||
      !width ||
      width > 480
    ) {
      return;
    }

    event.respondWith(
      caches.open(IMAGE_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;

        const response = await fetch(request);
        if (response.ok || response.type === "opaque") {
          await cacheImage(cache, request, response);
        }
        return response;
      }),
    );
    return;
  }

  if (
    request.destination === "image" &&
    url.pathname.startsWith("/api/images/") &&
    url.searchParams.get("thumb") === "1"
  ) {
    event.respondWith(
      caches.open(IMAGE_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;

        const response = await fetch(request);
        if (
          response.ok &&
          /\bpublic\b/i.test(response.headers.get("Cache-Control") || "")
        ) {
          await cacheImage(cache, request, response);
        }
        return response;
      }),
    );
    return;
  }

  if (request.mode === "navigate") {
    if (url.pathname !== "/" || url.search) return;
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put("/", copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match("/");
          if (cached) return cached;
          return Response.error();
        }),
    );
    return;
  }

  const isAppAsset =
    request.destination === "script" ||
    request.destination === "style" ||
    request.destination === "font" ||
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/pose-points.json" ||
    url.pathname.startsWith("/guides/") ||
    url.pathname.startsWith("/models/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/icon.svg" ||
    url.pathname.startsWith("/icon-");

  if (isAppAsset) {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        if (cached) return cached;

        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }),
    );
  }
});

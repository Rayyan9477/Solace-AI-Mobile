/**
 * Lets Solace open without a connection, and shows its reminders.
 *
 * `scripts/build-web.js` fills in the two constants. What it must never do:
 * keep people on an old version (pages always come from the network first), or
 * keep anything from the servers (only this site's own files are touched).
 */
const VERSION = "__VERSION__";
/** Everything needed to start. File names contain a hash of their contents. */
const FILES = ["__FILES__"];

const CACHE = `solace-${VERSION}`;
const PAGE = "/index.html";
/** A connection that hangs is worse than none. */
const PAGE_TIMEOUT_MS = 4000;

/**
 * A file with a hash in its name never changes: the copy the browser has just
 * downloaded for the page will do, and a first visit does not load everything
 * twice. The others are asked for past the browser's cache, which may still
 * have the last version.
 */
const toKeep = (file) =>
  /^\/(_expo\/static|assets)\//.test(file) ? file : new Request(file, { cache: "reload" });

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map(toKeep)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("solace-") && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/** Kept once it was read, so that it can be read again without a connection. */
async function openList(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request.url, response.clone()).catch(() => undefined);
    return response;
  } catch (error) {
    const saved = await cache.match(request.url);
    if (saved) return saved;
    throw error;
  }
}

async function openPage(request) {
  const cache = await caches.open(CACHE);
  try {
    // Older Safari has no `timeout`, and must still get the newest page.
    const signal = AbortSignal.timeout?.(PAGE_TIMEOUT_MS);
    const response = await fetch(request, { signal });
    // A redirect is for the browser to follow: the site may have moved.
    if (response.ok || response.type === "opaqueredirect") return response;
    // The host answers with an error page: better the app than that.
    return (await cache.match(PAGE)) ?? response;
  } catch (error) {
    const saved = await cache.match(PAGE);
    if (saved) return saved;
    throw error;
  }
}

/** Safari asks for audio in pieces, and accepts nothing else. */
async function sliceOf(response, range) {
  const bytes = await response.arrayBuffer();
  const [, first, last] = /^bytes=(\d+)-(\d*)$/.exec(range) ?? [];
  const start = Number(first ?? 0);
  const end = last ? Math.min(Number(last), bytes.byteLength - 1) : bytes.byteLength - 1;
  return new Response(bytes.slice(start, end + 1), {
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${bytes.byteLength}`,
      "Content-Type": response.headers.get("Content-Type") ?? "application/octet-stream",
    },
    status: 206,
    statusText: "Partial Content",
  });
}

async function openFile(event) {
  const { request } = event;
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request.url);
  const range = request.headers.get("range");
  if (saved) return range ? sliceOf(saved, range) : saved;
  const response = await fetch(request);
  if (response.status === 200) {
    const copy = response.clone();
    // On a full device it cannot be kept, but it can still be used.
    event.waitUntil(cache.put(request.url, copy).catch(() => undefined));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(openPage(request));
  } else if (url.pathname === "/licenses.json") {
    event.respondWith(openList(request));
  } else if (url.pathname.startsWith("/_expo/static/") || url.pathname.startsWith("/assets/")) {
    event.respondWith(openFile(event));
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const kind = event.notification.data?.kind;
  event.waitUntil(
    self.clients
      .matchAll({ includeUncontrolled: true, type: "window" })
      .then(async ([open]) => {
        if (!open) return self.clients.openWindow("/notifications");
        await open.focus();
        return open.postMessage({ kind, type: "reminder-opened" });
      }),
  );
});

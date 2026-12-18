// Hands a program its files, as if they were on the server. index.html put them in the cache
importScripts("/spy.js");

// same as in _headers. They have to be added here, where a program can't change them
const rules = "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https://cdn.jsdelivr.net https://unpkg.com https://cdnjs.cloudflare.com https://esm.sh https://ga.jspm.io https://code.jquery.com https://ajax.googleapis.com https://raw.githubusercontent.com https://cdn.kastatic.org https://www.kasandbox.org https://fonts.googleapis.com https://fonts.gstatic.com; webrtc 'block'; upgrade-insecure-requests; frame-ancestors 'self' https://runthisthing.com http://localhost:5173 http://localhost:8787";

const answer = async ({ pathname }) => {
  const found = await (await caches.open("files")).match(pathname.replace(/\/$/, "/index.html"));
  const type = found?.headers.get("content-type") ?? "text/plain";
  const body = !found ? "Not found" : type.startsWith("text/html") ? withSpy(await found.text()) : found.body;
  return new Response(body, { status: found ? 200 : 404, headers: { "content-type": type, "content-security-policy": rules, "origin-agent-cluster": "?1" } });
};

oninstall = () => skipWaiting();
onfetch = e => {
  const url = new URL(e.request.url);
  if (url.origin === location.origin && url.search !== "?start" && e.request.destination !== "document") e.respondWith(answer(url));
};

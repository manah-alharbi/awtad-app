// خدمة الإشعارات في الخلفية: تستقبل الإشعار من السيرفر وتعرضه، والضغط عليه يفتح التطبيق.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

// ملفات الصفحة نفسها: دايماً نتأكد من السيرفر (بدون انتظار 10 دقائق)، عشان التحديثات توصل على طول
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== self.location.origin) return;
  // نسخة احتياطية للصفحة نفسها، عشان تفتح وتعرض «ما فيه اتصال» حتى بدون نت
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r && r.ok) { const c = r.clone(); caches.open("shell1").then(x => x.put(e.request, c)).catch(() => {}); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
});

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "أوتاد ريفيرا", {
    body: d.body || "",
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    tag: d.tag || undefined,
    data: { url: d.url || "./", k: d.k || "", nav: d.nav && typeof d.nav === "object" ? d.nav : null },
    actions: Array.isArray(d.actions) ? d.actions : []
  }));
});

importScripts("config.js");

// زر موافق/رفض من الإشعار: ينفّذ القرار بدون فتح التطبيق، ولو فشل يفتح التطبيق
async function runAct(k, a) {
  const cfg = self.AWTAD_CFG || {};
  const r = await fetch(cfg.appUrl + "?wp=act&k=" + encodeURIComponent(k) + "&a=" + a, { mode: "cors" });
  const j = await r.json();
  await self.registration.showNotification(j.ok ? "تم" : "ما تم", {
    body: j.msg || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "act-" + k
  });
  return !!j.ok;
}

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const d = e.notification.data || {};
  // أزرار تفتح التطبيق على مكان معيّن (مثل أزرار العائق: رد، حوّل، الموعد)
  const nav = d.nav && e.action && d.nav[e.action] ? d.nav[e.action] : "";
  const target = new URL(nav || d.url || "./", self.registration.scope).href;
  if ((e.action === "ok" || e.action === "no") && d.k) {
    e.waitUntil(runAct(d.k, e.action).catch(() => self.clients.openWindow(target)));
    return;
  }
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if (c.url.startsWith(self.registration.scope)) {
        await c.focus();
        c.postMessage({ awtad: "open", url: target });
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

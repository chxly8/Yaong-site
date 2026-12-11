// 똥꼬양이 공부시키기 — 폰 잠금화면 알림(웹 푸시)만 다루는 서비스워커 (화면 파일은 저장하지 않아서 업데이트가 바로 반영돼)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: '똥꼬양이 공부시키기', body: e.data ? e.data.text() : '' }; }
  const base = self.registration.scope;
  e.waitUntil(self.registration.showNotification(d.title || '똥꼬양이 공부시키기', {
    body: d.body || '새 알림이 왔어!', icon: base + 'img/icon-192.png', badge: base + 'img/badge-96.png',
    tag: d.tag || undefined, renotify: !!d.tag, data: { url: base + (d.url || '#/notifs') },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) if (c.url.startsWith(self.registration.scope)) { await c.focus(); try { c.navigate(url); } catch (_) {} return; }
    await self.clients.openWindow(url);
  })());
});

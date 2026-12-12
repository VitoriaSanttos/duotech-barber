/* sw-avisos.js · recebe os avisos no celular (lembretes, vaga aberta, pagamento confirmado…)
   Não guarda páginas em cache: só mostra os avisos e abre a tela certa ao tocar. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { texto: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Barbearia', {
    body: d.texto || '', icon: 'img/icone-192.png', badge: 'img/icone-mono.png', lang: 'pt-BR',
    data: { url: d.url || './' }, tag: d.tag || undefined,
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(lista => {
    for (const c of lista) if (c.url === url && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});

// The offline copy for Home Screen icons saved at the old address (/Dodgy/ or /Snowball/). It takes over from the
// app's own old one, and only when that app says an update may go in. With no signal, files come from the new
// address's saved copy, or from the one the icon already had. Nothing saved by the user lives here.
const OLD = new URL('./', self.location).pathname, NEW = OLD.toLowerCase(), KEEP = 'moved' + OLD;
const saved = url => caches.match(url, { ignoreSearch: true });

self.addEventListener('install', e => e.waitUntil(caches.open(KEEP).then(c => c.add(new Request(OLD, { cache: 'reload' })))));
self.addEventListener('message', e => { if (e.data?.type === 'SKIP_WAITING') self.skipWaiting(); });

/** The saved app itself, set to load its files from the new address. */
async function savedApp(err) {
  const app = (await saved(NEW + 'index.html')) || (await saved(OLD + 'index.html'));
  if (!app) throw err;
  const html = (await app.text()).replace(/<head>/i, `$&<base href="${NEW}">`);
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}

async function answer(req) {
  const { origin, pathname } = new URL(req.url);
  if (req.mode === 'navigate') {
    // The old address itself is always this small moved page; any other page there goes to the internet.
    if (pathname !== OLD && pathname !== OLD + 'index.html') return fetch(req);
    // Snowball's own offline copy clears everyone else's when it updates, so the moved page can be missing here.
    return (await (await caches.open(KEEP)).match(OLD)) || fetch(req).catch(savedApp);
  }
  if (origin !== location.origin || !pathname.startsWith(NEW)) return (await saved(req)) || fetch(req);
  const page = pathname === NEW ? NEW + 'index.html' : pathname;
  const hit = await saved(page);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok) return res;
    return (await saved(page.replace(NEW, OLD))) || res;
  } catch (err) {
    const old = await saved(page.replace(NEW, OLD));
    if (old) return old;
    throw err;
  }
}
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(answer(e.request)); });

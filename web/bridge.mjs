import { handler } from './shims/http.mjs';
let cookie = '';
async function call(method, url, body) {
  const u = new URL(url, location.href);
  const chunks = body == null ? [] : [String(body)];
  const req = {
    method, url: u.pathname + u.search,
    headers: { host: 'localhost', cookie, ...(body != null ? { 'content-type': 'application/json' } : {}) },
    setEncoding() {}, async *[Symbol.asyncIterator]() { for (const c of chunks) yield c; }
  };
  return new Promise(resolve => {
    const headers = {}; let status = 200; const parts = [];
    const res = {
      setHeader(k, v) { headers[k.toLowerCase()] = v; },
      getHeader(k) { return headers[k.toLowerCase()]; },
      writeHead(s, h = {}) { status = s; for (const k in h) headers[k.toLowerCase()] = h[k]; return res; },
      write(d) { if (d != null) parts.push(typeof d === 'string' ? new TextEncoder().encode(d) : new Uint8Array(d)); },
      end(d) {
        res.write(d);
        const sc = headers['set-cookie'];
        if (sc) { const m = String(sc).match(/talent_demo=([^;]*)/); if (m) cookie = m[1] ? 'talent_demo=' + m[1] : ''; }
        delete headers['set-cookie']; delete headers['content-security-policy'];
        resolve(new Response(new Blob(parts), { status, headers }));
      },
      get headersSent() { return false; }
    };
    Promise.resolve(handler(req, res)).catch(e => resolve(new Response(JSON.stringify({ error: e.message }), { status: 500, headers: { 'content-type': 'application/json' } })));
  });
}
const isApi = url => { try { const u = new URL(url, location.href); return u.origin === location.origin && u.pathname.startsWith('/api/'); } catch { return false; } };
const realFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  if (typeof url === 'string' && url.startsWith('/api/')) return call((init.method || 'GET').toUpperCase(), url, init.body);
  return realFetch(input, init);
};
async function download(url) {
  const r = await call('GET', url);
  if (!r.ok) { let m = 'No se pudo descargar.'; try { m = (await r.json()).error || m; } catch {} alert(m); return; }
  const cd = r.headers.get('content-disposition') || '';
  const name = decodeURIComponent((cd.match(/filename\*=UTF-8''([^;]+)/) || [])[1] || '') || (cd.match(/filename="([^"]+)"/) || [])[1] || 'descarga';
  const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href]');
  if (a && a.getAttribute('href').startsWith('/api/')) { e.preventDefault(); e.stopPropagation(); download(a.getAttribute('href')); }
}, true);
document.addEventListener('submit', e => {
  const f = e.target, act = f.getAttribute && f.getAttribute('action');
  if (act && act.startsWith('/api/') && (f.method || 'get').toLowerCase() === 'get') {
    e.preventDefault(); e.stopPropagation();
    const qs = new URLSearchParams(new FormData(f)).toString();
    download(act + (qs ? '?' + qs : ''));
  }
}, true);
globalThis.__talentDownload = download;

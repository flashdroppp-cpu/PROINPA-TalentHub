export let handler = null;
export function createServer(h) { handler = h; return { listen(p, host, cb) { cb && cb(); return this; }, address() { return { port: 3000 }; }, close() {} }; }
export default { createServer };

const mem = new Map();
const enoent = p => Object.assign(new Error('ENOENT: ' + p), { code: 'ENOENT' });
export async function readFile(p, enc) { if (!mem.has(p)) throw enoent(p); return mem.get(p); }
export async function writeFile(p, data) { mem.set(p, data); }
export async function mkdir() {}
export async function rename(a, b) { if (!mem.has(a)) throw enoent(a); mem.set(b, mem.get(a)); mem.delete(a); }
const off = async () => { throw new Error('Carpeta local no disponible en la versión web.'); };
export const lstat = off, open = off, readdir = off, realpath = off;
export default { readFile, writeFile, mkdir, rename, lstat, open, readdir, realpath };

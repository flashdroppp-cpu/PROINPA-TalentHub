import { sha256 } from '@noble/hashes/sha2.js';
import { Buffer } from 'buffer';
export const randomUUID = () => globalThis.crypto.randomUUID();
export function createHash(alg) {
  if (alg !== 'sha256') throw new Error('hash no soportado: ' + alg);
  const parts = [];
  return { update(x) { parts.push(typeof x === 'string' ? Buffer.from(x, 'utf8') : Buffer.from(x)); return this; },
    digest(enc) { const out = Buffer.from(sha256(Buffer.concat(parts))); return enc ? out.toString(enc) : out; } };
}
export default { randomUUID, createHash };

import * as pako from 'pako';
import { Buffer } from 'buffer';
export const inflateRawSync = b => Buffer.from(pako.inflateRaw(b));
export const inflateSync = b => Buffer.from(pako.inflate(b));
export const deflateRawSync = b => Buffer.from(pako.deflateRaw(b));
export const deflateSync = b => Buffer.from(pako.deflate(b));
const T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(data, value = 0) { const b = typeof data === 'string' ? Buffer.from(data) : data; let c = (value ^ 0xFFFFFFFF) >>> 0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
export default { inflateRawSync, inflateSync, deflateRawSync, deflateSync, crc32 };

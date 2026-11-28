import snap from '../../integral/agrovoc-snapshot.json';
export const constants = { O_RDONLY: 0, O_NOFOLLOW: 0 };
export function readFileSync(p) { if (String(p).includes('agrovoc-snapshot.json')) return JSON.stringify(snap); throw new Error('readFileSync no disponible: ' + p); }
export default { readFileSync, constants };

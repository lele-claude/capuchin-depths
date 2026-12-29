// Reporting and blocking. A blocked player is never shown or heard again on this device.
// Players are recognised by a random tag each game makes for itself; it says nothing about who they are.
import { S, save } from './state.js?v=ee7fa148a2';
// Where reports go: a Google Form with one paragraph question. {url: 'https://docs.google.com/forms/d/e/.../formResponse', field: 'entry.123'}
// While this is null, reports are only kept on the player's own device, and the game says so.
export const FORM = null;
export const REASONS = ['Bullying or hate', 'Creepy or sexual talk', 'Asking for private info', 'Cheating or spoiling', 'Something else'];
const ABC = 'abcdefghjkmnpqrstuvwxyz23456789'; if (!/^[a-z2-9]{10}$/.test(S.tag || '')) { S.tag = [...crypto.getRandomValues(new Uint8Array(10))].map(b => ABC[b % ABC.length]).join(''); save(); }
S.blocked = (Array.isArray(S.blocked) ? S.blocked : []).slice(-200); S.reports = (Array.isArray(S.reports) ? S.reports : []).slice(-20);
const visit = new Set(); // players from an old version have no tag, so they can only be blocked for this visit
export const isBlocked = p => !!(p.q && S.blocked.some(b => b.t === p.q)) || visit.has(p.u);
export function block(p) { if (p.u) visit.add(p.u); if (p.q && !S.blocked.some(b => b.t === p.q)) { S.blocked.push({ t: p.q, n: p.name, u: p.u || '' }); save(); } }
export function unblock(t) { const b = S.blocked.find(q => q.t === t); if (b?.u) visit.delete(b.u); S.blocked = S.blocked.filter(q => q.t !== t); save(); }
export const textOf = r => `Capuchin Depths report\nWhen: ${r.at}\nRoom: ${r.room}\nPlayer: ${r.name} (tag ${r.tag || 'none'})\nReason: ${r.reason}\nReported by: tag ${S.tag}\nVersion: ${r.v}`;
// blocks the player and files the report; resolves to 'sent', 'kept' (no address set up) or 'failed'
export async function report(p, reason, room, v) {
  const r = { at: new Date().toISOString(), room: room || 'none', name: p.name, tag: p.q || '', reason: REASONS[reason] || REASONS[4], v }; block(p); S.reports.push(r); S.reports = S.reports.slice(-20); save(); if (!FORM) return 'kept';
  try { await fetch(FORM.url, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ [FORM.field]: textOf(r) }) }); return 'sent'; } catch { return 'failed'; }
}
export const outcome = k => k === 'sent' ? 'Your report was sent. You will not see or hear them again.' : k === 'failed' ? 'You will not see or hear them again, but the report could not be sent. You can copy it in Settings.' : 'You will not see or hear them again. The report is saved in Settings: show it to an adult.';

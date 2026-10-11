export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function today(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function addDays(dateStr, n) { const d = new Date(dateStr + 'T12:00:00'); d.setDate(d.getDate() + n); return today(d); }
export function daysBetween(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); }
export function safeGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
export function safeSet(key, v) { try { localStorage.setItem(key, v); } catch { /* storage blocked: progress lives in memory */ } }
/** Choose n distractors from pool, preferring ones whose label length is close to the answer's (avoids a
 *  "pick the longest option" tell), then shuffle with the answer. */
export function options(answer, pool, label, n = 3) {
  const al = label(answer).length;
  const seen = new Set([label(answer)]);
  const cands = shuffle(pool).filter((x) => { const l = label(x); if (seen.has(l)) return false; seen.add(l); return true; });
  cands.sort((a, b) => Math.abs(label(a).length - al) - Math.abs(label(b).length - al));
  return shuffle([answer, ...shuffle(cands.slice(0, n + 3)).slice(0, n)]);
}

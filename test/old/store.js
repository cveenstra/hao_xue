// Progress state: localStorage working copy, optional cloud copy (cloud.js), spaced repetition.
import { safeGet, safeSet, today, addDays, daysBetween } from './util.js';

const KEY = 'haoxue.v1';
const INTERVALS = [0, 1, 3, 7, 16, 35, 80]; // days, by box
export const DAILY_GOAL = 30;

function fresh() {
  return { v: 1, savedAt: 0, xp: 0, streak: { count: 0, last: null }, daily: { date: today(), xp: 0 },
    lessons: {}, items: {}, chars: {}, tones: { right: 0, wrong: 0 },
    settings: { trad: false, pinyin: 'auto', audio: true, speed: 0.8 } };
}

let state = load();
const listeners = new Set();
let writeHook = null;

function load() {
  try {
    const raw = safeGet(KEY);
    if (raw) return { ...fresh(), ...JSON.parse(raw) };
  } catch { /* corrupt: start fresh */ }
  return fresh();
}
export const getState = () => state;
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function setWriteHook(fn) { writeHook = fn; }
export function save() {
  state.savedAt = Date.now();
  safeSet(KEY, JSON.stringify(state));
  listeners.forEach((l) => l(state));
  if (writeHook) writeHook();
}
export function replaceFromCloud(next) {
  state = { ...fresh(), ...structuredClone(next) };
  safeSet(KEY, JSON.stringify(state));
  listeners.forEach((l) => l(state));
}

/** Union of two progress copies: nothing learned on either device is lost. */
export function merge(a, b) {
  const out = { ...fresh(), ...structuredClone(a) };
  b = structuredClone(b);
  out.xp = Math.max(a.xp || 0, b.xp || 0);
  if ((b.streak?.last || '') > (a.streak?.last || '') || ((b.streak?.last === a.streak?.last) && (b.streak?.count || 0) > (a.streak?.count || 0))) out.streak = b.streak;
  if ((b.daily?.date || '') > (a.daily?.date || '') || (b.daily?.date === a.daily?.date && (b.daily?.xp || 0) > (a.daily?.xp || 0))) out.daily = b.daily;
  for (const [k, v] of Object.entries(b.lessons || {})) {
    const cur = out.lessons[k];
    out.lessons[k] = cur ? { done: cur.done || v.done, best: Math.max(cur.best || 0, v.best || 0), at: Math.max(cur.at || 0, v.at || 0) } : v;
  }
  for (const field of ['items', 'chars']) {
    for (const [k, v] of Object.entries(b[field] || {})) {
      const cur = out[field][k];
      if (!cur || (v.at || 0) > (cur.at || 0)) out[field][k] = v;
    }
  }
  out.tones = { right: Math.max(a.tones?.right || 0, b.tones?.right || 0), wrong: Math.max(a.tones?.wrong || 0, b.tones?.wrong || 0) };
  out.settings = (b.savedAt || 0) > (a.savedAt || 0) ? { ...out.settings, ...b.settings } : out.settings;
  out.savedAt = Math.max(a.savedAt || 0, b.savedAt || 0);
  return out;
}

// ---- spaced repetition (Leitner boxes)
function record(field, id, outcome) {
  const now = today();
  const cur = state[field][id] || { b: 0, due: now, r: 0, w: 0 };
  if (outcome === 'right') { cur.b = Math.min(cur.b + 1, INTERVALS.length - 1); cur.r++; }
  else { cur.b = 0; cur.w++; } // 'wrong' and 'peek' both bring the card back soon
  cur.due = addDays(now, INTERVALS[cur.b]);
  cur.at = Date.now();
  state[field][id] = cur;
}
export const recordItem = (id, outcome) => record('items', id, outcome);
export function recordChar(ch, accuracy) {
  record('chars', ch, accuracy >= 0.8 ? 'right' : 'wrong');
  const c = state.chars[ch];
  c.acc = Math.round(((c.acc ?? accuracy) * 0.5 + accuracy * 0.5) * 100) / 100;
  c.traced = (c.traced || 0) + 1;
}
export function strength(rec) {
  if (!rec) return 0;
  const overdue = Math.max(0, daysBetween(rec.due, today()));
  return Math.max(0, Math.min(1, (rec.b + 1) / INTERVALS.length - overdue * 0.04));
}
export function dueItems(field = 'items') {
  const t = today();
  return Object.entries(state[field]).filter(([, r]) => r.due <= t).sort((a, b) => a[1].b - b[1].b || a[1].due.localeCompare(b[1].due)).map(([id]) => id);
}

// ---- XP, daily goal, streak
export function addXp(n) {
  const t = today();
  if (state.daily.date !== t) state.daily = { date: t, xp: 0 };
  state.daily.xp += n;
  state.xp += n;
  const last = state.streak.last;
  if (last !== t) {
    state.streak.count = last && daysBetween(last, t) === 1 ? state.streak.count + 1 : 1;
    state.streak.last = t;
  }
}
export function liveStreak() {
  const { last, count } = state.streak;
  if (!last) return 0;
  return daysBetween(last, today()) <= 1 ? count : 0;
}
export function todayXp() { return state.daily.date === today() ? state.daily.xp : 0; }
export function completeLesson(id, score) {
  const cur = state.lessons[id] || {};
  state.lessons[id] = { done: true, best: Math.max(cur.best || 0, score), at: Date.now() };
}
export function resetAll() { state = fresh(); save(); }

// Saves progress to the claude.ai artifact's per-person store when the app runs there
// (data/users/<your id>/progress). Elsewhere (GitHub Pages, a local file) window.claude is absent
// and localStorage stays the only copy.
import { getState, replaceFromCloud, setWriteHook, merge } from './store.js';

const PUSH_DELAY_MS = 1500;
let status = 'off';
const listeners = new Set();
export const cloudStatus = () => status;
export function onCloudStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function setStatus(s) { if (s !== status) { status = s; listeners.forEach((l) => l(s)); } }

let ref = null, timer = null, dirty = false, busy = false;

async function push(retried = false) {
  if (!ref || !dirty || busy) return;
  dirty = false; busy = true;
  setStatus('saving');
  try {
    await ref.set(structuredClone(getState()));
    setStatus('synced');
  } catch (e) {
    const code = e && e.code;
    if (code === 'unavailable' && !retried) { dirty = true; busy = false; setTimeout(() => push(true), 1000 + Math.random() * 2000); return; }
    if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'invalid_argument'].includes(code)) { ref = null; setStatus('off'); }
    else { dirty = true; setStatus('error'); }
  } finally { busy = false; }
  if (dirty) schedule();
}
function schedule() { if (!ref) return; dirty = true; clearTimeout(timer); timer = setTimeout(push, PUSH_DELAY_MS); }

export async function startCloudSync() {
  let claude;
  try { claude = window.claude; } catch { return; }
  if (!claude || typeof claude.use !== 'function') return;
  setStatus('connecting');
  let db = null, user = null;
  try { [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); } catch { /* unavailable */ }
  const uid = user ? await user.id() : null;
  if (!db || !uid) { setStatus('off'); return; }
  try { ref = db.doc(`data/users/${uid}/progress`); } catch { setStatus('off'); return; }
  try {
    const snap = await ref.get();
    const remote = snap.exists ? snap.data() : null;
    if (remote) {
      // First sync on this device: keep everything from both copies.
      replaceFromCloud(merge(getState(), remote));
    }
    dirty = true;
    await push();
  } catch { setStatus('error'); }
  setWriteHook(schedule);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && dirty) { clearTimeout(timer); push(); } });
}

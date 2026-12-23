// A copy with the learner's Claude account, when the app runs as a private claude.ai
// artifact. There the page can keep one document for each person, at
// data/users/<id>/progress, so progress follows them from phone to computer. Anywhere else
// there is no window.claude, and this does nothing.
//
// Every save first reads the account's copy and joins it with the one here, so a copy that
// could not be read, or that another device has just changed, is never written over.
const WAIT = 1500, GONE = ['revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'invalid_argument'];
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

/**
 * `mine()` gives what is kept here, `take(copy)` joins the account's copy into it, `tell(status)`
 * hears how it goes: off, connecting, saving, synced or error.
 */
export const cloudOf = ({ claude, mine, take, tell = () => {}, wait = WAIT }) => {
  let doc = null, timer = null, busy = null, open = false, status = 'off'; // the only things that change here
  const say = (now) => { if (now !== status) { status = now; tell(now); } };
  const joinAndSave = async (tries = 1) => {
    try {
      const snap = await doc.get();
      if (snap?.exists) take(JSON.parse(JSON.stringify(snap.data())));
      await doc.set(JSON.parse(JSON.stringify(mine())));
      say('synced');
    } catch (e) {
      if (GONE.includes(e?.code)) { doc = null; say('off'); return; }
      if (e?.code === 'unavailable' && tries) { await pause(wait); await joinAndSave(tries - 1); return; }
      open = true; // it goes with the next change, or when the page is hidden
      say('error');
    }
  };
  const save = async () => {
    clearTimeout(timer);
    if (!doc || busy) return busy;
    open = false; say('saving');
    busy = joinAndSave();
    await busy;
    busy = null;
    if (open && status === 'synced') return save();
    return null;
  };
  return {
    status: () => status,
    /** Finds the account's document. Gives false when there is none. */
    start: async () => {
      if (typeof claude?.use !== 'function') return false;
      say('connecting');
      try {
        const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = await user?.id();
        doc = db && id ? db.doc(`data/users/${id}/progress`) : null;
      } catch { doc = null; }
      if (!doc) { say('off'); return false; }
      await save();
      return true;
    },
    /** Something changed here. It is saved a moment later. */
    changed: () => { if (!doc) return; open = true; clearTimeout(timer); timer = setTimeout(save, wait); },
    /** The page is about to go. */
    now: () => (doc && open ? save() : null),
  };
};

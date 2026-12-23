// The device's storage. It may be missing, full or not allowed: then the app goes on
// without it, and nothing is kept after this visit.
export const storeOf = (storage = (() => { try { return globalThis.localStorage; } catch { return null; } })()) => ({
  read: (key) => { try { const x = JSON.parse(storage.getItem(key)); return x && typeof x === 'object' ? x : null; } catch { return null; } },
  write: (key, value) => { try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
});

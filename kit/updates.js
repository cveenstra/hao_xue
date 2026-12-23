// The offline copy, and new versions. A new one is fetched in the background and waits. It
// is taken when nothing is going on: never inside a lesson, and not while someone types.
const EVERY = 30 * 60000;
/** Only on the web, or on this machine when the address says ?offline, for the tests. */
const wanted = ({ protocol, search }) => protocol === 'https:' || (protocol === 'http:' && new URLSearchParams(search).has('offline'));

/** A page in a closed frame may not even ask for it. */
const workers = () => { try { return globalThis.navigator?.serviceWorker ?? null; } catch { return null; } };

export const updatesOf = ({ sw = workers(), place = globalThis.location, page = globalThis.document, reload = () => place.reload(), every = EVERY } = {}) => {
  let calm = true, waiting = null; // the only things that change here
  const change = () => { if (calm) waiting?.postMessage('change over'); };
  return {
    calm: (yes) => { calm = yes; change(); },
    start: () => {
      if (!sw || !wanted(place)) return;
      let first = !sw.controller, checked = Date.now(); // on the very first visit the page is already up to date
      sw.addEventListener('controllerchange', () => { if (first) first = false; else reload(); });
      sw.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
        const found = (fresh) => fresh?.addEventListener('statechange', () => { if (fresh.state === 'installed' && sw.controller) { waiting = fresh; change(); } });
        if (reg.waiting && sw.controller) { waiting = reg.waiting; change(); }
        found(reg.installing);
        reg.addEventListener('updatefound', () => found(reg.installing));
        page.addEventListener('visibilitychange', () => { if (!page.hidden && Date.now() - checked > every) { checked = Date.now(); reg.update().catch(() => {}); } });
      }).catch((e) => console.info('This visit has no offline copy:', e.message));
    },
  };
};

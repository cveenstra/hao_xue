// Progress in a file, and back out of one. Pure: text goes in and comes out.
import { count, listed } from './html.js';
import { tidy } from './progress.js';

export const fileName = (app, today) => `${app.id}-${today}.json`;
/** `at` is the time, as text. */
export const fileOf = (app, { kept, settings }, at) => `${JSON.stringify({ app: app.id, at, kept, settings }, null, 1)}\n`;

const isMap = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
/** What a file holds: { kept, settings, said } or { fault }. A bare save, as the storage has it, is fine too. */
export const readFile = (app, text) => {
  const parsed = (() => { try { return JSON.parse(text); } catch { return null; } })();
  if (!isMap(parsed)) return { fault: 'This is not a backup file.' };
  if (parsed.app && parsed.app !== app.id) return { fault: `This is a backup of another app, ${String(parsed.app).slice(0, 30)}.` };
  const kept = parsed.app ? parsed.kept : parsed, progress = isMap(kept) ? tidy(app.saved.unpack(kept).progress) : null;
  const cards = progress ? Object.keys(progress.srs).length : 0, done = progress ? Object.keys(progress.done).length : 0;
  if (!cards && !done) return { fault: 'There is no progress in this file.' };
  return { kept, settings: isMap(parsed.settings) ? parsed.settings : null, said: `Done. ${listed([done ? count(done, 'finished lesson') : '', cards ? count(cards, 'card') : ''].filter(Boolean))} from the file are in.` };
};

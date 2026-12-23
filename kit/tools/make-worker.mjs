// Writes sw.js, the offline copy: worker.js with the site's files, a mark of what is in each,
// and a version made from them all. Same files, same worker. Run it after any change to the site
// (npm run worker); a test fails while it is out of date.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, siteFiles } from './files.mjs';

const PREFIX = "'__PREFIX__'", VERSION = "'__VERSION__'", FILES = "{ __FILES__: '' }"; // the places to fill in
const sha = (...parts) => parts.reduce((h, part) => h.update(part), createHash('sha256')).digest('hex');

/** `files` is a list of [path, content], paths from the folder of index.html. Pure. */
export const workerFor = (template, name, files) => {
  for (const place of [PREFIX, VERSION, FILES]) if (template.split(place).length !== 2) throw new Error(`worker.js must have ${place} once`);
  const kept = files.filter(([path]) => path !== 'sw.js').toSorted(([a], [b]) => (a < b ? -1 : 1)).map(([path, content]) => [path, sha(content).slice(0, 16)]);
  const version = sha(template, JSON.stringify(kept)).slice(0, 12);
  return { version, source: template.replace(PREFIX, () => JSON.stringify(`${name}-`)).replace(VERSION, () => JSON.stringify(version)).replace(FILES, () => JSON.stringify(Object.fromEntries(kept), null, 1)) };
};
/** The worker of an app. The name of its folder keeps its copies apart from those of other apps at the same address. */
export const worker = (config) => workerFor(readFileSync(join(import.meta.dirname, 'worker.js'), 'utf8'), config.base.replaceAll('/', ''), siteFiles(config));

if (import.meta.main) { const config = await loadConfig(), { version, source } = worker(config); writeFileSync(join(config.root, 'sw.js'), source); console.log(`sw.js: version ${version}`); }

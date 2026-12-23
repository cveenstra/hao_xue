// The app as a folder of files for a private claude.ai artifact: without the worker and the
// parts for installing, which a page there may not have, and without the line for search
// engines, which says that it works offline. It only writes the folder. The progress is then
// kept in the reader's own account (see kit/cloud.js).
//   node kit/tools/make-artifact.mjs <a new or empty folder>
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { loadConfig, siteFiles } from './files.mjs';

const ONLY_OUTSIDE = /^\s*<(?:link rel="(?:icon|apple-touch-icon|manifest)"|meta name="description")[^>]*>\n/gm;
/** Of the site's files as [path, content], those that the artifact needs. Pure. */
export const artifactOf = (files) => files.filter(([path]) => !path.startsWith('icons/') && path !== 'manifest.webmanifest').map(([path, content]) => [path, path === 'index.html' ? String(content).replace(ONLY_OUTSIDE, '') : content]);

if (import.meta.main) {
  const [to] = process.argv.slice(2);
  if (!to || (existsSync(to) && readdirSync(to).length)) { console.log('Name a new or empty folder: node kit/tools/make-artifact.mjs <folder>'); process.exit(1); }
  const files = artifactOf(siteFiles(await loadConfig()));
  for (const [path, content] of files) { const at = join(resolve(to), path); mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, content); }
  console.log(`${files.length} files, ${Math.round(files.reduce((n, [, x]) => n + Buffer.byteLength(x), 0) / 1024)} kB, in ${resolve(to)}`);
}

// The list of the kit's files with the SHA-256 of each, and one version made from them all.
// Every app has its own copy of this folder. The list is how the copies stay the same: two
// apps have the same kit when their versions are the same.
//   node kit/tools/manifest.mjs --check   fails when a file was added, changed or taken away
//   node kit/tools/manifest.mjs           writes the list again, after a change to the kit
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const KIT = join(import.meta.dirname, '..'), LIST = 'MANIFEST.json';
const sha = (x) => createHash('sha256').update(x).digest('hex');
/** The files of a folder as [path, content], without the list itself and what the system leaves behind. */
export const kitFiles = (root = KIT) => readdirSync(root, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(root, join(e.parentPath, e.name)).split(sep).join('/')).filter((p) => p !== LIST && !/(^|\/)\./.test(p)).map((p) => [p, readFileSync(join(root, p))]);
/** The list for these files. Pure; the order they come in does not matter. */
export const listOf = (files) => {
  const marks = files.map(([path, content]) => [path, sha(content)]).toSorted(([a], [b]) => (a < b ? -1 : 1));
  return { version: sha(JSON.stringify(marks)).slice(0, 12), files: Object.fromEntries(marks) };
};
/** What is not as the list says, in plain sentences. Pure. */
export const faultsOf = (said, now) => [
  ...Object.keys(said.files).filter((p) => !(p in now.files)).map((p) => `kit/${p} is gone`),
  ...Object.keys(now.files).filter((p) => !(p in said.files)).map((p) => `kit/${p} is not in the list`),
  ...Object.keys(now.files).filter((p) => p in said.files && said.files[p] !== now.files[p]).map((p) => `kit/${p} has changed`),
  ...(said.version === now.version || JSON.stringify(said.files) !== JSON.stringify(now.files) ? [] : ['the version is not made from these files']),
];
/** The list as it was written down. */
export const written = (root = KIT) => (existsSync(join(root, LIST)) ? JSON.parse(readFileSync(join(root, LIST), 'utf8')) : { version: '', files: {} });

if (import.meta.main) {
  const now = listOf(kitFiles()), faults = faultsOf(written(), now);
  if (!process.argv.includes('--check')) { writeFileSync(join(KIT, LIST), `${JSON.stringify(now, null, 1)}\n`); console.log(`kit ${now.version}: ${Object.keys(now.files).length} files written down`); }
  else if (faults.length) { console.log(`${faults.join('\n')}\nThe kit is one thing in every app. Change it in the Hebrew app first, then copy the whole folder.`); process.exitCode = 1; }
  else console.log(`kit ${now.version}: all ${Object.keys(now.files).length} files are as the list says`);
}

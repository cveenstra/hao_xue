// The files of the site, as the other tools need them. Reads the disk; changes nothing.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const HIDDEN = /(^|\/)\.|\.DS_Store$/;
const under = (path, folder) => path === folder || path.startsWith(`${folder}/`);
/** Every file of the site as [path, content], in order. Paths are written with '/', from the root. */
export const siteFiles = ({ root, site, leave = [] }) => site.filter((x) => existsSync(join(root, x))).flatMap((x) => {
  const at = join(root, x);
  return statSync(at).isFile() ? [x] : readdirSync(at, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(root, join(e.parentPath, e.name)).split(sep).join('/'));
}).filter((x) => !HIDDEN.test(x) && !leave.some((l) => under(x, l))).toSorted().map((x) => [x, readFileSync(join(root, x))]);
const TEXT = /\.(html|js|mjs|json|css|webmanifest)$/, REMARKS = /^\s*(?:\/\/|\/\*|\*).*$/gm;
/** Everything that is text in the site and can come on the screen: what the fonts have to be able to show. */
export const siteText = (config) => siteFiles(config).filter(([path]) => TEXT.test(path) && path !== 'sw.js').map(([, content]) => (config.unseen ?? []).reduce((text, part) => text.replace(part, ''), content.toString('utf8').replace(REMARKS, ''))).join('\n');
const WRITTEN = /\.(html|js|mjs|json|css|webmanifest|md|py|yml)$|^LICENSE$/, THEIRS = /^(node_modules|package-lock\.json|scripts\/source)(\/|$)/;
/** What people wrote in this repository, remarks too, as [path, text]: the site, its tools and its papers, but not what others wrote. */
export const writtenText = (root) => siteFiles({ root, site: readdirSync(root).filter((x) => !HIDDEN.test(x) && !THEIRS.test(x)), leave: ['scripts/source'] }).filter(([path]) => WRITTEN.test(path)).map(([path, content]) => [path, content.toString('utf8')]);
/** One after the other. The font tools share memory between calls, so two at once spoil each other. */
export const inTurn = (list, f) => list.reduce(async (all, x, i) => [...await all, await f(x, i)], Promise.resolve([]));
/** The app's own config, from the folder where a tool is started. */
export const loadConfig = async (dir = process.cwd()) => (await import(join(dir, 'app.config.mjs'))).default;

// Starts the Mandarin app: reads the course, waits for the letters, and hands both to the kit.
import { start } from '../kit/start.js';
import { DATA, makeApp } from './hao-xue.js';

const read = async (name) => [name, await (await fetch(new URL(`../data/${name}.json`, import.meta.url))).json()];
const FONTS = [['500 20px "LXGW WenKai"', '好hǎo'], ['500 20px "Besley"', 'Aa'], ['700 20px "Besley"', 'Aa']];
const letters = Promise.race([Promise.all(FONTS.map(([font, text]) => document.fonts.load(font, text))), new Promise((done) => { setTimeout(done, 3000); })]).catch(() => {});
const [files] = await Promise.all([Promise.all(DATA.map(read)).then(Object.fromEntries), letters]);
start(makeApp(files));

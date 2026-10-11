import { loadData } from './data.js';
import { subscribe, liveStreak, todayXp, getState } from './store.js';
import { startCloudSync, onCloudStatus, cloudStatus } from './cloud.js';
import { onVoice } from './speech.js';
import { learnView, charsView, tonesView, reviewView, moreView } from './views.js';
import { $, h } from './util.js';

const TABS = [
  ['learn', 'Learn', '学'], ['chars', 'Characters', '字'], ['tones', 'Tones', '声'], ['review', 'Review', '复'], ['more', 'More', '多'],
];
const VIEWS = { learn: learnView, chars: charsView, tones: tonesView, review: reviewView, more: moreView };

const app = {
  tab: 'learn',
  main: null, playRoot: null, playing: false,
  go(tab) {
    if (!VIEWS[tab]) tab = 'learn';
    this.tab = tab;
    try { if (location.hash.slice(1) !== tab) history.replaceState(null, '', '#' + tab); } catch { /* sandboxed */ }
    this.render();
  },
  render() {
    if (this.playing) return;
    this.main.innerHTML = '';
    this.main.append(VIEWS[this.tab](this));
    document.querySelectorAll('.tabbar button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === this.tab ? 'page' : 'false'));
    hud();
  },
  enterPlay() { this.playing = true; document.body.classList.add('playing'); this.playRoot.hidden = false; this.playRoot.innerHTML = ''; window.scrollTo(0, 0); },
  exitPlay() { this.playing = false; document.body.classList.remove('playing'); this.playRoot.hidden = true; this.playRoot.innerHTML = ''; this.render(); },
};

function hud() {
  const el = $('#hud');
  if (!el) return;
  const s = cloudStatus();
  el.innerHTML = '';
  el.append(...[
    h('span', { class: 'pill', title: 'Day streak' }, h('span', { class: 'flame', 'aria-hidden': 'true' }, '◆'), ` ${liveStreak()}`),
    h('span', { class: 'pill', title: 'XP today' }, `${todayXp()} XP`),
    s !== 'off' ? h('span', { class: 'pill sync ' + s, title: s === 'synced' ? 'Saved to your account' : s === 'saving' ? 'Saving' : s === 'error' ? 'Not saved to your account yet' : 'Connecting' }, s === 'synced' ? 'Saved' : s === 'saving' ? 'Saving…' : s === 'error' ? 'Offline' : '…') : null].filter(Boolean));
}

async function boot() {
  app.main = $('#main');
  app.playRoot = $('#play');
  const bar = $('.tabbar');
  for (const [id, label, glyph] of TABS) {
    bar.append(h('button', { type: 'button', 'data-tab': id, onclick: () => app.go(id) }, h('span', { class: 'glyph', lang: 'zh-Hans', 'aria-hidden': 'true' }, glyph), h('span', {}, label)));
  }
  try { await loadData(); } catch (e) {
    app.main.innerHTML = '<p class="error">The course data didn’t load. Check your connection and reload the page.</p>';
    return;
  }
  subscribe(() => { if (!app.playing) hud(); });
  onCloudStatus(() => { hud(); if (!app.playing && app.tab === 'more') app.render(); });
  onVoice(() => { if (!app.playing) app.render(); });
  const start = (location.hash || '').slice(1);
  app.go(VIEWS[start] ? start : 'learn');
  startCloudSync().then(() => { if (!app.playing) app.render(); });
}
boot();

// Test hook for local headless checks only (never active inside the artifact viewer, which drops query strings).
if (/[?&]test\b/.test(location.search)) {
  Promise.all([import('./session.js'), import('./views.js'), import('./data.js')]).then(([session, views, data]) => { window.__hx = { app, session, views, data }; });
}

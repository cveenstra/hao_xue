// The lesson player: renders each step, checks answers, offers "Show answer", tracks hearts.
import { D, strokeData } from './data.js';
import { getState, recordItem, recordChar, addXp, save, completeLesson } from './store.js';
import { say, hasVoice } from './speech.js';
import { colored, marks, spoken, checkTyped, tonesOf, CONTOURS, TONE_NAMES } from './pinyin.js';
import { h, esc, shuffle, options } from './util.js';
import { tonePattern } from './session.js';
import { orders } from './orders.js';

const HEARTS = 5;

/** Should pinyin show under characters for this word? */
function showPinyin(word) {
  const mode = getState().settings.pinyin;
  if (mode === 'always') return true;
  if (mode === 'never') return false;
  const rec = getState().items[word.id];
  return !rec || rec.r < 2;
}

export function hanzi(word, { py = true, big = false, audio = true } = {}) {
  const st = getState();
  const trad = st.settings.trad && word.trad && word.trad !== word.zh ? h('span', { class: 'trad', lang: 'zh-Hant' }, word.trad) : null;
  const wrap = h('div', { class: 'hzblock' + (big ? ' big' : '') },
    h('div', { class: 'hzrow' }, h('span', { class: 'hz', lang: 'zh-Hans' }, word.zh), trad,
      audio && hasVoice() ? speakBtn(word.zh) : null),
    py ? h('div', { class: 'py', html: colored(word.py) }) : null);
  return wrap;
}
export function speakBtn(text, label = 'Play') {
  return h('button', { class: 'speak', type: 'button', 'aria-label': label, onclick: (e) => { e.stopPropagation(); say(text, getState().settings.speed); } }, speakerIcon());
}
function speakerIcon() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '20'); s.setAttribute('height', '20'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/>';
  return s;
}
export function contour(tone, size = 44) {
  const pts = CONTOURS[tone];
  const w = size, hgt = size;
  const x = (i) => 6 + (i * (w - 12)) / (pts.length - 1);
  const y = (v) => hgt - 6 - ((v - 1) * (hgt - 12)) / 4;
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', `0 0 ${w} ${hgt}`); el.setAttribute('width', w); el.setAttribute('height', hgt); el.setAttribute('class', 'contour t' + tone);
  el.setAttribute('aria-label', `Tone ${tone}: ${TONE_NAMES[tone]}`);
  el.innerHTML = `<path d="M6 ${hgt - 6}H${w - 6}" class="axis"/><path d="${d}" class="line"/>`;
  return el;
}
const spokenLine = (w) => { const s = spoken(w.py, w.zh); return s ? h('div', { class: 'spoken', html: `Said: ${colored(s)}` }) : null; };

/**
 * Run a sequence of steps in `root`. opts: {title, onExit(result), kind:'lesson'|'review'|'tones'|'trace'|'flash', lessonId}
 */
export function play(root, steps, opts) {
  let queue = steps.slice();
  let hearts = HEARTS;
  let done = 0;
  const total = steps.filter((s) => s.type !== 'intro' && s.type !== 'grammar').length;
  const results = {}; // word id -> all right?
  let correct = 0;
  const retried = new Set();
  const useHearts = opts.kind === 'lesson';

  root.innerHTML = '';
  const bar = h('div', { class: 'playbar' },
    h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Quit', onclick: () => confirmQuit() }, '✕'),
    h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total }, h('span')),
    useHearts ? h('div', { class: 'hearts', 'aria-label': 'Hearts left' }) : h('div', { class: 'hearts' }));
  const stage = h('div', { class: 'stage' });
  root.append(bar, stage);
  const setHud = () => {
    bar.querySelector('.progress span').style.width = `${Math.min(100, (done / Math.max(1, total)) * 100)}%`;
    bar.querySelector('.progress').setAttribute('aria-valuenow', done);
    if (useHearts) bar.querySelector('.hearts').textContent = `♥ ${hearts}`;
  };
  setHud();

  function confirmQuit() {
    if (!done) return opts.onExit(null);
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' },
      h('p', {}, 'Quit this session? Progress on the steps you finished is kept.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', type: 'button', onclick: () => sheet.remove() }, 'Keep going'),
        h('button', { class: 'btn', type: 'button', onclick: () => { finish(false, true); } }, 'Quit')));
    root.append(sheet);
  }

  function next() {
    stage.innerHTML = '';
    if (useHearts && hearts <= 0) return outOfHearts();
    const step = queue.shift();
    if (!step) return finish(true);
    render(step);
  }

  function mark(step, outcome) {
    const id = step.word?.id;
    if (outcome === 'right') correct++;
    if (id && step.type !== 'intro') {
      if (opts.kind !== 'lesson') recordItem(id, outcome);
      results[id] = (results[id] ?? true) && outcome === 'right';
    }
    if (step.sentence) results[step.sentence.id] = outcome === 'right';
    if (outcome === 'wrong' && useHearts) hearts--;
    if (outcome !== 'right' && !step.retry && !retried.has(step) && step.type !== 'trace' && step.type !== 'flash' && !step.type.startsWith('tone') && step.type !== 'hear') {
      retried.add(step); queue.push({ ...step, retry: true });
    } else done++;
    if (opts.kind === 'tones') { const t = getState().tones; outcome === 'right' ? t.right++ : t.wrong++; }
    setHud();
  }

  function finish(completed, quit = false) {
    let xp = 0;
    if (opts.kind === 'lesson') {
      for (const [id, allRight] of Object.entries(results)) if (D.byId[id]?.py) recordItem(id, allRight ? 'right' : 'wrong');
    }
    if (opts.kind === 'lesson' && completed) {
      xp = 10 + correct;
      completeLesson(opts.lessonId, Math.round((correct / Math.max(1, total)) * 100));
    } else if (correct) xp = Math.max(1, Math.round(correct / 2));
    if (xp) addXp(xp);
    save();
    if (quit) return opts.onExit({ xp, completed: false });
    stage.innerHTML = '';
    root.querySelector('.sheet')?.remove();
    const pct = Math.round((correct / Math.max(1, total)) * 100);
    stage.append(h('div', { class: 'finish' },
      h('div', { class: 'seal big', 'aria-hidden': 'true' }, '好'),
      h('h2', {}, completed ? 'Lesson complete' : 'Session complete'),
      h('p', { class: 'muted' }, `${correct} right · ${pct}% · +${xp} XP`),
      h('button', { class: 'btn', type: 'button', onclick: () => opts.onExit({ xp, completed }) }, 'Continue')));
  }

  function outOfHearts() {
    for (const [id, allRight] of Object.entries(results)) if (D.byId[id]?.py) recordItem(id, allRight ? 'right' : 'wrong');
    save();
    stage.append(h('div', { class: 'finish' },
      h('h2', {}, 'Out of hearts'),
      h('p', { class: 'muted' }, 'Every miss is saved for review. Have another go: the words will feel familiar now.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost', type: 'button', onclick: () => opts.onExit(null) }, 'Back to path'),
        h('button', { class: 'btn', type: 'button', onclick: () => { hearts = HEARTS; queue = steps.slice(); done = 0; correct = 0; retried.clear(); setHud(); next(); } }, 'Try again'))));
  }

  // ---- step frame: prompt, body, footer with Show answer + Check/Continue
  function frame(step, { title, body, check, answerText, autoCheck = false, noPeek = false }) {
    const footer = h('div', { class: 'footer' });
    const fb = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
    const checkBtn = h('button', { class: 'btn', type: 'button', disabled: !autoCheck ? true : null }, 'Check');
    const peek = noPeek ? null : h('button', { class: 'linkbtn', type: 'button' }, 'Show answer');
    footer.append(peek || h('span'), checkBtn);
    const card = h('div', { class: 'card ex' + (step.retry ? ' retry' : '') },
      step.retry ? h('div', { class: 'eyebrow' }, 'Try this one again') : null,
      h('h2', { class: 'prompt' }, title), body, fb);
    stage.append(card, footer);
    let settled = false;
    const settle = (outcome, extra) => {
      if (settled) return; settled = true;
      card.classList.add(outcome);
      fb.innerHTML = '';
      const label = outcome === 'right' ? 'Correct' : outcome === 'peek' ? 'Here it is' : 'Not quite';
      fb.append(...[h('strong', {}, label), answerText ? h('div', { class: 'answer', html: answerText }) : null, extra].filter(Boolean));
      mark(step, outcome);
      checkBtn.disabled = false; checkBtn.textContent = 'Continue';
      checkBtn.onclick = next;
      if (peek) peek.hidden = true;
      card.querySelectorAll('button.opt, input, .tile').forEach((b) => { b.disabled = true; });
      checkBtn.focus();
    };
    checkBtn.onclick = () => { const r = check(); if (r) settle(r.outcome || r, r.extra); };
    if (peek) peek.onclick = () => settle('peek');
    return { enable: (on = true) => { checkBtn.disabled = !on; }, settle, card };
  }

  function choiceGrid(opts2, labelFn, { lang, cols } = {}) {
    let chosen = null;
    const grid = h('div', { class: 'opts' + (lang || cols === 2 ? ' hzopts' : '') });
    opts2.forEach((o) => {
      const b = h('button', { class: 'opt', type: 'button', lang: lang || null, html: labelFn(o) });
      b.onclick = () => { grid.querySelectorAll('.opt').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); chosen = o; grid.dispatchEvent(new Event('pick')); };
      b._val = o;
      grid.append(b);
    });
    grid.value = () => chosen;
    grid.reveal = (answer) => grid.querySelectorAll('.opt').forEach((b) => { if (b._val === answer) b.classList.add('ans'); });
    return grid;
  }

  function render(step) {
    const w = step.word;
    switch (step.type) {
      case 'intro': {
        const card = h('div', { class: 'card intro' },
          h('div', { class: 'eyebrow' }, 'New word'),
          hanzi(w, { big: true }),
          spokenLine(w),
          h('p', { class: 'en' }, w.en),
          w.note ? h('p', { class: 'note' }, w.note) : null,
          charChips(w));
        const btn = h('button', { class: 'btn', type: 'button', onclick: next }, 'Got it');
        stage.append(card, h('div', { class: 'footer' }, h('span'), btn));
        if (hasVoice() && getState().settings.audio) say(w.zh, getState().settings.speed);
        btn.focus();
        return;
      }
      case 'grammar': {
        const g = step.tip;
        const card = h('div', { class: 'card intro grammar' },
          h('div', { class: 'eyebrow' }, 'Grammar tip'), h('h2', {}, g.title), h('p', {}, g.text),
          h('div', { class: 'example' }, sentenceLine(g.tokens), h('p', { class: 'en' }, g.en)));
        const btn = h('button', { class: 'btn', type: 'button', onclick: next }, 'Got it');
        stage.append(card, h('div', { class: 'footer' }, h('span'), btn));
        return;
      }
      case 'zh2en': {
        const choices = options(w, step.pool.filter((p) => p !== w), (x) => x.en);
        const grid = choiceGrid(choices, (x) => esc(x.en));
        const f = frame(step, { title: 'What does this mean?', body: h('div', {}, hanzi(w, { py: showPinyin(w) }), grid), answerText: `${esc(w.zh)} = ${esc(w.en)}`,
          check: () => { grid.reveal(w); return grid.value() === w ? 'right' : 'wrong'; } });
        grid.addEventListener('pick', () => f.enable());
        return;
      }
      case 'en2zh': {
        const choices = options(w, step.pool.filter((p) => p !== w && p.zh !== w.zh), (x) => x.zh);
        const grid = choiceGrid(choices, (x) => `<span class="hz">${esc(x.zh)}</span>${showPinyin(x) ? `<span class="py">${colored(x.py)}</span>` : ''}`, { lang: 'zh-Hans' });
        const f = frame(step, { title: `Which one means “${esc(w.en)}”?`, body: grid, answerText: `${esc(w.en)} = <span lang="zh-Hans">${esc(w.zh)}</span> ${colored(w.py)}`,
          check: () => { grid.reveal(w); return grid.value() === w ? 'right' : 'wrong'; } });
        grid.addEventListener('pick', () => f.enable());
        return;
      }
      case 'pinyin': {
        // same syllables, different tones: you have to know the tones, not just the letters
        const alts = toneVariants(w.py, 3);
        const choices = shuffle([w.py, ...alts]);
        const grid = choiceGrid(choices, (p) => `<span class="py lg">${colored(p)}</span>`);
        const f = frame(step, { title: 'Pick the right pinyin', body: h('div', {}, hanzi(w, { py: false, audio: false }), h('p', { class: 'muted c' }, w.en), grid),
          answerText: `${esc(w.zh)} ${colored(w.py)}`,
          check: () => { grid.reveal(w.py); return grid.value() === w.py ? 'right' : 'wrong'; } });
        grid.addEventListener('pick', () => f.enable());
        return;
      }
      case 'type': {
        const input = h('input', { class: 'typein', id: 'typein', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'e.g. ni3 hao3 or nǐ hǎo', 'aria-label': 'Type the pinyin' });
        const f = frame(step, { title: 'Type the pinyin', body: h('div', {}, hanzi(w, { py: false, audio: false }), h('p', { class: 'muted c' }, w.en), input,
          h('p', { class: 'hint' }, 'Tone numbers or tone marks both work. Leave neutral tones unmarked.')), answerText: colored(w.py),
          check: () => { const r = checkTyped(input.value, w.py); return r === 'ok' ? 'right' : { outcome: 'wrong', extra: r === 'tones' ? h('div', { class: 'muted' }, 'Right letters, check the tones.') : null }; } });
        input.addEventListener('input', () => f.enable(input.value.trim().length > 0));
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) f.card.parentElement.querySelector('.footer .btn').click(); });
        setTimeout(() => input.focus(), 50);
        return;
      }
      case 'listen': {
        const choices = options(w, step.pool.filter((p) => p !== w && p.zh !== w.zh), (x) => x.zh);
        const grid = choiceGrid(choices, (x) => `<span class="hz">${esc(x.zh)}</span>`, { lang: 'zh-Hans' });
        const playBtn = h('button', { class: 'bigplay', type: 'button', onclick: () => say(w.zh, getState().settings.speed) }, speakerIcon(), ' Play again');
        const f = frame(step, { title: 'What did you hear?', body: h('div', {}, playBtn, grid), answerText: `<span lang="zh-Hans">${esc(w.zh)}</span> ${colored(w.py)} · ${esc(w.en)}`,
          check: () => { grid.reveal(w); return grid.value() === w ? 'right' : 'wrong'; } });
        grid.addEventListener('pick', () => f.enable());
        setTimeout(() => say(w.zh, getState().settings.speed), 300);
        return;
      }
      case 'match': {
        const ws = step.words;
        const left = shuffle(ws), right = shuffle(ws);
        let sel = null, matched = 0, misses = 0;
        const grid = h('div', { class: 'match' });
        const colL = h('div', { class: 'col' }), colR = h('div', { class: 'col' });
        const tile = (x, side) => {
          const b = h('button', { class: 'tile', type: 'button', lang: side === 'L' ? 'zh-Hans' : null, html: side === 'L' ? `<span class="hz">${esc(x.zh)}</span>` : esc(x.en) });
          b._w = x; b._side = side;
          b.onclick = () => {
            if (b.classList.contains('ok')) return;
            if (!sel || sel._side === side) { grid.querySelectorAll('.tile.sel').forEach((t) => t.classList.remove('sel')); sel = b; b.classList.add('sel'); if (side === 'L' && hasVoice()) say(x.zh); return; }
            if (sel._w === b._w) { sel.classList.remove('sel'); sel.classList.add('ok'); b.classList.add('ok'); sel.disabled = b.disabled = true; matched++; sel = null; if (matched === ws.length) f.settle(misses ? 'wrong' : 'right'); }
            else { misses++; b.classList.add('bad'); sel.classList.add('bad'); const a = sel; setTimeout(() => { a.classList.remove('bad', 'sel'); b.classList.remove('bad'); }, 500); sel = null; }
          };
          return b;
        };
        left.forEach((x) => colL.append(tile(x, 'L'))); right.forEach((x) => colR.append(tile(x, 'R')));
        grid.append(colL, colR);
        const f = frame(step, { title: 'Match the pairs', body: grid, check: () => null,
          answerText: ws.map((x) => `<span lang="zh-Hans">${esc(x.zh)}</span> ${esc(x.en)}`).join('<br>') });
        // a match step counts as one exercise; misses mark it wrong but cost a heart only once
        step.word = null;
        return;
      }
      case 'build': {
        const s = step.sentence;
        const toks = s.tokens.map((t) => D.byId[t]).filter(Boolean);
        const others = new Set(step.pool.flatMap((x) => x.tokens).filter((t) => D.byId[t] && !toks.some((x) => x.zh === D.byId[t].zh)));
        const extra = shuffle([...others]).slice(0, 2).map((id) => D.byId[id]);
        const right = orders(s.tokens.map((t) => D.byId[t]?.zh ?? t));
        const bank = h('div', { class: 'bank' }), line = h('div', { class: 'answerline', 'aria-label': 'Your sentence' });
        const tileFor = (x) => {
          const b = h('button', { class: 'tile', type: 'button', lang: 'zh-Hans', html: `<span class="hz">${esc(x.zh)}</span>${showPinyin(x) ? `<span class="py sm">${colored(x.py)}</span>` : ''}` });
          b._w = x;
          b.onclick = () => { (b.parentElement === bank ? line : bank).append(b); f.enable(line.children.length > 0); };
          return b;
        };
        shuffle([...toks, ...extra]).forEach((x) => bank.append(tileFor(x)));
        const f = frame(step, { title: 'Translate this sentence', body: h('div', {}, h('p', { class: 'en big' }, s.en), line, bank),
          answerText: `<span lang="zh-Hans">${esc(s.zh)}</span><br>${sentencePy(s.tokens)}`,
          check: () => (right.includes([...line.children].map((b) => b._w.zh).join('')) ? 'right' : 'wrong') });
        return;
      }
      case 'sentmeaning': {
        const s = step.sentence;
        const choices = options(s, step.pool.filter((x) => x !== s && x.en !== s.en), (x) => x.en);
        const grid = choiceGrid(choices, (x) => esc(x.en));
        const f = frame(step, { title: 'What does this sentence mean?', body: h('div', {}, h('div', { class: 'sent' }, sentenceLine(s.tokens), hasVoice() ? speakBtn(s.zh) : null), grid),
          answerText: esc(s.en), check: () => { grid.reveal(s); return grid.value() === s ? 'right' : 'wrong'; } });
        grid.addEventListener('pick', () => f.enable());
        return;
      }
      case 'trace': return renderTrace(step);
      case 'flash': return renderFlash(step);
      case 'tonemark': {
        const t = tonesOf(w.py)[0];
        const grid = choiceGrid([1, 2, 3, 4], (n) => `<span class="t${n}">Tone ${n}</span>`, { cols: 2 });
        grid.querySelectorAll('.opt').forEach((b) => b.prepend(contour(b._val, 36)));
        const f = frame(step, { title: 'Which tone is this?', body: h('div', {}, hanzi(w, { py: true, audio: false }), h('p', { class: 'muted c' }, w.en), grid),
          answerText: `Tone ${t}: ${TONE_NAMES[t]}`, check: () => { grid.reveal(t); return grid.value() === t ? 'right' : 'wrong'; } });
        grid.addEventListener('pick', () => f.enable());
        return;
      }
      case 'tonepair': {
        const pat = tonePattern(w);
        const all = ['1', '2', '3', '4'].flatMap((a) => ['1', '2', '3', '4'].map((b) => `${a}-${b}`));
        const sp = spoken(w.py, w.zh); const spat = sp ? tonesOf(sp).join('-') : null;
        const choices = shuffle([pat, ...shuffle(all.filter((p) => p !== pat && p !== spat)).slice(0, 3)]);
        const toneless = w.py.split(' ').map((p) => p.replace(/[1-5]$/, '').replace('u:', 'ü')).join(' ');
        const grid = choiceGrid(choices, (p) => `<span class="pat">${p.split('-').map((n) => `<span class="t${n}">${n}</span>`).join(' – ')}</span>`, { cols: 2 });
        const body = step.audioOnly
          ? h('div', {}, h('button', { class: 'bigplay', type: 'button', onclick: () => say(w.zh) }, speakerIcon(), ' Play again'), grid)
          : h('div', {}, hanzi(w, { py: false, audio: false }), h('p', { class: 'py lg c' }, toneless), grid);
        const f = frame(step, { title: step.audioOnly ? 'Which tones did you hear?' : 'Which tones does it have?', body,
          answerText: `${esc(w.zh)} ${colored(w.py)} (${pat})${spoken(w.py, w.zh) ? ` · said ${colored(spoken(w.py, w.zh))}` : ''}`,
          check: () => { grid.reveal(pat); return grid.value() === pat ? 'right' : 'wrong'; } });
        grid.addEventListener('pick', () => f.enable());
        if (step.audioOnly) setTimeout(() => say(w.zh), 300);
        return;
      }
      case 'hear': {
        const items = step.set.items.filter(Boolean);
        const target = items[Math.floor(Math.random() * items.length)];
        const grid = choiceGrid(items, (x) => `<span class="hz">${esc(x.zh)}</span><span class="py">${colored(x.py)}</span>`, { lang: 'zh-Hans' });
        const f = frame(step, { title: 'Which one did you hear?', body: h('div', {}, h('button', { class: 'bigplay', type: 'button', onclick: () => say(target.zh, 0.7) }, speakerIcon(), ' Play again'), grid),
          answerText: `${esc(target.zh)} ${colored(target.py)} · ${esc(target.en)}`, check: () => { grid.reveal(target); return grid.value() === target ? 'right' : 'wrong'; } });
        grid.addEventListener('pick', () => f.enable());
        setTimeout(() => say(target.zh, 0.7), 300);
        return;
      }
    }
  }

  function renderFlash(step) {
    const w = step.word;
    const back = h('div', { class: 'back', hidden: true }, h('div', { class: 'py lg', html: colored(w.py) }), spokenLine(w), h('p', { class: 'en' }, w.en), w.note ? h('p', { class: 'note' }, w.note) : null);
    const flip = h('button', { class: 'btn', type: 'button' }, 'Show answer');
    const footer = h('div', { class: 'footer' }, h('span'), flip);
    const card = h('div', { class: 'card flash', tabindex: '0', role: 'button', 'aria-label': 'Flip card' }, h('div', { class: 'eyebrow' }, 'Flashcard'), hanzi(w, { py: false, big: true }), back);
    const reveal = () => {
      if (!back.hidden) return;
      back.hidden = false; card.classList.add('flipped');
      if (hasVoice() && getState().settings.audio) say(w.zh, getState().settings.speed);
      footer.innerHTML = '';
      footer.append(
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { recordItem(w.id, 'wrong'); queue.push({ ...step, again: true }); done++; setHud(); next(); } }, 'Again'),
        h('button', { class: 'btn', type: 'button', onclick: () => { recordItem(w.id, 'right'); correct++; done++; setHud(); next(); } }, 'Got it'));
    };
    flip.onclick = reveal; card.onclick = reveal; card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(); } };
    stage.append(card, footer);
  }

  async function renderTrace(step) {
    const ch = step.ch;
    const c = D.charMap[ch];
    const box = h('div', { class: 'tracebox', 'aria-label': `Trace ${ch}` });
    const info = h('div', { class: 'traceinfo' },
      h('div', { class: 'py lg', html: (c?.py || []).map((p) => colored(p)).join(' / ') }),
      h('p', { class: 'muted' }, c?.en || ''),
      step.word ? h('p', { class: 'muted sm' }, `as in `, h('span', { lang: 'zh-Hans' }, step.word.zh), ` ${step.word.en}`) : null);
    const status = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' }, 'Watch the strokes, then trace them in order.');
    const card = h('div', { class: 'card ex trace' }, h('h2', { class: 'prompt' }, 'Trace the character'), h('div', { class: 'tracewrap' }, box, info), status);
    const watch = h('button', { class: 'linkbtn', type: 'button' }, 'Show me again');
    const skip = h('button', { class: 'linkbtn', type: 'button' }, 'Skip');
    const cont = h('button', { class: 'btn', type: 'button', disabled: true }, 'Continue');
    stage.append(card, h('div', { class: 'footer' }, h('div', { class: 'row' }, watch, skip), cont));
    let finished = false;
    skip.onclick = () => { if (finished) return; finished = true; try { writer?.cancelQuiz(); } catch { /* not started */ } recordChar(ch, 0); done++; setHud(); next(); };
    let writer = null;
    const data = await strokeData(ch);
    if (!data || !window.HanziWriter) { status.textContent = 'Stroke data for this character is unavailable.'; cont.disabled = false; cont.onclick = () => { done++; setHud(); next(); }; return; }
    const css = getComputedStyle(document.documentElement);
    const col = (n) => css.getPropertyValue(n).trim();
    const size = Math.min(260, Math.max(200, stage.clientWidth - 60));
    writer = window.HanziWriter.create(box, ch, {
      width: size, height: size, padding: 12, showCharacter: false, showOutline: true,
      strokeColor: col('--ink'), outlineColor: col('--grid'), drawingColor: col('--accent'), highlightColor: col('--t2'),
      drawingWidth: 18, showHintAfterMisses: 2, strokeAnimationSpeed: 1.2, delayBetweenStrokes: 180,
      charDataLoader: (_c, onLoad) => onLoad(data),
    });
    let strokes = data.strokes.length;
    const startQuiz = () => writer.quiz({
      onMistake: (s) => { status.textContent = s.mistakesOnStroke >= 2 ? 'Follow the highlighted stroke.' : 'Not quite. Try that stroke again.'; },
      onCorrectStroke: (s) => { status.textContent = `Stroke ${s.strokeNum + 1} of ${strokes}`; },
      onComplete: (sum) => {
        if (finished) return; finished = true;
        skip.hidden = true;
        const acc = strokes / (strokes + sum.totalMistakes);
        recordChar(ch, acc);
        const outcome = sum.totalMistakes <= 1 ? 'right' : 'wrong';
        if (outcome === 'right') correct++;
        done++; setHud();
        status.innerHTML = '';
        status.append(h('strong', {}, sum.totalMistakes ? `Done with ${sum.totalMistakes} slip${sum.totalMistakes > 1 ? 's' : ''}` : 'Perfect strokes'), h('div', { class: 'muted' }, `Accuracy ${Math.round(acc * 100)}%`));
        card.classList.add(outcome);
        cont.disabled = false; cont.onclick = next; cont.focus();
      },
    });
    writer.animateCharacter({ onComplete: () => { status.textContent = `Your turn: ${strokes} strokes`; startQuiz(); } });
    watch.onclick = () => { writer.cancelQuiz(); writer.animateCharacter({ onComplete: startQuiz }); };
  }

  next();
}

function charChips(w) {
  const chips = [...w.zh].map((ch) => D.charMap[ch]).filter(Boolean);
  if (chips.length < 2 && !(chips[0]?.comps?.length)) return null;
  return h('div', { class: 'chips' }, ...chips.map((c) => h('span', { class: 'chip', title: c.def },
    h('span', { class: 'hz', lang: 'zh-Hans' }, c.ch), ' ', h('span', { class: 'muted' }, c.en))));
}

export function sentenceLine(tokens) {
  return h('div', { class: 'sentline', lang: 'zh-Hans' }, ...tokens.map((t) => {
    const w = D.byId[t];
    if (!w) return h('span', { class: 'punct' }, t);
    const b = h('button', { class: 'word', type: 'button', title: `${marks(w.py)} · ${w.en}` },
      h('span', { class: 'hz' }, w.zh), h('span', { class: 'py sm', html: colored(w.py) }));
    b.onclick = () => { b.classList.toggle('open'); if (hasVoice()) say(w.zh); };
    b.append(h('span', { class: 'gloss' }, w.en));
    return b;
  }));
}
export function sentencePy(tokens) {
  return tokens.map((t) => (D.byId[t] ? colored(D.byId[t].py, '') : esc(t))).join(' ');
}

/** n wrong pinyin options: the same syllables with different tones (never the sandhi-spoken form). */
function toneVariants(py, n) {
  const parts = py.split(' ');
  const out = new Set();
  const forbid = new Set([py]);
  const word = D.words.find((w) => w.py === py);
  const sp = word && spoken(py, word.zh);
  if (sp) forbid.add(sp);
  let guard = 0;
  while (out.size < n && guard++ < 200) {
    const alt = parts.map((p) => {
      if (Math.random() < 0.5 && parts.length > 1) return p;
      const base = p.replace(/[1-5]$/, '');
      return base + (1 + Math.floor(Math.random() * 4));
    }).join(' ');
    if (!forbid.has(alt)) out.add(alt);
  }
  return [...out];
}

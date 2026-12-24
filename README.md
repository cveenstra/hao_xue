# 好学 Hào Xué

Mandarin in small steps, in the browser. Free, no account, and it works offline from the second visit on.

**Live:** https://cveenstra.github.io/hao_xue/

<p>
  <img src="docs/today.png" width="200" alt="Today on a phone: a practice sheet with a strip of squares for each unit">
  <img src="docs/question.png" width="200" alt="A question with its answer: dǎ diànhuà, to make a telephone call">
  <img src="docs/writing.png" width="200" alt="Writing a character, at night">
</p>
<p><img src="docs/desk.png" width="616" alt="Today on a computer"></p>

## What it does

- **One thing on the screen at a time.** Every page fits the window, on a small phone as on a large screen. Nothing scrolls.
- **Words and sentences.** All words of HSK 1 and HSK 2: 304 words, 347 characters and 342 sentences, in 18 units with 64 short lessons. You meet a new word on a card before you are asked about it.
- **Tones.** Every tone has its color. There are questions about one tone and about two in a row, words that differ only in their tone, and a table of every syllable. Where a tone changes in speech (3+3, 不, 一), the card says how it is said.
- **Characters.** You see how each one is written, stroke by stroke, and write it with a finger or a mouse. Its page has its parts, its radical and the words it is in.
- **Pinyin goes away by itself** once you know a word. It can also stay, or never be there. Traditional characters can be shown under the simplified ones.
- **What you missed comes back**, at the end of the lesson and on a later day: after 1, 3, 7, 16, 35 and 80 days, as long as you know it.
- **A picture of what you know.** Each unit has four squares on a practice sheet. They are written in as you learn its words, and a finished unit gets the seal.
- **Your progress stays with you.** It is kept in the browser. You can save it to a file, and two copies can be joined without a loss. The same app inside claude.ai keeps it in your account.

Where every word, sentence and stroke comes from is in [SOURCES.md](SOURCES.md), with what was corrected and what was left out.

## How it is built

There is no build step. `index.html` loads the modules as they are, and GitHub Pages serves this folder.

| Folder | What is in it |
| --- | --- |
| `kit/` | The shell: frame, pages, steps, progress, offline copy, and the tools that check them. It knows no language. It is a copy: the original is in the Hebrew app, [ivrit](https://github.com/cveenstra/ivrit), and is changed only there. |
| `js/` | The Mandarin app. `hao-xue.js` makes one frozen object from the course; the kit draws it. `engine.js` writes the questions, `kinds.js` shows them, `sheets.js` has the pages, `words.js` writes characters and pinyin, `sheet.js` draws the practice sheet, `saved.js` reads and writes progress. |
| `css/hao-xue.css` | Its face: colors by day and by night, the squares, the ruled tables. |
| `data/` | The course. Made by the Python scripts in `scripts/`. |
| `fonts/`, `icons/`, `art/`, `sw.js`, `docs/*.png` | Made by scripts too. See the table below. |
| `test/old/` | How the first version kept progress. The tests open its saves here, and let it read ours. |

The logic is pure. `next(app, state, action)` gives the next state, `view(app, state, frame)` gives the page as text, and every bit of chance comes from a seed. Only `kit/start.js` and the small files it uses touch the page, the clock, the storage and the network. What an app must give to the kit is written at the top of `kit/contract.js`.

Progress is still kept as the first version did, under the same name, `haoxue.v1`. What is new has fields of its own, and a field that nobody knows stays. The format is described in `js/saved.js`.

## Run and check

```
npm ci
npx playwright-core install chromium   # once, for the last four checks
npm start                              # http://127.0.0.1:8080/hao_xue/

npm test                               # the parts, the questions, old saves, fonts, colors, the offline copy
node scripts/check-data.mjs            # the course data
python3 scripts/apply_corrections.py --check
node scripts/check-questions.mjs       # every question that the app can ask
npm run walk                           # every kind of screen, in twelve windows, by day and by night
npm run wider                          # the same with letters a little wider, as Linux and some phones set them
npm run every                          # every screen and every question there is, in three windows
npm run flows                          # what a person does: lessons, reloads, backups, offline, a new version
npm run guards                         # takes one guard out at a time: a check must fail each time
```

`BROWSER=webkit` before `npm run walk` or `npm run flows` does the same in the browser that iPhones have, and `BROWSER=firefox` in Firefox. They have to be there: `npx playwright-core install webkit firefox`.

The guards take a few minutes. `npm run guards -- test`, `-- walk` and `-- flow` run them in three parts.

The walker fails when anything scrolls, is cut, covered, torn or too small, lies under the notch of a phone, or is hard to read. It also looks at a phone with its keyboard open. GitHub runs all of this on every push (`.github/workflows/check.yml`).

Some files are made from others. A test fails while one of them is out of date, and says what to run:

| After a change to | run |
| --- | --- |
| any file of the site | `npm run worker` |
| words or other text | `npm run fonts`, if the test says that a character is missing |
| the colors | `npm run art`, `npm run icons` |
| `scripts/corrections.py` | `python3 scripts/apply_corrections.py` |
| the look | `node scripts/build_pictures.mjs`, for the pictures above |

To take a newer kit, copy the whole folder `kit/` from the Hebrew app. `node kit/tools/manifest.mjs --check` says if the copy is complete.

## Add a word

1. Put the word into a unit in `scripts/course_plan.py`, in the order it is taught, and its short English into `GLOSS`. The English has to be a piece of what CC-CEDICT says.
2. Build the data again:

   ```
   SRC=<folder with the downloads> STROKES=<folder of hanzi-writer-data> python3 scripts/build_data.py
   ```

   The first lines of that script say which files it needs. They are not in the repository. Pinyin, the traditional form and the meaning come from the dictionary, strokes and parts from Make Me a Hanzi. A word that is not in the dictionary, or not with that English, stops the script. A sentence joins the first lesson that has all of its words.

   The dictionary and the sentences change from week to week. So look at the diff: a new download can bring other sentences for words that have not changed.
3. If the English is wrong or unclear for a beginner, write the better one into `scripts/corrections.py`. That file also has the sentences that are left out, each with its reason, and the ones that were written for this course. It can be put into the data without the downloads: `python3 scripts/apply_corrections.py`.
4. A new unit also needs four characters for its strip in `js/sheet.js`, from words that it teaches.
5. `npm run fonts` for the new characters, then the checks, then `npm run worker`.

English is written as in America, in the lessons, the papers and the code. `npm test` names every word in British spelling.

## Publish

The live site is what is on `main`.

1. All checks are green, and `npm run worker` changes nothing.
2. Merge into `main`. GitHub Pages serves it a minute later.
3. Someone who has the app open gets the new version when they are not in a lesson. They lose nothing.

For a private copy inside claude.ai, `npm run artifact -- <new folder>` writes the files that belong there. It leaves out what only an installed app needs. It publishes nothing.

## Licenses

- Code: MIT, see [LICENSE](LICENSE).
- Words: CC-CEDICT, CC BY-SA 4.0. Sentences: Tatoeba, CC BY 2.0 FR.
- Strokes: Arphic Public License, `data/ARPHICPL.txt`.
- Fonts: SIL Open Font License 1.1, `fonts/LICENSE.txt`.

# Sources and verification

Everything a learner sees is either taken from a published source or marked here as written for this app.
`scripts/build_data.py` rebuilds `data/*.json` from the sources below; `scripts/check-data.mjs` validates the result
and runs in CI on every push. The numbers on this page are checked against the data (`test/papers.test.mjs`).

## Words: CC-CEDICT + HSK 2.0

- **CC-CEDICT** (MDBG export, downloaded 10 Oct 2026), licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
  Pinyin, traditional forms and English come from it.
  - **English:** the build takes a piece of one of the word's CC-CEDICT senses for the chosen reading, and fails when it is not one. For 100 words that piece was then reworded by hand; see [Corrected by hand](#corrected-by-hand).
  - **Pinyin:** the dictionary (citation) form.
- **HSK 2.0 (2012)** official word lists, levels 1 and 2, as published by [hskhsk.com](https://www.hskhsk.com/word-lists.html).
  - All 150 HSK 1 words and 152 HSK 2 word entries are included, with 长 split into its two readings.
  - The entry is chosen by the HSK pinyin wherever CC-CEDICT has a matching reading.

Where the HSK list writes a spoken form, CC-CEDICT's citation reading is used. The app shows the spoken form on the card (“Said …”) using the standard sandhi rules (3+3, 不, 一):

| Word | HSK list | Shown (CC-CEDICT) |
|---|---|---|
| 不客气 | bú kèqi | bù kè qi (said bú) |
| 一点儿 | yìdiǎnr | yī diǎn r (said yì); English checked against 一点 |
| 一起 | yìqǐ | yī qǐ (said yì) |
| 一下 | yíxià | yī xià (said yí) |
| 个 | ge | gè |
| 已经 | yǐjing | yǐ jīng |
| 知道 | zhīdao | zhī dào |
| 哪 | nǎa (typo in list) | nǎ |
| 喂 | wèi | wéi, CC-CEDICT's "hello (when answering the phone)" reading |

**Not CC-CEDICT headwords, built from verified parts:**
- 打篮球 "to play basketball": 打 + 篮球 basketball.
- 踢足球 "to play soccer": 踢 "to play (e.g. soccer)" + 足球 "soccer ball".

**Added beyond the HSK lists (both in CC-CEDICT):** 你好, 没.

## Example sentences: Tatoeba

- **Source:** 329 sentences from [Tatoeba](https://tatoeba.org), licensed CC BY 2.0 FR, with their linked English translations. Each sentence's Tatoeba ID is in `data/course.json` (`source: "tatoeba:<id>"`). 13 more are marked `composed`: they were written for this course, for lessons that had too few.
- **What qualifies:** a sentence is used only if it splits completely into course words.
- **Pinyin:** built from those words' CC-CEDICT readings.
- **Excluded:** sentences where a character could take another reading in context. These are 得 right after a pronoun (děi, "must"), any 长, 还 + 书/钱/给 (huán), 睡着/着急, a number + 号, and 了解.

## Grammar tips: written for this app

The explanations and the 16 example sentences are original. Every example is built only from course words (the checker rebuilds each one from its word tokens).

| Key | Tip | Example | English |
|---|---|---|---|
| 什么 | Question words stay in place | 你叫什么名字？ | What is your name? |
| 是 | 是 links two nouns | 我是学生。 | I am a student. |
| 不 | 不 makes things negative | 我不是老师。 | I am not a teacher. |
| 个 | Measure words | 我有三个朋友。 | I have three friends. |
| 有 | 有 and 没有 | 我没有猫。 | I don't have a cat. |
| 吗 | Yes/no questions with 吗 | 你是学生吗？ | Are you a student? |
| 了 | 了 for completed actions | 我吃了米饭。 | I ate rice. |
| 都 | 都 goes before the verb | 我们都是学生。 | We are all students. |
| 在 | 在 for location | 我在家。 | I'm at home. |
| 现在 | Time words come early | 我明天去北京。 | I'm going to Beijing tomorrow. |
| 没有 | 不 vs 没 | 我昨天没去学校。 | I didn't go to school yesterday. |
| 的 | 的 for possession and description | 这是我的书。 | This is my book. |
| 会 | 会 and 能 | 我会说汉语。 | I can speak Chinese. |
| 比 | Comparisons with 比 | 哥哥比我高。 | My older brother is taller than me. |
| 正在 | 正在 for actions in progress | 我正在看书呢。 | I'm reading right now. |
| 因为 | 因为…所以… | 因为下雨，所以我不去。 | Because it's raining, I'm not going. |

## Corrected by hand

Every word, sentence and character was read again in December 2026. What was changed is in `scripts/corrections.py`; sentences that were left out have their reason there.

- **Words:** English that was cut off or unclear (您 was "you (courteous"), or the same for two words (时候, 时间 and 次 were all "time").
- **Sentences:** 19 were left out because a character would be shown with the wrong reading, a surname would be explained as an adjective, or people do not talk like that. The English of others was corrected where it said something else ("This is my school" for 我们的学校) or where two sentences had the same English.
- **Joined words:** everyday words made of course words (日本, 这里, 最近, 离开) are now explained as one word when tapped. Their readings follow CC-CEDICT.
- **Characters:** the short meaning on the cards is the one a beginner needs (他 "he", not "other"). All dictionary senses are still on the character's own page.

## Characters, strokes and tracing

- **Stroke data:** `hanzi-writer-data` 2.0.1, derived from [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) and Arphic fonts under the Arphic Public License (`data/ARPHICPL.txt`). It has the shape of every stroke and the line that the pen follows. `data/strokes-1.json` and `data/strokes-2.json` have the characters of this course from it, not changed. The app turns the drawings the right way up when it shows them.
- **Drawing and watching:** done by the app itself (`kit/`). The first version used Hanzi Writer for it; none of its code is here anymore.
- **The practice sheet, the seal and the icons:** made of the same strokes (`js/sheet.js`, `scripts/build_icons.mjs`). The squares, the edge of the seal and the grain of the stone at night were drawn for this app (`scripts/build_art.mjs`).
- **Character details:** meanings, radicals and components come from Make Me a Hanzi's `dictionary.txt`; the short meanings were gone over by hand.
- **Readings:** each character's reading is the one it has in the course words that contain it.

## Tones and pinyin chart

- **Chart:** lists every toneless syllable that occurs in CC-CEDICT, arranged by initial and final.
- **Minimal-pair drills:** use single characters looked up in CC-CEDICT under the exact syllable and tone shown.
- **Tone contour diagrams:** use Chao tone letters (55, 35, 214, 51).
- **How pinyin sounds:** the comparisons with English were written for this app. They are a first help, not phonetics.

## Fonts

Both are under the SIL Open Font License 1.1 (`fonts/LICENSE.txt`) and are cut down to the characters that the app shows. `npm run fonts` makes them again.

- **LXGW WenKai** 霞鹜文楷 (Copyright LXGW, made from Klee One of the Klee Project), from the npm package `@fontsource/lxgw-wenkai`: the characters and the pinyin. It is a *kai* face, so its characters have the shapes that people write by hand.
- **Besley** (Copyright 2020 The Besley Project Authors), from `@fontsource-variable/besley`: the English. Its letters are not changed. The height of its lines is: 1.3 instead of 1.68 times its size (`scripts/set_line.mjs`).

## Voice

There are no recordings. The app uses the Chinese voice of the device. Without one it says so, and leaves out the questions that need to be heard.

## Units

| # | Unit | Level | Lessons | Words |
|---|---|---|---|---|
| 1 | Hello | HSK 1 | 4 | 12 |
| 2 | Who is it? | HSK 1 | 3 | 14 |
| 3 | Numbers | HSK 1 | 3 | 14 |
| 4 | Family and home | HSK 1 | 3 | 13 |
| 5 | Food and drink | HSK 1 | 3 | 14 |
| 6 | Questions | HSK 1 | 3 | 14 |
| 7 | Time | HSK 1 | 3 | 14 |
| 8 | Places | HSK 1 | 4 | 19 |
| 9 | Everyday life | HSK 1 | 5 | 26 |
| 10 | Weather and feelings | HSK 1 | 2 | 12 |
| 11 | More family | HSK 2 | 3 | 14 |
| 12 | Describing things | HSK 2 | 4 | 18 |
| 13 | Shopping and eating | HSK 2 | 3 | 16 |
| 14 | Time and routines | HSK 2 | 4 | 21 |
| 15 | Getting around | HSK 2 | 5 | 23 |
| 16 | Free time and health | HSK 2 | 5 | 24 |
| 17 | Weather and school | HSK 2 | 4 | 21 |
| 18 | Linking ideas | HSK 2 | 3 | 15 |

## Left out

Nothing the build looked up failed verification. The risky sentence patterns above were excluded on purpose.

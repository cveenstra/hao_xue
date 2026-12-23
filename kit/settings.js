// Settings: the kit's own, and those of the app. A setting is { id, name, note?, start,
// choices: [[value, name], ...] }. Pure.
export const own = (app) => [
  { id: 'theme', name: 'Light or dark', start: 'auto', choices: [['auto', 'As my device'], ['light', 'Light'], ['dark', 'Dark']] },
  ...app.settings,
  { id: 'speed', name: 'How fast it speaks', start: 'normal', voice: true, choices: [['slow', 'Slow'], ['normal', 'Normal'], ['quick', 'Fast']] },
  { id: 'aloud', name: 'Say new words aloud', start: app.writing.aloud, voice: true, choices: [[true, 'On'], [false, 'Off']] },
];
/** Every setting has a value that is one of its choices. What is not known here is kept. */
export const readSettings = (app, kept) => { const from = kept && typeof kept === 'object' && !Array.isArray(kept) ? kept : {}; return { ...from, ...Object.fromEntries(own(app).map((s) => [s.id, s.choices.some(([v]) => v === from[s.id]) ? from[s.id] : s.start])) }; };
/** `id` is written on a button as 'theme/dark'. */
export const changed = (app, settings, id) => {
  const at = id.indexOf('/'), setting = own(app).find((s) => s.id === id.slice(0, at)), choice = setting?.choices.find(([v]) => String(v) === id.slice(at + 1));
  return choice ? { ...settings, [setting.id]: choice[0] } : settings;
};
const PACE = { slow: 0.7, normal: 1, quick: 1.2 };
export const paceOf = (app, settings) => app.writing.rate * PACE[settings.speed];

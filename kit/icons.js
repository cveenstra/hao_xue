// Icons, drawn with one pen: a 24 by 24 box, lines 1.75 wide with round ends, no fills but dots. Pure.
const DRAWN = {
  today: '<path d="M3 18.5h18M7 18.5a5 5 0 0 1 10 0M12 5.5v3.2M4.9 9.4l2.1 2M19.1 9.4l-2.1 2"/>',
  course: '<path d="M4 4h6.700v6.700H4zM13.300 4H20v6.700h-6.700zM4 13.300h6.700V20H4zM13.300 13.300H20V20h-6.700z"/>',
  letters: '<path d="M4 20.2l1.2-4.4L16.6 4.4a2.1 2.1 0 0 1 3 3L8.2 18.9zM14.4 6.7l3 3"/>',
  words: '<circle cx="10.6" cy="10.6" r="6.3"/><path d="M15.3 15.3l5 5"/>',
  more: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  next: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  right: '<path d="M4.8 12.8l4.7 4.7L19.4 6.9"/>',
  wrong: '<path d="M7 7l10 10M17 7L7 17"/>',
  sound: '<path d="M4 9.6v4.8h3.4l4.4 3.9V5.7L7.4 9.6zM15.4 9.2a4 4 0 0 1 0 5.6M18 6.6a7.6 7.6 0 0 1 0 10.8"/>',
  again: '<path d="M19.2 12a7.2 7.2 0 1 1-2.3-5.3M19.4 3.6v4.2h-4.2"/>',
  streak: '<path d="M12 3.4c.6 3.2 5.2 5.2 5.2 10a5.2 5.2 0 0 1-10.4 0c0-2.2 1-3.6 2.2-4.8.3 1.6 1 2.4 1.9 2.9-.4-3 .1-5.6 1.1-8.1z"/>',
  book: '<path d="M12 6.4C10 5 7.200 4.700 4 5v13.500c3.200-.3 6 0 8 1.500 2-1.500 4.800-1.800 8-1.500V5c-3.200-.3-6 0-8 1.400zM12 6.400V20"/>',
  read: '<path d="M3 12s3.300-6 9-6 9 6 9 6-3.300 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/>',
  about: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11.200v5.200M12 7.700v.1"/>',
  settings: '<path d="M4 7.500h8.500M17.500 7.500H20M4 16.500h2.500M11.500 16.500H20"/><circle cx="15" cy="7.500" r="2.500"/><circle cx="9" cy="16.500" r="2.500"/>',
  save: '<path d="M12 4v10.500M7.600 10.400L12 14.800l4.400-4.400M4.500 15.500v4h15v-4"/>',
  open: '<path d="M12 14.800V4.300M7.600 8.700L12 4.300l4.400 4.400M4.500 15.500v4h15v-4"/>',
  over: '<path d="M4.600 12a7.400 7.400 0 1 0 2.300-5.400M4.400 3.700v4.300h4.300"/>',
  out: '<path d="M10.500 5H5v14h14v-5.500M14 4.500h5.500V10M19 5l-8 8"/>',
  watch: '<path d="M8 5.500l10.500 6.500L8 18.500z"/>',
  people: '<circle cx="8.500" cy="8" r="3"/><circle cx="16.700" cy="9.200" r="2.300"/><path d="M3 19c0-3.500 2.400-5.300 5.500-5.300S14 15.500 14 19M16.700 14.200c2.600 0 4.300 1.600 4.300 4.800"/>',
  tone: '<path d="M4 7h5M4 17l5-4M13 6l2.700 5L18.500 6M14 14l5 5"/>',
};
export const ICONS = Object.freeze(Object.fromEntries(Object.entries(DRAWN).map(([name, lines]) => [name, `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${lines}</svg>`])));
export const icon = (name) => { if (!ICONS[name]) throw new Error(`no icon called ${name}`); return ICONS[name]; };

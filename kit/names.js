// The names that the kit keeps for itself, and a freeze that goes all the way down.
/** What a step can ask for. */
export const DOES = Object.freeze(['read', 'choose', 'type', 'build', 'match', 'flip', 'draw']);
/** Sheets and tabs that the kit draws by itself. */
export const OWN_SHEETS = Object.freeze(['today', 'unit', 'units', 'words', 'more', 'settings', 'backup', 'over']);
export const OWN_TABS = Object.freeze(['today', 'course', 'words']);

/** Freezes a value and everything in it. */
export const freeze = (x) => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };

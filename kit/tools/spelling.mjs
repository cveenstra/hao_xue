// The English of the app is written as in America. Pure: finds words in British spelling, by rule.
// Short words that may be a reading in another language are left out, such as mum.
//   british('Grey is a colour.') gives [['grey', 'gray'], ['colour', 'color']]
const OUR = 'arb|ard|arm|behavi|cand|clam|clang|col|demean|dol|enam|endeav|fav|ferv|flav|harb|hon|hum|lab|neighb|od|parl|ranc|rig|rum|savi?|splend|succ|tum|val|vap|vig';
const ONE_L = 'apparel|barrel|bevel|bowel|bushel|cancel|carol|cavil|channel|chisel|council|counsel|cruel|cudgel|devil|dial|dishevel|dowel|drivel|duel|enamel|equal|evil|flannel|fuel|funnel|gambol|gravel|grovel|gruel|imperil|initial|jewel|kennel|label|laurel|level|libel|marshal|marvel|medal|metal|model|panel|parcel|pedal|pencil|peril|petal|pistol|pommel|pummel|quarrel|ravel|revel|rival|shovel|shrivel|signal|snivel|snorkel|spiral|squirrel|stencil|swivel|symbol|tassel|tinsel|total|towel|trammel|travel|trial|trowel|tunnel|victual|weasel|wool|yodel';
/** Words with -is- that America writes so too: advertise, promise, surprise. */
const KEEPS_IS = /^(.*(advert|adv|chast|circumc|compr|comprom|dem|desp|dev|enterpr|exerc|expert|franch|improv|prec|prem|prom|repr|rev|superv|surm|surpr|telev|w)|(sun|moon|up|high|a)?r|an|appr|cer|chem|conc|cr|exc|exorc|inc|marqu|merchand|mort|parad|rem|treat|val|v)is(e|ed|es|er|ers|ing|ings|ingly|able)$|^improvisation/;
const RULES = [ // [the British word, the American one, but not these]
  [new RegExp(`^(.*(?:${OUR})o)ur(?!ous)(.*)$`), '$1r$2'],
  [/^jeweller(y|ies)$/, 'jewelr$1'], [/^(.*)tranquillis(.*)$/, '$1tranquiliz$2'],
  [new RegExp(`^(.*(?:${ONE_L}))l(ed|ing|ings|er|ers|est|ous|ously|or|ors|en|ens)$`), '$1$2'],
  [/^(.*)practis(e|ed|es|er|ers|ing)$/, '$1practic$2'],
  [/^(..+[^aeou])is(e|ed|es|er|ers|ing|ings|ingly|able|ation|ations|ational|ationally)$/, '$1iz$2', KEEPS_IS],
  [/^((?:over|re|psycho)?(?:anal|paral|catal|electrol|hydrol)|breathal)ys(e|ed|er|ers|ing)$/, '$1yz$2'],
  [/^(.*)manoeuvre(s?)$/, '$1maneuver$2'], [/^(.*)manoeuvr(ed|ing|ings|able)$/, '$1maneuver$2'],
  [/^(.*(?:amphitheat|cent|theat|fib|calib|lust|meag|somb|spect|och|sepulch|scept|reconnoit|lit|met))re(s?)$/, '$1er$2'], [/^(.*(?:cent|sepulch|scept))red$/, '$1ered'], [/^(cent|fib)re(.+)$/, '$1er$2'],
  [/^(def|off|pret)ence(s|less)?$/, '$1ense$2'], [/^licence(s|d)?$/, 'license$1'],
  [/^(.*)(an|leuk|isch)aem(.*)$/, '$1$2em$3'], [/^haem(.*)$/, 'hem$1'], [/^(.*)anaesth(.*)$/, '$1anesth$2'], [/^(.*)(p|gyn|pal)ae([doc])(.*)$/, '$1$2e$3$4'], [/^f(oe|ae)([tc])(al|us|uses|es)$/, 'fe$2$3'], [/^oe([st])(.*)$/, 'e$1$2'], [/^(.*rh)oea(s?)$/, '$1ea$2'], [/^aeroplane(s?)$/, 'airplane$1'],
  [/^(.*)grey(.*)$/, '$1gray$2', /^greyhound/], [/^(.*)plough(.*)$/, '$1plow$2'], [/^(.*)mould(.*)$/, '$1mold$2'], [/^sceptic(.*)$/, 'skeptic$1'], [/^sulph(.*)$/, 'sulf$1'], [/^cos(y|ier|iest|ies|ily|iness)$/, 'coz$1'], [/^draught(y|ier|iest)$/, 'draft$1'],
  [/^chequer(.*)$/, 'checker$1'], [/^cheque(s?)$/, 'check$1'], [/^tyre(s?)$/, 'tire$1'], [/^kerb(.*)$/, 'curb$1'], [/^programme(s?)$/, 'program$1'], [/^pyjama(s?)$/, 'pajama$1'], [/^moustache(s|d)?$/, 'mustache$1'], [/^aluminium$/, 'aluminum'], [/^yoghurt(s?)$/, 'yogurt$1'],
  [/^(ac)?(knowl|jud|abrid)gement(s?)$/, '$1$2gment$3'], [/^(enthral|instil|distil|appal|enrol)(s|ment|ments)?$/, '$1l$2'], [/^(ful)?fil(s|ment|ments)$/, '$1fill$2'], [/^fulfil$/, 'fulfill'], [/^(skil|wil)ful(ly|ness)?$/, '$1lful$2'], [/^instalment(s?)$/, 'installment$1'],
  [/^whilst$/, 'while'], [/^amongst$/, 'among'], [/^(learn|spoil|spel)t$/, '$1ed'], [/^enquir(.*)$/, 'inquir$1'], [/^artefact(s?)$/, 'artifact$1'], [/^storey(s?)$/, 'story$1'], [/^ageing$/, 'aging'], [/^gaol(.*)$/, 'jail$1'], [/^moult(.*)$/, 'molt$1'], [/^baulk(.*)$/, 'balk$1'], [/^dependant(s?)$/, 'dependent$1'], [/^specialit(y|ies)$/, 'specialt$1'], [/^furore(s?)$/, 'furor$1'], [/^inflexion(s?)$/, 'inflection$1'],
];
/** How America writes a word, when it is written the British way; null when there is nothing to change. */
export const american = (word) => RULES.reduce((found, [rule, to, but]) => (rule.test(found ?? word) && !but?.test(found ?? word) ? (found ?? word).replace(rule, to) : found), null);
/** The British words of a text, each once, and how they are written in America. */
export const british = (text) => [...new Set(text.toLowerCase().match(/[a-z]+/g) ?? [])].map((w) => [w, american(w)]).filter(([, to]) => to);
/** A text without the ids that people's saves hold, such as 'item:theatre': those are never renamed. An id stands alone in quotes, or right after its kind; anywhere else it is a word. */
export const withoutIds = (text, keys = []) => keys.reduce((left, key) => { const [kind, id] = key.split(':'); return left.replace(new RegExp(`(["'\u0060])(?:${kind}:)?${id}\\1`, 'g'), '$1$1'); }, text);

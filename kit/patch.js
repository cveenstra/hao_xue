// Turns the page into new HTML, and touches only what is different: a word that is painted
// in moves, a field that someone types in stays the same field. Elements with a data-key are
// the same thing on both sides when their keys are the same.
const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-key') : null);
const alike = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b);

const attributes = (el, to) => {
  [...el.attributes].filter(({ name }) => !to.hasAttribute(name)).forEach(({ name }) => el.removeAttribute(name));
  [...to.attributes].filter(({ name, value }) => el.getAttribute(name) !== value).forEach(({ name, value }) => el.setAttribute(name, value));
  if (el.nodeName === 'INPUT' && el.value !== (to.getAttribute('value') ?? '')) el.value = to.getAttribute('value') ?? '';
};
const children = (el, to) => {
  [...to.childNodes].forEach((want, i) => {
    const have = el.childNodes[i], key = keyOf(want), found = key === null ? (have && alike(have, want) ? have : null) : [...el.childNodes].slice(i).find((n) => alike(n, want));
    if (!found) { el.insertBefore(want.cloneNode(true), have ?? null); return; }
    if (found !== have) el.insertBefore(found, have);
    if (found.nodeType === 1) { attributes(found, want); children(found, want); } else if (found.nodeValue !== want.nodeValue) found.nodeValue = want.nodeValue;
  });
  while (el.childNodes.length > to.childNodes.length) el.lastChild.remove();
};
/** Makes the inside of `el` the same as `html`. */
export const patch = (el, html) => { const to = document.createElement('template'); to.innerHTML = html; children(el, to.content); };

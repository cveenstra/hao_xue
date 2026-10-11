// Mandarin audio through the device's own speech voices. Hidden when the device has no Chinese voice.
let voice = null;
let ready = false;
const listeners = new Set();
function pickVoice() {
  try {
    const vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    voice = vs.find((v) => /^zh[-_]CN/i.test(v.lang)) || vs.find((v) => /^zh/i.test(v.lang) && !/HK|yue/i.test(v.lang)) || null;
  } catch { voice = null; }
  ready = true;
  listeners.forEach((l) => l(!!voice));
}
if (typeof window !== 'undefined' && window.speechSynthesis) {
  pickVoice();
  try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch { /* old browsers */ }
} else { ready = true; }
export const hasVoice = () => !!voice;
export function onVoice(fn) { listeners.add(fn); if (ready) fn(!!voice); return () => listeners.delete(fn); }
export function say(text, rate = 0.8) {
  if (!voice) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = rate;
    speechSynthesis.speak(u);
  } catch { /* speech refused */ }
}

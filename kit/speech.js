// The voice that the device brings along. Without one for this language nothing is said,
// and the app shows no buttons for it.
export const voiceOf = (app, changed) => {
  const speech = globalThis.speechSynthesis, fits = new RegExp(`^(${app.writing.voice.join('|')})([-_]|$)`, 'i');
  const find = () => { try { const all = speech.getVoices().filter((v) => fits.test(v.lang)); return all.find((v) => v.default) ?? all.find((v) => v.localService) ?? all[0] ?? null; } catch { return null; } };
  try { speech?.addEventListener?.('voiceschanged', () => changed(Boolean(find()))); } catch { /* an old browser: the voices of the first moment are all */ }
  return {
    there: () => Boolean(speech && find()),
    say: (text, rate) => { const voice = find(); if (!voice) return; try { speech.cancel(); speech.speak(Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang, rate })); } catch { /* it stays quiet */ } },
    hush: () => { try { speech?.cancel(); } catch { /* it was quiet */ } },
  };
};

(function (LG) {
  const { h } = LG.dom;
  let cache = [];
  let listening = false;
  const listeners = new Set();

  const available = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
  const voices = () => cache;
  const saved = (lang) => (LG.app && LG.app.state.settings.voices && LG.app.state.settings.voices[lang]) || '';

  // Chrome fills the voice list asynchronously: read it now and again whenever it changes.
  function load() {
    if (!available()) return;
    const list = speechSynthesis.getVoices();
    if (!list.length || list.length === cache.length) return;
    cache = list.slice();
    listeners.forEach((cb) => cb());
  }

  function preload() {
    if (!available()) return;
    load();
    if (!listening) { listening = true; speechSynthesis.addEventListener('voiceschanged', load); }
  }

  function onVoices(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  function hasVoice(lang) {
    return available() && !!LG.voice.pick(cache, lang, saved(lang));
  }

  // Speaks `text` in `lang` with the saved (or best) voice, cutting off whatever is playing. No voice, or nothing to read: silent.
  function speak(text, lang) {
    if (!available() || !/[\p{L}\p{N}]/u.test(String(text || ''))) return;
    const voice = LG.voice.pick(cache, lang, saved(lang));
    if (!voice) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = LG.app.state.settings.speechRate || 1;
    speechSynthesis.speak(u);
  }

  // "Listen" button speaking getText() in the language being learned; hidden while no voice is available.
  function button(getText) {
    const lang = () => LG.app.ctx.langTarget;
    const btn = h('button', { class: 'btn btn-small listen-btn', type: 'button', onclick: () => speak(getText(), lang()) }, 'Listen');
    const sync = () => { btn.style.display = hasVoice(lang()) ? '' : 'none'; };
    let seen = false;
    const off = onVoices(() => {
      if (btn.isConnected) seen = true;
      else if (seen) { off(); return; }
      sync();
    });
    sync();
    return btn;
  }

  const SVG = 'http://www.w3.org/2000/svg';
  const watched = new Set(); // languages that have icons: html.voice-<lang> shows them

  const mark = (lang) => document.documentElement.classList.toggle('voice-' + lang, hasVoice(lang));

  // Small speaker button reading `text` in `lang`. One shared class per language hides every icon without a voice,
  // so icons that are redrawn over and over need no listener of their own.
  function icon(text, lang) {
    if (!watched.size) onVoices(() => watched.forEach(mark));
    watched.add(lang);
    mark(lang);
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', 'M4 9v6h4l5 4V5L8 9H4zm12-.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12');
    svg.appendChild(path);
    // preventDefault: an icon inside a <summary> must not fold the box
    return h('button', { class: 'say say-' + lang, type: 'button', title: 'Listen: ' + text, 'aria-label': 'Listen: ' + text,
      onclick: (e) => { e.preventDefault(); speak(text, lang); } }, svg);
  }

  LG.speech = { available, voices, preload, onVoices, hasVoice, speak, button, icon };
})(globalThis.LG = globalThis.LG || {});

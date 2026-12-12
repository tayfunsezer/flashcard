(function (LG) {
  const API = 'https://api.mymemory.translated.net/get';
  const GOOGLE = 'https://translate.google.com/';
  const LANGS = [{ id: 'pl', name: 'Polish' }, { id: 'en', name: 'English' }, { id: 'tr', name: 'Turkish' }];
  const MAX_BYTES = 500;
  const CACHE_MAX = 200;
  const known = (id) => LANGS.some((l) => l.id === id);

  // NFC, trimmed, whitespace runs collapsed; anything that is not a string becomes ''.
  function normalise(text) {
    return typeof text === 'string' ? text.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
  }

  function bytes(text) {
    return new TextEncoder().encode(String(text)).length;
  }

  function url(text, from, to) {
    return API + '?q=' + encodeURIComponent(text) + '&langpair=' + encodeURIComponent(from + '|' + to);
  }

  function googleUrl(text, from, to) {
    return GOOGLE + '?sl=' + from + '&tl=' + to + '&text=' + encodeURIComponent(text) + '&op=translate';
  }

  function level(match) {
    if (typeof match !== 'number' || !(match >= 0)) return 'check';
    if (match >= 0.85) return 'high';
    return match >= 0.7 ? 'ok' : 'check';
  }

  // MyMemory's answer: the status is a number on success and a string on errors ("403", "429").
  function parse(json) {
    if (!json || typeof json !== 'object' || !json.responseData || typeof json.responseData !== 'object') return { ok: false, reason: 'bad' };
    const text = typeof json.responseData.translatedText === 'string' ? json.responseData.translatedText : '';
    const status = Number(json.responseStatus);
    if (json.quotaFinished === true || status === 429 || /^MYMEMORY WARNING/i.test(text.trim())) return { ok: false, reason: 'quota' };
    if (status !== 200) return { ok: false, reason: 'bad' };
    if (!text.trim()) return { ok: false, reason: 'empty' };
    const match = Number(json.responseData.match);
    const m = Number.isFinite(match) ? match : 0;
    return { ok: true, text, match: m, level: level(m) };
  }

  function cacheKey(text, from, to) {
    return from + '|' + to + '|' + normalise(text);
  }

  // A new cache object with `key` newest; the oldest entries beyond `max` are dropped.
  function remember(cache, key, entry, max = CACHE_MAX) {
    const next = Object.assign({}, cache);
    delete next[key];
    next[key] = entry;
    const keys = Object.keys(next);
    for (const k of keys.slice(0, Math.max(0, keys.length - max))) delete next[k];
    return next;
  }

  // The saved pair and cache, made valid: unknown or equal languages give Polish to Turkish.
  function withDefaults(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const ok = known(src.from) && known(src.to) && src.from !== src.to;
    const cache = {};
    const rc = src.cache && typeof src.cache === 'object' && !Array.isArray(src.cache) ? src.cache : {};
    for (const k of Object.keys(rc)) {
      const e = rc[k];
      if (e && typeof e.text === 'string' && typeof e.match === 'number') cache[k] = { text: e.text, match: e.match };
    }
    const keys = Object.keys(cache);
    for (const k of keys.slice(0, Math.max(0, keys.length - CACHE_MAX))) delete cache[k];
    return { from: ok ? src.from : 'pl', to: ok ? src.to : 'tr', cache };
  }

  // Never rejects: every failure is a { ok: false, reason }.
  async function lookup(fetchFn, text, from, to) {
    const t = normalise(text);
    if (!t) return { ok: false, reason: 'empty' };
    if (from === to) return { ok: false, reason: 'same' };
    if (bytes(t) > MAX_BYTES) return { ok: false, reason: 'long' };
    let res;
    try {
      res = await (fetchFn || globalThis.fetch)(url(t, from, to));
    } catch (e) {
      return { ok: false, reason: 'offline' };
    }
    if (res && res.status === 429) return { ok: false, reason: 'quota' };
    if (!res || !res.ok) return { ok: false, reason: 'offline' };
    let json;
    try {
      json = await res.json();
    } catch (e) {
      return { ok: false, reason: 'bad' };
    }
    return parse(json);
  }

  // The source texts (the meaning column) of the word-list entries whose target is exactly this word.
  function listMeaning(items, word) {
    const w = normalise(word).toLocaleLowerCase('pl');
    if (!w || !Array.isArray(items)) return [];
    const out = [];
    for (const it of items) {
      if (it && typeof it.target === 'string' && normalise(it.target).toLocaleLowerCase('pl') === w && it.source && !out.includes(it.source)) out.push(it.source);
    }
    return out;
  }

  LG.translate = { listMeaning, LANGS, MAX_BYTES, CACHE_MAX, normalise, bytes, url, googleUrl, level, parse, cacheKey, remember, withDefaults, lookup };
})(globalThis.LG = globalThis.LG || {});

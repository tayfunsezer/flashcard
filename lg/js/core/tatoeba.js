(function (LG) {
  // One verb used in real Polish sentences, with English and Turkish, from Tatoeba
  // (spec 2026-12-20-verb-example-design.md). Pure: `fetch` is injected.
  const API = 'https://api.tatoeba.org/unstable/sentences';

  // Every one-word form of a Look up view, lowercase, without "się".
  function forms(view) {
    const f = view.forms || {};
    const all = [view.word].concat(f.present || [], f.past || [], f.imperative || [])
      .map((w) => String(w || '').toLowerCase().replace(/ się$/, '').trim());
    return Array.from(new Set(all.filter((w) => /^\p{L}+$/u.test(w))));
  }

  // Sentences using any of the exact forms that have a translation in each of `langs`.
  function url(words, langs) {
    const q = [['lang', 'pol'], ['sort', 'relevance'], ['limit', '8'], ['word_count', '4-12'], ['q', words.map((w) => '=' + w).join('|')]]
      .concat(langs.map((l, i) => ['trans:' + (i + 1) + ':lang', l]), [['showtrans:lang', 'eng,tur']]);
    return API + '?' + q.map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  }

  function parse(json) {
    const data = json && Array.isArray(json.data) ? json.data : [];
    return data.filter((d) => d && typeof d.text === 'string' && !d.is_unapproved).map((d) => {
      const list = (Array.isArray(d.translations) ? d.translations.flat() : []).filter((t) => t && !t.is_unapproved);
      const pick = (lang) => {
        const same = list.filter((t) => t.lang === lang);
        const best = same.find((t) => t.is_direct) || same[0];
        return best ? best.text : '';
      };
      return { id: d.id, pl: d.text, en: pick('eng'), tr: pick('tur') };
    });
  }

  // The sentence cut into pieces; hit = a whole word that is one of the forms.
  function mark(text, words) {
    const set = new Set(words);
    const out = [];
    for (const part of String(text).split(/(\p{L}+)/u)) {
      if (!part) continue;
      const hit = set.has(part.toLowerCase());
      const last = out[out.length - 1];
      if (last && !hit && !last.hit) last.text += part;
      else out.push({ text: part, hit });
    }
    return out;
  }

  // Both translations first, then English only. Never rejects.
  async function find(fetchFn, words) {
    for (const langs of [['eng', 'tur'], ['eng']]) {
      try {
        const res = await (fetchFn || globalThis.fetch)(url(words, langs));
        if (!res.ok) return { ok: false, reason: 'bad' };
        const list = parse(await res.json());
        if (list.length) return { ok: true, list };
      } catch (e) {
        return { ok: false, reason: 'offline' };
      }
    }
    return { ok: false, reason: 'none' };
  }

  LG.tatoeba = { forms, url, parse, mark, find };
})(globalThis.LG = globalThis.LG || {});

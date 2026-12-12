(function (LG) {
  const { h } = LG.dom;

  // The meaning of a Polish verb: the word-list translation when the verb is in the loaded file, then English and Turkish
  // from MyMemory (the Translate screen's service, same saved cache). A failed lookup says so quietly; the page never breaks.
  const TARGETS = [{ id: 'en', label: 'English' }, { id: 'tr', label: 'Türkçe' }];
  const WHY = { quota: 'daily limit of the translation service used up', offline: 'no connection' };

  async function fetchOne(word, to) {
    const X = LG.translate;
    const key = X.cacheKey(word, 'pl', to);
    let pref = LG.storage.loadTranslate();
    const hit = pref.cache[key];
    if (hit) return { ok: true, text: hit.text, level: X.level(hit.match) };
    const r = await X.lookup(null, word, 'pl', to);
    if (r.ok) {
      pref = LG.storage.loadTranslate();
      LG.storage.saveTranslate(Object.assign({}, pref, { cache: X.remember(pref.cache, key, { text: r.text, match: r.match }) }));
    }
    return r;
  }

  function block(word) {
    const box = h('div', { class: 'vmeaning small', style: 'margin:0' });
    const own = LG.app && LG.app.dataset ? LG.translate.listMeaning(LG.app.dataset.items, word) : [];
    if (own.length) box.append(h('p', { style: 'margin:0' }, h('span', { class: 'muted' }, 'Your list: '), own.join(' · ')));
    for (const t of TARGETS) {
      const line = h('p', { style: 'margin:0' }, h('span', { class: 'muted' }, t.label + ': '), h('span', { class: 'muted' }, '…'));
      box.append(line);
      fetchOne(word, t.id).then((r) => {
        const out = line.lastChild;
        if (r.ok) {
          out.className = '';
          out.textContent = r.text + (r.level === 'check' ? ' (?)' : '');
        } else {
          out.textContent = WHY[r.reason] || 'not available';
        }
      });
    }
    return box;
  }

  LG.meaning = { block };
})(globalThis.LG = globalThis.LG || {});

(function (LG) {
  const { h, clear } = LG.dom;

  // The example sentence box of Verb forms: a Polish sentence from Tatoeba with English and Turkish.
  const WHY = { none: 'No example sentence found.', offline: 'Example sentence: no connection.', bad: 'Example sentence: not available right now.' };
  const found = new Map(); // this visit only: forms -> { result, at }

  function load(words) {
    const key = words.join(' ');
    if (found.has(key)) return Promise.resolve(found.get(key));
    return LG.dom.withTimeout(LG.tatoeba.find(null, words), 20000, { ok: false, reason: 'bad' }).then((result) => {
      const entry = { result, at: 0 };
      if (result.ok || result.reason === 'none') found.set(key, entry);
      return entry;
    });
  }

  // `name` is shown when several verbs have a box each.
  function block(view, name) {
    const words = LG.tatoeba.forms(view);
    const title = name ? h('strong', { class: 'small', lang: 'pl' }, view.word) : null;
    const body = h('div', null, h('p', { class: 'muted small' }, 'Looking for an example…'));
    const box = h('div', { class: 'vex' }, title, body);
    const line = (label, lang, text) => (text ? h('p', { class: 'vex-tr', lang }, h('span', { class: 'muted' }, label), ' ', text) : null);
    load(words).then((entry) => {
      const r = entry.result;
      if (!r.ok) { clear(body).append(h('p', { class: 'muted small' }, WHY[r.reason])); return; }
      const draw = () => {
        const s = r.list[entry.at % r.list.length];
        clear(body).append(
          h('p', { class: 'vex-pl', lang: 'pl' },
            LG.tatoeba.mark(s.pl, words).map((p) => (p.hit ? h('span', { class: 'vend' }, p.text) : p.text)),
            LG.speech.icon(s.pl, 'pl')),
          ...[line('EN', 'en', s.en), line('TR', 'tr', s.tr)].filter(Boolean),
          h('div', { class: 'vex-foot' },
            r.list.length > 1 ? h('button', { class: 'btn btn-link btn-small', type: 'button', onclick: () => { entry.at++; draw(); } }, 'Another example') : h('span'),
            h('a', { class: 'small', href: 'https://tatoeba.org/en/sentences/show/' + Number(s.id), target: '_blank', rel: 'noopener',
              title: 'Sentence from Tatoeba, CC BY 2.0 FR' }, 'Tatoeba ↗')));
      };
      draw();
    });
    return box;
  }

  LG.example = { block };
})(globalThis.LG = globalThis.LG || {});

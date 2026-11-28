(function (LG) {
  // Rule engine for the SJP verb data: a rule is [strip, add, cond]; cond is a regex source matched at the word end.
  const cache = new Map();

  function condRe(cond) {
    let re = cache.get(cond);
    if (!re) {
      re = new RegExp((cond || '') + '$');
      cache.set(cond, re);
    }
    return re;
  }

  // Every rule whose strip is a suffix of word and whose cond matches, in rule order.
  function apply(rules, word) {
    const out = [];
    for (const [strip, add, cond] of rules || []) {
      if (word.endsWith(strip) && condRe(cond).test(word)) {
        out.push(word.slice(0, word.length - strip.length) + add);
      }
    }
    return out;
  }

  const WANT = { present: 6, imperative: 6, past: 26 };

  // data = parsed verbs.json, entry = { word, flags }. A flag only counts for a role when it yields the expected count.
  function forms(data, entry) {
    const res = { present: null, alt: [], past: null, imperative: null };
    for (const flag of entry.flags || '') {
      const role = data.roles[flag];
      const rules = data.rules[flag];
      if (!role || !rules || !(role in WANT)) continue;
      const out = apply(rules, entry.word);
      if (out.length !== WANT[role]) continue;
      if (role === 'present') {
        if (res.present) res.alt.push(out);
        else res.present = out;
      } else if (role === 'past') {
        if (!res.past) res.past = out.slice(0, 13);
      } else if (!res.imperative) {
        res.imperative = [out[1], out[3], out[5]];
      }
    }
    return res;
  }

  LG.morph = { apply, forms };
})(globalThis.LG = globalThis.LG || {});

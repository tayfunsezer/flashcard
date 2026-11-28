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

  // SJP rule order is not person order, so forms are put into slots by their ending.
  // Present slots: ja, ty, on, my, wy, oni.
  function presentSlot(f) {
    if (f.endsWith('my')) return 3;
    if (f.endsWith('cie')) return 4;
    if (f.endsWith('sz')) return 1;
    if (f.endsWith('ą')) return 5;
    if (f.endsWith('ę') || f.endsWith('m')) return 0;
    return 2;
  }

  // Groups forms into nSlots classes; returns k variants (variant j = j-th form of each class) when every
  // class holds exactly k forms, else null.
  function bySlot(out, nSlots, slotOf) {
    const k = out.length / nSlots;
    if (!Number.isInteger(k) || k < 1) return null;
    const classes = Array.from({ length: nSlots }, () => []);
    for (const f of out) {
      const i = slotOf(f);
      if (i < 0) return null;
      classes[i].push(f);
    }
    if (classes.some((c) => c.length !== k)) return null;
    const variants = [];
    for (let j = 0; j < k; j++) variants.push(classes.map((c) => c[j]));
    return variants;
  }

  // Past slots: -łem, -łam, -łeś, -łaś, -ł, -ła, -ło, -liśmy, -łyśmy, -liście, -łyście, -li, -ły.
  const PAST_TAILS = [['liśmy', 7], ['łyśmy', 8], ['liście', 9], ['łyście', 10], ['łem', 0], ['łam', 1], ['łeś', 2], ['łaś', 3],
    ['ło', 6], ['ła', 5], ['li', 11], ['ły', 12], ['ł', 4]];
  const CONDITIONAL = /(by|bym|byś|byśmy|byście)$/;
  function pastSlot(f) {
    for (const [tail, i] of PAST_TAILS) if (f.endsWith(tail)) return i;
    return -1;
  }

  // Imperative slots: ty, ty+że, my, my+ż, wy, wy+cież.
  function imperativeSlot(f) {
    if (f.endsWith('cież')) return 5;
    if (f.endsWith('myż')) return 3;
    if (f.endsWith('że')) return 1;
    if (f.endsWith('my')) return 2;
    if (f.endsWith('cie')) return 4;
    return 0;
  }

  const WANT = { present: 6, imperative: 6, past: 26 };

  // data = parsed verbs.json, entry = { word, flags }. A flag only counts for a role when it yields the expected
  // count (or a multiple of 6 for the present that sorts cleanly into persons).
  function forms(data, entry) {
    const res = { present: null, alt: [], past: null, imperative: null };
    for (const flag of entry.flags || '') {
      const role = data.roles[flag];
      const rules = data.rules[flag];
      if (!role || !rules || !(role in WANT)) continue;
      const out = apply(rules, entry.word);
      if (role === 'present') {
        const variants = bySlot(out, 6, presentSlot) || (out.length === 6 ? [out] : null);
        if (!variants) continue;
        for (const v of variants) {
          if (res.present) res.alt.push(v);
          else res.present = v;
        }
        continue;
      }
      if (out.length !== WANT[role]) continue;
      if (role === 'past') {
        if (!res.past) {
          const sorted = bySlot(out.filter((f) => !CONDITIONAL.test(f)), 13, pastSlot);
          res.past = sorted ? sorted[0] : out.slice(0, 13);
        }
      } else if (!res.imperative) {
        const sorted = bySlot(out, 6, imperativeSlot);
        res.imperative = sorted ? [sorted[0][0], sorted[0][2], sorted[0][4]] : [out[1], out[3], out[5]];
      }
    }
    return res;
  }

  LG.morph = { apply, forms };
})(globalThis.LG = globalThis.LG || {});

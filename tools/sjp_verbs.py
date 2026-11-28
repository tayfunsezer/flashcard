#!/usr/bin/env python3
"""Build lg/data/verbs.json from the SJP.PL hunspell dictionary (pl_PL.dic/.aff).

Usage: python3 -I tools/sjp_verbs.py <pl_PL.dic> <pl_PL.aff> <out.json>

Only the standard library is used. Prefix rules are ignored. A headword is a
verb when one of its flags generates 26 forms; each flag's role is the
majority role over the verbs that use it.
"""
import json
import os
import re
import sys
from collections import Counter

SOURCE = "SJP.PL hunspell 2026-11-01, CC BY 4.0"
_RE_CACHE = {}


def _encoding(raw):
    m = re.search(rb"^SET\s+(\S+)", raw, re.M)
    name = m.group(1).decode("ascii").upper() if m else "UTF-8"
    return {"ISO8859-2": "iso8859_2", "UTF-8": "utf-8"}.get(name, name.lower())


def _read_text(path, enc=None):
    with open(path, "rb") as f:
        raw = f.read()
    return raw.decode(enc or _encoding(raw)), raw


def read_aff(path):
    """Return {flag: [(strip, add, cond), ...]} for SFX rules, in file order."""
    text, _ = _read_text(path)
    rules = {}
    for line in text.splitlines():
        parts = line.split()
        if len(parts) < 4 or parts[0] != "SFX":
            continue
        if len(parts) == 4 and parts[2] in ("Y", "N"):
            continue  # header line
        if len(parts) < 5:
            continue
        flag, strip, add, cond = parts[1], parts[2], parts[3], parts[4]
        add = add.split("/")[0]
        strip = "" if strip == "0" else strip
        add = "" if add == "0" else add
        rules.setdefault(flag, []).append((strip, add, cond))
    return rules


def _cond_re(cond):
    r = _RE_CACHE.get(cond)
    if r is None:
        r = _RE_CACHE[cond] = re.compile(cond + "$")
    return r


def apply_flag(rules, word, flag):
    out = []
    for strip, add, cond in rules.get(flag, ()):
        if _cond_re(cond).search(word):
            if strip and not word.endswith(strip):
                continue
            out.append((word[:len(word) - len(strip)] if strip else word) + add)
    return out


def flag_role(forms):
    n = len(forms)
    if n == 26:
        return "past"
    if n == 6:
        return "imperative" if forms[0].endswith("że") else "present"
    return None


def build(dic_path, aff_path):
    rules = read_aff(aff_path)
    # a flag needs at least 6 rules to yield 6 or 26 forms
    usable = {f for f, r in rules.items() if len(r) >= 6}
    text, _ = _read_text(dic_path, _encoding(open(aff_path, "rb").read()))
    entries = []
    votes = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.isdigit() or "/" not in line:
            continue
        word, flags = line.split("/", 1)
        applied = {f: apply_flag(rules, word, f) for f in flags if f in usable}
        if not any(len(v) == 26 for v in applied.values()):
            continue
        roles = {f: flag_role(v) for f, v in applied.items()}
        for f, r in roles.items():
            votes.setdefault(f, Counter())[r] += 1
        entries.append((word, flags, roles))
    flag_roles = {}
    for f, c in votes.items():
        role = c.most_common(1)[0][0]
        if role is not None:
            flag_roles[f] = role
    verbs = []
    no_present = 0
    for word, flags, roles in entries:
        if "present" not in roles.values():
            no_present += 1
        kept = "".join(f for f in flags if f in flag_roles)
        verbs.append(word + "/" + kept)
    return {
        "source": SOURCE,
        "rules": {f: [list(r) for r in rules[f]] for f in sorted(flag_roles)},
        "roles": {f: flag_roles[f] for f in sorted(flag_roles)},
        "verbs": verbs,
        "_no_present": no_present,
    }


def main(argv):
    if len(argv) != 4:
        print(__doc__)
        return 2
    data = build(argv[1], argv[2])
    no_present = data.pop("_no_present")
    out = argv[3]
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write('{"source":%s,"rules":%s,"roles":%s,"verbs":[\n' % (
            json.dumps(data["source"], ensure_ascii=False),
            json.dumps(data["rules"], ensure_ascii=False, separators=(",", ":")),
            json.dumps(data["roles"], ensure_ascii=False, separators=(",", ":"))))
        f.write(",\n".join(json.dumps(v, ensure_ascii=False) for v in data["verbs"]))
        f.write("\n]}\n")
    print("verbs:", len(data["verbs"]))
    print("file size (bytes):", os.path.getsize(out))
    print("verbs with no present group:", no_present)
    print("roles:", data["roles"])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))

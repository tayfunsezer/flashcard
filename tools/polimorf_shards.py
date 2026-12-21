#!/usr/bin/env python3
"""Build lg/data/polimorf/ from PoliMorf (Polish form -> root dictionary) as small gzipped shard files.

Usage: python3 -I tools/polimorf_shards.py <PoliMorf-0.6.7.tab.gz> <out dir> [--threshold BYTES] [--licence FILE]

Input: tab-separated form, root, tag, qualifier (PoliMorf 0.6.7, 2-clause BSD, https://zil.ipipan.waw.pl/PoliMorf).
Output (spec lg/docs/superpowers/specs/2026-12-21-verb-root-lookup-design.md):
  <stem>.txt.gz  one shard per folded prefix; a line is  form TAB root-edit~tagids;root-edit~tagids
  index.json     {"version":1,"maxDepth":N,"shards":{key: stem}}  (key = folded prefix, padded with "_")
  tags.json      the tag strings; a tag id is the position in this list
  LICENSE.txt    copied from tools/polimorf_LICENSE.txt; the build refuses to run without it

A root is stored as an edit of the form: "N:rest" = drop the last N characters of the form, then append rest
(kota -> kot is "1:", zapiąłem -> zapiąć is "3:ć"). A shard larger than the threshold (gzip bytes) is split by
the next folded letter, recursively, down to MAX_DEPTH. Standard library only.
"""
import gzip
import io
import json
import os
import shutil
import sys
import unicodedata
from collections import Counter, defaultdict

DEPTH = 2
MAX_DEPTH = 8
THRESHOLD = 300_000
HERE = os.path.dirname(os.path.abspath(__file__))
LICENSE_SOURCE = os.path.join(HERE, "polimorf_LICENSE.txt")

# Mirrors LG.text.fold in lg/js/core/text.js (lowercase, strip accents, then this table).
_FOLD_MAP = {"ı": "i", "İ": "i", "ł": "l", "Ł": "l", "ø": "o", "Ø": "o", "đ": "d", "Đ": "d",
             "ß": "ss", "æ": "ae", "Æ": "ae", "œ": "oe", "Œ": "oe"}


def fold(s):
    base = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.category(c).startswith("M"))
    return "".join(_FOLD_MAP.get(c, c) for c in base).lower()


def encode_root(form, root):
    i = 0
    while i < min(len(form), len(root)) and form[i] == root[i]:
        i += 1
    return "%d:%s" % (len(form) - i, root[i:])


def decode_root(form, edit):
    n, _, rest = edit.partition(":")
    return form[:len(form) - int(n)] + rest


def parse_rows(lines):
    """(form, root, tag) from tab-separated lines; lines with fewer than three fields are skipped."""
    for line in lines:
        p = line.rstrip("\n").split("\t")
        if len(p) >= 3 and p[0] and p[1] and p[2]:
            yield p[0], p[1], p[2]


def group(rows):
    """(tags, forms): tags = tag strings by falling frequency; forms[form][root] = sorted list of tags."""
    count = Counter()
    seen = defaultdict(lambda: defaultdict(set))
    for form, root, tag in rows:
        if tag not in seen[form][root]:
            seen[form][root].add(tag)
            count[tag] += 1
    tags = [t for t, _ in sorted(count.items(), key=lambda kv: (-kv[1], kv[0]))]
    forms = {f: {r: sorted(ts) for r, ts in roots.items()} for f, roots in seen.items()}
    return tags, forms


def key_of(folded, depth):
    return folded[:depth].ljust(depth, "_")


def shard_key(index, folded):
    """The longest key of the index that is a prefix of the folded form (padded), or None."""
    shards = index["shards"]
    for d in range(index.get("maxDepth", MAX_DEPTH), DEPTH - 1, -1):
        k = key_of(folded, d)
        if k in shards:
            return k
    return None


def _stem(key):
    return "".join(c if (c.isascii() and (c.islower() or c.isdigit())) or c == "_" else "%%%04x" % ord(c) for c in key)


def _gzip_bytes(data):
    buf = io.BytesIO()
    with gzip.GzipFile(filename="", mode="wb", fileobj=buf, mtime=0, compresslevel=9) as g:
        g.write(data)
    return buf.getvalue()


def _split(items, depth, threshold, max_depth, out):
    """items: [(folded, line)] already sorted. Appends (key, [lines]) to out, splitting crowded keys."""
    by_key = defaultdict(list)
    for folded, line in items:
        by_key[key_of(folded, depth)].append((folded, line))
    for key in sorted(by_key):
        bucket = by_key[key]
        raw = "\n".join(line for _, line in bucket).encode("utf-8")
        if depth < max_depth and len(raw) > threshold and len(_gzip_bytes(raw)) > threshold:
            _split(bucket, depth + 1, threshold, max_depth, out)
        else:
            out.append((key, [line for _, line in bucket]))


def build(src, out_dir, license_path=None, threshold=THRESHOLD, max_depth=MAX_DEPTH):
    license_path = license_path or LICENSE_SOURCE
    try:
        with open(license_path, encoding="utf-8") as f:
            license_text = f.read()
    except OSError:
        license_text = ""
    if not license_text.strip():
        sys.exit("Refusing to build: the licence file %s is missing or empty (it must travel with the data)." % license_path)

    with gzip.open(src, "rt", encoding="utf-8") as f:
        tags, forms = group(parse_rows(f))
    tag_id = {t: i for i, t in enumerate(tags)}

    items = []
    for form, roots in forms.items():
        parts = []
        for root in sorted(roots):
            parts.append(encode_root(form, root) + "~" + ",".join(str(tag_id[t]) for t in sorted(roots[root], key=tag_id.get)))
        items.append((fold(form), form, form + "\t" + ";".join(parts)))
    items.sort(key=lambda x: (x[0], x[1]))
    forms = None  # free the big dictionary before the buckets are built

    shards = []
    _split([(fo, line) for fo, _, line in items], DEPTH, threshold, max_depth, shards)

    if os.path.isdir(out_dir):
        for name in os.listdir(out_dir):
            if name.endswith(".txt.gz") or name in ("index.json", "tags.json", "LICENSE.txt"):
                os.remove(os.path.join(out_dir, name))
    os.makedirs(out_dir, exist_ok=True)
    index = {"version": 1, "source": os.path.basename(src), "maxDepth": max(len(k) for k, _ in shards) if shards else DEPTH, "shards": {}}
    for key, lines in shards:
        stem = _stem(key)
        with open(os.path.join(out_dir, stem + ".txt.gz"), "wb") as f:
            f.write(_gzip_bytes("\n".join(lines).encode("utf-8")))
        index["shards"][key] = stem
    with open(os.path.join(out_dir, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    with open(os.path.join(out_dir, "tags.json"), "w", encoding="utf-8") as f:
        json.dump(tags, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(out_dir, "LICENSE.txt"), "w", encoding="utf-8") as f:
        f.write(license_text)
    return index


def main(argv):
    args = list(argv)
    threshold, licence = THRESHOLD, None
    for flag in ("--threshold", "--licence"):
        if flag in args:
            i = args.index(flag)
            value = args[i + 1]
            del args[i:i + 2]
            if flag == "--threshold":
                threshold = int(value)
            else:
                licence = value
    if len(args) != 2:
        sys.exit(__doc__)
    index = build(args[0], args[1], license_path=licence, threshold=threshold)
    sizes = [os.path.getsize(os.path.join(args[1], s + ".txt.gz")) for s in index["shards"].values()]
    print("%d shards, %.1f MB total, largest %.0f KB, max depth %d" % (len(sizes), sum(sizes) / 1e6, max(sizes) / 1e3, index["maxDepth"]))


if __name__ == "__main__":
    main(sys.argv[1:])

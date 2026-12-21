import gzip
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import polimorf_shards as ps  # noqa: E402

# form, root, tag, qualifier (the PoliMorf 0.6.7 layout)
SAMPLE = [
    ("zapiąłem", "zapiąć", "praet:sg:m1:pri:perf", "pospolita"),
    ("zapiąłem", "zapiąć", "praet:sg:m1:pri:perf", "pospolita"),  # exact duplicate
    ("zapiąłem", "zapiać", "praet:sg:m1:pri:perf", "pospolita"),
    ("kota", "kot", "subst:sg:gen:m2", "pospolita"),
    ("kota", "kot", "subst:sg:acc:m2", "pospolita"),
    ("kota", "kota", "subst:sg:nom:f", "pospolita"),
    ("Łódź", "Łódź", "subst:sg:nom:f", "geograficzna"),
    ("nie", "nie", "qub", "pospolita"),
    ("niebo", "niebo", "subst:sg:nom:n", "pospolita"),
    ("niebem", "niebo", "subst:sg:inst:n", "pospolita"),
    ("niebieski", "niebieski", "adj:sg:nom:m1:pos", "pospolita"),
    ("niedźwiedź", "niedźwiedź", "subst:sg:nom:m2", "pospolita"),
    ("a", "a", "conj", "pospolita"),
]


def read_all(folder):
    out = {}
    for n in os.listdir(folder):
        with open(os.path.join(folder, n), "rb") as f:
            out[n] = f.read()
    return out


def write_input(path, rows=SAMPLE):
    with gzip.open(path, "wt", encoding="utf-8") as f:
        for r in rows:
            f.write("\t".join(r) + "\n")


LICENSE_TEXT = "Copyright test holders\nRedistribution and use ... (test text)\n"


class Fold(unittest.TestCase):
    def test_known_words(self):
        for word, want in [("Łódź", "lodz"), ("zapiąłem", "zapialem"), ("Żółć", "zolc"), ("straße", "strasse"),
                           ("İstanbul", "istanbul"), ("ıi", "ii"), ("œuvre", "oeuvre")]:
            self.assertEqual(ps.fold(word), want, word)

    @unittest.skipUnless(shutil.which("node"), "node is not installed")
    def test_matches_the_app_fold(self):
        words = ["Łódź", "zapiąłem", "Żółć", "straße", "İstanbul", "ıi", "œuvre", "ĄĆĘŁŃÓŚŹŻ", "đồ", "Æsop", "naïve", "kąpać"]
        text_js = os.path.join(HERE, "..", "lg", "js", "core", "text.js")
        script = ("globalThis.LG = {}; require(process.argv[1]);"
                  "console.log(JSON.stringify(JSON.parse(process.argv[2]).map(w => LG.text.fold(w, 'pl'))));")
        out = subprocess.run(["node", "-e", script, os.path.abspath(text_js), json.dumps(words)],
                             capture_output=True, text=True, check=True).stdout
        self.assertEqual([ps.fold(w) for w in words], json.loads(out))


class Edit(unittest.TestCase):
    def test_round_trip(self):
        for form, root in [("zapiąłem", "zapiąć"), ("kota", "kot"), ("Kota", "Kot"), ("idę", "iść"), ("jest", "być"),
                           ("a", "a"), ("kota", "kota"), ("pies", "pies"), ("psa", "pies")]:
            e = ps.encode_root(form, root)
            self.assertEqual(ps.decode_root(form, e), root, (form, root, e))

    def test_shape(self):
        self.assertEqual(ps.encode_root("kota", "kot"), "1:")
        self.assertEqual(ps.encode_root("zapiąłem", "zapiąć"), "3:ć")
        self.assertEqual(ps.encode_root("a", "a"), "0:")


class Group(unittest.TestCase):
    def test_duplicates_dropped_and_roots_grouped(self):
        tags, forms = ps.group(ps.parse_rows(["\t".join(r) for r in SAMPLE]))
        z = forms["zapiąłem"]
        self.assertEqual(sorted(z), ["zapiać", "zapiąć"])
        self.assertEqual(len(z["zapiąć"]), 1)
        k = forms["kota"]
        self.assertEqual(sorted(k), ["kot", "kota"])
        self.assertEqual(len(k["kot"]), 2)  # genitive and accusative
        self.assertIn("subst:sg:gen:m2", tags)

    def test_short_or_empty_lines_skipped(self):
        rows = list(ps.parse_rows(["", "only\ttwo", "a\ta\tconj\tpospolita"]))
        self.assertEqual(rows, [("a", "a", "conj")])


class Shards(unittest.TestCase):
    def build(self, threshold=300_000, license_text=LICENSE_TEXT):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp, True)
        src = os.path.join(self.tmp, "in.tab.gz")
        write_input(src)
        lic = os.path.join(self.tmp, "LICENSE.src")
        if license_text is not None:
            with open(lic, "w", encoding="utf-8") as f:
                f.write(license_text)
        self.out = os.path.join(self.tmp, "out")
        ps.build(src, self.out, license_path=lic, threshold=threshold)
        with open(os.path.join(self.out, "index.json"), encoding="utf-8") as f:
            self.index = json.load(f)
        with open(os.path.join(self.out, "tags.json"), encoding="utf-8") as f:
            self.tags = json.load(f)

    def read_shard(self, key):
        path = os.path.join(self.out, self.index["shards"][key] + ".txt.gz")
        with gzip.open(path, "rt", encoding="utf-8") as f:
            return f.read().split("\n")

    def lookup(self, form):
        key = ps.shard_key(self.index, ps.fold(form))
        self.assertIsNotNone(key, form)
        for line in self.read_shard(key):
            f, _, rest = line.partition("\t")
            if f == form:
                roots = []
                for part in rest.split(";"):
                    edit, _, ids = part.partition("~")
                    roots.append((ps.decode_root(f, edit), sorted(self.tags[int(i)] for i in ids.split(","))))
                return sorted(roots)
        return None

    def test_files_and_index(self):
        self.build()
        names = sorted(os.listdir(self.out))
        self.assertIn("index.json", names)
        self.assertIn("tags.json", names)
        self.assertIn("LICENSE.txt", names)
        self.assertTrue(any(n.endswith(".txt.gz") for n in names))
        self.assertEqual(self.index["version"], 1)
        self.assertEqual(set(self.index["shards"].values()), {n[:-7] for n in names if n.endswith(".txt.gz")})

    def test_every_form_is_found_in_its_shard(self):
        self.build()
        self.assertEqual(self.lookup("zapiąłem"), [("zapiać", ["praet:sg:m1:pri:perf"]), ("zapiąć", ["praet:sg:m1:pri:perf"])])
        self.assertEqual(self.lookup("kota"), [("kot", ["subst:sg:acc:m2", "subst:sg:gen:m2"]), ("kota", ["subst:sg:nom:f"])])
        self.assertEqual(self.lookup("Łódź"), [("Łódź", ["subst:sg:nom:f"])])
        self.assertEqual(self.lookup("a"), [("a", ["conj"])])

    def test_a_crowded_prefix_is_split_deeper(self):
        self.build(threshold=60)  # tiny: the 'ni' group must split
        keys = list(self.index["shards"])
        self.assertTrue(any(len(k) > 2 for k in keys), keys)
        for form in ["nie", "niebo", "niebem", "niebieski", "niedźwiedź", "zapiąłem", "kota", "a"]:
            self.assertIsNotNone(self.lookup(form), form)
        # the form 'nie' is shorter than a deeper key and is padded with '_'
        self.assertEqual(ps.shard_key(self.index, "nie")[:3], "nie")

    def test_shard_key_none_when_nothing_matches(self):
        self.build()
        self.assertIsNone(ps.shard_key(self.index, "qq"))
        self.assertIsNone(ps.shard_key({"shards": {}, "maxDepth": 4}, "ab"))

    def test_licence_is_copied_and_required(self):
        self.build()
        with open(os.path.join(self.out, "LICENSE.txt"), encoding="utf-8") as f:
            self.assertEqual(f.read(), LICENSE_TEXT)
        with self.assertRaises(SystemExit):
            self.build(license_text=None)  # no licence source file: refuse to build
        with self.assertRaises(SystemExit):
            self.build(license_text="   \n")  # empty licence: refuse

    def test_output_is_reproducible(self):
        self.build()
        first = read_all(self.out)
        shutil.rmtree(self.out)
        ps.build(os.path.join(self.tmp, "in.tab.gz"), self.out, license_path=os.path.join(self.tmp, "LICENSE.src"), threshold=300_000)
        second = read_all(self.out)
        self.assertEqual(first, second)


if __name__ == "__main__":
    unittest.main()

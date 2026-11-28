import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sjp_verbs  # noqa: E402

AFF = """SET UTF-8
PFX b Y 1
PFX b   0         nie       .

SFX J Y 6
SFX J   sać       szę       sać
SFX J   sać       szesz     sać
SFX J   sać       sze       sać
SFX J   sać       szemy     sać
SFX J   sać       szecie    sać
SFX J   sać       szą       sać

SFX H Y 6
SFX H   ć         że        ć
SFX H   ć         żemy      ć
SFX H   ć         żecie     ć
SFX H   ć         żeby      ć
SFX H   ć         żeb       ć
SFX H   ć         żea       ć

SFX B Y 26
""" + "".join("SFX B   ć         {}x       ć\n".format("abcdefghijklmnopqrstuvwxyz"[i]) for i in range(26)) + """
SFX Z Y 2
SFX Z   0         s         .
SFX Z   0         t         .
"""

DIC = """3
pisać/BGHJej
dom/Z
"""


def write(tmp, name, text):
    p = os.path.join(tmp, name)
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    return p


class T(unittest.TestCase):
    def setUp(self):
        import tempfile
        self.tmp = tempfile.mkdtemp()
        self.aff = write(self.tmp, "x.aff", AFF)
        self.dic = write(self.tmp, "x.dic", DIC)

    def test_apply_flag_present_order(self):
        rules = sjp_verbs.read_aff(self.aff)
        self.assertEqual(sjp_verbs.apply_flag(rules, "pisać", "J"),
                         ["piszę", "piszesz", "pisze", "piszemy", "piszecie", "piszą"])

    def test_flag_role_by_count(self):
        self.assertEqual(sjp_verbs.flag_role(["a"] * 6), "present")
        self.assertEqual(sjp_verbs.flag_role(["pisze"] * 6), "present")
        self.assertEqual(sjp_verbs.flag_role(["piśże"] + ["x"] * 5), "imperative")
        self.assertEqual(sjp_verbs.flag_role(["a"] * 26), "past")
        self.assertIsNone(sjp_verbs.flag_role(["a"] * 8))

    def test_build_keeps_only_verb_flags(self):
        d = sjp_verbs.build(self.dic, self.aff)
        self.assertEqual(d["verbs"], ["pisać/BHJ"])

    def test_build_rules_only_for_kept_flags(self):
        d = sjp_verbs.build(self.dic, self.aff)
        self.assertEqual(sorted(d["rules"]), ["B", "H", "J"])
        self.assertEqual(d["roles"], {"B": "past", "H": "imperative", "J": "present"})
        self.assertEqual(d["rules"]["J"][0], ["sać", "szę", "sać"])
        self.assertTrue(d["source"].startswith("SJP.PL hunspell"))


if __name__ == "__main__":
    unittest.main()

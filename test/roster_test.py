"""The weekly roster check, using invented people. Nothing is downloaded and no real file is changed."""
import datetime as dt, json, pathlib, sys, tempfile, unittest
from unittest import mock
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "tools"))
import update_roster as r

DAY = r.START + dt.timedelta(days=40)


def page(names, title="Analyst, Funding"):
    cards = "".join(f'<article class="pkct-card"><h3>{n}</h3><p>{title}</p></article>' for n in names)
    bios = "".join(f'<article class="pkct-bio" data-pkct-name="{n}"><p>{n} holds a Bachelor of Commerce from McGill University.</p></article>' for n in names)
    return f'<div data-pkct-main-panel="fullteam"><section class="pkct-department"><h2>Funding</h2>{cards}</section></div>{bios}'


class Titles(unittest.TestCase):
    def test_levels(self):
        for title, want in {"President & CEO": 9, "Senior Vice President": 8, "Vice President, Credit": 7, "Associate Vice President": 6,
                            "Director": 5, "Chief of Staff": 5, "Senior Analyst": 4, "Associate": 3, "Analyst": 2, "Executive Assistant": 1}.items():
            self.assertEqual(r.level(title), want, title)

    def test_school_and_study(self):
        bio = "Sam holds a Bachelor of Commerce in Finance from McGill University."
        self.assertEqual((r.school(bio), r.study(bio)), (["McGill"], ["Finance"]))
        self.assertEqual((r.school("Sam likes hiking."), r.study("Sam likes hiking.")), (["Unknown"], ["Unknown"]))


class WeeklyRun(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup)
        self.root = pathlib.Path(t.name)
        self.names = [f"Person{i:03} Test" for i in range(130)]
        Image.new("RGB", (r.COLS * r.TILE, r.TILE)).save(self.root / "faces.jpg")
        (self.root / "roster.json").write_text(json.dumps({"people": [], "days": []}), "utf-8")
        self.run_check(self.names)

    def read(self): return json.loads((self.root / "roster.json").read_text("utf-8"))

    def run_check(self, names, title="Analyst, Funding"):
        (self.root / "page.html").write_text(page(names, title), "utf-8")
        args = ["update_roster.py", "--html", str(self.root / "page.html"), "--today", str(DAY)]
        with mock.patch.object(r, "ROOT", self.root), mock.patch.object(sys, "argv", args), mock.patch.object(r, "say"):
            r.main()

    def test_nobody_repeats_until_everyone_has_played(self):
        self.assertEqual(len(set(self.read()["days"][:130])), 130)

    def test_past_days_and_today_never_change(self):
        k, before = (DAY - r.START).days + 1, self.read()["days"]
        today = next(n for n in self.names if r.pid(n) == before[k - 1])
        self.run_check([n for n in self.names if n != today][5:] + ["New Person"])
        after = self.read()
        self.assertEqual(before[:k], after["days"][:k])
        names = {p["name"] for p in after["people"]}
        self.assertIn(today, names); self.assertIn("New Person", names)
        self.assertTrue(set(after["days"][k:]) <= {r.pid(n) for n in names})

    def test_a_broken_page_changes_nothing(self):
        before = (self.root / "roster.json").read_bytes()
        for bad in (self.names[:50], self.names[:100] + [f"Other{i:03} Test" for i in range(60)]):
            with self.assertRaises(RuntimeError): self.run_check(bad)
        with self.assertRaises(RuntimeError): r.read_page("<html></html>")
        self.assertEqual(before, (self.root / "roster.json").read_bytes())

    def test_hand_corrections_survive(self):
        data = self.read(); data["people"][0]["school"] = ["York"]
        (self.root / "roster.json").write_text(json.dumps(data), "utf-8")
        self.run_check(self.names)
        self.assertEqual(self.read()["people"][0]["school"], ["York"])


if __name__ == "__main__": unittest.main()

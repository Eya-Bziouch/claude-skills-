"""python -m unittest discover tests"""
import copy, json, re, sys, tempfile, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent; SKILL = ROOT / "skills" / "study-in-action"
sys.path.insert(0, str(SKILL / "scripts")); import build_world as b
SAMPLE = json.loads((SKILL / "examples" / "living-cell.json").read_text(encoding="utf-8"))

class Build(unittest.TestCase):
    def bad(self, change, expect):
        c = copy.deepcopy(SAMPLE); change(c); e = b.validate(c).errors
        self.assertTrue(any(expect in x for x in e), e)
    def test_sample_is_clean(self): r = b.validate(copy.deepcopy(SAMPLE)); self.assertEqual((r.errors, r.warnings), ([], []))
    def test_answer_out_of_range(self): self.bad(lambda c: c["levels"][0]["quiz"]["questions"][0].update(answer=9), "index")
    def test_missing_why(self): self.bad(lambda c: c["levels"][0]["quiz"]["questions"][0].pop("why"), "why")
    def test_review_out_of_range(self): self.bad(lambda c: c["levels"][0]["quiz"]["questions"][0].update(review=7), "review")
    def test_unknown_visual(self): self.bad(lambda c: c["levels"][0]["steps"][0]["visual"].update(type="hologram"), "unknown visual")
    def test_frame_id(self): self.bad(lambda c: c["levels"][2]["steps"][1]["frames"][0].update(hi=["zz"]), "highlights")
    def test_implicit_multiplication(self): self.bad(lambda c: c["levels"][1]["steps"][2]["visual"]["fns"][0].update(expr="2x"), "multiplication")
    def test_unknown_variable(self): self.bad(lambda c: c["levels"][1]["steps"][2]["visual"]["fns"][0].update(expr="q*x"), "unknown variable")
    def test_duplicate_level(self): self.bad(lambda c: c["levels"][1].update(id="map"), "used twice")
    def test_wrong_type_does_not_crash(self): self.bad(lambda c: c["levels"][0].update(steps="oops"), "must be a list")
    def test_unknown_theme(self): self.bad(lambda c: c.update(theme="meadow"), "hubble")
    def test_unknown_world(self): self.bad(lambda c: c["levels"][0].update(world="mars"), "desert")
    def test_html_is_safe_and_complete(self):
        c = copy.deepcopy(SAMPLE); c["title"] = "A </script><b>title"; h = b.build(c, "")
        self.assertIsNone(re.search(r"__(TITLE|CSS|COURSE|ENGINE)__", h)); self.assertNotIn("</script><b>", h)
        data = re.search(r'id="course">(.*?)</script>', h, re.S)[1]; self.assertEqual(json.loads(data)["title"], c["title"])
    def test_figure_is_embedded(self):
        c = copy.deepcopy(SAMPLE); c["levels"][0]["steps"][0]["figure"] = {"src": "f.png", "alt": "x"}
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "f.png").write_bytes(b"\x89PNG"); r = b.Report(); b.inline_figures(c, Path(d), r); self.assertFalse(r.errors)
        self.assertTrue(c["levels"][0]["steps"][0]["figure"]["src"].startswith("data:image/png;base64,"))
    def test_motion_rules(self):  # references/motion.md
        eng = ROOT / "skills/study-in-action/assets/engine"; js = (eng / "55-motion.js").read_text("utf-8"); css = (eng / "style.css").read_text("utf-8")
        for x in ("ready: .25, warp: .85, settle: 1.3, zoom: .96, curve: [.7, 0, .2, 1], k: 120, c: 18", "'#eef4ff', '#cfe0ff', '#ffe9cc', '#ffcf9f'", "par: 0,", "par: 1,"): self.assertIn(x, js)
        self.assertIn("rgba(0,0,0,.55)", css)
        for t in re.findall(r"transition:([^;}]*)", css): self.assertIsNone(re.search(r"\b(all|top|left|right|bottom|width|height|inset|margin)\b", t), t)
    def test_solid_rules(self):  # the ship only moves through the sweep
        eng = ROOT / "skills/study-in-action/assets/engine"; solid = (eng / "25-solid.js").read_text("utf-8")
        for x in ("function sweepShip", "function turnShip", "const HULL"): self.assertIn(x, solid)
        self.assertNotIn("QUAL.q", solid[solid.index("function sweepShip"):solid.index("function turnShip")])  # collisions do not depend on quality
    def test_offline_and_small(self):
        h = b.build(copy.deepcopy(SAMPLE), ""); self.assertLess(len(h.encode("utf-8")), 5e6); self.assertNotIn("__EARTH__", h)
        self.assertEqual(h.count("data:image/webp;base64,"), 5)
        self.assertIsNone(re.search(r"<(?:link|script|img)[^>]+(?:href|src)=[\"']?(?:https?:)?//", h))
        self.assertIn("NASA", (ROOT / "skills/study-in-action/assets/vendor/LICENSES.txt").read_text("utf-8"))
if __name__ == "__main__": unittest.main()

#!/usr/bin/env python3
"""Turn a course.json into one self-contained interactive 3D study world (HTML).

  python build_world.py course.json -o world.html      validate, then build
  python build_world.py course.json --check            validate only

Uses only the Python standard library and needs no network: three.js, KaTeX and
the engine are bundled beside this script. Errors stop the build; warnings do not.
"""
import argparse, base64, html, json, mimetypes, re, sys
from pathlib import Path

ASSETS = Path(__file__).resolve().parent.parent / "assets"
THEMES = {"hubble", "rose", "azure"}
WORLDS = {"desert", "ice", "jungle", "lava", "moon", "coral", "toxic", "storm", "crystal", "ocean"}  # surface styles a level can ask for
VISUALS = {  # type -> required list field, and whether entries can carry a "detail"
    "graph": "nodes", "tree": "root", "flow": "nodes", "layers": "layers", "bars": "data",
    "timeline": "events", "molecule": "atoms", "orbit": "bodies", "curve": "fns",
    "surface": "expr", "vectors": "vectors", "array": "cells", "scatter": "points", "parts": "parts",
}
SHAPES = {"box", "sphere", "ellipsoid", "cylinder", "cone", "torus", "capsule", "blob", "tube"}
FINISHES = {None, "metal", "glass", "glow", "organic"}
ACTIVITIES = {"cards": "cards", "match": "pairs", "order": "items", "sort": "items", "worked": "steps", "check": "question"}
QTYPES = {"single", "multi", "truefalse", "numeric", "fill", "order"}
FUNCS = set("sin cos tan asin acos atan sinh cosh tanh exp ln log log2 sqrt abs floor ceil round sign min max pow step".split())
LIST_FIELDS = {"choices", "items", "cards", "pairs", "bins", "steps", "nodes", "edges", "frames", "params", "readouts", "parts", "layers", "data", "events", "atoms", "bonds", "bodies", "fns", "vectors", "cells", "points"}


class Report:
    def __init__(self): self.errors, self.warnings = [], []
    def err(self, at, msg): self.errors.append(f"{at}: {msg}")
    def warn(self, at, msg): self.warnings.append(f"{at}: {msg}")


def is_num(x): return isinstance(x, (int, float)) and not isinstance(x, bool)


def check_expr(r, at, expr, names):
    if is_num(expr): return
    if not isinstance(expr, str) or not expr.strip(): return r.err(at, "expression must be a number or a non-empty string")
    if expr.count("(") != expr.count(")"): r.err(at, f"unbalanced parentheses in '{expr}'")
    if re.search(r"[^\w\s.+\-*/^%(),]", expr): r.err(at, f"unsupported character in '{expr}'")
    if re.search(r"\d\s*[A-Za-z_(]", re.sub(r"[A-Za-z_]\w*|\d*\.?\d+[eE][-+]?\d+", lambda m: "v" if m[0][0].isalpha() or m[0][0] == "_" else "1", expr)) or re.search(r"\)\s*[\w(]", expr):
        r.err(at, f"write multiplication with * in '{expr}' (2*x, not 2x)")
    for m in re.finditer(r"(?<![\w.])([A-Za-z_]\w*)(\s*\()?", expr):
        n = m[1]
        if m[2]:
            if n not in FUNCS: r.err(at, f"unknown function '{n}' in '{expr}'")
        elif n not in names and n not in {"pi", "e"}: r.err(at, f"unknown variable '{n}' in '{expr}' (known: {', '.join(sorted(names)) or 'none'})")


def visual_ids(v):
    t = v.get("type")
    def tree(n): return [n] + [x for c in n.get("children", []) for x in tree(c)] if isinstance(n, dict) else []
    if t == "tree": items = tree(v.get("root"))
    elif t == "orbit": items = [v.get("center") or {}] + v.get("bodies", [])
    elif t == "surface": items = v.get("points", [])
    else: items = v.get(VISUALS.get(t, ""), [])
    ids = set()
    for i, x in enumerate(items if isinstance(items, list) else []):
        if t in ("array", "molecule"): ids.add(str(x.get("id", i) if isinstance(x, dict) else i))
        elif isinstance(x, dict): ids.add(str(x.get("id", x.get("label", x.get("expr", "")))))
    return ids


def check_visual(r, at, v, frames, custom):
    if v is None: return
    if not isinstance(v, dict): return r.err(at, "visual must be an object")
    t = v.get("type")
    if t not in VISUALS:
        if not custom: r.err(at, f"unknown visual type '{t}'. Use one of: {', '.join(sorted(VISUALS))}, or pass --custom")
        return
    field = VISUALS[t]
    if not v.get(field): return r.err(at, f"'{t}' needs a non-empty '{field}'")
    params = v.get("params", [])
    for p in params:
        if not all(is_num(p.get(k)) for k in ("min", "max")) or not p.get("name"): r.err(at, "each param needs name, min and max")
        elif not p["min"] <= p.get("value", p["min"]) <= p["max"]: r.err(at, f"param '{p['name']}' starts outside its range")
    names = {p.get("name") for p in params if p.get("name")}
    for ro in v.get("readouts", []): check_expr(r, f"{at}.readouts", ro.get("expr"), names)
    if t == "curve":
        for f in v["fns"]: check_expr(r, f"{at}.fns", f.get("expr"), names | {"x"})
    if t == "surface": check_expr(r, at, v["expr"], names | {"x", "y", "t"})
    if t in ("curve", "surface"):
        for k in ("x", "y", "z"):
            if k in v and not (isinstance(v[k], list) and len(v[k]) == 2 and v[k][0] < v[k][1]): r.err(at, f"'{k}' must be [min, max]")
    if t == "vectors":
        for q in v["vectors"]:
            for part in (q.get("v"), q.get("from", [0, 0, 0])):
                if not isinstance(part, list) or len(part) != 3: r.err(at, "vectors need three components"); break
                for c in part: check_expr(r, at, c, names)
    if t in ("graph",):
        ids = visual_ids(v)
        for e in v.get("edges", []):
            for end in e[:2]:
                if str(end) not in ids: r.err(at, f"edge points to '{end}', which is not a node id")
    if t == "molecule":
        for b in v.get("bonds", []):
            if max(b[0], b[1]) >= len(v["atoms"]): r.err(at, f"bond {b} points past the last atom")
        if any(len(a.get("pos", [])) != 3 for a in v["atoms"]): r.err(at, "every atom needs pos [x, y, z]")
    if t == "bars" and not all(is_num(d.get("value")) for d in v["data"]): r.err(at, "every bar needs a numeric value")
    if t == "parts":
        for p in v["parts"]:
            if p.get("shape") not in SHAPES: r.err(at, f"unknown shape '{p.get('shape')}'. Use: {', '.join(sorted(SHAPES))}")
            if p.get("finish") not in FINISHES: r.err(at, f"unknown finish '{p.get('finish')}'")
            if p.get("shape") == "tube" and len(p.get("points", [])) < 2: r.err(at, "a tube needs at least two points")
    ids = visual_ids(v)
    for i, f in enumerate(frames or v.get("frames") or []):
        for h in f.get("hi", []):
            if str(h) not in ids: r.err(f"{at}.frames[{i}]", f"highlights '{h}', which is not an id in this visual")
        for k in f.get("set", {}):
            if k not in names: r.err(f"{at}.frames[{i}]", f"sets '{k}', which is not a param")
    entries = v.get(field)
    if t not in ("array", "surface", "tree") and isinstance(entries, list) and len(entries) > 14 and t not in ("scatter", "molecule", "parts"):
        r.warn(at, f"{len(entries)} items is crowded; 4 to 9 read best")


def check_question(r, at, q, nsteps):
    if not isinstance(q, dict) or not q.get("q"): return r.err(at, "question needs text in 'q'")
    t = q.get("type", "single")
    if t not in QTYPES: return r.err(at, f"unknown question type '{t}'. Use: {', '.join(sorted(QTYPES))}")
    if t in ("single", "multi"):
        ch = q.get("choices") or []
        if len(ch) < 2: return r.err(at, "needs at least two choices")
        if len({str(c) for c in ch}) != len(ch): r.err(at, "has duplicate choices")
        a = q.get("answer"); a = a if isinstance(a, list) else [a]
        if not a or any(not isinstance(i, int) or isinstance(i, bool) or not 0 <= i < len(ch) for i in a): r.err(at, "'answer' must be the index (from 0) of a choice, or a list of them for multi")
        elif t == "single" and len(a) != 1: r.err(at, "single choice needs exactly one answer")
        elif t == "single" and len(ch) > 2:
            n = [len(str(c)) for c in ch]; others = [x for i, x in enumerate(n) if i != a[0]]
            if n[a[0]] > 1.6 * max(others) and n[a[0]] > 40: r.warn(at, "the right choice is much longer than the others, which gives it away")
    elif t == "truefalse" and not isinstance(q.get("answer"), bool): r.err(at, "'answer' must be true or false")
    elif t == "numeric" and not is_num(q.get("answer")): r.err(at, "'answer' must be a number")
    elif t == "fill" and not q.get("answer"): r.err(at, "'answer' must be a string or a list of accepted strings")
    elif t == "order" and len(q.get("items") or []) < 3: r.err(at, "order questions need at least three items, in the right order")
    if not q.get("why"): r.err(at, "needs 'why': the explanation is where the learning happens")
    if nsteps is not None:
        if q.get("review") is None: r.warn(at, "has no 'review' step, so a wrong answer cannot send the student back to the right note")
        elif not isinstance(q["review"], int) or not 0 <= q["review"] < nsteps: r.err(at, f"'review' must be a step index from 0 to {nsteps - 1}")


def check_activity(r, at, a):
    t = a.get("type") if isinstance(a, dict) else None
    if t not in ACTIVITIES: return r.err(at, f"unknown activity '{t}'. Use: {', '.join(sorted(ACTIVITIES))}")
    if not a.get(ACTIVITIES[t]): return r.err(at, f"'{t}' needs '{ACTIVITIES[t]}'")
    if t == "check": check_question(r, at, a["question"], None)
    if t == "match" and any(len(p) != 2 for p in a["pairs"]): r.err(at, "every pair needs exactly two texts")
    if t == "sort":
        bins = a.get("bins") or []
        if len(bins) < 2: r.err(at, "sort needs at least two bins")
        for i in a["items"]:
            if i.get("bin") not in bins and not (isinstance(i.get("bin"), int) and 0 <= i["bin"] < len(bins)): r.err(at, f"item '{i.get('text')}' has a bin that does not exist")
    if t == "cards" and any(not c.get("front") or not c.get("back") for c in a["cards"]): r.err(at, "every card needs front and back")


def check_shapes(r, node, at="course"):
    """List fields must be lists, so later checks can trust them."""
    if isinstance(node, dict):
        for k, v in node.items():
            if k in LIST_FIELDS and v is not None and not isinstance(v, list): r.err(f"{at}.{k}", "must be a list")
            check_shapes(r, v, f"{at}.{k}")
    elif isinstance(node, list):
        for i, v in enumerate(node): check_shapes(r, v, f"{at}[{i}]")


def validate(c, custom=False):
    r = Report()
    if not isinstance(c, dict): r.err("course", "must be a JSON object"); return r
    check_shapes(r, c)
    if r.errors: return r
    if not c.get("title"): r.err("course", "needs a title")
    if c.get("theme", "hubble") not in THEMES: r.err("course.theme", f"use one of {', '.join(sorted(THEMES))}")
    levels = c.get("levels")
    if not isinstance(levels, list) or not levels: r.err("course.levels", "needs at least one level"); return r
    if len(levels) > 14: r.warn("course.levels", f"{len(levels)} levels is a long road; consider two worlds")
    seen, kinds, nvis, nact, nsteps = set(), set(), 0, 0, 0
    for i, l in enumerate(levels):
        at = f"levels[{i}]"
        for k in ("id", "title"):
            if not l.get(k): r.err(at, f"needs '{k}'")
        if l.get("world") is not None and l["world"] not in WORLDS: r.err(f"{at}.world", f"use one of {', '.join(sorted(WORLDS))}, or leave it out")
        if l.get("id") in seen: r.err(at, f"id '{l.get('id')}' is used twice")
        seen.add(l.get("id"))
        if not l.get("summary"): r.err(at, "needs 'summary' bullets: they are the student's revision sheet")
        if not l.get("hook"): r.warn(at, "has no 'hook', the guide's opening line")
        steps = l.get("steps") or []
        if not steps: r.err(at, "needs steps")
        for j, s in enumerate(steps):
            sa = f"{at}.steps[{j}]"; nsteps += 1
            if not s.get("title") or not s.get("body"): r.err(sa, "needs title and body")
            if len(re.findall(r"\S+", s.get("body", ""))) > 190: r.warn(sa, "is long; split it or move detail into the visual")
            if s.get("visual"): nvis += 1; kinds.add(s["visual"].get("type"))
            check_visual(r, f"{sa}.visual", s.get("visual"), s.get("frames"), custom)
            if s.get("activity"): nact += 1; check_activity(r, f"{sa}.activity", s["activity"])
            if s.get("figure") and not s["figure"].get("alt"): r.err(f"{sa}.figure", "needs alt text")
        if steps and not steps[0].get("visual"): r.warn(at, "opens without a 3D visual")
        z = l.get("quiz") or {}; qs = z.get("questions") or []
        if len(qs) < 3: r.err(f"{at}.quiz", "needs at least 3 questions")
        if not 0 < z.get("pass", .7) <= 1: r.err(f"{at}.quiz.pass", "must be between 0 and 1")
        for j, q in enumerate(qs): check_question(r, f"{at}.quiz[{j}]", q, len(steps))
        if qs and len({q.get("type", "single") for q in qs}) == 1 and len(qs) > 3: r.warn(f"{at}.quiz", "uses one question type only")
    if nsteps and nvis < nsteps * .5: r.warn("course", f"only {nvis} of {nsteps} steps bring a visual")
    if nsteps and nact < len(levels): r.warn("course", "has fewer activities than levels")
    if len(levels) > 3 and len(kinds) < 3: r.warn("course", "repeats the same one or two visual types")
    return r


def inline_figures(c, base, r):
    for i, l in enumerate(c["levels"]):
        for j, s in enumerate(l["steps"]):
            f = s.get("figure")
            if not f or str(f.get("src", "")).startswith("data:"): continue
            p = (base / f.get("src", "")).resolve(); mime = mimetypes.guess_type(p.name)[0] or ""
            if not p.is_file() or not mime.startswith("image/"): r.err(f"levels[{i}].steps[{j}].figure", f"no image at '{f.get('src')}'"); continue
            if p.stat().st_size > 1_500_000: r.warn(f"levels[{i}].steps[{j}].figure", "image is over 1.5 MB; shrink it")
            f["src"] = f"data:{mime};base64,{base64.b64encode(p.read_bytes()).decode()}"


def build(c, custom_js):
    read = lambda p: (ASSETS / p).read_text(encoding="utf-8")
    safe = lambda js: re.sub(r"</(script)", r"<\\/\1", js, flags=re.I)
    data = json.dumps(c, ensure_ascii=False).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    engine = "\n".join(p.read_text(encoding="utf-8") for p in sorted((ASSETS / "engine").glob("[0-9]*.js")))
    math = "$" in re.sub(r'data:image[^"]*', "", data)
    search = f"An interactive 3D study world for the course {c['title']}. The reader leaves Earth in a spaceship, lands on one world per lesson, explores 3D models and notes, and passes a quiz to refuel and fly to the next world. Also known as a study game, course quest or gamified revision."
    parts = {
        "TITLE": html.escape(c["title"]), "SEARCH": html.escape(search[:590]), "CSS": read("engine/style.css"), "COURSE": data, "THREE": safe(read("vendor/three.iife.min.js")),
        "EARTH": "<script>window.SIA_EARTH=" + json.dumps({f.stem[6:]: "data:image/webp;base64," + base64.b64encode(f.read_bytes()).decode() for f in sorted((ASSETS / "textures").glob("earth_*.webp"))}) + "</script>",
        "KATEX": f"<script>{safe(read('vendor/katex.min.js'))}</script>" if math else "",
        "CUSTOM": f"<script>{safe(custom_js)}</script>" if custom_js else "", "ENGINE": safe(engine),
    }
    return re.sub(r"__(TITLE|SEARCH|CSS|COURSE|THREE|EARTH|KATEX|CUSTOM|ENGINE)__", lambda m: parts[m[1]], read("engine/template.html"))


def main():
    for s in (sys.stdout, sys.stderr): s.reconfigure(encoding="utf-8")
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("course", type=Path); a.add_argument("-o", "--out", type=Path); a.add_argument("--check", action="store_true"); a.add_argument("--custom", type=Path, help="JavaScript file that registers window.SIA_VISUALS builders")
    o = a.parse_args()
    try: c = json.loads(o.course.read_text(encoding="utf-8-sig"))
    except FileNotFoundError: sys.exit(f"No such file: {o.course}")
    except json.JSONDecodeError as e: sys.exit(f"{o.course} is not valid JSON: line {e.lineno}, column {e.colno}: {e.msg}")
    r = validate(c, bool(o.custom))
    if not r.errors: inline_figures(c, o.course.resolve().parent, r)
    for w in r.warnings: print(f"warning  {w}")
    for e in r.errors: print(f"ERROR    {e}")
    if r.errors: sys.exit(f"\n{len(r.errors)} error(s). Fix them and run again.")
    q = sum(len(l["quiz"]["questions"]) for l in c["levels"]); print(f"ok       {len(c['levels'])} levels, {sum(len(l['steps']) for l in c['levels'])} steps, {q} questions")
    if o.check: return
    out = o.out or o.course.with_suffix(".html"); out.parent.mkdir(parents=True, exist_ok=True); out.write_text(build(c, o.custom.read_text(encoding="utf-8") if o.custom else ""), encoding="utf-8", newline="\n")
    print(f"built    {out} ({out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__": main()

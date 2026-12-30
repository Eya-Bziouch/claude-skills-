# course.json

Contents: [Course](#course) · [Level](#level) · [Step](#step) · [Activities](#activities) · [Questions](#questions) · [Text format](#text-format)

## Course

```json
{
  "id": "networks-101",
  "title": "Computer networks",
  "subtitle": "From cable to web page",
  "language": "en",
  "theme": "hubble",
  "hero": { "name": "Nova" },
  "intro": "The guide's first line when the flight starts.",
  "briefing": "Optional opening of the mission briefing.",
  "levels": [],
  "final": { "count": 12, "pass": 0.75, "victory": "What the student can now do." }
}
```

| Field | Notes |
|---|---|
| `id` | Stable, lowercase with hyphens. Progress is saved under it. |
| `title` | Required. Two to five words. |
| `language` | `en`, `fr` and `ar` (right to left) have a full interface. For others, set `ui`. |
| `theme` | Colour of the galaxy: `hubble` (teal and amber, the default), `rose` (crimson and blue) or `azure` (blue and white). |
| `hero` | Name of the astronaut guide. Default: Nova. |
| `briefing` | Replaces the two opening sentences of the mission briefing. The four rules (study, validate, refuel, fly on) are always shown under it, so do not repeat them. |
| `openWorld` | `true` lets the student take levels in any order. Default: each validated lesson fuels the trip to the next. |
| `ui` | Overrides interface texts, e.g. `{"next":"Siguiente"}`. The keys are in `STR.en` in `assets/engine/00-core.js`. |
| `final` | The final trial opens at the galactic core when every lesson is validated. It draws from the quizzes, missed questions first. |

## Level

```json
{
  "id": "osi", "title": "Seven floors", "minutes": 7, "world": "ice",
  "goal": "Say what each OSI layer adds.",
  "hook": "This tower has seven floors, and every message takes the stairs.",
  "steps": [],
  "summary": ["Encapsulation: each layer wraps the one above with its own header."],
  "quiz": { "pass": 0.7, "questions": [] },
  "victory": "Seven floors, no lift. Well climbed!"
}
```

`id`, `title`, `steps`, `summary` and at least 3 questions are required. `world` is optional and sets the look of the planet: `desert`, `ice`, `jungle`, `lava`, `moon`, `coral`, `toxic`, `storm`, `crystal` or `ocean`. Without it, levels take these in turn. Choose one when it suits the lesson, such as `lava` for energy. `color` (hex) is optional too. `defeat` replaces the guide's line after a failed quiz.

## Step

```json
{
  "title": "Wrapping a message",
  "body": "Each layer adds a **header**...",
  "say": "Tap a floor to look inside.",
  "visual": { "type": "layers", "layers": [] },
  "frames": [ { "title": "Transport", "hi": ["l4"], "note": "TCP adds port numbers." } ],
  "activity": { "type": "match", "pairs": [] },
  "figure": { "src": "figures/header.png", "alt": "Fields of a TCP header", "caption": "From lecture 2" }
}
```

- `title` and `body` are required.
- Without `visual`, the previous step's model stays on the pedestal. Set `"visual": null` to clear it.
- `frames` turn the model into a guided sequence with Back, Play and Next. `hi` lists the ids to highlight. In an `array`, `cells` replaces the values. In a visual with params, `set` changes them. Use frames for algorithms, mechanisms and proofs. While frames are shown, the tap-to-discover box is hidden.
- `figure.src` is a local image path relative to `course.json`; the script embeds it. Use it for figures from the course that must be seen exactly.

## Activities

Practice inside a lesson. They give feedback, never a grade, and never block the way.

| Type | Fields |
|---|---|
| `cards` | `cards: [{front, back}]`. Keep both short. |
| `match` | `prompt`, `pairs: [[left, right]]`, `why`. 3 to 5 pairs, right side all different. |
| `order` | `prompt`, `items` in the **right** order (shuffled for the student), `why`. |
| `sort` | `prompt`, `bins: ["A","B"]`, `items: [{text, bin: "A", why}]`. |
| `worked` | `prompt`, `steps: ["..."]`, `why`. Reveals one line at a time. Best for calculations and proofs. |
| `check` | `question: {}`, any question below. Good for a prediction before the explanation. |

## Questions

Every question needs `q` and `why`. In quizzes, also set `review`: the index, from 0, of the step to reread.

| `type` | Fields |
|---|---|
| `single` (default) | `choices`, `answer`: index from 0. Choices are shuffled, so never write "all of the above" or "A and C". |
| `multi` | `choices`, `answer: [0, 2]` |
| `truefalse` | `answer: true` or `false` |
| `numeric` | `answer`: number, optional `tolerance` (default 1%) and `unit`. The student may type `3/4` or `0,75`. |
| `fill` | `answer: ["osmosis", "osmose"]`: every accepted form. Case, accents and punctuation are ignored. Use for one or two words only. |
| `order` | `items` in the right order, 3 or more |

```json
{ "type": "numeric", "q": "A /26 network has how many usable hosts?", "answer": 62, "tolerance": 0,
  "why": "$2^{32-26} - 2 = 62$: the network and broadcast addresses are not usable.", "review": 2 }
```

## Text format

Bodies, notes, choices and labels accept a small Markdown: `**bold**`, `*italic*`, `` `code` ``. Bodies and `why` also take lists, `>` quotes, tables, `####` headings and fenced code. HTML is shown as text.

Maths is LaTeX between `$...$`, or `$$...$$` on its own line. In JSON, double every backslash: `"$\\frac{a}{b}$"`. Write a plain dollar sign as `\\$`.

---
name: study-in-action
description: Turns course files (PDF, slides, Word, notes, images, or a pasted topic) into a playable 3D galaxy. The student leaves Earth in a spaceship, each lesson is a world to land on, with interactive notes and 3D models, and passing its quiz refuels the ship for the next world. Use this skill whenever someone attaches or mentions course material, a module, a chapter, lecture slides or exam revision and wants to study, understand, memorise or review it interactively, or asks for a study game, quest, levels, 3D lesson, interactive summary, résumé or fiche de révision, even if they never say "3D" or "game". Also use it to edit or extend a world made earlier. Do not use it for a plain text summary, a quick factual question, or a printable document.
---

# Study in action

Some students do not learn from a summary, however good. They learn by touching things. This skill turns their course into a galaxy they fly through: they leave Earth in a spaceship with a small astronaut guide, land on worlds (one per lesson), explore 3D models beside short notes, and pass a quiz. Each right answer pumps in fuel, a validated lesson fills the tank, and a full tank reaches the next world. After the last one, a final trial waits at the galactic core.

The world engine is already built and tested. **Your work is teaching**: read the course, decide what matters, and write one `course.json`. A script checks it and builds a single HTML file. Never rewrite the engine or paste the built HTML into the chat, since it is over 2 MB.

## Workflow

### 1. Read everything the student gave you

Read all attached files fully before planning. Look at slide images, figures and tables too, because diagrams often hold the content that exams test. If files are missing or unreadable, say which.

Ask at most one question, and only if the answer changes the result (for example, two unrelated modules attached: one galaxy or two?). Otherwise choose and go.

- **Language:** write in the language of the course. The interface has English, French and Arabic built in. For any other language, set `ui` (see the schema).
- **Fidelity:** teach what the course says, with its notation and its definitions, because that is what the exam uses. You may add an analogy or example of your own. If the course looks wrong or contradicts itself, follow the course and tell the student in your final message.
- **No attachment, only a topic:** build it from your own knowledge and say so.

### 2. Plan the levels

A level is one thing the student can do afterwards: "balance a redox equation", not "Chapter 3". Aim for 4 to 8 levels, ordered so each uses only earlier ones, and 2 to 5 steps per level. Merge thin sections and split dense ones. Cover the whole course: for more than about 12 levels, make two galaxies and say so.

Before you write, list the course's key definitions, formulas, mechanisms and classic traps, then check that each has a home in a step or a question.

### 3. Write `course.json`

Read [references/course-schema.md](references/course-schema.md) for the fields, activities and question types, and [references/visuals.md](references/visuals.md) to choose and write the 3D models. [examples/living-cell.json](examples/living-cell.json) is a complete working course; open it if you want to see the pieces together.

What makes a world teach well:

- **The model carries the idea, and the text points at it.** Choose the visual that behaves like the concept: a cycle for a cycle, sliders for a formula, stacked layers for a protocol stack. A `graph` of words is the fallback, not the default. Vary the types across the course.
- **Short notes.** 40 to 110 words a step: one idea, key term in bold, then something to do. Put detail in the labels of the model, where tapping reveals it.
- **Something to do in most steps.** Tap to discover, move a slider, sort, match, reorder, turn a card, work an example. Ask for a prediction before the explanation when you can.
- **Quizzes test understanding.** 4 to 6 questions, at least two types, mixing recall with application to a new case. Wrong choices should be the mistakes students really make. Keep choices similar in length. Always write `why`, and set `review` to the step (from 0) that teaches the answer.
- **The astronaut is a companion.** `hook`, `say`, `victory`: one or two warm, concrete lines that help with the content. No filler praise.
- **`summary` is the revision sheet.** 2 to 5 bullets per level that would stand alone the night before the exam. They fill the Notes screen, which students can copy or print.

### 4. Build

```bash
python <skill-folder>/scripts/build_world.py course.json -o <course-name>.html
```

Use `python3` where `python` is missing. It needs only the standard library and no network. Fix every `ERROR`, and treat each `warning` as a teaching note: fix it unless you have a reason not to.

### 5. Check your own content

The script checks structure, not truth. Reread each question and confirm that the marked answer is right, that only that answer is right, and that the numbers work out; recompute numeric answers. If you can open a browser, serve the file over `http://localhost`, open the levels you are least sure of, and look at the models: labels readable, nothing overlapping, sliders doing something visible.

### 6. Deliver

Give the student the HTML file. If this session can publish an artifact from a file, publish it (icon `game`) so they get a link that works on their phone too.

Always include a **mission note**, in the student's language, so they know the rules before they open it. The world shows the same briefing at the first start. Adapt this to the course:

> **Your mission**
> You start on Earth with fuel for one trip. Each lesson is a world.
> 1. **Study** the lesson: land, read the short notes, tap the 3D models.
> 2. **Validate** it: pass the quiz (70%). Retry as often as you like.
> 3. **Refuel**: each right answer adds fuel, and a validated lesson fills the tank.
> 4. **Fly** to the next star. After the last one, the final trial waits at the galactic core.

Then tell them, briefly:

- the worlds, in order
- anything in the course you left out, corrected or found unclear
- that progress is saved in that browser, and that the file also works offline

Do not retell the lessons in chat.

## Changing an existing world

Edit `course.json` and build again; keep level `id`s and the course `id`, because saved progress is stored under them. If only the HTML survives, the course is the JSON inside `<script type="application/json" id="course">`: extract it with a script to `course.json`, then edit that.

## Changing how the galaxy looks or moves

The engine already gives every world its dark sky, planets, solid objects and four-stage star jump, so leave them alone for a normal course. If the student asks for a change to the space scenes or the flight, read [references/motion.md](references/motion.md) first: it holds the timings, colours, collision rules and limits to keep.

## When a built-in model is not enough

`parts` can model most physical things from simple shapes. If a concept truly needs its own moving model, write a small builder and pass `--custom file.js`; see the end of [references/visuals.md](references/visuals.md).

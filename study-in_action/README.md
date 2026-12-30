# Study in action

A Claude skill that turns course files into a galaxy you fly through. You start on Earth with a spaceship. Each lesson is a world: land, study the notes and the 3D model, and pass the quiz to fill the tank and fly to the next star.

![The spaceship stopped against an asteroid, with a Mars-like world and an asteroid belt behind it](docs/flight.jpg)

![A lesson on an ice world: a layered 3D model of a cell membrane, with an astronaut and notes beside it](docs/lesson.jpg)

It is made for students who understand by interacting, not by reading one more summary.

## Use it

Attach your course files in Claude and say:

> Use study-in-action to turn this module into a galaxy I can play.

To install it, follow [GUIDE.md](GUIDE.md). To see the sample, download [docs/index.html](docs/index.html) and open it in a browser.

## What you get

- One HTML file per course. It works offline, on a computer or a phone, and saves progress in that browser.
- Levels with short notes, 14 kinds of 3D model, 6 kinds of practice and 6 kinds of question.
- A mission briefing at the start that explains the rules: study, validate, refuel, fly on.
- A Notes screen with the key points of every lesson, to copy or print as a revision sheet.
- A final trial that starts with the questions you missed.
- English, French and Arabic interface. Lessons follow the language of the course.

## How the galaxy is made

| Technique | Where you see it |
|---|---|
| Solid objects | About 200 hull probes swept against the drawn surface of asteroids, worlds and the galactic core |
| Planet maps | Earth uses NASA maps; ten other worlds are painted on the graphics card at start |
| Noise displacement | Five asteroid shapes, the ground and plants, and the energy core inside each fuel crystal |
| Raycast suspension | The ship's landing gear: four rays with springs and dampers, and feet that match the slope |
| GPU particles | Exhaust, thruster puffs, sparks and dust at contact, a dust ring on landing, fuel streaming into the tank |
| PBR materials and normal maps | Riveted hull panels, scratches, heat-stained nozzles, rough rock, smooth water |
| Cloth simulation | The mission flags, and the astronaut's scarf, which moves only when the ship accelerates |
| Instancing | About 1,500 asteroids with near and far detail levels, plants and rocks |
| Planar reflections | The lakes; on the ice world, a frozen mirror |
| Star jump | Four timed stages: pull back, warp with star streaks, spring braking, idle orbit |
| Volumetric clouds | The dust of the Milky Way, and cloud layers you cross while landing, from the same 3D noise |
| Fractal lightning | Flashes inside the clouds of the storm and toxic worlds, on a wrong answer, and on a win |
| Voronoi fracture | The fuel crystal, and chips that break off an asteroid at a hard hit |
| Inverse kinematics | The astronaut's legs, the arm that points, and hands on the controls in flight |

The rules for all of this are in `references/motion.md`.

Quality adapts to the computer, and there is a setting under Star map. Without WebGL the lessons still work, without the 3D world.

## Work on it

```
skills/study-in-action/   the skill: SKILL.md, references, engine, build script, sample course
tests/                    python -m unittest discover tests
package.py                makes dist/study-in-action.zip
docs/                     the built sample
```

MIT licence. Includes [three.js](https://threejs.org) and [KaTeX](https://katex.org), both MIT. Earth maps from NASA; credits in `skills/study-in-action/assets/vendor/LICENSES.txt`.

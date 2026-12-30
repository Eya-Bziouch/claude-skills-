# 3D visuals

A visual is an object with a `type`. It appears on the pedestal beside the notes. The student can turn it, zoom, and tap anything that has a `detail`. Sizes are fitted for you, so use whatever units are natural.

## Choosing

| The idea is... | Use |
|---|---|
| a physical thing with parts (cell, engine, atom, circuit) | `parts` |
| a process or a loop | `flow` (`cycle: true` for a loop) |
| a stack, strata, levels of abstraction | `layers` |
| a formula or function | `curve` with `params` |
| a function of two variables, a field, a wave | `surface` |
| forces, linear algebra, directions | `vectors` |
| a list, matrix, memory, algorithm, sequence | `array` with `frames` |
| a classification or decomposition | `tree` |
| dates, stages in time | `timeline` |
| quantities to compare | `bars` |
| a chemical structure | `molecule` |
| things around a centre | `orbit` |
| groups or clusters in data | `scatter` |
| relations between concepts | `graph` |

Common to all: every item takes `label`, `detail` (shown on tap; write one or two sentences), `color` (hex, optional) and `id` (used by `frames`; defaults to the label). Keep to 4 to 9 labelled items and labels under about 25 characters. `turn` rotates the model by some degrees, `scale` resizes it.

## Reference

```json
{ "type": "graph", "nodes": [{ "id": "a", "label": "Cause", "detail": "...", "size": 1.3 }, { "id": "b", "label": "Effect" }], "edges": [["a", "b"]] }

{ "type": "tree", "root": { "label": "Animals", "detail": "...", "children": [{ "label": "Vertebrates" }, { "label": "Invertebrates" }] } }

{ "type": "flow", "cycle": true, "nodes": [{ "id": "f", "label": "Fetch", "detail": "..." }, { "id": "d", "label": "Decode" }, { "id": "e", "label": "Execute" }] }

{ "type": "layers", "layers": [{ "label": "Top", "detail": "...", "width": 0.6 }, { "label": "Bottom" }] }

{ "type": "bars", "unit": "%", "data": [{ "label": "Nitrogen", "value": 78, "detail": "..." }, { "label": "Oxygen", "value": 21 }] }

{ "type": "timeline", "events": [{ "date": "1789", "label": "Bastille", "detail": "..." }, { "date": "1799", "label": "Consulate" }] }

{ "type": "molecule", "atoms": [{ "el": "C", "pos": [0, 0, 0], "label": "Carbon", "detail": "..." }, { "el": "O", "pos": [1.2, 0, 0] }, { "el": "O", "pos": [-1.2, 0, 0] }], "bonds": [[0, 1, 2], [0, 2, 2]] }

{ "type": "orbit", "center": { "label": "Nucleus", "color": "#d8432f", "size": 0.4 }, "bodies": [{ "label": "Electron", "r": 1.2, "speed": 1, "detail": "..." }] }
```

`layers` are listed top to bottom. `bars` take one unit and values of the same sign. Molecule bonds are `[atom, atom, order]`, with indexes from 0 and positions in ångströms; colours follow the element.

### curve

```json
{ "type": "curve", "x": [0, 10], "y": [-2, 2],
  "fns": [{ "expr": "A*sin(w*x)", "label": "Signal" }, { "expr": "A", "label": "Amplitude" }],
  "params": [{ "name": "A", "label": "Amplitude", "min": 0, "max": 2, "step": 0.1, "value": 1, "unit": "V" }, { "name": "w", "label": "Pulsation", "min": 0.5, "max": 4, "value": 1 }],
  "readouts": [{ "label": "Period", "expr": "2*pi/w", "unit": "s" }] }
```

Params become sliders; readouts recompute live. Choose `y` so the curve stays visible over the whole slider range.

### surface

```json
{ "type": "surface", "expr": "a*(x^2 - y^2)", "x": [-2, 2], "y": [-2, 2], "z": [-4, 4], "axes": ["x", "y", "f"],
  "params": [{ "name": "a", "min": -1, "max": 1, "value": 1 }], "points": [{ "at": [0, 0], "label": "Saddle point", "detail": "..." }] }
```

Use the variable `t` (time) to animate: `sin(3*x - 2*t)`.

### vectors

```json
{ "type": "vectors", "range": 3, "vectors": [{ "label": "u", "v": [2, 0, 0] }, { "label": "v", "v": ["2*cos(a)", "2*sin(a)", 0], "detail": "..." }],
  "params": [{ "name": "a", "label": "Angle (rad)", "min": 0, "max": 3.14, "value": 0.8 }] }
```

`y` points up. `from` moves the tail. Components may be numbers or expressions.

**Expressions** (in every type): `+ - * / ^ %`, parentheses, `pi`, `e`, params, and `sin cos tan asin acos atan sinh cosh tanh exp ln log` (base 10) `log2 sqrt abs floor ceil round sign min max pow step`. Always write the multiplication: `2*x`, not `2x`.

### array

```json
{ "type": "array", "cols": 5, "cells": [5, 2, 9, 1, 7] }
```

With `frames` on the step: `{ "title": "Swap", "hi": [0, 1], "cells": [2, 5, 9, 1, 7], "note": "2 < 5, so they change places." }`. Ids are indexes from 0. Set `cols` for a matrix or grid. Keep cell text to about 4 characters, and `cells` at full length in every frame that changes them.

### scatter

```json
{ "type": "scatter", "axes": ["x1", "x2", "x3"], "points": [{ "p": [1, 2, 0], "group": "A" }], "details": { "A": "What this group has in common." } }
```

### parts

Build an object from primitives. This is the strongest type for biology, physics, engineering and geography, so spend effort here: get proportions and relative positions right.

| `shape` | `size` |
|---|---|
| `box` | `[width, height, depth]` |
| `sphere`, `blob` | `[radius]`, `[radius, bumpiness 0 to 1]` |
| `ellipsoid` | `[rx, ry, rz]` |
| `cylinder` | `[top radius, height, bottom radius]` |
| `cone`, `capsule` | `[radius, height]` |
| `torus` | `[radius, thickness]` |
| `tube` | uses `points: [[x,y,z], ...]` and `radius` |

Each part: `shape`, `size`, `pos`, `rot` (degrees), `color`, `finish` (`metal`, `glass`, `glow`, `organic`), `label`, `detail`, `labelAt` (where the line should end), `copies: [[x,y,z], ...]` for repeats without labels. Use a `glass` shell with things inside for anything that has an interior. `spin: 0.1` turns the model slowly. Up to about 40 parts, 8 or fewer labelled.

```json
{ "type": "parts", "parts": [
  { "shape": "cylinder", "size": [0.8, 2], "finish": "glass", "color": "#9fc4d6", "label": "Cylinder", "detail": "..." },
  { "shape": "cylinder", "size": [0.76, 0.4], "finish": "metal", "color": "#c9d2d8", "pos": [0, -0.3, 0], "label": "Piston", "detail": "..." },
  { "shape": "cylinder", "size": [0.1, 1.4], "finish": "metal", "color": "#8b979d", "pos": [0, -1.2, 0] } ] }
```

## Custom visuals

For a mechanism no type can show, register a builder and pass the file with `--custom`:

```js
window.SIA_VISUALS = {
  pendulum(spec, group, { THREE, mesh, rod, vm, V3 }) {
    const arm = new THREE.Group(); arm.position.y = 1; group.add(arm);
    rod(V3(), V3(0, -2, 0), 0.03, vm('#aeb8bd'), arm);
    const bob = mesh(new THREE.SphereGeometry(0.25, 32, 24), vm('#c8312f'), [0, -2, 0], arm);
    const vars = { L: 2 };
    return {
      items: [{ id: 'bob', label: 'Mass', detail: 'Its weight pulls it back to the middle.', pos: V3(0, -1, 0) }],
      box: [3, 3], vars,
      set: v => Object.assign(vars, v),                                  // sliders
      update: t => { arm.rotation.z = 0.6 * Math.cos(t * Math.sqrt(9.8 / vars.L)); },  // every frame
    };
  },
};
```

Use it as `{ "type": "pendulum", "params": [{ "name": "L", "min": 1, "max": 4, "value": 2 }] }`. `box` is the width and height to fit; without it the size is measured. Helpers: `mesh(geometry, material, pos, parent)`, `rod(a, b, radius, material, parent)`, `arrow(...)` (same), `rbox(w, h, d)`, `vm(color, options)`, `compileExpr(text)`. Item `pos` must be a `V3` in the group's space; add `mesh` to an item to make it glow when tapped. Use only `THREE` and these helpers, and load nothing from outside.

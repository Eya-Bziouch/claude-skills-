# Galaxy motion and rendering rules

Read this before you change how space looks or moves (`assets/engine/`). A normal course needs none of it: the engine already follows these rules, and every built world gets them.

The aim is real space: a near-black blue sky, one hard sun, planets that look photographed, and objects with mass. The older indigo, teal and violet nebula rules no longer apply.

## Sky, stars and light

| Rule | Value | Where |
|---|---|---|
| Empty sky | between `#010208` and `#060C1C`; no teal, green or bright purple | `deep()` in `SKY_GLSL`, `10-world.js` |
| Milky Way | one diagonal band: dense fine stars, dark dust lanes, cold blue-grey with a little warm tan in the core | `bakeMilky`, drawn once into a cube map |
| Themes `hubble`, `rose`, `azure` | a faint tint of the band only, so all three stay dark blue and black | `GALAXY` |
| Far stars | sharp points at infinite distance; the ship can never reach one | `starLayer` in `55-motion.js`, `par: 0` |
| Near layer | dim dust with no star glow, faded out close to the ship | `starLayer`, `par: 1` |
| Star colours | `#eef4ff`, `#cfe0ff`, and a few `#ffe9cc`, `#ffcf9f` | `STAR` |
| Light in space | one sun; ambient and environment light kept low so night sides fall near black; a thin blue rim on the ship | `showSpace`, `rimLit` |
| Light on a world | dark sky with stars and neighbouring planets, a thin glow at the horizon, ground and lesson models well lit | `showGround`, `airOver` |
| Vignette and grain | static; `rgba(0,0,0,.55)` at the corners | `#vig` in `style.css` |

Labels, buttons and the next destination stay the brightest things on screen, with text contrast of at least 4.5:1.

## Planets

Earth uses NASA maps from `assets/textures/` (sources in `assets/vendor/LICENSES.txt`). The other worlds are painted on the GPU from the recipes in `12-planets.js`: 2048x1024, or 1024x512 on low, with no cost in file size. Change `PAINT` for what is seen from orbit and `WORLDS` for the ground, and keep the two in the same colours. City lights show on the night side only. The atmosphere is a thin line at the edge, strongest near the sun and gone on the dark side.

## Solid objects

A hit is a wall. All of it is in `25-solid.js`.

- The hull is about 200 probe spheres (`HULL`). If you change the ship's shape, change the probes too.
- Never move the ship by writing to `ship.pos` in flight. Use `sweepShip(v)` to move and `turnShip(q)` to rotate: both stop at the first surface, at any speed and frame rate.
- Asteroids are tested against the triangles that are drawn. A spatial grid finds the nearby ones.
- Worlds are solid at `wallR(i)`, the top of the atmosphere. The core and its disk are solid too. The landing prompt must appear before that wall.
- On contact the speed is 0 and the recoil is at most 0.5 units. S or stick down reverses at 8 units per second, so the player is never trapped.
- `planJump` bends a star jump around rocks, then moves any rock still in the way. A jump must never end inside an object or be cancelled by one.
- The camera uses `freeView` and moves closer when something is in the way.
- Collisions are the same at every quality level. Reduce steps, counts and resolution instead.

A hard hit gives a full stop, a shake under 250 ms, sparks, dust, 6 to 12 chips, a dull thud, and an astronaut who braces. A second hit within 2 seconds gets a soft version. Bolts and flashes stay at three per second or fewer.

## The star jump

It runs after each validated lesson and from the **Fly to the next world** button. All numbers are in `JUMP`; the code is `stepJump`.

| Stage | Time | What happens |
|---|---|---|
| 1. Anticipation | 0 to 250 ms | Zoom to 0.96, the current world pulses, dust draws in toward the jump line |
| 2. Warp | 250 to 850 ms | The ship moves on `cubic-bezier(0.7, 0, 0.2, 1)`; stars stretch into streaks along the travel direction; the lens widens |
| 3. Braking | 850 to 1300 ms | A spring (stiffness 120, damping 18) brings the camera in, slightly past its rest point, then settles |
| 4. Idle orbit | from 1300 ms | Slow orbit, star twinkle at random intervals, a small tilt that follows the mouse |

The route between the two worlds is an SVG path drawn with `stroke-dashoffset`. Its glowing head stays about 90 ms ahead of the ship. Links between validated worlds stay visible as a constellation.

## Performance and comfort

- Animate only `transform` (or `translate`, `scale`, `rotate`), `opacity`, `stroke-dashoffset`, or WebGL frames. Animating `top`, `left`, `width` or `height` forces layout on every frame.
- With reduced motion on, the jump is skipped: the ship is simply there. Twinkle, drift, streaks, tilt, camera shake and cloud flashes are off. Hits still stop the ship. Keep this for any motion you add, because warp effects make some people ill.
- After a change, step through a jump at 0.25, 0.45, 0.85, 1.1 and 2 s and look at each frame. In a page on localhost, `SIA.startJump(0)`, `SIA.tick(1/60)` and `SIA.render()` do this one frame at a time.
- The built page makes no external request. Limit: 5 MB before course figures; it is about 2.2 MB now.
- To test a collision, place the ship with `SIA.ship`, set its speed, step `SIA.tick(dt)` at 1/60 and 1/20, and check `SIA.clearance(SIA.ship.pos, SIA.ship.q)`: it must never go below 0.

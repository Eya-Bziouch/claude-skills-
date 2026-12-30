// ---------- solid objects: asteroid belts, the hull, and the swept test that makes every hit a wall (rules: references/motion.md) ----------
const SKIN = .03, REACH = 3; // the hull stops this far from a surface; clearance() looks no further than REACH
const ROCKS = { shapes: [], list: [], meshes: [], grid: new Map(), cell: 26, seen: V3(1e9, 0, 0), cache: new Map(), moving: [] };

// ---- shape: five star-shaped rocks, each a radius for every direction: large forms, flat chipped faces, craters, fine grain ----
function rockShape(seed) {
  const r = rng(seed * 7919 + 13), dir = () => { const z = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - z * z); return V3(Math.cos(a) * q, z, Math.sin(a) * q); };
  const chips = [...Array(7 + (r() * 7 | 0))].map(() => [dir(), .62 + r() * .3]), pits = [...Array(5 + (r() * 6 | 0))].map(() => [dir(), .14 + r() ** 2 * .5]), st = V3(.78 + r() * .5, .7 + r() * .35, .8 + r() * .55), s = seed * 11.3;
  return d => {
    let q = 1 / Math.hypot(d.x / st.x, d.y / st.y, d.z / st.z) * (1 + fbm(d.x * 1.3 + s, d.y * 1.3, d.z * 1.3, 3) * .55), dark = 0;
    for (const [n, h] of chips) { const c = n.dot(d); if (c > .2) q = Math.min(q, h / c * (1 + fbm(d.x * 4 + s, d.y * 4, d.z * 4, 2) * .05)); }
    for (const [n, w] of pits) { const t = Math.acos(clamp(n.dot(d), -1, 1)) / w; if (t < 1.35) { const k = t < .9 ? (t * t - .8) * .3 * w : .06 * w * (1 - Math.abs(t - 1.02) / .33); q += k; if (t < .9) dark = Math.max(dark, 1 - t); } }
    q += fbm(d.x * 6 + s, d.y * 6, d.z * 6, 3) * .06; q += (1 - Math.abs(noise(d.x * 11 + s, d.y * 11, d.z * 11))) * .016; return [Math.max(q, .3), dark];
  };
}
function icosphere(detail) { // THREE's icosahedron has no shared vertices, so weld them for smooth normals
  const p = new THREE.IcosahedronGeometry(1, detail).attributes.position, at = new Map(), P = [], idx = new Uint16Array(p.count); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = `${Math.round(x * 5e3)},${Math.round(y * 5e3)},${Math.round(z * 5e3)}`; let j = at.get(k); if (j === undefined) { j = P.length / 3; at.set(k, j); P.push(x, y, z); } idx[i] = j; } return { P, idx };
}
const DIRG = 10, dirCell = (x, y, z) => { const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); let f, u, v; if (a >= b && a >= c) { f = x > 0 ? 0 : 1; u = y / a; v = z / a; } else if (b >= c) { f = y > 0 ? 2 : 3; u = x / b; v = z / b; } else { f = z > 0 ? 4 : 5; u = x / c; v = y / c; } return (f * DIRG + Math.min(DIRG - 1, (u + 1) / 2 * DIRG | 0)) * DIRG + Math.min(DIRG - 1, (v + 1) / 2 * DIRG | 0); };
function rockGeo(shape, detail) {
  const { P, idx } = icosphere(detail), C = [], d = V3(); let R = 0; for (let i = 0; i < P.length; i += 3) { d.set(P[i], P[i + 1], P[i + 2]).normalize(); const [q, dark] = shape(d); P[i] = d.x * q; P[i + 1] = d.y * q; P[i + 2] = d.z * q; R = Math.max(R, q); const k = (.82 + fbm(d.x * 3, d.y * 3 + 9, d.z * 3, 3) * .7) * (1 - dark * .4); C.push(k, k * .985, k * .96); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return { g, P: new Float32Array(P), idx, R };
}
function bucket({ P, idx }) { // triangles sorted by the direction they face from the centre, so a probe only looks at its neighbours
  const B = [...Array(6 * DIRG * DIRG)].map(() => new Set()), W = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.34, .33, .33], [.67, .17, .16], [.17, .67, .16], [.16, .17, .67]];
  for (let t = 0; t < idx.length; t += 3) for (const w of W) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const i = idx[t + k] * 3; x += P[i] * w[k]; y += P[i + 1] * w[k]; z += P[i + 2] * w[k]; } B[dirCell(x, y, z)].add(t); } return B.map(s => Uint16Array.from(s));
}
function buildRocks() {
  for (let k = 0; k < 5; k++) { const f = rockShape(k + 1), near = rockGeo(f, 10); ROCKS.shapes.push({ near, tri: bucket(near), stamp: new Uint32Array(near.idx.length), R: near.R, lod: [near.g, rockGeo(f, 4).g, rockGeo(f, 1).g] }); }
  // belts between the worlds; the lanes and berths the star jump uses start out clear
  const n = 1500, per = Math.ceil(n / N), d = V3(), side = V3(), p = V3(), t = V3(), near = (p, a, b) => { t.subVectors(b, a); const k = clamp(p.clone().sub(a).dot(t) / t.lengthSq(), 0, 1); return t.multiplyScalar(k).add(a).distanceTo(p); };
  for (let leg = 1; leg <= N; leg++) { const a = ROUTE[leg - 1], b = ROUTE[leg]; d.subVectors(b, a).normalize(); side.crossVectors(d, UP).normalize(); let made = 0;
    for (let k = 0; k < per * 6 && made < per; k++) { const g = .4 + rand() ** 6 * 7.2, rb = g * 1.9, w = (rand() < .5 ? -1 : 1) * (12 + rand() ** 1.5 * 150), u = .5 + (rand() + rand() - 1) * .34; p.copy(a).lerp(b, u).addScaledVector(side, w).addScaledVector(UP, (rand() + rand() - 1) * (16 + Math.abs(w) * .16) + Math.sin(w * .03 + leg) * 7);
      if (near(p, a, b) < 10 + rb || ROUTE.some((c, i) => p.distanceTo(c) < (i > N ? 96 : planetR(i - 1) * 2 + 32) + rb)) continue; made++;
      ROCKS.list.push({ id: ROCKS.list.length, s: ROCKS.list.length % 5, p: p.clone(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6.28, rand() * 6.28, rand() * 6.28)), k: V3(g * (.85 + rand() * .3), g * (.75 + rand() * .3), g * (.9 + rand() * .35)), tint: .55 + rand() * .5, warm: rand() }); } }
  for (const r of ROCKS.list) placeRock(r, true);
  const mat = rockMat('#8f8a84'); ROCKS.meshes = ROCKS.shapes.map(s => s.lod.map((g, l) => { const m = new THREE.InstancedMesh(g, mat, l === 0 ? 60 : ROCKS.list.length); m.setColorAt(0, new THREE.Color()); m.count = 0; m.frustumCulled = false; SPACE.add(m); return m; }));
}
const cellKey = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, cellsOf = (r, f) => { const c = ROCKS.cell, e = r.rb + 9; for (let x = Math.floor((r.p.x - e) / c); x <= Math.floor((r.p.x + e) / c); x++) for (let y = Math.floor((r.p.y - e) / c); y <= Math.floor((r.p.y + e) / c); y++) for (let z = Math.floor((r.p.z - e) / c); z <= Math.floor((r.p.z + e) / c); z++) f(cellKey(x, y, z)); };
function placeRock(r, first) { // the drawn matrix and the solid one are the same matrix
  const G = ROCKS.grid; if (!first) cellsOf(r, k => { const a = G.get(k); a?.splice(a.indexOf(r), 1); }); r.m = (r.m || new THREE.Matrix4()).compose(r.p, r.q, r.k); r.inv = (r.inv || new THREE.Matrix4()).copy(r.m).invert(); r.rb = ROCKS.shapes[r.s].R * Math.max(r.k.x, r.k.y, r.k.z); r.kMin = Math.min(r.k.x, r.k.y, r.k.z); ROCKS.cache.delete(r.id); cellsOf(r, k => { G.has(k) ? G.get(k).push(r) : G.set(k, [r]); });
}
const rocksNear = p => { const c = ROCKS.cell; return ROCKS.grid.get(cellKey(Math.floor(p.x / c), Math.floor(p.y / c), Math.floor(p.z / c))) || []; };
const rockCol = new THREE.Color();
function drawRocks(force) { // three detail levels, chosen again whenever the eye has moved a little
  if (!force && ROCKS.seen.distanceToSquared(camera.position) < 9) return; ROCKS.seen.copy(camera.position); const A = [34, 55, 75][QUAL.q], B = [110, 170, 240][QUAL.q], n = ROCKS.meshes.map(() => [0, 0, 0]);
  for (const r of ROCKS.list) { const d = r.p.distanceTo(camera.position) - r.rb * 3, m = ROCKS.meshes[r.s]; let l = d < A ? 0 : d < B ? 1 : 2; if (l === 0 && n[r.s][0] >= 60) l = 1; const i = n[r.s][l]++; m[l].setMatrixAt(i, r.m); m[l].setColorAt(i, rockCol.setRGB(r.tint * (1 + r.warm * .16), r.tint, r.tint * (1 - r.warm * .1))); }
  ROCKS.meshes.forEach((m, s) => m.forEach((o, l) => { o.count = n[s][l]; o.visible = o.count > 0; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; }));
}
function worldVerts(r) { let v = ROCKS.cache.get(r.id); if (v) return v; const P = ROCKS.shapes[r.s].near.P, e = r.m.elements; v = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; v[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; v[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; v[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } if (ROCKS.cache.size > 24) ROCKS.cache.delete(ROCKS.cache.keys().next().value); ROCKS.cache.set(r.id, v); return v; }

// ---- distance from a point to one rock: the ray from its centre says inside or outside, the triangles around it give the distance ----
const cp = [0, 0, 0];
function closestOnTri(p, V, a, b, c) { // Ericson, Real-Time Collision Detection 5.1.5
  const ax = V[a], ay = V[a + 1], az = V[a + 2], abx = V[b] - ax, aby = V[b + 1] - ay, abz = V[b + 2] - az, acx = V[c] - ax, acy = V[c + 1] - ay, acz = V[c + 2] - az, apx = p.x - ax, apy = p.y - ay, apz = p.z - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; let v = 0, w = 0;
  if (!(d1 <= 0 && d2 <= 0)) { const d3 = d1 - (abx * abx + aby * aby + abz * abz), k = abx * acx + aby * acy + abz * acz, d4 = d2 - k, d5 = d1 - k, d6 = d2 - (acx * acx + acy * acy + acz * acz), vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) v = 1; else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3); else if (d6 >= 0 && d5 <= d6) w = 1; else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6); else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + d5 - d6); v = 1 - w; } else { const q = 1 / (va + vb + vc); v = vb * q; w = vc * q; } }
  cp[0] = ax + abx * v + acx * w; cp[1] = ay + aby * v + acy * w; cp[2] = az + abz * v + acz * w; return Math.hypot(p.x - cp[0], p.y - cp[1], p.z - cp[2]);
}
const lp_ = V3(), sN = V3(); let stampId = 0;
function rockHit(P, idx, B, l) { // where the ray from the centre through l leaves the rock, as a fraction of l
  for (const t of B[dirCell(l.x, l.y, l.z)]) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2], hx = l.y * e2z - l.z * e2y, hy = l.z * e2x - l.x * e2z, hz = l.x * e2y - l.y * e2x, det = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(det) < 1e-12) continue; const f = 1 / det, u = -f * (P[a] * hx + P[a + 1] * hy + P[a + 2] * hz); if (u < -1e-3 || u > 1.001) continue; const qx = -(P[a + 1] * e1z - P[a + 2] * e1y), qy = -(P[a + 2] * e1x - P[a] * e1z), qz = -(P[a] * e1y - P[a + 1] * e1x), v = f * (l.x * qx + l.y * qy + l.z * qz); if (v < -1e-3 || u + v > 1.001) continue; const k = f * (e2x * qx + e2y * qy + e2z * qz); if (k > 0) return k; } return 1.2 / Math.max(l.length(), 1e-6);
}
function rockGap(r, p, out) { // signed distance from p to the drawn surface, never more than the true one
  const S = ROCKS.shapes[r.s], { P, idx } = S.near, B = S.tri, V = worldVerts(r), l = lp_.copy(p).applyMatrix4(r.inv), L = l.length(); let best = 1e9, bx = 0, by = 0, bz = 0; stampId++;
  if (L < 1e-4) { out.set(0, 1, 0); return -r.kMin * .5; } const h = L * .17, W = r.kMin < 1.2 ? 2 : 1; // small rocks are smaller than the probes, so look around more of them
  for (let a = -W; a <= W; a++) for (let b = -W; b <= W; b++) for (let c = -W; c <= W; c++) for (const t of B[dirCell(l.x + a * h, l.y + b * h, l.z + c * h)]) { if (S.stamp[t] === stampId) continue; S.stamp[t] = stampId; const d = closestOnTri(p, V, idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3); if (d < best) { best = d; bx = cp[0]; by = cp[1]; bz = cp[2]; } }
  const inside = rockHit(P, idx, B, l) > 1; out.set(p.x - bx, p.y - by, p.z - bz); if (inside) out.negate(); if (out.lengthSq() < 1e-10) out.subVectors(p, r.p); out.normalize(); r.cx = bx; r.cy = by; r.cz = bz;
  return inside ? -best : Math.min(best, Math.max(.15 * W * L * r.kMin, p.distanceTo(r.p) - r.rb)); // outside the window searched, the surface is at least this far
}
// worlds are solid at the top of their air; the core at its ring of light, and its disk is solid too
const wallR = i => i >= N ? planetR(N) * .74 : planetR(i) * 1.035, coreN = V3(), DISK = [.7, 2.6, .9];
function worldGap(i, p, out) { const c = posOf(i); out.subVectors(p, c); let d = out.length() - wallR(i); if (i === N) { coreN.set(0, -Math.sin(1.28), Math.cos(1.28)); const R = planetR(N), h = out.dot(coreN), rx = out.x - coreN.x * h, ry = out.y - coreN.y * h, rz = out.z - coreN.z * h, q = Math.hypot(rx, ry, rz) || 1e-5, m = clamp(q, DISK[0] * R, DISK[1] * R), y = clamp(h, -DISK[2], DISK[2]), ex = q - m, ey = h - y, e = Math.hypot(ex, ey), D = e > 0 ? e : Math.abs(h) - DISK[2]; if (D < d) { e > 1e-6 ? out.set(rx / q * ex, ry / q * ex, rz / q * ex).addScaledVector(coreN, ey) : out.copy(coreN).multiplyScalar(Math.sign(h) || 1); d = D; } } out.normalize(); return d; }

// ---- the hull: about a hundred probe spheres over nose, body, canopy, tank, wings, engine pods and fin ----
const HULL = [], HR = 4.1; {
  const add = (x, y, z, r) => HULL.push({ l: V3(x, y, z), r, w: V3() }), prof = [[3.5, .02], [3.36, .22], [3, .46], [2.4, .7], [1.6, .88], [.6, .97], [-.6, .98], [-1.7, .9], [-2.5, .72], [-3.3, .68]], at = z => { for (let i = 1; i < prof.length; i++) if (z >= prof[i][0]) return lerp(prof[i][1], prof[i - 1][1], (z - prof[i][0]) / (prof[i - 1][0] - prof[i][0])); return .6; };
  add(0, 0, 3.42, .1); add(0, 0, 3.2, .3); for (let z = 2.85; z > -2.9; z -= .42) add(0, 0, z, at(z) * 1.13); for (const [x, y] of [[0, 0], [.38, 0], [-.38, 0], [0, .34], [0, -.34], [.27, .24], [-.27, .24], [.27, -.24], [-.27, -.24]]) add(x, y, -3.06, .28);
  add(0, .72, 1.05, .66); add(0, 1.02, 1.05, .61); add(0, .8, 1.47, .47); add(0, .8, .63, .47); add(0, 1.15, 1.28, .43); add(0, 1.15, .82, .43); for (let z = 0; z > -2; z -= .32) add(0, .98, z, .35);
  for (const s of [-1, 1]) { for (let x = .15; x < 2.2; x += .29) { const a = .9 - x * .86, b = -1.3 - x * .21; for (let k = 0, n = Math.ceil((a - b) / .27); k <= n; k++) add(s * (.8 + x), -.05 + x * .1, -.4 + lerp(a - .06, b + .06, k / n), .13); } for (let z = -.62; z > -2.3; z -= .28) add(s * 2.95, .18, z, .28); for (const [x, y] of [[.12, 0], [-.12, 0], [0, .12], [0, -.12]]) add(s * 2.95 + x, .18 + y, -2.28, .15); }
  for (let y = .62; y < 2.02; y += .22) { const k = (y - .62) / 1.35, a = -1.35 - 1.35 * k, b = -2.7 - .5 * k; for (let j = 0, n = Math.ceil((a - b) / .25); j <= n; j++) add(0, y, lerp(a - .04, b + .04, j / n), .1); }
}
const CT = { n: V3(), at: V3(), rock: null, world: -2 }, gN = V3();
function clearance(pos, q, out = CT) { // the smallest gap between the hull and anything solid; negative means inside
  let best = REACH; out.rock = null; out.world = -2; let ready = false; const prep = () => { if (!ready) { ready = true; for (const h of HULL) h.w.copy(h.l).applyQuaternion(q).add(pos); } }, take = (d, h, rock, world) => { best = d; out.n.copy(gN); out.at.copy(h.w).addScaledVector(gN, -h.r); out.rock = rock; out.world = world; };
  for (let i = -1; i <= N; i++) { const far = i === N ? planetR(N) * 2.7 : wallR(i); if (pos.distanceTo(posOf(i)) - far > HR + REACH) continue; prep(); for (const h of HULL) { const d = worldGap(i, h.w, gN) - h.r; if (d < best) take(d, h, null, i); } }
  for (const r of rocksNear(pos)) { if (pos.distanceTo(r.p) - r.rb > HR + best) continue; prep(); for (const h of HULL) { if (h.w.distanceTo(r.p) - r.rb - h.r > best) continue; const d = rockGap(r, h.w, gN) - h.r; if (d < best) take(d, h, r, -2); } }
  return best;
}
const swD = V3(), swP = V3(), swA = { n: V3(), at: V3() }, tq = new THREE.Quaternion(), tq0 = new THREE.Quaternion(), tp0 = V3();
function sweepShip(v) { // move by v, in steps no longer than the free space around the hull; returns the contact, or null
  const c = ship, L = v.length(); if (L < 1e-7) return null; swD.copy(v).divideScalar(L); let done = 0, D = clearance(c.pos, c.q, swA); while (done < L - 1e-7) { const s = Math.min(L - done, Math.max(.04, D - SKIN)); swP.copy(c.pos).addScaledVector(swD, s); const E = clearance(swP, c.q, CT); if (E < SKIN && E < D - 1e-6) return CT; c.pos.copy(swP); done += s; D = E; } return null;
}
function turnShip(q1) { // turn toward q1; if a wing would sink in, push the ship out instead; returns false when it is wedged
  const c = ship, a = c.q.angleTo(q1); if (a < 1e-6) { c.q.copy(q1); return true; } if (clearance(c.pos, c.q, swA) > a * HR + SKIN) { c.q.copy(q1); return true; } const n = Math.ceil(a * HR / .05); tq0.copy(c.q); for (let i = 1; i <= n; i++) { tq.copy(c.q); tp0.copy(c.pos); c.q.slerpQuaternions(tq0, q1, i / n); let D = clearance(c.pos, c.q, swA), k = 0; while (D < SKIN && k++ < 12) { c.pos.addScaledVector(swA.n, SKIN - D + .012); D = clearance(c.pos, c.q, swA); } if (D < SKIN * .3) { c.q.copy(tq); c.pos.copy(tp0); return false; } } return true;
}
// ---- the camera is solid as well: walk from the ship toward the camera and stop at the first surface ----
function pointGap(p, r) { let d = REACH; for (let i = -1; i <= N; i++) { if (i === N && p.distanceTo(posOf(N)) > planetR(N) * 2.7 + 4) continue; d = Math.min(d, worldGap(i, p, gN) - r); } for (const k of rocksNear(p)) { const f = p.distanceTo(k.p) - k.rb - r; if (f < d) d = Math.min(d, Math.max(f, rockGap(k, p, gN) - r)); } return d; }
const cA = V3(), cD = V3();
function freeView(from, to, r = .55) { cD.subVectors(to, from); const L = cD.length(); cD.divideScalar(L); let t = 0; for (let k = 0; k < 60 && t < L; k++) { const g = pointGap(cA.copy(from).addScaledVector(cD, t), r); if (g < .02) break; t += Math.max(g, .05); } return Math.min(t, L); }
// ---- star-jump lanes ----
const laneGap = (p, skip) => { let g = 1e9; for (let i = -1; i <= N; i++) if (i !== skip) g = Math.min(g, p.distanceTo(posOf(i)) - (i === N ? 72 : planetR(i) + 6)); for (const r of rocksNear(p)) g = Math.min(g, p.distanceTo(r.p) - r.rb - 5); return g; };
function moveRock(r, to) { ROCKS.moving.push({ r, a: r.p.clone(), b: to.clone(), t: 0 }); }
function stepRocks(dt) { if (!ROCKS.moving.length) return; ROCKS.moving = ROCKS.moving.filter(m => { m.t = Math.min(1, m.t + dt / .22); m.r.p.lerpVectors(m.a, m.b, sstep(0, 1, m.t)); placeRock(m.r); return m.t < 1; }); drawRocks(true); }

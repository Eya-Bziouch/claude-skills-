// ---------- cloth, inverse kinematics, the traveller, the spaceship ----------
class Cloth { // Verlet particles with distance constraints
  constructor(w, h, nx, ny, mat, { widen = 0 } = {}) {
    Object.assign(this, { nx, ny, n: nx * ny, w, h }); this.p = new Float32Array(this.n * 3); this.o = new Float32Array(this.n * 3); this.pins = [...Array(nx)].map(() => V3()); this.fresh = true; this.C = [];
    const at = (i, j) => j * nx + i, dx = w / (nx - 1), dy = h / (ny - 1);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const X = dx * (1 + widen * j / (ny - 1)); if (i < nx - 1) this.C.push([at(i, j), at(i + 1, j), X]); if (j < ny - 1) this.C.push([at(i, j), at(i, j + 1), dy]); if (i < nx - 1 && j < ny - 1) this.C.push([at(i, j), at(i + 1, j + 1), Math.hypot(X, dy)], [at(i + 1, j), at(i, j + 1), Math.hypot(X, dy)]); if (j < ny - 2) this.C.push([at(i, j), at(i, j + 2), dy * 2]); }
    const g = new THREE.PlaneGeometry(1, 1, nx - 1, ny - 1); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; scene.add(this.mesh);
  }
  reset() { const { nx, ny, p, o, h } = this; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3, q = this.pins[i]; p[k] = o[k] = q.x; p[k + 1] = o[k + 1] = q.y - h * j / (ny - 1); p[k + 2] = o[k + 2] = q.z; } this.fresh = false; }
  step(dt, wind, balls = [], gv = -9) {
    const { p, o, n, nx } = this; if (this.fresh || Math.hypot(p[0] - this.pins[0].x, p[1] - this.pins[0].y, p[2] - this.pins[0].z) > 3) this.reset();
    const t = U.time.value, g = gv * dt * dt;
    for (let i = nx; i < n; i++) { const k = i * 3, gust = .6 + .8 * noise(p[k] * .5 + t * 1.4, p[k + 1] * .7, p[k + 2] * .5 - t); for (let a = 0; a < 3; a++) { const v = (p[k + a] - o[k + a]) * .972, c = p[k + a]; p[k + a] += v + (a === 1 ? g + wind.y * gust * dt * dt : (a ? wind.z : wind.x) * gust * dt * dt); o[k + a] = c; } }
    for (let it = 0; it < 5; it++) {
      for (let i = 0; i < nx; i++) { const q = this.pins[i], k = i * 3; p[k] = q.x; p[k + 1] = q.y; p[k + 2] = q.z; }
      for (const [a, b, L] of this.C) { const i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], l = Math.hypot(x, y, z) || 1e-5, wa = a < nx ? 0 : 1, wb = b < nx ? 0 : 1, f = (l - L) / l / (wa + wb || 1); p[i] += x * f * wa; p[i + 1] += y * f * wa; p[i + 2] += z * f * wa; p[j] -= x * f * wb; p[j + 1] -= y * f * wb; p[j + 2] -= z * f * wb; }
      for (const b of balls) for (let i = nx; i < n; i++) { const k = i * 3, x = p[k] - b.x, y = p[k + 1] - b.y, z = p[k + 2] - b.z, l = Math.hypot(x, y, z); if (l < b.r) { const f = b.r / (l || 1e-5); p[k] = b.x + x * f; p[k + 1] = b.y + y * f; p[k + 2] = b.z + z * f; } }
    }
  }
  sync() { const g = this.mesh.geometry; g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
}

// analytic two-bone IK: returns the middle joint and clamps the target to reach
const _d = V3(), _pole = V3(), _q1 = new THREE.Quaternion();
function ik2(root, target, l1, l2, pole, mid) {
  _d.subVectors(target, root); let D = _d.length(); const max = (l1 + l2) * .999; if (D > max) { target.copy(root).addScaledVector(_d, max / D); D = max; } D = Math.max(D, Math.abs(l1 - l2) + .001); _d.normalize();
  const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0)); _pole.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); return mid.copy(root).addScaledVector(_d, a).addScaledVector(_pole, h);
}
const limb = (len, r1, r2, mat) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r1, len, 5, 12), mat); m.castShadow = true; scene.add(m); return m; };
const setLimb = (m, a, b) => { m.position.addVectors(a, b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, _d.subVectors(b, a).normalize()); };


const pilot = { root: new THREE.Group(), body: new THREE.Group(), head: new THREE.Group(), mode: 'seat', yaw: 0, mood: 0, moodT: 0, talk: 0, look: V3(), pointAt: null, pointW: 0, hop: null, walkTo: null };
function buildPilot() {
  const K = pilot, add = (parent, g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.rotation.set(rx, ry, rz); e.castShadow = e.receiveShadow = true; parent.add(e); return e; };
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#bff3ff', emissiveIntensity: 2.2 }), visor = new THREE.MeshPhysicalMaterial({ color: '#15110c', metalness: .85, roughness: .08, clearcoat: 1, envMapIntensity: 1.6 }), lamp = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd9a0', emissiveIntensity: 2 });
  add(K.body, new THREE.SphereGeometry(.3, 28, 20).scale(1, 1.08, .86), MAT.suit, 0, .7, 0); add(K.body, new THREE.TorusGeometry(.262, .034, 10, 30), MAT.orange, 0, .54, 0, Math.PI / 2); add(K.body, new THREE.SphereGeometry(.245, 20, 14).scale(1, .75, .9), MAT.suit, 0, .47, 0);
  add(K.body, new THREE.BoxGeometry(.22, .15, .05), MAT.dark, 0, .76, .25, -.12); for (const [x, m] of [[-.06, MAT.orange], [0, lamp], [.06, MAT.gold]]) add(K.body, new THREE.SphereGeometry(.02, 10, 8), m, x, .77, .285);
  add(K.body, rboxGeo(.42, .5, .2), MAT.plate, 0, .74, -.3); for (const s of [-1, 1]) { add(K.body, new THREE.CapsuleGeometry(.07, .28, 6, 14), MAT.orange, s * .13, .74, -.42); add(K.body, new THREE.TorusGeometry(.105, .03, 8, 20), MAT.orange, s * .31, .85, 0, 0, Math.PI / 2, -s * .5); }
  const h = K.head; h.position.y = 1; K.body.add(h); add(h, new THREE.TorusGeometry(.235, .04, 10, 32), MAT.steel, 0, 0, 0, Math.PI / 2); add(h, new THREE.SphereGeometry(.35, 36, 26), MAT.hull, 0, .3, 0); add(h, new THREE.SphereGeometry(.335, 36, 24).scale(.86, .72, .5), visor, 0, .3, .205); add(h, new THREE.TorusGeometry(.262, .028, 10, 40).scale(1.02, .84, 1), MAT.orange, 0, .3, .235);
  for (const s of [-1, 1]) add(h, new THREE.CylinderGeometry(.09, .09, .06, 20), MAT.orange, s * .345, .3, 0, 0, 0, Math.PI / 2); add(h, new THREE.CylinderGeometry(.01, .014, .24, 6), MAT.steel, .345, .5, -.02); add(h, new THREE.SphereGeometry(.03, 10, 8), lamp, .345, .63, -.02);
  K.eyes = [-1, 1].map(s => { const e = add(h, new THREE.SphereGeometry(.036, 12, 10).scale(1, 1.35, .4), eyeMat, s * .1, .3, .374); e.castShadow = false; return e; });
  K.root.add(K.body); scene.add(K.root); const ball = (r, m, sc) => { const f = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10).scale(...sc), m); f.castShadow = true; scene.add(f); return f; };
  K.legs = [-1, 1].map(s => ({ s, a: limb(.17, .088, .085, MAT.suit), b: limb(.17, .085, .085, MAT.suit), f: ball(.12, MAT.rubber, [.9, .62, 1.35]), knee: V3(), foot: V3(), from: V3(), to: V3(), t: 1, hip: V3() }));
  K.arms = [-1, 1].map(s => ({ s, a: limb(.15, .07, .07, MAT.suit), b: limb(.14, .068, .068, MAT.suit), h: ball(.085, MAT.orange, [1, 1, 1]), sh: V3(), el: V3(), hand: V3(), goal: V3() })); K.parts = [...K.legs.flatMap(l => [l.a, l.b, l.f]), ...K.arms.flatMap(a => [a.a, a.b, a.h])];
}
function rboxGeo(w, h, d) { return new THREE.CapsuleGeometry(Math.min(w, d) / 2, .001, 6, 16).scale(w / Math.min(w, d), h / Math.min(w, d), d / Math.min(w, d)); }
// a short scarf: in flight it is simulated inside the ship's frame, where only the ship's own acceleration moves it
const sv0 = V3(), sAcc = V3(), sB = [V3(), V3()];
function stepScarf(dt, seat) {
  const K = pilot, c = ship, f = K.scarf ||= (() => { const s = new Cloth(.2, .46, 3, 8, pbr('#ff5a1f', { map: NM.weave, side: THREE.DoubleSide, roughness: .85, scale: .6 }), { widen: .35 }); s.in = null; return s; })(), fr = seat && UI.mode !== 'lesson'; if (f.in !== fr) { f.in = fr; f.fresh = true; (fr ? c.g : scene).add(f.mesh); }
  sAcc.subVectors(c.vel, sv0).divideScalar(Math.max(dt, .004)); sv0.copy(c.vel); for (let k = 0; k < 3; k++) { f.pins[k].set((k - 1) * .09, .97, -.235); K.body.localToWorld(f.pins[k]); if (fr) c.g.worldToLocal(f.pins[k]); }
  sB[0].set(0, .66, -.08); sB[1].set(0, 1.3, 0); sB[0].r = .37; sB[1].r = .37; for (const b of sB) { K.body.localToWorld(b); if (fr) c.g.worldToLocal(b); }
  if (fr) { sAcc.applyQuaternion(iq.copy(c.q).invert()).multiplyScalar(-.55).clampLength(0, 26); if (JP.on || c.state !== 'space') sAcc.multiplyScalar(.3); f.step(1 / 60, sAcc, sB, c.state === 'space' ? 0 : -6); } else f.step(1 / 60, tmp.copy(wind).multiplyScalar(.45), sB); f.sync();
}
const kQ = new THREE.Quaternion(), kF = V3(), kR = V3(), tmp = V3(), tmp2 = V3(), wind = V3();
function emote(m, d = 1.6) { pilot.mood = m; pilot.moodT = d; } // 1 cheer, -1 dismay
function updatePilot(dt) {
  const K = pilot, t = U.time.value, seat = K.mode === 'seat' && !K.hop; K.moodT = Math.max(0, K.moodT - dt); if (!K.moodT) K.mood = 0; K.talk = Math.max(0, K.talk - dt); let moving = 0; K.legs.forEach(l => { l.a.visible = l.b.visible = l.f.visible = !seat; }); 
  if (K.hop) { K.hop.t += dt / 1.15; const k = Math.min(K.hop.t, 1), e = k * k * (3 - 2 * k), to = K.hop.to(); K.root.position.lerpVectors(K.hop.from, to, e); K.root.position.y += Math.sin(k * Math.PI) * 1.9; if (k >= 1) { K.mode = K.hop.mode; K.hop = null; for (const l of K.legs) l.t = 1, l.foot.set(9e9, 0, 0); } } // a slow, low-gravity jump
  else if (seat) { K.root.position.copy(ship.seat); K.root.quaternion.copy(ship.q); K.yaw = ship.yaw; }
  else {
    if (K.walkTo) { tmp.subVectors(K.walkTo, K.root.position).setY(0); const D = tmp.length(); if (D < .08) K.walkTo = null; else { moving = Math.min(2.8, D * 4 + .5); K.root.position.addScaledVector(tmp, Math.min(moving * dt / D, 1)); K.yaw += angDiff(Math.atan2(tmp.x, tmp.z), K.yaw) * Math.min(1, dt * 9); } }
    if (!K.walkTo) { tmp.subVectors(K.look, K.root.position); K.yaw += angDiff(Math.atan2(tmp.x, tmp.z), K.yaw) * Math.min(1, dt * 5); } K.root.position.y = lerp(K.root.position.y, floorAt(K.root.position.x, K.root.position.z), Math.min(1, dt * 14));
  }
  if (!seat) K.root.quaternion.slerp(kQ.setFromAxisAngle(UP, K.yaw), Math.min(1, dt * 14));
  const cheer = K.mood > 0 && !REDUCED && !seat ? Math.abs(Math.sin(t * 6)) * .2 : 0; K.body.position.y = -.05 + cheer + Math.sin(t * 2.1) * .008 - (K.mood < 0 ? .05 : 0) + (moving ? Math.abs(Math.sin(t * 9)) * .04 : 0); K.body.rotation.x = moving * .05; K.root.updateMatrixWorld(true);
  tmp.copy(K.look); K.body.worldToLocal(tmp).sub(K.head.position); const hy = clamp(Math.atan2(tmp.x, tmp.z), -1.1, 1.1), hx = clamp(-Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -.5, .45);
  K.head.rotation.y += ((K.mood < 0 ? Math.sin(t * 11) * .4 : hy) - K.head.rotation.y) * Math.min(1, dt * 7); K.head.rotation.x += (hx + (K.talk ? Math.sin(t * 10) * .05 : 0) + (K.mood < 0 ? .2 : 0) - K.head.rotation.x) * Math.min(1, dt * 7); const bl = (t % 3.7) < .12 ? .12 : 1; K.eyes.forEach(e => e.scale.y = bl); K.brace = Math.max(0, (K.brace || 0) - dt); stepScarf(dt, seat);
  if (seat) { // both hands stay on the yoke, elbows out; a hit throws the body forward against stiff arms
    const br = sstep(0, .5, K.brace); K.body.rotation.x += (br * .2 + clamp(-(ship.thrust || 0) * .05, -.05, .05) - K.body.rotation.x) * Math.min(1, dt * 14); K.body.rotation.z += (-(ship.turn || 0) * .09 - K.body.rotation.z) * Math.min(1, dt * 6); K.head.rotation.x += br * .22 * Math.min(1, dt * 14); K.root.updateMatrixWorld(true); kR.set(1, 0, 0).applyQuaternion(ship.q); tmp2.set(0, 1, 0).applyQuaternion(ship.q);
    for (const a of K.arms) { a.sh.set(a.s * .3, .82, .06); K.body.localToWorld(a.sh); a.hand.set(a.s * .15, 0, 0); ship.yoke.updateWorldMatrix(true, false); ship.yoke.localToWorld(a.hand); kF.copy(kR).multiplyScalar(a.s).addScaledVector(tmp2, -.35 - br * .5); ik2(a.sh, a.hand, .2, .2, kF, a.el); setLimb(a.a, a.sh, a.el); setLimb(a.b, a.el, a.hand); a.h.position.copy(a.hand); } return; }
  K.body.rotation.z = 0;
  kF.set(0, 0, 1).applyQuaternion(K.root.quaternion); kR.set(1, 0, 0).applyQuaternion(K.root.quaternion); K.root.updateMatrixWorld(true);
  // legs: feet stay planted and step only when the body has moved on; knees come from IK
  K.legs.forEach((l, i) => {
    l.hip.set(l.s * .13, .45, 0); K.body.localToWorld(l.hip);
    if (K.hop) { tmp.set(l.s * .16, .14 + (l.s > 0 ? .06 : 0), l.s * .12); K.root.localToWorld(tmp); l.foot.lerp(tmp, l.foot.x > 1e8 || l.foot.distanceTo(tmp) > 2 ? 1 : Math.min(1, dt * 16)); }
    else { tmp.copy(K.root.position).addScaledVector(kR, l.s * .16); if (K.walkTo) tmp.addScaledVector(kF, moving * .09); tmp.y = floorAt(tmp.x, tmp.z) + .07; if (l.foot.x > 1e8) l.foot.copy(tmp); const other = K.legs[1 - i]; if (l.t >= 1 && other.t >= 1 && l.foot.distanceTo(tmp) > (moving ? .16 : .06)) { l.from.copy(l.foot); l.to.copy(tmp); l.t = 0; } if (l.t < 1) { l.t = Math.min(1, l.t + dt * (moving ? 6 : 5)); l.to.copy(tmp); l.foot.lerpVectors(l.from, l.to, l.t); l.foot.y += Math.sin(l.t * Math.PI) * .15; } }
    ik2(l.hip, l.foot, .225, .225, kF, l.knee); setLimb(l.a, l.hip, l.knee); setLimb(l.b, l.knee, l.foot); l.f.position.copy(l.foot).addScaledVector(kF, .05); l.f.quaternion.copy(K.root.quaternion);
  });
  // arms: the right hand reaches toward whatever is being explained
  K.pointW += ((K.pointAt || K.mood > 0 ? 1 : 0) - K.pointW) * Math.min(1, dt * 6);
  for (const a of K.arms) {
    a.sh.set(a.s * .31, .83, .02); K.body.localToWorld(a.sh); const R = a.s > 0; tmp.set(a.s * .43, .52 + Math.sin(t * 2.1 + a.s) * .015, .14); if (K.talk && !R) tmp.add(tmp2.set(.05 * Math.sin(t * 5), .16 + .08 * Math.sin(t * 6.3), .14)); if (moving) tmp.z += Math.sin(t * 9) * .15 * a.s; K.body.localToWorld(tmp);
    const up = K.mood > 0, w = up ? 1 : R ? K.pointW : 0; if (w > .01) { up ? tmp2.copy(a.sh).addScaledVector(UP, .34).addScaledVector(kR, a.s * .14) : tmp2.subVectors(K.pointAt || K.look, a.sh).normalize().multiplyScalar(.37).add(a.sh); tmp.lerp(tmp2, w); }
    a.hand.lengthSq() === 0 || a.hand.distanceTo(tmp) > 2 ? a.hand.copy(tmp) : a.hand.lerp(tmp, Math.min(1, dt * 13)); ik2(a.sh, a.hand, .2, .19, tmp2.copy(kF).multiplyScalar(-.7).addScaledVector(UP, -1).addScaledVector(kR, a.s * .6), a.el); setLimb(a.a, a.sh, a.el); setLimb(a.b, a.el, a.hand); a.h.position.copy(a.hand);
  }
}

// ---- spaceship: arcade flight in space, raycast-suspension landing gear on the ground ----
const ship = { g: new THREE.Group(), pos: V3(), vel: V3(), q: new THREE.Quaternion(), w: V3(), up: V3(0, 1, 0), fwd: V3(0, 0, 1), seat: V3(), yaw: Math.PI, pitch: 0, roll: 0, speed: 0, thrust: 0, turn: 0, legs: [], state: 'space', acc: 0, comp: 0, gear: 0, from: 0, jets: [] };
const heat = g => { const y = g.attributes.position, c = [], S = ['#2a2624', '#7a5a34', '#5d5f86', '#8b8d92'].map(col), t = new THREE.Color(); g.computeBoundingBox(); const a = g.boundingBox.min.z, L = g.boundingBox.max.z - a; for (let i = 0; i < y.count; i++) { const k = (y.getZ(i) - a) / L * 3, n = Math.min(2, k | 0); t.copy(S[n]).lerp(S[n + 1], k - n); c.push(t.r, t.g, t.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; }; // soot, straw and blue where the metal ran hot
function buildShip() {
  const sm = (k, o) => rimLit(Object.assign(MAT[k].clone(), o), 1), SM = { hull: sm('hull', { side: THREE.DoubleSide, normalMap: NM.hull, normalScale: new THREE.Vector2(.4, .4), roughnessMap: NM.wear, roughness: .62, metalness: .3 }), orange: sm('orange', { roughnessMap: NM.wear, roughness: .7 }), dark: sm('dark', {}), noz: sm('steel', { side: THREE.DoubleSide, vertexColors: true, roughness: .42 }) };
  const g = ship.g, add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, p = g) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.rotation.set(rx, ry, rz); e.castShadow = e.receiveShadow = true; p.add(e); return e; };
  const prof = [[.02, 3.5], [.22, 3.36], [.46, 3], [.7, 2.4], [.88, 1.6], [.97, .6], [.98, -.6], [.9, -1.7], [.72, -2.5], [.6, -2.8]].map(p => new THREE.Vector2(...p)).reverse(), hull = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(46), 48).rotateX(Math.PI / 2).scale(1.12, .86, 1); add(hull, SM.hull);
  for (const [z, r, w] of [[2.72, .62, .13], [-1.55, .945, .2], [-1.95, .87, .1]]) add(new THREE.CylinderGeometry(r, r, w, 48, 1, true).rotateX(Math.PI / 2).scale(1.13, .875, 1), SM.orange, 0, 0, z);
  // glass canopy over the pilot
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe8f0', transparent: true, opacity: .2, roughness: .03, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2 }); const can = add(new THREE.SphereGeometry(.68, 32, 20, 0, 6.2832, 0, 1.75).scale(.92, 1.5, 1.25), glass, 0, .6, 1.05); can.castShadow = false; add(new THREE.TorusGeometry(.66, .05, 10, 44).rotateX(Math.PI / 2).scale(.95, 1, 1.28), SM.dark, 0, .62, 1.05);
  // see-through fuel tank on the spine: its level is the student's progress
  const tk = new THREE.Group(); tk.position.set(0, .98, -.95); g.add(tk); add(new THREE.CapsuleGeometry(.3, 1.5, 8, 26).rotateX(Math.PI / 2), glass, 0, 0, 0, 0, 0, 0, tk).castShadow = false; for (const z of [-.98, -.33, .33, .98]) add(new THREE.TorusGeometry(.315, .035, 8, 30), SM.dark, 0, 0, z, 0, 0, 0, tk); ship.fuelMat = new THREE.MeshStandardMaterial({ color: '#ff8a2a', emissive: '#ff6a10', emissiveIntensity: 1.7, roughness: .3 }); ship.fuelBar = add(new THREE.CylinderGeometry(.22, .22, 1, 22).rotateX(Math.PI / 2).translate(0, 0, .5), ship.fuelMat, 0, 0, -.95, 0, 0, 0, tk); ship.fuelBar.castShadow = false;
  const wing = new THREE.Shape(); wing.moveTo(0, .9); wing.lineTo(2.15, -.95); wing.lineTo(2.15, -1.75); wing.lineTo(0, -1.3); const wg = new THREE.ExtrudeGeometry(wing, { depth: .07, bevelSize: .035, bevelThickness: .03, bevelSegments: 2 }).rotateX(Math.PI / 2); for (const s of [1, -1]) { const w = add(wg.clone().scale(s, 1, 1), SM.hull, s * .8, -.05, -.4); w.rotation.z = s * .1; const nac = new THREE.Group(); nac.position.set(s * 2.95, .18, -1.35); g.add(nac); add(new THREE.CapsuleGeometry(.24, 1.15, 8, 20).rotateX(Math.PI / 2), SM.orange, 0, 0, .1, 0, 0, 0, nac); add(heat(new THREE.CylinderGeometry(.21, .27, .4, 22, 6, true).rotateX(-Math.PI / 2)), SM.noz, 0, 0, -.85, 0, 0, 0, nac); ship.jets.push(V3(s * 2.95, .18, -2.45)); }
  add(heat(new THREE.CylinderGeometry(.5, .68, .6, 32, 8, true).rotateX(-Math.PI / 2)), SM.noz, 0, 0, -3); ship.jets.push(V3(0, 0, -3.35)); const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(-1.35, 1.35); fin.lineTo(-1.85, 1.35); fin.lineTo(-1.35, 0); add(new THREE.ExtrudeGeometry(fin, { depth: .06, bevelSize: .03, bevelThickness: .02, bevelSegments: 2 }).rotateY(-Math.PI / 2), SM.orange, .03, .62, -1.35);
  // the yoke the pilot holds
  const yk = ship.yoke = new THREE.Group(); yk.position.set(0, .9, 1.42); yk.rotation.x = -.5; g.add(yk); add(new THREE.TorusGeometry(.15, .022, 8, 24, 4.4).rotateZ(2.51), SM.dark, 0, 0, 0, 0, 0, 0, yk); add(new THREE.CylinderGeometry(.03, .04, .3, 10), SM.dark, 0, -.17, .06, .3, 0, 0, yk);
  // engine flames
  const fm = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { time: U.time, k: { value: 0 } }, vertexShader: 'varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float time,k;varying vec2 vUv;varying vec3 vN,vV;void main(){float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6);float y=vUv.y;float w=.82+.18*sin(y*38.+time*46.);vec3 c=mix(vec3(1.,.28,.04),vec3(.75,.92,1.),smoothstep(.55,1.,y));gl_FragColor=vec4(c*2.4,f*pow(y,1.5)*w*k);}' });
  ship.flames = ship.jets.map((j, i) => { const L = i === 2 ? 3 : 1.9, r = i === 2 ? .46 : .19, m = new THREE.Mesh(new THREE.CylinderGeometry(r, .02, L, 20, 1, true).translate(0, -L / 2, 0).rotateX(Math.PI / 2), fm()); m.position.copy(j).z += .15; g.add(m); return m; });
  ship.down = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.15, .02, 1.5, 14, 1, true).translate(0, -.75, 0), fm()); m.position.set(x * .75, -.62, z * 1.2); g.add(m); return m; });
  // four landing legs
  for (const [x, z] of [[-1.05, 1.5], [1.05, 1.5], [-1.15, -1.5], [1.15, -1.5]]) { const top = V3(x * .55, -.45, z), leg = add(new THREE.CylinderGeometry(.07, .09, 1, 12), MAT.steel), brace = add(new THREE.CylinderGeometry(.04, .04, 1, 8), SM.dark), foot = add(new THREE.CylinderGeometry(.2, .3, .12, 20), SM.dark); ship.legs.push({ at: V3(x, -.35, z), top, leg, brace, foot, x: 0 }); }
  ship.jetL = new THREE.PointLight('#ff9a50', 0, 18, 1.6); ship.jetL.position.set(0, -.6, -3.8); g.add(ship.jetL); scene.add(g);
}
const LEG = 1.75, o_ = V3(), dn = V3(), n_ = V3(), f_ = V3(), F = V3(), Tq = V3(), arm_ = V3(), vP = V3(), iq = new THREE.Quaternion(), dq = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
function landShip(high = 34) { const c = ship; c.state = 'land'; c.pos.set(PAD.x, BASE + high, PAD.z); c.vel.set(0, -8, 0); c.w.set(.12, 0, -.1); c.q.setFromEuler(eul.set(.05, .95, 0)); c.settled = 0; c.touched = false; c.gear = 1; c.speed = 0; }
function groundStep(dt) { // rigid body on four rays: each leg is a spring and a damper along its ray
  const c = ship; c.up.set(0, 1, 0).applyQuaternion(c.q); dn.copy(c.up).negate(); F.set(0, -7, 0); Tq.set(0, 0, 0); let hits = 0, comp = 0; for (const [y, z] of [[-.7, 2.5], [-.88, 0], [-.66, -2.6]]) { arm_.set(0, y + .5, z).applyQuaternion(c.q); o_.copy(arm_).add(c.pos); const t = rayGround(o_, dn, .62); if (t < 0) continue; f_.copy(c.up).multiplyScalar((.62 - t) * 60); F.add(f_); Tq.add(tmp.crossVectors(arm_, f_)); } // the belly is solid too
  for (const l of c.legs) { arm_.copy(l.at).applyQuaternion(c.q); o_.copy(arm_).add(c.pos); const t = rayGround(o_, dn, LEG); if (t < 0) { l.x += (0 - l.x) * Math.min(1, dt * 6); l.n?.lerp(UP, dt * 4); continue; } hits++; const x = LEG - t; vP.copy(c.w).cross(arm_).add(c.vel); HN(o_.x + dn.x * t, o_.z + dn.z * t, n_); (l.n ||= V3(0, 1, 0)).lerp(n_, Math.min(1, dt * 14)); l.x += (x - l.x) * Math.min(1, dt * 40); comp += x; f_.copy(n_).multiplyScalar(Math.max(0, 9.5 * x - .95 * vP.dot(c.up))); f_.x -= vP.x * 1.2; f_.z -= vP.z * 1.2; F.add(f_); Tq.add(tmp.crossVectors(arm_, f_)); }
  if (hits && !c.touched && c.state === 'land') { c.touched = true; FX.event(o_.set(c.pos.x, BASE + .1, c.pos.z), UP, 1, .95); thud(true); } c.hits = hits; c.comp = hits ? comp / hits : 0; const h = c.pos.y - BASE; c.lift = 0; if (c.state === 'land' && !hits) { const want = -Math.min(13, 1.35 + h * .55); c.lift = clamp((want - c.vel.y) * 5 + 7, 0, 34); F.y += c.lift; } if (c.state === 'launch') { c.launchT += dt; c.lift = 8 + c.launchT * 26; F.y += c.lift; }
  Tq.add(tmp.crossVectors(c.up, UP).multiplyScalar(6)).addScaledVector(c.w, -2.2); c.vel.addScaledVector(F, dt); c.vel.x *= 1 - dt; c.vel.z *= 1 - dt; iq.copy(c.q).invert(); Tq.applyQuaternion(iq); Tq.set(Tq.x / 1.6, Tq.y / 2, Tq.z / 1).applyQuaternion(c.q); c.w.addScaledVector(Tq, dt); c.pos.addScaledVector(c.vel, dt); dq.set(c.w.x * dt / 2, c.w.y * dt / 2, c.w.z * dt / 2, 0).multiply(c.q); c.q.set(c.q.x + dq.x, c.q.y + dq.y, c.q.z + dq.z, c.q.w + dq.w).normalize(); if (c.state === 'land' && hits === 4 && c.vel.length() < .5) c.settled += dt; if (c.settled > .25 && c.state === 'land') c.state = 'rest';
}
const kick = V3(), was_ = V3(), mv_ = V3(), wantQ = new THREE.Quaternion();
function flyStep(dt) {
  if (JP.on) return stepJump(dt);
  const c = ship, dry = nextLevel() >= 0 && FUEL.v < .04, vmax = 52 * (dry ? .4 : 1), old = [c.yaw, c.pitch, c.roll]; c.speed += (c.thrust > 0 ? (c.speed < 0 ? 42 : 30) * c.thrust : c.thrust < 0 ? (c.speed > 0 ? 42 : 14) * c.thrust : -c.speed * (c.speed < 0 ? 2.5 : .5)) * dt; c.speed = clamp(c.speed, -8, vmax);
  c.yaw += c.turn * dt * 1.15; c.pitch += ((c.climb || 0) - c.pitch) * Math.min(1, dt * 1.8); c.roll += (-c.turn * .62 - c.roll) * Math.min(1, dt * 3.4); was_.copy(c.pos);
  if (!turnShip(wantQ.setFromEuler(eul.set(-c.pitch, c.yaw, c.roll)))) [c.yaw, c.pitch, c.roll] = old; // wedged: keep the last pose that fitted
  c.fwd.set(0, 0, 1).applyQuaternion(c.q); c.up.set(0, 1, 0).applyQuaternion(c.q); let hit = sweepShip(mv_.copy(c.fwd).multiplyScalar(c.speed * dt)); if (hit) { const v = Math.abs(c.speed); c.speed = 0; if (v > 4) { kick.copy(hit.n).multiplyScalar(Math.min(2.2, v * .12)); impact(hit, v); } }
  if (kick.lengthSq() > 1e-3) { if (sweepShip(mv_.copy(kick).multiplyScalar(dt))) kick.set(0, 0, 0); kick.multiplyScalar(Math.exp(-dt * 6)); } // a recoil of at most half a unit
  c.gear += (0 - c.gear) * Math.min(1, dt * 3); c.lift = 0; if (nextLevel() >= 0) burnFuel(Math.abs(c.speed) * dt / 215);
  if (UI.near >= 0 && UI.near === nextStop() && Math.abs(c.speed) < 2 && !c.thrust && !c.turn && !REDUCED) { const a = dt * .014, p = posOf(UI.near); mv_.copy(c.pos).sub(p).applyAxisAngle(UP, a).add(p).sub(c.pos); if (!sweepShip(mv_)) c.yaw += a; } // idle orbit
  c.vel.subVectors(c.pos, was_).divideScalar(Math.max(dt, 1e-4));
}
// everything a hit does at once: dust and sparks, chips, a short shake, a thud, and a pilot who braces; a second hit within 2 s is only a soft one
function impact(hit, v) { const t = U.time.value, soft = t - (FX.hitT ?? -9) < 2; FX.hitT = t; FX.event(hit.at, hit.n, 0, soft ? .1 : REDUCED ? .2 : .55); thud(soft); pilot.brace = soft ? .3 : .9; if (soft) return; if (!REDUCED) FX.shake = .22; if (hit.rock) chips(hit, v); }
function updateShip(dt) {
  const c = ship; if (c.state === 'space') { flyStep(dt); c.room = JP.on ? 3 : clearance(c.pos, c.q); } else { c.acc = Math.min(c.acc + dt, .1); while (c.acc >= 1 / 120) { groundStep(1 / 120); c.acc -= 1 / 120; } c.fwd.set(0, 0, 1).applyQuaternion(c.q); c.yaw = Math.atan2(c.fwd.x, c.fwd.z); }
  c.g.position.copy(c.pos); c.g.quaternion.copy(c.q); if (c.state === 'space' && !REDUCED) c.g.position.y += Math.sin(U.time.value * 1.3) * .12 * clamp((c.room ?? 3) - .3, 0, 1); c.g.updateMatrixWorld(true); c.seat.set(0, -.06, 1); c.g.localToWorld(c.seat);
  const th = c.state === 'space' ? clamp(Math.abs(c.speed) / 45, .12, 1) : 0, dn2 = clamp((c.lift || 0) / 16, 0, 1); c.flames.forEach((m, i) => { m.material.uniforms.k.value = th; m.scale.set(1, 1, .35 + th * (i === 2 ? 1.15 : .9)); }); c.down.forEach(m => { m.material.uniforms.k.value = dn2; m.scale.y = .3 + dn2 * 1.5; m.visible = dn2 > .02; }); c.jetL.intensity = th * 40 + dn2 * 60;
  for (const l of c.legs) { const e = c.gear, len = (LEG - l.x) * e, fx = l.at.x + Math.sign(l.at.x) * .28 * e, fy = l.at.y - len + .06 - (1 - e) * .1; l.leg.visible = l.brace.visible = l.foot.visible = e > .04; o_.set(fx, fy + .05, l.at.z); setLocal(l.leg, l.top, o_); setLocal(l.brace, tmp2.set(l.top.x * .5, l.top.y - .1, l.at.z * .45), o_.setY(fy + len * .35)); l.foot.position.set(fx, fy, l.at.z); if (l.n && c.state !== 'space') l.foot.quaternion.setFromUnitVectors(UP, tmp2.copy(l.n).applyQuaternion(iq.copy(c.q).invert())); else l.foot.quaternion.identity(); }
  if (c.yoke) { const e = Math.min(1, dt * 8 || 0); c.yoke.rotation.z += (-(c.turn || 0) * .75 - c.yoke.rotation.z) * e; c.yoke.position.z += (1.42 + (c.thrust || 0) * .035 - c.yoke.position.z) * e; }
  c.fuelBar.scale.z = Math.max(.001, FUEL.shown * 1.9); c.fuelBar.visible = FUEL.shown > .01; c.fuelMat.emissiveIntensity = 1.5 + Math.sin(U.time.value * 5) * .25;
}
const setLocal = (m, a, b) => { const L = a.distanceTo(b); m.position.addVectors(a, b).multiplyScalar(.5); m.scale.y = L; m.quaternion.setFromUnitVectors(UP, _d.subVectors(b, a).normalize()); };

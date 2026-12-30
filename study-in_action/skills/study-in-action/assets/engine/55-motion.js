// ---------- cinematic motion: parallax star layers, the four-stage star jump, route line (rules: references/motion.md) ----------
const JUMP = { ready: .25, warp: .85, settle: 1.3, zoom: .96, curve: [.7, 0, .2, 1], k: 120, c: 18, kick: 8, exit: -130, fov: 3 }; // seconds; k and c are the spring's stiffness and damping
const STAR = ['#eef4ff', '#cfe0ff', '#ffe9cc', '#ffcf9f'];
const JP = { on: false, t: 0, wait: 0, to: -1, z: 0, vz: 0, zoom: 1, gather: 0, pulse: 0, u: 0, v: 0, a: V3(), b: V3(), m: V3(), from: -1, y0: 0, p0: 0, fade: 0 };
function cubicBezier(x1, y1, x2, y2) { const f = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3; return x => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; f(x1, x2, m) < x ? a = m : b = m; } return f(y1, y2, (a + b) / 2); }; }
const warpEase = cubicBezier(...JUMP.curve);
const curveAt = (u, o) => o.copy(JP.a).multiplyScalar((1 - u) ** 2).addScaledVector(JP.m, 2 * u * (1 - u)).addScaledVector(JP.b, u * u);
const curveDir = (u, o) => o.copy(JP.m).sub(JP.a).multiplyScalar(2 * (1 - u)).addScaledVector(tmpP.copy(JP.b).sub(JP.m), 2 * u).normalize();
const berth = n => n === N ? 62 : 27, jq = V3(), jd = V3();
const lane = V3(), laneU = V3(), laneW = V3();
function planJump(n) { // find a curve and a berth that touch nothing; if every one is blocked, take the clearest and move the rocks aside
  const C = posOf(n), a = JP.a; let best = -1e9, mB = V3(), mM = V3(); laneW.copy(C).sub(a).normalize();
  for (let tryB = 0; tryB < 7 && best < 0; tryB++) { const an = tryB * 2.4, sp = tryB * .09; laneU.crossVectors(laneW, UP).normalize(); jd.copy(laneW).addScaledVector(laneU, Math.cos(an) * sp).addScaledVector(UP, Math.sin(an) * sp * .6).normalize(); JP.b.copy(C).addScaledVector(jd, -planetR(n) - berth(n)); JP.b.y += 2;
    for (let k = 0; k < 41 && best < 0; k++) { const ring = Math.ceil(k / 8), g = k * .785 + ring * .3; JP.m.addVectors(a, JP.b).multiplyScalar(.5); if (k) JP.m.addScaledVector(UP, Math.sin(g + 1.57) * ring * 34).addScaledVector(laneU, Math.cos(g + 1.57) * ring * 34); let w = 1e9; for (let i = 1; i <= 90; i++) { curveAt(i / 90, lane); const s = lane.distanceTo(a); if (s < 6) continue; let q = laneGap(lane, n); if (s < 60 && q < 0) for (let e = -1; e <= N; e++) if (e !== n && a.distanceTo(posOf(e)) < planetR(e) + 8 && lane.distanceTo(posOf(e)) >= a.distanceTo(posOf(e))) q = Math.max(q, 0); w = Math.min(w, q, lane.distanceTo(C) - planetR(n) - 12); } if (w > best) { best = w; mB.copy(JP.b); mM.copy(JP.m); } } }
  JP.b.copy(mB); JP.m.copy(mM); const path = [a.clone(), ...Array.from({ length: 160 }, (_, i) => curveAt((i + 1) / 160, lane).clone())], blocks = new Set(); path.forEach((p, i) => { for (const r of rocksNear(p)) if (p.distanceTo(r.p) < r.rb + (i ? 5 : 6)) blocks.add(r); });
  for (const r of blocks) { // slide each blocking rock out until the whole path is clear of it
    const q = r.p.clone(); for (let k = 0; k < 24; k++) { let g = 1e9, at = null; for (const p of path) { const d = p.distanceTo(q); if (d < g) { g = d; at = p; } } if (g >= r.rb + 6.5) break; lane.subVectors(q, at); laneU.copy(laneW).multiplyScalar(lane.dot(laneW)); lane.sub(laneU); if (lane.lengthSq() < 1e-3) lane.crossVectors(laneW, UP); q.addScaledVector(lane.normalize(), r.rb + 7 - g + .5); } moveRock(r, q); }
}
function startJump(n) {
  const c = ship; if (JP.on || UI.mode !== 'space') return; JP.a.copy(c.pos); kick.set(0, 0, 0); planJump(n);
  let near = -1; for (let i = -1; i < N; i++) if (posOf(i).distanceTo(c.pos) < posOf(near).distanceTo(c.pos)) near = i; Object.assign(JP, { on: true, t: 0, wait: 0, to: n, from: near, z: 0, vz: 0, u: 0, v: 0, y0: c.yaw, p0: c.pitch, fade: 1, f0: FUEL.v, len: JP.a.distanceTo(JP.b) }); UI.near = -1; $('#prompt').hidden = true; pulseA.position.copy(posOf(near)); drawHUD(); chime([48, 55], 'sine', .12, .06);
  if (UI.fast) { stepRocks(1); curveAt(1, c.pos); aimAt(1, 1); c.q.setFromEuler(eul.set(-c.pitch, c.yaw, c.roll)); endJump(); }
}
function aimAt(u, k) { curveDir(u, jd); const c = ship, y = Math.atan2(jd.x, jd.z), p = Math.asin(clamp(jd.y, -1, 1)); c.yaw = JP.y0 + angDiff(y, JP.y0) * k; c.pitch = lerp(JP.p0, p, k); c.roll *= .9; }
function endJump() { const c = ship; JP.on = false; JP.u = 1; JP.v = 0; JP.gather = 0; JP.zoom = 1; c.speed = 0; c.vel.set(0, 0, 0); if (nextLevel() >= 0) setFuel(Math.min(FUEL.v, .07)); persist(); drawHUD(); }
function stepJump(dt) {
  const c = ship, was = JP.t, t = JP.t += dt; let v = 0;
  if (t < JUMP.ready) { const k = sstep(0, JUMP.ready, t); JP.zoom = 1 - (1 - JUMP.zoom) * k; JP.gather = k * .6; JP.pulse = k; aimAt(0, k); c.speed = 10 * k; turnShip(wantQ.setFromEuler(eul.set(-c.pitch, c.yaw, c.roll))); JP.a.copy(c.pos); } // 1. anticipation
  else {
    if (was < JUMP.ready) { boom(); sayT = 0; } const w = JUMP.warp - JUMP.ready, x = (t - JUMP.ready) / w, u = warpEase(x); v = (u - JP.u) * JP.len / Math.max(dt, 1e-4); JP.u = u; curveAt(u, c.pos); aimAt(u, 1); JP.pulse = Math.max(0, 1 - x * 1.6); JP.gather = .6 * (1 - sstep(0, .5, x)); JP.zoom = lerp(JUMP.zoom, 1, sstep(0, .35, x)); c.speed = 10 + 80 * clamp(v / 500, 0, 1);
    if (t < JUMP.warp) { JP.z = JUMP.kick * sstep(0, .55, x); JP.vz = 0; } // 2. warp: the camera lags and the lens widens
    else { if (was < JUMP.warp) JP.vz = JUMP.exit; for (let k = 0, h = dt / 6; k < 6; k++) { JP.vz += (-JUMP.k * JP.z - JUMP.c * JP.vz) * h; JP.z += JP.vz * h; } c.speed = lerp(10, 0, sstep(JUMP.warp, JUMP.settle, t)); } // 3. braking: the spring overshoots, then settles
    if (nextLevel() >= 0) FUEL.v = lerp(JP.f0, .07, u);
  }
  JP.v = v; if (t >= JUMP.ready) c.q.setFromEuler(eul.set(-c.pitch, c.yaw, c.roll)); c.fwd.set(0, 0, 1).applyQuaternion(c.q); c.up.set(0, 1, 0).applyQuaternion(c.q); c.vel.copy(c.fwd).multiplyScalar(v); c.gear += (0 - c.gear) * Math.min(1, dt * 6); if (t >= JUMP.settle) endJump(); // 4. idle orbit: see flyStep and updateCamera
}

// ---- star layers: each star is a white-hot core inside a coloured glow, and stretches into a streak with speed ----
const LAYERS = [];
function starLayer({ n, box, par, size, far }) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.instanceCount = n; const r = rng(SEED + n), a = new Float32Array(n * 3), b = new Float32Array(n * 4), c = new Float32Array(n * 3), t = new THREE.Color();
  const bn = V3(.46, .8, .385).normalize(), u = V3(); for (let i = 0; i < n; i++) { if (far) { do { u.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); } while (u.lengthSq() > 1 || u.lengthSq() < .01 || r() > .3 + .7 * Math.exp(-((u.dot(bn) / u.length() / .26) ** 2))); u.normalize(); a.set([u.x, u.y, u.z], i * 3); } else a.set([r(), r(), r()], i * 3); const m = r() ** (far ? 34 : 7), k = r() ** 3; b.set([size[0] + m * (size[1] - size[0]), far ? .17 + k * .8 + m * 1.4 : .35 + m * .9, r(), 5 + r() * 11], i * 4); const q = r(); t.set(STAR[q < .5 ? 0 : q < .86 ? 1 : q < .95 ? 2 : 3]); c.set([t.r, t.g, t.b], i * 3); }
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, defines: { FAR: far ? 1 : 0 }, uniforms: { time: U.time, res: sky.material.uniforms.res, box: { value: box }, par: { value: par }, dir: { value: V3(0, 0, 1) }, hull: { value: ship.pos }, stretch: { value: 0 }, gather: { value: 0 }, calm: { value: REDUCED ? 1 : 0 } },
    vertexShader: `attribute vec3 aB,aC;attribute vec4 aS;uniform vec3 dir,hull;uniform vec2 res;uniform float box,par,stretch,gather,time,calm;varying vec2 vP;varying float vL,vR,vK;varying vec3 vC;float h(float x){return fract(sin(x)*43758.5453);}
      void main(){vec3 q=FAR==1?aB*400.:mod(aB*box-cameraPosition*par,box)-box*.5;float al=dot(q,dir);q=dir*al+(q-dir*al)*(1.-gather);float D=length(q);vec3 a=mat3(viewMatrix)*q,e=mat3(viewMatrix)*dir*stretch*.5,b=a+e;a-=e;
        gl_Position=vec4(2.,2.,2.,1.);if(a.z>-.4&&b.z>-.4)return;if(a.z>-.4)a=mix(b,a,(b.z+.4)/(b.z-a.z));if(b.z>-.4)b=mix(a,b,(a.z+.4)/(a.z-b.z));
        vec4 ca=projectionMatrix*vec4(a,1.),cb=projectionMatrix*vec4(b,1.);vec2 sa=ca.xy/ca.w*res*.5,sb=cb.xy/cb.w*res*.5,x=sb-sa;float L=length(x);x=L>.01?x/L:vec2(1.,0.);
        float R=aS.x*res.y/760.;if(FAR==0)R=clamp(R*20./D,.9,R*1.3);float k=position.y;vec2 p=mix(sa,sb,k)+x*(k*2.-1.)*R+vec2(-x.y,x.x)*position.x*R;
        float cy=time/aS.w+aS.z,on=step(.45,h(floor(cy)+aS.z*91.)),f=fract(cy);float tw=1.-(1.-calm)*on*.6*exp(-pow((f-.5)*aS.w*1.6,2.));
        vP=vec2(k*(L+2.*R)-R,position.x*R);vL=L;vR=R;vC=aC;vK=aS.y*tw*(FAR==1?1.:.3*smoothstep(6.,18.,length(q+cameraPosition-hull))*smoothstep(box*.5,box*.36,D)*smoothstep(box*.02,box*.06,D))/(1.+L/(R*22.));gl_Position=vec4(p/(res*.5),FAR==1?.99999:mix(ca.z/ca.w,cb.z/cb.w,k),1.);}`,
    fragmentShader: `varying vec2 vP;varying float vL,vR,vK;varying vec3 vC;void main(){float d=length(vec2(vP.x-clamp(vP.x,0.,vL),vP.y))/vR;if(d>1.)discard;float g=1.-d;gl_FragColor=vec4((FAR==1?mix(vC,vec3(1.),.5)*exp(-d*d*7.)*1.3*g+vC*g*g*g*.12:vec3(.55,.58,.62)*g)*vK,1.);
      #include <colorspace_fragment>
    }` }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 11; SPACE.add(o); LAYERS.push({ o, u: m.uniforms, far }); }
let pulseA, pulseB;
function glowSprite() { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tone: { value: col(STAR[1]) }, k: { value: 0 }, r: { value: 20 } }, vertexShader: 'uniform float r;varying vec2 vP;void main(){vP=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*r;gl_Position=projectionMatrix*m;}', fragmentShader: `uniform vec3 tone;uniform float k;varying vec2 vP;void main(){float d=length(vP),g=max(1.-d,0.);gl_FragColor=vec4((tone*g*g*.9+vec3(1.)*exp(-pow((d-.4)*9.,2.))*.35)*g*k,1.);
  #include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 11; SPACE.add(m); return m; }
function buildMotion() { starLayer({ n: 12000, box: 1000, par: 0, size: [1.15, 4.6], far: true }); starLayer({ n: 340, box: 110, par: 1, size: [1, 1.8] }); pulseA = glowSprite(); pulseB = glowSprite(); }
function updateMotion(dt) { // the sky and its stars are out of reach (no parallax); dust moves at 1.0x
  if (JP.wait > 0 && UI.mode === 'space' && !sheet.open && (JP.wait -= dt) <= 0) startJump(nextStop());
  const v = REDUCED ? 0 : JP.on ? JP.v : UI.mode === 'space' ? ship.speed : 0; for (const { u, far } of LAYERS) { u.dir.value.copy(ship.fwd); u.gather.value = far ? 0 : JP.gather; u.stretch.value = far ? Math.min(230, .19 * v * clamp(v / 400, 0, 1)) : Math.min(48, .055 * v); }
  if (!JP.on) JP.pulse = Math.max(0, JP.pulse - dt * 2); const n = nextStop(), R = planetR(JP.from); pulseA.material.uniforms.r.value = R * (2.35 + JP.pulse * .7); pulseA.material.uniforms.k.value = JP.pulse * 1.5; pulseB.position.copy(posOf(n)); pulseB.material.uniforms.r.value = planetR(n) * 2.3; pulseB.material.uniforms.k.value = n === N ? 0 : .17 + (REDUCED ? 0 : Math.sin(U.time.value * .9) * .05);
  JP.fade = JP.on ? 1 : Math.max(0, JP.fade - dt * 1.4); drawRoute();
}
// ---- the constellation: faint links between validated worlds, and a bright line drawn ahead of the ship during a jump ----
const rt = { all: $('#rall'), run: [...document.querySelectorAll('.rrun')], head: $('#rhead'), live: false };
const toPx = p => { jq.copy(p).applyMatrix4(camera.matrixWorldInverse); if (jq.z > -1) return null; jq.applyMatrix4(camera.projectionMatrix); return [(jq.x + 1) / 2 * innerWidth, (1 - jq.y) / 2 * innerHeight]; };
function drawRoute() {
  const on = UI.mode === 'space'; if (!on) { if (rt.live) { rt.all.setAttribute('d', ''); rt.run.forEach(e => e.style.opacity = 0); rt.head.style.opacity = 0; rt.live = false; } return; } rt.live = true; const p = V3();
  let d = ''; for (let i = 0; i < N; i++) if (isDone(i)) { let pen = false; const l = posOf(i).distanceTo(posOf(i - 1)), e0 = planetR(i - 1) * 1.15 / l, e1 = 1 - planetR(i) * 1.15 / l; for (let k = 0; k <= 12; k++) { const q = toPx(p.lerpVectors(posOf(i - 1), posOf(i), lerp(e0, e1, k / 12))); if (q) d += `${pen ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`; pen = !!q; } } rt.all.setAttribute('d', d);
  rt.run.forEach((e, i) => e.style.opacity = JP.fade * [.28, .95][i]); rt.head.style.opacity = JP.on ? JP.fade : 0; if (!JP.fade || UI.fast) return;
  const M = 40, lead = JP.t < JUMP.ready ? sstep(0, JUMP.ready, JP.t) * .12 : Math.min(1, .12 + .88 * warpEase(Math.min(1, (JP.t - JUMP.ready + .09) / (JUMP.warp - JUMP.ready)))); let s = '', L = 0, at = 0, prev = null, tip = null; // the head leads the ship by 90 ms
  for (let k = 0; k <= M; k++) { const u = k / M, q = toPx(u < .9 ? curveAt(u / .9, p) : p.lerpVectors(JP.b, posOf(JP.to), (u - .9) * 10)); if (!q) continue; if (prev) L += Math.hypot(q[0] - prev[0], q[1] - prev[1]); s += `${prev ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`; prev = q; if (u <= lead) { at = L; tip = q; } }
  for (const e of rt.run) { e.setAttribute('d', s); e.style.strokeDasharray = `${L} ${L}`; e.style.strokeDashoffset = L - at; } tip ? rt.head.setAttribute('transform', `translate(${tip[0].toFixed(1)} ${tip[1].toFixed(1)})`) : rt.head.style.opacity = 0;
}
// a small tilt that follows the mouse
const tilt = { x: 0, y: 0, tx: 0, ty: 0 }; if (!REDUCED) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tilt.tx = e.clientX / innerWidth * 2 - 1; tilt.ty = e.clientY / innerHeight * 2 - 1; } });

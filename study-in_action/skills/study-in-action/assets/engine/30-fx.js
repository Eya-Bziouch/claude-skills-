// ---------- GPU particles, fractal lightning, Voronoi fracture, the study site ----------
const FX = { points: null, focus: V3(0, 5, 0), burst: 0, flow: 0, jet: V3(), sink: V3(), bolts: [], shards: [], flash: 0, tone: col('#ffd27a'), shake: 0, evT: 0, ev: new THREE.Vector4(), en: new THREE.Vector4(), pu: new THREE.Vector4(), pn: V3() };
FX.event = (p, n, kind, amt) => { FX.ev.set(p.x, p.y, p.z, amt); FX.en.set(n.x, n.y, n.z, kind); FX.evT = 2.2; }; // kind 0: rock dust and sparks, 1: a dust ring on the ground
function buildParticles(n) {
  if (FX.points) { scene.remove(FX.points); FX.points.geometry.dispose(); FX.rt.forEach(r => r.dispose()); }
  const type = renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType, mk = () => new THREE.WebGLRenderTarget(n, n, { type, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); FX.rt = [mk(), mk()];
  // simulation runs in a fragment shader: position in rgb, life in alpha
  FX.sim = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { prev: { value: null }, time: U.time, dt: { value: 0 }, focus: { value: FX.focus }, eye: { value: V3() }, burst: { value: 0 }, init: { value: 1 }, flow: { value: 0 }, jet: { value: V3() }, sink: { value: V3() }, ev: { value: FX.ev }, en: { value: FX.en }, pu: { value: FX.pu }, pn: { value: FX.pn } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv;uniform sampler2D prev;uniform float time,dt,burst,init,flow;uniform vec3 focus,eye,jet,sink,pn;uniform vec4 ev,en,pu;
      vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)*17.13);q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
      vec3 pot(vec3 p){return vec3(sin(p.y*1.3+time*.3)+sin(p.z*2.1),sin(p.z*1.1-time*.2)+sin(p.x*1.9),sin(p.x*1.4+time*.25)+sin(p.y*2.3));}
      vec3 curl(vec3 p){const float e=.1;vec3 dx=pot(p+vec3(e,0,0))-pot(p-vec3(e,0,0)),dy=pot(p+vec3(0,e,0))-pot(p-vec3(0,e,0)),dz=pot(p+vec3(0,0,e))-pot(p-vec3(0,0,e));return vec3(dy.z-dz.y,dz.x-dx.z,dx.y-dy.x)/(2.*e);}
      void main(){vec4 s=texture2D(prev,vUv);vec3 r=h3(vUv*913.+floor(time*7.)*.37+.1),id=h3(vUv*517.);
        // rows below .3 also serve events: life 1 to 2 is dust and sparks from a hit or a landing, 3 to 4 a thruster puff
        if(vUv.y<.3&&init<.5){vec3 rd=normalize(id*2.-1.+.001);bool ring=en.w>.5;if(ev.w>0.&&r.x<ev.w){s=vec4(ev.xyz+rd*(ring?vec3(1.3,.06,1.3):vec3(.22)),2.-r.y*.2);}else if(s.a<=1.&&pu.w>0.&&r.z<pu.w){s=vec4(pu.xyz+rd*.09,4.-r.y*.2);}
          if(s.a>1.){bool pf=s.a>3.;s.a-=dt*(pf?2.6:.6+id.y*.5);if(s.a<=(pf?3.:1.))s.a=0.;else{float age=pf?4.-s.a:2.-s.a,sp=step(.86,fract(vUv.x*91.7+vUv.y*37.3));vec3 w=pf?pn*(5.+id.x*5.)+rd*1.3:ring?normalize(vec3(rd.x,.001,rd.z))*(4.+id.x*9.)*exp(-age*2.4)+vec3(0.,.25+id.z*1.1,0.)*exp(-age*1.4):normalize(en.xyz*.8+rd)*mix(1.+id.x*3.,7.+id.x*13.,sp)*exp(-age*mix(1.7,1.1,sp));s.xyz+=w*dt;gl_FragColor=s;return;}}}
        bool beam=id.x<.86;float fly=step(.01,dot(jet,jet));s.a-=dt*(beam?mix(.16+.16*id.y,1.1+id.y*1.6,fly):.09);
        if(s.a<=0.||init>.5){if(beam&&fly>.5){s.xyz=focus+(r-.5)*vec3(.7);}else if(beam){float a=r.x*6.283,q=.5+r.y*1.6;s.xyz=focus+vec3(cos(a)*q,-2.4+r.z*2.,sin(a)*q);}else s.xyz=eye+(r-.5)*vec3(44.,14.,44.)+vec3(0.,3.,0.);s.a=init>.5?r.y:1.;}
        vec3 v;if(beam&&fly>.5){v=jet*(.45+id.z*.75)+(id-.5)*length(jet)*.2+curl(s.xyz*.5)*.8;s.xyz+=v*dt;gl_FragColor=s;return;}v=curl(s.xyz*(beam?.42:.16))*(beam?.55:.35);
        if(beam){vec3 d=s.xyz-focus;v+=vec3(-d.z,0.,d.x)*.75+vec3(0.,2.1+id.z*4.,0.)-vec3(d.x,0.,d.z)*.3;v+=normalize(d+.001)*burst*(9.+id.y*16.);vec3 k=sink-s.xyz;float kl=length(k);v=mix(v,normalize(k)*(5.+id.y*9.)+vec3(-k.z,2.,k.x)*.25,flow*step(.6,kl));}
        s.xyz+=v*dt;gl_FragColor=s;}` });
  const g = new THREE.BufferGeometry(), uv = new Float32Array(n * n * 3); for (let i = 0; i < n * n; i++) { uv[i * 3] = (i % n + .5) / n; uv[i * 3 + 1] = ((i / n | 0) + .5) / n; } g.setAttribute('position', new THREE.BufferAttribute(uv, 3));
  FX.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { pos: { value: null }, tone: { value: FX.tone }, px: { value: 1 } },
    vertexShader: 'uniform sampler2D pos;uniform float px;varying float vL,vB,vE;void main(){vec4 s=texture2D(pos,position.xy);vL=s.a;vE=0.;vB=fract(position.x*91.7+position.y*37.3);if(s.a>3.){vL=s.a-3.;vE=1.;}else if(s.a>1.){vL=s.a-1.;vE=vB>.86?3.:2.;}vec4 m=viewMatrix*vec4(s.xyz,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(px*(vE>2.5?.032:vE>1.5?.13+vB*.16:vE>.5?.07:.02+.045*vB*vB)/-m.z,1.,px*(vE>.5?.05:.012));}',
    fragmentShader: `uniform vec3 tone;varying float vL,vB,vE;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d)*smoothstep(0.,.2,vL)*smoothstep(1.,.8,vL);gl_FragColor=vec4(mix(tone,vec3(1.,.93,.75),vB*.35)*1.15,a*.7);if(vE>.5){float q=smoothstep(.5,0.,d)*smoothstep(0.,.5,vL);gl_FragColor=vE>2.5?vec4(mix(vec3(1.,.3,.06),vec3(1.,.85,.6),vL)*1.7,q*.9):vE>1.5?vec4(vec3(.27,.235,.2),q*.24):vec4(vec3(.6,.78,1.),q*.13);}
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*gl_FragColor.a,vE>1.5&&vE<2.5?gl_FragColor.a:0.);
    }` })); FX.points.frustumCulled = false; FX.points.renderOrder = 5; scene.add(FX.points); FX.first = 1;
}
function stepParticles(dt) { const u = FX.sim.uniforms; u.prev.value = FX.rt[0].texture; u.dt.value = dt; u.eye.value.copy(camera.position); u.burst.value = FX.burst; u.flow.value = FX.flow; u.jet.value.copy(FX.jet); u.sink.value.copy(FX.sink); u.init.value = FX.first; runQuad(FX.sim, FX.rt[1]); FX.ev.w = 0; FX.rt.reverse(); FX.points.material.uniforms.pos.value = FX.rt[0].texture; FX.first = 0; FX.burst = Math.max(0, FX.burst - dt * 2.2); }

// fractal lightning: recursive midpoint displacement with branching
function boltSegments(a, b, rough, depth, w, out) {
  if (!depth) { out.push([a, b, w]); return; } const L = a.distanceTo(b), m = a.clone().lerp(b, .5 + (Math.random() - .5) * .2); m.x += (Math.random() - .5) * L * rough; m.y += (Math.random() - .5) * L * rough * .4; m.z += (Math.random() - .5) * L * rough;
  boltSegments(a, m, rough, depth - 1, w, out); boltSegments(m, b, rough, depth - 1, w, out);
  if (depth > 2 && Math.random() < .42) { const e = m.clone().sub(a).multiplyScalar(.75).add(m); e.x += (Math.random() - .5) * L * .55; e.z += (Math.random() - .5) * L * .55; boltSegments(m, e, rough * 1.1, depth - 2, w * .45, out); }
}
const boltMat = new THREE.MeshBasicMaterial({ color: '#e8f6ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
function strike(target, { h = 80, w = .16, life = .7, quiet = false, from: f0 = null, depth = 7 } = {}) {
  const now = performance.now(); if (!HAS3D || now - (FX.struck ?? -1e4) < 350 || REDUCED && quiet) return 0; FX.struck = now; const from = f0 || target.clone().add(V3((Math.random() - .5) * 22, h, (Math.random() - .5) * 22)), segs = []; boltSegments(from, target.clone(), .26, depth, w, segs); const P = [], s = V3(), u = V3();
  for (const [a, b, r] of segs) { _d.subVectors(b, a); for (const ax of [V3(1, 0, .01), V3(.01, 0, 1)]) { s.crossVectors(_d, ax).normalize().multiplyScalar(r); u.copy(s); P.push(a.x - s.x, a.y - s.y, a.z - s.z, a.x + s.x, a.y + s.y, a.z + s.z, b.x + s.x, b.y + s.y, b.z + s.z, a.x - s.x, a.y - s.y, a.z - s.z, b.x + s.x, b.y + s.y, b.z + s.z, b.x - s.x, b.y - s.y, b.z - s.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const m = new THREE.Mesh(g, boltMat.clone()); m.frustumCulled = false; scene.add(m); FX.bolts.push({ m, t: 0, life }); if (!f0) { FX.light.position.copy(target).add(V3(0, 3, 0)); FX.flash = REDUCED ? .25 : 1; } if (!quiet) boom(); return segs.length;
}

// Voronoi fracture of a convex solid: each cell is the solid clipped by the bisector planes to every other seed
function crystalFaces(s = 1) {
  const ring = (r, y, o = 0) => [...Array(6)].map((_, i) => V3(Math.cos(i * Math.PI / 3 + o) * r * s, y * s, Math.sin(i * Math.PI / 3 + o) * r * s)), A = ring(.8, -1.25), B = ring(1.05, .55), top = V3(0, 2.15 * s, 0), bot = V3(0, -2 * s, 0), f = [];
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; f.push([B[i], B[j], A[j], A[i]], [top.clone(), B[j], B[i]], [A[i], A[j], bot.clone()]); } return f.map(v => ({ v: v.map(p => p.clone()), cut: false }));
}
function clipConvex(faces, n, d) { // keep n·p <= d
  const out = [], rim = [];
  for (const f of faces) { const r = [], L = f.v.length; for (let i = 0; i < L; i++) { const a = f.v[i], b = f.v[(i + 1) % L], da = n.dot(a) - d, db = n.dot(b) - d; if (da <= 0) r.push(a); if (da < 0 !== db < 0 && Math.abs(da - db) > 1e-9) { const p = a.clone().lerp(b, da / (da - db)); r.push(p); rim.push(p); } } if (r.length > 2) out.push({ v: r, cut: f.cut }); }
  const uq = []; for (const p of rim) if (!uq.some(q => q.distanceToSquared(p) < 1e-8)) uq.push(p);
  if (uq.length > 2) { const c = uq.reduce((s, p) => s.add(p), V3()).divideScalar(uq.length), u = uq[0].clone().sub(c).normalize(), w = V3().crossVectors(n, u); uq.sort((a, b) => Math.atan2(a.clone().sub(c).dot(w), a.clone().sub(c).dot(u)) - Math.atan2(b.clone().sub(c).dot(w), b.clone().sub(c).dot(u))); out.push({ v: uq, cut: true }); } return out;
}
function facesToGeo(faces, center) {
  const P = [], Uu = [], C = []; for (const { v, cut } of faces) for (let i = 1; i < v.length - 1; i++) { const a = v[0], b = v[i], c = v[i + 1], n = V3().crossVectors(b.clone().sub(a), c.clone().sub(a)); const flip = false; for (const p of flip ? [a, c, b] : [a, b, c]) { P.push(p.x - center.x, p.y - center.y, p.z - center.z); const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); ax > ay && ax > az ? Uu.push(p.y * .4, p.z * .4) : ay > az ? Uu.push(p.x * .4, p.z * .4) : Uu.push(p.x * .4, p.y * .4); const k = cut ? 1.6 : 1; C.push(k, k, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uu, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
function voronoiShatter(faces, count, r) {
  const seeds = []; while (seeds.length < count) { const p = V3((r() * 2 - 1) * 1.05, r() * 4.1 - 2, (r() * 2 - 1) * 1.05); const k = p.y > .55 ? (2.15 - p.y) / 1.6 : p.y > -1.25 ? .9 : (p.y + 2) / .75; if (Math.hypot(p.x, p.z) < k * .9) seeds.push(p); }
  return seeds.map((s, i) => { let f = faces.map(q => ({ v: q.v.map(p => p.clone()), cut: q.cut })); for (let j = 0; j < count && f.length; j++) if (j !== i) { const n = seeds[j].clone().sub(s), m = seeds[j].clone().add(s).multiplyScalar(.5); n.normalize(); f = clipConvex(f, n, n.dot(m)); } if (f.length < 4) return null; const c = V3(); let k = 0; f.forEach(q => q.v.forEach(p => { c.add(p); k++; })); c.divideScalar(k); return { geo: facesToGeo(f, c), c }; }).filter(Boolean);
}

// the same fracture, cut small, gives the chips a hard hit knocks off an asteroid; the asteroid itself stays whole
let chipGeo = null, chipMat = null;
function chips(hit, v) {
  chipGeo ||= voronoiShatter(crystalFaces(1), 12, rng(311)).map(c => c.geo); chipMat ||= rockMat('#8f8a84'); const n = Math.min(chipGeo.length, 6 + Math.round(v / 9)), s0 = clamp(hit.rock.rb * .09, .07, .26);
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(chipGeo[i], chipMat), s = s0 * (.6 + Math.random() * .8), d = V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1.7).add(hit.n).normalize(); m.scale.setScalar(s); m.position.copy(hit.at).addScaledVector(d, .15 + s); m.quaternion.set(Math.random(), Math.random(), Math.random(), 1).normalize(); scene.add(m); FX.shards.push({ m, v: d.multiplyScalar(1.5 + Math.random() * v * .13), w: V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(9), t: 0, r: s, s, space: true }); }
}
// branching flashes inside the clouds on the night side of storm and toxic worlds
const zap = { t: 2, d: V3(), e: V3() };
function cloudFlash(dt) {
  PLANETS.forEach(p => { const f = p.userData.ball.material.uniforms.fl.value; if (f.w > 0) f.w = Math.max(0, f.w - dt * 3.2); }); if (REDUCED || (zap.t -= dt) > 0) return; zap.t = .7 + Math.random() * 2.6; const near = LEVELS.map((_, i) => i).filter(i => worldOf(i).bolts && posOf(i).distanceTo(ship.pos) < 330); if (!near.length) return; const i = near[Math.random() * near.length | 0], o = PLANETS[i + 1], R = planetR(i), c = posOf(i);
  for (let k = 0; k < 24; k++) { zap.d.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); if (zap.d.dot(sunDir) < -.12 && zap.d.dot(tmp.subVectors(camera.position, c).normalize()) > .35) break; if (k === 23) return; }
  zap.e.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.5).add(zap.d).normalize(); if (!strike(zap.e.clone().multiplyScalar(R * 1.012).add(c), { from: zap.d.clone().multiplyScalar(R * 1.012).add(c), w: R * .0028, life: .35, quiet: true, depth: 6 })) return; const u = o.userData.ball; tmp.copy(zap.d).lerp(zap.e, .5).normalize().applyQuaternion(u.getWorldQuaternion(_q1).invert()); u.material.uniforms.fl.value.set(tmp.x, tmp.y, tmp.z, 1);
}

// noise-displaced energy core, seen inside every crystal
const CORE_N = `vec3 hh(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return -1.+2.*fract(sin(p)*43758.5453);}
float gn(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(mix(dot(hh(i),f),dot(hh(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(hh(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(hh(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),mix(mix(dot(hh(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(hh(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(hh(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(hh(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);}`;
const coreGeo = new THREE.IcosahedronGeometry(.62, 24);
const coreMat = (c, sp) => new THREE.ShaderMaterial({ uniforms: { time: U.time, tone: { value: col(c) }, k: { value: 1 } }, vertexShader: `uniform float time;varying float vN;varying vec3 vP;${CORE_N}void main(){float n=gn(normal*2.2+time*.5+${sp.toFixed(1)})+.5*gn(normal*5.-time*.8);vN=n;vec3 p=position+normal*n*.34;vec4 m=modelViewMatrix*vec4(p,1.);vP=m.xyz;gl_Position=projectionMatrix*m;}`,
  fragmentShader: `uniform vec3 tone;uniform float k;varying float vN;varying vec3 vP;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float f=pow(1.-abs(dot(n,normalize(-vP))),2.);gl_FragColor=vec4((tone*(.55+vN*1.6)+vec3(1.,.95,.85)*smoothstep(.1,.5,vN)*1.6+tone*f*2.)*k,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });

// ---- the study site on each world: landing platform, pedestal, fuel crystal, mission flags ----
const site = { p: V3(0, 0, 0), y: BASE, a: Math.PI / 2, lift: 0, liftT: 0, shards: null, crack: 0, crackT: 0, i: -1, flags: [] }, CRY_Y = 3.6;
const FUEL = { v: save.fuel ?? 1, shown: save.fuel ?? 1 };
const setFuel = v => { FUEL.v = clamp(v, 0, 1); save.fuel = FUEL.v; if (!HAS3D) FUEL.shown = FUEL.v; drawFuel(); }, burnFuel = k => { if (k > 0) { FUEL.v = Math.max(.03, FUEL.v - k); save.fuel = FUEL.v; } };
function floorAt(x, z) { const d = Math.hypot(x, z); return d < 3.5 ? Math.max(H(x, z), BASE + (d < 2.9 ? .5 : .25)) : H(x, z); }
function buildSite() {
  const s = site, g = s.g = new THREE.Group(), add = (geo, mat, x, y, z, par = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; par.add(m); return m; }; g.position.y = BASE; GROUND.add(g); s.faces = crystalFaces(1);
  add(new THREE.CylinderGeometry(3.4, 3.65, .5, 12), MAT.plate, 0, 0, 0); add(new THREE.CylinderGeometry(2.8, 2.95, .5, 48), MAT.hull, 0, .25, 0); add(new THREE.CylinderGeometry(.95, 1.35, .45, 32), MAT.dark, 0, .7, 0); add(new THREE.TorusGeometry(1, .06, 10, 48), MAT.orange, 0, .92, 0).rotation.x = Math.PI / 2;
  s.glow = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#fff', emissiveIntensity: 1.6 }); add(new THREE.TorusGeometry(1.75, .05, 8, 64), s.glow, 0, .52, 0).rotation.x = Math.PI / 2; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .26; add(new THREE.SphereGeometry(.07, 12, 8), s.glow, Math.cos(a) * 3.2, .28, Math.sin(a) * 3.2); }
  s.cloth = pbr('#fff', { map: NM.weave, side: THREE.DoubleSide, roughness: .8 }); for (const q of [-1, 1]) { const px = q * 3.3, pz = -1.7; add(new THREE.CylinderGeometry(.05, .07, 5, 12), MAT.steel, px, 2.4, pz); add(new THREE.CylinderGeometry(.24, .3, .3, 16), MAT.dark, px, .1, pz); add(new THREE.SphereGeometry(.13, 16, 12), s.glow, px, 5, pz); const f = new Cloth(1.05, 1.7, 7, 10, s.cloth); f.off = V3(px, 4.75, pz); f.q = q; scene.remove(f.mesh); GROUND.add(f.mesh); s.flags.push(f); }
  s.mat = new THREE.MeshPhysicalMaterial({ color: '#fff', vertexColors: true, roughness: .12, metalness: .05, transparent: true, opacity: .8, normalMap: NM.rock, normalScale: new THREE.Vector2(.25, .25), clearcoat: 1, clearcoatRoughness: .08, iridescence: .5, emissive: '#fff', emissiveIntensity: .3, side: THREE.DoubleSide, envMapIntensity: 1.6 });
  s.cg = new THREE.Group(); s.cg.position.y = CRY_Y; g.add(s.cg); s.core = new THREE.Mesh(coreGeo, coreMat('#fff', 1)); s.cg.add(s.core); s.whole = add(facesToGeo(s.faces, V3()), s.mat, 0, 0, 0, s.cg); FX.light = new THREE.PointLight('#dcefff', 0, 70, 1.4); scene.add(FX.light);
}
function dressSite(i) { const s = site, c = levelColor(i); healShards(s); s.i = i; s.lift = 0; s.liftT = 0; s.mat.color.set(c); s.mat.emissive.set(c); s.core.material.uniforms.tone.value.set(c); s.glow.emissive.set(c); s.cloth.color.set(c); s.whole.visible = !isDone(i); s.flags.forEach(f => f.fresh = true); FX.tone.copy(col(c)).lerp(col('#ffd890'), .45); FX.shards.forEach(q => { scene.remove(q.m); if (!q.space) q.m.geometry.dispose(); }); FX.shards.length = 0; }
function prepareShards(s) { // pre-cut the crystal so each right answer can widen the cracks
  if (s.shards) return; s.whole.visible = false; const r = rng(SEED + s.i * 77); s.shards = voronoiShatter(s.faces, 30, r).map(({ geo, c }) => { const m = new THREE.Mesh(geo, s.mat); m.position.copy(c); m.castShadow = true; s.cg.add(m); return { m, c }; }); s.crack = 0; s.crackT = 0;
}
function healShards(s) { if (!s.shards) return; s.shards.forEach(q => { s.cg.remove(q.m); q.m.geometry.dispose(); }); s.shards = null; s.whole.visible = !isDone(s.i); s.crack = s.crackT = 0; }
function shatter(s) {
  prepareShards(s); const o = V3(); s.shards.forEach(({ m }) => { m.getWorldPosition(o); const q = m.getWorldQuaternion(new THREE.Quaternion()); s.cg.remove(m); m.position.copy(o); m.quaternion.copy(q); scene.add(m); const v = o.clone().sub(s.cg.getWorldPosition(V3())).normalize().multiplyScalar(4 + Math.random() * 5); v.y += 3.5 + Math.random() * 3; FX.shards.push({ m, v, w: V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(12), t: 0, r: .18 }); }); s.shards = null; s.whole.visible = false; FX.burst = 1; FX.flow = 1; const c = s.cg.getWorldPosition(V3()); strike(c, { h: 75, w: .24, life: 1 });
}
function updateFX(dt) {
  FX.flash = Math.max(0, FX.flash - dt * 1.7); FX.light.intensity = FX.flash * FX.flash * 500;
  FX.bolts = FX.bolts.filter(b => { b.t += dt; const k = 1 - b.t / b.life; b.m.material.opacity = Math.max(0, k * k); if (k > 0) return true; scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); return false; });
  FX.shards = FX.shards.filter(q => { q.t += dt; if (q.space) { q.m.position.addScaledVector(q.v, dt); const l = q.w.length(); q.m.quaternion.premultiply(_q1.setFromAxisAngle(tmp.copy(q.w).divideScalar(l), l * dt)); q.m.scale.setScalar(q.s * Math.max(.001, 1 - sstep(2.2, 3.4, q.t))); if (q.t < 3.4 && SPACE.visible) return true; scene.remove(q.m); return false; } q.v.y -= 12 * dt; q.m.position.addScaledVector(q.v, dt); const f = floorAt(q.m.position.x, q.m.position.z) + q.r; if (q.m.position.y < f) { q.m.position.y = f; q.v.y = Math.abs(q.v.y) * .34; q.v.x *= .62; q.v.z *= .62; q.w.multiplyScalar(.55); } const l = q.w.length(); if (l > .01) q.m.quaternion.premultiply(_q1.setFromAxisAngle(tmp.copy(q.w).divideScalar(l), l * dt)); if (q.t > 5) q.m.scale.setScalar(Math.max(.001, 1 - (q.t - 5) / 1.2)); if (q.t < 6.2) return true; scene.remove(q.m); q.m.geometry.dispose(); return false; });
  const t = U.time.value, s = site; FX.flow = Math.max(0, FX.flow - dt * .2); FUEL.shown += (FUEL.v - FUEL.shown) * Math.min(1, dt * 2.2); drawFuel();
  { const g = FX.points.geometry; g.setDrawRange(0, Math.ceil(g.attributes.position.count * (GROUND.visible ? 1 : Math.max(FX.evT > 0 ? .3 : 0, .05 + .95 * clamp(ship.speed / 40, 0, 1))))); } // a parked ship only idles its engines
  FX.evT = Math.max(0, FX.evT - dt); FX.shake = Math.max(0, FX.shake - dt); FX.pu.w = 0; if (surf?.userData.deck && GROUND.visible) { const k = ship.state === 'rest' ? 0 : sstep(4, 13, ship.pos.y - BASE), d = surf.userData.deck; d.material.uniforms.k.value += (k - d.material.uniforms.k.value) * Math.min(1, dt * 4); d.visible = d.material.uniforms.k.value > .01; }
  if (!GROUND.visible) { const c = ship, tn = c.turn || 0; if (!JP.on && (Math.abs(tn) > .15 || c.thrust < 0)) { if (Math.abs(tn) > .15) { const s = Math.sign(tn); FX.pu.set(-s * .85, .1, 2.2, .5); FX.pn.set(-s, 0, .1); } else { FX.pu.set(0, -.35, 3.1, .5); FX.pn.set(0, -.15, 1); } tmp.set(FX.pu.x, FX.pu.y, FX.pu.z).applyQuaternion(c.q).add(c.pos); FX.pu.set(tmp.x, tmp.y, tmp.z, .05); FX.pn.applyQuaternion(c.q); FX.evT = Math.max(FX.evT, .5); } cloudFlash(dt); FX.focus.copy(ship.jets[2]).applyQuaternion(ship.q).add(ship.pos); FX.jet.copy(ship.fwd).multiplyScalar(ship.speed * .55 - 7); FX.flow = 0; stepRocks(dt); drawRocks(); PLANETS.forEach((p, i) => { p.userData.ball.rotation.y += dt * (i ? .006 + i % 3 * .003 : .003); }); cloudTurn.value += dt * .0004; return; }
  FX.jet.set(0, 0, 0); FX.sink.set(0, 1, -.95).applyQuaternion(ship.q).add(ship.pos); const hi = UI.quiz ? 0 : isDone(s.i) ? 7 : 9; FX.focus.lerp(tmp.set(0, s.y + CRY_Y + hi, 0), FX.first ? 1 : Math.min(1, dt * 3));
  s.lift += (s.liftT - s.lift) * Math.min(1, dt * 3); s.cg.position.y = CRY_Y + s.lift + Math.sin(t * .9) * .12; s.cg.rotation.y += dt * (s.shards ? .12 : .28); s.core.scale.setScalar(isDone(s.i) ? .8 : 1);
  if (s.shards) { s.crack += (s.crackT - s.crack) * Math.min(1, dt * 5); const j = s.crackT ? .012 : 0; s.shards.forEach(({ m, c }, i) => { m.position.copy(c).multiplyScalar(1 + s.crack * .42); m.position.x += Math.sin(t * 23 + i) * j; }); s.mat.emissiveIntensity = .3 + s.crack * .5; }
  wind.set(4.2 + Math.sin(t * .7) * 2.4, 1.6, 1.8 + Math.sin(t * .5)); for (const f of s.flags) { for (let k = 0; k < f.nx; k++) { f.pins[k].copy(f.off); f.pins[k].y -= k / (f.nx - 1) * 1.05; s.g.localToWorld(f.pins[k]); } f.step(1 / 60, wind); f.sync(); }
}

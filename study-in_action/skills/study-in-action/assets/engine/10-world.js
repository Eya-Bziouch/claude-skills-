// ---------- renderer, galaxy sky, planets, and the surface of each world ----------
const GALAXY = { hubble: '#c9b8a0', rose: '#c79aa8', azure: '#8fb4e0' }; // only a faint tint of the Milky Way: space itself stays blue-black
const GX = GALAXY[COURSE.theme] || GALAXY.hubble;
// every level is a world with its own ground, liquid, air and flora
const WORLDS = { // each is modelled on a real body; liq is what fills the low ground where you land
  desert: { low: '#3d2820', mid: '#8f5a3c', high: '#b98a64', rock: '#33211b', deep: '#2a1a15', shal: '#5a3524', air: '#d9a47c', amt: .3, acc: '#2bb5b0', flora: 'spire', fl: ['#6d3a24', '#8a4c2c'], relief: 1.1, liq: 'dry' },
  ice: { low: '#b4ada0', mid: '#d3d0c6', high: '#efeee8', rock: '#7a5138', deep: '#27475a', shal: '#8fb2c0', air: '#9cc2dc', amt: .14, acc: '#3f8fe0', flora: 'shard', fl: ['#b9d3dc', '#8fb4c6'], relief: .9, liq: 'ice' },
  jungle: { low: '#12291a', mid: '#25451f', high: '#5d6b34', rock: '#4d4030', deep: '#05182a', shal: '#1c6070', air: '#69adf0', amt: .8, acc: '#e8963a', flora: 'cap', fl: ['#3f6a34', '#6f7f3a', '#8a5a34'], relief: .8, cloudy: .62, liq: 'water' },
  lava: { low: '#0d0b0b', mid: '#1c1716', high: '#35291f', rock: '#0a0808', deep: '#a32a04', shal: '#ff8a24', air: '#b8522a', amt: .22, acc: '#ff6a2a', flora: 'spire', fl: ['#191414', '#2c211d'], relief: 1.35, glow: 1, liq: 'lava' },
  moon: { low: '#3c3c3f', mid: '#7d7b77', high: '#a5a29c', rock: '#4a4a4c', deep: '#232326', shal: '#4a4a4c', air: '#9fb0bc', amt: .03, acc: '#f0c23c', flora: 'rock', fl: ['#77756f'], relief: .9, crat: 1, liq: 'dry' },
  coral: { low: '#a8736c', mid: '#d3a596', high: '#ecd8c6', rock: '#85605c', deep: '#06435e', shal: '#2fa9ae', air: '#86cdea', amt: .7, acc: '#e0486a', flora: 'cap', fl: ['#c98f88', '#d8b9a0', '#7fa8a4'], relief: .7, cloudy: .4, liq: 'water' },
  toxic: { low: '#8a6a34', mid: '#c4a45e', high: '#eadcaa', rock: '#5c4928', deep: '#4c3a14', shal: '#a5863a', air: '#ecd488', amt: .85, acc: '#a4d62a', flora: 'spire', fl: ['#6b5430', '#8a7040'], relief: 1, sky: .9, bolts: 1, gas: 1, liq: 'water' },
  storm: { low: '#8a6148', mid: '#b99c7e', high: '#e9dcc4', rock: '#6f5a4c', deep: '#7a5236', shal: '#cfae88', air: '#dcc4a4', amt: .6, acc: '#f0893a', flora: 'rock', fl: ['#94684a'], relief: .9, sky: .9, bolts: 1, gas: 1, liq: 'haze' },
  crystal: { low: '#0f1c30', mid: '#263f5c', high: '#54708c', rock: '#070d18', deep: '#061a2c', shal: '#1f5168', air: '#5a8fc4', amt: .16, acc: '#4fe0d0', flora: 'shard', fl: ['#4f8fa4', '#3a6484', '#7fa6b8'], relief: 1.2, glow: .3, glowC: '#2f8fb0', liq: 'water' },
  ocean: { low: '#8d8162', mid: '#2f3f22', high: '#55573c', rock: '#5b5346', deep: '#04203f', shal: '#176f8e', air: '#5fa8ff', amt: .9, acc: '#3aa0e8', flora: 'cap', fl: ['#3f6a3a', '#66803f'], relief: .6, cloudy: .55, liq: 'water' },
};
const WORLD_ORDER = ['desert', 'ice', 'jungle', 'lava', 'moon', 'coral', 'toxic', 'storm', 'crystal', 'ocean'];
const worldOf = i => WORLDS[LEVELS[i].world] || WORLDS[WORLD_ORDER[i % WORLD_ORDER.length]];
const col = c => new THREE.Color(c);
const levelColor = i => LEVELS[i].color || worldOf(i).acc;

let renderer = null, HAS3D = true;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' });
} catch (e) { HAS3D = false; }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, .1, 4200);
const SPACE = new THREE.Group(), GROUND = new THREE.Group(); scene.add(SPACE, GROUND); GROUND.visible = false; // one of the two is shown at a time
const sunDir = V3(-.62, .42, .66).normalize();
const U = { time: { value: 0 }, sunDir: { value: sunDir }, sunCol: { value: col('#fff1dc') }, air: { value: col('#000') }, amt: { value: 0 }, tint: { value: col(GX) } };
const sun = new THREE.DirectionalLight('#fff1dc', 3.4), hemi = new THREE.HemisphereLight('#9fb6c8', '#2a2f36', .5);
scene.fog = new THREE.Fog('#000', 1e5, 2e5); scene.add(sun, sun.target, hemi);

// tiling noise used to synthesise every normal map and the cloud volume
function tileNoise(p, seed) {
  const r = rng(seed), g = new Float32Array(p * p).map(() => r());
  return (x, y) => { x = x * p; y = y * p; const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi), a = (xi % p + p) % p, b = (yi % p + p) % p, c = (a + 1) % p, d = (b + 1) % p; return lerp(lerp(g[b * p + a], g[b * p + c], u), lerp(g[d * p + a], g[d * p + c], u), v); };
}
const tileFbm = (p, seed, o = 4) => { const L = [...Array(o)].map((_, i) => tileNoise(p << i, seed + i)); return (x, y) => L.reduce((s, f, i) => s + f(x, y) / (2 << i), 0); };
function makeNormalMap(height, strength, repeat = 1, size = 256) {
  const h = new Float32Array(size * size), d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const L = h[y * size + (x + size - 1) % size], R = h[y * size + (x + 1) % size], D = h[(y + size - 1) % size * size + x], T_ = h[(y + 1) % size * size + x];
    let nx = (L - R) * strength, ny = (D - T_) * strength, l = 1 / Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
    d[i] = (nx * l * .5 + .5) * 255; d[i + 1] = (ny * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const NM = {};
{
  const a = tileFbm(8, 11, 5), b = tileFbm(4, 23, 5), c = tileNoise(10, 5), w = tileFbm(4, 41, 4), q = tileFbm(5, 77, 4);
  NM.soil = makeNormalMap(a, 9); NM.rock = makeNormalMap((x, y) => Math.abs(b(x, y) - .5) * 2, 9);
  NM.metal = makeNormalMap((x, y) => c(x, y) * .6 + a(x, y) * .2, 2.2);
  NM.wood = makeNormalMap((x, y) => Math.sin((x * 9 + w(x, y) * 1.4) * Math.PI * 2) * .5, 2.6);
  NM.weave = makeNormalMap((x, y) => Math.max(Math.sin(x * Math.PI * 64) * Math.sin(y * Math.PI * 64), 0), 1.6);
  NM.water = makeNormalMap(q, 7);
  const fr = v => Math.abs(v - Math.round(v)), riv = (along, off) => { const q = Math.hypot(fr(along), off); return q < .3 ? Math.sqrt(1 - q * q / .09) * .5 : 0; }; // hull plates: thin seams with a row of small rivets on each side
  NM.hull = makeNormalMap((x, y) => { const X = x * 8 + (Math.floor(y * 5) % 2) * .5, Y = y * 5, sx = fr(X) / 8, sy = fr(Y) / 5; return -(sx < .0011 || sy < .0011 ? 1 : 0) + (sx > .007 ? riv(x * 110, (sy - .006) * 110) : 0) + (sy > .007 ? riv(y * 110, (sx - .006) * 110) : 0); }, 1.1, 1, 1024);
  { const n = 256, d = new Uint8Array(n * n * 4), sc = new Float32Array(n * n), rr = rng(99); for (let k = 0; k < 90; k++) { let x = rr() * n, y = rr() * n; const an = .3 + (rr() - .5) * .7, L = 8 + rr() * 46, v = .3 + rr() * .7; for (let i = 0; i < L; i++) sc[((y += Math.sin(an) * .6) & 255) * n + ((x += Math.cos(an)) & 255)] = v; } for (let i = 0; i < n * n; i++) { const g = .62 + a((i % n) / n, (i / n | 0) / n) * .7 - sc[i] * .35; d[i * 4 + 1] = clamp(g, 0, 1) * 255; d[i * 4 + 2] = 255; d[i * 4 + 3] = 255; } NM.wear = new THREE.DataTexture(d, n, n); NM.wear.wrapS = NM.wear.wrapT = THREE.RepeatWrapping; NM.wear.repeat.set(4, 2); NM.wear.magFilter = THREE.LinearFilter; NM.wear.minFilter = THREE.LinearMipmapLinearFilter; NM.wear.generateMipmaps = true; NM.wear.needsUpdate = true; } // scratched roughness
}
const rim = { value: 1 };
const pbr = (color, o = {}) => { const { map, scale = 1, ...r } = o; const m = new THREE.MeshStandardMaterial({ color, roughness: .8, metalness: 0, ...r }); if (map) { m.normalMap = map; m.normalScale.set(scale, scale); } return m; };
const rimLit = (m, wear = 0) => { m.onBeforeCompile = s => { s.uniforms.rim = rim; if (wear) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `float cv=length(fwidth(normalize(vNormal)))/max(length(fwidth(vViewPosition)),1e-4),we=smoothstep(9.,26.,cv)*.75;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.41,.42),we);roughnessFactor=mix(roughnessFactor,.34,we);metalnessFactor=mix(metalnessFactor,.9,we);\n#include <lights_physical_fragment>`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float rim;').replace('#include <opaque_fragment>', 'outgoingLight+=vec3(.16,.42,1.)*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),4.5)*.42*rim;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'rim' + wear; return m; }; // paint wears off sharp edges, and a thin blue edge keeps the ship readable against black
const MAT = {
  hull: pbr('#eef1f2', { map: NM.metal, metalness: .25, roughness: .34, scale: .25 }), dark: pbr('#23282d', { map: NM.metal, metalness: .6, roughness: .45, scale: .4 }), steel: pbr('#b9c2c8', { map: NM.metal, metalness: 1, roughness: .28, scale: .5 }),
  orange: pbr('#ff5a1f', { map: NM.metal, metalness: .1, roughness: .42, scale: .25 }), gold: pbr('#e9b13c', { map: NM.metal, metalness: 1, roughness: .25, scale: .4 }), suit: pbr('#f1f3f2', { map: NM.weave, roughness: .78, scale: .6 }), rubber: pbr('#3a4147', { map: NM.soil, roughness: .8, scale: .3 }), plate: pbr('#8d989f', { map: NM.metal, metalness: .7, roughness: .42 }),
};

Object.values(MAT).forEach(rimLit);
function mergeGeo(list) { // [{g, color}] -> one non-indexed geometry with vertex colours
  const P = [], Nn = [], C = [], Uu = []; for (const { g, c } of list) { const q = g.index ? g.toNonIndexed() : g, k = col(c); P.push(...q.attributes.position.array); Nn.push(...q.attributes.normal.array); Uu.push(...q.attributes.uv.array); for (let i = 0; i < q.attributes.position.count; i++) C.push(k.r, k.g, k.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uu, 2)); return g;
}
function displace(g, amp, freq, seed) { // noise displacement along the direction from the centre
  const p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const l = v.length(), k = 1 + fbm(v.x * freq + seed, v.y * freq, v.z * freq, 3) * amp / Math.max(l, .001); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g;
}
// rough rock: normals come from three planar projections at two scales, so nothing stretches and close-ups stay sharp
function rockMat(color, o = {}) {
  const m = pbr(color, { roughness: 1, vertexColors: true, ...o }); m.onBeforeCompile = s => {
    s.uniforms.rn = { value: NM.rock }; s.uniforms.sn = { value: NM.soil };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP,vON;varying mat3 vOM;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vOP=position;vON=normal;vOM=normalMatrix;
      #ifdef USE_INSTANCING
        vOM=normalMatrix*mat3(instanceMatrix);vOP*=length(instanceMatrix[0].xyz);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP,vON;varying mat3 vOM;uniform sampler2D rn,sn;
      vec3 tri(sampler2D t,vec3 p,vec3 w){vec3 a=texture2D(t,p.zy).xyz*2.-1.,b=texture2D(t,p.xz).xyz*2.-1.,c=texture2D(t,p.xy).xyz*2.-1.;return vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z;}`).replace('#include <normal_fragment_maps>', `vec3 tw=pow(abs(normalize(vON)),vec3(4.));tw/=tw.x+tw.y+tw.z;float nd=length(vViewPosition);vec3 tg=tri(rn,vOP*.23,tw)*.9+tri(sn,vOP*1.35,tw)*.8*smoothstep(60.,8.,nd)+tri(rn,vOP*4.1,tw)*.5*smoothstep(16.,3.,nd);
      normal=normalize(normal+normalize(vOM[0])*tg.x+normalize(vOM[1])*tg.y+normalize(vOM[2])*tg.z);`).replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb*=.78+.5*texture2D(rn,vOP.xz*.11+vOP.y*.07).x;`); }; return m;
}
// ---- sky: blue-black space, a hard sun, and the Milky Way ray-marched once into a cube map ----
const SKY_GLSL = `uniform vec3 sunCol,sunDir,air,tint;uniform float time,amt;uniform samplerCube milky;
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
const vec3 BN=vec3(.46,.80,.385),GC=vec3(-.36,.55,-.753); // pole of the band, and the way to its core
vec3 deep(vec3 d){vec3 e=textureCube(milky,d).rgb;float s=max(dot(d,sunDir),0.);vec3 c=mix(vec3(.0007,.0012,.0032),vec3(.0014,.0029,.0088),.5+.5*sin(d.x*2.1+d.y*3.3+1.)*sin(d.z*2.7-d.y))+e*e*.3;return c+sunCol*(smoothstep(.99962,.99978,s)*9.+pow(s,1400.)*.9+pow(s,160.)*.07+pow(s,18.)*.006);}
vec3 airOver(vec3 c,vec3 d){float h=max(d.y,0.),s=max(dot(d,sunDir),0.),k=amt*(exp(-h*8.)*.85+exp(-h*2.2)*.1);return mix(c,air*(.2+.55*pow(s,6.)),clamp(k,0.,1.));}`;
let cloudTex, cloudRT, cloudMat, sky, water, mirrorRT, milky = { value: null };
const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
const runQuad = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); renderer.setRenderTarget(null); };
function buildSky() {
  // 3D texture: value-noise fbm eroded by Worley cells
  const n = 48, d = new Uint8Array(n ** 3), r = rng(99), P = [6, 12, 24].map(p => ({ p, g: new Float32Array(p ** 3).map(() => r()) })), W = 6, pts = [...Array(W ** 3)].map(() => [r(), r(), r()]);
  const vn = ({ p, g }, x, y, z) => { x *= p; y *= p; z *= p; const i = x | 0, j = y | 0, k = z | 0, u = fade(x - i), v = fade(y - j), w = fade(z - k), a = (q, s, t) => g[(t % p) * p * p + (s % p) * p + q % p]; return lerp(lerp(lerp(a(i, j, k), a(i + 1, j, k), u), lerp(a(i, j + 1, k), a(i + 1, j + 1, k), u), v), lerp(lerp(a(i, j, k + 1), a(i + 1, j, k + 1), u), lerp(a(i, j + 1, k + 1), a(i + 1, j + 1, k + 1), u), v), w); };
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = x / n, Y = y / n, Z = z / n; let m = 9; const cx = X * W | 0, cy = Y * W | 0, cz = Z * W | 0;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const q = pts[((cz + c + W) % W) * W * W + ((cy + b + W) % W) * W + (cx + a + W) % W]; const e = (cx + a + q[0] - X * W) ** 2 + (cy + b + q[1] - Y * W) ** 2 + (cz + c + q[2] - Z * W) ** 2; if (e < m) m = e; }
    d[o++] = clamp((vn(P[0], X, Y, Z) * .5 + vn(P[1], X, Y, Z) * .25 + vn(P[2], X, Y, Z) * .13) * .75 + (1 - Math.sqrt(m)) * .34, 0, 1) * 255;
  }
  // equalise the histogram, so "cover" really is the share of sky that holds cloud
  const hist = new Uint32Array(257); for (const v of d) hist[v + 1]++; for (let i = 1; i < 257; i++) hist[i] += hist[i - 1]; for (let i = 0; i < d.length; i++) d[i] = hist[d[i] + 1] / d.length * 255;
  cloudTex = new THREE.Data3DTexture(d, n, n, n); cloudTex.format = THREE.RedFormat; cloudTex.minFilter = cloudTex.magFilter = THREE.LinearFilter; cloudTex.wrapS = cloudTex.wrapT = cloudTex.wrapR = THREE.RepeatWrapping; cloudTex.unpackAlignment = 1; cloudTex.needsUpdate = true;
  U.milky = milky; cloudRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  cloudMat = new THREE.ShaderMaterial({ // clouds overhead on worlds with air: a slab of the noise volume, lit by the sun
    depthTest: false, depthWrite: false, defines: { STEPS: 16 }, uniforms: { ...U, inv: { value: new THREE.Matrix4() }, cam: { value: V3() }, off: { value: V3() }, vol: { value: cloudTex }, cover: { value: 0 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp sampler3D;varying vec2 vUv;uniform mat4 inv;uniform vec3 cam,off;uniform sampler3D vol;uniform float cover;${SKY_GLSL}
      float den(vec3 p,float y){float n=textureLod(vol,p,0.).r*.72+textureLod(vol,p*3.1+.3,0.).r*.28;return clamp((n-1.+cover)*3.2,0.,1.)*smoothstep(0.,.25,y)*smoothstep(1.,.45,y);}
      void main(){vec4 w=inv*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(w.xyz/w.w-cam);gl_FragColor=vec4(0.);if(d.y<.035||cover<=0.)return;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),t0=70./d.y,L=34./d.y,dt=min(L,170.)/float(STEPS),tr=1.;vec3 c=vec3(0.);float s=max(dot(d,sunDir),0.);
        for(int i=0;i<STEPS;i++){float t=t0+dt*(float(i)+j),y=(t-t0)*d.y/34.;vec3 q=off+d*t*.0021+vec3(time*.0006,0.,0.);float n=den(q,y);if(n>.01){float l=exp(-den(q+sunDir*.03,min(y+.25,1.))*2.4);vec3 e=mix(air,vec3(1.),.45)*(.05+.34*l+.7*l*pow(s,8.));float a=1.-exp(-n*dt*.055);c+=tr*a*e;tr*=1.-a;if(tr<.04)break;}}
        float f=smoothstep(.05,.24,d.y);gl_FragColor=vec4(c*f,(1.-tr)*f);}` });
  sky = new THREE.Mesh(new THREE.SphereGeometry(3800, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, clouds: { value: cloudRT.texture }, res: { value: new THREE.Vector2(1, 1) }, mirror: { value: 0 }, cloudOn: { value: 0 } }, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;uniform sampler2D clouds;uniform vec2 res;uniform float mirror,cloudOn;${SKY_GLSL}
      void main(){vec3 d=normalize(vD);vec3 c=airOver(deep(d),d);if(mirror<.5&&cloudOn>.5){vec2 q=gl_FragCoord.xy/res,e=1.6/vec2(textureSize(clouds,0));vec4 k=(texture2D(clouds,q)*2.+texture2D(clouds,q+e*vec2(1.,.4))+texture2D(clouds,q+e*vec2(-.4,1.))+texture2D(clouds,q-e*vec2(1.,.4))+texture2D(clouds,q-e*vec2(-.4,1.)))/6.;c=c*(1.-k.a)+k.rgb;}c=max(c,0.);gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}` })); sky.renderOrder = 10; /* drawn last, so hidden sky costs nothing */ sky.frustumCulled = false; scene.add(sky);
}
// the galaxy as a slab of stars and dust seen from inside: march through it once, keep the result
function bakeMilky(n) {
  if (milky.value?.image?.width === n || milky.n === n) return; milky.n = n; milky.rt?.dispose(); const rt = milky.rt = new THREE.WebGLCubeRenderTarget(n, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }), sc = new THREE.Scene(), cc = new THREE.CubeCamera(.1, 10, rt), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, uniforms: { ...U, milky: { value: null }, vol: { value: cloudTex } }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `precision highp sampler3D;varying vec3 vD;uniform sampler3D vol;${SKY_GLSL}
      float vo(vec3 p){p=p*48.+.5;vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(vol,(i+f-.5)/48.,0.).r;}
      float fbv(vec3 p){return vo(p)*.5+vo(p*2.13+.31)*.26+vo(p*4.7+.77)*.15+vo(p*10.3+.13)*.09;}
      vec3 grain(vec3 d,float n,float amt){vec3 p=d*n,c=floor(p),f=fract(p)-.5;float r=h1(c+3.);if(r>amt)return vec3(0.);float t=h1(c+9.),b=pow(h1(c+17.),9.);vec3 o=(vec3(h1(c+3.1),h1(c+7.7),h1(c+5.3))-.5)*.5;return mix(vec3(.74,.85,1.),vec3(1.,.84,.66),step(.78,t))*exp(-dot(f-o,f-o)*2.3e6/(n*n))*(.1+b*1.5);}
      void main(){vec3 d=normalize(vD),bn=normalize(BN),gc=normalize(GC-bn*dot(GC,bn)),sd=cross(bn,gc);float b=dot(d,bn),l=atan(dot(d,sd),dot(d,gc));
        vec3 q=d+bn*b*.9;float w=fbv(q*.33+.2),w2=fbv(q*.41+.67),n=fbv(q*.62+w*.3),f=fbv(q*1.7+vec3(w,w2,w)*.12)*.7+fbv(q*4.1+w)*.3;b+=(w-.5)*.09;float ab=abs(b),co=exp(-l*l/1.1),bu=exp(-(l*l/.13+b*b/.034));
        float disk=exp(-ab*ab/(.013+.022*co))*(.4+.6*co)*(.55+.9*n)+exp(-ab*7.)*.16*(.5+co);float L=disk+bu*.75;
        float c0=(w2-.5)*.13,ln=exp(-pow(abs(b-c0)/(.034+.05*co),2.)),du=ln*smoothstep(.3,.74,f)*3.1+exp(-ab*ab/.02)*smoothstep(.46,.85,f)*1.5+exp(-ab*ab/.05)*smoothstep(.42,.9,fbv(q*2.6+w2*.2))*.8;du*=.55+.6*co;
        float tr=exp(-du);vec3 k=mix(vec3(.4,.58,1.),vec3(1.,.78,.56),clamp(bu*.95+co*.3*exp(-ab*9.),0.,1.));k*=mix(vec3(1.1,.72,.52),vec3(1.),smoothstep(.05,.7,tr));k*=mix(vec3(1.),tint*1.25,.28);
        float I=L*tr;vec3 g=k*(I*I*.05+I*.012);float m=clamp(I*1.05,0.,1.);g+=k*(grain(d,430.,.06+m)*(.05+m*.8)+grain(d,300.,.05+m*.9)*(.06+m*.85)+grain(d,170.,.03+m*.6)*(.1+m*.9)+grain(d,85.,.02+m*.16)*(.25+m*.6));gl_FragColor=vec4(sqrt(clamp(g/.3,0.,1.)),1.);}` }), q = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), m); sc.add(q); cc.update(renderer, sc); m.dispose(); q.geometry.dispose(); milky.value = rt.texture;
}
// image-based light for the PBR materials: a soft studio version of the sky, rebuilt for each world
let envRT = null; function setEnv(top, side, floor, k, band = 0) { const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: col(top) }, b: { value: col(side) }, c: { value: col(floor) }, band: { value: band }, ...U }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vD;uniform vec3 a,b,c;uniform float band;${SKY_GLSL}void main(){vec3 d=normalize(vD);vec3 e=mix(b,a,smoothstep(0.,.8,d.y));e=mix(c,e,smoothstep(-.15,.08,d.y));if(band>0.){vec3 q=textureCube(milky,d).rgb;e+=q*q*band;}float s=max(dot(d,sunDir),0.);e+=vec3(1.,.94,.85)*(pow(s,60.)*5.+pow(s,8.)*(band>0.?.08:.5));gl_FragColor=vec4(e,1.);}` }); es.add(new THREE.Mesh(g, m)); const rt = pm.fromScene(es, 0, .1, 100); envRT?.dispose(); envRT = rt; scene.environment = rt.texture; scene.environmentIntensity = k; pm.dispose(); g.dispose(); m.dispose(); }

// ---- planets (their maps and shaders are in 12-planets.js) ----
const PLANETS = [], ROUTE = [V3(0, 0, 0)], EARTH_R = 17; let core = null;
{ const p = V3(); let a = 0; for (let i = 0; i <= N; i++) { a = .55 * Math.sin(i * 1.35 + .4); p.add(V3(Math.sin(a) * 225, Math.sin(i * 1.9 + .8) * 26, -Math.cos(a) * 225)); ROUTE.push(p.clone()); } } // Earth, the worlds, then the core
const planetR = i => i < 0 ? EARTH_R : i >= N ? 26 : 12 + (i * 5 % 4) * 2.6;
const posOf = i => ROUTE[i + 1];
function buildSpace() {
  const e = planetMesh(-1, EARTH_R); e.rotation.z = .16; e.userData.ball.rotation.y = 5.5; SPACE.add(e); PLANETS.push(e);
  LEVELS.forEach((_, i) => { const o = planetMesh(i, planetR(i)); o.position.copy(posOf(i)); o.rotation.z = .2 + (i % 3) * .12; SPACE.add(o); PLANETS.push(o); });
  // galactic core: a black hole with a swirling disk
  core = new THREE.Group(); core.position.copy(posOf(N)); const R = planetR(N); core.add(new THREE.Mesh(new THREE.SphereGeometry(R * .55, 48, 32), new THREE.MeshBasicMaterial({ color: '#000' })));
  const DG = `float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}`;
  const disk = new THREE.Mesh(new THREE.RingGeometry(R * .7, R * 2.6, 160, 24), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: U.time, R: { value: R } }, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float time,R;varying vec2 vP;${DG}void main(){float r=length(vP)/R,a=atan(vP.y,vP.x);float w=a+time*.7/pow(r,1.5)+r*2.4;vec2 q=vec2(cos(w),sin(w))*r*4.;float n=vn(q*1.4)*.6+vn(q*4.)*.4;float e=smoothstep(.7,.85,r)*smoothstep(2.6,1.,r);vec3 c=mix(vec3(1.,.34,.08),vec3(1.,.9,.7),smoothstep(1.7,.8,r));gl_FragColor=vec4(c*e*(n*n*3.2+.15),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` })); disk.rotation.x = 1.28; core.add(disk);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(R * 4, R * 4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy;gl_Position=projectionMatrix*m;}', uniforms: { R: { value: R } }, fragmentShader: 'uniform float R;varying vec2 vP;void main(){float r=length(vP)/R;float a=exp(-pow((r-.62)*16.,2.))*1.6+exp(-max(r-.58,0.)*3.4)*.4*step(.55,r);gl_FragColor=vec4(vec3(1.,.66,.36)*a*smoothstep(2.,1.2,r),1.);}' })); halo.frustumCulled = false; core.add(halo); SPACE.add(core);
  buildRocks();
}

// ---- the surface of a world, rebuilt at each landing ----
const WATER = 0, SIZE = 280, SEG = 176, CELL = SIZE / SEG, BASE = 2.4, PAD = V3(-7.6, 0, -7.4), SPAN = SEG + 1; let HG = new Float32Array(SPAN * SPAN), surf = null, surfOf = -1;
function H(x, z) { let u = clamp((x + SIZE / 2) / CELL, 0, SEG - .001), v = clamp((z + SIZE / 2) / CELL, 0, SEG - .001); const i = u | 0, j = v | 0; u -= i; v -= j; const A = HG[j * SPAN + i], B = HG[(j + 1) * SPAN + i], C = HG[(j + 1) * SPAN + i + 1], D = HG[j * SPAN + i + 1]; return u + v < 1 ? A + u * (D - A) + v * (B - A) : C + (1 - u) * (B - C) + (1 - v) * (D - C); }
const HN = (x, z, out = V3()) => out.set(H(x - .4, z) - H(x + .4, z), .8, H(x, z - .4) - H(x, z + .4)).normalize();
// ray against the height field: march, then bisect
function rayGround(o, d, max) { let a = 0; if (o.y < H(o.x, o.z)) return 0; for (let k = 1; k <= 6; k++) { let b = max * k / 6; if (o.y + d.y * b < H(o.x + d.x * b, o.z + d.z * b)) { for (let q = 0; q < 8; q++) { const m = (a + b) / 2; o.y + d.y * m < H(o.x + d.x * m, o.z + d.z * m) ? b = m : a = m; } return b; } a = b; } return -1; }
const FLORA = {
  spire: () => displace(new THREE.ConeGeometry(.42, 4.2, 9, 14), .5, 1.1, 5).translate(0, 1.8, 0),
  shard: () => mergeGeo([[0, 0, 0, 1], [.5, .35, .2, .62], [-.42, -.3, .3, .72], [.1, .5, -.4, .5]].map(([x, t, z, s]) => ({ g: new THREE.CylinderGeometry(.02, .3, 2.7, 6).translate(0, 1.2, 0).scale(s, s, s).rotateZ(-t).translate(x, 0, z), c: '#fff' }))),
  cap: () => mergeGeo([{ g: new THREE.CylinderGeometry(.11, .22, 2.4, 9, 6).translate(0, 1.1, 0), c: '#e9dcc8' }, { g: displace(new THREE.SphereGeometry(1.1, 22, 12, 0, 6.2832, 0, 1.75).scale(1, .72, 1), .16, 1.6, 2).translate(0, 2.05, 0), c: '#fff' }, { g: new THREE.CylinderGeometry(.06, .11, 1.2, 8).translate(.75, .55, .3), c: '#e9dcc8' }, { g: new THREE.SphereGeometry(.48, 16, 9, 0, 6.2832, 0, 1.75).scale(1, .75, 1).translate(.75, 1.02, .3), c: '#fff' }]),
  rock: () => displace(new THREE.IcosahedronGeometry(1, 3), 1.1, .9, 8),
};
let oldMats = [];
function buildSurface(i) {
  if (surfOf === i) return; const kept = []; if (surf) { GROUND.remove(surf); surf.traverse(o => { o.geometry?.dispose(); if (o.material && !o.userData.keep) kept.push(o.material); }); }
  oldMats.forEach(m => m.dispose()); oldMats = kept; // one landing late, so the new ground can share their compiled shaders
  surfOf = i; surf = new THREE.Group(); GROUND.add(surf); const W = worldOf(i), sd = i * 37.7, r = rng(SEED + i * 101), cr = [...Array(W.crat ? 26 : 5)].map(() => { const a = r() * 6.283, d = 26 + r() * 62; return [Math.cos(a) * d, Math.sin(a) * d, 3 + r() * 9]; });
  for (let j = 0, o = 0; j < SPAN; j++) for (let k = 0; k < SPAN; k++, o++) { const x = k * CELL - SIZE / 2, z = j * CELL - SIZE / 2, d = Math.hypot(x, z), q = Math.hypot(x / 1.7, z + 40) + noise(x * .06, z * .06, sd) * 6; let h = lerp(-5, BASE, sstep(25, 32, q)); const dry = sstep(30, 42, q); h += (fbm(x * .06, z * .06, sd) * 3.4 + .4) * sstep(13, 26, d) * dry; for (const [cx, cz, R] of cr) { const t = Math.hypot(x - cx, z - cz) / R; if (t < 1.4) h += (t < .85 ? (t * t - .72) * R * .3 : R * .085 * (1 - Math.abs(t - 1) / .4)) * dry; } h += (ridged(x * .017 + sd, z * .017, 5) * 27 - 6) * sstep(52, 118, d) * W.relief; h = lerp(BASE, h, sstep(9, 15, d)); h = lerp(BASE, h, sstep(3.5, 7.5, Math.hypot(x - PAD.x, z - PAD.z))); HG[o] = h; }
  const pos = new Float32Array(SPAN * SPAN * 3), uv = new Float32Array(SPAN * SPAN * 2), c = new Float32Array(SPAN * SPAN * 3), idx = new Uint32Array(SEG * SEG * 6), t = new THREE.Color(), P = Object.fromEntries(['low', 'mid', 'high', 'rock', 'shal'].map(n => [n, col(W[n])]));
  for (let j = 0, o = 0; j < SPAN; j++) for (let k = 0; k < SPAN; k++, o++) { const x = k * CELL - SIZE / 2, z = j * CELL - SIZE / 2, y = HG[o]; pos.set([x, y, z], o * 3); uv.set([x / 5, z / 5], o * 2); const n = fbm(x * .08, z * .08, sd + 3, 3) + .5, sl = 1 - HN(x, z).y; t.copy(P.low).lerp(P.mid, clamp(n * 1.1, 0, 1)).lerp(P.high, sstep(9, 30, y + n * 8)); t.lerp(P.rock, sstep(.14, .36, sl + n * .05)); if (W.glow) t.lerp(P.shal, (1 - sstep(.2, 1.3, y)) * W.glow * .8); t.multiplyScalar(.86 + n * .28); c.set([t.r, t.g, t.b], o * 3); }
  for (let j = 0, o = 0; j < SEG; j++) for (let k = 0; k < SEG; k++) { const a = j * SPAN + k, b = a + SPAN; idx[o++] = a; idx[o++] = b; idx[o++] = a + 1; idx[o++] = b; idx[o++] = b + 1; idx[o++] = a + 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); const ter = new THREE.Mesh(g, pbr('#fff', { map: W.crat || W.glow ? NM.rock : NM.soil, vertexColors: true, roughness: .93, scale: 1.2 })); ter.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    float nd=length(vViewPosition);normal=normalize(normal+tbn*vec3((texture2D(normalMap,vNormalMapUv*5.7).xy*2.-1.)*.8*smoothstep(38.,6.,nd)+(texture2D(normalMap,vNormalMapUv*.21).xy*2.-1.)*.5,0.));`); }; ter.receiveShadow = true; ter.renderOrder = 5; surf.add(ter);
  // liquid
  const lg = new THREE.PlaneGeometry(130, 96, 80, 60).rotateX(-Math.PI / 2).translate(0, 0, -42), lp = lg.attributes.position, dep = new Float32Array(lp.count); for (let k = 0; k < lp.count; k++) dep[k] = WATER - H(lp.getX(k), lp.getZ(k)); lg.setAttribute('dep', new THREE.BufferAttribute(dep, 1)); water.geometry.dispose(); water.geometry = lg; const wu = water.material.uniforms; wu.deep.value.set(W.deep); wu.shal.value.set(W.shal); wu.glow.value = W.liq === 'lava' ? 1 : 0; wu.ice.value = W.liq === 'ice' ? 1 : 0; wu.rough.value = { ice: .16, haze: 1, lava: .7 }[W.liq] || .06; water.visible = W.liq !== 'dry'; if (W.cloudy || W.sky) surf.add(surf.userData.deck = cloudDeck(W, i));
  // flora and loose rocks
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V3(), s = V3(), scatter = (geo, mat, n, lo, hi, size, sink, tints) => { const im = new THREE.InstancedMesh(geo, mat, n); let k = 0; for (let a = 0; a < n * 12 && k < n; a++) { const an = r() * 6.283, d = lo + r() ** 1.4 * (hi - lo), x = Math.cos(an) * d, z = Math.sin(an) * d, y = H(x, z); if (y < 1 || HN(x, z).y < .7 || Math.hypot(x - PAD.x, z - PAD.z) < 7 || z > 2 && Math.abs(x) < 9 && z < 20) continue; const w = size(); m.compose(p.set(x, y - sink * w, z), q.setFromEuler(e.set((r() - .5) * .16, r() * 6.283, (r() - .5) * .16)), s.set(w, w * (.8 + r() * .5), w)); im.setMatrixAt(k, m); im.setColorAt(k++, t.set(tints[r() * tints.length | 0]).multiplyScalar(.8 + r() * .4)); } im.count = k; im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); surf.add(im); };
  const cry = W.flora === 'shard'; scatter(FLORA[W.flora](), pbr('#fff', { map: cry ? NM.metal : NM.rock, vertexColors: W.flora === 'cap' || cry, roughness: cry ? .12 : .7, scale: cry ? .3 : 1, ...(cry ? { emissive: col(W.fl[0]), emissiveIntensity: .22 } : {}) }), 130, 14, 80, () => .5 + r() ** 2 * 1.7, .1, W.fl); scatter(FLORA.rock(), pbr('#fff', { map: NM.rock, roughness: .9, scale: 1.3 }), 170, 10, 95, () => .18 + r() ** 4 * 2.4, .25, [W.rock, W.high]);
  // neighbours hang in the sky: the world you came from, and the next one
  const nb = [i - 1, Math.min(i + 1, N - 1)].filter(k => k !== i), sk = []; nb.forEach((k, a) => { paintMaps(k); const b = planetMesh(k, a ? 44 : 62); b.position.set(a ? 235 : -330, a ? 208 : 200, a ? -640 : -560); b.userData.ball.rotation.y = 3.4; surf.add(b); sk.push(b); }); surf.userData.bodies = sk;
}
// the cloud layer the ship drops through: a stack of slices of the same 3D noise that fills the sky and the Milky Way
function cloudDeck(W, i) {
  const n = QUAL.q ? 12 : 7, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(130, 130).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { vol: { value: cloudTex }, k: { value: 0 }, air: { value: col(W.air).lerp(col('#fff'), .55) }, time: U.time, sd: { value: i * .31 } }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `precision highp sampler3D;varying vec3 vW;uniform sampler3D vol;uniform float k,time,sd;uniform vec3 air;float d(vec3 p){return textureLod(vol,p,0.).r*.6+textureLod(vol,p*2.7+.2,0.).r*.28+textureLod(vol,p*7.1,0.).r*.12;}void main(){vec3 p=vec3(vW.xz*.0075,vW.y*.016)+vec3(time*.004,sd,0.);float n=d(p),r=length(vW.xz-vec2(${PAD.x.toFixed(1)},${PAD.z.toFixed(1)}));float a=smoothstep(.44,.8,n)*smoothstep(64.,26.,r)*k*.34;if(a<.004)discard;float l=clamp(.55+(n-d(p+vec3(-.012,.008,.02)))*2.6,.12,1.);gl_FragColor=vec4(air*l*.85,a);
      #include <colorspace_fragment>
    }` }), n), q = new THREE.Matrix4(); for (let k = 0; k < n; k++) m.setMatrixAt(k, q.makeTranslation(0, BASE + 11 + k * 9 / n, 0)); m.frustumCulled = false; m.renderOrder = 6; return m;
}
function buildWater() {
  mirrorRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U, refl: { value: mirrorRT.texture }, nm: { value: NM.water }, tm: { value: new THREE.Matrix4() }, deep: { value: col('#000') }, shal: { value: col('#fff') }, glow: { value: 0 }, ice: { value: 0 }, rough: { value: .06 } },
    vertexShader: `attribute float dep;uniform mat4 tm;varying vec4 vR;varying vec3 vW;varying float vDep;
      #include <fog_pars_vertex>
      void main(){vDep=dep;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=tm*w;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D refl,nm;uniform vec3 deep,shal,sunCol,sunDir;uniform float time,glow,ice,rough;varying vec4 vR;varying vec3 vW;varying float vDep;
      #include <fog_pars_fragment>
      void main(){if(vDep<-.25)discard;vec2 p=vW.xz;float tm_=time*(1.-ice);vec3 n=texture2D(nm,p*.045+tm_*vec2(.012,.008)).xyz+texture2D(nm,p*.11-tm_*vec2(.015,.006)).xyz-1.;n.xy*=mix(1.,.05,ice);float veins=0.;if(ice>.5){vec2 w=(texture2D(nm,p*.013).xy-.5)*3.2+(texture2D(nm,p*.09).xy-.5)*.5;for(int i=0;i<7;i++){float a=float(i)*1.93+.4;vec2 k=vec2(cos(a),sin(a));float x=dot(p+w*(1.+.4*float(i%3)),k)/(13.+float(i)*5.)+float(i)*.37;float e=abs(fract(x)-.5)*(13.+float(i)*5.),g=fwidth(x)*(13.+float(i)*5.);veins=max(veins,smoothstep(.045+g,0.,abs(e))*smoothstep(.42,.6,texture2D(nm,p*.017+float(i)*.13).x+.08)*min(1.,.09/(g+.02)));}}
        n=normalize(vec3(n.x*.55,1.,n.y*.55));vec3 v=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);
        vec2 uv=vR.xy/vR.w+n.xz*.09*min(1.,12./dist+.25);vec3 r=textureLod(refl,uv,rough*5.+clamp(dist*.03,0.,2.)*(1.-ice*.6)).rgb;float f=mix(.04,.3,ice)+mix(.96,.7,ice)*pow(1.-max(dot(n,v),0.),4.);f*=1.-rough*.55;
        float d=clamp(vDep/5.,0.,1.);vec3 c=mix(shal,deep,sqrt(d))*.75;c=mix(c,r,clamp(f*1.05+.12,0.,.92));
        c+=sunCol*pow(max(dot(reflect(-sunDir,n),v),0.),240.)*2.2;c+=mix(deep,shal,pow(clamp(n.x*2.2+.5,0.,1.),2.))*glow*1.5;float foam=smoothstep(.34,.0,vDep+sin(time*1.1+p.x*.5+p.y*.4)*.09+n.x*.25);foam*=1.-ice;c=mix(c,vec3(.7,.8,.86)*.7,veins*.6);c=mix(c,vec3(.72),foam*.35);
        gl_FragColor=vec4(c,mix(.35,1.,smoothstep(-.1,1.1,vDep)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })); water.position.y = WATER; GROUND.add(water);
}
// compile what a landing needs while the student is still in space, so touching down never freezes the picture
let warmed = false; function warmGround() {
  if (warmed || GROUND.visible) return; warmed = true; buildSurface(Math.min(nextStop(), N - 1)); const all = [], see = { transparent: true, opacity: .5 };
  // one stand-in for each kind of material the lesson models use; never drawn, but their shaders stay ready
  for (const o of [{}, { map: NM.metal }, { ...see }, { ...see, map: NM.metal }, { vertexColors: true, side: THREE.DoubleSide }, { side: THREE.DoubleSide }, { ...see, side: THREE.DoubleSide }]) for (const many of [0, 1]) { const g = new THREE.SphereGeometry(1, 3, 2); if (o.vertexColors) g.setAttribute('color', g.attributes.position); const m = many ? new THREE.InstancedMesh(g, pbr('#fff', o), 1) : new THREE.Mesh(g, pbr('#fff', o)); m.visible = false; GROUND.add(m); }
  SPACE.visible = false; GROUND.visible = true; for (const rt of [null, mirrorRT]) { renderer.setRenderTarget(rt); all.push(renderer.compileAsync(scene, camera)); } SPACE.visible = true; GROUND.visible = false; // with the lamps of the landing site; the mirror needs its own version of each shader
  const sc = new THREE.Scene(); sc.add(new THREE.Mesh(quad.geometry, cloudMat)); renderer.setRenderTarget(cloudRT); all.push(renderer.compileAsync(sc, quadCam)); renderer.setRenderTarget(null); return Promise.all(all);
}
// planar reflection: mirror the camera in the water plane and clip everything below it
const mCam = new THREE.PerspectiveCamera(), _p = V3(), _q = V3(), _m = new THREE.Matrix4(), _pl = new THREE.Plane(), _v4 = new THREE.Vector4(), _qq = new THREE.Vector4();
function renderMirror() {
  camera.updateMatrixWorld(); _p.setFromMatrixPosition(camera.matrixWorld); if (_p.y < WATER) return;
  _q.set(0, 0, -1).transformDirection(camera.matrixWorld); mCam.position.set(_p.x, 2 * WATER - _p.y, _p.z); mCam.up.set(0, 1, 0).transformDirection(camera.matrixWorld); mCam.up.y *= -1;
  _q.y *= -1; mCam.lookAt(_q.add(mCam.position)); mCam.far = camera.far; mCam.near = camera.near; mCam.updateMatrixWorld(); mCam.matrixWorldInverse.copy(mCam.matrixWorld).invert(); mCam.projectionMatrix.copy(camera.projectionMatrix); mCam.projectionMatrix.elements[8] *= -1; // the mirrored camera is left-handed, so an off-centre view flips
  water.material.uniforms.tm.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mCam.projectionMatrix).multiply(mCam.matrixWorldInverse);
  _pl.setFromNormalAndCoplanarPoint(UP, _p.set(0, WATER - .05, 0)).applyMatrix4(mCam.matrixWorldInverse); _v4.set(_pl.normal.x, _pl.normal.y, _pl.normal.z, _pl.constant);
  const e = mCam.projectionMatrix.elements; _qq.set((Math.sign(_v4.x) + e[8]) / e[0], (Math.sign(_v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); _v4.multiplyScalar(2 / _v4.dot(_qq)); e[2] = _v4.x; e[6] = _v4.y; e[10] = _v4.z + 1; e[14] = _v4.w; mCam.projectionMatrixInverse.copy(mCam.projectionMatrix).invert();
  const hide = [water, FX.points].filter(Boolean), was = hide.map(o => o.visible); hide.forEach(o => o.visible = false); sky.material.uniforms.mirror.value = 1;
  renderer.setRenderTarget(mirrorRT); renderer.clear(); renderer.render(scene, mCam); renderer.setRenderTarget(null);
  sky.material.uniforms.mirror.value = 0; hide.forEach((o, i) => o.visible = was[i]);
}

function initWorld() {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 190 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05;
  buildSky(); buildSpace(); buildWater();
}
// switch between flying among the planets and standing on one
function showGround(i) { FX.first = 1; buildSurface(i); const W = worldOf(i); SPACE.visible = false; GROUND.visible = true; U.air.value.set(W.air); U.amt.value = W.amt; cloudMat.uniforms.cover.value = (W.cloudy || W.sky || 0) * .62; sky.material.uniforms.cloudOn.value = cloudMat.uniforms.cover.value > 0 ? 1 : 0; cloudMat.uniforms.off.value.set(.21 + i * .37, .43, .17 + i * .23); scene.fog.color.set(W.air).multiplyScalar(.17 * Math.min(1, W.amt + .1)); scene.fog.near = 55; scene.fog.far = 330 / Math.max(W.amt, .3); hemi.color.set(W.air).lerp(col('#dfe8f2'), .6); hemi.groundColor.set(W.low); hemi.intensity = .6; sun.color.set('#fff1dc'); setEnv('#26323c', col(W.air).lerp(col('#6f7f8f'), .5), W.low, .75); rim.value = .12; }
function showSpace() { FX.first = 1; SPACE.visible = true; GROUND.visible = false; U.amt.value = 0; sky.material.uniforms.cloudOn.value = 0; scene.fog.near = 1e5; scene.fog.far = 2e5; hemi.color.set('#5f7fa8'); hemi.groundColor.set('#0a0e16'); hemi.intensity = .045; setEnv('#010309', '#02050d', '#010207', .8, 1.6); rim.value = 1; }

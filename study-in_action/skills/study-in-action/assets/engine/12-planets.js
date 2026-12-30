// ---------- planet maps drawn on the GPU, Earth from NASA imagery, atmosphere and cloud shells ----------
// Every map is painted once from 3D noise on the sphere, so there is no seam, no pinched pole and nothing added to the file.
const GEN = `precision highp float;precision highp int;precision highp sampler3D;varying vec2 vUv;uniform int pass;uniform vec3 s,low,mid,high,rock,deep,shal;uniform sampler2D src;uniform sampler3D vol,rnd;uniform vec2 px;
vec3 h3(vec3 p){return texelFetch(rnd,ivec3(floor(p))&63,0).xyz;}
float gn(vec3 p){vec3 i=floor(p),f=p-i;return textureLod(rnd,(i+f*f*f*(f*(f*6.-15.)+10.)+.5)/64.,0.).w*1.7-.85;} // one lookup does the work of eight hashes, and compiles fast everywhere
const mat3 RO=mat3(.0,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fb(vec3 p,int o){float a=.5,r=0.;for(int i=0;i<o;i++){r+=a*gn(p);p=RO*p*2.03+3.7;a*=.5;}return r;}
float rg(vec3 p,int o){float a=.5,r=0.;for(int i=0;i<o;i++){float n=1.-abs(gn(p))*2.;r+=a*n*n;p=RO*p*2.07+1.9;a*=.5;}return r;}
vec3 wp(vec3 p){return vec3(fb(p,4),fb(p+17.3,4),fb(p-9.1,4));}
float ln(vec3 p,float w){return 1.-smoothstep(0.,w,abs(gn(p)));}
float vo(vec3 p){p=p*48.+.5;vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(vol,(i+f-.5)/48.,0.).r;} // the engine's cloud volume, smoothed
vec2 cr(vec3 d,float k,float dens){vec3 p=d*k,i=floor(p);vec2 o=vec2(0.);float wob=1.+gn(d*k*3.)*.12;for(int n=0;n<27;n++){vec3 c=i+vec3(n%3,(n/3)%3,n/9)-1.,h=h3(c+floor(s*7.));vec3 q=c+.5+(h.zxy-.5)*.7;float l=length(q),R=(.12+.34*h.y*h.y)/k,r=length(d-q/l)/R*wob,on=step(h.x,dens)*step(abs(l-k),.5)*step(r,3.);
  o.x+=on*R*((r<1.?(max(r*r,.18)-1.)*.42:0.)+.13*exp(-pow(abs(r-1.02)*(r<1.?7.:3.),2.)));o.y+=on*exp(-r*1.7)*step(.72,h.z);}return o;}
vec3 spin(vec3 d,vec3 a,float w,float k){float r=length(d-a)/w,t=k*exp(-r*1.6)*step(r,5.);return d*cos(t)+cross(a,d)*sin(t)+a*dot(a,d)*(1.-cos(t));}
float sky(vec3 d,float cover,float cyc){vec3 e=d;
  e=spin(e,normalize(vec3(.5,.42,.75)),.2,5.*cyc);e=spin(e,normalize(vec3(-.8,-.38,.45)),.24,-5.*cyc);e=spin(e,normalize(vec3(.2,-.5,-.85)),.19,-5.*cyc);e=spin(e,normalize(vec3(-.4,.5,-.75)),.22,5.*cyc);
  vec3 w=wp(e*1.9+s);float n=(vo(e*vec3(.28,.4,.28)+s*.13+w*.12)-.5)*.7+fb(e*vec3(2.6,4.4,2.6)+w*1.5+s,7)*1.05+fb(e*8.+w*3.,6)*.75+(rg(d*vec3(17.,24.,17.)+w*5.,5)-.45)*.42+fb(d*70.+w*9.,3)*.3;n+=.1*sin(asin(clamp(d.y,-1.,1.))*6.5+1.4);float a=smoothstep(.4-cover,1.15-cover,n+.24);return a*(.72+.28*smoothstep(.0,.9,a+fb(d*31.+w*6.,4)));}
void paint(vec3 d,vec2 uv,out float h,out vec3 c,out float em,out float ro,out float cl){h=0.;c=mid;em=0.;ro=.95;cl=-1.;
  #WORLD
}
void main(){
  if(pass<2){float lo=vUv.x*6.2831853,la=(vUv.y-.5)*3.14159265;vec3 d=vec3(-cos(lo)*cos(la),sin(la),sin(lo)*cos(la)),c;float h,em,ro,cl;paint(d,vUv,h,c,em,ro,cl);gl_FragColor=pass==0?vec4(pow(clamp(c,0.,1.),vec3(.4545)),clamp(em,0.,1.)):vec4(h,ro,cl,1.);}
  else{vec4 m=texture2D(src,vUv);float L=texture2D(src,vUv-vec2(px.x,0.)).x,R=texture2D(src,vUv+vec2(px.x,0.)).x,D=texture2D(src,vUv-vec2(0.,px.y)).x,T=texture2D(src,vUv+vec2(0.,px.y)).x;float k=max(cos((vUv.y-.5)*3.14159265),.06);
    vec3 n=normalize(vec3((L-R)/(2.*px.x*6.2831853*k),(D-T)/(2.*px.y*3.14159265),1.));gl_FragColor=vec4(n.xy*.5+.5,m.y,m.z<0.?clamp(.5+m.x*12.,0.,1.):m.z);}
}`;
const PAINT = {
  earth: `c=pow(texture2D(day,uv).rgb,vec3(2.2));float w=texture2D(wat,uv).r;h=(1.-w)*texture2D(hgt,uv).r*.011;float li=texture2D(nig,uv).r;em=pow(li*smoothstep(.016,.07,li),.7);ro=mix(.95,.1,w);cl=texture2D(clo,uv).r;`,
  desert: `vec3 w=wp(d*1.5+s);float b=fb(d*1.7+s+w*.6,8),da=smoothstep(-.02,.2,fb(d*1.35-s+w*.7,7)+.04);float cz=smoothstep(-.25,.25,fb(d*1.1+s*4.,4));vec2 k=cr(d,5.,.08)+cr(d,11.,.16)*cz+cr(d,24.,.24)*cz+cr(d,52.,.32)*cz;h=b*.034+k.x*.6;
    float q=abs(fb(d*vec3(.8,2.4,.8)+s*1.7+w*.3,6)),ca=(1.-smoothstep(.004,.05,q))*smoothstep(.42,.12,abs(d.y-.06))*smoothstep(-.1,.12,gn(d*1.1+s*3.));h-=ca*.02;
    c=mix(mid,high,smoothstep(-.18,.3,fb(d*2.6+w,7)));c=mix(c,low,da*.85);c*=.86+fb(d*19.+w*4.,5)*.7+k.y*.12;c=mix(c,rock,ca*.75);float ic=smoothstep(0.,.02,(d.y>0.?d.y-.915:-d.y-.955)+fb(d*7.+s,6)*.09);c=mix(c,vec3(.86,.87,.88),ic);`,
  ice: `vec3 w=wp(d*1.6+s);float a=0.,st=0.,rd=0.;for(int i=0;i<26;i++){vec3 q=normalize(h3(vec3(float(i)*3.+1.,s.x*5.,9.))*2.-1.+1e-3),z=h3(vec3(float(i)*5.+2.,s.y*5.,3.));float wd=.0035+.011*z.x*z.x,x=dot(d,q)-(z.y-.5)*1.1+dot(w,q.yzx)*.13+gn(d*5.+q*9.)*.012,m=smoothstep(-.12,.16,gn(d*1.3+q*7.)+.05);float c1=exp(-x*x/(wd*wd))*m;a=max(a,c1);st=max(st,exp(-x*x/(wd*wd*22.))*m*(.3+.7*z.z));rd=max(rd,exp(-pow(abs(abs(x)-wd*1.9)/(wd*.8),2.))*m);}
    float ch=smoothstep(.1,.24,fb(d*2.3+s*3.,7)),fi=ln(d*13.+w*2.,.05)*.35+ln(d*23.+w*3.,.07)*.25;vec2 k=cr(d,9.,.07);h=rd*.003-a*.002+fb(d*34.,4)*.0014*(1.+ch*4.)+k.x*.35-fi*.0008;c=mix(mid,high,smoothstep(-.25,.25,fb(d*3.+w,6)));c=mix(c,low,smoothstep(0.,.35,fb(d*1.2+s,6))*.7);
    float sn=.65+fb(d*19.+w*2.,5)*1.3;c=mix(c,rock,clamp((st*.42+a*.45+fi*.4+ch*.55)*sn,0.,.9));c=mix(c,vec3(.93),k.y*.4);ro=.45+st*.3;`,
  jungle: `vec3 w=wp(d*1.4+s);float b=fb(d*1.35+s+w*.95,9)+.05,sea=.015;float l=smoothstep(sea,sea+.006,b);h=max(b-sea,0.)*.045;float m=smoothstep(.12,.34,b),mo=fb(d*7.+w*2.,6);c=mix(low,mid,smoothstep(-.22,.25,mo));c=mix(c,high,smoothstep(.02,.26,fb(d*2.2-s,6))*.55);c=mix(c,rock,m*.7);c*=.82+fb(d*31.,4)*.8;
    float r=ln(d*5.+w*2.4+s,.012)*(1.-m)*l;vec3 o=mix(deep,shal,smoothstep(-.12,sea,b)*.55);c=mix(o,c,l);c=mix(c,deep*1.4,r*.75);ro=mix(.12,.95,l*(1.-r));cl=sky(d,.3,.5);`,
  lava: `vec3 w=wp(d*2.+s);vec3 p=d+w*.32;float ac=smoothstep(-.12,.24,fb(d*1.5+s*2.,5)),q=max(ln(p*3.1+s,.022),max(ln(p*6.3-s,.03)*.8,ln(p*12.7+s,.045)*.55));vec2 k=cr(d,8.,.22);float la=smoothstep(.31,.35,fb(d*3.4-s+w*.7,7));em=clamp(q*(.12+ac)*(.7+fb(d*21.,4))+la*.8*(.55+rg(p*16.,3)*.6),0.,1.);
    h=fb(d*3.+w,8)*.03+k.x*.7-q*.003;c=mix(low,mid,smoothstep(-.2,.25,fb(d*5.+w,6)));c=mix(c,high,smoothstep(.12,.36,fb(d*2.-s,6))*.7);c*=.75+fb(d*26.,4);c=mix(c,vec3(.16,.115,.05),smoothstep(.1,.35,fb(d*3.3+s*4.,5))*.35);`,
  moon: `vec3 w=wp(d*1.1+s);float m=smoothstep(-.03,.07,fb(d*1.05+s+w*.75,7)-.02);vec2 k=cr(d,3.,.16)+cr(d,6.,.34)+cr(d,13.,.6)+cr(d,27.,.62)*vec2(1.,.3)+cr(d,58.,.6)*vec2(1.,.1);h=k.x*mix(1.,.45,m)+fb(d*4.,7)*.018*(1.-m*.8);c=mix(mix(mid,high,smoothstep(-.2,.3,fb(d*3.+s,7))),low,m*.95);c*=.88+fb(d*23.,5)*.45;c+=k.y*.055;
    for(int i=0;i<5;i++){vec3 q=normalize(h3(vec3(float(i)*3.+1.,s.x*9.,4.))*2.-1.);float R=.05+.03*fract(float(i)*.37),r=length(d-q)/R;vec3 t=normalize(cross(q,vec3(.3,1.,.2)));float an=atan(dot(d,cross(q,t)),dot(d,t));float ry=pow(clamp(.5+gn(vec3(cos(an)*9.,sin(an)*9.,float(i)*5.)),0.,1.),3.)*3.4*exp(-r*.24)*step(.9,r)*(.7+fb(d*30.,3));c=mix(c,vec3(.62,.61,.59),clamp(ry,0.,.62)+.35*exp(-r*r*.8));h+=R*((r<1.?(max(r*r,.2)-1.)*.3:0.)+.1*exp(-pow(abs((r-1.)*4.),2.)));}`,
  coral: `vec3 w=wp(d*1.8+s);float b=fb(d*1.6+s+w*.8,8),r=rg(d*4.6+w*1.6+s,6),z=smoothstep(-.12,.16,b),re=smoothstep(.55,.72,r*(.55+z*.6));c=mix(deep,shal,z*.85+re*.12);c=mix(c,shal*1.25,smoothstep(.42,.6,r*(.55+z*.6))*.55);vec3 l=mix(mid,high,smoothstep(-.2,.3,fb(d*11.,5)));l=mix(l,low,smoothstep(.0,.3,fb(d*5.-s,5))*.8);c=mix(c,l,re*.92);c*=.92+fb(d*28.,4)*.35;h=re*.006+fb(d*24.,4)*.002*re;ro=mix(.1,.9,re);cl=sky(d,.12,.35)*.9;`,
  toxic: `vec3 p=d*vec3(1.,2.1,1.);for(int i=0;i<3;i++)p+=.34*vec3(gn(p*1.7+s),gn(p*1.7+s+9.)*.6,gn(p*1.7-s));float y=abs(d.y),v=fb(vec3(p.x*1.2,p.y*2.6-y*1.6,p.z*1.2)+s,8),f=fb(vec3(p.x*2.,p.y*13.,p.z*2.)-s,6);float t=clamp(.5+v*1.25+f*.38,0.,1.);c=mix(low,mid,smoothstep(.12,.52,t));c=mix(c,high,smoothstep(.45,.88,t));c=mix(c,high,smoothstep(.75,1.,y)*.45);h=v*.002;ro=1.;`,
  storm: `vec3 q=normalize(vec3(.62,-.24,.7)),ea=normalize(cross(vec3(0.,1.,0.),q)),no=cross(q,ea);vec2 e=vec2(dot(d,ea)/.29,dot(d,no)/.15);float r=dot(d,q)>0.?length(e):9.,sp=smoothstep(1.12,.86,r);float tw=3.4*exp(-r*r*1.1);vec2 e2=mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*e;
    float push=.055*exp(-pow(abs(r-1.25),2.)*5.)*sign(e.y)*step(r,4.);float y=d.y-push;vec3 u=vec3(d.x,y,d.z);float t=fb(u*vec3(4.,13.,4.)+s,6),ed=fb(u*vec3(9.,30.,9.)+t*3.,6),yy=y+t*.045+ed*.012;float b=gn(vec3(yy*6.5,s.x,2.))*1.5+gn(vec3(yy*14.,s.x,7.))*.8+gn(vec3(yy*31.,s.x,1.))*.4;b+=fb(vec3(d.x*3.,yy*60.,d.z*3.)+t*2.,4)*.55;
    c=mix(low,mid,smoothstep(-.55,.1,b));c=mix(c,high,smoothstep(.05,.6,b));c=mix(c,rock,smoothstep(.55,.95,abs(d.y))*.55);c*=.94+ed*.35;vec3 sc=mix(vec3(.42,.13,.06),vec3(.6,.3,.18),smoothstep(-.3,.3,fb(vec3(e2*2.4,3.),6)));c=mix(c,high*1.05,smoothstep(1.45,1.1,r)*.6);c=mix(c,sc,sp);h=(t+ed)*.0012;ro=1.;`,
  crystal: `vec3 w=wp(d*1.7+s);vec3 p=d+w*.2;float v=max(ln(p*3.3+s,.009),max(ln(p*6.9-s,.013)*.7,ln(p*14.+s,.02)*.4));v*=smoothstep(-.14,.12,fb(d*1.9-s,5));float pl=rg(d*2.3+w*.6+s,7);vec2 k=cr(d,5.,.22)+cr(d,17.,.35);h=pl*.045+k.x*.7+v*.002;c=mix(low,mid,smoothstep(.25,.62,pl));c=mix(c,high,smoothstep(.6,.85,pl)*.8);c=mix(c,rock,smoothstep(0.,.3,fb(d*1.3+s*2.,6))*.6);c*=.8+fb(d*22.,5)*.8;c=mix(c,vec3(.2,.42,.5),v*.55);em=v*.3;ro=.55-v*.2;`,
  ocean: `vec3 w=wp(d*1.6+s);float b=fb(d*1.5+s+w*.7,8),l=smoothstep(.258,.264,b);c=mix(deep,shal,smoothstep(.02,.26,b)*.7);c*=.9+fb(d*6.+w,5)*.5;vec3 g=mix(low,mid,smoothstep(.27,.31,b));c=mix(c,g,l);h=max(b-.26,0.)*.05;ro=mix(.1,.95,l);cl=sky(d,.24,1.);`,
};
let rndTex = null; const makeRnd = () => { const d = new Uint8Array(64 ** 3 * 4), r = rng(4242); for (let i = 0; i < d.length; i++) d[i] = r() * 256; const t = new THREE.Data3DTexture(d, 64, 64, 64); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
const MAPS = new Map(), mapQ = []; let earthTex = null, genRT = null;
const mapRT = w => { const t = new THREE.WebGLRenderTarget(w, w / 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping }); t.texture.anisotropy = 8; return t; };
const worldName = i => i < 0 ? 'earth' : LEVELS[i].world in WORLDS ? LEVELS[i].world : WORLD_ORDER[i % WORLD_ORDER.length];
function mapsOf(i) { let m = MAPS.get(i); if (!m) MAPS.set(i, m = { i, a: { value: null }, b: { value: null }, on: { value: 0 }, w: 0 }); return m; }
function paintMaps(i, ready, prep) { // colour + night glow, then height/roughness/cloud, then normals
  const m = mapsOf(i), w = QUAL.q ? 2048 : 1024, W = i < 0 ? {} : worldOf(i); if (m.w === w) return; if (!ready) { if (m.rw !== w) { m.oa = m.ra; m.ob = m.rb; m.rw = w; m.ra = mapRT(w); m.rb = mapRT(w); } } if (genRT?.width !== w) { genRT?.dispose(); genRT = new THREE.WebGLRenderTarget(w, w / 2, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }); }
  const r = rng(SEED + i * 71 + 5), c = k => ({ value: col(W[k] || '#888') }), tex = i < 0 ? 'uniform sampler2D day,nig,clo,wat,hgt;' : '', u = { pass: { value: 0 }, s: { value: V3(r() * 40, r() * 40, r() * 40) }, low: c('low'), mid: c('mid'), high: c('high'), rock: c('rock'), deep: c('deep'), shal: c('shal'), src: { value: null }, vol: { value: cloudTex }, rnd: { value: rndTex ||= makeRnd() }, px: { value: new THREE.Vector2(1 / w, 2 / w) } }; if (i < 0) for (const [k, n] of [['day', 'day'], ['nig', 'night'], ['clo', 'clouds'], ['wat', 'water'], ['hgt', 'height']]) u[k] = { value: earthTex?.[n] || null };
  const mat = ready?.mat || new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: GEN.replace('varying vec2 vUv;', 'varying vec2 vUv;' + tex).replace('#WORLD', PAINT[worldName(i)]) });
  if (prep) { renderer.setRenderTarget(m.ra); const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); const p = renderer.compileAsync(sc, camera); renderer.setRenderTarget(null); return p.then(() => mat); }
  Object.assign(mat.uniforms, u); runQuad(mat, m.ra); u.pass.value = 1; runQuad(mat, genRT); u.pass.value = 2; u.src.value = genRT.texture; runQuad(mat, m.rb); mat.dispose(); m.a.value = m.ra.texture; m.b.value = m.rb.texture; m.on.value = 1; m.w = w; m.oa?.dispose(); m.ob?.dispose(); m.oa = m.ob = null;
}
function queueMaps() { mapQ.length = 0; const n = nextStop(); [-1, ...LEVELS.keys()].sort((a, b) => Math.abs(a - n) - Math.abs(b - n)).forEach(i => mapQ.push(i)); }
let painting = false; const paintNext = () => { if (painting) return; while (mapQ.length) { const i = mapQ.shift(), w = QUAL.q ? 2048 : 1024; if (mapsOf(i).w === w) continue; painting = true; paintMaps(i, null, true).then(mat => { painting = false; if (mapsOf(i).w !== w && w === (QUAL.q ? 2048 : 1024)) paintMaps(i, { mat }); }, () => { painting = false; }); return; } }; // shaders compile in the background, so flight never stutters
async function loadEarth() { const src = window.SIA_EARTH || {}, out = {}; await Promise.all(Object.entries(src).map(async ([k, v]) => { const im = new Image(); im.src = v; await im.decode(); const t = new THREE.Texture(im); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; out[k] = t; })); earthTex = out; }

// ---- one shader lights every planet: hard sun, soft terminator, night glow, sea glint, cloud shadows, haze at the limb ----
const PV = `varying vec2 vUv;varying vec3 vN,vT,vB,vW;uniform sampler2D mb;uniform float relief,grow,on;void main(){vUv=uv;vec3 n=normalize(position);vN=normalize(mat3(modelMatrix)*n);vec3 t=vec3(n.z,0.,-n.x);t=length(t)<1e-4?vec3(1,0,0):normalize(t);vT=normalize(mat3(modelMatrix)*t);vB=cross(vN,vT);vec3 p=position*grow;if(relief>0.)p*=1.+relief*(texture2D(mb,uv).a-.5)*on;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
function planetMat(i) {
  const m = mapsOf(i), W = i < 0 ? { air: '#4f9dff', amt: 1, mid: '#1a3a5a', cloudy: 1 } : worldOf(i); return new THREE.ShaderMaterial({ uniforms: { ma: m.a, mb: m.b, on: m.on, flat_: { value: col(W.mid) }, relief: { value: W.cloudy || W.gas ? 0 : .012 }, grow: { value: 1 }, air: { value: col(W.air) }, amt: { value: W.amt }, sunDir: U.sunDir, cu: cloudTurn, cloudy: { value: W.cloudy ? 1 : 0 }, glow: { value: i < 0 ? 0 : W.glow || 0 }, city: { value: i < 0 ? 1 : 0 }, em: { value: col(W.glowC || '#ff6a1c') }, fl: { value: new THREE.Vector4() }, time: U.time }, vertexShader: PV,
    fragmentShader: `varying vec2 vUv;varying vec3 vN,vT,vB,vW;uniform sampler2D ma,mb;uniform vec3 flat_,air,sunDir,em;uniform float on,amt,cu,cloudy,glow,city,time;uniform vec4 fl;
      void main(){vec4 A=texture2D(ma,vUv),B=texture2D(mb,vUv);vec3 c=mix(flat_*.6,pow(A.rgb,vec3(2.2)),on);vec2 k=(B.xy*2.-1.)*on;vec3 N=normalize(vN),v=normalize(cameraPosition-vW),n=normalize(N+normalize(vT)*k.x+normalize(vB)*k.y);
        float g=dot(N,sunDir),l=max(dot(n,sunDir),0.)*smoothstep(-.03,.12,g);vec3 su=mix(vec3(1.,.62,.4),vec3(1.,.965,.92),smoothstep(-.02,.22,g+.16*(1.-amt)))*3.;
        float cs=0.;if(cloudy>.5){vec2 q=vec2(dot(sunDir,vT)/max(cos((vUv.y-.5)*3.1416),.15),dot(sunDir,vB)*2.)*.0016;cs=texture2D(mb,vUv+q+vec2(cu,0.)).a*on;}
        vec3 o=c*su*l*(1.-.62*cs)*.62+c*air*.012*amt;float sea=(1.-smoothstep(.14,.4,B.z))*on;vec3 h=normalize(v+sunDir);o+=su*sea*(1.-cs)*smoothstep(0.,.15,g)*vec3(1.,.9,.74)*(pow(max(dot(n,h),0.),420.)*.32+pow(max(dot(n,h),0.),60.)*.05);
        float nt=smoothstep(.06,-.14,g);o+=city*A.a*nt*(1.-cs*.8)*mix(vec3(1.,.46,.13),vec3(1.,.74,.4),A.a)*2.2*on;o+=glow*A.a*A.a*mix(em*.7,vec3(1.,.72,.3),A.a*A.a*.7)*(1.6+.25*sin(time*.6+vUv.x*40.))*on;
        o+=fl.w*nt*vec3(.62,.74,1.)*exp(-dot(normalize(position_)-fl.xyz,normalize(position_)-fl.xyz)*46.)*(.35+A.g);
        float ri=pow(1.-max(dot(N,v),0.),3.4);o=mix(o,air*su*.36*smoothstep(-.12,.45,g),clamp(ri*amt*1.05,0.,.85));gl_FragColor=vec4(o,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace(/position_/g, 'vP').replace('varying vec2 vUv;', 'varying vec2 vUv;varying vec3 vP;') });
}
const cloudTurn = { value: 0 };
function cloudShell(i, r) { const m = mapsOf(i), c = i < 0 ? '#ffffff' : worldOf(i).cloudC || '#f4f6f8'; const o = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { mb: m.b, on: m.on, relief: { value: 0 }, grow: { value: 1.011 }, sunDir: U.sunDir, cu: cloudTurn, tone: { value: col(c) }, fl: { value: new THREE.Vector4() } }, vertexShader: PV,
  fragmentShader: `varying vec2 vUv;varying vec3 vN,vT,vB,vW;uniform sampler2D mb;uniform vec3 sunDir,tone;uniform float on,cu;void main(){vec2 u=vUv+vec2(cu,0.);float a=texture2D(mb,u).a*on;if(a<.01)discard;vec3 N=normalize(vN);float g=dot(N,sunDir);vec2 q=vec2(dot(sunDir,vT),dot(sunDir,vB))*.0022;float th=texture2D(mb,u+q).a;float sh=clamp(1.-(th-a)*1.5-(1.-a)*.22,.3,1.2);
    vec3 su=mix(vec3(1.,.66,.46),vec3(1.,.97,.94),smoothstep(-.06,.16,g))*1.5;float l=smoothstep(-.06,.5,g);gl_FragColor=vec4(tone*su*l*sh+tone*vec3(.006,.009,.016),min(a*1.05,.97));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` })); o.renderOrder = 1; return o; }
const airShell = (r, c, k = 1, R = r * 1.034) => { const o = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: col(c) }, sunDir: U.sunDir, k: { value: k }, r: { value: r }, R: { value: R } }, vertexShader: 'varying vec3 vW,vC;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vC=modelMatrix[3].xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  // a thin line of light: how close the line of sight passes to the ground decides how much air it crosses
  fragmentShader: `uniform vec3 c,sunDir;uniform float k,r,R;varying vec3 vW,vC;void main(){vec3 v=normalize(vW-cameraPosition),o=cameraPosition-vC,q=o-v*dot(o,v);float b=length(q),a=clamp((b-r)/(R-r),0.,1.),e=(exp(-a*4.2)-.015)*(1.-a);float s=dot(q/b,sunDir),l=smoothstep(-.42,.3,s)*(1.+1.6*pow(max(dot(v,sunDir),0.),5.));vec3 t=mix(c,vec3(1.),.45*exp(-a*9.)*l);t=mix(t,vec3(1.,.5,.25),.35*smoothstep(.18,-.1,s)*smoothstep(-.4,-.1,s)*exp(-a*7.));gl_FragColor=vec4(t*max(e,0.)*l*k*1.5,1.);
    #include <colorspace_fragment>
  }` })); o.renderOrder = 2; return o; };
function planetMesh(i, r) { // i = -1 is Earth
  const W = i < 0 ? null : worldOf(i), o = new THREE.Group(), b = new THREE.Mesh(new THREE.SphereGeometry(r, 144, 96), planetMat(i)); b.material.vertexShader = PV.replace('varying vec2 vUv;', 'varying vec2 vUv;varying vec3 vP;').replace('vUv=uv;', 'vUv=uv;vP=normalize(position);'); o.add(b); o.userData.ball = b; o.userData.i = i;
  if (!W || W.cloudy) { const c = cloudShell(i, r); b.add(c); o.userData.clouds = c; } if (!W || W.amt > .05) o.add(airShell(r, W ? W.air : '#3f8fff', W ? Math.min(1.1, .25 + W.amt) : 1.25)); return o;
}

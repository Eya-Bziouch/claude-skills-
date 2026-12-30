// ---------- lessons, activities, quizzes, star map, notes, mission briefing ----------
const UI = { mode: 'title', lv: -1, step: 0, quiz: null, near: -1, onPick: null, fast: REDUCED, baseFuel: 0, landT: 0 };
const panel = $('#panel'), pBody = $('#pbody'), pFoot = $('#pfoot'), speech = $('#speech');
let sayT = 0;
function say(text, hold = 6) { if (!text) return; speech.querySelector('p').innerHTML = inline(text); speech.classList.add('on'); pilot.talk = Math.min(4, 1 + text.length * .03); sayT = hold + text.length * .045; $('#live').textContent = speech.querySelector('p').textContent; }
const btn = (label, cls, fn) => { const b = el('button', cls, esc(label)); b.type = 'button'; b.onclick = fn; return b; };
const planetSVG = (c, on, n) => `<svg viewBox="0 0 28 28" aria-hidden="true">${on ? `<circle cx="14" cy="14" r="12" fill="${c}"/>` : '<circle cx="14" cy="14" r="11" fill="none" stroke="currentColor" stroke-width="1.8"/>'}<text x="14" y="18.6" text-anchor="middle" font-size="13" font-weight="700" fill="${on ? '#fff' : 'currentColor'}">${n}</text></svg>`;
const stars = n => `<span class="stars" aria-label="${n}/3">${[1, 2, 3].map(i => `<svg viewBox="0 0 20 20" class="${i <= n ? 'on' : ''}" aria-hidden="true"><path d="M10 1.5l2.6 5.6 6 .7-4.5 4.100 1.300 6L10 14.900 4.600 17.900l1.300-6L1.400 7.800l6-.7z"/></svg>`).join('')}</span>`;
// darken a level colour until white text on it reaches a 4.5:1 contrast
const mix = (hex, k) => { const c = col(hex), d = col('#0d1b24'); c.lerp(d, k); for (let i = 0; i < 20 && .2126 * c.r + .7152 * c.g + .0722 * c.b > .183; i++) c.lerp(d, .08); return '#' + c.getHexString(); };

function drawHUD() {
  $('#worlds').innerHTML = ''; LEVELS.forEach((l, i) => { const b = btn('', 'wd' + (isDone(i) ? ' done' : i === nextLevel() ? ' now' : isOpen(i) ? '' : ' lock'), () => openMap()); b.innerHTML = planetSVG(mix(levelColor(i), .1), isDone(i), i + 1); b.setAttribute('aria-label', `${i + 1}. ${l.title}: ${isDone(i) ? S.done : isOpen(i) ? S.open : S.locked}`); b.title = l.title; $('#worlds').append(b); });
  const all = nextLevel() < 0; $('#ride').textContent = !HAS3D ? (all ? S.final : S.enter + ': ' + LEVELS[nextLevel()].title) : all ? S.core : nextLevel() === save.at ? `${S.enter}: ${plain(inline(LEVELS[save.at].title))}` : S.ride; $('#ride').hidden = HAS3D && (JP.on || UI.near >= 0 && UI.near === nextStop()); $('#ride').className = UI.near >= 0 && HAS3D ? 'ghost' : 'primary'; $('#hud').hidden = UI.mode !== 'space'; $('#stick').hidden = !(HAS3D && COARSE && UI.mode === 'space'); $('#marks').hidden = UI.mode !== 'space';
}
let fuelShown = ''; function drawFuel() { const p = Math.round(FUEL.shown * 100), k = p + '|' + (FUEL.v < .15); if (k === fuelShown) return; fuelShown = k; $('#fuel output').textContent = p + '%'; $('#fuel').classList.toggle('low', FUEL.v < .15); [...$('#tank').children].forEach((e, i) => e.style.setProperty('--f', clamp(p / 10 - i, 0, 1))); }
function setMode(m) { UI.mode = m; document.body.dataset.mode = m; drawHUD(); if (HAS3D) resize(); }
const curtain = c => { if (!UI.fast && HAS3D) { const f = $('#fade'); f.style.background = c; f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-in' }); } };

// ---- landing, lesson, take-off ----
function enterLevel(i, step = 0) {
  if (!isOpen(i)) { say(T('first', { t: LEVELS[nextLevel()].title })); emote(-1); return; }
  const l = LEVELS[i], stay = GROUND.visible && site.i === i; UI.lv = i; UI.quiz = null; UI.landStep = clamp(step, 0, l.steps.length - 1); UI.near = -1; $('#prompt').hidden = true; panel.style.setProperty('--lv', mix(levelColor(i), .28)); panel.hidden = true;
  save.at = i; setFuel(isDone(i) ? 1 : Math.min(FUEL.v, .07)); persist(); if (!HAS3D) { say(l.hook, 8); setMode('lesson'); panel.hidden = false; showStep(UI.landStep); return; }
  if (!stay) { curtain(mix(worldOf(i).air, .9)); showGround(i); dressSite(i); pilot.mode = 'seat'; pilot.hop = null; pilot.walkTo = null; landShip(30); snapCam(); } site.liftT = 5.2; site.whole.visible = !isDone(i); UI.landT = 0; setMode('land'); say(l.hook || `${l.title}.`, 8); if (UI.fast || stay) touchDown();
}
function touchDown() { // the ship is down (or the student skipped ahead): hop out and open the notes
  if (UI.mode !== 'land') return; for (let k = 0; k < 1500 && ship.state === 'land'; k++) groundStep(1 / 120); if (ship.state === 'land') ship.state = 'rest'; updateShip(0);
  if (pilot.mode === 'seat') { const land = V3(-5, 0, -3.4); land.y = floorAt(land.x, land.z); pilot.hop = { t: 0, from: pilot.root.position.copy(ship.seat).clone(), to: () => land, mode: 'walk' }; pilot.walkTo = V3(-2.35, 0, 2.1); }
  setMode('lesson'); panel.hidden = false; camLesson(site); showStep(UI.landStep);
}
function leaveLevel(auto = false) {
  const i = UI.lv; stopFrames(); if (UI.quiz && !UI.quiz.over) setFuel(UI.baseFuel); panel.hidden = true; UI.quiz = null; if (!HAS3D) { UI.lv = -1; setMode('space'); say(nextLevel() < 0 ? S.finalReady : T('nextUp', { t: LEVELS[nextLevel()].title })); return; }
  site.liftT = 0; healShards(site); clearExhibit(); lastSpec = null; pilot.walkTo = null; UI.wantAuto = auto === true; if (UI.fast) return toSpace(i); pilot.hop = { t: 0, from: pilot.root.position.clone(), to: () => ship.seat, mode: 'seat' }; UI.landT = 0; setMode('launch');
}
function toSpace(i, quiet) {
  curtain('#0b0f12'); pilot.mode = 'seat'; pilot.hop = null; UI.lv = -1; showSpace(); placeOrbit(i); snapCam(); setMode('space'); if (UI.wantAuto) UI.fast ? startJump(nextStop()) : JP.wait = .7; UI.wantAuto = false; if (quiet) return;
  const n = nextLevel(), t = n < 0 ? '' : LEVELS[n].title; say(n < 0 ? S.finalReady : FUEL.v < .15 ? T('low', { t }) : T('refuel', { t }));
}
const exCenter = () => V3(0, BASE + 3.05, 0);
let lastSpec = null;
function mountVisual(spec) { if (!HAS3D || spec === lastSpec && EX.cur) return; lastSpec = spec; stopFrames(); if (!spec) { clearExhibit(); return; } showExhibit(spec, exCenter(), (spec.turn || 0) * Math.PI / 180); }
function stepVisual(l, k) { for (let j = k; j >= 0; j--) { if (l.steps[j].visual === null) return null; if (l.steps[j].visual) return l.steps[j].visual; } return null; }
function showStep(k) {
  const l = LEVELS[UI.lv], s = l.steps[k]; UI.step = k; if (UI.quiz && !UI.quiz.over) setFuel(UI.baseFuel); UI.quiz = null; save.steps[l.id] = Math.max(save.steps[l.id] || 0, k + 1); persist(); if (HAS3D) { healShards(site); site.liftT = 5.2; }
  const spec = stepVisual(l, k); mountVisual(spec); if (k > 0 && s.say) say(s.say); else if (k > 0) speech.classList.remove('on');
  head(`${S.step} ${k + 1} ${S.of} ${l.steps.length}`, l.title, (k + 1) / (l.steps.length + 1)); pBody.innerHTML = `<h3>${inline(s.title)}</h3><div class="md">${md(s.body)}</div>`; pBody.scrollTop = 0;
  if (s.figure) { const f = el('figure'); const im = el('img'); im.src = s.figure.src; im.alt = s.figure.alt || ''; f.append(im); if (s.figure.caption) f.append(el('figcaption', '', inline(s.figure.caption))); pBody.append(f); }
  if (spec) pBody.append(visualTools(spec, s)); if (s.activity) pBody.append(activity(s.activity, `${l.id}:${k}`));
  pFoot.replaceChildren(btn(k ? S.back : S.leave, 'ghost', () => k ? showStep(k - 1) : leaveLevel())); const last = k === l.steps.length - 1; if (!last) pFoot.append(btn(S.skipQuiz, 'ghost skip', () => startQuiz())); pFoot.append(btn(last ? S.quiz : S.next, 'primary', () => last ? startQuiz() : showStep(k + 1))); pFoot.lastChild.focus({ preventScroll: true });
}
function head(sub, title, prog) { $('#psub').textContent = sub; $('#ptitle').innerHTML = inline(title); $('#pbar i').style.scale = `${prog} 1`; }

// controls that belong to the 3D exhibit: discoverable parts, sliders, step-through frames
let frameTimer = 0; const stopFrames = () => { clearInterval(frameTimer); frameTimer = 0; };
function visualTools(spec, s) {
  const box = el('section', 'tools'), v = EX.cur; stopFrames(); const items = (v?.items || rawItems(spec)).filter(i => i.detail);
  if (items.length && !(s.frames || spec.frames)) { const out = el('div', 'pick'); const draw = it => { out.innerHTML = it ? `<strong>${inline(it.label)}</strong><p>${inline(it.detail)}</p><small>${S.found} ${EX.seen.size}/${items.length}</small>` : `<p>${S.tapLabels}</p>`; if (EX.seen.size === items.length && it) out.classList.add('all'); }; UI.onPick = draw; draw(EX.sel?.detail ? EX.sel : null); if (!v) { out.innerHTML = `<ul>${items.map(i => `<li><strong>${inline(i.label)}</strong> ${inline(i.detail)}</li>`).join('')}</ul>`; } box.append(out); } else UI.onPick = null;
  if (spec.params?.length) { const vals = v?.vars || defaults(spec.params), reads = (spec.readouts || []).map(r => ({ ...r, f: compileExpr(r.expr) })), rb = el('dl', 'reads'); const upd = () => { rb.innerHTML = reads.map(r => `<div><dt>${inline(r.label)}</dt><dd dir="ltr">${fmt(r.f(vals))}${r.unit ? ' ' + esc(r.unit) : ''}</dd></div>`).join(''); }; for (const p of spec.params) { const w = el('label', 'slide', `<span>${inline(p.label || p.name)}</span><output dir="ltr"></output>`), i = el('input'); i.type = 'range'; i.min = p.min; i.max = p.max; i.step = p.step || (p.max - p.min) / 100; i.value = vals[p.name]; w.append(i); const o = w.querySelector('output'); const show = () => { o.textContent = fmt(+i.value) + (p.unit ? ' ' + p.unit : ''); }; i.oninput = () => { vals[p.name] = +i.value; show(); v?.set?.({ [p.name]: +i.value }); upd(); }; show(); box.append(w); } if (reads.length) { upd(); box.append(rb); } }
  const fr = s.frames || spec.frames; if (fr?.length) { let k = 0; const out = el('div', 'pick'), bar = el('div', 'fbar'), dots = el('span', 'dots', fr.map(() => '<i></i>').join('')); const go = n => { k = (n + fr.length) % fr.length; const f = fr[k]; highlight(f.hi); v?.frame?.(f); if (f.set) { v?.set?.(f.set); } out.innerHTML = `${f.title ? `<strong>${inline(f.title)}</strong>` : ''}<p>${inline(f.note)}</p>`; [...dots.children].forEach((d, i) => d.className = i <= k ? 'on' : ''); }; const play = btn(S.play, 'small', () => { if (frameTimer) { stopFrames(); play.textContent = S.play; } else { if (k === fr.length - 1) go(0); play.textContent = S.pause; frameTimer = setInterval(() => { if (k === fr.length - 1) { stopFrames(); play.textContent = S.play; } else go(k + 1); }, 3200); } }); const mv = d => () => { stopFrames(); play.textContent = S.play; go(k + d); }; bar.append(btn(S.back, 'small', mv(-1)), play, btn(S.next, 'small', mv(1)), dots); box.append(out, bar); go(0); }
  return box;
}
function rawItems(s) { const a = s.nodes || s.layers || s.data || s.events || s.atoms || s.bodies || s.parts || s.vectors || s.fns || s.cells || []; const t = n => n ? [n, ...(n.children || []).flatMap(t)] : []; return s.root ? t(s.root) : a.filter(x => typeof x === 'object'); }

// ---- small activities inside a lesson; they give feedback and never block the way ----
function activity(a, key) {
  const box = el('section', 'act'); if (a.prompt) box.append(el('p', 'ask', inline(a.prompt))); const solved = () => { box.classList.add('ok'); chime([72, 76, 79]); emote(1); note.innerHTML = `<strong>${S.solved}.</strong> ${a.why ? inline(a.why) : ''}`; }, note = el('p', 'note'); note.setAttribute('aria-live', 'polite'); const r = rng(hashStr(key)), oops = () => { emote(-1, .8); chime([55, 52], 'sine'); };
  if (a.type === 'cards') { box.append(el('p', 'hint', S.flip)); const g = el('div', 'cards'); a.cards.forEach(c => { const b = el('button', 'card', `<span class="f">${inline(c.front)}</span><span class="b">${inline(c.back)}</span>`); b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.onclick = () => { const on = b.classList.toggle('on'); b.setAttribute('aria-expanded', on); chime([on ? 74 : 69], 'sine'); }; g.append(b); }); box.append(g); }
  else if (a.type === 'match') {
    const g = el('div', 'match'), L = el('div'), R = el('div'); let sel = null, n = 0; const pr = a.pairs; pr.forEach((p, i) => { const b = btn('', 'opt', () => { L.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); sel = [i, b]; }); b.innerHTML = inline(p[0]); L.append(b); });
    shuffle(pr.map((_, i) => i), r).forEach(i => { const b = btn('', 'opt', () => { if (!sel) return; if (pr[sel[0]][1] === pr[i][1]) { for (const x of [b, sel[1]]) { x.disabled = true; x.classList.remove('sel'); x.classList.add('good'); x.dataset.n = n + 1; } n++; chime([70 + n * 2]); sel = null; if (n === pr.length) solved(); } else { b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 500); oops(); } }); b.innerHTML = inline(pr[i][1]); R.append(b); }); g.append(L, R); box.append(g);
  } else if (a.type === 'order') { const o = orderList(a.items, r); box.append(o.el, btn(S.check, 'small', () => { const ok = o.ok(); if (ok) solved(); else { note.textContent = `${o.good()}/${a.items.length}`; oops(); } })); }
  else if (a.type === 'sort') { let left = a.items.length; const g = el('div', 'sort'); const bins = a.bins.map(b => { const d = el('div', 'bin', `<strong>${inline(b)}</strong>`); return d; }); shuffle(a.items, r).forEach(it => { const row = el('div', 'srow', `<span>${inline(it.text)}</span>`); a.bins.forEach((b, i) => { const x = btn('', 'small', () => { if (it.bin === i || it.bin === b) { row.remove(); bins[i].append(el('span', 'chip', inline(it.text))); chime([72]); if (!--left) solved(); } else { x.classList.add('bad'); setTimeout(() => x.classList.remove('bad'), 500); note.innerHTML = it.why ? inline(it.why) : S.wrong; oops(); } }); x.innerHTML = inline(b); row.append(x); }); g.append(row); }); const bw = el('div', 'bins'); bw.append(...bins); box.append(g, bw); }
  else if (a.type === 'worked') { const ol = el('ol', 'worked'); let k = 0; const b = btn(S.reveal, 'small', () => { ol.append(el('li', '', md(a.steps[k++]))); chime([67 + k], 'sine'); if (k === a.steps.length) { b.remove(); if (a.why) note.innerHTML = inline(a.why); } }); box.append(ol, b); }
  else if (a.type === 'check') { const q = question(a.question, r); box.append(q.el); const b = btn(S.check, 'small', () => { if (!q.ready()) return; const ok = q.grade(); b.remove(); note.innerHTML = `<strong>${ok ? S.right : S.wrong}.</strong> ${inline(a.question.why || '')}`; box.classList.add(ok ? 'ok' : 'no'); ok ? (chime([72, 76, 79]), emote(1)) : oops(); }); box.append(b); }
  box.append(note); return box;
}
function orderList(items, r) {
  let idx = items.map((_, i) => i); do idx = shuffle(idx, r); while (items.length > 1 && idx.every((v, i) => v === i)); const ol = el('ol', 'order'); let locked = false;
  const draw = f => { ol.innerHTML = ''; idx.forEach((v, i) => { const li = el('li', '', `<span>${inline(items[v])}</span>`); [[-1, S.up, 'M4 10l4-4 4 4'], [1, S.down, 'M4 6l4 4 4-4']].forEach(([d, t, p]) => { const b = btn('', 'ic', () => { const j = i + d; if (locked || j < 0 || j >= idx.length) return; [idx[i], idx[j]] = [idx[j], idx[i]]; draw([j, d]); }); b.innerHTML = `<svg viewBox="0 0 16 16"><path d="${p}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`; b.setAttribute('aria-label', `${t}: ${li.firstChild.textContent}`); b.disabled = i + d < 0 || i + d >= idx.length; li.append(b); }); ol.append(li); }); if (f) ol.children[f[0]].querySelectorAll('button')[f[1] < 0 ? 0 : 1].focus(); }; draw();
  return { el: ol, ok: () => idx.every((v, i) => items[v] === items[i]), good: () => idx.filter((v, i) => items[v] === items[i]).length, lock: () => { locked = true; [...ol.children].forEach((li, i) => { li.classList.add(items[idx[i]] === items[i] ? 'good' : 'bad'); li.querySelectorAll('button').forEach(b => b.disabled = true); }); }, text: () => idx.map(v => items[v]).join(' → ') };
}

// ---- questions ----
const norm = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '').toLowerCase().replace(/[^\p{L}\p{N}.+\-*/=^]+/gu, ' ').trim();
function question(q, r = Math.random) {
  const box = el('div', 'q'); box.append(el('div', 'qt md', md(q.q))); const type = q.type || 'single'; let api;
  if (type === 'single' || type === 'multi' || type === 'truefalse') {
    const multi = type === 'multi', ch = type === 'truefalse' ? [STRTF(true), STRTF(false)] : q.choices, ans = type === 'truefalse' ? [q.answer ? 0 : 1] : [].concat(q.answer), order = type === 'truefalse' ? [0, 1] : shuffle(ch.map((_, i) => i), r), pick = new Set(); if (multi) box.append(el('p', 'hint', S.choose)); const g = el('div', 'opts'); g.setAttribute('role', multi ? 'group' : 'radiogroup'); const bs = order.map(i => { const b = btn('', 'opt', () => { if (multi) pick.has(i) ? pick.delete(i) : pick.add(i); else { pick.clear(); pick.add(i); } bs.forEach((x, k) => { const on = pick.has(order[k]); x.classList.toggle('sel', on); x.setAttribute('aria-checked', on); }); api.change?.(); }); b.setAttribute('role', multi ? 'checkbox' : 'radio'); b.setAttribute('aria-checked', 'false'); b.innerHTML = inline(ch[i]); g.append(b); return b; }); box.append(g);
    api = { ready: () => pick.size > 0, grade: () => { bs.forEach((b, k) => { b.disabled = true; const i = order[k]; if (ans.includes(i)) b.classList.add('good'); else if (pick.has(i)) b.classList.add('bad'); }); return pick.size === ans.length && ans.every(a => pick.has(a)); } };
  } else if (type === 'order') { const o = orderList(q.items, r); box.append(o.el); api = { ready: () => true, grade: () => { const k = o.ok(); o.lock(); if (!k) box.append(el('p', 'key', `${S.answer}: ${q.items.map(inline).join(' → ')}`)); return k; } }; }
  else { const w = el('label', 'fill', `<span class="hint">${S.type}${q.unit ? ` (${esc(q.unit)})` : ''}</span>`), i = el('input'); i.type = 'text'; i.autocomplete = 'off'; i.id = 'fill' + hashStr(q.q); if (type === 'numeric') { i.inputMode = 'text'; i.dir = 'ltr'; } w.append(i); box.append(w); i.oninput = () => api.change?.(); api = { ready: () => i.value.trim() !== '', grade: () => { i.disabled = true; let ok; if (type === 'numeric') { let v = NaN; try { v = compileExpr(i.value.replace(/\s/g, '').replace(',', '.'))({}); } catch { /* not a number */ } ok = Math.abs(v - q.answer) <= (q.tolerance ?? Math.abs(q.answer) * .01 + 1e-9); } else ok = [].concat(q.answer).some(a => norm(a) === norm(i.value)); w.classList.add(ok ? 'good' : 'bad'); if (!ok) box.append(el('p', 'key', `${S.answer}: ${inline([].concat(q.answer)[0])}${q.unit ? ' ' + esc(q.unit) : ''}`)); return ok; }, focus: () => i.focus() }; }
  api.el = box; return api;
}
const STRTF = v => COURSE.language?.startsWith('fr') ? (v ? 'Vrai' : 'Faux') : COURSE.language?.startsWith('ar') ? (v ? 'صحيح' : 'خطأ') : (v ? 'True' : 'False');

function startQuiz() {
  const l = LEVELS[UI.lv]; stopFrames(); if (HAS3D) { clearExhibit(); lastSpec = null; site.liftT = -.25; if (!isDone(UI.lv)) prepareShards(site); }
  if (UI.quiz && !UI.quiz.over) setFuel(UI.baseFuel); UI.baseFuel = FUEL.v;
  runQuiz({ title: l.title, items: shuffle(l.quiz.questions.map((q, i) => ({ q, lv: UI.lv, i }))), pass: l.quiz.pass ?? .7, end: endQuiz }); say(l.quiz.intro || (isDone(UI.lv) ? S.again : S.quiz), 3);
}
function runQuiz(z) { UI.quiz = Object.assign(z, { k: 0, good: 0, log: [] }); nextQuestion(); }
function nextQuestion() {
  const z = UI.quiz, n = z.items.length, it = z.items[z.k]; UI.onPick = null; head(`${S.question} ${z.k + 1} ${S.of} ${n}`, z.title, z.k / n); pBody.innerHTML = ''; pBody.scrollTop = 0; const q = question(it.q), fb = el('div', 'fb'); fb.setAttribute('aria-live', 'polite'); pBody.append(q.el, fb);
  const go = btn(S.check, 'primary', () => { if (!q.ready()) return; const ok = q.grade(), id = `${it.lv}:${it.i}`; z.good += ok; z.log.push({ it, ok }); ok ? delete save.missed[id] : save.missed[id] = 1; persist(); fb.className = 'fb ' + (ok ? 'good' : 'bad'); fb.innerHTML = `<strong>${ok ? S.right : S.wrong}</strong><div class="md">${md(it.q.why || '')}</div>`; fb.scrollIntoView({ block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth' });
    const s = HAS3D && UI.lv >= 0 && site; if (ok && UI.lv >= 0) { setFuel(Math.max(UI.baseFuel, z.good / n)); FX.flow = Math.max(FX.flow, .45); } if (ok) { chime([72, 76, 79, 84]); emote(1); if (s) s.crackT = z.good / n; } else { chime([57, 53], 'sine'); emote(-1); if (s && s.shards) strike(s.cg.getWorldPosition(V3()), { w: .1, life: .5 }); }
    $('#pbar i').style.scale = `${(z.k + 1) / n} 1`; const nx = btn(z.k + 1 < n ? S.next : S.result, 'primary', () => { z.k++; z.k < n ? nextQuestion() : z.end(z); }); go.replaceWith(nx); nx.focus({ preventScroll: true }); }); go.disabled = !q.ready(); q.change = () => { go.disabled = !q.ready(); };
  pFoot.replaceChildren(btn(S.leave, 'ghost', () => { if (UI.lv >= 0) showStep(Math.min(UI.step, LEVELS[UI.lv].steps.length - 1)); else closeFinal(); }), go); q.focus?.();
  q.el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); go.isConnected && !go.disabled && go.click(); } });
}
function endQuiz(z) {
  const i = UI.lv, l = LEVELS[i], n = z.items.length, p = z.good / n, ok = p >= z.pass - 1e-9, first = ok && !isDone(i), st = ok ? (p === 1 ? 3 : p >= .85 ? 2 : 1) : 0; z.over = true;
  if (ok) { if (first && HAS3D) shatter(site); save.stars[l.id] = Math.max(save.stars[l.id] || 0, st); setFuel(1); chime([60, 67, 72, 76, 79, 84], 'triangle', .1, .11); emote(1, 4); } else { site.crackT = 0; setFuel(UI.baseFuel); } save.best[l.id] = Math.max(save.best[l.id] || 0, p); persist();
  head(S.result, l.title, 1); const miss = z.log.filter(x => !x.ok); pBody.innerHTML = `<div class="score"><b>${z.good}<small>/${n}</small></b><div><h3>${ok ? S.cracked : S.held}</h3>${ok ? `${stars(st)}<p>${S.fuel}: 100%</p>` : `<p>${T('need', { n: `${Math.ceil(z.pass * n - 1e-9)}/${n}` })}</p>`}</div></div>`;
  if (miss.length) { const ul = el('ul', 'miss'); miss.forEach(({ it }) => { const li = el('li', '', `<div>${inline(it.q.q)}</div>`); if (it.q.review != null) li.append(btn(`${S.review}: ${S.step} ${it.q.review + 1}`, 'small', () => showStep(it.q.review))); ul.append(li); }); pBody.append(ul); }
  if (ok && l.summary?.length) pBody.append(el('div', 'md', `<h4>${S.summary}</h4>${md(l.summary.map(x => '- ' + x).join('\n'))}`)); say(ok ? (l.victory || S.cracked + '!') : (l.defeat || S.held + '.'), 6);
  pFoot.replaceChildren(btn(ok ? S.again : S.leave, 'ghost', ok ? startQuiz : () => leaveLevel()), btn(ok ? (nextLevel() < 0 ? S.final : S.flyNext) : S.retry, 'primary', ok ? () => leaveLevel(true) : startQuiz)); drawHUD();
}

// ---- final trial: missed questions first, then a mix from every level ----
function openFinal() {
  UI.lv = -1; const all = LEVELS.flatMap((l, lv) => l.quiz.questions.map((q, i) => ({ q, lv, i }))), m = shuffle(all.filter(x => save.missed[`${x.lv}:${x.i}`])), rest = shuffle(all.filter(x => !save.missed[`${x.lv}:${x.i}`])), items = [...m, ...rest].slice(0, Math.min(COURSE.final?.count || 12, all.length)); if (HAS3D) { clearExhibit(); lastSpec = null; if (GROUND.visible) showSpace(); placeOrbit(N); snapCam(); $('#prompt').hidden = true; UI.near = -1; curtain('#0b0f12'); } panel.style.setProperty('--lv', mix('#c2410c', .2)); setMode('final'); panel.hidden = false; say(COURSE.final?.intro || S.missed);
  runQuiz({ title: S.final, items, pass: COURSE.final?.pass ?? .75, end: z => { const n = z.items.length, ok = z.good / n >= z.pass - 1e-9; if (ok) { save.final = Math.max(save.final, z.good / n); persist(); if (HAS3D) for (let i = 0; i < 4; i++) setTimeout(() => strike(posOf(N), { h: 70, w: .8, quiet: i > 0 }), i * 900); chime([60, 64, 67, 72, 76, 79, 84, 88], 'triangle', .12, .11); emote(1, 8); } say(ok ? S.victory + '!' : S.finalFail + '.'); head(S.result, S.final, 1); const miss = z.log.filter(x => !x.ok); pBody.innerHTML = `<div class="score"><b>${z.good}<small>/${n}</small></b><div><h3>${ok ? S.victory : S.finalFail}</h3><p>${ok ? inline(COURSE.final?.victory || '') : T('need', { n: `${Math.ceil(z.pass * n - 1e-9)}/${n}` })}</p></div></div>`; if (miss.length) { const ul = el('ul', 'miss'); miss.forEach(({ it }) => { const li = el('li', '', `<div>${inline(it.q.q)}</div>`); li.append(btn(`${S.review}: ${LEVELS[it.lv].title}`, 'small', () => enterLevel(it.lv, it.q.review || 0))); ul.append(li); }); pBody.append(ul); } pFoot.replaceChildren(btn(S.codex, 'ghost', openCodex), btn(ok ? S.close : S.retry, 'primary', ok ? closeFinal : openFinal)); } });
}
function closeFinal() { panel.hidden = true; UI.quiz = null; setMode('space'); snapCam(); }

// ---- sheets ----
const sheet = $('#sheet'); let back = null, onShut = null;
function openSheet(title, fill, after) { back = document.activeElement; onShut = after || null; const b = $('#sbody'); $('#stitle').textContent = title; b.innerHTML = ''; fill(b); if (!sheet.open) sheet.showModal(); b.scrollTop = 0; }
const closeSheet = () => sheet.close();
sheet.addEventListener('close', () => { back?.focus?.({ preventScroll: true }); const f = onShut; onShut = null; f?.(); });
function travel(i) { if (HAS3D) { if (GROUND.visible) { clearExhibit(); lastSpec = null; } panel.hidden = true; UI.quiz = null; UI.wantAuto = false; toSpace(Math.min(i, N) - 1, true); } }
// ---- mission briefing: the rules of the journey, shown before the first flight and from the menu ----
const BI = ['<path d="M5 6h9q4 0 4 4v16q0-3-4-3H5zM31 6h-9q-4 0-4 4v16q0-3 4-3h9z"/>', '<circle cx="18" cy="17" r="12"/><path d="M12 17l4.500 4.500L25 12"/>', '<rect x="7" y="5" width="16" height="25" rx="3"/><path d="M23 12h4q3 0 3 3v8q0 3 2 3M11 25h8M11 20h8M11 15h8"/>', '<path d="M18 3q8 7 6 18H12Q10 10 18 3zM12 16l-6 7 6 1M24 16l6 7-6 1M15 26q3 8 6 0"/><circle cx="18" cy="12" r="2.500"/>'];
function openBrief(after) {
  openSheet(S.mission, b => { b.append(el('div', 'md lead', md(COURSE.briefing || S.brief))); const ps = [...new Set(LEVELS.map(l => Math.round((l.quiz.pass ?? .7) * 100)))].sort((x, y) => x - y), n = (ps.length > 1 ? `${ps[0]}–${ps.at(-1)}` : ps[0]) + '%', ol = el('ol', 'brief'); [1, 2, 3, 4].forEach(k => ol.append(el('li', '', `<svg viewBox="0 0 36 34" aria-hidden="true">${BI[k - 1]}</svg><div><h3>${S['b' + k]}</h3><p>${T('b' + k + 't', { n })}</p></div>`))); b.append(ol, el('p', 'hint', HAS3D ? (COARSE ? S.controlsT : S.controls) : S.no3d)); const row = el('div', 'row'); row.append(btn(after ? S.engines : S.close, 'primary', closeSheet)); b.append(row); }, after);
  sheet.querySelector('#sbody .primary').focus({ preventScroll: true });
}
function openMap() {
  openSheet(S.map, b => { const ol = el('ol', 'mapl'); LEVELS.forEach((l, i) => { const li = el('li', isOpen(i) ? '' : 'lock', `<span class="ms">${planetSVG(mix(levelColor(i), .1), isDone(i), i + 1)}</span><div><strong>${inline(l.title)}</strong><p>${inline(l.goal || '')}</p><small>${isDone(i) ? stars(save.stars[l.id]) : isOpen(i) ? S.open : S.locked}${l.minutes ? ` · ${l.minutes} ${S.minutes}` : ''}</small></div>`); if (isOpen(i)) li.append(btn(S.go, 'small', () => { closeSheet(); if (UI.lv !== i) enterLevel(i); })); ol.append(li); }); b.append(ol);
    const row = el('div', 'row'); if (nextLevel() < 0) row.append(btn(S.final, 'primary', () => { closeSheet(); openFinal(); })); if (HAS3D) { const q = btn(`${S.view}: ${[S.low, S.med, S.high][QUAL.q]}`, 'small', () => { setQuality((QUAL.q + 2) % 3); save.q = QUAL.q; persist(); q.textContent = `${S.view}: ${[S.low, S.med, S.high][QUAL.q]}`; }); row.append(q); } const e = btn(S.resetQ, 'small', () => { if (e.dataset.a) { try { localStorage.removeItem(KEY); } catch { /* ignore */ } location.reload(); } else { e.dataset.a = 1; e.textContent = S.sure; } }); row.append(e); b.append(row); });
}
const plain = html => { const d = el('div', '', html); d.querySelectorAll('annotation').forEach(a => a.closest('math')?.replaceWith(a.textContent)); return d.textContent; };
function openCodex() {
  openSheet(S.codex, b => { const row = el('div', 'row'); const txt = () => `# ${COURSE.title}\n\n` + LEVELS.map((l, i) => `## ${i + 1}. ${l.title}\n${(l.summary || []).map(s => `- ${s}`).join('\n')}\n\n${l.steps.map(s => `### ${s.title}\n${s.body || ''}`).join('\n\n')}`).join('\n\n'); const c = btn(S.copy, 'small', async () => { try { await navigator.clipboard.writeText(txt()); c.textContent = S.copied; } catch { const t = el('textarea'); t.value = txt(); t.readOnly = true; row.after(t); t.select(); } }); row.append(c); if (window.self === window.top) row.append(btn(S.print, 'small', () => { b.querySelectorAll('details').forEach(d => d.open = true); print(); })); b.append(row);
    LEVELS.forEach((l, i) => b.append(el('article', 'cx', `<h3><span class="n">${i + 1}</span> ${inline(l.title)}</h3>${l.goal ? `<p class="goal">${inline(l.goal)}</p>` : ''}<div class="md">${md((l.summary || []).map(s => '- ' + s).join('\n'))}</div><details><summary>${l.steps.length} ${S.step.toLowerCase()}</summary>${l.steps.map(s => `<h4>${inline(s.title)}</h4><div class="md">${md(s.body)}</div>`).join('')}</details>`))); });
}
function startGame() {
  chime([60, 64, 67, 72]); $('#title').hidden = true; $('#menu').hidden = false; if (HAS3D) { showSpace(); placeOrbit(save.at); snapCam(); } setMode('space');
  const go = () => { save.briefed = 1; persist(); if (!HAS3D) return openMap(); say(COURSE.intro || (COARSE ? S.controlsT : S.controls), 9); $('#ride').focus({ preventScroll: true }); }; save.briefed ? go() : openBrief(go);
}
const landNear = () => { if (UI.near === N) nextLevel() < 0 ? openFinal() : say(T('first', { t: LEVELS[nextLevel()].title })); else if (UI.near >= 0) enterLevel(UI.near); };
function initUI() {
  document.title = COURSE.title; $('#title h1').textContent = COURSE.title; $('#tsub').innerHTML = inline(COURSE.subtitle || ''); const mins = LEVELS.reduce((s, l) => s + (l.minutes || 0), 0); $('#tmeta').textContent = [`${N} ${S.trials}`, mins && `${mins} ${S.minutes}`].filter(Boolean).join(' · '); $('#tctl').textContent = HAS3D ? (COARSE ? S.controlsT : S.controls) : S.no3d; $('#start').textContent = Object.keys(save.steps).length ? S.cont : S.begin; $('#start').onclick = startGame; $('#hname').textContent = HERO; $('#ctitle').textContent = COURSE.title;
  $('#bmap').textContent = S.map; $('#bcodex').textContent = S.codex; $('#bmission').textContent = S.mission; $('#bmission').onclick = () => openBrief(); $('#flabel').textContent = S.fuel; $('#tank').innerHTML = '<i></i>'.repeat(10); drawFuel(); $('#bmap').onclick = openMap; $('#bcodex').onclick = openCodex; $('#sclose').textContent = S.close; $('#sclose').onclick = closeSheet; const snd = $('#bsound'), ds = () => { snd.textContent = `${S.sound}: ${save.mute ? S.off : S.on}`; }; snd.onclick = () => { save.mute = !save.mute; persist(); ds(); }; ds();
  $('#prompt').onclick = landNear; $('#ride').onclick = () => { if (!HAS3D) return nextLevel() < 0 ? openFinal() : enterLevel(nextLevel()); JP.wait = 0; nextLevel() === save.at ? enterLevel(save.at) : startJump(nextStop()); }; $('#skip').textContent = S.skipLand; $('#skip').onclick = () => { ship.settled = 1; touchDown(); }; $('#pclose').textContent = S.close; $('#pclose').onclick = () => UI.lv >= 0 ? leaveLevel() : closeFinal(); drawHUD();
}

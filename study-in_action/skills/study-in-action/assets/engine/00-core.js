// ---------- course data, helpers, noise, safe expressions, mini-markdown, UI strings ----------
const COURSE = JSON.parse(document.getElementById('course').textContent);
const LEVELS = COURSE.levels, N = LEVELS.length;
const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const hashStr = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SEED = hashStr(COURSE.title);
const rand = rng(SEED);
const shuffle = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COARSE = matchMedia('(pointer: coarse)').matches;

// gradient noise (Perlin 2002)
const PERM = (() => { const r = rng(SEED ^ 0x9e37), p = shuffle([...Array(256).keys()], r); return new Uint8Array([...p, ...p]); })();
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
function noise(x, y = 0, z = 0) {
  const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z), X = fx & 255, Y = fy & 255, Z = fz & 255;
  x -= fx; y -= fy; z -= fz;
  const u = fade(x), v = fade(y), w = fade(z), p = PERM, A = p[X] + Y, B = p[X + 1] + Y;
  const AA = p[A] + Z, AB = p[A + 1] + Z, BA = p[B] + Z, BB = p[B + 1] + Z;
  return lerp(lerp(lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u), lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
    lerp(lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u), lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}
const fbm = (x, y, z = 0, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return s; };
const ridged = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise(x, y, 7.3)); s += a * n * n; x *= 2.07; y *= 2.07; a *= .5; } return s; };

// tiny expression compiler: no eval, so it also works under a strict content policy
function compileExpr(src) {
  const F = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, exp: Math.exp, ln: Math.log, log: Math.log10, log2: Math.log2, sqrt: Math.sqrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign, min: Math.min, max: Math.max, pow: Math.pow, step: x => x >= 0 ? 1 : 0 };
  const K = { pi: Math.PI, e: Math.E };
  const tk = String(src).match(/\d*\.?\d+(?:[eE][-+]?\d+)?|[A-Za-z_]\w*|\*\*|[-+*/^%(),]|\S/g) || []; let i = 0;
  const eat = t => tk[i] === t && ++i, need = t => { if (!eat(t)) throw Error(`Expected "${t}" in "${src}"`); };
  const add = () => { let a = mul(); for (;;) { if (eat('+')) { const l = a, r = mul(); a = v => l(v) + r(v); } else if (eat('-')) { const l = a, r = mul(); a = v => l(v) - r(v); } else return a; } };
  const mul = () => { let a = una(); for (;;) { const l = a; if (eat('*')) { const r = una(); a = v => l(v) * r(v); } else if (eat('/')) { const r = una(); a = v => l(v) / r(v); } else if (eat('%')) { const r = una(); a = v => l(v) % r(v); } else return a; } };
  const una = () => { if (eat('-')) { const r = una(); return v => -r(v); } eat('+'); return pow(); };
  const pow = () => { const b = atom(); if (eat('^') || eat('**')) { const r = una(); return v => Math.pow(b(v), r(v)); } return b; };
  const atom = () => {
    const t = tk[i++]; if (t === undefined) throw Error(`Unfinished expression "${src}"`);
    if (t === '(') { const a = add(); need(')'); return a; }
    if (/^[\d.]/.test(t)) { const n = parseFloat(t); return () => n; }
    if (/^[A-Za-z_]/.test(t)) {
      if (tk[i] === '(' && Object.hasOwn(F, t)) { i++; const args = []; if (!eat(')')) { do args.push(add()); while (eat(',')); need(')'); } return v => F[t](...args.map(a => a(v))); }
      return v => Object.hasOwn(v, t) ? +v[t] : Object.hasOwn(K, t) ? K[t] : NaN;
    }
    throw Error(`Unexpected "${t}" in "${src}"`);
  };
  const f = add(); if (i < tk.length) throw Error(`Unexpected "${tk[i]}" in "${src}"`); return f;
}
const numOrExpr = x => typeof x === 'number' ? () => x : compileExpr(x);
const fmt = x => !isFinite(x) ? '–' : Math.abs(x) >= 1e5 || (Math.abs(x) < 1e-3 && x !== 0) ? x.toExponential(2) : String(+x.toFixed(3));

// mini-markdown: everything is escaped first, then a small set of marks is allowed
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function mathHTML(tex, block) {
  if (window.katex) try { return katex.renderToString(tex, { output: 'mathml', displayMode: block, throwOnError: false }); } catch (e) { /* show the source instead */ }
  return `<code>${esc(tex)}</code>`;
}
function inline(s) {
  const keep = [], hold = h => `\u0001${keep.push(h) - 1}\u0002`;
  s = String(s ?? '').replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`))
    .replace(/\$\$([^$]+)\$\$/g, (_, t) => hold(mathHTML(t, true))).replace(/\\\$/g, () => hold('$'))
    .replace(/\$([^$\n]+)\$/g, (_, t) => hold(mathHTML(t, false)));
  s = esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[i]);
}
function md(src) {
  const out = [], L = String(src ?? '').split('\n'); let i = 0;
  const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
  while (i < L.length) {
    const l = L[i];
    if (/^```/.test(l)) { const b = []; i++; while (i < L.length && !/^```/.test(L[i])) b.push(L[i++]); i++; out.push(`<pre dir="ltr"><code>${esc(b.join('\n'))}</code></pre>`); }
    else if (/^\s*\|.*\|/.test(l) && /^\s*\|?[\s:|-]+\|/.test(L[i + 1] || '')) { const h = cells(l), rows = []; i += 2; while (i < L.length && /^\s*\|/.test(L[i])) rows.push(cells(L[i++])); out.push(`<div class="scroll"><table><thead><tr>${h.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); }
    else if (/^\s*[-*]\s+/.test(l)) { const b = []; while (i < L.length && /^\s*[-*]\s+/.test(L[i])) b.push(`<li>${inline(L[i++].replace(/^\s*[-*]\s+/, ''))}</li>`); out.push(`<ul>${b.join('')}</ul>`); }
    else if (/^\s*\d+[.)]\s+/.test(l)) { const b = []; while (i < L.length && /^\s*\d+[.)]\s+/.test(L[i])) b.push(`<li>${inline(L[i++].replace(/^\s*\d+[.)]\s+/, ''))}</li>`); out.push(`<ol>${b.join('')}</ol>`); }
    else if (/^>\s?/.test(l)) { const b = []; while (i < L.length && /^>\s?/.test(L[i])) b.push(L[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${inline(b.join(' '))}</blockquote>`); }
    else if (/^#{1,4}\s/.test(l)) { out.push(`<h4>${inline(l.replace(/^#+\s/, ''))}</h4>`); i++; }
    else if (!l.trim()) i++;
    else { const b = [l]; i++; while (i < L.length && L[i].trim() && !/^(```|\s*[-*]\s|\s*\d+[.)]\s|>|#{1,4}\s|\s*\|)/.test(L[i])) b.push(L[i++]); out.push(`<p>${inline(b.join(' '))}</p>`); }
  }
  return out.join('');
}

const STR = {
  en: { begin: 'Start the mission', cont: 'Continue the mission', enter: 'Land on', ride: 'Fly to the next world', map: 'Star map', codex: 'Notes', sound: 'Sound', on: 'on', off: 'off', view: 'Graphics', high: 'High', med: 'Medium', low: 'We are on reserve fuel. Validate {t} to fill the tank.', next: 'Next', back: 'Back', leave: 'Leave', quiz: 'Take the quiz', skipQuiz: 'I know this, quiz me', check: 'Check', retry: 'Try again', again: 'Quiz again', review: 'Review', step: 'Step', question: 'Question', right: 'Correct', wrong: 'Not quite', result: 'Result', cracked: 'Lesson validated', held: 'Not enough fuel yet', need: 'You need {n} to fill the tank.', of: 'of', locked: 'Locked', done: 'Validated', open: 'Open', go: 'Go', close: 'Close', copy: 'Copy as text', copied: 'Copied', print: 'Print', found: 'Explored', tapLabels: 'Tap the labels on the model.', play: 'Play', pause: 'Pause', final: 'Final trial', finalReady: 'Every world is validated and the tank is full. Next stop: the galactic core.', victory: 'The galaxy is yours', finalFail: 'Almost there', flip: 'Tap a card to turn it', choose: 'Choose every answer that applies', type: 'Type your answer', up: 'Move up', down: 'Move down', solved: 'Solved', reveal: 'Show next step', controls: 'Fly with the arrow keys or WASD. Drag to look around. Press E to land.', controlsT: 'Fly with the stick, or let the autopilot do it.', first: 'Validate {t} first. Without its fuel we cannot get here.', arrive: 'In range: {t}. Ready to land.', nextUp: 'Next world: {t}.', no3d: 'This browser cannot draw the 3D world, so the lessons run without it.', summary: 'Key points', yours: 'Your answer', answer: 'Answer', missed: 'Questions you missed come first.', minutes: 'min', trials: 'worlds', explain: 'Why', resetQ: 'Erase progress', sure: 'Erase all progress?', yes: 'Erase', cancel: 'Cancel', stars: 'stars', fuel: 'Fuel', mission: 'Mission', core: 'Galactic core', earth: 'Earth', engines: 'Start the engines', flyNext: 'Fly to the next world', refuel: 'Tank full! {t} is next.', empty: 'The tank is nearly empty. Validate this lesson to refuel.', skipLand: 'Skip the landing', brief: 'You start on Earth with a spaceship and just enough fuel for one trip. Every lesson of this course is a world, and learning is what fills the tank.', b1: 'Study the lesson', b1t: 'Land on the world, read the short notes and tap the 3D models.', b2: 'Validate it', b2t: 'Pass the quiz on that world. You need {n} to validate it, and you can retry as often as you like.', b3: 'Fill the tank', b3t: 'Each right answer pumps in fuel. A validated lesson fills the tank.', b4: 'Fly to the next star', b4t: 'A full tank takes you to the next world. After the last one, the final trial waits at the galactic core.' },
  fr: { begin: 'Lancer la mission', cont: 'Reprendre la mission', enter: 'Atterrir sur', ride: 'Voler vers le monde suivant', map: 'Carte du ciel', codex: 'Fiches', sound: 'Son', on: 'activé', off: 'coupé', view: 'Graphismes', high: 'Élevés', med: 'Moyens', low: 'Nous volons sur la réserve. Validez {t} pour remplir le réservoir.', next: 'Suivant', back: 'Retour', leave: 'Quitter', quiz: 'Passer le quiz', skipQuiz: 'Je connais déjà, quiz', check: 'Vérifier', retry: 'Réessayer', again: 'Refaire le quiz', review: 'Revoir', step: 'Étape', question: 'Question', right: 'Correct', wrong: 'Pas tout à fait', result: 'Résultat', cracked: 'Leçon validée', held: 'Pas encore assez de carburant', need: 'Il faut {n} pour remplir le réservoir.', of: 'sur', locked: 'Verrouillé', done: 'Validée', open: 'Ouvert', go: 'Y aller', close: 'Fermer', copy: 'Copier le texte', copied: 'Copié', print: 'Imprimer', found: 'Exploré', tapLabels: 'Touchez les étiquettes du modèle.', play: 'Lire', pause: 'Pause', final: 'Épreuve finale', finalReady: 'Tous les mondes sont validés et le réservoir est plein. Cap sur le cœur de la galaxie.', victory: 'La galaxie est à vous', finalFail: 'Presque', flip: 'Touchez une carte pour la retourner', choose: 'Choisissez toutes les bonnes réponses', type: 'Écrivez votre réponse', up: 'Monter', down: 'Descendre', solved: 'Résolu', reveal: "Montrer l'étape suivante", controls: 'Pilotez avec les flèches ou ZQSD/WASD. Glissez pour regarder. Appuyez sur E pour atterrir.', controlsT: 'Pilotez avec le joystick, ou laissez le pilote automatique.', first: 'Validez d\'abord {t}. Sans son carburant, impossible d\'arriver ici.', arrive: 'À portée : {t}. Prêts à atterrir.', nextUp: 'Prochain monde : {t}.', no3d: "Ce navigateur ne peut pas afficher le monde 3D ; les leçons fonctionnent sans lui.", summary: 'Points clés', yours: 'Votre réponse', answer: 'Réponse', missed: "Les questions ratées d'abord.", minutes: 'min', trials: 'mondes', explain: 'Pourquoi', resetQ: 'Effacer la progression', sure: 'Effacer toute la progression ?', yes: 'Effacer', cancel: 'Annuler', stars: 'étoiles', fuel: 'Carburant', mission: 'Mission', core: 'Cœur de la galaxie', earth: 'Terre', engines: 'Démarrer les moteurs', flyNext: 'Voler vers le monde suivant', refuel: 'Réservoir plein ! Prochain monde : {t}.', empty: 'Le réservoir est presque vide. Validez cette leçon pour le remplir.', skipLand: 'Passer l\'atterrissage', brief: 'Vous partez de la Terre avec un vaisseau et juste assez de carburant pour un trajet. Chaque leçon de ce cours est un monde, et c\'est en apprenant que vous remplissez le réservoir.', b1: 'Étudiez la leçon', b1t: 'Atterrissez, lisez les courtes notes et touchez les modèles 3D.', b2: 'Validez-la', b2t: 'Réussissez le quiz de ce monde. Il faut {n} pour le valider, et vous pouvez recommencer autant que vous voulez.', b3: 'Faites le plein', b3t: 'Chaque bonne réponse ajoute du carburant. Une leçon validée remplit le réservoir.', b4: 'Partez vers l\'étoile suivante', b4t: 'Un réservoir plein vous mène au monde suivant. Après le dernier, l\'épreuve finale vous attend au cœur de la galaxie.' },
  ar: { begin: 'ابدأ المهمة', cont: 'تابع المهمة', enter: 'اهبط على', ride: 'انطلق إلى العالم التالي', map: 'خريطة النجوم', codex: 'الملخص', sound: 'الصوت', on: 'مفعّل', off: 'متوقف', view: 'الرسوميات', high: 'عالية', med: 'متوسطة', low: 'نطير بالوقود الاحتياطي. اجتز {t} لتملأ الخزان.', next: 'التالي', back: 'السابق', leave: 'خروج', quiz: 'ابدأ الاختبار', skipQuiz: 'أعرف هذا، اختبرني', check: 'تحقق', retry: 'حاول مجددا', again: 'أعد الاختبار', review: 'راجع', step: 'خطوة', question: 'سؤال', right: 'صحيح', wrong: 'ليس تماما', result: 'النتيجة', cracked: 'تم اجتياز الدرس', held: 'الوقود غير كاف بعد', need: 'تحتاج {n} لملء الخزان.', of: 'من', locked: 'مغلق', done: 'مجتاز', open: 'مفتوح', go: 'انطلق', close: 'إغلاق', copy: 'انسخ النص', copied: 'تم النسخ', print: 'طباعة', found: 'اكتشفت', tapLabels: 'المس التسميات على المجسم.', play: 'تشغيل', pause: 'إيقاف', final: 'التحدي الأخير', finalReady: 'اجتزت كل العوالم والخزان ممتلئ. وجهتنا الآن قلب المجرة.', victory: 'المجرة لك', finalFail: 'اقتربت', flip: 'المس البطاقة لقلبها', choose: 'اختر كل الإجابات الصحيحة', type: 'اكتب إجابتك', up: 'إلى أعلى', down: 'إلى أسفل', solved: 'محلول', reveal: 'أظهر الخطوة التالية', controls: 'قُد بالأسهم أو WASD. اسحب للنظر حولك. اضغط E للهبوط.', controlsT: 'استعمل عصا التحكم أو دع الطيار الآلي يقود.', first: 'اجتز أولا {t}. من دون وقوده لا نصل إلى هنا.', arrive: 'اقتربنا من {t}. مستعدون للهبوط.', nextUp: 'العالم التالي: {t}.', no3d: 'هذا المتصفح لا يعرض العالم ثلاثي الأبعاد، لكن الدروس تعمل بدونه.', summary: 'النقاط الأساسية', yours: 'إجابتك', answer: 'الإجابة', missed: 'الأسئلة التي أخطأت فيها أولا.', minutes: 'د', trials: 'عوالم', explain: 'لماذا', resetQ: 'امسح التقدم', sure: 'مسح كل التقدم؟', yes: 'امسح', cancel: 'إلغاء', stars: 'نجوم', fuel: 'الوقود', mission: 'المهمة', core: 'قلب المجرة', earth: 'الأرض', engines: 'شغّل المحركات', flyNext: 'انطلق إلى العالم التالي', refuel: 'الخزان ممتلئ! العالم التالي: {t}.', empty: 'الخزان شبه فارغ. اجتز هذا الدرس لتملأه.', skipLand: 'تخطَّ الهبوط', brief: 'تنطلق من الأرض بمركبة فضائية ووقود يكفي لرحلة واحدة. كل درس في هذا المقرر عالم، والتعلم هو ما يملأ الخزان.', b1: 'ادرس الدرس', b1t: 'اهبط على العالم، واقرأ الملاحظات القصيرة، والمس المجسمات ثلاثية الأبعاد.', b2: 'اجتزه', b2t: 'انجح في اختبار ذلك العالم. تحتاج {n} لاجتيازه، ويمكنك الإعادة كما تشاء.', b3: 'املأ الخزان', b3t: 'كل إجابة صحيحة تضيف وقودا، واجتياز الدرس يملأ الخزان.', b4: 'انطلق إلى النجم التالي', b4t: 'الخزان الممتلئ يوصلك إلى العالم التالي. وبعد آخر عالم ينتظرك التحدي الأخير في قلب المجرة.' },
};
const S = { ...STR.en, ...(STR[(COURSE.language || 'en').slice(0, 2)] || {}), ...(COURSE.ui || {}) };
const T = (k, o = {}) => S[k].replace(/\{(\w)\}/g, (_, x) => o[x] ?? '');
document.documentElement.lang = COURSE.language || 'en';
if (/^(ar|he|fa|ur)/.test(COURSE.language || '')) document.documentElement.dir = 'rtl';
const HERO = COURSE.hero?.name || 'Nova';

// progress lives in this browser only
const KEY = 'sia:' + (COURSE.id || SEED);
const save = Object.assign({ stars: {}, best: {}, steps: {}, missed: {}, final: 0, mute: false, q: null, fuel: 1, at: -1, briefed: 0 }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
const isDone = i => save.stars[LEVELS[i].id] > 0;
const nextLevel = () => { for (let i = 0; i < N; i++) if (!isDone(i)) return i; return -1; };
const nextStop = () => { const n = nextLevel(); return n < 0 ? N : n; }; // N is the galactic core
const isOpen = i => COURSE.openWorld || i === 0 || isDone(i) || isDone(i - 1);

// sound: a few soft synth notes, no files
let AC = null;
function chime(notes, type = 'triangle', gap = .09, vol = .09) {
  if (save.mute) return; try {
    AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    notes.forEach((n, i) => { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * gap; o.type = type; o.frequency.value = 440 * 2 ** ((n - 69) / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .5); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + .55); });
  } catch { /* no audio */ }
}
function thud(soft) { // a hit in space, heard through the hull
  if (save.mute) return; try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.frequency.setValueAtTime(soft ? 58 : 82, t); o.frequency.exponentialRampToValueAtTime(34, t + .16); g.gain.setValueAtTime(soft ? .1 : .34, t); g.gain.exponentialRampToValueAtTime(.0001, t + .24); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + .26); } catch { /* no audio */ }
}
function boom() {
  if (save.mute) return; try {
    AC ||= new (window.AudioContext || window.webkitAudioContext)(); const n = AC.sampleRate * 1.2, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < n; i++) { l += (Math.random() * 2 - 1 - l) * .12; d[i] = l * Math.exp(-i / n * 6) * 1.6; } const s = AC.createBufferSource(), g = AC.createGain(); g.gain.value = .35; s.buffer = b; s.connect(g).connect(AC.destination); s.start();
  } catch { /* no audio */ }
}

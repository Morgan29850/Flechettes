{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem('darts.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('darts.' + k, JSON.stringify(v)); } catch {} }};

// ---------- Réglages ----------
const MODES = {
  x01: {t:'301 / 501 / 701', r:'Descendez exactement à zéro. Si vous dépassez, le tour est annulé.', opts:[
    ['start', 'Départ', [[301, '301'], [501, '501'], [701, '701']]],
    ['in', 'Entrée', [['single', 'Libre'], ['double', 'Double in']]],
    ['out', 'Sortie', [['single', 'Libre'], ['double', 'Double out'], ['master', 'Master out']]],
    ['legs', 'Manches gagnantes', [[1, '1'], [2, '2'], [3, '3'], [5, '5']]], ['sets', 'Sets gagnants', [[1, '1'], [2, '2'], [3, '3']]]]},
  cricket: {t:'Cricket', r:'Touchez trois fois 15 à 20 et le bull pour les fermer.', opts:[
    ['variant', 'Variante', [['standard', 'Standard'], ['cut', 'Cut-Throat'], ['noscore', 'Sans points']]], ['legs', 'Manches gagnantes', [[1, '1'], [2, '2'], [3, '3'], [5, '5']]], ['sets', 'Sets gagnants', [[1, '1'], [2, '2'], [3, '3']]]]},
  killer: {t:'Killer', r:'Touchez votre numéro pour devenir killer, puis éliminez les autres.', opts:[
    ['lives', 'Vies', [[3, '3'], [5, '5'], [7, '7']]], ['zone', 'Zone', [['double', 'Doubles seuls'], ['any', 'Tout le secteur']]], ['self', 'Se toucher', [[true, 'Coûte une vie'], [false, 'Sans effet']]]]},
  clock: {t:'Tour de l’horloge', r:'Touchez les numéros de 1 à 20, dans l’ordre.', opts:[
    ['zone', 'Zone', [['any', 'Tout'], ['double', 'Doubles'], ['triple', 'Triples']]], ['jump', 'Avance', [[false, '1 par touche'], [true, 'Double +2, triple +3']]], ['bull', 'Finir par le bull', [[false, 'Non'], [true, 'Oui']]]]},
  shanghai: {t:'Shanghai', r:'Un numéro par manche. Simple, double et triple dans le même tour : victoire immédiate.', opts:[]},
  countup: {t:'Count-Up', r:'Marquez le plus de points possible.', opts:[]}
};
const HINT = {in:{double:'Il faut un double pour commencer à compter.'}, out:{double:'La dernière fléchette doit être un double (le bull compte).', master:'La dernière fléchette doit être un double ou un triple.', single:'N’importe quelle case peut finir.'},
  variant:{standard:'Sur un numéro fermé, vous marquez des points tant qu’un adversaire ne l’a pas fermé. Il faut tout fermer et être en tête.', cut:'Sur un numéro fermé, les points vont aux adversaires qui ne l’ont pas fermé. Il faut tout fermer avec le score le plus bas.', noscore:'Le premier qui ferme tout gagne.'}};
// Nombre de tours : réglage commun à tous les jeux. 0 = sans limite (impossible au Shanghai et au Count-Up, qui finissent aux tours).
const NEED = ['shanghai', 'countup'];
const roundsFor = m => m === 'shanghai' ? Math.min(20, set.rounds || 20) : m === 'countup' ? set.rounds || 20 : set.rounds;
const LIMIT = {x01:() => 'le plus petit score gagne', cricket:o => o.variant === 'noscore' ? 'celui qui a le plus de marques gagne' : o.variant === 'cut' ? 'le score le plus bas gagne' : 'le meilleur score gagne', killer:() => 'celui qui a le plus de vies gagne', clock:() => 'le plus avancé gagne', shanghai:() => 'le meilleur score gagne', countup:() => 'le meilleur score gagne'};
const DEF = {mode:'x01', rounds:20, voice:'dart', teams:false, players:[{n:'Morgan', t:0}, {n:'Joueur 2', t:1}],
  o:{x01:{start:501, in:'single', out:'double', legs:1, sets:1}, cricket:{variant:'standard', legs:1, sets:1}, killer:{lives:3, zone:'double', self:true}, clock:{zone:'any', jump:false, bull:false}, shanghai:{}, countup:{}}};
let set = store.get('set', null) || DEF, game = store.get('game', null), S = null;
if (!(set.rounds >= 0)) set.rounds = 20;
const saveGame = () => store.set('game', game);

function seg(el, list, val, cb) {
  el.innerHTML = list.map(([v, t], i) => `<button data-i="${i}" aria-pressed="${v === val}">${t}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (b) cb(list[b.dataset.i][0]); };
}
function drawHome() {
  store.set('set', set);
  const M = MODES[set.mode], o = set.o[set.mode];
  $('modes').innerHTML = Object.entries(MODES).map(([k, m]) => `<button data-k="${k}" aria-pressed="${k === set.mode}">${m.t}</button>`).join('');
  const R = roundsFor(set.mode);
  $('rule').textContent = [M.r, ...M.opts.map(([k]) => HINT[k]?.[o[k]] || ''), R ? `Après ${R} tour${R > 1 ? 's' : ''}, ${LIMIT[set.mode](o)}.` : ''].filter(Boolean).join(' ');
  $('opts').innerHTML = `<div class="opt"><span>Nombre de tours</span><div id="rnd"><button data-d="-1" aria-label="Un tour de moins" ${R === 1 ? 'disabled' : ''}>−</button><input id="rounds" class="${R ? '' : 'off'}" type="number" inputmode="numeric" min="1" max="99" aria-label="Nombre de tours" value="${R || ''}" placeholder="∞"><button data-d="1" aria-label="Un tour de plus" ${R >= (set.mode === 'shanghai' ? 20 : 99) ? 'disabled' : ''}>+</button><button data-inf aria-pressed="${!R}" ${NEED.includes(set.mode) ? 'disabled' : ''}>Sans limite</button></div></div>`
    + M.opts.map(([k, t]) => `<div class="opt"><span>${t}</span><div class="seg" id="o-${k}"></div></div>`).join('');
  $('rnd').onclick = e => { const b = e.target.closest('button'); if (!b) return; set.rounds = b.dataset.d ? Math.max(1, Math.min(99, (R || 20) + (R ? +b.dataset.d : 0))) : R ? 0 : 20; drawHome(); };
  $('rounds').onchange = e => { const n = Math.round(+e.target.value); set.rounds = n >= 1 ? Math.min(99, n) : 20; drawHome(); };
  $('rounds').onfocus = e => e.target.select();
  M.opts.forEach(([k, , l]) => seg($('o-' + k), l, o[k], v => { o[k] = v; drawHome(); }));
  $('teams').innerHTML = '<span>Format</span><div class="seg" id="tseg"></div>';
  seg($('tseg'), [[false, 'Chacun pour soi'], [true, 'En équipes']], set.teams, v => { set.teams = v; drawHome(); });
  $('players').innerHTML = set.players.map((p, i) => `<div class="pl">${p.b ? `<select id="b${i}" class="bot" aria-label="Niveau du robot ${i + 1}">${Robot.LEVELS.map((l, k) => l && `<option value="${k}" ${p.b === k ? 'selected' : ''}>Robot ${l.t} (moy. ${l.avg})</option>`).filter(Boolean).join('')}</select>` : ''}<input ${p.b ? 'hidden' : ''} id="p${i}" aria-label="Nom du joueur ${i + 1}" maxlength="14" autocomplete="off" value="${esc(p.n)}">${set.teams ? `<select id="t${i}" aria-label="Équipe">${['A', 'B', 'C'].map((t, j) => `<option value="${j}" ${p.t === j ? 'selected' : ''}>Équipe ${t}</option>`).join('')}</select>` : ''}<button data-up="${i}" aria-label="Monter" ${i ? '' : 'disabled'}>↑</button><button data-x="${i}" aria-label="Retirer" ${set.players.length > 1 ? '' : 'disabled'}>×</button></div>`).join('');
  $('addp').disabled = $('addb').disabled = set.players.length >= 5;
  seg($('voice'), [['off', 'Aucune'], ['turn', 'Fin de tour'], ['dart', 'Chaque fléchette']], set.voice, v => { set.voice = v; drawHome(); say('Annonces activées', v !== 'off'); });
  const h = store.get('hist', []);
  $('histbox').hidden = !h.length;
  $('hist').innerHTML = h.slice(0, 8).map(q => `<li><b>${esc(q.w)}</b><span>${esc(q.g)} · ${new Date(q.d).toLocaleDateString('fr-FR', {day:'numeric', month:'short'})}</span></li>`).join('');
  $('resume').hidden = !(game && !game.done && game.ev.length);
  $('msg').textContent = '';
}
$('modes').onclick = e => { const b = e.target.closest('button'); if (b) { set.mode = b.dataset.k; drawHome(); } };
$('players').oninput = $('players').onchange = e => { const i = +e.target.id.slice(1); if (e.target.id[0] === 'p') set.players[i].n = e.target.value; else if (e.target.id[0] === 'b') set.players[i].b = +e.target.value; else set.players[i].t = +e.target.value; store.set('set', set); };
$('players').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.x) set.players.splice(+b.dataset.x, 1); else { const i = +b.dataset.up; [set.players[i-1], set.players[i]] = [set.players[i], set.players[i-1]]; }
  drawHome();
};
$('addp').onclick = () => { set.players.push({n:'Joueur ' + (set.players.length + 1), t:set.players.length % 2}); drawHome(); };

$('addb').onclick = () => { set.players.push({n:'Robot', b:2, t:set.players.length % 2}); drawHome(); };
$('gotour').onclick = () => Tour.open();

function newGame() {
  const P = set.players.map((p, i) => ({n:p.b ? 'Robot ' + Robot.LEVELS[p.b].t : p.n.trim() || 'Joueur ' + (i + 1), t:p.t, b:p.b || 0}));
  P.forEach((p, i) => { const k = P.slice(0, i).filter(q => q.b && q.b === p.b).length; if (p.b && k) p.x = p.n + ' ' + (k + 1); }); P.forEach(p => { if (p.x) p.n = p.x; });
  if (P.every(p => p.b)) return void ($('msg').textContent = 'Il faut au moins un joueur humain.');
  let sides = P.map(p => ({name:p.n, players:[p.n], bots:[p.b]}));
  if (set.teams) {
    sides = [0, 1, 2].map(t => ({name:'Équipe ' + 'ABC'[t], players:P.filter(p => p.t === t).map(p => p.n), bots:P.filter(p => p.t === t).map(p => p.b)})).filter(s => s.players.length);
    if (sides.length < 2) return void ($('msg').textContent = 'Répartissez les joueurs dans au moins deux équipes.');
  }
  if (set.mode === 'killer' && sides.length < 2) return void ($('msg').textContent = 'Le Killer se joue à deux ou plus.');
  const act = document.activeElement; if (act && act.id === 'rounds') act.blur();       // valeur en cours de frappe
  const cfg = {mode:set.mode, ...set.o[set.mode], rounds:roundsFor(set.mode), sides};
  if (cfg.mode === 'killer') { const n = [...Engine.ORDER]; cfg.numbers = sides.map(() => n.splice(Math.random() * n.length | 0, 1)[0]); }
  launch(cfg); return true;
}
function launch(cfg) {
  game = {id:Date.now(), cfg, ev:[], done:false}; saveGame(); show('game'); update(); speakTurn(true);
}
$('start').onclick = () => { unlockVoice(); newGame(); };
$('startcam').onclick = () => { unlockVoice(); if (newGame()) openCalib(); };
$('resume').onclick = () => { unlockVoice(); show('game'); update(); };

function show(id) {
  for (const s of ['home', 'game', 'calib', 'tour']) $(s).hidden = s !== id;
  if (id === 'home') drawHome(); if (id === 'home' || id === 'tour') stopCam(); if (id !== 'tour') Tour.leave(); if (id !== 'calib') wake(id === 'game');
  scrollTo(0, 0);
}

// ---------- Cible dessinée ----------
function boardSVG(dots = '', dim = false) {
  const p = {bull:6.35, ring:15.9, ti:97, to:108, di:160, do:171}, q = (r, a) => { a = a * Math.PI / 180; return (r * Math.sin(a)).toFixed(1) + ' ' + (-r * Math.cos(a)).toFixed(1); };
  const arc = (a, r0, r1) => `M${q(r0, a-9)}L${q(r1, a-9)}A${r1} ${r1} 0 0 1 ${q(r1, a+9)}L${q(r0, a+9)}A${r0} ${r0} 0 0 0 ${q(r0, a-9)}`;
  let s = '';
  Engine.ORDER.forEach((n, i) => {
    const e = i % 2 === 0, a = i * 18, c = e ? '#171614' : '#ead9b0', k = e ? '#d62f33' : '#0f7a4e';
    s += `<path d="${arc(a, 15, 171)}" fill="${c}"/><path d="${arc(a, p.ti, p.to)}${arc(a, p.di, p.do)}" fill="${k}"/><text x="${(190 * Math.sin(a * Math.PI / 180)).toFixed(1)}" y="${(8 - 190 * Math.cos(a * Math.PI / 180)).toFixed(1)}">${n}</text>`;
  });
  return `<svg viewBox="-212 -212 424 424" aria-hidden="true" font-size="24" font-weight="600" text-anchor="middle" fill="#f2e6c8"><circle r="211" fill="#171614"/><g ${dim ? 'opacity=".9"' : ''}>${s}</g><circle r="15.9" fill="#0f7a4e"/><circle r="6.6" fill="#d62f33"/>${dots}</svg>`;
}

// ---------- Cartes de chaleur ----------
// Points où placer une fléchette (mm). Avec la caméra : la position vue. À la main : on ne connaît que la case,
// donc la chaleur est répartie sur toute cette case.
function spotsOf(d) {
  if (d.x !== undefined) return [[d.x, d.y, 1]];
  if (!d.m) return [];
  if (d.n === 25) return d.m === 2 ? [[0, 0, 1]] : [0, 1, 2, 3, 4, 5].map(k => [11 * Math.cos(k * Math.PI / 3), 11 * Math.sin(k * Math.PI / 3), 1 / 6]);
  const a = Engine.ORDER.indexOf(d.n) * 18, out = [], add = (r, o, w) => { const t = (a + o) * Math.PI / 180; out.push([r * Math.sin(t), -r * Math.cos(t), w]); };
  if (d.m > 1) for (const o of [-5, 0, 5]) add(d.m === 2 ? 166 : 103, o, 1 / 3);
  else { for (const r of [120, 135, 150]) for (const o of [-5, 0, 5]) add(r, o, .08); for (const [r, w] of [[40, .05], [60, .1], [82, .13]]) add(r, 0, w); }
  return out;
}
const G = 108, CELL = 4;                         // grille de 108 × 108 cases de 4 mm
function heatGrid(darts) {
  const g = new Float32Array(G * G), s2 = 2 * 11 * 11;
  for (const d of darts) for (const [x, y, w] of spotsOf(d)) {
    const cx = x / CELL + G / 2, cy = y / CELL + G / 2;
    for (let j = Math.max(0, cy - 9 | 0); j < Math.min(G, cy + 10); j++) for (let i = Math.max(0, cx - 9 | 0); i < Math.min(G, cx + 10); i++) {
      const dx = (i + .5 - cx) * CELL, dy = (j + .5 - cy) * CELL; g[j * G + i] += w * Math.exp(-(dx * dx + dy * dy) / s2);
    }
  }
  return g;
}
// Du rouge sombre au presque blanc ; la transparence laisse voir la cible là où il y a peu de fléchettes.
const RAMP = [[0, 120, 20, 20, 0], [.18, 178, 34, 30, .62], [.45, 240, 100, 20, .85], [.72, 255, 190, 40, .94], [1, 255, 250, 215, 1]];
function heatColor(t) {
  let k = 1; while (k < RAMP.length - 1 && t > RAMP[k][0]) k++;
  const a = RAMP[k - 1], b = RAMP[k], f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); return [1, 2, 3, 4].map(i => a[i] + (b[i] - a[i]) * f);
}
const LUT = Array.from({length:256}, (_, i) => heatColor(i / 255));
let plain = {};                                  // fond de cible assombri, dessiné une fois par taille
function plainBoard(px) {
  if (plain[px]) return plain[px];
  if (Object.keys(plain).length > 6) plain = {};
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.scale(px / 424, px / 424); g.translate(212, 212);
  const disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }; disc(211, '#12110f');
  Engine.ORDER.forEach((n, i) => {
    const a = (i * 18 - 99) * Math.PI / 180, b = a + Math.PI / 10, e = i % 2 === 0;
    const sec = (r0, r1, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r1, a, b); g.arc(0, 0, r0, b, a, true); g.closePath(); g.fill(); g.strokeStyle = '#12110f'; g.lineWidth = 1; g.stroke(); };
    sec(16, 171, e ? '#24211e' : '#5a5342'); sec(97, 108, e ? '#6a2a2a' : '#23503d'); sec(160, 171, e ? '#6a2a2a' : '#23503d');
    g.fillStyle = '#d8ccb0'; g.font = '600 25px "Barlow Condensed","Arial Narrow",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = (i * 18 - 90) * Math.PI / 180; g.fillText(n, 191 * Math.cos(m), 191 * Math.sin(m) + 1);
  });
  disc(16, '#23503d'); disc(6.6, '#6a2a2a');
  return plain[px] = c;
}
function paintHeat(cv, darts, max, now) {
  const b = cv.getBoundingClientRect(), dp = Math.min(2, devicePixelRatio || 1), W = Math.round(b.width * dp), H = Math.round(b.height * dp), px = Math.min(W, H);
  if (px < 20) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'), ox = (W - px) / 2, oy = (H - px) / 2; g.clearRect(0, 0, W, H); g.drawImage(plainBoard(px), ox, oy);
  const h = heatGrid(darts); max = max || Math.max(1.6, h.reduce((a, v) => Math.max(a, v), 0));
  const t = document.createElement('canvas'); t.width = t.height = G; const tc = t.getContext('2d'), im = tc.createImageData(G, G);
  for (let i = 0; i < h.length; i++) { const q = LUT[Math.min(255, Math.pow(h[i] / max, .6) * 255 | 0)]; im.data[i*4] = q[0]; im.data[i*4+1] = q[1]; im.data[i*4+2] = q[2]; im.data[i*4+3] = h[i] / max < .004 ? 0 : q[3] * 255; }
  tc.putImageData(im, 0, 0);
  const k = px / 424, z = G * CELL * k; g.save(); g.beginPath(); g.arc(ox + px / 2, oy + px / 2, 211 * k, 0, 7); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(t, ox + px / 2 - z / 2, oy + px / 2 - z / 2, z, z); g.restore();
  (now || []).forEach((d, i) => {                // fléchettes du tour en cours
    const s = spotsOf(d); if (!s.length) return;
    let x = 0, y = 0; if (d.x === undefined && d.m === 1 && d.n !== 25) [x, y] = s[4]; else if (d.n === 25 && d.m === 1 && d.x === undefined) [x, y] = s[0]; else if (s.length === 3) [x, y] = s[1]; else [x, y] = s[0];
    const R = Math.hypot(x, y); if (R > 200) { x *= 200 / R; y *= 200 / R; }
    const X = ox + px / 2 + (x + (d.x === undefined ? (i - 1) * 7 : 0)) * k, Y = oy + px / 2 + y * k, r = Math.max(7 * dp, 13 * k);
    g.fillStyle = '#fff'; g.strokeStyle = '#171614'; g.lineWidth = r * .28; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#171614'; g.font = `700 ${r * 1.5}px "Barlow Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, X, Y + r * .08);
  });
}
// Toutes les fléchettes réellement lancées par un joueur depuis le début de la partie.
const dartsOf = (side, pi) => [...S.log.filter(q => q.side === side && q.pi === pi).flatMap(q => q.darts), ...(S.cur === side && S.pi === pi ? S.turn.darts : [])].filter(d => d.i >= 0);
function drawMaps(box) {
  const P = S.sides.flatMap((s, i) => s.players.map((n, pi) => ({n, d:dartsOf(i, pi)}))), open = box.querySelector('.wide'), was = open ? open.dataset.k : -1, land = innerWidth > innerHeight;
  box.className = 'heats n' + P.length; box.style.setProperty('--c', P.length === 1 ? 1 : land || innerWidth > 700 ? Math.min(P.length, P.length === 4 && innerWidth < 700 ? 2 : 3) : 2);
  box.innerHTML = P.map((p, k) => {
    const cnt = {}; p.d.forEach(d => { if (d.m) { const t = lab(d); cnt[t] = (cnt[t] || 0) + 1; } });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0], out = p.d.filter(d => !d.m).length, n = p.d.length;
    return `<button class="ht ${+was === k ? 'wide' : ''}" data-k="${k}"><canvas></canvas><b>${esc(p.n)}</b><span>${n} fléchette${n > 1 ? 's' : ''}${out ? `, ${out} ratée${out > 1 ? 's' : ''}` : ''}</span><span>${top && top[1] > 1 ? `Le plus touché : ${top[0]} (${top[1]} fois)` : '&nbsp;'}</span></button>`;
  }).join('');
  // Même échelle pour tous : la part des fléchettes de chacun, pour comparer même si l'un a plus lancé.
  const share = P.map(p => heatGrid(p.d).reduce((a, v) => Math.max(a, v), 0) / Math.max(1, p.d.length)), top = Math.max(...share, .0001);
  const tip = box.parentNode.querySelector('.hint'); if (tip) tip.textContent = 'Plus c’est clair, plus il y a de fléchettes.' + (P.length > 1 ? ' Touchez une carte pour l’agrandir.' : '');
  const paint = () => box.querySelectorAll('canvas').forEach((c, k) => paintHeat(c, P[k].d, Math.max(1.6, top * P[k].d.length)));
  paint(); box.onclick = e => { const b = e.target.closest('.ht'); if (!b || P.length < 2) return; const on = b.classList.contains('wide'); box.querySelectorAll('.ht').forEach(q => q.classList.remove('wide')); if (!on) b.classList.add('wide'); paint(); if (!on) b.scrollIntoView({block:'nearest'}); };
}
function refreshMaps() {
  if (!cam.on && !$('game').hidden) paintHeat($('draw'), dartsOf(S.cur, S.pi), 0, S.turn.darts);
  if (!$('maps').hidden) drawMaps($('mapsl')); if (!$('end').hidden) drawMaps($('endl'));
}
$('heat').onclick = $('heatb').onclick = $('draw').onclick = () => { closePad(); $('maps').hidden = false; $('maps').scrollTop = 0; refreshMaps(); arm(); };
$('mapsx').onclick = () => { $('maps').hidden = true; arm(); };
addEventListener('resize', () => { if (S && !$('game').hidden) refreshMaps(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { plain = {}; if (S && !$('game').hidden) refreshMaps(); });

$('hero').insertAdjacentHTML('afterbegin', boardSVG());

// ---------- Affichage de partie ----------
const lab = d => !d.m ? '0' : d.n === 25 ? (d.m === 2 ? 'BULL' : '25') : ['', '', 'D', 'T'][d.m] + d.n;
const MK = ['', '<path d="M4 20L20 4"/>', '<path d="M4 20L20 4M4 4l16 16"/>', '<path d="M6.5 17.5l11-11m-11 0l11 11"/><circle cx="12" cy="12" r="10"/>'];
const mark = n => n ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6">${MK[n]}</svg>` : '';
const title = c => ({x01:`${c.start}` + (c.in === 'double' ? ' · double in' : '') + ({double:' · double out', master:' · master out'}[c.out] || ''), cricket:{standard:'Cricket', cut:'Cricket Cut-Throat', noscore:'Cricket sans points'}[c.variant], killer:'Killer', clock:'Tour de l’horloge', shanghai:'Shanghai', countup:'Count-Up'}[c.mode]);
const tName = n => n === 25 ? 'Bull' : n;

function update() {
  S = Engine.replay(game.cfg, game.ev); saveGame();
  const c = S.cfg, s = S.sides[S.cur], T = S.turn, team = s.players.length > 1 || c.sides.some(q => q.players.length > 1), done = S.legWin !== null;
  $('title').textContent = title(c);
  $('leg').textContent = (c.legs > 1 || c.sets > 1) ? S.sides.map(q => (c.sets > 1 ? q.sets + '.' : '') + q.legs).join('–') + ` · T${S.round}` + (c.rounds ? '/' + c.rounds : '') : 'Tour ' + S.round + (c.rounds ? '/' + c.rounds : '');
  $('leg').classList.toggle('last', !!c.rounds && S.round >= c.rounds);
  $('act').className = done ? 'win' : T.bust ? 'bust' : '';
  $('who').textContent = S.player + (team ? ' · ' + s.name.replace('Équipe ', '') : '');
  let big = s.score, sub = '', txt = false, fins = [];
  if (c.mode === 'x01') {
    const co = !T.over && s.open && Engine.checkout(s.score, 3 - T.darts.length, c.out);
    if (co) fins = Engine.checkouts(s.score, 3 - T.darts.length, c.out);
    sub = T.bust ? 'Dépassé, le tour ne compte pas' : co ? (cam.on ? co.map(q => lab(q)).join('  ') : '') : !s.open ? 'Il faut un double pour entrer' : !T.over && s.score <= 170 ? 'Pas de finish ce tour' : '';
  }
  if (c.mode === 'cricket') sub = c.variant === 'noscore' ? '' : c.variant === 'cut' ? 'Le plus bas gagne' : 'points';
  if (c.mode === 'cricket' && c.variant === 'noscore') { big = Engine.CRICKET.filter(n => s.marks[n] > 2).length; sub = 'numéros fermés sur 7'; }
  if (c.mode === 'killer') { big = s.num; sub = `<span class="lf">${life(s, c)}</span> ` + (s.killer ? 'Visez les autres' : c.zone === 'double' ? `Touchez le double ${s.num}` : `Touchez le ${s.num}`); }
  if (c.mode === 'clock') { const t = Engine.clockTargets(c)[s.pos]; big = t ? tName(t) : 'Fini'; txt = !(t < 25); sub = ({any:'Visez ce numéro', double:'Visez le double', triple:t === 25 ? 'Visez le centre' : 'Visez le triple'})[c.zone]; }
  if (c.mode === 'shanghai') sub = `Visez le ${S.round}`;
  if (done) { big = S.legWin.length > 1 ? 'Égalité' : S.limit && S.sides.length < 2 ? 'Terminé' : 'Gagné'; txt = true; sub = S.legWin.map(i => S.sides[i].name).map(esc).join(' et '); }
  $('big').textContent = big; $('big').classList.toggle('txt', txt); $('sub').innerHTML = sub;
  // Finish proposés : le plus simple en grand, les variantes à côté.
  $('fin').hidden = !fins.length; const way = f => f.map(lab).join('·');
  $('fin').innerHTML = fins.length ? `<small>Finish</small><b>${way(fins[0])}</b>${fins.slice(1).map(f => `<span>${way(f)}</span>`).join('')}` : '';
  $('game').classList.toggle('tab', c.mode === 'cricket');
  const pct = byHits(c), live = avg(s, S.pi) || (pct ? '0 %' : '0,0');
  $('slots').innerHTML = [0, 1, 2].map(i => { const d = T.darts[i]; return `<button data-s="${i}" class="${d?.alt?.length ? 'doubt' : ''} ${i === T.darts.length && !T.over ? 'now' : ''}" aria-label="Fléchette ${i + 1}${d ? ' : ' + lab(d) : ''}" ${d || i === T.darts.length && !T.over ? '' : 'disabled'}>${d ? lab(d) + (d.alt?.length ? '<small>à vérifier</small>' : '') : '–'}</button>`; }).join('') + `<div>${live}<small>${pct ? 'touchées' : 'moyenne'}</small>${pct ? '' : `<small>ce tour : ${T.pts}</small>`}</div>`;
  if (c.mode === 'cricket') {
    const on = i => i === S.cur ? 'class="on"' : '';
    $('others').innerHTML = `<table><thead><tr><th></th>${S.sides.map((q, i) => `<th ${on(i)}>${esc(q.name)}<b>${q.score}</b></th>`).join('')}</tr></thead><tbody>${Engine.CRICKET.map(n => `<tr class="${S.sides.every(q => q.marks[n] > 2) ? 'shut' : ''}"><td>${n === 25 ? 'Bull' : n}</td>${S.sides.map((q, i) => `<td ${on(i)}>${mark(q.marks[n])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    $('others').style.cssText = 'max-height:none;flex-shrink:0';
  } else {
    $('others').style.cssText = '';
    $('others').innerHTML = S.sides.length < 2 ? '' : !cam.on ? `<div class="chips">${S.sides.map((q, i) => {
      const v = c.mode === 'killer' ? q.num : c.mode === 'clock' ? tName(Engine.clockTargets(c)[q.pos] || '✓') : q.score, a = avg(q);
      return `<div class="chip ${i === S.cur ? 'me' : ''} ${c.mode === 'killer' && !q.lives ? 'out' : ''}"><span>${esc(q.name)}</span><b>${v}</b><small class="${c.mode === 'killer' ? 'vies' : ''}">${c.mode === 'killer' ? `<span class="lf">${life(q, c)}</span>` : a ? (byHits(c) ? '' : 'moy. ') + a : '&nbsp;'}</small></div>`;
    }).join('')}</div>` : S.sides.map((q, i) => {
      const v = c.mode === 'killer' ? `<span class="lf">${life(q, c)}</span><b>${q.num}</b>` : c.mode === 'clock' ? `<b>${tName(Engine.clockTargets(c)[q.pos] || '✓')}</b>` : `<b>${q.score}</b>`;
      const a = avg(q); return `<div class="row ${i === S.cur ? 'me' : ''} ${c.mode === 'killer' && !q.lives ? 'out' : ''}"><span class="n">${esc(q.name)}</span><small>${q.killer ? 'killer · ' : ''}${a && !byHits(c) ? 'moy. ' : ''}${a}</small>${v}</div>`;
    }).join('');
  }
  drawKeys();
  $('undo').disabled = !game.ev.length; if (!$('past').hidden) drawPast(); $('miss').disabled = $('kb').disabled = T.over || done || !!bot();
  $('end').hidden = !S.over;
  if (S.over) drawEnd(); else if (game.done) { game.done = false; saveGame(); store.set('hist', store.get('hist', []).filter(h => h.id !== game.id)); }
  camText(); layout(); refreshMaps(); arm();
}
// ---------- Clavier permanent (sans caméra) ----------
let kmul = 1;
function drawKeys() {
  if (cam.on) return;
  const c = S.cfg, s = S.sides[S.cur], off = S.turn.over || S.legWin !== null || bot() ? 'disabled' : '', crk = c.mode === 'cricket';
  seg($('kmult'), [[1, 'Simple'], [2, 'Double'], [3, 'Triple']], kmul, v => { kmul = v; drawKeys(); });
  // Numéros utiles mis en avant : la cible du moment selon le jeu.
  const tgt = c.mode === 'clock' ? [Engine.clockTargets(c)[s.pos]] : c.mode === 'shanghai' ? [S.round] : c.mode === 'killer' ? (s.killer ? S.sides.filter(q => q !== s && q.lives).map(q => q.num) : [s.num]) : [];
  const key = (n, t, k = '') => `<button data-n="${n}" class="${k} ${tgt.includes(n) ? 'tgt' : ''}" ${off || (n === 25 && kmul === 3 ? 'disabled' : '')}>${t}</button>`;
  $('knums').className = crk ? 'crk' : '';
  $('knums').innerHTML = (crk ? [20, 19, 18, 17, 16, 15] : [...Array(20).keys()].map(i => i + 1)).map(n => key(n, n)).join('') + key(25, kmul === 2 ? 'Bull' : '25') + key(0, 'Raté', 'zero');
}
$('knums').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const n = +b.dataset.n, m = n ? kmul : 0; kmul = 1; if (!addDart({n, m})) drawKeys(); };
const life = (s, c) => Array.from({length:c.lives}, (_, i) => `<i class="${i < s.lives ? '' : 'x'}"></i>`).join('');
// Moyenne en direct depuis le début de la partie, tour en cours compris.
// Jeux à points : points pour 3 fléchettes. Cricket, Killer, Horloge : part des fléchettes qui touchent.
const byHits = c => ['cricket', 'killer', 'clock'].includes(c.mode);
const rate = (t, c) => !t.darts ? '' : byHits(c) ? Math.round(t.hits / t.darts * 100) + ' %' : (t.pts / t.darts * 3).toFixed(1).replace('.', ',');
function avg(q, pi) {
  const t = {darts:0, pts:0, hits:0}, add = (d, p, h) => { t.darts += d; t.pts += p; t.hits += h; };
  q.st.forEach((s, i) => { if (pi === undefined || i === pi) add(s.darts, s.pts, s.hits); });
  if (q === S.sides[S.cur] && !S.turn.over) add(S.turn.darts.length, S.turn.pts, S.turn.hits);
  return rate(t, S.cfg);
}
function drawEnd() {
  const c = S.cfg, w = S.winners.map(i => S.sides[i].name);
  $('endt').textContent = w.length > 1 ? 'Égalité' : S.sides.length > 1 ? w[0] + ' gagne' : 'Terminé';
  $('ends').textContent = S.shanghai ? 'Shanghai !' : (w.length > 1 ? w.join(' et ') : title(c)) + (S.limit ? ` · limite de ${c.rounds} tours atteinte` : '');
  const x = c.mode === 'x01', cu = ['shanghai', 'countup'].includes(c.mode);
  const cols = [['Fléch.', t => t.darts], [byHits(c) ? 'Fléch. qui touchent' : 'Moyenne par tour', t => rate(t, c) || '–'], ...(x || cu ? [['Meilleur tour', t => t.best]] : []), ...(x ? [['180', t => t.s180]] : []), ...(cu ? [['Points', t => t.pts]] : [])];
  $('stats').innerHTML = `<table><thead><tr><th></th>${cols.map(q => `<th>${q[0]}</th>`).join('')}</tr></thead><tbody>${S.sides.flatMap(s => s.players.map((n, i) => `<tr><td>${esc(n)}</td>${cols.map(q => `<td>${q[1](s.st[i])}</td>`).join('')}</tr>`)).join('')}</tbody></table>`;
  const tr = !!c.tour; $('valid2').hidden = !tr; $('again').hidden = tr; $('endhome').textContent = tr ? 'Retour au tournoi sans valider' : 'Changer de jeu';
  if (!game.done) {
    game.done = true; saveGame();
    store.set('hist', [{id:game.id, d:Date.now(), g:title(c), w:w.length > 1 ? 'Égalité' : w[0]}, ...store.get('hist', []).filter(h => h.id !== game.id)].slice(0, 50));
  }
}

// ---------- Actions ----------
// Niveau du robot si c'est à lui de jouer, sinon 0.
const bot = () => { const b = S && S.cfg.sides[S.cur].bots; return b && b[S.pi] || 0; };
function addDart(d) {
  if (S.over || S.legWin !== null || S.turn.over || (bot() && !d.bot)) return false;
  game.ev.push({t:'d', ...d}); update(); announce(d); return true;
}
function nextTurn() { if (S.over) return; game.ev.push({t:'n'}); update(); if (S.over) announceEnd(); else speakTurn(); }
$('undo').onclick = $('endundo').onclick = () => {
  // Le passage au joueur suivant est automatique : l'annuler annule aussi la fléchette d'avant.
  const back = () => { const e = game.ev.pop(); if (e?.t === 'n' && game.ev.length && game.ev[game.ev.length - 1].t === 'd') game.ev.pop(); };
  back(); for (S = Engine.replay(game.cfg, game.ev); bot() && game.ev.length; S = Engine.replay(game.cfg, game.ev)) back();      // on remonte jusqu'à un joueur humain
  closePad(); update();
};
const absorb = () => { if (cam.on && cam.st === 'unknown') cam.trk.absorb(); };   // fléchette mal vue, saisie à la main
$('miss').onclick = () => { absorb(); addDart({n:0, m:0}); };
// Passage automatique au joueur suivant : après un court délai, le temps de voir le tour (plus long en fin de manche).
// Avec la caméra, c'est le retrait des fléchettes qui fait passer, sauf si aucune n'est plantée.
let autoT = 0, overAt = 0;
const waiting = () => S && !S.over && (S.turn.over || S.legWin !== null);
function arm() {
  clearTimeout(autoT); $('act').classList.remove('bascule');
  if (!waiting()) overAt = 0;
  if (!S || S.over || $('game').hidden || ['pad', 'past', 'maps'].some(i => !$(i).hidden)) return;           // une correction est en cours
  if (!waiting()) { if (bot()) autoT = setTimeout(() => { if (bot() && !waiting() && !S.over) addDart(Robot.lance(S, Engine, Vision, bot())); }, S.turn.darts.length ? 1100 : 1500); return; }
  overAt = overAt || Date.now();
  if (cam.on && !bot() && (cam.trk.onBoard || cam.trk.removing)) return;
  const t = S.legWin !== null ? 3500 : 1500; $('act').style.setProperty('--t', t + 'ms'); void $('act').offsetWidth; $('act').classList.add('bascule');
  autoT = setTimeout(() => { if (waiting()) nextTurn(); }, t);
}
const stuck = () => cam.on && !bot() && waiting() && overAt && Date.now() - overAt > 12000;            // retrait non vu par la caméra
$('quit').onclick = () => { closePad(); $('past').hidden = $('maps').hidden = true; clearTimeout(autoT); if (game.cfg.tour) Tour.open(true); else show('home'); };
$('endhome').onclick = () => { if (game.cfg.tour) Tour.open(true); else show('home'); };
$('valid2').onclick = () => { if (Tour.finish(game.cfg, S)) Tour.open(true); else show('home'); };
$('again').onclick = () => {
  const c = JSON.parse(JSON.stringify(game.cfg)); c.sides.push(c.sides.shift());
  if (c.numbers) c.numbers.push(c.numbers.shift());
  launch(c);
};
let edit = -1, mul = 1;
let slot = null;                       // fléchette d'un tour passé que la caméra n'avait pas comptée
function openPad(i, past) {
  past = past || {...S.turn, at:game.ev.length - 1};      // tour en cours
  const d = past.darts[i]; edit = d ? d.i : -1; slot = null;
  if (d && d.i < 0) { slot = {pos:past.at, fill:past.darts.slice(0, i).filter(q => q.i < 0).length}; }
  calm(); mul = d?.m || 1;
  $('padt').textContent = d ? `Corriger la fléchette ${i + 1} (${lab(d)})` : `Fléchette ${i + 1}`;
  $('alts').innerHTML = (d?.alt || []).map((a, k) => `<button data-a="${k}">${lab(a)}</button>`).join('') + (d?.alt?.length ? `<button data-a="ok">${lab(d)} est juste</button>` : '');
  $('alts').onclick = e => { const b = e.target.closest('button'); if (b) pick(b.dataset.a === 'ok' ? d : d.alt[b.dataset.a]); };
  drawPad(); $('pad').hidden = false; arm();
}
function drawPad() {
  seg($('mult'), [[1, 'Simple'], [2, 'Double'], [3, 'Triple']], mul, v => { mul = v; drawPad(); });
  $('nums').innerHTML = [...Array(20).keys()].map(i => `<button data-n="${i + 1}">${i + 1}</button>`).join('') + `<button data-n="25" ${mul === 3 ? 'disabled' : ''}>${mul === 2 ? 'Bull' : '25'}</button><button data-n="0">Raté</button>`;
}
$('nums').onclick = e => { const b = e.target.closest('button'); if (b) { const n = +b.dataset.n; pick({n, m:n ? mul : 0}); } };
function pick(d) {
  if (edit >= 0 || slot) {
    const o = slot ? {n:0, m:0} : game.ev[edit], same = o.n === d.n && o.m === d.m;
    if (same) { if (!slot) game.ev[edit] = {...o, alt:undefined}; closePad(); return update(); }
    const fix = () => Engine.amend(game.cfg, game.ev, slot ? slot.pos : edit, d, slot?.fill), r = fix();
    const done = () => { game.ev = fix().ev; closePad(); $('past').hidden = true; update(); say('Corrigé : ' + spoken(d), set.voice === 'dart'); };
    if (!r.lost) return done();
    $('warnt').textContent = `Cette correction change le déroulé de la partie. ${r.lost > 1 ? `Les ${r.lost} fléchettes jouées ensuite seront effacées` : 'La fléchette jouée ensuite sera effacée'}.`;
    $('warnok').onclick = done; $('warn').hidden = false; for (const k of ['mult', 'nums', 'alts']) $(k).hidden = true;
  } else { absorb(); addDart({n:d.n, m:d.m}); if (S.turn.over || S.over || cam.on) closePad(); else openPad(S.turn.darts.length); }
}
const calm = () => { $('warn').hidden = true; for (const k of ['mult', 'nums', 'alts']) $(k).hidden = false; };
const closePad = () => { $('pad').hidden = true; edit = -1; slot = null; arm(); };
$('warnno').onclick = closePad;
const turnsNow = () => S.turn.darts.length ? [...S.log, {...S.turn, name:S.player, round:S.round, leg:S.legNo, at:game.ev.length - 1}] : S.log;
function drawPast() {
  const all = turnsNow();
  $('turns').innerHTML = !all.length ? '<p>Aucune fléchette lancée pour l’instant.</p>' : all.map((q, k) => `<div class="trn"><span>${esc(q.name)}<small>${k === S.log.length ? 'en cours, ' : ''}${S.cfg.legs > 1 || S.cfg.sets > 1 ? `manche ${q.leg}, ` : ''}tour ${q.round}</small></span>${[0, 1, 2].map(i => { const d = q.darts[i]; return d ? `<button data-k="${k}" data-i="${i}" class="${d.alt?.length ? 'doubt' : ''}" aria-label="${esc(q.name)}, tour ${q.round}, fléchette ${i + 1} : ${lab(d)}">${lab(d)}</button>` : '<i></i>'; }).join('')}<b>${q.bust ? 0 : q.darts.reduce((a, d) => a + d.n * d.m, 0)}</b></div>`).reverse().join('');
}
$('back').onclick = $('endfix').onclick = () => { closePad(); drawPast(); $('past').hidden = false; $('past').scrollTop = 0; arm(); };
$('pastx').onclick = () => { $('past').hidden = true; closePad(); };
$('turns').onclick = e => { const b = e.target.closest('button'); if (b) openPad(+b.dataset.i, turnsNow()[+b.dataset.k]); };
$('padx').onclick = closePad; $('kb').onclick = () => openPad(S.turn.darts.length);
$('slots').onclick = e => { const b = e.target.closest('button'); if (b) openPad(+b.dataset.s); };

// ---------- Voix ----------
let voice = null;
const pickVoice = () => { try { voice = speechSynthesis.getVoices().filter(v => v.lang.startsWith('fr')).sort((a, b) => (b.lang === 'fr-FR') - (a.lang === 'fr-FR'))[0] || null; } catch {} };
try { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); } catch {}
function say(t, ok = true) { if (!ok || set.voice === 'off') return; try { const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; if (voice) u.voice = voice; u.rate = 1.05; speechSynthesis.speak(u); } catch {} }
function unlockVoice() { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {} }
const spoken = d => !d.m ? 'raté' : d.n === 25 ? (d.m === 2 ? 'bull' : 'vingt-cinq') : ['', '', 'double ', 'triple '][d.m] + d.n;
function announce(d) {
  const T = S.turn, c = S.cfg;
  say(spoken(d), set.voice === 'dart');
  if (S.over || S.legWin !== null) return announceEnd();
  const last = T.darts[T.darts.length - 1];
  if (last?.note === 'killer') say(S.player + ' devient killer');
  if (T.over) say(T.bust ? 'Dépassé' : ['x01', 'countup', 'shanghai'].includes(c.mode) ? 'Total ' + T.pts : 'Tour terminé');
}
function announceEnd() { say(S.over ? (S.winners.length > 1 ? 'Égalité' : S.sides[S.winners[0]].name + (S.limit && S.sides.length < 2 ? ', partie terminée' : ' gagne la partie')) : S.legWin.length > 1 ? 'Manche nulle' : S.sides[S.legWin[0]].name + ' gagne la manche'); }
function speakTurn(first) {
  const s = S.sides[S.cur]; let t = S.sides.length > 1 || first ? S.player : '';
  if (S.cfg.mode === 'x01' && s.score <= 170) t += `, il reste ${s.score}`;
  if (S.cfg.mode === 'clock') t += `, visez le ${tName(Engine.clockTargets(S.cfg)[s.pos])}`;
  if (S.cfg.mode === 'shanghai' && S.cur === S.starter) t += `, visez le ${S.round}`;
  if (S.cfg.rounds > 1 && S.round === S.cfg.rounds && S.cur === S.starter) say('Dernier tour');
  if (t) say(t);
}

// ---------- Écran allumé ----------
let lock = null;
async function wake(on) { try { if (on && !lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null; } else if (!on && lock) { await lock.release(); lock = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (!$('game').hidden) wake(true); if (cam.stream) { $('video').play().catch(() => {}); if (cam.trk) cam.trk.prev = null; } });

// ---------- Caméra ----------
const cam = {stream:null, on:false, st:'', trk:null, pts:null, kind:store.get('kind', 'steel'), prof:null, timer:0};
const profOf = k => ({...Vision.PROFILES[k], ...(k === 'soft' ? store.get('soft', {}) : {})});
cam.prof = profOf(cam.kind);
const TXT = {'':'Saisie à la main', wait:'Ne bougez plus, je regarde la cible', idle:'Prêt, lancez', ready:'Prêt, lancez', motion:'Mouvement…', big:'Quelque chose cache la cible', moved:'Le téléphone ou la cible a bougé. Recalez la caméra.', removing:'Retirez les fléchettes', full:'Retirez les fléchettes', unknown:'Fléchette mal vue, saisissez-la', dart:'Fléchette vue', cleared:'Prêt, lancez'};
function camText() {
  if (!S) return;
  let t = TXT[cam.on ? cam.st : ''] || ''; const over = S.turn.over || S.legWin !== null;
  if (cam.on && over && cam.st !== 'moved') t = 'Retirez les fléchettes pour continuer';
  if (cam.on && bot()) t = 'Le robot joue…';
  $('camtxt').textContent = t; $('cambtn').textContent = stuck() ? 'Passer' : cam.on ? 'Recaler' : 'Caméra';
  $('dot').className = !cam.on ? '' : ['moved', 'unknown', 'big'].includes(cam.st) ? 'no' : ['motion', 'wait'].includes(cam.st) || over ? 'mv' : 'ok';
}
// Certains iPhone (iOS 16 et 17, depuis l'icône d'accueil) ne répondent jamais à la demande de caméra, sans erreur.
// D'où : retour visible immédiat, délai maximal, demandes de plus en plus simples et diagnostic lisible.
let tries = 0, step = '', session = 0;
const HERE = location.host + location.pathname.replace(/[^/]*$/, '');      // l'application peut être dans un sous-dossier
const standalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode:standalone)').matches));
const pause = ms => new Promise(r => setTimeout(r, ms));
async function startCam() {
  if (cam.stream) stopCam();
  const me = ++session, fail = n => { const e = new Error(n); e.name = n; return e; }, md = navigator.mediaDevices;
  step = 'demande'; if (!md || !md.getUserMedia) throw fail(window.isSecureContext === false ? 'NotSecure' : 'Unsupported');
  const back = {facingMode:{ideal:'environment'}};
  const ask = [{...back, width:{ideal:1920}, height:{ideal:1080}}, back, {facingMode:'environment'}, true][tries++ % 4];
  const req = md.getUserMedia({audio:false, video:ask});        // appelé directement pendant l'appui sur le bouton
  let late = false;
  req.then(s => { if (late || me !== session) s.getTracks().forEach(t => t.stop()); }, () => {});
  const got = await Promise.race([req, pause(15000).then(() => { late = true; throw fail('NoAnswer'); }), new Promise((_, no) => { $('opstop').onclick = () => { late = true; no(fail('Cancel')); }; })]);
  if (me !== session) throw fail('Cancel');
  cam.stream = got; step = 'image';
  const v = $('video'); let stop = false; $('opstop').onclick = () => stop = true;
  v.muted = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.srcObject = got;
  const play = () => { try { const p = v.play(); if (p) p.catch(() => {}); } catch {} };
  $('opplay').onclick = play; v.onloadedmetadata = play; play();
  for (let i = 0; i < 300 && !(v.videoWidth && v.readyState >= 2 && !v.paused); i++) {
    if (stop) { stopCam(); throw fail('Cancel'); }
    if (i === 40) { $('opplay').hidden = false; $('oph').textContent = 'L’image tarde à venir : touchez « Afficher l’image ».'; }
    if (i === 60) { v.srcObject = null; v.srcObject = got; play(); }
    await pause(50);
  }
  if (!v.videoWidth || v.readyState < 2) { step = 'image ' + v.readyState + ' ' + v.videoWidth + ' ' + (got.getVideoTracks()[0] || {}).readyState + ((got.getVideoTracks()[0] || {}).muted ? ' coupée' : ''); stopCam(); throw fail('NoImage'); }
  step = 'ok'; tries = 0;
  got.getVideoTracks()[0].onended = () => { if (cam.stream === got) { stopCam(); if (S) update(); } };
}
// ---------- Vue en direct de la cible ----------
let zoom = store.get('zoom', false), liveAt = 0, liveRun = false;
function layout() {
  const g = $('game'), on = cam.on, tall = innerHeight > innerWidth;
  g.classList.toggle('live', on); g.classList.toggle('man', !on); g.classList.toggle('zoom', on && zoom);
  $('live').hidden = $('zoom').hidden = !on; $('draw').hidden = on; $('zoom').textContent = zoom ? 'Réduire' : 'Agrandir';
  // En vertical : cible au-dessus des points s'il y a la place, sinon côte à côte.
  g.classList.toggle('stack', on && tall && $('act').clientHeight >= 320);
  if (on && !liveRun) { liveRun = true; requestAnimationFrame(liveView); }
}
$('zoom').onclick = $('live').onclick = () => { zoom = !zoom; store.set('zoom', zoom); layout(); };
addEventListener('resize', () => { if (S && !$('game').hidden) layout(); });
function liveView(now) {
  if (!cam.on || $('game').hidden) { liveRun = false; return; }
  requestAnimationFrame(liveView);
  if (now - liveAt < 60) return; liveAt = now;
  const v = $('video'), c = $('live'), r = cam.roi, b = c.getBoundingClientRect(), dp = Math.min(2, devicePixelRatio || 1), W = Math.round(b.width * dp), H = Math.round(b.height * dp);
  if (!W || !H || v.readyState < 2 || v.videoWidth !== cam.vw) return;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d'), k = Math.min(W / r.sw, H / r.sh), free = W - r.sw * k, ox = free > 80 * dp ? Math.max(0, free - 96 * dp) / 2 : free / 2, oy = (H - r.sh * k) / 2;
  // On remplit le cadre avec l'image autour de la cible quand elle existe.
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const sx = Math.max(0, r.x0 - ox / k), sy = Math.max(0, r.y0 - oy / k), ex = Math.min(v.videoWidth, r.x0 + (W - ox) / k), ey = Math.min(v.videoHeight, r.y0 + r.sh + oy / k);
  const at = (x, y) => { const q = Vision.apply(cam.H, x, y); return [ox + (q[0] - r.x0) * k, oy + (q[1] - r.y0) * k]; };
  g.drawImage(v, sx, sy, ex - sx, ey - sy, ox + (sx - r.x0) * k, oy + (sy - r.y0) * k, (ex - sx) * k, (ey - sy) * k);
  // Contour des doubles : vert = prêt, jaune = attendre, rouge = problème.
  const d = $('dot').className; g.strokeStyle = d === 'ok' ? '#35c77f' : d === 'no' ? '#ff4a4f' : '#e9b500'; g.lineWidth = 3 * dp; g.beginPath();
  for (let a = 0; a <= 72; a++) { const q = at(170 * Math.sin(a * Math.PI / 36), 170 * Math.cos(a * Math.PI / 36)); g[a ? 'lineTo' : 'moveTo'](q[0], q[1]); } g.stroke();
  // Une étiquette par fléchette lue, à l'endroit où l'application a vu la pointe.
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${17 * dp}px "Barlow Condensed",sans-serif`;
  const put = [], tips = S.turn.darts.filter(q => q.x !== undefined).map(q => at(q.x, q.y));
  S.turn.darts.forEach(q => {
    if (q.x === undefined) return;
    const [x, y] = at(q.x, q.y), t = lab(q), w = g.measureText(t).width + 12 * dp, h = 22 * dp;
    // Première place libre autour de la pointe, pour que les étiquettes ne se recouvrent pas.
    const s = w / 2 + 12 * dp, u = 24 * dp, spots = [[0, -u], [s, 0], [-s, 0], [0, u], [s, -u], [-s, -u], [s, u], [-s, u]].map(([a, b]) => [Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x + a)), Math.max(h / 2 + 2, Math.min(H - h / 2 - 2, y + b))]);
    const [tx, ty] = spots.find(([a, b]) => tips.every(o => Math.abs(o[0] - a) > w / 2 + 6 * dp || Math.abs(o[1] - b) > h / 2 + 6 * dp) && put.every(o => Math.abs(o[0] - a) > (o[2] + w) / 2 || Math.abs(o[1] - b) > h)) || spots[0]; put.push([tx, ty, w]);
    g.lineWidth = 3 * dp; g.strokeStyle = '#171614'; g.beginPath(); g.arc(x, y, 6 * dp, 0, 7); g.stroke();
    g.lineWidth = 1.5 * dp; g.strokeStyle = '#ffe14d'; g.stroke();
    g.fillStyle = '#ffe14d'; g.fillRect(tx - w / 2, ty - h / 2, w, h); g.fillStyle = '#171614'; g.fillText(t, tx, ty + dp);
  });
}
function stopCam() { clearTimeout(cam.timer); cam.on = false; cam.st = ''; cam.stream?.getTracks().forEach(t => t.stop()); cam.stream = null; layout(); }
$('cambtn').onclick = $('barcam').onclick = () => { if (stuck()) { cam.trk.force = true; nextTurn(); } else openCalib(); };
function camHelp(e) {
  const n = e?.name || 'Erreur', app = standalone();
  const [t, l] = n === 'NotAllowedError' || n === 'SecurityError' ? ['La caméra est refusée', [
      ...(app ? [] : ['Dans Safari, touchez « aA » (ou l’icône à gauche de l’adresse), puis « Réglages du site web », et mettez « Appareil photo » sur « Autoriser ».']),
      'Ouvrez les Réglages de l’iPhone, puis Safari (dans « Apps » sur les versions récentes), puis « Appareil photo », et choisissez « Demander » ou « Autoriser ».',
      'Dans Réglages > Temps d’écran > Contenu et confidentialité, vérifiez que l’appareil photo n’est pas bloqué.',
      app ? 'Fermez complètement l’application, rouvrez-la, puis touchez « Caméra » et « Autoriser ».' : 'Rechargez cette page, puis touchez « Caméra » et « Autoriser ».']]
    : n === 'NotReadableError' || n === 'AbortError' ? ['La caméra est déjà utilisée', ['Fermez les autres applications qui utilisent l’appareil photo (Appareil photo, FaceTime, WhatsApp).', 'Touchez « Réessayer ».']]
    : n === 'NotSecure' ? ['Adresse non sécurisée', ['Ouvrez l’adresse qui commence par https://.']]
    : n === 'Unsupported' ? ['Ce navigateur ne donne pas accès à la caméra', ['Ouvrez l’adresse dans Safari, et non depuis WhatsApp, Messenger ou une autre application.']]
    : n === 'NotFoundError' ? ['Aucune caméra trouvée', ['Redémarrez le téléphone, puis réessayez.']]
    : app ? ['La caméra ne répond pas', ['C’est un défaut connu de certains iPhone quand l’application est ouverte depuis l’écran d’accueil. Elle marche en général dans Safari.', 'Touchez « Ouvrir dans Safari ». Si rien ne se passe, ouvrez Safari et tapez : ' + HERE + 'safari.html', 'Depuis cette page Safari, ajoutez une nouvelle icône à l’écran d’accueil et supprimez l’ancienne.']]
    : ['La caméra ne démarre pas', ['Touchez « Réessayer ».', 'Si cela continue, fermez complètement Safari ou l’application, puis rouvrez-la.']];
  $('cet').textContent = t; $('ces').innerHTML = l.map(q => `<li>${esc(q)}</li>`).join('');
  const os = (navigator.userAgent.match(/OS (\d+[_\d]*)/) || [])[1];
  $('cec').textContent = `Code : ${n}${e?.message && e.message !== n ? ' – ' + e.message : ''} · étape : ${step} · iOS ${os ? os.replace(/_/g, '.') : '?'} · ${app ? 'écran d’accueil' : 'navigateur'} · ${$('ver').textContent}`;
  $('cesaf').hidden = !app; $('cesaf').href = 'x-safari-https://' + HERE + 'safari.html';
  $('camerr').hidden = false;
}
$('cer').onclick = () => { $('camerr').hidden = true; openCalib(); }; $('cex').onclick = () => { $('camerr').hidden = true; };
async function openCalib() {
  closePad(); $('maps').hidden = true; clearTimeout(autoT); clearTimeout(cam.timer); cam.on = false; try { speechSynthesis.cancel(); } catch {}
  $('opening').hidden = false; $('opplay').hidden = true; $('oph').textContent = 'Si l’iPhone le demande, touchez « Autoriser ».'; $('video').classList.add('big');
  let err = null; try { await startCam(); } catch (e) { err = e; }
  $('opening').hidden = true; $('video').classList.remove('big');
  if (err) { cam.stream = null; update(); if (err.name !== 'Cancel') camHelp(err); return; }
  show('calib'); wake(true);
  const v = $('video'), sv = store.get('cal', null);
  cam.fit = 0;
  if (sv && Math.abs(sv.w / sv.h - v.videoWidth / v.videoHeight) < .02) cam.pts = sv.pts.map(p => [p[0] * v.videoWidth, p[1] * v.videoHeight]);
  else cam.pts = defPts();
  drawKind(); loopView(); setTimeout(autoFit, 700);
}
function defPts() { const v = $('video'), w = v.videoWidth, h = v.videoHeight, k = Math.min(w, h) * .36 / 170; return Vision.ANCH.map(p => [w / 2 + p[0] * k, h / 2 + p[1] * k]); }
function drawKind() {
  seg($('kind'), [['steel', 'Cible liège'], ['soft', 'Cible électronique']], cam.kind, k => { cam.kind = k; store.set('kind', k); cam.prof = profOf(k); drawKind(); });
  $('rings').hidden = cam.kind !== 'soft';
  $('rings').innerHTML = [['di', 'Double, intérieur', 145, 166], ['to', 'Triple, extérieur', 95, 118], ['ti', 'Triple, intérieur', 82, 108], ['ring', 'Anneau du 25', 10, 26], ['bull', 'Bull', 4, 14]].map(([k, t, a, b]) => `<label>${t}<input type="range" data-r="${k}" min="${a}" max="${b}" step=".5" value="${cam.prof[k]}"></label>`).join('');
}
$('rings').oninput = e => { cam.prof[e.target.dataset.r] = +e.target.value; store.set('soft', cam.prof); };
const full = document.createElement('canvas'), fctx = full.getContext('2d', {willReadFrequently:true});
function grab() { const v = $('video'); if (full.width !== v.videoWidth || full.height !== v.videoHeight) { full.width = v.videoWidth; full.height = v.videoHeight; } fctx.drawImage(v, 0, 0); return fctx.getImageData(0, 0, full.width, full.height); }
function autoFit() {
  if ($('calib').hidden || !$('video').videoWidth) return;
  $('hint').textContent = 'Recherche de la cible…';
  setTimeout(() => {
    const im = grab(), a = Vision.refine(im.data, im.width, im.height, cam.pts, cam.prof);
    let b = a; if (a.score < .5) { const c = Vision.autoFind(im.data, im.width, im.height, cam.prof); if (c && c.score > a.score) b = c; }
    if (b.score > .38) { cam.pts = b.pts; cam.fit = b.score; } else cam.fit = -1;
    hint();
  }, 30);
}
$('auto').onclick = autoFit;
// Les couleurs se répètent tous les deux numéros : si le téléphone est très penché, le calage peut se décaler d'autant.
$('turn').onclick = () => {
  const H = Vision.homography(Vision.ANCH, cam.pts); if (!H) return;
  const c = Math.cos(Math.PI / 5), s = Math.sin(Math.PI / 5); cam.pts = Vision.ANCH.map(([x, y]) => Vision.apply(H, x*c - y*s, x*s + y*c)); hint();
};
function pose() { const v = $('video'), H = Vision.homography(Vision.ANCH, cam.pts); return H && {H, ...Vision.cameraPos(H, v.videoWidth, v.videoHeight), res:Math.min(Math.hypot(cam.pts[0][0]-cam.pts[2][0], cam.pts[0][1]-cam.pts[2][1]), Math.hypot(cam.pts[1][0]-cam.pts[3][0], cam.pts[1][1]-cam.pts[3][1])) / 340}; }
function hint() {
  const p = pose(); let t = cam.fit > 0 ? 'Cible trouvée. Vérifiez que les lignes suivent les anneaux et que les numéros sont les mêmes que sur votre cible.' : cam.fit < 0 ? 'Cible non reconnue. Glissez les 4 points sur le bord extérieur des doubles, entre les deux numéros jaunes, puis recalez.' : 'Glissez les 4 points sur le bord extérieur des doubles, entre les deux numéros jaunes.';
  let w = '';
  if (p && p.res < 1.2) w = 'Rapprochez le téléphone : la cible est trop petite.';
  else if (p && p.angle < 15) w = 'Décalez le trépied sur le côté : de face, les pointes sont mal vues.';
  else if (p && p.angle > 58) w = 'Angle trop fort : revenez un peu vers l’avant.';
  $('hint').innerHTML = t + (w ? ` <b>${w}</b>` : '');
}
// Vue de calibrage : image, grille projetée, loupe pendant le glissement.
let drag = -1, fitV = null;
function loopView() {
  if ($('calib').hidden) return;
  const c = $('ov'), v = $('video'), r = c.getBoundingClientRect(), dp = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * dp), Hh = Math.round(r.height * dp);
  if (c.width !== W || c.height !== Hh) { c.width = W; c.height = Hh; }
  const g = c.getContext('2d'), vw = v.videoWidth || 16, vh = v.videoHeight || 9, k = Math.min(W / vw, Hh / vh), ox = (W - vw*k) / 2, oy = (Hh - vh*k) / 2;
  fitV = {k, ox, oy, dp};
  g.fillStyle = '#000'; g.fillRect(0, 0, W, Hh); g.drawImage(v, ox, oy, vw*k, vh*k);
  const paint = (lw) => {
    const H = Vision.homography(Vision.ANCH, cam.pts); if (!H) return;
    const p = cam.prof; g.lineWidth = lw; g.strokeStyle = '#00e5ff';
    const poly = f => { g.beginPath(); f((x, y, m) => { const q = Vision.apply(H, x, y); g[m ? 'moveTo' : 'lineTo'](ox + q[0]*k, oy + q[1]*k); }); g.stroke(); };
    for (const R of [p.do, p.di, p.to, p.ti, p.ring, p.bull]) poly(l => { for (let a = 0; a <= 72; a++) l(R * Math.sin(a * Math.PI / 36), R * Math.cos(a * Math.PI / 36), !a); });
    for (let i = 0; i < 20; i++) { const a = (i * 18 + 9) * Math.PI / 180; poly(l => { l(p.ring * Math.sin(a), -p.ring * Math.cos(a), 1); l(p.do * Math.sin(a), -p.do * Math.cos(a)); }); }
    // Les 20 numéros, chacun dans son secteur : ils doivent correspondre à ceux de la vraie cible.
    // En jaune, les deux numéros qui entourent chaque point à régler (aux fils à 9° avant 20, 6, 3 et 11).
    const mm = Math.hypot(cam.pts[0][0]-cam.pts[2][0], cam.pts[0][1]-cam.pts[2][1]) / 340 * k, fs = Math.max(11*dp, Math.min(26*dp, 27 * mm));
    g.font = `700 ${fs}px "Barlow Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = fs / 4; g.strokeStyle = '#000'; g.lineJoin = 'round';
    Engine.ORDER.forEach((n, i) => {
      const a = i * Math.PI / 10, q = Vision.apply(H, 135 * Math.sin(a), -135 * Math.cos(a)), x = ox + q[0]*k, y = oy + q[1]*k;
      g.strokeText(n, x, y); g.fillStyle = i % 5 === 0 || i % 5 === 4 ? '#ffe14d' : '#fff'; g.fillText(n, x, y);
    });
    cam.pts.forEach(p => { g.strokeStyle = '#fff'; g.lineWidth = 3*dp; g.beginPath(); g.arc(ox + p[0]*k, oy + p[1]*k, 13*dp, 0, 7); g.stroke(); });
  };
  paint(1.3 * dp);
  if (drag >= 0) {
    const z = 4, R = 62*dp, [px, py] = cam.pts[drag], x = ox + px*k, y = oy + py*k, lx = x < W/2 ? W - R - 10*dp : R + 10*dp, ly = R + 10*dp;
    g.save(); g.beginPath(); g.arc(lx, ly, R, 0, 7); g.clip(); g.drawImage(v, lx - px*k*z, ly - py*k*z, vw*k*z, vh*k*z);
    g.strokeStyle = '#ffe14d'; g.lineWidth = dp; g.beginPath(); g.moveTo(lx - R, ly); g.lineTo(lx + R, ly); g.moveTo(lx, ly - R); g.lineTo(lx, ly + R); g.stroke(); g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 3*dp; g.beginPath(); g.arc(lx, ly, R, 0, 7); g.stroke();
  }
  requestAnimationFrame(loopView);
}
const toImg = e => { const r = $('ov').getBoundingClientRect(), {k, ox, oy, dp} = fitV; return [((e.clientX - r.left)*dp - ox) / k, ((e.clientY - r.top)*dp - oy) / k]; };
let grabOff = [0, 0];
$('ov').onpointerdown = e => {
  const p = toImg(e); let b = 60 * fitV.dp / fitV.k; drag = -1;
  cam.pts.forEach((q, i) => { const d = Math.hypot(q[0]-p[0], q[1]-p[1]); if (d < b) { b = d; drag = i; } });
  if (drag >= 0) { grabOff = [cam.pts[drag][0] - p[0], cam.pts[drag][1] - p[1]]; try { $('ov').setPointerCapture(e.pointerId); } catch {} }
};
$('ov').onpointermove = e => { if (drag < 0) return; const p = toImg(e); cam.pts[drag] = [p[0] + grabOff[0], p[1] + grabOff[1]]; };
$('ov').onpointerup = $('ov').onpointercancel = () => { if (drag >= 0) { drag = -1; cam.fit = 0; hint(); } };
$('cancel').onclick = () => { stopCam(); show('game'); update(); };
$('valid').onclick = () => {
  const v = $('video'), p = pose(); if (!p) return;
  store.set('cal', {w:v.videoWidth, h:v.videoHeight, pts:cam.pts.map(q => [q[0] / v.videoWidth, q[1] / v.videoHeight])});
  // On ne lit que la zone utile de l'image, réduite si besoin.
  const cs = [[-200, -200], [200, -200], [200, 200], [-200, 200]].map(q => Vision.apply(p.H, ...q)), X = cs.map(q => q[0]), Y = cs.map(q => q[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...X))), y0 = Math.max(0, Math.floor(Math.min(...Y))), x1 = Math.min(v.videoWidth, Math.ceil(Math.max(...X))), y1 = Math.min(v.videoHeight, Math.ceil(Math.max(...Y)));
  const k = Math.min(1, 1100 / Math.max(x1 - x0, y1 - y0)), w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k);
  const Hc = Vision.homography(Vision.ANCH, cam.pts.map(q => [(q[0] - x0) * k, (q[1] - y0) * k]));
  cam.roi = {x0, y0, sw:x1 - x0, sh:y1 - y0, w, h}; cam.H = p.H; cam.vw = v.videoWidth; cam.map = Vision.buildMap(Hc, w, h);
  cam.cv = document.createElement('canvas'); cam.cv.width = w; cam.cv.height = h; cam.cx = cam.cv.getContext('2d', {willReadFrequently:true});
  cam.trk = new Vision.Tracker(p); cam.buf = null; cam.on = true; cam.st = 'wait'; show('game'); update(); watch();
};
function watch() {
  clearTimeout(cam.timer); if (!cam.on) return;
  const t0 = performance.now(), v = $('video');
  if (!document.hidden && v.readyState >= 2 && !$('game').hidden) {
    if (v.videoWidth !== cam.vw) { cam.st = 'moved'; camText(); }       // téléphone tourné : le calage n'est plus valable
    else {
      const r = cam.roi; cam.cx.drawImage(v, r.x0, r.y0, r.sw, r.sh, 0, 0, r.w, r.h);
      cam.buf = Vision.warp(cam.cx.getImageData(0, 0, r.w, r.h).data, r.w, cam.map, cam.buf);
      const e = cam.trk.tick(cam.buf, S.turn.over || S.legWin !== null || S.over || bot() ? 0 : 3 - S.turn.darts.length);
      seen(e);
    }
  }
  cam.timer = setTimeout(watch, Math.max(30, 130 - (performance.now() - t0)));
}
function seen(e) {
  if (e.type === 'dart') for (const f of e.all) {
    const s = Vision.scoreAt(f.x, f.y, cam.prof), alt = Vision.alternatives(f.x, f.y, cam.prof).filter(a => a.n * a.m !== s.n * s.m);
    addDart({n:s.n, m:s.m, x:+f.x.toFixed(1), y:+f.y.toFixed(1), alt, auto:1});
  }
  if (e.type === 'cleared' && !S.over && !bot() && (S.turn.over || S.turn.darts.length || S.legWin !== null)) nextTurn();
  if (e.type === 'unknown' && cam.st !== 'unknown') say('Fléchette mal vue');
  if (e.type === 'moved' && cam.st !== 'moved') say('La caméra a bougé');
  if (cam.st !== e.type || stuck() !== ($('cambtn').textContent === 'Passer')) { cam.st = e.type; camText(); }
}

// ---------- Tournoi ----------
const Tour = TournoiUI({$, esc, seg, store, show, launch, openCalib, unlockVoice, game:() => game, resume:() => { unlockVoice(); show('game'); update(); }});

// ---------- Démarrage ----------
if (game && !game.done && game.ev.length) { show('game'); update(); } else show('home');
window.appReady = true;
// Un badge d'hébergeur (Netlify…) flotte en bas de l'écran : on remonte les boutons pour qu'il ne cache rien.
let lift = 0;
setInterval(() => {
  const ours = ['home', 'game', 'calib', 'tour', 'video'], els = new Set([...document.querySelectorAll('iframe'), ...[...document.body.children, ...document.documentElement.children].filter(e => !ours.includes(e.id) && !/^(HEAD|BODY|SCRIPT|STYLE|LINK)$/.test(e.tagName))]);
  let n = 0;
  els.forEach(e => { const r = e.getBoundingClientRect(); if (r.width > 20 && r.height > 10 && r.height < 100 && r.bottom > innerHeight - 40 && r.top < innerHeight && getComputedStyle(e).position === 'fixed') n = Math.max(n, Math.ceil(innerHeight - r.top)); });
  if (n !== lift) { lift = n; document.documentElement.style.setProperty('--bot', n ? `max(env(safe-area-inset-bottom,0px),${n}px)` : 'env(safe-area-inset-bottom,0px)'); }
}, 700);
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});
}

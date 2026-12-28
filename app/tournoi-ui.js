// Écrans du tournoi et synchronisation entre téléphones.
// Base de données en direct (Firebase Realtime Database) : mettre ici son adresse. Vide = échange par message.
const TOURNOI_BASE = 'https://tournoi-fl-default-rtdb.europe-west1.firebasedatabase.app';
function TournoiUI(App) {
  const {$, esc, seg, store, show} = App, X = Tournoi;
  const DB = (store.get('base', '') || TOURNOI_BASE).replace(/\/+$/, '');
  const me = store.get('moi', '') || Math.random().toString(36).slice(2, 10); store.set('moi', me);
  let all = store.get('tours', []).filter(q => q && X.clean(q.T)), cur = store.get('tourcur', null), view = 'list', tab = 'm', sheet = null, first = 0, note = '', ask = '', sure = false;
  const E0 = i => ({n:'', p:''});
  let D = store.get('tnew', null) || {name:'', teams:[E0(), E0(), E0(), E0()], fmt:'direct', ar:false, third:true, best:2, legs:1, legsF:2, g:'501', out:'double', v:'standard', rounds:20};
  const save = () => { store.set('tours', all.slice(0, 12)); store.set('tourcur', cur); };
  const get = () => all.find(q => q.T.id === cur);
  const name = (T, id) => { const t = T.teams[id - 1]; return t ? t.n : '…'; };
  const gameTxt = g => g.mode === 'cricket' ? {standard:'Cricket', cut:'Cricket Cut-Throat', noscore:'Cricket sans points'}[g.variant] : g.start + ({double:' double out', master:' master out', single:''}[g.out]);
  const pl = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');

  // ---------- Synchronisation en direct ----------
  let es = null, on = false, timer = 0;
  const api = (code, path) => `${DB}/t/${code}/${path}.json`;
  function push(q, path, val) { if (!q.code) return; q.pend = q.pend || {}; q.pend[path] = val; save(); flush(); }
  let busy = false;
  async function flush() {
    if (busy || !DB) return; busy = true; clearTimeout(timer); let fail = false;
    for (const q of all) for (const path of Object.keys(q.pend || {})) {
      const v = q.pend[path], s = JSON.stringify(v);
      try { const r = await fetch(api(q.code, path), {method:'PUT', body:s}); if (!r.ok) throw 0; if (JSON.stringify(q.pend[path]) === s) delete q.pend[path]; } catch (e) { fail = true; }
    }
    busy = false; save(); status(); const left = all.some(q => Object.keys(q.pend || {}).length); if (fail || left) timer = setTimeout(flush, fail ? 5000 : 50);
  }
  // La base fait foi, sauf pour ce que ce téléphone n'a pas encore réussi à envoyer.
  function take(q, d) {
    if (!d) return;
    if (d.cfg) { try { const T = X.clean(JSON.parse(d.cfg)); if (T) q.T = T; } catch (e) {} }
    q.R = X.cleanAll(d.r || {}); q.C = d.c || {};
    for (const p in q.pend || {}) { const [k, m] = p.split('/'); if (k === 'r') q.R[m] = q.pend[p]; if (k === 'c') { if (q.pend[p]) q.C[m] = q.pend[p]; else delete q.C[m]; } }
  }
  function listen() {
    if (es) { es.close(); es = null; } on = false; const q = get(); if (!DB || !q || !q.code || view !== 'run') return status();
    const s = es = new EventSource(`${DB}/t/${q.code}.json`); let raw = null;
    const got = multi => e => {
      if (s !== es) return; on = true; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (!m) return;
      const set = (path, v) => { const k = path.split('/').filter(Boolean); if (!k.length) { raw = v; return; } raw = raw && typeof raw === 'object' ? raw : {}; let o = raw; for (const z of k.slice(0, -1)) o = o[z] = o[z] && typeof o[z] === 'object' ? o[z] : {}; if (v === null) delete o[k[k.length - 1]]; else o[k[k.length - 1]] = v; };
      if (multi) for (const k in m.data) set(m.path + '/' + k, m.data[k]); else set(m.path, m.data);
      take(q, raw); save(); if (view === 'run' && !sheet) draw(); else status();
    };
    s.addEventListener('put', got(false)); s.addEventListener('patch', got(true));
    s.onerror = () => { if (s !== es) return; on = false; status(); s.close(); es = null; setTimeout(() => { if (!es) listen(); }, 4000); };
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('tour').hidden) { listen(); flush(); } });
  function status() {
    const el = $('tst'), q = get(); if (!el || !q) return; const n = Object.keys(q.pend || {}).length;
    el.textContent = q.code ? (on && !n ? 'En direct' : n ? `${pl(n, 'envoi')} en attente du réseau` : 'Connexion…') : ''; el.className = on && !n ? 'ok' : '';
  }
  const code6 = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint32Array(6)); return [...r].map(v => A[v % A.length]).join(''); };
  async function join(txt) {
    const imp = X.unpack(txt);
    if (imp) {
      const q = all.find(z => z.T.id === imp.T.id); let msg;
      if (q) { const m = X.merge(q.R, imp.R); q.R = m.R; msg = m.n ? `${pl(m.n, 'résultat')} ${m.n > 1 ? 'reçus' : 'reçu'}.` : 'Rien de nouveau, ce téléphone est déjà à jour.'; } else { all.unshift({T:imp.T, R:imp.R, C:{}}); msg = 'Tournoi ajouté sur ce téléphone.'; }
      cur = imp.T.id; view = 'run'; note = msg; save(); return draw();
    }
    const c = String(txt).trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(c)) { note = 'Code non reconnu. Copiez le message en entier.'; return draw(); }
    if (!DB) { note = 'Les codes courts demandent la synchronisation en direct, qui n’est pas encore activée.'; return draw(); }
    note = 'Recherche du tournoi…'; draw();
    try {
      const r = await fetch(`${DB}/t/${c}.json`); if (!r.ok) throw 0; const d = await r.json();
      const T = d && d.cfg && X.clean(JSON.parse(d.cfg)); if (!T) { note = 'Aucun tournoi avec ce code.'; return draw(); }
      let q = all.find(z => z.T.id === T.id); if (!q) all.unshift(q = {T, R:{}, C:{}}); q.code = c; take(q, d); cur = T.id; view = 'run'; note = ''; save(); draw(); listen();
    } catch (e) { note = 'Pas de réseau, réessayez.'; draw(); }
  }
  async function share() {
    const q = get(), t = q.code ? `Tournoi « ${q.T.name} » : ouvrez l’application de fléchettes, puis Tournoi > Rejoindre, et tapez le code ${q.code}` : `Tournoi « ${q.T.name} ». Copiez ce message, puis dans l’application de fléchettes : Tournoi > Rejoindre > Coller.\n${X.pack(q.T, q.R)}`;
    let ok = false; try { if (navigator.share) { await navigator.share({text:t}); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {}
    note = ok ? 'Message copié. Collez-le dans WhatsApp ou un SMS.' : 'Partage impossible ici : copiez le texte ci-dessous.'; ask = ok ? '' : t; draw();
  }

  // ---------- Résultats ----------
  function setRes(mid, r) { const q = get(); q.R[mid] = {...r, ts:Date.now()}; if (q.C) delete q.C[mid]; push(q, 'r/' + mid, q.R[mid]); push(q, 'c/' + mid, null); save(); }
  const isLive = (q, m) => { const c = q.C && q.C[m.id]; return m.state === 'ready' && c && Date.now() - c.ts < 3 * 36e5 ? c : null; };
  function play(camera) {
    const q = get(), T = q.T, m = X.resolve(T, q.R).M.find(z => z.id === sheet), ids = first ? [m.b, m.a] : [m.a, m.b];
    const c = {by:me, ts:Date.now()}; q.C = q.C || {}; q.C[m.id] = c; push(q, 'c/' + m.id, c); save();
    const sides = ids.map(id => { const t = T.teams[id - 1]; return {name:t.n, players:t.p.length ? t.p : [t.n]}; });
    sheet = null; App.launch({...T.game, legs:m.final ? T.legsF : T.legs, sets:1, ko:!!m.ko, sides, tour:{t:T.id, m:m.id, ids}}); if (camera) App.openCalib();
  }
  // Fin d'une partie de tournoi : on enregistre les manches et les moyennes.
  function finish(cfg, S) {
    const q = all.find(z => z.T.id === cfg.tour.t); if (!q) return false; cur = q.T.id;
    const tot = i => S.sides[i].st.reduce((a, s) => [a[0] + s.pts, a[1] + s.darts], [0, 0]), [p0, p1] = [tot(0), tot(1)], x = cfg.mode === 'x01', [a, b] = cfg.tour.ids;
    let la = S.sides[0].legs, lb = S.sides[1].legs; if (S.winners.length > 1) la = lb = 0;
    setRes(cfg.tour.m, {a, b, la, lb, pa:x ? p0[0] : 0, da:x ? p0[1] : 0, pb:x ? p1[0] : 0, db:x ? p1[1] : 0}); return true;
  }

  // ---------- Écrans ----------
  function draw() {
    const el = $('tbox'), q = get(); if (view === 'run' && !q) view = 'list';
    $('ttl').textContent = view === 'new' ? 'Nouveau tournoi' : view === 'run' ? q.T.name : 'Tournois';
    if (view === 'list') el.innerHTML = list(); else if (view === 'new') drawNew(el); else el.innerHTML = run(q);
    if (view === 'run') { seg($('ttab'), [['m', 'Matchs'], ['c', 'Classement'], ...(q.T.fmt !== 'ligue' && q.T.fmt !== 'serie' ? [['b', 'Tableau']] : [])], tab, v => { tab = v; draw(); }); status(); }
    $('tsheet').hidden = !sheet || view !== 'run'; if (sheet && view === 'run') drawSheet(q);
  }
  const say = () => note ? `<p class="tnote" role="status">${esc(note)}</p>` : '';
  function list() {
    return `<button class="go" data-a="new">Créer un tournoi</button><h2>Rejoindre</h2><p class="hint">${DB ? 'Tapez le code à 6 caractères, ou collez le message reçu.' : 'Collez ici le message reçu d’un autre téléphone, en entier.'}</p><div class="tjoin"><input id="tcode" autocomplete="off" autocapitalize="characters" aria-label="Code du tournoi" placeholder="${DB ? 'Code' : 'Coller le message'}"><button data-a="join">Rejoindre</button></div>${say()}`
      + (all.length ? `<h2>Sur ce téléphone</h2>${all.map(q => { const r = X.resolve(q.T, q.R); return `<button class="tli" data-o="${esc(q.T.id)}"><b>${esc(q.T.name)}</b><span>${pl(q.T.teams.length, 'équipe')} · ${r.over ? 'gagné par ' + esc(name(q.T, r.champ)) : pl(r.left, 'match') + ' à jouer'}</span></button>`; }).join('')}` : '');
  }
  const draft = () => X.clean({id:'new00000', name:D.name.trim(), teams:D.teams.map((t, i) => ({n:t.n.trim() || 'Équipe ' + (i + 1), p:t.p.split(/[,;+&/]/).map(s => s.trim()).filter(Boolean)})), fmt:D.fmt, ar:D.ar, third:D.third, best:D.best, legs:D.legs, legsF:D.legsF, ts:Date.now(),
    game:D.g === 'cricket' ? {mode:'cricket', variant:D.v, rounds:D.rounds} : {mode:'x01', start:+D.g, out:D.out, rounds:D.rounds}});
  function drawNew(el) {
    const n = D.teams.length, fs = X.formats(n); if (!fs.some(f => f.k === D.fmt)) D.fmt = fs[0].k; store.set('tnew', D);
    const cnt = f => { const T = {...draft(), fmt:f}, [a, b] = X.count(T); return a === b ? pl(a, 'match') : `${a} à ${b} matchs`; };
    const league = ['ligue', 'ligue2', 'ligue4', 'poules'].includes(D.fmt) && !(n === 2), semis = (D.fmt === 'direct' && n >= 4) || D.fmt === 'ligue4' || D.fmt === 'poules', hasF = D.fmt !== 'ligue' && D.fmt !== 'serie';
    const row = (t, id) => `<div class="opt"><span>${t}</span><div class="seg" id="${id}"></div></div>`;
    el.innerHTML = `<input id="tn" maxlength="30" placeholder="Nom du tournoi" aria-label="Nom du tournoi" value="${esc(D.name)}"><h2>Équipes</h2><div class="opt"><span>Nombre</span><div class="stp"><button data-a="less" aria-label="Une équipe de moins" ${n <= 2 ? 'disabled' : ''}>−</button><b>${n}</b><button data-a="more" aria-label="Une équipe de plus" ${n >= 8 ? 'disabled' : ''}>+</button></div></div>
      ${D.teams.map((t, i) => `<div class="tt"><b>${i + 1}</b><input data-n="${i}" maxlength="18" autocomplete="off" aria-label="Nom de l’équipe ${i + 1}" placeholder="Équipe ${i + 1}" value="${esc(t.n)}"><input data-p="${i}" maxlength="60" autocomplete="off" aria-label="Joueurs de l’équipe ${i + 1}" placeholder="Joueurs (facultatif)" value="${esc(t.p)}"></div>`).join('')}
      <p class="hint">Séparez les joueurs par une virgule : ils lanceront à tour de rôle.</p><button data-a="mix">Tirage au sort de l’ordre</button>
      <h2>Format</h2><div class="fmts">${fs.map(f => `<button data-f="${f.k}" aria-pressed="${f.k === D.fmt}"><b>${f.t}</b><span>${f.d}</span><i>${cnt(f.k)}</i></button>`).join('')}</div>
      ${D.fmt === 'serie' ? row('Victoires pour gagner', 'x-best') : ''}${league ? row('Rencontres', 'x-ar') : ''}${semis ? row('Petite finale', 'x-third') : ''}
      <h2>Règles des matchs</h2>${row('Jeu', 'x-g')}${D.g === 'cricket' ? row('Variante', 'x-v') : row('Sortie', 'x-out')}${row('Manches gagnantes', 'x-legs')}${hasF && n > 2 ? row('En finale', 'x-legsF') : ''}${row('Tours maximum', 'x-rounds')}${say()}<button class="go" data-a="create">Lancer le tournoi</button>`;
    const s = (id, l, k) => $('x-' + id) && seg($('x-' + id), l, D[k || id], v => { D[k || id] = v; drawNew(el); });
    s('best', [[2, '2'], [3, '3'], [4, '4'], [5, '5']]); s('ar', [[false, 'Aller simple'], [true, 'Aller-retour']]); s('third', [[true, 'Oui'], [false, 'Non']]);
    s('g', [['301', '301'], ['501', '501'], ['701', '701'], ['cricket', 'Cricket']]); s('v', [['standard', 'Standard'], ['cut', 'Cut-Throat'], ['noscore', 'Sans points']]); s('out', [['single', 'Libre'], ['double', 'Double'], ['master', 'Master']]);
    s('legs', [[1, '1'], [2, '2'], [3, '3'], [4, '4']]); s('legsF', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']]); s('rounds', [[10, '10'], [15, '15'], [20, '20'], [30, '30'], [0, 'Sans']]);
  }
  const score = m => m.res ? `${m.res.la} – ${m.res.lb}` : '–';
  function card(q, m, R) {
    const T = q.T, lv = isLive(q, m), who = (id, s) => id !== null ? esc(name(T, id)) : s.w ? 'Vainqueur ' + short(R, s.w) : s.l ? 'Perdant ' + short(R, s.l) : s.p === 'L' ? s.r + (s.r > 1 ? 'e' : 'er') : `${s.r}${s.r > 1 ? 'e' : 'er'} poule ${s.p}`;
    const w = m.res && m.res.la !== m.res.lb ? (m.win === m.a ? 1 : 2) : 0;
    return `<button class="mt ${m.state} ${lv ? 'live' : ''}" data-m="${m.id}" ${m.state === 'wait' ? 'disabled' : ''}><small>${esc(m.label)}${lv ? ' · en cours' + (lv.by === me ? '' : ' sur un autre téléphone') : ''}</small><span class="${w === 2 ? 'lo' : ''}">${who(m.a, m.A)}</span><b>${score(m)}</b><span class="${w === 1 ? 'lo' : ''}">${who(m.b, m.B)}</span></button>`;
  }
  const short = (R, id) => { const m = R.M.find(z => z.id === id); return m.label.replace('Demi-finale', 'demi').replace('Quart de finale', 'quart').toLowerCase(); };
  function tableHTML(T, rows, q) {
    const avg = rows.some(r => r.avg);
    return `<table class="stand"><thead><tr><th></th><th>Équipe</th><th>J</th><th>G</th><th>N</th><th>P</th><th>Diff.</th>${avg ? '<th>Moy.</th>' : ''}<th>Pts</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="${i < q ? 'q' : ''}"><td>${i + 1}</td><td>${esc(name(T, r.id))}</td><td>${r.j}</td><td>${r.g}</td><td>${r.n}</td><td>${r.p}</td><td>${r.diff > 0 ? '+' : r.diff < 0 ? '−' : ''}${Math.abs(r.diff)}</td>${avg ? `<td>${r.avg ? r.avg.toFixed(1).replace('.', ',') : '–'}</td>` : ''}<td><b>${r.pts}</b></td></tr>`).join('')}</tbody></table>`;
  }
  function run(q) {
    const T = q.T, R = X.resolve(T, q.R), M = R.M.filter(m => m.state !== 'void'), playing = new Set(); M.forEach(m => { if (isLive(q, m)) { playing.add(m.a); playing.add(m.b); } });
    let h = `<div class="thead"><p>${X.formats(T.teams.length).find(f => f.k === T.fmt).t} · ${gameTxt(T.game)}</p>${q.code ? `<p class="tcode">Code <b>${q.code}</b></p>` : ''}<p id="tst"></p><div class="r2"><button data-a="share">${q.code ? 'Inviter' : 'Envoyer aux autres'}</button>${q.code ? '' : '<button data-a="recv">Recevoir</button>'}</div></div>${say()}${ask ? `<textarea readonly rows="4" aria-label="Message à copier">${esc(ask)}</textarea>` : ''}`;
    if (R.over) h += `<div class="champ"><p>Vainqueur du tournoi</p><b>${esc(name(T, R.champ))}</b><ol start="2">${R.podium.slice(1, 4).map(l => `<li>${l.map(id => esc(name(T, id))).join(' et ')}</li>`).join('')}</ol></div>`;
    h += `<div class="seg" id="ttab"></div>`;
    if (tab === 'b' && (T.fmt === 'ligue' || T.fmt === 'serie')) tab = 'm';
    if (tab === 'm') {
      const lv = M.filter(m => isLive(q, m)), rd = M.filter(m => m.state === 'ready' && !isLive(q, m)), free = rd.filter(m => !playing.has(m.a) && !playing.has(m.b)), bz = rd.filter(m => !free.includes(m)), wt = M.filter(m => m.state === 'wait'), dn = M.filter(m => m.state === 'done');
      // À jouer maintenant : des matchs qui peuvent se jouer en même temps, sans équipe en double.
      const used = new Set(), now = free.filter(m => !used.has(m.a) && !used.has(m.b) && (used.add(m.a), used.add(m.b), true)), next = free.filter(m => !now.includes(m)).concat(bz);
      const sec = (t, l) => l.length ? `<h2>${t}</h2><div class="mts">${l.map(m => card(q, m, R)).join('')}</div>` : '';
      h += `<p class="hint">${R.over ? 'Tournoi terminé.' : `${pl(R.left, 'match')} à jouer. Touchez un match pour le lancer ou saisir son résultat.`}</p>` + sec('En cours', lv) + sec(now.length > 1 ? 'À jouer maintenant, en même temps' : 'À jouer maintenant', now) + sec('Ensuite', next) + sec('En attente des équipes', wt) + sec('Terminés', dn.slice().reverse());
    } else if (tab === 'c') {
      const qn = {ligue2:2, ligue4:4, poules:2}[T.fmt] || 0;
      if (T.fmt === 'serie') h += `<div class="serie">${T.teams.map(t => `<div><span>${esc(t.n)}</span><b>${R.wins[t.id] || 0}</b></div>`).join('')}</div><p class="hint">Il faut ${pl(T.best, 'victoire')} pour gagner.</p>`;
      else if (Object.keys(R.tables).length) h += Object.keys(R.tables).map(p => (T.fmt === 'poules' ? `<h2>Poule ${p}</h2>` : '') + tableHTML(T, R.tables[p], qn)).join('') + `<p class="hint">Victoire 2 points, nul 1. En cas d’égalité : différence de manches, manches gagnées, confrontation directe, puis moyenne.${qn ? ' En vert, les qualifiés.' : ''}</p>`;
      else h += `<p class="hint">Dans ce format, il n’y a pas de classement : suivez l’onglet Tableau.</p>`;
    } else {
      const g = {}; M.filter(m => m.phase === 'ko').forEach(m => { const k = m.size === 3 ? 2 : m.size; (g[k] = g[k] || []).push(m); });
      h += `<div class="brk">${Object.keys(g).sort((a, b) => b - a).map(k => `<div>${g[k].slice().sort((a, b) => (b.final ? 1 : 0) - (a.final ? 1 : 0)).map(m => card(q, m, R)).join('')}</div>`).join('')}</div>`;
    }
    return h + `<button class="del" data-a="del">Supprimer de ce téléphone</button>`;
  }
  let man = null;
  function drawSheet(q) {
    const T = q.T, m = X.resolve(T, q.R).M.find(z => z.id === sheet); if (!m || m.a === null || m.b === null) { sheet = null; return draw(); }
    const g = App.game(), mine = g && !g.done && g.ev.length && g.cfg.tour && g.cfg.tour.t === T.id && g.cfg.tour.m === m.id, legs = m.final ? T.legsF : T.legs, lv = isLive(q, m);
    if (!man) man = m.res ? [m.res.la, m.res.lb] : [0, 0];
    const bad = Math.max(...man) > legs || (m.ko ? man[0] === man[1] : man[0] === man[1] && !(man[0] < legs)), A = esc(name(T, m.a)), B = esc(name(T, m.b));
    $('tsheet').innerHTML = `<div class="hd"><b>${esc(m.label)}</b><button data-a="close">Fermer</button></div><p class="vs">${A} – ${B}</p><p class="hint">${gameTxt(T.game)}, ${pl(legs, 'manche gagnante').replace('manche gagnantes', 'manches gagnantes')}${lv && lv.by !== me ? '. Ce match est en cours sur un autre téléphone.' : ''}</p>
      ${mine ? '<button class="go" data-a="resume">Reprendre la partie</button>' : ''}${m.res ? '' : `<div class="opt"><span>Commence</span><div class="seg" id="x-first"></div></div><button class="${mine ? '' : 'go'}" data-a="play">Jouer sans caméra</button><button data-a="playcam">Jouer avec la caméra</button>`}
      <h2>${m.res ? 'Corriger le résultat' : 'Ou saisir le résultat'}</h2><p class="hint">En manches gagnées.</p>${[A, B].map((n, i) => `<div class="opt"><span>${n}</span><div class="stp"><button data-s="${i}-" aria-label="Moins" ${man[i] <= 0 ? 'disabled' : ''}>−</button><b>${man[i]}</b><button data-s="${i}+" aria-label="Plus" ${man[i] >= legs ? 'disabled' : ''}>+</button></div></div>`).join('')}
      <button data-a="ok" ${bad ? 'disabled' : ''}>Valider le résultat</button>${m.res ? '<button data-a="clear">Effacer ce résultat</button>' : ''}`;
    if ($('x-first')) seg($('x-first'), [[0, A], [1, B]], first, v => { first = v; drawSheet(q); });
  }
  $('tour').addEventListener('input', e => { const t = e.target; if (t.id === 'tn') D.name = t.value; else if (t.dataset.n) D.teams[t.dataset.n].n = t.value; else if (t.dataset.p) D.teams[t.dataset.p].p = t.value; else return; store.set('tnew', D); });
  $('tour').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, a = d.a, q = get();
    if (a !== 'del') sure = false;
    if (d.o) { cur = d.o; view = 'run'; tab = 'm'; note = ask = ''; save(); draw(); listen(); return scrollTo(0, 0); }
    if (d.f) { D.fmt = d.f; return draw(); }
    if (d.m) { sheet = d.m; man = null; first = 0; note = ''; return draw(); }
    if (d.s) { const i = +d.s[0]; man[i] += d.s[1] === '+' ? 1 : -1; return drawSheet(q); }
    if (!a) return;
    if (a !== 'share') note = '';
    if (a === 'new') { view = 'new'; draw(); scrollTo(0, 0); }
    if (a === 'join') join($('tcode').value);
    if (a === 'recv') { view = 'list'; draw(); const i = $('tcode'); i.scrollIntoView({block:'center'}); i.focus(); }
    if (a === 'more') { D.teams.push(E0()); draw(); } if (a === 'less') { D.teams.pop(); draw(); }
    if (a === 'mix') { const t = D.teams.map((z, i) => ({...z, n:z.n.trim() || 'Équipe ' + (i + 1)})); for (let i = t.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [t[i], t[j]] = [t[j], t[i]]; } D.teams = t; draw(); }
    if (a === 'create') {
      const T = draft(), low = T.teams.map(t => t.n.toLowerCase()); if (new Set(low).size < low.length) { note = 'Deux équipes portent le même nom.'; return draw(); }
      T.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); if (!D.name.trim()) T.name = 'Tournoi du ' + new Date().toLocaleDateString('fr-FR', {day:'numeric', month:'long'});
      const z = {T, R:{}, C:{}}; if (DB) z.code = code6(); all.unshift(z); cur = T.id; view = 'run'; tab = 'm'; if (DB) push(z, 'cfg', JSON.stringify(T)); save(); draw(); listen(); scrollTo(0, 0);
    }
    if (a === 'share') share();
    if (a === 'close') { sheet = null; draw(); }
    if (a === 'play' || a === 'playcam') { App.unlockVoice(); play(a === 'playcam'); }
    if (a === 'resume') { sheet = null; App.resume(); }
    if (a === 'ok') { const m = X.resolve(q.T, q.R).M.find(z => z.id === sheet), o = m.res && m.res.la === man[0] && m.res.lb === man[1]; if (!o) setRes(m.id, {a:m.a, b:m.b, la:man[0], lb:man[1], pa:0, da:0, pb:0, db:0}); sheet = null; draw(); }
    if (a === 'clear') { const m = X.resolve(q.T, q.R).M.find(z => z.id === sheet); setRes(m.id, {a:m.a, b:m.b, la:0, lb:0, pa:0, da:0, pb:0, db:0, del:1}); sheet = null; draw(); }
    if (a === 'del') { if (!sure) { sure = true; b.textContent = 'Toucher encore pour supprimer'; return; } sure = false; ask = ''; all = all.filter(z => z !== q); cur = null; view = 'list'; save(); listen(); draw(); scrollTo(0, 0); }
  });
  $('tback').onclick = () => { note = ask = ''; if (view === 'list') show('home'); else { view = 'list'; listen(); draw(); scrollTo(0, 0); } };
  return {
    open(run) { if (run && get()) { view = 'run'; tab = 'm'; } sheet = null; show('tour'); draw(); listen(); flush(); }, finish,
    leave() { if (es) { es.close(); es = null; } on = false; }
  };
}

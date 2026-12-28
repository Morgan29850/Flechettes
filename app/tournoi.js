// Tournois : formats, calendrier, classements et tableaux, de 2 à 8 équipes. Aucun affichage ici.
// T = réglages {id, name, teams:[{id, n, p:[joueurs]}], fmt, ar (aller-retour), third (petite finale), best (série), game, legs, legsF}
// R = résultats {idMatch: {a, b (équipes), la, lb (manches), pa, da, pb, db (points et fléchettes), ts}}
const Tournoi = (() => {
  const FMT = {
    direct: {t:'Élimination directe', min:2, max:8, d:'Une défaite et c’est fini. Rapide.'},
    serie: {t:'Série', min:2, max:2, d:'Les deux équipes se rencontrent plusieurs fois.'},
    ligue: {t:'Championnat', min:2, max:8, d:'Tout le monde joue contre tout le monde.'},
    ligue2: {t:'Championnat + finale', min:3, max:8, d:'Les deux premiers jouent la finale.'},
    ligue4: {t:'Championnat + demi-finales', min:5, max:8, d:'Les quatre premiers se retrouvent en demi-finales.'},
    poules: {t:'Poules + phase finale', min:6, max:8, d:'Deux poules, les deux premiers de chacune en demi-finales.'}
  };
  const formats = n => Object.keys(FMT).filter(k => n >= FMT[k].min && n <= FMT[k].max).map(k => ({k, ...FMT[k], t:n === 2 && k === 'direct' ? 'Match unique' : n === 2 && k === 'ligue' ? 'Aller-retour' : FMT[k].t, d:n === 2 && k === 'direct' ? 'Une seule rencontre, le vainqueur gagne le tournoi.' : n === 2 && k === 'ligue' ? 'Deux rencontres, classement aux points.' : FMT[k].d}));

  // Tous contre tous, tour par tour (méthode du cercle) : une équipe joue au plus une fois par tour.
  function robin(ids, twice) {
    const l = ids.slice(); if (l.length % 2) l.push(null);
    const out = [], n = l.length;
    for (let r = 0; r < n - 1; r++) {
      const day = [];
      for (let i = 0; i < n / 2; i++) { const a = l[i], b = l[n - 1 - i]; if (a !== null && b !== null) day.push(r % 2 ? [b, a] : [a, b]); }
      out.push(day); l.splice(1, 0, l.pop());
    }
    return twice ? out.concat(out.map(d => d.map(([a, b]) => [b, a]))) : out;
  }
  const NAMES = {2:'Finale', 4:'Demi-finale', 8:'Quart de finale'};
  // Tableau à élimination ; les mieux placés sont exemptés du premier tour quand il manque des équipes.
  function bracket(slots, third, out) {
    let size = 2; while (size < slots.length) size *= 2;
    let ord = [0]; while (ord.length < size) { const k = ord.length * 2; ord = ord.flatMap(s => [s, k - 1 - s]); }
    let cur = ord.map(i => slots[i] || null), semis = [];
    for (let sz = size; sz >= 2; sz /= 2) {
      const nx = [], made = []; let c = 0;
      const total = sz / 2 - cur.filter((s, i) => i % 2 === 0 && (!s || !cur[i + 1])).length;
      for (let i = 0; i < sz; i += 2) {
        const a = cur[i], b = cur[i + 1]; if (!a || !b) { nx.push(a || b); continue; }
        c++; const id = 'k' + sz + '_' + c; made.push({id, phase:'ko', size:sz, label:NAMES[sz] + (sz > 2 && total > 1 ? ' ' + c : ''), A:a, B:b, ko:true, final:sz === 2}); nx.push({w:id});
      }
      if (sz === 4) semis = made;
      if (sz === 2 && third && semis.length === 2) out.push({id:'k3', phase:'ko', size:3, label:'Petite finale', A:{l:semis[0].id}, B:{l:semis[1].id}, ko:true});
      out.push(...made); cur = nx;
    }
  }
  function build(T) {
    const ids = T.teams.map(t => t.id), M = [], t = id => ({t:id});
    const days = (list, pool, twice) => robin(list, twice).forEach((d, r) => d.forEach(([a, b], i) => M.push({id:'p' + pool + (r + 1) + '_' + (i + 1), phase:'pool', pool, round:r + 1, label:(T.fmt === 'poules' ? 'Poule ' + pool : 'Championnat') + ' · journée ' + (r + 1), A:t(a), B:t(b)})));
    const rank = (p, r) => ({p, r});
    if (T.fmt === 'direct') bracket(ids.map(t), T.third, M);
    else if (T.fmt === 'serie') for (let i = 1; i < T.best * 2; i++) M.push({id:'s' + i, phase:'serie', round:i, label:'Rencontre ' + i, A:t(ids[(i + 1) % 2]), B:t(ids[i % 2]), ko:true});
    else if (T.fmt === 'poules') {
      const A = [], B = []; ids.forEach((id, i) => ([0, 3].includes(i % 4) ? A : B).push(id));
      const a = [], b = []; days(A, 'A', T.ar); a.push(...M.splice(0)); days(B, 'B', T.ar); b.push(...M.splice(0));
      M.push(...a.concat(b).sort((x, y) => x.round - y.round));           // les deux poules avancent ensemble
      bracket([rank('A', 1), rank('B', 1), rank('A', 2), rank('B', 2)], T.third, M);     // A1-B2 et B1-A2
    } else {
      days(ids, 'L', T.ar || (T.fmt === 'ligue' && ids.length === 2));
      if (T.fmt === 'ligue2') bracket([rank('L', 1), rank('L', 2)], false, M);
      if (T.fmt === 'ligue4') bracket([1, 2, 3, 4].map(r => rank('L', r)), T.third, M);
    }
    return M;
  }

  // Classement : victoire 2 points, nul 1. Puis différence de manches, manches gagnées, confrontation directe, moyenne.
  function table(T, ids, ms) {
    const row = {}; ids.forEach((id, i) => row[id] = {id, i, j:0, g:0, n:0, p:0, pour:0, contre:0, pts:0, sp:0, sd:0});
    const done = ms.filter(m => m.res);
    for (const m of done) for (const [me, he, x, y, p, d] of [[m.a, m.b, m.res.la, m.res.lb, m.res.pa, m.res.da], [m.b, m.a, m.res.lb, m.res.la, m.res.pb, m.res.db]]) {
      const r = row[me]; r.j++; r.pour += x; r.contre += y; r.sp += p || 0; r.sd += d || 0; if (x > y) { r.g++; r.pts += 2; } else if (x === y) { r.n++; r.pts++; } else r.p++;
    }
    const L = Object.values(row); L.forEach(r => { r.diff = r.pour - r.contre; r.avg = r.sd ? r.sp / r.sd * 3 : 0; });
    const key = r => r.pts + '/' + r.diff + '/' + r.pour;
    L.forEach(r => { const eq = L.filter(q => q !== r && key(q) === key(r)).map(q => q.id); r.h = 0; for (const m of done) { const me = m.a === r.id, him = me ? m.b : m.b === r.id ? m.a : null; if (eq.includes(him)) { const d = (m.res.la - m.res.lb) * (me ? 1 : -1); r.h += d > 0 ? 2 : d === 0 ? 1 : 0; } } });
    return L.sort((a, b) => b.pts - a.pts || b.diff - a.diff || b.pour - a.pour || b.h - a.h || b.avg - a.avg || a.i - b.i);
  }

  function resolve(T, R) {
    const M = build(T).map(m => ({...m})), by = {}, tables = {}; M.forEach(m => by[m.id] = m);
    const pools = {}; M.filter(m => m.phase === 'pool').forEach(m => { const q = pools[m.pool] = pools[m.pool] || new Set(); q.add(m.A.t); q.add(m.B.t); });
    const order = T.teams.map(t => t.id);
    const give = s => {
      if (s.t !== undefined) return s.t;
      if (s.w) { const m = by[s.w]; return m.res ? m.win : null; }
      if (s.l) { const m = by[s.l]; return m.res ? m.lose : null; }
      const l = M.filter(m => m.pool === s.p); return l.every(m => m.res) ? tables[s.p][s.r - 1].id : null;
    };
    const wins = {}; let champ = null;
    for (const m of M) {
      if (m.phase === 'ko') for (const p in pools) if (!tables[p]) tables[p] = table(T, order.filter(id => pools[p].has(id)), M.filter(q => q.pool === p));
      m.a = give(m.A); m.b = give(m.B);
      const r = R[m.id]; m.res = null;
      if (T.fmt === 'serie' && champ !== null) { m.state = 'void'; continue; }
      // Un résultat ne compte que s'il concerne bien ces deux équipes (une correction en amont peut changer l'affiche).
      if (r && m.a !== null && m.b !== null && ((r.a === m.a && r.b === m.b) || (r.a === m.b && r.b === m.a)) && !(m.ko && r.la === r.lb)) {
        m.res = r.a === m.a ? r : {...r, a:r.b, b:r.a, la:r.lb, lb:r.la, pa:r.pb, pb:r.pa, da:r.db, db:r.da};
        if (m.res.la !== m.res.lb) { m.win = m.res.la > m.res.lb ? m.a : m.b; m.lose = m.win === m.a ? m.b : m.a; }
      }
      m.state = m.res ? 'done' : m.a !== null && m.b !== null ? 'ready' : 'wait';
      if (T.fmt === 'serie' && m.res) { wins[m.win] = (wins[m.win] || 0) + 1; if (wins[m.win] >= T.best) champ = m.win; }
    }
    for (const p in pools) tables[p] = table(T, order.filter(id => pools[p].has(id)), M.filter(q => q.pool === p));
    const live = M.filter(m => m.state !== 'void'), over = live.every(m => m.res) || champ !== null;
    // Classement final, au moins le podium
    let podium = [];
    if (over) {
      const f = M.find(m => m.final);
      if (T.fmt === 'serie') podium = [[champ], order.filter(id => id !== champ)];
      else if (f) {
        podium = [[f.win], [f.lose]]; const t3 = by.k3, s = M.filter(m => m.size === 4);
        if (t3) podium.push([t3.win], [t3.lose]); else if (s.length) podium.push(s.map(m => m.lose)); else if (tables.L && tables.L[2]) podium.push([tables.L[2].id]);
      } else podium = tables.L.map(r => [r.id]);
      champ = podium[0][0];
    }
    return {M, tables, over, champ, podium, left:live.filter(m => !m.res).length, total:live.length, wins};
  }
  const count = T => { const n = build(T).length; return T.fmt === 'serie' ? [T.best, n] : [n, n]; };

  // --- Passage d'un téléphone à l'autre ---
  const int = (v, a, b, d) => { v = Math.round(+v); return v >= a && v <= b ? v : d; }, str = (v, n) => String(v == null ? '' : v).slice(0, n);
  // Tout ce qui vient d'un autre téléphone est vérifié avant usage.
  function clean(T) {
    if (!T || !Array.isArray(T.teams) || T.teams.length < 2 || T.teams.length > 8 || !/^[a-z0-9]{4,20}$/i.test(T.id)) return null;
    const teams = T.teams.map((t, i) => ({id:i + 1, n:str(t && t.n, 18) || 'Équipe ' + (i + 1), p:(Array.isArray(t && t.p) ? t.p : []).slice(0, 4).map(x => str(x, 14)).filter(Boolean)}));
    const g = T.game || {}, x01 = g.mode !== 'cricket', fmt = formats(teams.length).some(f => f.k === T.fmt) ? T.fmt : 'direct';
    return {id:T.id, name:str(T.name, 30) || 'Tournoi', teams, fmt, ar:!!T.ar, third:!!T.third, best:int(T.best, 1, 5, 2), legs:int(T.legs, 1, 5, 1), legsF:int(T.legsF, 1, 7, 2), ts:int(T.ts, 0, 1e15, 0),
      game:x01 ? {mode:'x01', start:[301, 501, 701].includes(g.start) ? g.start : 501, in:g.in === 'double' ? 'double' : 'single', out:['single', 'double', 'master'].includes(g.out) ? g.out : 'double', rounds:int(g.rounds, 0, 99, 20)} : {mode:'cricket', variant:['standard', 'cut', 'noscore'].includes(g.variant) ? g.variant : 'standard', rounds:int(g.rounds, 0, 99, 20)}};
  }
  function cleanRes(r) {
    if (!r || typeof r !== 'object') return null;
    const o = {a:int(r.a, 1, 8, 0), b:int(r.b, 1, 8, 0), la:int(r.la, 0, 99, -1), lb:int(r.lb, 0, 99, -1), pa:int(r.pa, 0, 1e6, 0), da:int(r.da, 0, 1e5, 0), pb:int(r.pb, 0, 1e6, 0), db:int(r.db, 0, 1e5, 0), ts:int(r.ts, 0, 1e15, 0)};
    if (r.del) o.del = 1;
    return o.a && o.b && o.a !== o.b && o.la >= 0 && o.lb >= 0 ? o : null;
  }
  const cleanAll = R => { const o = {}; for (const k in R || {}) if (/^[a-zA-Z0-9_]{1,12}$/.test(k)) { const r = cleanRes(R[k]); if (r) o[k] = r; } return o; };
  const F = ['a', 'b', 'la', 'lb', 'pa', 'da', 'pb', 'db', 'ts', 'del'];
  const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  const pack = (T, R) => 'FL1.' + b64(JSON.stringify([T, Object.entries(R).map(([k, r]) => [k, ...F.map(f => r[f] || 0)])]));
  function unpack(text) {
    const m = /FL1\.([A-Za-z0-9_-]+)/.exec(String(text).replace(/\s+/g, '')); if (!m) return null;
    try { const [T, L] = JSON.parse(un64(m[1])), R = {}; L.forEach(l => R[l[0]] = Object.fromEntries(F.map((f, i) => [f, l[i + 1]]))); const t = clean(T); return t && {T:t, R:cleanAll(R)}; } catch (e) { return null; }
  }
  // Fusion : pour chaque match, la saisie la plus récente gagne. Fusionner deux fois ne change rien.
  function merge(A, B) { const o = {...A}; let n = 0; for (const k in B) if (!o[k] || B[k].ts > o[k].ts) { o[k] = B[k]; n++; } return {R:o, n}; }
  const live = R => Object.fromEntries(Object.entries(R).filter(([, r]) => !r.del));
  return {FMT, formats, build, resolve:(T, R) => resolve(T, live(R)), count, pack, unpack, merge, clean, cleanRes, cleanAll, robin};
})();
if (typeof module !== 'undefined') module.exports = Tournoi;

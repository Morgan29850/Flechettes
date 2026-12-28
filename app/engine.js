// Règles du jeu. L'état est toujours recalculé à partir de la liste des évènements :
// {t:'d',n,m} = une fléchette (n = numéro ou 25, m = 0 raté, 1 simple, 2 double, 3 triple), {t:'n'} = joueur suivant.
const Engine = (() => {
  const ORDER = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  const CRICKET = [20,19,18,17,16,15,25];
  const newStats = () => ({darts:0, pts:0, best:0, s180:0, hits:0, turns:0});

  function init(cfg) {
    const S = {cfg, log:[], starter:0, over:false, winners:null, legNo:1,
      sides: cfg.sides.map(s => ({name:s.name, players:s.players, legs:0, sets:0, tt:0, st:s.players.map(newStats)}))};
    newLeg(S);
    return S;
  }
  function newLeg(S) {
    const c = S.cfg;
    S.legWin = null; S.limit = false;
    S.sides.forEach((s, i) => {
      s.lt = 0;
      s.score = c.mode === 'x01' ? c.start : 0;
      s.open = c.mode !== 'x01' || c.in !== 'double';
      s.marks = Object.fromEntries(CRICKET.map(n => [n, 0]));
      s.pos = 0;                         // tour de l'horloge : nombre de cibles faites
      s.num = (c.numbers || [])[i];      // killer
      s.lives = c.lives || 0;
      s.killer = false;
    });
    S.cur = S.starter;
    newTurn(S);
  }
  function newTurn(S) {
    const s = S.sides[S.cur];
    S.turn = {darts:[], pts:0, start:s.score, hits:0, bust:false, over:false};
    S.round = s.lt + 1;
    S.pi = s.tt % s.players.length;
    S.player = s.players[S.pi];
  }
  const clockTargets = c => { const t = []; for (let i = 1; i <= 20; i++) t.push(i); if (c.bull) t.push(25); return t; };

  function dart(S, e, idx) {
    const T = S.turn;
    if (S.over || S.legWin !== null || T.over) return;
    const c = S.cfg, s = S.sides[S.cur], n = e.n, m = e.m, v = n * m;
    const d = {n, m, i:idx, pts:0, x:e.x, y:e.y, alt:e.alt, auto:e.auto};
    T.darts.push(d);
    let win = null;
    if (c.mode === 'x01') {
      if (!s.open && m === 2) s.open = true;
      if (s.open) {
        const r = s.score - v;
        const okOut = c.out === 'single' || m === 2 || (c.out === 'master' && m === 3);
        if (r < 0 || (r === 1 && c.out !== 'single') || (r === 0 && !okOut)) {
          T.bust = true; T.over = true; s.score = T.start; T.pts = 0;
        } else { s.score = r; d.pts = v; T.pts += v; if (r === 0) win = S.cur; }
      }
    } else if (c.mode === 'cricket') {
      if (m && s.marks[n] !== undefined) {
        T.hits++;
        for (let k = 0; k < m; k++) {
          if (s.marks[n] < 3) { s.marks[n]++; continue; }
          const openOpp = S.sides.filter(o => o !== s && o.marks[n] < 3);
          if (!openOpp.length || c.variant === 'noscore') continue;
          d.pts += n;
          if (c.variant === 'cut') openOpp.forEach(o => o.score += n); else { s.score += n; T.pts += n; }
        }
        const done = o => CRICKET.every(q => o.marks[q] >= 3);
        const all = S.sides.map(o => o.score);
        const ok = o => done(o) && (c.variant === 'noscore' || (c.variant === 'cut' ? o.score <= Math.min(...all) : o.score >= Math.max(...all)));
        const w = ok(s) ? S.cur : S.sides.findIndex(ok);
        if (w >= 0) win = w;
      }
    } else if (c.mode === 'killer') {
      const val = c.zone === 'any' ? 1 : (m === 2 ? 1 : 0);
      const dmg = c.zone === 'any' ? m : 1;
      if (m && val) {
        const hit = S.sides.find(o => o.num === n && o.lives > 0);
        if (hit === s) {
          if (!s.killer) { s.killer = true; d.note = 'killer'; }
          else if (c.self) { s.lives = Math.max(0, s.lives - dmg); d.note = 'self'; if (!s.lives) T.over = true; }
        } else if (hit && s.killer) { hit.lives = Math.max(0, hit.lives - dmg); d.note = 'hit'; }
        if (d.note === 'killer' || d.note === 'hit') T.hits++;
        const alive = S.sides.filter(o => o.lives > 0);
        if (alive.length === 1) win = S.sides.indexOf(alive[0]);
      }
    } else if (c.mode === 'clock') {
      const t = clockTargets(c), target = t[s.pos];
      const ok = m && n === target && (c.zone === 'any' || (c.zone === 'double' && m === 2) || (c.zone === 'triple' && (m === 3 || (n === 25 && m === 2))));
      if (ok) {
        s.pos += c.zone === 'any' && c.jump ? m : 1;
        // un bonus de double ou triple amène au plus jusqu'à la dernière cible, qu'il faut toucher
        if (target !== t[t.length - 1]) s.pos = Math.min(s.pos, t.length - 1); else s.pos = t.length;
        T.hits++;
        if (s.pos >= t.length) win = S.cur;
      }
    } else if (c.mode === 'shanghai') {
      if (m && n === S.round) {
        d.pts = v; s.score += v; T.pts += v;
        if (new Set(T.darts.filter(q => q.n === n && q.m).map(q => q.m)).size === 3) { win = S.cur; S.shanghai = true; }
      }
    } else if (c.mode === 'countup') { d.pts = v; s.score += v; T.pts += v; }

    if (win !== null) T.over = true;
    if (T.darts.length === 3) T.over = true;
    if (T.over) endTurn(S, win);
  }
  // Valeur d'un joueur à la limite de tours, du critère le plus important au moins important ; le plus grand gagne.
  function rank(c, o) {
    const marks = CRICKET.reduce((a, n) => a + o.marks[n], 0);
    if (c.mode === 'x01') return [-o.score];
    if (c.mode === 'cricket') return c.variant === 'noscore' ? [marks] : [c.variant === 'cut' ? -o.score : o.score, marks];
    if (c.mode === 'killer') return [o.lives];
    if (c.mode === 'clock') return [o.pos];
    return [o.score];
  }
  const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
  function endTurn(S, win) {
    const c = S.cfg, T = S.turn, s = S.sides[S.cur], st = s.st[S.pi];
    st.darts += T.darts.length; st.pts += T.pts; st.turns++; st.hits += T.hits;
    st.best = Math.max(st.best, T.pts); if (T.pts === 180) st.s180++;
    // Nombre de tours maximum (par manche) : quand tous les joueurs encore en jeu l'ont atteint, on départage.
    if (win === null && c.rounds && S.sides.every((o, i) => (c.mode === 'killer' && o.lives <= 0) || o.lt + (i === S.cur ? 1 : 0) >= c.rounds)) {
      const v = S.sides.map(o => rank(c, o)), top = v.reduce((a, b) => cmp(b, a) > 0 ? b : a);
      const best = S.sides.map((o, i) => i).filter(i => cmp(v[i], top) === 0);
      S.limit = !['shanghai', 'countup'].includes(c.mode);
      if (best.length === 1) win = best[0];
      else {                                          // égalité : partie nulle si elle n’a qu’une manche ; sinon, ou en tournoi éliminatoire (ko), on rejoue la manche
        S.legWin = best;
        if ((c.legs || 1) === 1 && (c.sets || 1) === 1 && !c.ko) { S.over = true; S.winners = best; }
        return;
      }
    }
    if (win !== null) {
      S.legWin = [win];
      const w = S.sides[win]; w.legs++;
      if (w.legs >= (c.legs || 1)) { S.setWin = true; w.sets++; if (w.sets >= (c.sets || 1)) { S.over = true; S.winners = [win]; } }
    }
  }
  // log : tours terminés, pour pouvoir les corriger ; at = position de l'évènement « suivant ».
  const keep = (S, at) => S.log.push({name:S.player, side:S.cur, pi:S.pi, round:S.round, leg:S.legNo, darts:S.turn.darts, bust:S.turn.bust, pts:S.turn.pts, at});
  function next(S, at) {
    if (S.over) return;
    if (S.legWin !== null) {
      keep(S, at);
      if (S.setWin) { S.sides.forEach(s => s.legs = 0); S.setWin = false; }
      S.sides[S.cur].tt++;
      S.starter = (S.starter + 1) % S.sides.length; S.legNo++; newLeg(S); return;
    }
    while (!S.turn.over) dart(S, {n:0, m:0}, -1);
    if (S.over || S.legWin !== null) return;
    keep(S, at);
    const s = S.sides[S.cur]; s.lt++; s.tt++;
    do S.cur = (S.cur + 1) % S.sides.length; while (S.cfg.mode === 'killer' && S.sides[S.cur].lives <= 0);
    newTurn(S);
  }
  function replay(cfg, events) {
    const S = init(cfg);
    events.forEach((e, i) => e.t === 'd' ? dart(S, e, i) : next(S, i));
    return S;
  }

  // Finitions conseillées : le moins de fléchettes possible, puis les cibles les plus usuelles.
  const SHOTS = [];
  for (let n = 1; n <= 20; n++) for (let m = 1; m <= 3; m++) SHOTS.push({n, m, v:n*m});
  SHOTS.push({n:25, m:1, v:25}, {n:25, m:2, v:50});
  const DBL = {20:0, 16:.1, 18:.5, 12:.6, 8:.6, 10:.7, 4:1, 14:1, 6:1.1, 2:1.6, 1:2.6, 25:2.4};
  const cost = (s, last) => {
    if (last && s.m === 2) return DBL[s.n] ?? 1.6;
    if (s.m === 1) return s.n === 25 ? 1.8 : (20 - s.n) * .012;
    if (s.m === 3) return s.n === 20 ? .8 : s.n === 19 ? .9 : s.n >= 17 ? 1.05 : 1.2 + (17 - s.n) * .09;
    return s.n === 25 ? 2 : 1.9;
  };
  const memo = {};
  function checkout(score, darts, out) {
    const key = score + '/' + darts + '/' + out;
    if (key in memo) return memo[key];
    const fin = s => out === 'single' || s.m === 2 || (out === 'master' && s.m === 3);
    const best = (sc, k) => {               // exactement k fléchettes
      let b = null;
      for (const s of SHOTS) {
        const r = sc - s.v;
        if (r < 0) continue;
        if (k === 1) { if (r === 0 && fin(s)) { const q = cost(s, true); if (!b || q < b.q) b = {q, p:[s]}; } }
        else if (r > 0) { const t = best(r, k - 1); if (t) { const q = t.q + cost(s, false); if (!b || q < b.q) b = {q, p:[s, ...t.p]}; } }
      }
      return b;
    };
    let res = null;
    if (score <= darts * 60) for (let k = 1; k <= darts && !res; k++) res = best(score, k);
    return memo[key] = res && [...res.p.slice(0, -1).sort((a, b) => b.v - a.v), res.p[res.p.length - 1]];
  }
  // Plusieurs finitions pour un même score : la plus courte et la plus usuelle d'abord, puis des variantes.
  const lists = {};
  function checkouts(score, darts, out, max = 3) {
    const key = score + '/' + darts + '/' + out;
    if (!lists[key]) {
      const first = checkout(score, darts, out), res = [], seen = new Set(), id = p => p.map(s => s.n + 'x' + s.m).join();
      if (first) {
        const fin = s => out === 'single' || s.m === 2 || (out === 'master' && s.m === 3), all = [];
        for (let k = first.length; k <= Math.min(darts, first.length + 1); k++) {
          const go = (r, left, p, q) => {
            if (left === 1) { for (const s of SHOTS) if (s.v === r && fin(s)) all.push({k, q:q + cost(s, true), p:[...p, s]}); return; }
            for (const s of SHOTS) if (r - s.v > 0 && r - s.v <= (left - 1) * 60 && (!p.length || s.v < p[p.length-1].v || s.v === p[p.length-1].v && s.m <= p[p.length-1].m)) go(r - s.v, left - 1, [...p, s], q + cost(s, false));
          };
          go(score, k, [], 0);
        }
        all.sort((a, b) => a.k - b.k || a.q - b.q);
        res.push(first); seen.add(id(first));
        const used = new Set([id(first.slice(-1))]);
        for (const pass of [1, 2]) for (const a of all) {      // d'abord des doubles de fin différents
          const last = id(a.p.slice(-1)); if (res.length >= 4 || seen.has(id(a.p)) || (pass === 1 && used.has(last))) continue;
          if (a.p.some((s, i) => i < a.p.length - 1 && s.m === 2 && s.n !== 25)) continue;
          res.push(a.p); seen.add(id(a.p)); used.add(last);
        }
      }
      lists[key] = res;
    }
    return lists[key].slice(0, max);
  }

  // Corrige une fléchette passée. lost = nombre de fléchettes suivantes qui ne correspondent plus
  // (manche gagnée plus tôt, joueur éliminé…) ; elles sont alors retirées de ev.
  function amend(cfg, events, pos, d, fill) {
    const ev = events.slice(), nu = {t:'d', n:d.n, m:d.m};
    if (fill === undefined) ev[pos] = nu; else ev.splice(pos, 0, ...Array.from({length:fill}, () => ({t:'d', n:0, m:0})), nu);
    const trace = l => { const a = replay(cfg, l); return a.log.map(q => q.side + '/' + q.leg).concat(a.cur + '/' + a.legNo); };
    const A = trace(events), B = trace(ev); let k = 0;
    while (k < A.length && k < B.length && A[k] === B[k]) k++;
    const S = replay(cfg, ev), L = S.log[k - 1];
    const cut = S.over && k >= S.log.length ? endOf(ev, S) : k === A.length && k === B.length || !L ? ev.length : L.at + 1;
    return {ev:ev.slice(0, cut), lost:ev.slice(cut).filter(e => e.t === 'd').length};
  }
  const endOf = (ev, S) => { const d = S.turn.darts[S.turn.darts.length - 1]; return d.i < 0 ? ev.length : d.i + 1; };
  return {ORDER, CRICKET, amend, replay, checkout, checkouts, clockTargets};
})();
if (typeof module !== 'undefined') module.exports = Engine;

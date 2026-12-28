// Adversaire virtuel : il choisit une cible comme un joueur, puis sa main tremble plus ou moins selon son niveau.
const Robot = (() => {
  // s : dispersion en mm. Les moyennes (points par tour au 501) sont mesurées par outils/tests/robot.js.
  const LEVELS = [null, {t:'Débutant', s:52, avg:15}, {t:'Amateur', s:33, avg:25}, {t:'Confirmé', s:22, avg:40}, {t:'Expert', s:14.5, avg:55}, {t:'Pro', s:9.5, avg:80}];
  const at = (E, n, m) => { if (n === 25) return [0, 0]; const a = E.ORDER.indexOf(n) * Math.PI / 10, r = [0, 135, 166, 103.4][m]; return [r * Math.sin(a), -r * Math.cos(a)]; };
  function aim(S, E) {
    const c = S.cfg, s = S.sides[S.cur], left = 3 - S.turn.darts.length;
    if (c.mode === 'x01') {
      if (!s.open) return [20, 2];
      const co = E.checkout(s.score, left, c.out); if (co) return [co[0].n, co[0].m];
      // Préparer un double facile quand on approche
      if (s.score <= 100) for (const k of [40, 32, 36, 24, 16, 20, 8, 12, 4, 2]) { const d = s.score - k; if (d >= 1 && d <= 20) return [d, 1]; }
      for (const n of [20, 19, 18, 17]) { const r = s.score - 3 * n; if (r >= 2 && (r > 170 || E.checkout(r, 3, c.out))) return [n, 3]; }
      return s.score > 62 ? [20, 3] : [1, 1];
    }
    if (c.mode === 'cricket') {
      const opp = S.sides.filter(o => o !== s), mine = E.CRICKET.filter(n => s.marks[n] < 3), pay = E.CRICKET.filter(n => s.marks[n] >= 3 && opp.some(o => o.marks[n] < 3));
      const behind = c.variant === 'standard' ? opp.some(o => o.score > s.score) : c.variant === 'cut' ? opp.some(o => o.score < s.score) : false;
      const n = behind && pay.length ? pay[0] : mine.length ? mine[0] : pay.length ? pay[0] : 20; return [n, n === 25 ? 2 : 3];
    }
    if (c.mode === 'killer') { const n = !s.killer ? s.num : S.sides.filter(o => o !== s && o.lives > 0).sort((a, b) => b.lives - a.lives)[0].num; return [n, c.zone === 'double' ? 2 : s.killer ? 3 : 1]; }
    if (c.mode === 'clock') { const n = E.clockTargets(c)[s.pos]; return [n, n === 25 ? 2 : c.zone === 'double' ? 2 : c.zone === 'triple' ? 3 : c.jump ? 3 : 1]; }
    if (c.mode === 'shanghai') { const got = S.turn.darts.filter(d => d.n === S.round).map(d => d.m), m = !got.includes(3) ? 3 : !got.includes(2) ? 2 : 1; return [S.round, m]; }
    return [20, 3];
  }
  function lance(S, E, V, level, rnd = Math.random) {
    const [n, m] = aim(S, E), [x0, y0] = at(E, n, m), s = LEVELS[level].s, r = s * Math.sqrt(-2 * Math.log(1 - rnd())), t = 2 * Math.PI * rnd();
    const x = +(x0 + r * Math.cos(t)).toFixed(1), y = +(y0 + r * Math.sin(t)).toFixed(1);
    return {...V.scoreAt(x, y, V.PROFILES.steel), x, y, bot:1};
  }
  return {LEVELS, aim, lance};
})();
if (typeof module !== 'undefined') module.exports = Robot;

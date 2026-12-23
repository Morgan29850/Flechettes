// Vision : tout est ramené dans un repère "cible" vue de face, en millimètres (x à droite, y vers le bas, centre = bull).
const Vision = (() => {
  const N = 600, HALF = 200, PX = N / (2 * HALF);     // image redressée : 600 px pour 400 mm
  const ORDER = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  const PROFILES = {
    steel: {bull:6.35, ring:15.9, ti:99.4, to:107.4, di:162, do:170},
    soft:  {bull:7.5,  ring:18,   ti:97,   to:108,   di:158, do:170}
  };
  // Repères de calibrage : bord extérieur des doubles, aux fils 5|20, 13|6, 17|3 et 8|11.
  const ANCH = [-9, 81, 171, 261].map(a => { const t = a * Math.PI / 180; return [170 * Math.sin(t), -170 * Math.cos(t)]; });

  function homography(src, dst) {
    const A = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u*x, -u*y, u], [0, 0, 0, x, y, 1, -v*x, -v*y, v]);
    }
    for (let c = 0; c < 8; c++) {
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-12) return null;
      [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; }
    }
    return [...A.map((r, i) => r[8] / r[i]), 1];
  }
  const apply = (H, x, y) => { const w = H[6]*x + H[7]*y + H[8]; return [(H[0]*x + H[1]*y + H[2]) / w, (H[3]*x + H[4]*y + H[5]) / w]; };

  // Position approximative de la caméra (mm), avec la focale habituelle d'un téléphone.
  function cameraPos(H, w, h) {
    const f = .8 * Math.max(w, h), cx = w / 2, cy = h / 2;
    const col = j => { const z = H[6 + j]; return [(H[j] - cx * z) / f, (H[3 + j] - cy * z) / f, z]; };
    let a = col(0), b = col(1), t = col(2);
    let l = 2 / (Math.hypot(...a) + Math.hypot(...b)); if (t[2] < 0) l = -l;
    a = a.map(v => v * l); b = b.map(v => v * l); t = t.map(v => v * l);
    const n = [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
    const dot = (p, q) => p[0]*q[0] + p[1]*q[1] + p[2]*q[2];
    const C = [-dot(a, t), -dot(b, t), -dot(n, t)];
    return {C, roll: Math.atan2(-b[0], b[1]) * 180 / Math.PI, angle: Math.atan2(Math.hypot(C[0], C[1]), Math.abs(C[2])) * 180 / Math.PI, dist: Math.hypot(...C)};
  }
  // Où apparaît, sur la cible redressée, l'arrière d'une fléchette plantée en (x,y) ?
  function tailVec(cam, x, y) {
    const h = 130, D = Math.abs(cam.C[2]), s = D / Math.max(D - h, 60), qx = x, qy = y - .15 * h;
    return [cam.C[0] + s * (qx - cam.C[0]) - x, cam.C[1] + s * (qy - cam.C[1]) - y];
  }

  function scoreAt(x, y, p) {
    const r = Math.hypot(x, y);
    if (r <= p.bull) return {n:25, m:2};
    if (r <= p.ring) return {n:25, m:1};
    if (r > p.do) return {n:0, m:0};
    const a = (Math.atan2(x, -y) * 180 / Math.PI + 369) % 360, n = ORDER[Math.floor(a / 18) % 20];
    return {n, m: r >= p.di ? 2 : r >= p.ti && r <= p.to ? 3 : 1};
  }
  // Résultats voisins si la pointe est à moins de 3 mm d'un fil.
  function alternatives(x, y, p) {
    const k = s => s.n + 'x' + s.m, base = k(scoreAt(x, y, p)), out = {};
    for (const rad of [1.5, 3]) for (let i = 0; i < 16; i++) {
      const s = scoreAt(x + rad * Math.cos(i * Math.PI / 8), y + rad * Math.sin(i * Math.PI / 8), p);
      if (k(s) !== base) out[k(s)] = out[k(s)] || s;
    }
    return Object.values(out).slice(0, 3);
  }

  // Table de redressement : pour chaque pixel redressé, position dans l'image (w × h).
  function buildMap(H, w, h) {
    const m = new Float32Array(N * N * 2);
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 2) {
      const [u, v] = apply(H, (i + .5) / PX - HALF, (j + .5) / PX - HALF);
      m[k] = Math.max(0, Math.min(w - 1.01, u)); m[k + 1] = Math.max(0, Math.min(h - 1.01, v));
    }
    return m;
  }
  function warp(data, w, map, out) {
    out = out || new Uint8Array(N * N * 3);
    for (let k = 0, o = 0; k < map.length; k += 2, o += 3) {
      const x = map[k], y = map[k + 1], xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi;
      const a = (yi * w + xi) * 4, b = a + w * 4;
      const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, wd = fx * fy;
      out[o]     = data[a]   * wa + data[a+4] * wb + data[b]   * wc + data[b+4] * wd;
      out[o + 1] = data[a+1] * wa + data[a+5] * wb + data[b+1] * wc + data[b+5] * wd;
      out[o + 2] = data[a+2] * wa + data[a+6] * wb + data[b+2] * wc + data[b+6] * wd;
    }
    return out;
  }

  // Différence entre deux images redressées, corrigée des variations de lumière.
  function diff(ref, cur) {
    const g = [1, 1, 1];
    for (let c = 0; c < 3; c++) {
      const r = [];
      for (let i = 0; i < N * N; i += 173) { const q = ref[i*3 + c]; if (q > 45 && q < 245) r.push((cur[i*3 + c] + 1) / (q + 1)); }
      if (r.length > 100) { r.sort((a, b) => a - b); g[c] = Math.max(.6, Math.min(1.6, r[r.length >> 1])); }
    }
    const raw = new Uint8Array(N * N), sh = new Uint8Array(N * N);
    for (let i = 0, o = 0; i < N * N; i++, o += 3) {
      const r0 = ref[o], g0 = ref[o+1], b0 = ref[o+2], r1 = cur[o]/g[0], g1 = cur[o+1]/g[1], b1 = cur[o+2]/g[2];
      const a = Math.abs(r1-r0), b = Math.abs(g1-g0), c = Math.abs(b1-b0);
      raw[i] = Math.min(255, a > b ? (a > c ? a : c) : (b > c ? b : c));
      // Ombre portée : les couleurs présentes baissent toutes dans la même proportion, aucune n'augmente.
      if (r1 < r0 + 9 && g1 < g0 + 9 && b1 < b0 + 9 && (r0 > 70 || g0 > 70 || b0 > 70)) {
        let mx = 0, mn = 9;
        if (r0 > 45) { const q = (r1+4)/(r0+4); if (q > mx) mx = q; if (q < mn) mn = q; }
        if (g0 > 45) { const q = (g1+4)/(g0+4); if (q > mx) mx = q; if (q < mn) mn = q; }
        if (b0 > 45) { const q = (b1+4)/(b0+4); if (q > mx) mx = q; if (q < mn) mn = q; }
        if (mx < .95 && mn > .38 && mx - mn < .14) sh[i] = 1;
      }
    }
    const s0 = sh.slice();                // vote des voisins, pour une ombre sans trous
    for (let y = 1; y < N - 1; y++) for (let x = 1, i = y * N + 1; x < N - 1; x++, i++)
      sh[i] = s0[i] + s0[i-1] + s0[i+1] + s0[i-N] + s0[i+N] + s0[i-N-1] + s0[i-N+1] + s0[i+N-1] + s0[i+N+1] >= 5 ? 1 : 0;
    const d = new Uint8Array(N * N);
    for (let y = 1; y < N - 1; y++) for (let x = 1, i = y * N + 1; x < N - 1; x++, i++)
      d[i] = (raw[i]*4 + (raw[i-1] + raw[i+1] + raw[i-N] + raw[i+N])*2 + raw[i-N-1] + raw[i-N+1] + raw[i+N-1] + raw[i+N+1]) >> 4;
    const hist = new Uint32Array(256); for (let i = 0; i < d.length; i += 7) hist[d[i]]++;
    let med = 0, acc = 0; while (acc < d.length / 14) acc += hist[med++];
    const T = Math.max(20, 3.2 * med + 9);
    let area = 0; for (let i = 0; i < d.length; i++) if (d[i] > T) area++;
    return {d, sh, T, area};
  }

  function findDart(D, cam) {
    const {d, sh, T} = D;
    // Pixels changés, regroupés ; on oublie les miettes.
    const lab = new Uint8Array(N * N), pts = [], st = new Int32Array(N * N);
    for (let s = 0; s < N * N; s++) {
      if (lab[s] || d[s] <= T) continue;
      let top = 0; const comp = []; st[top++] = s; lab[s] = 1;
      while (top) {
        const i = st[--top], x = i % N; comp.push(i);
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const q = i + dy * N + dx; if (q < 0 || q >= N * N || x + dx < 0 || x + dx >= N || lab[q] || d[q] <= T) continue;
          lab[q] = 1; st[top++] = q;
        }
      }
      if (comp.length > 30) for (const i of comp) pts.push(i);
    }
    let W = 0, cx = 0, cy = 0; const n = pts.length;
    const X = new Float32Array(n), Y = new Float32Array(n), G = new Float32Array(n), shade0 = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      const i = pts[k]; X[k] = (i % N + .5) / PX - HALF; Y[k] = (((i / N) | 0) + .5) / PX - HALF;
      shade0[k] = sh[i];
      G[k] = Math.min(1, d[i] / (2 * T)) * (sh[i] ? .04 : 1); W += G[k]; cx += X[k] * G[k]; cy += Y[k] * G[k];
    }
    if (W < 110) return null;
    cx /= W; cy /= W;
    const tv = tailVec(cam, cx, cy), tl = Math.hypot(...tv), ta = Math.atan2(tv[1], tv[0]);
    // Axe de la fléchette : la bande étroite qui réunit le plus de pixels changés.
    const hist = new Float32Array(1200);
    const scan = (th, win) => {
      const s = Math.sin(th), c = Math.cos(th); hist.fill(0);
      for (let k = 0; k < n; k++) hist[((-s * (X[k]-cx) + c * (Y[k]-cy)) + 300) * 2 | 0] += G[k];
      let sum = 0, best = 0, at = 0;
      for (let b = 0; b < 1200; b++) { sum += hist[b]; if (b >= win) sum -= hist[b - win]; if (sum > best) { best = sum; at = b; } }
      return [best, (at - win / 2 + .5) / 2 - 300];
    };
    const prior = th => 1 + Math.min(1, tl / 60) * .7 * (Math.cos(th - ta) ** 2 - 1);
    let bs = -1, th = 0, off = 0;
    for (let a = 0; a < 180; a += 3) { const t = a * Math.PI / 180, [v, o] = scan(t, 18), q = v * prior(t); if (q > bs) { bs = q; th = t; off = o; } }
    const t0 = th; bs = -1;
    for (let a = -5; a <= 5; a += .5) { const t = t0 + a * Math.PI / 180, [v, o] = scan(t, 9); if (v > bs) { bs = v; th = t; off = o; } }
    let ux = Math.cos(th), uy = Math.sin(th);
    const ox = cx - uy * off, oy = cy + ux * off;
    // Profil le long de l'axe
    const prof = new Float32Array(900), wide = new Float32Array(900), shade = new Float32Array(900);
    for (let k = 0; k < n; k++) {
      const a = ux * (X[k]-ox) + uy * (Y[k]-oy), b = -uy * (X[k]-ox) + ux * (Y[k]-oy), i = (a + 450) | 0;
      if (Math.abs(b) < 4) { if (shade0[k]) shade[i]++; else prof[i] += G[k]; } if (Math.abs(b) < 25) wide[i] += G[k];
    }
    const runs = [];
    for (let i = 0; i < 900; i++) if (prof[i] > .9 && prof[i] > .5 * shade[i]) {
      const L = runs[runs.length - 1];
      if (L && i - L.b < 6) { L.b = i; L.w += prof[i]; L.s += shade[i]; } else runs.push({a:i, b:i, w:prof[i], s:shade[i]});
    }
    if (!runs.length) return null;
    // Morceau principal, puis morceaux proches qui ne sont pas des restes d'ombre.
    const main = runs.reduce((a, b) => b.w > a.w ? b : a), bestRun = {...main}, k0 = runs.indexOf(main), gap = Math.max(22, .45 * tl);
    const good = q => q.w > 1.2 * q.s && q.w > 4 && q.b - q.a >= 2;
    for (let k = k0 - 1; k >= 0; k--) if (bestRun.a - runs[k].b < gap && good(runs[k])) bestRun.a = runs[k].a;
    for (let k = k0 + 1; k < runs.length; k++) if (runs[k].a - bestRun.b < gap && good(runs[k])) bestRun.b = runs[k].b;
    let A = bestRun.a - 450, B = bestRun.b + 1 - 450; const len = B - A;
    if (len < 14 || (len < 25 && tl > 60)) return null;
    // Quel bout est la pointe ? L'arrière part à l'opposé de la caméra et il est plus large.
    const third = len / 3; let wa = 0, wb = 0;
    for (let i = 0; i < third; i++) { wa += wide[(A + 450 + i) | 0]; wb += wide[(B + 449 - i) | 0]; }
    const vote = Math.cos(th - ta) * Math.min(1.5, tl / 45) + .8 * (wb - wa) / (wa + wb + 1);
    const dir = vote >= 0 ? 1 : -1;                      // sens pointe -> arrière
    let tip = dir > 0 ? A : B; ux *= dir; uy *= dir; tip *= dir;
    // Prolonge vers la pointe métallique, souvent peu contrastée.
    const at = (a, b) => { const x = ((ox + ux*a - uy*b + HALF) * PX) | 0, y = ((oy + uy*a + ux*b + HALF) * PX) | 0; return x < 1 || y < 1 || x >= N-1 || y >= N-1 ? -1 : sh[y * N + x] ? 0 : d[y * N + x]; };
    let lat = 0, lw = 0;
    for (let a = 0; a < 25; a++) for (let b = -4; b <= 4; b += .5) { const v = at(tip + a, b); if (v > T) { lat += b * v; lw += v; } }
    lat = lw ? Math.max(-3, Math.min(3, lat / lw)) : 0;
    const contrast = a => {
      let c = 0; for (let b = -1.2; b <= 1.2; b += .4) c = Math.max(c, at(a, lat + b));
      let q = 0; for (const b of [-8, -7, -6, 6, 7, 8]) q += Math.max(0, at(a, lat + b));
      return c - q / 6;
    };
    let ext = 0;
    for (let a = 1; a < 40 && a - ext < 5; a++) if (contrast(tip - a) > Math.max(12, T * .6)) ext = a;
    let e = tip - ext;
    // Le flou déborde de la pointe : on revient là où le contraste atteint la moitié de sa valeur normale.
    const near = []; for (let a = 2; a <= 12; a++) near.push(contrast(e + a));
    near.sort((a, b) => a - b); const half = near[5] * .5;
    for (let q = 0; q < 10 && contrast(e) < half; q++) e += .5;
    return {x: ox + ux*e - uy*lat, y: oy + uy*e + ux*lat, tx: ox + ux*(tip+len), ty: oy + uy*(tip+len), len: tip + len - e, weight: W};
  }

  // Deux fléchettes arrivées presque ensemble : on efface la première et on cherche encore.
  function findAll(D, cam, max) {
    const out = [];
    while (out.length < max) {
      const f = findDart(D, cam); if (!f || out.length && (f.weight < out[0].weight * .35 || f.len < 45)) break;
      out.push(f);
      const L = Math.hypot(f.tx - f.x, f.ty - f.y) || 1, ux = (f.tx - f.x) / L, uy = (f.ty - f.y) / L;
      for (let i = 0; i < N * N; i++) if (D.d[i] > D.T) {
        const x = (i % N) / PX - HALF - f.x, y = ((i / N) | 0) / PX - HALF - f.y, a = x*ux + y*uy, b = Math.abs(y*ux - x*uy);
        if (a > -8 && a < L + 60 && b < (a > L * .45 ? 42 : 9)) D.d[i] = 0;
      }
    }
    return out;
  }

  // Suivi : décide si une fléchette vient d'arriver, si on retire les fléchettes, si la cible est vide.
  class Tracker {
    constructor(cam) { this.cam = cam; this.reset(); }
    reset() { this.ref = this.empty = this.prev = null; this.calm = 0; this.onBoard = 0; this.removing = false; this.bigSince = 0; this.force = false; this.moved = false; }
    absorb() { if (this.prev) { this.ref = this.prev.slice(); this.onBoard++; } }
    motion(cur) {
      if (!this.prev) return 1;
      let c = 0, n = 0;
      for (let i = 1; i < cur.length; i += 3 * 7) { n++; if (Math.abs(cur[i] - this.prev[i]) > 24) c++; }
      return c / n;
    }
    // cur : image redressée ; accept : nombre de fléchettes encore à lancer.
    tick(cur, accept) {
      const mv = this.motion(cur); (this.prev = this.prev || new Uint8Array(cur.length)).set(cur);
      if (!this.ref) { if (mv < .004 && ++this.calm >= 2) { this.ref = cur.slice(); this.empty = cur.slice(); return {type:'ready'}; } return {type:'wait'}; }
      if (mv > .004) { this.calm = 0; this.moved = this.force; return {type:'motion'}; }
      if (++this.calm < 3) return {type:'motion'};
      if (this.onBoard || this.removing || this.moved) {
        // force : le joueur a appuyé sur « suivant », puis les fléchettes ont été retirées
        if (this.moved && this.calm > 14 || strong(diff(this.empty, cur)) < 130) {
          this.force = this.moved = false; this.onBoard = 0; this.removing = false; this.bigSince = 0; this.ref = cur.slice(); this.empty = cur.slice(); return {type:'cleared'}; }
      }
      const D = diff(this.ref, cur);
      if (D.area > N * N * .2) { this.bigSince++; return {type: this.bigSince > 25 ? 'moved' : 'big'}; }
      this.bigSince = 0;
      if (strong(D) < 110) { if (!this.onBoard) { this.ref.set(cur); this.empty.set(cur); } return {type:'idle'}; }
      if (this.onBoard && this.isRemoval(D, cur)) { this.removing = true; this.ref = cur.slice(); return {type:'removing'}; }
      if (this.removing || !accept) { return {type: this.removing ? 'removing' : 'full'}; }
      const all = findAll(D, this.cam, accept), f = all[0];
      if (!f) return {type:'unknown'};
      this.lastRef = this.ref; this.ref = cur.slice(); this.onBoard += all.length;
      return {type:'dart', ...f, all};
    }
    isRemoval(D, cur) {
      let a = 0, b = 0;
      for (let i = 0; i < D.d.length; i += 2) if (D.d[i] > D.T) for (let c = 0; c < 3; c++) { a += Math.abs(cur[i*3+c] - this.empty[i*3+c]); b += Math.abs(this.ref[i*3+c] - this.empty[i*3+c]); }
      return a < b * .45;
    }
  }
  function strong(D) { let s = 0; for (let i = 0; i < D.d.length; i++) if (D.d[i] > D.T && !D.sh[i]) s++; return s; }

  // --- Calage automatique : on cherche les anneaux rouges et verts attendus. ---
  function fitScore(img, w, h, pts, p) {
    const H = homography(ANCH, pts); if (!H) return -1;
    const chroma = (r, deg) => {
      const t = deg * Math.PI / 180, [u, v] = apply(H, r * Math.sin(t), -r * Math.cos(t)), x = u | 0, y = v | 0;
      if (!(x >= 0 && y >= 0 && x < w && y < h)) return 0;
      const i = (y * w + x) * 4, R = img[i], G = img[i+1], B = img[i+2];
      return Math.max(-1, Math.min(1, 2.5 * (R - G) / (R + G + B + 40)));
    };
    let s = 0;
    for (let k = 0; k < 20; k++) for (const o of [-6, 0, 6]) {
      const a = k * 18 + o, sign = k % 2 ? -1 : 1;       // 20 : rouge, 1 : vert, 18 : rouge…
      s += sign * (chroma((p.di + p.do) / 2, a) + chroma((p.ti + p.to) / 2, a));
      s -= .5 * (Math.abs(chroma(p.do + 5, a)) + Math.abs(chroma(p.di - 5, a)) + Math.abs(chroma(p.to + 5, a)) + Math.abs(chroma(p.ti - 5, a))) * .7;
    }
    return s / 120;
  }
  // Calage fin : contraste de part et d'autre des bords des anneaux et des fils.
  function edgeScore(img, w, h, pts, p) {
    const H = homography(ANCH, pts); if (!H) return -1;
    const col = (r, deg) => {
      const t = deg * Math.PI / 180, [u, v] = apply(H, r * Math.sin(t), -r * Math.cos(t));
      if (!(u >= 1 && v >= 1 && u < w - 2 && v < h - 2)) return [0, 0, 0];
      const x = u | 0, y = v | 0, a = u - x, b = v - y, i = (y * w + x) * 4, j = i + w * 4;
      return [0, 1, 2].map(k => (img[i+k]*(1-a) + img[i+4+k]*a)*(1-b) + (img[j+k]*(1-a) + img[j+4+k]*a)*b);
    };
    const ch = c => 2.5 * (c[0] - c[1]) / (c[0] + c[1] + c[2] + 40);
    let s = 0;
    for (let k = 0; k < 20; k++) {
      const sign = k % 2 ? -1 : 1;
      for (const o of [-6, -2, 2, 6]) for (const [a, b] of [[p.di, p.do], [p.ti, p.to]]) for (const e of [1.5, 3])
        s += sign * (ch(col(a + e, k*18 + o)) + ch(col(b - e, k*18 + o)) - ch(col(a - e, k*18 + o)) - ch(col(b + e, k*18 + o)));
      for (const r of [70, 125, 145]) for (const e of [1.5, 3]) {   // noir / clair de chaque côté d'un fil
        const g = e / r * 57.3, A = col(r, k*18 + 9 - g), B = col(r, k*18 + 9 + g);
        s += sign * (B[1] - A[1]) / 90;
      }
    }
    return s / 700;
  }
  function refine(img, w, h, pts, p) {
    const a = climb(fitScore, [.03, .018, .01, .005, .0025, .0012], img, w, h, pts, p);
    if (a.score > .4) a.pts = climb(edgeScore, [.008, .004, .002, .001, .0005], img, w, h, a.pts, p).pts;
    return a;
  }
  function climb(fn, steps, img, w, h, pts, p) {
    let P = pts.map(q => q.slice()), best = fn(img, w, h, P, p);
    const size = Math.hypot(P[0][0] - P[2][0], P[0][1] - P[2][1]);
    const moves = s => {
      const c = [0, 1].map(k => P.reduce((a, q) => a + q[k], 0) / 4), e = s / size * 2, M = [];
      for (const g of [1, -1]) {
        M.push(q => [q[0] + g*s, q[1]], q => [q[0], q[1] + g*s]);
        M.push(q => [c[0] + (q[0]-c[0])*(1+g*e), c[1] + (q[1]-c[1])*(1+g*e)]);
        M.push(q => [c[0] + (q[0]-c[0])*(1+g*e), q[1]], q => [q[0], c[1] + (q[1]-c[1])*(1+g*e)]);
        M.push(q => [q[0] - g*e*(q[1]-c[1]), q[1] + g*e*(q[0]-c[0])]);
        for (let i = 0; i < 4; i++) for (const k of [0, 1]) M.push((q, j) => { const r = q.slice(); if (j === i) r[k] += g*s; return r; });
      }
      return M;
    };
    for (const f of steps) for (let it = 0; it < 14; it++) {
      let got = false;
      for (const mv of moves(size * f)) { const Q = P.map(mv), v = fn(img, w, h, Q, p); if (v > best + 1e-4) { best = v; P = Q; got = true; } }
      if (!got) break;
    }
    return {pts: P, score: best};
  }
  // Les couleurs se répètent tous les deux numéros (36°) : on garde la position la plus plausible,
  // celle où le téléphone est le moins penché et le plus proche de la hauteur de la cible.
  function upright(f, w, h) {
    let out = f, roll = 999; const H = homography(ANCH, f.pts); if (!H) return f;
    for (let k = -5; k < 5; k++) {
      const c = Math.cos(k * Math.PI / 5), s = Math.sin(k * Math.PI / 5), pts = ANCH.map(([x, y]) => apply(H, x*c - y*s, x*s + y*c));
      const v = cameraPos(homography(ANCH, pts), w, h), up = Math.atan2(v.C[1], Math.hypot(v.C[0], v.C[2])) * 180 / Math.PI, q = Math.hypot(v.roll, up); if (q < roll) { roll = q; out = {pts, score: f.score}; }
    }
    return out;
  }
  function autoFind(img, w, h, p) {
    const xs = [], ys = [], st = Math.max(1, Math.round(Math.max(w, h) / 480));
    for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) {
      const i = (y * w + x) * 4, R = img[i], G = img[i+1], B = img[i+2], s = R + G + B + 40;
      if ((R - Math.max(G, B)) / s > .2 || (G - R) / s > .09 && G >= B) { xs.push(x); ys.push(y); }
    }
    if (xs.length < 150) return null;
    let sel = xs.map((_, i) => i), box;
    for (let r = 0; r < 3; r++) {                        // écarte progressivement ce qui est loin de la cible
      const q = (a, f) => { const s = sel.map(i => a[i]).sort((m, n) => m - n); return s[(f * (s.length - 1)) | 0]; };
      box = [q(xs, .015), q(xs, .985), q(ys, .015), q(ys, .985)];
      const mx = q(xs, .5), my = q(ys, .5), dx = (q(xs, .8) - q(xs, .2)) * .95, dy = (q(ys, .8) - q(ys, .2)) * .95;
      sel = sel.filter(i => Math.abs(xs[i] - mx) < dx && Math.abs(ys[i] - my) < dy); if (sel.length < 100) return null;
    }
    const cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2, rx = (box[1] - box[0]) / 2, ry = (box[3] - box[2]) / 2;
    let best = null;
    for (const k of [1, 1.05, .95, 1.12]) for (const rot of [0, 6, -6]) {
      const t = rot * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
      const P = ANCH.map(([x, y]) => [cx + (x*c - y*s) / 170 * rx * k, cy + (x*s + y*c) / 170 * ry * k]);
      const r = refine(img, w, h, P, p); if (!best || r.score > best.score) best = r;
      if (best.score > .45) return upright(best, w, h);
    }
    // Téléphone penché : on part de la forme du nuage de points rouges et verts, puis on essaie les rotations.
    let mx = 0, my = 0; for (const i of sel) { mx += xs[i]; my += ys[i]; } mx /= sel.length; my /= sel.length;
    let a = 0, b = 0, c = 0; for (const i of sel) { const x = xs[i] - mx, y = ys[i] - my; a += x*x; b += x*y; c += y*y; } a /= sel.length; b /= sel.length; c /= sel.length;
    const dt = Math.sqrt(Math.max(1, a*c - b*b)), tr = Math.sqrt(a + c + 2*dt), m = [(a + dt) / tr, b / tr, (c + dt) / tr], tries = [];
    for (const k of [1, 1.08, .93]) for (let t = -18; t < 18; t += 4.5) for (const [ox, oy] of [[mx, my], [cx, cy]]) {
      const co = Math.cos(t * Math.PI / 180) * k / 102.6, si = Math.sin(t * Math.PI / 180) * k / 102.6;
      const P = ANCH.map(([x, y]) => { const u = x*co - y*si, v = x*si + y*co; return [ox + m[0]*u + m[1]*v, oy + m[1]*u + m[2]*v]; });
      tries.push([fitScore(img, w, h, P, p), P]);
    }
    tries.sort((q, z) => z[0] - q[0]);
    for (const [, P] of tries.slice(0, 12)) { const r = refine(img, w, h, P, p); if (r.score > best.score) best = r; if (best.score > .6) break; }
    return upright(best, w, h);
  }
  return {N, HALF, PX, PROFILES, ANCH, homography, apply, cameraPos, scoreAt, alternatives, buildMap, warp, diff, findDart, findAll, Tracker, refine, autoFind, fitScore};
})();
if (typeof module !== 'undefined') module.exports = Vision;

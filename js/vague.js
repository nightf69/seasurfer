// La vague : sa coupe, de la houle au tube puis à la mousse, et les sections qu'elle déroule. Aucune image ici.
// Repère de la vague : u le long de la crête, dans le sens où elle déferle ; v vers la plage ; y vers le haut.
// Tout est calculé dans le repère qui avance avec elle : la vague reste en place, c'est l'eau qui remonte la pente.
import { borne, mel, doux, hasard } from './outils.js';

/** Points d'une coupe : eau plate devant (NF), creux jusqu'au plafond (NA), dessous de la lèvre (NM), dessus (NL), dos (NB). */
export const NF = 15, NA = 25, NM = 11, NL = 11, NB = 17, NJ = NF + NA + NM + NL + NB;
export const jT = NF, jK = NF + NA - 1, jM = jK + NM, jC = jM + NL; // creux, plafond, bout de lèvre, crête
const NS = 281, XM = 5.9, ESP = .35; // coupes en mémoire, serrées autour du point de déferlement
const vX = s => Math.asinh(s / ESP), xS = x => ESP * Math.sinh(x);
/** Creux de la vague en mémoire : molle, moyenne, tubulaire. */
const JETS = [0, .5, 1], CHUTE = .253; // chute de la lèvre, en hauteurs de vague par (hauteur parcourue)²

/** Étapes d'une coupe : creux T, paroi W, plafond K et leurs poignées ; d : largeur du dos. */
const HOULE = { T: [3.4, 0], a: [2.3, 0], b: [1.75, .20], W: [1.35, .31], c: [.95, .42], e: [.62, .60], K: [0, .60], d: 3.4 };
const PENTE = { T: [2.1, 0], a: [1.2, -.01], b: [.80, .26], W: [.58, .46], c: [.38, .65], e: [.24, .87], K: [0, .87], d: 2.7 };
const MUR = { T: [1.55, 0], a: [.66, -.03], b: [.17, .27], W: [.08, .52], c: [.02, .76], e: [-.03, .95], K: [.03, .955], d: 2.2 };
const LANCE = { T: [1.42, 0], a: [.48, -.04], b: [-.10, .20], W: [-.13, .48], c: [-.16, .78], e: [-.08, .95], K: [.08, .95], d: 2.0 };
const TUBE = { T: [1.50, 0], a: [.36, -.05], b: [-.36, .16], W: [-.36, .46], c: [-.36, .78], e: [-.17, .95], K: [.10, .95], d: 2.0 };
const MOU = { T: [1.55, 0], a: [.62, -.03], b: [.12, .24], W: [.02, .48], c: [-.05, .74], e: [-.04, .93], K: [.05, .93], d: 2.1 };
const MOUSSE = { T: [2.35, 0], a: [2.12, .02], b: [2.0, .10], W: [1.92, .24], c: [1.84, .42], e: [1.55, .58], K: [1.15, .60], d: 2.4 };
const CLES = Object.keys(HOULE), mixe = (A, B, k) => { const o = {}; for (const c of CLES) o[c] = c === 'd' ? mel(A.d, B.d, k) : [mel(A[c][0], B[c][0], k), mel(A[c][1], B[c][1], k)]; return o; };
const cube = (a, b, c, d, t) => { const u = 1 - t, x = u * u * u, y = 3 * u * u * t, z = 3 * u * t * t, w = t * t * t; return [a[0] * x + b[0] * y + c[0] * z + d[0] * w, a[1] * x + b[1] * y + c[1] * z + d[1] * w]; };

/** Une coupe entière, en hauteurs de vague. s : distance au point de déferlement (positif : pas encore déferlé). */
function couper(s, jet) {
  const portee = mel(.34, 1.42, jet), tombe = Math.sqrt(.95 / CHUTE), fin = -(mel(1.25, 4.6, jet)); // la lèvre touche l'eau à -tombe ; le tube tient jusqu'à fin
  const creux = mixe(MOU, TUBE, doux(0, .8, jet)), jeter = mixe(MUR, LANCE, .25 + .75 * jet); let P;
  if (s > 5) P = mixe(PENTE, HOULE, doux(5, 22, s)); else if (s > 1.3) P = mixe(MUR, PENTE, doux(1.3, 5.4, s)); else if (s > 0) P = mixe(jeter, MUR, doux(0, 1.5, s)); else P = mixe(jeter, creux, doux(0, -1.1, s));
  const tau = Math.max(0, -s), M = [], n = 12; const pts = [];
  // la face, du creux au plafond, à pas égaux
  const brut = []; for (let i = 0; i <= 40; i++) brut.push(i <= 20 ? cube(P.T, P.a, P.b, P.W, i / 20) : cube(P.W, P.c, P.e, P.K, (i - 20) / 20)); const L = [0]; for (let i = 1; i < brut.length; i++) L.push(L[i - 1] + Math.hypot(brut[i][0] - brut[i - 1][0], brut[i][1] - brut[i - 1][1])); const face = []; for (let i = 0, k = 0; i < NA; i++) { const l = L.at(-1) * i / (NA - 1); while (k < L.length - 2 && L[k + 1] < l) k++; const t = (l - L[k]) / (L[k + 1] - L[k] || 1); face.push([mel(brut[k][0], brut[k + 1][0], t), mel(brut[k][1], brut[k + 1][1], t)]); }
  // la lèvre : une nappe d'eau lancée en avant, qui tombe
  const t1 = Math.min(tau, tombe * 1.03), dx = portee / tombe, nappe = q => { const t = t1 * q; return [P.K[0] + dx * t * (1 + .10 * t), P.K[1] - CHUTE * t * t]; }, ep = q => mel(.105, .018, q ** .8) * mel(.8, 1, jet);
  const dos = q => { const [a, b] = nappe(q), [a2, b2] = nappe(Math.min(1, q + .01)), l = Math.hypot(a2 - a, b2 - b) || 1, tx = t1 > .02 ? (a2 - a) / l : 1, ty = t1 > .02 ? (b2 - b) / l : 0, e = ep(q); return [a - ty * e, b + tx * e]; }; // sur la face du dessus
  const crete = [P.K[0] - .20, P.K[1] + .115 * (s > 1 ? 1 - doux(1, 6, s) * .7 : 1)];
  for (let j = 0; j < NF; j++) { const q = 1 - j / NF, d = 2.2 * q + 16 * q ** 3 + 1200 * q ** 14; pts.push([P.T[0] + d, 0]); }
  pts.push(...face); for (let i = 1; i <= NM; i++) pts.push(nappe(i / NM)); for (let i = 1; i <= NL; i++) { const q = 1 - i / NL, k = doux(.35, 0, q), [a, b] = dos(q); pts.push([mel(a, crete[0], k * k), mel(b, crete[1], k * k)]); }
  for (let j = 1; j <= NB; j++) { const q = j / NB, d = 4.2 * q + 14 * q ** 3 + 1200 * q ** 14; pts.push([crete[0] - d, crete[1] * Math.exp(-((d / P.d) ** 1.55))]); }
  // derrière le tube, tout s'effondre en mousse, qui roule et s'épuise
  const eff = doux(fin + .5, fin - 1.1, s); if (eff > 0) {
    const age = Math.max(0, fin - s), ht = mel(1, .16, doux(2, 46, age)), Q = {}; for (const c of CLES) Q[c] = c === 'd' ? MOUSSE.d : [MOUSSE[c][0] + Math.min(1.2, age * .05), MOUSSE[c][1] * ht]; const m = []; for (let j = 0; j < NF; j++) { const q = 1 - j / NF; m.push([Q.T[0] + 2.2 * q + 16 * q ** 3 + 1200 * q ** 14, 0]); } for (let i = 0; i < NA; i++) { const t = i / (NA - 1) * 2; m.push(t <= 1 ? cube(Q.T, Q.a, Q.b, Q.W, t) : cube(Q.W, Q.c, Q.e, Q.K, t - 1)); } for (let i = 1; i <= NM + NL; i++) m.push([Q.K[0] - i * .035, Q.K[1] + .02 * Math.sin(i * .15) * ht]); const c0 = m.at(-1); for (let j = 1; j <= NB; j++) { const q = j / NB, d = 4.2 * q + 14 * q ** 3 + 1200 * q ** 14; m.push([c0[0] - d, c0[1] * Math.exp(-((d / Q.d) ** 1.3))]); }
    for (let j = 0; j < NJ; j++) pts[j] = [mel(pts[j][0], m[j][0], eff), mel(pts[j][1], m[j][1], eff)]; }
  return { pts, eff, tombe, fin };
}
/** Part du ciel visible depuis chaque point, dans le plan de coupe : l'ombre douce du tube. */
function ciel(pts) {
  const out = new Float32Array(NJ).fill(1), n = 14; for (let j = NF - 3; j < jM + 1; j++) { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(NJ - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, x = pts[j][0] + nx * .02, y = pts[j][1] + ny * .02; let vu = 0, tot = 0;
    for (let i = 0; i < n; i++) { const t = (i + .5) / n * Math.PI, dx = Math.cos(t), dy = Math.sin(t), p = .25 + .75 * Math.max(0, dx * nx + dy * ny); tot += p; let libre = true; for (let k = NF - 1; k < jC + 2 && libre; k++) { const ax = pts[k][0] - x, ay = pts[k][1] - y, ex = pts[k + 1][0] - pts[k][0], ey = pts[k + 1][1] - pts[k][1], d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue; const u = (ax * ey - ay * ex) / d, w = (ax * dy - ay * dx) / d; if (u > .03 && w >= 0 && w <= 1) libre = false; } if (libre) vu += p; }
    out[j] = vu / tot; } return out;
}
/** Tables communes à toutes les vagues : [v, y, ciel visible, écume, chemin de l'eau] pour chaque coupe. */
export const NC = 5; let TAB = null;
export function tables() {
  if (TAB) return TAB; TAB = JETS.map(jet => { const T = new Float32Array(NS * NJ * NC); for (let i = 0; i < NS; i++) { const s = xS((i / (NS - 1) * 2 - 1) * XM), { pts, eff, fin } = couper(s, jet), C = ciel(pts); let lb = 0; const eau = new Float32Array(NJ);
      // l'eau vient de la plage, monte la face, passe la crête et s'en va : son chemin sert à faire défiler l'écume
      for (let j = NF - 1; j >= 0; j--) eau[j] = eau[j + 1] + Math.hypot(pts[j][0] - pts[j + 1][0], pts[j][1] - pts[j + 1][1]); for (let j = NF + 1; j <= jM; j++) { const l = Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]); lb -= l * mel(1, 1.7, doux(.1, 1, pts[j][1])); eau[j] = lb; } const lk = eau[jK]; for (let j = jM + 1; j <= jC; j++) eau[j] = mel(eau[jM], lk, (j - jM) / NL); for (let j = jC + 1; j < NJ; j++) eau[j] = eau[j - 1] - Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      for (let j = 0; j < NJ; j++) { const o = (i * NJ + j) * NC, [v, y] = pts[j]; T[o] = v; T[o + 1] = y; T[o + 2] = C[j];
        const passe = doux(.6, -1.0, s), mou = 1 - doux(.15, .7, jet); let e = 0; if (j >= jK && j <= jC) { const q = j <= jM ? (j - jK) / NM : 1 - (j - jM) / NL; e = passe * doux(.45, 1, q) * .62 + doux(-1.0, -2.2, s) * doux(.72, 1, q) * .35 + (j > jM ? passe * .34 : 0); } if (j > jC) e = doux(0, -2, s) * mel(.85, .30, doux(0, 5, pts[jC][0] - v)) * doux(60, 8, pts[jC][0] - v);
        if (j >= NF && j <= jK) { const q = (j - NF) / (NA - 1); e = mou * doux(.25, -.9, s) * doux(.25, .8, q); } // une vague molle s'écrase le long de sa face
        if (j < NF + 6) { const x = v - pts[NF][0]; e = Math.max(e, doux(-1.7, -2.4, s) * doux(1.5, .1, Math.abs(x + .1)) * .9); } e = mel(e, j < NF ? doux(1.3, .15, v - pts[NF][0]) : j <= jC ? 1 : mel(1, .45, doux(0, 7, pts[jC][0] - v)) * doux(70, 10, pts[jC][0] - v), eff * mel(1, .35, doux(10, 55, fin - s))); T[o + 3] = borne(e); T[o + 4] = eau[j]; } } return T; }); return TAB;
}

/** Les morceaux de vague. jet : 0 molle, 1 tubulaire ; h : hauteur ; v : vitesse de déferlement ; l : longueur en mètres. */
const SORTES = {
  depart: { jet: .22, h: .96, v: 6.6, l: [16, 20] }, mur: { jet: .40, h: 1, v: 7.1, l: [28, 42] }, tube: { jet: 1, h: 1.06, v: 7.8, l: [44, 62] }, epaule: { jet: .06, h: .86, v: 5.7, l: [18, 28] }, rampe: { jet: .58, h: 1.03, v: 6.9, l: [22, 32] }, fin: { jet: 0, h: .34, v: 4.2, l: [60, 60] } };
/** Une vague : ses sections tirées d'une graine, son point de déferlement qui avance, et sa surface. */
export class Vague {
  /** hauteur en mètres, vif : multiplie la vitesse, creux : part de tubes de 0 à 1, long : nombre de sections, sansFin : ne s'arrête pas, calme : rien que des épaules molles, pour s'échauffer. */
  constructor({ graine = 1, hauteur = 3.2, vif = 1, creux = .5, long = 6, sansFin = false, calme = false } = {}) {
    this.T = tables(); this.H0 = hauteur; this.vif = vif; this.creux = creux; this.sansFin = sansFin; this.calme = calme; this.r = hasard(graine); this.c = 6.6; this.sections = []; this.F = []; /* jet, hauteur, vitesse, mètre par mètre */ this.ajouter('depart'); let avant = 'depart'; for (let i = 0; i < long; i++) avant = this.suivante(avant, i); this.long = this.sections.at(-1).fin; if (!sansFin) this.ajouter('fin'); this.reposer();
  }
  suivante(avant, i) { if (this.calme) { this.ajouter('epaule'); return 'epaule'; } const r = this.r(), l = avant === 'tube' ? ['epaule', 'mur', 'rampe'] : avant === 'epaule' ? ['mur', 'tube', 'mur'] : ['tube', 'rampe', 'epaule', 'mur']; let s = l[Math.floor(this.r() * l.length)]; if (s === 'tube' && r > this.creux * 1.5) s = 'mur'; else if (s !== 'tube' && avant !== 'tube' && r < this.creux * .42) s = 'tube'; if (i === 0 && s === 'epaule') s = 'mur'; this.ajouter(s); return s; }
  ajouter(sorte) { const S = SORTES[sorte], d = this.sections.at(-1)?.fin ?? 0, l = mel(...S.l, this.r()), dj = (this.r() - .5) * .1, a = this.sections.length ? 0 : 1; this.sections.push({ sorte, debut: d, fin: d + l, jet: borne(S.jet + dj), h: S.h, v: S.v * mel(.96, 1.04, this.r()), a }); this.F.length = Math.max(0, Math.min(this.F.length, Math.floor(d) - 9)); }
  /** Valeur lissée d'un réglage à la distance u : jet, h ou v. */
  relire(i) { const L = this.sections, out = [0, 0, 0]; let w = 0; for (let k = -8; k <= 8; k += 2) { const x = i + k, p = 1 - Math.abs(k) / 10; let s = L[0]; for (const q of L) if (x >= q.debut) s = q; out[0] += s.jet * p; out[1] += s.h * p; out[2] += s.v * p; w += p; } return out.map(x => x / w); }
  champ(u, k) { const x = Math.max(0, u + 40), i = Math.floor(x), t = x - i, F = this.F; while (F.length <= i + 1) F.push(this.relire(F.length - 40)); return F[i][k] + (F[i + 1][k] - F[i][k]) * t; }
  reposer() { this.uB = 0; this.t = 0; this.amorce = 0; }
  /** Hauteur de la vague à la distance u, en mètres. */
  haut(u) { return this.H0 * this.champ(u, 1) * mel(.62, 1, this.amorce); }
  jet(u) { return this.champ(u, 0); }
  section(u) { let s = this.sections[0]; for (const q of this.sections) if (u >= q.debut) s = q; return s; }
  get vitesse() { return this.champ(this.uB, 2) * this.vif * Math.sqrt(this.H0 / 3.2); }
  /** amorce : 0 la houle arrive, 1 elle déferle. */
  avancer(dt, amorce = 1) { this.t += dt; this.amorce = amorce; if (amorce >= 1) this.uB += this.vitesse * dt; if (this.sansFin) while (this.sections.at(-1).debut < this.uB + 260) this.suivante(this.sections.at(-1).sorte, 9); }
  /** Distance au point de déferlement, en hauteurs de vague. */
  sigma(u, H = this.haut(u)) { return (u - this.uB) / H + (1 - this.amorce) * 7; }
  /** Prépare la lecture des tables à la distance u. */
  ligne(u, o = this._l ||= {}) { const H = o.H = this.haut(u), s = o.s = this.sigma(u, H), x = borne((vX(s) / XM + 1) * .5, 0, 1) * (NS - 1), i = Math.min(NS - 2, Math.floor(x)), t = x - i, j = borne(this.jet(u)) * 2, k = Math.min(1, Math.floor(j)), w = j - k; o.A = this.T[k]; o.B = this.T[k + 1]; o.o0 = i * NJ * NC; o.o1 = o.o0 + NJ * NC; o.a = (1 - t) * (1 - w); o.b = t * (1 - w); o.c = (1 - t) * w; o.d = t * w; return o; }
  lire(l, j, c) { const q = j * NC + c, a = l.o0 + q, b = l.o1 + q; return l.A[a] * l.a + l.A[b] * l.b + l.B[a] * l.c + l.B[b] * l.d; }
  /** Point de la face. e : 0 dans le creux, 1 au plafond, négatif sur l'eau plate devant. Écrit [v, y] en mètres dans o. */
  face(u, e, o) {
    const l = this.ligne(u), H = l.H; if (e <= 0) { const d = -e * 1.6; o[0] = (this.lire(l, NF, 0) + d) * H; o[1] = 0; return o; } const x = Math.min(e, .9999) * (NA - 1), i = Math.floor(x), t = x - i, j = NF + i, p = c => { const a = this.lire(l, j - 1 + (i ? 0 : 1), c), b = this.lire(l, j, c), d = this.lire(l, j + 1, c), f = this.lire(l, Math.min(jK, j + 2), c), a0 = i ? a : c ? 0 : 2 * b - d; return b + .5 * t * (d - a0 + t * (2 * a0 - 5 * b + 4 * d - f + t * (3 * (b - d) + f - a0))); }; o[0] = p(0) * H; o[1] = p(1) * H; return o;
  }
  /** Hauteur de l'eau la plus haute à l'endroit (u, v), en mètres : pour que la caméra reste dehors. */
  dessus(u, v) { const l = this.ligne(u, this._d ||= {}), H = l.H; let y = 0; for (let j = 0; j < NJ - 1; j++) { const a = this.lire(l, j, 0) * H, b = this.lire(l, j + 1, 0) * H; if ((v - a) * (v - b) <= 0 && a !== b) y = Math.max(y, mel(this.lire(l, j, 1), this.lire(l, j + 1, 1), (v - a) / (b - a)) * H); } return y; }
  /** Étiquette de l'eau sous le point (u, e) : elle reste la même pendant que l'eau remonte la face. */
  etiquette(u, e) { const l = this.ligne(u, this._d ||= {}), H = l.H, vT = this.lire(l, NF, 0) * H; if (e <= 0) return vT - e * 1.6 * H + this.c * this.t; const x = Math.min(e, .999) * (NA - 1), i = Math.floor(x); return vT + mel(this.lire(l, NF + i, 4), this.lire(l, NF + i + 1, 4), x - i) * H + this.c * this.t; }
  /** Où se trouve maintenant l'eau d'étiquette `lab` à l'abscisse u : [v, y, nv, ny] dans o. Faux si elle est passée dans la lèvre. */
  porter(u, lab, o) {
    const l = this.ligne(u, this._d ||= {}), H = l.H, vT = this.lire(l, NF, 0) * H, L = lab - this.c * this.t, val = j => j < NF ? this.lire(l, j, 0) * H : j <= jC ? vT + this.lire(l, j, 4) * H : vT + this.lire(l, jC, 4) * H + (this.lire(l, j, 0) - this.lire(l, jC, 0)) * H; let a = 0, b = jK; if (L < val(jK)) { if (l.s < .2) return false; a = jC; b = NJ - 1; }
    while (b - a > 1) { const m = (a + b) >> 1; if (val(m) > L) a = m; else b = m; } const A = val(a), B = val(b), t = borne((A - L) / (A - B || 1)), va = this.lire(l, a, 0) * H, vb = this.lire(l, b, 0) * H, ya = this.lire(l, a, 1) * H, yb = this.lire(l, b, 1) * H, d = Math.hypot(vb - va, yb - ya) || 1; o[0] = mel(va, vb, t); o[1] = mel(ya, yb, t); o[2] = (yb - ya) / d; o[3] = -(vb - va) / d; return true;
  }
}

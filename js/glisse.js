// La planche sur la vague : la pente la tire, l'eau qui monte la porte, le rail la fait tourner. Aucune image ici.
// Repère : ψ, le cap sur la surface. 0 le long de la vague, positif vers la crête, négatif vers le creux, ±π de retour vers la mousse.
import { V, borne, mel, doux, vers } from './outils.js';

const G = 9.81, D = Math.PI / 180;
/** aide : la main qui garde le surfeur à mi-face ; suit : celle qui le garde près du déferlement ; mousse : secondes tenues dans la mousse ; tete : la tête dans la lèvre ; garde : retient la planche de se retourner vers la mousse quand elle est déjà tout près ; douce : la lèvre bouscule sans faire tomber. */
export const MAINS = {
  facile: { aide: 2.6, suit: 1.30, mousse: 2.0, tete: 1.1, garde: 1, douce: true }, normal: { aide: 1.9, suit: .92, mousse: 1.4, tete: .65, garde: .85 }, difficile: { aide: 1.2, suit: .62, mousse: .9, tete: .42, garde: .5 }, calme: { aide: 3, suit: 1.4, mousse: 99, tete: 99, garde: 1, loin: 1.5 } };
const TRAINEE = [.0255, .0150], FLOT = .42, PENCHE = .82;

export class Glisse {
  /** cote : 1 la vague déferle vers la droite du surfeur (la paroi est à sa droite), -1 vers sa gauche. */
  constructor(vague, { cote = 1, main = MAINS.normal } = {}) { this.vague = vague; this.cote = cote; this.M = main; this.ev = []; this.p = V(); this.n = V(0, 1, 0); this.av = V(0, 0, -1); this.ha = V(); this.vm = V(); this._a = [0, 0]; this._b = [0, 0]; this._c = [0, 0]; this.reposer(); }
  reposer(u = 0, e = -.3) { Object.assign(this, { u, e, psi: -.2, rl: 0, rn: 0, incl: 0, flex: .5, frein: 0, air: false, tAir: 0, hSaut: 0, vrille: 0, wVrille: 0, saisie: 0, tSaisie: 0, chute: 0, tChute: 0, roule: 0, couche: 1, tMousse: 0, tTete: 0, tube: 0, tTube: 0, couvert: 0, floater: 0, tFloater: 0, lasse: false, dehors: 0, profond: 0, abri: 0, tMou: 0, choc: 0, appui: 1, derape: 0, pousse: 0, dist: 0, vmax: 0, v: 0, w: 0, assise: 0, vAssise: 0, intouchable: 1, secoue: 0, sommet: 0, vy: 0, vv: 0, sigma: 9, jet: 0, plafond: 9 }); this.situer(); return this; }

  /** Repère de la surface sous la planche : le long de la vague (d), vers le haut de la face (a), et l'air (n). */
  situer() {
    const s = this, W = s.vague, h = .35, [A, B, C] = [s._a, s._b, s._c]; W.face(s.u, s.e, A); W.face(s.u + h, s.e, B); W.face(s.u - h, s.e, C); const ux = 1, uv = (B[0] - C[0]) / (2 * h), uy = (B[1] - C[1]) / (2 * h), v0 = A[0], y0 = A[1], de = .012; W.face(s.u, s.e + de, B); W.face(s.u, s.e - de, C); let av = (B[0] - C[0]) / (2 * de), ay = (B[1] - C[1]) / (2 * de); const la = s.la = Math.hypot(av, ay) || 1; av /= la; ay /= la;
    const p = uv * av + uy * ay; let dx = ux, dv = uv - p * av, dy = uy - p * ay; const ld = Math.hypot(dx, dv, dy); dx /= ld; dv /= ld; dy /= ld; s.ld = ux * dx + uv * dv + uy * dy; s.pu = p; Object.assign(s, { av1: av, ay1: ay, dx, dv, dy, vv0: v0, y0 });
    if (!s.air) s.pose(s.u, v0, y0); // vers le monde : x opposé au côté de la paroi, z contraire au sens de la marche
    const c = Math.cos(s.psi), i = Math.sin(s.psi), m = -s.cote; s.av.set(m * (c * dv + i * av), c * dy + i * ay, -c * dx).normalize(); s.ha.set(m * av, ay, 0); const nv = -ay, ny = av; s.nv = -nv; s.n.set(m * -nv, -ny, 0); s.n.addScaledVector(s.av, -s.n.dot(s.av)).normalize(); if (s.n.y < -.95) s.n.y = -.95; s.pente = Math.atan2(ay, -av); return s;
  }
  pose(u, v, y) { this.p.set(-this.cote * v, y, -u); }
  /** L'eau remonte la face, et ralentit en montant. */
  flot(y, H) { return this.vague.c * FLOT * Math.sqrt(Math.max(.05, 1 - y / (1.02 * H))) * mel(.55, 1, this.vague.amorce); }

  /** c : { penche -1..1 (droite +), flex 0..1, frein 0..1, saut (impulsion 0..1 ce pas), saisie } */
  pas(dt, c) {
    const s = this, W = s.vague; s.ev.length = 0; s.intouchable = Math.max(0, s.intouchable - dt); s.secoue = vers(s.secoue, 0, 4, dt); s.choc = vers(s.choc, 0, 5, dt); if (s.chute > 0) return s.tomber(dt); if (s.couche > .99) return s.flotter(dt);
    s.couche = Math.max(0, s.couche - dt * 3.2); const but = borne(c.penche, -1, 1), H = s.H = W.haut(s.u); s.incl = vers(s.incl, but * PENCHE, s.air ? 5 : mel(9, 7, doux(5, 11, s.v)), dt); const f0 = s.flex; s.flex = vers(s.flex, c.flex, 13, dt); s.frein = vers(s.frein, c.frein || 0, 6, dt); const ram = doux(.3, .85, s.flex);
    s.sigma = W.sigma(s.u, H); s.jet = W.jet(s.u); if (s.air) s.voler(dt, c, ram); else s.glisser(dt, c, ram, f0, H); s.v = Math.hypot(s.vu, W.c + s.vplage * .6); s.vmax = Math.max(s.vmax, s.v); s.dist += s.vu * dt; if (!s.air) s.danger(dt, c, H); return s;
  }
  vu = 0; vplage = 0;
  glisser(dt, c, ram, f0, H) {
    const s = this, W = s.vague; s.situer(); const wF = s.flot(s.y0, H), cs = Math.cos(s.psi), sn = Math.sin(s.psi), lean = s.incl / PENCHE, tenu = Math.abs(lean);
    // la pente, dans l'axe de la planche puis en travers
    const gd = -G * s.dy, ga = -G * s.ay1, gl = gd * cs + ga * sn, gn = -gd * sn + ga * cs; let a = gl - s.rl * Math.abs(s.rl) * mel(TRAINEE[0], TRAINEE[1], ram) - tenu * tenu * .9 - .25 * Math.sign(s.rl);
    // près du déferlement la vague pousse ; loin devant, l'épaule est molle
    // dans une section qui creuse, s'accroupir fait entrer dans le tube, se relever fait ressortir
    const creuse = doux(.60, .80, s.jet), porte = 1 - doux(.42, .74, W.jet(s.u + 8)), sous = creuse * doux(.46, .68, s.flex) * (1 - porte), but = mel(mel(1.25, .95, creuse) + (s.M.loin || 0), -1.0 - Math.min(1.5, s.tTube * .26), sous), dev = borne(but - s.sigma, -2.5, 2.5); s.abri = sous;
    s.pousse = dev * s.M.suit * (Math.abs(s.psi) < 1.4 ? 1 : .2) * (dev > 0 && s.sigma < -.2 ? mel(1.9, 2.6, porte * doux(0, .3, s.tTube)) : 1 + 1.2 * sous); a += s.pousse * (1 - .8 * s.frein); if (s.rl > 11.5) a -= (s.rl - 11.5) * 1.6; a -= s.frein * (3.4 + s.rl * .22) * doux(1.5, 4, s.rl);
    // pomper : se grandir quand la planche remonte, se tasser quand elle descend
    const cj = -(s.flex - f0) / dt * .42; a += borne(cj * sn * 1.5, -1.2, 2.4); s.rl = Math.max(.6, s.rl + a * dt); s.rn += gn * .28 * dt; s.rn *= Math.exp(-dt * (s.frein > .4 ? 4 : 7.5)); s.derape = vers(s.derape, borne(Math.abs(s.rn) / 4 + s.frein * .8), 10, dt);
    // le rail
    const vif = mel(2.3, 3.5, doux(4, 10, s.rl)); let w = lean * s.cote * vif * (.55 + .45 * tenu);
    // sans se pencher, la planche reprend sa ligne à mi-face
    const eT = s.tube > .2 || (s.sigma < .3 && s.jet > .6) ? .58 : .68, voulu = borne((eT - s.e) * s.la * 1.5, -3.2, 3.4), libre = 1 - doux(.12, .55, tenu), pT = Math.asin(borne((voulu - wF) / Math.max(s.rl, 4), -.92, .75)); let dp = pT - s.psi; if (dp > Math.PI) dp -= 2 * Math.PI; w += borne(dp, -1.5, 1.5) * s.M.aide * libre * 1.25;
    // trop loin sur l'eau plate, ou le nez vers le ciel tout en haut : la planche retourne à la vague
    if (s.e < -.15) w += (s.psi < -.2 ? 1 : 0) * doux(-.15, -.8, s.e) * 4.2 * (Math.abs(s.psi) < 2.6 ? 1 : 0); s.levre = doux(.80, 1.0, s.e); if (s.levre > 0 && s.psi > -.5 && s.psi < 2.2) w -= s.levre * mel(4.5, 9, doux(2, 7, s.rl)) * doux(-.5, .3, s.psi);
    const surplomb = doux(1.45, 1.85, s.pente); if (surplomb > 0) w -= surplomb * 11 * doux(-1.0, 0, s.psi); // là où la paroi passe au-dessus de lui, il redescend
    const pres = s.M.garde * (1 - doux(1.5, 2.5, s.sigma)); if (s.psi < -.7 && pres > 0) { if (w < 0) w *= 1 - pres * doux(-.75, -1.2, s.psi); w += pres * 3.2 * doux(-1.15, -1.7, s.psi); }
    if (s.psi > 1.75 && w > 0) w *= .2; if (s.psi < -3.3 && w < 0) w = 0; s.w = vers(s.w, borne(w, -7, 7), 16, dt); const d = s.w * dt; s.psi += d; s.rn -= d * s.rl * .26; s.rl = Math.max(.6, s.rl - Math.abs(d) * s.rl * .035);
    const vd = s.rl * cs - s.rn * sn, va = s.rl * sn + s.rn * cs + wF * doux(1.02, .9, s.e); s.vu = vd * s.dx; s.va = va; const du = vd * dt / s.ld, de = (va * dt - du * s.pu) / s.la; s.u += du; s.e += de > 0 ? de * (1 - doux(1.65, 2.0, s.pente)) : de; s.vplage = vd * s.dv + va * s.av1;
    // élan : au ras de la lèvre, une détente ou beaucoup de vitesse envoie en l'air
    const montee = va * s.ay1; s.appui = vers(s.appui, borne(1 + Math.abs(s.w) * s.rl / G * .55 + (s.e > .1 && s.e < .7 ? va * .10 : 0), -.5, 3.4), 10, dt); if (s.e > .84 && s.sigma > -.35 && ((c.saut && montee > .4) || montee > 6.3 && s.psi > .75)) { s.envoler(c.saut || .2, montee); return; }
    if (c.saut && s.e <= .84) { s.rl += 1.1 * c.saut * doux(.9, .2, s.rl / 14); s.vAssise -= 3; s.ev.push({ t: 'pousse' }); } // ailleurs sur la vague, la détente relance la planche
    if (s.e > .985) { s.e = .985; if (!s.butee && s.rl > 5 && s.va > 1) { s.butee = true; s.ev.push({ t: 'levre', v: s.rl }); } } else if (s.e < .8) s.butee = false; s.e = Math.max(-3.2, s.e); const ba = borne((s.appui - 1) * .055, -.10, .20); s.vAssise += ((ba - s.assise) * 170 - s.vAssise * 19) * dt; s.assise += s.vAssise * dt;
  }
  /** En l'air : une chute libre, dans le repère de la vague. */
  envoler(k, montee) { const s = this, W = s.vague; W.face(s.u, s.e, s._a); Object.assign(s, { air: true, tAir: 0, hSaut: 0, vrille: 0, wVrille: 0, tSaisie: 0, vy: borne(montee * .55, 1.2, 3.6) + mel(.8, 2.2, k), yA: s._a[1] + .05, vA: s._a[0], u0: s.u, vuA: borne(s.vu, 3.5, 11) }); s.vv = 1.25 * s.H / 3.2; s.pose(s.u, s.vA, s.yA); s.ev.push({ t: 'envol', v: s.rl }); }
  /** Pied de la verticale : l'endroit de la face qui se trouve sous l'abscisse v. */
  dessous(v) { let a = 0, b = .74; const s = this, o = s._b; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; s.vague.face(s.u, m, o); if (o[0] > v) a = m; else b = m; } s.vague.face(s.u, a, o); if (o[0] < v - .05 && a < .001) { o[1] = 0; return -(v - o[0]) / (1.6 * s.vague.haut(s.u)); } return a; }
  voler(dt, c, ram) {
    const s = this; s.tAir += dt; s.vy -= G * dt; s.yA += s.vy * dt; s.vA += s.vv * dt; s.vu = s.vuA; s.vplage = s.vv; s.u += s.vuA * dt; const e = s.dessous(s.vA), sol = s._b[1], h = s.yA - sol; s.hSaut = Math.max(s.hSaut, s.yA - s.vague.haut(s.u)); s.plafond = 9;
    const w = Math.abs(c.penche) > .22 && s.tAir > .08 ? c.penche * mel(7.0, 9.2, ram) : 0; s.wVrille = vers(s.wVrille, w, w ? 7 : 2.5, dt); const reste = h > 0 ? (s.vy + Math.sqrt(s.vy * s.vy + 2 * G * h)) / G : 0; if (reste < .42) { const bon = Math.sign(s.vrille) * Math.floor(Math.abs(s.vrille) / Math.PI + .62) * Math.PI; s.wVrille = vers(s.wVrille, (bon - s.vrille) / Math.max(.06, reste), 14, dt); } s.vrille += s.wVrille * dt;
    if (c.saisie && s.tAir > .10) { s.saisie = vers(s.saisie, 1, 10, dt); s.tSaisie += dt; } else s.saisie = vers(s.saisie, 0, 8, dt); s.e = e; s.psi = vers(s.psi, -.75, 1.6, dt); s.situer(); s.pose(s.u, s.vA, s.yA); s.n.lerp(s._haut ||= V(0, 1, 0), .75).normalize(); s.av.addScaledVector(s.n, -s.av.dot(s.n)).normalize();
    if (h <= 0 && s.vy < 0) { const demi = Math.round(s.vrille / Math.PI), biais = Math.abs(s.vrille - demi * Math.PI), tape = -s.vy * Math.cos(borne(s.pente, 0, 1.2)); s.air = false; s.vAssise += borne(tape * .5, 0, 5); s.choc = borne(tape / 8); s.saisie = 0; if (biais > 1.05 || (s.sigma < -1.3 && s.jet < .5)) { s.tomberPour(biais > 1.05 ? 'travers' : 'mousse'); return; } s.rl = borne(Math.hypot(s.vuA, 3) + .4, 5, 12) * (biais > .5 ? .8 : 1); s.rn = 0; s.psi = -.78; s.ev.push({ t: 'pose', air: s.tAir, haut: s.hSaut, tape, demi, biais, saisie: s.tSaisie }); s.vrille = s.wVrille = 0; s.situer(); }
  }
  /** Mousse, lèvre, plafond du tube : tout ce qui fait tomber. */
  danger(dt, c, H) {
    const s = this, W = s.vague, l = W.ligne(s.u), si = l.s, J = s.jet, v = s.vv0, fin = -mel(1.25, 4.6, J), tete = 1.62 * (1 - .46 * doux(.2, .9, s.flex)), nx = s.nv, tv = v + (nx) * tete * .75, ty = s.y0 + tete * mel(1, .55, doux(.6, 1.5, s.pente)); s.sigma = si; let sous = 9, bout = -9, bas = 9;
    // hauteur de la lèvre au-dessus de la tête
    if (si < 0) { bout = W.lire(l, 50, 0) * H; bas = W.lire(l, 50, 1) * H; for (let j = 28; j < 50; j++) { const a = W.lire(l, j, 0) * H, b = W.lire(l, j + 1, 0) * H; if (tv >= Math.min(a, b) && tv <= Math.max(a, b)) { const t = (tv - a) / (b - a || 1), y = mel(W.lire(l, j, 1), W.lire(l, j + 1, 1), t) * H; if (y > s.y0 + .5) sous = Math.min(sous, y); } } } s.plafond = sous;
    const dedans = si < -.3 && si > fin - .2 && J > .28 && sous < 8 && v < bout + .1; const recu = dedans && bas < Math.max(ty, .52 * H); s.couvert = vers(s.couvert, recu ? 1 : 0, 9, dt); s.tube = vers(s.tube, dedans ? 1 : 0, 5, dt);
    if (recu) { if (!s.tTube) { s.ev.push({ t: 'entree' }); s.profond = 0; } s.tTube += dt; s.dehors = 0; s.profond = Math.max(s.profond, -si); } else if (s.tTube) { s.dehors += dt; if (s.dehors > .30 && !s.tMousse) { s.ev.push({ t: 'sortie', temps: s.tTube, profond: s.profond }); s.tTube = 0; } }
    const haut = s.e > .80, flotte = haut && si < .1 && si > -3.2 && J < .74 && !s.tTube && !s.lasse; if (s.e < .6) s.lasse = false; if (flotte) { s.tFloater += dt; s.e = Math.max(s.e, .84); s.rl = vers(s.rl, Math.min(s.rl, 8.6), 3, dt); if (s.tFloater > 1.9 || (s.tFloater > .30 && c.penche * s.cote < -.30)) { s.psi = Math.min(s.psi, -.8); s.lasse = true; } } else if (s.tFloater) { if (s.tFloater > .35 && si > fin - .6) s.ev.push({ t: 'floater', temps: s.tFloater }); s.tFloater = 0; } s.floater = vers(s.floater, flotte ? 1 : 0, 8, dt); if (s.intouchable) return;
    // la lèvre qui tombe sur la tête : au pied du rideau
    if (si < -1.05 && si > -2.35 && J > .3 && Math.abs(v - bout) < .16 * H && bas < 1.5 && s.e < .34 && !s.tTube) { if (!s.M.douce) { s.tomberPour('levre'); return; } s.rl *= .7; s.intouchable = .8; s.secoue = 1.5; s.ev.push({ t: 'levre', v: 9 }); } if (dedans && sous < ty - .02) { s.tTete += dt; s.secoue = Math.max(s.secoue, .5); if (s.tTete > s.M.tete) { s.tomberPour('plafond'); return; } } else s.tTete = Math.max(0, s.tTete - dt * 2);
    // la mousse descend la face d'une vague molle, et referme le tube derrière
    const avant = W.lire(l, 15, 0) * H, mou = 1 - doux(.2, .6, J), front = flotte ? -9 : Math.max(mou > .3 ? mel(-1.95, -.70, doux(.15, .85, s.e)) : -9, s.tube > .4 || v < bout ? fin + .35 : -2.0), pris = si < front && v < avant + .6; s.front = front; if (pris) { s.tMousse += dt * mel(1, .60, mou); s.secoue = Math.max(s.secoue, 1); s.rl = vers(s.rl, 5.5 + (si > front - .8 ? 3.2 : 0), 2.5, dt); if (s.tMousse > s.M.mousse || si < front - 2.2) { s.tomberPour(s.tube > .4 ? 'tube' : 'mousse'); return; } } else s.tMousse = Math.max(0, s.tMousse - dt * .8);
    if ((s.rl < 2.6 && s.e < .15) || si > 9 || s.e < -2.6) { s.tMou += dt; if (s.tMou > 1.5) { s.tMou = 0; s.ev.push({ t: 'perdue' }); } } else s.tMou = 0;
  }
  /** Allongé, la vague le soulève. */
  flotter(dt) { const s = this, W = s.vague, k = W.amorce; s.e = vers(s.e, mel(-.42, .66, doux(.05, .95, k)), 6, dt); s.psi = vers(s.psi, mel(-.9, -.72, k), 3, dt); s.flex = .5; s.sigma = W.sigma(s.u); s.jet = W.jet(s.u); s.u += dt * mel(1.2, 2.4, k); s.vu = 1.5; s.v = mel(2, 7, k); s.situer(); return s; }
  /** Le take-off : bon, de 0 à 1, dit s'il tombe au bon moment. */
  lever(bon) { const s = this; s.couche = .98; s.rl = mel(4.4, 7.4, bon); s.psi = mel(-1.0, -.66, bon); s.intouchable = 1.3; s.flex = .8; s.vAssise = 2; s.ev.push({ t: 'debout', bon }); }
  tomberPour(cause) { const s = this; if (s.chute > 0 || s.intouchable) return; s.chute = 1e-6; s.tChute = 0; s.air = false; s.roule = 0; s.vChute = s.rl; s.yC = s.p.y; s.vC = s.air ? s.vA : s.vv0; s.vyC = 1.5; s.saisie = 0; s.ev.push({ t: 'chute', cause }); }
  tomber(dt) { const s = this, W = s.vague; s.tChute += dt; s.chute = borne(s.tChute * 6, 1e-6, 1); s.roule += dt * mel(7, 1.5, doux(0, 2.2, s.tChute)); s.rl = vers(s.rl, 0, 1.6, dt); s.vu = vers(s.vu, W.vitesse * .5, 1.4, dt); s.u += s.vu * dt; s.vyC -= G * dt * .8; s.yC += s.vyC * dt; s.vC += 1.8 * dt * Math.exp(-s.tChute); const fond = -.55 + .3 * Math.sin(s.tChute * 5); if (s.yC < fond) { s.yC = vers(s.yC, fond, 8, dt); s.vyC *= .8; } s.pose(s.u, s.vC, s.yC); s.n.lerp(s._haut ||= V(0, 1, 0), .05).normalize(); s.v = Math.hypot(s.vu, 3); s.sigma = W.sigma(s.u); return s; }
}
export { G as PESANTEUR, D };

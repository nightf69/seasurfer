// Les règles : reconnaître les figures, les noter, enchaîner les vagues. Rien ici ne touche à l'écran.
import { borne, mel, doux, hasard } from './outils.js';
import { Vague } from './vague.js';
import { Glisse, MAINS } from './glisse.js';

const PI = Math.PI, TOURS = { 1: 'reverse', 2: '360', 3: '540', 4: '720' };
/** Un juge suit une glisse et nomme ce qu'il voit. */
export class Juge {
  constructor() { this.ev = []; this.vider(); }
  vider() { Object.assign(this, { points: 0, brut: 0, figures: 0, serie: 0, tSerie: 0, k: 1, vues: {}, liste: [], tube: 0, haut: 0, virage: null, retour: null, tapes: 0 }); this.ev.length = 0; }
  /** Une figure de plus : la répéter rapporte moins, l'enchaîner rapporte plus. */
  gagne(nom, sorte, pts, gros = false) {
    const n = this.vues[sorte] = (this.vues[sorte] || 0) + 1, neuf = Math.max(.35, .78 ** (n - 1)); this.serie++; this.tSerie = 4.2; this.k = Math.min(3, 1 + (this.serie - 1) * .25); const base = pts * neuf, p = Math.max(10, Math.round(base * this.k / 10) * 10); this.brut += base * (1 + (this.k - 1) * .30); this.points += p; this.figures++; this.liste.push([nom, p]); this.ev.push({ t: 'figure', nom, sorte, pts: p, k: this.k, gros });
  }
  pas(s, dt) {
    for (const e of s.ev) { this.ev.push(e);
      if (e.t === 'levre' && this.virage) this.virage.levre = true;
      else if (e.t === 'pose') { const tr = Math.abs(e.demi), sai = e.saisie > .15; if (e.air > .38 || tr) { const nom = ['Air', tr ? TOURS[Math.min(4, tr)] : '', sai ? 'grab' : ''].filter(Boolean).join(' '); this.haut = Math.max(this.haut, e.haut); this.gagne(nom, 'air' + tr, 85 + e.air * 60 + Math.max(0, e.haut) * 30 + tr * 95 + (sai ? 60 : 0) - Math.min(40, e.biais * 40), tr > 1 || e.air > 1.1); } this.virage = null; }
      else if (e.t === 'floater') this.gagne('Floater', 'floater', 70 + Math.min(1.9, e.temps) * 55, e.temps > 1.2);
      else if (e.t === 'sortie') { this.tube = Math.max(this.tube, e.temps); if (e.temps > .45) this.gagne(e.temps > 2.6 ? 'Grand tube' : 'Tube', 'tube', 110 + Math.min(6, e.temps) * 88 + Math.min(3.4, e.profond) * 22, e.temps > 1.3); } }
    if (!s.chute && s.couche < .5) this.brut += dt * 1.6; if (s.chute || s.couche > .5) { this.virage = this.retour = null; this.serie = 0; this.tSerie = 0; this.k = 1; return; }
    if (this.tSerie > 0 && !s.air && !s.tTube && (this.tSerie -= dt) <= 0) { this.serie = 0; this.k = 1; }
    if (s.air || s.tTube > .3) { this.virage = this.retour = null; return; }
    // roller : la planche monte, tourne en haut de la face et repart vers le bas
    const p = s.psi; if (!this.virage && p > .28 && s.e > .52) this.virage = { max: p, v: s.v, e: s.e, t: 0, levre: false, s: s.sigma }; const V = this.virage; if (V) { V.t += dt; V.max = Math.max(V.max, p); V.e = Math.max(V.e, s.e); V.v = Math.max(V.v, s.v); if (V.t > 1.8 || s.e < .30) this.virage = null; else if (p < -.42 && V.e > .70) { const am = V.max + .42, vif = am / V.t; if (am > .85 && vif > .75) { const pts = 28 + am * 34 + V.v * 3.2 + (V.levre ? 26 : 0) + doux(.5, -.6, V.s) * 24; this.tapes++; this.gagne(V.levre && am > 1.35 ? 'Roller dans la lèvre' : 'Roller', 'roller', pts, V.levre && am > 1.35); } this.virage = null; } }
    // cutback : un demi-tour vers la mousse, puis on revient
    if (!this.retour && p < -1.75) this.retour = { min: p, v: s.v, t: 0, s: s.sigma }; const C = this.retour; if (C) { C.t += dt; C.min = Math.min(C.min, p); if (C.t > 3.2) this.retour = null; else if (p > -1.15) { if (C.min < -2.05) this.gagne(C.min < -2.6 ? 'Grand cutback' : 'Cutback', 'cutback', 62 + (-C.min - 2) * 55 + C.v * 3.5 + doux(.8, 2.6, C.s) * 22, C.min < -2.6); this.retour = null; } }
  }
  /** Note des juges, de 0 à 10. */
  get note() { return Math.round(100 * 10 * (1 - Math.exp(-((this.brut / 880) ** 1.05)))) / 100; }
}

/** Réglages des trois difficultés : la main qui aide, la vitesse et le creux des vagues, le délai du take-off, la force des rivaux. */
export const NIVEAUX = {
  facile: { main: MAINS.facile, vif: .92, creux: .55, attente: .55, force: .70, haut: 2.7 },
  normal: { main: MAINS.normal, vif: 1, creux: .62, attente: .38, force: 1, haut: 3.2 },
  difficile: { main: MAINS.difficile, vif: 1.08, creux: .75, attente: .28, force: 1.22, haut: 3.8 } };

const ARRIVEE = 5.6, MOMENT = .82; // durée de la montée de la vague ; instant idéal du take-off, en part de cette durée
/** Une vague surfée, du take-off à la sortie. Phases : houle, debout, chute, sortie, finie. */
export class Passage {
  constructor({ graine = 1, cote = 1, niveau = 'normal', rang = 0, sansFin = false, long = 5 }) {
    const N = this.N = NIVEAUX[niveau]; this.sansFin = sansFin; this.vague = new Vague({ graine, hauteur: N.haut * mel(.94, 1.10, hasard(graine * 7 + 3)()), vif: N.vif * (1 + rang * .012), creux: N.creux, long, sansFin }); this.vif0 = this.vague.vif; this.gl = new Glisse(this.vague, { cote, main: N.main }); this.juge = new Juge(); this.ev = []; this.phase = 'houle'; this.t = 0; this.tDebout = 0; this.bon = 0; this.cause = ''; this.gl.reposer(1.6, -.5); this.arme = false; this.bips = 0;
  }
  /** Part de la montée de la vague, 0 à 1 ; le bon moment est à MOMENT. */
  get montee() { return borne(this.t / ARRIVEE); }
  get moment() { return MOMENT; }
  pas(dt, c) {
    this.ev.length = 0; this.t += dt; const { gl: s, vague: W, juge: J } = this; J.ev.length = 0; const saut = c.saut;
    if (this.phase === 'houle') {
      const k = this.montee; W.avancer(dt, Math.min(.999, doux(.12, MOMENT + .10, k))); s.pas(dt, { penche: 0, flex: .5, frein: 0 }); if (c.flex > .52) this.arme = true; else if (this.arme && c.flex < .34 && k <= MOMENT - .26) this.arme = false; const b = Math.floor((k - (MOMENT - .24)) / .08); if (b >= this.bips && this.bips < 4 && k > MOMENT - .24) { this.bips = b + 1; this.ev.push({ t: 'bip', n: this.bips }); }
      const geste = saut || (this.arme && c.flex < .34) || c.debout, retard = k > MOMENT + .17; if ((geste && k > MOMENT - .26) || retard) { const ecart = Math.abs(k - MOMENT) * ARRIVEE; this.bon = retard ? .15 : 1 - doux(.25, 1.25, ecart); W.amorce = 1; s.u = Math.max(s.u, 3.0); s.lever(this.bon); this.phase = 'debout'; this.ev.push(...s.ev, { t: 'takeoff', bon: this.bon, retard }); s.ev.length = 0; }
      return this;
    }
    if (this.sansFin) W.vif = this.vif0 * (1 + .42 * (1 - Math.exp(-W.uB / 700))); W.avancer(dt); s.pas(dt, c);
    if (this.phase === 'debout') { this.tDebout += dt; J.pas(s, dt); this.ev.push(...J.ev); for (const e of s.ev) if (e.t === 'chute') { this.phase = 'chute'; this.t = 0; this.cause = e.cause; this.ev.push({ t: 'fin', cause: e.cause }); } else if (e.t === 'perdue') this.sortir('perdue'); if (this.phase === 'debout' && !this.sansFin && W.uB > W.long - 2 && !s.air) this.sortir('bout'); }
    else if (this.phase === 'chute') { if (this.t > 2.6) this.finir(); } else if (this.phase === 'sortie') { if (this.t > 2.2) this.finir(); }
    return this;
  }
  sortir(cause) { if (this.gl.tTube > .3) return; this.phase = 'sortie'; this.t = 0; this.cause = cause; if (cause === 'bout') { this.juge.brut *= 1.06; this.juge.points += 100; this.juge.liste.push(['Vague menée au bout', 100]); } this.ev.push({ t: 'fin', cause }); }
  finir() { if (this.phase !== 'finie') { this.phase = 'finie'; this.ev.push({ t: 'finie' }); } }
  get metres() { return Math.max(0, Math.round(this.gl.u - 3)); }
}

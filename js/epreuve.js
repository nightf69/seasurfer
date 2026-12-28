// Les épreuves : la session de cinq vagues, la compétition à quatre, la vague sans fin, la série en ligne. Aucune image ici.
import { V, borne, mel, vers, hasard } from './outils.js';
import { Vague } from './vague.js';
import { Glisse, MAINS } from './glisse.js';
import { Passage, NIVEAUX } from './regles.js';

/** Surfeurs du jeu : nom, tenue. */
export const RIVAUX = [['Maël', 1], ['Nolwenn', 2], ['Kai', 3], ['Itziar', 4], ['Tiago', 5], ['Moana', 2], ['Youn', 4], ['Leilani', 3], ['Aritz', 1]];
export const TOURS = ['Quart de finale', 'Demi-finale', 'Finale'], VAGUES = { session: 5, competition: 3, ligne: 3, sansfin: 1 };
/** Les deux meilleures notes, additionnées, comme en compétition. */
export const total = l => { const q = l.filter(n => n >= 0).sort((a, b) => b - a); return Math.round(100 * ((q[0] || 0) + (q[1] || 0))) / 100; };
/** Les notes d'un surfeur du jeu, tirées autour de sa force. */
export function notesDe(force, graine, n = 3) { const r = hasard(graine); return Array.from({ length: n }, () => { const k = (r() + r() + r()) / 3 - .5, rate = r() < .16; return Math.round(100 * borne(rate ? .4 + r() * 1.6 : force + k * 5, .3, 9.8)) / 100; }); }
export const forceDe = (niveau, tour) => 3.9 * NIVEAUX[niveau].force + tour * 1.05;

export class Epreuve {
  /** partants : [{ nom, lycra, moi, notes }] ; le premier `moi` est le joueur. cote : 1 droite, -1 gauche, 0 en alternance. */
  constructor({ mode = 'session', niveau = 'normal', cote = 0, graine = 1, tour = 0, partants = [], n = 0 }) {
    this.mode = mode; this.niveau = niveau; this.choix = cote; this.graine = graine; this.tour = tour; this.n = n; this.i = -1; this.nb = VAGUES[mode]; this.P = null; this.vagues = []; this.finie = false;
    this.partants = partants.length ? partants.map(p => ({ ...p, toutes: p.notes || null, notes: [], direct: 0 })) : [{ nom: 'Toi', moi: true, lycra: -1, notes: [], direct: 0 }]; this.moi = this.partants.find(p => p.moi);
  }
  get aDeux() { return this.partants.length > 1; }
  get reste() { return this.nb - 1 - this.i; }
  /** La vague suivante, la même pour tous ceux qui partagent la graine. */
  suivante() { this.i++; const g = this.graine * 101 + this.tour * 37 + this.i * 13; const cote = this.choix || ((this.graine + this.i) % 2 ? 1 : -1); this.P = new Passage({ graine: g, cote, niveau: this.niveau, rang: this.i + this.tour, sansFin: this.mode === 'sansfin', long: 5 }); return this.P; }
  /** La vague est finie : sa note, et celles des surfeurs du jeu qui étaient sur la leur. */
  noter() {
    const { P } = this, J = P.juge, v = { note: J.note, points: J.points, metres: P.metres, liste: [...J.liste], cause: P.cause, tube: J.tube, haut: J.haut, vmax: P.gl.vmax, figures: J.figures, cote: P.gl.cote }; this.vagues.push(v); this.moi.notes[this.i] = v.note; this.moi.direct = 0; for (const p of this.partants) if (p.toutes) p.notes[this.i] = p.toutes[this.i]; if (this.reste <= 0) this.finie = true; return v;
  }
  /** Une note venue d'un autre joueur. */
  recevoir(place, i, note) { const p = this.partants.find(q => q.place === place); if (p && !p.moi && i >= 0 && i < this.nb) { p.notes[i] = note; p.direct = 0; } }
  classement() { return [...this.partants].map(p => ({ p, total: total(p.notes), mieux: Math.max(0, ...p.notes.filter(n => n >= 0)) })).sort((a, b) => b.total - a.total || b.mieux - a.mieux); }
  get rang() { return this.classement().findIndex(l => l.p === this.moi) + 1; }
  get points() { return this.vagues.reduce((a, v) => a + v.points, 0); }
}

/** L'échauffement : une vague molle qui ne casse jamais sur le surfeur. Il file tout droit et refait les gestes de la personne. */
export class Calme {
  constructor(cote = 1) { this.vague = new Vague({ graine: 4, hauteur: 2.5, calme: true, sansFin: true }); this.gl = new Glisse(this.vague, { cote, main: MAINS.calme }); this.vague.avancer(0, 1); const s = this.gl.reposer(7, .55); s.couche = 0; s.rl = 7; s.intouchable = 1e9; this.vu = Object.create(s, {}); Object.assign(this.vu, { p: V(), incl: 0, flex: .3, frein: 0, air: false, vy: 0, vrille: 0, assise: 0, saisie: 0 }); this.y = 0; this.vy = 0; this.phase = 'debout'; }
  pas(dt) { this.vague.avancer(dt); this.gl.pas(dt, { penche: 0, flex: .35, frein: 0 }); }
  bondir(f) { if (!this.y) { this.vy = 2.0 + f * 1.6; this.y = .01; } }
  /** c : les commandes lues sur le corps. */
  imiter(dt, c) { const v = this.vu; v.incl = vers(v.incl, c.penche * .72, 10, dt); v.flex = vers(v.flex, c.flex, 14, dt); v.frein = vers(v.frein, c.frein, 8, dt); v.saisie = vers(v.saisie, c.saisie || 0, 8, dt); this.vy -= 9.81 * dt; this.y = Math.max(0, this.y + this.vy * dt); if (!this.y) this.vy = 0; v.vy = this.vy; v.air = this.y > .04; v.p.copy(this.gl.p); v.p.y += this.y; return v; }
}
export { mel };

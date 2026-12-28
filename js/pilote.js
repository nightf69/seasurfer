// Un surfeur qui surfe tout seul : pour l'accueil, et pour régler la difficulté sans personne devant l'écran.
import { borne, mel, hasard } from './outils.js';
const STYLES = { rien: { retard: .2, amp: 0 }, doux: { retard: .22, amp: .5 }, moyen: { retard: .24, amp: .75 }, bon: { retard: .16, amp: .95 }, tube: { retard: .16, amp: .8 } };
export class Pilote {
  constructor(style = 'doux', graine = 1) { this.style = style; Object.assign(this, STYLES[style]); this.r = hasard(graine * 91 + 7); this.reposer(); }
  reposer() { this.file = []; this.sens = 1; this.demi = false; this.ecart = (this.r() - .5) * .05; }
  /** Une commande pour ce pas. p : le passage en cours. */
  cmd(p, dt) {
    const s = p.gl, W = p.vague, { style, amp, r } = this, v = { penche: 0, flex: .4, frein: 0, saut: 0, saisie: 0 };
    if (p.phase === 'houle') v.flex = p.montee < p.moment + this.ecart ? .8 : .1;
    else if (p.phase === 'debout' && style !== 'rien') {
      const c = s.cote; if (s.e < .30) this.sens = 1; else if (s.e > .80) this.sens = -1; const cible = this.sens > 0 ? .95 : -1.0; v.penche = borne((cible - s.psi) * 1.6, -1, 1) * amp * c; v.flex = this.sens > 0 && s.e < .4 ? .75 : .3; if (s.psi < -1.9) v.penche = amp * c;
      if (style !== 'doux' && s.sigma > 2.3 && s.e > .55 && p.tDebout > 2 && !s.tTube && s.jet < .6) this.demi = true; if (this.demi) { v.penche = -amp * c; v.flex = .6; if (s.psi < -2.15 || s.sigma < 1.1) this.demi = false; }
      if (s.jet > .72 && s.sigma < 1.8) { this.demi = false; v.penche = borne((.55 - s.e) * 2 - (s.psi + .25) * .8, -1, 1) * .35 * c; v.flex = s.sigma < -2.2 && style !== 'tube' ? .4 : .8; }
      if (style === 'bon' && s.e > .84 && s.psi > .6 && s.sigma < 1.2 && r() < .2) v.saut = .9; if (s.air && style === 'bon') v.saisie = 1;
    }
    this.file.push(v); return this.file.length > Math.round(this.retard / dt) ? this.file.shift() : { ...this.file[0], saut: 0 };
  }
}
export { mel };

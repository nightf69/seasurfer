// Un surfeur complet à l'image : sa glisse, son corps, son sillage.
import * as THREE from 'three';
import { V, borne, mel, doux, vers } from './outils.js';
import { Surfeur } from './surfeur.js';
import { Sillage } from './ecume.js';

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), m4 = new THREE.Matrix4(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), av = V(), dr = V(), ha = V(), ar = V(), na = V(), nb = V(), pp = V(), o2 = [0, 0];
export class Glisseur {
  constructor(R, o = {}) { this.R = R; this.o = o; this.corps = new Surfeur(R, o); this.sillage = new Sillage(R); this.goofy = !!o.goofy; this.bras = [1.15, 1.25]; this.joie = 0; this.reste = 0; this.lache = 0; this.rame = 0; }
  /** Pose le corps d'après la glisse s, sur la vague W. */
  montrer(s, W, dt, ecume) {
    const c = this.corps, p = c.pose, k = doux(.99, .2, s.couche); av.copy(s.av); pp.copy(s.p); if (!s.air && !s.chute) { this.appuyer(s, W, 1.02, na); this.appuyer(s, W, -.52, nb); av.subVectors(na, nb).normalize(); pp.lerp(nb.lerp(na, .34), .75); } // la planche porte sur le nez et la queue quand l'eau se creuse sous elle
    ha.copy(s.n).lerp(Y, s.air ? .8 : mel(.48, .20, Math.abs(Math.sin(s.psi)))); ha.addScaledVector(av, -av.dot(ha)).normalize(); dr.crossVectors(av, ha); ar.copy(av).negate(); m4.makeBasis(dr, ha, ar); const q = c.g.quaternion.setFromRotationMatrix(m4); c.g.position.copy(pp).addScaledVector(s.n, -.015);
    const inc = s.incl * (s.air ? .35 : .74); q.multiply(qa.setFromAxisAngle(Z, -inc)); if (s.air) { q.multiply(qb.setFromAxisAngle(Y, -s.vrille)); this.reste = s.vrille; } else if (this.reste) { const r = this.reste - Math.round(this.reste / (2 * Math.PI)) * 2 * Math.PI; this.reste = Math.abs(r) < .02 ? 0 : vers(r, 0, 6, dt); q.multiply(qb.setFromAxisAngle(Y, -this.reste)); } // un reverse se termine en ramenant la planche
    if (s.derape > .02 && !s.air) q.multiply(qb.setFromAxisAngle(Y, -borne(s.w * .06, -.32, .32)));
    const ch = s.chute; this.lache = ch ? Math.min(1, s.tChute * 1.1) : 0; if (ch) { const r = s.roule; q.slerp(qa.setFromAxisAngle(Y, 0), .4 * ch).multiply(qa.setFromAxisAngle(X, Math.sin(r * .8) * 1.1 * ch)).multiply(qb.setFromAxisAngle(Z, Math.sin(r * .6 + 1) * 1.3 * ch)); c.g.position.y -= .25 * ch; }
    p.flex = vers(p.flex, borne(s.flex * .92 + s.assise * 1.6 + s.choc * .3 + (s.air ? .12 : 0) + s.couvert * .18, 0, 1), 24, dt); p.incl = inc; p.carre = s.air ? 0 : s.incl * .20; p.tangage = s.air ? borne(-s.vy * .03, -.3, .25) : borne(s.frein * .16, 0, .2); p.avant = vers(p.avant, s.air || s.couche > .5 ? 0 : borne((s.rl - 7) / 16 - s.frein * .4, -.3, .32), 4, dt); p.saisie = s.saisie; p.chute = ch; p.joie = vers(p.joie, this.joie, 6, dt); p.couche = s.couche; p.lache = this.lache;
    const dos = (this.goofy ? -1 : 1) !== s.cote; p.cote = s.cote; p.rame = vers(p.rame, s.couche > .9 && W.amorce < .97 ? .35 + .65 * W.amorce : 0, 5, dt); p.mur = vers(p.mur, !s.air && !ch && s.couche < .5 ? borne(s.couvert * 1.2 + s.abri * .5) * (dos ? 0 : 1) : 0, 6, dt); if (dos) p.saisie = Math.max(p.saisie, borne(s.couvert * 1.1)); // dos à la vague, il tient le rail ; face à elle, sa main traîne dans l'eau
    const eq = Math.abs(s.incl) * .5 + (s.air ? .6 : 0) + s.derape * .3; p.bras[0] = vers(p.bras[0], borne(this.bras[0] + eq * .4, .2, 2.7), 12, dt); p.bras[1] = vers(p.bras[1], borne(this.bras[1] + eq * .7, .2, 2.7), 12, dt); p.torsion = vers(p.torsion, .55 + s.incl * (this.goofy ? -.55 : .55) * -1 + borne(s.wVrille * .06, -.4, .4), 9, dt); c.goofy = this.goofy;
    c.u.uCuit.value = vers(c.u.uCuit.value, mel(this.R.A.contre ? mel(.42, 1, doux(.62, 1.02, s.p.y / Math.max(1, W.haut(s.u)))) : 1, .06, borne(s.couvert * 1.1)), 7, dt); c.poser(dt); this.sillage.uO.value = c.u.uCuit.value; this.sillage.suivre(s, W, s.cote, dt); if (ecume) ecume.gerbe(s, dt); return k;
  }
  /** Point de l'eau à `l` mètres devant le surfeur, dans l'axe de la planche. */
  appuyer(s, W, l, o) { const du = l * Math.cos(s.psi) / (s.ld || 1), de = (l * Math.sin(s.psi) - du * (s.pu || 0)) / (s.la || 3); W.face(s.u + du, s.e + de, o2); return o.set(-s.cote * o2[0], o2[1], -s.u - du); }
  cacher(non) { this.corps.g.visible = !non; this.sillage.m.visible = !non; }
  jeter() { const { R } = this; R.scene.remove(this.corps.g, this.sillage.m); this.sillage.geo.dispose(); this.sillage.m.material.dispose(); this.corps.m.dispose(); this.corps.maille.customDepthMaterial.dispose(); }
}

// Une partie en ligne : jusqu'à quatre joueurs, reliés en étoile à celui qui l'a créée. Rien ici ne touche à l'écran ni à la physique.
// Chacun surfe les mêmes vagues sur son écran ; seuls les points et les notes voyagent.
import { borne } from './outils.js';
import { conf, nouveauCode, texteErreur } from './lien.js';
import { total, VAGUES } from './epreuve.js';

const PRE = 'dret-partie-', VERSION = 1, SILENCE = 12000, SECOURS = 15000; // millisecondes : sans nouvelles, un joueur est parti ; sans liaison, on abandonne
export const PLACES = 4;
const NB = VAGUES.ligne;
/** Relais publics de PeerJS, pour deux réseaux qui refusent de se parler directement. */
const RELAIS = { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' };
const reglages = () => { const o = conf(); if (o.config.iceServers.length) o.config.iceServers.push(RELAIS); return o; }, maintenant = () => performance.now() / 1000;
export const nomPropre = (n, sinon = 'Joueur') => String(n ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 14).trim() || sinon;
export const codePropre = c => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const nombre = (x, a, b) => Number.isFinite(+x) ? borne(+x, a, b) : a;

/** Un onglet caché n'a plus d'images et ses minuteries ralentissent ; un travailleur, lui, garde le rythme. */
export function battre(ms, f) { const u = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' })), w = new Worker(u); w.onmessage = f; return () => { w.terminate(); URL.revokeObjectURL(u); }; }

/** Une liaison. */
class Fil {
  constructor(c) { this.c = c; this.vu = performance.now(); }
  dire(m) { if (this.c.open) this.c.send(m); }
  fermer() { this.c.close(); }
}

/** on(quoi, donnée) : 'ouvert' ; 'salon', la liste a changé ; 'entre' joueur ; 'parti' {nom, place} ; 'course' annonce ; 'depart' {n, h} ; 'note' {place, i, note} ; 'direct' {place, i, pts} ; 'abandon' {place} ; 'fini' message. */
export class Partie {
  constructor(on) { this.on = on; this.chef = false; this.code = ''; this.place = 0; this.joueurs = []; this.niveau = 'normal'; this.fils = new Map(); this.decalage = 0; this.course = null; this.n = 0; this.finie = false; this.arret = battre(1000, () => this.battement()); }
  get moi() { return this.joueurs.find(j => j.place === this.place); }
  get autres() { return this.joueurs.filter(j => j.place !== this.place); }
  /** L'heure du créateur, en secondes. */
  heure() { return maintenant() + this.decalage; }
  finir(message) { if (this.finie) return; this.fermer(); this.on('fini', message); }
  fermer() { if (this.finie) return; this.finie = true; this.arret(); clearTimeout(this.secours); for (const f of this.fils.values()) f.dire({ t: 'adieu' }); this.hote?.dire({ t: 'adieu' }); const p = this.p; setTimeout(() => p?.destroy(), 250); } // le temps que l'adieu parte
  veiller(p) { p.on('disconnected', () => { if (!p.destroyed && !this.finie) setTimeout(() => { try { if (!p.destroyed && p.disconnected) p.reconnect(); } catch { } }, 1500); }); }

  // ---------------------------------------------------------------- créateur
  creer({ nom, goofy, niveau }) { this.chef = true; this.niveau = niveau; this.joueurs = [{ place: 0, nom, goofy, etat: 'prepare', victoires: 0 }]; this.ouvrir(); }
  ouvrir() {
    this.code = nouveauCode(); const p = this.p = new window.Peer(PRE + this.code, reglages()); this.veiller(p); p.on('open', () => { if (!this.dite) { this.dite = true; this.on('ouvert', this.code); this.on('salon'); } });
    p.on('error', e => { if (this.finie) return; if (e.type === 'unavailable-id' && !this.dite) { p.destroy(); this.ouvrir(); } else if (!this.dite) this.finir(texteErreur(e)); }); p.on('connection', c => c.on('open', () => this.accueillir(c)));
  }
  accueillir(c) {
    if (this.finie) return c.close(); let j = null; const f = new Fil(c);
    const partir = () => { if (!j || this.fils.get(j.place) !== f) return; this.fils.delete(j.place); this.joueurs = this.joueurs.filter(q => q !== j); this.sortir(j.place); this.on('parti', { nom: j.nom, place: j.place }); this.annoncer(); }; f.perdu = partir;
    c.on('data', m => {
      f.vu = performance.now(); if (!m || typeof m !== 'object') return;
      if (m.t === 'salut' && !j) {
        const place = [1, 2, 3].find(p => !this.fils.has(p)), refus = m.v !== VERSION ? 'Vos deux pages n’ont pas la même version du jeu. Rechargez-les, puis réessayez.' : !place ? 'Cette partie est complète : quatre joueurs au plus.' : ''; if (refus) { f.dire({ t: 'refus', m: refus }); setTimeout(() => f.fermer(), 500); return; }
        j = { place, nom: nomPropre(m.nom, 'Joueur ' + (place + 1)), goofy: !!m.goofy, etat: 'prepare', victoires: 0 }; this.fils.set(place, f); this.joueurs = [...this.joueurs, j].sort((a, b) => a.place - b.place); f.dire({ t: 'bienvenue', place }); this.annoncer(); this.on('entre', j);
      } else if (!j) return;
      else if (m.t === 'ping') f.dire({ t: 'pong', a: m.a, h: maintenant() });
      else if (m.t === 'etat') { if (['prepare', 'pret'].includes(m.etat)) { j.etat = m.etat; j.goofy = !!m.goofy; this.annoncer(); } }
      else if (m.t === 'charge') this.charge(j.place, m.n); else if (m.t === 'note') { if (m.n === this.course?.n && this.course.qui.get(j.place) === j) this.noter(j.place, m.i, m.note); } /* un invité ne parle que pour lui */ else if (m.t === 'direct') { if (m.n === this.course?.n && this.course.qui.get(j.place) === j) this.suivre(j.place, m.i, m.pts); } else if (m.t === 'abandon') { if (m.n === this.course?.n) this.sortir(j.place); } else if (m.t === 'adieu') { partir(); f.fermer(); }
    }); c.on('close', partir); c.on('error', partir);
  }
  crier(m) { for (const f of this.fils.values()) f.dire(m); }
  /** Envoie la liste des joueurs à tout le monde. */
  annoncer() { if (!this.chef) return; const { joueurs, niveau } = this; this.crier({ t: 'salon', joueurs, niveau, enCours: this.enCours }); this.on('salon'); }
  get enCours() { return this.chef ? !!this.course && !this.course.close : !!this._enCours; }
  changerNiveau(n) { this.niveau = n; this.annoncer(); }
  /** Lance une série avec ceux qui sont prêts. composer(joueurs) rend l'annonce : graine, partants et notes des surfeurs du jeu. */
  lancer(composer) {
    const l = this.joueurs.filter(j => j.etat === 'pret'); if (!this.chef || l.length < 2) return false; const a = { t: 'course', n: ++this.n, niveau: this.niveau, ...composer(l) }; for (const j of l) j.etat = 'course'; this.course = { n: a.n, places: new Set(l.map(j => j.place)), qui: new Map(l.map(j => [j.place, j])), charges: new Set(), restants: new Set(l.map(j => j.place)), notes: Object.fromEntries(a.partants.map(p => [p.place, p.notes ? [...p.notes] : []])) }; for (const j of l) this.fils.get(j.place)?.dire(a);
    this.on('course', a); this.annoncer(); const n = a.n; setTimeout(() => { if (this.course?.n === n) this.donnerDepart(); }, 12000); return true; // un PC trop lent rattrapera l'heure
  }
  charge(place, n) { const c = this.course; if (!c || c.n !== n) return; c.charges.add(place); if ([...c.places].every(p => c.charges.has(p))) this.donnerDepart(); }
  donnerDepart() { const c = this.course; if (!c || c.parti || this.finie) return; c.parti = true; const h = maintenant() + .7; for (const p of c.places) this.fils.get(p)?.dire({ t: 'depart', n: c.n, h }); this.on('depart', { n: c.n, h }); }
  /** La note d'un joueur sur sa vague i. */
  noter(place, i, note) {
    const c = this.course, l = c?.notes[place]; if (!l || !c.qui.has(place) || !Number.isInteger(i) || i < 0 || i >= NB || l[i] !== undefined || !Number.isFinite(note)) return; l[i] = note = nombre(note, 0, 10); this.passer(place, { t: 'note', n: c.n, place, i, note }); if (place !== this.place) this.on('note', { place, i, note }); if (l.filter(x => x !== undefined).length === NB) { c.qui.get(place).etat = 'fin'; c.restants.delete(place); this.clore(); this.annoncer(); }
  }
  /** Les points d'une vague en train d'être surfée. */
  suivre(place, i, pts) { const c = this.course; if (!c || !Number.isInteger(i)) return; const m = { place, i: nombre(i, 0, NB - 1), pts: Math.round(nombre(pts, 0, 99999)) }; this.passer(place, { t: 'direct', n: c.n, ...m }); if (place !== this.place) this.on('direct', m); }
  passer(place, m) { for (const [p, f] of this.fils) if (p !== place && this.course.places.has(p)) f.dire(m); }
  /** Ce surfeur quitte la course en route. */
  sortir(place) { const c = this.course; if (!c || c.close || !c.restants.has(place)) return; for (const p of c.places) if (p !== place) this.fils.get(p)?.dire({ t: 'abandon', n: c.n, place }); if (place !== this.place) this.on('abandon', { place }); if (c.places.has(place)) { c.restants.delete(place); c.charges.add(place); this.clore(); if (!c.parti && !c.close) this.charge(place, c.n); } }
  clore() { const c = this.course; if (c.close || c.restants.size) return; c.close = true; const l = Object.entries(c.notes).map(([p, n]) => [+p, total(n)]).sort((a, b) => b[1] - a[1]), j = c.qui.get(l[0][0]); if (j) j.victoires++; this.annoncer(); }

  // ---------------------------------------------------------------- invité
  rejoindre(code, { nom, goofy }) {
    this.code = code; this.pings = []; const p = this.p = new window.Peer(reglages()); this.veiller(p); this.secours = setTimeout(() => this.finir('La liaison directe n’aboutit pas. Un des deux réseaux la bloque peut-être : essaie avec une autre connexion, ou le partage de connexion d’un téléphone.'), SECOURS);
    p.on('error', e => { if (e.type === 'peer-unavailable') this.finir('Aucune partie ouverte avec ce code. Vérifie les cinq caractères, et que la page du créateur est toujours ouverte.'); else if (!this.hote) this.finir(texteErreur(e)); });
    p.on('open', () => { if (this.c) return; const c = this.c = p.connect(PRE + code, { reliable: true, serialization: 'binary' }); c.on('open', () => { if (this.finie) return; this.hote = new Fil(c); this.hote.dire({ t: 'salut', v: VERSION, nom, goofy }); }); c.on('data', m => this.entendre(m)); c.on('close', () => this.finir('La liaison avec le créateur de la partie est coupée.')); c.on('error', () => this.finir('La liaison avec le créateur de la partie est coupée.')); });
  }
  entendre(m) {
    if (this.finie || !m || typeof m !== 'object') return; this.hote.vu = performance.now();
    switch (m.t) {
      case 'bienvenue': clearTimeout(this.secours); this.place = nombre(m.place, 1, 3); this.dite = true; for (let i = 0; i < 6; i++) setTimeout(() => this.ping(), i * 160); this.on('ouvert', this.code); break;
      case 'refus': this.finir(String(m.m || 'La partie t’a refusé.').slice(0, 200)); break;
      case 'pong': { const t = maintenant(), rtt = t - m.a; if (!(rtt >= 0 && rtt < 5) || !Number.isFinite(m.h)) break; this.pings.push([rtt, m.h + rtt / 2 - t]); if (this.pings.length > 12) this.pings.shift(); const b = this.pings.reduce((a, q) => q[0] < a[0] ? q : a); this.rtt = b[0]; this.decalage = b[1]; break; } // l'aller-retour le plus court donne l'heure la plus juste
      case 'salon': this.joueurs = (Array.isArray(m.joueurs) ? m.joueurs : []).slice(0, PLACES).map(j => ({ place: nombre(j.place, 0, 3), nom: nomPropre(j.nom), goofy: !!j.goofy, etat: String(j.etat), victoires: nombre(j.victoires, 0, 999) })); this.niveau = ['facile', 'normal', 'difficile'].includes(m.niveau) ? m.niveau : 'normal'; this._enCours = !!m.enCours; this.on('salon'); break;
      case 'course': if (Array.isArray(m.partants) && m.partants.length <= PLACES) { this.course = { n: m.n }; this.on('course', { n: m.n, niveau: ['facile', 'normal', 'difficile'].includes(m.niveau) ? m.niveau : 'normal', graine: nombre(m.graine, 1, 99999), partants: m.partants.map(p => ({ place: nombre(p.place, 0, 3), nom: nomPropre(p.nom), ...(Array.isArray(p.notes) ? { notes: p.notes.slice(0, NB).map(x => nombre(x, 0, 10)) } : {}) })) }); } break;
      case 'depart': if (m.n === this.course?.n) this.on('depart', m); break; case 'note': case 'direct': if (m.n === this.course?.n) this.on(m.t, { place: nombre(m.place, 0, 3), i: nombre(m.i, 0, NB - 1), note: nombre(m.note, 0, 10), pts: nombre(m.pts, 0, 99999) }); break; case 'abandon': if (m.n === this.course?.n) this.on('abandon', m); break;
      case 'adieu': this.finir('Le créateur a fermé la partie.'); break;
    }
  }
  ping() { if (!this.finie) this.hote?.dire({ t: 'ping', a: maintenant() }); }

  // ---------------------------------------------------------------- pour tous
  battement() { const t = performance.now(); if (this.chef) { for (const f of [...this.fils.values()]) if (t - f.vu > SILENCE) { f.perdu(); f.fermer(); } } else if (this.dite) { this.ping(); if (t - this.hote.vu > SILENCE) this.finir('La liaison avec le créateur de la partie est coupée.'); } }
  /** Je suis prêt, ou je me prépare. */
  dire(etat, goofy) { const j = this.moi; if (!j) return; if (this.chef) { j.etat = etat; j.goofy = goofy; this.annoncer(); } else this.hote?.dire({ t: 'etat', etat, goofy }); }
  pret(n) { this.chef ? this.charge(0, n) : this.hote?.dire({ t: 'charge', n }); }
  note(i, note) { this.chef ? this.noter(0, i, note) : this.hote?.dire({ t: 'note', n: this.course.n, i, note }); }
  direct(i, pts) { if (this.course) this.chef ? this.suivre(0, i, pts) : this.hote?.dire({ t: 'direct', n: this.course.n, i, pts }); }
  abandon() { if (this.course) this.chef ? this.sortir(0) : this.hote?.dire({ t: 'abandon', n: this.course.n }); }
}

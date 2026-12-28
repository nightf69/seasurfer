// Chef d'orchestre : chargement, menus, entrées (caméra, téléphone, clavier, doigt), boucle de jeu, affichage.
import { borne, mel, doux, vers, attendre } from './outils.js';
import { Rendu, QUALITE, ORDRE } from './rendu.js';
import { Eau } from './eau.js';
import { Ecume } from './ecume.js';
import { Cote } from './cote.js';
import { Glisseur } from './glisseur.js';
import { LYCRAS } from './surfeur.js';
import { Vue } from './vue.js';
import { Son } from './son.js';
import { Passage, NIVEAUX } from './regles.js';
import { Pilote } from './pilote.js';
import { Epreuve, Calme, RIVAUX, TOURS, VAGUES, notesDe, forceDe, total } from './epreuve.js';
import { Corps } from './corps.js';
import { Camera, dessiner } from './pose.js';
import { Hote } from './lien.js';
import { Echauffement } from './echauffement.js';
import { Partie, PLACES, battre, nomPropre, codePropre } from './partie.js';
import { essai, deviner, Reglage } from './reglage.js';

const $ = id => document.getElementById(id), page = document.body, params = new URLSearchParams(location.search), PAS = 1 / 120, SANS_CAMERA = 'clavier' in page.dataset;
const memo = { lire: k => { try { return localStorage.getItem('dret-' + k); } catch { return null; } }, ecrire: (k, v) => { try { localStorage.setItem('dret-' + k, v); } catch { } } };
const onglet = { lire: k => { try { return sessionStorage.getItem('dret-' + k); } catch { return '9'; } }, ecrire: (k, v) => { try { sessionStorage.setItem('dret-' + k, v); } catch { } } };
const son = new Son(), C = new Corps(geste), cmd = { penche: 0, flex: .3, frein: 0, saut: 0, saisie: 0 };
let R, eau, ecume, cote, vue, surfeur, E = null /* l'épreuve */, P = null /* la vague en cours */, calme = null, pilote = null, demo = true, mode = 'clavier', cam, hote, ech, points = null, enPause = false, verrou = null, dernierPoint = 0, occupe = false;
let partie = null, depart = null, heure = null /* temps de la série en ligne, en secondes */, equipe = false /* mes commandes sont choisies et prêtes */;
const ou = () => page.dataset.ecran, ecran = n => { if (ou() === n) return; page.dataset.ecran = n; const f = document.querySelector(`#${n} button.grand, #${n} button`); if (f && n !== 'calibrage' && n !== 'jeu') f.focus({ preventScroll: true }); };
const fr = t => t.replace(/ ([:!?»;])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), relancer = (el, cl = 'va') => { el.classList.remove(cl); void el.offsetWidth; el.classList.add(cl); }, filme = () => mode !== 'clavier', choix = n => document.querySelector(`input[name=${n}]:checked`).value, avance = (k, t) => { $('ch-barre').style.transform = `scaleX(${Math.min(1, k)})`; if (t) $('ch-texte').textContent = t; };
const virgule = (x, n = 2) => x.toFixed(n).replace('.', ','), milliers = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f'), el = (tag, txt = '', c = '') => { const e = document.createElement(tag); e.textContent = txt; if (c) e.className = c; return e; }, enumerer = l => l.join(', ').replace(/, ([^,]*)$/, ' et $1'), melange = l => [...l].map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

// ------------------------------------------------------------------ chargement
let graine = +(params.get('houle') || 0) || 1 + Math.floor(Math.random() * 9999), t0 = 0, qualite = 'moyenne', carte = null, reglage = null, calcul = 0;
async function charger() {
  if (!document.createElement('canvas').getContext('webgl2')) { $('ch-texte').textContent = 'Ce navigateur ne sait pas afficher de 3D (WebGL 2). Essaie avec une version récente de Chrome, Edge ou Firefox.'; return; }
  try {
    avance(.05, 'La houle arrive du large'); await Promise.all([document.fonts.load('40px "Bowlby One"'), document.fonts.load('600 20px Familjen'), document.fonts.load('400 20px Familjen')]).catch(() => { });
    carte = essai(); const force = params.get('qualite') || memo.lire('image'), auto = !QUALITE[force], su = memo.lire('auto'); qualite = auto ? QUALITE[su] ? su : deviner(carte) : force; R = new Rendu($('scene'), { ...QUALITE[qualite] }); R.taille(innerWidth, innerHeight); avance(.15); await attendre(10);
    eau = new Eau(R); ecume = new Ecume(R); vue = new Vue(R.camera); avance(.35, 'La plage se remplit'); await attendre(10); cote = new Cote(R); avance(.55, 'La combinaison coince un peu'); await attendre(10); surfeur = new Glisseur(R, { tenue: 0, goofy: choix('pied') === 'droit' }); avance(.75, 'La planche est waxée'); await attendre(10); accueillir(); for (let i = 0; i < 420; i++) tour(1 / 60, true); await prechauffer(); reglage = new Reglage(R, qualite, image);
    if (!carte.logiciel) { avance(.9, 'Réglage de l’image pour ta carte graphique'); await attendre(30); for (let i = 0; i < 6; i++) tour(1 / 60); const ok = reglage.eprouver(), i = ORDRE.indexOf(qualite), autre = !ok ? ORDRE[i - 1] : reglage.mesure.plein < 3.2 && !su ? ORDRE[i + 1] : null, essais = +(onglet.lire('essais') || 0);
      if (auto) { if (autre && essais < 3 && !SANS_CAMERA) { memo.ecrire('auto', autre); onglet.ecrire('essais', essais + 1); location.reload(); return; } memo.ecrire('auto', autre && SANS_CAMERA ? autre : qualite); } onglet.ecrire('essais', 0); } else reglage.taille(.5);
    $('carte').hidden = !carte.logiciel; image(1 / 60); avance(1); await attendre(60); choixImage(); ecran('titre'); requestAnimationFrame(boucle); if (params.get('partie') && !SANS_CAMERA) entrer(codePropre(params.get('partie')));
  } catch (e) { console.error(e); $('ch-texte').textContent = 'Le chargement a échoué (' + (e.message || e) + '). Recharge la page.'; }
}
/** Compile les matières avant de jouer, pas en pleine vague. */
async function prechauffer() { const vus = []; R.scene.traverse(o => { if (o.isMesh) { vus.push([o, o.visible]); o.visible = true; } }); if (R.composer) R.renderer.setRenderTarget(R.composer.renderTarget1); try { await R.renderer.compileAsync(R.scene, R.camera); } catch { } R.renderer.setRenderTarget(null); image(1 / 60); for (const [o, a] of vus) o.visible = a; image(1 / 60); }
/** Met une vague à l'image : lumière, côté, écume remise à zéro. */
function poser(p) { P = p; const c = p.gl.cote; R.ambiance(choix('heure'), c); ecume.cote = c; ecume.vider(); surfeur.sillage.vider(); surfeur.goofy = choix('pied') === 'droit'; surfeur.reste = 0; surfeur.joie = 0; surfeur.bras = [1.15, 1.25]; vue.net = true; }
/** Derrière l'accueil, un surfeur du jeu enchaîne les vagues. */
let nDemo = 0; function accueillir() { dires(); demo = true; E = null; calme = null; surfeur.corps.habiller(0, -1); vagueDemo(); vue.aller('titre'); }
function vagueDemo() { nDemo++; const g = 1 + Math.floor(Math.random() * 9999); poser(new Passage({ graine: g, cote: nDemo % 2 ? 1 : -1, niveau: 'normal', long: 6 })); pilote = new Pilote(nDemo % 3 ? 'bon' : 'tube', g); vue.plan = nDemo % 3; vue.t = 0; }

// ------------------------------------------------------------------ boucle
/** Un temps de jeu : la glisse avance par pas d'environ 1/120 s, le corps et la caméra une fois. */
function tour(dt, sansImage = false) {
  if (enPause || !P) return; const e = ou(), W = (calme || P).vague; let s = P.gl;
  if (calme) { const n = Math.max(1, Math.round(dt / PAS)); for (let i = 0; i < n; i++) calme.pas(dt / n); s = calme.imiter(dt, performance.now() - dernierPoint < 600 && C.vu ? C : { penche: 0, flex: .3, frein: 0 }); }
  else if (!attend(dt)) { const n = Math.max(1, Math.round(dt / PAS)), h = dt / n; for (let i = 0; i < n; i++) { P.pas(h, demo ? pilote.cmd(P, h) : cmd); cmd.saut = 0; for (const q of P.ev) evenement(q); if (demo && P.phase === 'finie') { vagueDemo(); return; } } }
  if (sansImage) return; surfeur.montrer(s, W, dt, ecume); ecume.vague(W, dt); ecume.maj(dt); vue.maj(dt, calme ? calme.gl : s, W); const v = R.fx.vitesse; v.value = vers(v.value, vue.mode === 'jeu' ? doux(7, 13, s.rl) * .8 : 0, 3, dt); R.maj(dt); if (e === 'jeu' && s.secoue > .3 && !s.chute) R.secousse = Math.max(R.secousse, s.secoue * .4);
}
/** En ligne, la première vague attend que tout le monde soit prêt. */
function attend() { return E?.mode === 'ligne' && E.i === 0 && (!heure || heure() < 0); }
function image(dt) { const W = (calme || P).vague, s = calme ? calme.gl : P.gl; eau.maj(W, s.cote); cote.maj(W, s.cote, dt); R.suivre(s.p); R.dessiner(dt); }
function boucle(t) {
  requestAnimationFrame(boucle); const brut = (t - t0) / 1000; t0 = t; if (brut <= 0 || occupe) return; const d0 = performance.now(), dt = Math.min(brut, .1); entrees(dt); tour(dt); image(dt); if (ou() === 'jeu') tableau(dt); bruits(); vues(t); calcul += (performance.now() - d0 - calcul) * .05; if (brut < 1) adapter(brut * 1000, t);
}
function adapter(ms, t) { reglage.suivre(ms, t); if (reglage.lent > 6 && qualite !== ORDRE[0]) { reglage.lent = 0; const suite = ORDRE[ORDRE.indexOf(qualite) - 1]; if (QUALITE[memo.lire('image')]) return; memo.ecrire('auto', suite); alerte('Ton PC peine. Image plus légère au prochain lancement, ou tout de suite dans le menu pause.', 7000); } }
const NOMS = { legere: 'légère', basse: 'simple', moyenne: 'belle', haute: 'maximale' };
function mesures() { const d = R.renderer.domElement, i = reglage; return `Image ${NOMS[qualite]}, ${d.width} × ${d.height}, ${Math.round(i.fps)} par seconde (calcul ${calcul.toFixed(0)} ms, pires ${Math.round(i.pire)} ms). ` + (mode === 'pc' && cam?.ips ? `Caméra lue ${Math.round(cam.ips)} fois par seconde (${cam.sorte || '?'}, ${Math.round(cam.ms)} ms). ` : '') + `Carte : ${carte.nom || 'inconnue'}.` + (E && E.mode !== 'ligne' ? ` Houle n° ${E.graine}.` : ''); }
function choixImage() { const v = memo.lire('image') || 'auto'; for (const x of document.querySelectorAll('input[name=image]')) { x.checked = x.value === v; x.onchange = () => { memo.ecrire('image', x.value); if (x.value === 'auto') memo.ecrire('auto', ''); onglet.ecrire('essais', 0); if (params.has('qualite')) { params.delete('qualite'); location.search = params; } else location.reload(); }; } }

// ------------------------------------------------------------------ affichage pendant la vague
const ecrire = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } }, voir = (e, oui) => { if (e._v !== oui) { e._v = oui; e.classList.toggle('va', oui); } }, H = Object.fromEntries(['h-quoi', 'h-num', 'h-gros', 'h-unite', 'h-serie', 's-n', 'h-table', 'b-eau', 'b-mousse', 'b-moi', 'v-n', 'h-lever', 'lv-dit', 'lv-zone', 'lv-moi', 'h-tube', 'tu-n', 'h-conseil', 'h-carre'].map(i => [i, $(i)]));
let points0 = 0, tTable = 0, tDirect = 0, dernierDirect = 0, large = 1, bas = 0;
function preparerTableau() {
  const W = P.vague; points0 = 0; voir(H['h-serie'], false); voir(H['h-tube'], false); ecrire(H['h-conseil'], ''); H['h-table'].hidden = !E.aDeux; $('h-vague').hidden = E.mode === 'sansfin'; ecrire(H['h-num'], `${E.i + 1}/${E.nb}`); ecrire(H['h-unite'], E.mode === 'sansfin' ? 'mètres' : 'points'); H['lv-zone'].style.left = (P.moment - .062) * 100 + '%'; H['lv-zone'].style.width = '12.4%'; if (E.aDeux) classer(H['h-table'], true);
  large = E.mode === 'sansfin' ? 190 : W.long + 12; bas = 0; bande();
}
/** La bande de droite : ce que la vague va faire, de bas en haut. */
function bande() { const W = P.vague; H['b-eau'].nb = W.sections.length; H['b-eau'].replaceChildren(...W.sections.map(q => { const i = document.createElement('i'); i.className = q.sorte; i.style.bottom = q.debut / large * 100 + '%'; i.style.height = (Math.min(q.fin, q.debut + 400) - q.debut) / large * 100 + '%'; return i; })); }
function classer(liste, court = false) {
  liste.replaceChildren(...E.classement().map(({ p, total: t }, i) => { const li = el('li', '', p.moi ? 'moi' : ''); const nom = el('span', p.nom); if (p.lycra >= 0) { const c = el('i', '', 'lycra'); c.style.background = LYCRAS[p.lycra][1]; nom.prepend(c); } if (court) { li.append(el('span'), nom, p.direct ? el('span', `${p.direct} pts`, 't dir') : el('span', p.parti ? 'parti' : virgule(t), 't')); return li; } li.append(el('b', i + 1), nom, el('span', p.parti ? 'a quitté la série' : p.notes.filter(n => n >= 0).map(n => virgule(n)).join('  '), 'd'), el('span', virgule(t), 't')); return li; }));
}
function tableau(dt) {
  const s = P.gl, W = P.vague, J = P.juge; ecrire(H['v-n'], String(Math.round((P.phase === 'houle' ? s.v : s.v) * 3.6))); const v = E.mode === 'sansfin' ? P.metres : J.points; points0 = Math.abs(v - points0) < 3 ? v : points0 + (v - points0) * (1 - Math.exp(-dt * 7)); ecrire(H['h-gros'], milliers(E.mode === 'sansfin' ? Math.round(points0) : Math.round(points0 / 10) * 10)); voir(H['h-serie'], J.k > 1 && P.phase === 'debout'); ecrire(H['s-n'], '×' + String(J.k).replace('.', ','));
  if (E.mode === 'sansfin') { if (W.sections.length !== H['b-eau'].nb) bande(); bas = Math.max(0, W.uB - 40); H['b-eau'].style.transform = `translateY(${(bas / large * 100).toFixed(2)}%)`; } else H['b-eau'].style.transform = ''; H['b-mousse'].style.transform = `scaleY(${borne((W.uB - bas) / large).toFixed(4)})`; H['b-moi'].style.bottom = borne((s.u - bas) / large) * 100 + '%';
  // le take-off
  const houle = P.phase === 'houle' && !attend(); voir(H['h-lever'], houle); if (houle) { H['lv-moi'].style.left = P.montee * 100 + '%'; const doigt = tact.vu && !filme(); ecrire(H['lv-dit'], P.montee > P.moment - .06 ? filme() ? 'Debout !' : 'Lâche !' : P.arme ? 'Attends' : filme() ? 'Accroupis-toi' : doigt ? 'Glisse le doigt vers le bas' : 'Maintiens Espace'); }
  const tube = P.phase === 'debout' && s.tTube > .25; voir(H['h-tube'], tube); if (tube) ecrire(H['tu-n'], virgule(s.tTube, 1) + ' s'); ecrire(H['h-conseil'], fr(tube || P.phase !== 'debout' ? '' : conseil(s, W)));
  if (E.aDeux && (tTable += dt) > .5) { tTable = 0; if (E.mode === 'ligne') { E.moi.direct = P.phase === 'debout' ? J.points : 0; classer(H['h-table'], true); if (partie && (tDirect += .5) >= 1 && J.points !== dernierDirect) { tDirect = 0; dernierDirect = J.points; partie.direct(E.i, J.points); } } }
  if (filme()) H['h-carre'].firstElementChild.style.transform = `translateX(${(C.penche * 34).toFixed(1)}px) rotate(${(C.penche * 26).toFixed(1)}deg) scaleY(${(1.25 - C.flex * .5).toFixed(2)})`;
}
/** Un conseil quand il sert, et rien le reste du temps. */
let tConseil = 0; function conseil(s, W) {
  const t = P.tDebout, leger = E.niveau !== 'difficile'; if (s.air || t < 1) return ''; if (s.tMousse > .15) return 'La mousse te rattrape : file vers l’avant'; const q = W.sections.find(q => q.debut > s.u && q.debut - s.u < 11); if (s.jet > .62 && s.flex < .5 && !s.tTube && W.jet(s.u + 9) > .5) return 'Ça se creuse : accroupis-toi'; if (q?.sorte === 'tube' && leger) return 'Tube devant toi'; if (s.sigma > 4.2 && leger) return 'Reviens vers la mousse'; if (leger && t < 7 && P.juge.figures === 0 && E.i < 2) return s.e < .45 ? 'Penche-toi vers la vague pour monter' : 'Puis vers la plage pour tourner'; return '';
}
function bruits() { const e = ou(), jeu = (e === 'jeu' || e === 'fin') && P && !calme; son.ambiance(jeu ? P.gl : null, jeu && E?.aDeux ? .55 : 0, !enPause); if (jeu && !P.gl.chute) son.sourd(P.gl.couvert > .6 ? .5 : 0); }
let al = '', alT = 0; function alerte(m, d = 5000) { $('h-alerte').textContent = al = fr(m); clearTimeout(alT); alT = setTimeout(() => { if (al) $('h-alerte').textContent = al = ''; }, d); }
const mot = $('mot'), grand = $('grand'), dire = (t, d = 1.5, s = '') => { grand.textContent = fr(t); if (s) grand.append(el('small', fr(s))); grand.style.setProperty('--d', d + 's'); relancer(grand); }, lancerMot = (t, s = '') => { mot.textContent = fr(t); if (s) mot.append(el('small', s)); relancer(mot); };
let lieuT = 0; function lieu(nom, aide = '', d = 5200) { $('l-nom').textContent = fr(nom); $('l-aide').textContent = fr(aide); $('lieu').classList.add('va'); clearTimeout(lieuT); lieuT = setTimeout(() => $('lieu').classList.remove('va'), d); }

const CHUTES = { levre: 'La lèvre sur la tête', plafond: 'Trop haut dans le tube', tube: 'Le tube se referme', mousse: 'Pris par la mousse', travers: 'Reçu de travers' }, FINS = { bout: 'Vague menée au bout', perdue: 'Vague perdue' };
function evenement(e) {
  const s = P.gl, p = surfeur.corps.g.position; if (demo) { if (e.t === 'chute') ecume.eclat(p, 120, 5); else if (e.t === 'pose') ecume.eclat(p, 40, 3); else if (e.t === 'sortie' && e.temps > .6) ecume.souffle(s); return; }
  switch (e.t) {
    case 'bip': son.bip(e.n); hote?.dire('bip'); break;
    case 'takeoff': son.lever(e.bon); ecume.eclat(s.p, 30, 2); if (!e.retard) lancerMot(e.bon > .85 ? 'Take-off parfait' : e.bon > .5 ? 'Bon take-off' : P.t / 5.6 < P.moment ? 'Un peu tôt' : 'Un peu tard'); else lancerMot('Trop tard, la vague te lève'); break;
    case 'envol': son.envol(borne(e.v / 12)); break;
    case 'pose': { const k = borne(e.tape / 7); ecume.eclat(s.p, 60 * (k + .3), 2 + 3 * k); son.pose(k); R.secousse = Math.max(R.secousse, k * 1.2); break; }
    case 'levre': son.levre(borne(e.v / 12)); ecume.eclat(s.p, 70, 4.5); R.secousse = Math.max(R.secousse, .7); break;
    case 'entree': son.entree(); break;
    case 'sortie': if (e.temps > .6) { ecume.souffle(s); son.sortie(borne(e.temps / 3)); if (E.aDeux) son.public(e.temps > 2 ? 1 : .6); } break;
    case 'figure': lancerMot(e.nom, `+${milliers(e.pts)}` + (e.k > 1 ? `  ×${String(e.k).replace('.', ',')}` : '')); son.points(P.juge.serie, e.gros); if (E.aDeux && e.gros && e.sorte !== 'tube') son.public(.6); break;
    case 'chute': ecume.eclat(s.p, 150, 5.5); son.tombe(); son.sourd(1); R.secousse = 3; lancerMot(CHUTES[e.cause] || 'Chute'); relancer($('eclat')); vue.aller('fin', false); hote?.dire('bip'); if (E.aDeux) son.oh(); break;
    case 'fin': voir(H['h-serie'], false); if (e.cause === 'bout') { lancerMot(FINS.bout, E.mode === 'sansfin' ? '' : '+100'); surfeur.joie = 1; if (E.aDeux) son.public(.7); } else if (e.cause === 'perdue') lancerMot(FINS.perdue, 'trop loin de la mousse'); break;
    case 'finie': finVague(); break;
  }
}

// ------------------------------------------------------------------ d'une vague à l'autre
let suiteT = 0, passer = null; const cle = q => `${q}-${choix('niveau')}`;
const plusTard = (f, ms) => { clearTimeout(suiteT); passer = () => { clearTimeout(suiteT); passer = null; f(); }; suiteT = setTimeout(() => passer?.(), ms); }, oublier = () => { clearTimeout(suiteT); passer = null; delete page.dataset.bilan; $('bilan').classList.remove('va'); };
/** La vague suivante, derrière un voile d'embruns. */
function vagueSuivante() { const jeu = E; oublier(); $('embruns').classList.add('va'); setTimeout(() => { if (E !== jeu || demo) return; remettre(); poser(E.suivante()); son.sourd(0); vue.aller('jeu'); preparerTableau(); $('embruns').classList.remove('va'); hote?.dire('jeu'); }, 400); }
function finVague() {
  const v = E.noter(); if (E.mode === 'ligne') partie?.note(E.i, v.note); son.sourd(0); if (E.mode === 'sansfin') return finir(); if (vue.mode !== 'fin') vue.aller('fin', false); page.dataset.bilan = ''; $('bi-quand').textContent = `Vague ${E.i + 1} sur ${E.nb}`; $('bi-note').textContent = virgule(v.note); $('bi-dit').textContent = E.mode === 'session' ? `${milliers(v.points)} points, ${v.metres} m` : `${v.metres} m`;
  const g = new Map(); for (const [n, p] of v.liste) { const q = g.get(n) || [0, 0]; g.set(n, [q[0] + 1, q[1] + p]); } $('bi-liste').replaceChildren(...[...g].sort((a, b) => b[1][1] - a[1][1]).slice(0, E.aDeux ? 3 : 6).map(([n, [k, p]]) => { const li = el('li'); li.append(el('span', k > 1 ? `${n} ×${k}` : n), el('span', milliers(p))); return li; })); if (!v.liste.length) $('bi-liste').append(el('li', 'Aucune figure sur cette vague')); $('bi-ordre').replaceChildren(); if (E.aDeux) classer($('bi-ordre')); $('bilan').classList.add('va'); son.note(); if (E.aDeux && v.note > 7) son.public(1);
  plusTard(E.finie ? finir : vagueSuivante, E.finie ? 4200 : E.aDeux ? 5200 : 4200);
}

// ------------------------------------------------------------------ fins
const stats = l => { const z = $('f-stats'); z.replaceChildren(); for (const [a, b] of l) z.append(el('span', a), el('span', b, 'n')); };
let suite = () => { }, tourJ = 0, rivaux = []; const MEDAILLES = ['Médaille d’or', 'Médaille d’argent', 'Médaille de bronze', 'Médaille en chocolat'];
function finir() {
  oublier(); if (demo) return; const gagne = E.mode === 'competition' || E.mode === 'ligne' ? E.rang <= 2 : P.cause === 'bout', fins = { session: finSession, competition: finCompetition, sansfin: finSansFin, ligne: finLigne }; demo = true; vagueDemo(); vue.aller('titre'); surfeur.joie = gagne ? 1 : 0; page.classList.remove('souris'); son.sourd(0); son.musique('accueil'); $('f-ordre').hidden = true; $('b-autre').hidden = E.mode === 'competition' || E.mode === 'ligne'; $('f-bras').textContent = filme() ? 'Lève les deux bras pour continuer.' : ''; fins[E.mode](); ecran('fin');
}
const max = f => Math.max(0, ...E.vagues.map(f)), communs = () => [['Tube le plus long', max(v => v.tube) > .45 ? virgule(max(v => v.tube), 1) + ' s' : 'aucun'], ['Vitesse maximale', Math.round(max(v => v.vmax) * 3.6) + ' km/h'], ['Figures', E.vagues.reduce((a, v) => a + v.figures, 0)]];
function finSession() {
  const n = E.points, m = +(memo.lire(cle('session')) || 0), rec = n > m; if (rec) memo.ecrire(cle('session'), n); son.fanfare(rec); $('f-quand').textContent = `Session, ${E.niveau}, houle n° ${E.graine}`; $('f-titre').textContent = `${milliers(n)} points`; $('f-texte').textContent = rec ? m ? `Ton record était à ${milliers(m)}.` : 'Premier score enregistré.' : n ? `Ton record tient toujours : ${milliers(m)} points.` : 'Aucune figure cette fois : monte vers la crête, tourne, redescends.';
  stats([['Meilleure note', virgule(max(v => v.note))], ...communs(), ['Vagues menées au bout', `${E.vagues.filter(v => v.cause === 'bout').length} sur ${E.nb}`]]); $('b-suite').textContent = 'Repartir sur cette houle'; suite = () => partir();
}
function finSansFin() {
  const v = E.vagues[0], m = +(memo.lire(cle('sansfin')) || 0), rec = v.metres > m; if (rec) memo.ecrire(cle('sansfin'), v.metres); son.fanfare(rec); $('f-quand').textContent = `Vague sans fin, ${E.niveau}`; $('f-titre').textContent = `${milliers(v.metres)} mètres`; $('f-texte').textContent = (CHUTES[v.cause] || FINS[v.cause] || 'Chute') + '. ' + (rec ? m ? `Ton record était à ${milliers(m)} mètres.` : 'Première distance enregistrée.' : `Ton record tient toujours : ${milliers(m)} mètres.`); stats([['Points', milliers(v.points)], ...communs()]); $('b-suite').textContent = 'Reprendre la même vague'; suite = () => partir();
}
function finCompetition() {
  const n = E.rang, passe = n <= 2, der = E.tour === 2; son.corne(2); son.public(passe ? 1 : .4); classer($('f-ordre')); $('f-ordre').hidden = false; $('f-quand').textContent = `${TOURS[E.tour]}, ${E.niveau}`; stats([['Meilleure note', virgule(max(v => v.note))], ...communs()]);
  if (der) { $('f-titre').textContent = MEDAILLES[n - 1]; $('f-texte').textContent = n === 1 ? 'Tu gagnes la Coupe de Dret-sur-Mer.' : n === 4 ? 'Quatrième de la finale. Elle se mange, au moins.' : 'Tu montes sur le podium de Dret-sur-Mer.'; $('b-suite').textContent = 'Refaire la Coupe'; suite = () => { tourJ = 0; graine = 1 + Math.floor(Math.random() * 9999); partir(); }; if (passe) son.fanfare(true); }
  else if (passe) { $('f-titre').textContent = 'Qualifié'; $('f-texte').textContent = `Les deux premiers passent. Prochaine série : ${TOURS[E.tour + 1].toLowerCase()}, contre plus fort.`; $('b-suite').textContent = TOURS[E.tour + 1]; suite = () => { tourJ++; partir(); }; }
  else { $('f-titre').textContent = 'Éliminé'; const l = E.classement(), ecart = l[1].total - total(E.moi.notes); $('f-texte').textContent = `Il te manque ${virgule(ecart + .01)} pour passer.`; $('b-suite').textContent = 'Refaire cette série'; suite = () => { graine = 1 + Math.floor(Math.random() * 9999); partir(); }; }
}
function finLigne() { son.corne(2); $('f-quand').textContent = `Série en ligne, ${E.niveau}`; stats(communs()); $('b-suite').textContent = 'Retour au salon'; suite = salon; classerLigne(); }
/** Le tableau de la série en ligne ; il se complète tant que d'autres surfent encore. */
function classerLigne() { classer($('f-ordre')); $('f-ordre').hidden = false; const l = E.classement(), n = E.rang, reste = E.partants.filter(p => !p.parti && !p.moi && p.notes.filter(x => x >= 0).length < E.nb).map(p => p.nom); $('f-titre').textContent = reste.length ? 'Terminé' : n === 1 ? 'Premier' : `${n}e`; $('f-texte').textContent = reste.length ? `${enumerer(reste)} ${reste.length > 1 ? 'surfent' : 'surfe'} encore.` : n === 1 ? 'Tu gagnes la série.' : `${l[0].p.nom} gagne la série.`; }

// ------------------------------------------------------------------ entrées
const touches = {}, tact = { vu: false, id: null, x: 0, y: 0, dx: 0, dy: 0 }; let kp = 0, espace = 0, saute = 0;
function entrees(dt) {
  if (!P || demo || calme || ou() !== 'jeu') return;
  if (!filme()) {
    if (tact.id !== null) { cmd.penche = vers(cmd.penche, borne(tact.dx / 90, -1, 1), 12, dt); cmd.flex = vers(cmd.flex, tact.dy > 0 ? borne(.3 + tact.dy / 90 * .7) : .3, 16, dt); cmd.frein = tact.dy < -70 ? 1 : 0; cmd.saisie = 0; } else {
      const b = (touches.ArrowRight || touches.KeyD ? 1 : 0) - (touches.ArrowLeft || touches.KeyA || touches.KeyQ ? 1 : 0); kp = vers(kp, b, b && Math.sign(b) === Math.sign(kp || b) ? 5.5 : 10, dt); cmd.penche = kp; espace = touches.Space ? Math.min(1, espace + dt * 2.6) : 0; cmd.flex = Math.max(touches.ArrowUp || touches.KeyW || touches.KeyZ || touches.ShiftLeft || touches.ShiftRight ? .95 : .30, touches.Space ? .5 + espace * .45 : 0); cmd.frein = touches.ArrowDown || touches.KeyS ? 1 : 0; cmd.saisie = touches.KeyX || touches.KeyC ? 1 : 0; }
    if (saute) { cmd.saut = saute; saute = 0; } surfeur.bras[0] = 1.15; surfeur.bras[1] = 1.25; return;
  }
  const vu = performance.now() - dernierPoint < 600 && C.vu; cmd.penche = vu ? C.penche : cmd.penche * .95; cmd.flex = vu ? C.flex : .3; cmd.frein = vu ? C.frein : 0; cmd.saisie = vu ? C.saisie : 0; if (saute) { cmd.saut = saute; saute = 0; } if (vu) brasDe();
  const m = performance.now() - dernierPoint > 1500 ? (mode === 'telephone' ? 'Le téléphone n’envoie plus rien' : 'La caméra ne répond plus') : !C.vu ? 'Je ne te vois plus' : C.cadre === 'pres' ? 'Tu es trop près de la caméra' : C.cadre === 'tete' ? 'Ta tête sort de l’image' : ''; if (m !== vuAl) { vuAl = m; $('h-alerte').textContent = m; }
}
let vuAl = ''; const brasDe = () => { const a = surfeur.goofy ? 1 : 0; surfeur.bras[0] = C.bras[a]; surfeur.bras[1] = C.bras[1 - a]; };
function lirePoints(d) { points = d; dernierPoint = performance.now(); C.lire(d.wl, d.lm, d.asp, d.t); if (ou() === 'calibrage') { ech?.suivre(); if (C.vu) brasDe(); } }
function geste(e, d) {
  const s = ou();
  if (e === 'impulsion') { if (s === 'jeu' && !enPause) saute = Math.max(.15, d.force); else if (s === 'calibrage') { ech?.impulsion(); calme?.bondir(d.force); } }
  else if (e === 'bras') { if (s === 'calibrage' && ech?.passable && !ech.fini && ech.geste !== 'Bras') partir(); else if (s === 'pause') pause(false); else if (s === 'salon') { if (partie?.chef && partie.joueurs.length > 1 && partie.joueurs.every(j => j.etat === 'pret')) lancer(); } else if (s === 'fin' && performance.now() - tFin > 1500) $('b-suite').click(); }
}
let tFin = 0; new MutationObserver(() => { if (ou() === 'fin') tFin = performance.now(); }).observe(page, { attributes: true, attributeFilter: ['data-ecran'] });
addEventListener('keydown', e => {
  if (e.repeat) { if (touches[e.code]) e.preventDefault(); return; } const s = ou(); if (e.target.matches?.('input:not([type=radio])')) { if (e.code === 'Escape') e.target.blur(); return; } if (e.key.toLowerCase() === 'm') { muet(); return; } if (e.code === 'Escape') { if (s === 'jeu') pause(true); else if (s === 'pause') pause(false); else if (['regles', 'telephone', 'calibrage', 'fin'].includes(s) || (s === 'salon' && !partie)) retour(); return; }
  if (s !== 'jeu') return; if (passer && /Space|Enter/.test(e.code)) { e.preventDefault(); passer(); return; } if (filme()) return; tact.vu = false; touches[e.code] = true; if (/Arrow|Space|Key[WASDQZXC]/.test(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { if (e.code === 'Space' && touches.Space && ou() === 'jeu') saute = .25 + espace * .75; touches[e.code] = false; }); addEventListener('blur', () => { for (const k in touches) touches[k] = false; });
// au doigt : on se penche en glissant de côté, on s'accroupit en tirant vers le bas, on se lève en lâchant
const toile = $('scene'); toile.addEventListener('pointerdown', e => { if (ou() !== 'jeu' || filme()) return; if (passer) { passer(); return; } if (e.pointerType === 'mouse') return; tact.vu = true; Object.assign(tact, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); toile.setPointerCapture(e.pointerId); });
toile.addEventListener('pointermove', e => { if (e.pointerId === tact.id) { tact.dx = e.clientX - tact.x; tact.dy = e.clientY - tact.y; } }); for (const n of ['pointerup', 'pointercancel']) toile.addEventListener(n, e => { if (e.pointerId !== tact.id) return; if (n === 'pointerup' && cmd.flex > .55) saute = borne(.3 + cmd.flex * .6); tact.id = null; });
let souris = 0; addEventListener('pointermove', () => { page.classList.add('souris'); clearTimeout(souris); souris = setTimeout(() => page.classList.remove('souris'), 2200); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ou() === 'jeu' && E?.mode !== 'ligne') pause(true); if (son.c && !enPause) document.hidden ? son.c.suspend() : son.c.resume(); });
son.musique('accueil'); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (!enPause) son.demarrer(); }, { capture: true });

// ------------------------------------------------------------------ vignettes caméra
const pip = $('pip'), pipX = pip.getContext('2d'), cal = $('cal-vue'), calX = cal.getContext('2d'); let vT = 0;
function vues(t) { if (t - vT < 32 || !filme()) return; vT = t; const s = ou(), v = mode === 'pc' ? $('video') : null, vieux = performance.now() - dernierPoint > 700, o = { axe: '#ff6b3d' }; if (s === 'calibrage') { dessiner(calX, cal.width, cal.height, v, vieux ? null : points, o); $('cal-info').textContent = mode === 'pc' ? (cam?.ips ? `${Math.round(cam.ips)} lectures par seconde${cam.ips < 14 && ech?.n ? '. C’est peu : ferme les autres onglets, ou passe par le téléphone.' : ''}` : 'Démarrage de la lecture du corps') : 'Points reçus du téléphone'; } else if (s === 'jeu') dessiner(pipX, pip.width, pip.height, v, vieux ? null : points, o); }

// ------------------------------------------------------------------ parcours
async function veiller() { try { verrou = await navigator.wakeLock?.request('screen'); } catch { } }
function remettre() { saute = 0; kp = 0; espace = 0; tact.id = null; Object.assign(cmd, { penche: 0, flex: .3, frein: 0, saut: 0, saisie: 0 }); for (const k in touches) touches[k] = false; }
const garder = () => { for (const n of ['mode', 'niveau', 'pied', 'cote', 'heure']) memo.ecrire(n, choix(n)); };
/** Lance l'épreuve choisie. */
function partir() {
  if (occupe) return; ech = null; page.classList.toggle('filme', filme()); garder(); if (partie) { equipe = true; return salon(); } const m = choix('mode'), niveau = choix('niveau'); let partants = [], lycra = -1;
  if (m === 'competition') { if (!tourJ) rivaux = melange(RIVAUX); const lyc = melange([0, 1, 2, 3]), f = forceDe(niveau, tourJ), l = rivaux.slice(tourJ * 3, tourJ * 3 + 3); lycra = lyc[0]; partants = [{ nom: 'Toi', moi: true, lycra }, ...l.map(([nom], i) => ({ nom, lycra: lyc[i + 1], notes: notesDe(f + (i - 1) * .7, Math.floor(Math.random() * 99999)) }))]; }
  commencer(new Epreuve({ mode: m, niveau, cote: +choix('cote'), graine, tour: m === 'competition' ? tourJ : 0, partants }), lycra);
}
/** Une épreuve prête passe à l'écran. */
function commencer(epreuve, lycra) {
  oublier(); E = epreuve; demo = false; calme = null; enPause = false; remettre(); surfeur.corps.habiller(0, lycra); poser(E.suivante()); R.fx.vitesse.value = 0; vuAl = al = ''; $('h-alerte').textContent = ''; mot.classList.remove('va'); grand.classList.remove('va'); $('embruns').classList.remove('va'); hote?.dire('jeu'); veiller(); preparerTableau(); vue.aller('jeu'); son.sourd(0); son.c?.resume(); son.musique({ session: 'session', competition: 'competition', ligne: 'competition', sansfin: 'sansfin' }[E.mode]); ecran('jeu');
  const autres = E.partants.filter(p => !p.moi).map(p => p.nom), c = P.gl.cote > 0 ? 'droite' : 'gauche'; if (E.mode === 'session') lieu('Cinq vagues', `Houle n° ${E.graine}. La première part à ${c}.`); else if (E.mode === 'sansfin') lieu('Vague sans fin', `Elle part à ${c} et accélère jusqu’à ta chute.`); else { son.corne(1); son.public(.6); lieu(E.mode === 'ligne' ? 'Série en ligne' : TOURS[E.tour], `Contre ${enumerer(autres)}. Tes deux meilleures vagues sur trois comptent.`); }
}
async function accueil() { if (occupe) return; quitterPartie(); oublier(); enPause = false; son.c?.resume(); son.musique('accueil'); son.sourd(0); ech = null; cam?.fermer(); hote?.fermer(); hote = null; points = null; mode = 'clavier'; tourJ = 0; page.classList.remove('filme'); verrou?.release?.().catch(() => { }); verrou = null; $('embruns').classList.remove('va'); accueillir(); ecran('titre'); }
/** En ligne, personne ne peut arrêter les autres : le menu s'ouvre et la série continue. */
function pause(oui) { const l = E?.mode === 'ligne'; if (oui === (l ? ou() === 'pause' : enPause)) return; if (oui) { $('mesures').textContent = mesures(); $('p-titre').textContent = l ? 'La série continue' : 'Pause'; $('b-recommencer').textContent = l ? 'Abandonner la série' : E?.mode === 'sansfin' ? 'Recommencer la vague' : E?.mode === 'competition' ? 'Recommencer la série' : 'Recommencer la session'; $('p-accueil').textContent = l ? 'Quitter la partie' : 'Retour à l\'accueil'; } if (l) { if (oui) remettre(); ecran(oui ? 'pause' : E.finie && !passer ? 'fin' : 'jeu'); return; } enPause = oui; if (oui) { clearTimeout(suiteT); } else if (passer) suiteT = setTimeout(() => passer?.(), 1500); ecran(oui ? 'pause' : 'jeu'); t0 = performance.now(); if (son.c) oui ? son.c.suspend() : son.c.resume(); }
function erreur(titre, texte, encore) { $('e-titre').textContent = titre; $('e-texte').textContent = texte; $('e-encore').onclick = encore; $('e-accueil').textContent = partie ? 'Retour au salon' : 'Retour à l\'accueil'; ecran('erreur'); }
const CAUSES = { NotAllowedError: ['La caméra est bloquée', 'Le navigateur a refusé l’accès. Clique sur l’icône de caméra ou de cadenas dans la barre d’adresse, autorise la caméra, puis réessaie.'], NotFoundError: ['Aucune caméra trouvée', 'Branche une webcam, ou joue avec le téléphone comme caméra.'], NotReadableError: ['La caméra est déjà prise', 'Une autre application l’utilise (visioconférence, enregistrement). Ferme-la, puis réessaie.'] };
let cameras = [], iCam = -1;
async function jouerPC(id) {
  son.demarrer(); mode = 'pc'; tourJ = 0; C.reset(); calibrer(); $('cal-titre').textContent = 'Ouverture de la caméra'; $('cal-aide').textContent = 'Le navigateur te demande l’autorisation.';
  try { cam = cam || new Camera($('video'), lirePoints); cam.essais = params.get('lecture') ? [params.get('lecture').split('-')] : R.q.direct ? [['CPU', 'lite'], ['GPU', 'lite']] : null; await cam.ouvrir({ id: id || memo.lire('camera') || undefined }); if (mode !== 'pc') return cam.fermer(); cameras = await Camera.liste(); $('cal-camera').hidden = cameras.length < 2; const act = cam.flux.getVideoTracks()[0]?.getSettings?.().deviceId; iCam = cameras.findIndex(c => c.deviceId === act); $('cal-titre').textContent = 'Préparation de la lecture du corps'; $('cal-aide').textContent = 'Quelques secondes la première fois.'; await cam.demarrer(params.get('lecteur') || 'full'); if (mode === 'pc') ech?.afficher(); }
  catch (e) { console.error(e); cam?.fermer(); if (mode !== 'pc') return; const c = CAUSES[e.name] || (e.message === 'camera-absente' ? ['Caméra indisponible ici', 'Ce navigateur ne donne pas accès à la caméra. Il faut une adresse en https et un navigateur récent.'] : ['La lecture du corps n’a pas démarré', String(e.message || e)]); erreur(...c, () => jouerPC(id)); }
}
async function jouerTel() {
  son.demarrer(); mode = 'telephone'; tourJ = 0; C.reset(); ecran('telephone'); $('tel-etat').textContent = 'Ouverture de la liaison'; hote?.fermer();
  hote = new Hote(async (e, d) => {
    if (e === 'ouvert') { $('tel-code').textContent = d; const u = new URL('telephone.html', location.href); u.search = ''; u.searchParams.set('c', d); if (params.get('relais')) u.searchParams.set('relais', params.get('relais')); window.adresseTel = u.href; const { default: qr } = await import('../vendor/qrcode.mjs'), q = qr(0, 'M'); q.addData(u.href); q.make(); $('tel-qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); $('tel-etat').textContent = 'En attente du téléphone'; }
    else if (e === 'relie') { $('tel-etat').textContent = 'Téléphone relié'; son.valider(); if (ou() === 'telephone') { calibrer(); ech?.afficher(); } } else if (e === 'points') lirePoints(d);
    else if (e === 'perdu') { if (ou() === 'calibrage') ecran('telephone'); $('tel-etat').textContent = 'Téléphone déconnecté, il va réessayer'; } else if (e === 'erreur' && ou() === 'telephone') $('tel-etat').textContent = d + ' Vérifie la connexion, ou joue avec la caméra du PC.';
  }); hote.ouvrir();
}
/** L'échauffement : une vague molle, et les gestes un par un. */
function calibrer() { quitterSerie(); oublier(); equipe = false; partie?.dire('prepare', choix('pied') === 'droit'); son.musique('accueil'); demo = true; E = null; calme = new Calme(+choix('cote') || 1); poser(new Passage({ graine: 1, cote: calme.gl.cote })); surfeur.corps.habiller(0, -1); vue.aller('calibrage'); ecran('calibrage'); ech = new Echauffement(C, { pret: () => { if (ou() === 'calibrage') partir(); }, valider: () => { son.valider(); hote?.dire('bip'); }, lu: () => { } }); }

// ------------------------------------------------------------------ à plusieurs, en ligne
let fond = null;
/** L'écran d'entrée : son nom, puis créer ou rejoindre. */
function entrer(code = '') { son.demarrer(); $('sl-entree').hidden = false; $('sl-partie').hidden = true; $('sl-souci').textContent = ''; $('sl-nom').value ||= memo.lire('nom') || ''; if (code) $('sl-saisie').value = code; accorder(); occuper(false); ecran('salon'); ($('sl-nom').value ? $(code ? 'sl-joindre' : 'sl-creer') : $('sl-nom')).focus({ preventScroll: true }); }
const occuper = oui => { $('sl-creer').disabled = $('sl-joindre').disabled = oui; };
/** Les réglages du salon et ceux de l'accueil disent la même chose. */
function accorder() { for (const n of ['pied', 'niveau']) document.querySelector(`input[name=sl-${n}][value=${n === 'niveau' && partie ? partie.niveau : choix(n)}]`).checked = true; }
function ouvrirPartie(agir) {
  const nom = nomPropre($('sl-nom').value, ''); if (!nom) { $('sl-souci').textContent = 'Écris ton nom : les autres le verront au tableau des notes.'; $('sl-nom').focus(); return; } memo.ecrire('nom', nom); if (!window.Peer) { $('sl-souci').textContent = 'La page n’a pas chargé de quoi se relier. Recharge-la.'; return; }
  occuper(true); $('sl-souci').textContent = 'Liaison en cours'; equipe = false; depart = null; const p = partie = new Partie((q, d) => { if (partie === p) recu(q, d); }); fond?.(); fond = battre(50, () => { if (document.hidden && E?.mode === 'ligne' && !occupe) { entrees(.05); tour(.05, true); } }); agir(p, { nom, goofy: choix('pied') === 'droit', niveau: choix('niveau') });
}
const creer = () => ouvrirPartie((p, moi) => p.creer(moi)), joindre = () => { const c = codePropre($('sl-saisie').value); if (c.length !== 5) { $('sl-souci').textContent = 'Le code compte cinq caractères.'; $('sl-saisie').focus(); return; } ouvrirPartie((p, moi) => p.rejoindre(c, moi)); };
const enSerie = () => E?.mode === 'ligne' && E.n === partie?.course?.n;
function recu(q, d) {
  switch (q) {
    case 'ouvert': son.valider(); $('sl-code').textContent = partie.code; $('sl-lien').textContent = 'Copier le lien à envoyer'; salon(); break;
    case 'salon': if (ou() === 'salon') dessinerSalon(); break;
    case 'entre': son.valider(); break;
    case 'parti': if (ou() === 'jeu') alerte(`${d.nom} a quitté la partie`); break;
    case 'abandon': if (enSerie()) { const p = E.partants.find(k => k.place === d.place); if (p) { p.parti = true; p.direct = 0; if (ou() === 'jeu') alerte(`${p.nom} a quitté la série`); if (ou() === 'fin') classerLigne(); } } break;
    case 'course': courir(d); break;
    case 'depart': depart = { ...d, decalage: partie.decalage }; donnerDepart(); break;
    case 'note': if (enSerie()) { E.recevoir(d.place, d.i, d.note); if (ou() === 'jeu' && !('bilan' in page.dataset)) { const p = E.partants.find(k => k.place === d.place); if (p) alerte(`${p.nom} : ${virgule(d.note)} sur sa vague ${d.i + 1}`, 2600); } else if (ou() === 'jeu') classer($('bi-ordre')); if (ou() === 'fin') classerLigne(); } break;
    case 'direct': if (enSerie()) { const p = E.partants.find(k => k.place === d.place); if (p && !(p.notes[d.i] >= 0)) p.direct = d.pts; } break;
    case 'fini': { const { code, chef, dite } = partie; partie = null; heure = null; fond?.(); fond = null; if (dite) { oublier(); if (son.c?.state === 'suspended') son.c.resume(); erreur('La partie s’arrête', d, () => { cam?.fermer(); hote?.fermer(); hote = null; mode = 'clavier'; accueillir(); entrer(chef ? '' : code); }); } else { occuper(false); $('sl-souci').textContent = d; } break; }
  }
}
/** Le salon : qui est là, qui est prêt. */
function salon() { const p = partie; if (!p) return; quitterSerie(); oublier(); if (!demo || calme) accueillir(); son.sourd(0); son.musique('accueil'); p.dire(equipe ? 'pret' : 'prepare', choix('pied') === 'droit'); $('sl-entree').hidden = true; $('sl-partie').hidden = false; accorder(); dessinerSalon(); ecran('salon'); }
const ETATS = { prepare: 'choisit ses commandes', pret: 'attend le départ', course: 'dans l’eau', fin: 'a fini' };
function dessinerSalon() {
  const { joueurs, chef, place } = partie, autres = partie.autres, prets = autres.filter(j => j.etat === 'pret'), absents = autres.filter(j => j.etat !== 'pret').map(j => j.nom), createur = joueurs.find(j => !j.place);
  $('sl-liste').replaceChildren(...Array.from({ length: PLACES }, (_, i) => { const j = joueurs.find(q => q.place === i), li = el('li', '', j ? j.place === place ? 'moi' : '' : 'vide'), nom = el('span', j ? j.nom : 'Place libre'); if (j) { const c = el('i', '', 'lycra'); c.style.background = LYCRAS[i][1]; nom.prepend(c); } li.append(el('b', i + 1), nom, el('span', j ? (j.victoires ? `${j.victoires} victoire${j.victoires > 1 ? 's' : ''}, ` : '') + (ETATS[j.etat] || '') : '', 'e')); return li; }));
  $('sl-niveaux').hidden = !chef; $('sl-commandes').hidden = $('sl-clavier').hidden = equipe; $('sl-changer').hidden = !equipe; const b = $('sl-lancer'); b.hidden = !chef || !equipe; b.disabled = !prets.length;
  $('sl-etat').textContent = fr(!equipe ? 'Choisis comment tu joues.' : !chef ? `${partie.enCours ? 'Une série est en cours. La suivante' : 'La série'} partira quand ${createur?.nom || 'le créateur'} la lancera. Difficulté : ${partie.niveau}.` : !autres.length ? 'Personne d’autre pour l’instant. Envoie le code ou le lien.' : !prets.length ? `On attend ${enumerer(absents)}.` : absents.length ? `Si tu lances maintenant, ce sera sans ${enumerer(absents)}.` : filme() ? 'Tout le monde est là. Lève les deux bras pour lancer la série.' : 'Tout le monde est là.');
}
/** Le créateur compose la série : les joueurs prêts, puis les surfeurs du jeu dans les places vides. */
function lancer() { if (occupe || !partie?.chef) return; partie.lancer(prets => { const noms = melange(RIVAUX.map(r => r[0]).filter(n => !prets.some(j => j.nom.toLowerCase() === n.toLowerCase()))), f = forceDe(partie.niveau, 1); let i = 0; return { graine: 1 + Math.floor(Math.random() * 9999), partants: Array.from({ length: PLACES }, (_, place) => { const j = prets.find(q => q.place === place); return j ? { place, nom: j.nom } : { place, nom: noms[i++], notes: notesDe(f, Math.floor(Math.random() * 99999), VAGUES.ligne) }; }) }; }); }
/** La série annoncée s'installe ; elle ne part qu'une fois tout le monde en place. */
function courir(a) { if (occupe || !equipe) return partie.abandon(); heure = null; tDirect = dernierDirect = 0; commencer(new Epreuve({ mode: 'ligne', niveau: a.niveau, graine: a.graine, n: a.n, partants: a.partants.map(p => ({ ...p, lycra: p.place, moi: p.place === partie.place })) }), partie.place); partie.pret(a.n); donnerDepart(); }
function donnerDepart() { if (!depart || E?.mode !== 'ligne' || E.n !== depart.n || heure) return; const { h, decalage } = depart; heure = () => performance.now() / 1000 + decalage - h; }
/** Je laisse la série en cours. */
function quitterSerie() { if (E?.mode === 'ligne' && !E.finie && partie?.course?.n === E.n) partie.abandon(); heure = null; }
function quitterPartie() { quitterSerie(); partie?.fermer(); partie = null; equipe = false; depart = null; fond?.(); fond = null; }
/** Du choix des commandes au salon. */
function retourSalon() { ech = null; cam?.fermer(); hote?.fermer(); hote = null; points = null; mode = 'clavier'; equipe = false; page.classList.remove('filme'); salon(); }
const retour = () => !partie ? accueil() : ou() === 'fin' ? salon() : retourSalon();
addEventListener('pagehide', () => partie?.fermer());
$('sl-creer').onclick = creer; $('sl-joindre').onclick = joindre; $('sl-nom').onkeydown = $('sl-saisie').onkeydown = e => { if (e.key === 'Enter') $('sl-saisie').value ? joindre() : e.target.id === 'sl-nom' && creer(); }; $('sl-pc').onclick = () => jouerPC(); $('sl-tel').onclick = jouerTel; $('sl-clavier').onclick = () => { son.demarrer(); mode = 'clavier'; partir(); }; $('sl-lancer').onclick = lancer; $('sl-changer').onclick = retourSalon;
$('sl-lien').onclick = async () => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('partie', partie.code); if (params.get('relais')) u.searchParams.set('relais', params.get('relais')); try { await navigator.clipboard.writeText(u.href); $('sl-lien').textContent = 'Lien copié'; } catch { $('sl-lien').textContent = u.href; } };
for (const n of ['pied', 'niveau']) document.querySelectorAll(`input[name=sl-${n}]`).forEach(i => i.onchange = () => { document.querySelector(`input[name=${n}][value=${i.value}]`).checked = true; memo.ecrire(n, i.value); if (n === 'niveau') partie?.changerNiveau(i.value); });

// ------------------------------------------------------------------ boutons
const DITS = { session: () => { const m = +(memo.lire(cle('session')) || 0); return 'Cinq vagues pour faire des points.' + (m ? ` Ton record : ${milliers(m)}.` : ''); }, competition: () => 'Séries de quatre, tes deux meilleures vagues sur trois. Il faut finir dans les deux premiers pour aller en finale.', sansfin: () => { const m = +(memo.lire(cle('sansfin')) || 0); return 'Une seule vague, de plus en plus rapide, jusqu’à la chute.' + (m ? ` Ton record : ${milliers(m)} m.` : ''); } }, dires = () => { $('mode-dit').textContent = fr(DITS[choix('mode')]()); };
if (!SANS_CAMERA) { $('b-pc').onclick = () => jouerPC(); $('b-tel').onclick = jouerTel; $('b-ligne').onclick = () => entrer(); } $('b-clavier').onclick = () => { son.demarrer(); mode = 'clavier'; tourJ = 0; partir(); }; $('b-regles').onclick = () => ecran('regles'); $('b-suite').onclick = () => { son.valider(); suite(); }; $('b-autre').onclick = () => { graine = 1 + Math.floor(Math.random() * 9999); partir(); }; $('cal-passer').onclick = () => partir(); $('b-reprendre').onclick = () => pause(false); $('b-pause').onclick = () => pause(true); $('b-recommencer').onclick = () => { if (E?.mode === 'ligne') { salon(); return; } enPause = false; son.c?.resume(); partir(); };
$('cal-camera').onclick = () => { iCam = (iCam + 1) % cameras.length; memo.ecrire('camera', cameras[iCam].deviceId); jouerPC(cameras[iCam].deviceId); };
if (matchMedia('(pointer:coarse)').matches) { tact.vu = true; const b = $('b-clavier'), tel = $('b-tel'); b.textContent = 'Jouer au doigt'; if (tel) { b.className = 'grand second'; tel.after(b); tel.hidden = true; $('b-pc').textContent = 'Jouer avec la caméra'; } $('sl-clavier').textContent = 'Jouer au doigt'; $('sl-tel').hidden = true; $('sl-pc').textContent = 'Jouer avec la caméra'; } // sur un téléphone ou une tablette
const texteSon = () => { $('b-son').textContent = son.muet ? 'Remettre le son' : 'Couper le son'; $('b-musique').textContent = son.sansMusique ? 'Remettre la musique' : 'Couper la musique'; $('b-muet').classList.toggle('non', son.muet); $('b-muet').title = son.muet ? 'Remettre le son (M)' : 'Couper le son (M)'; $('b-muet').setAttribute('aria-pressed', son.muet); };
const muet = () => { son.couper(!son.muet); texteSon(); }; $('b-son').onclick = $('b-muet').onclick = muet; $('b-musique').onclick = () => { son.couperMusique(!son.sansMusique); memo.ecrire('musique', son.sansMusique ? 'non' : 'oui'); texteSon(); }; if (memo.lire('musique') === 'non') son.couperMusique(true); texteSon();
$('b-plein').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); };
document.querySelectorAll('[data-retour]').forEach(b => b.onclick = retour); document.querySelectorAll('[data-accueil]').forEach(b => b.onclick = () => partie && ou() === 'erreur' ? retourSalon() : accueil()); for (const n of ['mode', 'niveau', 'pied', 'cote', 'heure']) { const v = params.get(n) || memo.lire(n), r = v && document.querySelector(`input[name=${n}][value="${CSS.escape(v)}"]`); if (r) r.checked = true; } for (const n of ['mode', 'niveau']) document.querySelectorAll(`input[name=${n}]`).forEach(i => i.addEventListener('change', dires)); dires(); document.querySelectorAll('input[name=heure]').forEach(i => i.addEventListener('change', () => { if (P) R.ambiance(choix('heure'), P.gl.cote); }));
let rT = 0; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => R?.taille(innerWidth, innerHeight), 120); });
window.jeu = { NIVEAUX, Pilote, get E() { return E; }, get P() { return P; }, get R() { return R; }, get vue() { return vue; }, get C() { return C; }, get cam() { return cam; }, get ech() { return ech; }, get calme() { return calme; }, get son() { return son; }, get surfeur() { return surfeur; }, get reglage() { return reglage; }, get mode() { return mode; }, get demo() { return demo; }, get partie() { return partie; }, cmd, tour, image, entrees, tableau, lirePoints, evenement, partir, accueil, touches, calibrer, get passer() { return passer; }, set mode(v) { mode = v; }, set occupe(v) { occupe = v; }, set tour0(v) { tourJ = v; } };
charger();

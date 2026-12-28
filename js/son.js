// Musique, ressac, mouettes, public, chocs : des enregistrements CC0 (sons/SOURCES.md). Le grondement de la vague, le rail, les bips et la corne sont calculés ici.
// Si un fichier manque, le jeu continue sans lui.
const DOSSIER = new URL('../sons/', import.meta.url), VARIANTES = { chute: 0, corps: 3, clameur: 2, oh: 2, ovation: 0, mouette: 4 }, BOUCLES = { accueil: 112.13224, session: 176.83329, competition: 67.5, sansfin: 123.42857, mer: 27, vent: 27, foule: 24 };
const G = { maitre: .95, musique: .40 }, rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export class Son {
  constructor() { this.muet = false; this.sansMusique = false; this.t = {}; this.piste = null; this.voulue = null; this.dernier = {}; this.nappes = {}; this.estSourd = 0; }
  /** À appeler depuis un geste : le navigateur l'exige. */
  demarrer() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } // iPhone, iPad : le son sort même avec le bouton silence
    const c = this.c = new C(), gain = v => { const g = c.createGain(); g.gain.value = v; return g; }; this.g = gain(this.muet ? 0 : G.maitre); const k = c.createDynamicsCompressor(); k.threshold.value = -9; k.knee.value = 6; k.ratio.value = 10; k.attack.value = .002; k.release.value = .16; this.g.connect(k).connect(c.destination);
    const n = c.sampleRate * 3, b = this.bruit = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const L = c.sampleRate * 1.6, ir = c.createBuffer(2, L, c.sampleRate); for (let h = 0; h < 2; h++) { const x = ir.getChannelData(h); for (let i = 0; i < L; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2) * (i < 900 ? i / 900 : 1); } this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = gain(.14); this.rev.connect(this.revG).connect(this.g);
    this.mus = gain(this.sansMusique ? 0 : G.musique); this.filtre = c.createBiquadFilter(); this.filtre.type = 'lowpass'; this.filtre.frequency.value = 19000; this.filtre.connect(this.mus).connect(this.g); this.amb = gain(1); this.eau = c.createBiquadFilter(); this.eau.type = 'lowpass'; this.eau.frequency.value = 19000; this.amb.connect(this.eau).connect(this.g);
    // la vague gronde, résonne quand on est dessous ; la planche file, le rail coupe l'eau
    const voie = (type, f, q) => { const s = c.createBufferSource(), e = c.createBiquadFilter(), g = gain(0); s.buffer = b; s.loop = true; e.type = type; e.frequency.value = f; e.Q.value = q; s.connect(e).connect(g).connect(this.amb); s.start(0, Math.random() * 2); return { e, g }; }; this.gronde = voie('lowpass', 160, .8); this.fracas = voie('bandpass', 900, .5); this.creux = voie('bandpass', 310, 3.2); this.glisse = voie('bandpass', 1400, .5); this.rail = voie('bandpass', 2900, .8); this.air = voie('bandpass', 620, .6); this.charger();
  }
  async lire(nom) { const r = await fetch(new URL(nom + '.mp3', DOSSIER)); if (!r.ok) throw new Error(nom + ' ' + r.status); return this.c.decodeAudioData(await r.arrayBuffer()); }
  async charger() {
    if (this.voulue) this.musique(this.voulue, true);
    await Promise.all(Object.entries(VARIANTES).flatMap(([n, v]) => (v ? Array.from({ length: v }, (_, i) => n + (i + 1)) : [n]).map(async nom => { try { const b = await this.lire(nom), x = b.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < .012) i++; (this.t[n] ||= []).push({ b, d: Math.max(0, i / b.sampleRate - .002) }); } catch (e) { console.warn('Son absent :', e.message); } })));
    for (const n of ['mer', 'vent', 'foule']) try { const b = await this.lire(n), g = this.c.createGain(), s = this.boucler(b, n, g); g.gain.value = 0; g.connect(this.amb); s.start(0, rnd(.2, 10)); this.nappes[n] = g; } catch (e) { console.warn('Ambiance absente :', e.message); }
  }
  boucler(b, nom, vers) { const s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .125; s.loopEnd = .125 + BOUCLES[nom]; s.connect(vers); return s; }
  jouer(nom, vol = 1, vit = 1, rev = 0, quand = 0, pan = 0) {
    if (!this.ok()) return true; const l = this.t[nom]; if (!l?.length) return false; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === this.dernier[nom]) i = (i + 1) % l.length; this.dernier[nom] = i;
    const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = l[i].b; s.playbackRate.value = vit; g.gain.value = vol; s.connect(g); let o = g; if (pan && c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = clamp(pan, -.8, .8); g.connect(o); } o.connect(this.g); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rev); } s.start(quand || c.currentTime, l[i].d); return true;
  }
  /** Passe à une musique en fondu : 'accueil', 'session', 'competition', 'sansfin'. */
  async musique(nom, force) {
    if (this.voulue === nom && !force) return; this.voulue = nom; if (!this.c) return; if (this.piste?.n === nom && !force) { this.enCours = null; return; } if (this.enCours === nom) return; this.enCours = nom;
    try {
      const b = (this.mem ||= {})[nom] ||= await this.lire(nom); if (this.enCours !== nom) return; const c = this.c, t = c.currentTime, g = c.createGain(), s = this.boucler(b, nom, g), a = this.piste, vif = nom !== 'accueil'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (vif ? .35 : 1.8)); g.connect(this.filtre); s.start(t, .13); this.piste = { n: nom, s, g };
      if (a) { a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, vif ? .3 : .9); a.s.stop(t + (vif ? 2 : 5)); }
    } catch (e) { console.warn('Musique absente :', e.message); } if (this.enCours === nom) this.enCours = null;
  }
  /** La musique passe derrière un voile : sous l'eau, dans le tube, avant le take-off. oui : 0, rien ; 1, sous l'eau ; .5, dans le tube. */
  sourd(oui) { oui = +oui; if (this.estSourd === oui) return; this.estSourd = oui; if (!this.c) return; const t = this.c.currentTime; this.filtre.frequency.setTargetAtTime(oui > .9 ? 420 : oui ? 1500 : 19000, t, .12); this.eau.frequency.setTargetAtTime(oui > .9 ? 380 : 19000, t, .08); }
  couper(oui) { this.muet = oui; if (this.g) this.g.gain.setTargetAtTime(oui ? 0 : G.maitre, this.c.currentTime, .02); }
  couperMusique(oui) { this.sansMusique = oui; if (this.mus) this.mus.gain.setTargetAtTime(oui ? 0 : G.musique, this.c.currentTime, .05); }
  /** s : la glisse ou null ; foule : présence du public, 0 à 1 ; marche : faux en pause. */
  ambiance(s, foule = 0, marche = true) {
    if (!this.c) return; const t = this.c.currentTime; if (t - (this.ambT || 0) < .05) return; this.ambT = t; const va = marche ? 1 : 0, eau = s && !s.air && !s.chute && s.couche < .5 ? va : 0, v = s ? s.rl : 0, k = clamp((v - 2) / 10), pres = s ? clamp(1 - (s.sigma + .5) / 6) : 0, tu = s ? s.couvert : 0, ga = s ? s.vague.amorce : 0, cr = s ? clamp(Math.abs(s.w) * k * .32 + s.derape * .5 + s.frein * k) : 0, p = (q, x, r = .07) => q.setTargetAtTime(x, t, r);
    const casse = va * ga * (s && ga >= 1 ? .35 + .65 * pres : .3 * ga); p(this.gronde.g.gain, casse * (.50 + .30 * tu), .15); p(this.gronde.e.frequency, 110 + 120 * pres + 90 * tu, .15); p(this.fracas.g.gain, casse * (s && ga >= 1 ? .13 + .10 * pres : 0) * (1 - .4 * tu), .15); p(this.creux.g.gain, va * tu * .55, .12); p(this.creux.e.frequency, 270 + 26 * Math.sin(t * 2.1) + v * 7, .12); p(this.glisse.g.gain, eau * (.015 + .11 * k)); p(this.glisse.e.frequency, 900 + 1500 * k); p(this.rail.g.gain, eau * cr * .30); p(this.rail.e.frequency, 2000 + 1700 * k); p(this.air.g.gain, va * k * k * .10 + (s?.air ? .12 * va : 0)); p(this.air.e.frequency, 420 + 700 * k);
    if (this.nappes.mer) p(this.nappes.mer.gain, va * (s ? .42 : .55), .4); if (this.nappes.vent) p(this.nappes.vent.gain, va * .22, .3); if (this.nappes.foule) p(this.nappes.foule.gain, va * foule * .40, .4);
    if (va && t > (this.tGoel ??= t + 4)) { this.tGoel = t + rnd(7, 22); if (tu < .3 && !(s?.chute)) this.jouer('mouette', rnd(.06, .16), rnd(.92, 1.08), .25, 0, rnd(-.8, .8)); }
  }
  souffler(t, d, f0, f1, vol, type = 'bandpass', q = 1, rev = 0) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.bruit; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 1.5, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b).connect(g).connect(this.g); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rev); } s.start(t, Math.random() * 2); s.stop(t + d + .05); }
  ton(t, d, f0, f1, vol, type = 'sine', rev = 0) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d * .7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(this.g); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rev); } o.start(t); o.stop(t + d + .05); }
  ok() { return this.c && !this.muet && this.c.state === 'running'; } get T() { return this.c.currentTime; }
  lever(bon) { if (!this.ok()) return; const t = this.T; this.souffler(t, .5, 500, 1900, .22, 'bandpass', .7, .2); this.ton(t, .2, 120, 60, .25); if (bon > .75) this.souffler(t + .12, .5, 1200, 3000, .12, 'bandpass', 1.2, .3); }
  envol(fort) { if (this.ok()) this.souffler(this.T, .42, 500, 2400, .12 + .14 * fort, 'bandpass', .9, .3); }
  pose(k) { if (!this.ok()) return; const t = this.T; this.souffler(t, .30 + k * .3, 1300, 190, .26 + .45 * k, 'lowpass', .6, .15); this.ton(t, .18, 105, 44, .22 + .4 * k); if (k > .45) this.jouer('corps', .3 * k, .72); }
  levre(k) { if (!this.ok()) return; const t = this.T; this.souffler(t, .34, 2600, 500, .20 + .22 * k, 'bandpass', .6, .25); this.ton(t, .14, 130, 60, .18 + .2 * k); }
  tombe() { if (!this.ok()) return; const t = this.T; this.jouer('chute', .8, .8, .2); this.souffler(t, 1.1, 1500, 130, .55, 'lowpass', .5, .25); this.ton(t, .3, 90, 34, .4); for (let i = 0; i < 14; i++) { const f = rnd(260, 720); this.ton(t + .35 + i * rnd(.07, .13), rnd(.05, .10), f, f * rnd(1.3, 2.0), .035, 'sine', .3); } } // les bulles
  entree() { if (this.ok()) this.souffler(this.T, .7, 1700, 240, .22, 'bandpass', 1.3, .4); }
  sortie(k) { if (!this.ok()) return; const t = this.T; this.souffler(t, .9, 380, 3200, .22 + .22 * k, 'bandpass', .6, .4); }
  points(n, gros) { if (!this.ok()) return; const t = this.T, b = 440 * 2 ** (Math.min(n, 9) * 2 / 12); this.ton(t, .14, b, b, .10, 'triangle', .35); this.ton(t + .07, .22, b * 1.5, b * 1.5, .10, 'triangle', .45); if (gros) this.ton(t + .14, .4, b * 2, b * 2, .11, 'triangle', .6); }
  valider() { if (this.ok()) { const t = this.T; this.ton(t, .12, 440, 440, .15, 'triangle', .3); this.ton(t + .09, .22, 660, 660, .15, 'triangle', .4); } }
  bip(n) { if (!this.ok()) return; const t = this.T; if (n < 4) this.ton(t, .13, 520, 520, .13, 'triangle', .2); else { this.ton(t, .4, 880, 880, .17, 'triangle', .3); this.ton(t, .4, 1320, 1320, .06, 'triangle', .3); } }
  /** La corne qui ouvre et ferme une série. */
  corne(n = 1) { if (!this.ok()) return; for (let i = 0; i < n; i++) { const t = this.T + i * .62; for (const [f, v] of [[233, .11], [294, .09], [349, .07]]) this.ton(t, .75, f, f * .995, v, 'sawtooth', .5); } }
  note() { if (this.ok()) { const t = this.T; this.ton(t, .3, 784, 784, .12, 'triangle', .4); this.ton(t + .08, .4, 1175, 1175, .10, 'triangle', .5); } }
  public(k) { if (!this.ok()) return; k >= 1 ? this.jouer('ovation', .75) : this.jouer('clameur', .7 * k); }
  oh() { if (this.ok()) this.jouer('oh', .5); }
  fanfare(g) { if (!this.ok()) return; const t = this.T + .1, N = g ? [523, 659, 784, 1047, 784, 1047] : [523, 494, 440, 392]; N.forEach((f, i) => { this.ton(t + i * .17, i === N.length - 1 ? 1.1 : .22, f, f, .13, 'sawtooth', .6); this.ton(t + i * .17, i === N.length - 1 ? 1.1 : .22, f / 2, f / 2, .12, 'triangle', .5); }); }
}

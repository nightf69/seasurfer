// L'eau qui vole : lèvre qui s'écrase, embruns de la crête, gerbes du rail. Et le sillage, que la vague emporte.
import * as THREE from 'three';
import { V, borne, mel, doux, hasard } from './outils.js';
import { AMB, GLSL_CIEL, FIN } from './rendu.js';
import { textureEcume } from './eau.js';

/** Quatre dessins : deux bouffées de brume, deux volées de gouttes. Relief en rouge et vert, épaisseur en alpha. */
function dessins() {
  const n = 128, W = n * 4, d = new Uint8Array(W * n * 4), r = hasard(8); for (let q = 0; q < 4; q++) { const gouttes = q > 1, B = Array.from({ length: gouttes ? 95 : 26 }, () => { const a = r() * 6.28, l = r() ** (gouttes ? .8 : .7) * (gouttes ? .88 : .56); return [Math.cos(a) * l, Math.sin(a) * l, gouttes ? .018 + r() ** 3 * .085 : .16 + r() * .26]; }); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, y = j / (n - 1) * 2 - 1; let e = 0, gx = 0, gy = 0; for (const [a, b, R] of B) { const X = (x - a) / R, Y = (y - b) / R, k = 1 - X * X - Y * Y; if (k > 0) { e += gouttes ? k * 1.6 : k * k * .55; gx += X * k; gy += Y * k; } } const o = (j * W + q * n + i) * 4, bord = borne((1 - Math.hypot(x, y)) * 4), l = Math.hypot(gx, gy, .9); d[o] = 127.5 + 127 * gx / l; d[o + 1] = 127.5 + 127 * gy / l; d[o + 2] = 255; d[o + 3] = 255 * bord * (1 - Math.exp(-e * 1.25)); } }
  const t = new THREE.DataTexture(d, W, n, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const U = 'uniform vec3 uZen, uMil, uHor, uHalo, uSol, uSolC, uCielC; uniform float uBrume;', R = Math.random;
export class Ecume {
  constructor(Re) {
    this.R = Re; const n = this.n = Re.q.gouttes, b = new THREE.InstancedBufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); b.setIndex([0, 1, 2, 0, 2, 3]); this.aP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.aQ = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); b.setAttribute('iP', this.aP); b.setAttribute('iQ', this.aQ);
    this.S = new Float32Array(n * 11); /* x y z vx vy vz âge vie taille alpha poids */ this.X = new Float32Array(n * 2); this.k = 0; this.reste = {}; for (let i = 0; i < n; i++) { this.S[i * 11 + 6] = 9; this.S[i * 11 + 7] = 1; } this.cote = 1; this.ombre = { value: 1 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...AMB, tB: { value: dessins() } },
      vertexShader: 'attribute vec4 iP, iQ; varying vec2 u, c; varying float a, D, g; varying vec3 vBr; void main() { vec4 v = viewMatrix * vec4( iP.xyz, 1. ); float co = cos( iQ.x ), si = sin( iQ.x ); vec2 q = position.xy; vec2 r = vec2( q.x * co - q.y * si, q.x * si + q.y * co ); u = vec2( ( floor( iQ.y ) + q.x * .492 + .5 ) / 4., q.y * .5 + .5 ); c = vec2( co, si ); D = -v.z; v.xy += r * iP.w; v.z += min( iP.w * 1.4, D * .32 ); a = iQ.z * smoothstep( .25, 1.3, D ) * ( 1. - smoothstep( .13, .34, iP.w / max( D, .1 ) ) ); g = iQ.w; vBr = transpose( mat3( viewMatrix ) ) * v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: `${U} uniform sampler2D tB; varying vec2 u, c; varying float a, D, g; varying vec3 vBr; ${GLSL_CIEL} void main() { vec4 t = texture2D( tB, u ); float al = t.a * a; if ( al < .004 ) discard; vec2 n = t.xy * 2. - 1.; n = vec2( n.x * c.x - n.y * c.y, n.x * c.y + n.y * c.x ); vec3 N = normalize( vec3( n, sqrt( max( 0., 1. - dot( n, n ) ) ) ) ), s = normalize( ( viewMatrix * vec4( uSol, 0. ) ).xyz ); vec3 vue = normalize( vBr ); float dv = max( dot( vue, uSol ), 0. );
        float l = clamp( dot( N, s ) * .5 + .5, 0., 1. ); vec3 col = uCielC * .66 + uSolC * ( .22 + l * 1.05 ) * g + uSolC * pow( dv, 5. ) * 1.9 * ( 1. - t.a * .6 ) * g; float f = 1. - exp( -pow( length( vBr ) * uBrume, 1.25 ) ); col = mix( col * .92, cielBase( vec3( vue.x, abs( vue.y ) * .3, vue.z ) ), f ); gl_FragColor = vec4( col, al ); ${FIN} }` });
    this.m = new THREE.Mesh(b, m); this.m.frustumCulled = false; this.m.renderOrder = 8; Re.scene.add(this.m);
  }
  /** Une bouffée, dans le repère de la vague : u, v, y, puis vitesses. sorte 0 brume, 1 gouttes ; poids : chute, 1 comme une goutte. */
  lance(u, v, y, vu, vv, vy, vie, taille, alpha, sorte = 0, poids = .5) { const i = this.k = (this.k + 1) % this.n, S = this.S, o = i * 11; S[o] = -this.cote * v; S[o + 1] = y; S[o + 2] = -u; S[o + 3] = -this.cote * vv; S[o + 4] = vy; S[o + 5] = -vu; S[o + 6] = 0; S[o + 7] = vie; S[o + 8] = taille; S[o + 9] = alpha; S[o + 10] = poids; this.X[i * 2] = R() * 6.28; this.X[i * 2 + 1] = sorte * 2 + Math.floor(R() * 2); }
  combien(cle, debit, dt) { const x = (this.reste[cle] || 0) + debit * dt * this.n / 1900, n = Math.min(60, Math.floor(x)); this.reste[cle] = x - Math.floor(x); return n; }
  /** Ce que la vague projette toute seule. */
  vague(W, dt) {
    if (W.amorce < .9) return; const l = this._l ||= {}, H = W.H0; // le vent de terre arrache la crête
    for (let i = this.combien('crete', 46, dt); i--;) { const u = W.uB + mel(-2.4, 2.6, R() ** .8) * H; W.ligne(u, l); const c = l.H; this.lance(u, W.lire(l, 60, 0) * c - .1, W.lire(l, 60, 1) * c + .05, .5 - R(), -2.5 - R() * 4.5, .9 + R() * 2.0, .7 + R() * 1.0, .10 + R() * .18, .10 + R() * .16, R() < .45 ? 1 : 0, .30); }
    // le bord de la lèvre qui tombe
    for (let i = this.combien('levre', 120, dt); i--;) { const s = -.15 - R() * 2.1, u = W.uB + s * H; W.ligne(u, l); const J = W.jet(u), c = l.H, v = W.lire(l, 50, 0) * c, y = W.lire(l, 50, 1) * c, t = -s; if (y < .15) continue; this.lance(u, v + R() * .15, y + (R() - .3) * .2, 1 - R() * 2, .6 + R() * 1.6 * J, -t * 1.6 + R() * .8, .30 + R() * .45, .06 + R() * .12, .30 + R() * .35, R() < .7 ? 1 : 0, .8); }
    // l'impact : un mur de gouttes qui rebondit
    for (let i = this.combien('impact', 260, dt); i--;) { const s = -1.75 - R() ** 1.4 * 3.4, u = W.uB + s * H; W.ligne(u, l); const J = W.jet(u), c = l.H, k = mel(.45, 1, J) * mel(1, .35, borne((-s - 1.75) / 3.4)); const v = W.lire(l, 50, 0) * c + (R() - .3) * .5; this.lance(u, v, .05 + R() * .3, 1.5 - R() * 2, -.4 + R() * 2.8, (1.6 + R() * 4.6) * k, .55 + R() * .75, .14 + R() * .26, .26 + R() * .34, R() < .55 ? 1 : 0, .72); }
    // la mousse qui roule derrière
    for (let i = this.combien('mousse', 150, dt); i--;) { const s = -2.2 - R() * 8, u = W.uB + s * H; W.ligne(u, l); const J = W.jet(u), c = l.H; if (l.s > -mel(1.25, 4.6, J)) continue; const j = 17 + Math.floor(R() * 24), v = W.lire(l, j, 0) * c, y = W.lire(l, j, 1) * c, k = mel(1, .4, borne((-s - 2) / 8)); this.lance(u, v + .1, y + .1, 1 - R() * 2, .3 + R() * 1.6, (.6 + R() * 2.4) * k, .5 + R() * .6, .14 + R() * .24, .22 + R() * .26, R() < .5 ? 1 : 0, .7); }
  }
  /** Gerbe du rail et de la queue. s : la glisse. */
  gerbe(s, dt) {
    if (s.air || s.chute || s.couche > .5) return; const cs = Math.cos(s.psi), sn = Math.sin(s.psi), tour = borne(Math.abs(s.w) / 3.2) * borne(s.rl / 9), sens = -Math.sign(s.w || 1), haut = doux(.55, .95, s.e), nb = this.combien('rail', 26 + s.rl * 5 + tour * tour * 520 * (1 + haut * .5) + s.frein * s.rl * 34 + s.derape * 120, dt);
    for (let i = 0; i < nb; i++) { const l = -.1 - R() * .55, tr = sens * (.12 + R() * .16) * Math.min(1, tour * 3), du = cs * l - sn * tr, da = sn * l + cs * tr, f = tour * s.rl * (.22 + R() * .52), a = s.rl * (.10 + R() * .30) * (1 - tour * .3), h = .5 + R() * 1.0 + tour * (1.2 + R() * 3.4), fu = cs * a - sn * sens * f, fa = sn * a + cs * sens * f; // d : le long de la vague ; a : vers le haut de la face
      this.lance(s.u + du, s.vv0 + da * s.av1 + s.nv * .05, s.y0 + da * s.ay1 + .05, fu + (R() - .5), fa * s.av1 + s.nv * h * .5 - 1.2, fa * s.ay1 + h * .75, .40 + R() * (.35 + tour * .75), .05 + R() * .09 + tour * .10, .24 + R() * .30 + tour * .14, R() < .62 ? 1 : 0, .85); }
  }
  /** Éclatement : chute, réception, lèvre frappée. p : point du monde. */
  eclat(p, n, f, k = 1, vu = 0) { n = Math.round(n * this.n / 1900); const u = -p.z, v = -this.cote * p.x; for (let i = 0; i < n; i++) { const a = R() * 6.28, l = R() ** .5; this.lance(u + Math.cos(a) * l * .4, v + Math.sin(a) * l * .4, p.y + R() * .15, Math.cos(a) * f * l * .8 + vu, Math.sin(a) * f * l * .8, f * (.35 + R() * .8), .5 + R() * .9, .09 + R() * .20, (.35 + R() * .4) * k, R() < .6 ? 1 : 0, .8); } }
  /** Le souffle : le tube recrache sa brume derrière le surfeur. */
  souffle(s) { const n = Math.round(110 * this.n / 1900); for (let i = 0; i < n; i++) this.lance(s.u - 1.5 - R() * 5, s.vv0 + (R() - .2) * 1.4, .5 + R() * 1.6, 9 + R() * 8, 1.0 - R() * 1.6, R() * 1.2 - .2, .6 + R() * .8, .22 + R() * .35, .20 + R() * .22, R() < .35 ? 1 : 0, .15); }
  maj(dt) {
    const S = this.S, P = this.aP.array, Q = this.aQ.array; let n = 0; for (let i = 0; i < this.n; i++) { const o = i * 11; if ((S[o + 6] += dt) > S[o + 7]) continue; const k = S[o + 6] / S[o + 7], w = S[o + 10], f = Math.exp(-dt * mel(2.0, .5, w)); S[o + 3] *= f; S[o + 5] *= f; S[o + 4] = S[o + 4] * f - 9.8 * w * dt; S[o] += S[o + 3] * dt; S[o + 1] += S[o + 4] * dt; S[o + 2] += S[o + 5] * dt; const q = n * 4; P[q] = S[o]; P[q + 1] = S[o + 1]; P[q + 2] = S[o + 2]; P[q + 3] = S[o + 8] * (1 + k * mel(4.4, 2.4, w)); Q[q] = this.X[i * 2] + k * .6; Q[q + 1] = this.X[i * 2 + 1]; Q[q + 2] = S[o + 9] * (1 - k) * Math.min(1, k * 14 + .3); Q[q + 3] = this.ombre.value; n++; }
    for (const a of [this.aP, this.aQ]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.m.geometry.instanceCount = n; this.m.visible = n > 0;
  }
  vider() { for (let i = 0; i < this.n; i++) this.S[i * 11 + 6] = 99; }
}

/** Sillage : un ruban d'écume attaché à l'eau. L'eau remonte la face, et lui avec elle. */
export class Sillage {
  constructor(Re, n = 84) {
    this.n = n; this.L = []; const g = this.geo = new THREE.BufferGeometry(); this.P = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage); this.C = new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.P); g.setAttribute('aC', this.C); const id = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(id); this.uO = { value: 1 };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -20, uniforms: { ...AMB, tE: { value: textureEcume() }, uO: this.uO }, vertexShader: 'attribute vec3 aC; varying vec3 c; varying vec3 p; void main() { c = aC; p = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }',
      fragmentShader: `uniform sampler2D tE; uniform vec3 uSolC, uCielC; uniform vec2 uLum; uniform float uO; varying vec3 c, p; void main() { float b = abs( c.x ); vec4 e = texture2D( tE, vec2( c.x * .16, c.z * .21 ) ), f = texture2D( tE, vec2( c.x * .30 + .3, c.z * .62 ) ); float cv = .80 * c.y * ( smoothstep( 1., .50, b ) * .62 + smoothstep( .20, .0, abs( b - .74 ) ) * .30 ), t = e.r * .55 + f.r * .30 + f.b * .22, a = smoothstep( 1.02 - cv, 1.28 - cv, t + cv * .2 ) * smoothstep( 0., .1, cv ); if ( a < .01 ) discard; a *= .55 + .45 * c.y; gl_FragColor = vec4( vec3( .9, .95, .96 ) * ( uCielC * uLum.y * 1.7 + uSolC * uLum.x * .55 * uO ) * ( .6 + .5 * f.b ), a * .92 ); ${FIN} }` })); this.m.frustumCulled = false; this.m.renderOrder = 3; Re.scene.add(this.m);
  }
  vider() { this.L.length = 0; this.geo.setDrawRange(0, 0); }
  suivre(s, W, cote, dt) {
    const L = this.L; this._t = (this._t || 0) + dt; if (!s.air && !s.chute && s.couche < .5) { if (this._t > .045) { this._t = 0; L.unshift({ u: s.u - Math.cos(s.psi) * .5, lab: W.etiquette(s.u, s.e - Math.sin(s.psi) * .5 / s.la), a: 0, f: borne(.62 + Math.abs(s.w) * .10 + s.derape * .3), d: this.d0 = (this.d0 || 0) + s.rl * .045, l: .16 + Math.abs(s.w) * .05 + s.derape * .1, c: !this.coupe }); this.coupe = false; if (L.length > this.n) L.length = this.n; } } else this.coupe = true;
    const P = this.P.array, C = this.C.array, o = this._o ||= [0, 0, 0, 0]; let k = 0, px, py, pz; const X = []; for (const q of L) { q.a += dt; X.push(W.porter(q.u, q.lab, o) ? [-cote * (o[0] + o[2] * .03), o[1] + o[3] * .03, -q.u, -cote * o[2], o[3]] : null); }
    for (let i = 0; i < L.length; i++) { const q = L[i], A = X[i], B = X[i + 1] || A, Z = X[i - 1] || A; if (!A) { k = i; break; } px = Z[0] - B[0]; py = Z[1] - B[1]; pz = Z[2] - B[2]; let tx = py * 0 - pz * A[4], ty = pz * A[3] - px * 0, tz = px * A[4] - py * A[3]; const d = Math.hypot(tx, ty, tz) || 1, w = q.l + Math.min(.75, q.a * .34), f = q.f * Math.exp(-q.a * .62) * (q.c && i < L.length - 1 ? 1 : 0) * borne(q.a * 9); tx *= w / d; ty *= w / d; tz *= w / d; const j = i * 6; P[j] = A[0] - tx; P[j + 1] = A[1] - ty; P[j + 2] = A[2] - tz; P[j + 3] = A[0] + tx; P[j + 4] = A[1] + ty; P[j + 5] = A[2] + tz; C[j] = -1; C[j + 1] = f; C[j + 2] = q.d; C[j + 3] = 1; C[j + 4] = f; C[j + 5] = q.d; k = i + 1; }
    this.P.needsUpdate = this.C.needsUpdate = true; this.geo.setDrawRange(0, Math.max(0, k - 1) * 6);
  }
}
export { V };

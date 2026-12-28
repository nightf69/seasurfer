// L'océan : une seule nappe, de la plage à l'horizon, qui prend la forme de la vague, et la matière de l'eau.
import * as THREE from 'three';
import { borne, mel, doux, hasard } from './outils.js';
import { matiere, AMB, GLSL_CIEL } from './rendu.js';
import { NF, NJ, NC, jT, jK, jM, jC } from './vague.js';

const TAILLE = 512, T2 = Math.PI * 2;
let rides = null, ecume = null;
/** Rides de l'eau, qui se répètent sans couture : pente en rouge et vert, hauteur en bleu, rides fines en alpha. */
export function textureRides() {
  if (rides) return rides; const n = TAILLE, r = hasard(12), h = new Float32Array(n * n), f = new Float32Array(n * n), cs = new Float32Array(n), sn = new Float32Array(n); for (let i = 0; i < n; i++) { cs[i] = Math.cos(i / n * T2); sn[i] = Math.sin(i / n * T2); }
  const onde = (H, f0, f1, nb, a, sens, ouv) => { for (let q = 0; q < nb; q++) { const F = f0 + (f1 - f0) * r(), t = sens + (r() - .5) * ouv, kx = Math.round(Math.cos(t) * F), ky = Math.round(Math.sin(t) * F), p = r() * T2, A = a / Math.max(1, Math.hypot(kx, ky)) ** 1.25, cp = Math.cos(p), sp = Math.sin(p); if (!kx && !ky) continue; for (let j = 0; j < n; j++) { const b = ((ky * j) % n + n) % n; for (let i = 0; i < n; i++) { const k = (((kx * i) % n + n) + b) % n; H[j * n + i] += A * (cs[k] * cp - sn[k] * sp); } } } };
  onde(h, 2, 7, 16, 1, 1.4, 2.6); onde(h, 6, 18, 24, 1, 1.6, 2.8); onde(h, 16, 44, 24, .9, 1.2, 4.4); onde(f, 26, 78, 26, 1, 1.5, 6);
  const d = new Uint8Array(n * n * 4), at = (H, i, j) => H[((j + n) % n) * n + (i + n) % n]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4, g = (a, b) => Math.sign(a) * Math.abs(a) ** b; d[o] = borne(127.5 + (at(h, i + 1, j) - at(h, i - 1, j)) * 420, 0, 255); d[o + 1] = borne(127.5 + (at(h, i, j + 1) - at(h, i, j - 1)) * 420, 0, 255); d[o + 2] = borne(127.5 + at(h, i, j) * 60, 0, 255); d[o + 3] = borne(127.5 + g(at(f, i, j), 1) * 330, 0, 255); }
  return rides = tex(d, n);
}
const tex = (d, n) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
/** Écume : grande dentelle en rouge, petite en vert, relief des bouillons en bleu, bulles en alpha. */
export function textureEcume() {
  if (ecume) return ecume; const n = TAILLE, r = hasard(5), d = new Uint8Array(n * n * 4);
  const cellules = m => { const P = new Float32Array(m * m * 2); for (let i = 0; i < P.length; i++) P[i] = r(); return (x, y, out) => { const X = x * m, Y = y * m, a = Math.floor(X), b = Math.floor(Y); let f1 = 9, f2 = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = ((b + j + m) % m * m + (a + i + m) % m) * 2, dx = a + i + P[p] - X, dy = b + j + P[p + 1] - Y, q = dx * dx + dy * dy; if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q; } out[0] = Math.sqrt(f1); out[1] = Math.sqrt(f2); }; };
  // relief : des bulles rondes de cinq tailles, posées les unes sur les autres, comme un chou-fleur
  const A = cellules(8), B = cellules(23), C = cellules(64), BO = [[cellules(5), .40], [cellules(11), .27], [cellules(23), .17], [cellules(47), .10], [cellules(90), .06]], o = [0, 0], w = (x, y, k) => Math.sin(T2 * (x * 2 + Math.sin(T2 * y + k) * .35) + k) * .5 + Math.sin(T2 * (y * 3 - x) + k * 2.1) * .5, w2 = (x, y, k) => Math.sin(T2 * (x * 7 + y * 4 + Math.sin(T2 * y * 3 + k) * .4) + k) * .5 + Math.sin(T2 * (y * 9 - x * 5) + k * 1.7) * .5, m = x => x - Math.floor(x);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n, y = j / n, dx = w(x, y, 1) * .034 + w2(x, y, 4) * .010, dy = w(y, x, 2.6) * .034 + w2(y, x, 5) * .010, X = m(x + dx), Y = m(y + dy), q = (j * n + i) * 4, plein = .5 + .5 * w(y, x, 3.3); A(X, Y, o); const g = o[1] - o[0]; B(m(X + dy * .6), m(Y - dx * .6), o); const p = o[1] - o[0]; C(x, y, o); const c = o[0];
    let b = 0; for (const [f, k] of BO) { f(m(x + dx * 1.3 * k), m(y + dy * 1.3 * k), o); b += k * Math.sqrt(Math.max(0, 1 - o[0] * o[0] * .92)); }
    d[q] = 255 * borne(.98 - g * 1.75 + (plein - .5) * .34 + (1 - p * 1.4) * .18 - .10); d[q + 1] = 255 * borne(1 - p * 1.55 + (plein - .5) * .2); d[q + 2] = 255 * borne((b - .55) * 2.2); d[q + 3] = 255 * borne(1.05 - c * 1.1); }
  return ecume = tex(d, n);
}

const U_EAU = 'uniform sampler2D tR, tE; uniform vec3 uSolC, uCielC, uFond, uClair, uVert; uniform vec2 uLum; uniform float uT, uC, uVoile;';
export class Eau {
  constructor(R) {
    this.R = R; const pas = R.q.pas, L = [], loin = []; for (let s = -6.4; s <= 8.2; s += s > -5.2 && s < 3.2 ? pas : pas * 1.6) L.push(s); let q = pas * 1.7; for (let s = L.at(-1) + q; s < 900; s += q *= 1.17) loin.push(s); const devant = [...loin]; loin.length = 0; q = pas * 1.7; for (let s = L[0] - q; s > -900; s -= q *= 1.17) loin.unshift(s); this.S = Float32Array.from([...loin, ...L, ...devant]); const n = this.n = this.S.length, N = n * NJ;
    const g = this.geo = new THREE.BufferGeometry(), A = this.A = {}; for (const [k, w] of [['position', 3], ['normal', 3], ['aQ', 4], ['aL', 2]]) g.setAttribute(k, A[k] = new THREE.BufferAttribute(new Float32Array(N * w), w).setUsage(THREE.DynamicDrawUsage)); const id = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < NJ - 1; j++) { const a = i * NJ + j, b = a + NJ; id.push(a, b, a + 1, a + 1, b, b + 1); } g.setIndex(id); this.uC = { value: 6.6 }; this.uVoile = { value: 0 };
    this.m = new THREE.Mesh(g, this.matiere()); this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.renderOrder = 2; R.scene.add(this.m);
  }
  matiere() {
    const d = this.R.q.detail; const m = matiere(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { cle: 'eau' + d, u: { tR: { value: textureRides() }, tE: { value: textureEcume() }, uC: this.uC, uVoile: this.uVoile },
      sommet: v => v.replace('#include <common>', '#include <common>\nattribute vec4 aQ; attribute vec2 aL; varying vec4 vQ; varying float vL, vR; varying vec3 vP, vNm; uniform sampler2D tR, tE; uniform float uT, uC;')
        .replace('#include <begin_vertex>', `vec3 transformed = position; vQ = aQ; vL = aL.x + uC * uT; vR = aL.y; vNm = normal; float dc = distance( position, cameraPosition );
          { vec2 uv = vec2( -position.z, vL ); float bo = textureLod( tE, uv * .052 + vec2( 0., uT * .05 ), 1. ).b, b2 = textureLod( tE, uv * .16 - vec2( uT * .06, uT * .11 ), 1. ).b; transformed += normal * ( aQ.w * ( bo * .80 + b2 * .50 - .45 ) * smoothstep( 260., 60., dc ) );
            float pl = smoothstep( .35, .0, position.y ) * ( 1. - aQ.w ); transformed.y += pl * ( textureLod( tR, uv * .011 + uT * .004, 2. ).b - .5 ) * .55 * smoothstep( 4., 16., dc ) * smoothstep( 500., 90., dc ); } vP = transformed;`),
      point: f => f.replace('#include <common>', `#include <common>\n${U_EAU} varying vec4 vQ; varying float vL, vR; varying vec3 vP, vNm;`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;')
        .replace('#include <lights_fragment_begin>', `float ombre = 1.;
          #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          { DirectionalLightShadow ls = directionalLightShadows[ 0 ]; if ( receiveShadow ) ombre = getShadow( directionalShadowMap[ 0 ], ls.shadowMapSize, ls.shadowIntensity, ls.shadowBias, ls.shadowRadius, vDirectionalShadowCoord[ 0 ] ); }
          #endif`).replace('#include <lights_fragment_maps>', '').replace('#include <lights_fragment_end>', '').replace('#include <aomap_fragment>', '')
        .replace('#include <opaque_fragment>', `
          vec3 O = cameraPosition - vP; float D = length( O ); vec3 V = O / D, N = normalize( vNm ); vec2 uv = vec2( -vP.z, vL ); float ciel = vQ.x, mince = vQ.z, bouillon = vQ.w, raide = 1. - smoothstep( .55, .95, abs( N.y ) );
          // rides : larges au loin, fines de près, étirées par l'eau qui monte la face
          vec4 r1 = texture2D( tR, uv * vec2( .046, .040 ) + vec2( uT * .006, 0. ) ), r2 = texture2D( tR, uv.yx * vec2( .115, .150 ) + vec2( 0., uT * .017 ) ); vec2 pe = ( r1.xy - .5 ) * mix( .52, .26, raide ) + ( r2.yx - .5 ) * mix( .46, .24, raide ) * smoothstep( 150., 20., D );
          ${d > 0 ? 'vec4 r3 = texture2D( tR, uv * vec2( .47, .30 ) + r1.xy * .06 - vec2( uT * .02, 0. ) ); pe += ( r3.xy - .5 ) * mix( .42, .24, raide ) * smoothstep( 38., 5., D );' : ''}
          ${d > 1 ? 'vec4 r4 = texture2D( tR, uv * vec2( 1.7, .55 ) ); pe += ( r4.xy - .5 ) * .16 * smoothstep( 13., 2., D );' : ''}
          pe *= mix( .30, 1., smoothstep( 900., 60., D ) ); vec3 Tu = normalize( vec3( 0., 0., -1. ) + N * N.z ), Tf = cross( N, Tu ); vec3 n = normalize( N - Tu * pe.x - Tf * pe.y );
          float NV = max( dot( n, V ), .02 ), F = .02 + .98 * pow( 1. - NV, 5. ); F = min( F, .80 ) * mix( 1., .72, smoothstep( 40., 700., D ) ); float NL = dot( n, uSol ), jour = smoothstep( .22, .62, ciel ) * ombre;
          vec3 R = reflect( -V, n ), refl = cielBase( normalize( vec3( R.x, abs( R.y ) + .035, R.z ) ) ), sol = uSolC * uLum.x, amb = uCielC * uLum.y;
          vec3 fondR = uClair * ( amb * 1.7 + sol * .12 ); refl = mix( fondR, refl, smoothstep( .04, .60, ciel ) * smoothstep( -.30, .06, R.y + N.y * .25 ) );
          // corps de l'eau : sombre quand on plonge le regard, claire où elle est mince
          float clair = clamp( ( 1. - NV ) * .55 + mince * .60 + ( r1.b - .5 ) * .30, 0., 1. ); vec3 corps = mix( uFond, uClair, clair ) * ( amb * ( .55 + 2.0 * ciel ) + sol * ( .22 + .95 * max( NL, 0. ) ) * jour );
          // le soleil qui traverse la vague
          float contre = smoothstep( .10, -.55, dot( N, uSol ) ), face = pow( max( dot( -V, uSol ), 0. ), 3. ); vec3 perce = uVert * sol * mince * mince * ( contre * ( .34 + 1.15 * face ) + ( 1. - contre ) * .10 * jour ) * ( .62 + .76 * r2.b );
          vec3 H = normalize( V + uSol ); float nh = max( dot( n, H ), 0. ), eclat = ( pow( nh, 420. ) * 16. + pow( nh, 60. ) * .55 ) * jour * smoothstep( -.05, .10, dot( N, uSol ) ); perce += uClair * amb * 2.6 * smoothstep( .55, 1., mince ) * smoothstep( .5, 1.2, vP.y + 1. - raide * .2 ) * ( .7 + .6 * r2.b ); vec3 eau = corps + perce + refl * F + uSolC * eclat * mix( 1., .35, smoothstep( 60., 600., D ) );
          // écume : une dentelle qui se troue quand elle s'éclaircit
          vec4 e1 = texture2D( tE, uv * vec2( .150, .118 ) + pe * .03 ); float cv = vQ.y, tr = e1.r * .64 + e1.a * .10; ${d > 0 ? 'vec4 e2 = texture2D( tE, uv * vec2( .47, .39 ) + .3 + pe * .02 ); tr += e2.r * .20 * smoothstep( 60., 14., D ) + e2.g * .12; float bul = e2.a;' : 'float bul = e1.a; tr += .16;'} ${d > 0 ? 'float bul2 = e2.b; vec2 gb = vec2( texture2D( tE, uv * vec2( .150, .118 ) + pe * .03 + vec2( .006, 0. ) ).b, texture2D( tE, uv * vec2( .150, .118 ) + pe * .03 + vec2( 0., .006 ) ).b ) - e1.b; gb = -gb + ( vec2( e1.b, e2.r ) - .5 ) * .10;' : 'float bul2 = e1.b; vec2 gb = ( vec2( e1.b, e1.g ) - .5 ) * .3;'}
          float rid = vR, strie = 0.; if ( rid > .01 ) { vec4 q1 = texture2D( tE, uv * vec2( .62, .034 ) + vec2( e1.g * .02, 0. ) ), q2 = texture2D( tR, uv * vec2( 1.9, .060 ) ), q3 = texture2D( tE, uv * vec2( .17, .022 ) + .4 ); float st = q1.r * .42 + q2.b * .34 + q3.b * .40; tr = mix( tr, st, rid * .85 ); gb = mix( gb, vec2( ( q2.x - .5 ) * 1.1 + ( q1.b - .5 ) * .5, ( q1.g - .5 ) * .12 ), rid ); strie = st * 1.5 - .42; cv = mix( cv, cv * ( .50 + .9 * q3.r ), rid * ( 1. - smoothstep( .8, 1., cv ) ) ); }
          float plat = smoothstep( .30, .0, vP.y ) * smoothstep( -8., 6., abs( vP.x ) ); cv *= mix( .62, 1.12, smoothstep( .25, .75, texture2D( tE, uv * vec2( .031, .023 ) + .2 ).b ) + step( .9, cv ) ); cv = max( cv, plat * smoothstep( .50, .80, texture2D( tE, uv * .0125 ).b + .10 * r1.b ) * .36 * smoothstep( 420., 80., D ) );
          float mo = smoothstep( 1.02 - cv, 1.30 - cv, tr + cv * .22 ) * smoothstep( .02, .12, cv ); mo = clamp( mo, 0., 1. ); float hb = e1.b * .62 + bul2 * .38; float creux = mix( .92, .42 + .72 * hb, .30 + .70 * bouillon ); creux = mix( creux, .38 + .62 * clamp( strie, 0., 1. ), rid ); vec3 nm = normalize( N + ( Tu * gb.x + Tf * gb.y ) * mix( 1.1, 2.6, bouillon ) ); float lm = max( dot( nm, uSol ), 0. );
          vec3 blanc = vec3( .90, .945, .96 ) * creux * ( .86 + .16 * bul ) * ( amb * ( .55 + 1.35 * ciel ) + uClair * .22 * ( 1. - ciel ) + sol * ( ( lm * .82 + .10 ) * jour + contre * mince * ( .16 + .60 * face ) ) ); blanc = mix( blanc, blanc * vec3( .72, .94, .95 ), ( 1. - mo ) * .8 );
          vec3 tout = mix( eau, blanc, mo * .97 ); gl_FragColor = vec4( tout, 1. );`) });
    m.fog = true; return m;
  }
  /** Reprend la forme de la vague à cet instant. */
  maj(W, cote) {
    const { S, n } = this, P = this.A.position.array, N = this.A.normal.array, Q = this.A.aQ.array, La = this.A.aL.array, H0 = W.H0; let o = 0; this.uC.value = W.c; const l = this._l ||= {};
    for (let i = 0; i < n; i++) {
      const u = W.uB + S[i] * H0, du = S[i] * H0; W.ligne(Math.min(u, W.uB + 600), l); const H = l.H, { A, B, a, b, c, d, o0, o1 } = l, mort = du > 0 ? mel(1, .30, doux(70, 330, du)) : mel(1, .5, doux(120, 420, -du)), jet = borne(W.jet(u)); let vT = 0, lC = 0, vC = 0; const t0 = NF * NC; vT = (A[o0 + t0] * a + A[o1 + t0] * b + B[o0 + t0] * c + B[o1 + t0] * d) * H; const am = 1 - doux(1.5, 9, l.s) * .65;
      for (let j = 0; j < NJ; j++, o++) {
        const k = j * NC, p = o0 + k, q = o1 + k, v = (A[p] * a + A[q] * b + B[p] * c + B[q] * d) * H, y0 = A[p + 1] * a + A[q + 1] * b + B[p + 1] * c + B[q + 1] * d, ci = A[p + 2] * a + A[q + 2] * b + B[p + 2] * c + B[q + 2] * d, ec = A[p + 3] * a + A[q + 3] * b + B[p + 3] * c + B[q + 3] * d, ea = A[p + 4] * a + A[q + 4] * b + B[p + 4] * c + B[q + 4] * d; const x = o * 3, r = o * 4;
        P[x] = -cote * v; P[x + 1] = y0 * H * mort; P[x + 2] = -u; let lb; if (j < NF) lb = v; else if (j <= jC) lb = vT + ea * H; else lb = lC + v - vC; if (j === jC) { lC = lb; vC = v; } La[o * 2] = lb; La[o * 2 + 1] = j > jK + 2 && j <= jC + 1 ? doux(-.15, -.9, l.s) * jet : 0;
        let mi = 0; if (j > jT && j <= jK) mi = doux(.18, 1.0, y0) * am; else if (j > jK && j <= jC) mi = am; else if (j > jC) mi = doux(.45, 1.1, y0) * .8 * am; const br = j >= NF && j <= jC + 5 ? doux(.55, .95, ec) * doux(-.6, -1.6, l.s) * (j > jK + 3 && j <= jC && l.s > -3 && jet > .5 ? .35 : 1) * doux(.05, .28, y0) : 0;
        Q[r] = ci; Q[r + 1] = ec; Q[r + 2] = mi * (1 - br * .6); Q[r + 3] = br; }
    }
    // normales : l'air est du côté du produit (long de la coupe) × (long de la crête)
    for (let i = 0; i < n; i++) { const ia = Math.max(0, i - 1) * NJ, ib = Math.min(n - 1, i + 1) * NJ; for (let j = 0; j < NJ; j++) { const ja = i * NJ + Math.max(0, j - 1), jb = i * NJ + Math.min(NJ - 1, j + 1), a = (ia + j) * 3, b = (ib + j) * 3, c = ja * 3, d = jb * 3; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], jx = P[d] - P[c], jy = P[d + 1] - P[c + 1], jz = P[d + 2] - P[c + 2]; let nx = jy * uz - jz * uy, ny = jz * ux - jx * uz, nz = jx * uy - jy * ux; const s = cote / (Math.hypot(nx, ny, nz) || 1), x = (i * NJ + j) * 3; N[x] = nx * s; N[x + 1] = ny * s; N[x + 2] = nz * s; } }
    for (const k in this.A) this.A[k].needsUpdate = true;
  }
}
export { AMB, GLSL_CIEL };

// L'image : ciel, soleil, brume, puis la chaîne finale (halo, vitesse, étalonnage).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { V, borne, mel } from './outils.js';

/** direct : l'image va droit à l'écran, sans halo ni flou de vitesse. px : points calculés au plus. pas : finesse de la vague, en hauteurs de vague. */
export const QUALITE = {
  haute: { ombre: 2048, portee: 22, msaa: 4, pr: 1.5, px: 3.2e6, pas: .065, gouttes: 2600, nuages: 5, foule: 1, detail: 2 },
  moyenne: { ombre: 2048, portee: 20, msaa: 4, pr: 1, px: 2.2e6, pas: .085, gouttes: 1900, nuages: 4, foule: 1, detail: 2 },
  basse: { ombre: 1024, portee: 16, direct: true, pr: 1, px: 1.5e6, pas: .11, gouttes: 1200, nuages: 3, foule: .6, detail: 1 },
  legere: { ombre: 1024, portee: 13, direct: true, pr: 1, px: 9.3e5, pas: .15, gouttes: 700, nuages: 2, foule: .35, detail: 0, simple: true } };
export const ORDRE = ['legere', 'basse', 'moyenne', 'haute'];

/** Deux lumières. Le matin, le soleil est bas derrière la vague et la traverse. À midi, il éclaire la face.
 * azimut : angle depuis le bout de la vague, du côté du large ; fond, clair, vert : l'eau profonde, l'eau éclairée, l'eau traversée par le soleil. */
export const AMBIANCES = {
  matin: { azimut: 1.02, hauteur: .30, zen: [.085, .21, .47], mil: [.36, .50, .70], hor: [1.0, .76, .56], halo: [1, .56, .24], soleil: [1, .74, .46], force: 5.0, ciel: [.50, .62, .90], sol: [.18, .36, .38], amb: 1.55, brume: .00115, expo: .92, halo2: 1.9, fond: [.006, .050, .058], clair: [.022, .235, .215], vert: [.16, .74, .42], contre: true },
  midi: { azimut: -1.02, hauteur: .78, zen: [.035, .17, .56], mil: [.16, .44, .86], hor: [.60, .80, .95], halo: [.9, .84, .70], soleil: [1, .95, .86], force: 4.4, ciel: [.42, .64, 1], sol: [.16, .42, .48], amb: 1.25, brume: .00070, expo: .80, halo2: 2.4, fond: [.004, .078, .130], clair: [.018, .330, .400], vert: [.10, .80, .72] } };

/** Réglages de lumière partagés par toutes les matières. */
export const AMB = { uZen: { value: new THREE.Color() }, uMil: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uHalo: { value: new THREE.Color() }, uSol: { value: V(0, 1, 0) }, uSolC: { value: new THREE.Color() }, uCielC: { value: new THREE.Color() }, uBrume: { value: .001 }, uT: { value: 0 }, uTete: { value: V() }, uLum: { value: new THREE.Vector2() }, uFond: { value: new THREE.Color() }, uClair: { value: new THREE.Color() }, uVert: { value: new THREE.Color() } };
const U_CIEL = 'uniform vec3 uZen, uMil, uHor, uHalo, uSol;';
export const GLSL_CIEL = `
vec3 cielBase( vec3 d ) { float h = max( d.y, 0. ), s = max( dot( normalize( vec3( d.x, max( d.y, .0 ), d.z ) ), uSol ), 0. );
  vec3 c = mix( uHor, uMil, smoothstep( 0., .24, h ) ); c = mix( c, uZen, smoothstep( .14, .80, h ) );
  return c + uHalo * ( pow( s, 6. ) * .42 * ( 1. - smoothstep( 0., .9, h ) * .5 ) + pow( s, 48. ) * .5 ); }`;
// La brume prend la couleur du ciel dans la direction regardée. Elle se mélange juste avant la courbe de lumière.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vBr;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vBr = transpose( mat3( viewMatrix ) ) * mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform float uBrume; varying vec3 vBr; ${U_CIEL}\n${GLSL_CIEL}\n#endif`;
THREE.ShaderChunk.fog_fragment = '';
const BRUME = `#ifdef USE_FOG
 { float D = length( vBr ); vec3 d = vBr / max( D, 1e-3 ); float f = 1. - exp( -pow( D * uBrume, 1.25 ) ); gl_FragColor.rgb = mix( gl_FragColor.rgb, cielBase( vec3( d.x, abs( d.y ) * .30, d.z ) ) * .96, f ); }
#endif
`;
/** Courbe de lumière et étalonnage, communs au rendu direct et à la passe finale. Rend une couleur sRGB. */
const TON = `
vec3 courbe( vec3 x ) { x *= 1.02; vec3 a = x * ( x * 2.43 + .035 ), b = x * ( x * 2.36 + .66 ) + .15; return clamp( a / b, 0., 1. ); }
vec3 ton( vec3 c ) { float p = max( c.r, max( c.g, c.b ) ); vec3 r = courbe( c ), q = c / max( p, 1e-4 ) * courbe( vec3( p ) ).r; c = mix( r, q, .38 );
  c = mix( c * 12.92, 1.055 * pow( max( c, 0. ), vec3( .41667 ) ) - .055, step( .0031308, c ) ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = max( mix( vec3( l ), c, 1.10 ), 0. ); return c + vec3( .010, .002, -.012 ) * l + vec3( -.010, -.002, .014 ) * ( 1. - l ); }`;
THREE.ShaderChunk.tonemapping_fragment = BRUME + THREE.ShaderChunk.tonemapping_fragment;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', TON + '\nvec3 CustomToneMapping( vec3 color ) { return ton( color * toneMappingExposure ); }');
export const FIN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Toute matière du jeu passe ici : elle reçoit les réglages de lumière, et les retouches de shader qu'on lui donne. */
export function matiere(m, { cle = 'nue', u = {}, sommet = v => v, point = f => f } = {}) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, AMB, u); s.vertexShader = sommet(s.vertexShader); s.fragmentShader = point(s.fragmentShader); }; m.customProgramCacheKey = () => cle; return m;
}
const C = THREE.ShaderChunk;
/** Ombre portée nette autour du surfeur, ombre calculée d'avance au loin. `cuit` : expression GLSL, 1 au soleil. */
export const lumieres = cuit => C.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/, m => `{ vec3 sc = vDirectionalShadowCoord[ i ].xyz * 2. - 1.; float loin = smoothstep( .78, .98, max( abs( sc.x ), abs( sc.y ) ) ), net = 1.; if ( loin < 1. && receiveShadow ) net = ${m.match(/getShadow\([^;]*?\) : 1\.0/)[0].replace(' : 1.0', '')}; directLight.color *= mix( net, ${cuit}, loin ); }`);

export class Rendu {
  constructor(canvas, q) {
    this.q = q; const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !!q.direct && !q.simple, alpha: false, stencil: false, powerPreference: 'high-performance' }); this.lisse = !!q.direct && !q.simple; this.ech = 1; this.temps = 0; this.secousse = 0;
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = q.direct ? THREE.CustomToneMapping : THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0xffffff, .001); this.camera = new THREE.PerspectiveCamera(58, 16 / 9, .12, 14000); this.fx = { vitesse: { value: 0 }, choc: { value: 0 }, voile: { value: 0 }, expo: { value: 1 } };
    this.ciel(); this.lumieres(); this.ambiance('matin');
  }
  /** cote : de quel côté se trouve la vague ; le soleil suit. */
  ambiance(nom, cote = 1) {
    const cle = nom + cote; if (this.cle === cle) return; this.cle = cle; const A = this.A = AMBIANCES[nom], S = AMB.uSol.value.set(cote * Math.sin(A.azimut) * Math.cos(A.hauteur), Math.sin(A.hauteur), -Math.cos(A.azimut) * Math.cos(A.hauteur)).normalize(); AMB.uFond.value.setRGB(...A.fond); AMB.uClair.value.setRGB(...A.clair); AMB.uVert.value.setRGB(...A.vert); AMB.uLum.value.set(A.force / Math.PI, A.amb / Math.PI); AMB.uZen.value.setRGB(...A.zen); AMB.uMil.value.setRGB(...A.mil); AMB.uHor.value.setRGB(...A.hor); AMB.uHalo.value.setRGB(...A.halo); AMB.uSolC.value.setRGB(...A.soleil); AMB.uCielC.value.setRGB(...A.ciel); AMB.uBrume.value = A.brume;
    this.soleil.color.setRGB(...A.soleil); this.soleil.intensity = A.force; this.hemi.color.setRGB(...A.ciel); this.hemi.groundColor.setRGB(...A.sol); this.hemi.intensity = A.amb; this.renderer.toneMappingExposure = this.fx.expo.value = A.expo; if (this.halo) this.halo.threshold = A.halo2;
    const x = V(0, 1, 0).cross(S).normalize(); this.bL = [x, S.clone().cross(x), S.clone()]; this.reflets();
  }
  ciel() {
    const m = this.cielM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...AMB }, defines: { OCT: this.q.nuages },
      vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1. ); gl_Position = p.xyww; }',
      fragmentShader: `uniform float uT; uniform vec3 uFond; varying vec3 d; ${U_CIEL}\n${GLSL_CIEL}
        float h2( vec2 p ) { p = fract( p * vec2( .1031, .1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); } float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        float fb( vec2 p ) { float a = .5, s = 0.; for ( int i = 0; i < OCT; i++ ) { s += a * n2( p ); p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p; a *= .5; } return s; }
        void main() { vec3 v = normalize( d ); vec3 c = cielBase( v ); float s = max( dot( v, uSol ), 0. );
          if ( v.y > .02 ) { vec2 p = v.xz / ( v.y + .13 ) * vec2( .55, 1.5 ) + vec2( uT * .003, 0. ); float w = fb( p * .7 + 3. ), n = fb( p * vec2( 1., 1.7 ) + w * 1.4 ), a = smoothstep( .46, .86, n ) * smoothstep( .02, .20, v.y ) * .62; c = mix( c, mix( uMil * 1.25 + .12, vec3( 1.2, 1.08, .96 ), .75 ) + uHalo * pow( s, 7. ) * .8, a ); }
          else if ( v.y < 0. ) c = mix( c, uFond * 1.6 + uHor * .22, smoothstep( 0., -.02, v.y ) * .8 );
          c += vec3( 1., .88, .70 ) * ( smoothstep( .99965, .99988, s ) * 26. + pow( s, 1100. ) * 4. + pow( s, 120. ) * .4 ); gl_FragColor = vec4( c, 1. ); ${FIN} }` });
    this.ciel2 = 1; const o = this.dome = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 28), m); o.frustumCulled = false; o.renderOrder = 5; this.scene.add(o); // après le reste : seul le ciel visible est calculé
  }
  /** Reflets sur le casque, le masque et la planche, tirés du même ciel. */
  reflets() {
    const s = new THREE.Scene(), b = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...AMB }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: `varying vec3 d; uniform vec3 uClair; ${U_CIEL}\n${GLSL_CIEL}\nvoid main() { vec3 v = normalize( d ); vec3 c = cielBase( v ); c += uHalo * pow( max( dot( v, uSol ), 0. ), 30. ) * 5.; c = mix( uClair * 1.4 + uHor * .15, c, smoothstep( -.05, .06, v.y ) ); gl_FragColor = vec4( c, 1. ); }` })); s.add(b);
    const p = new THREE.PMREMGenerator(this.renderer), t = this.renderer.toneMapping; this.renderer.toneMapping = THREE.NoToneMapping; this.env?.dispose(); this.env = p.fromScene(s, .02); this.renderer.toneMapping = t; this.scene.environment = this.env.texture; this.scene.environmentIntensity = .35; p.dispose(); b.geometry.dispose(); b.material.dispose();
  }
  lumieres() {
    const l = this.soleil = new THREE.DirectionalLight(0xffffff, 5), p = this.q.portee, c = l.shadow.camera; l.castShadow = true; l.shadow.mapSize.set(this.q.ombre, this.q.ombre); c.left = c.bottom = -p; c.right = c.top = p; c.near = 1; c.far = 120; l.shadow.bias = -.0004; l.shadow.normalBias = .05; l.shadow.radius = 2.4; this.scene.add(l, l.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); this.scene.add(this.hemi);
  }
  /** La zone d'ombre nette suit le surfeur, calée sur ses propres pixels pour ne pas trembler. */
  suivre(c) {
    const [x, y, z] = this.bL, pas = 2 * this.q.portee / this.q.ombre, a = Math.round(c.dot(x) / pas) * pas, b = Math.round(c.dot(y) / pas) * pas, d = c.dot(z), t = this.soleil.target.position.copy(x).multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, d); this.soleil.position.copy(t).addScaledVector(z, 60); this.soleil.target.updateMatrixWorld(); this.soleil.updateMatrixWorld(); AMB.uTete.value.copy(c);
  }
  composeur(w, h) {
    const q = this.q, c = this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa })); c.addPass(new RenderPass(this.scene, this.camera)); this.halo = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), .16, .6, this.A.halo2); c.addPass(this.halo);
    this.finale = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, sol: { value: V() }, ...this.fx }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0., 1. ); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float t, vitesse, choc, voile, expo; uniform vec3 sol; varying vec2 u; ${TON} float h( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
        void main() { vec2 d = u - vec2( .5, .54 ); float b = dot( d, d ), n = h( u * 713. + fract( t ) ), k = vitesse * .10 * smoothstep( .05, .42, b ) + choc * .02; vec3 c = vec3( 0. );
          if ( k > .001 ) { for ( int i = 0; i < 8; i++ ) c += min( texture2D( tDiffuse, u - d * k * ( float( i ) + n ) / 8. ).rgb, 12. ); c /= 8.; } else c = texture2D( tDiffuse, u ).rgb;
          if ( sol.z > .01 ) { vec2 v = ( sol.xy - u ) * .050, q = u + v * n; vec3 g = vec3( 0. ); for ( int i = 0; i < 14; i++ ) { g += min( max( texture2D( tDiffuse, clamp( q, .002, .998 ) ).rgb - 1.9, 0. ), 2. ) * ( 1. - float( i ) / 14. ); q += v; } c += g * vec3( 1., .80, .56 ) * .055 * sol.z; }
          c = ton( c * expo ); c *= 1. - b * .42; c = mix( c, vec3( .93, .96, 1. ), voile ); gl_FragColor = vec4( c + ( n - .5 ) * .014, 1. ); }` }); this.finale.material.uniforms = this.finale.uniforms; for (const k in this.fx) this.finale.uniforms[k] = this.fx[k]; c.addPass(this.finale);
  }
  taille(w, h) {
    const r = this.renderer, pr = Math.min(devicePixelRatio || 1, this.q.pr, Math.sqrt(this.q.px / (w * h))) * this.ech, W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)); r.setPixelRatio(1); r.setSize(W, H, false); this.H = H; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.q.direct) return; if (!this.composer) this.composeur(W, H); else { this.composer.setPixelRatio(1); this.composer.setSize(W, H); }
  }
  maj(dt) { this.temps += dt; AMB.uT.value = this.temps; }
  dessiner(dt) {
    const c = this.camera; this.secousse *= Math.exp(-dt * 7); if (this.secousse > .002) { const s = this.secousse, r = () => Math.random() * 2 - 1; c.position.x += r() * s * .05; c.position.y += r() * s * .05; c.rotateZ(r() * s * .012); } c.updateMatrixWorld(); this.dome.position.copy(c.position); this.dome.updateMatrixWorld();
    if (this.q.direct) { this.renderer.render(this.scene, c); return; }
    const s = this._s ||= V(); s.copy(AMB.uSol.value).multiplyScalar(300).add(c.position).project(c); const f = c.getWorldDirection(this._d ||= V()).dot(AMB.uSol.value); this.finale.uniforms.sol.value.set(s.x * .5 + .5, s.y * .5 + .5, f > 0 ? borne(1 - Math.max(Math.abs(s.x), Math.abs(s.y)) * .5) : 0); this.finale.uniforms.t.value = this.temps % 100; this.composer.render(dt);
  }
}
export { mel };

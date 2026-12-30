// Le grand écran en 3D : carte du monde, combats, salon. Aucune règle ici, seulement du spectacle.
import * as T from './vendor/three.js';
import * as G from './game.js';
import { creerModele, geometrieDecor, MODELE_DE, MATIERE, LUEUR } from './modeles.js';
import { sfx } from './son.js';

const PI = Math.PI, alea = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const graine = n => { let s = Math.abs(n * 7919) % 2147483647 + 13; return () => (s = (s * 16807 + 11) % 2147483647) / 2147483647; };
const DOUX = t => t * t * (3 - 2 * t), SORT = t => 1 - (1 - t) ** 3, REBOND = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const TEINTE = { feu: ['#ff7a2a', '#ffd24a', '#ff3d1f'], terre: ['#c9965a', '#8f6a44', '#e8c78a'], eau: ['#4ac4ff', '#c8f2ff', '#2a7fe0'], air: ['#c8ffe6', '#ffffff', '#7fe0b8'], ombre: ['#b45aff', '#5a2a9f', '#ffb0ff'], vie: ['#8fff7a', '#e4ffb0', '#4ae07a'], or: ['#ffd84a', '#fff4b0', '#ff9a3a'] };
// Ambiance de chaque région : ciel haut, ciel bas, sol clair, sol foncé, lumière, décors
const AMB = [
  { h: '#4fa8dc', b: '#ffe9b0', s: '#d3cf66', f: '#c0ba50', l: '#fff0c8', d: ['herbe', 'herbe', 'fleur', 'fleur', 'rocher'], p: 'pollen', roche: '#a5834f' },
  { h: '#1f5a5f', b: '#b9dc8a', s: '#6aa552', f: '#5a9546', l: '#fff2b8', d: ['pin', 'pin', 'champignon', 'herbe', 'pin'], p: 'lucioles', roche: '#6f5a42' },
  { h: '#2c4a6b', b: '#8fd0c4', s: '#6aa594', f: '#5a9485', l: '#d4f4ff', d: ['roseau', 'roseau', 'nenuphar', 'champignon', 'roseau'], p: 'bulles', roche: '#4a5f5c' },
  { h: '#e08a4a', b: '#ffe6ae', s: '#eec583', f: '#e2b36d', l: '#ffe2a8', d: ['cactus', 'cristal', 'cristal', 'cactus', 'rocher'], p: 'sable', roche: '#b98350' },
  { h: '#2b1424', b: '#e0603a', s: '#8f5c50', f: '#7f4d43', l: '#ffc09a', d: ['brulot', 'brulot', 'rocher', 'brulot', 'rocher'], p: 'braises', roche: '#4a3034' },
  { h: '#0d0820', b: '#6a3fa8', s: '#6b6190', f: '#5a507f', l: '#dcc8ff', d: ['cristal', 'rocher', 'cristal', 'brulot', 'rocher'], p: 'ombres', roche: '#2f2548' },
];
const PLAINE = { s: '#a8cf83', d: ['fleur', 'herbe', 'fleur'] };

function ciel(h, b) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, h); g.addColorStop(0.75, b); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 16, 256);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

// ---------- Particules : un seul nuage de points par style, mis à jour à la main ----------
class Particules {
  constructor(n, additif) {
    this.n = n; this.i = 0; this.v = Array.from({ length: n }, () => ({ vie: 0 }));
    const g = this.g = new T.BufferGeometry();
    for (const [k, d] of [['position', 3], ['couleur', 3], ['forme', 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * d), d).setUsage(T.DynamicDrawUsage));
    this.o = new T.Points(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additif ? T.AdditiveBlending : T.NormalBlending, uniforms: { e: { value: 600 } },
      vertexShader: 'attribute vec3 couleur;attribute vec2 forme;varying vec3 c;varying float a;uniform float e;void main(){c=couleur;a=forme.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=forme.x*e/-p.z;gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float f=${additif ? 'pow(1.-d,1.6)' : 'smoothstep(1.,.35,d)'};gl_FragColor=vec4(c,f*a);#include <colorspace_fragment>\n}`.replace(';#include', ';\n#include'),
    }));
    this.o.frustumCulled = false; this.o.renderOrder = 5;
  }
  // p : position ; o : { v: vitesse, vie, t: taille, c: couleur, g: gravité, f: frottement, grossit, tourne }
  ajoute(p, o) {
    const q = this.v[this.i]; this.i = (this.i + 1) % this.n;
    Object.assign(q, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, g: 0, f: 0.5, grossit: 0, a: 1, tourne: 0 }, o); q.vie = q.max = o.vie || 1; q.k = new T.Color(o.c || '#ffffff');
    if (o.v) [q.vx, q.vy, q.vz] = o.v;
  }
  pas(dt) {
    const P = this.g.attributes.position.array, C = this.g.attributes.couleur.array, F = this.g.attributes.forme.array;
    for (let i = 0; i < this.n; i++) {
      const q = this.v[i]; if (q.vie <= 0) { F[i * 2 + 1] = F[i * 2] = 0; continue; }
      q.vie -= dt; const r = Math.max(0, 1 - q.f * dt); q.vx *= r; q.vz *= r; q.vy = q.vy * r - q.g * dt;
      if (q.tourne) { const a = q.tourne * dt, x = q.vx; q.vx = x * Math.cos(a) - q.vz * Math.sin(a); q.vz = x * Math.sin(a) + q.vz * Math.cos(a); }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.g > 0 && q.y < 0.03) { q.y = 0.03; q.vy *= -0.35; }
      const l = Math.max(0, q.vie / q.max); P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; C[i * 3] = q.k.r; C[i * 3 + 1] = q.k.g; C[i * 3 + 2] = q.k.b;
      F[i * 2] = q.t * (1 + q.grossit * (1 - l)); F[i * 2 + 1] = q.a * Math.min(1, l * 2.2) * Math.min(1, (1 - l) * 12 + 0.25);
    }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}

export class Scene {
  constructor(toile, etiquettes) {
    this.toile = toile; this.dom = etiquettes;
    const r = this.r = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    this.s = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 1, 0.1, 120);
    this.hemi = new T.HemisphereLight('#dff0ff', '#8a7a60', 1.5); this.s.add(this.hemi);
    const d = this.soleil = new T.DirectionalLight('#fff0d0', 3); d.position.set(-6, 11, 5); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.0006; d.shadow.normalBias = 0.03; d.shadow.radius = 3; this.s.add(d, d.target);
    this.flash = new T.PointLight('#ffffff', 0, 9, 1.6); this.s.add(this.flash);
    this.lum = new Particules(1400, true); this.fum = new Particules(500, false); this.s.add(this.lum.o, this.fum.o);
    this.monde = new T.Group(); this.combat = new T.Group(); this.salon = new T.Group(); this.effets = new T.Group(); this.s.add(this.monde, this.combat, this.salon, this.effets);
    this.anims = []; this.t = 0; this.secousse = 0; this.mode = ''; this.unites = new Map(); this.tuiles = []; this.libre = 0; this.vise = { p: new T.Vector3(), a: 0.3, h: 0.9, d: 15 }; this.vue = { p: new T.Vector3(), a: 0.3, h: 0.9, d: 18 }; this.decale = 0.12; this.decaleVue = 0.12;
    const q = new URLSearchParams(location.search).get('q'); this.fixe = q !== null; this.qualite = q !== null ? +q : 2; this.mesure = { n: 0, t: 0 };
    this.compo = new T.EffectComposer(r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); this.compo.addPass(new T.RenderPass(this.s, this.cam));
    this.bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), 0.55, 0.55, 1.0); this.compo.addPass(this.bloom); this.compo.addPass(new T.OutputPass());
    this.regler(); addEventListener('resize', () => this.regler());
    let avant = performance.now();
    const boucle = m => { requestAnimationFrame(boucle); const dt = Math.min(0.1, (m - avant) / 1000); avant = m; if (!document.hidden) this.image(dt); };
    requestAnimationFrame(boucle);
  }
  regler() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, [0.75, 1, 1.5][this.qualite]);
    this.r.setPixelRatio(pr); this.r.setSize(w, h); this.compo.setPixelRatio(pr); this.compo.setSize(w, h); this.cam.aspect = w / h;
    this.soleil.castShadow = this.qualite > 0; for (const p of [this.lum, this.fum]) p.o.material.uniforms.e.value = h * pr * 1.9;
  }
  // ---------- Temps ----------
  apres(s, f) { this.anims.push({ t: -s, dur: 0, fin: f }); }
  tween(dur, f, { delai = 0, e = DOUX, fin } = {}) { const a = { t: -delai, dur, f, e, fin }; this.anims.push(a); return a; }
  image(dt) {
    this.t += dt;
    for (const a of [...this.anims]) { a.t += dt; if (a.t < 0) continue; const k = a.dur ? Math.min(1, a.t / a.dur) : 1; a.f?.(a.e(k), k); if (k >= 1) { this.anims.splice(this.anims.indexOf(a), 1); a.fin?.(); } }
    this.ambiance(dt); this.animer(dt); this.lum.pas(dt); this.fum.pas(dt); this.flash.intensity *= Math.max(0, 1 - 6 * dt);
    const v = this.vue, c = this.vise, k = 1 - Math.exp(-dt * 3); v.p.lerp(c.p, k); for (const n of ['a', 'h', 'd']) v[n] += (c[n] - v[n]) * k; this.decaleVue += (this.decale - this.decaleVue) * k;
    const a = v.a + Math.sin(this.t * 0.13) * 0.05, s = this.secousse; this.secousse *= Math.max(0, 1 - 5 * dt);
    const ecran = Math.max(1, 1.62 / this.cam.aspect), D = v.d * ecran;
    this.cam.position.set(v.p.x + Math.sin(a) * Math.cos(v.h) * D + (Math.random() - 0.5) * s, v.p.y + Math.sin(v.h) * D + (Math.random() - 0.5) * s, v.p.z + Math.cos(a) * Math.cos(v.h) * D); this.cam.lookAt(v.p);
    this.cam.setViewOffset(innerWidth, innerHeight, innerWidth * this.decaleVue, 0, innerWidth, innerHeight);
    if (this.qualite === 2) this.compo.render(dt); else this.r.render(this.s, this.cam);
    this.placer();
    // baisse la qualité si l'appareil ne suit pas
    if (!this.fixe && this.qualite > 0) { const m = this.mesure; m.n++; m.t += dt; if (m.t > 4) { if (m.n / m.t < 32) { this.qualite--; this.regler(); } m.n = m.t = 0; } }
  }
  cadre(p, a, h, d, dec = 0.12, net) { Object.assign(this.vise, { a, h, d }); this.vise.p.set(...p); this.decale = dec; if (net) { this.vue.p.copy(this.vise.p); Object.assign(this.vue, { a: a + 0.5, h: h + 0.15, d: d * 1.35 }); this.decaleVue = dec; } }
  decor(i) {
    const A = this.amb = AMB[i]; this.s.background?.dispose?.(); this.s.background = ciel(A.h, A.b); this.s.fog = new T.Fog(A.b, 22, 62);
    this.soleil.color.set(A.l); this.hemi.color.set(A.b).lerp(new T.Color('#ffffff'), 0.55); this.hemi.groundColor.set(A.roche); this.hemi.intensity = i >= 4 ? 1.15 : 1.45; this.soleil.intensity = i === 5 ? 2.2 : 3;
  }
  // ---------- Particules d'ambiance ----------
  ambiance(dt) {
    if (!this.amb || !this.mode) return; this.reste = (this.reste || 0) + dt * (this.qualite ? 9 : 4) * (this.mode === 'monde' ? 1.6 : 1);
    const lx = this.mode === 'monde' ? 8 : 6, lz = this.mode === 'monde' ? 5.5 : 6;
    while (this.reste > 1) {
      this.reste--; const p = { x: alea(-lx, lx), y: alea(0.1, 2.6), z: alea(-lz, lz) }, k = this.amb.p;
      if (k === 'pollen') this.lum.ajoute(p, { c: '#fff2a8', t: 0.035, vie: 5, v: [0.25, 0.05, alea(-0.1, 0.1)], f: 0, a: 0.8, tourne: 0.4 });
      if (k === 'lucioles') this.lum.ajoute(p, { c: '#d8ff6a', t: 0.075, vie: 4, v: [alea(-0.25, 0.25), 0.06, alea(-0.25, 0.25)], f: 0, tourne: 1.2 });
      if (k === 'bulles') this.lum.ajoute({ ...p, y: 0.05 }, { c: '#8fe8ff', t: 0.06, vie: 4, v: [alea(-0.05, 0.05), alea(0.25, 0.5), 0], f: 0, a: 0.6 });
      if (k === 'sable') this.fum.ajoute({ ...p, y: alea(0.05, 1) }, { c: '#fbe0ac', t: 0.05, vie: 3, v: [alea(1.2, 2), 0.02, 0.2], f: 0, a: 0.5 });
      if (k === 'braises') this.lum.ajoute({ ...p, y: 0.05 }, { c: pick(['#ff7a2a', '#ffb03a']), t: 0.05, vie: 4, v: [alea(-0.2, 0.2), alea(0.4, 0.9), alea(-0.2, 0.2)], f: 0, tourne: 1 });
      if (k === 'ombres') this.lum.ajoute({ ...p, y: 0.1 }, { c: pick(['#b45aff', '#ff8af0', '#6a5aff']), t: 0.08, vie: 5, v: [alea(-0.15, 0.15), 0.35, alea(-0.15, 0.15)], f: 0, tourne: 0.9 });
    }
  }
  gerbe(p, el, n = 18, f = 1, o = {}) { const C = TEINTE[el] || TEINTE.or; for (let i = 0; i < n * (this.qualite ? 1 : 0.5); i++) { const a = alea(PI * 2), h = alea(0.3, 1), v = alea(0.8, 2.6) * f; this.lum.ajoute(p, { c: pick(C), t: alea(0.05, 0.15) * f ** 0.5, vie: alea(0.35, 0.9), v: [Math.cos(a) * v * (1 - h * 0.5), h * v * 1.25, Math.sin(a) * v * (1 - h * 0.5)], g: 5, f: 1.2, ...o }); } }
  fumee(p, n = 8, c = '#d8d0c4', f = 1) { for (let i = 0; i < n; i++) { const a = alea(PI * 2); this.fum.ajoute({ x: p.x + Math.cos(a) * 0.15, y: p.y + alea(0.25), z: p.z + Math.sin(a) * 0.15 }, { c, t: alea(0.18, 0.34) * f, vie: alea(0.5, 1.1), v: [Math.cos(a) * 0.9 * f, alea(0.2, 0.9), Math.sin(a) * 0.9 * f], f: 2.4, grossit: 1.3, a: 0.55 }); } }
  eclaire(p, c, i = 30) { this.flash.position.set(p.x, p.y + 0.9, p.z); this.flash.color.set(c); this.flash.intensity = i; }
  anneau(p, c, R = 1, dur = 0.5, y = 0.05) {
    const m = new T.Mesh(new T.RingGeometry(0.72, 1, 48), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(1.5), transparent: true, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(p.x, y + (p.y || 0) * 0, p.z); this.effets.add(m);
    this.tween(dur, (e, k) => { m.scale.setScalar(0.1 + R * e); m.material.opacity = (R > 3 ? 0.45 : 1) * (1 - k); }, { e: SORT, fin: () => this.jeter(m) });
  }
  jeter(o) { o.parent?.remove(o); o.traverse(q => { if (q.isMesh && !q.userData.partage && q.material !== MATIERE && q.material !== LUEUR) q.material.dispose(); }); }

  // ---------- Coordonnées ----------
  ici(i, y = 0) { return new T.Vector3(i % 8 - 3.5, y, Math.floor(i / 8) - 3.5); }
  la(i) { const t = this.tuiles[i]; return new T.Vector3(i % G.L - (G.L - 1) / 2, t?.y || 0, Math.floor(i / G.L) - (G.H - 1) / 2); }
  instances(nom, l, parent) { // l : [{ p, r, e }]
    const { mat, lum } = geometrieDecor(nom), M = new T.Matrix4(), q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), e = new T.Vector3();
    for (const [g, m] of [[mat, MATIERE], [lum, LUEUR]]) { if (!g || !l.length) continue; const o = new T.InstancedMesh(g, m, l.length); o.castShadow = o.receiveShadow = m === MATIERE; l.forEach((x, i) => o.setMatrixAt(i, M.compose(x.p, q.setFromAxisAngle(Y, x.r), e.setScalar(x.e)))); parent.add(o); }
  }
  ile(parent, rx, rz, c, y = -0.16) { // socle rocheux flottant
    const g = new T.CylinderGeometry(1, 0.62, 1.7, 26, 5), P = g.attributes.position, h = graine(5);
    for (let i = 0; i < P.count; i++) { const Y = P.getY(i); if (Y < 0.8) { const k = 1 + (Math.sin(P.getX(i) * 9 + Y * 5) + Math.cos(P.getZ(i) * 8 - Y * 3)) * 0.055; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); P.setY(i, Y - (Y < -0.8 ? h() * 0.02 : 0)); } }
    const f = g.toNonIndexed(); f.computeVertexNormals();
    const m = new T.Mesh(f, new T.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true })); m.scale.set(rx, 1.5, rz); m.position.y = y - 1.28; m.receiveShadow = true; parent.add(m); return m;
  }
  vider(g) { for (const o of [...g.children]) { this.jeter(o); } }
  aller(mode) {
    if (this.mode === mode) return false; this.mode = mode; this.monde.visible = mode === 'monde'; this.combat.visible = mode === 'combat'; this.salon.visible = mode === 'salon';
    this.dom.replaceChildren(); this.vider(this.effets); this.anims.length = 0; this.libre = 0; for (const p of [this.lum, this.fum]) p.v.forEach(q => { q.vie = 0; });
    const o = this.soleil.shadow.camera, d = mode === 'monde' ? 12.5 : 7; o.left = o.bottom = -d; o.right = o.top = d; o.near = mode === 'monde' ? -8 : 1; o.far = 36; o.updateProjectionMatrix(); return true;
  }

  // ---------- Salon : les héros autour d'un feu ----------
  afficherSalon(g, sombre = false) {
    const cle = (sombre ? 's' : '') + g.joueurs.map(p => p.cls).join();
    if (this.aller('salon')) { this.cleSalon = null; }
    this.cadre(sombre ? [0, 0.4, -0.2] : [0, 0.62, -0.3], 0.08, 0.36, sombre ? 9.5 : 9, sombre ? 0.12 : -0.22);
    if (cle === this.cleSalon) return; const avant = this.cleSalon?.split(',') || []; this.cleSalon = cle; this.vider(this.salon); this.pion = []; this.decor(sombre ? 5 : 1);
    this.ile(this.salon, 4.1, 4.1, this.amb.roche);
    const sol = new T.Mesh(new T.CylinderGeometry(4.05, 4.1, 0.2, 40), new T.MeshStandardMaterial({ color: this.amb.s, roughness: 0.9 })); sol.position.y = -0.1; sol.receiveShadow = true; this.salon.add(sol);
    const h = graine(3), l = {}; for (let i = 0; i < 60; i++) { const a = h() * PI * 2, r = 2.55 + h() * 1.35; const n = this.amb.d[i % 5]; if (Math.sin(a) * r > 0.6 && (n === 'pin' || n === 'rocher')) continue; (l[n] ||= []).push({ p: new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), r: h() * 6, e: 0.8 + h() * 0.7 }); } for (const n in l) this.instances(n, l[n], this.salon);
    for (let i = 0; i < 5; i++) { const b = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 0.62, 7), new T.MeshStandardMaterial({ color: '#6b4327' })); b.position.set(0, 0.12, 1.15); b.rotation.set(1.15, i * 1.26, 0, 'YXZ'); b.castShadow = true; this.salon.add(b); }
    this.feuCamp = !sombre; this.lampe = new T.PointLight('#ff9a4a', 0, 7, 1.7); this.lampe.position.set(0, 0.9, 1.15); this.salon.add(this.lampe);
    g.joueurs.forEach((p, i) => { const n = g.joueurs.length, a = (i - (n - 1) / 2) * 0.72, m = creerModele(MODELE_DE[G.CLASSES[p.cls].icone] || 'parieur', true); m.position.set(Math.sin(a) * 1.75, 0, 0.95 - Math.cos(a) * 1.45); m.rotation.y = -a * 0.5; const e = m.scale.x * 1.15; this.salon.add(m); const o = { m, phase: i * 1.3, e }; this.pion.push(o);
      if (sombre) { m.rotation.x = -PI / 2.2; m.position.y = 0.2; m.scale.setScalar(e); } else if (avant[i] !== p.cls) { m.scale.setScalar(0.001); this.tween(0.6, x => m.scale.setScalar(Math.max(0.001, x * e)), { e: REBOND }); this.fumee(m.position, 10); this.gerbe(m.position.clone().setY(0.6), G.CLASSES[p.cls].el, 24); sfx('arrivee'); } else m.scale.setScalar(e); });
  }

  // ---------- Carte du monde ----------
  afficherMonde(g) {
    const neuf = this.aller('monde'), gen = g.monde.map(t => t.vu ? t.r + (t.o === 'roc' ? 'x' : '') : '-').join('');
    if (neuf || !this.compatible(g)) this.batirMonde(g);
    const L = G.L, avantPos = this.posGroupe, change = this.genMonde !== gen; this.genMonde = gen; this.dernierG = g;
    let n = 0;
    g.monde.forEach((t, i) => { const q = this.tuiles[i]; if (t.vu && !q.vu) { q.vu = true; this.reveler(g, i, neuf ? 0 : 0.15 + n++ * 0.05, neuf); } if (t.vu) this.objet(g, i, t); });
    if (change && !neuf) sfx('decouverte');
    // Le groupe marche de case en case
    if (this.vedette && !g.ev) { const m = this.vedette.m; this.vedette = null; this.fumee(m.position, 8); this.jeter(m); this.groupe?.position.copy(this.pied(g, g.pos)); }
    const cle = g.joueurs.map(p => p.cls).join();
    if (this.cleGroupe !== cle || neuf) { this.cleGroupe = cle; this.groupe?.parent?.remove(this.groupe); this.groupe = new T.Group(); this.pion = g.joueurs.map((p, i) => { const m = creerModele(MODELE_DE[G.CLASSES[p.cls].icone] || 'parieur', true), k = g.joueurs.length, a = i / k * PI * 2 + 0.6; m.scale.setScalar(m.userData.echelle * 0.62); m.position.set(k > 1 ? Math.cos(a) * 0.2 : 0, 0, k > 1 ? Math.sin(a) * 0.17 : 0); this.groupe.add(m); return { m, phase: i * 1.7 }; }); this.monde.add(this.groupe); this.groupe.position.copy(this.pied(g, g.pos)); this.halo = this.halo || new T.Mesh(new T.RingGeometry(0.4, 0.47, 40), new T.MeshBasicMaterial({ color: new T.Color('#ffd84a').multiplyScalar(1.6), transparent: true, depthWrite: false })); this.halo.rotation.x = -PI / 2; this.halo.position.y = 0.03; this.groupe.add(this.halo); this.posGroupe = g.pos; }
    else if (avantPos !== g.pos) {
      const ch = G.ecart(avantPos, g.pos) > 1 && !G.chemin(g.monde, avantPos, g.pos) ? [g.pos] : G.chemin(g.monde, avantPos, g.pos) || [g.pos], saut = ch.length === 1 && G.ecart(avantPos, g.pos) > 1; this.posGroupe = g.pos;
      if (saut) { const p = this.groupe.position; this.fumee(p, 12); this.gerbe(p, 'or', 20); this.groupe.position.copy(this.pied(g, g.pos)); this.gerbe(this.groupe.position, 'or', 20); sfx('teleport'); }
      else { let de = this.groupe.position.clone(); ch.forEach((i, k) => { const a = de, b = this.pied(g, i); de = b; this.tween(0.26, (e, q) => { this.groupe.position.lerpVectors(a, b, q); this.groupe.position.y += Math.abs(Math.sin(q * PI * 2)) * 0.06; this.marche = 0.2; const r = Math.atan2(b.x - a.x, b.z - a.z); this.pion.forEach(o => { o.m.rotation.y += Math.atan2(Math.sin(r - o.m.rotation.y), Math.cos(r - o.m.rotation.y)) * 0.25; }); }, { delai: k * 0.26, e: x => x, fin: () => { sfx('pas'); this.fum.ajoute(a, { c: '#e8dcc0', t: 0.15, vie: 0.6, v: [0, 0.3, 0], grossit: 1.2, a: 0.4 }); } }); }); }
    }
    const p = this.pied(g, g.pos); this.cadre([p.x * 0.5, 0, p.z * 0.5 + 0.1], 0.0, 0.93, 25, 0.125, neuf);
  }
  compatible(g) { return g.monde.every((t, i) => !this.tuiles[i].vu || t.vu && this.tuiles[i].r === t.r); }
  pied(g, i) { const p = this.la(i), t = g.monde[i]; if (t.o) p.add(new T.Vector3(0.02, 0, 0.3)); return p; }
  batirMonde(g) {
    this.vider(this.monde); this.groupe = null; this.vedette = null; this.decors = new Map(); this.cleGroupe = ''; this.decor(0); this.halo = null; this.s.fog.near = 45; this.s.fog.far = 110; this.soleil.intensity = 2.5; this.hemi.intensity = 1.1;
    const mer = this.mer = new T.Mesh(new T.PlaneGeometry(90, 90, 1, 1), new T.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float t;float n(vec2 p){return sin(p.x*1.7+t*.7)*sin(p.y*2.1-t*.5)+sin((p.x+p.y)*1.1+t*.4)*.7;}void main(){float d=max(abs(u.x)-${(G.L / 2 + 0.2).toFixed(1)},abs(u.y)-${(G.H / 2 + 0.2).toFixed(1)});float w=n(u)+n(u*2.3+3.)*.5;vec3 c=mix(vec3(.13,.55,.62),vec3(.05,.29,.45),smoothstep(0.,7.,d));c+=smoothstep(1.05,1.2,w)*.16;float e=smoothstep(.16,.0,abs(d-.38-sin(t*.9+w)*.1))+smoothstep(.1,.0,abs(d-.85-sin(t*.7+w)*.14))*.5;c=mix(c,vec3(.92,1.,.97),e*.75);gl_FragColor=vec4(c,1.);}` })); mer.rotation.x = -PI / 2; mer.position.y = -0.34; this.monde.add(mer);
    this.tuiles = g.monde.map((_, i) => ({ y: [0.06, 0.02, -0.03, 0.05, 0.13][0] * 0 + graine(i + 3)() * 0.1, vu: false }));
    const nuage = T.mergeGeometries([[0, 0, 0, 0.36], [0.3, -0.06, 0.1, 0.27], [-0.3, -0.05, 0.05, 0.29], [0.05, -0.04, 0.3, 0.26], [0, -0.03, -0.3, 0.27]].map(([x, y, z, r]) => new T.IcosahedronGeometry(r, 2).translate(x, y, z)));
    this.nuages = new T.InstancedMesh(nuage, new T.MeshStandardMaterial({ color: '#d3def2', emissive: '#8fa8d8', emissiveIntensity: 0.12, roughness: 1 }), G.L * G.H); this.nuages.receiveShadow = true; this.nuages.frustumCulled = false; this.monde.add(this.nuages);
    this.tuiles.forEach((q, i) => { q.nuage = 1; q.n = 0.86 + graine(i + 50)() * 0.3; });
    this.sols = new T.InstancedMesh(new T.RoundedBoxGeometry(0.985, 0.5, 0.985, 2, 0.06), new T.MeshStandardMaterial({ roughness: 0.92 }), G.L * G.H); this.sols.receiveShadow = true; this.sols.frustumCulled = false; const zero = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < G.L * G.H; i++) { this.sols.setMatrixAt(i, zero); this.sols.setColorAt(i, new T.Color('#ffffff')); } this.monde.add(this.sols);
  }
  reveler(g, i, delai, net) {
    const t = g.monde[i], q = this.tuiles[i], h = graine(i + 9), R = t.r === 5 ? PLAINE : AMB[t.r], k = q.g = new T.Group(); q.r = t.r; q.props = []; this.monde.add(k);
    this.sols.setColorAt(i, new T.Color(R.s).offsetHSL(0, 0, (h() - 0.5) * 0.06)); this.sols.instanceColor.needsUpdate = true;
    if (t.o === 'roc') this.planter(q, t.r === 1 || t.r === 5 ? 'rocher' : 'montagne', 0, 0, h() * 6, 1.08);
    for (let j = 0; j < (t.o ? 2 : 4); j++) { const a = h() * PI * 2, r = 0.36 + h() * 0.08, n = R.d[Math.floor(h() * R.d.length)], rot = h() * 6, e = (n === 'pin' ? 0.62 : 0.72) * (0.8 + h() * 0.4); if (n !== 'rocher') this.planter(q, n, Math.cos(a) * r, Math.sin(a) * r - (t.o ? 0.08 : 0), rot, e); }
    if (net) { q.nuage = 0; this.hauteur(i, 0); return; }
    this.hauteur(i, -1.4); this.tween(0.7, e => this.hauteur(i, -1.4 + 1.4 * e), { delai, e: REBOND }); this.tween(0.55, e => { q.nuage = 1 - e; }, { delai, fin: () => this.lum.ajoute(this.la(i), { c: '#ffffff', t: 0.4, vie: 0.5, a: 0.5 }) });
  }
  // Tous les décors d'une même sorte sont dessinés d'un seul coup, pour rester fluide sur une grande carte.
  planter(q, nom, x, z, r, e) {
    let d = this.decors.get(nom);
    if (!d) { const { mat, lum } = geometrieDecor(nom); d = { n: 0, l: [[mat, MATIERE], [lum, LUEUR]].filter(([g]) => g).map(([g, m]) => { const o = new T.InstancedMesh(g, m, G.L * G.H * 2); o.count = 0; o.castShadow = o.receiveShadow = m === MATIERE; o.frustumCulled = false; this.monde.add(o); return o; }) }; this.decors.set(nom, d); }
    if (d.n >= G.L * G.H * 2) return; q.props.push({ d, k: d.n++, x, z, r, e }); d.l.forEach(o => { o.count = d.n; });
  }
  hauteur(i, dy) {
    const q = this.tuiles[i], p = this.la(i), M = this.m4 ||= new T.Matrix4(), Q = this.q4 ||= new T.Quaternion(), v = this.v4 ||= new T.Vector3(), e = this.e4 ||= new T.Vector3(), Y = this.Y ||= new T.Vector3(0, 1, 0); p.y += dy; q.g.position.copy(p);
    this.sols.setMatrixAt(i, M.makeTranslation(p.x, p.y - 0.25, p.z)); this.sols.instanceMatrix.needsUpdate = true;
    for (const o of q.props) { M.compose(v.set(p.x + o.x, p.y, p.z + o.z), Q.setFromAxisAngle(Y, o.r), e.setScalar(o.e)); o.d.l.forEach(m => { m.setMatrixAt(o.k, M); m.instanceMatrix.needsUpdate = true; }); }
  }
  // Rencontre : la caméra s'approche et le personnage apparaît à côté du groupe.
  afficherEvenement(g, nom) {
    if (g.ev.id === 'couloir') { if (this.mode !== 'combat') return this.afficherSalon(g); if (!this.pause) { this.pause = true; this.dom.replaceChildren(); this.cadre([0, 0.3, 1.6], 0.2, 0.6, 12, 0.14); for (const o of this.unites.values()) { o.ko = false; o.cap = 0.3; } } return; }
    this.afficherMonde(g); const p = this.la(g.pos); this.cadre([p.x + 0.1, 0.45, p.z], 0.1, 0.42, 5.4, 0.14); if (!this.vedette) this.groupe.position.set(p.x - 0.42, p.y, p.z + 0.12);
    if (this.vedette?.nom === nom && this.vedette.m.parent) return; if (this.vedette) this.jeter(this.vedette.m);
    const m = creerModele(nom, true), q = this.tuiles[g.pos], e = m.scale.x * 0.95; if (q.obj) q.obj.visible = false; m.position.set(p.x + 0.45, p.y, p.z - 0.02); m.rotation.y = -0.2; this.monde.add(m); this.vedette = { m, nom, phase: 1 }; this.tween(0.6, x => m.scale.setScalar(Math.max(0.01, e * x)), { e: REBOND }); this.fumee(m.position, 10); this.gerbe(m.position.clone().setY(0.6), 'or', 24); sfx('arrivee');
  }
  objet(g, i, t) {
    const q = this.tuiles[i], R = G.REGIONS[t.r], servi = t.pris?.length >= g.joueurs.length, ouvert = t.o === 'donjon' && g.ouvert[t.r], cle = `${t.o}${servi}${ouvert}${G.hostile(t) ? G.niveau(g, t.r, t.o === 'elite') : ''}`;
    if (q.cle === cle) return; const premiere = q.cle === undefined; q.cle = cle; if (q.obj) { this.jeter(q.obj); q.obj = null; } q.eti?.remove(); q.eti = null; q.anime = null;
    if (!t.o || t.o === 'roc') return;
    const o = q.obj = new T.Group(); q.g.add(o);
    const nom = G.hostile(t) ? MODELE_DE[R.m[t.m || 0][0]] : t.o === 'gisement' ? 'gis_' + R.res : t.o, m = creerModele(nom); o.add(m); m.scale.multiplyScalar({ ville: 1.35, donjon: 0.92, monstre: 0.72, elite: 0.95, coffre: 0.85, autel: 0.82, gisement: 0.85 }[t.o] || 0.8); m.rotation.y = 0.2;
    if (G.hostile(t)) { q.anime = m; const e = document.createElement('b'); e.className = 'niveau' + (t.o === 'elite' ? ' elite' : '') + (G.niveau(g, t.r, t.o === 'elite') > g.reliques.length + 2 ? ' fort' : ''); e.textContent = G.niveau(g, t.r, t.o === 'elite'); this.dom.append(e); q.eti = e; }
    if (t.o === 'elite') { const a = new T.Mesh(new T.RingGeometry(0.4, 0.46, 32), new T.MeshBasicMaterial({ color: new T.Color('#c05aff').multiplyScalar(1.7), transparent: true })); a.rotation.x = -PI / 2; a.position.y = 0.02; o.add(a); }
    if (t.o === 'autel' && !servi) { const a = new T.Mesh(new T.OctahedronGeometry(0.12), new T.MeshBasicMaterial({ color: new T.Color(G.ELEMENTS[t.el].c).multiplyScalar(2) })); a.position.y = 0.48; o.add(a); q.gemme = a; } else q.gemme = null;
    if (t.o === 'donjon' && !ouvert) { const b = creerModele('porte'); b.scale.setScalar(0.92); b.rotation.y = 0.2; b.position.z = 0.02; o.add(b); }
    if (servi) o.traverse(x => { if (x.isMesh) { x.material = x.material.clone(); if (x.material.color) x.material.color.set('#8a8a90'); } });
    if (!premiere && !servi) { o.scale.setScalar(0.01); this.tween(0.5, e => o.scale.setScalar(Math.max(0.01, e)), { e: REBOND }); }
  }

  // ---------- Combat ----------
  afficherCombat(c) {
    const cle = c.uid; this.pause = false;
    if (this.aller('combat') || cle !== this.cleCombat) { this.cleCombat = cle; this.batirCombat(c); }
    this.jouer(c, c.fx, c);
  }
  batirCombat(c) {
    this.vider(this.combat); this.dom.replaceChildren(); this.trophee = null; this.unites.clear(); this.poses = new Map(); this.vu = null; this.tour = 0; this.intro = this.t + 0.9; const i = c.type === 'final' ? 5 : c.region; this.decor(i); let A = this.amb; const dj = c.donjon !== null; this.terrain = new Map();
    if (dj) { const n = x => '#' + new T.Color(x).lerp(new T.Color('#4f4860'), 0.55).getHexString(); A = this.amb = { ...A, s: n(A.s), f: n(A.f), roche: '#2f2838', p: i === 4 ? 'braises' : 'ombres' }; this.s.background = ciel('#07050d', '#2a1f3a'); this.s.fog = new T.Fog('#1a1326', 20, 48); this.soleil.intensity = 1.5; this.soleil.color.set('#c8b8ff'); this.hemi.intensity = 0.95; }
    this.ile(this.combat, 7.4, 7.4, A.roche); const sol = new T.Mesh(new T.CylinderGeometry(7.35, 7.4, 0.2, 48), new T.MeshStandardMaterial({ color: new T.Color(A.f).multiplyScalar(0.8), roughness: 0.95 })); sol.position.y = -0.17; sol.receiveShadow = true; this.combat.add(sol);
    const g = new T.RoundedBoxGeometry(0.965, 0.26, 0.965, 2, 0.05), d = this.dalles = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: 0.88 }), 64), M = new T.Matrix4(), h = graine(c.murs.join('') | 0), k = new T.Color(); d.receiveShadow = true;
    for (let j = 0; j < 64; j++) { const p = this.ici(j); d.setMatrixAt(j, M.makeTranslation(p.x, -0.13 + (h() - 0.5) * 0.02, p.z)); d.setColorAt(j, k.set((j + (j >> 3)) % 2 ? A.f : A.s).offsetHSL(0, 0, (h() - 0.5) * 0.035)); } this.combat.add(d);
    this.instances('mur', c.murs.map(j => ({ p: this.ici(j), r: Math.floor(h() * 4) * PI / 2, e: 1 })), this.combat);
    if (dj) { const l = []; for (let j = 0; j < 14; j++) { const a = j / 14 * PI * 2 + 0.22, x = Math.cos(a) * 6, z = Math.sin(a) * 6; if (z > 3.2) continue; l.push({ p: new T.Vector3(x, -0.07, z), r: Math.atan2(-x, -z), e: 1.15 }); } this.instances('colonne', l, this.combat); for (const x of [-5, 5]) { const f = new T.PointLight('#ff9a4a', 17, 11, 1.6); f.position.set(x, 1.8, -3.6); this.combat.add(f); } }
    const l = {}; for (let j = 0; j < (dj ? 0 : 95); j++) { const a = h() * PI * 2, r = 5.9 + h() * 1.25, n = A.d[j % 5], x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) < 4.4 || (z > 3.4 && (n === 'pin' || n === 'rocher'))) continue; (l[n] ||= []).push({ p: new T.Vector3(x, -0.07, z), r: h() * 6, e: (0.9 + h() * 0.9) * (n === 'brulot' ? 1.7 : 1) }); } for (const n in l) this.instances(n, l[n], this.combat);
    if (!dj && (i === 2 || i === 4)) for (let j = 0; j < 13; j++) { // mares ou lave autour du terrain
      const a = h() * PI * 2, r = 5.95 + h() * 0.85, m = new T.Mesh(new T.CircleGeometry(0.3 + h() * 0.45, 18), i === 4 ? new T.MeshBasicMaterial({ color: new T.Color('#ff5a1a').multiplyScalar(2.1) }) : new T.MeshStandardMaterial({ color: '#2f7f94', roughness: 0.12, metalness: 0.3 })); m.rotation.x = -PI / 2; m.scale.y = 0.7; m.position.set(Math.cos(a) * r, -0.062, Math.sin(a) * r); if (Math.max(Math.abs(m.position.x), Math.abs(m.position.z)) > 4.7) this.combat.add(m);
    }
    this.zones = []; for (let j = 0; j < 64; j++) { const z = new T.Mesh(this.planZone ||= new T.PlaneGeometry(0.92, 0.92), new T.MeshBasicMaterial({ color: new T.Color('#ff3a2a').multiplyScalar(1.3), transparent: true, opacity: 0, depthWrite: false })); z.rotation.x = -PI / 2; const p = this.ici(j, 0.012); z.position.copy(p); z.visible = false; this.combat.add(z); this.zones.push(z); }
    if (!dj) this.nuagesLoin(); this.cadre([0, 0, -0.35], 0.3, 0.84, 18.2, 0.125, true);
  }
  nuagesLoin() { // bancs de nuages sous l'île
    const l = [], h = graine(8), g = T.mergeGeometries([[0, 0, 0, 1], [1.1, -0.2, 0.2, 0.75], [-1.1, -0.15, 0.1, 0.8], [0.3, -0.1, 0.8, 0.7]].map(([x, y, z, r]) => new T.IcosahedronGeometry(r, 2).translate(x, y, z)));
    const o = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: new T.Color(this.amb.b).multiplyScalar(0.8), roughness: 1 }), 26), M = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3();
    for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2 + h() * 0.3, r = 10.5 + h() * 9; o.setMatrixAt(i, M.compose(new T.Vector3(Math.cos(a) * r, -6.5 - h() * 3.5, Math.sin(a) * r), q.identity(), s.setScalar(0.9 + h() * 1.3))); } this.combat.add(o);
  }
  creerUnite(u) {
    const m = creerModele(MODELE_DE[u.icone] || 'parieur', true), g = new T.Group(); g.add(m); this.combat.add(g); if (u.boss) m.scale.multiplyScalar(u.icone === '👁️' ? 1.5 : 1.35); if (u.chef) m.scale.multiplyScalar(1.3); if (u.camp === 'n') m.scale.multiplyScalar(0.95); if (u.camp === 'j' && !u.inv) m.scale.multiplyScalar(1.05);
    const cercle = new T.Mesh(this.geoCercle ||= new T.RingGeometry(0.37, 0.43, 36), new T.MeshBasicMaterial({ color: new T.Color(u.inv ? '#7fe08a' : u.camp === 'j' ? '#5ac8ff' : '#ff5a4a').multiplyScalar(1.25), transparent: true, opacity: 0.9, depthWrite: false })); cercle.rotation.x = -PI / 2; cercle.position.y = 0.02; if (u.boss) cercle.scale.setScalar(1.25); if (u.camp !== 'n') g.add(cercle);
    const e = document.createElement('div'); e.className = `eti ${u.camp}${u.boss ? ' boss' : ''}`; this.dom.append(e);
    const o = { u, g, m, cercle, e, pos: u.pos, phase: alea(6), cap: u.camp === 'j' ? PI - 0.55 : 0.32, base: m.scale.x, geste: 0, choc: 0, marche: 0, h: new T.Box3().setFromObject(m).max.y }; g.position.copy(this.ici(u.pos)); m.rotation.y = o.cap; this.unites.set(u.id, o); return o;
  }
  // Rejoue les événements nouveaux, dans l'ordre, puis met les unités à jour.
  jouer(c, liste, etat) {
    const premier = this.vu === null, max = liste.at(-1)?.id || 0, nouveaux = premier ? [] : liste.filter(f => f.id > this.vu); this.vu = Math.max(this.vu || 0, max);
    let t = Math.max(0, Math.min(1.1, this.libre - this.t)); const debut = t, bond = new Set(), glisse = new Set(), morts = new Map();
    for (const f of nouveaux) { if (f.k === 'bond') bond.add(f.u); if (f.k === 'glisse') glisse.add(f.u); }
    // Déplacements à pied : tout de suite
    const marche = new Map();
    if (etat) for (const u of etat.unites) {
      let o = this.unites.get(u.id);
      if (!o) { o = this.creerUnite(u); if (premier) { const p = o.g.position.clone(), d = 0.2 + this.unites.size * 0.09; o.g.position.y = 7; this.tween(0.5, x => { o.g.position.y = 7 * (1 - x) ; }, { delai: d, e: x => x * x, fin: () => { this.fumee(p, 9); o.choc = 0.25; this.secousse = u.boss ? 0.5 : Math.max(this.secousse, 0.06); sfx(u.boss ? 'boss' : 'atterrit'); } }); } else { o.m.scale.setScalar(0.001); o.neuf = true; } continue; }
      if (o.pos !== u.pos && !bond.has(u.id) && !glisse.has(u.id)) { const ch = G.cheminCombat(etat, o.pos, u.pos), pas = Math.min(0.15, 0.6 / ch.length); let de = this.ici(o.pos); ch.forEach((i, k) => { const a = de, b = this.ici(i); de = b; this.tween(pas, (x, q) => { o.g.position.lerpVectors(a, b, q); o.g.position.y = Math.sin(q * PI) * 0.1; o.marche = 0.15; o.cap = Math.atan2(b.x - a.x, b.z - a.z); }, { delai: k * pas, e: x => x, fin: () => { sfx('pas', b.x / 5); this.fum.ajoute(a, { c: '#e8dcc0', t: 0.14, vie: 0.5, v: [0, 0.3, 0], grossit: 1, a: 0.35 }); } }); }); marche.set(u.id, ch.length * pas); this.apres(ch.length * pas + 0.5, () => { o.cap = u.camp === 'j' ? PI - 0.55 : 0.32; }); o.pos = u.pos; }
    }
    const empile = {};
    for (const f of nouveaux) {
      const p = this.ici(f.pos), o = f.u && this.unites.get(f.u);
      if (f.k === 'sort' || f.k === 'attaque') {
        t = Math.max(t, marche.get(f.u) || 0); const a = this.ici(f.de), d = G.dist(f.de, f.pos), vol = f.pos === f.de ? 0.22 : d <= 1 ? 0.2 : 0.2 + d * 0.045; const q = t;
        this.apres(q, () => { if (o) this.geste(o, f, a, p, d); this.lancer(f, a, p, d, vol); }); t += vol + (f.carte === 'meteore' ? 0.25 : 0);
        this.apres(t, () => this.impact(f, p, d));
      } else if (f.k === 'mort') { morts.set(f.u, t); const q = this.unites.get(f.u); if (q) this.apres(t + 0.12, () => this.mourir(q)); }
      else if (f.k === 'bond') this.apres(t, () => { if (!o) return; const a = o.g.position.clone(), b = this.ici(f.pos); this.gerbe(a.setY(0.5), 'ombre', 14); this.anneau(a, '#c08aff', 0.7); o.g.position.copy(b); o.pos = f.pos; this.gerbe(b.clone().setY(0.5), 'ombre', 14); this.anneau(b, '#c08aff', 0.7); sfx('teleport'); });
      else if (f.k === 'glisse') this.apres(t, () => { const u = etat?.unites.find(x => x.id === f.u); if (!o || !u) return; const a = o.g.position.clone(), b = this.ici(u.pos); o.pos = u.pos; this.tween(0.28, x => { o.g.position.lerpVectors(a, b, x); this.fum.ajoute(o.g.position, { c: '#e8dcc0', t: 0.18, vie: 0.5, v: [0, 0.4, 0], grossit: 1, a: 0.35 }); }, { e: SORT, fin: () => { o.choc = 0.15; } }); sfx('glisse'); });
      else if (f.k === 'boum') { this.apres(t, () => this.explosion(p, f.el)); t += 0.16; }
      else if (f.k === 'invoc') this.apres(t, () => this.cercleMagique(p, '#7fe08a'));
      else if (f.k === 'arc') this.apres(t, () => this.foudre(p, 0.5));
      else if (f.k === 'phase') { t += 0.3; this.apres(t, () => { const C = '#ff5a4a'; this.eclaire(p, C, 90); this.secousse = 0.6; this.anneau(p, C, 6, 1.1); this.anneau(p, '#ffd84a', 4, 0.8); this.gerbe(p.clone().setY(0.6), 'ombre', 70, 2); sfx('boss'); }); t += 0.5; continue; }
      else if (f.k === 'piege') this.apres(t, () => { this.gerbe(p.setY(0.2), 'terre', 16); sfx('piege', p.x / 5); this.secousse = 0.12; });
      if (f.t && f.k !== 'phase') { const n = empile[f.pos] = (empile[f.pos] || 0) + 1; this.apres(t + n * 0.05 - 0.05, () => this.texte(f, p, n)); }
    }
    this.libre = this.t + t + 0.1;
    if (etat) this.apres(t, () => this.synchro(etat, morts));
    if (etat && this.tour !== etat.tour + etat.aqui) { this.tour = etat.tour + etat.aqui; }
  }
  synchro(c) {
    const ids = new Set(c.unites.map(u => u.id));
    for (const [id, o] of this.unites) if (!ids.has(id) && !o.mort) this.mourir(o);
    for (const u of c.unites) {
      const o = this.unites.get(u.id); if (!o) continue; o.u = u;
      if (o.neuf) { o.neuf = false; this.tween(0.5, x => o.m.scale.setScalar(Math.max(0.001, o.base * x)), { e: REBOND }); }
      if (o.pos !== u.pos) { o.pos = u.pos; o.g.position.copy(this.ici(u.pos)); }
      const ko = u.pv <= 0; if (ko !== !!o.ko) { o.ko = ko; if (!ko) { this.gerbe(this.ici(u.pos, 0.4), 'vie', 40); sfx('releve'); } }
      const op = u.bonus?.invisible ? 0.3 : 1; o.m.userData.mat.transparent = op < 1; o.m.userData.mat.opacity = op; o.m.userData.mat.needsUpdate = o.op !== op; o.op = op;
      // bulle de bouclier
      if (u.bou > 0 && !o.bulle) { o.bulle = new T.Mesh(this.geoBulle ||= new T.SphereGeometry(0.62, 24, 18), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 n,v,p;void main(){p=position;vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 n,v,p;uniform float t;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.4);float b=smoothstep(.9,1.,sin(p.y*16.-t*3.))*.12;gl_FragColor=vec4(vec3(.35,.75,1.)*(f+b),f+b);}' })); o.bulle.position.y = o.h * 0.48; o.bulle.scale.set(1, Math.max(1, o.h * 0.85), 1); o.g.add(o.bulle); } else if (!u.bou && o.bulle) { o.g.remove(o.bulle); o.bulle = null; }
      if (o.bulle && u.boss) o.bulle.scale.setScalar(1.5);
      if (u.masque !== o.masque) { o.masque = u.masque; }
      this.etiquette(o, c);
    }
    this.poserTerrain(c);
    // cases visées, bombes et pièges
    const z = new Set(c.unites.flatMap(u => (u.intents || []).flatMap(i => i.cases || []))); this.zones.forEach((m, i) => { m.visible = z.has(i); });
    const poses = new Map([...c.bombes.map(b => ['b' + b.pos, b]), ...c.pieges.map(b => ['p' + b.pos, b])]);
    for (const [k, o] of this.poses) if (!poses.has(k)) { this.jeter(o.g); o.e?.remove(); this.poses.delete(k); }
    for (const [k, b] of poses) { let o = this.poses.get(k); if (!o) { const g = creerModele(k[0] === 'b' ? 'bombe' : 'piege'); g.position.copy(this.ici(b.pos)); this.combat.add(g); o = { g, bombe: k[0] === 'b' }; if (o.bombe) { o.e = document.createElement('b'); o.e.className = 'niveau bombe'; this.dom.append(o.e); } this.poses.set(k, o); this.tween(0.4, x => { g.position.y = (1 - x) * 1.2; g.scale.setScalar(0.3 + 0.7 * x); }, { e: REBOND }); sfx('pose'); } if (o.e) o.e.textContent = b.deg; if (o.bombe) o.ech = 0.85 + b.age * 0.15; }
  }
  etiquette(o, c) {
    const u = o.u; if (u.camp === 'n') { o.e.innerHTML = ''; return; } const but = (u.intents || []).map(i => this.intention(c, i)).join('');
    o.e.innerHTML = `${but ? `<div class="buts">${but}</div>` : ''}<div class="etats">${u.boss ? '◆'.repeat(u.phase) + '◇'.repeat(3 - u.phase) + ' ' : ''}${this.etats(u)}</div><div class="vie"><i style="width:${100 * u.pv / u.max}%"></i><b>${u.pv <= 0 ? 'K.-O.' : u.pv}${u.bou ? ` <em>+${u.bou}</em>` : ''}</b>${u.el ? `<span class="el">${G.ELEMENTS[u.el]?.i || ''}</span>` : ''}</div>`;
  }
  // Terrain : eau, lave, herbes… créé et retiré au fil du combat
  poserTerrain(c) {
    for (const [i, o] of this.terrain) if (c.sol[i]?.t !== o.t) { this.terrain.delete(i); const g = o.g; if (o.t === 'herbes' || o.t === 'ronces') { this.tween(0.4, (e, k) => g.scale.setScalar(1 - k + 0.001), { fin: () => this.jeter(g) }); } else this.jeter(g); }
    for (const i in c.sol) { if (this.terrain.has(i)) continue; const t = c.sol[i].t, g = new T.Group(), p = this.ici(+i); g.position.copy(p); this.combat.add(g); this.terrain.set(i, { t, g });
      if (t === 'herbes' || t === 'ronces') { const m = creerModele(t === 'herbes' ? 'hautes' : 'ronces'); m.rotation.y = i * 1.3; g.add(m); }
      if (t !== 'herbes') { const m = new T.Mesh(this.geoSol ||= new T.PlaneGeometry(0.965, 0.965), this.matiereSol(t)); m.userData.partage = true; m.rotation.x = -PI / 2; m.position.y = 0.008; g.add(m); }
      if (this.tour) { g.scale.setScalar(0.01); this.tween(0.45, e => g.scale.setScalar(Math.max(0.01, e)), { e: REBOND }); this.fumee(p, 3, { lave: '#6a5a58', feu: '#6a5a58', eau: '#c8f2ff', ronces: '#7f8a5a' }[t] || '#e8d8b0'); }
    }
  }
  matiereSol(t) {
    this.tempsSol ||= { value: 0 }; this.matSol ||= {};
    const c = { // couleur en fonction de la position p, du bruit n et du temps t
      eau: 'c=mix(vec3(.05,.3,.45),vec3(.2,.62,.75),n);c+=smoothstep(.78,.9,n)*.45;a=.86;',
      lave: 'float v=smoothstep(.42,.6,n);c=mix(vec3(1.25,.3,.03),vec3(.16,.035,.03),v);c+=smoothstep(.42,.25,n)*vec3(.6,.42,.06);',
      feu: 'c=mix(vec3(.12,.05,.04),vec3(1.4,.4,.05),smoothstep(.5,.75,n));a=.9;',
      ronces: 'c=vec3(.16,.13,.07);a=.45*smoothstep(1.,.5,l);',
      sable: 'float s=sin(atan(q.y,q.x)*2.+l*9.-t*2.2)*.5+.5;c=mix(vec3(.62,.42,.2),vec3(.9,.7,.4),s);c*=mix(.45,1.,smoothstep(0.,.55,l));a=smoothstep(1.02,.9,l);',
      rune: 'float r=smoothstep(.07,.0,abs(l-.78))+smoothstep(.05,.0,abs(l-.6))+smoothstep(.09,.0,abs(fract(atan(q.y,q.x)*.955+t*.12)-.5)*l)*step(l,.6)*step(.15,l);c=vec3(1.7,1.2,.25);a=clamp(r,0.,1.)*(.75+.25*sin(t*3.))+.12*step(l,.8);' }[t];
    return this.matSol[t] ||= new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.tempsSol }, vertexShader: 'varying vec2 u,w;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec2 u,w;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float b(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec2 q=u*2.-1.;float l=length(q),a=1.;vec2 p=w*2.6;float n=b(p+vec2(t*.35,t*.2))*.6+b(p*2.1-vec2(t*.3,-t*.25))*.4;vec3 c;${c}gl_FragColor=vec4(c,a);#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`.replace(/#include/g, '\n#include') });
  }
  // ---------- Gestes ----------
  geste(o, f, a, b, d) {
    if (f.pos !== f.de) o.cap = Math.atan2(b.x - a.x, b.z - a.z); o.geste = 1;
    if (d === 1 && f.b !== 'vide' && f.b !== 'allie') { const v = b.clone().sub(a).multiplyScalar(0.45); this.tween(0.34, (e, k) => { const s = k < 0.45 ? SORT(k / 0.45) : 1 - DOUX((k - 0.45) / 0.55); o.elan = v.clone().multiplyScalar(s); }, { e: x => x, fin: () => { o.elan = null; } }); }
    this.apres(0.75, () => { o.cap = o.u.camp === 'j' ? PI - 0.55 : 0.32; });
  }
  mourir(o) {
    if (o.mort) return; if (o.u.camp === 'j' && !o.u.inv) { o.ko = true; o.choc = 0.4; sfx('ko'); return; }
    o.mort = true; o.e.remove(); this.unites.delete(o.u.id); const p = o.g.position.clone(), b = o.u.boss; sfx(b ? 'mortBoss' : 'mort', p.x / 5);
    this.combat.attach(o.g); const x0 = o.m.scale.x; o.m.userData.mat.emissive.set('#ffffff'); this.tween(b ? 1.3 : 0.45, (e, k) => { o.m.scale.set(x0 * (1 + e * 0.35) * (1 - k * k), x0 * (1 - k) + 0.001, x0 * (1 + e * 0.35) * (1 - k * k)); o.m.rotation.y += 0.25; o.m.userData.mat.emissiveIntensity = k; if (b && Math.random() < 0.5) { this.explosion(p.clone().add(new T.Vector3(alea(-0.6, 0.6), 0, alea(-0.6, 0.6))), 'ombre', 0.5); } }, { fin: () => { this.jeter(o.g); this.fumee(p, 14, '#e8dcf4', 1.2); this.gerbe(p.setY(0.4), b ? 'or' : 'ombre', b ? 90 : 26, b ? 1.8 : 1); if (b) { this.eclaire(p, '#ffe08a', 90); this.secousse = 0.7; this.anneau(p, '#ffd84a', 5, 1); } } });
  }
  lancer(f, a, b, d, vol) {
    const C = TEINTE[f.el] || TEINTE.ombre, n = STYLE[f.carte]; sfx(f.k === 'attaque' ? (d <= 1 ? 'coup' : 'tir') : 'sort_' + f.el, a.x / 5);
    const h = 0.55; if (f.k === 'sort') { this.anneau(a, C[0], 0.75, 0.45); for (let i = 0; i < 10; i++) { const r = alea(PI * 2); this.lum.ajoute({ x: a.x + Math.cos(r) * 0.4, y: 0.05, z: a.z + Math.sin(r) * 0.4 }, { c: pick(C), t: 0.09, vie: 0.5, v: [0, alea(1.2, 2.4), 0], f: 1 }); } }
    if (f.pos === f.de || f.b === 'bete') return;
    if (n === 'ciel') { const g = new T.Mesh(new T.IcosahedronGeometry(0.42, 1), new T.MeshBasicMaterial({ color: new T.Color('#ff7a2a').multiplyScalar(2.2) })); this.effets.add(g); this.tween(vol + 0.25, x => { g.position.set(b.x - 4 * (1 - x), 8 * (1 - x) + 0.2, b.z - 3 * (1 - x)); g.rotation.x += 0.3; for (let i = 0; i < 3; i++) this.lum.ajoute(g.position, { c: pick(TEINTE.feu), t: alea(0.25, 0.5), vie: 0.5, v: [alea(-0.4, 0.4), alea(0.4), alea(-0.4, 0.4)], f: 1 }); }, { e: x => x * x, fin: () => this.jeter(g) }); return; }
    if (n === 'foudre') return;
    if (d <= 1 || n === 'lame') return;
    let g, tete;
    if (n === 'fleche') { g = new T.Group(); const m = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.5, 6), new T.MeshBasicMaterial({ color: '#fff0cc' })), q = new T.Mesh(new T.ConeGeometry(0.05, 0.15, 6), new T.MeshBasicMaterial({ color: new T.Color(C[0]).multiplyScalar(1.8) })); m.rotation.x = q.rotation.x = PI / 2; q.position.z = 0.3; g.add(m, q); }
    else if (n === 'cartes') { g = new T.Group(); for (let i = 0; i < 3; i++) { const m = new T.Mesh(new T.BoxGeometry(0.2, 0.28, 0.01), new T.MeshBasicMaterial({ color: ['#ffffff', '#ff6a5a', '#ffd84a'][i] })); m.position.set((i - 1) * 0.22, 0, -i * 0.12); m.rotation.y = i; g.add(m); } tete = 14; }
    else if (n === 'bombe') { g = creerModele('bombe'); tete = 6; }
    else { g = new T.Mesh(new T.IcosahedronGeometry(f.k === 'attaque' ? 0.12 : 0.15, 1), new T.MeshBasicMaterial({ color: new T.Color(C[0]).multiplyScalar(1.9) })); }
    this.effets.add(g); g.lookAt(b.clone().sub(a)); const arc = n === 'fleche' ? 0.35 : n === 'bombe' ? 1.7 : 0.7;
    this.tween(vol, x => { g.position.set(a.x + (b.x - a.x) * x, h + Math.sin(x * PI) * arc, a.z + (b.z - a.z) * x); if (tete) g.rotation.y += tete * 0.03; else if (n === 'fleche') { g.lookAt(b.x, h + Math.sin(Math.min(1, x + 0.1) * PI) * arc, b.z); } if (n !== 'bombe') for (let i = 0; i < 2; i++) this.lum.ajoute(g.position, { c: pick(C), t: alea(0.07, 0.17), vie: 0.35, v: [alea(-0.4, 0.4), alea(-0.2, 0.5), alea(-0.4, 0.4)], f: 1, tourne: f.el === 'air' ? 8 : 0 }); }, { e: x => x, fin: () => this.jeter(g) });
  }
  impact(f, p, d) {
    const n = STYLE[f.carte], z = f.z || 0, C = TEINTE[f.el] || TEINTE.ombre, q = p.clone().setY(0.45);
    if (f.b === 'allie' || f.b === 'bete' || f.b === 'vide' || f.b === 'tous') { this.anneau(p, C[1], 0.8, 0.6); for (let i = 0; i < 16; i++) { const r = i / 16 * PI * 2; this.lum.ajoute({ x: p.x + Math.cos(r) * 0.45, y: 0.05, z: p.z + Math.sin(r) * 0.45 }, { c: pick(C), t: 0.11, vie: 0.9, v: [Math.cos(r) * -0.2, alea(1, 2), Math.sin(r) * -0.2], f: 0.6, tourne: 3 }); } if (f.carte === 'finale' || f.carte?.startsWith('m')) this.confettis(p, 14); return; }
    if (n === 'foudre') { this.foudre(p); if (z) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.apres(alea(0.15), () => this.foudre(p.clone().add(new T.Vector3(x, 0, y)), 0.6)); }
    if (n === 'lame' || d <= 1 && f.k === 'attaque') this.balafre(q, C);
    if (n === 'tornade') this.tornade(p, C);
    this.eclaire(p, C[0], z ? 55 : 26); this.secousse = Math.max(this.secousse, z ? 0.25 : 0.1); sfx('impact_' + (f.el || 'ombre'), p.x / 5, z ? 1.2 : 0.9);
    const cases = z ? [...Array(64).keys()].map(i => this.ici(i)).filter(v => Math.abs(v.x - p.x) + Math.abs(v.z - p.z) <= z + 0.1) : [p];
    for (const v of cases) {
      const w = v.clone().setY(0.35);
      if (f.el === 'feu') { this.gerbe(w, 'feu', 20, 1.1, { g: -1.4, f: 2 }); this.fumee(v, 4, '#6a5a58'); }
      else if (f.el === 'eau') { this.gerbe(w, 'eau', 24, 1.25, { g: 9 }); this.anneau(v, '#8fe8ff', 0.75, 0.55); }
      else if (f.el === 'terre') { this.cailloux(v, 7); this.fumee(v, 6, '#c9a878'); }
      else if (f.el === 'air') { for (let i = 0; i < 20; i++) { const r = alea(PI * 2); this.lum.ajoute({ x: v.x + Math.cos(r) * 0.3, y: alea(0.1, 0.9), z: v.z + Math.sin(r) * 0.3 }, { c: pick(C), t: 0.09, vie: 0.6, v: [-Math.sin(r) * 3, alea(0.3, 1.2), Math.cos(r) * 3], f: 1.4, tourne: 9 }); } }
      else this.gerbe(w, 'ombre', 22, 1.2);
    }
    this.anneau(p, C[0], z ? z + 1.1 : 0.8, z ? 0.6 : 0.4);
  }
  explosion(p, el = 'feu', f = 1) {
    this.eclaire(p, TEINTE[el][0], 45 * f); this.secousse = Math.max(this.secousse, 0.4 * f); sfx('boum', p.x / 5, f);
    const m = new T.Mesh(new T.IcosahedronGeometry(1, 3), new T.MeshBasicMaterial({ color: new T.Color(TEINTE[el][0]).multiplyScalar(2.4), transparent: true, depthWrite: false })); m.position.set(p.x, 0.4, p.z); this.effets.add(m); this.tween(0.32, (x, k) => { m.scale.setScalar((0.2 + 0.95 * x) * f); m.material.opacity = 1 - k * k; }, { e: SORT, fin: () => this.jeter(m) });
    this.gerbe(p.clone().setY(0.4), el, 46 * f, 1.9); this.fumee(p, 14 * f, '#5a5058', 1.8); this.cailloux(p, 8 * f); this.anneau(p, TEINTE[el][0], 1.9 * f, 0.5);
  }
  foudre(p, f = 1) {
    const pts = []; let x = p.x + alea(-0.5, 0.5), z = p.z + alea(-0.5, 0.5); for (let i = 0; i <= 9; i++) { const k = i / 9; pts.push(new T.Vector3(x + (p.x - x) * k + (i && i < 9 ? alea(-0.3, 0.3) : 0), 7 * (1 - k), z + (p.z - z) * k + (i && i < 9 ? alea(-0.3, 0.3) : 0))); }
    const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.05), 40, 0.05 * f, 5), new T.MeshBasicMaterial({ color: new T.Color('#c8f0ff').multiplyScalar(3), transparent: true })); this.effets.add(m); this.tween(0.32, (e, k) => { m.material.opacity = k > 0.3 && k < 0.45 ? 0.2 : 1 - k; }, { fin: () => { m.geometry.dispose(); this.jeter(m); } });
    this.eclaire(p, '#bfe8ff', 110 * f); this.gerbe(p.clone().setY(0.2), 'air', 20, 1.6); this.secousse = Math.max(this.secousse, 0.28 * f); sfx('foudre', p.x / 5, f);
  }
  balafre(p, C) {
    const m = new T.Mesh(new T.RingGeometry(0.42, 0.62, 30, 1, 0, PI * 1.1), new T.MeshBasicMaterial({ color: new T.Color(C[1]).multiplyScalar(2.2), transparent: true, side: T.DoubleSide, depthTest: false })); m.position.copy(p); m.lookAt(this.cam.position); const r = alea(PI * 2); this.effets.add(m); this.tween(0.24, (e, k) => { m.rotation.z += 0.32; m.scale.setScalar(0.7 + e * 0.7); m.material.opacity = 1 - k * k; }, { fin: () => this.jeter(m) }); m.rotation.z = r;
  }
  tornade(p, C) { for (let i = 0; i < 70; i++) this.apres(i * 0.007, () => { const k = i / 70, r = 0.15 + k * 0.5, a = i * 0.6; this.lum.ajoute({ x: p.x + Math.cos(a) * r, y: k * 1.5, z: p.z + Math.sin(a) * r }, { c: pick(C), t: 0.12, vie: 0.6, v: [-Math.sin(a) * 2.5, 0.7, Math.cos(a) * 2.5], f: 0.3, tourne: 7 }); }); }
  cailloux(p, n) { for (let i = 0; i < n; i++) { const m = new T.Mesh(this.geoCaillou ||= new T.DodecahedronGeometry(0.09), this.matCaillou ||= new T.MeshStandardMaterial({ color: this.amb.roche, roughness: 1 })); m.userData.partage = true; m.scale.setScalar(alea(0.5, 1.3)); m.castShadow = true; const a = alea(PI * 2), v = [Math.cos(a) * alea(0.6, 2), alea(2.5, 4.5), Math.sin(a) * alea(0.6, 2)]; this.effets.add(m); this.tween(0.75, (e, k) => { const t = k * 0.75; m.position.set(p.x + v[0] * t, Math.max(0.03, 0.15 + v[1] * t - 5.5 * t * t), p.z + v[2] * t); m.rotation.x += 0.2; if (k > 0.8) m.scale.multiplyScalar(0.85); }, { e: x => x, fin: () => this.jeter(m) }); } }
  confettis(p, n = 60) { for (let i = 0; i < n; i++) { const m = new T.Mesh(this.geoConf ||= new T.PlaneGeometry(0.09, 0.14), new T.MeshBasicMaterial({ color: pick(['#ff5a5a', '#ffd84a', '#5ac8ff', '#7fe08a', '#c08aff', '#ffffff']), side: T.DoubleSide })), a = alea(PI * 2), v = alea(0.5, 2.6), h = alea(3.5, 6.5), w = alea(5, 12); this.effets.add(m); this.tween(alea(1.8, 3), (e, k) => { const t = k * 2.4; m.position.set(p.x + Math.cos(a) * v * Math.min(t, 1.2) + Math.sin(t * 3 + a) * 0.15, Math.max(0.02, 0.4 + h * t - (t < 0.6 ? 4 : 3.3) * t * t * (t < 0.6 ? 1 : 0.95)), p.z + Math.sin(a) * v * Math.min(t, 1.2)); m.rotation.set(t * w, t * w * 0.7, 0); }, { e: x => x, fin: () => this.jeter(m) }); } }
  cercleMagique(p, c) { this.anneau(p, c, 0.9, 0.9); this.anneau(p, c, 0.55, 0.7); sfx('invoc'); for (let i = 0; i < 40; i++) this.apres(i * 0.012, () => { const a = i * 0.9; this.lum.ajoute({ x: p.x + Math.cos(a) * 0.45, y: 0.03, z: p.z + Math.sin(a) * 0.45 }, { c: pick(TEINTE.vie), t: 0.12, vie: 0.8, v: [0, 2, 0], tourne: 4 }); }); }
  texte(f, p, n) {
    const e = document.createElement('div'); e.className = 'flot ' + f.k + (/double|faible/.test(f.t) ? ' fort' : '') + (f.k === 'deg' && +f.t.slice(1) >= 10 ? ' gros' : ''); e.textContent = f.t; if (f.k === 'zone' && f.t === '💢') { this.gerbe(p.setY(0.2), 'feu', 6); return; }
    const o = [...this.unites.values()].find(q => q.pos === f.pos); e.dataset.y = ((o?.h || 1) + 0.15 + (n - 1) * 0.24).toFixed(2); e.dataset.x = p.x + (n % 2 ? 0.08 : -0.12); e.dataset.z = p.z; this.dom.append(e); setTimeout(() => e.remove(), 1300);
    if (f.k === 'deg') { if (o) { o.choc = 0.3; o.m.userData.mat.emissive.set('#ff5a4a'); } this.gerbe(p.clone().setY(0.6), 'feu', 5, 0.8); sfx('touche', p.x / 5, Math.min(1.4, 0.6 + +f.t.slice(1) / 16)); }
    if (f.k === 'soin' && f.t[0] === '+') { for (let i = 0; i < 14; i++) this.lum.ajoute({ x: p.x + alea(-0.35, 0.35), y: alea(0.1, 0.5), z: p.z + alea(-0.35, 0.35) }, { c: pick(TEINTE.vie), t: 0.12, vie: 1, v: [0, alea(0.7, 1.5), 0] }); sfx('soin', p.x / 5); }
    if (f.k === 'bou') sfx(/🛡/.test(f.t) ? 'bouclier' : 'esquive', p.x / 5); if (/double/.test(f.t)) sfx('double');
  }
  adieu(a) { // dernier coup d'un combat, avant l'écran suivant
    if (this.mode !== 'combat') return 0; this.jouer(null, a.fx, null); const d = Math.max(0.3, this.libre - this.t);
    this.apres(d, () => { if (a.gagne) { [...this.unites.values()].filter(o => o.u.camp === 'm').forEach(o => this.mourir(o)); this.zones.forEach(z => { z.visible = false; }); for (const o of this.unites.values()) { if (o.u.camp === 'n') continue; o.joie = true; o.cap = 0.3; } } else [...this.unites.values()].filter(o => o.u.camp === 'j').forEach(o => { o.ko = true; }); });
    return d + (a.gagne ? 1.1 : 1.6);
  }
  fete(relique) { // victoire : confettis, et la relique si on l'a gagnée
    const H = [...this.unites.values()].filter(o => o.u.camp === 'j'), n = H.length || 1, cx = H.reduce((a, o) => a + o.g.position.x, 0) / n, cz = H.reduce((a, o) => a + o.g.position.z, 0) / n; H.forEach((o, i) => { o.m.userData.mat.emissiveIntensity = 0; });
    this.dom.replaceChildren(); this.cadre([cx * 0.7, 0.6, cz * 0.7 + (relique !== null ? 0 : 0.2)], 0.2, 0.6, 11, 0.14); sfx(relique !== null ? 'relique' : 'victoire'); this.confettis(new T.Vector3(0, 0, 1), 110); this.apres(0.6, () => this.confettis(new T.Vector3(-2, 0, 0), 60)); this.apres(1, () => this.confettis(new T.Vector3(2, 0, 0), 60));
    if (relique === null) return; const m = this.trophee = creerModele('relique'); const ox = cx * 0.7, oz = cz * 0.7; m.position.set(ox, 1, oz); m.scale.setScalar(0.01); this.combat.add(m); this.eclaire(new T.Vector3(ox, 1, oz), '#ffd84a', 120); this.tween(1.1, e => m.scale.setScalar(Math.max(0.01, 2.3 * e)), { e: REBOND });
    const boucle = () => { if (this.mode !== 'combat' || !this.trophee?.parent) return; const a = alea(PI * 2); this.lum.ajoute({ x: ox + Math.cos(a), y: 1.8, z: oz + Math.sin(a) }, { c: pick(TEINTE.or), t: 0.16, vie: 1.2, v: [-Math.sin(a), alea(0.3, 1.2), Math.cos(a)], tourne: 2 }); this.apres(0.03, boucle); }; boucle();
  }

  // ---------- Vie des personnages ----------
  poser(m, t, o) {
    const p = m.userData.parts, w = o.marche > 0 ? 1 : 0, g = o.geste || 0, b = Math.sin(t * 2.4 + o.phase);
    if (p.jambeG) { const a = w ? Math.sin(t * 19) * 0.75 : 0; p.jambeG.rotation.x = a; p.jambeD.rotation.x = -a; }
    if (p.tete) { p.tete.position.y = p.tete.userData.y + b * 0.012; p.tete.rotation.z = Math.sin(t * 1.1 + o.phase) * 0.05; p.tete.rotation.x = -g * 0.12; }
    if (p.brasG) { p.brasG.rotation.x = b * 0.08 + (w ? Math.sin(t * 19) * 0.5 : 0) - g * 0.5 - (o.joie ? 2.4 : 0); p.brasD.rotation.x = -b * 0.08 - (w ? Math.sin(t * 19) * 0.5 : 0) - g * 2.1 - (o.joie ? 2.4 : 0); }
    if (p.aileG) { const v = ['guepe'].includes(m.userData.nom) ? 48 : ['chauvesouris', 'dragon', 'dragonnet'].includes(m.userData.nom) ? 7 : 2, A = v > 40 ? 0.5 : v > 5 ? 0.45 : 0.06 + g * 0.8; p.aileG.rotation.z = -Math.sin(t * v + o.phase) * A; p.aileD.rotation.z = Math.sin(t * v + o.phase) * A; }
    if (p.queue) { p.queue.rotation.y = Math.sin(t * 3.2 + o.phase) * 0.28; if (m.userData.nom === 'ombre') p.queue.rotation.z = t * 0.35; if (m.userData.nom === 'scorpion') p.queue.rotation.x = g * 0.6; }
    return b;
  }
  animer(dt) {
    const t = this.t; this.marche = Math.max(0, (this.marche || 0) - dt);
    if (this.mode === 'salon') { this.pion?.forEach(o => { const b = this.poser(o.m, t, o); if (this.feuCamp) o.m.position.y = Math.max(0, b) * 0.02; }); if (this.feuCamp) { this.lampe.intensity = 5.5 + Math.sin(t * 17) + Math.sin(t * 7.3); if (Math.random() < dt * 34) this.lum.ajoute({ x: alea(-0.14, 0.14), y: 0.18, z: 1.15 + alea(-0.14, 0.14) }, { c: pick(TEINTE.feu), a: 0.7, t: alea(0.18, 0.36), vie: alea(0.4, 0.9), v: [alea(-0.15, 0.15), alea(0.9, 1.7), alea(-0.15, 0.15)], f: 0.4, grossit: -0.6 }); } }
    if (this.mode === 'monde') {
      this.mer.material.uniforms.t.value = t; const M = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
      this.tuiles.forEach((x, i) => { const p = this.la(i); p.y = 0.02 + Math.sin(t * 0.8 + i * 1.7) * 0.04 + (1 - x.nuage) * 0.8; this.nuages.setMatrixAt(i, M.compose(p, q.setFromAxisAngle(Y, i * 2.1), s.setScalar(Math.max(0.0001, x.nuage * x.n)))); if (x.anime) { const b = this.poser(x.anime, t, { phase: i }); x.anime.position.y = Math.max(0, Math.sin(t * 3 + i)) * 0.05 + 0; x.anime.rotation.y = 0.2 + Math.sin(t * 0.7 + i) * 0.35; } if (x.gemme) { x.gemme.rotation.y = t * 1.5; x.gemme.position.y = 0.5 + Math.sin(t * 2) * 0.04; } });
      this.nuages.instanceMatrix.needsUpdate = true; this.pion?.forEach(o => { o.marche = this.marche; const b = this.poser(o.m, t, o); if (!this.marche) o.m.rotation.y += Math.atan2(Math.sin(0.25 - o.m.rotation.y), Math.cos(0.25 - o.m.rotation.y)) * dt * 2; o.m.position.y = Math.max(0, b) * 0.02; }); if (this.halo) this.halo.scale.setScalar(1 + Math.sin(t * 3) * 0.06);
    }
    if (this.mode === 'monde' && this.vedette) this.poser(this.vedette.m, t, this.vedette);
    if (this.mode === 'combat') {
      if (this.tempsSol) this.tempsSol.value = t;
      for (const [i, o] of this.terrain) if ((o.t === 'lave' || o.t === 'feu') && Math.random() < dt * (o.t === 'feu' ? 14 : 1.6)) { const p = this.ici(+i); this.lum.ajoute({ x: p.x + alea(-0.4, 0.4), y: 0.05, z: p.z + alea(-0.4, 0.4) }, { c: pick(TEINTE.feu), t: o.t === 'feu' ? alea(0.18, 0.34) : 0.09, vie: 0.7, v: [0, alea(0.7, 1.6), 0], f: 0.3, grossit: -0.5 }); }
      for (const o of this.unites.values()) {
        if (o.u.camp === 'n') { o.m.rotation.y = o.phase; continue; }
        o.marche = Math.max(0, o.marche - dt); o.geste = Math.max(0, o.geste - dt * 2.6); o.choc = Math.max(0, o.choc - dt); const m = o.m, b = this.poser(m, t, o);
        m.rotation.y += Math.atan2(Math.sin(o.cap - m.rotation.y), Math.cos(o.cap - m.rotation.y)) * Math.min(1, dt * 12);
        const vole = m.userData.nom === 'ombre' || m.userData.nom === 'dragon'; m.position.set(o.elan?.x || 0, (vole ? 0.12 + Math.sin(t * 1.8) * 0.1 : 0) + (o.haut = (o.haut || 0) + ((o.u.vole ? 0.7 : 0) - (o.haut || 0)) * Math.min(1, dt * 3)) + (o.joie ? Math.abs(Math.sin(t * 6 + o.phase)) * 0.35 : 0), o.elan?.z || 0); if (o.choc > 0) m.position.x += Math.sin(t * 90) * 0.06 * o.choc * 3;
        m.rotation.x += ((o.ko ? -PI / 2 : 0) - m.rotation.x) * Math.min(1, dt * 9); if (o.ko) m.position.y += 0.16;
        if (!o.neuf && m.scale.x > o.base * 0.9) { const k = o.base * (1 + b * 0.012); m.scale.set(o.base * (1 + o.choc * 0.3), k * (1 - o.choc * 0.35), o.base * (1 + o.choc * 0.3)); }
        m.userData.mat.emissiveIntensity = o.choc * 2.6; m.userData.mat.color.setScalar(o.ko ? 0.55 : 1); if (o.bulle) o.bulle.material.uniforms.t.value = t; o.cercle.material.opacity = o.u.fini || o.ko ? 0.25 : 0.75 + Math.sin(t * 4) * 0.2;
        if (o.u.st?.poison && Math.random() < dt * 6) this.lum.ajoute(o.g.position.clone().add(new T.Vector3(alea(-0.25, 0.25), 0.6, alea(-0.25, 0.25))), { c: '#9fff4a', t: 0.1, vie: 1, v: [0, 0.6, 0] });
        if (o.u.st?.retard && Math.random() < dt * 5) this.lum.ajoute(o.g.position.clone().add(new T.Vector3(Math.cos(t * 4) * 0.45, 0.8, Math.sin(t * 4) * 0.45)), { c: '#ffb84a', t: 0.14, vie: 0.8 });
      }
      const op = 0.42 + Math.sin(t * 5) * 0.18; this.zones?.forEach(z => { if (z.visible) z.material.opacity = op; });
      for (const o of this.poses.values()) if (o.bombe && o.ech) { o.g.scale.setScalar(o.ech * (1 + Math.max(0, Math.sin(t * 6)) * 0.07)); if (Math.random() < dt * 14) this.lum.ajoute(o.g.position.clone().add(new T.Vector3(0.06, 0.68 * o.ech, 0)), { c: '#ffc04a', t: 0.09, vie: 0.35, v: [alea(-0.5, 0.5), alea(0.4, 1.2), alea(-0.5, 0.5)], g: 3 }); }
      if (this.trophee?.parent) { this.trophee.rotation.y = t * 1.4; this.trophee.position.y = 1.1 + Math.sin(t * 2) * 0.12; }
    }
  }
  // Étiquettes HTML accrochées aux objets 3D
  ecran(x, y, z) { const v = this.v3 ||= new T.Vector3(); v.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
  placer() {
    const pose = (e, x, y, z) => { const [a, b] = this.ecran(x, y, z); e.style.transform = `translate(${a.toFixed(1)}px,${b.toFixed(1)}px)`; };
    if (this.mode === 'combat') { for (const o of this.unites.values()) { const p = o.g.position; pose(o.e, p.x, p.y + (o.ko ? 0.45 : o.h + 0.12), p.z); o.e.style.zIndex = Math.round(p.z * 10 + 100); } for (const o of this.poses.values()) if (o.e) pose(o.e, o.g.position.x + 0.28, 0.35, o.g.position.z + 0.2); }
    if (this.mode === 'monde') this.tuiles.forEach((q, i) => { if (q.eti) { const p = this.la(i); pose(q.eti, p.x + 0.3, 0.12, p.z + 0.32); } });
    for (const e of this.dom.querySelectorAll('.flot')) pose(e, +e.dataset.x, +e.dataset.y, +e.dataset.z);
  }
}
const pick = a => a[Math.floor(Math.random() * a.length)];
// Mise en scène de certaines cartes ; les autres utilisent un projectile de leur élément.
const STYLE = {};
for (const [s, l] of Object.entries({ foudre: 'eclair tempete', ciel: 'meteore', tornade: 'bourrasque eventail deferlante', fleche: 'fleche tirperce javelot proie aiguille pistolet guepe', lame: 'taillade dague entaille lame griffe crocs morsure fracas ecu marteau botte punition chatiment', cartes: 'pileface quitte tapis relance', bombe: 'bombe bombeglu megabombe grenade' })) l.split(' ').forEach(c => { STYLE[c] = s; });

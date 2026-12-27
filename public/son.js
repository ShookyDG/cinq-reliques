// Tous les sons et musiques, synthétisés en direct : aucun fichier audio à télécharger.
let horsLigne = false, ctx = null, sortie, musique, bruitages, echo, blanc;
const etat = { son: 0.8, musique: 0.5, volume: 1 }, dernier = {};
try { Object.assign(etat, JSON.parse(localStorage.getItem('son') || '{}')); } catch { /* stockage bloqué */ }
const NIVEAU = { son: 2, musique: 2.1, volume: 1 };
const sauver = () => { try { localStorage.setItem('son', JSON.stringify(etat)); } catch { /* idem */ } };

export function preparer(c, destination) { // c : contexte audio (aussi utilisé hors ligne par le test des sons)
  ctx = c; horsLigne = 'length' in c; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.2;
  sortie = ctx.createGain(); sortie.gain.value = etat.volume * NIVEAU.volume; sortie.connect(lim); lim.connect(destination || ctx.destination);
  musique = ctx.createGain(); musique.gain.value = etat.musique * NIVEAU.musique; musique.connect(sortie); bruitages = ctx.createGain(); bruitages.gain.value = etat.son * NIVEAU.son; bruitages.connect(sortie);
  const n = ctx.sampleRate * 2.4, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  echo = ctx.createConvolver(); echo.buffer = b; const g = ctx.createGain(); g.gain.value = 0.32; echo.connect(g); g.connect(sortie);
  blanc = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = blanc.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export const pret = () => ctx?.state === 'running';
// Les navigateurs n'autorisent le son qu'après un geste (clic, touche, télécommande).
export function reveiller() { try { if (!ctx) preparer(new (window.AudioContext || window.webkitAudioContext)()); if (ctx.state !== 'running') ctx.resume(); } catch { /* pas de son */ } }
export function surveiller(cb) { for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => { reveiller(); setTimeout(() => cb?.(), 150); }, { passive: true }); reveiller(); setTimeout(() => cb?.(), 400); document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); }); }
export function regler(k, v) { etat[k] = v; sauver(); if (!ctx) return; const g = { son: bruitages, musique, volume: sortie }[k]; g.gain.setTargetAtTime(v * NIVEAU[k], ctx.currentTime, 0.05); }
export const reglages = () => ({ ...etat });

// ---------- Briques ----------
let panCourant = 0, force = 1;
function env(dest, t, att, dur, vol, rev = 0.3) {
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let q = g; if (panCourant && ctx.createStereoPanner) { q = ctx.createStereoPanner(); q.pan.value = Math.max(-0.8, Math.min(0.8, panCourant)); g.connect(q); } q.connect(dest); if (rev) { const r = ctx.createGain(); r.gain.value = rev; q.connect(r); r.connect(echo); } return g;
}
// f -> f2 : glissement de fréquence
function ton(f, dur, { f2, type = 'sine', vol = 0.2, att = 0.004, d = 0, rev = 0.3, passe } = {}, dest = bruitages) {
  const t = ctx.currentTime + d, o = ctx.createOscillator(), g = env(dest, t, att, dur, vol * force, rev); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  if (passe) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = passe; o.connect(l); l.connect(g); } else o.connect(g); o.start(t); o.stop(t + dur + 0.05);
}
function souffle(dur, f, { f2, type = 'bandpass', q = 1, vol = 0.2, att = 0.004, d = 0, rev = 0.25 } = {}, dest = bruitages) {
  const t = ctx.currentTime + d, s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = env(dest, t, att, dur, vol * 2.4 * force, rev); s.buffer = blanc; s.loop = true; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + dur); s.connect(l); l.connect(g); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const notes = (l, pas, o) => l.forEach((f, i) => ton(f, o.dur || 0.4, { ...o, d: (o.d || 0) + i * pas }));
const r = (a, b) => a + Math.random() * (b - a);

const SFX = {
  clic: () => ton(720, 0.06, { f2: 980, type: 'triangle', vol: 0.16, rev: 0.05 }),
  carte: () => { souffle(0.11, 2400, { f2: 5200, vol: 0.16, q: 0.8, rev: 0.05 }); ton(520, 0.07, { f2: 760, type: 'triangle', vol: 0.09, rev: 0 }); },
  jouer: () => { souffle(0.2, 900, { f2: 4200, vol: 0.2, q: 0.9 }); notes([659, 988], 0.05, { type: 'triangle', vol: 0.12, dur: 0.22 }); },
  erreur: () => notes([220, 175], 0.09, { type: 'square', vol: 0.07, dur: 0.13, passe: 900 }),
  tour: () => notes([523, 659, 784, 1047], 0.085, { type: 'triangle', vol: 0.17, dur: 0.5 }),
  monstres: () => { ton(98, 0.7, { f2: 73, type: 'sawtooth', vol: 0.2, passe: 500, att: 0.03 }); ton(147, 0.6, { f2: 110, type: 'sawtooth', vol: 0.12, passe: 600, d: 0.05 }); souffle(0.4, 180, { vol: 0.25, type: 'lowpass' }); },
  pas: () => { souffle(0.07, r(320, 520), { vol: 0.2, q: 1.2, rev: 0.08 }); ton(r(85, 105), 0.06, { f2: 60, vol: 0.13, rev: 0 }); },
  atterrit: () => { ton(130, 0.18, { f2: 48, vol: 0.4 }); souffle(0.16, 500, { vol: 0.2, type: 'lowpass' }); },
  arrivee: () => { souffle(0.3, 600, { f2: 3000, vol: 0.15 }); notes([392, 523, 659, 784], 0.07, { type: 'triangle', vol: 0.17, dur: 0.45 }); },
  decouverte: () => { souffle(0.6, 400, { f2: 1800, vol: 0.1, att: 0.15 }); notes([587, 740, 880], 0.09, { vol: 0.1, dur: 0.6 }); },
  teleport: () => { ton(300, 0.35, { f2: 1700, vol: 0.14 }); ton(1500, 0.4, { f2: 260, type: 'triangle', vol: 0.1, d: 0.08 }); souffle(0.35, 1200, { f2: 5000, vol: 0.12, q: 3 }); },
  glisse: () => souffle(0.25, 900, { f2: 260, vol: 0.26, q: 1.4 }),
  piege: () => { ton(1900, 0.09, { f2: 700, type: 'square', vol: 0.12 }); ton(1300, 0.25, { type: 'triangle', vol: 0.14, d: 0.04 }); souffle(0.08, 3500, { vol: 0.3 }); },
  pose: () => { ton(180, 0.12, { f2: 90, vol: 0.3 }); ton(900, 0.05, { type: 'square', vol: 0.04, d: 0.03 }); },
  releve: () => notes([392, 494, 587, 784, 988], 0.08, { vol: 0.16, dur: 0.7 }),
  ko: () => { notes([330, 294, 247, 165], 0.13, { type: 'triangle', vol: 0.2, dur: 0.4 }); ton(80, 0.35, { f2: 40, vol: 0.4, d: 0.42 }); },
  mort: () => { ton(420, 0.3, { f2: 70, type: 'sawtooth', vol: 0.14, passe: 1400 }); souffle(0.35, 1500, { f2: 250, vol: 0.24 }); ton(900, 0.2, { f2: 1700, vol: 0.06, d: 0.18 }); },
  mortBoss: () => { ton(160, 1.7, { f2: 28, type: 'sawtooth', vol: 0.34, passe: 700 }); souffle(1.6, 900, { f2: 80, vol: 0.45, type: 'lowpass' }); for (let i = 0; i < 5; i++) ton(120 - i * 10, 0.3, { f2: 35, vol: 0.35, d: i * 0.24 }); },
  boss: () => { ton(55, 1.4, { type: 'sawtooth', vol: 0.4, passe: 380, att: 0.02 }); ton(82, 1.3, { type: 'sawtooth', vol: 0.24, passe: 480 }); ton(58, 1.4, { type: 'sawtooth', vol: 0.3, passe: 300 }); souffle(0.9, 140, { vol: 0.5, type: 'lowpass' }); },
  coup: () => souffle(0.16, 700, { f2: 3200, vol: 0.3, q: 1.6, rev: 0.1 }),
  tir: () => { souffle(0.2, 2600, { f2: 800, vol: 0.22, q: 2 }); ton(640, 0.12, { f2: 240, type: 'triangle', vol: 0.12 }); },
  sort_feu: () => { souffle(0.45, 260, { f2: 1500, vol: 0.34, q: 0.7, att: 0.04 }); ton(140, 0.4, { f2: 330, type: 'sawtooth', vol: 0.08, passe: 900 }); },
  sort_terre: () => { ton(75, 0.4, { f2: 120, type: 'triangle', vol: 0.34, att: 0.03 }); souffle(0.35, 220, { vol: 0.34, type: 'lowpass', att: 0.05 }); },
  sort_eau: () => { for (let i = 0; i < 6; i++) ton(r(500, 900), 0.09, { f2: r(1000, 1700), vol: 0.09, d: i * 0.045 }); souffle(0.35, 700, { f2: 1900, vol: 0.13, q: 2 }); },
  sort_air: () => { souffle(0.5, 700, { f2: 3600, vol: 0.24, q: 3, att: 0.1 }); ton(880, 0.4, { f2: 1320, vol: 0.06, att: 0.06 }); },
  impact_feu: () => { souffle(0.55, 1800, { f2: 160, vol: 0.5, type: 'lowpass' }); ton(150, 0.3, { f2: 48, vol: 0.45 }); for (let i = 0; i < 5; i++) souffle(0.03, r(2500, 5000), { vol: 0.14, d: r(0.08, 0.5), q: 4 }); },
  impact_terre: () => { ton(105, 0.4, { f2: 34, vol: 0.6 }); souffle(0.3, 420, { f2: 120, vol: 0.55, type: 'lowpass' }); for (let i = 0; i < 4; i++) ton(r(140, 260), 0.05, { f2: 90, type: 'square', vol: 0.06, d: r(0.1, 0.4), passe: 900 }); },
  impact_eau: () => { souffle(0.5, 2600, { f2: 480, vol: 0.4, q: 0.6 }); ton(420, 0.2, { f2: 130, vol: 0.25 }); for (let i = 0; i < 5; i++) ton(r(800, 1500), 0.07, { f2: r(1500, 2300), vol: 0.06, d: r(0.08, 0.4) }); },
  impact_air: () => { souffle(0.5, 3400, { f2: 600, vol: 0.38, q: 2.4 }); ton(1200, 0.25, { f2: 420, type: 'triangle', vol: 0.1 }); },
  impact_ombre: () => { ton(220, 0.5, { f2: 52, type: 'sawtooth', vol: 0.24, passe: 900 }); ton(233, 0.5, { f2: 49, type: 'sawtooth', vol: 0.2, passe: 700 }); souffle(0.3, 500, { vol: 0.24 }); },
  touche: () => { souffle(0.09, 1300, { vol: 0.34, q: 0.8, rev: 0.12 }); ton(230, 0.1, { f2: 85, type: 'square', vol: 0.12, passe: 1200 }); },
  foudre: () => { souffle(0.12, 6000, { vol: 0.6, type: 'highpass' }); souffle(1.1, 1500, { f2: 90, vol: 0.6, type: 'lowpass', d: 0.03 }); ton(1900, 0.13, { f2: 90, type: 'sawtooth', vol: 0.24 }); },
  boum: () => { ton(135, 0.75, { f2: 24, vol: 0.85 }); souffle(0.8, 2600, { f2: 90, vol: 0.7, type: 'lowpass' }); souffle(0.06, 5000, { vol: 0.4, type: 'highpass' }); },
  invoc: () => { notes([294, 440, 587, 880, 1175], 0.07, { type: 'triangle', vol: 0.12, dur: 0.6 }); ton(110, 0.9, { f2: 220, type: 'sawtooth', vol: 0.1, passe: 800, att: 0.2 }); },
  soin: () => notes([784, 988, 1175, 1568], 0.055, { vol: 0.1, dur: 0.5, rev: 0.6 }),
  bouclier: () => { ton(520, 0.5, { type: 'triangle', vol: 0.15, rev: 0.6 }); ton(1307, 0.4, { vol: 0.09, rev: 0.6 }); ton(784, 0.45, { vol: 0.09, d: 0.03 }); },
  esquive: () => souffle(0.18, 1500, { f2: 4200, vol: 0.2, q: 2.5 }),
  double: () => { notes([880, 1109, 1319, 1760], 0.05, { type: 'square', vol: 0.06, dur: 0.3, passe: 3000 }); souffle(0.3, 5000, { vol: 0.14, type: 'highpass' }); },
  coffre: () => { ton(170, 0.3, { f2: 260, type: 'sawtooth', vol: 0.07, passe: 700 }); notes([523, 659, 784, 1047, 1319], 0.075, { type: 'triangle', vol: 0.16, dur: 0.6, d: 0.22 }); },
  or: () => notes([1319, 1760], 0.07, { type: 'triangle', vol: 0.13, dur: 0.35 }),
  forge: () => { for (const d of [0, 0.24, 0.48]) { ton(1480, 0.35, { type: 'triangle', vol: 0.16, d }); ton(2217, 0.25, { vol: 0.09, d }); souffle(0.05, 3500, { vol: 0.26, d }); } notes([784, 1047], 0.09, { type: 'triangle', vol: 0.14, d: 0.75, dur: 0.6 }); },
  autel: () => { notes([392, 587, 784, 1175], 0.13, { vol: 0.13, dur: 1.2, rev: 0.8 }); ton(196, 1.6, { type: 'triangle', vol: 0.12, att: 0.3 }); },
  nuit: () => { notes([784, 659, 494, 392], 0.2, { vol: 0.12, dur: 0.9, rev: 0.7 }); },
  menace: () => { ton(110, 1.2, { f2: 104, type: 'sawtooth', vol: 0.2, passe: 500 }); ton(156, 1.2, { f2: 147, type: 'sawtooth', vol: 0.14, passe: 500 }); },
  victoire: () => { const o = { type: 'sawtooth', passe: 2400, vol: 0.13 }; notes([523, 523, 523, 698], 0.12, { ...o, dur: 0.2 }); [698, 880, 1047].forEach(f => ton(f, 0.9, { ...o, d: 0.5 })); [784, 988, 1175].forEach(f => ton(f, 0.4, { ...o, d: 0.95 })); [698, 880, 1047, 1397].forEach(f => ton(f, 1.5, { ...o, d: 1.3 })); },
  relique: () => { SFX.victoire(); for (let i = 0; i < 18; i++) ton([1047, 1319, 1568, 2093][i % 4] * (i > 8 ? 1.5 : 1), 0.5, { vol: 0.05, d: 1.4 + i * 0.07, rev: 0.8 }); },
  defaite: () => { [[220, 262, 330], [208, 247, 330], [196, 233, 294], [165, 208, 247]].forEach((a, i) => a.forEach(f => ton(f, 1.1, { type: 'sawtooth', vol: 0.09, passe: 900, att: 0.05, d: i * 0.55 }))); ton(55, 2.4, { type: 'triangle', vol: 0.3, d: 1.6 }); },
};
export const NOMS_SFX = Object.keys(SFX);
export function sfx(nom, pan = 0, f = 1) {
  if (!ctx || (ctx.state === 'suspended' && !horsLigne) || !SFX[nom] || !etat.son) return; const t = ctx.currentTime; if (t - (dernier[nom] ?? -1) < 0.045) return; dernier[nom] = t; panCourant = pan; force = f; try { SFX[nom](); } finally { panCourant = 0; force = 1; }
}
export function vibrer(m) { try { if (etat.son) navigator.vibrate?.(m); } catch { /* non pris en charge */ } }

// ---------- Musique ----------
// Chaque thème : tempo, note de base, gamme, accords (degrés), et ce qui joue. Les mélodies suivent la forme A A B A.
const MODES = { majeur: [0, 2, 4, 5, 7, 9, 11], dorien: [0, 2, 3, 5, 7, 9, 10], mineur: [0, 2, 3, 5, 7, 8, 10], lydien: [0, 2, 4, 6, 7, 9, 11], orient: [0, 1, 4, 5, 7, 8, 10], harmo: [0, 2, 3, 5, 7, 8, 11], phrygien: [0, 1, 3, 5, 7, 8, 10] };
const LIEUX = [
  { base: 55, mode: 'majeur', acc: [0, 3, 0, 4, 5, 3, 1, 4] }, { base: 52, mode: 'dorien', acc: [0, 3, 0, 6, 0, 3, 4, 0] }, { base: 57, mode: 'mineur', acc: [0, 5, 3, 0, 5, 2, 3, 4] },
  { base: 50, mode: 'orient', acc: [0, 1, 0, 6, 0, 3, 1, 0] }, { base: 48, mode: 'harmo', acc: [0, 5, 0, 4, 3, 5, 1, 4] }, { base: 53, mode: 'lydien', acc: [0, 1, 0, 4, 5, 1, 3, 4] },
];
function theme(nom, k = 0) {
  const L = LIEUX[k] || LIEUX[0];
  if (nom === 'salon') return { ...LIEUX[1], bpm: 84, gr: 11, arp: 1, flute: 1, nappe: 1 };
  if (nom === 'monde') return { ...L, bpm: [104, 92, 80, 96, 88, 100][k], gr: 20 + k, arp: 1, flute: 1, nappe: 1, basse: 1, tamb: k === 3 || k === 4 ? 2 : 1 };
  if (nom === 'combat') return { ...L, mode: L.mode === 'majeur' || L.mode === 'lydien' ? 'dorien' : L.mode, bpm: 138, gr: 40 + k, arp: 2, cuivre: 1, basse: 2, tamb: 3, nappe: 1 };
  if (nom === 'boss') return { ...L, mode: 'harmo', base: L.base - 3, bpm: 152, gr: 60 + k, arp: 2, cuivre: 1, basse: 3, tamb: 4, nappe: 1, choeur: 1 };
  if (nom === 'final') return { base: 48, mode: 'phrygien', acc: [0, 1, 0, 5, 0, 1, 6, 4], bpm: 160, gr: 77, arp: 2, cuivre: 1, basse: 3, tamb: 4, nappe: 1, choeur: 1 };
  return null;
}
let actuel = null, minuteur = null;
const hz = m => 440 * 2 ** ((m - 69) / 12);
export function jouerMusique(nom, k = 0) {
  const cle = nom && nom + k; if (!ctx) { voulu = [nom, k]; return; } voulu = [nom, k]; if (actuel?.cle === cle) return;
  if (actuel) { const a = actuel; a.g.gain.setTargetAtTime(0, ctx.currentTime, 0.35); setTimeout(() => a.g.disconnect(), 2500); actuel = null; }
  const T = nom && theme(nom, k); if (!T) return; const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime + 0.2, 0.5); g.connect(musique);
  let s = T.gr * 7919; const h = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647, phrase = () => { const l = []; let d = [0, 2, 4][Math.floor(h() * 3)], p = 0; while (p < 32) { const n = [2, 4, 4, 6, 2, 8][Math.floor(h() * 6)], fin = Math.min(n, 32 - p); l.push([p, h() < 0.14 ? null : d, fin]); p += fin; d += [-2, -1, -1, 1, 1, 2, 3][Math.floor(h() * 7)]; if (d > 9) d -= 4; if (d < -2) d += 3; } return l; };
  const A = phrase(), B = phrase(); actuel = { cle, T, g, pas: 0, t: ctx.currentTime + 0.25, mel: [A, A, B, A] };
  if (!minuteur && typeof setInterval !== 'undefined') minuteur = setInterval(() => avancerMusique(0.3), 90);
}
let voulu = null;
export const relancer = () => { if (ctx && voulu && !actuel) jouerMusique(...voulu); };
export function avancerMusique(avance) {
  if (!actuel || (ctx.state === 'suspended' && !horsLigne) || !etat.musique) { if (actuel) actuel.t = ctx.currentTime + 0.1; return; }
  if (actuel.t < ctx.currentTime - 0.3) actuel.t = ctx.currentTime + 0.05;
  while (actuel.t < ctx.currentTime + avance) { etapeMusique(actuel); actuel.t += 60 / actuel.T.bpm / 4; actuel.pas++; }
}
function etapeMusique(a) {
  const { T, g } = a, d = a.t - ctx.currentTime, p = a.pas % 16, mes = Math.floor(a.pas / 16), x = 60 / T.bpm / 4, G = MODES[T.mode], n = (deg, o = 0) => T.base + 12 * (o + Math.floor(deg / 7)) + G[((deg % 7) + 7) % 7], acc = T.acc[mes % 8], J = (f, dur, o) => ton(hz(f), dur, { d, ...o }, g), V = (dur, f, o) => souffle(dur, f, { d, ...o }, g), entree = mes >= 2;
  if (T.nappe && p === 0) for (const k of [0, 2, 4]) { J(n(acc + k), x * 17, { type: 'sawtooth', passe: T.cuivre ? 700 : 850, vol: 0.026, att: x * 3, rev: 0.5 }); J(n(acc + k) + 0.08, x * 17, { type: 'sawtooth', passe: 620, vol: 0.022, att: x * 4, rev: 0.5 }); }
  if (T.arp === 1 && p % 2 === 0) { const s = [0, 2, 4, 7, 4, 2, 4, 2][p / 2]; J(n(acc + s, 1), 0.55, { type: 'triangle', vol: p === 0 ? 0.075 : 0.05, rev: 0.4 }); J(n(acc + s, 2), 0.14, { vol: 0.018, rev: 0.3 }); }
  if (T.arp === 2) { const s = [0, 4, 7, 4, 2, 4, 7, 9][p % 8]; J(n(acc + s), 0.13, { type: 'sawtooth', passe: 1500, vol: p % 4 ? 0.03 : 0.048, rev: 0.15 }); }
  if (T.basse) { const b = { 1: [0, 6, 10], 2: [0, 3, 6, 8, 11, 14], 3: [0, 2, 3, 6, 8, 10, 11, 14] }[T.basse]; if (b.includes(p)) J(n(acc, -1) - (p === 14 ? 0 : 0), x * 2.4, { type: T.basse === 1 ? 'triangle' : 'sawtooth', passe: T.basse === 1 ? 900 : 420, vol: T.basse === 1 ? 0.15 : 0.13, rev: 0 }); }
  const grosse = v => { ton(125, 0.2, { f2: 42, vol: v, d, rev: 0.05 }, g); }, claire = v => { V(0.15, 1900, { vol: v, q: 0.6, rev: 0.2 }); ton(210, 0.09, { f2: 140, vol: v * 0.7, d, rev: 0 }, g); }, grelot = v => V(0.04, 8000, { vol: v, type: 'highpass', rev: 0.05 });
  if (T.tamb === 1 && entree) { if (p === 0 || p === 10) grosse(0.16); if (p === 6 || p === 14) V(0.06, 900, { vol: 0.05, q: 2 }); if (p % 4 === 2) grelot(0.018); }
  if (T.tamb === 2 && entree) { if ([0, 6, 8].includes(p)) grosse(0.2); if ([3, 11, 14].includes(p)) V(0.09, 1300, { vol: 0.09, q: 2 }); if (p % 2) grelot(0.016); }
  if (T.tamb === 3) { if ([0, 6, 8].includes(p)) grosse(0.36); if (p === 4 || p === 12) claire(0.13); if (p % 2 === 0) grelot(p % 4 ? 0.035 : 0.02); }
  if (T.tamb === 4) { if ([0, 3, 6, 8, 10].includes(p)) grosse(0.42); if (p === 4 || p === 12) claire(0.17); if (p === 15 && mes % 2) claire(0.09); grelot(p % 4 === 2 ? 0.04 : 0.018); if (mes % 4 === 3 && p > 11) ton(150 - (p - 12) * 18, 0.16, { f2: 60, vol: 0.3, d }, g); }
  if (T.choeur && p === 0 && mes % 2 === 0) for (const k of [0, 4]) for (const e of [-0.1, 0.1]) J(n(acc + k, 1) + e, x * 30, { type: 'sawtooth', passe: 1100, vol: 0.022, att: x * 6, rev: 0.9 });
  if (entree) { const q = a.pas - 32, ph = a.mel[Math.floor(q / 32) % 4], pp = q % 32, m = ph.find(z => z[0] === pp), repos = Math.floor(q / 128) % 3 === 2; if (m && m[1] !== null && !repos) { const dur = m[2] * x; if (T.flute) { J(n(m[1] + acc * 0, 1), dur * 1.15 + 0.1, { vol: 0.085, att: 0.04, rev: 0.6 }); J(n(m[1], 2), dur, { vol: 0.02, att: 0.05, rev: 0.5 }); V(0.09, hz(n(m[1], 2)), { vol: 0.02, q: 5 }); } if (T.cuivre) { J(n(m[1]), dur * 1.05 + 0.05, { type: 'sawtooth', passe: 1700, vol: 0.062, att: 0.02, rev: 0.4 }); J(n(m[1], 1), dur + 0.05, { type: 'square', passe: 1300, vol: 0.022, att: 0.02, rev: 0.4 }); } } }
}

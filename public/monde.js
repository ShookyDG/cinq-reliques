// La carte du monde : création, brouillard et déplacements.
import { REGIONS, ELEMENTS } from './donnees.js';
import { EVENEMENTS } from './evenements.js';
export const L = 19, H = 13, VILLE = 6 * L + 9;
const rnd = n => Math.floor(Math.random() * n);
const melange = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const xy = i => [i % L, Math.floor(i / L)];
export const voisins = i => { const [x, y] = xy(i), r = []; if (x) r.push(i - 1); if (x < L - 1) r.push(i + 1); if (y) r.push(i - L); if (y < H - 1) r.push(i + L); return r; };
export const ecart = (a, b) => { const [x, y] = xy(a), [u, v] = xy(b); return Math.abs(x - u) + Math.abs(y - v); };

// Une case : { r: région (5 = plaine de la ville), o: contenu, vu, pris: [joueurs déjà servis] }
// m : quel monstre de la région on voit ; e : quel événement
// o : 'ville' | 'roc' | 'monstre' | 'elite' | 'evenement' | 'gisement' | 'coffre' | 'autel' | 'donjon' | null
export function creerMonde() {
  for (;;) {
    const m = Array.from({ length: L * H }, (_, i) => {
      const [x, y] = xy(i);
      if (ecart(i, VILLE) <= 2) return { r: 5, o: i === VILLE ? 'ville' : null, vu: false, pris: [] };
      const d = REGIONS.map(({ centre: [a, b] }) => Math.hypot(a - x, b - y) + Math.random() * 1.4);
      return { r: d.indexOf(Math.min(...d)), o: null, vu: false, pris: [] };
    });
    const autels = melange([0, 1, 2, 3, 4]).slice(0, 4), els = melange(Object.keys(ELEMENTS)); let evs = [];
    REGIONS.forEach((_, k) => {
      const c = melange([...m.keys()].filter(i => m[i].r === k)).sort((a, b) => ecart(b, VILLE) - ecart(a, VILLE));
      m[c.splice(rnd(6), 1)[0]].o = 'donjon';
      melange(c);
      ['monstre', 'monstre', 'monstre', 'monstre', 'monstre', 'elite', 'elite', 'gisement', 'gisement', 'gisement', 'coffre', 'coffre', 'evenement', 'evenement', 'evenement', 'roc', 'roc', 'roc', 'roc'].forEach(o => { const loin = o === 'elite' ? c.findIndex(j => ecart(j, VILLE) > 4) : -1, i = loin >= 0 ? c.splice(loin, 1)[0] : c.pop(); if (i === undefined) return; m[i].o = o; if (hostile(m[i])) m[i].m = rnd(4); if (o === 'evenement') { if (!evs.length) evs = melange(Object.keys(EVENEMENTS)); m[i].e = evs.pop(); } });
      if (autels.includes(k) && c.length) { const t = m[c.pop()]; t.o = 'autel'; t.el = els[autels.indexOf(k)]; }
    });
    // tout doit être accessible sans être obligé de se battre
    const vu = new Set([VILLE]), f = [VILLE];
    while (f.length) for (const v of voisins(f.shift())) if (!vu.has(v) && m[v].o !== 'roc') { vu.add(v); if (!hostile(m[v])) f.push(v); }
    if (m.every((t, i) => t.o === 'roc' || vu.has(i))) { decouvrir(m, VILLE); return m; }
  }
}
export const hostile = t => t.o === 'monstre' || t.o === 'elite';
export function decouvrir(m, i) {
  const [x, y] = xy(i);
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (x + a >= 0 && x + a < L && y + b >= 0 && y + b < H) m[(y + b) * L + x + a].vu = true;
}
// Chemin le plus court par les cases connues, en évitant les monstres (sauf si on les vise).
export function chemin(m, de, vers) {
  if (de === vers || !m[vers]?.vu || m[vers].o === 'roc') return null;
  const par = { [de]: null }, f = [de];
  while (f.length) {
    const a = f.shift();
    if (a === vers) { const r = []; for (let i = vers; i !== de; i = par[i]) r.unshift(i); return r; }
    for (const v of voisins(a)) if (!(v in par) && m[v].vu && m[v].o !== 'roc' && (v === vers || !hostile(m[v]))) { par[v] = a; f.push(v); }
  }
  return null;
}
// La nuit, les gisements repoussent et quelques monstres reviennent.
export function nuitMonde(m, groupe) {
  m.forEach(t => { if (t.o === 'gisement') t.pris = []; });
  REGIONS.forEach((_, k) => {
    if (m.filter(t => t.r === k && hostile(t)).length >= 3) return;
    const libres = [...m.keys()].filter(i => m[i].r === k && !m[i].o && i !== groupe);
    if (libres.length) Object.assign(m[libres[rnd(libres.length)]], { o: 'monstre', m: rnd(4) });
  });
}

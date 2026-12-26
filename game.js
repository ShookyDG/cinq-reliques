// Règles du jeu. Ce fichier est partagé : le serveur l'utilise pour arbitrer,
// les téléphones pour afficher les cases possibles.
export const S = 8;
const X = i => i % S, Y = i => Math.floor(i / S);
export const dist = (a, b) => Math.abs(X(a) - X(b)) + Math.abs(Y(a) - Y(b));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Réglages de difficulté : modifie ces valeurs puis lance « npm test ».
export const REGLAGES = { // niv = niveau du combat, n = nombre de joueurs
  pvMonstre: niv => 4 + 5 * niv,
  pvChef: n => 1 + n / 2,                                                  // multiplicateur
  pvBoss: (niv, n) => Math.round((12 + 8 * niv) * (0.8 + n * 0.1)),        // par joueur
  degats: (niv, n) => Math.round((2 + niv) * [0.8, 1, 1.12, 1.2][n - 1]),
};
export const MENACE_MAX = 12;
export const COUT_OBJET = 6;
export const TOUR_OMBRE = 12; // au-delà, le groupe perd des PV à chaque tour

export const CLASSES = {
  gardien: { nom: 'Gardien', icone: '🛡️', pv: 24, desc: 'Encaisse, protège et pousse les monstres.', deck: ['ecu', 'ecu', 'taillade', 'taillade', 'taillade', 'rempart', 'rempart', 'javelot', 'javelot', 'onde'] },
  rodeur: { nom: 'Rôdeur', icone: '🏹', pv: 18, desc: 'Tire de loin, pose pièges et poison.', deck: ['fleche', 'fleche', 'fleche', 'piege', 'piege', 'dague', 'dague', 'venin', 'venin', 'racines'] },
  mage: { nom: 'Élémentaliste', icone: '🔮', pv: 16, desc: 'Mouille puis foudroie, frappe en zone.', deck: ['giclee', 'giclee', 'eclair', 'eclair', 'eclair', 'braise', 'braise', 'bourrasque', 'bourrasque', 'givre'] },
  druide: { nom: 'Druide', icone: '🌿', pv: 20, desc: 'Soigne, renforce et immobilise.', deck: ['seve', 'seve', 'dard', 'dard', 'dard', 'ronce', 'ronce', 'ecorce', 'ecorce', 'elan'] },
};

// but : 'ennemi' | 'allie' | 'vide'. r = [portée min, portée max]. zone = rayon.
export const CARTES = {
  ecu: { n: "Coup d'écu", i: '🛡️', pa: 2, r: [1, 1], but: 'ennemi', deg: 2, pousse: 1 },
  taillade: { n: 'Taillade', i: '⚔️', pa: 3, r: [1, 1], but: 'ennemi', deg: 4 },
  rempart: { n: 'Rempart', i: '🧱', pa: 2, r: [0, 2], but: 'allie', bou: 4 },
  javelot: { n: 'Javelot', i: '🔱', pa: 3, r: [2, 4], but: 'ennemi', deg: 3 },
  onde: { n: 'Onde de choc', i: '💥', pa: 3, r: [0, 0], but: 'ennemi', deg: 2, zone: 1, pousse: 1 },
  fleche: { n: 'Flèche', i: '🏹', pa: 2, r: [2, 5], but: 'ennemi', deg: 2 },
  piege: { n: 'Piège', i: '🪤', pa: 2, r: [1, 4], but: 'vide', piege: 4 },
  dague: { n: 'Dague', i: '🗡️', pa: 2, r: [1, 1], but: 'ennemi', deg: 3 },
  venin: { n: 'Venin', i: '🐍', pa: 2, r: [1, 4], but: 'ennemi', deg: 1, poison: 2 },
  racines: { n: 'Racines', i: '🪢', pa: 2, r: [1, 4], but: 'ennemi', deg: 1, racine: 1 },
  giclee: { n: 'Giclée', i: '💧', pa: 2, r: [1, 4], but: 'ennemi', deg: 1, eau: 1, zone: 1 },
  eclair: { n: 'Éclair', i: '⚡', pa: 3, r: [1, 5], but: 'ennemi', deg: 3, foudre: 1 },
  braise: { n: 'Brasier', i: '🔥', pa: 4, r: [1, 4], but: 'ennemi', deg: 3, zone: 1 },
  bourrasque: { n: 'Rafale', i: '🌬️', pa: 2, r: [1, 3], but: 'ennemi', deg: 1, pousse: 2 },
  givre: { n: 'Givre', i: '❄️', pa: 2, r: [0, 3], but: 'allie', bou: 3 },
  seve: { n: 'Sève', i: '💚', pa: 2, r: [0, 4], but: 'allie', soin: 4 },
  dard: { n: 'Dard', i: '🌵', pa: 2, r: [1, 4], but: 'ennemi', deg: 2 },
  ronce: { n: 'Ronces', i: '🌿', pa: 3, r: [1, 3], but: 'ennemi', deg: 3, racine: 1 },
  ecorce: { n: 'Écorce', i: '🪵', pa: 2, r: [0, 3], but: 'allie', bou: 3 },
  elan: { n: 'Élan', i: '🍃', pa: 1, r: [0, 3], but: 'allie', pm: 2 },
  // Cartes de récompense. cl = classes qui peuvent les trouver (absent = toutes)
  meteore: { n: 'Météore', i: '☄️', pa: 5, r: [2, 5], but: 'ennemi', deg: 6, zone: 1, cl: ['mage'] },
  tempete: { n: 'Tempête', i: '🌩️', pa: 4, r: [1, 5], but: 'ennemi', deg: 4, zone: 1, foudre: 1, cl: ['mage', 'druide'] },
  deferlante: { n: 'Déferlante', i: '🌊', pa: 3, r: [1, 4], but: 'ennemi', deg: 3, eau: 1, pousse: 2, cl: ['mage', 'gardien'] },
  marteau: { n: 'Marteau', i: '🔨', pa: 4, r: [1, 1], but: 'ennemi', deg: 7, pousse: 1, cl: ['gardien'] },
  bastion: { n: 'Bastion', i: '🏰', pa: 3, r: [0, 3], but: 'allie', bou: 5, zone: 1, cl: ['gardien', 'druide'] },
  tirperce: { n: 'Tir perçant', i: '🎯', pa: 3, r: [2, 6], but: 'ennemi', deg: 5, cl: ['rodeur'] },
  fosse: { n: 'Fosse', i: '🕳️', pa: 3, r: [1, 4], but: 'vide', piege: 8, cl: ['rodeur'] },
  fiole: { n: 'Fiole toxique', i: '🧪', pa: 3, r: [1, 4], but: 'ennemi', poison: 4, cl: ['rodeur', 'druide'] },
  floraison: { n: 'Floraison', i: '🌸', pa: 3, r: [0, 4], but: 'allie', soin: 6, zone: 1, cl: ['druide'] },
  saut: { n: 'Bond', i: '🦘', pa: 2, r: [1, 4], but: 'vide', saut: 1 },
  concentration: { n: 'Focus', i: '🧘', pa: 0, r: [0, 0], but: 'allie', gpa: 2 },
  potion: { n: 'Potion', i: '🍷', pa: 2, r: [0, 1], but: 'allie', soin: 5 },
  lame: { n: 'Lame vive', i: '🔪', pa: 2, r: [1, 1], but: 'ennemi', deg: 4 },
};

export function carte(id) {
  const plus = id.endsWith('+');
  const c = { ...CARTES[plus ? id.slice(0, -1) : id], id };
  if (plus) {
    c.n += ' +';
    if (c.deg) c.deg += c.pa >= 4 ? 3 : 2;
    if (c.soin) c.soin += 3;
    if (c.bou) c.bou += 2;
    if (c.piege) c.piege += 3;
    if (c.poison && !c.deg) c.poison += 2;
    if (c.pm) c.pm += 1;
    if (c.gpa) c.gpa += 1;
    if (c.saut) c.pa = 1;
  }
  return c;
}

export function texte(c, st = {}) {
  const t = [];
  if (c.deg) t.push(`${c.deg + (st.deg || 0)} dégâts`);
  if (c.foudre) t.push('+2 si mouillé');
  if (c.eau) t.push('mouille');
  if (c.poison) t.push(`poison ${c.poison}`);
  if (c.racine) t.push('enracine');
  if (c.pousse) t.push(`pousse de ${c.pousse}`);
  if (c.soin) t.push(`soigne ${c.soin + (st.soin || 0)}`);
  if (c.bou) t.push(`bouclier ${c.bou}`);
  if (c.pm) t.push(`+${c.pm} PM`);
  if (c.gpa) t.push(`+${c.gpa} PA`);
  if (c.piege) t.push(`pose un piège (${c.piege} dégâts)`);
  if (c.saut) t.push('se téléporter');
  if (c.zone) t.push('en zone');
  return t.join(', ') + (c.r[1] === 0 ? ' · sur soi' : ` · portée ${c.r[0] === c.r[1] ? c.r[0] : c.r[0] + ' à ' + c.r[1]}`);
}

export const OBJETS = {
  b_arme: { n: 'Lame de braise', i: '🗡️', slot: 'arme', set: 'braise', deg: 1 },
  b_coiffe: { n: 'Coiffe de braise', i: '🪖', slot: 'coiffe', set: 'braise', pv: 4 },
  b_cape: { n: 'Cape de braise', i: '🧣', slot: 'cape', set: 'braise', bou: 1 },
  b_anneau: { n: 'Anneau de braise', i: '💍', slot: 'anneau', set: 'braise', pv: 3 },
  r_arme: { n: 'Bâton de racine', i: '🪄', slot: 'arme', set: 'racine', soin: 2 },
  r_coiffe: { n: 'Coiffe de racine', i: '👒', slot: 'coiffe', set: 'racine', pv: 7 },
  r_cape: { n: 'Cape de racine', i: '🧥', slot: 'cape', set: 'racine', bou: 2 },
  r_anneau: { n: 'Anneau de racine', i: '💚', slot: 'anneau', set: 'racine', pv: 5 },
};
export const PANOPLIES = {
  braise: { n: 'Braise', 2: { deg: 1 }, 4: { pa: 1 }, desc: '2 pièces : +1 dégât · 4 pièces : +1 PA' },
  racine: { n: 'Racine', 2: { bou: 2 }, 4: { main: 1, pm: 1 }, desc: '2 pièces : +2 bouclier par tour · 4 pièces : +1 carte et +1 PM' },
};
export const texteObjet = o => [o.deg && `+${o.deg} dégât`, o.pv && `+${o.pv} PV`, o.bou && `+${o.bou} bouclier par tour`, o.soin && `+${o.soin} aux soins`].filter(Boolean).join(', ');

export const REGIONS = [
  { n: 'Prairie des Vents', i: '🌾', relique: 'Relique du Vent', bonus: { pm: 1 }, bt: '+1 PM', m: ['🐗', '🦔'], boss: ['Grand Cornu', '🐂'] },
  { n: 'Bois Moussu', i: '🌲', relique: 'Relique de Sève', bonus: { pv: 5 }, bt: '+5 PV', m: ['🐺', '🦉'], boss: ['Mère des Souches', '🌳'] },
  { n: 'Marais Creux', i: '🪷', relique: 'Relique des Eaux', bonus: { main: 1 }, bt: '+1 carte en main', m: ['🐊', '🐸'], boss: ['Gobe-Lune', '🐙'] },
  { n: 'Désert de Verre', i: '🏜️', relique: 'Relique du Soleil', bonus: { deg: 1 }, bt: '+1 dégât', m: ['🦂', '🦅'], boss: ['Reine des Sables', '🐍'] },
  { n: 'Mont Cendre', i: '🌋', relique: 'Relique de Feu', bonus: { pa: 1 }, bt: '+1 PA', m: ['🦎', '🦇'], boss: ['Vieux Brasier', '🐉'] },
];
const FINAL = ["L'Ombre sans Nom", '👁️'];

export function stats(g, p) {
  const s = { pv: CLASSES[p.cls].pv, pa: 6, pm: 3, main: 5, deg: 0, bou: 0, soin: 0 };
  const add = b => { for (const k in s) if (b[k]) s[k] += b[k]; };
  g.reliques.forEach(r => add(REGIONS[r].bonus));
  const n = {};
  for (const id of Object.values(p.equip)) { const o = OBJETS[id]; add(o); n[o.set] = (n[o.set] || 0) + 1; }
  for (const k in n) { if (n[k] >= 2) add(PANOPLIES[k][2]); if (n[k] >= 4) add(PANOPLIES[k][4]); }
  return s;
}
export const menace = g => g.reliques.length + 2 * g.defaites + Math.floor((g.jour - 1) / 3);

export const nouvellePartie = () => ({ phase: 'salon', joueurs: [], ress: 0, reliques: [], ouvert: [0, 0, 0, 0, 0], defaites: 0, jour: 1, log: [], c: null });
const log = (g, t) => { g.log.push(t); if (g.log.length > 30) g.log.shift(); };

// ---------- Plateau ----------
const voisins = i => { const x = X(i), y = Y(i), r = []; if (x) r.push(i - 1); if (x < S - 1) r.push(i + 1); if (y) r.push(i - S); if (y < S - 1) r.push(i + S); return r; };
export const uniteEn = (c, i) => c.unites.find(u => u.pos === i);
const libre = (c, i) => !c.murs.includes(i) && !uniteEn(c, i);
// On peut passer par-dessus un joueur K.-O., mais pas s'arrêter dessus.
const passable = (c, i) => { const u = uniteEn(c, i); return !c.murs.includes(i) && (!u || u.pv <= 0); };

function bfs(depart, max, passe) {
  const d = { [depart]: 0 }, par = {}, f = [depart];
  while (f.length) { const a = f.shift(); if (d[a] >= max) continue; for (const v of voisins(a)) if (!(v in d) && passe(v)) { d[v] = d[a] + 1; par[v] = a; f.push(v); } }
  return { d, par };
}
export function atteignables(c, u) {
  if (u.st.racine || u.pv <= 0) return [];
  const { d } = bfs(u.pos, u.pm, i => passable(c, i));
  return Object.keys(d).map(Number).filter(i => libre(c, i));
}
export function ligneDeVue(c, a, b) {
  const dx = X(b) - X(a), dy = Y(b) - Y(a), n = Math.max(Math.abs(dx), Math.abs(dy)) * 4;
  for (let k = 1; k < n; k++) {
    const x = Math.floor(X(a) + 0.5 + dx * k / n), y = Math.floor(Y(a) + 0.5 + dy * k / n), i = y * S + x;
    if (i !== a && i !== b && c.murs.includes(i)) return false;
  }
  return true;
}
export function cibles(c, u, k) {
  const r = [];
  for (let i = 0; i < S * S; i++) {
    const d = dist(u.pos, i);
    if (d < k.r[0] || d > k.r[1] || c.murs.includes(i) || !ligneDeVue(c, u.pos, i)) continue;
    const v = uniteEn(c, i);
    if (k.but === 'vide') { if (!v && !c.pieges.some(p => p.pos === i)) r.push(i); }
    else if (k.zone) { if (c.unites.some(w => dist(w.pos, i) <= k.zone && w.pv > 0 && w.camp === (k.but === 'ennemi' ? 'm' : 'j'))) r.push(i); }
    else if (v && v.pv > 0 && v.camp === (k.but === 'ennemi' ? 'm' : 'j')) r.push(i);
  }
  return r;
}
const fx = (c, pos, t, k) => { c.fx.push({ id: ++c.fxn, pos, t, k }); if (c.fx.length > 24) c.fx.shift(); };

function blesser(g, u, n) {
  const c = g.c;
  if (u.pv <= 0 || n <= 0) return;
  const abs = Math.min(u.bou, n); u.bou -= abs; n -= abs;
  if (abs) fx(c, u.pos, `🛡${abs}`, 'bou');
  if (!n) return;
  u.pv = Math.max(0, u.pv - n); fx(c, u.pos, `-${n}`, 'deg');
  if (u.pv === 0) {
    log(g, u.camp === 'm' ? `${u.nom} est vaincu.` : `${u.nom} est K.-O. !`);
    if (u.camp === 'm') c.unites = c.unites.filter(v => v !== u);
    else { u.fini = true; u.st = {}; u.bou = 0; }
  }
}
function entrer(g, u) { // déclenche un piège ; seuls les monstres y sont sensibles
  const c = g.c, k = c.pieges.findIndex(p => p.pos === u.pos);
  if (k < 0 || u.camp !== 'm') return false;
  const p = c.pieges.splice(k, 1)[0]; log(g, `${u.nom} tombe dans un piège.`); blesser(g, u, p.deg); return true;
}
function pousser(g, depuis, u, n) {
  const c = g.c, dx = X(u.pos) - X(depuis), dy = Y(u.pos) - Y(depuis);
  if (!dx && !dy) return;
  const [sx, sy] = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  for (let k = 0; k < n && u.pv > 0; k++) {
    const x = X(u.pos) + sx, y = Y(u.pos) + sy;
    if (x < 0 || y < 0 || x >= S || y >= S || !libre(c, y * S + x)) { blesser(g, u, (n - k) * 2); return; }
    u.pos = y * S + x;
    if (entrer(g, u)) return;
  }
}

// ---------- Combat ----------
export function lancerCombat(g, type, region) {
  const n = g.joueurs.length, final = type === 'final', boss = type !== 'combat';
  const niv = (final ? 5 : region + 1) + Math.floor(g.reliques.length / 2);
  const c = g.c = { type, region, niv, tour: 0, aqui: 'j', unites: [], murs: [], pieges: [], file: [], fx: [], fxn: 0 };
  while (c.murs.length < 6) { const i = 2 * S + rnd(4 * S); if (!c.murs.includes(i)) c.murs.push(i); }
  g.joueurs.forEach((p, k) => {
    const s = stats(g, p);
    c.unites.push({ id: 'j' + k, camp: 'j', j: k, nom: p.nom, icone: CLASSES[p.cls].icone, pos: 6 * S + [2, 5, 3, 4][k] + (k > 1 ? S : 0), pv: s.pv, max: s.pv, bou: 0, st: {}, pioche: shuffle([...p.deck]), main: [], defausse: [], stats: s });
  });
  const places = shuffle([...Array(2 * S).keys()]), deg = REGLAGES.degats(niv, n);
  const monstre = o => c.unites.push({ id: 'm' + c.unites.length, camp: 'm', pos: places.pop(), bou: 0, st: {}, max: o.pv, deg, intents: [], ...o });
  if (boss) {
    const [nom, icone] = final ? FINAL : REGIONS[region].boss;
    monstre({ nom, icone, pv: n * REGLAGES.pvBoss(niv, n), portee: 2, pmMax: 3, boss: true });
  } else {
    const R = REGIONS[region], pv = REGLAGES.pvMonstre(niv);
    for (let k = 0; k < n; k++) { const loin = k % 2; monstre({ nom: loin ? 'Tireur' : 'Rôdailleur', icone: R.m[loin], pv, portee: loin ? 4 : 1, pmMax: loin ? 2 : 3 }); }
    monstre({ nom: 'Chef', icone: R.m[0], pv: Math.round(pv * REGLAGES.pvChef(n)), portee: 1, pmMax: 3, chef: true });
  }
  g.phase = 'combat';
  log(g, final ? "L'Ombre sans Nom se dresse devant vous." : boss ? `${REGIONS[region].boss[0]} garde la relique.` : `Combat : ${REGIONS[region].n}.`);
  nouveauTour(g);
}
function nouveauTour(g) {
  const c = g.c; c.tour++; c.aqui = 'j';
  if (c.tour > TOUR_OMBRE) { // empêche les combats sans fin
    log(g, "L'Ombre ronge le groupe.");
    c.unites.filter(u => u.camp === 'j').forEach(u => blesser(g, u, 2 * (c.tour - TOUR_OMBRE)));
    if (finCombat(g)) return;
  }
  const vivants = c.unites.filter(u => u.camp === 'j' && u.pv > 0);
  for (const u of c.unites) {
    if (u.camp === 'j') {
      u.pa = u.stats.pa; u.pm = u.stats.pm; u.fini = u.pv <= 0;
      if (u.pv > 0) { u.bou = u.stats.bou; piocher(u, u.stats.main); }
    } else {
      u.intents = [];
      for (let k = 0; k < (u.boss ? g.joueurs.length : 1); k++) {
        const t = pick(vivants);
        const zone = (u.boss && Math.random() < 0.45) || (u.chef && Math.random() < 0.25);
        u.intents.push(zone ? { k: 'zone', cases: [t.pos, ...voisins(t.pos)].filter(i => !c.murs.includes(i)), deg: u.deg + 2 } : { k: 'coup', t: t.id, deg: u.deg });
      }
    }
  }
}
function piocher(u, n) {
  while (u.main.length < n) {
    if (!u.pioche.length) { if (!u.defausse.length) return; u.pioche = shuffle(u.defausse); u.defausse = []; }
    u.main.push(u.pioche.pop());
  }
}
function jouerCarte(g, u, idx, cible) {
  const c = g.c, id = u.main[idx]; if (!id) return 'Carte introuvable';
  const k = carte(id);
  if (k.pa > u.pa) return 'Pas assez de PA';
  if (!cibles(c, u, k).includes(cible)) return 'Cible impossible';
  u.pa -= k.pa; u.main.splice(idx, 1); u.defausse.push(id);
  log(g, `${u.nom} joue ${k.n}.`);
  if (k.piege) { c.pieges.push({ pos: cible, deg: k.piege }); return; }
  if (k.saut) { u.pos = cible; return; }
  const camp = k.but === 'ennemi' ? 'm' : 'j';
  const touches = c.unites.filter(v => v.camp === camp && v.pv > 0 && dist(v.pos, cible) <= (k.zone || 0));
  for (const v of touches) {
    if (k.deg) {
      let d = k.deg + u.stats.deg;
      if (k.foudre && v.st.mouille) { d += 2; delete v.st.mouille; }
      blesser(g, v, d);
    }
    if (v.pv <= 0) continue;
    if (k.eau) v.st.mouille = 1;
    if (k.poison) v.st.poison = (v.st.poison || 0) + k.poison;
    if (k.racine) v.st.racine = 1;
    if (k.pousse) pousser(g, u.pos, v, k.pousse);
    if (k.soin) { const s = Math.min(v.max - v.pv, k.soin + u.stats.soin); v.pv += s; fx(c, v.pos, `+${s}`, 'soin'); }
    if (k.bou) { v.bou += k.bou; fx(c, v.pos, `🛡+${k.bou}`, 'bou'); }
    if (k.pm) v.pm += k.pm;
    if (k.gpa) v.pa += k.gpa;
  }
  finCombat(g);
}
function finCombat(g) {
  const c = g.c;
  if (!c || g.phase !== 'combat') return true;
  if (!c.unites.some(u => u.camp === 'm')) {
    if (c.type === 'final') { g.phase = 'gagne'; g.c = null; log(g, "L'Ombre est vaincue !"); return true; }
    const gain = g.joueurs.length * 2 + c.niv; g.ress += gain;
    g.butin = { gain, relique: null };
    if (c.type === 'boss') { g.reliques.push(c.region); g.butin.relique = c.region; log(g, `${REGIONS[c.region].relique} obtenue !`); }
    else g.ouvert[c.region] = 1;
    g.phase = 'butin'; g.c = null;
    g.joueurs.forEach(p => {
      const pool = Object.keys(CARTES).filter(id => { const k = CARTES[id]; const depart = CLASSES[p.cls].deck.includes(id); return depart || (k.cl ? k.cl.includes(p.cls) : !Object.values(CLASSES).some(q => q.deck.includes(id))); });
      // les cartes rares sortent plus souvent que les cartes de départ
      const rares = shuffle(pool.filter(id => !CLASSES[p.cls].deck.includes(id)));
      p.choix = [...rares.slice(0, 2), pick(CLASSES[p.cls].deck) + '+'];
    });
    return true;
  }
  if (!c.unites.some(u => u.camp === 'j' && u.pv > 0)) {
    g.defaites++; g.ress = Math.ceil(g.ress / 2); g.c = null;
    log(g, 'Le groupe est vaincu et se replie en ville.');
    finJour(g); return true;
  }
  return false;
}
function finJour(g) {
  g.jour++; g.butin = null; g.phase = 'carte';
  g.joueurs.forEach(p => { p.action = null; p.vote = null; p.choix = null; });
  if (menace(g) >= MENACE_MAX) { g.phase = 'perdu'; log(g, "L'Ombre a recouvert le monde."); }
}
// Une étape du tour des monstres. Le serveur l'appelle à intervalles réguliers.
export function etapeMonstre(g) {
  const c = g.c; if (g.phase !== 'combat' || c.aqui !== 'm') return false;
  let e; do e = c.file.shift(); while (e && !c.unites.some(u => u.id === e.id));
  if (!e) { nouveauTour(g); return false; }
  const u = c.unites.find(v => v.id === e.id), it = u.intents.shift();
  if (e.n === 0 && u.st.poison) { const p = u.st.poison; if (p > 1) u.st.poison--; else delete u.st.poison; blesser(g, u, p); if (finCombat(g)) return false; if (u.pv <= 0) return true; }
  if (it.k === 'zone') {
    log(g, `${u.nom} frappe la zone marquée.`);
    it.cases.forEach(i => fx(c, i, '💢', 'zone'));
    c.unites.filter(v => v.camp === 'j' && it.cases.includes(v.pos)).forEach(v => blesser(g, v, it.deg));
  } else {
    const vivants = c.unites.filter(v => v.camp === 'j' && v.pv > 0);
    let t = vivants.find(v => v.id === it.t) || vivants.sort((a, b) => dist(a.pos, u.pos) - dist(b.pos, u.pos))[0];
    const peut = (pos, v) => dist(pos, v.pos) <= u.portee && ligneDeVue(c, pos, v.pos);
    if (!peut(u.pos, t) && !u.st.racine) {
      const { d, par } = bfs(u.pos, u.pmMax, i => passable(c, i));
      const vers = bfs(t.pos, 99, i => !c.murs.includes(i)).d;
      const cases = Object.keys(d).map(Number).filter(i => i === u.pos || libre(c, i));
      const bonnes = cases.filter(i => peut(i, t)).sort((a, b) => d[a] - d[b]);
      let but = bonnes[0] ?? cases.sort((a, b) => (vers[a] ?? 99) - (vers[b] ?? 99) || d[a] - d[b])[0];
      const chemin = []; while (but !== u.pos) { chemin.unshift(but); but = par[but]; }
      for (const i of chemin) { if (!libre(c, i)) continue; u.pos = i; if (entrer(g, u)) break; }
    }
    if (u.pv > 0) {
      if (!peut(u.pos, t)) t = vivants.find(v => peut(u.pos, v));
      if (t) { log(g, `${u.nom} attaque ${t.nom}.`); blesser(g, t, it.deg); }
    }
  }
  if (!u.intents.length) delete u.st.racine;
  return !finCombat(g);
}

// ---------- Avancement collectif ----------
// Les joueurs déconnectés (on === false) ne bloquent pas les autres.
export function avancer(g) {
  const act = g.joueurs.filter(p => p.on !== false);
  if (!act.length) return;
  if (g.phase === 'combat' && g.c.aqui === 'j') {
    if (g.c.unites.every(u => u.camp === 'm' || u.fini || g.joueurs[u.j].on === false)) {
      g.c.aqui = 'm'; g.c.file = [];
      g.c.unites.filter(u => u.camp === 'm').forEach(u => u.intents.forEach((_, n) => g.c.file.push({ id: u.id, n })));
    }
  } else if (g.phase === 'butin') {
    if (act.every(p => !p.choix)) finJour(g);
  } else if (g.phase === 'carte' && act.every(p => p.vote)) {
    const n = {}; act.forEach(p => n[p.vote] = (n[p.vote] || 0) + 1);
    const m = Math.max(...Object.values(n)), v = pick(Object.keys(n).filter(k => n[k] === m)).split(':');
    lancerCombat(g, v[0], Number(v[1]) || 0);
  }
}
export const destinations = g => {
  if (g.reliques.length === 5) return ['final:0'];
  const r = [];
  REGIONS.forEach((_, k) => { if (g.reliques.includes(k)) return; r.push('combat:' + k); if (g.ouvert[k]) r.push('boss:' + k); });
  return r;
};

// Applique l'action d'un joueur. Renvoie un message d'erreur, ou undefined.
export function agir(g, k, m) {
  const p = g.joueurs[k]; if (!p) return 'Joueur inconnu';
  if (m.t === 'verifier') { avancer(g); return; }
  if (m.t === 'commencer') { if (g.phase !== 'salon') return; g.phase = 'carte'; log(g, 'Le voyage commence.'); return; }
  if (m.t === 'rejouer') { if (g.phase !== 'gagne' && g.phase !== 'perdu') return; const j = g.joueurs; Object.assign(g, nouvellePartie()); delete g.butin; g.joueurs = j.map(q => nouveauJoueur(q.jeton, q.nom, q.cls, q.on)); return; }

  if (g.phase === 'carte') {
    if (m.t === 'vote') { if (!destinations(g).includes(m.v)) return 'Destination impossible'; p.vote = m.v; avancer(g); return; }
    if (p.action) return 'Tu as déjà agi aujourd\'hui';
    if (m.t === 'recolter') { g.ress += 3; p.action = 'récolte'; log(g, `${p.nom} récolte 3 ressources.`); return; }
    if (m.t === 'fabriquer') {
      const o = Object.hasOwn(OBJETS, m.id) && OBJETS[m.id]; if (!o) return 'Objet inconnu';
      if (p.equip[o.slot] === m.id) return 'Déjà équipé';
      if (g.ress < COUT_OBJET) return 'Pas assez de ressources';
      g.ress -= COUT_OBJET; p.equip[o.slot] = m.id; p.action = 'forge'; log(g, `${p.nom} fabrique : ${o.n}.`); return;
    }
    if (m.t === 'entrainer') {
      const i = p.deck.indexOf(m.id); if (i < 0) return 'Carte introuvable';
      if (m.mode === 'retirer') { if (p.deck.length <= 6) return 'Il faut garder au moins 6 cartes'; p.deck.splice(i, 1); }
      else { if (m.id.endsWith('+')) return 'Déjà améliorée'; p.deck[i] += '+'; }
      p.action = 'entraînement'; log(g, `${p.nom} s'entraîne.`); return;
    }
    return;
  }
  if (g.phase === 'butin' && m.t === 'choisir') {
    if (!p.choix) return;
    if (m.id !== null) { if (!p.choix.includes(m.id)) return 'Choix impossible'; p.deck.push(m.id); }
    p.choix = null; avancer(g); return;
  }
  if (g.phase === 'combat') {
    const c = g.c, u = c.unites.find(v => v.j === k && v.camp === 'j');
    if (c.aqui !== 'j') return 'Les monstres jouent';
    if (!u || u.pv <= 0) return 'Tu es K.-O.';
    if (m.t === 'fin') { u.fini = true; avancer(g); return; }
    if (u.fini) return 'Tu as terminé ton tour';
    if (m.t === 'bouger') {
      const { d } = bfs(u.pos, u.pm, i => passable(c, i));
      if (!atteignables(c, u).includes(m.pos)) return 'Case hors de portée';
      u.pm -= d[m.pos]; u.pos = m.pos; return;
    }
    // Un double appui ne doit pas jouer la carte suivante.
    if ((m.t === 'carte' || m.t === 'defausser') && m.id !== u.main[m.idx]) return;
    if (m.t === 'carte') return jouerCarte(g, u, m.idx, m.pos);
    if (m.t === 'defausser') { if (!u.main[m.idx]) return; u.defausse.push(u.main.splice(m.idx, 1)[0]); return; }
    if (m.t === 'relever') {
      const v = uniteEn(c, m.pos);
      if (!v || v.camp !== 'j' || v.pv > 0 || dist(u.pos, v.pos) !== 1) return 'Personne à relever ici';
      if (v.releve) return `${v.nom} a déjà été relevé dans ce combat`;
      if (u.pa < 3) return 'Il faut 3 PA pour relever';
      u.pa -= 3; v.releve = true; v.pv = 8; v.fini = true; fx(c, v.pos, '💖', 'soin'); log(g, `${u.nom} relève ${v.nom}.`); return;
    }
  }
}
export function nouveauJoueur(jeton, nom, cls, on = true) {
  return { jeton, nom, cls, on, deck: [...CLASSES[cls].deck], equip: {}, action: null, vote: null, choix: null };
}

// Ce que chaque écran a le droit de voir (k = -1 pour l'écran principal).
export function vue(g, k) {
  const v = structuredClone(g);
  v.moi = k;
  v.joueurs.forEach((p, i) => { delete p.jeton; if (i !== k) { p.choix = p.choix ? true : null; } });
  if (v.c) v.c.unites.forEach(u => { if (u.camp === 'j') { u.nbMain = u.main.length; delete u.pioche; delete u.defausse; if (u.j !== k) delete u.main; } });
  return v;
}

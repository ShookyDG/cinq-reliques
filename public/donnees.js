// Toutes les données du jeu : c'est ici qu'on ajoute des cartes, des classes ou des régions,
// et qu'on règle la difficulté. Après un changement, lance « npm test ».

export const REGLAGES = { // niv = niveau du combat, n = nombre de joueurs
  pvMonstre: niv => Math.round(4 + 5 * niv + 0.5 * niv * niv),
  pvChef: n => 1 + n / 2,                                             // multiplicateur
  pvBoss: (niv, n) => Math.round((12 + 7.5 * niv + 0.75 * niv * niv) * (0.8 + n * 0.1)),   // par joueur
  degats: (niv, n) => Math.round((2 + 1.3 * niv) * [0.8, 1, 1.12, 1.2][n - 1]),
  pas: 8,              // déplacements du groupe par jour
  joursMenace: 3,      // la menace monte de 1 tous les X jours
  // Butin, pour chaque joueur
  chanceRessource: 0.8, chanceEssence: 0.12, chanceObjet: 0.07,       // par monstre fouillé
  chanceObjetChef: 0.2, chanceObjetElite: 0.45,
  rarete: [0.7, 0.25, 0.05],                                          // commun, rare, épique
  raretePlus: [0.3, 0.6, 0.1],                                       // boss, élites et coffres
};
export const MENACE_MAX = 12;
export const TOUR_OMBRE = 12; // au-delà, le groupe perd des PV à chaque tour de combat
export const SAC_MAX = 12;

// ---------- Éléments ----------
export const ELEMENTS = {
  feu: { n: 'Feu', i: '🔥', c: '#e8703a', desc: '+1 dégât tous les 3 points' },
  terre: { n: 'Terre', i: '🪨', c: '#a9804f', desc: '+2 PV par point, −1 dégât subi tous les 5 points' },
  eau: { n: 'Eau', i: '💧', c: '#4aa3cf', desc: '+1 aux soins et boucliers tous les 3 points, +1 PV rendu par tour tous les 5 points' },
  air: { n: 'Air', i: '💨', c: '#8fb8a8', desc: "+3 % d'esquive par point (45 % maximum), +1 PM tous les 8 points" },
};
// Eau bat Feu, Feu bat Air, Air bat Terre, Terre bat Eau.
export const BAT = { eau: 'feu', feu: 'air', air: 'terre', terre: 'eau' };
export const BONUS_FAIBLESSE = 2;
export function bonusElements(e) {
  return { deg: Math.floor(e.feu / 3), pv: e.terre * 2, res: Math.floor(e.terre / 5), soin: Math.floor(e.eau / 3), regen: Math.floor(e.eau / 5), esq: Math.min(45, e.air * 3), pm: Math.floor(e.air / 8) };
}

// ---------- Classes ----------
export const CLASSES = {
  gardien: { nom: 'Gardien', icone: '🛡️', pv: 24, el: 'terre', desc: 'Encaisse, protège et pousse les monstres.', deck: ['ecu', 'ecu', 'taillade', 'taillade', 'taillade', 'rempart', 'rempart', 'javelot', 'javelot', 'onde'] },
  rodeur: { nom: 'Rôdeur', icone: '🏹', pv: 18, el: 'air', desc: 'Tire de loin, esquive, pose pièges et poison.', deck: ['fleche', 'fleche', 'fleche', 'piege', 'piege', 'dague', 'dague', 'venin', 'venin', 'racines'] },
  mage: { nom: 'Élémentaliste', icone: '🔮', pv: 16, el: 'feu', desc: 'Mouille puis foudroie, frappe en zone.', deck: ['giclee', 'giclee', 'eclair', 'eclair', 'eclair', 'braise', 'braise', 'bourrasque', 'bourrasque', 'givre'] },
  druide: { nom: 'Druide', icone: '🌿', pv: 20, el: 'eau', desc: 'Soigne, renforce et immobilise.', deck: ['seve', 'seve', 'dard', 'dard', 'dard', 'ronce', 'ronce', 'ecorce', 'ecorce', 'elan'] },
};

// ---------- Cartes ----------
// but : 'ennemi' | 'allie' | 'vide'. r = [portée min, portée max]. zone = rayon. el = élément.
export const CARTES = {
  ecu: { n: "Coup d'écu", i: '🛡️', el: 'terre', pa: 2, r: [1, 1], but: 'ennemi', deg: 2, pousse: 1 },
  taillade: { n: 'Taillade', i: '⚔️', el: 'feu', pa: 3, r: [1, 1], but: 'ennemi', deg: 4 },
  rempart: { n: 'Rempart', i: '🧱', el: 'terre', pa: 2, r: [0, 2], but: 'allie', bou: 4 },
  javelot: { n: 'Javelot', i: '🔱', el: 'air', pa: 3, r: [2, 4], but: 'ennemi', deg: 3 },
  onde: { n: 'Onde de choc', i: '💥', el: 'terre', pa: 3, r: [0, 0], but: 'ennemi', deg: 2, zone: 1, pousse: 1 },
  fleche: { n: 'Flèche', i: '🏹', el: 'air', pa: 2, r: [2, 5], but: 'ennemi', deg: 2 },
  piege: { n: 'Piège', i: '🪤', el: 'terre', pa: 2, r: [1, 4], but: 'vide', piege: 4 },
  dague: { n: 'Dague', i: '🗡️', el: 'feu', pa: 2, r: [1, 1], but: 'ennemi', deg: 3 },
  venin: { n: 'Venin', i: '🐍', el: 'eau', pa: 2, r: [1, 4], but: 'ennemi', deg: 1, poison: 2 },
  racines: { n: 'Racines', i: '🪢', el: 'terre', pa: 2, r: [1, 4], but: 'ennemi', deg: 1, racine: 1 },
  giclee: { n: 'Giclée', i: '💧', el: 'eau', pa: 2, r: [1, 4], but: 'ennemi', deg: 1, eau: 1, zone: 1 },
  eclair: { n: 'Éclair', i: '⚡', el: 'air', pa: 3, r: [1, 5], but: 'ennemi', deg: 3, foudre: 1 },
  braise: { n: 'Brasier', i: '🔥', el: 'feu', pa: 4, r: [1, 4], but: 'ennemi', deg: 3, zone: 1 },
  bourrasque: { n: 'Rafale', i: '🌬️', el: 'air', pa: 2, r: [1, 3], but: 'ennemi', deg: 1, pousse: 2 },
  givre: { n: 'Givre', i: '❄️', el: 'eau', pa: 2, r: [0, 3], but: 'allie', bou: 3 },
  seve: { n: 'Sève', i: '💚', el: 'eau', pa: 2, r: [0, 4], but: 'allie', soin: 4 },
  dard: { n: 'Dard', i: '🌵', el: 'terre', pa: 2, r: [1, 4], but: 'ennemi', deg: 2 },
  ronce: { n: 'Ronces', i: '🌿', el: 'terre', pa: 3, r: [1, 3], but: 'ennemi', deg: 3, racine: 1 },
  ecorce: { n: 'Écorce', i: '🪵', el: 'terre', pa: 2, r: [0, 3], but: 'allie', bou: 3 },
  elan: { n: 'Élan', i: '🍃', el: 'air', pa: 1, r: [0, 3], but: 'allie', pm: 2 },
  // Cartes de récompense. cl = classes qui peuvent les trouver (absent = toutes)
  meteore: { n: 'Météore', i: '☄️', el: 'feu', pa: 5, r: [2, 5], but: 'ennemi', deg: 6, zone: 1, cl: ['mage'] },
  tempete: { n: 'Tempête', i: '🌩️', el: 'air', pa: 4, r: [1, 5], but: 'ennemi', deg: 4, zone: 1, foudre: 1, cl: ['mage', 'druide'] },
  deferlante: { n: 'Déferlante', i: '🌊', el: 'eau', pa: 3, r: [1, 4], but: 'ennemi', deg: 3, eau: 1, pousse: 2, cl: ['mage', 'gardien'] },
  marteau: { n: 'Marteau', i: '🔨', el: 'terre', pa: 4, r: [1, 1], but: 'ennemi', deg: 7, pousse: 1, cl: ['gardien'] },
  bastion: { n: 'Bastion', i: '🏰', el: 'terre', pa: 3, r: [0, 3], but: 'allie', bou: 5, zone: 1, cl: ['gardien', 'druide'] },
  tirperce: { n: 'Tir perçant', i: '🎯', el: 'air', pa: 3, r: [2, 6], but: 'ennemi', deg: 5, cl: ['rodeur'] },
  fosse: { n: 'Fosse', i: '🕳️', el: 'terre', pa: 3, r: [1, 4], but: 'vide', piege: 8, cl: ['rodeur'] },
  fiole: { n: 'Fiole toxique', i: '🧪', el: 'eau', pa: 3, r: [1, 4], but: 'ennemi', poison: 4, cl: ['rodeur', 'druide'] },
  floraison: { n: 'Floraison', i: '🌸', el: 'eau', pa: 3, r: [0, 4], but: 'allie', soin: 6, zone: 1, cl: ['druide'] },
  saut: { n: 'Bond', i: '🦘', el: 'air', pa: 2, r: [1, 4], but: 'vide', saut: 1 },
  concentration: { n: 'Focus', i: '🧘', el: 'eau', pa: 0, r: [0, 0], but: 'allie', gpa: 2 },
  potion: { n: 'Potion', i: '🍷', el: 'eau', pa: 2, r: [0, 1], but: 'allie', soin: 5 },
  lame: { n: 'Lame vive', i: '🔪', el: 'feu', pa: 2, r: [1, 1], but: 'ennemi', deg: 4 },
  lave: { n: 'Jet de lave', i: '🌋', el: 'feu', pa: 3, r: [1, 3], but: 'ennemi', deg: 5 },
  peauroc: { n: 'Peau de roc', i: '🗿', el: 'terre', pa: 2, r: [0, 2], but: 'allie', bou: 2, res: 2 },
  source: { n: 'Source vive', i: '⛲', el: 'eau', pa: 2, r: [0, 3], but: 'allie', force: 2, soin: 2 },
  brume: { n: 'Brume', i: '🌫️', el: 'air', pa: 2, r: [0, 3], but: 'allie', esq: 40 },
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
    if (c.force) c.force += 1;
    if (c.esq) c.esq += 20;
    if (c.saut) c.pa = 1;
  }
  return c;
}
export function texte(c, st = {}) {
  const t = [], so = st.soin || 0;
  if (c.deg) t.push(`${c.deg + (st.deg || 0)} dégâts`);
  if (c.foudre) t.push('+2 si mouillé');
  if (c.eau) t.push('mouille');
  if (c.poison) t.push(`poison ${c.poison}`);
  if (c.racine) t.push('enracine');
  if (c.pousse) t.push(`pousse de ${c.pousse}`);
  if (c.soin) t.push(`soigne ${c.soin + so}`);
  if (c.bou) t.push(`bouclier ${c.bou + so}`);
  if (c.force) t.push(`+${c.force} dégâts ce tour`);
  if (c.res) t.push(`−${c.res} dégâts subis ce tour`);
  if (c.esq) t.push(`+${c.esq} % d'esquive ce tour`);
  if (c.pm) t.push(`+${c.pm} PM`);
  if (c.gpa) t.push(`+${c.gpa} PA`);
  if (c.piege) t.push(`pose un piège (${c.piege} dégâts)`);
  if (c.saut) t.push('se téléporter');
  if (c.zone) t.push('en zone');
  return t.join(', ') + (c.r[1] === 0 ? ' · sur soi' : ` · portée ${c.r[0] === c.r[1] ? c.r[0] : c.r[0] + ' à ' + c.r[1]}`);
}

// ---------- Ressources et objets ----------
// Chaque ressource sert aux objets de son élément. Le verre remplace n'importe laquelle.
export const RESSOURCES = {
  plume: { n: 'Plume', i: '🪶', el: 'air' }, bois: { n: 'Bois', i: '🪵', el: 'terre' }, perle: { n: 'Perle', i: '🫧', el: 'eau' },
  verre: { n: 'Verre', i: '💠' }, cendre: { n: 'Cendre', i: '🌑', el: 'feu' }, essence: { n: 'Essence', i: '✨' },
};
export const RESSOURCE_DE = { air: 'plume', terre: 'bois', eau: 'perle', feu: 'cendre' };
export const SLOTS = { arme: { n: 'Lame', i: '🗡️' }, coiffe: { n: 'Coiffe', i: '🪖' }, cape: { n: 'Cape', i: '🧣' }, anneau: { n: 'Anneau', i: '💍' } };
export const RARETES = [{ n: 'commun', c: '#c9d3c4' }, { n: 'rare', c: '#5cb8ff' }, { n: 'épique', c: '#d58bff' }];
const SUFFIXE = { feu: 'de braise', terre: 'de pierre', eau: 'des sources', air: 'des vents' };
// Coût : [ressources de l'élément, essences]. L'indice est la rareté obtenue.
export const COUTS = [[4, 0], [6, 2], [12, 8]];
export const PANOPLIES = {
  feu: { 4: { pa: 1 }, t: '+1 PA' }, terre: { 4: { bou: 4 }, t: '+4 bouclier par tour' },
  eau: { 4: { main: 1 }, t: '+1 carte en main' }, air: { 4: { pm: 1, esq: 10 }, t: "+1 PM et +10 % d'esquive" },
}; // 2 pièces : +2 dans l'élément
export const nomObjet = o => `${SLOTS[o.slot].n} ${SUFFIXE[o.el]}`;
export function bonusObjet(o) { // r : 0 commun, 1 rare, 2 épique
  const f = o.r + 1, b = { el: { [o.el]: f } };
  if (o.slot === 'arme') b.el[o.el]++;
  if (o.slot === 'coiffe') b.pv = 2 * f;
  if (o.slot === 'cape') b.bou = f;
  if (o.slot === 'anneau') b.el[o.el2] = (b.el[o.el2] || 0) + f;
  return b;
}
export function texteObjet(o) {
  const b = bonusObjet(o);
  return [...Object.entries(b.el).map(([e, n]) => `+${n} ${ELEMENTS[e].n}`), b.pv && `+${b.pv} PV`, b.bou && `+${b.bou} bouclier par tour`].filter(Boolean).join(', ');
}

// ---------- Régions ----------
// el absent : les monstres y ont des éléments variés et le boss change d'élément à chaque tour.
export const REGIONS = [
  { n: 'Prairie des Vents', i: '🌾', c: '#c9c46a', el: 'air', res: 'plume', centre: [2, 1.5], relique: 'Relique du Vent', bonus: { pm: 1 }, bt: '+1 PM', m: ['🐗', '🦔'], boss: ['Grand Cornu', '🐂'] },
  { n: 'Bois Moussu', i: '🌲', c: '#5f9a55', el: 'terre', res: 'bois', centre: [10, 1], relique: 'Relique de Sève', bonus: { pv: 5 }, bt: '+5 PV', m: ['🐺', '🦉'], boss: ['Mère des Souches', '🌳'] },
  { n: 'Marais Creux', i: '🪷', c: '#5f9591', el: 'eau', res: 'perle', centre: [11, 6.5], relique: 'Relique des Eaux', bonus: { main: 1 }, bt: '+1 carte en main', m: ['🐊', '🐸'], boss: ['Gobe-Lune', '🐙'] },
  { n: 'Désert de Verre', i: '🏜️', c: '#e3b877', res: 'verre', centre: [6, 8], relique: 'Relique du Soleil', bonus: { deg: 1 }, bt: '+1 dégât', m: ['🦂', '🦅'], boss: ['Reine des Sables', '🐍'] },
  { n: 'Mont Cendre', i: '🌋', c: '#b5735f', el: 'feu', res: 'cendre', centre: [1.5, 6.5], relique: 'Relique de Feu', bonus: { pa: 1 }, bt: '+1 PA', m: ['🦎', '🦇'], boss: ['Vieux Brasier', '🐉'] },
];
export const FINAL = ["L'Ombre sans Nom", '👁️'];

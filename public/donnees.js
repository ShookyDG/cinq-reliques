// Toutes les données du jeu : c'est ici qu'on ajoute des cartes, des classes ou des régions,
// et qu'on règle la difficulté. Après un changement, lance « npm test ».

export const REGLAGES = { // niv = niveau du combat, n = nombre de joueurs
  pvMonstre: niv => Math.round(4 + 4.6 * niv + 0.45 * niv * niv),
  pvChef: n => 1 + n / 2,                                             // multiplicateur
  pvBoss: (niv, n) => Math.round((12 + 7.5 * niv + 0.75 * niv * niv) * (0.8 + n * 0.1)),   // par joueur
  degats: (niv, n) => Math.round((2 + 1.3 * niv) * [0.68, 1, 1.12, 1.2][n - 1]),
  pas: 11,             // déplacements du groupe par jour
  pvSalle: 0.75,       // PV des monstres dans les salles de donjon
  joursMenace: 4,      // la menace monte de 1 tous les X jours
  // Butin, pour chaque joueur
  chanceRessource: 0.8, chanceEssence: 0.12, chanceObjet: 0.07,       // par monstre fouillé
  chanceObjetChef: 0.2, chanceObjetElite: 0.45,
  rarete: [0.7, 0.25, 0.05],                                          // commun, rare, épique
  raretePlus: [0.3, 0.6, 0.1],                                       // boss, élites et coffres
};
// Choisie au salon. pv et deg multiplient ceux des monstres ; menace = nombre de points avant de perdre.
export const DIFFICULTES = {
  facile: { n: 'Balade', i: '🌾', d: 'Pour découvrir le jeu tranquillement.', pv: 0.65, deg: 0.55, pas: 2, menace: 18 },
  normal: { n: 'Aventure', i: '⚔️', d: "L'équilibre prévu, avec des donjons qui résistent.", pv: 0.95, deg: 0.9, pas: 0, menace: 14 },
  difficile: { n: 'Périple', i: '🔥', d: 'Monstres plus solides. Il faut jouer ensemble.', pv: 1.1, deg: 1.1, pas: 0, menace: 13 },
  cauchemar: { n: 'Cauchemar', i: '☠️', d: "Pour les groupes qui connaissent leurs cartes par cœur.", pv: 1.25, deg: 1.3, pas: 0, menace: 12 },
};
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
export const CLASSES = { // meca : mécanique propre à la classe, codée dans game.js
  gardien: { nom: "Gardien", icone: "🛡️", pv: 24, el: "terre", desc: "Encaisse, protège et pousse les monstres.", meca: { n: "Muraille", t: "La moitié de ton bouclier est conservée au tour suivant." }, deck: ['ecu', 'ecu', 'taillade', 'taillade', 'taillade', 'rempart', 'rempart', 'javelot', 'javelot', 'onde'] },
  rodeur: { nom: "Rôdeur", icone: "🏹", pv: 21, el: "air", desc: "Tire de loin, pose pièges et poison.", meca: { n: "Œil de faucon", t: "+3 dégâts sur les cibles à 4 cases ou plus." }, deck: ['fleche', 'fleche', 'fleche', 'piege', 'piege', 'dague', 'dague', 'venin', 'venin', 'racines'] },
  mage: { nom: "Élémentaliste", icone: "🔮", pv: 16, el: "feu", desc: "Mouille puis foudroie, frappe en zone.", meca: { n: "Résonance", t: "+1 dégât par autre élément déjà joué pendant ton tour." }, deck: ['giclee', 'giclee', 'eclair', 'eclair', 'eclair', 'braise', 'braise', 'bourrasque', 'bourrasque', 'givre'] },
  druide: { nom: "Druide", icone: "🌿", pv: 20, el: "eau", desc: "Soigne, renforce et immobilise.", meca: { n: "Sève débordante", t: "Tes soins en trop deviennent du bouclier (5 maximum)." }, deck: ['seve', 'seve', 'dard', 'dard', 'dard', 'ronce', 'ronce', 'ecorce', 'ecorce', 'elan'] },
  ecorche: { nom: "Écorché", icone: "🩸", pv: 31, el: "feu", desc: "Paie ses sorts en PV et devient plus fort blessé.", meca: { n: "Rage", t: "+1 dégât par tranche de 20 % de PV perdus. Certaines cartes coûtent des PV." }, deck: ['entaille', 'entaille', 'entaille', 'morsure', 'morsure', 'cuirsang', 'cuirsang', 'attirance', 'attirance', 'transfert'] },
  horloger: { nom: "Horloger", icone: "⏳", pv: 17, el: "eau", desc: "Vole le temps des monstres et retarde ses coups.", meca: { n: "Rembobinage", t: "Tes PA non dépensés passent au tour suivant (3 maximum). À 3 🐌, un monstre perd une action, puis il lui en faut 2 de plus à chaque fois." }, deck: ['aiguille', 'aiguille', 'aiguille', 'sablier', 'sablier', 'retardement', 'retardement', 'avance', 'avance', 'bouclette'] },
  parieur: { nom: "Parieur", icone: "🎲", pv: 19, el: "air", desc: "Dégâts au hasard, gros coups et mauvaises surprises.", meca: { n: "Chance", t: "20 % de chances de doubler les dégâts de chaque coup." }, deck: ['pileface', 'pileface', 'pileface', 'griffe', 'griffe', 'quitte', 'quitte', 'roulette', 'relance', 'relance'] },
  invocateur: { nom: "Invocateur", icone: "🐾", pv: 17, el: "terre", desc: "Se bat avec des créatures qui attirent les coups.", meca: { n: "Meute", t: "2 créatures maximum. Elles agissent après les joueurs. +1 dégât par créature en vie." }, deck: ['louveteau', 'louveteau', 'tortue', 'guepe', 'fouet', 'fouet', 'fouet', 'soinbete', 'soinbete', 'ordre'] },
  artificier: { nom: "Artificier", icone: "🧨", pv: 20, el: "feu", desc: "Pose des bombes et les fait sauter en chaîne.", meca: { n: "Réaction en chaîne", t: "Une bombe gagne 2 dégâts par tour et saute seule au bout de 3 tours. Chaque bombe à 2 cases ou moins saute aussi, avec +2 dégâts à chaque maillon." }, deck: ['bombe', 'bombe', 'bombe', 'bombe', 'detonateur', 'detonateur', 'pistolet', 'pistolet', 'botte', 'meche'] },
  masque: { nom: "Masqué", icone: "🎭", pv: 20, el: "air", desc: "Change de masque pour attaquer, encaisser ou filer.", meca: { n: "Bal masqué", t: "Un seul masque à la fois, gardé jusqu'au prochain. Changer fait piocher 1 carte, et rend 1 PA la première fois du tour." }, deck: ['mfureur', 'mrempart', 'mvent', 'mfureur', 'eventail', 'eventail', 'eventail', 'fracas', 'fracas', 'mvent'] },
};
// Créatures : pv, dégâts, déplacement, portée. Elles grandissent avec le niveau du combat.
export const CREATURES = {
  louveteau: { n: 'Louveteau', i: '🐕', pv: 7, deg: 3, pm: 4, portee: 1 },
  tortue: { n: 'Tortue', i: '🐢', pv: 16, deg: 1, pm: 2, portee: 1, res: 1, attire: 1 },
  guepe: { n: 'Guêpe', i: '🐝', pv: 4, deg: 3, pm: 3, portee: 4 },
  dragonnet: { n: 'Dragonnet', i: '🐲', pv: 13, deg: 5, pm: 3, portee: 3 },
  arbuste: { n: 'Arbuste', i: '🌱', pv: 10, deg: 0, pm: 1, portee: 4, soin: 3 },
};
export const MASQUES = {
  fureur: { n: 'Masque de fureur', i: '👹', t: '+2 dégâts, mais +1 dégât subi' },
  rempart: { n: 'Masque de rempart', i: '🗿', t: '+3 bouclier par tour et −1 dégât subi' },
  vent: { n: 'Masque du vent', i: '🦊', t: "+1 PM et +15 % d'esquive" },
};

// ---------- Cartes ----------
// but : 'ennemi' | 'allie' | 'vide' | 'tous' | 'bete' (créature). r = [portée min, portée max]. zone = rayon. el = élément.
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
  // Écorché
  entaille: { n: 'Entaille', i: '🩸', el: 'feu', pa: 2, r: [1, 1], but: 'ennemi', deg: 4, cout: 2 },
  morsure: { n: 'Morsure', i: '🧛', el: 'eau', pa: 3, r: [1, 1], but: 'ennemi', deg: 3, vol: 1 },
  cuirsang: { n: 'Cuir de sang', i: '🟥', el: 'terre', pa: 1, r: [0, 0], but: 'allie', bou: 5, cout: 2 },
  attirance: { n: 'Attirance', i: '🧲', el: 'air', pa: 2, r: [2, 5], but: 'ennemi', deg: 2, tire: 3 },
  transfert: { n: 'Transfert', i: '🔁', el: 'air', pa: 1, r: [1, 5], but: 'tous', echange: 1 },
  chatiment: { n: 'Châtiment', i: '🌹', el: 'feu', pa: 4, r: [0, 0], but: 'ennemi', deg: 5, zone: 1, cout: 3, cl: ['ecorche'] },
  punition: { n: 'Punition', i: '💢', el: 'terre', pa: 3, r: [1, 1], but: 'ennemi', deg: 2, punit: 1, cl: ['ecorche'] },
  sacrifice: { n: 'Sacrifice', i: '🫀', el: 'eau', pa: 2, r: [1, 5], but: 'allie', garde: 1, bou: 2, cl: ['ecorche', 'gardien'] },
  // Horloger
  aiguille: { n: 'Aiguille', i: '🕐', el: 'eau', pa: 2, r: [1, 5], but: 'ennemi', deg: 2, ralenti: 1 },
  sablier: { n: 'Sablier', i: '⌛', el: 'terre', pa: 3, r: [1, 4], but: 'ennemi', deg: 2, zone: 1, ralenti: 1 },
  retardement: { n: 'Compte à rebours', i: '⏰', el: 'feu', pa: 2, r: [1, 4], but: 'ennemi', retard: 5 },
  avance: { n: 'Avance', i: '⏩', el: 'air', pa: 1, r: [1, 4], but: 'allie', gpa: 2 },
  bouclette: { n: 'Boucle', i: '➰', el: 'eau', pa: 1, r: [0, 0], but: 'allie', retour: 1, soin: 3 },
  arretemps: { n: 'Arrêt du temps', i: '🛑', el: 'eau', pa: 4, r: [1, 4], but: 'ennemi', deg: 3, ralenti: 3, cl: ['horloger'] },
  minuit: { n: 'Minuit', i: '🕛', el: 'feu', pa: 4, r: [1, 4], but: 'ennemi', retard: 9, rz: 1, cl: ['horloger'] },
  engrenage: { n: 'Engrenage', i: '⚙️', el: 'terre', pa: 2, r: [0, 0], but: 'allie', pioche: 2, bou: 2, cl: ['horloger', 'artificier'] },
  // Parieur
  pileface: { n: 'Pile ou face', i: '🪙', el: 'air', pa: 2, r: [1, 3], but: 'ennemi', de: [1, 6] },
  griffe: { n: 'Griffe', i: '🐾', el: 'terre', pa: 2, r: [1, 1], but: 'ennemi', deg: 3 },
  quitte: { n: 'Quitte ou double', i: '🃏', el: 'feu', pa: 3, r: [1, 3], but: 'ennemi', deg: 9, quitte: 1 },
  roulette: { n: 'Roulette', i: '🎡', el: 'eau', pa: 2, r: [0, 0], but: 'allie', roulette: 1 },
  relance: { n: 'Relance', i: '🎴', el: 'eau', pa: 1, r: [0, 0], but: 'allie', pioche: 2 },
  tapis: { n: 'Tapis', i: '🎰', el: 'feu', pa: 4, r: [1, 4], but: 'ennemi', de: [2, 15], cl: ['parieur'] },
  trefle: { n: 'Trèfle', i: '🍀', el: 'air', pa: 1, r: [0, 4], but: 'allie', crit: 40, cl: ['parieur'] },
  bonnemain: { n: 'Coup de pot', i: '🍯', el: 'eau', pa: 2, r: [0, 3], but: 'allie', des: [2, 10], cl: ['parieur'] },
  // Invocateur
  louveteau: { n: 'Louveteau', i: '🐕', el: 'feu', pa: 3, r: [1, 2], but: 'vide', invoc: 'louveteau' },
  tortue: { n: 'Tortue', i: '🐢', el: 'terre', pa: 3, r: [1, 3], but: 'vide', invoc: 'tortue' },
  guepe: { n: 'Guêpe', i: '🐝', el: 'air', pa: 3, r: [1, 2], but: 'vide', invoc: 'guepe' },
  fouet: { n: 'Fouet', i: '🪱', el: 'terre', pa: 2, r: [1, 3], but: 'ennemi', deg: 2 },
  soinbete: { n: 'Caresse', i: '🦴', el: 'eau', pa: 1, r: [1, 5], but: 'bete', soin: 5, force: 1 },
  ordre: { n: 'À l\'attaque', i: '📯', el: 'air', pa: 2, r: [0, 0], but: 'allie', ordre: 1 },
  dragonnet: { n: 'Dragonnet', i: '🐲', el: 'feu', pa: 4, r: [1, 2], but: 'vide', invoc: 'dragonnet', cl: ['invocateur'] },
  instinct: { n: 'Instinct', i: '🌕', el: 'terre', pa: 2, r: [0, 0], but: 'allie', meute: 3, cl: ['invocateur'] },
  crocs: { n: 'Crocs', i: '🦷', el: 'feu', pa: 3, r: [1, 3], but: 'ennemi', deg: 4, marque: 1, cl: ['invocateur', 'rodeur'] },
  // Artificier
  bombe: { n: 'Bombe', i: '💣', el: 'feu', pa: 2, r: [1, 4], but: 'vide', bombe: 4 },
  detonateur: { n: 'Détonateur', i: '🧨', el: 'feu', pa: 1, r: [0, 0], but: 'allie', detone: 1 },
  pistolet: { n: 'Pistolet', i: '🔫', el: 'air', pa: 2, r: [2, 5], but: 'ennemi', deg: 3 },
  botte: { n: 'Coup de botte', i: '🥾', el: 'terre', pa: 2, r: [1, 1], but: 'ennemi', deg: 2, pousse: 3 },
  meche: { n: 'Mèche courte', i: '🧵', el: 'feu', pa: 1, r: [0, 0], but: 'allie', meche: 3 },
  bombeglu: { n: 'Bombe collante', i: '🫠', el: 'eau', pa: 2, r: [1, 4], but: 'vide', bombe: 4, colle: 1, cl: ['artificier'] },
  megabombe: { n: 'Méga bombe', i: '🎆', el: 'feu', pa: 4, r: [1, 3], but: 'vide', bombe: 9, cl: ['artificier'] },
  grenade: { n: 'Grenade', i: '🥚', el: 'air', pa: 3, r: [2, 5], but: 'ennemi', deg: 4, zone: 1, cl: ['artificier'] },
  // Masqué
  mfureur: { n: 'Fureur', i: '👹', el: 'feu', pa: 1, r: [0, 0], but: 'allie', masque: 'fureur' },
  mrempart: { n: 'Rempart', i: '🗿', el: 'terre', pa: 1, r: [0, 0], but: 'allie', masque: 'rempart' },
  mvent: { n: 'Vent', i: '🦊', el: 'air', pa: 1, r: [0, 0], but: 'allie', masque: 'vent' },
  eventail: { n: 'Éventail', i: '🪭', el: 'air', pa: 2, r: [1, 3], but: 'ennemi', deg: 3 },
  fracas: { n: 'Fracas', i: '🥁', el: 'terre', pa: 3, r: [1, 1], but: 'ennemi', deg: 5, pousse: 1 },
  finale: { n: 'Grand final', i: '🎇', el: 'feu', pa: 3, r: [1, 2], but: 'ennemi', deg: 3, selon: 1, cl: ['masque'] },
  salut: { n: 'Révérence', i: '🎩', el: 'eau', pa: 2, r: [0, 2], but: 'allie', bou: 3, zone: 1, pioche: 1, cl: ['masque'] },
  pirouette: { n: 'Pirouette', i: '🩰', el: 'air', pa: 2, r: [1, 3], but: 'tous', echange: 1, bouSoi: 4, cl: ['masque', 'ecorche'] },
  // Nouveaux sorts des quatre premières classes
  provocation: { n: 'Provocation', i: '📢', el: 'terre', pa: 2, r: [0, 0], but: 'ennemi', zone: 3, provoque: 1, bouSoi: 5, cl: ['gardien'] },
  represailles: { n: 'Représailles', i: '🦔', el: 'terre', pa: 2, r: [0, 1], but: 'allie', bou: 3, epines: 4, cl: ['gardien', 'ecorche'] },
  camouflage: { n: 'Camouflage', i: '🫥', el: 'air', pa: 2, r: [0, 0], but: 'allie', invisible: 1, cl: ['rodeur'] },
  proie: { n: 'Proie', i: '🔎', el: 'feu', pa: 2, r: [2, 6], but: 'ennemi', deg: 2, marque: 1, cl: ['rodeur'] },
  catalyse: { n: 'Catalyse', i: '⚗️', el: 'eau', pa: 1, r: [0, 0], but: 'allie', force: 2, pioche: 1, cl: ['mage'] },
  seisme: { n: 'Séisme', i: '🌍', el: 'terre', pa: 4, r: [0, 2], but: 'ennemi', deg: 4, zone: 2, cl: ['mage'] },
  arbuste: { n: 'Arbuste', i: '🌱', el: 'terre', pa: 3, r: [1, 3], but: 'vide', invoc: 'arbuste', cl: ['druide'] },
  pollen: { n: 'Pollen', i: '🌻', el: 'eau', pa: 3, r: [1, 4], but: 'ennemi', poison: 2, ralenti: 1, zone: 1, cl: ['druide'] },
};

export function carte(id) {
  const plus = id.endsWith('+');
  const c = { ...CARTES[plus ? id.slice(0, -1) : id], id };
  if (plus) {
    c.n += ' +';
    const avant = JSON.stringify(c);
    if (c.deg) c.deg += c.pa >= 4 ? 3 : 2;
    if (c.soin) c.soin += 3;
    if (c.bou) c.bou += 2;
    if (c.piege) c.piege += 3;
    if (c.poison && !c.deg) c.poison += 2;
    if (c.pm) c.pm += 1;
    if (c.gpa) c.gpa += 1;
    if (c.bouSoi && !c.deg) c.bouSoi += 3;
    if (c.force) c.force += 1;
    if (c.esq) c.esq += 20;
    if (c.de) c.de = [c.de[0] + 2, c.de[1] + 3];
    if (c.des) c.des = [c.des[0] + 2, c.des[1] + 3];
    if (c.retard) c.retard += 3;
    if (c.bombe) c.bombe += 3;
    if (c.meche) c.meche += 2;
    if (c.meute) c.meute += 2;
    if (c.epines) c.epines += 2;
    if (c.crit) c.crit += 20;
    if (c.invoc) c.renfort = 1;
    if (c.pioche && !c.bou && !c.force) c.pioche += 1;
    if (JSON.stringify(c) === avant) c.pa = Math.max(0, c.pa - 1); // rien à renforcer : la carte coûte moins cher
  }
  return c;
}
export function texte(c, st = {}) {
  const t = [], so = st.soin || 0;
  const bonus = st.deg || 0;
  if (c.cout) t.push(`coûte ${c.cout} PV`);
  if (c.deg) t.push(`${c.deg + bonus} dégâts`);
  if (c.de) t.push(`${c.de[0] + bonus} à ${c.de[1] + bonus} dégâts au hasard`);
  if (c.quitte) t.push('une chance sur deux de rater et de perdre 3 PV');
  if (c.punit) t.push('+1 dégât tous les 4 PV perdus');
  if (c.selon) t.push('fureur : +4 dégâts, rempart : +6 bouclier, vent : pousse de 3');
  if (c.vol) t.push('soigne la moitié des dégâts');
  if (c.tire) t.push(`attire de ${c.tire}`);
  if (c.echange) t.push('échange ta place avec la cible');
  if (c.ralenti) t.push(`${c.ralenti} 🐌`);
  if (c.retard) t.push(`${c.retard + bonus} dégâts au début du prochain tour${c.rz ? ', en zone autour de la cible' : ''}`);
  if (c.marque) t.push('marque : +2 dégâts de chaque coup ce tour');
  if (c.provoque) t.push("les monstres touchés t'attaquent");
  if (c.invoc) { const q = CREATURES[c.invoc], f = c.renfort ? 1 : 0; t.push(`invoque : ${q.pv + 6 * f} PV${q.soin ? `, soigne ${q.soin + 2 * f}` : `, ${q.deg + 2 * f} dégâts`} ou plus selon le niveau${q.attire ? ', attire les coups' : ''}`); }
  if (c.ordre) t.push('tes créatures agissent tout de suite');
  if (c.meute) t.push(`tes créatures ont +${c.meute} dégâts ce tour`);
  if (c.bombe) t.push(`bombe : ${c.bombe + bonus} dégâts en zone${c.colle ? ', enracine' : ''}`);
  if (c.detone) t.push('fait sauter toutes tes bombes');
  if (c.meche) t.push(`+${c.meche} dégâts à toutes tes bombes`);
  if (c.masque) t.push(MASQUES[c.masque].t);
  if (c.roulette) t.push('chaque joueur reçoit un bonus au hasard');
  if (c.retour) t.push('retour à ta case de début de tour');
  if (c.des) t.push(`soigne de ${c.des[0] + so} à ${c.des[1] + so} au hasard`);
  if (c.crit) t.push(`+${c.crit} % de chances de doubler les dégâts ce tour`);
  if (c.garde) t.push('tu prends les coups à sa place ce tour');
  if (c.invisible) t.push('les monstres ne peuvent plus te viser ce tour');
  if (c.epines) t.push(`renvoie ${c.epines} dégâts au contact`);
  if (c.bouSoi) t.push(`bouclier ${c.bouSoi + so} pour toi`);
  if (c.pioche) t.push(`pioche ${c.pioche}`);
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
  if (c.zone) t.push(c.zone > 1 ? `en zone de ${c.zone}` : 'en zone');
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

// ---------- Terrain des combats ----------
export const TERRAINS = {
  herbes: { n: 'Hautes herbes', i: '🌾', t: "+20 % d'esquive. Le feu les embrase." },
  eau: { n: 'Eau', i: '💧', t: 'Mouille ceux qui y sont. La foudre touche tous les ennemis dans l\'eau.' },
  lave: { n: 'Lave', i: '🌋', t: 'Brûle ceux qui y entrent ou y restent.', danger: 1 },
  feu: { n: 'Flammes', i: '🔥', t: "Brûle ceux qui y entrent ou y restent. S'éteint vite.", danger: 1 },
  ronces: { n: 'Ronces', i: '🌿', t: 'Blesse ceux qui y entrent.', danger: 1 },
  sable: { n: 'Sables mouvants', i: '⏳', t: "Arrête net ceux qui y entrent.", arret: 1 },
  rune: { n: 'Rune de puissance', i: '✨', t: '+3 dégâts pour celui qui se tient dessus, monstres compris.' },
};
export const DEG_TERRAIN = { lave: niv => 3 + Math.floor(niv / 2), feu: niv => 2 + Math.floor(niv / 2), ronces: niv => 2 + Math.floor(niv / 3), tonneau: niv => 6 + niv };

// ---------- Monstres ----------
// Chaque rôle a sa façon de se battre. pv et deg multiplient les valeurs de base.
export const ROLES = {
  brute: { t: 'Fonce au contact', portee: 1, pm: 3, pv: 1, deg: 1 },
  tireur: { t: 'Attaque de loin', portee: 4, pm: 2, pv: 0.9, deg: 0.9 },
  soigneur: { t: 'Soigne le monstre le plus blessé', portee: 3, pm: 2, pv: 0.8, deg: 0.6, k: 'soin' },
  garde: { t: 'Donne un bouclier aux monstres voisins', portee: 1, pm: 2, pv: 1.25, deg: 0.7, k: 'garde' },
  bombe: { t: 'Court vers sa cible et explose', portee: 1, pm: 4, pv: 0.55, deg: 1.5, k: 'boum' },
  buveur: { t: 'Se soigne en frappant', portee: 1, pm: 4, pv: 0.7, deg: 0.9, vol: 1 },
  maudit: { t: 'Ses coups retirent 2 PA', portee: 2, pm: 2, pv: 1.1, deg: 0.7, malus: 2 },
  sporeur: { t: 'Empoisonne', portee: 3, pm: 1, pv: 0.9, deg: 0.5, poison: 3 },
  lanceur: { t: 'Frappe en zone, de très loin', portee: 6, pm: 1, pv: 0.8, deg: 0.8, k: 'zone' },
  totem: { t: 'Protège tous les monstres à chaque tour', portee: 0, pm: 0, pv: 1.3, deg: 0, k: 'totem' },
};

// ---------- Régions ----------
// el absent : les monstres y ont des éléments variés et le boss change d'élément à chaque tour.
// m : [émoji, nom, rôle]. sol : terrains des combats [type, nombre de taches].
// phases : ce qui change quand le boss tombe à 2/3 puis 1/3 de ses PV.
//   ligne = chance d'attaquer sur toute une ligne · appelle = [monstre, nombre par joueur] · sol = [type, cases] · chaque = terrain ajouté à chaque tour
//   deg = dégâts en plus · bou = bouclier par joueur · large = grandes zones · saute = se déplace partout · vole = coups au contact réduits de moitié
export const REGIONS = [
  { n: 'Prairie des Vents', i: '🌾', c: '#c9c46a', el: 'air', res: 'plume', centre: [3, 2], relique: 'Relique du Vent', bonus: { pm: 1 }, bt: '+1 PM', sol: [['herbes', 3]], tonneaux: 2,
    m: [['🐗', 'Sanglier', 'brute'], ['🦔', 'Hérisson', 'tireur'], ['🐇', 'Lièvre guérisseur', 'soigneur'], ['🐏', 'Bélier de garde', 'garde']], boss: ['Grand Cornu', '🐂'],
    phases: [{ n: 'La grande charge', t: 'Il attaque sur des lignes entières. Quittez les cases rouges !', ligne: 0.7 }, { n: 'Le troupeau', t: 'Des sangliers accourent et il voit rouge.', ligne: 0.5, appelle: [0, 0.5], deg: 2 }] },
  { n: 'Bois Moussu', i: '🌲', c: '#5f9a55', el: 'terre', res: 'bois', centre: [15, 2], relique: 'Relique de Sève', bonus: { pv: 5 }, bt: '+5 PV', sol: [['herbes', 2], ['ronces', 2]], tonneaux: 0,
    m: [['🐺', 'Loup', 'brute'], ['🦉', 'Hibou', 'tireur'], ['🍄', 'Sporange', 'sporeur'], ['🐻', 'Ours', 'garde']], boss: ['Mère des Souches', '🌳'],
    phases: [{ n: 'Les racines', t: 'Des ronces envahissent la clairière.', sol: ['ronces', 9], bou: 6 }, { n: "L'appel de la forêt", t: 'Des sporanges poussent autour d\'elle.', appelle: [2, 0.7], chaque: ['ronces', 2] }] },
  { n: 'Marais Creux', i: '🪷', c: '#5f9591', el: 'eau', res: 'perle', centre: [16, 10], relique: 'Relique des Eaux', bonus: { main: 1 }, bt: '+1 carte en main', sol: [['eau', 4], ['herbes', 1]], tonneaux: 0,
    m: [['🐊', 'Crocodile', 'brute'], ['🐸', 'Crapaud', 'tireur'], ['🦟', 'Moustique', 'buveur'], ['🪼', 'Méduse', 'soigneur']], boss: ['Gobe-Lune', '🐙'],
    phases: [{ n: 'La grande marée', t: "L'eau monte. Attention à la foudre et aux coups d'air !", sol: ['eau', 18], large: 0.4 }, { n: 'Les tentacules', t: 'Des tentacules sortent de l\'eau.', appelle: ['tentacule', 0.8], large: 0.4 }] },
  { n: 'Désert de Verre', i: '🏜️', c: '#e3b877', res: 'verre', centre: [9, 11], relique: 'Relique du Soleil', bonus: { deg: 1 }, bt: '+1 dégât', sol: [['sable', 3], ['rune', 1]], tonneaux: 1,
    m: [['🦂', 'Scorpion', 'brute'], ['🦅', 'Aigle', 'tireur'], ['🪲', 'Scarabée explosif', 'bombe'], ['🧟', 'Momie', 'maudit']], boss: ['Reine des Sables', '🐍'],
    phases: [{ n: 'Sous le sable', t: 'Elle disparaît et ressort où elle veut.', saute: 1, sol: ['sable', 8] }, { n: 'La nuée', t: 'Des scarabées explosifs surgissent du sol.', saute: 1, appelle: [2, 0.7], deg: 2 }] },
  { n: 'Mont Cendre', i: '🌋', c: '#b5735f', el: 'feu', res: 'cendre', centre: [2.5, 10], relique: 'Relique de Feu', bonus: { pa: 1 }, bt: '+1 PA', sol: [['lave', 3]], tonneaux: 2,
    m: [['🦎', 'Lézard', 'brute'], ['🦇', 'Chauve-souris', 'buveur'], ['👿', 'Diablotin', 'lanceur'], ['🧌', 'Golem de lave', 'garde']], boss: ['Vieux Brasier', '🐉'],
    phases: [{ n: "L'envol", t: 'En l\'air, il craint moins les coups au contact.', vole: 1, ligne: 0.5 }, { n: 'La pluie de feu', t: 'La lave gagne du terrain à chaque tour.', vole: 1, chaque: ['lave', 3], large: 0.35, deg: 2 }] },
];
export const FINAL = ["L'Ombre sans Nom", '👁️'];
export const PHASES_FINAL = [
  { n: 'Vos reflets', t: 'L\'Ombre donne vie à vos doubles.', appelle: ['reflet', 1], bou: 8 },
  { n: 'La fin des temps', t: 'Tout s\'effondre. Frappez de toutes vos forces !', large: 0.45, ligne: 0.3, chaque: ['lave', 3], deg: 3 }];
export const RENFORTS = { tentacule: ['🦑', 'Tentacule', 'brute', { pm: 0, portee: 2, pv: 0.7 }], reflet: ['👤', 'Reflet', 'brute', { pv: 0.8 }], totem: ['🏺', 'Totem', 'totem', {}] };

// ---------- Donjons ----------
// Trois salles puis le boss. Les PV ne remontent pas tout seuls entre les salles.
export const SALLES = {
  vagues: { n: 'La salle des vagues', t: 'Une deuxième vague arrivera quand la première tombera.' },
  totems: { n: 'La salle des totems', t: 'Les totems protègent les monstres. Détruisez-les vite.' },
  survie: { n: 'La salle maudite', t: 'Tenez 4 tours : les monstres arrivent sans fin.', tours: 4 },
  gardiens: { n: 'La salle des gardiens', t: 'Deux chefs gardent la porte du maître des lieux.' },
};

// Règles du jeu. Ce fichier est partagé : le serveur l'utilise pour arbitrer,
// les téléphones pour afficher les cases possibles. Les données sont dans donnees.js.
import * as D from './donnees.js';
import * as M from './monde.js';
import { EVENEMENTS, COULOIR } from './evenements.js';
export * from './donnees.js';
export { EVENEMENTS, COULOIR };
export { L, H, VILLE, chemin, hostile, ecart } from './monde.js';
const { CLASSES, CARTES, REGIONS, REGLAGES, ELEMENTS, RESSOURCES, SLOTS, FINAL, TOUR_OMBRE, TERRAINS, ROLES, carte } = D;
export const VERSION = 5; // à augmenter quand le format des parties change
export const S = 8;
const X = i => i % S, Y = i => Math.floor(i / S);
export const dist = (a, b) => Math.abs(X(a) - X(b)) + Math.abs(Y(a) - Y(b));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const a = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

// Points d'élément d'un joueur, objets et panoplies compris.
export function elements(p) {
  const e = { ...p.el }, n = {};
  for (const o of Object.values(p.equip)) { for (const [k, v] of Object.entries(D.bonusObjet(o).el)) e[k] += v; n[o.el] = (n[o.el] || 0) + 1; }
  for (const k in n) if (n[k] >= 2) e[k] += 2;
  return { e, n };
}
export function stats(g, p) {
  const { e, n } = elements(p);
  const s = { pv: CLASSES[p.cls].pv, pa: 6, pm: 3, main: 5, deg: 0, bou: 0, soin: 0, res: 0, esq: 0, regen: 0 };
  const add = b => { for (const k in s) if (b[k]) s[k] += b[k]; };
  add(D.bonusElements(e)); s.pv += p.pvPlus;
  g.reliques.forEach(r => add(REGIONS[r].bonus));
  Object.values(p.equip).forEach(o => add(D.bonusObjet(o)));
  for (const k in n) if (n[k] >= 4) add(D.PANOPLIES[k][4]);
  return s;
}
export const menace = g => g.reliques.length + g.defaites + Math.floor((g.jour - 1) / REGLAGES.joursMenace) + g.menacePlus;
export const difficulte = g => D.DIFFICULTES[g.diff];
export const menaceMax = g => difficulte(g).menace;
const pasDuJour = g => REGLAGES.pas + difficulte(g).pas;
export const niveau = (g, region, elite) => region + 1 + Math.floor(g.reliques.length / 2) + (elite ? 1 : 0);

export const nouvellePartie = () => ({ v: VERSION, phase: 'salon', joueurs: [], reliques: [], ouvert: [0, 0, 0, 0, 0], defaites: 0, jour: 1, diff: 'normal', menacePlus: 0, effet: {}, donjon: null, ev: null, pas: REGLAGES.pas, pos: M.VILLE, monde: M.creerMonde(), uid: 0, log: [], c: null });
const log = (g, t) => { g.log.push(t); if (g.log.length > 30) g.log.shift(); };

// ---------- Butin ----------
const tirage = p => { let x = Math.random(), i = 0; while (i < p.length - 1 && x >= p[i]) x -= p[i++]; return i; };
function creerObjet(g, r, el = pick(Object.keys(ELEMENTS)), slot = pick(Object.keys(SLOTS))) {
  const o = { id: ++g.uid, slot, el, r };
  if (slot === 'anneau') o.el2 = pick(Object.keys(ELEMENTS).filter(e => e !== el));
  return o;
}
function gagner(p, res, objet) {
  for (const k in res) { p.res[k] += res[k]; p.butin.res[k] = (p.butin.res[k] || 0) + res[k]; }
  if (!objet) return;
  p.butin.objets.push(objet);
  if (p.sac.length < D.SAC_MAX) p.sac.push(objet); else p.res[D.RESSOURCE_DE[objet.el]] += 2; // sac plein : recyclé
}
// Chaque joueur fouille deux monstres et le chef (ou le boss). Chacun a son propre butin.
function butinCombat(g, c) {
  const res = c.type === 'boss' ? REGIONS[c.region].res : null;
  for (const p of g.joueurs) {
    p.butin = { res: {}, objets: [] };
    if (c.type === 'boss') { gagner(p, { [res]: 4, essence: 2 }, creerObjet(g, 1 + tirage([0.7, 0.3]), REGIONS[c.region].el)); gagner(p, { essence: 1 }); continue; }
    const petits = shuffle(c.tues.filter(t => !t.chef)).slice(0, 2), chef = c.tues.filter(t => t.chef);
    for (let tour = 0; tour < (c.double ? 2 : 1); tour++) for (const t of [...petits, ...petits.length < 2 ? petits : [], ...chef]) {
      if (t.chef || Math.random() < REGLAGES.chanceRessource) gagner(p, { [REGIONS[c.region].res]: t.chef ? 2 : 1 });
      if (Math.random() < REGLAGES.chanceEssence * (t.chef ? 3 : 1)) gagner(p, { essence: 1 });
      const ch = t.chef ? (c.elite ? REGLAGES.chanceObjetElite : REGLAGES.chanceObjetChef) : REGLAGES.chanceObjet;
      if (Math.random() < ch) gagner(p, {}, creerObjet(g, tirage(c.elite ? REGLAGES.raretePlus : REGLAGES.rarete), t.el));
    }
  }
}

// ---------- Plateau ----------
const voisins = i => { const x = X(i), y = Y(i), r = []; if (x) r.push(i - 1); if (x < S - 1) r.push(i + 1); if (y) r.push(i - S); if (y < S - 1) r.push(i + S); return r; };
export const uniteEn = (c, i) => c.unites.find(u => u.pos === i);
const libre = (c, i) => !c.murs.includes(i) && !uniteEn(c, i);
// On peut passer par-dessus un joueur K.-O., mais pas s'arrêter dessus.
const passable = (c, i) => { const u = uniteEn(c, i); return !c.murs.includes(i) && (!u || u.pv <= 0); };

const solEn = (c, i) => c.sol[i]?.t;
const risque = (c, i) => { const t = TERRAINS[solEn(c, i)]; return !!t && !!(t.danger || t.arret); };
function bfs(depart, max, passe, arret) {
  const d = { [depart]: 0 }, par = {}, f = [depart];
  while (f.length) { const a = f.shift(); if (d[a] >= max || (a !== depart && arret?.(a))) continue; for (const v of voisins(a)) if (!(v in d) && passe(v)) { d[v] = d[a] + 1; par[v] = a; f.push(v); } }
  return { d, par };
}
// Chemin d'une unité entre deux cases, pour l'animer (les murs seuls comptent).
export function cheminCombat(c, de, vers) {
  const { d, par } = bfs(de, 12, i => !c.murs.includes(i)); if (!(vers in d)) return [vers];
  const r = []; for (let i = vers; i !== de; i = par[i]) r.unshift(i); return r;
}
export function atteignables(c, u) {
  if (u.st.racine || u.pv <= 0) return [];
  const { d } = bfs(u.pos, u.pm, i => passable(c, i), i => risque(c, i));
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
    if (k.cout && u.pv <= k.cout) return []; // on ne peut pas se tuer
    if (k.invoc && creatures(c, u).length >= 2) return [];
    if ((k.ordre || k.meute) && !creatures(c, u).length) return [];
    if (k.bombe && bombesDe(c, u).length >= 4) return [];
    if ((k.detone || k.meche) && !bombesDe(c, u).length) return [];
    if (k.masque && u.masque === k.masque) return [];
    if (d < k.r[0] || d > k.r[1] || c.murs.includes(i) || !ligneDeVue(c, u.pos, i)) continue;
    const v = uniteEn(c, i);
    if (k.but === 'vide') { if (!v && !c.pieges.some(p => p.pos === i) && !c.bombes.some(b => b.pos === i)) r.push(i); }
    else if (k.but === 'tous') { if (v && v.pv > 0 && v !== u) r.push(i); }
    else if (k.but === 'bete') { if (v?.inv) r.push(i); }
    else if (k.zone) { if (c.unites.some(w => dist(w.pos, i) <= k.zone && w.pv > 0 && w.camp === (k.but === 'ennemi' ? 'm' : 'j'))) r.push(i); }
    else if (v && v.pv > 0 && (v.camp === (k.but === 'ennemi' ? 'm' : 'j') || (v.camp === 'n' && k.but === 'ennemi' && (k.deg || k.de)))) r.push(i);
  }
  return r;
}
export const creatures = (c, u) => c.unites.filter(v => v.inv && v.maitre === u.id);
export const bombesDe = (c, u) => c.bombes.filter(b => b.j === u.id);
// Bonus de dégâts venant de la mécanique de la classe (v = cible, si on la connaît).
export function bonusClasse(c, u, k, v) {
  let b = (u.masque === 'fureur' ? 2 : 0) + (solEn(c, u.pos) === 'rune' ? 3 : 0);
  if (u.cls === 'ecorche') b += Math.floor((1 - u.pv / u.max) * 5);
  if (u.cls === 'rodeur' && v && dist(u.pos, v.pos) >= 4) b += 3;
  if (u.cls === 'mage') b += u.els.filter(e => e !== k.el).length;
  if (u.cls === 'invocateur') b += creatures(c, u).length;
  return b;
}
// Petit résumé affiché sur le téléphone.
export function jauge(c, u) {
  switch (u.cls) {
    case 'ecorche': return `🩸 Rage : +${bonusClasse(c, u, {})} dégâts`;
    case 'horloger': return `⏳ En réserve au prochain tour : ${Math.min(3, u.pa)} PA`;
    case 'parieur': return `🎲 Coup double : ${20 + (u.bonus.crit || 0)} %`;
    case 'invocateur': return `🐾 Créatures : ${creatures(c, u).length}/2`;
    case 'artificier': return `💣 Bombes posées : ${bombesDe(c, u).length}/4`;
    case 'masque': return u.masque ? `${D.MASQUES[u.masque].i} ${D.MASQUES[u.masque].t}` : '🎭 Aucun masque';
    case 'mage': return `🔮 Éléments joués : ${u.els.map(e => ELEMENTS[e].i).join(' ') || 'aucun'}`;
    case 'gardien': return `🛡️ Bouclier gardé au prochain tour : la moitié de ce qui reste`;
    case 'rodeur': return '🏹 +3 dégâts à 4 cases ou plus';
    case 'druide': return '🌿 Les soins en trop deviennent du bouclier';
  }
}
// Journal visuel du combat, lu par les écrans. t = texte flottant ; k = genre d'effet :
// deg, soin, bou, zone (textes) ; sort, attaque, mort, bond, glisse, boum, invoc, pose, piege (animations).
const fx = (c, pos, t, k, plus) => { c.fx.push({ id: ++c.fxn, pos, t, k, ...plus }); if (c.fx.length > 80) c.fx.shift(); };

function blesser(g, u, n) {
  const c = g.c;
  if (u.pv <= 0 || n <= 0) return;
  const abs = Math.min(u.bou, n); u.bou -= abs; n -= abs;
  if (abs) fx(c, u.pos, `🛡${abs}`, 'bou');
  if (!n) return;
  // Un boss ne peut pas sauter une phase : ses PV s'arrêtent au seuil.
  const seuil = u.boss && u.phase < 3 ? Math.ceil(u.max * (3 - u.phase) / 3) : -1, bascule = seuil > 0 && u.pv - n <= seuil;
  if (bascule) n = u.pv - seuil;
  u.pv = Math.max(0, u.pv - n); fx(c, u.pos, `-${n}`, 'deg');
  if (bascule) return changerPhase(g, u);
  if (u.pv === 0) {
    if (u.camp === 'n') { c.unites = c.unites.filter(v => v !== u); return sauter(g, u.pos); }
    fx(c, u.pos, '', 'mort', { u: u.id });
    if (u.camp === 'm') c.tues.push({ el: u.el, chef: u.chef });
    log(g, u.camp === 'm' ? `${u.nom} est vaincu.` : u.inv ? `${u.nom} disparaît.` : `${u.nom} est K.-O. !`);
    if (u.icone === '🧌') poserSol(c, u.pos, 'lave');
    if (u.camp === 'm' || u.inv) c.unites = c.unites.filter(v => v !== u);
    else { u.fini = true; u.st = {}; u.bou = 0; }
  }
}
// Un coup direct : peut être esquivé, et la résistance le réduit.
const abri = (c, u) => solEn(c, u.pos) === 'herbes' ? 20 : 0;
export const defense = (c, u) => u.camp === 'n' ? { esq: 0, res: 0 } : u.camp === 'j'
  ? { esq: Math.min(75, u.stats.esq + abri(c, u) + (u.bonus.esq || 0) + (u.masque === 'vent' ? 15 : 0)), res: u.stats.res + (u.bonus.res || 0) + ({ rempart: 1, fureur: -1 }[u.masque] || 0) }
  : { esq: (u.el === 'air' ? 15 : 0) + abri(c, u), res: u.el === 'terre' ? 1 + Math.floor(c.niv / 4) : 0 };
function frapper(g, u, n) {
  const garde = u.camp === 'j' && u.bonus.garde && g.c.unites.find(v => v.id === u.bonus.garde && v.pv > 0);
  if (garde) { fx(g.c, u.pos, 'protégé', 'bou'); u = garde; }
  const d = defense(g.c, u);
  if (Math.random() * 100 < d.esq) { fx(g.c, u.pos, 'esquive', 'bou'); return false; }
  const avant = u.pv; blesser(g, u, Math.max(1, n - d.res)); g.c.dernier = avant - u.pv; return true;
}
// Fait sauter des bombes ; celles qui sont à 2 cases ou moins suivent, de plus en plus fort.
function exploser(g, bombes) {
  const c = g.c, file = [...bombes]; let n = 0;
  c.bombes = c.bombes.filter(b => !bombes.includes(b));
  while (file.length) {
    const b = file.shift(); fx(c, b.pos, '', 'boum', { el: b.colle ? 'eau' : 'feu' });
    const suite = c.bombes.filter(q => dist(q.pos, b.pos) <= 2); file.push(...suite); c.bombes = c.bombes.filter(q => !suite.includes(q));
    for (const v of c.unites.filter(q => (q.camp === 'm' || q.camp === 'n') && dist(q.pos, b.pos) <= 1)) { blesser(g, v, b.deg + 2 * n); if (b.colle) v.st.racine = 1; }
    n++;
  }
  log(g, n > 1 ? `${n} bombes explosent en chaîne !` : 'Une bombe explose.');
}
function invoquer(g, u, k, pos) {
  fx(g.c, pos, '', 'invoc');
  const c = g.c, q = D.CREATURES[k.invoc], f = k.renfort ? 1 : 0, pv = q.pv + 6 * f + 3 * (c.niv - 1);
  c.unites.push({ id: 'i' + ++c.fxn, camp: 'j', j: null, inv: true, maitre: u.id, nom: q.n, icone: q.i, pos, pv, max: pv, bou: 0, st: {}, bonus: {}, fini: true, pa: 0, pm: 0, pmMax: q.pm, portee: q.portee, attire: q.attire,
    deg: q.deg && q.deg + 2 * f + Math.floor((c.niv - 1) / 2) + Math.floor(u.stats.deg / 2), soin: q.soin && q.soin + 2 * f + u.stats.soin, stats: { deg: 0, soin: 0, res: q.res || 0, esq: 0 } });
}
// Déplace une unité jusqu'à pouvoir toucher sa cible, ou au plus près.
const peutToucher = (c, u, pos, v) => dist(pos, v.pos) <= u.portee && ligneDeVue(c, pos, v.pos);
function approcher(g, u, t) {
  const c = g.c;
  if (peutToucher(c, u, u.pos, t) || u.st.racine || !u.pmMax) return;
  const { d, par } = bfs(u.pos, u.pmMax, i => passable(c, i), i => risque(c, i));
  const vers = bfs(t.pos, 99, i => !c.murs.includes(i)).d;
  const cases = Object.keys(d).map(Number).filter(i => i === u.pos || (libre(c, i) && !TERRAINS[solEn(c, i)]?.danger));
  const bonnes = cases.filter(i => peutToucher(c, u, i, t)).sort((a, b) => d[a] - d[b]);
  let but = bonnes[0] ?? cases.sort((a, b) => (vers[a] ?? 99) - (vers[b] ?? 99) || d[a] - d[b])[0];
  const chemin = []; while (but !== u.pos) { chemin.unshift(but); but = par[but]; }
  for (const i of chemin) { if (!libre(c, i)) continue; u.pos = i; if (entrer(g, u)) break; }
}
function agirCreature(g, u) {
  const c = g.c, camp = u.soin ? 'j' : 'm';
  const l = c.unites.filter(v => v.camp === camp && v !== u && v.pv > 0).sort(u.soin ? (a, b) => a.pv / a.max - b.pv / b.max : (a, b) => dist(a.pos, u.pos) - dist(b.pos, u.pos));
  if (!l.length) return;
  approcher(g, u, l[0]);
  const t = l.find(v => peutToucher(c, u, u.pos, v)); if (!t) return;
  if (u.soin) { fx(c, t.pos, '', 'attaque', { de: u.pos, u: u.id, el: 'terre' }); soigner(c, t, u.soin); return; }
  fx(c, t.pos, '', 'attaque', { de: u.pos, u: u.id, el: 'feu' });
  log(g, `${u.nom} attaque ${t.nom}.`); frapper(g, t, u.deg + (u.bonus.force || 0) + (t.st.marque ? 2 : 0));
}
// ---------- Terrain ----------
function poserSol(c, i, t) { if (c.murs.includes(i)) return; if (t) c.sol[i] = { t, d: t === 'feu' ? 2 : 0 }; else delete c.sol[i]; }
// Effet de la case sur l'unité qui y arrive. Renvoie true si elle doit s'arrêter là.
function fouler(g, u) {
  const c = g.c, t = solEn(c, u.pos); if (!t || u.pv <= 0) return false;
  if (t === 'eau') u.st.mouille = 1;
  if (TERRAINS[t].danger && !u.vole) blesser(g, u, D.DEG_TERRAIN[t](c.niv));
  if (t === 'sable') { if (u.camp === 'j') u.pm = 0; fx(c, u.pos, 'enlisé', 'bou'); return true; }
  return u.pv <= 0;
}
// Un tonneau explose : tout le monde autour est touché, et ses voisins sautent aussi.
function sauter(g, pos) {
  const c = g.c; fx(c, pos, '', 'boum', { el: 'feu' }); log(g, 'Un tonneau explose !');
  for (const v of c.unites.filter(q => dist(q.pos, pos) <= 1 && q.pv > 0)) blesser(g, v, D.DEG_TERRAIN.tonneau(c.niv));
  for (const i of [pos, ...voisins(pos)]) embraser(c, i);
}
function embraser(c, i) { if (solEn(c, i) === 'herbes') poserSol(c, i, 'feu'); }
// Fait pousser une tache de terrain sur n cases voisines.
function repandre(c, type, n, dep) {
  const f = [dep ?? pick([...Array(S * S).keys()].filter(i => !c.murs.includes(i) && !c.sol[i] && !uniteEn(c, i)))]; if (f[0] === undefined) return;
  for (let k = 0; k < n && f.length; k++) { const i = f.splice(rnd(f.length), 1)[0]; if (c.murs.includes(i) || c.sol[i]) { k--; continue; } poserSol(c, i, type); f.push(...voisins(i).filter(v => !c.sol[v] && !c.murs.includes(v))); }
}
function changerPhase(g, u) {
  const c = g.c, n = g.joueurs.length; u.phase++; const p = u.phases[u.phase - 2];
  u.st = {}; u.seuil = 3; u.vole = !!p.vole; u.deg += p.deg || 0; if (p.bou) proteger(c, u, p.bou * n);
  c.annonce = { n: p.n, t: p.t, phase: u.phase }; fx(c, u.pos, p.n + ' !', 'phase', { u: u.id }); log(g, `${u.nom} : ${p.n} ! ${p.t}`);
  if (p.sol) repandre(c, p.sol[0], p.sol[1]);
  if (p.appelle) for (let k = 0; k < Math.max(1, Math.round(p.appelle[1] * n)); k++) naitre(g, typeof p.appelle[0] === 'string' ? D.RENFORTS[p.appelle[0]] : REGIONS[c.region].m[p.appelle[0]], 0.6);
}
function entrer(g, u) { // terrain, puis piège ; seuls les monstres sont sensibles aux pièges
  if (u.camp === 'n') return false;
  const stop = fouler(g, u);
  const c = g.c, k = c.pieges.findIndex(p => p.pos === u.pos);
  if (k < 0 || u.camp !== 'm' || u.pv <= 0) return stop;
  const p = c.pieges.splice(k, 1)[0]; fx(c, u.pos, '', 'piege'); log(g, `${u.nom} tombe dans un piège.`); blesser(g, u, p.deg); return true;
}
function attirer(g, vers, u, n) {
  const c = g.c; fx(c, u.pos, '', 'glisse', { u: u.id });
  for (let k = 0; k < n && u.pv > 0 && dist(u.pos, vers) > 1; k++) {
    const i = voisins(u.pos).filter(v => libre(c, v) && dist(v, vers) < dist(u.pos, vers))[0];
    if (i === undefined) return;
    u.pos = i; if (entrer(g, u)) return;
  }
}
function pousser(g, depuis, u, n) {
  const c = g.c, dx = X(u.pos) - X(depuis), dy = Y(u.pos) - Y(depuis);
  if (!dx && !dy) return;
  fx(c, u.pos, '', 'glisse', { u: u.id });
  const [sx, sy] = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  for (let k = 0; k < n && u.pv > 0; k++) {
    const x = X(u.pos) + sx, y = Y(u.pos) + sy;
    if (x < 0 || y < 0 || x >= S || y >= S || !libre(c, y * S + x)) { blesser(g, u, (n - k) * 2); return; }
    u.pos = y * S + x;
    if (entrer(g, u)) return;
  }
}

// ---------- Combat ----------
// opt : { elite, double (butin doublé), salle (salle de donjon), m (monstre visible sur la carte) }
export function lancerCombat(g, type, region, opt = {}) {
  const n = g.joueurs.length, final = type === 'final', boss = type === 'boss' || final, dj = g.donjon, df = difficulte(g);
  const niv = final ? 7 : niveau(g, region, opt.elite) + (dj ? 1 : 0), R = REGIONS[region];
  const c = g.c = { uid: ++g.uid, type, ...opt, donjon: dj ? dj.salle : null, tues: [], region, niv, tour: 0, aqui: 'j', unites: [], murs: [], sol: {}, pieges: [], bombes: [], file: [], fx: [], fxn: 0, vagues: 0 };
  while (c.murs.length < 6) { const i = 2 * S + rnd(4 * S); if (!c.murs.includes(i)) c.murs.push(i); }
  const milieu = () => { for (let e = 0; e < 60; e++) { const i = 2 * S + rnd(4 * S); if (!c.murs.includes(i) && !c.sol[i] && !uniteEn(c, i)) return i; } };
  for (const [t, k] of final ? [['rune', 2], ['lave', 2]] : R.sol) for (let q = 0; q < k + (dj ? 1 : 0); q++) repandre(c, t, t === 'rune' ? 1 : 2 + rnd(3), milieu());
  g.joueurs.forEach((p, k) => {
    const s = stats(g, p), e = g.effet; s.deg += (e.deg || 0) + (dj?.deg || 0);
    const pos = 6 * S + [2, 5, 3, 4][k] + (k > 1 ? S : 0); delete c.sol[pos];
    const pv = Math.max(1, Math.min(s.pv, dj ? dj.pv[k] ?? s.pv : Math.round(s.pv * (e.pv || 1))));
    c.unites.push({ id: 'j' + k, camp: 'j', j: k, cls: p.cls, els: [], nom: p.nom, icone: CLASSES[p.cls].icone, pos, pv, max: s.pv, bou: 0, st: {}, bonus: {}, pioche: shuffle([...p.deck]), main: [], defausse: [], stats: s });
  });
  c.debut = { bou: g.effet.bou || 0, pa: g.effet.pa || 0 }; g.effet = {};
  for (let k = 0; k < (final ? 0 : R.tonneaux + (dj ? 1 : 0)); k++) { const pos = milieu(); if (pos !== undefined) c.unites.push({ id: 't' + k, camp: 'n', nom: 'Tonneau explosif', icone: '🛢️', pos, pv: 1, max: 1, bou: 0, st: {}, bonus: {}, fini: true, intents: [] }); }
  if (boss) {
    const [nom, icone] = final ? FINAL : R.boss, pv = Math.round(n * REGLAGES.pvBoss(niv, n) * df.pv);
    c.unites.push({ id: 'm' + ++g.uid, camp: 'm', nom, icone, pos: placeHaute(c), pv, max: pv, bou: 0, st: {}, intents: [], deg: Math.round(REGLAGES.degats(niv, n) * df.deg), portee: 2, pmMax: 3, boss: true, phase: 1, phases: final ? D.PHASES_FINAL : R.phases, el: (!final && R.el) || pick(Object.keys(ELEMENTS)), mue: final || !R.el });
  } else {
    const salle = opt.salle;
    if (salle === 'vagues') c.vagues = 1;
    if (salle === 'survie') c.survie = D.SALLES.survie.tours;
    if (salle === 'gardiens') { chef(g, REGLAGES.pvSalle); chef(g, REGLAGES.pvSalle); bande(g, Math.max(0, n - 2)); }
    else if (salle) { bande(g, salle === 'vagues' ? n + 1 : n); if (salle === 'totems') for (let k = 0; k < (n > 2 ? 2 : 1); k++) naitre(g, D.RENFORTS.totem); }
    else { bande(g, n, opt.m); chef(g, 1, opt.elite); }
  }
  g.phase = 'combat';
  log(g, final ? "L'Ombre sans Nom se dresse devant vous." : boss ? `${R.boss[0]} garde la relique.` : opt.salle ? `Salle ${dj.salle} : ${D.SALLES[opt.salle].t}` : `Combat : ${R.n}${opt.elite ? ', groupe d\'élite' : ''}.`);
  nouveauTour(g);
}
const placeHaute = c => { const l = [...Array(3 * S).keys()].filter(i => libre(c, i) && !TERRAINS[solEn(c, i)]?.danger), h = l.filter(i => i < 2 * S); return pick(h.length ? h : l); };
const elementMonstre = g => { const e = REGIONS[g.c.region].el; return e && Math.random() < 0.7 ? e : pick(Object.keys(ELEMENTS)); };
// Fait apparaître un monstre : def = [émoji, nom, rôle, réglages].
function naitre(g, [icone, nom, role, plus = {}], f = 1, extra = {}) {
  const c = g.c, r = { ...ROLES[role], ...plus }, df = difficulte(g), pos = placeHaute(c); if (pos === undefined) return null;
  const pv = Math.max(1, Math.round(REGLAGES.pvMonstre(c.niv) * r.pv * f * df.pv));
  const u = { id: 'm' + ++g.uid, camp: 'm', nom, icone, role, pos, pv, max: pv, bou: 0, st: {}, intents: [], deg: Math.round(REGLAGES.degats(c.niv, g.joueurs.length) * r.deg * df.deg), portee: r.portee, pmMax: r.pm, el: elementMonstre(g), ...extra };
  if (c.tour) { fx(c, pos, '', 'invoc'); u.arrive = true; } c.unites.push(u); return u;
}
function chef(g, f, elite) { const m = REGIONS[g.c.region].m[0]; return naitre(g, [m[0], elite ? 'Élite' : 'Chef', 'brute'], REGLAGES.pvChef(g.joueurs.length) * f, { chef: true }); }
function bande(g, n, premier) { // des monstres variés, avec un seul soigneur au plus
  const M4 = REGIONS[g.c.region].m; let l = shuffle([0, 1, 2, 3]); if (premier !== undefined) l = [premier, ...l.filter(k => k !== premier)];
  for (let k = 0; k < n; k++) { let q = M4[l[k % 4]]; if (q[2] === 'soigneur' && g.c.unites.some(u => u.role === 'soigneur')) q = M4[0]; naitre(g, q, g.c.salle ? REGLAGES.pvSalle : 1); }
}
function nouveauTour(g) {
  const c = g.c; c.tour++; c.aqui = 'j';
  if (c.tour > TOUR_OMBRE) { // empêche les combats sans fin
    log(g, "L'Ombre ronge le groupe.");
    c.unites.filter(u => u.camp === 'j').forEach(u => blesser(g, u, 2 * (c.tour - TOUR_OMBRE)));
    if (finCombat(g)) return;
  }
  if (c.survie && c.tour > c.survie) { log(g, 'La malédiction se dissipe !'); c.survie = 0; c.unites = c.unites.filter(u => u.camp !== 'm'); finCombat(g); return; }
  // Terrain : ce qui brûle, ce qui mouille, et le poison des joueurs
  if (c.tour > 1) {
    for (const u of [...c.unites]) {
      if (u.camp === 'n' || u.pv <= 0) continue; const t = solEn(c, u.pos);
      if (t === 'eau') u.st.mouille = 1;
      if ((t === 'lave' || t === 'feu') && !u.vole) blesser(g, u, D.DEG_TERRAIN[t](c.niv));
      if (u.camp === 'j' && u.st.poison && u.pv > 0) { const p = u.st.poison; if (p > 1) u.st.poison--; else delete u.st.poison; blesser(g, u, p); }
    }
    for (const i in c.sol) if (c.sol[i].d && !--c.sol[i].d) delete c.sol[i];
    const b = c.unites.find(u => u.boss), ch = b?.phases[b.phase - 2]?.chaque; if (ch) repandre(c, ch[0], ch[1]);
    if (c.survie) for (let k = c.unites.filter(u => u.camp === 'm').length; k < g.joueurs.length + 1; k++) naitre(g, pick(REGIONS[c.region].m), 0.75);
    if (finCombat(g)) return;
  }
  // Effets à retardement
  for (const u of c.unites.filter(v => v.st.retard)) {
    const { deg, z } = u.st.retard; delete u.st.retard; fx(c, u.pos, '', 'boum', { el: 'eau' });
    c.unites.filter(v => v.camp === 'm' && dist(v.pos, u.pos) <= z).forEach(v => blesser(g, v, deg));
  }
  c.bombes.forEach(b => { b.age++; b.deg += 2; });
  const mures = c.bombes.filter(b => b.age >= 3); if (mures.length) exploser(g, mures);
  if (finCombat(g)) return;
  const vivants = c.unites.filter(u => u.camp === 'j' && u.pv > 0);
  const visables = vivants.flatMap(u => u.attire ? [u, u, u] : [u]);
  for (const u of c.unites) {
    if (u.inv) { u.bonus = {}; continue; }
    if (u.camp === 'n') continue;
    if (u.camp === 'j') {
      u.pa = u.stats.pa + (u.reserve || 0); u.reserve = 0; u.pm = u.stats.pm + (u.masque === 'vent' ? 1 : 0); u.els = []; u.change = false; u.depart = u.pos; u.fini = u.pv <= 0;
      if (u.malus) { u.pa -= u.malus; u.malus = 0; } if (c.tour === 1) u.pa += c.debut.pa;
      u.bonus = {};
      if (u.pv > 0) { u.bou = u.stats.bou + (u.cls === 'gardien' ? Math.floor(u.bou / 2) : 0) + (u.masque === 'rempart' ? 3 : 0) + (c.tour === 1 ? c.debut.bou : 0); if (c.tour > 1) soigner(c, u, u.stats.regen); piocher(u, u.stats.main); }
    } else {
      if (u.mue && c.tour > 1) u.el = pick(Object.keys(ELEMENTS).filter(e => e !== u.el));
      if (u.el === 'eau' && c.tour > 1) soigner(c, u, Math.ceil(c.niv / 2) * (u.boss ? g.joueurs.length : 1));
      delete u.st.marque; delete u.arrive;
      const deg = u.deg + (u.el === 'feu' ? 1 + Math.floor(c.niv / 4) : 0) + (solEn(c, u.pos) === 'rune' ? 3 : 0), p = u.boss && u.phases[u.phase - 2] || {}, k0 = ROLES[u.role]?.k;
      if (p.saute && c.tour > 1) { const l = [...Array(S * S).keys()].filter(i => libre(c, i) && !TERRAINS[solEn(c, i)]?.danger && vivants.some(v => dist(v.pos, i) <= 2)); if (l.length) { u.pos = pick(l); fx(c, u.pos, '', 'bond', { u: u.id }); } }
      u.intents = [];
      for (let k = 0; k < (u.boss ? g.joueurs.length : 1); k++) {
        const t = pick(visables), x = Math.random();
        if (k0 === 'soin' || k0 === 'garde' || k0 === 'totem') { const besoin = c.unites.some(v => v.camp === 'm' && v !== u && (k0 !== 'soin' || v.pv < v.max)); if (besoin || k0 === 'totem') { u.intents.push({ k: k0, deg: Math.round((k0 === 'soin' ? 4 : 2) + c.niv * (k0 === 'soin' ? 2 : 1)) }); continue; } }
        if (k0 === 'boum') { u.intents.push({ k: 'boum', t: t.id, deg }); continue; }
        if (u.boss && x < (p.ligne || 0)) { const h = Math.random() < 0.5, l = []; for (let q = 0; q < S; q++) l.push(h ? Y(t.pos) * S + q : q * S + X(t.pos)); u.intents.push({ k: 'zone', cases: l.filter(i => !c.murs.includes(i)), deg: deg + 1 }); continue; }
        const large = u.boss && Math.random() < (p.large || 0), zone = k0 === 'zone' || large || (u.boss && Math.random() < 0.45) || (u.chef && Math.random() < 0.25);
        u.intents.push(zone ? { k: 'zone', cases: [...Array(S * S).keys()].filter(i => dist(i, t.pos) <= (large ? 2 : 1) && !c.murs.includes(i)), deg: deg + (k0 === 'zone' ? 0 : 2) } : { k: 'coup', t: t.id, deg });
      }
    }
  }
}
function soigner(c, u, n, par) {
  if (u.pv <= 0) return;
  const s = Math.min(u.max - u.pv, n);
  if (par?.cls === 'druide' && n > s) proteger(c, u, Math.min(5, n - s));
  if (s <= 0) return;
  u.pv += s; fx(c, u.pos, `+${s}`, 'soin');
}
function piocher(u, n) {
  while (u.main.length < n) {
    if (!u.pioche.length) { if (!u.defausse.length) return; u.pioche = shuffle(u.defausse); u.defausse = []; }
    u.main.push(u.pioche.pop());
  }
}
const entre = ([a, b]) => a + rnd(b - a + 1);
function proteger(c, v, n) { v.bou += n; fx(c, v.pos, `🛡+${n}`, 'bou'); }
// À 3 🐌 un monstre perd une action ; le seuil monte ensuite de 2 pour éviter le blocage permanent.
function ralentir(g, v, n) {
  v.st.ralenti = (v.st.ralenti || 0) + n; v.seuil ??= 3;
  if (v.st.ralenti < v.seuil || !v.intents.length) return;
  v.st.ralenti -= v.seuil; v.seuil += 2; v.intents.pop(); fx(g.c, v.pos, '−1 action', 'soin'); log(g, `${v.nom} perd une action.`);
}
function jouerCarte(g, u, idx, cible) {
  const c = g.c, id = u.main[idx]; if (!id) return 'Carte introuvable';
  const k = carte(id), st = u.stats;
  if (k.pa > u.pa) return 'Pas assez de PA';
  if (!cibles(c, u, k).includes(cible)) return 'Cible impossible';
  u.pa -= k.pa; u.main.splice(idx, 1); u.defausse.push(id);
  log(g, `${u.nom} joue ${k.n}.`);
  fx(c, cible, '', 'sort', { de: u.pos, u: u.id, el: k.el, z: k.zone || 0, b: k.but, carte: id.replace('+', '') });
  if (k.cout) { u.pv -= k.cout; fx(c, u.pos, `-${k.cout}`, 'deg'); }
  const force = st.deg + (u.bonus.force || 0) + bonusClasse(c, u, k);

  // Effets posés sur une case ou sur soi
  if (k.piege) c.pieges.push({ pos: cible, deg: k.piege });
  if (k.saut) { u.pos = cible; fx(c, cible, '', 'bond', { u: u.id }); fouler(g, u); }
  if (k.bombe) c.bombes.push({ pos: cible, deg: k.bombe + force, age: 0, j: u.id, colle: k.colle });
  if (k.invoc) invoquer(g, u, k, cible);
  if (k.echange) { const v = uniteEn(c, cible); [u.pos, v.pos] = [v.pos, u.pos]; fx(c, u.pos, '', 'bond', { u: u.id }); fx(c, v.pos, '', 'bond', { u: v.id }); entrer(g, v); fouler(g, u); }
  if (k.retour && libre(c, u.depart)) { u.pos = u.depart; fx(c, u.pos, '', 'bond', { u: u.id }); }
  if (k.meche) bombesDe(c, u).forEach(b => { b.deg += k.meche; });
  if (k.detone) exploser(g, bombesDe(c, u));
  if (k.meute) creatures(c, u).forEach(v => { v.bonus.force = (v.bonus.force || 0) + k.meute; fx(c, v.pos, '⬆️', 'soin'); });
  if (k.ordre) creatures(c, u).forEach(v => agirCreature(g, v));
  if (k.bouSoi) proteger(c, u, k.bouSoi + st.soin);
  if (k.masque) {
    u.masque = k.masque; fx(c, u.pos, D.MASQUES[k.masque].i, 'soin'); piocher(u, u.main.length + 1);
    if (!u.change) { u.change = true; u.pa++; }
    if (k.masque === 'vent') u.pm++; if (k.masque === 'rempart') proteger(c, u, 3);
  }
  if (k.roulette) c.unites.filter(v => v.camp === 'j' && !v.inv && v.pv > 0).forEach(v => {
    const [t, f] = pick([['+2 PA', () => { v.pa += 2; }], ['+2 PM', () => { v.pm += 2; }], ['+3 dégâts', () => { v.bonus.force = (v.bonus.force || 0) + 3; }], [null, () => proteger(c, v, 5 + st.soin)], [null, () => soigner(c, v, 5 + st.soin, u)]]);
    f(); if (t) fx(c, v.pos, t, 'soin');
  });

  // Le feu embrase les herbes, l'eau éteint les flammes et refroidit la lave
  if (k.but === 'ennemi') for (let i = 0; i < S * S; i++) if (dist(i, cible) <= (k.zone || 0)) { if (k.el === 'feu') embraser(c, i); if (k.eau && ['feu', 'lave'].includes(solEn(c, i))) poserSol(c, i, null); }

  // Effets sur les unités visées
  const ennemi = k.but === 'ennemi', touches = k.but === 'vide' || k.but === 'tous' ? [] : c.unites.filter(v => (v.camp === (ennemi ? 'm' : 'j') || (ennemi && v.camp === 'n' && (k.deg || k.de))) && v.pv > 0 && dist(v.pos, cible) <= (k.zone || 0));
  // La foudre court dans l'eau
  if (k.foudre && solEn(c, cible) === 'eau') for (const v of c.unites) if (v.camp === 'm' && solEn(c, v.pos) === 'eau' && !touches.includes(v)) { touches.push(v); fx(c, v.pos, '', 'arc'); }
  for (const v of touches) {
    if (v.pv <= 0) continue;
    if (k.quitte && Math.random() < 0.5) { fx(c, v.pos, 'raté', 'bou'); blesser(g, u, Math.min(3, u.pv + u.bou - 1)); continue; }
    if (k.deg || k.de) {
      let d = (k.de ? entre(k.de) : k.deg) + st.deg + (u.bonus.force || 0) + bonusClasse(c, u, k, v);
      if (k.punit) d += Math.floor((u.max - u.pv) / 4);
      if (k.selon && u.masque === 'fureur') d += 4;
      if (D.BAT[k.el] === v.el) { d += D.BONUS_FAIBLESSE; fx(c, v.pos, 'faible !', 'soin'); }
      if (k.foudre && v.st.mouille) { d += 2; delete v.st.mouille; }
      if (v.st.marque) d += 2;
      if (Math.random() * 100 < (u.cls === 'parieur' ? 20 : 0) + (u.bonus.crit || 0)) { d *= 2; fx(c, v.pos, 'double !', 'soin'); }
      if (v.vole && dist(u.pos, v.pos) === 1) { d = Math.ceil(d / 2); fx(c, v.pos, 'en vol', 'bou'); }
      if (!frapper(g, v, d)) continue;
      if (k.vol) soigner(c, u, Math.ceil(c.dernier / 2), u);
    }
    if (k.selon && u.masque === 'rempart') proteger(c, u, 6 + st.soin);
    if (v.pv <= 0 || v.camp === 'n') continue;
    if (k.eau) v.st.mouille = 1;
    if (k.poison) v.st.poison = (v.st.poison || 0) + k.poison;
    if (k.racine) v.st.racine = 1;
    if (k.marque) v.st.marque = 1;
    if (k.ralenti) ralentir(g, v, k.ralenti);
    if (k.retard) v.st.retard = { deg: (v.st.retard?.deg || 0) + k.retard + force, z: Math.max(v.st.retard?.z || 0, k.rz || 0) };
    if (k.provoque) v.intents.forEach(i => { if (i.k === 'coup') i.t = u.id; });
    if (k.pousse) pousser(g, u.pos, v, k.pousse);
    if (k.selon && u.masque === 'vent') pousser(g, u.pos, v, 3);
    if (k.tire) attirer(g, u.pos, v, k.tire);
    if (k.soin) soigner(c, v, k.soin + st.soin, u);
    if (k.des) soigner(c, v, entre(k.des) + st.soin, u);
    if (k.bou) proteger(c, v, k.bou + st.soin);
    for (const b of ['force', 'res', 'esq', 'crit', 'epines', 'invisible']) if (k[b]) { v.bonus[b] = (v.bonus[b] || 0) + k[b]; fx(c, v.pos, '⬆️', 'soin'); }
    if (k.garde) v.bonus.garde = u.id;
    if (k.pm) v.pm += k.pm;
    if (k.gpa) v.pa += k.gpa;
  }
  if (k.pioche) piocher(u, u.main.length + k.pioche);
  if (!u.els.includes(k.el)) u.els.push(k.el);
  finCombat(g);
}
function finCombat(g) {
  const c = g.c;
  if (!c || g.phase !== 'combat') return true;
  if ((c.type === 'boss' || c.type === 'final') && !c.unites.some(u => u.boss)) c.unites = c.unites.filter(u => u.camp !== 'm'); // sans leur maître, les autres s'enfuient
  if (!c.unites.some(u => u.camp === 'm') && c.vagues) { c.vagues--; c.annonce = { n: 'Deuxième vague', t: 'Ils sont plus nombreux que prévu !', phase: 2 }; log(g, 'Une deuxième vague arrive !'); bande(g, g.joueurs.length); return false; }
  if (!c.unites.some(u => u.camp === 'm') && !c.survie) {
    g.adieu = { n: ++g.uid, gagne: true, fx: c.fx.slice(-40) }; // les écrans rejouent le dernier coup
    if (c.type === 'final') { g.phase = 'gagne'; g.c = null; log(g, "L'Ombre est vaincue !"); return true; }
    if (c.salle) return finSalle(g, c);
    butinCombat(g, c);
    const pts = c.type === 'boss' ? 3 : c.elite ? 2 : 1;
    g.butin = { pts, relique: null };
    if (c.type === 'boss') { g.donjon = null; g.reliques.push(c.region); g.butin.relique = c.region; log(g, `${REGIONS[c.region].relique} obtenue !`); g.monde[g.pos].o = null; }
    else { if (!g.ouvert[c.region]) log(g, `Le donjon de la région est ouvert : ${REGIONS[c.region].n}.`); g.ouvert[c.region] = 1; g.monde[g.pos].o = null; }
    g.phase = 'butin'; g.c = null;
    g.joueurs.forEach(p => { p.pts += pts; });
    g.joueurs.forEach(p => {
      const pool = Object.keys(CARTES).filter(id => { const k = CARTES[id]; const depart = CLASSES[p.cls].deck.includes(id); return depart || (k.cl ? k.cl.includes(p.cls) : !Object.values(CLASSES).some(q => q.deck.includes(id))); });
      // les cartes rares sortent plus souvent que les cartes de départ
      const rares = shuffle(pool.filter(id => !CLASSES[p.cls].deck.includes(id)));
      p.choix = [...rares.slice(0, 2), pick(CLASSES[p.cls].deck) + '+'];
    });
    return true;
  }
  if (!c.unites.some(u => u.camp === 'j' && !u.inv && u.pv > 0)) {
    g.adieu = { n: ++g.uid, gagne: false, fx: c.fx.slice(-40) };
    g.defaites++; g.c = null; g.pos = M.VILLE; g.donjon = null;
    g.joueurs.forEach(p => { for (const k in p.res) p.res[k] = Math.ceil(p.res[k] / 2); });
    log(g, 'Le groupe est vaincu et se replie en ville.');
    nuit(g); return true;
  }
  return false;
}
// Salle de donjon terminée : petit butin, on garde ses blessures, et le groupe choisit quoi faire avant la suite.
function finSalle(g, c) {
  const dj = g.donjon; dj.pv = g.joueurs.map((_, k) => { const u = c.unites.find(v => v.j === k && v.camp === 'j'); return Math.max(u.pv, Math.ceil(u.max * 0.3)); });
  g.joueurs.forEach(p => { p.butin = { res: {}, objets: [] }; gagner(p, { [REGIONS[c.region].res]: 1 + rnd(2), ...Math.random() < 0.4 ? { essence: 1 } : {} }); });
  g.joueurs.forEach(p => { p.pts++; });
  g.c = null; log(g, `Salle ${dj.salle} terminée : 1 point d'élément chacun.`); ouvrirEvenement(g, 'couloir'); return true;
}
function entrerDonjon(g, r) { const s = shuffle(['vagues', 'totems', 'survie']); g.donjon = { r, salle: 0, salles: [s[0], s[1], 'gardiens'], pv: [], deg: 0 }; log(g, `Le groupe entre dans le donjon : ${REGIONS[r].boss[0]}.`); salleSuivante(g); }
function salleSuivante(g) { const dj = g.donjon; dj.salle++; if (dj.salle > 3) lancerCombat(g, 'boss', dj.r); else lancerCombat(g, 'combat', dj.r, { salle: dj.salles[dj.salle - 1] }); }

// ---------- Événements ----------
export function choixEvenement(g) { // les propositions de l'événement en cours
  const e = g.ev; if (e.id === 'couloir') return COULOIR.choix; const d = EVENEMENTS[e.id];
  return d.enigme ? e.ordre.map(k => ({ n: d.enigme[e.q][k + 1], d: '' })) : d.choix;
}
function ouvrirEvenement(g, id) {
  g.phase = 'evenement'; g.ev = { id, res: null }; g.joueurs.forEach(p => { p.vote = null; if (id !== 'couloir') p.butin = { res: {}, objets: [] }; });
  const d = EVENEMENTS[id]; if (d?.enigme) { g.ev.q = rnd(d.enigme.length); g.ev.ordre = shuffle([0, 1, 2]); }
}
function resoudre(g, n) {
  const e = g.ev, d = EVENEMENTS[e.id], ch = choixEvenement(g)[n]; g.joueurs.forEach(p => { p.butin = { res: {}, objets: [] }; });
  const communes = Object.keys(RESSOURCES).filter(k => k !== 'essence'), t = g.monde[g.pos];
  const o = { g, hasard: x => Math.random() < x, choisir: pick, tirage, chacun: f => g.joueurs.forEach(f), objet: (p, r) => gagner(p, {}, creerObjet(g, r)), points: k => g.joueurs.forEach(p => { p.pts += k; }),
    res: (p, k) => { for (let q = 0; q < k; q++) gagner(p, { [t.r < 5 && Math.random() < 0.6 ? REGIONS[t.r].res : pick(communes)]: 1 }); },
    payer: (p, k) => { for (let q = 0; q < k; q++) { const c = [...communes].sort((x, y) => p.res[y] - p.res[x])[0]; if (p.res[c] > 0) p.res[c]--; else if (p.res.essence > 0) p.res.essence--; } },
    payerEssence: () => { const p = [...g.joueurs].sort((x, y) => y.res.essence - x.res.essence)[0]; p.res.essence--; },
    reveler: f => g.monde.forEach(x => { if (f(x)) x.vu = true; }), combat: (opt = {}) => { e.combat = opt; },
    soigner: x => { g.donjon.pv = g.joueurs.map((p, k) => { const m = stats(g, p).pv; return Math.min(m, g.donjon.pv[k] + Math.round(m * x)); }); } };
  const texte = d?.enigme ? (e.ordre[n] === 0 ? d.bon(o) : d.faux(o)) : ch.f(o);
  e.res = { n, choix: ch.n, texte, bonne: d?.enigme ? d.enigme[e.q][1] : null }; log(g, texte); if (e.id !== 'couloir') { t.o = null; delete t.e; }
}
function quitterEvenement(g) {
  const e = g.ev; g.ev = null; g.joueurs.forEach(p => { p.vote = null; p.butin = null; });
  if (e.id === 'couloir') return salleSuivante(g);
  g.phase = 'carte'; if (e.combat) lancerCombat(g, 'combat', Math.min(4, g.monde[g.pos].r), e.combat);
}
function nuit(g) {
  g.jour++; g.pas = pasDuJour(g); g.phase = 'carte';
  g.joueurs.forEach(p => { p.entraine = false; });
  M.nuitMonde(g.monde, g.pos);
  if (menace(g) >= menaceMax(g)) { g.phase = 'perdu'; log(g, "L'Ombre a recouvert le monde."); } else log(g, `Jour ${g.jour}.`);
}
// Les monstres qui aident les autres : soin, garde, totem.
function aider(g, u, it) {
  const c = g.c, amis = c.unites.filter(v => v.camp === 'm' && v !== u);
  if (it.k === 'totem') { log(g, `${u.nom} protège les monstres.`); amis.filter(v => v.role !== 'totem').forEach(v => proteger(c, v, it.deg)); return; }
  if (it.k === 'garde') { const t = amis.sort((a, b) => dist(a.pos, u.pos) - dist(b.pos, u.pos))[0]; if (t && dist(t.pos, u.pos) > 1) approcher(g, u, t); log(g, `${u.nom} protège ses voisins.`); [u, ...amis.filter(v => dist(v.pos, u.pos) <= 2)].forEach(v => proteger(c, v, it.deg)); return; }
  const t = amis.filter(v => v.pv < v.max).sort((a, b) => a.pv / a.max - b.pv / b.max)[0]; if (!t) return; approcher(g, u, t);
  if (peutToucher(c, u, u.pos, t)) { fx(c, t.pos, '', 'attaque', { de: u.pos, u: u.id, el: 'eau', aide: 1 }); log(g, `${u.nom} soigne ${t.nom}.`); soigner(c, t, it.deg); }
}
// Une étape du tour des monstres. Le serveur l'appelle à intervalles réguliers.
export function etapeMonstre(g) {
  const c = g.c; if (g.phase !== 'combat' || c.aqui !== 'm') return false;
  let e; do e = c.file.shift(); while (e && !c.unites.some(u => u.id === e.id));
  if (!e) { nouveauTour(g); return false; }
  const u = c.unites.find(v => v.id === e.id);
  if (e.inv) { agirCreature(g, u); return !finCombat(g); }
  const it = u.intents.shift();
  if (e.n === 0 && u.st.poison) { const p = u.st.poison; if (p > 1) u.st.poison--; else delete u.st.poison; blesser(g, u, p); if (finCombat(g)) return false; if (u.pv <= 0) return true; }
  if (!it) { log(g, u.arrive ? `${u.nom} prend position.` : `${u.nom} a perdu son tour.`); delete u.st.racine; return true; }
  if (it.k === 'zone') {
    log(g, `${u.nom} frappe la zone marquée.`);
    fx(c, it.cases[0], '', 'attaque', { de: u.pos, u: u.id, el: u.el, z: 1 });
    it.cases.forEach(i => { fx(c, i, '💢', 'zone'); if (u.el === 'feu') embraser(c, i); });
    c.unites.filter(v => (v.camp === 'j' || v.camp === 'n') && v.pv > 0 && it.cases.includes(v.pos)).forEach(v => v.camp === 'n' ? blesser(g, v, 1) : frapper(g, v, it.deg));
  } else if (it.k === 'soin' || it.k === 'garde' || it.k === 'totem') {
    aider(g, u, it);
  } else {
    const vivants = c.unites.filter(v => v.camp === 'j' && v.pv > 0 && !v.bonus.invisible);
    if (!vivants.length) { log(g, `${u.nom} ne trouve personne.`); return !finCombat(g); }
    let t = vivants.find(v => v.id === it.t) || vivants.sort((a, b) => dist(a.pos, u.pos) - dist(b.pos, u.pos))[0];
    approcher(g, u, t);
    if (it.k === 'boum') {
      if (u.pv > 0 && vivants.some(v => dist(v.pos, u.pos) === 1)) {
        fx(c, u.pos, '', 'boum', { el: u.el }); log(g, `${u.nom} explose !`);
        c.unites.filter(v => v !== u && v.camp !== 'm' && v.pv > 0 && dist(v.pos, u.pos) <= 1).forEach(v => v.camp === 'n' ? blesser(g, v, 1) : frapper(g, v, it.deg));
        [u.pos, ...voisins(u.pos)].forEach(i => embraser(c, i)); blesser(g, u, u.pv + u.bou);
      }
    } else if (u.pv > 0) {
      if (!peutToucher(c, u, u.pos, t)) t = vivants.find(v => peutToucher(c, u, u.pos, v));
      if (t) {
        log(g, `${u.nom} attaque ${t.nom}.`); fx(c, t.pos, '', 'attaque', { de: u.pos, u: u.id, el: u.el });
        let d = it.deg; if (t.st.mouille && u.el === 'air') { d += 2; delete t.st.mouille; fx(c, t.pos, 'foudroyé', 'deg'); }
        const r = ROLES[u.role] || {};
        if (frapper(g, t, d) && t.pv > 0) { if (r.malus && !t.inv) { t.malus = r.malus; fx(c, t.pos, `−${r.malus} PA`, 'deg'); } if (r.poison) t.st.poison = Math.max(t.st.poison || 0, r.poison); }
        if (r.vol) soigner(c, u, Math.ceil(c.dernier * 1.2));
        if (t.bonus.epines && dist(t.pos, u.pos) === 1) blesser(g, u, t.bonus.epines);
      }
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
      const U = g.c.unites;
      U.filter(u => u.inv).forEach(u => g.c.file.push({ id: u.id, inv: true }));
      U.filter(u => u.cls === 'horloger' && u.pv > 0).forEach(u => { u.reserve = Math.min(3, u.pa); });
      // un monstre qui a perdu toutes ses actions subit quand même son poison
      U.filter(u => u.camp === 'm').forEach(u => { for (let n = 0; n < Math.max(1, u.intents.length); n++) g.c.file.push({ id: u.id, n }); });
    }
  } else if (g.phase === 'evenement' && !g.ev.res) {
    if (!act.every(p => p.vote !== null)) return; const n = {}; act.forEach(p => { n[p.vote] = (n[p.vote] || 0) + 1; }); const m = Math.max(...Object.values(n)); resoudre(g, Number(pick(Object.keys(n).filter(k => n[k] === m))));
  } else if (g.phase === 'butin' && act.every(p => !p.choix)) {
    g.phase = 'carte'; g.butin = null; g.joueurs.forEach(p => { p.choix = null; p.butin = null; });
  }
}

// Ce qu'un joueur peut faire sur la case où se trouve le groupe.
export function surPlace(g, k) {
  const t = g.monde[g.pos];
  if (t.o === 'donjon') return { t: 'donjon', libre: !!g.ouvert[t.r] };
  if (t.o === 'ville' && g.reliques.length === 5) return { t: 'final', libre: true };
  if (t.o === 'evenement') return { t: 'evenement', libre: true };
  if (['gisement', 'coffre', 'autel'].includes(t.o)) return { t: t.o, libre: !t.pris.includes(k) };
  return null;
}
export const coutObjet = (p, el, r) => { // ce que le joueur paierait, ou null s'il n'a pas assez
  const [n, e] = D.COUTS[r], k = D.RESSOURCE_DE[el], pris = Math.min(n, p.res[k]), verre = n - pris;
  return verre > p.res.verre || e > p.res.essence ? null : { [k]: pris, verre, essence: e };
};
function payer(p, el, r) { const c = coutObjet(p, el, r); if (!c) return false; for (const k in c) p.res[k] -= c[k]; return true; }

function agirMonde(g, k, m) {
  const p = g.joueurs[k], t = g.monde[g.pos], ville = t.o === 'ville';
  const objet = p.sac.find(o => o.id === m.id);
  switch (m.t) {
    case 'aller': {
      if (m.de !== g.pos) return; // quelqu'un a déjà déplacé le groupe
      const ch = Number.isInteger(m.vers) && M.chemin(g.monde, g.pos, m.vers);
      if (!ch) return 'Chemin impossible';
      if (ch.length > g.pas) return 'Pas assez de pas pour aujourd\'hui';
      for (const i of ch) { g.pos = i; g.pas--; M.decouvrir(g.monde, i); }
      const d = g.monde[g.pos];
      if (M.hostile(d)) lancerCombat(g, 'combat', d.r, { elite: d.o === 'elite', m: d.m });
      return;
    }
    case 'rappel':
      if (ville) return; if (g.pas < 2) return 'Il faut 2 pas pour rentrer en ville';
      g.pas -= 2; g.pos = M.VILLE; log(g, `${p.nom} ramène le groupe en ville.`); return;
    case 'nuit': if (m.jour !== g.jour) return; nuit(g); return;
    case 'prendre': {
      const s = surPlace(g, k); if (!s || !['gisement', 'coffre', 'autel'].includes(s.t)) return 'Rien à prendre ici';
      if (!s.libre) return 'Tu as déjà pris ta part';
      t.pris.push(k); p.butin = { res: {}, objets: [] };
      if (t.o === 'autel') { p.el[t.el]++; log(g, `${p.nom} gagne 1 point en ${ELEMENTS[t.el].n}.`); }
      else if (t.o === 'gisement') { gagner(p, { [REGIONS[t.r].res]: 2 }); log(g, `${p.nom} récolte 2 ${RESSOURCES[REGIONS[t.r].res].i}.`); }
      else {
        const o = Math.random() < 0.5 ? creerObjet(g, tirage(REGLAGES.raretePlus)) : null;
        gagner(p, o ? {} : { [REGIONS[t.r].res]: 3, essence: 1 }, o);
        log(g, o ? `${p.nom} trouve : ${D.nomObjet(o)} (${D.RARETES[o.r].n}).` : `${p.nom} trouve des ressources dans le coffre.`);
      }
      p.butin = null; return;
    }
    case 'donjon':
      if (t.o !== 'donjon') return 'Aucun donjon ici';
      if (!g.ouvert[t.r]) return 'Gagnez d\'abord un combat dans cette région';
      entrerDonjon(g, t.r); return;
    case 'evenement': if (t.o !== 'evenement') return 'Rien à voir ici'; ouvrirEvenement(g, t.e); return;
    case 'final': if (!ville || g.reliques.length < 5) return 'Il faut les cinq reliques'; lancerCombat(g, 'final', 0); return;
    case 'point': if (!a(ELEMENTS, m.el)) return 'Élément inconnu'; if (p.pts < 1) return 'Aucun point à dépenser'; p.pts--; p.el[m.el]++; return;
    case 'equiper': {
      if (!objet) return 'Objet introuvable';
      p.sac.splice(p.sac.indexOf(objet), 1); if (p.equip[objet.slot]) p.sac.push(p.equip[objet.slot]); p.equip[objet.slot] = objet; return;
    }
    case 'desequiper': if (!a(p.equip, m.slot)) return; if (p.sac.length >= D.SAC_MAX) return 'Ton sac est plein'; p.sac.push(p.equip[m.slot]); delete p.equip[m.slot]; return;
    case 'recycler': if (!objet) return; p.sac.splice(p.sac.indexOf(objet), 1); p.res[D.RESSOURCE_DE[objet.el]] += 2 + objet.r; if (objet.r) p.res.essence += objet.r; return;
    case 'donner': {
      const q = Number.isInteger(m.a) && m.a !== k && g.joueurs[m.a]; if (!q) return 'Joueur inconnu';
      if (a(RESSOURCES, m.res)) { if (p.res[m.res] < 1) return 'Tu n\'en as plus'; p.res[m.res]--; q.res[m.res]++; return; }
      if (!objet) return 'Objet introuvable'; if (q.sac.length >= D.SAC_MAX) return `Le sac de ${q.nom} est plein`;
      p.sac.splice(p.sac.indexOf(objet), 1); q.sac.push(objet); log(g, `${p.nom} donne ${D.nomObjet(objet)} à ${q.nom}.`); return;
    }
    case 'forger':
      if (!ville) return 'La forge est en ville';
      if (!a(ELEMENTS, m.el) || !a(SLOTS, m.slot)) return 'Objet inconnu';
      if (p.sac.length >= D.SAC_MAX) return 'Ton sac est plein';
      if (!payer(p, m.el, 0)) return 'Pas assez de ressources';
      { const o = creerObjet(g, 0, m.el, m.slot); p.sac.push(o); log(g, `${p.nom} forge : ${D.nomObjet(o)}.`); } return;
    case 'ameliorer': {
      const o = objet || Object.values(p.equip).find(q => q.id === m.id);
      if (!ville) return 'La forge est en ville'; if (!o) return 'Objet introuvable';
      if (m.r !== o.r) return; if (o.r >= 2) return 'Déjà épique'; // m.r évite un double appui
      if (!payer(p, o.el, o.r + 1)) return 'Pas assez de ressources';
      o.r++; log(g, `${p.nom} améliore : ${D.nomObjet(o)} (${D.RARETES[o.r].n}).`); return;
    }
    case 'entrainer': {
      if (p.entraine) return "Tu t'es déjà entraîné aujourd'hui";
      const i = p.deck.indexOf(m.id); if (i < 0) return 'Carte introuvable';
      if (m.mode === 'retirer') { if (p.deck.length <= 6) return 'Il faut garder au moins 6 cartes'; p.deck.splice(i, 1); }
      else { if (m.id.endsWith('+')) return 'Déjà améliorée'; p.deck[i] += '+'; }
      p.entraine = true; return;
    }
  }
}

// Applique l'action d'un joueur. Renvoie un message d'erreur, ou undefined.
export function agir(g, k, m) {
  const p = g.joueurs[k]; if (!p) return 'Joueur inconnu';
  if (m.t === 'verifier') { avancer(g); return; }
  if (m.t === 'commencer') { if (g.phase !== 'salon') return; g.phase = 'carte'; g.pas = pasDuJour(g); log(g, `Le voyage commence (${difficulte(g).n}).`); return; }
  if (m.t === 'difficulte') { if (g.phase === 'salon' && a(D.DIFFICULTES, m.v)) g.diff = m.v; return; }
  if (m.t === 'rejouer') { if (g.phase !== 'gagne' && g.phase !== 'perdu') return; const j = g.joueurs; const diff = g.diff; Object.assign(g, nouvellePartie(), { butin: null, diff }); g.joueurs = j.map(q => nouveauJoueur(q.jeton, q.nom, q.cls, q.on)); return; }
  if (g.phase === 'carte') return agirMonde(g, k, m);
  if (g.phase === 'evenement') {
    if (m.id !== g.ev.id) return;
    if (m.t === 'vote') { const c = choixEvenement(g)[m.n]; if (g.ev.res || !Number.isInteger(m.n) || !c) return; if (c.si && !c.si(g)) return 'Le groupe ne peut pas faire ça'; p.vote = m.n; avancer(g); }
    if (m.t === 'suite' && g.ev.res) quitterEvenement(g);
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
      const { d } = bfs(u.pos, u.pm, i => passable(c, i), i => risque(c, i));
      if (!atteignables(c, u).includes(m.pos)) return 'Case hors de portée';
      u.pm -= d[m.pos]; u.pos = m.pos; fouler(g, u); if (u.pv <= 0) { if (!finCombat(g)) avancer(g); } return;
    }
    // Un double appui ne doit pas jouer la carte suivante.
    if ((m.t === 'carte' || m.t === 'defausser') && m.id !== u.main[m.idx]) return;
    if (m.t === 'carte') { const e = jouerCarte(g, u, m.idx, m.pos); if (!e && u.pv <= 0) avancer(g); return e; }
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
  const el = { feu: 0, terre: 0, eau: 0, air: 0 }; el[CLASSES[cls].el] = 2;
  const res = Object.fromEntries(Object.keys(RESSOURCES).map(r => [r, 0]));
  return { jeton, nom, cls, on, deck: [...CLASSES[cls].deck], el, pts: 1, pvPlus: 0, vote: null, res, sac: [], equip: {}, entraine: false, choix: null, butin: null };
}

// Ce que chaque écran a le droit de voir (k = -1 pour l'écran principal).
export function vue(g, k) {
  const v = structuredClone(g); if (v.c) v.c.unites.forEach(u => { delete u.phases; });
  v.moi = k;
  v.monde.forEach((t, i) => { if (!t.vu) v.monde[i] = { vu: false }; }); // le brouillard reste secret
  v.joueurs.forEach((p, i) => { delete p.jeton; if (i !== k) { p.choix = p.choix ? true : null; } });
  if (v.c) v.c.unites.forEach(u => { if (u.camp === 'j') { u.nbMain = u.main?.length || 0; delete u.pioche; delete u.defausse; if (u.j !== k) delete u.main; } });
  return v;
}

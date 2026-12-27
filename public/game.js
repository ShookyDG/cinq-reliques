// Règles du jeu. Ce fichier est partagé : le serveur l'utilise pour arbitrer,
// les téléphones pour afficher les cases possibles. Les données sont dans donnees.js.
import * as D from './donnees.js';
import * as M from './monde.js';
export * from './donnees.js';
export { L, H, VILLE, chemin, hostile, ecart } from './monde.js';
const { CLASSES, CARTES, REGIONS, REGLAGES, ELEMENTS, RESSOURCES, SLOTS, FINAL, TOUR_OMBRE, carte } = D;
export const VERSION = 2; // à augmenter quand le format des parties change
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
  add(D.bonusElements(e));
  g.reliques.forEach(r => add(REGIONS[r].bonus));
  Object.values(p.equip).forEach(o => add(D.bonusObjet(o)));
  for (const k in n) if (n[k] >= 4) add(D.PANOPLIES[k][4]);
  return s;
}
export const menace = g => g.reliques.length + 2 * g.defaites + Math.floor((g.jour - 1) / REGLAGES.joursMenace);
export const niveau = (g, region, elite) => region + 1 + Math.floor(g.reliques.length / 2) + (elite ? 1 : 0);

export const nouvellePartie = () => ({ v: VERSION, phase: 'salon', joueurs: [], reliques: [], ouvert: [0, 0, 0, 0, 0], defaites: 0, jour: 1, pas: REGLAGES.pas, pos: M.VILLE, monde: M.creerMonde(), uid: 0, log: [], c: null });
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
    if (c.type === 'boss') { gagner(p, { [res]: 4, essence: 2 }, creerObjet(g, 1 + tirage([0.8, 0.2]), REGIONS[c.region].el)); continue; }
    const petits = shuffle(c.tues.filter(t => !t.chef)).slice(0, 2), chef = c.tues.filter(t => t.chef);
    for (const t of [...petits, ...petits.length < 2 ? petits : [], ...chef]) {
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
    if (u.camp === 'm') c.tues.push({ el: u.el, chef: u.chef });
    log(g, u.camp === 'm' ? `${u.nom} est vaincu.` : `${u.nom} est K.-O. !`);
    if (u.camp === 'm') c.unites = c.unites.filter(v => v !== u);
    else { u.fini = true; u.st = {}; u.bou = 0; }
  }
}
// Un coup direct : peut être esquivé, et la résistance le réduit.
export const defense = (c, u) => u.camp === 'j'
  ? { esq: Math.min(75, u.stats.esq + (u.bonus.esq || 0)), res: u.stats.res + (u.bonus.res || 0) }
  : { esq: u.el === 'air' ? 15 : 0, res: u.el === 'terre' ? 1 + Math.floor(c.niv / 4) : 0 };
function frapper(g, u, n) {
  const d = defense(g.c, u);
  if (Math.random() * 100 < d.esq) { fx(g.c, u.pos, 'esquive', 'bou'); return false; }
  blesser(g, u, Math.max(1, n - d.res)); return true;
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
export function lancerCombat(g, type, region, elite = false) {
  const n = g.joueurs.length, final = type === 'final', boss = type !== 'combat';
  const niv = final ? 7 : niveau(g, region, elite);
  const c = g.c = { type, elite, tues: [], region, niv, tour: 0, aqui: 'j', unites: [], murs: [], pieges: [], file: [], fx: [], fxn: 0 };
  while (c.murs.length < 6) { const i = 2 * S + rnd(4 * S); if (!c.murs.includes(i)) c.murs.push(i); }
  g.joueurs.forEach((p, k) => {
    const s = stats(g, p);
    c.unites.push({ id: 'j' + k, camp: 'j', j: k, nom: p.nom, icone: CLASSES[p.cls].icone, pos: 6 * S + [2, 5, 3, 4][k] + (k > 1 ? S : 0), pv: s.pv, max: s.pv, bou: 0, st: {}, bonus: {}, pioche: shuffle([...p.deck]), main: [], defausse: [], stats: s });
  });
  const places = shuffle([...Array(2 * S).keys()]), deg = REGLAGES.degats(niv, n);
  const elt = () => { const e = REGIONS[region].el; return e && Math.random() < 0.7 ? e : pick(Object.keys(ELEMENTS)); };
  const monstre = o => c.unites.push({ id: 'm' + c.unites.length, camp: 'm', pos: places.pop(), bou: 0, st: {}, max: o.pv, deg, intents: [], ...o });
  if (boss) {
    const [nom, icone] = final ? FINAL : REGIONS[region].boss;
    monstre({ nom, icone, pv: n * REGLAGES.pvBoss(niv, n), portee: 2, pmMax: 3, boss: true, el: (!final && REGIONS[region].el) || pick(Object.keys(ELEMENTS)), mue: final || !REGIONS[region].el });
  } else {
    const R = REGIONS[region], pv = REGLAGES.pvMonstre(niv);
    for (let k = 0; k < n; k++) { const loin = k % 2; monstre({ nom: loin ? 'Tireur' : 'Rôdailleur', icone: R.m[loin], pv, portee: loin ? 4 : 1, pmMax: loin ? 2 : 3, el: elt() }); }
    monstre({ nom: elite ? 'Élite' : 'Chef', el: elt(), icone: R.m[0], pv: Math.round(pv * REGLAGES.pvChef(n)), portee: 1, pmMax: 3, chef: true });
  }
  g.phase = 'combat';
  log(g, final ? "L'Ombre sans Nom se dresse devant vous." : boss ? `${REGIONS[region].boss[0]} garde la relique.` : `Combat : ${REGIONS[region].n}${elite ? ', groupe d\'élite' : ''}.`);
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
      u.bonus = {};
      if (u.pv > 0) { u.bou = u.stats.bou; if (c.tour > 1) soigner(c, u, u.stats.regen); piocher(u, u.stats.main); }
    } else {
      if (u.mue && c.tour > 1) u.el = pick(Object.keys(ELEMENTS).filter(e => e !== u.el));
      if (u.el === 'eau' && c.tour > 1) soigner(c, u, Math.ceil(c.niv / 2) * (u.boss ? g.joueurs.length : 1));
      const deg = u.deg + (u.el === 'feu' ? 1 + Math.floor(c.niv / 4) : 0);
      u.intents = [];
      for (let k = 0; k < (u.boss ? g.joueurs.length : 1); k++) {
        const t = pick(vivants);
        const zone = (u.boss && Math.random() < 0.45) || (u.chef && Math.random() < 0.25);
        u.intents.push(zone ? { k: 'zone', cases: [t.pos, ...voisins(t.pos)].filter(i => !c.murs.includes(i)), deg: deg + 2 } : { k: 'coup', t: t.id, deg });
      }
    }
  }
}
function soigner(c, u, n) {
  const s = Math.min(u.max - u.pv, n); if (s <= 0) return;
  u.pv += s; fx(c, u.pos, `+${s}`, 'soin');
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
      let d = k.deg + u.stats.deg + (u.bonus.force || 0);
      if (D.BAT[k.el] === v.el) { d += D.BONUS_FAIBLESSE; fx(c, v.pos, 'faible !', 'soin'); }
      if (k.foudre && v.st.mouille) { d += 2; delete v.st.mouille; }
      if (!frapper(g, v, d)) continue;
    }
    if (v.pv <= 0) continue;
    if (k.eau) v.st.mouille = 1;
    if (k.poison) v.st.poison = (v.st.poison || 0) + k.poison;
    if (k.racine) v.st.racine = 1;
    if (k.pousse) pousser(g, u.pos, v, k.pousse);
    if (k.soin) soigner(c, v, k.soin + u.stats.soin);
    if (k.bou) { const b = k.bou + u.stats.soin; v.bou += b; fx(c, v.pos, `🛡+${b}`, 'bou'); }
    for (const b of ['force', 'res', 'esq']) if (k[b]) { v.bonus[b] = (v.bonus[b] || 0) + k[b]; fx(c, v.pos, '⬆️', 'soin'); }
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
    butinCombat(g, c);
    const pts = c.type === 'boss' || c.elite ? 2 : 1;
    g.butin = { pts, relique: null };
    if (c.type === 'boss') { g.reliques.push(c.region); g.butin.relique = c.region; log(g, `${REGIONS[c.region].relique} obtenue !`); g.monde[g.pos].o = null; }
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
  if (!c.unites.some(u => u.camp === 'j' && u.pv > 0)) {
    g.defaites++; g.c = null; g.pos = M.VILLE;
    g.joueurs.forEach(p => { for (const k in p.res) p.res[k] = Math.ceil(p.res[k] / 2); });
    log(g, 'Le groupe est vaincu et se replie en ville.');
    nuit(g); return true;
  }
  return false;
}
function nuit(g) {
  g.jour++; g.pas = REGLAGES.pas; g.phase = 'carte';
  g.joueurs.forEach(p => { p.entraine = false; });
  M.nuitMonde(g.monde, g.pos);
  if (menace(g) >= D.MENACE_MAX) { g.phase = 'perdu'; log(g, "L'Ombre a recouvert le monde."); } else log(g, `Jour ${g.jour}.`);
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
    c.unites.filter(v => v.camp === 'j' && it.cases.includes(v.pos)).forEach(v => frapper(g, v, it.deg));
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
      if (t) { log(g, `${u.nom} attaque ${t.nom}.`); frapper(g, t, it.deg); }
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
  } else if (g.phase === 'butin' && act.every(p => !p.choix)) {
    g.phase = 'carte'; g.butin = null; g.joueurs.forEach(p => { p.choix = null; p.butin = null; });
  }
}

// Ce qu'un joueur peut faire sur la case où se trouve le groupe.
export function surPlace(g, k) {
  const t = g.monde[g.pos];
  if (t.o === 'donjon') return { t: 'donjon', libre: !!g.ouvert[t.r] };
  if (t.o === 'ville' && g.reliques.length === 5) return { t: 'final', libre: true };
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
      if (M.hostile(d)) lancerCombat(g, 'combat', d.r, d.o === 'elite');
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
      if (t.o === 'autel') { p.el[t.el]++; log(g, `${p.nom} gagne 1 point de ${ELEMENTS[t.el].n}.`); }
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
      lancerCombat(g, 'boss', t.r); return;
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
  if (m.t === 'commencer') { if (g.phase !== 'salon') return; g.phase = 'carte'; log(g, 'Le voyage commence.'); return; }
  if (m.t === 'rejouer') { if (g.phase !== 'gagne' && g.phase !== 'perdu') return; const j = g.joueurs; Object.assign(g, nouvellePartie(), { butin: null }); g.joueurs = j.map(q => nouveauJoueur(q.jeton, q.nom, q.cls, q.on)); return; }
  if (g.phase === 'carte') return agirMonde(g, k, m);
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
  const el = { feu: 0, terre: 0, eau: 0, air: 0 }; el[CLASSES[cls].el] = 2;
  const res = Object.fromEntries(Object.keys(RESSOURCES).map(r => [r, 0]));
  return { jeton, nom, cls, on, deck: [...CLASSES[cls].deck], el, pts: 1, res, sac: [], equip: {}, entraine: false, choix: null, butin: null };
}

// Ce que chaque écran a le droit de voir (k = -1 pour l'écran principal).
export function vue(g, k) {
  const v = structuredClone(g);
  v.moi = k;
  v.monde.forEach((t, i) => { if (!t.vu) v.monde[i] = { vu: false }; }); // le brouillard reste secret
  v.joueurs.forEach((p, i) => { delete p.jeton; if (i !== k) { p.choix = p.choix ? true : null; } });
  if (v.c) v.c.unites.forEach(u => { if (u.camp === 'j') { u.nbMain = u.main.length; delete u.pioche; delete u.defausse; if (u.j !== k) delete u.main; } });
  return v;
}

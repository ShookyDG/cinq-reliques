// Vérifie une par une les mécaniques des classes et que chaque carte est jouable.
import * as G from '../public/game.js';
let ko = 0;
const verifie = (nom, c) => { if (!c) { ko++; console.log('RATÉ :', nom); } };
const vrai = Math.random;
// Petite arène : un héros en 36, un allié en 52, un monstre résistant en 37 (sans élément ni esquive).
function arene(cls, main, allie = 'gardien') {
  Math.random = vrai; // le hasard est figé seulement après la création du terrain
  const g = G.nouvellePartie();
  g.joueurs.push(G.nouveauJoueur('a', 'Héros', cls), G.nouveauJoueur('b', 'Allié', allie));
  g.phase = 'carte'; G.lancerCombat(g, 'combat', 0);
  const c = g.c; c.murs = []; c.sol = {}; const [u, a] = c.unites, m = c.unites.find(x => x.camp === 'm');
  c.unites = [u, a, m]; u.pos = 36; a.pos = 52; m.pos = 37;
  Object.assign(m, { pv: 200, max: 200, el: 'neutre', role: 'brute', portee: 1, deg: 5, intents: [{ k: 'coup', t: u.id, deg: 5 }] });
  Object.assign(u, { pa: 20, main: [...main] }); u.stats.esq = a.stats.esq = 0; u.stats.deg = 0; a.stats.res = u.stats.res = 0; c.fx = [];
  const joue = (id, pos) => { u.pa = Math.max(u.pa, 6); if (!u.main.includes(id)) u.main.push(id); return G.agir(g, 0, { t: 'carte', idx: u.main.indexOf(id), id, pos }); };
  const finTour = () => { G.agir(g, 0, { t: 'fin' }); G.agir(g, 1, { t: 'fin' }); let n = 0; while (g.phase === 'combat' && c.aqui === 'm' && n++ < 50) G.etapeMonstre(g); };
  Math.random = () => 0.99; // ni esquive, ni coup double
  return { g, c, u, a, m, joue, finTour };
}

// Toutes les cartes, normales et améliorées, doivent pouvoir être jouées et décrites.
for (const base of Object.keys(G.CARTES)) for (const id of [base, base + '+']) {
  const cls = (G.CARTES[base].cl || [])[0] || Object.keys(G.CLASSES).find(k => G.CLASSES[k].deck.includes(base)) || 'mage';
  const x = arene(cls, [id]), k = G.carte(id), t = G.texte(k, x.u.stats);
  verifie(`texte ${id} : ${t}`, t && !/undefined|NaN/.test(t) && !t.startsWith(' ·'));
  if (base !== 'detonateur' && base !== 'meche') { /* rien à préparer */ } else x.c.bombes.push({ pos: 38, deg: 4, age: 0, j: x.u.id });
  if (['ordre', 'instinct', 'soinbete'].includes(base)) x.joue('louveteau', 44);
  if (k.r[0] > 1) x.m.pos = 38;
  x.a.pos = 44 === (x.c.unites.find(v => v.inv)?.pos) ? 52 : 44;
  const pos = G.cibles(x.c, x.u, k)[0];
  verifie(`cible ${id}`, pos !== undefined);
  if (pos !== undefined) { const e = x.joue(id, pos); verifie(`jouer ${id} : ${e}`, !e); x.finTour(); }
  verifie(`amélioration ${id}`, id === base || JSON.stringify({ ...G.carte(base), id: 0, n: 0 }) !== JSON.stringify({ ...k, id: 0, n: 0 }));
}
for (const [k, c] of Object.entries(G.CLASSES)) {
  verifie(`deck ${k}`, c.deck.length === 10 && c.deck.every(id => G.CARTES[id]));
  verifie(`récompenses ${k}`, Object.values(G.CARTES).filter(q => q.cl?.includes(k)).length >= 3);
}
let x;
x = arene('ecorche', []); x.u.pv = Math.ceil(x.u.max / 2); x.joue('entaille', 37); verifie('rage et coût en PV', x.m.pv === 200 - 6 && x.u.pv === Math.ceil(x.u.max / 2) - 2);
x = arene('ecorche', []); x.u.pv = 2; verifie('on ne peut pas se tuer', x.joue('entaille', 37) === 'Cible impossible');
x = arene('ecorche', []); x.m.pos = 39; x.joue('attirance', 39); verifie('attirance', x.m.pos === 37);
x = arene('ecorche', []); x.joue('transfert', 52); verifie('transfert', x.u.pos === 52 && x.a.pos === 36);
x = arene('ecorche', []); x.a.pos = 45; x.m.intents[0].t = x.a.id; x.joue('sacrifice', 45); { const a = x.a.pv, u = x.u.pv; x.finTour(); verifie('sacrifice', x.a.pv === a && x.u.pv < u); }
x = arene('horloger', []); x.u.pa = 2; { const base = x.u.stats.pa; x.finTour(); verifie('PA en réserve', x.u.pa === base + 2); }
x = arene('horloger', []); for (let i = 0; i < 3; i++) x.joue('aiguille', 37); verifie('action perdue à 3', x.m.intents.length === 0 && x.m.seuil === 5); { const p = x.u.pv; x.finTour(); verifie('le monstre ne frappe pas', x.u.pv === p); }
x = arene('horloger', []); x.joue('retardement', 37); verifie('retard : rien tout de suite', x.m.pv === 200); x.finTour(); verifie('retard : explose ensuite', x.m.pv === 195);
x = arene('horloger', []); G.agir(x.g, 0, { t: 'bouger', pos: 28 }); x.joue('bouclette', 28); verifie('boucle', x.u.pos === x.u.depart || x.u.pos === 28);
x = arene('parieur', []); Math.random = () => 0.1; x.joue('griffe', 37); Math.random = () => 0.99; verifie('coup double', x.m.pv === 194);
x = arene('parieur', []); { const p = x.u.pv; Math.random = () => 0.4; x.joue('quitte', 37); Math.random = () => 0.99; verifie('quitte ou double raté', x.m.pv === 200 && x.u.pv === p - 3); }
x = arene('invocateur', []); x.joue('louveteau', 44); x.joue('tortue', 35); verifie('2 créatures', G.creatures(x.c, x.u).length === 2 && x.joue('guepe', 28) === 'Cible impossible'); x.joue('fouet', 37); verifie('bonus de meute', x.m.pv === 196); x.finTour(); verifie('les créatures attaquent', x.m.pv < 196);
x = arene('invocateur', []); x.joue('louveteau', 44); x.u.pv = 0; x.a.pv = 1; x.a.pos = 38; x.m.intents = [{ k: 'zone', cases: [38], deg: 9 }]; G.agir(x.g, 1, { t: 'fin' }); x.u.fini = true; G.avancer(x.g); { let n = 0; while (x.g.phase === 'combat' && x.c.aqui === 'm' && n++ < 20) G.etapeMonstre(x.g); } verifie('défaite même si une créature vit', x.g.phase !== 'combat');
x = arene('artificier', []); x.joue('bombe', 45); x.joue('bombe', 29); x.joue('detonateur', 36); verifie('bombes', x.m.pv === 200 - 4 - 6 && !x.c.bombes.length);
x = arene('artificier', []); x.joue('bombe', 45); for (let i = 0; i < 3; i++) x.finTour(); verifie('bombe seule au bout de 3 tours', !x.c.bombes.length);
x = arene('masque', []); x.u.pa = 6; x.joue('mfureur', 36); verifie('masque rend 1 PA', x.u.pa === 6); x.joue('eventail', 37); verifie('masque de fureur', x.m.pv === 195); verifie('même masque refusé', x.joue('mfureur', 36) === 'Cible impossible');
x = arene('gardien', []); x.m.intents = []; x.u.bou = 10; x.finTour(); verifie('muraille', x.u.bou === 5 + x.u.stats.bou);
x = arene('gardien', []); x.m.intents[0].t = x.a.id; x.joue('provocation', 36); verifie('provocation', x.m.intents[0].t === x.u.id);
x = arene('gardien', []); x.joue('represailles', 36); x.finTour(); verifie('épines', x.m.pv === 196);
x = arene('rodeur', []); x.m.pos = 39; x.u.pos = 35; x.joue('fleche', 39); verifie('œil de faucon', x.m.pv === 195);
x = arene('rodeur', []); { const p = x.u.pv; x.joue('camouflage', 36); x.finTour(); verifie('camouflage', x.u.pv === p); }
x = arene('mage', []); x.joue('giclee', 37); x.joue('braise', 37); verifie('résonance', x.m.pv === 200 - 1 - 4);
x = arene('druide', []); x.joue('seve', 36); verifie('sève débordante', x.u.bou === 4);
// Terrain
const sol = (x, i, t) => { x.c.sol[i] = { t, d: 0 }; };
x = arene('mage', []); sol(x, 37, 'eau'); x.c.unites.push({ ...x.m, id: 'm9', pos: 12, st: {}, intents: [] }); sol(x, 12, 'eau'); x.joue('eclair', 37); verifie("la foudre court dans l'eau", x.c.unites.find(u => u.id === 'm9').pv < 200 && x.m.pv < 200);
x = arene('gardien', []); sol(x, 38, 'lave'); x.joue('ecu', 37); verifie('pousser dans la lave', x.m.pos === 38 && x.m.pv === 200 - 2 - G.DEG_TERRAIN.lave(x.c.niv));
x = arene('mage', []); sol(x, 37, 'herbes'); x.joue('braise', 37); verifie('le feu embrase les herbes', x.c.sol[37]?.t === 'feu');
x = arene('mage', []); sol(x, 37, 'lave'); x.joue('giclee', 37); verifie("l'eau refroidit la lave", !x.c.sol[37]);
x = arene('gardien', []); sol(x, 36, 'rune'); x.joue('taillade', 37); verifie('rune de puissance', x.m.pv === 200 - 4 - 3);
x = arene('gardien', []); sol(x, 35, 'lave'); { const p = x.u.pv; G.agir(x.g, 0, { t: 'bouger', pos: 35 }); verifie('marcher dans la lave', x.u.pv === p - G.DEG_TERRAIN.lave(x.c.niv)); }
x = arene('gardien', []); x.u.pm = 3; [28, 35, 44].forEach(i => sol(x, i, 'lave')); verifie('la lave ne se traverse pas', !G.atteignables(x.c, x.u).includes(20));
x = arene('gardien', []); sol(x, 35, 'sable'); G.agir(x.g, 0, { t: 'bouger', pos: 35 }); verifie('sables mouvants', x.u.pm === 0);
x = arene('rodeur', []); x.c.unites.push({ id: 't0', camp: 'n', nom: 'Tonneau', icone: '🛢️', pos: 38, pv: 1, max: 1, bou: 0, st: {}, bonus: {}, fini: true, intents: [] }); x.joue('fleche', 38); verifie('tonneau', x.m.pv < 200 && !x.c.unites.some(u => u.camp === 'n'));
// Boss : chaque phase se déclenche, sans pouvoir en sauter une
for (let r = 0; r <= 5; r++) {
  Math.random = vrai; const g = G.nouvellePartie(); g.joueurs.push(G.nouveauJoueur('a', 'Héros', 'mage')); g.phase = 'carte'; G.lancerCombat(g, r === 5 ? 'final' : 'boss', r % 5); const c = g.c, b = c.unites.find(u => u.boss), vus = [b.phase];
  for (let n = 0; n < 60 && g.phase === 'combat'; n++) { const u = c.unites.find(q => q.j === 0); Object.assign(u, { pa: 9, pv: u.max, pos: u.pos, fini: false, main: ['tirperce'] }); u.stats.deg = 500; c.murs = []; c.aqui = 'j'; const v = G.cibles(c, u, G.carte('tirperce')).find(i => G.uniteEn(c, i) === b); if (v !== undefined) G.agir(g, 0, { t: 'carte', idx: 0, id: 'tirperce', pos: v }); else { b.pos = [...Array(64).keys()].find(i => G.dist(i, u.pos) === 3 && !G.uniteEn(c, i)); } if (b.phase !== vus.at(-1)) vus.push(b.phase); }
  verifie(`phases du boss ${r} : ${vus}`, vus.join() === '1,2,3' && g.phase !== 'combat' || r === 5 && vus.join() === '1,2,3');
}
// Tous les événements, avec chaque choix
for (const [id, d] of Object.entries(G.EVENEMENTS)) for (let n = 0; n < (d.choix?.length || 3); n++) for (let q = 0; q < 12; q++) {
  Math.random = vrai; const g = G.nouvellePartie(); g.joueurs.push(G.nouveauJoueur('a', 'A', 'mage'), G.nouveauJoueur('b', 'B', 'gardien')); g.joueurs.forEach(p => { for (const k in p.res) p.res[k] = 3; }); G.agir(g, 0, { t: 'commencer' });
  g.pos = g.monde.findIndex(t => t.o === 'evenement'); g.monde[g.pos].e = id; G.agir(g, 0, { t: 'evenement' }); G.agir(g, 0, { t: 'vote', id, n }); G.agir(g, 1, { t: 'vote', id, n });
  const txt = g.ev?.res?.texte; verifie(`événement ${id} ${n}`, txt && !/undefined|NaN/.test(txt) && g.joueurs.every(p => Object.values(p.res).every(v => v >= 0))); G.agir(g, 0, { t: 'suite', id }); verifie(`suite ${id} ${n} ${g.phase}`, ['carte', 'combat'].includes(g.phase));
}
Math.random = vrai;
console.log(ko ? `${ko} vérification(s) ratée(s)` : `Mécaniques : tout est bon (${Object.keys(G.CARTES).length} cartes, ${Object.keys(G.CLASSES).length} classes)`);
if (ko) process.exit(1);

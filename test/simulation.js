// Des robots jouent des parties entières : vérifie les règles et l'équilibrage.
// Lancer avec : npm test
import * as G from '../public/game.js';

function tourRobot(g, k) {
  for (let garde = 0; garde < 40; garde++) {
    if (g.phase !== 'combat') return;
    const c = g.c, u = c.unites.find(v => v.j === k && v.camp === 'j');
    if (u.pv <= 0 || u.fini) return;
    const ko = c.unites.find(v => v.camp === 'j' && v.pv <= 0 && G.dist(v.pos, u.pos) === 1);
    if (ko && !ko.releve && u.pa >= 3) { ok(G.agir(g, k, { t: 'relever', pos: ko.pos })); continue; }
    let best = null;
    u.main.forEach((id, idx) => {
      const q = G.carte(id); if (q.pa > u.pa || q.saut) return;
      for (const pos of G.cibles(c, u, q)) {
        const v = G.uniteEn(c, pos);
        let s = 0;
        const nb = c.unites.filter(w => w.camp === 'm' && G.dist(w.pos, pos) <= (q.zone || 0)).length, moy = q.de ? (q.de[0] + q.de[1]) / 2 : q.deg;
        const pres = (z, p) => c.unites.filter(w => w.camp === 'm' && G.dist(w.pos, p) <= z).length;
        if (moy) s = nb * (moy + u.stats.deg + G.bonusClasse(c, u, q, v?.camp === 'm' ? v : null)) * (q.quitte ? 0.5 : 1);
        if (q.vol) s += Math.min(u.max - u.pv, 3); if (q.punit) s += (u.max - u.pv) / 4; if (q.marque) s += 2; if (q.selon) s += u.masque ? 3 : 0;
        if (q.retard) s = (q.retard + u.stats.deg) * 0.9; if (q.ralenti) s += q.ralenti * nb * 1.5;
        if (q.invoc) s = 9; if (q.ordre) s = 4 * G.creatures(c, u).length; if (q.meute) s = 3 * G.creatures(c, u).length;
        if (q.bombe) s = pres(1, pos) * (q.bombe + u.stats.deg) + (pres(2, pos) ? 1 : 0);
        if (q.detone) s = G.bombesDe(c, u).reduce((a, b) => a + pres(1, b.pos) * b.deg, 0) * 0.8; if (q.meche) s = G.bombesDe(c, u).filter(b => pres(1, b.pos)).length * 3;
        if (q.masque) s = u.masque ? 1.5 : 5; if (q.roulette) s = 3 * g.joueurs.length; if (q.pioche) s += 3; if (q.crit) s = 2; if (q.epines) s += 2; if (q.provoque) s = 2; if (q.force) s += 1.5; if (q.invisible) s = u.pv < u.max / 2 ? 5 : 0;
        if (q.cout) s -= 1;
        if (q.poison) s += q.poison * 1.5;
        if (q.piege) s = 1.5;
        if (q.gpa) s = v?.inv || (v !== u && (v?.fini || q.r[0] > 0 && v?.fini)) ? 0 : 5;
        if (q.soin || q.des) s = v ? Math.min(v.max - v.pv, q.soin || 6) * 1.1 : 0;
        if (q.bou) s += q.bou * 0.7;
        if (s > 0) { s /= Math.max(1, q.pa); if (!best || s > best.s) best = { s, idx, pos }; }
      }
    });
    if (best) { ok(G.agir(g, k, { t: 'carte', idx: best.idx, id: u.main[best.idx], pos: best.pos })); continue; }
    const danger = new Set(c.unites.flatMap(m => m.camp === 'm' ? m.intents.flatMap(i => i.cases || []) : []));
    const feu = p => ({ lave: 6, feu: 6, ronces: 3, sable: 1, rune: -1 }[c.sol[p]?.t] || 0);
    const prox = p => feu(p) + Math.min(...c.unites.filter(m => m.camp === 'm').map(m => G.dist(m.pos, p))) + (danger.has(p) ? 5 : 0);
    const pos = [...G.atteignables(c, u)].sort((a, b) => prox(a) - prox(b))[0];
    if (pos !== undefined && prox(pos) < prox(u.pos)) { ok(G.agir(g, k, { t: 'bouger', pos })); continue; }
    break;
  }
  if (g.phase === 'combat') ok(G.agir(g, k, { t: 'fin' }));
}
// Politique d'exploration : améliorer le groupe, puis région après région.
const PRIO = Object.fromEntries(Object.entries(G.CLASSES).map(([k, c]) => [k, c.el]));
function preparer(g, k) {
  const p = g.joueurs[k], el = PRIO[p.cls];
  while (p.pts) ok(G.agir(g, k, { t: 'point', el: p.el.feu < p.el[el] ? 'feu' : el }));
  if (!p.entraine) { const id = p.deck.find(q => !q.endsWith('+')); if (id) ok(G.agir(g, k, { t: 'entrainer', id })); }
  const s = G.surPlace(g, k);
  if (s?.libre && ['gisement', 'coffre', 'autel'].includes(s.t)) ok(G.agir(g, k, { t: 'prendre' }));
  if (s?.t === 'evenement') return;
  const val = o => o ? o.r * 3 + (o.el === el || o.el === 'feu' ? 1 : 0) : -1;
  for (const o of [...p.sac]) if (val(o) > val(p.equip[o.slot])) ok(G.agir(g, k, { t: 'equiper', id: o.id })); 
  for (const o of [...p.sac]) ok(G.agir(g, k, { t: 'recycler', id: o.id }));
  if (g.pos === G.VILLE) {
    for (let f = 0; f < 20; f++) {
      const slot = Object.keys(G.SLOTS).find(q => !p.equip[q]), e = Object.keys(G.ELEMENTS).find(q => G.coutObjet(p, q, 0));
      if (slot && e) { ok(G.agir(g, k, { t: 'forger', el: e, slot })); ok(G.agir(g, k, { t: 'equiper', id: p.sac.at(-1).id })); continue; }
      const o = Object.values(p.equip).find(q => q.r < 2 && G.coutObjet(p, q.el, q.r + 1));
      if (!o) break; ok(G.agir(g, k, { t: 'ameliorer', id: o.id, r: o.r }));
    }
  }
}
const COMBATS = Number(process.env.COMBATS) || 2; // combats gagnés dans une région avant de tenter son donjon
function explorer(g) {
  if (g.phase === 'evenement') {
    if (g.ev.res) return ok(G.agir(g, 0, { t: 'suite', id: g.ev.id }));
    const ch = G.choixEvenement(g), l = ch.map((c, i) => i).filter(i => !ch[i].si || ch[i].si(g)); let n = l[Math.floor(Math.random() * l.length)];
    if (g.ev.id === 'couloir') { const pv = g.donjon.pv.reduce((a, b) => a + b, 0) / g.joueurs.reduce((a, p) => a + G.stats(g, p).pv, 0); n = pv < 0.75 ? 0 : 1 + Math.floor(Math.random() * 2); }
    return g.joueurs.forEach((p, k) => p.vote === null && !g.ev.res && ok(G.agir(g, k, { t: 'vote', id: g.ev.id, n })));
  }
  g.joueurs.forEach((_, k) => preparer(g, k));
  const r = [0, 1, 2, 3, 4].find(i => !g.reliques.includes(i)), m = g.monde;
  const s = G.surPlace(g, 0);
  if (s?.t === 'evenement') return ok(G.agir(g, 0, { t: 'evenement' }));
  if (s?.t === 'final') return ok(G.agir(g, 0, { t: 'final' }));
  if (s?.t === 'donjon' && s.libre && g.monde[g.pos].r === r && g.combatsRegion >= COMBATS) { g.combatsRegion = 0; return ok(G.agir(g, 0, { t: 'donjon' })); }
  // Coût de chaque destination : le plus petit l'emporte.
  const cout = (i, n) => {
    const t = m[i];
    if (r === undefined) return i === G.VILLE ? n : null;
    if (['coffre', 'autel'].includes(t.o) && !t.pris.length && n <= 3) return n - 10;
    if (t.o === 'evenement' && n <= 3) return n - 8;
    if (t.o === 'gisement' && !t.pris.length && n <= 1) return n - 5;
    const assez = (g.combatsRegion || 0) >= COMBATS;
    if (t.r === r && (assez ? t.o === 'donjon' : t.o === 'monstre')) return n;
    const [x, y] = [i % G.L, Math.floor(i / G.L)], c = G.REGIONS[r].centre;
    const flou = [i % G.L ? i - 1 : -1, i % G.L < G.L - 1 ? i + 1 : -1, i - G.L, i + G.L].some(q => m[q] && !m[q].vu);
    return !G.hostile(t) && flou ? 20 + n + 1.5 * Math.hypot(x - c[0], y - c[1]) : null;
  };
  const riche = g.joueurs.some(p => Object.values(p.res).reduce((a, b) => a + b, 0) >= 14);
  if (riche && g.pos !== G.VILLE && g.pas === 2) return ok(G.agir(g, 0, { t: 'rappel' }));
  let best = null;
  for (let i = 0; i < m.length; i++) {
    const ch = m[i].vu && i !== g.pos && G.chemin(m, g.pos, i), q = ch && cout(i, ch.length);
    if (typeof q === 'number' && (!best || q < best.q)) best = { q, ch };
  }
  if (!best) return ok(G.agir(g, 0, { t: 'nuit', jour: g.jour }));
  if (!g.pas) return ok(G.agir(g, 0, { t: 'nuit', jour: g.jour }));
  const vers = best.ch[Math.min(g.pas, best.ch.length) - 1];
  if (G.hostile(m[vers])) g.combatsRegion = (g.combatsRegion || 0) + 1;
  ok(G.agir(g, 0, { t: 'aller', de: g.pos, vers }));
}
function ok(e) { if (e) throw new Error(e); }
function verifier(g) {
  if (!g.c) return;
  const pos = g.c.unites.map(u => u.pos);
  if (new Set(pos).size !== pos.length) throw new Error('Deux unités sur la même case');
  if (g.c.unites.some(u => u.pv < 0 || u.pv > u.max || g.c.murs.includes(u.pos))) throw new Error('Unité invalide');
}
const melange = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
function partie(n, equipe, diff = 'normal') {
  const g = G.nouvellePartie(); g.diff = diff; const cl = equipe || melange(Object.keys(G.CLASSES));
  for (let k = 0; k < n; k++) g.joueurs.push(G.nouveauJoueur('x', 'J' + k, cl[k]));
  G.agir(g, 0, { t: 'commencer' });
  let tours = 0, combats = 0, donjons = 0;
  for (let garde = 0; garde < 12000; garde++) {
    if (g.phase === 'gagne' || g.phase === 'perdu') return { g, tours, combats, donjons };
    if (g.phase === 'carte' || g.phase === 'evenement') {
      const dj = g.donjon; explorer(g); if (g.phase === 'combat') combats++; if (!dj && g.donjon) donjons++;
    } else if (g.phase === 'combat') {
      if (g.c.aqui === 'm') G.etapeMonstre(g);
      else { tours++; g.joueurs.forEach((_, k) => tourRobot(g, k)); }
    } else if (g.phase === 'butin') g.joueurs.forEach((p, k) => p.choix && ok(G.agir(g, k, { t: 'choisir', id: p.choix[0] })));
    verifier(g);
  }
  throw new Error('Partie bloquée en phase ' + g.phase + ' ' + JSON.stringify(g.c && { tour: g.c.tour, aqui: g.c.aqui, u: g.c.unites.map(u => [u.id, u.cls, u.pos, u.pv, u.fini]) }) + g.log.slice(-6).join(' | '));
}
const N = Number(process.argv[2]) || 200;
const DIFF = process.env.DIFF || "normal";
for (const n of [1, 2, 3, 4]) {
  let v = 0, t = 0, c = 0, d = 0, r = 0, j = 0, o = 0, dj = 0;
  for (let i = 0; i < N; i++) {
    const x = partie(n, null, DIFF); v += x.g.phase === 'gagne'; t += x.tours; c += x.combats; d += x.g.defaites; r += x.g.reliques.length; j += x.g.jour; dj += x.donjons;
    o += x.g.joueurs.flatMap(p => Object.values(p.equip)).filter(q => q.r === 2).length / n;
  }
  console.log(`${n} joueur(s) : ${Math.round(100 * v / N)} % de victoires, ${(j / N).toFixed(1)} jours, ${(c / N).toFixed(1)} combats, ${(t / c).toFixed(1)} tours par combat, ${(d / N).toFixed(1)} défaites, ${(r / N).toFixed(1)} reliques, ${Math.round(100 * r / dj)} % des donjons réussis, ${(o / N).toFixed(1)} objets épiques par joueur`);
}
// Chaque classe, seule puis avec deux autres tirées au hasard.
if (process.argv[3] !== 'court') for (const cls of Object.keys(G.CLASSES)) {
  let a = 0, b = 0; const M2 = Math.ceil(N / 2);
  for (let i = 0; i < M2; i++) { a += partie(1, [cls]).g.phase === 'gagne'; b += partie(3, [cls, ...melange(Object.keys(G.CLASSES).filter(c => c !== cls))]).g.phase === 'gagne'; }
  console.log(`${G.CLASSES[cls].nom.padEnd(14)} seul : ${Math.round(100 * a / M2)} %   à trois : ${Math.round(100 * b / M2)} %`);
}

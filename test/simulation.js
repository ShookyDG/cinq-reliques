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
        if (q.deg) s = c.unites.filter(w => w.camp === 'm' && G.dist(w.pos, pos) <= (q.zone || 0)).length * (q.deg + u.stats.deg);
        if (q.poison) s += q.poison * 1.5;
        if (q.piege) s = 1.5;
        if (q.gpa) s = 9;
        if (q.soin) s = v ? Math.min(v.max - v.pv, q.soin) * 1.1 : 0;
        if (q.bou) s = q.bou * 0.7;
        if (s > 0) { s /= Math.max(1, q.pa); if (!best || s > best.s) best = { s, idx, pos }; }
      }
    });
    if (best) { ok(G.agir(g, k, { t: 'carte', idx: best.idx, id: u.main[best.idx], pos: best.pos })); continue; }
    const danger = new Set(c.unites.flatMap(m => m.camp === 'm' ? m.intents.flatMap(i => i.cases || []) : []));
    const prox = p => Math.min(...c.unites.filter(m => m.camp === 'm').map(m => G.dist(m.pos, p))) + (danger.has(p) ? 5 : 0);
    const pos = [...G.atteignables(c, u)].sort((a, b) => prox(a) - prox(b))[0];
    if (pos !== undefined && prox(pos) < prox(u.pos)) { ok(G.agir(g, k, { t: 'bouger', pos })); continue; }
    break;
  }
  if (g.phase === 'combat') ok(G.agir(g, k, { t: 'fin' }));
}
function ok(e) { if (e) throw new Error(e); }
function verifier(g) {
  if (!g.c) return;
  const pos = g.c.unites.map(u => u.pos);
  if (new Set(pos).size !== pos.length) throw new Error('Deux unités sur la même case');
  if (g.c.unites.some(u => u.pv < 0 || u.pv > u.max || g.c.murs.includes(u.pos))) throw new Error('Unité invalide');
}
function partie(n) {
  const g = G.nouvellePartie(), cl = ['gardien', 'mage', 'rodeur', 'druide'];
  for (let k = 0; k < n; k++) g.joueurs.push(G.nouveauJoueur('x', 'J' + k, cl[k]));
  G.agir(g, 0, { t: 'commencer' });
  let tours = 0, combats = 0;
  for (let garde = 0; garde < 5000; garde++) {
    if (g.phase === 'gagne' || g.phase === 'perdu') return { g, tours, combats };
    if (g.phase === 'carte') {
      const r = [0, 1, 2, 3, 4].find(i => !g.reliques.includes(i));
      g.joueurs.forEach((p, k) => {
        const o = ['b_arme', 'b_coiffe', 'b_cape', 'b_anneau'].find(id => p.equip[G.OBJETS[id].slot] !== id);
        if (o && g.ress >= G.COUT_OBJET) ok(G.agir(g, k, { t: 'fabriquer', id: o }));
        else { const id = p.deck.find(q => !q.endsWith('+')); ok(id && g.ress > 3 ? G.agir(g, k, { t: 'entrainer', id }) : G.agir(g, k, { t: 'recolter' })); }
      });
      const v = r === undefined ? 'final:0' : g.ouvert[r] ? 'boss:' + r : 'combat:' + r;
      combats++;
      g.joueurs.forEach((_, k) => ok(G.agir(g, k, { t: 'vote', v })));
    } else if (g.phase === 'combat') {
      if (g.c.aqui === 'm') G.etapeMonstre(g);
      else { tours++; g.joueurs.forEach((_, k) => tourRobot(g, k)); }
    } else if (g.phase === 'butin') g.joueurs.forEach((p, k) => p.choix && ok(G.agir(g, k, { t: 'choisir', id: p.choix[0] })));
    verifier(g);
  }
  throw new Error('Partie bloquée en phase ' + g.phase);
}
for (const n of [1, 2, 3, 4]) {
  let v = 0, t = 0, c = 0, d = 0, r = 0; const N = 300;
  for (let i = 0; i < N; i++) { const x = partie(n); v += x.g.phase === 'gagne'; t += x.tours; c += x.combats; d += x.g.defaites; r += x.g.reliques.length; }
  console.log(`${n} joueur(s) : ${Math.round(100 * v / N)} % de victoires, ${(c / N).toFixed(1)} combats, ${(t / c).toFixed(1)} tours par combat, ${(d / N).toFixed(1)} défaites, ${(r / N).toFixed(1)} reliques`);
}

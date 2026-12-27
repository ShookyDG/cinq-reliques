import * as G from './game.js';
export const $ = s => document.querySelector(s);
export const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const codeURL = () => (new URLSearchParams(location.search).get('c') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

// Connexion qui se rétablit toute seule (téléphone verrouillé, wifi perdu…)
export function connecter(code, { ouvert, recu, etat }) {
  let ws, essai = 0, fini = false;
  const aller = () => {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${code}`);
    ws.onopen = () => { essai = 0; etat?.(true); ouvert?.(); };
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'absente') fini = true; recu(m); };
    ws.onclose = () => { if (fini) return; etat?.(false); setTimeout(aller, Math.min(5000, 500 * 2 ** essai++)); };
  };
  aller();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ws.readyState > 1 && !fini) { essai = 0; } });
  return m => ws.readyState === 1 && ws.send(JSON.stringify(m));
}

// Dessine le plateau et anime les changements.
export function creerPlateau(el, clic) {
  el.innerHTML = '<div class="cases"></div>';
  const cases = [], unites = new Map(); let vu = null, combat = '';
  for (let i = 0; i < 64; i++) {
    const d = document.createElement('div'); d.style.left = i % 8 * 12.5 + '%'; d.style.top = (i >> 3) * 12.5 + '%';
    if (clic) d.onclick = () => clic(i);
    el.firstChild.append(d); cases.push(d);
  }
  return (c, { pas = [], vise = [], moi = -1 } = {}) => {
    const cle = c.murs.join() + c.type + c.region;
    if (cle !== combat) { combat = cle; vu = null; unites.forEach(e => e.remove()); unites.clear(); }
    el.style.setProperty('--sol', c.type === 'final' ? '#6d6480' : G.REGIONS[c.region].c);
    const zone = new Set(c.unites.flatMap(u => (u.intents || []).flatMap(i => i.cases || [])));
    cases.forEach((d, i) => {
      const mur = c.murs.includes(i);
      d.className = 'case' + ((i + (i >> 3)) % 2 ? ' b' : '') + (mur ? ' mur' : '') + (zone.has(i) ? ' zone' : '') + (pas.includes(i) ? ' pas' : '') + (vise.includes(i) ? ' vise' : '');
      d.innerHTML = c.pieges.some(p => p.pos === i) ? '<span>🪤</span>' : '';
    });
    for (const [id, e] of unites) if (!c.unites.some(u => u.id === id)) { e.style.opacity = 0; setTimeout(() => e.remove(), 300); unites.delete(id); }
    for (const u of c.unites) {
      let e = unites.get(u.id);
      if (!e) { e = document.createElement('div'); el.append(e); unites.set(u.id, e); }
      e.className = `unite ${u.camp}${u.pv <= 0 ? ' ko' : ''}${u.camp === 'j' && u.j === moi ? ' moi' : ''}`;
      e.style.left = u.pos % 8 * 12.5 + '%'; e.style.top = (u.pos >> 3) * 12.5 + '%';
      const but = (u.intents || []).map(i => i.k === 'zone' ? '💢' : c.unites.find(v => v.id === i.t)?.icone || '').join('');
      e.innerHTML = `<span>${u.icone}</span>${u.el ? `<span class="elt">${G.ELEMENTS[u.el].i}</span>` : ''}${but ? `<b class="but">${but}</b>` : ''}<span class="etat">${etats(u)}</span><b class="pv">${u.pv <= 0 ? 'K.-O.' : u.pv + (u.bou ? '+' + u.bou : '')}</b>`;
    }
    const dernier = c.fx.at(-1)?.id || 0;
    if (vu !== null) c.fx.filter(f => f.id > vu).forEach((f, k) => {
      const e = document.createElement('div'); e.className = 'fx ' + f.k; e.textContent = f.t;
      e.style.left = f.pos % 8 * 12.5 + '%'; e.style.top = (f.pos >> 3) * 12.5 + 2 - 4.5 * c.fx.filter(h => h.id > vu && h.id < f.id && h.pos === f.pos).length + '%'; e.style.animationDelay = k * 60 + 'ms';
      el.append(e); setTimeout(() => e.remove(), 1300 + k * 60);
    });
    vu = dernier;
  };
}
export const etats = u => (u.chef ? '👑' : '') + (u.st.mouille ? '💧' : '') + (u.st.poison ? '☠️' + u.st.poison : '') + (u.st.racine ? '🪢' : '') + (u.bonus?.force ? '⚔️' : '') + (u.bonus?.esq ? '🌫️' : '') + (u.bonus?.res ? '🗿' : '');
export const titreCombat = c => c.type === 'final' ? 'Combat final' : (c.type === 'boss' ? 'Donjon · ' : '') + G.REGIONS[c.region].n;

// ---------- Carte du monde ----------
export function contenu(g, t) {
  const r = G.REGIONS[t.r];
  return { ville: '🏘️', roc: t.r === 5 ? '⛰️' : ['🪨', '🌳', '🌊', '⛰️', '⛰️'][t.r], monstre: r?.m[0], elite: r?.m[1], gisement: r && G.RESSOURCES[r.res].i, coffre: '🧰', autel: '⛩️', donjon: g.ouvert[t.r] ? '🚪' : '🔒' }[t.o] || '';
}
export function decrire(g, i) {
  const t = g.monde[i], r = G.REGIONS[t.r];
  if (!t.vu) return ['Terre inconnue', 'Approchez-vous pour la découvrir.'];
  const n = o => G.niveau(g, t.r, o);
  switch (t.o) {
    case 'ville': return ['La ville', g.reliques.length === 5 ? "L'Ombre sans Nom vous attend ici." : 'La forge fabrique et améliore les objets.'];
    case 'roc': return ['Passage bloqué', 'Impossible de traverser.'];
    case 'monstre': return [`Monstres de niveau ${n()}`, `${G.REGIONS[t.r].n}. Donnent 1 point d'élément.`];
    case 'elite': return [`Groupe d'élite de niveau ${n(1)}`, "Plus dangereux, mais meilleur butin et 2 points d'élément."];
    case 'gisement': return [`Gisement de ${G.RESSOURCES[r.res].n.toLowerCase()}`, 'Chacun peut en récolter 2 par jour.'];
    case 'coffre': return ['Coffre', 'Chacun y trouve un objet ou des ressources.'];
    case 'autel': return [`Autel de ${G.ELEMENTS[t.el].n} ${G.ELEMENTS[t.el].i}`, `Chacun y gagne 1 point de ${G.ELEMENTS[t.el].n}.`];
    case 'donjon': return [`Donjon : ${r.boss[0]}`, g.ouvert[t.r] ? `Niveau ${n()}. ${r.relique} : ${r.bt}.` : 'Fermé. Gagnez un combat dans cette région pour l\'ouvrir.'];
    default: return [r ? r.n : 'Plaine de la ville', 'Rien à signaler.'];
  }
}
// Dessine une fenêtre de la carte (toute la carte par défaut).
export function dessinerMonde(el, g, { x0 = 0, y0 = 0, l = G.L, h = G.H, route = [], choisie = -1, k = -1 } = {}) {
  el.style.gridTemplate = `repeat(${h}, 1fr) / repeat(${l}, 1fr)`;
  const cote = `min(${100 / l}cqw, ${100 / h}cqh)`;
  let html = '';
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + l; x++) {
    const i = y * G.L + x, t = g.monde[i], tag = k >= 0 ? 'button' : 'div';
    const servi = t.pris && (k >= 0 ? t.pris.includes(k) : t.pris.length >= g.joueurs.length);
    const cl = ['tuile', !t.vu && 'brume', t.o, servi && 'fait', route.includes(i) && 'route', i === choisie && 'choisie'].filter(Boolean).join(' ');
    const niv = t.vu && G.hostile(t) ? `<b class="niv" style="font-size:calc(${cote} * .24)">${G.niveau(g, t.r, t.o === 'elite')}</b>` : '';
    html += `<${tag} class="${cl}" data-i="${i}" ${k >= 0 ? `aria-label="${esc(decrire(g, i)[0])}"` : ''} style="${t.vu ? `background:${t.r === 5 ? '#a9c98a' : G.REGIONS[t.r].c}` : ''}"><span style="font-size:calc(${cote} * .56)">${t.vu ? contenu(g, t) : ''}</span>${niv}</${tag}>`;
  }
  const px = g.pos % G.L - x0, py = Math.floor(g.pos / G.L) - y0;
  html += `<div class="pion" style="width:calc(${cote} * .5);height:calc(${cote} * .5);font-size:calc(${cote} * .3);left:calc(${100 / l * (px + .5)}cqw - ${cote} * .46);top:calc(${100 / h * (py + .5)}cqh - ${cote} * .02);pointer-events:none">🧭</div>`;
  el.innerHTML = html;
}
export const points = e => Object.entries(e).map(([k, n]) => `${G.ELEMENTS[k].i}${n}`).join(' ');
export const texteButin = b => b ? [...Object.entries(b.res).map(([k, n]) => `${n} ${G.RESSOURCES[k].i}`), ...b.objets.map(o => `<b style="color:${G.RARETES[o.r].c}">${G.SLOTS[o.slot].i} ${G.nomObjet(o)}</b>`)].join(' · ') || 'rien cette fois' : '';

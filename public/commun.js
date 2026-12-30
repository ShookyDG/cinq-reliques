import * as G from './game.js';
import { ICONES, EMOJIS } from './icones.js';
import { MODELE_DE } from './portraits.js';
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

// ---------- Images et icônes ----------
export const icone = (nom, c) => `<svg class="ico" viewBox="0 0 512 512" aria-hidden="true"${c ? ` style="color:${c}"` : ''}>${ICONES[nom] || ''}</svg>`;
export const image = (nom, cl = 'por') => `<img class="${cl}" src="/img/${nom}.webp" alt="">`;
export const portrait = (ico, cl) => image(MODELE_DE[ico] || 'parieur', cl);
export const portraitClasse = (cls, cl) => portrait(G.CLASSES[cls].icone, cl);
// Remplace partout les émojis connus par les icônes du jeu, pour un rendu identique sur tous les appareils.
const MOTIF = new RegExp(Object.keys(EMOJIS).sort((a, b) => b.length - a.length).map(e => e.replace('\uFE0F', '') + '\\uFE0F?').join('|'), 'gu'), SANS = Object.fromEntries(Object.entries(EMOJIS).map(([k, v]) => [k.replace('\uFE0F', ''), v]));
function iconer(n) {
  if (n.nodeType === 3) { MOTIF.lastIndex = 0; if (!n.parentElement || !MOTIF.test(n.data) || n.parentElement.closest('script,style,textarea')) return; const t = document.createElement('template'); t.innerHTML = esc(n.data).replace(MOTIF, e => { const [k, c] = SANS[e.replace('\uFE0F', '')]; return icone(k, c); }); n.replaceWith(t.content); }
  else if (n.nodeType === 1 && n.namespaceURI !== 'http://www.w3.org/2000/svg') [...n.childNodes].forEach(iconer);
}
new MutationObserver(l => l.forEach(m => { m.addedNodes.forEach(iconer); if (m.type === 'characterData') iconer(m.target); })).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
if (document.body) iconer(document.body);

export const COULEUR = { feu: '#ff8a3a', terre: '#d9a468', eau: '#5ac8ff', air: '#b8ffe0' };
const SOLS = ['#b9b94f', '#5f9a4a', '#5f9a8a', '#deb06a', '#8a574b', '#5f5484'];

// Dessine le plateau du téléphone et anime les changements.
export function creerPlateau(el, clic) {
  el.innerHTML = '<div class="cases"></div>';
  const cases = [], unites = new Map(); let vu = null, combat = '';
  const place = (e, i) => { e.style.left = i % 8 * 12.5 + '%'; e.style.top = (i >> 3) * 12.5 + '%'; };
  const passager = (cl, i, ms, c) => { const e = document.createElement('div'); e.className = cl; place(e, i); if (c) e.style.setProperty('--c', c); el.append(e); setTimeout(() => e.remove(), ms); return e; };
  const anime = (id, cl) => { const e = unites.get(id); if (!e) return null; e.classList.remove(cl); void e.offsetWidth; e.classList.add(cl); setTimeout(() => e.classList.remove(cl), 340); return e; };
  for (let i = 0; i < 64; i++) { const d = document.createElement('div'); place(d, i); if (clic) d.onclick = () => clic(i); el.firstChild.append(d); cases.push(d); }
  const effet = (c, f, rang) => {
    const C = COULEUR[f.el] || '#c08aff';
    if (f.k === 'sort' || f.k === 'attaque') {
      const dx = f.pos % 8 - f.de % 8, dy = (f.pos >> 3) - (f.de >> 3), loin = Math.abs(dx) + Math.abs(dy) > 1; const e = anime(f.u, 'frappe'); if (e) { e.style.setProperty('--dx', (loin ? Math.sign(dx) * 12 : dx * 45) + '%'); e.style.setProperty('--dy', (loin ? Math.sign(dy) * 12 : dy * 45) + '%'); }
      if (loin) { const b = passager('bolide', f.de, 260, C); b.animate([{ left: f.de % 8 * 12.5 + '%', top: (f.de >> 3) * 12.5 + '%' }, { left: f.pos % 8 * 12.5 + '%', top: (f.pos >> 3) * 12.5 + '%' }], { duration: 240, fill: 'forwards' }); }
      setTimeout(() => passager('onde', f.pos, 500, C).style.setProperty('--r', f.z ? 1.7 + f.z * 1.9 : 1.6), loin ? 220 : 90);
    } else if (f.k === 'boum') { passager('onde', f.pos, 600, '#ffb03a').style.setProperty('--r', 3.6); el.classList.remove('secoue'); void el.offsetWidth; el.classList.add('secoue'); }
    else if (['invoc', 'bond', 'piege'].includes(f.k)) passager('onde', f.pos, 500, f.k === 'invoc' ? '#8fff7a' : f.k === 'bond' ? '#c08aff' : '#ffcf7a');
    else if (f.k === 'phase') { passager('onde', f.pos, 700, '#ff5a4a').style.setProperty('--r', 9); el.classList.remove('secoue'); void el.offsetWidth; el.classList.add('secoue'); return; }
    else if (f.k === 'arc') passager('onde', f.pos, 400, '#c8f0ff');
    if (!f.t || f.t === '💢') return;
    const e = passager('fx ' + f.k, f.pos, 1250); e.textContent = f.t; e.style.top = (f.pos >> 3) * 12.5 + 2 - 5 * rang + '%';
    if (f.k === 'deg') { const u = c.unites.find(x => x.pos === f.pos); if (u) anime(u.id, 'touche'); }
  };
  return (c, { pas = [], vise = [], moi = -1 } = {}) => {
    const cle = c.uid; el.classList.toggle('donjon', c.donjon !== null);
    if (cle !== combat) { combat = cle; vu = null; unites.forEach(e => e.remove()); unites.clear(); }
    el.style.setProperty('--sol', SOLS[c.type === 'final' ? 5 : c.region]);
    const zone = new Set(c.unites.flatMap(u => (u.intents || []).flatMap(i => i.cases || [])));
    cases.forEach((d, i) => {
      const b = c.bombes.find(q => q.pos === i), piege = !b && c.pieges.some(p => p.pos === i);
      const cl = 'case' + ((i + (i >> 3)) % 2 ? ' b' : '') + (c.murs.includes(i) ? ' mur' : '') + (c.sol[i] ? ' sol s-' + c.sol[i].t : '') + (zone.has(i) ? ' zone' : '') + (pas.includes(i) ? ' pas' : '') + (vise.includes(i) ? ' vise' : '') + (b ? ' bombe' : piege ? ' piegee' : ''); if (d.className !== cl) d.className = cl;
      const h = b ? `<b>${b.deg}</b>` : ''; if (d.dataset.h !== h) { d.dataset.h = h; d.innerHTML = h; }
    });
    for (const [id, e] of unites) if (!c.unites.some(u => u.id === id)) { e.style.opacity = 0; passager('onde', e.pos, 500, '#e0c8ff'); setTimeout(() => e.remove(), 300); unites.delete(id); }
    for (const u of c.unites) {
      let e = unites.get(u.id);
      if (!e) { e = document.createElement('div'); e.innerHTML = portrait(u.icone, 'corps') + '<div class="plus"></div>'; el.append(e); unites.set(u.id, e); }
      const garde = ['touche', 'frappe'].filter(k => e.classList.contains(k)).join(' ');
      e.className = `unite ${u.camp}${u.inv ? ' inv' : ''}${u.boss ? ' boss' : ''}${u.pos < 8 ? ' haut' : ''}${u.bonus?.invisible ? ' cache' : ''}${u.pv <= 0 ? ' ko' : ''}${u.camp === 'j' && u.j === moi ? ' moi' : ''} ${garde}`;
      place(e, u.pos); e.pos = u.pos; e.style.zIndex = 10 + (u.pos >> 3);
      const but = (u.intents || []).map(i => (INTENT[i.k] || '') + (i.t ? portrait(c.unites.find(v => v.id === i.t)?.icone) : '')).join('');
      const h = `${u.camp === 'n' ? '' : u.el ? `<span class="elt">${G.ELEMENTS[u.el]?.i || ''}</span>` : ''}${but ? `<b class="but">${but}</b>` : ''}<span class="etat">${etats(u)}</span>${u.camp === 'n' ? '' : `<b class="pv"><i style="width:${100 * u.pv / u.max}%"></i><span>${u.pv <= 0 ? 'K.-O.' : u.pv}${u.bou ? `<em>+${u.bou}</em>` : ''}</span></b>`}`;
      if (e.h !== h) { e.h = h; e.lastChild.innerHTML = h; }
    }
    const dernier = c.fx.at(-1)?.id || 0, rang = {};
    if (vu !== null) { let t = 0; for (const f of c.fx.filter(q => q.id > vu)) { if (f.k === 'sort' || f.k === 'attaque' || f.k === 'boum') t += t ? 200 : 0; const n = f.t && f.t !== '💢' ? (rang[f.pos] = (rang[f.pos] ?? -1) + 1) : 0, d = t + (f.k === 'sort' || f.k === 'attaque' ? 0 : 220); setTimeout(() => effet(c, f, n), d); } }
    vu = dernier;
  };
}
export const etats = u => (u.chef ? '👑' : '') + (u.st.mouille ? '💧' : '') + (u.st.poison ? '☠️' + u.st.poison : '') + (u.st.racine ? '🪢' : '') + (u.st.ralenti ? '🐌' + u.st.ralenti : '') + (u.st.retard ? '⏰' + u.st.retard.deg : '') + (u.st.marque ? '🎯' : '') + (u.masque ? G.MASQUES[u.masque].i : '') + (u.bonus?.garde ? '🫀' : '') + (u.bonus?.epines ? '🦔' : '') + (u.bonus?.crit ? '🍀' : '') + (u.bonus?.force ? '⚔️' : '') + (u.bonus?.esq ? '🌫️' : '') + (u.bonus?.res ? '🗿' : '');
export const titreCombat = c => c.type === 'final' ? 'Combat final' : c.type === 'boss' ? 'Donjon · le boss' : c.salle ? `Donjon · salle ${c.donjon} sur 3` : G.REGIONS[c.region].n;
const INTENT = { zone: '💢', soin: '💚', garde: '🛡️', totem: '🛡️', boum: '💣' };
export const intention = (c, i) => `<i class="vis ${i.k === 'zone' || i.k === 'boum' ? 'z' : ['soin', 'garde', 'totem'].includes(i.k) ? 'aide' : ''}">${INTENT[i.k] || ''}${i.t ? portrait(c.unites.find(v => v.id === i.t)?.icone) : ''}${i.deg}</i>`;
export const infoRencontre = g => g.ev.id === 'couloir' ? G.COULOIR : G.EVENEMENTS[g.ev.id];
export const texteRencontre = g => { const d = infoRencontre(g); return d.enigme ? d.enigme[g.ev.q][0] : d.t; };

// ---------- Carte du monde ----------
export function contenu(g, t) {
  const r = G.REGIONS[t.r], nom = { ville: 'ville', roc: t.r === 1 || t.r === 5 ? 'rocher' : 'montagne', monstre: MODELE_DE[r?.m[t.m || 0][0]], elite: MODELE_DE[r?.m[t.m || 0][0]], evenement: 'evenement', gisement: r && 'gis_' + r.res, coffre: 'coffre', autel: 'autel', donjon: 'donjon' }[t.o];
  return nom ? image(nom, '') + (t.o === 'donjon' && !g.ouvert[t.r] ? '<span class="verrou">🔒</span>' : t.o === 'autel' ? `<span class="verrou">${G.ELEMENTS[t.el].i}</span>` : '') : '';
}
export function decrire(g, i) {
  const t = g.monde[i], r = G.REGIONS[t.r];
  if (!t.vu) return ['Terre inconnue', 'Approchez-vous pour la découvrir.'];
  const n = o => G.niveau(g, t.r, o);
  switch (t.o) {
    case 'ville': return ['La ville', g.reliques.length === 5 ? "L'Ombre sans Nom vous attend ici." : 'La forge fabrique et améliore les objets.'];
    case 'roc': return ['Passage bloqué', 'Impossible de traverser.'];
    case 'evenement': return ['Quelque chose vous attend', 'Approchez-vous pour découvrir cette rencontre. Le groupe votera.'];
    case 'monstre': return [`${r.m[t.m || 0][1]} et sa bande · niveau ${n()}`, `${G.ROLES[r.m[t.m || 0][2]].t}. Donnent 1 point d'élément.`];
    case 'elite': return [`Groupe d'élite de niveau ${n(1)}`, "Plus dangereux, mais meilleur butin et 2 points d'élément."];
    case 'gisement': return [`Gisement de ${G.RESSOURCES[r.res].n.toLowerCase()}`, 'Chacun peut en récolter 2 par jour.'];
    case 'coffre': return ['Coffre', 'Chacun y trouve un objet ou des ressources.'];
    case 'autel': return [`Autel : ${G.ELEMENTS[t.el].n} ${G.ELEMENTS[t.el].i}`, `Chacun y gagne 1 point en ${G.ELEMENTS[t.el].n}.`];
    case 'donjon': return [`Donjon : ${r.boss[0]}`, g.ouvert[t.r] ? `3 salles puis le boss, niveau ${n() + 1}. Vos blessures restent d'une salle à l'autre. ${r.relique} : ${r.bt}.` : 'Fermé. Gagnez un combat dans cette région pour l\'ouvrir.'];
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
    html += `<${tag} class="${cl}" data-i="${i}" ${k >= 0 ? `aria-label="${esc(decrire(g, i)[0])}"` : ''} style="${t.vu ? `background:${t.r === 5 ? '#a9c98a' : G.REGIONS[t.r].c}` : ''}">${t.vu ? contenu(g, t).replace('class="verrou"', `class="verrou" style="font-size:calc(${cote} * .26)"`) : ''}${niv}</${tag}>`;
  }
  const px = g.pos % G.L - x0, py = Math.floor(g.pos / G.L) - y0;
  html += `<div class="pion" style="width:calc(${cote} * .8);height:calc(${cote} * .8);left:calc(${100 / l * (px + .5)}cqw - ${cote} * .4);top:calc(${100 / h * (py + .5)}cqh - ${cote} * .42)">${portraitClasse(g.joueurs[Math.max(0, k)]?.cls || 'gardien', '')}</div>`;
  el.innerHTML = html;
}
export const points = e => Object.entries(e).map(([k, n]) => `${G.ELEMENTS[k].i}${n}`).join(' ');
export const texteButin = b => b ? [...Object.entries(b.res).map(([k, n]) => `${n} ${G.RESSOURCES[k].i}`), ...b.objets.map(o => `<b style="color:${G.RARETES[o.r].c}">${G.SLOTS[o.slot].i} ${G.nomObjet(o)}</b>`)].join(' · ') || 'rien cette fois' : '';

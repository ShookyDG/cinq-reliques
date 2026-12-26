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
      e.innerHTML = `<span>${u.icone}</span>${but ? `<b class="but">${but}</b>` : ''}<span class="etat">${etats(u)}</span><b class="pv">${u.pv <= 0 ? 'K.-O.' : u.pv + (u.bou ? '+' + u.bou : '')}</b>`;
    }
    const dernier = c.fx.at(-1)?.id || 0;
    if (vu !== null) c.fx.filter(f => f.id > vu).forEach((f, k) => {
      const e = document.createElement('div'); e.className = 'fx ' + f.k; e.textContent = f.t;
      e.style.left = f.pos % 8 * 12.5 + '%'; e.style.top = (f.pos >> 3) * 12.5 + 2 + '%'; e.style.animationDelay = k * 60 + 'ms';
      el.append(e); setTimeout(() => e.remove(), 1300 + k * 60);
    });
    vu = dernier;
  };
}
export const etats = u => (u.chef ? '👑' : '') + (u.st.mouille ? '💧' : '') + (u.st.poison ? '☠️' + u.st.poison : '') + (u.st.racine ? '🪢' : '');
export const titreCombat = c => c.type === 'final' ? 'Combat final' : (c.type === 'boss' ? 'Donjon · ' : '') + G.REGIONS[c.region].n;
export function nomLieu(v) {
  const [t, k] = v.split(':');
  return t === 'final' ? "Affronter l'Ombre sans Nom" : t === 'boss' ? `Donjon : ${G.REGIONS[k].boss[0]}` : `Explorer : ${G.REGIONS[k].n}`;
}

import { DurableObject } from 'cloudflare:workers';
import { nouvellePartie, nouveauJoueur, agir, etapeMonstre, vue, CLASSES, VERSION } from '../public/game.js';

const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const PAUSE = 900;                 // ms entre deux actions de monstre
const OUBLI = 24 * 3600 * 1000;    // une partie inactive est effacée après 24 h

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/partie' && req.method === 'POST') {
      for (let essai = 0; essai < 10; essai++) {
        const code = [...crypto.getRandomValues(new Uint8Array(4))].map(n => LETTRES[n % LETTRES.length]).join('');
        if (await env.SALLE.get(env.SALLE.idFromName(code)).creer()) return Response.json({ code });
      }
      return new Response('Réessaie dans un instant', { status: 503 });
    }
    const m = url.pathname.match(/^\/ws\/([A-Z]{4})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket attendu', { status: 426 });
      return env.SALLE.get(env.SALLE.idFromName(m[1])).fetch(req);
    }
    return new Response('Page introuvable', { status: 404 });
  },
};

// Une « Salle » = une partie. Elle garde l'état et relie tous les écrans.
export class Salle extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => { 
      const g = await ctx.storage.get('g');
      if (g?.v === VERSION) this.g = g; // une partie d'une ancienne version n'est pas reprise
    });
  }
  async creer() {
    if (this.g) return false;
    this.g = nouvellePartie();
    await this.sauver();
    return true;
  }
  async sauver() {
    await this.ctx.storage.put('g', this.g);
    const monstres = this.g.phase === 'combat' && this.g.c.aqui === 'm';
    await this.ctx.storage.setAlarm(Date.now() + (monstres ? PAUSE : OUBLI));
  }
  diffuser() {
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      try { ws.send(JSON.stringify({ t: 'etat', g: vue(this.g, a.k ?? -1) })); } catch { /* écran parti */ }
    }
  }
  async fetch() {
    const { 0: client, 1: serveur } = new WebSocketPair();
    this.ctx.acceptWebSocket(serveur);
    serveur.serializeAttachment({ k: -1 });
    if (!this.g) { serveur.send(JSON.stringify({ t: 'absente' })); serveur.close(1000, 'absente'); }
    else serveur.send(JSON.stringify({ t: 'etat', g: vue(this.g, -1) }));
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, brut) {
    if (!this.g || typeof brut !== 'string' || brut.length > 1000) return;
    let m; try { m = JSON.parse(brut); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const erreur = t => ws.send(JSON.stringify({ t: 'erreur', m: t }));

    if (m.t === 'rejoindre') {
      const jeton = String(m.jeton || '');
      if (jeton.length < 16 || jeton.length > 64) return erreur('Identifiant invalide');
      let k = this.g.joueurs.findIndex(p => p.jeton === jeton);
      if (k < 0) {
        if (!m.nom) return ws.send(JSON.stringify({ t: 'inconnu' }));
        if (this.g.phase !== 'salon') return erreur('La partie a déjà commencé');
        if (this.g.joueurs.length >= 4) return erreur('La partie est complète (4 joueurs)');
        if (!Object.hasOwn(CLASSES, m.cls)) return erreur('Classe inconnue');
        k = this.g.joueurs.push(nouveauJoueur(jeton, String(m.nom).trim().slice(0, 12) || 'Joueur', m.cls)) - 1;
      }
      this.g.joueurs[k].on = true;
      ws.serializeAttachment({ k });
    } else {
      const { k } = ws.deserializeAttachment() || {};
      if (!(k >= 0)) return;
      const e = agir(this.g, k, m);
      if (e) return erreur(e);
    }
    await this.sauver();
    this.diffuser();
  }
  async webSocketClose(ws) { await this.depart(ws); }
  async webSocketError(ws) { await this.depart(ws); }
  async depart(ws) {
    const { k } = ws.deserializeAttachment() || {};
    if (!this.g || !(k >= 0)) return;
    const reste = this.ctx.getWebSockets().some(w => w !== ws && w.readyState === 1 && w.deserializeAttachment()?.k === k);
    if (reste) return;
    this.g.joueurs[k].on = false;
    await this.sauver();
    this.diffuser();
  }
  async alarm() {
    if (!this.g) return;
    if (this.g.phase === 'combat' && this.g.c.aqui === 'm') {
      etapeMonstre(this.g);
      await this.sauver();
      this.diffuser();
    } else if (!this.ctx.getWebSockets().length) {
      await this.ctx.storage.deleteAll();
      this.g = undefined;
    } else await this.sauver();
  }
}

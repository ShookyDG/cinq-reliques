// Les rencontres de la carte et les couloirs des donjons. Le groupe vote, la majorité l'emporte.
// si(g) : la proposition est-elle possible ? f(o) : ce qui se passe, renvoie le texte affiché.
// o contient les outils fournis par game.js : g, chacun, objet, res, payer, points, choisir, hasard…
const riche = n => g => g.joueurs.every(p => Object.values(p.res).reduce((a, b) => a + b, 0) >= n);
const essence = g => g.joueurs.some(p => p.res.essence > 0);

export const EVENEMENTS = {
  marchand: { n: 'Le marchand ambulant', m: 'marchand', t: '« Des merveilles, mes amis ! Enfin, surtout des affaires. »', choix: [
    { n: 'Acheter un objet rare', d: 'Chacun paie 5 ressources', si: riche(5), f: o => { o.chacun(p => { o.payer(p, 5); o.objet(p, 1); }); return 'Chacun repart avec un objet rare.'; } },
    { n: 'Acheter un sac surprise', d: 'Chacun paie 3 ressources', si: riche(3), f: o => { o.chacun(p => { o.payer(p, 3); o.objet(p, o.tirage([0.55, 0.35, 0.1])); }); return 'Chacun ouvre son sac…'; } },
    { n: 'Passer son chemin', d: 'Rien ne se passe', f: () => 'Le marchand remballe en soupirant.' }] },
  blesse: { n: 'Un voyageur blessé', m: 'voyageur', t: 'Un homme est assis contre un arbre. « Des monstres… ils ont pris mes affaires. »', choix: [
    { n: 'Le soigner', d: 'Chacun donne 2 ressources', si: riche(2), f: o => { o.chacun(p => o.payer(p, 2)); o.points(1); o.g.pas += 3; return "Reconnaissant, il vous apprend un raccourci : +3 pas et 1 point d'élément chacun."; } },
    { n: 'Poursuivre les voleurs', d: 'Combat, avec un butin doublé', f: o => { o.combat({ double: true }); return 'Vous rattrapez les voleurs !'; } },
    { n: "L'ignorer", d: 'Rien ne se passe', f: () => 'Vous détournez le regard.' }] },
  fontaine: { n: 'La fontaine étrange', m: 'fontaine', t: "L'eau brille d'une lueur violette. Elle sent un peu la framboise.", choix: [
    { n: 'Boire', d: "60 % : 1 point d'élément · 40 % : malédiction", f: o => { if (o.hasard(0.6)) { o.points(1); return "Une chaleur vous envahit : 1 point d'élément chacun."; } o.g.effet.pv = 0.75; return 'Votre ventre gargouille. Prochain combat avec 25 % de PV en moins.'; } },
    { n: 'Y jeter une essence', d: 'Coûte 1 ✨ au groupe', si: essence, f: o => { o.payerEssence(); o.g.effet.bou = 8; o.g.effet.pa = 1; return 'La fontaine vous bénit : 8 de bouclier et +1 PA au premier tour du prochain combat.'; } },
    { n: 'Repartir', d: 'Rien ne se passe', f: () => 'La prudence avant tout.' }] },
  des: { n: 'Le renard aux dés', m: 'renard', t: '« Un petit pari ? Je ne triche presque jamais. »', choix: [
    { n: 'Parier gros', d: 'Chacun mise 4 ressources : une chance sur deux de tripler', si: riche(4), f: o => { if (o.hasard(0.5)) { o.chacun(p => o.res(p, 8)); return 'Double six ! Chacun gagne 8 ressources.'; } o.chacun(p => o.payer(p, 4)); return 'Un et deux. Le renard ramasse vos mises en riant.'; } },
    { n: 'Parier petit', d: 'Chacun mise 1 ressource : deux chances sur trois', si: riche(1), f: o => { if (o.hasard(0.66)) { o.chacun(p => o.res(p, 2)); return 'Gagné ! Chacun gagne 2 ressources.'; } o.chacun(p => o.payer(p, 1)); return 'Perdu. Le renard fait une petite révérence.'; } },
    { n: 'Refuser', d: 'Rien ne se passe', f: () => 'Le renard hausse les épaules.' }] },
  camp: { n: 'Un campement abandonné', m: 'tente', t: 'Le feu fume encore. Les sacs sont restés ouverts.', choix: [
    { n: 'Fouiller', d: '65 % : butin · 35 % : embuscade', f: o => { if (o.hasard(0.65)) { o.chacun(p => { o.res(p, 3); if (o.hasard(0.4)) o.objet(p, o.tirage([0.6, 0.35, 0.05])); }); return 'Bonne pioche ! Chacun trouve de quoi remplir son sac.'; } o.combat(); return "C'était un piège !"; } },
    { n: 'Se reposer près du feu', d: "+4 pas aujourd'hui", f: o => { o.g.pas += 4; return 'Une courte sieste et vous repartez en pleine forme : +4 pas.'; } }] },
  sage: { n: 'La vieille cartographe', m: 'sage', t: '« Je connais chaque caillou de ce pays. Que cherchez-vous ? »', choix: [
    { n: 'Les donjons', d: 'Révèle leur emplacement', f: o => { o.reveler(t => t.o === 'donjon'); return 'Elle marque les donjons sur votre carte.'; } },
    { n: 'Les trésors', d: 'Révèle les coffres et les autels', f: o => { o.reveler(t => t.o === 'coffre' || t.o === 'autel'); return 'Elle marque les coffres et les autels sur votre carte.'; } },
    { n: 'Le repos', d: 'La menace baisse de 1', f: o => { o.g.menacePlus--; return "Son thé éloigne l'Ombre : la menace baisse de 1."; } }] },
  forgeron: { n: 'Le forgeron errant', m: 'forgeron', t: '« Montrez-moi vos armes. Oh. Oh non. Donnez-moi ça. »', choix: [
    { n: 'Faire améliorer', d: 'Coûte 1 ✨ au groupe : un objet porté par joueur gagne une rareté', si: essence, f: o => { o.payerEssence(); let n = 0; o.chacun(p => { const l = Object.values(p.equip).filter(q => q.r < 2); if (l.length) { o.choisir(l).r++; n++; } else o.objet(p, 0); }); return n ? 'Quelques coups de marteau et votre équipement brille comme jamais.' : "Vous n'aviez rien à améliorer : il vous offre un objet."; } },
    { n: 'Lui demander un objet', d: 'Un objet commun chacun', f: o => { o.chacun(p => o.objet(p, 0)); return 'Il vous donne quelques pièces de son stock.'; } }] },
  sang: { n: "L'autel de sang", m: 'autelsang', t: "Une voix murmure : « Un peu de vie contre beaucoup de force. »", choix: [
    { n: 'Accepter', d: "Chacun perd 3 PV maximum et gagne 2 points d'élément", f: o => { o.chacun(p => { p.pvPlus -= 3; }); o.points(2); return "Vous vous sentez plus faibles, et bien plus dangereux : 2 points d'élément chacun."; } },
    { n: "Briser l'autel", d: 'Combat contre un groupe d\'élite', f: o => { o.combat({ elite: true }); return "L'autel hurle et ses gardiens surgissent !"; } },
    { n: 'Partir vite', d: 'Rien ne se passe', f: () => 'La voix se tait.' }] },
  esprit: { n: "L'esprit du lieu", m: 'esprit', t: 'Une petite lumière tourne autour de vous et semble attendre un vœu.', choix: [
    { n: 'La force', d: 'Prochain combat : +2 dégâts pour tous', f: o => { o.g.effet.deg = 2; return 'La lumière entre dans vos armes : +2 dégâts au prochain combat.'; } },
    { n: 'La vie', d: 'Chacun gagne 2 PV maximum', f: o => { o.chacun(p => { p.pvPlus += 2; }); return 'La lumière entre dans vos cœurs : +2 PV maximum.'; } },
    { n: 'La route', d: '+5 pas', f: o => { o.g.pas += 5; return 'La lumière ouvre le chemin : +5 pas.'; } }] },
  coffre: { n: 'Le coffre qui respire', m: 'mimique', t: 'Il est magnifique. Il a aussi des dents.', choix: [
    { n: "L'ouvrir", d: '45 % : objet rare ou épique · 55 % : il se défend', f: o => { if (o.hasard(0.45)) { o.chacun(p => o.objet(p, o.tirage([0, 0.7, 0.3]))); return "Il bâille, s'ouvre… et ne mord personne !"; } o.combat({ elite: true, double: true }); return 'Il mord ! Et il a des amis.'; } },
    { n: 'Le nourrir', d: 'Chacun donne 3 ressources', si: riche(3), f: o => { o.chacun(p => { o.payer(p, 3); if (o.hasard(0.7)) o.objet(p, 1); }); return 'Repu, il recrache quelques trésors.'; } },
    { n: "S'éloigner", d: 'Rien ne se passe', f: () => 'Il fait semblant de dormir.' }] },
  tempete: { n: 'La tempête', m: 'nuage', t: 'Le ciel devient noir en quelques minutes.', choix: [
    { n: 'La traverser', d: "50 % : +1 point d'élément · 50 % : perdre 4 pas", f: o => { if (o.hasard(0.5)) { o.points(1); return "La foudre tombe tout près et vous transmet son énergie : 1 point d'élément chacun."; } o.g.pas = Math.max(0, o.g.pas - 4); return 'Trempés et perdus, vous perdez 4 pas.'; } },
    { n: "S'abriter", d: 'Perdre 2 pas, trouver des ressources', f: o => { o.g.pas = Math.max(0, o.g.pas - 2); o.chacun(p => o.res(p, 2)); return 'La grotte contient de quoi occuper vos mains : 2 ressources chacun.'; } }] },
  enigme: { n: 'La statue qui parle', m: 'statue', t: '', enigme: [
    ["« Plus j'ai de gardiens, moins je suis gardé. Que suis-je ? »", 'Un secret', 'Un château', 'Un troupeau'],
    ["« J'ai des villes sans maisons et des forêts sans arbres. Que suis-je ? »", 'Une carte', 'Un rêve', 'Un désert'],
    ["« Plus on m'enlève, plus je grandis. Que suis-je ? »", 'Un trou', 'Une dette', 'Une ombre'],
    ["« Je parle sans bouche et j'entends sans oreilles. Que suis-je ? »", "L'écho", 'Le vent', 'Un livre'],
    ["« On me jette quand on a besoin de moi et on me reprend quand on n'en a plus besoin. »", 'Une ancre', 'Un filet', 'Une pierre'],
    ['« Je monte et je descends sans jamais bouger. Que suis-je ? »', 'Un escalier', 'Le soleil', 'La marée'],
    ["« Je suis à toi, mais les autres s'en servent plus que toi. »", 'Ton nom', 'Ton ombre', 'Ton argent'],
    ["« Le matin j'ai quatre jambes, à midi deux, le soir trois. »", "L'être humain", 'Un tabouret', 'Un cheval']],
    bon: o => { o.points(1); o.chacun(p => o.res(p, 2)); return "« Exact. » La statue sourit : 1 point d'élément et 2 ressources chacun."; }, faux: o => { o.g.effet.pv = 0.85; return '« Faux. » Un sort vous frappe : 15 % de PV en moins au prochain combat.'; } },
};

// Entre deux salles d'un donjon
export const COULOIR = { n: 'Une salle calme', m: 'donjon', t: 'Les torches crépitent. Derrière la prochaine porte, quelque chose bouge.', choix: [
  { n: 'Panser ses blessures', d: 'Tout le groupe récupère 45 % de ses PV', f: o => { o.soigner(0.45); return 'Vous reprenez votre souffle.'; } },
  { n: 'Fouiller la salle', d: 'Un objet ou des ressources pour chacun', f: o => { o.chacun(p => { o.res(p, 2); if (o.hasard(0.5)) o.objet(p, o.tirage([0.35, 0.5, 0.15])); }); return 'Vous trouvez de quoi vous équiper.'; } },
  { n: 'Étudier les fresques', d: "+1 dégât jusqu'à la fin du donjon", f: o => { o.g.donjon.deg++; return 'Elles montrent les points faibles du maître des lieux.'; } }] };

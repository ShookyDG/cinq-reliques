# Les Cinq Reliques

Jeu coopératif pour 1 à 4 joueurs : l'aventure s'affiche sur un grand écran, chacun joue depuis son téléphone.

## Mettre en ligne

1. **GitHub** : crée un dépôt nommé `cinq-reliques`, puis « Add file > Upload files » et dépose le contenu de ce dossier (les dossiers `public`, `src` et `test` compris, sans `node_modules`).
2. **Cloudflare** : dans le tableau de bord, ouvre « Workers & Pages », crée une application et importe le dépôt GitHub.
3. Garde le nom `cinq-reliques` (il doit être identique à `name` dans `wrangler.jsonc`), laisse la commande de build vide, vérifie que la commande de déploiement est `npx wrangler deploy`, puis valide.
4. Cloudflare te donne une adresse en `workers.dev`. Ouvre-la sur la télé ou l'ordinateur et clique sur « Créer une partie ».

Ensuite, chaque modification envoyée sur GitHub remet le jeu en ligne automatiquement.

## Tester sur son ordinateur

Il faut Node.js 22 ou plus récent.

    npm install
    npm run dev

Ouvre http://localhost:8787. Pour que les téléphones du même wifi puissent rejoindre, ouvre plutôt le grand écran avec l'adresse IP de l'ordinateur (par exemple http://192.168.1.20:8787).

`npm test` vérifie chaque carte et chaque mécanique, puis fait jouer des parties à des robots (quelques minutes) et affiche le taux de victoire.

## Où modifier quoi

| Fichier | Contenu |
| --- | --- |
| `public/donnees.js` | Les données : classes, cartes, éléments, objets, monstres, terrains, boss et leurs phases, butin et difficulté (`REGLAGES`, `DIFFICULTES`) |
| `public/evenements.js` | Les rencontres de la carte et les choix dans les donjons |
| `public/monde.js` | La carte du monde et le brouillard |
| `public/game.js` | Les règles et le déroulement des combats |
| `public/ecran.html`, `public/jouer.html` | Le grand écran et le téléphone |
| `public/scene.js` | La 3D du grand écran : décors, sorts, particules, caméra |
| `public/modeles.js` | Les personnages, monstres et objets en 3D |
| `public/son.js` | Les bruitages et les musiques, synthétisés en direct |
| `public/style.css` | Couleurs, polices et plateau du téléphone |
| `src/index.js` | Le serveur : salles, connexions, sauvegarde |

Pour ajouter une carte, copie une ligne de `CARTES` dans `public/donnees.js` et change ses valeurs. Lance ensuite `npm test` pour voir l'effet sur la difficulté.

## Graphismes et sons

Tout est fabriqué par le code : aucune image ni musique à acheter. Après un changement dans `public/modeles.js`, relance `python3 outils/portraits.py` pour refaire les portraits des téléphones. Le grand écran baisse sa qualité tout seul s'il est trop lent ; ajoute `&q=0`, `&q=1` ou `&q=2` à son adresse pour la choisir. Sans 3D disponible, il affiche une vue à plat.

Crédits : icônes de [game-icons.net](https://game-icons.net) par Lorc, Delapouite et contributeurs (CC BY 3.0, à créditer si tu publies le jeu) ; moteur 3D [three.js](https://threejs.org) (MIT) ; polices Grandstander et Alegreya Sans (SIL Open Font License).

Le QR code est généré par `qrcode-generator` de Kazuhiko Arase (licence MIT, incluse dans `public/qrcode.mjs`).

Si tu changes la structure d'une partie sauvegardée, augmente `VERSION` dans `public/game.js` : les parties en cours sont alors abandonnées proprement.

Pour ajouter une classe, copie une ligne de `CLASSES` dans `public/donnees.js` et donne-lui 10 cartes. Elle peut réutiliser tous les effets existants. Une mécanique vraiment nouvelle se code dans `bonusClasse`, `jouerCarte` ou `nouveauTour` de `public/game.js`.

Pour ajouter une rencontre, copie un bloc de `public/evenements.js`. Pour ajouter un monstre, ajoute-le à la liste `m` de sa région dans `public/donnees.js` avec un rôle de `ROLES`, puis son modèle 3D dans `public/modeles.js` et son émoji dans `public/portraits.js`.

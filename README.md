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

`npm test` fait jouer 800 parties à des robots et affiche le taux de victoire.

## Où modifier quoi

| Fichier | Contenu |
| --- | --- |
| `public/donnees.js` | Les données : classes, cartes, éléments, objets, régions, butin et difficulté (`REGLAGES`) |
| `public/monde.js` | La carte du monde et le brouillard |
| `public/game.js` | Les règles et le déroulement des combats |
| `public/ecran.html` | Le grand écran |
| `public/jouer.html` | L'écran du téléphone |
| `public/style.css` | Couleurs et plateau |
| `src/index.js` | Le serveur : salles, connexions, sauvegarde |

Pour ajouter une carte, copie une ligne de `CARTES` dans `public/donnees.js` et change ses valeurs. Lance ensuite `npm test` pour voir l'effet sur la difficulté.

Le QR code est généré par `qrcode-generator` de Kazuhiko Arase (licence MIT, incluse dans `public/qrcode.mjs`).

Si tu changes la structure d'une partie sauvegardée, augmente `VERSION` dans `public/game.js` : les parties en cours sont alors abandonnées proprement.

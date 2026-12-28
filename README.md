# Ginette

Site et application iPhone pour progresser aux échecs. Les personnages d'*Alice* jouent, parlent dans des bulles et donnent les leçons sur l'échiquier. Tout est calculé sur l'appareil : aucun compte, aucun serveur.

![Accueil, partie guidée, bilan de partie, leçon de tactique et version téléphone](docs/ecrans.png)

**Version web :** https://wcsm1505.github.io/Ginette/

## Ce qu'elle contient

- **Jouer** : 22 personnages, du coup aléatoire au moteur, avec les gravures de John Tenniel et un niveau mesuré par tournoi. Pendule (de 1 à 30 minutes, avec incrément), reprise de coup, indice, proposition de nulle, abandon. Trois façons de jouer :
  - *Guidé* : chaque coup est noté, la partie s'arrête sur une gaffe pour l'expliquer ;
  - *Amical* : chaque coup est noté, la partie continue ;
  - *Défi* : aucune aide pendant la partie, analyse à la fin. L'Elo ne bouge que sans aide.
- **Coups notés et expliqués** : brillant `!!`, très bon `!`, meilleur ★, bon ✓, théorique, imprécision `?!`, erreur `?`, occasion manquée, gaffe `??`. Pour un mauvais coup : pourquoi il perd, ce qu'il fallait jouer, la règle à retenir. Barre de qualité sous l'échiquier : 100 % pour le meilleur coup.
- **Bilan de partie** : précision des deux joueurs, courbe d'évaluation, décompte des coups par catégorie, puis revue coup par coup avec les explications du personnage.
- **Parties** : archive dans le navigateur au format PGN, export d'une partie ou de toutes, import de parties venues d'ailleurs.
- **Accueil** : partie en un bouton, exercices, leçon suivante, erreurs à revoir, problème du jour et historique ; le Lapin blanc propose un programme.
- **Tactique** : 32 chapitres, puis séries de 10 exercices notées sur 20, tirées de 4 080 positions réelles. Quand un coup échoue, la réfutation est jouée sur l'échiquier et expliquée.
- **Ouvertures** : 19 chapitres, 71 lignes, chaque coup expliqué ; entraînement de mémoire avec répétition espacée ; explorateur de 3 865 ouvertures nommées.
- **Finales** : 12 leçons avec démonstration commentée, puis exercice contre Stockfish.
- **Vieux livres** : 37 leçons à jouer d'après Capablanca, Staunton, Greco, les parties de Morphy et d'Anderssen.
- **Bulletin** : notes sur 20 par matière, courbe Elo, pertes par phase de jeu, reprise des erreurs.
- **Bulles et voix** : les personnages parlent dans des bulles, avec un marmonnement synthétisé propre à chacun (réglable).

## Installer sur iPhone

1. **Sans ordinateur** : ouvrir la version web dans Safari, bouton Partager, puis « Sur l'écran d'accueil ». Icône, plein écran et fonctionnement hors connexion.
2. **Application Swift, gratuite, avec un PC Windows ou un Mac** : télécharger [`Ginette.ipa`](https://github.com/wcsm1505/Ginette/releases/download/iphone/Ginette.ipa), puis l'installer avec [Sideloadly](https://sideloadly.io) et un identifiant Apple. Avec un compte gratuit, Apple impose de la réinstaller tous les 7 jours.
3. **Application Swift, par TestFlight** : nécessite un compte Apple Developer (99 $ par an).

L'application iPhone ajoute les vibrations et une sauvegarde dans un fichier. Elle est compilée et testée dans un simulateur à chaque modification ([`iphone.yml`](.github/workflows/iphone.yml)).

## Comment les coups sont notés

Stockfish évalue la position avant et après le coup. L'évaluation est convertie en espérance de gain :

$$W = 50 + 50\left(\frac{2}{1+e^{-0{,}00368208\,cp}}-1\right)$$

La perte est la différence de $W$ entre le meilleur coup et le coup joué. La barre de qualité vaut $Q = 103{,}1668\,e^{-0{,}04354\,\text{perte}} - 3{,}1669$ (en %). Seuils : excellent ≤ 2, bon ≤ 5, imprécision ≤ 10, erreur ≤ 20, gaffe au-delà. Règles complètes : [`src/core/classify.ts`](src/core/classify.ts).

## Comment les personnages jouent

- **Niveaux faibles** : réseaux [Maia](https://arxiv.org/abs/2006.01855), entraînés à prédire les coups humains, avec une part de coups imprécis.
- **Niveaux forts** : $p(a) \propto \pi_{Maia}(a)\,e^{-\Delta(a)/\tau}$, où $\Delta$ est la perte mesurée par Stockfish. C'est la solution exacte de $\max_p \; \mathbb{E}_p[-\Delta] - \tau\,\mathrm{KL}(p\,\|\,\pi)$ : jouer fort en restant proche d'un humain.
- **Échelle** : tournoi automatique entre personnages, ajusté par maximum de vraisemblance, puis calé sur la perte moyenne de joueurs Lichess dans les mêmes positions.

**Limite** : le tournoi mesure les écarts entre personnages. La valeur absolue est estimée à environ 300 points près sur l'échelle Lichess ; ce ne sont pas des Elo FIDE ou Chess.com.

## Développer

Vite, TypeScript strict, [chess.js](https://github.com/jhlywa/chess.js) pour les règles, [Chessground](https://github.com/lichess-org/chessground) pour l'échiquier, Stockfish et Maia dans des Web Workers. Node 22.18 ou plus récent.

```sh
npm ci
npm run dev        # serveur de développement
npm test           # tests (Vitest)
npm run build      # contrôle des types, puis construction dans dist/
```

| Dossier | Contenu |
|---|---|
| `src/core` | Règles de calcul : notation, évaluation, explications, pendule, PGN, archive, choix des coups (sans interface) |
| `src/engine` | Stockfish et Maia dans des workers |
| `src/data` | Cours, finales, vieux livres, répliques, calibration |
| `src/ui` | Cadre du site, composants et pages |
| `src/css` | Feuilles de style : bases, mise en page, composants, échiquier, pages |
| `public` | Fichiers servis tels quels : moteurs, gravures, polices, problèmes, ouvertures |
| `tests` | Tests du calcul, des données et des verdicts |
| `tools` | Construction des données, contrôles par Stockfish, tournoi de calibration |
| `ios` | Application iPhone (Swift, XcodeGen), qui embarque `dist/` |

Chaque envoi sur `main` lance les tests, met le site en ligne ([`publier.yml`](.github/workflows/publier.yml)) et construit l'application iPhone.

Contrôles longs, à lancer après un changement de contenu :

```sh
node tools/build-examples.mjs        # si les exemples de tactique changent
node tools/verify-lessons.mjs 14     # cours d'ouvertures, par Stockfish
node tools/verify-endgames.mjs       # positions de finales
node tools/verify-demos.mjs          # démonstrations de finales
node tools/verify-classics.mjs       # leçons des vieux livres
node tools/calibrate.mjs play parties.ndjson 600 && node tools/calibrate.mjs fit parties.ndjson write
```

## Sources et licences

Code sous [GPL-3.0](LICENSE).

| Élément | Source | Licence |
|---|---|---|
| Moteur | [Stockfish 19](https://stockfishchess.org), version WebAssembly [stockfish.js](https://github.com/nmrugg/stockfish.js) | GPL-3.0 |
| Réseaux humains | [Maia](https://github.com/CSSLab/maia-chess) | GPL-3.0 |
| Échiquier et pièces | [Chessground](https://github.com/lichess-org/chessground) | GPL-3.0 |
| Règles du jeu | [chess.js](https://github.com/jhlywa/chess.js) | BSD-2-Clause |
| Noms d'ouvertures | [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) | CC0 |
| Problèmes | [Base Lichess](https://database.lichess.org/#puzzles), via [ChessPuzzles](https://github.com/WesternIcelander/ChessPuzzles) | CC0 |
| Parties humaines | [lichess-combined-puzzle-game-db](https://github.com/mcognetta/lichess-combined-puzzle-game-db) | CC0 |
| Leçons des vieux livres | Capablanca, *Chess Fundamentals* (1921) ; Staunton, *The Blue Book of Chess* ; Edge, *Exploits and Triumphs of Paul Morphy* (1859) ; Penn, *Maxims and Hints* (1833) ; via [Project Gutenberg](https://www.gutenberg.org) | Domaine public |
| Police | [Golos Text](https://github.com/googlefonts/golos-text) | OFL-1.1 |
| Illustrations | John Tenniel, 1865 et 1871, numérisées par [Standard Ebooks](https://standardebooks.org) ([détail](public/vendor/tenniel/SOURCE.md)) | Domaine public |
| Objets des sections | John Tenniel (1871), A. C. Hobbs (1853), J. W. Zaehnsdorf (1890), mis en couleur ([détail](public/vendor/objets/SOURCE.md)) | Domaine public |
| Seuils de classement | [Chess.com](https://support.chess.com/en/articles/8572705) | |
| Espérance de gain, précision | [Lichess](https://lichess.org/page/accuracy) | |

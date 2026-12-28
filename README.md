# Ginette

Application pour progresser aux échecs, sur iPhone et dans un navigateur. Les personnages d'*Alice* jouent, parlent dans des bulles et donnent les leçons sur l'échiquier : 22 adversaires placés sur une échelle Elo mesurée, coups notés en direct, ouvertures, tactique, finales et leçons tirées de livres anciens. Tout est calculé sur l'appareil.

![Accueil du Lapin blanc, gaffe expliquée par l'adversaire, leçon de la Chenille et exercice de tactique](docs/ecrans.png)

**Version web :** https://wcsm1505.github.io/Ginette/

## Ce qu'elle contient

- **Accueil** : le Lapin blanc propose un programme du jour calculé sur tes résultats (erreurs à reprendre, chapitre le plus faible, ligne à réviser) et présente chaque menu.
- **Bulles et voix** : l'adversaire commente la partie dans une bulle, avec un marmonnement synthétisé propre à chaque personnage (réglage pour le couper). Les détails s'ouvrent à la demande.
- **Jouer** : 22 personnages, du coup aléatoire au moteur, avec les gravures de John Tenniel. Chacun a un niveau mesuré par tournoi et un point à travailler contre lui.
- **Coups notés et expliqués** : brillant `!!` (bleu clair), très bon `!`, meilleur ★, bon ✓ (vert), théorique (livre), imprécision `?!`, erreur `?`, occasion manquée, gaffe `??` (rouge, clignotant). Pour un mauvais coup : pourquoi il perd, ce qu'il fallait jouer, la règle à retenir. Après une faute adverse, c'est à toi de trouver la réponse.
- **Barre de qualité** sous l'échiquier : 100 % pour le meilleur coup, moins si le coup perd de l'espérance de gain.
- **Vieux livres** : 37 leçons à jouer avec la Chenille, d'après Capablanca, Staunton, Greco, les parties de Morphy et d'Anderssen.
- **Ouvertures** : 19 chapitres, 71 lignes. Chaque coup a son explication. Entraînement de mémoire avec répétition espacée, explorateur de 3 865 ouvertures nommées.
- **Tactique** : 32 chapitres avec la Reine rouge, sur l'échiquier, puis contrôles de 10 exercices notés sur 20, tirés de 4 080 positions réelles. Quand un coup échoue, la réfutation est jouée sur l'échiquier et expliquée.
- **Finales** : 12 leçons avec démonstration commentée, puis exercice contre Stockfish.
- **Bulletin** : notes sur 20 par matière, Elo, pertes par phase de jeu, reprise de tes erreurs, import de parties (PGN), sauvegarde.

## Installer sur iPhone

1. **Sans ordinateur** : ouvrir la version web dans Safari, bouton Partager, puis « Sur l'écran d'accueil ». Icône, plein écran et fonctionnement hors connexion.
2. **Application Swift, gratuite, avec un PC Windows ou un Mac** : télécharger [`Ginette.ipa`](https://github.com/wcsm1505/Ginette/releases/download/iphone/Ginette.ipa), puis l'installer avec [Sideloadly](https://sideloadly.io) et un identifiant Apple. Avec un compte gratuit, Apple impose de la réinstaller tous les 7 jours.
3. **Application Swift, par TestFlight** : nécessite un compte Apple Developer (99 $ par an).

L'application iPhone ajoute les vibrations et une sauvegarde dans un fichier. Elle est compilée et testée dans un simulateur à chaque modification ([`iphone.yml`](.github/workflows/iphone.yml)).

## Comment les coups sont notés

Stockfish évalue la position avant et après le coup. L'évaluation est convertie en espérance de gain :

$$W = 50 + 50\left(\frac{2}{1+e^{-0{,}00368208\,cp}}-1\right)$$

La perte est la différence de $W$ entre le meilleur coup et le coup joué. La barre de qualité vaut $Q = 103{,}1668\,e^{-0{,}04354\,\text{perte}} - 3{,}1669$ (en %). Seuils : excellent ≤ 2, bon ≤ 5, imprécision ≤ 10, erreur ≤ 20, gaffe au-delà. Règles complètes : [`js/core/classify.js`](js/core/classify.js).

## Comment les personnages jouent

- **Niveaux faibles** : réseaux [Maia](https://arxiv.org/abs/2006.01855), entraînés à prédire les coups humains, avec une part de coups imprécis.
- **Niveaux forts** : $p(a) \propto \pi_{Maia}(a)\,e^{-\Delta(a)/\tau}$, où $\Delta$ est la perte mesurée par Stockfish. C'est la solution exacte de $\max_p \; \mathbb{E}_p[-\Delta] - \tau\,\mathrm{KL}(p\,\|\,\pi)$ : jouer fort en restant proche d'un humain.
- **Échelle** : tournoi automatique entre personnages, ajusté par maximum de vraisemblance, puis calé sur la perte moyenne de joueurs Lichess dans les mêmes positions.

**Limite** : le tournoi mesure les écarts entre personnages. La valeur absolue est estimée à environ 300 points près sur l'échelle Lichess ; ce ne sont pas des Elo FIDE ou Chess.com.

## Développer

Aucune étape de construction : modules JavaScript natifs.

```sh
python3 -m http.server 8000          # puis http://localhost:8000
node --test "tests/*.test.mjs"       # tests
node tools/build-examples.mjs        # si les exemples de tactique changent
node tools/build-sw.mjs              # à relancer après toute modification
node tools/verify-lessons.mjs 14     # contrôle des cours par Stockfish
node tools/verify-endgames.mjs       # contrôle des finales
node tools/verify-demos.mjs          # contrôle des démonstrations de finales
node tools/calibrate.mjs play parties.ndjson 600 && node tools/calibrate.mjs fit parties.ndjson write
```

| Dossier | Contenu |
|---|---|
| `js/core` | Règles de notation, explications, réseau Maia, choix des coups (sans interface, testé dans Node) |
| `js/engine` | Stockfish et Maia dans des workers |
| `js/ui` | Écrans, échiquier, effets, sons |
| `data` | Cours, ouvertures, problèmes, finales, calibration |
| `ios` | Application iPhone (Swift, XcodeGen) |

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
| Police | [STIX Two Text](https://github.com/stipub/stixfonts) | OFL-1.1 |
| Illustrations | John Tenniel, 1865 et 1871, numérisées par [Standard Ebooks](https://standardebooks.org) ([détail](vendor/tenniel/SOURCE.md)) | Domaine public |
| Seuils de classement | [Chess.com](https://support.chess.com/en/articles/8572705) | |
| Espérance de gain, précision | [Lichess](https://lichess.org/page/accuracy) | |

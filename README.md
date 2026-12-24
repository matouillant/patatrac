# Patatrac !

Jeu d'artillerie cartoon pour téléphone et PC, de 1 à 4 joueurs, dans l'esprit de Worms et Bomberman. Chacun prépare en secret un saut et un tir, puis tout se déclenche en même temps au-dessus d'une soupe brûlante.

## Jouer

- Seul contre des bots, ou à plusieurs en se passant le téléphone.
- Glisse le doigt (ou la souris) en arrière pour sauter, puis pour viser.
- La soupe fait perdre 35 points et monte en fin de partie.
- Le dernier légume debout gagne.

Le jeu en ligne n'existe pas encore.

## Lancer en local

Aucune compilation ni dépendance à installer :

```bash
python -m http.server 8000
```

Puis ouvre <http://localhost:8000>. Une connexion est nécessaire : Phaser 3.90 et les polices sont chargés depuis un CDN.

## Organisation du code

| Fichier | Rôle |
| --- | --- |
| `index.html` | Structure de la page, menus et styles |
| `sim.js` | Règles, physique, terrain destructible et bots, sans affichage |
| `art.js` | Dessin des personnages, des armes et des décors (Canvas 2D) |
| `game.js` | Rendu Phaser, commandes tactiles, sons et déroulement des parties |

`sim.js` ne dépend ni de Phaser ni du navigateur : il se charge aussi dans Node, ce qui permet de simuler des parties entre bots.

## Performances

L'objectif est de rester au-dessus de 45 FPS sur un Samsung A55, avec un rendu plus riche sur PC. La qualité est choisie selon l'appareil et baisse toute seule si le rythme chute. Les réglages permettent de la forcer et d'afficher un compteur de FPS.

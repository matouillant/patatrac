# Patatrac !

Jeu d'artillerie cartoon pour téléphone et PC, de 1 à 4 joueurs, dans l'esprit de Worms et Bomberman. Chacun prépare en secret un saut et un tir, puis tout se déclenche en même temps au-dessus d'une soupe brûlante.

## Jouer

- Seul contre des bots, à plusieurs en se passant le téléphone, ou en ligne avec un code de partie.
- Un tour se joue en deux temps, en même temps pour tout le monde : sauter puis tirer, tirer puis sauter, ou une seule action. ⇄ inverse l'ordre.
- Le vestiaire propose huit légumes et huit accessoires, visibles aussi en ligne.
- Touche un point blanc pour y sauter, choisis une arme, puis glisse en arrière pour viser. Attrape la poignée pour affiner.
- La caméra suit l'action. Glisse pour regarder la carte pendant l'étape du saut, pince (ou utilise la molette) pour zoomer, touche une vignette au bord de l'écran pour aller voir un adversaire.
- La soupe fait perdre 35 points, une fois par manche au plus, et finit par monter.
- Un colis est annoncé à l'avance : soin ou munitions pour qui saute dessus.
- Le dernier légume debout gagne.

## Univers

Chaque partie tire un nouveau niveau, bien plus grand que l'écran : huit façons de bâtir le relief, cinq univers et deux ambiances par univers.

| Univers | Particularité |
| --- | --- |
| Potager | Le grand classique |
| Banquise | Ça glisse |
| Volcan | La soupe monte dès la manche 3 |
| Lune | Faible gravité |
| Bonbons | Ça rebondit |

## Jeu en ligne

L'hôte crée une partie et partage un code de cinq lettres. Il reçoit les plans, calcule la manche et envoie le résultat : tout le monde voit la même chose. Si un joueur se déconnecte, un bot joue à sa place, et il peut revenir en cours de partie avec le même code.

Les messages passent par des relais MQTT publics et gratuits (shiftr.io, EMQX, HiveMQ, Mosquitto), sans garantie de disponibilité. Ils sont chiffrés avec le code de la partie, et rien n'est enregistré. Pour utiliser un autre relais, change la liste `RELAIS` dans `net.js`.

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
| `univers.js` | Les cinq univers : couleurs, noms et physique |
| `sim.js` | Règles, physique, terrain destructible et bots, sans affichage |
| `art.js` | Dessin des personnages, des armes et des décors (Canvas 2D) |
| `game.js` | Rendu Phaser, commandes tactiles, sons et déroulement des parties |
| `net.js` | Jeu en ligne : salon, relais et synchronisation |

`sim.js` ne dépend ni de Phaser ni du navigateur : il se charge aussi dans Node, ce qui permet de simuler des parties entre bots.

## Performances

L'objectif est de rester au-dessus de 45 FPS sur un Samsung A55, avec un rendu plus riche sur PC. La qualité est choisie selon l'appareil et baisse toute seule si le rythme chute. Les réglages permettent de la forcer et d'afficher un compteur de FPS.

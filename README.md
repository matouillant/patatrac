# Patatrac !

Jeu d'artillerie cartoon pour téléphone et PC, de 1 à 4 joueurs, dans l'esprit de Worms et Bomberman. Chacun prépare en secret un saut et un tir, puis tout se déclenche en même temps au-dessus d'une soupe brûlante.

## Jouer

- Seul contre des bots, à plusieurs en se passant le téléphone, ou en ligne avec un code de partie.
- **Catapulte** (à l'essai, contre des bots) : le légume est le projectile. On s'élance tous en même temps, le jeu se fige en plein vol, puis chacun joue une des quatre cartes de sa main : enclume, bombe, fusée, ballon, ressort, géant, aimant ou échange. Une carte jouée est aussitôt remplacée. **Deux cartes identiques fusionnent** en carte dorée, bien plus forte ; un K.O. ou un colis dore aussi une carte. Les premières parties se jouent avec quatre cartes différentes, puis six, puis huit. Chaque légume a sa carte fétiche dans sa première main. Chaque choc ramollit, et un légume trop mou coule dans la soupe.
- Deux rythmes avec des armes : **Éclair** (environ 90 secondes, 8 s par tour, petite carte, soupe rapide) ou **Classique** (grandes cartes).
- Au premier lancement, un tutoriel de deux ou trois tours apprend les gestes. L'arsenal complet arrive après trois parties.
- Un tour se joue en deux temps, en même temps pour tout le monde : sauter puis tirer, tirer puis sauter, ou une seule action. ⇄ inverse l'ordre.
- Le vestiaire propose huit légumes et huit accessoires, visibles aussi en ligne.
- Pour bouger, touche l'endroit voulu : saut simple, ressort (deux fois plus haut) ou grappin (une corde te hisse sur un rebord).
- Pour tirer, choisis une des douze armes et touche ta cible : le jeu calcule la courbe. Tire la poignée pour ajuster, et choisis entre tir tendu et tir en cloche. Le lance-pierre reste disponible dans les réglages.
- La caméra suit l'action. Glisse pour déplacer la carte à tout moment, zoome avec − et +, en pinçant ou à la molette. Pendant le tir, touche une vignette au bord de l'écran pour viser cet adversaire.
- La soupe brûle une fois par manche (35 points) et finit par monter. Une deuxième chute dans la même manche élimine.
- Un colis est annoncé à l'avance : soin ou munitions pour qui saute dessus.
- Le décor joue aussi : tonneaux explosifs, trampolines, vent, et météorites annoncées par des cercles rouges.
- Un joueur éliminé devient un fantôme : il lâche une tomate du ciel à chaque tour.
- Le dernier légume debout gagne.

## Univers

Chaque partie tire un nouveau niveau, bien plus grand que l'écran : huit façons de bâtir le relief, cinq univers et deux ambiances par univers.

| Univers | Particularité |
| --- | --- |
| Potager | Beaucoup de tonneaux explosifs |
| Banquise | Ça glisse, et le vent dévie les tirs |
| Volcan | Météorites, et la soupe monte dès la manche 3 |
| Lune | Faible gravité et météorites |
| Bonbons | Ça rebondit, avec des trampolines partout |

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
| `elan.js` | Règles et bots du mode Catapulte |
| `art.js` | Dessin des personnages, des armes et des décors (Canvas 2D) |
| `ambiance.js` | Musique de chaque univers et voix des légumes, synthétisées |
| `game.js` | Rendu Phaser, commandes tactiles, sons et déroulement des parties |
| `net.js` | Jeu en ligne : salon, relais et synchronisation |
| `manifest.webmanifest` | Plein écran quand le jeu est ajouté à l'écran d'accueil |

`sim.js` ne dépend ni de Phaser ni du navigateur : il se charge aussi dans Node, ce qui permet de simuler des parties entre bots.

## Performances

L'objectif est de rester au-dessus de 45 FPS sur un Samsung A55, avec un rendu plus riche sur PC. La qualité est choisie selon l'appareil et baisse toute seule si le rythme chute. Les réglages permettent de la forcer et d'afficher un compteur de FPS.

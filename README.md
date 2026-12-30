# Patatrac ! · Catapulte 3.9.2

[Jouer sur ordinateur ou téléphone](https://matouillant.github.io/patatrac/?v=392)

Éjecte tes rivaux dans la soupe. En début de tour, glisse vers ta destination pour lancer ton légume ou choisis **Rester**. En plein vol, chacun choisit une action. Les choix sont simultanés. Plus le pourcentage de dégâts monte, plus les chocs projettent loin.

## Deux façons de jouer à Catapulte

Le menu mémorise le dernier choix. Dans les deux cas, **Personnaliser** permet de choisir l’arène, le niveau et le nombre de rivaux, de un à trois. Après deux élans passés, surveille les fissures sous tes pieds.

### Simple

Cette formule est sélectionnée par défaut. Les trois armes sont identiques pour tous. Tu as tout le temps de viser, sans deck, énergie, caisse ni anneau. La soupe élimine au premier contact.

- **Fusée** — fonce sur un rival ou change de trajectoire pour te sauver. Une collision en pleine accélération est plus puissante dans cette formule.
- **Bouclier** — touche pour bloquer un choc ou renvoyer un Petit pois vers le tireur. Le renvoi suit une ligne droite et peut donc rater un tireur en mouvement. Le Bouclier se recharge pendant le tour suivant.
- **Petit pois** — tire droit sans modifier ton vol. Le pois inflige 12 dégâts au premier rival touché et le pousse selon le point d’impact. Un obstacle arrête le tir. Essaie de creuser un appui, de casser une barrière ou de faire sauter un tonneau.

Glisse depuis la Fusée ou le Petit pois pour viser. Tu peux aussi toucher l’arme puis la cible sur le terrain. Un appui long affiche la fiche. Les pointillés verts indiquent le trajet du pois.

### Stratégie

Choisis **Mes decks** pour préparer tes cartes. Une partie utilise les anneaux, les caisses et le chronomètre. Un grappin de secours peut te sauver de la soupe. Le bouton **?** permet de lancer deux parties guidées facultatives. Ton deck reste enregistré quand tu changes de formule.

## Maîtriser les impacts

En Stratégie, avec le Gant, vise le centre pour pousser de côté, passe sous le centre pour soulever ou au-dessus pour rabattre. La flèche indique la projection prévue si la cible conserve son état. Une étoile signale **20 % de poussée supplémentaire**. Un coup trop excentré perd de sa force et le terrain bloque la frappe. Une parade ou un échange de place peut encore changer l’issue du tour.

## Deck et énergie en Stratégie

Fusée et Bouclier sont gratuits, avec un tour de recharge après chaque Bouclier. Choisis librement jusqu’à quatre cartes différentes parmi 17. Touche une carte pour comparer son effet normal, sa version dorée et le coût en combat.

- Tu démarres avec 2 énergies et peux en stocker 5.
- Tu récupères 1 énergie par tour et une autre si tu infliges au moins 15 dégâts cumulés pendant ce tour.
- Un KO attribué rapporte 1 énergie et peut dorer une carte. Les caisses bleues donnent 2 énergies. Les caisses violettes contiennent un pouvoir à usage unique.

## Trampolines et contacts

Chaque légume peut recevoir une impulsion de trampoline par tour. Une chute rapide fait rebondir plus haut, dans la limite de la hauteur disponible. Au retour, le tapis amortit la chute. Les cartes Ressort et Ricochet conservent leurs effets.

Deux légumes empilés glissent l’un sur l’autre. Pour infliger à nouveau des dégâts de collision, ils doivent se séparer puis se percuter avec suffisamment de vitesse. Les dégâts des cartes sont indépendants.

## Historique

- **3.7** — Économie d’énergie, parades simultanées, collisions du Gant, fissures, ajustements des pouvoirs et des robots.
- **3.8** — Démarrage en un geste, deux parties de découverte facultatives, commandes tactiles et aide pendant le combat.
- **3.9** — Impacts précis, coups parfaits, combos, bilan de partie, déformations, empreintes et éclats de pâte à modeler.
- **3.9.1** — Limitation des rebonds de trampoline, suppression des dégâts de contact répétés et tests des empilements.
- **3.9.2** — Choix Simple ou Stratégie, tir du Petit pois et renvoi au Bouclier en Simple.

## Développement

Le jeu est statique. Lance `python -m http.server 8000` à la racine puis ouvre [le serveur local](http://localhost:8000/). Le navigateur charge Phaser depuis un CDN.

Les tests du moteur utilisent Node.js sans installation de paquets.

```sh
node tests/simple.cjs
node tests/contacts.cjs
node tests/impacts.cjs
node tests/catapulte.cjs
node tests/arenes.cjs
node tests/soupe.cjs
node tests/rythme.cjs
node tests/rythme.cjs 30 simple
```

Les deux dernières commandes simulent chacune 150 parties à difficulté normale dans cinq univers, en alternant portrait et paysage. Le premier robot utilise le deck Destructeur en Stratégie. Pour cinq parties par formule, utilise 1 au lieu de 30 comme premier argument.

| Formule | Référence | Duels de 5 à 8 tours | Trios | À quatre | Total de 5 à 8 tours | Médiane |
| --- | --- | --- | --- | --- | --- | --- |
| Simple | 3.9.2 | 29/30 | 28/30 | 82/90 | 139/150 | 7 |
| Stratégie | 3.9.1 | 29/30 | 24/30 | 83/90 | 136/150 | 7 |

La durée inclut les tours après l’élimination éventuelle du premier joueur. Ces résultats mesurent le rythme entre robots.

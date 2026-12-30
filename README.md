# Patatrac ! · Catapulte 3.9.1

[Jouer sur ordinateur ou téléphone](https://matouillant.github.io/patatrac/?v=391)

Propulse ton légume, joue une carte en plein vol et fais tomber les autres dans la soupe. **Catapulte est le seul mode**. Tu affrontes un à trois robots. Plus un légume accumule de dégâts, plus un choc le projette loin. Une chute est éliminatoire, sauf si tu possèdes un secours.

## Première partie

**Jouer** lance un duel sans chronomètre avec Fusée, Bouclier et Gant. La deuxième partie ajoute un adversaire, la Bombe, le Ressort et les caisses d’énergie. Tu peux choisir **Passer la découverte**, **Mes decks** ou **Personnaliser** pour accéder directement au jeu complet.

1. Fais glisser dans la direction du saut. La longueur du geste règle la puissance. Tu peux aussi rester en place.
2. À l’arrêt sur image, fais glisser une carte pour viser. Touche-la pour lire ses effets et, si nécessaire, viser depuis le terrain. Un Bouclier conserve ta trajectoire.
3. Surveille la montée de la soupe. Après deux élans passés, une fissure peut apparaître sous tes pieds. Quitte la zone au prochain saut.

## Maîtriser les impacts

Avec le Gant, vise le centre pour pousser de côté, passe sous le centre pour soulever ou au-dessus pour rabattre. La flèche indique la projection prévue si la cible conserve son état. Une étoile signale **20 % de poussée supplémentaire**. Un coup trop excentré perd de sa force et le terrain bloque la frappe. Une parade ou un échange de place peut encore changer l’issue du tour.

## Deck et énergie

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

## Développement

Le jeu est statique. Lance `python -m http.server 8000` à la racine puis ouvre [le serveur local](http://localhost:8000/). Le navigateur charge Phaser depuis un CDN.

Les tests du moteur utilisent Node.js sans installation de paquets.

```sh
node tests/contacts.cjs
node tests/impacts.cjs
node tests/catapulte.cjs
node tests/arenes.cjs
node tests/soupe.cjs
node tests/rythme.cjs
```

Le dernier test simule 150 parties à difficulté normale dans cinq univers, en alternant portrait et paysage. Le premier robot utilise le deck Destructeur. Pour une vérification courte de cinq parties, utilise `node tests/rythme.cjs 1`.

Sur la série de référence 3.9.1, 136 parties durent de 5 à 8 tours, avec une médiane de 7 tours. Cela représente 29 duels sur 30, 24 trios sur 30 et 83 parties à quatre sur 90. Le premier joueur reste actif pendant 5 à 8 tours dans 126 parties. La durée d’une partie inclut la fin du combat après une éventuelle élimination.

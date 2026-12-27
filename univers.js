/* Patatrac : les cinq univers. Physique et reliefs (phys), puis deux ambiances de couleurs chacun. */
(function (root) {
'use strict';
const P = (sky, sun, far, mid, near, grass, dirt, edge, soup, soupName, leaf, more = {}) => ({ sky, sun, far, mid, near, grass: grass[0], grassHi: grass[1], grassLo: grass[2], dirt: dirt[0], dirtHi: dirt[1], dirtLo: dirt[2], edge, soup: soup[0], soupHi: soup[1], soupLo: soup[2], soupName, leaf, ...more });
const UNIVERS = [
  { id: 'potager', name: 'Potager', note: 'Gare aux tonneaux explosifs', phys: { arenaKind: 'potager', style: 'doux', decor: { tonneaux: 4, tremplins: 1 } }, mote: 'pollen',
    lieu: ['Le Coteau', 'Le Ravin', 'Le Talus', 'Le Sentier', 'Le Plateau', 'Le Verger'], de: ['des Navets', 'aux Taupes', 'des Limaces', 'du Vieux Râteau', 'du Dernier Radis', 'de la Grande Binette', 'des Orties', 'du Compost'],
    pal: [
      P(['#3fb4ee', '#a8e4f2', '#fdf3c4'], '#fff6c9', ['#8fd3c8', '#6dbfa9'], ['#74c47c', '#4c9f63'], ['#4ea457', '#2f7d49'], ['#7ed13f', '#c8f26a', '#3c9a36'], ['#b06a3a', '#d08d52', '#6d3a2a'], '#3a1c26', ['#ff9a26', '#ffd05a', '#c4490f'], 'potiron', '#ffffff', { mark: '#e2553d' }),
      P(['#6a4fa8', '#f5786a', '#ffd27a'], '#fff0b0', ['#c06a8c', '#a4527e'], ['#9a4a6b', '#7a3560'], ['#6d2f55', '#4b2047'], ['#f2a130', '#ffdf73', '#c05a1f'], ['#7c4460', '#a5627a', '#4a2546'], '#2a1230', ['#d62c62', '#ff7d9b', '#7d0f40'], 'betterave', '#ff9a3d', { mark: '#5a2850', mote: 'feuille' })] },
  { id: 'banquise', name: 'Banquise', note: 'Ça glisse, et le vent souffle', phys: { arenaKind: 'banquise', style: 'anguleux', slide: .95, decor: { tonneaux: 2, vent: 300 } }, mote: 'neige',
    lieu: ['Le Glacier', 'La Crevasse', 'L’Iceberg', 'Le Fjord', 'La Congère', 'Le Dégel'], de: ['des Moufles', 'du Pingouin Perdu', 'aux Glaçons', 'des Orteils Bleus', 'du Grand Frisson', 'du Bac à Légumes', 'des Engelures'],
    pal: [
      P(['#4b86d8', '#a9d3f7', '#fff1e6'], '#fffaf0', ['#c3dcf5', '#9cc0e6'], ['#9dc0e6', '#6f98cc'], ['#7ba0d2', '#4d73ad'], ['#f4fbff', '#ffffff', '#a9cdea'], ['#7fb2e0', '#b9defa', '#3f6cae'], '#1f2f63', ['#6cc04a', '#c4ee7c', '#2c7a3a'], 'poireau', '#ffffff', { mark: '#f2f8ff' }),
      P(['#0e1a4a', '#27508f', '#6fa9c9'], '#d9ecff', ['#5b86bd', '#41679f'], ['#456da8', '#2f5088'], ['#345892', '#1f3868'], ['#dff0ff', '#ffffff', '#8db4de'], ['#5a86c4', '#8fbbe8', '#2c4a88'], '#111b45', ['#2bb8a6', '#8ff0dc', '#0c5a5e'], 'chou bleu', '#ffffff', { mark: '#cfe4fb', night: 1, aurora: 1 })] },
  { id: 'volcan', name: 'Volcan', note: 'Pluie de météorites, soupe pressée', phys: { arenaKind: 'volcan', style: 'roche', soupRound: 3, decor: { tonneaux: 2, meteores: 2 } }, mote: 'braise',
    lieu: ['Le Cratère', 'La Coulée', 'La Fournaise', 'Le Chaudron', 'La Faille', 'Le Brasier'], de: ['du Piment', 'des Gratins', 'aux Étincelles', 'du Four Oublié', 'des Sourcils Brûlés', 'du Dragon Enrhumé', 'de la Marmite'],
    pal: [
      P(['#2c1038', '#a52b3e', '#ff9a4a'], '#ffd38a', ['#8c3850', '#6d2844'], ['#66263f', '#471a34'], ['#46182f', '#2a0e22'], ['#6b5566', '#a88a90', '#ff7a2a'], ['#54364a', '#7a5262', '#2c1a2e'], '#170815', ['#ff5a1f', '#ffd24a', '#a01808'], 'piment', '#ffb04a', { mark: '#54203a', lava: 1 }),
      P(['#101a38', '#4a3a78', '#f0866a'], '#ffc9a0', ['#5f4a86', '#48376e'], ['#433162', '#2d2048'], ['#2e2146', '#190f2c'], ['#5c5f7e', '#9a9dbb', '#ff5f8a'], ['#3f4060', '#606388', '#20203a'], '#0c0a1e', ['#ff3d6a', '#ffb0a0', '#8a0c3a'], 'tomate brûlée', '#ff8a9a', { mark: '#33244e', lava: 1, night: 1 })] },
  { id: 'lune', name: 'Lune', note: 'On flotte, sous les météorites', phys: { arenaKind: 'lune', style: 'crateres', g: 560, decor: { tonneaux: 3, tremplins: 1, meteores: 1 } }, mote: 'poussiere',
    lieu: ['La Mer', 'Le Cratère', 'La Base', 'Le Module', 'La Plaine', 'L’Orbite'], de: ['des Petits Pois', 'du Grand Bond', 'du Silence', 'de la Purée Cosmique', 'des Trois Fourchettes', 'du Radis Spatial', 'des Miettes'],
    pal: [
      P(['#0b0a2a', '#241a5e', '#5f43a8'], '#d8e8ff', ['#5a5496', '#443f7c'], ['#6f69ad', '#524c8c'], ['#6a64a8', '#453f7a'], ['#e4e0f5', '#ffffff', '#aaa4d2'], ['#8f88b8', '#b7b0dc', '#4f4880'], '#1c1440', ['#6a3df0', '#b79bff', '#2f1590'], 'myrtille', '#ffffff', { mark: '#f4f2ff', night: 1, planet: ['#4aa8e8', '#6fd07a'] }),
      P(['#120818', '#5a1f3c', '#d8683f'], '#ffe2c0', ['#a3503f', '#823a34'], ['#b8604a', '#8c4036'], ['#96483c', '#662c2c'], ['#ffc49a', '#ffe6cc', '#dc8458'], ['#c66a48', '#e8946a', '#78342e'], '#33121a', ['#8fd13c', '#e2f78a', '#3c7a1c'], 'kiwi', '#ffe0c0', { mark: '#fff2e8', night: 1, planet: ['#e8d8c8', '#c0a898'] })] },
  { id: 'bonbons', name: 'Bonbons', note: 'Des trampolines partout', phys: { arenaKind: 'bonbons', style: 'plat', bounce: .5, decor: { tonneaux: 2, tremplins: 4 } }, mote: 'sucre',
    lieu: ['La Colline', 'Le Gâteau', 'La Guimauve', 'Le Nougat', 'La Meringue', 'Le Pays'], de: ['des Caries', 'du Goûter Volé', 'aux Réglisses', 'des Doigts Collants', 'du Dentiste Absent', 'de la Fête Foraine', 'des Sucettes'],
    pal: [
      P(['#6fc8f5', '#ffc2e2', '#fff0c9'], '#fff8dc', ['#f7b5dc', '#e896c8'], ['#b9a4f0', '#957fd8'], ['#8fdcc8', '#5cb8a4'], ['#fff3fa', '#ffffff', '#ff9cc8'], ['#f0a86a', '#ffd09a', '#b0603c'], '#5a2340', ['#ff5f8f', '#ffc0d4', '#b41e5a'], 'fraise', '#ffd0ea', { mark: '#c98048', strata: '#fff3e0' }),
      P(['#3a2a86', '#a85ac8', '#ffb0c0'], '#fff0d8', ['#8a5cc0', '#6e44a4'], ['#6a4cb8', '#4e3696'], ['#4a5cba', '#323f90'], ['#b8f5e4', '#eafff8', '#4cc8b0'], ['#9a5a86', '#c884ac', '#5c2c5c'], '#2c1244', ['#e0902c', '#ffe08a', '#8a4410'], 'caramel', '#ffd0f0', { mark: '#7a4488', strata: '#ffd6ec', night: 1 })] }
];
root.Univers = UNIVERS;
})(typeof window === 'undefined' ? module.exports : window);

'use strict';
// Handgebaute Level, oberste Zeile zuerst.
// # Wand  . frei  S Start  o Drachme  ^ Stachel  R Takt-Stachel  U L P Sprungfeld hoch/links/rechts
// M Medusa (schiesst nach rechts)  W Medusa (nach links)  H Harpyie waagrecht  B Fledermaus senkrecht
(function (root) {
  const LEVELS = [
    { name: 'Vorhof des Olymp', flood: 0.07, map: [
      '###########',
      '#o...#...o#',
      '#.#.....#.#',
      '#.##...##.#',
      '#....#....#',
      '#.#.....#.#',
      '#.##...##.#',
      '#...###...#',
      '#....S....#',
      '###########'] },
    { name: 'Stachelgang', flood: 0.08, map: [
      '###########',
      '#o..#.#..o#',
      '#...#.#...#',
      '#.#.#^#.#.#',
      '##.......##',
      '#.#..R..#.#',
      '#...#.#...#',
      '###.....###',
      '#....#....#',
      '#....S....#',
      '###########'] },
    { name: 'Flügel des Hermes', flood: 0.09, map: [
      '###########',
      '#o.......o#',
      '#.###.###.#',
      '#..#.P.#..#',
      '##.......##',
      '#...H.....#',
      '##..#.#..##',
      '#.#.R.R.#.#',
      '#...U.#...#',
      '#^...#...^#',
      '#..#.S.#..#',
      '###########'] },
    { name: 'Medusas Halle', flood: 0.1, map: [
      '###########',
      '#o...#...o#',
      '#R#.....#.#',
      'M.........#',
      '#.##.#.##.#',
      '#..R.B....#',
      '#.#.....#.#',
      '#.........W',
      '#..#.R.#..#',
      '#.#..#..#.#',
      '#....S....#',
      '###########'] },
    { name: 'Thron des Tartaros', flood: 0.11, map: [
      '###########',
      '#o.#.#.#.o#',
      '#R.#.#.#..#',
      'M#..###..##',
      '#...B#....#',
      '#.#.H...#.#',
      '#.###R###.#',
      '#R.#####..W',
      '#...U.#...#',
      '##.#.B.#.##',
      '#.#.....#.#',
      '##...#...##',
      '##...S...##',
      '###########'] },
  ];
  if (typeof module !== 'undefined') module.exports = LEVELS;
  else root.LEVELS = LEVELS;
})(this);

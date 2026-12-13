// maps-and-campaign.js — the four-map Emberfall campaign (v2).
// Each map is a 12×9 grid of terrain characters (see TERRAIN) plus hero and
// foe rosters. Objectives differ per map so no two fights play alike:
// rout the host, seize the beacon, hold the shrine, slay the Emberlord.
// Denser forests/hills in v2 make cover and high ground visibly matter.

export const MAP_W = 12, MAP_H = 9;

export const CAMPAIGN = [
  {
    id: "ashen-ford", name: "Map 1 · Ashen Ford",
    objective: "Objective: rout the ember host",
    objectiveType: "rout",
    intro: "The ford burned at dawn. Bram's company holds the west bank — drive the husks back across the river.",
    grid: [
      "..F...~~.F..",
      ".F..H.~~..F.",
      "....H.==.F..",
      "..F...~~....",
      ".H.F..~~.H..",
      "....F.~~..F.",
      "..F...==.F..",
      ".F....~~....",
      "..F.H.~~..F.",
    ],
    heroes: [["warden", 2, 4], ["longbow", 1, 2], ["pyromancer", 1, 6],
             ["cleric", 0, 4], ["skirmisher", 2, 7]],
    foes: [["husk", 8, 2], ["husk", 9, 4], ["husk", 8, 6],
           ["spitter", 10, 3], ["spitter", 10, 5], ["brute", 10, 4]],
  },
  {
    id: "beacon-hill", name: "Map 2 · Beacon Hill",
    objective: "Objective: seize the beacon (end a hero's turn on it)",
    objectiveType: "seize",
    intro: "Light the old beacon and the valley militia will rally. The wraiths know it too — race them to the hill.",
    grid: [
      "F...#...FF..",
      "..F.#..H....",
      ".F..#....F..",
      ".H..###..F..",
      ".....#.*.H..",
      "..F..###..F.",
      "....#....F..",
      ".F..#..H....",
      "F...#....F..",
    ],
    heroes: [["warden", 1, 4], ["longbow", 0, 2], ["pyromancer", 0, 6],
             ["cleric", 1, 6], ["skirmisher", 2, 4]],
    foes: [["husk", 8, 1], ["husk", 8, 7], ["wraith", 9, 3], ["wraith", 9, 5],
           ["spitter", 10, 4], ["brute", 9, 6], ["husk", 10, 2]],
  },
  {
    id: "shrine-hold", name: "Map 3 · Hold the Shrine",
    objective: "Objective: survive 7 turns — keep Mira's shrine standing",
    objectiveType: "survive", surviveTurns: 7,
    intro: "Refugees shelter at the Dawn Shrine. Hold the grove for seven turns until the river mist covers their escape.",
    grid: [
      "F..F....F...",
      ".FF....F..H.",
      "..F..S...F..",
      ".F..H....F..",
      "....HH...F..",
      ".F.......F..",
      "..F..H...F..",
      ".FF.....FF..",
      "F...F....F..",
    ],
    heroes: [["warden", 4, 3], ["longbow", 3, 2], ["pyromancer", 6, 3],
             ["cleric", 5, 2], ["skirmisher", 5, 5]],
    foes: [["husk", 10, 1], ["husk", 11, 4], ["husk", 10, 7],
           ["spitter", 11, 2], ["spitter", 11, 6], ["wraith", 9, 4],
           ["brute", 10, 4], ["husk", 0, 0], ["husk", 0, 8]],
  },
  {
    id: "heart-of-cinders", name: "Map 4 · Heart of Cinders",
    objective: "Objective: defeat Vael, the Emberlord",
    objectiveType: "boss",
    intro: "Vael waits in his ruined court, heart of cinders in hand. End the fire that ate the ford — or join it.",
    grid: [
      "#..F....F..#",
      "..##..H..##.",
      ".F....S...F.",
      "...#....#...",
      ".H.#....#.H.",
      "...#....#...",
      ".F...HH...F.",
      "..##....##..",
      "#..F....F..#",
    ],
    heroes: [["warden", 2, 4], ["longbow", 1, 2], ["pyromancer", 1, 6],
             ["cleric", 0, 4], ["skirmisher", 2, 6]],
    foes: [["emberlord", 9, 4], ["brute", 8, 2], ["brute", 8, 6],
           ["wraith", 10, 1], ["wraith", 10, 7], ["spitter", 10, 4],
           ["husk", 7, 4], ["husk", 9, 0]],
  },
];

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return "#";
  return map.grid[y][x];
}

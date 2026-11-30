/* global module */
/* Gem Drop levels. goal: score target · collect [[color, count]…] · jelly (clear every jelly square).
 * mask rows: "." cell · "#" no cell · "j" jelly · "J" double jelly. stars: score for ★★ and ★★★. */
(function (root) {
  "use strict";
  const FULL = null;
  const L = [
    { moves: 20, colors: 5, goal: { type: "score", target: 2500 }, stars: [8500, 11500] },
    { moves: 18, colors: 5, goal: { type: "collect", items: [[0, 15], [2, 15]] }, stars: [12500, 20000] },
    { moves: 20, colors: 5, goal: { type: "jelly" }, mask: ["........", "........", "..jjjj..", "..jjjj..", "..jjjj..", "..jjjj..", "........", "........"], stars: [12500, 19000] },
    { moves: 22, colors: 5, goal: { type: "score", target: 6000 }, mask: ["##....##", "#......#", "........", "........", "........", "........", "#......#", "##....##"], stars: [10500, 14000] },
    { moves: 20, colors: 5, goal: { type: "collect", items: [[1, 20], [3, 20], [4, 20]] }, stars: [16000, 23500] },
    { moves: 30, colors: 5, goal: { type: "jelly" }, mask: ["jjjjjjjj", "j......j", "j......j", "j......j", "j......j", "j......j", "j......j", "jjjjjjjj"], stars: [21000, 34000] },
    { moves: 20, colors: 6, goal: { type: "score", target: 5000 }, stars: [8500, 12000] },
    { moves: 25, colors: 6, goal: { type: "collect", items: [[5, 18], [0, 18]] }, mask: ["...##...", "........", "........", "#......#", "#......#", "........", "........", "...##..."], stars: [13000, 17000] },
    { moves: 38, colors: 5, goal: { type: "jelly" }, mask: ["JJ....JJ", "JJ....JJ", "........", "...jj...", "...jj...", "........", "JJ....JJ", "JJ....JJ"], stars: [35500, 52000] },
    { moves: 18, colors: 5, goal: { type: "score", target: 8000 }, mask: ["........", ".######.", "........", "........", "........", "........", ".######.", "........"], stars: [9000, 12000] },
    { moves: 28, colors: 6, goal: { type: "collect", items: [[1, 25], [2, 25], [3, 25]] }, stars: [15500, 24500] },
    { moves: 40, colors: 6, goal: { type: "jelly" }, mask: ["jjjjjjjj", "jjjjjjjj", "........", "........", "........", "........", "jjjjjjjj", "jjjjjjjj"], stars: [17500, 33000] },
    { moves: 24, colors: 6, goal: { type: "score", target: 10000 }, mask: ["#......#", "#......#", "#......#", "........", "........", "#......#", "#......#", "#......#"], stars: [11500, 16500] },
    { moves: 22, colors: 5, goal: { type: "collect", items: [[0, 30], [4, 30]] }, mask: ["##....##", "##....##", "........", "........", "........", "........", "##....##", "##....##"], stars: [19000, 27000] },
    { moves: 38, colors: 6, goal: { type: "jelly" }, mask: ["j......j", ".j....j.", "..j..j..", "...JJ...", "...JJ...", "..j..j..", ".j....j.", "j......j"], stars: [21500, 30500] },
    { moves: 24, colors: 6, goal: { type: "score", target: 12000 }, stars: [13000, 17000] },
    { moves: 29, colors: 6, goal: { type: "collect", items: [[0, 25], [1, 25], [2, 25], [3, 25]] }, stars: [16000, 21500] },
    { moves: 46, colors: 6, goal: { type: "jelly" }, mask: ["jjj##jjj", "jjj##jjj", "jjj..jjj", "........", "........", "jjj..jjj", "jjj##jjj", "jjj##jjj"], stars: [18500, 26000] },
    { moves: 26, colors: 6, goal: { type: "score", target: 9500 }, mask: ["...##...", "...##...", "........", "##....##", "##....##", "........", "...##...", "...##..."], stars: [10500, 14000] },
    { moves: 30, colors: 6, goal: { type: "collect", items: [[2, 24], [5, 24]] }, mask: ["#......#", "........", "..#..#..", "........", "........", "..#..#..", "........", "#......#"], stars: [12500, 17000] },
    { moves: 42, colors: 6, goal: { type: "jelly" }, mask: ["jjjjjjjj", "j......j", "j.JJJJ.j", "j.J..J.j", "j.J..J.j", "j.JJJJ.j", "j......j", "jjjjjjjj"], stars: [22500, 32500] },
    { moves: 26, colors: 6, goal: { type: "score", target: 10500 }, mask: ["........", "#......#", "##....##", "###..###", "###..###", "##....##", "#......#", "........"], stars: [10500, 14000] },
    { moves: 28, colors: 6, goal: { type: "collect", items: [[0, 24], [1, 24], [3, 24], [4, 24]] }, stars: [18000, 24000] },
    { moves: 48, colors: 6, goal: { type: "jelly" }, mask: ["jjjjjjjj", "jJJJJJJj", "jJ####Jj", "jJ#..#Jj", "jJ#..#Jj", "jJ####Jj", "jJJJJJJj", "jjjjjjjj"], stars: [15500, 19500] },
    // ---- Frozen Caves: ice locks a gem in place until it's matched ----
    { moves: 20, colors: 5, goal: { type: "ice" }, mask: ["........", "........", "........", "iiiiiiii", "........", "........", "........", "........"], stars: [16000, 21500] },
    { moves: 22, colors: 5, goal: { type: "collect", items: [[2, 20], [4, 20]] }, mask: ["ii....ii", "i......i", "........", "........", "........", "........", "i......i", "ii....ii"], stars: [15000, 23000] },
    { moves: 26, colors: 5, goal: { type: "ice" }, mask: ["........", "........", ".i.i.i.i", "i.i.i.i.", ".i.i.i.i", "i.i.i.i.", "........", "........"], stars: [25500, 33500] },
    { moves: 22, colors: 6, goal: { type: "score", target: 7000 }, mask: ["........", ".iiiiii.", ".i....i.", ".i....i.", ".i....i.", ".i....i.", ".iiiiii.", "........"], stars: [10000, 14000] },
    { moves: 28, colors: 5, goal: { type: "ice" }, mask: ["........", "........", "..IIII..", "..IIII..", "..IIII..", "..IIII..", "........", "........"], stars: [23500, 38500] },
    { moves: 32, colors: 5, goal: { type: "jelly" }, mask: ["jjjjjjjj", "jjjjjjjj", "........", "..iiii..", "..iiii..", "........", "jjjjjjjj", "jjjjjjjj"], stars: [27000, 41000] },
    { moves: 24, colors: 6, goal: { type: "collect", items: [[0, 18], [3, 18], [5, 18]] }, mask: ["i......i", ".i....i.", "..i..i..", "...ii...", "...ii...", "..i..i..", ".i....i.", "i......i"], stars: [13000, 18000] },
    { moves: 34, colors: 5, goal: { type: "ice" }, mask: ["........", "........", "........", "........", "........", "iiiiiiii", "iiiiiiii", "iiiiiiii"], stars: [30000, 40000] },
    { moves: 30, colors: 6, goal: { type: "score", target: 10000 }, mask: ["##....##", "#......#", "..iiii..", "..i##i..", "..i##i..", "..iiii..", "#......#", "##....##"], stars: [11000, 16000] },
    { moves: 32, colors: 5, goal: { type: "ice" }, mask: ["i......i", "........", "..i..i..", "...II...", "...II...", "..i..i..", "........", "i......i"], stars: [24000, 37500] },
    { moves: 30, colors: 6, goal: { type: "collect", items: [[1, 22], [2, 22], [4, 22], [5, 22]] }, mask: ["........", "iiiiiiii", "........", "........", "........", "........", "iiiiiiii", "........"], stars: [15500, 21500] },
    { moves: 44, colors: 5, goal: { type: "ice" }, mask: ["iiiiiiii", "i......i", "i.IIII.i", "i.I..I.i", "i.I..I.i", "i.IIII.i", "i......i", "iiiiiiii"], stars: [38500, 52000] },
  ];
  void FULL;
  if (typeof module !== "undefined" && module.exports) module.exports = L;
  else root.GEM_LEVELS = L;
})(typeof window !== "undefined" ? window : globalThis);

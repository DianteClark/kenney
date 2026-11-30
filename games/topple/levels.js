/* Topple levels. Design space is 1920×1080 with the ground top at GY = 950.
 * Pieces: s 70×70 · h 140×70 · H 220×70 · v 70×140 · b 140×140 · w 220×140 · V 70×220 · t 140×220 · o ball
 * b.block(mat, size, x, bottom) returns the piece's top y; b.alien(color, kind, x, bottom).
 * Helpers: frame(mat, plankMat, x, bottom, pillar = "v") → two pillars + plank on top, returns top. */
(function () {
  "use strict";
  const GY = 950;
  const frame = (b, mat, plank, x, bottom, pillar) => {
    const ph = b.block(mat, pillar || "v", x - 75, bottom);
    b.block(mat, pillar || "v", x + 75, bottom);
    return b.block(plank, "H", x, ph);
  };

  window.TOPPLE_LEVELS = [
    { name: "Knock Knock", theme: "grass", ammo: ["wood", "wood", "wood"], build(b) {
      const t = frame(b, "wood", "wood", 1400, GY);
      b.alien("green", "round", 1400, GY);
      b.alien("green", "square", 1400, t);
    } },
    { name: "Glass Jaw", theme: "grass", ammo: ["wood", "wood", "wood"], build(b) {
      const a = frame(b, "glass", "wood", 1250, GY);
      const c = frame(b, "glass", "wood", 1560, GY);
      b.block("glass", "s", 1250, a);
      b.alien("pink", "round", 1250, GY);
      b.alien("pink", "round", 1560, GY);
      b.alien("blue", "square", 1560, c);
    } },
    { name: "Treehouse", theme: "grass", ammo: ["wood", "wood", "stone"], build(b) {
      const f1 = frame(b, "wood", "wood", 1450, GY);
      const f2 = frame(b, "wood", "wood", 1450, f1);
      const f3 = frame(b, "glass", "wood", 1450, f2);
      b.alien("green", "round", 1450, GY);
      b.alien("beige", "round", 1450, f1);
      b.alien("yellow", "square", 1450, f2);
      b.block("glass", "s", 1450, f3);
    } },
    { name: "Stone Wall", theme: "desert", ammo: ["wood", "stone", "stone"], build(b) {
      let y = b.block("stone", "b", 1150, GY); b.block("stone", "b", 1150, y);
      const f = frame(b, "wood", "wood", 1460, GY);
      const g = frame(b, "wood", "stone", 1460, f);
      b.alien("beige", "round", 1460, GY);
      b.alien("beige", "square", 1460, f);
      b.alien("yellow", "suit", 1460, g);
    } },
    { name: "Kaboom", theme: "desert", ammo: ["wood", "wood"], build(b) {
      const t = frame(b, "stone", "stone", 1450, GY);
      b.block("explosive", "s", 1450, GY);
      b.block("explosive", "s", 1400, t);
      b.alien("blue", "round", 1495, t);
      b.alien("pink", "square", 1290, GY);
      b.alien("green", "round", 1610, GY);
    } },
    { name: "Pyramid", theme: "desert", ammo: ["stone", "wood", "bomb"], build(b) {
      const row = (n, y, mat) => { let top = y; for (let i = 0; i < n; i++) top = b.block(mat, "b", 1450 + (i - (n - 1) / 2) * 150, y); return top; };
      const r1 = row(4, GY, "stone");
      const r2 = row(3, r1, "wood");
      const r3 = row(2, r2, "wood");
      b.block("glass", "b", 1450, r3);
      b.alien("yellow", "round", 1340, r3);
      b.alien("yellow", "round", 1560, r3);
      b.alien("beige", "square", 1263, r2);
      b.alien("beige", "square", 1637, r2);
    } },
    { name: "Shroom Castle", theme: "shroom", ammo: ["bomb", "stone", "wood"], build(b) {
      const f1 = frame(b, "metal", "metal", 1400, GY);
      const f2 = frame(b, "glass", "glass", 1400, f1);
      b.block("glass", "s", 1400, f2);
      b.alien("pink", "suit", 1400, GY);
      b.alien("blue", "round", 1400, f1);
      const g1 = frame(b, "wood", "glass", 1680, GY);
      b.alien("green", "round", 1680, GY);
      b.alien("green", "square", 1680, g1);
    } },
    { name: "Powder Keg", theme: "shroom", ammo: ["wood", "wood", "stone"], build(b) {
      const f = frame(b, "metal", "metal", 1500, GY, "V");
      b.block("explosive", "s", 1500, GY);
      const top = b.block("explosive", "s", 1500, f);
      b.alien("beige", "suit", 1500, top);
      b.alien("yellow", "round", 1320, GY);
      b.alien("yellow", "round", 1680, GY);
      b.block("glass", "V", 1250, GY);
    } },
    { name: "Twin Towers", theme: "shroom", ammo: ["stone", "stone", "bomb"], build(b) {
      [1280, 1620].forEach((x, i) => {
        const f1 = frame(b, i ? "stone" : "wood", "wood", x, GY);
        const f2 = frame(b, "wood", "wood", x, f1);
        const f3 = frame(b, "glass", "stone", x, f2);
        b.alien(i ? "blue" : "pink", "round", x, f1);
        b.alien(i ? "blue" : "pink", "square", x, f3);
      });
      b.alien("green", "suit", 1450, GY);
    } },
    { name: "Ice Palace", theme: "land", ammo: ["wood", "wood", "wood", "wood"], build(b) {
      const f1 = frame(b, "glass", "glass", 1300, GY, "V");
      const f2 = frame(b, "glass", "glass", 1600, GY, "V");
      const top = b.block("glass", "w", 1450, f1);
      b.alien("blue", "round", 1300, GY); b.alien("blue", "round", 1600, GY);
      b.alien("pink", "square", 1235, f1);
      b.alien("pink", "square", 1665, f2);
      b.alien("yellow", "round", 1450, top);
    } },
    { name: "Fortress", theme: "land", ammo: ["stone", "bomb", "bomb"], build(b) {
      b.block("metal", "t", 1120, GY);
      const f1 = frame(b, "stone", "metal", 1420, GY);
      const f2 = frame(b, "stone", "stone", 1420, f1);
      b.block("explosive", "s", 1420, f1);
      b.alien("beige", "suit", 1420, GY);
      b.alien("yellow", "suit", 1420, f2);
      const g = frame(b, "wood", "wood", 1700, GY);
      b.alien("green", "round", 1700, GY);
      b.alien("green", "square", 1700, g);
    } },
    { name: "The Citadel", theme: "land", ammo: ["stone", "bomb", "stone", "bomb"], build(b) {
      const base = b.block("metal", "w", 1450, GY);
      const f1 = frame(b, "stone", "metal", 1450, base);
      const f2 = frame(b, "glass", "stone", 1450, f1);
      const f3 = frame(b, "wood", "wood", 1450, f2);
      b.alien("pink", "suit", 1450, base);
      b.alien("blue", "suit", 1450, f1);
      b.alien("yellow", "square", 1450, f2);
      b.alien("green", "round", 1450, f3);
      b.block("explosive", "s", 1235, GY); b.block("explosive", "s", 1665, GY);
      b.alien("beige", "round", 1180, GY); b.alien("beige", "round", 1720, GY);
    } },
    // ---- Twilight ----
    { name: "Lantern Row", theme: "dusk", ammo: ["wood", "stone", "wood"], build(b) {
      const a = frame(b, "wood", "glass", 1180, GY);
      const c = frame(b, "stone", "wood", 1450, GY);
      const d = frame(b, "glass", "wood", 1720, GY);
      b.alien("green", "round", 1180, a);
      b.alien("blue", "square", 1450, c);
      b.alien("pink", "round", 1720, d);
    } },
    { name: "Seesaw", theme: "dusk", ammo: ["stone", "wood", "bomb"], build(b) {
      const base = b.block("stone", "b", 1450, GY);
      const plank = b.block("wood", "H", 1450, base);
      const s1 = b.block("wood", "s", 1370, plank), s2 = b.block("wood", "s", 1530, plank);
      b.alien("yellow", "round", 1370, s1);
      b.alien("yellow", "round", 1530, s2);
      b.block("explosive", "s", 1640, GY);
      b.alien("beige", "square", 1730, GY);
    } },
    { name: "Glasshouse", theme: "dusk", ammo: ["wood", "wood", "wood"], build(b) {
      const f1 = frame(b, "glass", "glass", 1300, GY);
      const f2 = frame(b, "glass", "glass", 1600, GY);
      const top = b.block("glass", "w", 1450, Math.min(f1, f2));
      b.alien("pink", "round", 1300, GY);
      b.alien("pink", "round", 1600, GY);
      b.alien("blue", "suit", 1450, top);
    } },
    { name: "Iron Bridge", theme: "dusk", ammo: ["stone", "bomb", "stone"], build(b) {
      const l = b.block("metal", "V", 1230, GY);
      b.block("metal", "V", 1450, GY); b.block("metal", "V", 1670, GY);
      const deck = b.block("stone", "H", 1340, l);
      b.block("stone", "H", 1560, l);
      b.alien("green", "suit", 1340, deck);
      b.alien("green", "suit", 1560, deck);
      b.block("explosive", "s", 1340, GY);
      b.alien("beige", "round", 1560, GY);
    } },
    { name: "Stacked Deck", theme: "dusk", ammo: ["stone", "stone", "bomb", "wood"], build(b) {
      let y = GY;
      ["stone", "wood", "glass", "wood"].forEach((m, k) => {
        y = frame(b, m, k % 2 ? "stone" : "wood", 1450, y);
        b.alien(["pink", "blue", "yellow", "green"][k], k % 2 ? "square" : "round", 1450, y);
      });
      b.block("explosive", "s", 1450, GY);
    } },
    { name: "Midnight Keep", theme: "dusk", ammo: ["bomb", "stone", "bomb", "stone"], build(b) {
      const base = b.block("metal", "w", 1450, GY);
      const f1 = frame(b, "metal", "stone", 1450, base, "V");
      const f2 = frame(b, "stone", "glass", 1450, f1);
      b.alien("beige", "suit", 1450, base);
      b.alien("blue", "suit", 1450, f1);
      b.alien("pink", "round", 1450, f2);
      const t1 = frame(b, "wood", "wood", 1150, GY);
      const t2 = frame(b, "wood", "wood", 1750, GY);
      b.alien("yellow", "square", 1150, t1);
      b.alien("yellow", "square", 1750, t2);
      b.block("explosive", "s", 1290, GY); b.block("explosive", "s", 1610, GY);
    } },
  ];
  window.TOPPLE_GY = GY;
})();

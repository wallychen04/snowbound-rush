"use strict";

// Route-themed caves/tunnels:
//   ridge  霜脊山道: alpine ice-crystal cave
//   valley 落日沙海: ancient desert temple tomb with fluted columns, carved sandstone blocks & flaming braziers
//   summit 星海萤境: alien bioluminescent crystal cavern with neon energy conduits & plasma floor
const snowCaveScenes = (() => {
  const texture = document.createElement("img");
  texture.decoding = "async";
  texture.src = "environment/ice-cave.webp";
  const muralCache = new Map();
  const haloCache = new Map();

  function haloSprite(inner, mid, outer) {
    const key = inner + "|" + mid + "|" + outer;
    if (haloCache.has(key)) return haloCache.get(key);
    const sheet = document.createElement("canvas");
    sheet.width = 96;
    sheet.height = 96;
    const g = sheet.getContext("2d");
    const grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    grad.addColorStop(0, inner);
    if (mid) grad.addColorStop(.5, mid);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, 96, 96);
    haloCache.set(key, sheet);
    return sheet;
  }

  function applyEntranceFade(wall, w, h) {
    const mask = wall.createLinearGradient(0, 0, w, 0);
    mask.addColorStop(0, "#ffffff00");
    mask.addColorStop(.075, "#ffffff9a");
    mask.addColorStop(.19, "#ffffff");
    mask.addColorStop(.81, "#ffffff");
    mask.addColorStop(.925, "#ffffff9a");
    mask.addColorStop(1, "#ffffff00");
    wall.globalCompositeOperation = "destination-in";
    wall.fillStyle = mask;
    wall.fillRect(0, 0, w, h);
    wall.globalCompositeOperation = "source-over";
  }

  function buildRidgeWall(w, h, ready) {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    const wall = sheet.getContext("2d");
    wall.fillStyle = "#2c4357";
    wall.fillRect(0, 0, w, h);
    if (ready) {
      wall.globalAlpha = .8;
      wall.drawImage(texture, 0, 0, w, h);
      wall.globalAlpha = 1;
    }
    const shadows = wall.createLinearGradient(0, 0, 0, h);
    shadows.addColorStop(0, "#111b2a");
    shadows.addColorStop(.57, "#23384c33");
    shadows.addColorStop(1, "#1c2b3d99");
    wall.fillStyle = shadows;
    wall.fillRect(0, 0, w, h);
    for (const x of [0, w]) {
      const light = wall.createRadialGradient(x, h * .71, 3, x, h * .71, w * .31);
      light.addColorStop(0, "#d0edffea");
      light.addColorStop(.42, "#a9c9df69");
      light.addColorStop(1, "#a9c9df00");
      wall.fillStyle = light;
      wall.fillRect(0, 0, w, h);
    }
    applyEntranceFade(wall, w, h);
    return sheet;
  }

  function buildDesertWall(w, h) {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    const wall = sheet.getContext("2d");
    const base = wall.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, "#2b120b");
    base.addColorStop(.38, "#592818");
    base.addColorStop(.82, "#783a20");
    base.addColorStop(1, "#3d1a0f");
    wall.fillStyle = base;
    wall.fillRect(0, 0, w, h);
    // Carved sandstone masonry courses.
    wall.strokeStyle = "rgba(42,16,8,.42)";
    wall.lineWidth = 2;
    for (let row = 0; row < 10; row++) {
      const y = row * (h / 10);
      wall.beginPath();
      wall.moveTo(0, y);
      wall.lineTo(w, y);
      wall.stroke();
      const shift = (row % 2) * 55;
      for (let x = shift; x < w; x += 110) {
        wall.beginPath();
        wall.moveTo(x, y);
        wall.lineTo(x, y + h / 10);
        wall.stroke();
      }
    }
    // Fluted sandstone temple columns & golden frieze band.
    wall.fillStyle = "rgba(245,190,95,.22)";
    wall.fillRect(0, h * .34, w, 14);
    for (let x = 130; x < w - 100; x += 210) {
      const col = wall.createLinearGradient(x - 24, 0, x + 24, 0);
      col.addColorStop(0, "#3b180e");
      col.addColorStop(.35, "#9c512b");
      col.addColorStop(.65, "#6b311a");
      col.addColorStop(1, "#2b110a");
      wall.fillStyle = col;
      wall.fillRect(x - 24, 0, 48, h);
      // Warm torchlight glow on the wall beside each pillar.
      const glow = wall.createRadialGradient(x, h * .52, 4, x, h * .52, 120);
      glow.addColorStop(0, "rgba(255,190,85,.42)");
      glow.addColorStop(.5, "rgba(230,115,45,.16)");
      glow.addColorStop(1, "rgba(230,115,45,0)");
      wall.fillStyle = glow;
      wall.fillRect(x - 120, h * .52 - 120, 240, 240);
    }
    // Bright desert sunlight pouring into both tomb entrances.
    for (const x of [0, w]) {
      const light = wall.createRadialGradient(x, h * .71, 4, x, h * .71, w * .31);
      light.addColorStop(0, "rgba(255,222,145,.88)");
      light.addColorStop(.45, "rgba(245,155,75,.36)");
      light.addColorStop(1, "rgba(245,155,75,0)");
      wall.fillStyle = light;
      wall.fillRect(0, 0, w, h);
    }
    applyEntranceFade(wall, w, h);
    return sheet;
  }

  function buildAlienWall(w, h) {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    const wall = sheet.getContext("2d");
    const base = wall.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, "#070921");
    base.addColorStop(.45, "#141c4a");
    base.addColorStop(.85, "#1b2c63");
    base.addColorStop(1, "#0b1030");
    wall.fillStyle = base;
    wall.fillRect(0, 0, w, h);
    // Glowing alien hexagonal energy ribs & conduits spanning the cavern.
    for (let x = 140; x < w - 100; x += 190) {
      wall.strokeStyle = "rgba(95,245,240,.28)";
      wall.lineWidth = 4;
      wall.beginPath();
      wall.moveTo(x - 36, h);
      wall.lineTo(x - 52, h * .45);
      wall.lineTo(x, h * .12);
      wall.lineTo(x + 52, h * .45);
      wall.lineTo(x + 36, h);
      wall.stroke();
      const glow = wall.createRadialGradient(x, h * .48, 4, x, h * .48, 130);
      glow.addColorStop(0, x % 380 === 140 ? "rgba(90,250,245,.34)" : "rgba(215,115,255,.32)");
      glow.addColorStop(1, "rgba(90,250,245,0)");
      wall.fillStyle = glow;
      wall.fillRect(x - 130, h * .48 - 130, 260, 260);
    }
    // Horizontal glowing energy veins.
    for (const [yFrac, color] of [[.36, "rgba(110,250,245,.32)"], [.58, "rgba(220,125,255,.28)"]]) {
      wall.strokeStyle = color;
      wall.lineWidth = 2.5;
      wall.beginPath();
      for (let x = 0; x <= w; x += 40) {
        const y = h * yFrac + Math.sin(x * .02) * 14;
        if (x === 0) wall.moveTo(x, y);
        else wall.lineTo(x, y);
      }
      wall.stroke();
    }
    // Bioluminescent portal glow at both entrances.
    for (const x of [0, w]) {
      const light = wall.createRadialGradient(x, h * .71, 4, x, h * .71, w * .31);
      light.addColorStop(0, "rgba(130,250,255,.8)");
      light.addColorStop(.45, "rgba(175,115,255,.32)");
      light.addColorStop(1, "rgba(130,250,255,0)");
      wall.fillStyle = light;
      wall.fillRect(0, 0, w, h);
    }
    applyEntranceFade(wall, w, h);
    return sheet;
  }

  function caveWall(route) {
    const ready = route === "ridge" && texture.complete && texture.naturalWidth > 0;
    const key = route + (ready ? "-tex" : "");
    if (muralCache.has(key)) return muralCache.get(key);
    const sheet = route === "valley" ? buildDesertWall(1360, 580)
      : route === "summit" ? buildAlienWall(1360, 580)
      : buildRidgeWall(1360, 580, ready);
    muralCache.set(key, sheet);
    return sheet;
  }

  function outline(paint, points) {
    paint.beginPath();
    paint.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) paint.lineTo(points[i][0], points[i][1]);
    paint.closePath();
  }

  function paintShape(paint, points, fill) {
    outline(paint, points);
    paint.fillStyle = fill;
    paint.fill();
  }

  function strokeLine(paint, points, color, width) {
    paint.beginPath();
    paint.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) paint.lineTo(points[i][0], points[i][1]);
    paint.strokeStyle = color;
    paint.lineWidth = width;
    paint.lineCap = "round";
    paint.stroke();
  }

  function clipCorridor(paint, scene) {
    outline(paint, [...scene.ceiling, ...scene.floor.slice().reverse()]);
    paint.clip();
  }

  function paintWallTexture(paint, scene, alpha) {
    if (!texture.complete || !texture.naturalWidth) return;
    paint.save();
    paint.globalAlpha *= alpha;
    paint.drawImage(texture, scene.left, scene.anchor - scene.h * 1.07,
      scene.right - scene.left, scene.h * 1.43);
    paint.restore();
  }

  function drawInteriorProp(paint, crystal, route, elapsed, index) {
    const { x, y, size } = crystal;
    if (route === "valley") {
      // Flaming bronze temple brazier casting warm flickering firelight.
      const flicker = .82 + .18 * Math.sin((elapsed || 0) * 9 + index * 2.1);
      const r = size * 2.6 * flicker;
      const sprite = haloSprite("rgba(255,200,90,.48)", "rgba(240,105,35,.18)", "rgba(240,105,35,0)");
      paint.drawImage(sprite, x - r, y - size * .65 - r, r * 2, r * 2);
      // Bronze tripod pedestal + bowl.
      paintShape(paint, [[x - size * .32, y], [x - size * .16, y - size * .42],
        [x + size * .16, y - size * .42], [x + size * .32, y]], "#784220");
      paintShape(paint, [[x - size * .42, y - size * .56], [x + size * .42, y - size * .56],
        [x + size * .26, y - size * .38], [x - size * .26, y - size * .38]], "#c98b3c");
      // Flickering flame tongues.
      paintShape(paint, [[x - size * .26, y - size * .56], [x, y - size * (1.15 * flicker)],
        [x + size * .26, y - size * .56]], "#ff7b24");
      paintShape(paint, [[x - size * .14, y - size * .56], [x, y - size * (.92 * flicker)],
        [x + size * .14, y - size * .56]], "#ffea85");
      return;
    }
    if (route === "summit") {
      // Dual-tone glowing cyan & magenta alien crystal cluster.
      const pulse = .75 + .25 * Math.sin((elapsed || 0) * 3.2 + index * 1.7);
      const r = size * 2.8;
      const sprite = index % 2
        ? haloSprite("rgba(100,252,245,.45)", null, "rgba(100,252,245,0)")
        : haloSprite("rgba(225,120,255,.45)", null, "rgba(225,120,255,0)");
      const prev = paint.globalAlpha;
      paint.globalAlpha = prev * pulse;
      paint.drawImage(sprite, x - r, y - size * .45 - r, r * 2, r * 2);
      paint.globalAlpha = prev;
      paintShape(paint, [[x - size * .48, y], [x - size * .26, y - size * .85],
        [x + size * .12, y - size * .5], [x + size * .32, y]], "#b86eff");
      paintShape(paint, [[x + size * .02, y], [x + size * .24, y - size * 1.15],
        [x + size * .54, y - size * .75], [x + size * .46, y]], "#78faff");
      paintShape(paint, [[x + size * .24, y - size * 1.15], [x + size * .46, y],
        [x + size * .68, y - size * .14], [x + size * .54, y - size * .75]], "#3b8fd9");
      return;
    }
    // Alpine ice crystal.
    const r = size * 2.3;
    const sprite = haloSprite("#8fdbff41", null, "#a1f6ff00");
    paint.drawImage(sprite, x - r, y - size * .3 - r, r * 2, r * 2);
    paintShape(paint, [[x - size * .46, y], [x - size * .22, y - size * .76],
      [x + size * .25, y - size * .43], [x + size * .40, y + size * .03]], "#4b87aa");
    paintShape(paint, [[x + size * .07, y], [x + size * .26, y - size],
      [x + size * .53, y - size * .7], [x + size * .48, y]], "#a8e1fa");
    paintShape(paint, [[x + size * .27, y - size], [x + size * .48, y],
      [x + size * .65, y - size * .12], [x + size * .53, y - size * .7]], "#5486b4");
  }

  function backdrop(paint, scene) {
    if (scene.ceiling.length < 2) return;
    const route = scene.route ?? "ridge";
    paint.save();
    paint.globalAlpha *= scene.opacity;
    clipCorridor(paint, scene);
    const { left, right, h, anchor } = scene;
    paint.drawImage(caveWall(route), left, anchor - h * .94, right - left, h * 1.31);
    for (let i = 0; i < scene.crystals.length; i++) {
      drawInteriorProp(paint, scene.crystals[i], route, scene.elapsed, i);
    }
    paint.restore();

    paint.save();
    paint.globalAlpha *= scene.opacity;
    const roof = [...scene.upper, ...scene.ceiling.slice().reverse()];
    outline(paint, roof);
    paint.clip();
    const stone = paint.createLinearGradient(0, anchor - h * .7, 0, anchor - h * .2);
    if (route === "valley") {
      stone.addColorStop(0, "#d98b48");
      stone.addColorStop(.55, "#9c4a26");
      stone.addColorStop(1, "#451c10");
    } else if (route === "summit") {
      stone.addColorStop(0, "#243b73");
      stone.addColorStop(.58, "#171f4d");
      stone.addColorStop(1, "#090d26");
    } else {
      stone.addColorStop(0, "#526475");
      stone.addColorStop(.62, "#34495e");
      stone.addColorStop(1, "#152234");
    }
    paint.fillStyle = stone;
    paint.fillRect(left, anchor - h * 2, right - left, h * 3);
    if (route === "ridge") paintWallTexture(paint, scene, .68);
    const lip = scene.ceiling.map(([x, y]) => [x, y - 8.5]);
    paintShape(paint, [...lip, ...scene.ceiling.slice().reverse()],
      route === "valley" ? "#2e1209c0" : route === "summit" ? "#070a1fc8" : "#121d2bb5");
    strokeLine(paint, scene.upper,
      route === "valley" ? "#ffe9a8f0" : route === "summit" ? "#84fff4f0" : "#e8f6fff0", 4.6);
    strokeLine(paint, scene.ceiling,
      route === "valley" ? "#ffc96ec8" : route === "summit" ? "#df94ffd0" : "#9bd8ecc8", 3.1);
    paint.restore();
  }

  function floor(paint, scene) {
    const { left, right, floor, ice, h, anchor } = scene;
    const route = scene.route ?? "ridge";
    if (floor.length < 2) return;
    paint.save();
    paint.globalAlpha *= scene.opacity;
    const shade = paint.createLinearGradient(left, 0, right, 0);
    const tint = route === "valley" ? "#471e0f" : route === "summit" ? "#0c1233" : "#26364b";
    shade.addColorStop(0, tint + "00");
    shade.addColorStop(.16, tint + "83");
    shade.addColorStop(.84, tint + "83");
    shade.addColorStop(1, tint + "00");
    paintShape(paint, [...floor, [floor.at(-1)[0], anchor + h * 2], [floor[0][0], anchor + h * 2]], shade);
    if (ice.length > 1) {
      const color = paint.createLinearGradient(0, ice[0][1], 0, ice.at(-1)[1] + 22);
      if (route === "valley") {
        // Polished gilded marble / sunlit gold slide inside the desert tomb.
        color.addColorStop(0, "#ffe89ce5");
        color.addColorStop(.45, "#e39c3de8");
        color.addColorStop(1, "#9c561ed4");
      } else if (route === "summit") {
        // Glowing cyan-violet plasma warp strip inside the alien cavern.
        color.addColorStop(0, "#9efffae8");
        color.addColorStop(.45, "#59c4ffe8");
        color.addColorStop(1, "#7c4dffdb");
      } else {
        color.addColorStop(0, "#b9f1ffdf");
        color.addColorStop(.4, "#4ea0c4e5");
        color.addColorStop(1, "#638eacd1");
      }
      const thickness = ice.map(([x, y], i) => [x, y + (i === 0 || i === ice.length - 1 ? 2 : 14 + i % 3 * 1.5)]);
      paintShape(paint, [...ice, ...thickness.reverse()], color);
      strokeLine(paint, ice,
        route === "valley" ? "#fff4c2c8" : route === "summit" ? "#d6ffffd8" : "#d2f7ffa9", 2.4);
      const crack = route === "valley" ? "#fff0b5b5" : route === "summit" ? "#e3a6ffc8" : "#caefffb5";
      for (let i = 1; i < ice.length - 1; i += 2) {
        const [x, y] = ice[i];
        strokeLine(paint, [[x - 3, y + 4.5], [x + 4, y + 7], [x + 17, y + 9],
          [x + 13, y + 11.5]], crack, .85);
      }
    }
    paint.restore();
  }

  function connectingTracks(paint, scene) {
    const { top, assist, sign } = scene;
    const route = scene.route ?? "ridge";
    paint.save();
    paint.globalAlpha *= scene.opacity;
    if (top.length > 1) {
      const shoulder = top.map(([x, y]) => [x, y + (x > scene.right ? 9 : 14)]);
      const lower = top.map(([x, y]) => [x, y + (x > scene.right ? 15 : 23)]);
      paintShape(paint, [...top, ...lower.reverse()],
        route === "valley" ? "#8f4824c7" : route === "summit" ? "#1c285cc7" : "#607b90c7");
      paintShape(paint, [...top, ...shoulder.reverse()],
        route === "valley" ? "#f5c878" : route === "summit" ? "#284478" : "#e2edf3");
      strokeLine(paint, top,
        route === "valley" ? "#ffefc2" : route === "summit" ? "#72f5e6" : "#f6fbff", 3);
      const edge = top.map(([x, y]) => [x, y + 6]);
      strokeLine(paint, edge,
        route === "valley" ? "#c97a3ebb" : route === "summit" ? "#cf7dffbb" : "#9eb9c9bb", 1.25);
    }
    if (assist.length > 1) {
      const edge = assist.map(([x, y]) => [x, y + 7]);
      paintShape(paint, [...assist, ...edge.reverse()],
        route === "valley" ? "#e39542b5" : route === "summit" ? "#54d9f2a8" : "#79b8cdae");
      strokeLine(paint, assist,
        route === "valley" ? "#ffe9a8" : route === "summit" ? "#9efcff" : "#c9f2fa", 2.1);
      const chev = route === "valley" ? "#94351e" : route === "summit" ? "#d97dff" : "#3c7f98";
      for (let i = 2; i < assist.length; i += 3) {
        const [x, y] = assist[i];
        strokeLine(paint, [[x - 5, y + 2], [x + 1, y + 4], [x - 4, y + 6]], chev, 1.45);
      }
    }
    if (sign) {
      const [x, y] = sign;
      const pole = route === "valley" ? "#73391e" : route === "summit" ? "#5d74ba" : "#3a5c72";
      const board = route === "valley" ? "#8a291d" : route === "summit" ? "#1f1d59" : "#153b4a";
      const border = route === "valley" ? "#ffd98a" : route === "summit" ? "#8cffff" : "#a8f0ff";
      const text = route === "valley" ? "#fff2c2" : route === "summit" ? "#a8ffff" : "#ebfcff";
      const label = route === "valley" ? "上殿顶" : route === "summit" ? "上穹顶" : "上洞顶";
      strokeLine(paint, [[x, y], [x, y - 34]], pole, 3);
      const boardPts = [[x - 4, y - 37], [x + 48, y - 37], [x + 57, y - 28],
        [x + 48, y - 19], [x - 4, y - 19]];
      paintShape(paint, boardPts, board);
      outline(paint, boardPts);
      paint.strokeStyle = border;
      paint.lineWidth = 1.6;
      paint.stroke();
      paint.font = "800 12px system-ui, sans-serif";
      paint.textAlign = "left";
      paint.fillStyle = text;
      paint.fillText(label, x + 3, y - 24);
    }
    paint.restore();
  }

  return { backdrop, floor, clipCorridor, connectingTracks };
})();

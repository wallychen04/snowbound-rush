"use strict";

// Route-specific worlds. Each route is a distinct biome with its own sky, celestial bodies,
// layered landscape, trackside props, weather, ground palette, trail tint and chaser palette.
//   ridge  霜脊山道: bright alpine snow, cable car, monastery, prayer flags, mani cairns.
//   valley 落日沙海: sunlit golden desert, giant sun, pyramids, mesas, arches, palms, obelisks, sandstorm.
//   summit 星海萤境: alien nebula world, ringed planet, floating islands with light-falls, glowing mushrooms, levitating monoliths.
const snowWorlds = (() => {
  const TAU = Math.PI * 2;
  const rnd = (i) => {
    const m = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return m - Math.floor(m);
  };
  const wrap = (v, span) => ((v % span) + span) % span;
  const skyCache = new Map();
  const spriteCache = new Map();

  const palettes = {
    ridge: {
      snow: ["#f4faff", "#e1ecf5", "#b7ccdc"],
      line: "#5c8ca6",
      lip: "#ffffff96",
      ripple: "#6588a828",
      highlight: "#ffffffa6",
      fleckA: "#5f7e9c2e",
      fleckB: "#ffffff8a",
      trackDark: "#4d8ea660",
      trackLight: "#ffffffd8",
      spray: "#def7fb",
      chaser: ["#f8fdff", "#e9f7fb", "#7da9ba"],
      fog: "214,232,246",
      powderAlpha: .65
    },
    valley: {
      snow: ["#f0d49c", "#ce9052", "#8c4d29"],
      line: "#fff2c2",
      lip: "#fff4cc72",
      ripple: "#7a3d1a2c",
      highlight: "#fff3cc74",
      fleckA: "#7339182e",
      fleckB: "#ffe9ad60",
      trackDark: "#7538176e",
      trackLight: "#fff2c6c0",
      spray: "#f5d79b",
      chaser: ["#ffd996", "#e69a4e", "#944922"],
      fog: "248,188,128",
      powderAlpha: .20
    },
    summit: {
      snow: ["#20315c", "#141f42", "#0b1129"],
      line: "#86f2ff",
      lip: "#7de6ff44",
      ripple: "#5892c424",
      highlight: "#9cd6f532",
      fleckA: "#6aa8d628",
      fleckB: "#b59ef530",
      trackDark: "#38b6ff66",
      trackLight: "#a6ffffcc",
      spray: "#8ef4ff",
      chaser: ["#b88cff", "#5c4de0", "#1e1a66"],
      fog: "95,130,200",
      powderAlpha: .10
    }
  };

  function plane(width, height) {
    const sheet = document.createElement("canvas");
    sheet.width = Math.max(1, Math.round(width));
    sheet.height = Math.max(1, Math.round(height));
    return sheet;
  }

  function noise(x, seed) {
    const i = Math.floor(x);
    const f = x - i;
    const a = rnd(i + seed * 57.31);
    const b = rnd(i + 1 + seed * 57.31);
    return a + (b - a) * f * f * (3 - 2 * f);
  }

  function fbm(x, seed, octaves = 4) {
    let value = 0;
    let amp = .5;
    let freq = 1;
    for (let o = 0; o < octaves; o++) {
      value += noise(x * freq, seed + o * 13.7) * amp;
      amp *= .5;
      freq *= 2.03;
    }
    return value / (1 - Math.pow(.5, octaves));
  }

  function ridged(x, seed, octaves = 4) {
    let value = 0;
    let amp = .55;
    let freq = 1;
    let total = 0;
    for (let o = 0; o < octaves; o++) {
      value += (1 - Math.abs(noise(x * freq, seed + o * 9.1) * 2 - 1)) * amp;
      total += amp;
      amp *= .5;
      freq *= 2.1;
    }
    return value / total;
  }

  function silhouette(ctx, w, h, offset, step, profile, fill) {
    const points = [];
    for (let x = -12; x <= w + step + 12; x += step) points.push([x, profile(x + offset)]);
    ctx.beginPath();
    ctx.moveTo(-12, h + 4);
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineTo(w + step + 12, h + 4);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    return points;
  }

  function rimLine(ctx, points, color, width) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  function glowSprite(color) {
    const key = "glow:" + color;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const sheet = plane(96, 96);
    const paint = sheet.getContext("2d");
    const g = paint.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, "rgba(" + color + ",1)");
    g.addColorStop(.45, "rgba(" + color + ",.42)");
    g.addColorStop(1, "rgba(" + color + ",0)");
    paint.fillStyle = g;
    paint.fillRect(0, 0, 96, 96);
    spriteCache.set(key, sheet);
    return sheet;
  }

  function glow(ctx, x, y, radius, color, alpha) {
    if (alpha <= .005 || radius <= .5) return;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    ctx.drawImage(glowSprite(color), x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = prev;
  }

  function puffSprite(tint) {
    const key = "puff" + tint;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const sheet = plane(256, 110);
    const paint = sheet.getContext("2d");
    for (let i = 0; i < 9; i++) {
      const x = 30 + i * 24 + (rnd(i + 3) - .5) * 14;
      const r = 26 + Math.sin(i / 8 * Math.PI) * 26 + rnd(i) * 8;
      const y = 78 - Math.sin(i / 8 * Math.PI) * 22;
      const g = paint.createRadialGradient(x - r * .2, y - r * .3, r * .1, x, y, r);
      g.addColorStop(0, "rgba(" + tint + ",.95)");
      g.addColorStop(.6, "rgba(" + tint + ",.7)");
      g.addColorStop(1, "rgba(" + tint + ",0)");
      paint.fillStyle = g;
      paint.beginPath();
      paint.arc(x, y, r, 0, TAU);
      paint.fill();
    }
    spriteCache.set(key, sheet);
    return sheet;
  }

  function cloudFloor(ctx, w, h, distance, t, tint, ascent) {
    if (ascent <= .01) return;
    ctx.save();
    ctx.globalAlpha = ascent;
    const floor = ctx.createLinearGradient(0, h * .6, 0, h);
    floor.addColorStop(0, "rgba(" + tint + ",0)");
    floor.addColorStop(.4, "rgba(" + tint + ",.75)");
    floor.addColorStop(1, "rgba(" + tint + ",1)");
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * .6, w, h * .4);
    const sprite = puffSprite(tint);
    for (let row = 0; row < 3; row++) {
      const span = w + 420;
      for (let i = 0; i < 7; i++) {
        const x = wrap(i * 190 + row * 77 - distance * (.04 + row * .03) - t * (6 + row * 4), span) - 210;
        const y = h * (.6 + row * .1) + Math.sin(t * .4 + i + row) * 4;
        ctx.drawImage(sprite, x, y, 320 + row * 60, 120 + row * 20);
      }
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* 落日沙海 · sunlit golden desert, pyramids, mesas, oasis & ruins     */
  /* ------------------------------------------------------------------ */

  function desertSky(w, h) {
    const key = "desert" + w + "x" + h;
    if (skyCache.has(key)) return skyCache.get(key);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const sheet = plane(w * ratio, h * ratio);
    const paint = sheet.getContext("2d");
    paint.scale(ratio, ratio);
    const sky = paint.createLinearGradient(0, 0, 0, h * .76);
    sky.addColorStop(0, "#4a2545");
    sky.addColorStop(.22, "#9c3d46");
    sky.addColorStop(.48, "#e36d3b");
    sky.addColorStop(.72, "#f7a84f");
    sky.addColorStop(1, "#ffe39c");
    paint.fillStyle = sky;
    paint.fillRect(0, 0, w, h);
    glow(paint, w * .62, h * .37, h * .68, "255,205,110", .55);
    glow(paint, w * .62, h * .37, h * .28, "255,244,195", .7);
    skyCache.set(key, sheet);
    return sheet;
  }

  function pyramid(ctx, x, base, width, height) {
    const peakX = x + width * .06;
    const peakY = base - height;
    // Sunlit right face (sun is to the right/center) and warm shaded left face.
    ctx.beginPath();
    ctx.moveTo(x - width * .5, base);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(x + width * .06, base);
    ctx.closePath();
    ctx.fillStyle = "#b55a34";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(x + width * .5, base);
    ctx.lineTo(x + width * .06, base);
    ctx.closePath();
    ctx.fillStyle = "#f2a957";
    ctx.fill();
    // Gilded capstone.
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX - width * .07, peakY + height * .14);
    ctx.lineTo(peakX + width * .07, peakY + height * .14);
    ctx.closePath();
    ctx.fillStyle = "#ffebb0";
    ctx.fill();
  }

  function sandstoneArch(ctx, x, base, width, height) {
    ctx.fillStyle = "#91412c";
    ctx.beginPath();
    ctx.moveTo(x - width * .5, base);
    ctx.lineTo(x - width * .42, base - height * .76);
    ctx.quadraticCurveTo(x, base - height * 1.12, x + width * .42, base - height * .74);
    ctx.lineTo(x + width * .5, base);
    ctx.lineTo(x + width * .24, base);
    ctx.quadraticCurveTo(x + width * .2, base - height * .64, x, base - height * .68);
    ctx.quadraticCurveTo(x - width * .2, base - height * .64, x - width * .24, base);
    ctx.closePath();
    ctx.fill();
    // Sunlit top rim.
    ctx.strokeStyle = "rgba(255,212,135,.65)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - width * .4, base - height * .76);
    ctx.quadraticCurveTo(x, base - height * 1.1, x + width * .4, base - height * .74);
    ctx.stroke();
  }

  function mesaProfile(x, seed, baseY, height) {
    const raw = fbm(x * .0038, seed, 3);
    // Quantize gently to create flat-topped desert mesas and stepped canyons.
    const stepped = raw > .6 ? .6 + (raw - .6) * .25 : raw < .34 ? raw * .6 : raw;
    return baseY - stepped * height;
  }

  function falcons(ctx, w, h, t) {
    ctx.strokeStyle = "rgba(92,34,26,.72)";
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    for (let k = 0; k < 3; k++) {
      const a = t * (.32 + k * .08) + k * 2.1;
      const x = w * (.22 + k * .26) + Math.cos(a) * 95;
      const y = h * (.16 + k * .05) + Math.sin(a) * 16;
      const flap = Math.sin(t * 7 + k * 2) * 2.5;
      const s = 8 - k * 1.2;
      ctx.beginPath();
      ctx.moveTo(x - s * 1.4, y - flap);
      ctx.quadraticCurveTo(x - s * .5, y - s * .45, x, y);
      ctx.quadraticCurveTo(x + s * .5, y - s * .45, x + s * 1.4, y - flap);
      ctx.stroke();
    }
  }

  function desertBackground(ctx, w, h, distance, t, horizon, ascent) {
    ctx.drawImage(desertSky(w, h), 0, 0, w, h);
    const sunX = w * .62;
    const sunY = h * .36 + horizon * .25;
    const sunR = h * .095;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, sunX, sunY, sunR * 2.4 + Math.sin(t * .9) * 6, "255,215,125", .45);
    ctx.restore();
    const disc = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    disc.addColorStop(0, "#fffbe0");
    disc.addColorStop(.55, "#ffd478");
    disc.addColorStop(1, "#ff9347");
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, TAU);
    ctx.fill();

    // Sunlit horizontal desert clouds drifting slowly.
    for (let i = 0; i < 8; i++) {
      const span = w + 760;
      const cx = wrap(rnd(i + 40) * span - t * (7 + i * 1.3) - distance * .012, span) - 380;
      const cy = h * (.1 + rnd(i + 50) * .28);
      const rx = w * (.14 + rnd(i + 60) * .16);
      const ry = h * (.007 + rnd(i + 70) * .01);
      ctx.fillStyle = "rgba(255,210,145,.38)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(255,242,195,.36)";
      ctx.beginPath();
      ctx.ellipse(cx + rx * .12, cy + ry * .5, rx * .65, ry * .42, 0, 0, TAU);
      ctx.fill();
    }
    falcons(ctx, w, h, t);

    const H = h + horizon;
    // Far flat-topped sandstone mesas.
    const farPts = silhouette(ctx, w, h, distance * .018, 16, (x) => mesaProfile(x, 11, H * .56, h * .24), "#bd5c3d");
    rimLine(ctx, farPts, "rgba(255,204,132,.55)", 1.3);

    // Ancient pyramids on the distant dune plain.
    const pOff = distance * .032;
    const pSpan = 980;
    const pFirst = Math.floor((pOff - 240) / pSpan);
    for (let p = pFirst; p <= pFirst + Math.ceil(w / pSpan) + 1; p++) {
      const wx = p * pSpan + 240 + rnd(p + 17) * 260;
      const x = wx - pOff;
      const base = H * .62;
      pyramid(ctx, x, base, 150 + rnd(p + 2) * 60, 88 + rnd(p + 5) * 44);
      pyramid(ctx, x + 98, base + 4, 96, 56);
    }

    // Sweeping mid golden sand dunes with sharp sunlit ridges.
    const midOff = distance * .065;
    const midLine = (x) => H * .64 - (Math.sin(x * .0052) * .5 + Math.sin(x * .0023 + 1.4) * .5 + 1) * h * .07;
    const midGrad = ctx.createLinearGradient(0, H * .5, 0, H * .75);
    midGrad.addColorStop(0, "#e89248");
    midGrad.addColorStop(1, "#a84c2c");
    const midPts = silhouette(ctx, w, h, midOff, 16, midLine, midGrad);
    rimLine(ctx, midPts, "rgba(255,224,155,.72)", 1.6);

    // Sandstone arches along the mid ridge.
    const aSpan = 1280;
    const aFirst = Math.floor((midOff - 160) / aSpan);
    for (let a = aFirst; a <= aFirst + Math.ceil(w / aSpan) + 1; a++) {
      const wx = a * aSpan + 520 + rnd(a + 31) * 320;
      const x = wx - midOff;
      if (x < -120 || x > w + 120) continue;
      sandstoneArch(ctx, x, midLine(wx) + 56, 112 + rnd(a) * 35, 84 + rnd(a + 3) * 24);
    }

    // Near terracotta dune bank.
    const nearOff = distance * .13;
    const nearLine = (x) => H * .72 - (Math.sin(x * .0065 + .8) * .5 + Math.cos(x * .0031) * .5 + 1) * h * .055;
    const nearGrad = ctx.createLinearGradient(0, H * .62, 0, h);
    nearGrad.addColorStop(0, "#cf7036");
    nearGrad.addColorStop(1, "#7d3520");
    const nearPts = silhouette(ctx, w, h, nearOff, 16, nearLine, nearGrad);
    rimLine(ctx, nearPts, "rgba(255,210,130,.65)", 1.3);

    // Warm desert heat haze near the horizon.
    const haze = ctx.createLinearGradient(0, H * .56, 0, h);
    haze.addColorStop(0, "rgba(255,196,118,0)");
    haze.addColorStop(1, "rgba(255,182,102,.32)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, H * .56, w, h);
    cloudFloor(ctx, w, h, distance, t, "255,212,155", ascent);
  }

  /* ------------------------------------------------------------------ */
  /* 星海萤境 · alien nebula, ringed planet, floating islands & flora    */
  /* ------------------------------------------------------------------ */

  function alienSky(w, h) {
    const key = "alien" + w + "x" + h;
    if (skyCache.has(key)) return skyCache.get(key);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const sheet = plane(w * ratio, h * ratio);
    const paint = sheet.getContext("2d");
    paint.scale(ratio, ratio);
    const sky = paint.createLinearGradient(0, 0, 0, h * .8);
    sky.addColorStop(0, "#05071c");
    sky.addColorStop(.3, "#141042");
    sky.addColorStop(.62, "#1c2c66");
    sky.addColorStop(1, "#1c4d73");
    paint.fillStyle = sky;
    paint.fillRect(0, 0, w, h);
    // Colorful cosmic nebula clouds.
    glow(paint, w * .24, h * .28, h * .46, "185,68,235", .28);
    glow(paint, w * .58, h * .22, h * .52, "45,215,220", .22);
    glow(paint, w * .82, h * .42, h * .42, "235,90,175", .2);
    for (let i = 0; i < 320; i++) {
      const x = rnd(i * 3 + 101) * w;
      const y = rnd(i * 7 + 202) * h * .68;
      const size = rnd(i + 303) < .9 ? .7 + rnd(i + 9) * .7 : 1.5 + rnd(i) * .9;
      const hue = rnd(i + 404);
      paint.fillStyle = hue < .22 ? "rgba(130,250,245,.9)" : hue < .4 ? "rgba(235,165,255,.9)" : "rgba(255,255,255," + (.4 + rnd(i + 5) * .6) + ")";
      paint.beginPath();
      paint.arc(x, y, size * .6, 0, TAU);
      paint.fill();
    }
    skyCache.set(key, sheet);
    return sheet;
  }

  function ringedPlanetSprite(r) {
    const radius = Math.max(20, Math.round(r));
    const key = "planet:" + radius;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const pad = Math.ceil(radius * 2.5);
    const sheet = plane(pad * 2, pad * 2);
    const ctx = sheet.getContext("2d");
    const x = pad;
    const y = pad;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-.28);
    ctx.strokeStyle = "rgba(150,235,255,.35)";
    ctx.lineWidth = radius * .16;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 2.25, radius * .46, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.strokeStyle = "rgba(235,165,255,.45)";
    ctx.lineWidth = radius * .05;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.92, radius * .39, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, x, y, radius * 2.2, "105,220,255", .25);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.clip();
    const body = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
    body.addColorStop(0, "#8ef6ff");
    body.addColorStop(.42, "#5968d6");
    body.addColorStop(.82, "#2a1b66");
    body.addColorStop(1, "#120a38");
    ctx.fillStyle = body;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.strokeStyle = "rgba(170,245,255,.22)";
    ctx.lineWidth = radius * .12;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x - radius * 1.2, y + i * radius * .32);
      ctx.quadraticCurveTo(x, y + i * radius * .32 + radius * .12, x + radius * 1.2, y + i * radius * .32 - radius * .08);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-.28);
    ctx.strokeStyle = "rgba(165,242,255,.55)";
    ctx.lineWidth = radius * .16;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 2.25, radius * .46, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = "rgba(245,180,255,.65)";
    ctx.lineWidth = radius * .05;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.92, radius * .39, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();

    const entry = { sheet, pad };
    spriteCache.set(key, entry);
    return entry;
  }

  function ringedPlanet(ctx, x, y, r) {
    const { sheet, pad } = ringedPlanetSprite(r);
    ctx.drawImage(sheet, x - pad, y - pad);
  }

  function floatingIsland(ctx, x, y, width, height, t, seed) {
    const bob = Math.sin(t * .7 + seed) * 5;
    const cy = y + bob;
    // Glowing waterfall cascading off the island into the mist.
    const fx = x + width * .16;
    const fallH = height * 2.8;
    const fall = ctx.createLinearGradient(0, cy, 0, cy + fallH);
    fall.addColorStop(0, "rgba(120,252,255,.72)");
    fall.addColorStop(.6, "rgba(95,210,255,.28)");
    fall.addColorStop(1, "rgba(95,210,255,0)");
    ctx.fillStyle = fall;
    ctx.fillRect(fx - 3.5, cy, 7, fallH);
    // Tapered floating rock underside.
    ctx.beginPath();
    ctx.moveTo(x - width * .5, cy);
    ctx.lineTo(x + width * .5, cy);
    ctx.lineTo(x + width * .26, cy + height * .72);
    ctx.lineTo(x + width * .04, cy + height * 1.15);
    ctx.lineTo(x - width * .22, cy + height * .66);
    ctx.closePath();
    ctx.fillStyle = "#19214f";
    ctx.fill();
    // Luminous mossy cap on top of the island.
    ctx.beginPath();
    ctx.ellipse(x, cy, width * .52, height * .19, 0, 0, TAU);
    ctx.fillStyle = "#31b8b5";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - width * .08, cy - height * .04, width * .36, height * .1, 0, 0, TAU);
    ctx.fillStyle = "#7cfce8";
    ctx.fill();
    // Tiny glowing crystal spire on the island.
    ctx.fillStyle = "#d99eff";
    ctx.beginPath();
    ctx.moveTo(x - width * .18, cy - 2);
    ctx.lineTo(x - width * .13, cy - height * .52);
    ctx.lineTo(x - width * .08, cy - 2);
    ctx.closePath();
    ctx.fill();
  }

  function shootingStars(ctx, w, h, t) {
    for (let k = 0; k < 2; k++) {
      const period = 4.8 + k * 2.9;
      const cycle = Math.floor((t + k * 2.1) / period);
      const life = ((t + k * 2.1) % period) / .85;
      if (life > 1) continue;
      const sx = w * (.2 + rnd(cycle * 3 + k) * .7);
      const sy = h * (.05 + rnd(cycle * 5 + k) * .22);
      const len = h * .24;
      const x = sx - life * len * 1.4;
      const y = sy + life * len * .55;
      const tail = ctx.createLinearGradient(x, y, x + len * .6, y - len * .24);
      tail.addColorStop(0, "rgba(185,255,250," + (1 - life) + ")");
      tail.addColorStop(1, "rgba(160,150,255,0)");
      ctx.strokeStyle = tail;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len * .6, y - len * .24);
      ctx.stroke();
    }
  }

  function alienBackground(ctx, w, h, distance, t, horizon, ascent) {
    ctx.drawImage(alienSky(w, h), 0, 0, w, h);
    // Twinkling stars.
    for (let i = 0; i < 42; i++) {
      const tw = .3 + .7 * Math.sin(t * (1.7 + rnd(i) * 2.4) + i * 2.1) ** 2;
      const x = rnd(i * 13 + 7) * w;
      const y = rnd(i * 19 + 3) * h * .55;
      const s = (1 + rnd(i + 30) * 1.5) * tw;
      ctx.fillStyle = i % 3 === 0 ? "rgba(145,252,245," + tw + ")" : "rgba(240,225,255," + tw + ")";
      ctx.fillRect(x - s * 1.6, y - .35, s * 3.2, .7);
      ctx.fillRect(x - .35, y - s * 1.6, .7, s * 3.2);
    }
    shootingStars(ctx, w, h, t);
    ringedPlanet(ctx, w * .76, h * .2 + horizon * .1, h * .09);
    // Small glowing companion moon.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, w * .61, h * .14 + horizon * .1, h * .05, "240,160,255", .35);
    ctx.restore();
    ctx.fillStyle = "#f2c9ff";
    ctx.beginPath();
    ctx.arc(w * .61, h * .14 + horizon * .1, h * .018, 0, TAU);
    ctx.fill();

    const H = h + horizon;
    // Far alien crystal mountains (soft, low contrast so foreground reads cleanly).
    const farLine = (x) => H * .56 - ridged(x * .0055, 5) * h * .2 + horizon * .25;
    const far = silhouette(ctx, w, h, distance * .022, 14, farLine, "#161a47");
    rimLine(ctx, far, "rgba(110,190,220,.24)", 1);

    // Floating islands hovering high in the sky with soft waterfalls.
    const iOff = distance * .034;
    const iSpan = 420;
    const iFirst = Math.floor((iOff - 140) / iSpan);
    for (let i = iFirst; i < iFirst + Math.ceil(w / iSpan) + 2; i++) {
      if (rnd(i + 55) < .3) continue;
      const wx = i * iSpan + rnd(i + 19) * 150;
      const x = wx - iOff;
      const y = H * (.19 + rnd(i + 7) * .12);
      floatingIsland(ctx, x, y, 72 + rnd(i + 3) * 52, 30 + rnd(i + 9) * 22, t, i);
    }

    // Mid deep-indigo ridge.
    const midOff = distance * .055;
    const midLine = (x) => H * .64 - fbm(x * .006, 21) * h * .11 + horizon * .25;
    const mid = silhouette(ctx, w, h, midOff, 14, midLine, "#131c45");
    rimLine(ctx, mid, "rgba(130,145,215,.22)", 1);

    // Near calm twilight terrace (no noisy dot row competing with obstacles).
    const nearOff = distance * .12;
    const nearLine = (x) => H * .72 - fbm(x * .007, 44) * h * .055 + horizon * .25;
    const shelf = ctx.createLinearGradient(0, H * .64, 0, h);
    shelf.addColorStop(0, "#17274f");
    shelf.addColorStop(1, "#0d1330");
    silhouette(ctx, w, h, nearOff, 14, nearLine, shelf);

    const fog = ctx.createLinearGradient(0, H * .56, 0, h);
    fog.addColorStop(0, "rgba(25,45,95,0)");
    fog.addColorStop(1, "rgba(38,68,125,.34)");
    ctx.fillStyle = fog;
    ctx.fillRect(0, H * .56, w, h);
    cloudFloor(ctx, w, h, distance, t, "135,175,245", ascent);
  }

  /* ------------------------------------------------------------------ */
  /* 霜脊山道 · bright alpine day extras over the photographic panorama   */
  /* ------------------------------------------------------------------ */

  function monastery(ctx, x, base, size, t, seed) {
    const blocks = [[-1.1, .9, .7], [-.2, 1.3, 1], [.9, .8, .6]];
    for (const [dx, wide, tall] of blocks) {
      const bx = x + dx * size;
      const bw = wide * size;
      const bh = tall * size;
      ctx.fillStyle = "#f3efe6";
      ctx.beginPath();
      ctx.moveTo(bx - bw / 2, base);
      ctx.lineTo(bx - bw / 2 + bw * .05, base - bh);
      ctx.lineTo(bx + bw / 2 - bw * .05, base - bh);
      ctx.lineTo(bx + bw / 2, base);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(120,150,190,.25)";
      ctx.fillRect(bx + bw * .2, base - bh, bw * .3, bh);
      ctx.fillStyle = "#8e2a22";
      ctx.fillRect(bx - bw / 2 + bw * .05, base - bh - size * .12, bw * .9, size * .14);
      ctx.fillStyle = "#2b2424";
      for (let k = 0; k < 3; k++) {
        const wx = bx - bw * .28 + k * bw * .28;
        ctx.fillRect(wx - size * .04, base - bh * .6, size * .08, size * .12);
      }
      ctx.fillStyle = "#e6b84a";
      ctx.fillRect(bx - size * .05, base - bh - size * .26, size * .1, size * .14);
    }
    ctx.fillStyle = "#e3b343";
    ctx.beginPath();
    ctx.moveTo(x - size * .9, base - 1.42 * size);
    ctx.quadraticCurveTo(x - .5 * size, base - 1.5 * size, x - .2 * size, base - 1.75 * size);
    ctx.quadraticCurveTo(x + .1 * size, base - 1.5 * size, x + .5 * size, base - 1.42 * size);
    ctx.closePath();
    ctx.fill();
    const sx = x + size * 1.9;
    ctx.fillStyle = "#f6f4ee";
    ctx.fillRect(sx - size * .35, base - size * .3, size * .7, size * .3);
    ctx.beginPath();
    ctx.arc(sx, base - size * .45, size * .3, Math.PI, 0);
    ctx.lineTo(sx + size * .3, base - size * .3);
    ctx.lineTo(sx - size * .3, base - size * .3);
    ctx.fill();
    ctx.fillStyle = "#e3b343";
    ctx.beginPath();
    ctx.moveTo(sx - size * .07, base - size * .72);
    ctx.lineTo(sx, base - size * 1.2);
    ctx.lineTo(sx + size * .07, base - size * .72);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, sx, base - size * 1.2, size * .4, "255,220,140", .3 + .15 * Math.sin(t * 2 + seed));
    ctx.restore();
    const colors = ["#2f6fd6", "#f6f6f2", "#d8402f", "#2f9e57", "#f2c230"];
    for (const dir of [-1, 1]) {
      const ex = sx + dir * size * 1.6;
      const ey = base - size * .05;
      for (let k = 1; k < 8; k++) {
        const s = k / 8;
        const fx = sx + (ex - sx) * s;
        const fy = base - size * 1.1 + (ey - base + size * 1.1) * s + Math.sin(s * Math.PI) * size * .15;
        ctx.fillStyle = colors[k % 5];
        ctx.fillRect(fx - 1.5, fy + Math.sin(t * 5 + k + dir) * .8, 3, 3.5);
      }
    }
  }

  function ridgeMid(ctx, w, h, distance, t, horizon) {
    const H = h + horizon;
    const offset = distance * .08;
    const hill = (x) => H * .66 - fbm(x * .004, 61) * h * .09;
    const fill = ctx.createLinearGradient(0, H * .55, 0, H * .78);
    fill.addColorStop(0, "#f2f8fd");
    fill.addColorStop(1, "#c7daea");
    const pts = silhouette(ctx, w, h, offset, 14, hill, fill);
    rimLine(ctx, pts, "rgba(140,170,200,.48)", 1);
    ctx.strokeStyle = "rgba(155,186,216,.24)";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    const gFirst = Math.floor((offset - 120) / 130);
    for (let i = gFirst; i < gFirst + w / 130 + 3; i++) {
      const wx = i * 130 + rnd(i + 4) * 55;
      const x = wx - offset;
      const y = hill(wx) + h * (.025 + rnd(i + 11) * .045);
      const span = 34 + rnd(i + 7) * 42;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + span * .5, y + 6, x + span, y + 2);
    }
    ctx.stroke();

    // Batch distant pines into two fill passes (dark needles + snow caps) for high FPS.
    const tFirst = Math.floor((offset - 40) / 26);
    const tEnd = tFirst + w / 26 + 4;
    const trees = [];
    for (let i = tFirst; i < tEnd; i++) {
      if (rnd(i + 33) < .46) continue;
      const wx = i * 26 + rnd(i + 2) * 14;
      trees.push([wx - offset, hill(wx) + h * (.012 + rnd(i + 8) * .042), 13 + rnd(i + 6) * 15]);
    }
    ctx.fillStyle = "rgba(44, 92, 92, .72)";
    ctx.beginPath();
    for (const [x, base, size] of trees) {
      for (let tier = 0; tier < 3; tier++) {
        const ty = base - size + tier * size * .26;
        const tb = ty + size * .46;
        const hw = size * (.15 + tier * .1);
        ctx.moveTo(x, ty);
        ctx.lineTo(x + hw, tb);
        ctx.lineTo(x - hw, tb);
        ctx.closePath();
      }
    }
    ctx.fill();
    ctx.fillStyle = "rgba(240, 248, 252, .82)";
    ctx.beginPath();
    for (const [x, base, size] of trees) {
      for (let tier = 0; tier < 3; tier++) {
        const ty = base - size + tier * size * .26;
        const tb = ty + size * .46;
        const hw = size * (.15 + tier * .1);
        ctx.moveTo(x, ty);
        ctx.lineTo(x + hw * .45, ty + (tb - ty) * .45);
        ctx.lineTo(x - hw * .55, ty + (tb - ty) * .5);
        ctx.closePath();
      }
    }
    ctx.fill();

    const span = 1500;
    const mFirst = Math.floor((offset - 300) / span);
    for (let m = mFirst; m <= mFirst + Math.ceil(w / span) + 1; m++) {
      const wx = m * span + 500 + rnd(m + 15) * 400;
      const x = wx - offset;
      if (x < -120 || x > w + 120) continue;
      monastery(ctx, x, hill(wx) + 4, 22, t, m);
    }
  }

  function ridgeExtras(ctx, w, h, distance, t, horizon, ascent) {
    const fade = 1 - ascent;
    if (fade < .02) return;
    ctx.save();
    ctx.globalAlpha = fade;
    const spacing = 460;
    const offset = distance * .03;
    const first = Math.floor((offset - spacing) / spacing);
    const towerTop = (i) => h * (.32 + rnd(i + 12) * .06) + horizon;
    const towerBase = h * .72 + horizon;
    const towerX = (i) => i * spacing - offset;
    for (let i = first; i < first + w / spacing + 3; i++) {
      const x = towerX(i);
      const top = towerTop(i);
      const tall = Math.max(40, towerBase - top);
      const halfBase = Math.min(14, 3 + tall * .045);
      ctx.strokeStyle = "rgba(55,70,85,.78)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - halfBase, towerBase);
      ctx.lineTo(x - 1.5, top);
      ctx.lineTo(x + 1.5, top);
      ctx.lineTo(x + halfBase, towerBase);
      ctx.moveTo(x - 9, top + 2);
      ctx.lineTo(x + 9, top + 2);
      ctx.stroke();
      ctx.lineWidth = .75;
      const rungs = 6;
      ctx.beginPath();
      for (let k = 0; k < rungs; k++) {
        const y0 = top + tall * (k / rungs);
        const y1 = top + tall * ((k + 1) / rungs);
        const w0 = 1.5 + (halfBase - 1.5) * (k / rungs);
        const w1 = 1.5 + (halfBase - 1.5) * ((k + 1) / rungs);
        ctx.moveTo(x - w0, y0);
        ctx.lineTo(x + w1, y1);
        ctx.moveTo(x + w0, y0);
        ctx.lineTo(x - w1, y1);
      }
      ctx.stroke();
      const nx = towerX(i + 1);
      const ntop = towerTop(i + 1);
      const sag = h * .042;
      ctx.strokeStyle = "rgba(40,50,60,.72)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 9, top + 2);
      ctx.quadraticCurveTo((x + nx) / 2, (top + ntop) / 2 + sag * 2, nx - 9, ntop + 2);
      ctx.stroke();
      for (let g = 0; g < 2; g++) {
        const s = wrap(t * .045 + g * .5 + i * .23, 1);
        const ax = x + 9;
        const bx = nx - 9;
        const cx = (x + nx) / 2;
        const cy = (top + ntop) / 2 + sag * 2;
        const gx = (1 - s) ** 2 * ax + 2 * (1 - s) * s * cx + s * s * bx;
        const gy = (1 - s) ** 2 * (top + 2) + 2 * (1 - s) * s * cy + s * s * (ntop + 2);
        const swing = Math.sin(t * 1.6 + g + i) * .08;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(swing);
        ctx.strokeStyle = "rgba(40,50,60,.9)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 8);
        ctx.stroke();
        ctx.fillStyle = g ? "#e2563f" : "#f2b33c";
        ctx.fillRect(-6, 8, 12, 9);
        ctx.fillStyle = "#cfe9f5";
        ctx.fillRect(-4.5, 9.5, 4, 3.5);
        ctx.fillRect(.5, 9.5, 4, 3.5);
        ctx.fillStyle = "#f6fbff";
        ctx.fillRect(-6.5, 7, 13, 1.6);
        ctx.restore();
      }
    }
    ridgeMid(ctx, w, h, distance, t, horizon);
    ctx.strokeStyle = "rgba(50,55,70,.7)";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    for (let k = 0; k < 2; k++) {
      const a = t * (.25 + k * .07) + k * 2;
      const x = w * (.3 + k * .32) + Math.cos(a) * 80;
      const y = h * (.14 + k * .05) + Math.sin(a) * 18 + horizon;
      const tilt = Math.cos(a) * .25;
      const s = 9 - k * 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.beginPath();
      ctx.moveTo(-s * 1.5, -s * .2);
      ctx.quadraticCurveTo(-s * .6, -s * .55, 0, 0);
      ctx.quadraticCurveTo(s * .6, -s * .55, s * 1.5, -s * .2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Trackside props                                                     */
  /* ------------------------------------------------------------------ */

  function prayerFlags(ctx, x, root, height, t, seed) {
    const span = height * 1.1;
    const pole = height * .95;
    const colors = ["#2f6fd6", "#f6f6f2", "#d8402f", "#2f9e57", "#f2c230"];
    for (const px of [x, x + span]) {
      ctx.fillStyle = "#6b4a35";
      ctx.fillRect(px - height * .012, root - pole, height * .024, pole + 4);
      ctx.fillStyle = "#f4fbff";
      ctx.beginPath();
      ctx.arc(px, root - pole, height * .02, 0, TAU);
      ctx.fill();
    }
    const ax = x;
    const ay = root - pole + 2;
    const bx = x + span;
    const by = root - pole * .8;
    const sag = height * .14;
    ctx.strokeStyle = "#5a4636";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag, bx, by);
    ctx.stroke();
    const count = 9;
    for (let i = 1; i < count; i++) {
      const s = i / count;
      const fx = (1 - s) ** 2 * ax + 2 * (1 - s) * s * (ax + bx) / 2 + s * s * bx;
      const fy = (1 - s) ** 2 * ay + 2 * (1 - s) * s * ((ay + by) / 2 + sag) + s * s * by;
      const flap = Math.sin(t * 5 + i * .9 + seed) * .35;
      const size = height * .085;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.transform(1, 0, flap, 1, 0, 0);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-size * .45, 0, size * .9, size);
      ctx.restore();
    }
  }

  function maniCairn(ctx, x, root, height, seed) {
    const stones = 6;
    let y = root + 2;
    for (let i = 0; i < stones; i++) {
      const rx = height * (.2 - i * .028) * (.85 + rnd(seed + i) * .3);
      const ry = height * (.05 - i * .004);
      y -= ry * 1.7;
      ctx.fillStyle = ["#7f8c96", "#6b7883", "#8f9aa3"][i % 3];
      ctx.beginPath();
      ctx.ellipse(x + (rnd(seed + i * 3) - .5) * height * .03, y, rx, ry, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#f3faff";
      ctx.beginPath();
      ctx.ellipse(x, y - ry * .5, rx * .8, ry * .45, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "#c6463a";
    ctx.font = "700 " + Math.round(height * .07) + "px serif";
    ctx.textAlign = "center";
    ctx.fillText("唵", x, root - height * .06);
    ctx.strokeStyle = "#5c4232";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y - height * .03);
    ctx.lineTo(x, y - height * .3);
    ctx.stroke();
    ctx.fillStyle = "#d8402f";
    ctx.fillRect(x, y - height * .3, height * .08, height * .05);
  }

  function fence(ctx, x, root, height) {
    const post = height * .28;
    for (let i = 0; i < 4; i++) {
      const px = x + i * height * .22;
      ctx.fillStyle = "#7b5a43";
      ctx.fillRect(px - 2, root - post, 4, post + 4);
      ctx.fillStyle = "#f5fbff";
      ctx.fillRect(px - 2.5, root - post - 2, 5, 3);
    }
    ctx.fillStyle = "#93705a";
    ctx.fillRect(x, root - post * .78, height * .66, 3);
    ctx.fillRect(x, root - post * .4, height * .66, 3);
    ctx.fillStyle = "#f5fbff";
    ctx.fillRect(x, root - post * .78 - 2, height * .66, 2);
  }

  // Desert props: palm tree, ancient obelisk, saguaro cactus, caravan banner.
  function palmTree(ctx, x, root, height, seed, t) {
    const lean = (rnd(seed + 1) - .5) * height * .28;
    const sway = Math.sin(t * 1.4 + seed) * height * .02;
    const tx = x + lean + sway;
    const ty = root - height;
    ctx.strokeStyle = "#6e3e24";
    ctx.lineWidth = Math.max(3, height * .055);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, root + 3);
    ctx.quadraticCurveTo(x + lean * .35, root - height * .52, tx, ty);
    ctx.stroke();
    // Sunlit trunk edge.
    ctx.strokeStyle = "rgba(255,205,130,.4)";
    ctx.lineWidth = Math.max(1.2, height * .018);
    ctx.beginPath();
    ctx.moveTo(x + 2, root + 3);
    ctx.quadraticCurveTo(x + lean * .35 + 2, root - height * .52, tx + 1.5, ty);
    ctx.stroke();
    // Arching palm fronds.
    const fronds = 6;
    for (let i = 0; i < fronds; i++) {
      const dir = i < 3 ? -1 : 1;
      const slot = i % 3;
      const spread = (.32 + slot * .16) * height;
      const droop = (.06 + slot * .14) * height + Math.sin(t * 2 + i + seed) * 2.2;
      ctx.fillStyle = slot === 1 ? "#3e6b35" : "#2d522c";
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + dir * spread * .55, ty - height * (.2 - slot * .05), tx + dir * spread, ty + droop);
      ctx.quadraticCurveTo(tx + dir * spread * .5, ty - height * (.08 - slot * .04), tx, ty + 3);
      ctx.closePath();
      ctx.fill();
    }
  }

  function obelisk(ctx, x, root, height, t, seed) {
    const h = height * .88;
    const w = h * .14;
    ctx.fillStyle = "#b56a3e";
    ctx.beginPath();
    ctx.moveTo(x - w, root + 3);
    ctx.lineTo(x - w * .68, root - h * .85);
    ctx.lineTo(x, root - h);
    ctx.lineTo(x + w * .68, root - h * .85);
    ctx.lineTo(x + w, root + 3);
    ctx.closePath();
    ctx.fill();
    // Sunlit right facet.
    ctx.fillStyle = "#f2b866";
    ctx.beginPath();
    ctx.moveTo(x, root + 3);
    ctx.lineTo(x, root - h);
    ctx.lineTo(x + w * .68, root - h * .85);
    ctx.lineTo(x + w, root + 3);
    ctx.closePath();
    ctx.fill();
    // Subtle glowing sun-rune bands.
    const pulse = .55 + .45 * Math.sin(t * 2.4 + seed);
    ctx.fillStyle = "rgba(255,235,140," + (.45 + .4 * pulse) + ")";
    for (let k = 1; k <= 4; k++) {
      ctx.fillRect(x - w * .38, root - h * (.18 * k), w * .76, 2);
    }
  }

  function cactus(ctx, x, root, height, seed) {
    const h = height * .56;
    const thick = Math.max(4, h * .14);
    ctx.strokeStyle = "#36633b";
    ctx.lineWidth = thick;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, root + 2);
    ctx.lineTo(x, root - h);
    ctx.stroke();
    const leftY = root - h * (.42 + rnd(seed) * .16);
    const rightY = root - h * (.5 + rnd(seed + 2) * .16);
    ctx.lineWidth = thick * .76;
    ctx.beginPath();
    ctx.moveTo(x, leftY);
    ctx.lineTo(x - h * .24, leftY);
    ctx.lineTo(x - h * .24, leftY - h * .24);
    ctx.moveTo(x, rightY);
    ctx.lineTo(x + h * .22, rightY);
    ctx.lineTo(x + h * .22, rightY - h * .28);
    ctx.stroke();
    // Warm sunlit highlight.
    ctx.strokeStyle = "rgba(180,220,120,.42)";
    ctx.lineWidth = Math.max(1.2, thick * .22);
    ctx.beginPath();
    ctx.moveTo(x + thick * .22, root - 2);
    ctx.lineTo(x + thick * .22, root - h + 2);
    ctx.stroke();
  }

  function caravanBanner(ctx, x, root, height, t, seed) {
    const h = height * .76;
    ctx.fillStyle = "#5c331c";
    ctx.fillRect(x - 1.6, root - h, 3.2, h + 3);
    const wave = Math.sin(t * 4.5 + seed) * 5;
    ctx.fillStyle = "#c9382b";
    ctx.beginPath();
    ctx.moveTo(x + 1.5, root - h + 4);
    ctx.quadraticCurveTo(x + h * .28, root - h + 8 + wave, x + h * .48, root - h + 14 + wave);
    ctx.lineTo(x + h * .38, root - h + 22 + wave);
    ctx.quadraticCurveTo(x + h * .2, root - h + 26 + wave * .5, x + 1.5, root - h + 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd670";
    ctx.beginPath();
    ctx.arc(x, root - h, 3.5, 0, TAU);
    ctx.fill();
  }

  // Alien props: muted, atmospheric silhouettes so foreground obstacles stay crystal clear.
  function glowMushroom(ctx, x, root, height, t, seed) {
    const h = height * .82;
    const capR = h * .34;
    const sway = Math.sin(t * 1.2 + seed) * 2;
    const topX = x + sway;
    const topY = root - h;
    const hue = seed % 2;
    const capColor = hue === 0 ? "#246b82" : "#4b367a";
    const rimColor = hue === 0 ? "rgba(110,225,235,.48)" : "rgba(185,140,245,.45)";
    const glowRGB = hue === 0 ? "70,195,215" : "160,110,225";
    const pulse = .7 + .3 * Math.sin(t * 2 + seed);
    ctx.save();
    ctx.globalAlpha *= .72;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, topX, topY + capR * .1, capR * 1.35, glowRGB, .16 * pulse);
    ctx.restore();
    ctx.strokeStyle = "#34527a";
    ctx.lineWidth = Math.max(2.5, h * .075);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, root + 3);
    ctx.quadraticCurveTo(x - sway * .6, root - h * .5, topX, topY + 2);
    ctx.stroke();
    ctx.fillStyle = capColor;
    ctx.beginPath();
    ctx.ellipse(topX, topY + 4, capR, capR * .44, 0, Math.PI, TAU);
    ctx.quadraticCurveTo(topX, topY + capR * .2, topX - capR, topY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(topX, topY + 4, capR, capR * .44, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function runeMonolith(ctx, x, root, height, t, seed) {
    const h = height * .8;
    const hover = Math.sin(t * 1.8 + seed) * 3.5;
    const w = h * .14;
    ctx.save();
    ctx.globalAlpha *= .64;
    ctx.fillStyle = "#172047";
    ctx.fillRect(x - w * 1.1, root - h * .12, w * 2.2, h * .15);
    const bottom = root - h * .24 + hover;
    const top = root - h + hover;
    ctx.fillStyle = "#1e2e61";
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + w, top + h * .18);
    ctx.lineTo(x + w * .75, bottom - h * .12);
    ctx.lineTo(x, bottom);
    ctx.lineTo(x - w * .75, bottom - h * .12);
    ctx.lineTo(x - w, top + h * .18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(110,210,230,.38)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function alienFern(ctx, x, root, height, t, seed) {
    const h = height * .5;
    ctx.save();
    ctx.globalAlpha *= .58;
    for (const dir of [-1, 1]) {
      const curl = Math.sin(t * 1.6 + seed + dir) * 2.5;
      ctx.strokeStyle = dir > 0 ? "#2e7b8f" : "#56458a";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, root + 2);
      ctx.quadraticCurveTo(x + dir * h * .22, root - h * .75, x + dir * h * .42 + curl, root - h * .88);
      ctx.stroke();
    }
    ctx.restore();
  }

  function trackside(ctx, route, index, x, root, height, t) {
    const pick = rnd(index * 7 + 3);
    if (route === "ridge") {
      if (pick < .14) { prayerFlags(ctx, x, root, height, t, index); return true; }
      if (pick < .24) { maniCairn(ctx, x, root, height, index); return true; }
      if (pick < .32) { fence(ctx, x, root, height); return true; }
      return false;
    }
    if (route === "valley") {
      if (pick < .42) { palmTree(ctx, x, root, height * 1.08, index, t); return true; }
      if (pick < .66) { obelisk(ctx, x, root, height, t, index); return true; }
      if (pick < .86) { cactus(ctx, x, root, height, index); return true; }
      caravanBanner(ctx, x, root, height, t, index);
      return true;
    }
    if (pick < .48) { glowMushroom(ctx, x, root, height, t, index); return true; }
    if (pick < .78) { runeMonolith(ctx, x, root, height, t, index); return true; }
    alienFern(ctx, x, root, height, t, index);
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Weather overlays                                                    */
  /* ------------------------------------------------------------------ */

  function weather(ctx, w, h, distance, t, route, speed) {
    ctx.save();
    if (route === "ridge") {
      ctx.fillStyle = "rgba(243,255,255,.58)";
      ctx.beginPath();
      const stretch = 1.2 + speed / 360;
      for (let i = 0; i < 22; i++) {
        const drift = 12 + 35 * rnd(i * 3);
        const x = wrap(rnd(i * 9) * (w + 40) - distance * (.09 + i % 3 * .04) - t * drift, w + 40) - 20;
        const y = wrap(rnd(i + 160) * h + t * (8 + 8 * rnd(i + 669)), h);
        const r = .7 + 1.5 * rnd(i + 200);
        const rx = r * stretch;
        ctx.moveTo(x + rx, y);
        ctx.ellipse(x, y, rx, r, 0, 0, TAU);
      }
      ctx.fill();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 12; i++) {
        const tw = Math.max(0, Math.sin(t * (2.6 + rnd(i) * 2) + i * 2.7));
        if (tw < .32) continue;
        const x = wrap(rnd(i * 17 + 31) * (w + 60) - distance * .12 - t * 14, w + 60) - 30;
        const y = h * (.2 + rnd(i * 23 + 7) * .6);
        const s = 2.4 * tw;
        ctx.fillStyle = "rgba(255,255,240," + tw * .75 + ")";
        ctx.fillRect(x - s * 1.8, y - .4, s * 3.6, .8);
        ctx.fillRect(x - .4, y - s * 1.8, .8, s * 3.6);
      }
    } else if (route === "valley") {
      // Sweeping golden desert sand streaks & glowing sun-lit dust motes.
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255,224,155,.24)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < 20; i++) {
        const span = w + 260;
        const len = 24 + rnd(i + 7) * 52 + speed * .025;
        const x = wrap(rnd(i * 3 + 2) * span - t * (310 + rnd(i) * 220) - distance * .16, span) - 130;
        const y = wrap(rnd(i * 5 + 1) * h + Math.sin(t + i) * 8, h);
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y - len * .05);
      }
      ctx.stroke();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgba(255,230,150,.5)";
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const x = wrap(rnd(i * 9 + 4) * (w + 60) - distance * .11 - t * (48 + rnd(i) * 40), w + 60) - 30;
        const y = wrap(rnd(i + 90) * h + Math.sin(t * 1.5 + i) * 16, h);
        const r = 1 + 1.7 * rnd(i + 200);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
    } else {
      // Subtle rising bioluminescent firefly motes (kept sparse for readability).
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 12; i++) {
        const life = wrap(t * (.05 + rnd(i) * .04) + rnd(i + 11), 1);
        const x = wrap(rnd(i * 5 + 1) * (w + 60) - distance * .08 + Math.sin(t * 1.2 + i) * 22, w + 60) - 30;
        const y = h * (.92 - life * .74);
        const a = Math.sin(life * Math.PI) * (.35 + .35 * Math.sin(t * 4 + i));
        const col = i % 2 === 0 ? "110,235,245" : "200,150,255";
        glow(ctx, x, y, 5.5, col, a * .45);
        ctx.fillStyle = "rgba(" + col + "," + a + ")";
        ctx.beginPath();
        ctx.arc(x, y, 1.3, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function background(ctx, w, h, route, distance, t, cameraHeight, ascent) {
    const horizon = cameraHeight + ascent * h * .85;
    if (route === "valley") desertBackground(ctx, w, h, distance, t, horizon, ascent);
    else if (route === "summit") alienBackground(ctx, w, h, distance, t, horizon, ascent);
    else ridgeExtras(ctx, w, h, distance, t, horizon, ascent);
  }

  return { palettes, background, trackside, weather };
})();

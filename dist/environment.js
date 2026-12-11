"use strict";

const snowEnvironment = (() => {
  const light = {
    ridge: {
      panorama: "saturate(.81) contrast(1.04)",
      color: ["#8cc5e914", "#accfe716", "#718ca52f"],
      spruce: "saturate(.82) contrast(1.04)"
    },
    valley: {
      panorama: "saturate(.67) contrast(.94)",
      color: ["#bd76945e", "#eda9834d", "#98799448"],
      spruce: "saturate(.72) sepia(.13) brightness(.91)"
    },
    summit: {
      panorama: "saturate(.68) brightness(.64) contrast(1.08)",
      color: ["#17285b4a", "#515c9e23", "#26364d2f"],
      spruce: "saturate(.65) brightness(.82)"
    }
  };
  const panoramaCache = new Map();
  const mountainCache = new Map();
  const skyCache = new Map();
  const spruceCache = new Map();
  const patterns = new WeakMap();
  const panorama = picture("alpine-panorama");
  const cloudSea = picture("cloud-sea");
  const spruce = picture("snow-spruce");
  const powder = picture("snow-powder");
  let powderTile;
  let aurora;

  function picture(name) {
    const image = document.createElement("img");
    image.decoding = "async";
    image.src = "environment/" + name + ".webp";
    return image;
  }

  function isReady(image) {
    return image.complete && image.naturalWidth > 0;
  }

  function plane(width, height) {
    const sheet = document.createElement("canvas");
    sheet.width = width;
    sheet.height = height;
    return sheet;
  }

  function paintGrade(image, cache, route, filter, tint) {
    if (!isReady(image)) return null;
    if (cache.has(route)) return cache.get(route);
    const sheet = plane(image.naturalWidth, image.naturalHeight);
    const paint = sheet.getContext("2d");
    paint.filter = filter;
    paint.drawImage(image, 0, 0);
    paint.filter = "none";
    if (tint) {
      const glaze = paint.createLinearGradient(0, 0, 0, sheet.height);
      glaze.addColorStop(0, tint[0]);
      glaze.addColorStop(.56, tint[1]);
      glaze.addColorStop(1, tint[2]);
      paint.fillStyle = glaze;
      paint.fillRect(0, 0, sheet.width, sheet.height);
    }
    cache.set(route, sheet);
    return sheet;
  }

  function panoramaMask(sheet, route, mountainsOnly) {
    const key = route + (mountainsOnly ? "-mountains" : "-edge");
    if (mountainCache.has(key)) return mountainCache.get(key);
    const layer = plane(sheet.width, sheet.height);
    const paint = layer.getContext("2d");
    paint.drawImage(sheet, 0, 0);
    paint.globalCompositeOperation = "destination-in";
    const mask = paint.createLinearGradient(0, 0, 0, layer.height);
    if (mountainsOnly) {
      mask.addColorStop(.12, "#ffffff00");
      mask.addColorStop(.28, "#ffffffdb");
      mask.addColorStop(.42, "#ffffff");
    } else {
      mask.addColorStop(0, "#ffffff00");
      mask.addColorStop(.125, "#ffffff");
    }
    paint.fillStyle = mask;
    paint.fillRect(0, 0, layer.width, layer.height);
    mountainCache.set(key, layer);
    return layer;
  }

  const hazeCache = new Map();

  function getHaze(target, h, route) {
    const key = route + ":" + Math.round(h);
    if (hazeCache.has(key)) return hazeCache.get(key);
    const haze = target.createLinearGradient(0, h * .39, 0, h * .83);
    haze.addColorStop(0, "#e0eff500");
    haze.addColorStop(.6, route === "summit" ? "#a8c0db16" : "#d7e9ef28");
    haze.addColorStop(1, route === "summit" ? "#a7cbea32" : "#d6e6ee4d");
    if (hazeCache.size > 12) hazeCache.clear();
    hazeCache.set(key, haze);
    return haze;
  }

  function drawPanorama(target, w, h, distance, cameraHeight, route, elapsed = 0, ascent = 0) {
    const grade = light[route];
    const sheet = paintGrade(panorama, panoramaCache, route, grade.panorama, grade.color);
    if (!sheet) return false;

    const travel = distance * .043 + elapsed * 3.2;
    const horizon = cameraHeight + ascent * h * .85;
    if (ascent > 0) {
      drawCloudSea(target, w, h, distance, route);
      target.save();
      target.globalAlpha = 1 - ascent;
      drawPanoramicLayer(target, panoramaMask(sheet, route, false), w, h, travel, horizon);
      target.globalAlpha = ascent;
      drawPanoramicLayer(target, panoramaMask(sheet, route, true), w, h, travel, horizon);
      target.restore();
    } else {
      drawPanoramicLayer(target, sheet, w, h, travel, horizon);
    }
    const valleyLight = 1 - ascent;
    drawSkyClouds(target, w, h, distance, elapsed, route, horizon, valleyLight);

    if (valleyLight > .02) {
      target.save();
      target.globalAlpha *= valleyLight;
      target.fillStyle = getHaze(target, h, route);
      target.fillRect(0, h * .39, w, h * .61);
      target.restore();
      drawLightShafts(target, w, h, elapsed, route, valleyLight);
      drawMistBands(target, w, h, distance, elapsed, route, valleyLight);
    }
    return true;
  }

  const cloudTints = {
    ridge: ["255,255,255", "214,232,246"],
    valley: ["255,232,214", "236,184,178"],
    summit: ["168,184,226", "92,106,162"]
  };
  const cloudSprites = [];

  // Soft cumulus built from overlapping radial puffs with a shaded underside.
  function cloudSprite(index, route) {
    const key = index + route;
    if (cloudSprites[key]) return cloudSprites[key];
    const [top, bottom] = cloudTints[route];
    const width = 360;
    const height = 150;
    const sheet = plane(width, height);
    const paint = sheet.getContext("2d");
    let seed = index * 7919 + 13;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const puffs = 11 + (index % 3) * 3;
    for (let i = 0; i < puffs; i++) {
      const t = i / (puffs - 1);
      const x = 40 + t * (width - 80) + (random() - .5) * 26;
      const lift = Math.sin(t * Math.PI) * (28 + random() * 22);
      const y = height * .66 - lift + (random() - .5) * 10;
      const r = 22 + Math.sin(t * Math.PI) * 22 + random() * 16;
      const gradient = paint.createRadialGradient(x - r * .22, y - r * .32, r * .08, x, y, r);
      gradient.addColorStop(0, "rgba(" + top + ",.96)");
      gradient.addColorStop(.62, "rgba(" + top + ",.78)");
      gradient.addColorStop(1, "rgba(" + bottom + ",0)");
      paint.fillStyle = gradient;
      paint.beginPath();
      paint.arc(x, y, r, 0, Math.PI * 2);
      paint.fill();
    }
    paint.globalCompositeOperation = "source-atop";
    const shade = paint.createLinearGradient(0, height * .34, 0, height * .86);
    shade.addColorStop(0, "rgba(" + bottom + ",0)");
    shade.addColorStop(1, "rgba(" + bottom + ",.55)");
    paint.fillStyle = shade;
    paint.fillRect(0, 0, width, height);
    return (cloudSprites[key] = sheet);
  }

  const cloudLayers = [
    // [count, y band top, y band height, speed, parallax, scale, alpha]
    [3, .035, .11, 5.5, .012, 1.35, .56],
    [3, .10, .15, 9, .026, 1, .72],
    [3, .2, .14, 15, .048, .74, .52]
  ];

  function drawSkyClouds(target, w, h, distance, elapsed, route, cameraHeight, strength) {
    target.save();
    for (let layer = 0; layer < cloudLayers.length; layer++) {
      const [count, bandTop, bandHeight, speed, parallax, size, alpha] = cloudLayers[layer];
      const span = w + 520;
      for (let i = 0; i < count; i++) {
        const id = layer * 10 + i;
        const seed = (Math.sin(id * 91.7) * 43758.5453) % 1;
        const base = Math.abs(seed) * span + id * 131;
        const x = (((base - distance * parallax - elapsed * speed) % span) + span) % span - 260;
        const bob = Math.sin(elapsed * .22 + id) * 3;
        const y = h * (bandTop + ((id * 37) % 10) / 10 * bandHeight) + bob + cameraHeight * .4;
        const width = 300 * size * (h / 700) * (.8 + ((id * 13) % 7) / 14);
        const sprite = cloudSprite((id * 5) % 6, route);
        target.globalAlpha = strength * alpha * (.82 + .18 * Math.sin(elapsed * .35 + id * 2));
        target.drawImage(sprite, x, y, width, width * sprite.height / sprite.width);
      }
    }
    target.restore();
  }

  const shaftCache = new Map();

  function getShaftGradient(target, w, h, route) {
    const key = route + ":" + Math.round(w) + ":" + Math.round(h);
    if (shaftCache.has(key)) return shaftCache.get(key);
    const originX = w * (route === "valley" ? .54 : .72);
    const reach = h * .68;
    const shaft = target.createRadialGradient(originX, h * .06, 0, originX, h * .06, reach);
    shaft.addColorStop(0, route === "valley" ? "rgba(255,214,176,.16)" : "rgba(255,250,224,.14)");
    shaft.addColorStop(1, "rgba(255,250,224,0)");
    if (shaftCache.size > 12) shaftCache.clear();
    shaftCache.set(key, shaft);
    return shaft;
  }

  function drawLightShafts(target, w, h, elapsed, route, strength) {
    if (route === "summit" || strength < .05) return;
    target.save();
    target.globalCompositeOperation = "lighter";
    const originX = w * (route === "valley" ? .54 : .72);
    target.fillStyle = getShaftGradient(target, w, h, route);
    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(elapsed * .21 + i * 1.7);
      const angle = -.42 + i * .38 + sway * .035;
      const reach = h * (.62 + .08 * Math.sin(elapsed * .3 + i));
      const spread = .075 + (i % 2) * .025;
      target.globalAlpha = strength * (.5 + .4 * Math.sin(elapsed * .4 + i * 2.3) ** 2);
      target.beginPath();
      target.moveTo(originX, h * .06);
      target.lineTo(originX + Math.sin(angle - spread) * reach * 1.5, h * .06 + Math.cos(angle - spread) * reach * 1.5);
      target.lineTo(originX + Math.sin(angle + spread) * reach * 1.5, h * .06 + Math.cos(angle + spread) * reach * 1.5);
      target.closePath();
      target.fill();
    }
    target.restore();
  }

  function drawMistBands(target, w, h, distance, elapsed, route, strength) {
    const [tone] = cloudTints[route];
    const sprite = cloudSprite(2, route);
    target.save();
    for (let i = 0; i < 2; i++) {
      const span = w + 700;
      const x = (((i * 510 - distance * (.07 + i * .03) - elapsed * (12 + i * 6)) % span) + span) % span - 400;
      const y = h * (.44 + i * .08) + Math.sin(elapsed * .3 + i) * 5;
      target.globalAlpha = strength * (route === "summit" ? .1 : .16) * (.7 + .3 * Math.sin(elapsed * .5 + i * 3));
      target.drawImage(sprite, x, y, 520 + i * 90, 74);
    }
    target.restore();
    return tone;
  }

  function drawPanoramicLayer(target, sheet, w, h, travel, cameraHeight) {
    const ratio = sheet.naturalWidth ? sheet.naturalWidth / sheet.naturalHeight : sheet.width / sheet.height;
    const paintedHeight = Math.max(h * 1.12, (w * 1.24) / ratio);
    const span = paintedHeight * ratio;
    const widthOffset = (span - w) * .5 + travel;
    const heightOffset = (h - paintedHeight) * .45 + cameraHeight;
    const first = Math.floor(widthOffset / span);
    for (let tile = first; tile * span - widthOffset < w; tile++) {
      const left = tile * span - widthOffset;
      if (tile % 2 === 0) {
        target.drawImage(sheet, left, heightOffset, span + .65, paintedHeight);
      } else {
        target.save();
        target.translate(left + span, 0);
        target.scale(-1, 1);
        target.drawImage(sheet, -.65, heightOffset, span + .65, paintedHeight);
        target.restore();
      }
    }

  }

  function drawCloudSea(target, w, h, distance, route) {
    const grade = light[route];
    const sheet = paintGrade(cloudSea, skyCache, route, grade.panorama, grade.color);
    if (sheet) {
      drawPanoramicLayer(target, sheet, w, h, distance * .029, 0);
    } else {
      const sky = target.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#80b9de");
      sky.addColorStop(.57, "#c5e8f7");
      sky.addColorStop(1, "#f4faff");
      target.fillStyle = sky;
      target.fillRect(0, 0, w, h);
    }
  }

  function drawSpruce(target, x, root, height, variety, route) {
    const sheet = paintGrade(spruce, spruceCache, route, light[route].spruce);
    if (!sheet) return false;
    const width = height * (sheet.width / sheet.height) * (.82 + variety * .29);
    target.save();
    target.translate(x, root);
    target.rotate((variety - .5) * .065);
    target.scale(variety < .5 ? -1 : 1, 1);
    target.drawImage(sheet, -width / 2, -height, width, height);
    target.restore();
    return true;
  }

  function auroraCurtain() {
    const sheet = plane(760, 150);
    const paint = sheet.getContext("2d");
    for (let x = 0; x < sheet.width; x += 2) {
      const wave = 79 + 20 * Math.sin(x * .011) + 11 * Math.cos(x * .0205 + .65);
      const height = 35 + 18 * Math.sin(x * .0068 + .8) + 11 * Math.cos(x * .016);
      const fold = .38 + .42 * Math.sin(x * .029 + Math.sin(x * .016)) ** 2 + .12 * Math.cos(x * .089);
      const vertical = paint.createLinearGradient(0, wave - height, 0, wave + 13);
      vertical.addColorStop(0, "#746fec00");
      vertical.addColorStop(.4, "rgba(87,177,165," + fold * .17 + ")");
      vertical.addColorStop(.78, "rgba(100,227,174," + fold * .44 + ")");
      vertical.addColorStop(1, "#adf8cf00");
      paint.fillStyle = vertical;
      paint.fillRect(x, wave - height, 2, height + 13);
    }
    return sheet;
  }

  function drawAurora(target, w, h, elapsed) {
    aurora ??= auroraCurtain();
    const drift = Math.sin(elapsed * .16) * w * .045;
    target.save();
    target.globalCompositeOperation = "screen";
    target.globalAlpha = .87;
    target.drawImage(aurora, -w * .12 + drift, h * .018, w * 1.26, h * .26);
    target.translate(w, 0);
    target.scale(-1, 1);
    target.globalAlpha = .35;
    target.drawImage(aurora, -w * .14 - drift, h * .033, w * 1.32, h * .22);
    target.restore();
  }

  function makePowderTile() {
    const size = 260;
    const sheet = plane(size * 2, size * 2);
    const paint = sheet.getContext("2d");
    // Reflected quadrants align the texture at each edge as the snow scrolls.
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        paint.save();
        paint.translate(x ? size * 2 : 0, y ? size * 2 : 0);
        paint.scale(x ? -1 : 1, y ? -1 : 1);
        paint.drawImage(powder, 0, 0, size, size);
        paint.restore();
      }
    }
    // Convert brightness into cool shadow alpha so runtime uses fast source-over instead of multiply.
    const img = paint.getImageData(0, 0, sheet.width, sheet.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114) / 255;
      const shade = Math.max(0, 1 - lum);
      d[i] = 128;
      d[i + 1] = 165;
      d[i + 2] = 192;
      d[i + 3] = Math.min(255, Math.round(shade * 220));
    }
    paint.putImageData(img, 0, 0);
    return sheet;
  }

  function drawPowder(target, w, h, shiftX, shiftY, zoom, route) {
    if (!isReady(powder)) return;
    powderTile ??= makePowderTile();
    if (!patterns.has(target)) patterns.set(target, target.createPattern(powderTile, "repeat"));
    const pattern = patterns.get(target);
    if (!pattern) return;

    const scale = Math.max(.66, zoom * 1.35);
    const span = powderTile.width * scale;
    const x = -((shiftX % span) + span) % span;
    const y = -((shiftY % span) + span) % span;
    target.save();
    target.globalAlpha = route === "summit" ? .14 : route === "valley" ? .22 : .55;
    target.translate(x, y);
    target.scale(scale, scale);
    target.fillStyle = pattern;
    target.fillRect(0, 0, (w - x) / scale, (h - y) / scale);
    target.restore();
  }

  return { drawPanorama, drawSpruce, drawPowder, drawAurora, drawCloudSea };
})();

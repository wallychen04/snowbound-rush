"use strict";

const byId = (id) => document.getElementById(id);
const stage = byId("stage");
const canvas = byId("game");
const ctx = canvas.getContext("2d", { alpha: false });
const menu = byId("menu");
const overlay = byId("overlay");
const dialogContent = byId("dialog-content");
const touchControls = byId("touch-controls");
const touchJump = byId("touch-jump");
const touchJumpSpan = touchJump.querySelector("span");
const touchFlip = byId("touch-flip");
const hudEl = byId("hud");
const avalancheMeter = byId("avalanche");
const dangerBox = avalancheMeter.parentElement;
const scoreLabel = byId("score");
const distanceLabel = byId("distance");
const coinsLabel = byId("coins");
const gapLabel = byId("gap");
const bestLabel = byId("best");
const routePicker = byId("route-picker");
const runStatus = byId("run-status");
const objectiveText = byId("objective-text");
const mountStatus = byId("mount-status");
const powerStatus = byId("power-status");
const caveStatus = byId("cave-status");
const multiplierLabel = byId("multiplier");
const recovery = byId("recovery");
const recoveryText = byId("recovery-text");
const helpButton = byId("help");
const bankLabel = byId("bank");
const format = new Intl.NumberFormat("zh-CN");
const limit = (value, min, max) => Math.max(min, Math.min(max, value));
const tau = Math.PI * 2;
const gravity = 1150;
const rampLaunchSpeed = 665;
const flipSpeed = 8.25;
const courseStretch = 1.64;
const startSpeed = 340;
const cruiseSpeed = 355;
const maxSkiSpeed = 550;
const initialGap = 540;
const maxGap = 585;
const dangerGap = 158;
const avalancheBaseSpeed = 365;
const avalancheAcceleration = 2.78;
const crashGapLoss = 92;
const pointsPerCoin = 25;
const recoveryTaps = 3;
const jumpBufferDuration = .13;
const coyoteDuration = .1;
const maxFlameDuration = 4.6;
const travelUnitsPerMeter = 12;
const caveSpacing = 765 * travelUnitsPerMeter;
const swordRange = 500 * travelUnitsPerMeter;
const magnetDuration = 8;
const eagleGrip = 66;
const eagleReleaseDuration = 1.15;
const mountCadence = { hare: 13.2, yak: 8.4, sled: 11.5 };
const smoothStep = (value) => {
  const t = limit(value, 0, 1);
  return t * t * (3 - 2 * t);
};
const routes = {
  ridge: {
    name: "霜脊山道", amplitude: 1, frequency: 1, grade: .15, pressure: 0, spacing: 1,
    cave: { start: 298, length: 218 },
    sky: ["#77cbdc", "#d9f2f4", "#a9d7e3"],
    far: ["#a1ccd7", "#91becd", "#e4f5f7"], near: ["#7ab0bf", "#619bad", "#c4e5eb"],
    woods: ["#639fa8", "#78b0b7", "#246075", "#4c8b97"],
    order: ["hare", "yak", "eagle"]
  },
  valley: {
    name: "落日沙海", amplitude: .74, frequency: 1.2, grade: .135, pressure: 8, spacing: .87,
    cave: { start: 264, length: 232 },
    sky: ["#ac8dad", "#f5dce4", "#b5b8d4"],
    far: ["#b1aec9", "#9398bb", "#eee0ee"], near: ["#8d98bc", "#6a7b9c", "#d6d5e9"],
    woods: ["#677c99", "#8793ab", "#30506a", "#526e8a"],
    order: ["yak", "hare", "eagle"]
  },
  summit: {
    name: "星海萤境", amplitude: 1.39, frequency: .99, grade: .185, pressure: 14, spacing: 1.04,
    cave: { start: 282, length: 224 },
    sky: ["#344478", "#819dc3", "#a3bdd6"],
    far: ["#8ba0be", "#657ca4", "#cad8ef"], near: ["#647ca6", "#485e89", "#b2c9e2"],
    woods: ["#4a6487", "#6986a7", "#24445f", "#456782"],
    order: ["eagle", "hare", "yak"]
  }
};
const mounts = {
  hare: { name: "雪兔", duration: Infinity, speed: 108, gravity: .76, armor: 0 },
  yak: { name: "高原牦牛", duration: Infinity, speed: 74, gravity: 1.04, armor: 2 },
  eagle: { name: "山鹰", duration: 7.5, speed: 155, armor: 0 },
  sled: { name: "救援雪橇", duration: Infinity, speed: 185, gravity: 1, armor: 1 }
};
const routeMountNames = {
  ridge: { hare: "雪兔", yak: "高原牦牛", eagle: "山鹰", sled: "救援雪橇" },
  valley: { hare: "耳廓狐", yak: "沙漠骆驼", eagle: "烈日金隼", sled: "沙海风艇" },
  summit: { hare: "荧光跃兽", yak: "晶甲巨兽", eagle: "星翼飞鳐", sled: "磁浮星艇" }
};
const routeChaserNames = { ridge: "雪崩", valley: "沙暴", summit: "星潮" };
const mountName = (kind) => routeMountNames[routeKey]?.[kind] ?? mounts[kind]?.name ?? "";
const chaserName = () => routeChaserNames[routeKey] ?? "雪崩";
const obstacles = {
  rock: { height: 35, reach: 27, landingWidth: 20, rebound: 510 },
  log: { height: 23, reach: 28, landingWidth: 23, rebound: 580 },
  gate: { height: 42, reach: 29 }
};
const powerUps = {
  sword: { name: "御剑", color: "#b5f4ff" },
  magnet: { name: "金币磁石", color: "#ffcf83" },
  charm: { name: "护雪符", color: "#cfc4ff" }
};
const goals = [
  { event: "coin", count: 4, label: "拾取 4 枚金币" },
  { event: "mount", count: 1, label: "搭乘 1 次动物" },
  { event: "flip", count: 1, label: "完成 1 次空翻" },
  { event: "recover", count: 1, label: "连按跳跃起身 1 次" },
  { event: "break", count: 2, label: "撞碎 2 个障碍" },
  { event: "passenger", count: 1, label: "用雪橇载上 1 位搭档" },
  { event: "flip", count: 3, label: "单局完成 3 次空翻" },
  { event: "distance", count: 700, label: "单局滑行 700 米" }
];
const outfits = {
  vermilion: { name: "朱红雪服", price: 0, colors: ["#8e2c27", "#ed5137", "#ff744e", "#bd362d"] },
  teal: { name: "冰湖雪服", price: 18, colors: ["#17515f", "#2c9e9b", "#83e4cd", "#247577"] },
  amber: { name: "琥珀雪服", price: 36, colors: ["#914b2a", "#e9a13f", "#ffd998", "#ad6329"] }
};

function load(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback; }
  catch { return fallback; }
}

function save(key, value) {
  try { localStorage.setItem(key, value); }
  catch { /* The current session still keeps its own settings and record. */ }
}

function readGear() {
  const defaults = { coins: 0, owned: ["vermilion"], equipped: "vermilion" };
  try {
    const saved = JSON.parse(load("snowbound-gear", "null"));
    if (!saved) return defaults;
    const coins = Number.isSafeInteger(saved.coins) && saved.coins >= 0 ? saved.coins : 0;
    const owned = Array.isArray(saved.owned)
      ? [...new Set(["vermilion", ...saved.owned.filter((key) => typeof key === "string" && Object.hasOwn(outfits, key))])]
      : defaults.owned;
    return { coins, owned, equipped: owned.includes(saved.equipped) ? saved.equipped : defaults.equipped };
  } catch {
    return defaults;
  }
}

const gear = readGear();
let best = Math.max(0, Number(load("snowbound-best", "0")) || 0);
const savedGoals = Number(load("snowbound-goals", "0"));
let completedGoals = Number.isInteger(savedGoals) ? limit(savedGoals, 0, goals.length) : 0;
const savedRoute = load("snowbound-route", "ridge");
let routeKey = Object.hasOwn(routes, savedRoute) ? savedRoute : "ridge";
let soundOn = load("snowbound-sound", "off") === "on";
let audio;
let mode = "menu";
let dialogKind;
let previousFocus;
let run;
let view = { width: 0, height: 0 };
let previousTime = 0;
let holdFlip = false;
let holdAction = false;
let activeFlipPointer = null;
let activeActionPointer = null;
let fallbackFull = false;
const soundButton = byId("sound");
const fullscreenButton = byId("fullscreen");

function updateSoundButton() {
  const label = soundOn ? "关闭音效" : "开启音效";
  soundButton.setAttribute("aria-label", label);
  soundButton.setAttribute("aria-pressed", String(soundOn));
  soundButton.title = label;
  soundButton.querySelector("use").setAttribute("href", soundOn ? "#volume" : "#mute");
}

function wakeAudio() {
  if (!soundOn || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume().catch(() => {});
}

function tone(from, to, duration, volume = .08, wave = "sine") {
  if (!soundOn || audio?.state !== "running") return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(.001, now + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start();
  oscillator.stop(now + duration);
}

function terrainWave(x) {
  const route = routes[routeKey];
  const t = x * route.frequency / courseStretch;
  if (routeKey === "valley") {
    // Long, rolling dunes through the forest floor.
    return route.amplitude * (62 * Math.sin(t * .0036) + 38 * Math.sin(t * .0071 - .8) +
      104 * Math.sin(t * .00132 - .9) + 22 * Math.sin(t * .0026 + 1.3));
  }
  if (routeKey === "summit") {
    // Steeper ridges with stepped cliff shelves.
    return route.amplitude * (64 * Math.sin(t * .0045) + 26 * Math.sin(t * .0089 - .8) +
      90 * Math.sin(t * .00152 - .9) + 20 * Math.sin(t * .0058 + .4) ** 3 + 6 * Math.sin(t * .0151));
  }
  return route.amplitude * (70 * Math.sin(t * .0042) + 30 * Math.sin(t * .0083 - .8) +
    96 * Math.sin(t * .00146 - .9) + 4 * Math.sin(t * .017));
}

function downhill(x) {
  if (x <= 0) return 0;
  const grade = routes[routeKey].grade;
  const ramp = 260;
  return x < ramp ? grade * (x * x) / (2 * ramp) : grade * (x - ramp / 2);
}

function outdoorGround(x) {
  return downhill(x) + terrainWave(x);
}

function ground(x) {
  const outdoor = outdoorGround(x);
  const cave = caveAt(x);
  if (cave) {
    const progress = (x - cave.start) / (cave.end - cave.start);
    return outdoor + 365 * smoothStep((progress - .075) / .33) * (1 - smoothStep((progress - .47) / .49));
  }
  const approach = caveApproachAt(x);
  if (!approach) return outdoor;
  const progress = (x - approach.lipStart) / (approach.start - approach.lipStart);
  return outdoor - 49 * Math.sin(progress * Math.PI) ** 2;
}

function slope(x) {
  return (ground(x + 4) - ground(x - 4)) / 8;
}

function caveSpan(index) {
  const layout = routes[routeKey].cave;
  const start = layout.start * travelUnitsPerMeter + index * caveSpacing;
  const length = layout.length * travelUnitsPerMeter;
  return { index, start, end: start + length, merge: start + length + 765,
    lipStart: start - 590, iceStart: start + length * .51, iceEnd: start + length * .615 };
}

function caveAt(x) {
  const first = routes[routeKey].cave.start * travelUnitsPerMeter;
  if (x < first) return null;
  const cave = caveSpan(Math.floor((x - first) / caveSpacing));
  return x < cave.end ? cave : null;
}

function caveApproachAt(x) {
  const first = routes[routeKey].cave.start * travelUnitsPerMeter;
  const next = caveSpan(Math.max(0, Math.ceil((x - first) / caveSpacing)));
  return x >= next.lipStart && x < next.start ? next : null;
}

function caveDepth(cave, x) {
  return smoothStep(Math.min(x - cave.start, cave.end - x) / 330);
}

function caveRoof(cave, x) {
  const position = x - cave.start;
  const depth = caveDepth(cave, x);
  const stone = 11 * Math.sin(position * .024) + 8 * Math.sin(position * .051 + .7);
  const notch = 27 * Math.max(0, 1 - Math.abs(position - (cave.end - cave.start) * .61) / 102);
  return outdoorGround(x) - 218 - (1 - depth) * 46 - depth * (62 + stone - notch);
}

function caveUpper(cave, x) {
  const progress = limit((x - cave.start) / (cave.end - cave.start), 0, 1);
  const ridge = 354 + 20 * Math.sin(progress * tau) + 15 * Math.cos(progress * tau * 2);
  return outdoorGround(x) - ridge * (1 - smoothStep((x - cave.end) / (cave.merge - cave.end)));
}

function takeCaveLift(cave) {
  if (!cave || run.x < cave.lipStart + 68 || run.x > cave.start - 106 || run.caveLift ||
      run.mount?.kind === "eagle") return false;
  if (!run.grounded && run.y > ground(run.x) + 12) return false;
  run.caveLift = { cave, x: run.x, y: run.y, landingX: cave.start + 335 };
  launch(-560);
  run.boost = Math.max(run.boost, .75);
  notice("借坡跃上洞顶");
  return true;
}

function flyCaveLift(dt, previousY) {
  const lift = run.caveLift;
  const { cave } = lift;
  if (run.x < cave.start) {
    const progress = smoothStep((run.x - lift.x) / (cave.start - lift.x));
    run.y = lift.y + (caveUpper(cave, cave.start) - 47 - lift.y) * progress;
  } else {
    const progress = limit((run.x - cave.start) / (lift.landingX - cave.start), 0, 1);
    run.y = caveUpper(cave, run.x) - 47 * (1 - smoothStep(progress)) - 26 * Math.sin(progress * Math.PI) ** 2;
    if (progress === 1) {
      run.caveLift = null;
      run.grounded = true;
      run.coyote = coyoteDuration;
      run.flightHoldLocksFlip = holdAction || holdFlip;
      land();
    }
  }
  if (dt) run.velocityY = (run.y - previousY) / dt;
  run.airTime += dt;
}

function caveIceAt(cave, x) {
  return cave && x >= cave.iceStart && x <= cave.iceEnd;
}

function advanceCave(dt) {
  const retainingUpper = run.caveLane === "upper" && run.cave && run.x < run.cave.merge;
  const cave = caveAt(run.x) ?? (retainingUpper ? run.cave : null);
  if (cave?.start !== run.cave?.start) {
    run.cave = cave;
    const highEnough = cave && run.y <= caveUpper(cave, run.x) + 7;
    const highEagle = highEnough && run.mount?.kind === "eagle";
    run.caveLane = !cave ? "" : run.sword || highEagle ? "overfly"
      : run.caveLift?.cave.start === cave.start || highEnough ? "upper" : "lower";
    if (run.caveLane === "lower") notice("进入冰岩洞");
    if (run.caveLane === "upper") notice("洞顶雪道");
  }
  run.caveRoofCooldown = Math.max(0, run.caveRoofCooldown - dt);
  return run.caveLane === "lower" ? cave : null;
}

function touchCaveRoof(cave) {
  if (!cave || run.sword || run.grounded) return;
  const headroom = run.mount?.kind === "eagle" ? 88 : run.mount ? 69 : 58;
  const limitY = caveRoof(cave, run.x) + headroom;
  if (run.y >= limitY) return;
  run.y = limitY;
  run.velocityY = Math.max(105, -run.velocityY * .26);
  if (run.caveRoofCooldown > 0) return;
  run.caveRoofCooldown = .61;
  run.speed *= .86;
  run.rotation = 0;
  run.airTime = 0;
  notice("擦到洞顶");
  spray(run.x, limitY - headroom + 5, 10, "#bddeee");
  tone(205, 117, .14, .042, "triangle");
}

function landOnCaveTop(previousX, previousY) {
  if (run.caveLane !== "overfly" || !run.cave) return false;
  const top = caveUpper(run.cave, run.x);
  const priorTop = caveUpper(run.cave, previousX);
  if (previousY > priorTop + 4 || run.y < top) return false;
  run.caveLane = "upper";
  run.y = top;
  run.grounded = true;
  run.coyote = coyoteDuration;
  land();
  notice("洞顶雪道");
  return true;
}

function cameraScale(width) {
  return limit(.86 - (width - 390) * .0001, .78, .86);
}

function horizontalZoom(width) {
  return limit(.51 + width * .00032, .61, .86) * cameraScale(width);
}

function addRamp(objects, x) {
  objects.push({ kind: "ramp", x });
  const takeoffX = x - 5;
  const takeoffY = ground(takeoffX) - 55 * .53;
  const averageSpeed = cruiseSpeed + 72 + Math.max(0, slope(x + 90)) * 110;
  for (const time of [.31, .54, .77]) {
    const coinX = takeoffX + averageSpeed * time;
    const skierY = takeoffY - rampLaunchSpeed * time + .5 * gravity * time * time;
    const offset = ground(coinX) - skierY + 24;
    if (offset >= 45) objects.push({ kind: "coin", x: coinX, offset });
  }
}

function newRun() {
  const [first, second, third] = routes[routeKey].order;
  const opening = [
    { kind: "coin", x: 250, offset: 28 }, { kind: "coin", x: 296, offset: 28 },
    { kind: "coin", x: 342, offset: 28 }, { kind: "coin", x: 388, offset: 28 },
    { kind: "rock", x: 610 }, { kind: "coin", x: 610, offset: 105 },
    { kind: "sword", x: 785, offset: 118 }, { kind: first, x: 915 },
    { kind: "magnet", x: 1215, offset: 31 }, { kind: second, x: 1955 },
    { kind: "log", x: 2300 }, { kind: "gate", x: 2445 },
    { kind: "charm", x: 2680, offset: 34 }, { kind: "sled", x: 3025 }, { kind: third, x: 3500 }
  ];
  const objects = [{ kind: "station", x: -40 }, ...opening.map((object) => ({ ...object, x: object.x * courseStretch }))];
  addRamp(objects, 1450 * courseStretch);
  return {
    x: 0, y: ground(0), velocityY: 0, speed: startSpeed, grounded: true, angle: Math.atan(slope(0)),
    rotation: 0, airTime: 0, elapsed: 0, gap: initialGap, coins: 0, score: 0, invulnerable: 0,
    stumble: 0, taps: 0, boost: 0, flame: 0, mount: null, chain: 0, chainClock: 0,
    jumpBuffer: 0, coyote: 0, hitstop: 0, shake: 0, zoomSmooth: 1, coinStreak: 0, coinClock: 0,
    goalProgress: 0, distance: 0, cameraY: ground(0), trailClock: 0, notices: [], particles: [], tracks: [],
    rings: [], ribbon: [], coinPulls: [],
    sword: null, magnetUntil: 0, charm: false, skyBlend: 0, skyElevation: 0, nextCloudX: 0,
    cave: null, caveLane: "", caveLift: null, caveRoofCooldown: 0, onCaveIce: false, nextCaveReward: 0,
    departingEagle: null, flightHoldLocksFlip: false,
    motion: {
      gait: 0, pressure: .24, tuck: 0, jump: "takeoff", landedAt: -Infinity, landingTurn: 0,
      hitAt: -Infinity, hitAngle: 0, recoveredAt: -Infinity, recoveryAngle: 0, recoveryFall: 0,
      mountedAt: -Infinity, departingMount: null
    },
    objects,
    nextObject: 3950 * courseStretch,
    group: 0,
    lastPattern: ""
  };
}

function addCoinArc(objects, centerX, count = 5, peak = 112) {
  const half = (count - 1) / 2;
  for (let i = 0; i < count; i++) {
    const step = i - half;
    objects.push({ kind: "coin", x: centerX + step * 52, offset: peak - 10 * step * step });
  }
}

function fillTrack() {
  const route = routes[routeKey];
  const visibleWorld = view.width / Math.max(.45, horizontalZoom(view.width) * .85);
  const lookAhead = run.x + Math.max(1850, visibleWorld + 750);
  for (let cave = caveSpan(run.nextCaveReward); cave.start < lookAhead; cave = caveSpan(++run.nextCaveReward)) {
    addCoinArc(run.objects, (cave.iceStart + cave.iceEnd) / 2, 3, 88);
    for (let i = 0; i < 3; i++) {
      run.objects.push({ kind: "coin", upper: cave.index, x: cave.start + 690 + i * 74, offset: 31 });
    }
  }
  while (run.nextObject < lookAhead) {
    const x = run.nextObject;
    const cave = caveAt(x);
    if (cave) {
      run.nextObject = cave.end + 220;
      continue;
    }
    const group = run.group++;
    const intensity = limit(run.distance / 1200, 0, 1);
    const stepScale = route.spacing * courseStretch * (1.23 - intensity * .065);
    let advance = 365 + Math.random() * 125;

    if (group % 12 === 4) {
      const item = ["magnet", "charm", "sword"][Math.floor(group / 12) % 3];
      run.objects.push({ kind: item, x, offset: item === "sword" ? 119 : 33 });
    } else if (group % 7 === 0) {
      const mountSlot = group / 7;
      const mountPool = mountSlot % 3 === 2 ? ["sled"] : route.order;
      const kind = mountPool[(mountSlot + Math.floor(Math.random() * mountPool.length)) % mountPool.length];
      run.objects.push({ kind, x });
      advance = 360 + Math.random() * 115;
    } else {
      const patterns = ["rock-arc", "ramp-flight", "log-gate", "coin-river", "gate-rush"];
      if (run.distance > 280) patterns.push("double-hop");
      const nextPatterns = patterns.filter((pattern) => pattern !== run.lastPattern);
      const pick = nextPatterns[Math.floor(Math.random() * nextPatterns.length)];
      run.lastPattern = pick;

      if (pick === "ramp-flight") {
        addRamp(run.objects, x);
        if (Math.random() < .28) {
          run.objects.push({ kind: "eagle", x: x + 360 * courseStretch });
          advance = 570 + Math.random() * 120;
        } else {
          advance = 470 + Math.random() * 120;
        }
      } else if (pick === "log-gate") {
        run.objects.push({ kind: "log", x });
        run.objects.push({ kind: "gate", x: x + (165 + Math.random() * 55) * courseStretch });
        addCoinArc(run.objects, x + 85 * courseStretch, 3, 98);
        advance = 490 + Math.random() * 125;
      } else if (pick === "coin-river") {
        const count = 5 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) {
          run.objects.push({ kind: "coin", x: x + i * 64, offset: 28 + Math.sin(i * .7) * 6 });
        }
        advance = 440 + Math.random() * 110;
      } else if (pick === "double-hop") {
        const firstKind = Math.random() > .45 ? "rock" : "log";
        const secondKind = Math.random() > .45 ? "rock" : "gate";
        const span = (230 + Math.random() * 55) * courseStretch;
        run.objects.push({ kind: firstKind, x });
        addCoinArc(run.objects, x + span * .5, 3, 118);
        run.objects.push({ kind: secondKind, x: x + span });
        advance = 530 + Math.random() * 130;
      } else if (pick === "gate-rush") {
        run.objects.push({ kind: "gate", x });
        addCoinArc(run.objects, x, 3, 114);
        advance = 365 + Math.random() * 120;
      } else {
        const kind = Math.random() > .38 ? "rock" : "log";
        run.objects.push({ kind, x });
        addCoinArc(run.objects, x, 4, 110);
        advance = 370 + Math.random() * 120;
      }
    }
    run.nextObject += advance * stepScale;
  }
  run.objects = run.objects.filter((object) => !object.used && object.x > run.x - Math.max(700, visibleWorld));
}

function multiplier() {
  return 1 + Math.floor(completedGoals / 2) * .5;
}

function updateGoal(event, amount = 1) {
  const goal = goals[completedGoals];
  if (goal?.event !== event) return;
  run.goalProgress = event === "distance" ? amount : run.goalProgress + amount;
  if (run.goalProgress < goal.count) return;
  completedGoals++;
  run.goalProgress = 0;
  run.score += 100 * multiplier();
  save("snowbound-goals", String(completedGoals));
  notice("挑战完成 · 得分 ×" + multiplier(), "#7ef7e6");
}

function syncText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

let lastHudGap = -1;
let lastHudClose = null;
let lastHudLabel = "";

function syncHud() {
  const distance = run.distance;
  const score = Math.floor(run.score);
  const goal = goals[completedGoals];
  const mount = run.mount;
  const flying = mount?.kind === "eagle";
  syncText(multiplierLabel, "×" + multiplier());
  syncText(objectiveText, goal
    ? goal.label + " · " + Math.min(run.goalProgress, goal.count) + "/" + goal.count
    : "全部挑战已完成");
  const status = [];
  if (mount) {
    status.push(flying ? mountName(mount.kind) + " " + Math.ceil(mount.time) + "秒" : mountName(mount.kind));
    if (mount.kind === "sled") status.push(mount.passengers.length + "/3 位搭档");
    if (!flying) status.push(mount.armor > 0 ? "护甲 " + mount.armor : "可挡 1 次撞击");
    if (flying) status.push(mount.time < 1 ? "即将松爪" : run.caveLane === "lower" ? "洞内低飞" : "长按爬升 · 松开滑翔");
  }
  if (run.flame > 0) status.push("烈焰冲刺 " + run.flame.toFixed(1) + "秒");
  if (run.chain > 1) status.push(run.chain + " 连招");
  const hideMount = status.length === 0;
  if (mountStatus.hidden !== hideMount) mountStatus.hidden = hideMount;
  if (!hideMount) syncText(mountStatus, status.join(" · "));
  const effects = [];
  if (run.skyBlend > .42) effects.push("云海");
  if (run.sword) effects.push("御剑 " + Math.ceil((run.sword.endX - run.x) / travelUnitsPerMeter) + " m");
  if (run.magnetUntil > run.elapsed) effects.push("磁石 " + Math.ceil(run.magnetUntil - run.elapsed) + "秒");
  if (run.charm) effects.push("护雪符 ×1");
  const hidePower = effects.length === 0;
  if (powerStatus.hidden !== hidePower) powerStatus.hidden = hidePower;
  if (!hidePower) syncText(powerStatus, effects.join(" · "));
  const approach = caveApproachAt(run.x);
  const atRamp = approach && run.x >= approach.lipStart + 68 && run.x <= approach.start - 106 && !flying;
  const caveLabel = run.caveLane === "upper" ? "洞顶雪道" : run.caveLift ? "跃向洞顶"
    : run.caveLane === "lower" ? (run.onCaveIce ? "冰岩洞 · 薄冰减速" : "冰岩洞")
    : atRamp ? "助跳坡 · 点按起跳去洞顶" : "";
  const hideCave = !caveLabel || Boolean(run.sword);
  if (caveStatus.hidden !== hideCave) caveStatus.hidden = hideCave;
  if (!hideCave) syncText(caveStatus, caveLabel);
  const hideRecovery = mode !== "running" || run.stumble === 0;
  if (recovery.hidden !== hideRecovery) recovery.hidden = hideRecovery;
  if (!hideRecovery) syncText(recoveryText, "连按跳跃起身 " + run.taps + "/" + recoveryTaps);
  const jumpLabel = flying ? (run.caveLane === "lower" ? "洞内低飞" : "长按爬升") : run.stumble > 0 ? "起身" : "跳跃";
  if (jumpLabel !== lastHudLabel) {
    lastHudLabel = jumpLabel;
    syncText(touchJumpSpan, jumpLabel);
    touchJump.setAttribute("aria-label", jumpLabel);
  }
  const hasSword = Boolean(run.sword);
  if (touchJump.hidden !== hasSword) touchJump.hidden = hasSword;
  const hideFlip = flying || hasSword;
  if (touchFlip.hidden !== hideFlip) touchFlip.hidden = hideFlip;
  syncText(scoreLabel, format.format(score));
  syncText(distanceLabel, format.format(distance));
  syncText(coinsLabel, format.format(run.coins));
  const gapInt = Math.round(run.gap);
  if (gapInt !== lastHudGap) {
    lastHudGap = gapInt;
    avalancheMeter.value = gapInt;
    syncText(gapLabel, Math.ceil(run.gap / 12) + " m");
  }
  const isClose = run.gap < dangerGap;
  if (isClose !== lastHudClose) {
    lastHudClose = isClose;
    dangerBox.classList.toggle("is-close", isClose);
  }
  return { score, distance };
}

function setMode(nextMode) {
  mode = nextMode;
  stage.dataset.mode = nextMode;
  menu.hidden = nextMode !== "menu";
  hudEl.hidden = nextMode === "menu";
  runStatus.hidden = nextMode === "menu";
  if (nextMode !== "running") recovery.hidden = true;
  touchControls.hidden = nextMode !== "running";
}

function selectRoute(key) {
  routeKey = key;
  stage.dataset.route = key;
  byId("stage-route").textContent = routes[key].name;
  for (const button of routePicker.querySelectorAll("[data-route]")) {
    button.setAttribute("aria-pressed", String(button.dataset.route === key));
  }
  save("snowbound-route", key);
}

function startRun() {
  closeOverlay(false);
  previousFocus = null;
  holdFlip = false;
  holdAction = false;
  activeFlipPointer = null;
  activeActionPointer = null;
  wakeAudio();
  snowModels.prewarm(routeKey, outfits[gear.equipped].colors);
  run = newRun();
  lastHudGap = -1;
  lastHudClose = null;
  setMode("running");
  fillTrack();
  syncHud();
  notice(chaserName() + "警报！", "#ff8a75");
  canvas.setAttribute("tabindex", "-1");
  canvas.focus({ preventScroll: true });
  tone(255, 620, .16, .05, "triangle");
}

function backToMenu() {
  closeOverlay(false);
  previousFocus = null;
  holdFlip = false;
  holdAction = false;
  setMode("menu");
  byId("start").focus({ preventScroll: true });
}

function showOverlay(kind, content) {
  if (overlay.hidden) previousFocus = document.activeElement;
  dialogKind = kind;
  byId("close").hidden = kind === "end";
  dialogContent.innerHTML = content;
  overlay.hidden = false;
  helpButton.disabled = true;
  const focusTarget = dialogContent.querySelector("button:not(:disabled)");
  (focusTarget ?? byId("close")).focus({ preventScroll: true });
}

function closeOverlay(restore) {
  overlay.hidden = true;
  dialogKind = undefined;
  helpButton.disabled = false;
  if (restore && previousFocus instanceof HTMLElement && !previousFocus.closest("[hidden]")) {
    previousFocus.focus({ preventScroll: true });
  }
  if (restore) previousFocus = null;
}

function openHelp() {
  if (dialogKind === "help") return;
  holdFlip = false;
  holdAction = false;
  if (mode === "running") setMode("paused");
  showOverlay("help", `
    <h2 id="overlay-title">玩法说明</h2>
    <ul>
      <li>点按 <kbd>空格</kbd>、<kbd>W</kbd> 或游戏画面起跳（支持落地前提前缓冲按键），摔倒后快速按三次起身。</li>
      <li>空中长按跳跃键或 <kbd>↑</kbd> 空翻，翻完一圈松开。稳稳落地会触发<strong>烈焰冲刺</strong>，高速冲破前方岩石与木栅！</li>
      <li>踩到岩石或倒木顶部会借力弹起；贴地可推滚倒木撞碎前方木栅。</li>
      <li>雪兔、牦牛和救援雪橇不会限时消失，会一直护送你直到替你抵挡撞击；搭上山鹰后长按爬升、松开滑翔。</li>
      <li>救援雪橇最多可载三位动物搭档，搭档优先挡撞。完成挑战可永久提高本机得分倍率。</li>
      <li>跳起拾取蓝色飞剑，自动御剑冲刺 500 米。山鹰也能带你进入云海，那里有独立的金币路线。</li>
      <li>金币磁石会吸取附近的金币，持续 8 秒。护雪符可抵消一次撞击或落地失误。</li>
      <li>冰岩洞连在雪道上。贴地穿过洞顶较低的地方，遇到蓝色薄冰可以跳过，避免减速。</li>
      <li>洞口前出现「助跳坡」提示时点按起跳，即可借坡跃上洞顶雪道。贴地滑行会进入下方洞穴。</li>
    </ul>
    <button class="primary" type="button" data-action="dismiss">知道了</button>`);
}

function syncGear() {
  save("snowbound-gear", JSON.stringify(gear));
  syncText(bankLabel, format.format(gear.coins));
}

function openGear(focusReturn = false) {
  const items = Object.entries(outfits).map(([key, outfit]) => {
    const owned = gear.owned.includes(key);
    const active = gear.equipped === key;
    const label = active ? "已装备" : owned ? "选用" : outfit.price + " 金币";
    return `<div class="gear-item">
      <span style="background:${outfit.colors[1]}" aria-hidden="true"></span><strong>${outfit.name}</strong>
      <button class="secondary" type="button" data-outfit="${key}" ${active || (!owned && gear.coins < outfit.price) ? "disabled" : ""} aria-label="${outfit.name} ${label}">${label}</button>
    </div>`;
  }).join("");
  showOverlay("gear", `
    <h2 id="overlay-title">装备</h2>
    <p>已存金币 ${format.format(gear.coins)}</p>
    <div class="model-inspector">
      <canvas data-model-preview width="480" height="220" aria-label="当前雪服的立体模型"></canvas>
      <label>旋转模型 <input type="range" data-model-angle min="-135" max="135" step="15" value="30"></label>
    </div>
    <div class="gear-list">${items}</div>
    <button class="primary" type="button" data-action="dismiss">返回</button>`);
  drawOutfitPreview();
  if (focusReturn) dialogContent.querySelector('[data-action="dismiss"]').focus({ preventScroll: true });
}

function drawOutfitPreview() {
  const preview = dialogContent.querySelector("[data-model-preview]");
  const angle = Number(dialogContent.querySelector("[data-model-angle]").value);
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = 480;
  const height = 220;
  if (preview.width !== width * ratio || preview.height !== height * ratio) {
    preview.width = width * ratio;
    preview.height = height * ratio;
  }
  const context = preview.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  const floor = context.createRadialGradient(width * .5, height * .84, 2, width * .5, height * .84, width * .26);
  floor.addColorStop(0, "#14384eaa");
  floor.addColorStop(.52, "#234e6388");
  floor.addColorStop(1, "#61bfd500");
  context.fillStyle = floor;
  context.beginPath();
  context.ellipse(width * .5, height * .85, width * .32, 22, 0, 0, tau);
  context.fill();
  context.save();
  context.translate(width * .5, height * .84);
  context.scale(2.42, 2.42);
  snowModels.draw(context, "skier", {
    yaw: angle * Math.PI / 180, outfit: outfits[gear.equipped].colors
  });
  context.restore();
}

function equip(key) {
  if (dialogKind !== "gear" || !Object.hasOwn(outfits, key)) return;
  if (!gear.owned.includes(key)) {
    const cost = outfits[key].price;
    if (gear.coins < cost) return;
    gear.coins -= cost;
    gear.owned.push(key);
  }
  gear.equipped = key;
  syncGear();
  openGear(true);
}

function pause() {
  if (mode !== "running") return;
  holdFlip = false;
  holdAction = false;
  setMode("paused");
  showOverlay("pause", `
    <h2 id="overlay-title">已暂停</h2>
    <p>继续后，雪崩会从原处追赶。</p>
    <div class="dialog-actions">
      <button class="primary" type="button" data-action="dismiss"><svg><use href="#play"/></svg>继续滑雪</button>
      <button class="secondary" type="button" data-action="menu">返回首页</button>
    </div>`);
}

function dismissDialog() {
  if (dialogKind === "end") return;
  if (mode === "paused") {
    closeOverlay(false);
    previousFocus = null;
    setMode("running");
    canvas.focus({ preventScroll: true });
  } else {
    closeOverlay(true);
  }
}

function finish() {
  const { score, distance } = syncHud();
  const newBest = score > best;
  if (newBest) {
    best = score;
    bestLabel.textContent = format.format(best);
    save("snowbound-best", String(best));
  }
  holdFlip = false;
  holdAction = false;
  setMode("ended");
  tone(225, 67, .45, .1, "triangle");
  showOverlay("end", `
    <h2 id="overlay-title">${chaserName()}追上你了</h2>
    <p>${routes[routeKey].name} · ${newBest ? "新纪录！" : "最高分 " + format.format(best)}</p>
    <dl class="results">
      <div><dt>本局得分</dt><dd>${format.format(score)}</dd></div>
      <div><dt>滑行距离</dt><dd>${format.format(distance)} m</dd></div>
      <div><dt>收集金币</dt><dd>${format.format(run.coins)}</dd></div>
    </dl>
    <div class="dialog-actions">
      <button class="primary" type="button" data-action="start"><svg><use href="#play"/></svg>再滑一次</button>
      <button class="secondary" type="button" data-action="menu">返回首页</button>
    </div>`);
}

function notice(text, color = "#f4feff") {
  run.notices.push({ text, color, x: run.x, y: run.y - 104, age: 0 });
}

const mountAccent = {
  hare: "#8af2ff",
  yak: "#ffbe6b",
  eagle: "#ffd875",
  sled: "#76f7d4"
};

function pulseRing(x, y, color = "#fff2b2", maxRadius = 62, duration = .38, lineWidth = 4) {
  run.rings.push({ x, y, color, maxRadius, duration, lineWidth, age: 0 });
  if (run.rings.length > 18) run.rings.shift();
}

function spray(x, y, count, color = "#def7fb", shape = "snow") {
  const wood = shape === "wood";
  const feather = shape === "feather";
  const star = shape === "star";
  const spark = shape === "spark";
  for (let i = 0; i < count; i++) {
    const life = feather ? .72 + Math.random() * .48
      : wood ? .42 + Math.random() * .4
      : star ? .36 + Math.random() * .28
      : spark ? .24 + Math.random() * .26
      : .22 + Math.random() * .35;
    const vx = feather ? -95 + Math.random() * 140
      : star ? -180 + Math.random() * 360
      : spark ? -240 + Math.random() * 160
      : -150 + Math.random() * (wood ? 390 : 210);
    const vy = feather ? -10 - Math.random() * 45
      : star ? -135 + Math.random() * 110
      : spark ? -50 - Math.random() * 95
      : -18 - Math.random() * 115;
    run.particles.push({
      x, y, vx, vy,
      life, age: 0,
      size: feather ? 4.2 + Math.random() * 2.8 : star ? 3.2 + Math.random() * 3 : 1.2 + Math.random() * 3.4,
      color, shape,
      spin: wood ? 4 + (i % 4) * 2 : feather ? (Math.random() > .5 ? 1 : -1) * (2.5 + Math.random() * 2.5) : star ? 5 : 0
    });
  }
  if (run.particles.length > 240) run.particles.splice(0, run.particles.length - 240);
}

function launch(velocity, action = "takeoff") {
  run.grounded = false;
  run.coyote = 0;
  run.jumpBuffer = 0;
  run.velocityY = velocity;
  run.airTime = 0;
  run.rotation = 0;
  run.motion.jump = action;
  spray(run.x - 6, run.y - 3, 13);
  if (action === "rebound") {
    pulseRing(run.x, run.y - 8, "#bdf7ff", 54, .34, 3.5);
    spray(run.x, run.y - 10, 6, "#d7fbff", "star");
  }
  tone(185, 410, .16, .065, "triangle");
}

function primaryAction() {
  if (mode !== "running" || run.sword || run.caveLift) return;
  if (run.stumble > 0) {
    run.taps++;
    if (run.taps >= recoveryTaps) {
      beginRecovery();
      run.stumble = 0;
      run.invulnerable = .6;
      run.speed = Math.max(startSpeed * .83, run.speed);
      run.gap = Math.min(maxGap, run.gap + 25);
      const amount = Math.round(35 * multiplier());
      run.score += amount;
      notice("快速起身 +" + amount);
      updateGoal("recover");
      tone(270, 540, .17, .06, "triangle");
    } else {
      tone(110 + run.taps * 48, 200 + run.taps * 48, .08, .055, "triangle");
    }
    return;
  }
  if (takeCaveLift(caveApproachAt(run.x))) return;
  if (run.grounded || run.coyote > 0) {
    launch(-558);
  } else if (run.mount?.kind !== "eagle") {
    run.jumpBuffer = jumpBufferDuration;
  }
}

function trick(label, value) {
  run.chain = run.chainClock > 0 ? run.chain + 1 : 1;
  run.chainClock = 4.2;
  const amount = Math.round(value * (1 + Math.min(4, run.chain - 1) * .2) * multiplier());
  run.score += amount;
  notice(label + " +" + amount, "#ffe066");
}

function crash(message) {
  if (run.invulnerable > 0) return;
  if (run.sword || spendCharm()) return;
  const motion = run.motion;
  motion.hitAt = run.elapsed;
  motion.hitAngle = Math.atan2(Math.sin(run.angle - run.rotation), Math.cos(run.angle - run.rotation));
  motion.recoveredAt = -Infinity;
  run.gap = Math.max(0, run.gap - crashGapLoss);
  run.invulnerable = 1.45;
  run.stumble = 1.5;
  run.taps = 0;
  run.speed *= .66;
  run.boost = 0;
  run.flame = 0;
  run.mount = null;
  run.chain = 0;
  run.chainClock = 0;
  run.shake = Math.max(run.shake, 11);
  run.hitstop = Math.max(run.hitstop, .04);
  notice(message, "#ff7b6b");
  spray(run.x, run.y - 8, 21);
  tone(126, 54, .21, .075, "triangle");
}

function land() {
  const completeTurns = Math.round(run.rotation / tau);
  const turn = run.rotation - completeTurns * tau;
  const aligned = Math.abs(turn) < .92;
  if (aligned) {
    run.motion.landedAt = run.elapsed;
    run.motion.landingTurn = turn;
  }
  if (!aligned) {
    crash("空翻失误");
  } else if (completeTurns > 0) {
    trick(completeTurns > 1 ? completeTurns + " 周空翻" : "完美空翻", 150 * completeTurns);
    run.gap = Math.min(maxGap, run.gap + 94 * completeTurns);
    run.boost = Math.max(run.boost, 1.85);
    run.flame = Math.min(maxFlameDuration, Math.max(run.flame, 0) + 2.2 + (completeTurns - 1) * 1.1);
    run.shake = Math.max(run.shake, 4.5 + completeTurns * 1.5);
    if (completeTurns > 1) run.hitstop = Math.max(run.hitstop, .03);
    pulseRing(run.x, run.y - 14, "#ffd56b", 76 + completeTurns * 18, .44, 4.5);
    if (completeTurns > 1) pulseRing(run.x, run.y - 14, "#ff7b29", 104 + completeTurns * 16, .52, 3.5);
    spray(run.x, run.y - 8, 12 + completeTurns * 5, "#ffae42", "spark");
    spray(run.x, run.y - 14, 5 + completeTurns * 3, "#fff09c", "star");
    updateGoal("flip", completeTurns);
    tone(390, 1040, .25, .065, "triangle");
  }
  spray(run.x, run.y, 12 + Math.round(limit(run.velocityY / 58, 0, 13)));
  run.rotation = 0;
  return aligned;
}

function pickUpMount(kind) {
  const config = mounts[kind];
  const label = mountName(kind);
  const sledLabel = mountName("sled");
  const current = run.mount;
  if (current?.kind === "sled") {
    if (kind === "sled") {
      if (current.armor < mounts.sled.armor) {
        current.armor = mounts.sled.armor;
        notice(sledLabel + "护甲修复");
      } else {
        trick(sledLabel + "冲刺", 60);
        run.boost = Math.max(run.boost, 1.2);
      }
      run.gap = Math.min(maxGap, run.gap + 42);
      tone(440, 870, .2, .065, "triangle");
      return true;
    }
    if (current.passengers.length < 3) {
      current.passengers.push(kind);
      trick(label + " 上车", 100);
      updateGoal("passenger");
    } else if (current.armor < mounts.sled.armor) {
      current.armor = mounts.sled.armor;
      notice(sledLabel + "护甲修复");
    } else {
      return false;
    }
  } else if (current && current.kind === kind && kind !== "eagle") {
    if (current.armor < config.armor) {
      current.armor = config.armor;
      notice(label + " 护甲恢复");
    } else {
      trick(label + " 加速", 55);
      run.boost = Math.max(run.boost, 1.2);
    }
  } else {
    const passengers = kind === "sled" && current ? [current.kind] : [];
    run.mount = { kind, time: config.duration, armor: config.armor, passengers, previousKind: current?.kind };
    run.motion.mountedAt = run.elapsed;
    trick("搭乘" + label, kind === "sled" ? 110 : 65);
    if (kind === "eagle") {
      run.mount.flapPhase = current?.kind === "eagle" ? current.flapPhase : 0;
      run.mount.lift = current?.kind === "eagle" ? current.lift : .55;
      run.velocityY = run.grounded ? 0 : limit(run.velocityY, -212, 62);
      run.grounded = false;
      run.airTime = 0;
      run.rotation = 0;
      run.invulnerable = Math.max(run.invulnerable, .42);
    }
    if (passengers.length === 1) updateGoal("passenger");
  }
  if (kind !== "sled") updateGoal("mount");
  const accent = mountAccent[kind] ?? "#a8f2ff";
  pulseRing(run.x, run.y - 26, accent, 72, .42, 4);
  spray(run.x, run.y - 24, 8, accent, "star");
  if (kind === "eagle") spray(run.x, run.y - 44, 6, "#d9a966", "feather");
  run.gap = Math.min(maxGap, run.gap + 62);
  tone(440, 870, .24, .07, "triangle");
  return true;
}

function eaglePosition(object) {
  const approach = limit((object.x - run.x) / (370 * courseStretch), 0, 1);
  const x = object.x + 46 * approach;
  const clearance = 60 + 114 * approach ** 1.38 + 6 * Math.sin(run.elapsed * 3 + object.x * .041);
  return { x, y: ground(x) - clearance };
}

function releaseFlightInput() {
  if (run && !holdAction && !holdFlip) run.flightHoldLocksFlip = false;
}

function updateEagle(dt, surface, climbing, cave) {
  const eagle = run.mount;
  const clearance = Math.min(surface, ground(run.x + 78) + 24) - run.y;
  const ceiling = limit(view.height * .5, 154, 272);
  const verticalTarget = cave
    ? slope(run.x) * run.speed + limit((surface - run.y - 77) * 3.45, -190, 180)
    : climbing
    ? limit((clearance - ceiling) * 2.7, -211, 30)
    : limit((clearance - 82) * 2.29 + Math.min(0, slope(run.x + 65) * run.speed * .16), -192, 149);
  run.velocityY += (verticalTarget - run.velocityY) * (1 - Math.exp(-4.25 * dt));
  run.y += run.velocityY * dt;
  if (eagle.time < mounts.eagle.duration - .4 && run.y > surface - 22) {
    run.y = surface - 22;
    run.velocityY = Math.min(0, run.velocityY);
  }
  const wingEffort = climbing || clearance < 65 ? 1 : .09;
  eagle.lift += (wingEffort - eagle.lift) * Math.min(1, dt * 5.2);
  eagle.flapPhase += dt * (3.5 + eagle.lift * 7);
}

function cloudFloor() {
  return limit(view.height * .5, 154, 272) - 61;
}

function swordAltitude() {
  return Math.max(330, cloudFloor() + 150);
}

function pickUpPower(object, y) {
  const { kind } = object;
  if (kind === "sword") {
    if (run.sword) return;
    if (run.mount?.kind === "eagle") {
      run.mount.time = 0;
      advanceMount(0);
    }
    run.sword = {
      startX: run.x,
      endX: run.x + swordRange,
      startHeight: Math.max(16, ground(run.x) - run.y),
      startSpeed: run.speed
    };
    run.grounded = false;
    run.airTime = 0;
    run.rotation = 0;
    run.coyote = 0;
    run.jumpBuffer = 0;
    run.velocityY = Math.max(-65, run.velocityY);
    notice("御剑冲刺 500 m");
  } else if (kind === "magnet") {
    run.magnetUntil = run.elapsed + magnetDuration;
    notice("金币磁石 · 8 秒");
  } else {
    if (run.charm) return;
    run.charm = true;
    notice("护雪符 · 抵挡一次");
  }
  object.used = true;
  const { color } = powerUps[kind];
  pulseRing(object.x, y, color, 73, .43, 4);
  spray(object.x, y, 13, color, "star");
  tone(480, kind === "sword" ? 1320 : 1010, .27, .067, "triangle");
}

function spendCharm() {
  if (!run.charm) return false;
  run.charm = false;
  run.invulnerable = .62;
  notice("护雪符挡下撞击");
  pulseRing(run.x, run.y - 23, powerUps.charm.color, 84, .45, 4.5);
  spray(run.x, run.y - 23, 12, powerUps.charm.color, "star");
  tone(325, 720, .19, .055, "triangle");
  return true;
}

function swordFlightHeight(sword, x) {
  const distance = (x - sword.startX) / travelUnitsPerMeter;
  const skim = 20 + (sword.startHeight - 20) * (1 - smoothStep(distance / 42));
  const climb = smoothStep((distance - 39) / 162);
  const descent = smoothStep((distance - 377) / 123);
  const cruise = skim + (swordAltitude() - 20) * climb;
  return cruise + (43 - cruise) * descent;
}

function updateSword(dt, surface, sword) {
  const height = swordFlightHeight(sword, run.x);
  const clearance = surface - run.y;
  const relativeSpeed = (swordFlightHeight(sword, run.x + 18) - swordFlightHeight(sword, run.x - 18)) * run.speed / 36;
  const target = slope(run.x) * run.speed - relativeSpeed + limit((clearance - height) * 5.3, -195, 235);
  run.velocityY += (target - run.velocityY) * (1 - Math.exp(-dt * 8));
  run.y = Math.min(surface - 9, run.y + run.velocityY * dt);
}

function endSword() {
  run.sword = null;
  run.airTime = 0;
  run.flightHoldLocksFlip = holdAction || holdFlip;
  run.invulnerable = Math.max(run.invulnerable, .5);
  pulseRing(run.x, run.y - 13, powerUps.sword.color, 62, .46, 3.2);
  notice("御剑 500 m 完成");
  tone(820, 415, .24, .056, "triangle");
}

function advanceClouds(dt, altitude) {
  const flying = run.mount?.kind === "eagle" || run.sword || (run.skyElevation > .02 && !run.grounded);
  const climbDistance = run.sword ? (run.x - run.sword.startX) / travelUnitsPerMeter : Infinity;
  const exposedAltitude = altitude * smoothStep((climbDistance - 39) / 61);
  const target = flying ? smoothStep((exposedAltitude - cloudFloor()) / 63) : 0;
  run.skyBlend += (target - run.skyBlend) * (1 - Math.exp(-dt * 4.6));
  if (target === 0 && run.skyBlend < .003) run.skyBlend = 0;
  const ceiling = run.sword ? swordAltitude() : cloudFloor() + 61;
  const elevation = flying ? smoothStep((exposedAltitude - 36) / (ceiling - 36)) : 0;
  run.skyElevation += (elevation - run.skyElevation) * (1 - Math.exp(-dt * 4.4));
  if (!elevation && run.skyElevation < .003) run.skyElevation = 0;
  if (run.skyBlend < .19) return;

  run.nextCloudX = Math.max(run.nextCloudX, run.x + 156);
  const height = run.sword ? swordAltitude() : cloudFloor() + 49;
  while (run.nextCloudX < run.x + 1850) {
    const start = run.nextCloudX;
    for (let i = 0; i < 6; i++) {
      const offset = height + 24 + (run.sword ? 15 : 26) * Math.sin(i * .64);
      run.objects.push({ kind: "coin", x: start + i * 68, offset, sky: true });
    }
    run.nextCloudX += 650;
  }
}

function advanceMount(dt) {
  if (run.departingEagle) {
    const departing = run.departingEagle;
    departing.time -= dt;
    departing.x += (departing.speed + 75) * dt;
    departing.y -= (84 + (eagleReleaseDuration - departing.time) * 92) * dt;
    if (departing.time <= 0) run.departingEagle = null;
  }
  const mount = run.mount;
  if (!mount || !Number.isFinite(mount.time) || (mount.time -= dt) > 0) return;
  if (mount.kind === "eagle") {
    run.departingEagle = {
      x: run.x, y: run.y, speed: run.speed, time: eagleReleaseDuration,
      phase: mount.flapPhase, lift: mount.lift
    };
    run.flightHoldLocksFlip = holdAction || holdFlip;
    run.airTime = 0;
    notice("山鹰松爪");
  } else {
    run.motion.departingMount = { mount, x: run.x, y: run.y, age: 0, speed: run.speed };
  }
  run.mount = null;
}

function crashAngle() {
  const motion = run.motion;
  const age = run.elapsed - motion.hitAt;
  const progress = smoothStep(age / .34);
  const turn = .51 - motion.hitAngle;
  const arc = Math.atan2(Math.sin(turn), Math.cos(turn));
  return motion.hitAngle + arc * progress + Math.sin(age * 14) * Math.max(0, .09 - age * .22);
}

function beginRecovery() {
  run.motion.recoveredAt = run.elapsed;
  run.motion.recoveryAngle = crashAngle();
  run.motion.recoveryFall = limit((run.elapsed - run.motion.hitAt) / .53, 0, .73);
}

function advanceSkierMotion(dt) {
  const motion = run.motion;
  const mount = run.mount?.kind;
  const dropAge = run.departingEagle ? eagleReleaseDuration - run.departingEagle.time : Infinity;
  const tuck = !run.grounded && mount !== "eagle" && run.airTime > .175 && dropAge >= .27 &&
    !run.flightHoldLocksFlip && (holdAction || holdFlip);
  motion.tuck += ((tuck ? 1 : 0) - motion.tuck) * (1 - Math.exp(-dt * 12));
  const compression = limit((slope(run.x - 44) - slope(run.x + 53)) * 2.9, 0, .54);
  const pressure = .16 + limit((run.speed - 255) / 315, 0, 1) * .28 + compression;
  motion.pressure += (pressure - motion.pressure) * (1 - Math.exp(-dt * 7.6));
  motion.gait = (motion.gait + dt * (.61 + run.speed / 675)) % 1;
  const departing = motion.departingMount;
  if (departing) {
    departing.age += dt;
    departing.x += departing.speed * Math.max(.05, .57 - departing.age * .72) * dt;
    departing.y = ground(departing.x);
    if (departing.age >= .55) motion.departingMount = null;
  }
}

function destroyObstacle(object, height) {
  object.used = true;
  if (routeKey === "summit") {
    spray(object.x, height - 14, 15, "#6ef7f0", "star");
    spray(object.x, height - 22, 10, "#df82ff", "spark");
  } else if (routeKey === "valley") {
    spray(object.x, height - 13, 16, "#d98b4a", "wood");
    spray(object.x, height - 22, 9, "#f5ca7a");
  } else if (object.kind === "rock") {
    spray(object.x, height - 12, 19, "#c8e2e8");
  } else {
    spray(object.x, height - 13, 13, "#a77555", "wood");
    spray(object.x, height - 24, 8, "#e2bd87", "wood");
  }
  updateGoal("break");
  tone(218, 90, .13, .07, "triangle");
}

function pushLog(log, speed) {
  log.rollSpeed = Math.max(log.rollSpeed ?? 0, speed);
  log.nextPushAt = run.elapsed + .38;
  const pushedBefore = log.pushed;
  log.pushed = true;
  spray(log.x, ground(log.x) - 4, 12);
  return !pushedBefore;
}

function advanceLogs(dt) {
  for (const log of run.objects) {
    if (log.used || !log.rollSpeed) continue;
    log.rollSpeed = Math.max(0, log.rollSpeed + (slope(log.x) * 115 - 100 - log.rollSpeed * .17) * dt);
    let travel = log.rollSpeed * dt;
    const contact = log.x + obstacles.log.reach;
    let nearest;
    let clearance = travel;
    for (const object of run.objects) {
      if (object.used || object.x <= log.x || !Object.hasOwn(obstacles, object.kind)) continue;
      if (object.kind === "log" && (object.rollSpeed ?? 0) >= log.rollSpeed) continue;
      const distance = Math.max(0, object.x - obstacles[object.kind].reach - contact);
      if (distance < clearance) {
        nearest = object;
        clearance = distance;
      }
    }
    if (nearest) {
      const speed = log.rollSpeed;
      if (nearest.kind === "gate" && speed >= 220) {
        trick("倒木撞开木栅", 100);
        destroyObstacle(nearest, ground(nearest.x));
        log.rollSpeed *= .7;
      } else if (nearest.kind === "log" && speed >= 115) {
        pushLog(nearest, speed * .82);
        log.rollSpeed *= .51;
        travel = clearance;
      } else {
        log.rollSpeed = 0;
        travel = clearance;
        spray(log.x + travel + 22, ground(log.x + travel) - 11, 12, "#e4f6f7");
        tone(150, 87, .12, .06, "triangle");
      }
    }
    log.x += travel;
    log.rollPhase = (log.rollPhase ?? 0) + travel / 9;
  }
}

function landOnObstacle(previousX, previousY) {
  if (run.caveLane === "upper" || run.caveLift) return false;
  if (run.y <= previousY || run.stumble > 0) return false;
  for (const object of run.objects) {
    const obstacle = Object.hasOwn(obstacles, object.kind) ? obstacles[object.kind] : null;
    if (object.used || object.hit || !obstacle?.rebound || object.x < previousX - obstacle.landingWidth ||
        object.x > run.x + obstacle.landingWidth) continue;
    const top = ground(object.x) - obstacle.height;
    if (previousY > top || run.y < top) continue;
    const fraction = (top - previousY) / (run.y - previousY);
    const landingX = previousX + (run.x - previousX) * fraction;
    if (Math.abs(landingX - object.x) > obstacle.landingWidth) continue;

    run.y = top;
    if (!land()) {
      object.hit = true;
      return true;
    }
    if (object.kind === "log") {
      if (pushLog(object, Math.max(310, run.speed * 1.37))) trick("踩木弹跳", 65);
    } else {
      object.hit = true;
      trick("借石弹跳", 55);
    }
    launch(-obstacle.rebound, "rebound");
    return true;
  }
  return false;
}

function hitObstacle(object, height) {
  if (run.invulnerable > 0 || run.sword || object.hit) return;
  const mount = run.mount;
  if (object.kind === "log") {
    if (run.elapsed < (object.nextPushAt ?? 0) || (object.rollSpeed ?? 0) >= run.speed) return;
    if (pushLog(object, Math.max(315, run.speed * 1.32))) trick("推滚倒木", 35);
    run.speed *= mount?.kind === "sled" || run.flame > 0 ? .95 : .85;
    tone(170, 109, .17, .065, "triangle");
    return;
  }
  if (run.flame > 0) {
    trick(object.kind === "rock" ? "烈焰碎石" : "烈焰破栅", 85);
    run.shake = Math.max(run.shake, 7);
    run.hitstop = Math.max(run.hitstop, .035);
    run.invulnerable = .22;
    pulseRing(object.x, height - 20, "#ff8c38", 88, .4, 5);
    spray(object.x, height - 18, 12, "#ffae42", "spark");
    spray(object.x, height - 22, 6, "#fff09c", "star");
    destroyObstacle(object, height);
    return;
  }
  if (object.kind === "gate" && (mount?.kind === "sled" || run.speed >= 455)) {
    trick("冲破木栅", 75);
    run.shake = Math.max(run.shake, 5.5);
    pulseRing(object.x, height - 22, "#ffe099", 68, .36, 4);
  } else if (spendCharm()) {
    object.hit = true;
    return;
  } else if (mount?.passengers.length > 0) {
    const dropped = mount.passengers.pop();
    run.shake = Math.max(run.shake, 6);
    pulseRing(run.x, run.y - 26, mountAccent[dropped] ?? "#aef4ff", 72, .38, 4);
    notice(mountName(dropped) + " 挡住了撞击");
  } else if (mount?.armor > 0) {
    mount.armor--;
    run.shake = Math.max(run.shake, 6);
    pulseRing(run.x, run.y - 28, "#ffd480", 78, .38, 4.5);
    spray(run.x + 12, run.y - 24, 9, "#ffe39c", "star");
    trick("护甲挡撞", 45);
  } else if (mount && mount.kind !== "eagle") {
    const lost = mount;
    run.mount = null;
    run.motion.departingMount = { mount: lost, x: run.x, y: run.y, age: 0, speed: run.speed };
    run.invulnerable = .75;
    run.speed *= .88;
    run.shake = Math.max(run.shake, 7.5);
    run.hitstop = Math.max(run.hitstop, .03);
    pulseRing(run.x, run.y - 24, mountAccent[lost.kind] ?? "#fff", 74, .4, 4);
    spray(run.x, run.y - 20, 8, mountAccent[lost.kind] ?? "#fff", "star");
    notice(mountName(lost.kind) + " 替你挡下撞击");
    destroyObstacle(object, height);
    return;
  } else {
    object.hit = true;
    const hitRock = routeKey === "summit" ? "撞上晶簇" : routeKey === "valley" ? "撞上砂岩" : "撞上岩石";
    const hitGate = routeKey === "summit" ? "撞上光栅" : routeKey === "valley" ? "撞上石门" : "撞上木栅";
    crash(object.kind === "rock" ? hitRock : hitGate);
    return;
  }
  run.invulnerable = .28;
  destroyObstacle(object, height);
}

function collectCoin(x, y) {
  run.coins++;
  run.coinStreak++;
  run.coinClock = .85;
  if (gear.coins < Number.MAX_SAFE_INTEGER) {
    gear.coins++;
    syncGear();
  }
  run.score += pointsPerCoin * multiplier();
  if (run.coinStreak > 0 && run.coinStreak % 8 === 0) {
    trick("连吃金币", 50);
    run.gap = Math.min(maxGap, run.gap + 22);
    pulseRing(x, y, "#ffe37a", 64, .4, 3.5);
    spray(x, y, 7, "#fff2a6", "star");
  }
  updateGoal("coin");
  spray(x, y, 5, "#ffd361");
  spray(x, y, 3, "#fff3a6", "star");
  const pitch = 620 * Math.pow(1.06, Math.min(12, run.coinStreak - 1));
  tone(pitch, pitch * 1.55, .105, .055, "triangle");
}

function advanceCoinPulls(dt) {
  for (const coin of run.coinPulls) {
    coin.age += dt;
    if (coin.age >= .19) collectCoin(run.x, run.y - 24);
  }
  run.coinPulls = run.coinPulls.filter((coin) => coin.age < .19);
}

function collision(previousX) {
  const magnet = run.magnetUntil > run.elapsed;
  for (const object of run.objects) {
    if (object.used || (object.sky && run.skyBlend < .12)) continue;
    if (object.upper !== undefined && run.caveLane !== "upper") continue;
    if ((run.caveLane === "upper" || run.caveLift) && object.upper === undefined && !object.sky &&
        object.kind !== "eagle") continue;
    const obstacle = Object.hasOwn(obstacles, object.kind) ? obstacles[object.kind] : null;
    const reach = magnet && object.kind === "coin" ? 160 : obstacle?.reach ?? 30;
    if (object.x > run.x + reach || object.x < previousX - reach) continue;
    const height = object.upper === undefined ? ground(object.x) : caveUpper(caveSpan(object.upper), object.x);
    if (object.kind === "coin") {
      const y = height - object.offset;
      const delta = Math.abs(run.y - 24 - y);
      if (delta <= 30 && Math.abs(run.x - object.x) <= 30) {
        object.used = true;
        collectCoin(object.x, y);
      } else if (magnet && Math.hypot((object.x - run.x) / 160, delta / 122) <= 1) {
        object.used = true;
        run.coinPulls.push({ x: object.x, y, age: 0 });
      }
    } else if (Object.hasOwn(powerUps, object.kind)) {
      const y = height - object.offset;
      if (run.stumble === 0 && Math.abs(run.y - 26 - y) <= 42) pickUpPower(object, y);
    } else if (object.kind === "eagle") {
      const approaching = eaglePosition(object);
      if (!run.sword && !run.stumble && approaching.x <= run.x + 29 && Math.abs(run.y - eagleGrip - approaching.y) < 55) {
        object.used = pickUpMount(object.kind);
      }
    } else if (Object.hasOwn(mounts, object.kind)) {
      if (!run.sword && !run.stumble && Math.abs(run.y - height) <= 38) {
        object.used = pickUpMount(object.kind);
      }
    } else if (object.kind === "ramp") {
      if (run.grounded && run.stumble === 0 && run.x >= object.x - 5) {
        object.used = true;
        run.boost = Math.max(run.boost, .85);
        launch(-rampLaunchSpeed);
        pulseRing(run.x, run.y - 12, "#9df4ff", 66, .38, 4);
        spray(run.x, run.y - 8, 7, "#d9fcff", "star");
        notice("跳台起飞");
      }
    } else if (obstacle && run.y > height - obstacle.height) {
      hitObstacle(object, height);
    }
  }
}

function simulate(dt) {
  run.shake = Math.max(0, run.shake - dt * 28);
  if (run.hitstop > 0) {
    run.hitstop = Math.max(0, run.hitstop - dt);
    return;
  }
  run.elapsed += dt;
  const recoveringNaturally = run.stumble > 0 && run.stumble <= dt;
  run.stumble = Math.max(0, run.stumble - dt);
  if (recoveringNaturally) beginRecovery();
  run.invulnerable = Math.max(0, run.invulnerable - dt);
  run.boost = Math.max(0, run.boost - dt);
  run.flame = Math.max(0, run.flame - dt);
  run.jumpBuffer = Math.max(0, run.jumpBuffer - dt);
  run.coyote = Math.max(0, run.coyote - dt);
  run.coinClock = Math.max(0, run.coinClock - dt);
  if (run.coinClock === 0) run.coinStreak = 0;
  run.chainClock = Math.max(0, run.chainClock - dt);
  if (run.chainClock === 0) run.chain = 0;
  advanceMount(dt);
  advanceLogs(dt);
  releaseFlightInput();
  const sword = run.sword;
  const mount = run.mount ? mounts[run.mount.kind] : null;
  const flying = run.mount?.kind === "eagle";
  const climbing = flying && run.caveLane !== "lower" && (holdAction || holdFlip);
  const descent = run.caveLane === "upper" && run.cave
    ? (caveUpper(run.cave, run.x + 4) - caveUpper(run.cave, run.x - 4)) / 8 : slope(run.x);
  const flameBonus = run.flame > 0 ? (flying ? 55 : 155) : 0;
  const boostBonus = run.boost > 0 ? (flying ? 45 : 120) : 0;
  const skiSpeed = Math.min(maxSkiSpeed, cruiseSpeed + run.elapsed * 1.8) +
    Math.max(run.caveLane ? -.43 : -.08, descent) * (flying ? 36 : 155) + Math.max(boostBonus, flameBonus);
  const mountSpeed = (mount?.speed ?? 0) * (climbing ? .58 : 1);
  const carry = run.departingEagle && !run.grounded && !mount
    ? Math.max(0, run.departingEagle.speed - skiSpeed) * (run.departingEagle.time / eagleReleaseDuration)
    : 0;
  const swordSpeed = sword
    ? sword.startSpeed + (1040 - sword.startSpeed) * smoothStep(((run.x - sword.startX) / travelUnitsPerMeter - 12) / 94)
    : 0;
  const targetSpeed = sword ? swordSpeed : run.stumble > 0 ? 150 : skiSpeed + mountSpeed + carry;
  const skatingOnIce = !sword && run.grounded && run.caveLane === "lower" && caveIceAt(run.cave, run.x);
  run.speed += (targetSpeed * (skatingOnIce ? .82 : 1) - run.speed) * Math.min(1, dt * 2.8);
  const avalancheSpeed = avalancheBaseSpeed + routes[routeKey].pressure * 1.45 + run.elapsed * avalancheAcceleration;
  run.gap = limit(run.gap + (run.speed - avalancheSpeed) * .48 * dt, 0, maxGap);
  const previousX = run.x;
  const previousY = run.y;
  const nextX = run.x + run.speed * dt;
  run.x = sword ? Math.min(nextX, sword.endX) : nextX;
  run.score += (run.x - previousX) / travelUnitsPerMeter * multiplier();
  run.distance = Math.floor(run.x / travelUnitsPerMeter);
  updateGoal("distance", run.distance);
  const cave = advanceCave(dt);
  const upper = run.caveLane === "upper" ? run.cave : null;
  const surface = upper ? caveUpper(upper, run.x) : ground(run.x);
  const ramp = !upper && run.objects.find((object) =>
    object.kind === "ramp" && !object.used && run.x >= object.x - 60 && run.x <= object.x + 7
  );
  const skiSurface = ramp ? surface - (run.x - ramp.x + 60) * .53 : surface;
  if (sword) {
    updateSword(dt, surface, sword);
  } else if (run.caveLift) {
    flyCaveLift(dt, previousY);
  } else if (flying) {
    updateEagle(dt, surface, climbing && !cave, cave);
  } else if (run.grounded) {
    run.y = skiSurface;
    run.coyote = coyoteDuration;
    if (run.jumpBuffer > 0 && run.stumble === 0) {
      if (!takeCaveLift(caveApproachAt(run.x))) launch(-558);
    }
  } else {
    run.airTime += dt;
    run.velocityY += gravity * (mount?.gravity ?? 1) * dt;
    run.y += run.velocityY * dt;
    const flipping = !run.flightHoldLocksFlip && (holdFlip || (holdAction && run.airTime > .075));
    if (flipping) {
      run.rotation += flipSpeed * dt;
    } else if (run.rotation > 0) {
      const nearest = Math.round(run.rotation / tau) * tau;
      const diff = nearest - run.rotation;
      if (Math.abs(diff) < .78) run.rotation += diff * Math.min(1, dt * 11);
    }
    if (!landOnCaveTop(previousX, previousY) && !landOnObstacle(previousX, previousY) &&
        run.y >= skiSurface && run.velocityY > 0) {
      run.y = skiSurface;
      run.grounded = true;
      run.coyote = coyoteDuration;
      const aligned = land();
      if (aligned && run.jumpBuffer > 0 && run.stumble === 0 && !takeCaveLift(caveApproachAt(run.x))) launch(-558);
    }
  }
  touchCaveRoof(cave);
  const ice = !sword && run.grounded && caveIceAt(cave, run.x);
  if (ice && !run.onCaveIce) {
    notice("薄冰减速");
    spray(run.x, run.y, 8, "#a8dcf1");
  }
  run.onCaveIce = Boolean(ice);
  const contactGrade = run.grounded ? (upper ? descent : slope(run.x)) - (ramp ? .53 : 0) : 0;
  const tilt = run.grounded ? Math.atan(contactGrade) : limit(run.velocityY / 1450, -.26, .28);
  run.angle += (tilt - run.angle) * Math.min(1, dt * 14);
  const lift = run.caveLift;
  const fit = lift && run.x < lift.cave.start ? smoothStep((run.x - lift.x) / (lift.cave.start - lift.x)) : 0;
  const cameraSurface = lift && !upper ? surface + (caveUpper(lift.cave, lift.cave.start) - surface) * fit : surface;
  const slopeAhead = (upper ? caveUpper(upper, run.x + 140) : ground(run.x + 140)) - surface;
  const altitude = Math.max(0, cameraSurface - run.y);
  advanceClouds(dt, (cave && !sword) || lift ? 0 : altitude);
  const targetZoom = limit(1 - altitude * .00062 - Math.max(0, run.speed - 440) * .00042, .81, 1);
  run.zoomSmooth += (targetZoom - run.zoomSmooth) * Math.min(1, dt * 3.4);
  const cameraTarget = cameraSurface + limit(slopeAhead * .2, -32, 32) -
    Math.max(0, altitude - view.height * .24) * .78 - run.skyElevation * view.height * .29;
  run.cameraY += (cameraTarget - run.cameraY) * Math.min(1, dt * 5.2);
  collision(previousX);
  advanceCoinPulls(dt);
  if (sword && run.x >= sword.endX) endSword();
  advanceSkierMotion(dt);
  fillTrack();
  if (run.grounded || run.flame > 0 || flying) {
    run.trailClock += dt;
    if (run.trailClock > .042) {
      if (run.flame > 0) {
        spray(run.x - 16, run.y - 18, 3, Math.random() > .45 ? "#ff9233" : "#ffe066", "spark");
      }
      if (flying) {
        if (climbing && Math.random() < .42) {
          spray(run.x - 10, run.y - eagleGrip + 4, 1, Math.random() > .5 ? "#c9965d" : "#efd097", "feather");
        }
      } else if (run.grounded) {
        const mKind = run.mount?.kind;
        spray(run.x - 18, run.y - 2, run.boost > 0 || run.flame > 0 || mount ? 5 : 2, snowWorlds.palettes[routeKey].spray);
        if (mKind === "hare" && Math.random() < .55) {
          spray(run.x - 14, run.y - 10, 1, "#9ef6ff", "star");
        } else if (mKind === "sled") {
          spray(run.x - 38, run.y - 12, 2, Math.random() > .5 ? "#ffbe5c" : "#8df5e5", "spark");
        } else if (mKind === "yak" && Math.random() < .5) {
          spray(run.x - 22, run.y - 4, 2, "#e8f7fb");
        }
      }
      run.trailClock = 0;
    }
  }
  const flippingAir = !run.grounded && run.rotation > .12;
  const wantRibbon = run.sword || run.flame > 0 || flippingAir || (flying && !climbing);
  if (wantRibbon) {
    const ribbonKind = run.sword ? "sword" : run.flame > 0 ? "flame" : flippingAir ? (run.rotation >= tau - .92 ? "gold" : "flip") : "wind";
    const ry = run.sword ? run.y - 3 : flying ? run.y - eagleGrip + 4 : run.y - 28;
    run.ribbon.push({ x: run.x, y: ry, age: 0, kind: ribbonKind });
    if (run.sword && Math.random() < .7) {
      spray(run.x - 12 - Math.random() * 20, ry + (Math.random() - .5) * 22, 1, Math.random() > .5 ? "#ffffff" : "#8fe3ff", "glint");
    }
    if (run.ribbon.length > 22) run.ribbon.shift();
  }
  for (const pt of run.ribbon) pt.age += dt;
  run.ribbon = run.ribbon.filter((pt) => pt.age < .34);
  for (const ring of run.rings) ring.age += dt;
  run.rings = run.rings.filter((ring) => ring.age < ring.duration);
  if (run.grounded) {
    const last = run.tracks.at(-1);
    if (!last || run.x - last.x >= 12) run.tracks.push({ x: run.x, y: run.y });
  }
  const trackEdge = run.x - Math.max(510, view.width * .65);
  while (run.tracks[0]?.x < trackEdge) run.tracks.shift();
  for (const dot of run.particles) {
    dot.age += dt;
    if (dot.shape === "feather") {
      dot.x += (dot.vx + Math.sin(dot.age * 7 + dot.size) * 42) * dt;
      dot.y += (dot.vy + 45) * dt;
      dot.vy += 32 * dt;
    } else if (dot.shape === "star") {
      dot.x += dot.vx * dt;
      dot.y += dot.vy * dt;
      dot.vx *= Math.pow(.25, dt);
      dot.vy *= Math.pow(.25, dt);
    } else {
      dot.x += dot.vx * dt;
      dot.y += dot.vy * dt;
      dot.vy += 190 * dt;
    }
  }
  run.particles = run.particles.filter((dot) => dot.age < dot.life);
  run.notices = run.notices.filter((item) => (item.age += dt) < 1.45);
  if (run.gap <= 0) finish();
}
function polygon(points, color) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function ellipse(x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function line(points, color, width) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

function randomAt(index) {
  const mixed = Math.sin(index * 143.749 + 49.71) * 15873.191;
  return mixed - Math.floor(mixed);
}

function mountainRange(w, h, offset, spacing, ridge, size, front, shade, snow) {
  const first = Math.floor(offset / spacing) - 2;
  const last = first + Math.ceil(w / spacing) + 5;
  for (let i = first; i < last; i++) {
    const x = i * spacing + (randomAt(i + 721) - .5) * spacing * .44 - offset;
    const span = spacing * (1.59 + randomAt(i + 19) * .41);
    const height = size * (.68 + randomAt(i + 950) * .43);
    const summit = h * ridge - height + h * .05 * randomAt(i);
    const point = (xx, yy) => [x + xx * span, summit + yy * height];
    const leftFoot = point(-.66, 1.65);
    const rightFoot = point(.63, 1.65);
    const bend = (randomAt(i + 65) - .5) * .14;
    const shape = [leftFoot, point(-.50, .93), point(-.43, .73), point(-.34, .66), point(-.27, .48),
      point(-.21, .43), point(-.14, .22), point(-.097, .20), point(0, 0), point(.064, .106),
      point(.123, .15), point(.17, .30), point(.23, .36), point(.30, .62), point(.38, .65),
      point(.48, .93), rightFoot];
    polygon(shape, front);
    polygon([point(0, 0), ...shape.slice(9), point(.03 + bend, 1.65), point(.15, .96),
      point(.10 + bend, .59), point(.07, .45), point(-.02, .27)], shade);
    polygon([point(-.41, .75), point(-.27, .48), point(-.21, .43), point(-.14, .22),
      point(-.097, .20), point(0, 0), point(.041, .2), point(.01, .46), point(-.065, .32),
      point(-.155, .62), point(-.147, .43), point(-.28, .69), point(-.255, .55)], snow);
    polygon([point(0, 0), ...shape.slice(9, 15), point(.29, .58), point(.35, .76),
      point(.23, .63), point(.17, .41), point(.12, .54), point(.055, .27)], snow + "a6");
    polygon([point(-.48, .97), point(-.29, .7), point(-.18, .64), point(-.25, 1.01),
      point(-.35, 1.08), point(-.32, .87)], snow + "7c");
    for (let j = 0; j < 5; j++) {
      const seed = i * 49 + j * 6;
      const indent = 1 - randomAt(seed) * .77;
      const side = j % 2 ? 1 : -1;
      const reach = (.14 + randomAt(seed + 8) * .31) * side;
      polygon([point((reach + bend) * .64, indent), point(reach * .73, indent + .047),
        point(reach, indent + .21 + randomAt(seed + 9) * .27),
        point(reach * .85, indent + .125)], snow + "66");
    }
  }
}

function fir(x, root, height, dark, light, snow = false, seed = 0) {
  const half = height * (.19 + .1 * randomAt(seed + 93));
  const lean = height * (randomAt(seed + 109) - .5) * .075;
  const layers = snow ? 5 : 3;
  line([[x + lean, root - height * .52], [x, root + 2]], dark, Math.max(1, height * .047));
  for (let i = layers - 1; i >= 0; i--) {
    const level = i / (layers - 1);
    const tip = root - height + height * level * .56;
    const width = half * (.4 + level * .63);
    const peak = x + (1 - level) * lean;
    const base = tip + height * (.32 + level * .105);
    const arm = width * (.82 + .34 * randomAt(seed * 91 + i));
    const notch = height * .035;
    polygon([[peak, tip], [x - width * .58, base - notch * 3.45], [x - width, base - notch * 1.05],
      [x - width * .61, base - notch], [x - width * .75, base + notch * .42], [x - width * .19, base],
      [x + arm * .63, base + notch * .42], [x + arm, base - notch * .1],
      [x + arm * .47, base - notch * 2.75]], dark);
    polygon([[peak, tip], [x - width, base - notch * 1.05], [x - width * .34, base - notch * .6],
      [x + width * .04, base - notch * .27]], light);
    if (snow) {
      polygon([[peak, tip], [x - width * .8, base - notch * 1.53],
        [x - width * .43, base - notch * 1.45], [x - width * .11, base - notch * 2.68],
        [x + width * .2, base - notch * 2.37]], i % 2 ? "#c0dde9" : "#e2f3f8");
      if (i > 0) polygon([[x + width * .13, base - notch * 2.37], [x + arm * .63, base - notch * 1.17],
        [x + arm * .87, base - notch * .54], [x + arm * .29, base - notch *.78]], "#aacbdc");
    }
  }
}

function forest(w, h, offset) {
  const woods = routes[routeKey].woods;
  const baseline = (x) => h * .7 + 19 * Math.sin(x / 165) + 27 * Math.cos(x / 320);
  const bank = [];
  for (let x = -10; x <= w + 15; x += 15) bank.push([x, baseline(x + offset)]);
  bank.push([w + 15, h], [-10, h]);
  polygon(bank, woods[0]);
  const first = Math.floor(offset / 34) - 2;
  for (let i = first; i < first + Math.ceil(w / 34) + 5; i++) {
    const trackX = i * 34 + 23 * randomAt(i + 910);
    const y = baseline(trackX) + randomAt(i + 512) * 20;
    fir(trackX - offset, y, 20 + randomAt(i + 20) * 39, woods[0], woods[1], false, i + 400);
  }
}

const renderCache = { key: "", snow: null, sky: null, danger: null };

function getRenderGradients(w, h) {
  const key = routeKey + ":" + w + ":" + h;
  if (renderCache.key === key) return renderCache;
  renderCache.key = key;
  const route = routes[routeKey];
  const palette = snowWorlds.palettes[routeKey];
  const snow = ctx.createLinearGradient(0, h * .52, 0, h);
  snow.addColorStop(0, palette.snow[0]);
  snow.addColorStop(.53, palette.snow[1]);
  snow.addColorStop(1, palette.snow[2]);
  renderCache.snow = snow;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, route.sky[0]);
  sky.addColorStop(.52, route.sky[1]);
  sky.addColorStop(1, route.sky[2]);
  renderCache.sky = sky;

  const danger = ctx.createLinearGradient(0, 0, w * .46, 0);
  danger.addColorStop(0, "#e7735688");
  danger.addColorStop(1, "#e7735600");
  renderCache.danger = danger;
  return renderCache;
}

function trackShape(w, h, camera, zoom, screenY) {
  const points = [];
  const worldX = (x) => camera + x / zoom;
  for (let x = -10; x <= w + 16; x += 14) points.push([x, screenY(ground(worldX(x)))]);
  polygon([...points, [w + 16, h], [-10, h]], getRenderGradients(w, h).snow);
  ctx.save();
  ctx.clip();
  const palette = snowWorlds.palettes[routeKey];
  if (palette.powderAlpha > .15) {
    snowEnvironment.drawPowder(ctx, w, h, camera * zoom, -screenY(0), zoom, routeKey);
  }
  const lip = points.map(([x, y]) => [x, y + 5.5 + 1.4 * Math.sin(worldX(x) * .038)]);
  polygon([...points, ...lip.reverse()], palette.lip);
  line(points, palette.line, routeKey === "summit" ? 2.5 : 2.1);

  const textureSpacing = 92;
  const first = Math.floor(camera / textureSpacing) - 2;
  const last = first + Math.ceil(w / (zoom * textureSpacing)) + 5;
  const ripples = [];
  for (let i = first; i < last; i++) {
    const world = i * textureSpacing + 44 * randomAt(i + 301);
    const x = (world - camera) * zoom;
    const y = screenY(ground(world));
    const depth = 22 + randomAt(i + 33) * h * .27;
    const length = 16 + randomAt(i - 21) * 51;
    const grade = slope(world) * .58;
    ripples.push([i, x, y, y + depth, length, grade]);
  }

  ctx.strokeStyle = palette.ripple;
  ctx.lineWidth = routeKey === "summit" ? 1.5 : 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const [, x, , driftY, length, grade] of ripples) {
    ctx.moveTo(x - 4, driftY + 3);
    ctx.bezierCurveTo(x + length * .28, driftY - 4, x + length * .75, driftY + grade * length * .64 - 4,
      x + length, driftY + grade * length);
  }
  ctx.stroke();

  ctx.strokeStyle = palette.highlight;
  ctx.lineWidth = .9;
  ctx.beginPath();
  for (const [, x, , driftY, length, grade] of ripples) {
    ctx.moveTo(x + 5, driftY + 1);
    ctx.lineTo(x + length * .46, driftY + grade * length * .36);
  }
  ctx.stroke();

  ctx.fillStyle = palette.fleckB;
  ctx.beginPath();
  for (const [i, x, y] of ripples) {
    const seed = i * 71;
    const lx = x + (randomAt(seed + 9) - .5) * 38;
    const ly = y + 13 + randomAt(seed + 365) * h * .25;
    const fleck = .6 + 1.2 * randomAt(seed + 78);
    ctx.moveTo(lx + fleck * 1.42, ly);
    ctx.ellipse(lx, ly, fleck * 1.42, fleck * .51, 0, 0, tau);
  }
  ctx.fill();

  ctx.fillStyle = palette.fleckA;
  ctx.beginPath();
  for (const [i, x, y] of ripples) {
    const seed = i * 71 + 19;
    const lx = x + (randomAt(seed + 9) - .5) * 38;
    const ly = y + 13 + randomAt(seed + 365) * h * .25;
    const fleck = .6 + 1.2 * randomAt(seed + 78);
    ctx.moveTo(lx + fleck * 1.42, ly);
    ctx.ellipse(lx, ly, fleck * 1.42, fleck * .51, 0, 0, tau);
  }
  ctx.fill();
  ctx.restore();
}

function drawSkiTracks(screenX, screenY, scale) {
  const tracks = run.tracks;
  if (tracks.length < 2) return;
  const palette = snowWorlds.palettes[routeKey];
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const bands = [
    { min: 0, max: .38, alpha: .26 },
    { min: .38, max: .72, alpha: .58 },
    { min: .72, max: 1.01, alpha: .92 }
  ];
  for (const band of bands) {
    ctx.globalAlpha = band.alpha;
    ctx.strokeStyle = palette.trackDark;
    ctx.lineWidth = 1.25 * scale;
    ctx.beginPath();
    let hasSeg = false;
    for (let i = 1; i < tracks.length; i++) {
      const prev = tracks[i - 1];
      const next = tracks[i];
      if (next.x - prev.x > 43) continue;
      const aVal = Math.max(.12, 1 - (run.x - next.x) / 485);
      if (aVal < band.min || aVal >= band.max) continue;
      hasSeg = true;
      const a = screenX(prev.x);
      const b = screenX(next.x);
      const y0 = screenY(prev.y);
      const y1 = screenY(next.y);
      for (const depth of [3, 7]) {
        const offset = depth * scale;
        ctx.moveTo(a, y0 + offset);
        ctx.lineTo(b, y1 + offset);
      }
    }
    if (!hasSeg) continue;
    ctx.stroke();

    ctx.strokeStyle = palette.trackLight;
    ctx.lineWidth = scale;
    ctx.beginPath();
    for (let i = 1; i < tracks.length; i++) {
      const prev = tracks[i - 1];
      const next = tracks[i];
      if (next.x - prev.x > 43) continue;
      const aVal = Math.max(.12, 1 - (run.x - next.x) / 485);
      if (aVal < band.min || aVal >= band.max) continue;
      const a = screenX(prev.x);
      const b = screenX(next.x);
      const y0 = screenY(prev.y);
      const y1 = screenY(next.y);
      for (const depth of [3, 7]) {
        const offset = depth * scale + scale;
        ctx.moveTo(a, y0 + offset);
        ctx.lineTo(b, y1 + offset);
      }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

let snowPuff;
let skyMist;
let shadowSprite;

function contactShadowSprite() {
  if (shadowSprite) return shadowSprite;
  shadowSprite = document.createElement("canvas");
  shadowSprite.width = 128;
  shadowSprite.height = 128;
  const paint = shadowSprite.getContext("2d");
  const shadow = paint.createRadialGradient(64, 64, 0, 64, 64, 64);
  shadow.addColorStop(0, "rgba(34, 72, 98, 1)");
  shadow.addColorStop(.53, "rgba(46, 95, 116, .62)");
  shadow.addColorStop(1, "rgba(46, 95, 116, 0)");
  paint.fillStyle = shadow;
  paint.fillRect(0, 0, 128, 128);
  return shadowSprite;
}

const chaserPuffs = new Map();

function snowCloudSprite(route = "ridge") {
  if (chaserPuffs.has(route)) return chaserPuffs.get(route);
  const sheet = document.createElement("canvas");
  sheet.width = 180;
  sheet.height = 180;
  const paint = sheet.getContext("2d");
  const stops = route === "valley"
    ? ["rgba(255,226,160,.92)", "rgba(226,144,68,.68)", "rgba(155,74,34,.28)", "rgba(120,50,24,0)"]
    : route === "summit"
      ? ["rgba(182,155,255,.88)", "rgba(102,68,205,.62)", "rgba(44,30,115,.26)", "rgba(20,18,68,0)"]
      : ["rgba(255,255,255,.94)", "rgba(226,244,255,.72)", "rgba(162,198,220,.28)", "rgba(162,198,220,0)"];
  // Cluster of soft overlapping feathered puffs so billows blend like real snow/dust/nebula (no bubble rings).
  const blobs = [[90, 90, 74], [64, 78, 52], [116, 82, 50], [82, 114, 54], [108, 108, 46], [76, 62, 42]];
  for (const [cx, cy, r] of blobs) {
    const g = paint.createRadialGradient(cx - r * .18, cy - r * .22, r * .05, cx, cy, r);
    g.addColorStop(0, stops[0]);
    g.addColorStop(.42, stops[1]);
    g.addColorStop(.76, stops[2]);
    g.addColorStop(1, stops[3]);
    paint.fillStyle = g;
    paint.beginPath();
    paint.arc(cx, cy, r, 0, tau);
    paint.fill();
  }
  chaserPuffs.set(route, sheet);
  return sheet;
}

function skyCloudSprite() {
  if (skyMist) return skyMist;
  skyMist = document.createElement("canvas");
  skyMist.width = 180;
  skyMist.height = 44;
  const paint = skyMist.getContext("2d");
  const puffs = [[57, 30, 53, 12], [95, 29, 72, 13], [85, 19, 42, 17], [111, 24, 25, 15], [139, 28, 33, 10]];
  for (const [x, y, rx, ry] of puffs) {
    paint.save();
    paint.translate(x, y);
    paint.scale(rx, ry);
    const feather = paint.createRadialGradient(-.14, -.17, .08, 0, 0, 1);
    feather.addColorStop(0, "#f2fcffcf");
    feather.addColorStop(.61, "#f2fcff91");
    feather.addColorStop(1, "#e7f6ff00");
    paint.fillStyle = feather;
    paint.fillRect(-1, -1, 2, 2);
    paint.restore();
  }
  return skyMist;
}

function drawAvalanche(x, base, width, height, opacity = 1) {
  if (opacity < .02) return;
  const t = run.elapsed;
  const route = routeKey;
  const palette = snowWorlds.palettes[route];
  ctx.save();

  // 1. Back shadow / atmospheric body wall.
  const cloud = ctx.createLinearGradient(0, base - height * 1.65, 0, base + height * .72);
  cloud.addColorStop(0, palette.chaser[0]);
  cloud.addColorStop(.45, palette.chaser[1]);
  cloud.addColorStop(1, palette.chaser[2]);
  const lumps = route === "valley"
    ? [[-2.2, -.05, 1.15], [-1.5, -.45, 1.0], [-.95, -.82, .74], [-.55, -.35, .6], [-.25, .06, .42], [-.85, .36, .7]]
    : route === "summit"
      ? [[-2.15, .05, 1.08], [-1.45, -.38, .92], [-.88, -.76, .68], [-.48, -.28, .54], [-.22, .05, .38], [-.88, .34, .64]]
      : [[-2.1, .1, 1.08], [-1.46, -.28, .95], [-1.00, -.68, .70], [-.62, -.20, .58], [-.30, .08, .42], [-.91, .38, .66]];
  ctx.globalAlpha = opacity * .96;
  ctx.fillStyle = cloud;
  ctx.beginPath();
  for (const [i, [dx, dy, radius]] of lumps.entries()) {
    const px = x + dx * width + 8 * Math.sin(t * 8.5 + i * 1.3);
    const py = base + dy * height + 6 * Math.cos(t * 6.2 + i * 3.1);
    ctx.moveTo(px + width * radius, py);
    ctx.ellipse(px, py, width * radius, height * radius, 0, 0, tau);
  }
  ctx.fill();

  // 2. Rolling themed volume billows.
  const puff = snowCloudSprite(route);
  for (let i = 0; i < 11; i++) {
    const step = (randomAt(i + 83) + t * (.16 + randomAt(i + 765) * .16)) % 1;
    const px = x - width * (.22 + step * 1.62);
    const py = base + (randomAt(i * 17 + 52) - .62) * height * (1.14 + step * .9);
    const radius = (.31 + randomAt(i + 229) * .42) * (step * .45 + .58);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * (1.2 + (i % 3) * .5) + i);
    ctx.globalAlpha = .88 * Math.sin(step * Math.PI) * opacity;
    ctx.drawImage(puff, -width * radius, -height * radius, width * radius * 2, height * radius * 2);
    ctx.restore();
  }

  // 3. Route-specific dramatic crest & foreground effects.
  if (route === "ridge") {
    // Foaming sunlit snow spray & tumbling snow/ice chunks erupting off the avalanche front.
    for (let k = 0; k < 5; k++) {
      const flow = (randomAt(k + 19) + t * (.35 + k * .06)) % 1;
      const sx = x - width * (.55 - flow * .62);
      const sy = base - height * (.68 - k * .22) + Math.sin(t * 6 + k * 2) * 8;
      const r = width * (.16 + flow * .14);
      ctx.globalAlpha = Math.sin(flow * Math.PI) * .65 * opacity;
      ctx.drawImage(puff, sx - r, sy - r, r * 2, r * 2);
    }
    // Tumbling snow chunks & ice shards flying out of the avalanche front.
    for (let i = 0; i < 12; i++) {
      const life = (randomAt(i + 41) + t * (.42 + randomAt(i + 9) * .35)) % 1;
      const bx = x - width * (.85 - life * 1.25);
      const by = base + height * (.2 - Math.sin(life * Math.PI) * .95) + (randomAt(i + 7) - .5) * height * .5;
      const s = (3.5 + randomAt(i + 15) * 5.5) * (1 - life * .4);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(t * 6 + i * 2);
      ctx.globalAlpha = Math.sin(life * Math.PI) * .85 * opacity;
      polygon([[-s, -s * .5], [s * .6, -s * .8], [s, s * .4], [-s * .4, s * .8]], i % 2 ? "#ffffff" : "#bfe8f7");
      ctx.restore();
    }
  } else if (route === "valley") {
    // Roaring haboob sandstorm: whipping wind ribbons, dark dust swirls & sand-grit streaks.
    ctx.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const flow = (randomAt(i + 12) + t * (.55 + (i % 3) * .18)) % 1;
      const sy = base - height * (.95 - i * .16) + Math.sin(t * 5 + i) * 10;
      const sx = x - width * (1.6 - flow * 1.9);
      const len = width * (.35 + randomAt(i + 25) * .45);
      ctx.globalAlpha = Math.sin(flow * Math.PI) * .58 * opacity;
      ctx.strokeStyle = i % 2 ? "#ffe6a6" : "#f29b4b";
      ctx.lineWidth = 1.8 + (i % 3) * 1.2;
      ctx.beginPath();
      ctx.moveTo(sx - len, sy + 6);
      ctx.quadraticCurveTo(sx - len * .4, sy - 8, sx, sy + 2);
      ctx.stroke();
    }
    // Flying sandstone grit & sun-lit embers whipping ahead of the storm.
    for (let i = 0; i < 16; i++) {
      const life = (randomAt(i + 61) + t * (.5 + randomAt(i + 3) * .4)) % 1;
      const gx = x - width * (1.1 - life * 1.55);
      const gy = base + (randomAt(i + 29) - .58) * height * 1.55;
      const s = 1.8 + randomAt(i + 71) * 3.5;
      ctx.globalAlpha = Math.sin(life * Math.PI) * .75 * opacity;
      ellipse(gx, gy, s * 2.2, s * .75, i % 3 === 0 ? "#fff0b5" : "#d97a38");
    }
  } else {
    // Cosmic Starlight Surge: additive glowing nebula crest, electric energy arcs & crystal shards.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    // Luminous energy halo hugging the wave front.
    const halo = ctx.createRadialGradient(x - width * .55, base - height * .25, width * .1,
      x - width * .55, base - height * .25, width * 1.15);
    halo.addColorStop(0, "rgba(120,245,255,.32)");
    halo.addColorStop(.5, "rgba(195,110,255,.18)");
    halo.addColorStop(1, "rgba(120,245,255,0)");
    ctx.globalAlpha = opacity;
    ctx.fillStyle = halo;
    ctx.fillRect(x - width * 1.8, base - height * 1.5, width * 2.4, height * 2.5);

    // Crackling cyan/magenta plasma arcs along the surge face.
    ctx.lineCap = "round";
    for (let k = 0; k < 4; k++) {
      const seed = Math.floor(t * 14) + k * 19;
      const ay = base - height * (.82 - k * .32);
      let ax = x - width * (.82 - k * .16);
      ctx.strokeStyle = k % 2 ? "#7efcff" : "#e394ff";
      ctx.lineWidth = 2.0;
      ctx.globalAlpha = (.45 + .45 * Math.sin(t * 18 + k * 2)) * opacity;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      for (let seg = 1; seg <= 4; seg++) {
        ax += width * .14;
        const jy = ay + (randomAt(seed + seg * 7) - .5) * height * .26;
        ctx.lineTo(ax, jy);
      }
      ctx.stroke();
    }

    // Glowing star-sparks & crystal diamonds erupting from the cosmic wave.
    for (let i = 0; i < 18; i++) {
      const life = (randomAt(i + 33) + t * (.38 + randomAt(i + 11) * .36)) % 1;
      const sx = x - width * (1.25 - life * 1.65);
      const sy = base + (randomAt(i + 88) - .58) * height * 1.65;
      const s = (2.2 + randomAt(i + 51) * 4.2) * Math.sin(life * Math.PI);
      ctx.globalAlpha = .85 * opacity;
      polygon([[sx, sy - s * 1.5], [sx + s * .8, sy], [sx, sy + s * 1.5], [sx - s * .8, sy]],
        i % 2 ? "#8cffff" : "#eb9eff");
    }
    ctx.restore();
  }

  // 4. Fine trailing spray motes common to all three.
  ctx.fillStyle = palette.chaser[0];
  ctx.globalAlpha = .46 * opacity;
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const drift = (randomAt(i + 23) + t * (.33 + randomAt(i) * .38)) % 1;
    const dx = -width * (1.35 - drift * 1.58);
    const dy = (randomAt(i + 96) - .57) * height * 1.6;
    const size = (1.4 + randomAt(i + 430) * 4.2) * (1.15 - drift);
    ctx.moveTo(x + dx + size * 1.25, base + dy);
    ctx.ellipse(x + dx, base + dy, size * 1.25, size, 0, 0, tau);
  }
  ctx.fill();
  ctx.restore();
}

const pickupHaloCache = new Map();

function getPickupHalo(key, inner, mid, outer) {
  if (pickupHaloCache.has(key)) return pickupHaloCache.get(key);
  const sheet = document.createElement("canvas");
  sheet.width = 96;
  sheet.height = 96;
  const g = sheet.getContext("2d");
  const grad = g.createRadialGradient(48, 48, 4, 48, 48, 48);
  grad.addColorStop(0, inner);
  if (mid) grad.addColorStop(.48, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
  pickupHaloCache.set(key, sheet);
  return sheet;
}

function drawContactShadow(x, y, width, depth, alpha = .24) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(contactShadowSprite(), x - width, y - depth, width * 2, depth * 2);
  ctx.restore();
}

function drawObject(object, x, y, groundY, scale) {
  const kind = object.kind;
  const power = Object.hasOwn(powerUps, kind) ? powerUps[kind] : null;
  const clouded = kind === "eagle" || kind === "coin" || power;
  if (!clouded) {
    const breadth = kind === "station" ? 65 : kind === "ramp" ? 42 : kind === "sled" ? 35 : 25;
    drawContactShadow(x + (kind === "station" ? -19 : 0) * scale, groundY + 3 * scale, breadth * scale, (breadth * .15 + 2) * scale);
  }
  ctx.save();
  if (power) y += Math.sin(run.elapsed * 4.2 + object.x * .01) * 4;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (kind === "coin") {
    const glow = .9 + .1 * Math.sin(run.elapsed * 5 + object.x);
    const back = getPickupHalo("coin-back-" + routeKey,
      routeKey === "valley" ? "rgba(42,20,12,.42)" : "rgba(12,30,44,.22)", null, "rgba(12,30,44,0)");
    ctx.drawImage(back, -18, -18, 36, 36);
    ellipse(0, 0, 14.5 * glow, 14.5 * glow, routeKey === "summit" ? "#ffe68755" : "#ffe68740");
  }
  if (power) {
    const t = run.elapsed;
    const glow = 24 + Math.sin(t * 6) * 2.2;
    const powerColor = routeKey === "valley" && kind === "magnet" ? "#3df5e6"
      : routeKey === "summit" && kind === "charm" ? "#ff9ef5"
      : power.color;
    // Cached soft dark radial halo behind pickups so they pop cleanly without a hard edge.
    const back = getPickupHalo("power-back-" + routeKey,
      routeKey === "valley" ? "rgba(38,18,12,.48)" : "rgba(10,16,36,.44)", null, "rgba(20,14,20,0)");
    ctx.drawImage(back, -30, -26, 60, 52);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = getPickupHalo("power-glow-" + powerColor, powerColor + "99", powerColor + "38", powerColor + "00");
    ctx.drawImage(halo, -glow * 1.9, -glow * 1.5, glow * 3.8, glow * 3.0);
    ctx.rotate(t * .9);
    ctx.fillStyle = powerColor + "4c";
    for (let i = 0; i < 6; i++) {
      ctx.rotate(tau / 6);
      ctx.beginPath();
      ctx.moveTo(-2.4, 8);
      ctx.lineTo(0, glow * 1.45 + Math.sin(t * 4 + i * 2) * 4);
      ctx.lineTo(2.4, 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) {
      const a = t * (1.6 + i * .21) + i * 1.57;
      const r = 21 + 4 * Math.sin(t * 3 + i);
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r * .72;
      const sz = 1.5 + Math.sin(t * 7 + i * 3) * .7;
      polygon([[sx, sy - sz * 2.2], [sx + sz * .55, sy], [sx, sy + sz * 2.2], [sx - sz * .55, sy]], "#ffffffcc");
      polygon([[sx - sz * 2.2, sy], [sx, sy + sz * .55], [sx + sz * 2.2, sy], [sx, sy - sz * .55]], powerColor + "cc");
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= .35;
    ellipse(0, 0, glow, glow * .75, powerColor);
    ctx.restore();
    if (kind === "sword") ctx.rotate(-.66);
  }
  const rhythm = kind === "coin" ? 4.3 : kind === "eagle" ? 6.8 : 12;
  if (kind === "eagle") ctx.rotate(.21 * limit((object.x - run.x) / 335, 0, 1));
  const phase = kind === "log" ? object.rollPhase ?? 0 : run.elapsed * rhythm + object.x * .057;
  snowModels.draw(ctx, kind, { phase, lighting: routeKey });
  ctx.restore();
  if (power && object.x > run.x && object.x - run.x < 510) {
    ctx.save();
    ctx.font = "800 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4.4;
    ctx.strokeStyle = "rgba(8, 22, 34, .92)";
    ctx.fillStyle = power.color;
    const name = kind === "sword" ? power.name + " 500 m" : power.name;
    const labelX = limit(x, 54, view.width - 54);
    ctx.strokeText(name, labelX, y - 36 * scale);
    ctx.fillText(name, labelX, y - 36 * scale);
    ctx.restore();
  }
}

function drawEagle(x, y, scale, angle, phase, lift, opacity = 1) {
  ctx.save();
  ctx.translate(x - 4.5 * scale, y - eagleGrip * scale);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.globalAlpha = opacity;
  snowModels.draw(ctx, "eagle", { phase, wingEffort: lift, lighting: routeKey });
  ctx.restore();
}

function skierAnimation() {
  const motion = run.motion;
  const landingAge = run.elapsed - motion.landedAt;
  const recoveryAge = run.elapsed - motion.recoveredAt;
  if (run.stumble > 0) return { name: "fall", progress: (run.elapsed - motion.hitAt) / .53 };
  if (run.grounded && recoveryAge < .38) {
    const settle = .15 * (.73 - motion.recoveryFall);
    if (recoveryAge < settle) {
      const progress = motion.recoveryFall + (.73 - motion.recoveryFall) * smoothStep(recoveryAge / settle);
      return { name: "fall", progress };
    }
    return { name: "rise", progress: (recoveryAge - settle) / (.38 - settle) };
  }
  if (run.grounded) {
    return landingAge < .29 ? { name: "land", progress: landingAge / .29 }
      : { name: "carve", progress: motion.pressure };
  }
  if (run.airTime < .19) return { name: motion.jump, progress: run.airTime / .19 };
  if (motion.tuck > .055) return { name: "tuck", progress: motion.tuck };
  if (run.velocityY > 65) {
    const clearance = ground(run.x) - run.y;
    if (clearance < 106) return { name: "brace", progress: 1 - clearance / 106 };
  }
  return { name: "air", progress: motion.gait };
}

function ridingAnimation() {
  const motion = run.motion;
  const mount = run.mount;
  const departure = motion.departingMount;
  const eagle = run.departingEagle;
  const eagleAge = eagle ? eagleReleaseDuration - eagle.time : Infinity;
  const drop = !mount && eagleAge < .28;
  const dismount = !mount && !drop && departure?.age < .28 && run.stumble === 0;
  if (!mount && !drop && !dismount) return null;

  const kind = mount?.kind ?? (drop ? "eagle" : departure.mount.kind);
  const flying = kind === "eagle";
  const age = drop ? eagleAge : dismount ? departure.age : run.elapsed - motion.mountedAt;
  const attach = smoothStep(age / (flying ? .26 : .23));
  const compression = run.grounded ? Math.max(0, 1 - (run.elapsed - motion.landedAt) / .34) : motion.tuck;
  const load = flying ? (mount?.lift ?? eagle.lift) : limit(.12 + motion.pressure * .34 + compression * .58, 0, 1);
  const phase = flying ? (mount?.flapPhase ?? eagle.phase) : run.elapsed * mountCadence[kind];
  return {
    phase, drop, mount: { kind, load, attach: mount ? attach : 1 - attach,
      passengers: mount?.passengers ?? [], riderOnly: !mount, previousKind: mount?.previousKind }
  };
}

function drawGroundMount(mount, options) {
  snowModels.draw(ctx, mount.kind, options);
  if (mount.kind !== "sled") return;
  for (const [i, animal] of mount.passengers.entries()) {
    ctx.save();
    ctx.translate(-33 + i * 10.4, -22);
    ctx.scale(.43, .43);
    snowModels.draw(ctx, animal, options);
    ctx.restore();
  }
}

function drawSkier(x, y, scale, angle) {
  const motion = run.motion;
  const outfit = outfits[gear.equipped].colors;
  if (run.sword) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle * .7);
    ctx.scale(scale, scale);
    const flare = ctx.createRadialGradient(-8, -2, 0, -8, -2, 56);
    flare.addColorStop(0, "#98ecff80");
    flare.addColorStop(1, "#a6f4ff00");
    ctx.globalCompositeOperation = "lighter";
    ellipse(-8, -2, 59 + Math.sin(run.elapsed * 14) * 4, 19, flare);
    ellipse(-8, -2, 96, 30, "#6fc8ff14");
    const gleam = (run.elapsed * 2.2) % 1;
    polygon([[-26 + gleam * 70, -9], [-20 + gleam * 70, -9], [-14 + gleam * 70, 6], [-20 + gleam * 70, 6]], "#ffffff" + Math.round((1 - gleam) * 160).toString(16).padStart(2, "0"));
    ctx.globalCompositeOperation = "source-over";
    snowModels.draw(ctx, "sword", { lighting: "ridge" });
    snowModels.draw(ctx, "skier", { lighting: routeKey, outfit, animation: { name: "sword", progress: motion.gait } });
    ctx.restore();
    return;
  }
  const mount = run.mount;
  const riding = ridingAnimation();
  const animation = riding ? null : skierAnimation();
  const modelOptions = { phase: riding?.phase ?? run.elapsed * 12, wind: motion.gait, lighting: routeKey };
  const recoveryAge = run.elapsed - motion.recoveredAt;
  const landingAge = run.elapsed - motion.landedAt;
  const crashAge = run.elapsed - motion.hitAt;
  const spin = run.rotation + motion.landingTurn * (1 - smoothStep(landingAge / .21));
  let pitch = angle - spin;
  let lift = 0;
  let pivot = 0;
  if (mount?.kind === "eagle") {
    pitch = angle * .74;
  } else if (run.stumble > 0) {
    pitch = crashAngle();
    lift = 8 * smoothStep(crashAge / .29);
  } else if (run.grounded && recoveryAge < .38) {
    const easing = smoothStep(recoveryAge / .38);
    const turn = angle - motion.recoveryAngle;
    pitch = motion.recoveryAngle + Math.atan2(Math.sin(turn), Math.cos(turn)) * easing;
    lift = 8 * (1 - easing);
  } else if (riding?.drop) {
    pitch = angle * (1 - riding.mount.attach * .26) - run.rotation;
  } else if (spin) {
    pivot = 31 * scale * Math.min(1, 3.6 * Math.sin(spin / 2) ** 2);
  }
  ctx.save();
  ctx.translate(x, y - lift * scale - pivot);
  ctx.rotate(pitch);
  if (pivot) ctx.translate(0, pivot);
  ctx.scale(scale, scale);
  if (run.charm || run.magnetUntil > run.elapsed) {
    const t = run.elapsed;
    if (run.charm) {
      // Hexagonal frost shield with orbiting rune glints.
      ctx.save();
      ctx.translate(2, -30);
      ctx.globalCompositeOperation = "lighter";
      const pulse = .85 + Math.sin(t * 5) * .15;
      const bubble = ctx.createRadialGradient(0, 0, 14, 0, 0, 40);
      bubble.addColorStop(0, "#cfc4ff00");
      bubble.addColorStop(.75, "#cfc4ff22");
      bubble.addColorStop(1, "#e9e2ff66");
      ellipse(0, 0, 36, 41, bubble);
      ctx.rotate(t * .5);
      ctx.strokeStyle = "rgba(226,218,255," + (.55 * pulse) + ")";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = i / 6 * tau;
        ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 38);
      }
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * tau;
        polygon([[Math.cos(a) * 34, Math.sin(a) * 38 - 2.6], [Math.cos(a) * 34 + 1.4, Math.sin(a) * 38],
          [Math.cos(a) * 34, Math.sin(a) * 38 + 2.6], [Math.cos(a) * 34 - 1.4, Math.sin(a) * 38]], "#ffffffcc");
      }
      ctx.restore();
    }
    if (run.magnetUntil > run.elapsed) {
      // Magnetic field arcs sweeping inward, with coin-colored motes.
      ctx.save();
      ctx.translate(2, -30);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        const phase = ((t * .9 + i / 3) % 1);
        const r = 44 - phase * 26;
        ctx.strokeStyle = "rgba(255,207,131," + ((1 - phase) * .55) + ")";
        ctx.lineWidth = 2.2 * (1 - phase) + .6;
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 1.08, -.2, -1.1, 1.1);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 1.08, -.2, tau / 2 - 1.1, tau / 2 + 1.1);
        ctx.stroke();
      }
      for (let i = 0; i < 5; i++) {
        const phase = ((t * 1.1 + i * .2) % 1);
        const a = i * 1.9 + t * .4;
        const r = 46 * (1 - phase) + 8;
        ellipse(Math.cos(a) * r, Math.sin(a) * r, 1.8 * (1 - phase) + .6, 1.8 * (1 - phase) + .6, "#ffe6a8");
      }
      ctx.restore();
    }
  }
  if (mount?.kind === "sled") {
    ctx.save();
    const beamAlpha = routeKey === "summit" ? .36 : routeKey === "valley" ? .24 : .16;
    const beam = ctx.createLinearGradient(42, -26, 230, -10);
    beam.addColorStop(0, "rgba(255, 236, 168, " + beamAlpha + ")");
    beam.addColorStop(.65, "rgba(255, 230, 150, " + beamAlpha * .38 + ")");
    beam.addColorStop(1, "rgba(255, 230, 150, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(42, -29);
    ctx.lineTo(235, -62);
    ctx.lineTo(235, 18);
    ctx.lineTo(42, -21);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (run.flame > 0) {
    const pulse = .88 + .18 * Math.sin(run.elapsed * 26);
    const flicker = Math.sin(run.elapsed * 38) * 6;
    ctx.save();
    ctx.globalAlpha = Math.min(1, run.flame * .9) * .56;
    polygon([[-64 - flicker, -26], [-18, -50 * pulse], [24, -30], [-18, -6 * pulse]], "#ff6a1a");
    ellipse(-8, -28, 46 * pulse, 28 * pulse, "#ff8c2e");
    ellipse(-2, -28, 28 * pulse, 17 * pulse, "#ffe87a");
    ctx.restore();
  }
  if (run.invulnerable > 0 && Math.floor(run.elapsed * 19) % 2) ctx.globalAlpha = .66;
  snowModels.draw(ctx, "skier", { ...modelOptions, animation, outfit, mount: riding?.mount });
  if (mount && mount.armor > 0) {
    ctx.save();
    const glow = .38 + .14 * Math.sin(run.elapsed * 8);
    ctx.strokeStyle = mount.armor > 1 ? "rgba(255, 218, 122, " + glow + ")" : "rgba(148, 240, 255, " + glow + ")";
    ctx.lineWidth = mount.armor > 1 ? 3.2 : 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(8, -26, mount.kind === "sled" ? 48 : 42, -.68, .58);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawBackground(w, h, route) {
  const waveOffset = terrainWave(run.x) - terrainWave(0);
  const cameraHeight = -limit(waveOffset * .085, -h * .03, h * .03);
  if (routeKey !== "ridge") {
    snowWorlds.background(ctx, w, h, routeKey, run.x, run.elapsed, cameraHeight, run.skyElevation);
    return;
  }
  const photograph = snowEnvironment.drawPanorama(ctx, w, h, run.x, cameraHeight, routeKey, run.elapsed, run.skyElevation);
  if (!photograph) {
    ctx.fillStyle = getRenderGradients(w, h).sky;
    ctx.fillRect(0, 0, w, h);
    const sunX = w * (routeKey === "valley" ? .54 : .72);
    const sunY = h * .23;
    const sun = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, h * .21);
    sun.addColorStop(0, "#fffce5ce");
    sun.addColorStop(.55, "#fdfbe855");
    sun.addColorStop(1, "#fffce500");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);
    ellipse(sunX, sunY, h * .048, h * .048, routeKey === "valley" ? "#ffe5cb" : "#fff9e3");
    if (run.skyElevation > 0) {
      ctx.save();
      ctx.globalAlpha *= run.skyElevation;
      snowEnvironment.drawCloudSea(ctx, w, h, run.x, routeKey);
      ctx.restore();
    }
  }
  if (routeKey === "summit" && photograph) {
    snowEnvironment.drawAurora(ctx, w, h, run.elapsed);
  } else if (routeKey === "summit") {
    const horizon = h;
    const aurora = ctx.createLinearGradient(0, horizon * .12, 0, horizon * .36);
    aurora.addColorStop(0, "#99f9d900");
    aurora.addColorStop(.55, "#9bf0b76f");
    aurora.addColorStop(1, "#b2f2ed00");
    ctx.beginPath();
    ctx.moveTo(-20, horizon * .28);
    ctx.bezierCurveTo(w * .22, horizon * .24, w * .35, horizon * .06, w * .55, horizon * .21);
    ctx.bezierCurveTo(w * .74, horizon * .35, w * .89, horizon * .09, w + 25, horizon * .14);
    ctx.bezierCurveTo(w * .89, horizon * .21, w * .74, horizon * .43, w * .55, horizon * .28);
    ctx.bezierCurveTo(w * .35, horizon * .15, w * .22, horizon * .35, -20, horizon * .34);
    ctx.fillStyle = aurora;
    ctx.fill();
  }
  if (!photograph) {
    for (let i = 0; i < 8; i++) {
      const x = ((randomAt(i + 70) * (w + 280) - run.x * (.022 + i * .0025)) % (w + 280) + w + 280) % (w + 280) - 140;
      const y = h * (.12 + randomAt(i + 98) * .29);
      const reach = 34 + randomAt(i) * 82;
      ctx.globalAlpha = .24 + randomAt(i + 238) * .15;
      ctx.drawImage(skyCloudSprite(), x - reach, y - 15, reach * 2.6, 31);
    }
    ctx.globalAlpha = 1;
    mountainRange(w, h, run.x * .058 + 90, 295, .50, h * .37, ...route.far);
    mountainRange(w, h, run.x * .12 + 170, 242, .65, h * .28, ...route.near);
    forest(w, h, run.x * .27 + 115);
  }
  snowWorlds.background(ctx, w, h, routeKey, run.x, run.elapsed, cameraHeight, run.skyElevation);
}

function visibleCaveScenes(left, right, screenX, screenY, h) {
  const first = routes[routeKey].cave.start * travelUnitsPerMeter;
  const opacity = 1 - smoothStep((run.skyElevation - .18) / .73);
  const scenes = [];
  if (opacity < .02) return scenes;
  const margin = 96;
  const startIndex = Math.max(0, Math.floor((left - first - 765 - margin) / caveSpacing));
  for (let index = startIndex; ; index++) {
    const cave = caveSpan(index);
    if (cave.lipStart >= right + margin) break;
    if (cave.merge <= left - margin) continue;
    const from = Math.max(cave.start, left - margin);
    const to = Math.min(cave.end, right + margin);
    const ceiling = [];
    const upper = [];
    const floor = [];
    const ice = [];
    const crystals = [];
    const length = cave.end - cave.start;
    function sample(x) {
      const canvasX = screenX(x);
      const surface = ground(x);
      const roof = caveRoof(cave, x);
      ceiling.push([canvasX, screenY(roof)]);
      upper.push([canvasX, screenY(caveUpper(cave, x))]);
      floor.push([canvasX, screenY(surface)]);
    }
    if (from < to) {
      for (let x = from; x < to; x += 21) sample(x);
      sample(to);
    }
    function track(a, b, surface) {
      const first = Math.max(a, left - margin);
      const last = Math.min(b, right + margin);
      const points = [];
      if (first < last) {
        for (let x = first; x < last; x += 24) points.push([screenX(x), screenY(surface(x))]);
        points.push([screenX(last), screenY(surface(last))]);
      }
      return points;
    }
    const top = track(cave.start, cave.merge, (x) => caveUpper(cave, x));
    const assist = track(cave.lipStart + 68, cave.start - 106, ground);
    const signX = cave.lipStart + 75;
    const sign = assist.length && signX >= left && signX <= right
      ? [screenX(signX), screenY(ground(signX))] : null;
    const iceLeft = Math.max(from, cave.iceStart);
    const iceRight = Math.min(to, cave.iceEnd);
    if (iceLeft < iceRight) {
      for (let x = iceLeft; x < iceRight; x += 24) ice.push([screenX(x), screenY(ground(x)) - 1]);
      ice.push([screenX(iceRight), screenY(ground(iceRight)) - 1]);
    }
    for (let i = 1; i <= 7; i++) {
      const seed = index * 71 + i * 21;
      const x = cave.start + length * (.11 + i * .102) + (randomAt(seed) - .5) * 78;
      if (x > from && x < to) {
        const y = screenY(ground(x)) - 3;
        crystals.push({ x: screenX(x), y, size: 12 + randomAt(seed + 3) * 24 });
      }
    }
    scenes.push({ index, route: routeKey, elapsed: run.elapsed, left: screenX(cave.start), right: screenX(cave.end), h, opacity,
      anchor: screenY(ground(cave.start + length * .5)), ceiling, upper, floor, ice, crystals, top, assist, sign });
  }
  return scenes;
}

function render() {
  if (!run || mode === "menu") return;
  const { width: w, height: h } = view;
  const route = routes[routeKey];
  const framing = cameraScale(w);
  const dynamicZoom = run.zoomSmooth;
  const scale = limit(w / 935, .67, 1.08) * framing * (.35 + .65 * dynamicZoom);
  const homeX = Math.min(w * .20, 267);
  const zoom = horizontalZoom(w) * dynamicZoom;
  const camera = run.x - homeX / zoom;
  const visibleWorld = w / zoom;
  const base = h * .675;
  const vertical = limit(h / 690, .57, .94) * framing * dynamicZoom;
  const screenX = (worldX) => (worldX - camera) * zoom;
  const screenY = (worldY) => base + (worldY - run.cameraY) * vertical;
  const rumble = run.gap < dangerGap ? (1 - run.gap / dangerGap) * 2.4 : 0;
  const shakeMag = run.shake + rumble;
  ctx.save();
  if (shakeMag > .15) {
    ctx.translate(Math.sin(run.elapsed * 57) * shakeMag * .6, Math.cos(run.elapsed * 73) * shakeMag * .6);
  }
  drawBackground(w, h, route);
  const caveScenes = visibleCaveScenes(camera, camera + visibleWorld, screenX, screenY, h);

  const treeSpacing = 176;
  const treeShadows = [];
  const firstTree = Math.floor(camera / treeSpacing) - 2;
  for (let i = firstTree; i < firstTree + Math.ceil(visibleWorld / treeSpacing) + 5; i++) {
    const x = i * treeSpacing + 117 * randomAt(i + 570);
    if (caveAt(x)) continue;
    const canvasX = screenX(x);
    const surfaceY = screenY(ground(x));
    const root = surfaceY + 7 + randomAt(i + 8) * 12;
    const height = (57 + randomAt(i + 4) * 103) * scale;
    if (canvasX < -height || canvasX > w + height || root + height < 0 || root - height > h) continue;
    if (snowWorlds.trackside(ctx, routeKey, i, canvasX, root, height, run.elapsed)) {
      treeShadows.push({ x: canvasX, y: surfaceY, height });
    } else if (snowEnvironment.drawSpruce(ctx, canvasX, root, height, randomAt(i + 306), routeKey)) {
      treeShadows.push({ x: canvasX, y: surfaceY, height });
    } else {
      fir(canvasX, root, height, route.woods[2], route.woods[3], true, i + 570);
    }
  }
  for (const scene of caveScenes) snowCaveScenes.backdrop(ctx, scene);
  trackShape(w, h, camera, zoom, screenY);
  for (const scene of caveScenes) {
    snowCaveScenes.floor(ctx, scene);
    snowCaveScenes.connectingTracks(ctx, scene);
  }
  for (const tree of treeShadows) {
    drawContactShadow(tree.x + tree.height * .23, tree.y + tree.height * .15,
      tree.height * .35, Math.max(3, tree.height * .062), .19);
  }
  drawSkiTracks(screenX, screenY, scale);

  if (run.skyElevation > .12) {
    ctx.save();
    ctx.globalAlpha = smoothStep((run.skyElevation - .12) / .88) * .68;
    const mist = ctx.createLinearGradient(0, h * .54, 0, h);
    mist.addColorStop(0, "#dbeeff00");
    mist.addColorStop(.58, "#dae9f386");
    mist.addColorStop(1, "#ecf7ffed");
    ctx.fillStyle = mist;
    ctx.fillRect(0, h * .54, w, h * .46);
    ctx.restore();
  }
  for (const object of run.objects) {
    if (object.used || object.x < camera - 90 || object.x > camera + visibleWorld + 90) continue;
    const opacity = object.sky ? run.skyBlend : 1 - run.skyElevation ** 2 * .76;
    if (opacity < .025) continue;
    ctx.globalAlpha = opacity;
    if (object.kind === "eagle") {
      const position = eaglePosition(object);
      drawObject(object, screenX(position.x), screenY(position.y), 0, scale);
    } else {
      const elevation = object.upper === undefined ? ground(object.x) : caveUpper(caveSpan(object.upper), object.x);
      const terrainY = screenY(elevation);
      drawObject(object, screenX(object.x), terrainY - (object.offset ?? 0) * vertical, terrainY, scale);
    }
  }
  ctx.globalAlpha = 1;
  for (const coin of run.coinPulls) {
    const t = smoothStep(coin.age / .19);
    const x = coin.x + (run.x - coin.x) * t;
    const y = coin.y + (run.y - 24 - coin.y) * t;
    drawObject({ kind: "coin", x }, screenX(x), screenY(y), 0, scale * (1 - t * .27));
  }
  const avalancheX = homeX - run.gap * zoom * (w < 570 ? .49 : .68) + 9;
  const avalancheY = run.caveLane === "upper" && run.cave
    ? screenY(caveUpper(run.cave, run.x - run.gap)) - 19
    : base + (screenY(ground(run.x - run.gap)) - base) * run.skyElevation - 19;
  const cave = run.cave && run.caveLane === "lower"
    ? caveScenes.find((scene) => scene.index === run.cave.index)
    : null;
  ctx.save();
  if (cave) snowCaveScenes.clipCorridor(ctx, cave);
  drawAvalanche(avalancheX, avalancheY,
    129 * scale, h * .28 * framing, 1 - run.skyElevation);
  ctx.restore();
  if (run.gap < dangerGap) {
    ctx.globalAlpha = (1 - run.gap / dangerGap) * .74 * (.85 + Math.sin(run.elapsed * 9) * .15);
    ctx.fillStyle = getRenderGradients(w, h).danger;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
  if (run.ribbon.length > 1) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 1; i < run.ribbon.length; i++) {
      const a = run.ribbon[i - 1];
      const b = run.ribbon[i];
      const fade = (1 - b.age / .34) * (i / run.ribbon.length);
      if (fade <= .02) continue;
      const ax = screenX(a.x);
      const ay = screenY(a.y);
      const bx = screenX(b.x);
      const by = screenY(b.y);
      if (b.kind === "sword") {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = fade * .26;
        line([[ax, ay], [bx, by]], "#3fa8ff", (16 + 26 * fade) * scale);
        ctx.globalAlpha = fade * .55;
        line([[ax, ay], [bx, by]], "#63d4ff", (7 + 15 * fade) * scale);
        ctx.globalAlpha = fade * .94;
        line([[ax, ay], [bx, by]], "#ffffff", (2 + 5 * fade) * scale);
        ctx.globalCompositeOperation = "source-over";
      } else if (b.kind === "flame") {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = fade * .3;
        line([[ax, ay], [bx, by]], "#ff4a12", (10 + 20 * fade) * scale);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = fade * .62;
        ctx.strokeStyle = "#ff7c24";
        ctx.lineWidth = (4 + 14 * fade) * scale;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.globalAlpha = fade * .82;
        ctx.strokeStyle = "#fff099";
        ctx.lineWidth = (2 + 6 * fade) * scale;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      } else {
        ctx.globalAlpha = fade * (b.kind === "wind" ? .4 : .72);
        ctx.strokeStyle = b.kind === "gold" ? "#ffd966" : b.kind === "wind" ? "#eefcff" : "#9cf4ff";
        ctx.lineWidth = (b.kind === "wind" ? 2 + 5 * fade : 3 + 9 * fade) * scale;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  for (const ring of run.rings) {
    const t = ring.age / ring.duration;
    const ease = 1 - (1 - t) * (1 - t) * (1 - t);
    const radius = (8 + ring.maxRadius * ease) * scale;
    ctx.save();
    ctx.globalAlpha = (1 - t) * .85;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = Math.max(1, ring.lineWidth * (1 - t * .65) * scale);
    ctx.beginPath();
    ctx.arc(screenX(ring.x), screenY(ring.y), radius, 0, tau);
    ctx.stroke();
    ctx.restore();
  }
  for (const dot of run.particles) {
    ctx.globalAlpha = (1 - dot.age / dot.life) * .86;
    ctx.globalCompositeOperation = dot.shape === "star" || dot.shape === "spark" || dot.shape === "glint" ? "lighter" : "source-over";
    const x = screenX(dot.x);
    const y = screenY(dot.y);
    if (dot.shape === "wood") {
      const size = dot.size * scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(dot.spin * dot.age + dot.size);
      polygon([[-size * 1.65, -size * .47], [size * 1.2, -size * .25],
        [size * 1.65, size * .42], [-size, size * .27]], dot.color);
      ctx.restore();
    } else if (dot.shape === "star") {
      const s = dot.size * scale * (1 - dot.age / dot.life * .35);
      const inner = s * .32;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(dot.spin * dot.age + dot.size);
      polygon([[0, -s * 1.4], [inner, -inner], [s * 1.4, 0], [inner, inner],
        [0, s * 1.4], [-inner, inner], [-s * 1.4, 0], [-inner, -inner]], dot.color);
      ctx.restore();
    } else if (dot.shape === "feather") {
      const s = dot.size * scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(dot.age * 5 + dot.size) * .65 + dot.spin * .2);
      ellipse(0, 0, s * 1.5, s * .48, dot.color);
      line([[-s * 1.4, 0], [s * 1.4, 0]], "#fff5dc", Math.max(.7, s * .14));
      ctx.restore();
    } else if (dot.shape === "glint") {
      const s = dot.size * scale * (1 - dot.age / dot.life);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(dot.age * 2);
      polygon([[0, -s * 2.6], [s * .3, 0], [0, s * 2.6], [-s * .3, 0]], dot.color);
      polygon([[-s * 2.6, 0], [0, s * .3], [s * 2.6, 0], [0, -s * .3]], dot.color);
      ctx.restore();
    } else if (dot.shape === "spark") {
      const s = dot.size * scale;
      const ang = Math.atan2(dot.vy, dot.vx);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ellipse(0, 0, s * 2.3, s * .55, dot.color);
      ctx.restore();
    } else {
      ellipse(x, y, dot.size, dot.size, dot.color);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  const skierY = screenY(run.y);
  const shadowY = screenY(run.caveLane === "upper" && run.cave ? caveUpper(run.cave, run.x) : ground(run.x));
  const clearance = Math.max(0, shadowY - skierY);
  drawContactShadow(homeX + clearance * .16, shadowY + 5, (32 + clearance * .13) * scale, 6.5 * scale,
    .34 / (1 + clearance * .027));
  const angle = run.grounded ? Math.atan(Math.tan(run.angle) * vertical / zoom) : run.angle;
  if (run.motion.departingMount) {
    const departing = run.motion.departingMount;
    ctx.save();
    ctx.translate(screenX(departing.x), screenY(departing.y));
    ctx.rotate(Math.atan(slope(departing.x) * vertical / zoom));
    ctx.scale(scale, scale);
    ctx.globalAlpha = 1 - smoothStep(departing.age / .55);
    drawGroundMount(departing.mount, { phase: run.elapsed * mountCadence[departing.mount.kind], lighting: routeKey });
    ctx.restore();
  }
  drawSkier(homeX, skierY, scale, angle);
  if (run.departingEagle) {
    const departing = run.departingEagle;
    const elapsed = eagleReleaseDuration - departing.time;
    drawEagle(screenX(departing.x), screenY(departing.y), scale, -.19 - elapsed * .24,
      departing.phase + elapsed * 11, Math.min(1, departing.lift + elapsed * 2.4),
      Math.min(1, departing.time / .24));
  }
  if (!run.grounded && run.rotation > .08) {
    const flipAngle = run.rotation % tau;
    const fx = homeX;
    const fy = skierY - 82 * scale;
    const radius = Math.max(11, 16 * scale);
    const aligned = flipAngle > tau - .92 || (run.rotation > tau && flipAngle < .92);
    ctx.save();
    ctx.beginPath();
    ctx.arc(fx, fy, radius + 3.5, 0, tau);
    ctx.fillStyle = "rgba(8, 22, 34, .56)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fx, fy, radius, 0, tau);
    ctx.strokeStyle = "rgba(255, 255, 255, .24)";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx, fy, radius, -Math.PI / 2, flipAngle - Math.PI / 2);
    ctx.strokeStyle = aligned ? "#ffd859" : "#9df6ff";
    ctx.lineCap = "round";
    ctx.lineWidth = 4;
    ctx.stroke();
    // Crisp top alignment tick so player sees exact release target.
    ctx.beginPath();
    ctx.moveTo(fx, fy - radius - 4);
    ctx.lineTo(fx, fy - radius + 3);
    ctx.strokeStyle = aligned ? "#fff6c2" : "#ffffffcc";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  snowWorlds.weather(ctx, w, h, run.x, run.elapsed, routeKey, run.speed);
  ctx.globalAlpha = 1;
  const rush = Math.max(run.flame > 0 ? Math.min(1, run.flame) : 0, limit((run.speed - 530) / 180, 0, .75));
  if (rush > .05) {
    ctx.save();
    ctx.strokeStyle = run.flame > 0 ? "#ffd98a" : "#e9fbff";
    ctx.lineCap = "round";
    for (let i = 0; i < 10; i++) {
      const sy = (i * .107 + .04) * h;
      const len = (55 + randomAt(i + 41) * 95) * rush;
      const sx = ((randomAt(i + 12) * (w + 260) - run.elapsed * (820 + i * 70)) % (w + 260) + w + 260) % (w + 260) - 130;
      ctx.globalAlpha = rush * (.18 + randomAt(i + 88) * .22);
      ctx.lineWidth = 1.3 + randomAt(i + 5) * 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + len, sy + len * routes[routeKey].grade * .45);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  const fontSize = Math.max(16, Math.round(21 * scale));
  const lineHeight = fontSize + 7;
  const labels = [];
  ctx.font = "800 " + fontSize + 'px system-ui, "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  for (let i = run.notices.length - 1; i >= 0; i--) {
    const item = run.notices[i];
    const half = Math.min(w / 2 - 8, ctx.measureText(item.text).width / 2);
    const x = limit(screenX(item.x + item.age * run.speed * .55), half + 8, w - half - 8);
    let y = screenY(item.y) - item.age * 24;
    let overlap;
    while ((overlap = labels.find((label) =>
      Math.abs(label.x - x) < label.half + half + 10 && Math.abs(label.y - y) < lineHeight
    ))) {
      y = overlap.y - lineHeight;
    }
    if (y < fontSize + 10) continue;
    labels.push({ x, y, half });
    const pop = item.age < .13 ? .82 + .24 * smoothStep(item.age / .13) : 1 + Math.max(0, (.22 - item.age) * .6);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1.45 - item.age) * 3.2);
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    ctx.strokeStyle = "rgba(7, 20, 32, .92)";
    ctx.lineWidth = 5.4;
    ctx.strokeText(item.text, 0, 0);
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function resize() {
  const bounds = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
  view = { width: bounds.width, height: bounds.height };
  canvas.width = Math.round(bounds.width * ratio);
  canvas.height = Math.round(bounds.height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  render();
}

function frame(time) {
  const dt = Math.min(.035, (time - (previousTime || time)) / 1000);
  previousTime = time;
  if (mode === "running") {
    simulate(dt);
    syncHud();
    render();
  }
  requestAnimationFrame(frame);
}

function updateFullscreen() {
  const full = document.fullscreenElement === stage || fallbackFull;
  const label = full ? "退出全屏" : "全屏";
  fullscreenButton.setAttribute("aria-label", label);
  fullscreenButton.title = label;
  fullscreenButton.querySelector("use").setAttribute("href", full ? "#collapse" : "#expand");
}

function toggleFallback() {
  fallbackFull = !fallbackFull;
  stage.classList.toggle("fullscreen-fallback", fallbackFull);
  document.body.classList.toggle("fullscreen-fallback", fallbackFull);
  updateFullscreen();
}

async function toggleFullscreen() {
  if (fallbackFull) {
    toggleFallback();
  } else if (document.fullscreenElement === stage) {
    await document.exitFullscreen();
  } else if (stage.requestFullscreen) {
    try { await stage.requestFullscreen(); }
    catch { toggleFallback(); }
  } else {
    toggleFallback();
  }
}

document.addEventListener("fullscreenchange", updateFullscreen);
byId("start").addEventListener("click", startRun);
routePicker.addEventListener("click", (event) => {
  const key = event.target.closest("[data-route]")?.dataset.route;
  if (mode === "menu" && key && Object.hasOwn(routes, key)) selectRoute(key);
});
helpButton.addEventListener("click", openHelp);
byId("gear").addEventListener("click", () => openGear());
byId("pause").addEventListener("click", pause);
byId("close").addEventListener("click", dismissDialog);
fullscreenButton.addEventListener("click", toggleFullscreen);
soundButton.addEventListener("click", () => {
  soundOn = !soundOn;
  save("snowbound-sound", soundOn ? "on" : "off");
  wakeAudio();
  updateSoundButton();
  tone(400, 720, .16);
});
overlay.addEventListener("click", (event) => {
  const outfit = event.target.closest("[data-outfit]")?.dataset.outfit;
  if (outfit) equip(outfit);
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "start") startRun();
  if (action === "dismiss") dismissDialog();
  if (action === "menu") backToMenu();
});
overlay.addEventListener("input", (event) => {
  if (event.target.matches("[data-model-angle]")) drawOutfitPreview();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Tab" && !overlay.hidden) {
    const controls = [...overlay.querySelectorAll("button:not([hidden]):not(:disabled), input:not(:disabled)")];
    const nextIndex = event.shiftKey ? controls.length - 1 : 0;
    const boundary = event.shiftKey ? controls[0] : controls.at(-1);
    if (document.activeElement === boundary || !overlay.contains(document.activeElement)) {
      event.preventDefault();
      controls[nextIndex]?.focus();
    }
    return;
  }
  if (event.key === "Escape") {
    if (dialogKind && dialogKind !== "end") dismissDialog();
    else if (fallbackFull) toggleFallback();
    else if (mode === "running") pause();
    return;
  }
  if ((event.code === "KeyP") && !event.repeat) {
    if (mode === "running") pause();
    else if (dialogKind === "pause") dismissDialog();
    return;
  }
  if (dialogKind) return;
  if ((event.code === "Space" || event.code === "KeyW") && !event.target.closest("button")) {
    event.preventDefault();
    if (!event.repeat) {
      if (mode === "menu") startRun();
      else if (mode === "running") {
        holdAction = true;
        primaryAction();
      }
    }
  }
  if (event.code === "ArrowUp" && mode === "running") {
    event.preventDefault();
    if (!event.repeat && (run.grounded || run.coyote > 0 || run.stumble > 0)) primaryAction();
    holdFlip = true;
  }
});
document.addEventListener("keyup", (event) => {
  if (event.code === "ArrowUp") holdFlip = false;
  if (event.code === "Space" || event.code === "KeyW") holdAction = false;
  releaseFlightInput();
});
for (const control of [canvas, byId("touch-jump")]) {
  control.addEventListener("pointerdown", (event) => {
    if (mode !== "running" || activeActionPointer !== null || event.button !== 0) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    activeActionPointer = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    holdAction = true;
    primaryAction();
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    control.addEventListener(name, (event) => {
      if (event.pointerId !== activeActionPointer) return;
      activeActionPointer = null;
      holdAction = false;
      releaseFlightInput();
    });
  }
}
byId("touch-jump").addEventListener("click", (event) => {
  if (event.detail === 0) primaryAction();
});
byId("touch-flip").addEventListener("pointerdown", (event) => {
  if (mode !== "running" || activeFlipPointer !== null) return;
  event.preventDefault();
  activeFlipPointer = event.pointerId;
  event.currentTarget.setPointerCapture(event.pointerId);
  holdFlip = true;
});
for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
  byId("touch-flip").addEventListener(name, (event) => {
    if (event.pointerId !== activeFlipPointer) return;
    activeFlipPointer = null;
    holdFlip = false;
    releaseFlightInput();
  });
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
window.addEventListener("blur", () => {
  holdFlip = false;
  holdAction = false;
  releaseFlightInput();
});
bestLabel.textContent = format.format(best);
bankLabel.textContent = format.format(gear.coins);
avalancheMeter.max = maxGap;
selectRoute(routeKey);
updateSoundButton();
new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(frame);

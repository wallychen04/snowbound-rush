"use strict";

// X points downhill, Y points up, and Z points toward the camera.
// The game projects these meshes onto its side-scrolling canvas.
const snowModels = (() => {
  const TAU = Math.PI * 2;
  const spriteScale = 2;
  const sprites = new Map();
  const colors = new Map();
  let activeBiome = "ridge";
  const sum = (a, b) => a.map((v, i) => v + b[i]);
  const subtract = (a, b) => a.map((v, i) => v - b[i]);
  const stretch = (a, n) => a.map((v) => v * n);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]
  ];
  const unit = (a) => stretch(a, 1 / (Math.hypot(...a) || 1));
  const light = unit([-.48, .86, .64]);
  const neutralOutfit = ["#8e2c27", "#ed5137", "#ff744e", "#bd362d"];

  function material(hex, normal, tint) {
    if (!colors.has(hex)) colors.set(hex, hex.slice(1).match(/../g).map((part) => Number.parseInt(part, 16)));
    const direct = Math.max(0, dot(normal, light));
    const lit = .58 + direct * .56 + Math.max(0, normal[2]) * .10;
    return colors.get(hex).map((v, i) =>
      Math.min(255, Math.round(v * lit * tint[i] + (1 - direct) * (6 + i * 3)))
    );
  }

  function object(parts, vertices, faces, color) {
    const center = stretch(vertices.reduce(sum, [0, 0, 0]), 1 / vertices.length);
    parts.push({ vertices, faces, color, center });
  }

  function ringFaces(sides, count) {
    const faces = [
      Array.from({length: sides}, (_, i) => i),
      Array.from({length: sides}, (_, i) => (count - 1) * sides + i)
    ];
    for (let j = 0; j < count - 1; j++) {
      for (let i = 0; i < sides; i++) {
        const a = j * sides + i;
        const b = j * sides + (i + 1) % sides;
        faces.push([a, b, b + sides, a + sides]);
      }
    }
    return faces;
  }

  function loft(parts, between, rings, color, sides = 8) {
    const [start, end] = between;
    const axis = subtract(end, start);
    const direction = unit(axis);
    const guide = Math.abs(direction[2]) > .91 ? [0, 1, 0] : [0, 0, 1];
    const u = unit(cross(direction, guide));
    const v = cross(direction, u);
    const vertices = [];
    for (const [t, radiusU, radiusV] of rings) {
      const center = sum(start, stretch(axis, t));
      for (let j = 0; j < sides; j++) {
        const angle = TAU * (j + .5) / sides;
        vertices.push(sum(center, sum(stretch(u, radiusU * Math.cos(angle)), stretch(v, radiusV * Math.sin(angle)))));
      }
    }
    object(parts, vertices, ringFaces(sides, rings.length), color);
  }

  function shell(parts, start, end, width, depth, color, sides = 8) {
    loft(parts, [start, end], [[0, width * .54, depth * .54], [.22, width, depth],
      [.78, width * .85, depth * .88], [1, width * .56, depth * .56]], color, sides);
  }

  function tube(parts, start, end, width, color, sides = 6) {
    loft(parts, [start, end], [[0, width, width], [1, width, width]], color, sides);
  }

  function oval(parts, center, radii, color, sides = 10, bands = 5) {
    const axes = radii.map((n) => Math.max(.15, n));
    const vertices = [];
    for (let j = 0; j <= bands; j++) {
      const pitch = Math.PI * (.02 + .96 * j / bands);
      for (let i = 0; i < sides; i++) {
        const angle = TAU * (i + .5) / sides;
        vertices.push(sum(center, [axes[0] * Math.sin(pitch) * Math.cos(angle),
          -axes[1] * Math.cos(pitch), axes[2] * Math.sin(pitch) * Math.sin(angle)]));
      }
    }
    object(parts, vertices, ringFaces(sides, bands + 1), color);
  }

  function prism(parts, profile, z0, z1, color) {
    const points = profile.map(([x, y]) => [x, y, z0]).concat(profile.map(([x, y]) => [x, y, z1]));
    object(parts, points, ringFaces(profile.length, 2), color);
  }

  function box(parts, x, y, z, width, height, depth, color) {
    prism(parts, [[x, y], [x + width, y], [x + width, y + height], [x, y + height]], z, z + depth, color);
  }

  function tapered(parts, start, end, wide, tip, color, sides = 6) {
    loft(parts, [start, end], [[0, wide, wide], [1, tip, tip]], color, sides);
  }

  function ski(parts, z, color) {
    const profile = [[-34, 2], [-29, -.3], [24, -.7], [32, 1.5], [40, 6.5], [38, 9],
      [32, 5.4], [24, 2.5], [-30, 3.1]];
    // Separate curved tip and body keep the finished edge smooth in projection.
    prism(parts, profile.slice(0, 4).concat(profile.slice(7)), z - 2.4, z + 2.4, "#294252");
    prism(parts, [[-34, 2.4], [-30, 3.8], [24, 3.4], [27, 2], [24, 1.8], [-31, 2]],
      z - 2.65, z + 2.65, color);
    prism(parts, [[24, -.7], [32, 1.5], [40, 6.5], [38, 9], [32, 5.4], [24, 2.5]],
      z - 2.45, z + 2.45, "#fbb16c");
    box(parts, -7, 3.5, z - 2.45, 15, 2.5, 4.9, "#243e4a");
  }

  const skierStances = {
    glide: { hip: [-7, 28.5], shoulder: [7, 49.5], knee: [12, 19], elbow: [8, 36], glove: [21, 37.5], spread: 1, ski: 1, pole: 0 },
    weighted: { hip: [-10, 24], shoulder: [9, 44.5], knee: [14, 17], elbow: [10, 32], glove: [22, 34], spread: 1.04, ski: 1, pole: 3 },
    low: { hip: [-13, 19], shoulder: [7, 42], knee: [15, 15], elbow: [-2, 30], glove: [17, 34], spread: 1.15, ski: 1, pole: -7 },
    extend: { hip: [-4, 33.5], shoulder: [6, 54.5], knee: [10, 23], elbow: [12, 42], glove: [25, 45], spread: 1.09, ski: 1, pole: 9 },
    air: { hip: [-8, 28.5], shoulder: [5, 49.5], knee: [12, 21], elbow: [9, 38], glove: [23, 40], spread: 1.16, ski: 1, pole: 10 },
    tuck: { hip: [-11, 19], shoulder: [8, 38], knee: [21, 23], elbow: [19, 32], glove: [24, 27], spread: .9, ski: 1, pole: 23 },
    sword: { hip: [-9, 24], shoulder: [13, 43], knee: [13, 15], elbow: [12, 31], glove: [27, 34], spread: 1.08, ski: 0, pole: 0 },
    swordLean: { hip: [-12, 22], shoulder: [14, 39], knee: [14, 14], elbow: [11, 29], glove: [26, 31], spread: 1.14, ski: 0, pole: 0 },
    brace: { hip: [-6, 31.5], shoulder: [6, 52], knee: [10, 21], elbow: [9, 39], glove: [22, 40], spread: 1.1, ski: 1, pole: 5 },
    flail: { hip: [-8, 24], shoulder: [0, 49], knee: [14, 16], elbow: [-2, 45], glove: [25, 54], spread: 1.72, ski: 1, pole: 5 },
    slide: { hip: [-14, 12], shoulder: [6, 23], knee: [12, 15], elbow: [9, 15], glove: [23, 14], spread: 1.38, ski: 1, pole: -7 },
    kneel: { hip: [-12, 17], shoulder: [5, 36], knee: [16, 11], elbow: [7, 19], glove: [24, 13], spread: 1.24, ski: 1, pole: -5 }
  };
  const skierClips = {
    glide: [[0, "glide"], [1, "glide"]],
    carve: [[0, "glide"], [1, "weighted"]],
    takeoff: [[0, "glide"], [.18, "weighted"], [.53, "extend"], [1, "air"]],
    rebound: [[0, "low"], [.57, "extend"], [1, "air"]],
    air: [[0, "air"], [1, "air"]],
    tuck: [[0, "air"], [1, "tuck"]],
    sword: [[0, "sword"], [.5, "swordLean"], [1, "sword"]],
    brace: [[0, "air"], [1, "brace"]],
    land: [[0, "brace"], [.28, "low"], [.68, "weighted"], [1, "glide"]],
    fall: [[0, "glide"], [.27, "flail"], [.73, "slide"], [1, "slide"]],
    rise: [[0, "slide"], [.42, "kneel"], [.72, "low"], [1, "glide"]]
  };

  function skierPose(action, progress) {
    const clip = skierClips[action];
    const index = clip.findIndex(([time], i) => i > 0 && time >= progress);
    const [start, from] = clip[index - 1];
    const [end, to] = clip[index];
    const t = (progress - start) / (end - start);
    const blend = t * t * (3 - 2 * t);
    const a = skierStances[from];
    const b = skierStances[to];
    const mix = (x, y) => x + (y - x) * blend;
    const joint = (key) => [mix(a[key][0], b[key][0]), mix(a[key][1], b[key][1]), 0];
    return {
      hip: joint("hip"), shoulder: joint("shoulder"), knee: joint("knee"), elbow: joint("elbow"), glove: joint("glove"),
      spread: mix(a.spread, b.spread), ski: mix(a.ski, b.ski), pole: mix(a.pole, b.pole)
    };
  }

  function fitLimb(start, target, guide, upper, lower) {
    const displacement = subtract(target, start);
    const distance = Math.hypot(...displacement);
    const axis = distance ? stretch(displacement, 1 / distance) : [0, -1, 0];
    const reach = Math.max(Math.abs(upper - lower) + .01, Math.min(upper + lower - .01, distance));
    const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
    const preferred = subtract(guide, start);
    let toward = subtract(preferred, stretch(axis, dot(preferred, axis)));
    if (Math.hypot(...toward) < .001) {
      const reference = Math.abs(axis[0]) < .9 ? [1, 0, 0] : [0, 1, 0];
      toward = subtract(reference, stretch(axis, dot(reference, axis)));
    }
    return {
      joint: sum(start, sum(stretch(axis, along), stretch(unit(toward), Math.sqrt(Math.max(0, upper * upper - along * along))))),
      end: sum(start, stretch(axis, reach))
    };
  }

  function skier(parts, progress, action, outfit, wind) {
    const pose = skierPose(action, progress);
    if (action === "sword") {
      // Stand on the flying sword: feet in line on the deck, knees soft, arms out for balance.
      const lean = Math.sin(progress * TAU) * .6;
      pose.hip = [-5 + lean, 27.5, 0];
      pose.shoulder = [4 + lean * 1.4, 47.5, 0];
      pose.knee = [4, 21, 8.2];
      pose.elbow = [2 + lean, 36, 12.5];
      pose.glove = [8 + lean * 2, 33 + lean, 15];
      pose.ankle = [-1, 13.9, 3.4];
      pose.stagger = 9;
      pose.ski = 0;
    }
    const balance = action === "air" ? Math.sin(progress * TAU) : 0;
    skierBody(parts, pose, outfit, wind, balance);
  }

  function skierBody(parts, pose, outfit, wind, balance = 0, carrying = false) {
    const [dark, coat, sleeve, scarf] = outfit;
    const pulse = Math.sin(wind * TAU);
    const hip = sum(pose.hip, [balance * .6, balance * .75, 0]);
    const shoulder = sum(pose.shoulder, [0, balance * 1.12, 0]);
    const mounted = Boolean(pose.ankle);

    for (const side of [-1, 1]) {
      const depth = side * (pose.ankle?.[2] ?? 6.2 * pose.spread);
      const ankle = mounted
        ? [pose.ankle[0] + side * pose.stagger, pose.ankle[1], depth]
        : [side * 1.8, 3 + 5.8 * pose.ski, depth];
      const socket = sum(hip, [0, 0, mounted ? side * 4.15 : depth * .62]);
      const kneeGuide = [pose.knee[0] + side * balance, pose.knee[1], mounted ? side * pose.knee[2] : depth * 1.16];
      const leg = fitLimb(socket, ankle, kneeGuide, 18.2, 16.8);
      const heel = leg.end;
      shell(parts, socket, leg.joint, 4.8, 4.15, "#334f65");
      shell(parts, leg.joint, heel, 4.2, 3.9, "#426780");
      oval(parts, sum(heel, [3.3, -1.15, .2]), [7.1, 3.55, 3.8], "#223b4a", 8, 3);
      box(parts, heel[0] - .3, heel[1] - 1.2, depth - 4.05, 2.1, 3.2, 8.15, "#e2b676");
      if (pose.ski >= .58) {
        const first = parts.length;
        ski(parts, depth, side > 0 ? "#ec663c" : "#e49b54");
        if (mounted) moveParts(parts, first, [heel[0] - side * 1.8, heel[1] - 8.8, heel[2] - depth]);
      }
    }

    shell(parts, hip, shoulder, 9.3, 9, dark, 10);
    shell(parts, sum(hip, [1.3, 1.8, 0]), sum(shoulder, [.8, .7, 0]), 8.2, 9.4, coat, 10);
    tube(parts, [6, hip[1] + 3, 5.3], [15, shoulder[1] - 1, 4.4], .85, "#542f32");
    tube(parts, [-9, hip[1] + 6, 8.3], [4, shoulder[1] - 4, 8], .67, sleeve);
    box(parts, -5, hip[1] + 4.7, 8.25, 6, 3.4, 1.4, dark);
    tube(parts, [-4, hip[1] + 5, 9.5], [1, hip[1] + 5, 9.5], .48, "#efc57d");

    for (const side of [-1, 1]) {
      const start = sum(shoulder, [-.9, -1, side * 7.15]);
      const elbowGuide = [pose.elbow[0], pose.elbow[1], side * (mounted ? pose.elbow[2] : 10.8 * pose.spread)];
      const hand = [pose.glove[0], pose.glove[1] + side * balance * 1.26,
        side * (mounted ? pose.glove[2] : 8.8 * pose.spread)];
      const arm = fitLimb(start, hand, elbowGuide, 13.3, 13.5);
      const glove = arm.end;
      shell(parts, start, arm.joint, 4.8, 4.5, sleeve);
      shell(parts, arm.joint, glove, 4, 3.9, coat);
      oval(parts, glove, [4.1, 3.2, 3.6], "#284350", 8, 3);
      if (pose.ski >= .58 && !carrying) {
        const descent = Math.max(9, Math.min(35, glove[1] - 2.8 - pose.pole * .58));
        const pole = sum(glove, [-Math.sqrt(45 * 45 - descent * descent - 25), -descent, side * 5]);
        tube(parts, glove, pole, .9, "#8aa5b3");
        oval(parts, sum(pole, [2.5, 1.5, -.1]), [3.8, .7, 3.1], "#344c5d", 7, 3);
      }
    }

    const head = sum(shoulder, [7.4, 10.3, 0]);
    const neck = sum(shoulder, [2.1, 2.4, 0]);
    oval(parts, neck, [8.1, 3.55, 8.9], scarf);
    const mid = sum(neck, [-17, 2.2 + 2.4 * pulse, 2.6]);
    const tail = sum(neck, [-38, -.3 + 4.4 * Math.sin(wind * TAU - .65), 5.8 + pulse * 1.7]);
    shell(parts, neck, mid, 2.4, 4.8, scarf, 6);
    tapered(parts, mid, tail, 2.75, 1.95, sleeve, 5);
    tube(parts, sum(tail, [2, -.6, 1]), sum(tail, [6.6, 0, 1]), 1.3, scarf);

    oval(parts, head, [9.8, 10.4, 8.9], "#6b4437", 12, 6);
    oval(parts, sum(head, [-1, 3.1, -.25]), [9.8, 8.7, 9.25], "#dc692f", 12, 6);
    oval(parts, sum(head, [-3.1, 7.3, .5]), [5.5, 3.55, 6.1], "#f89b43", 10, 4);
    oval(parts, sum(head, [5.8, -2.7, .3]), [6.9, 5.8, 7.15], "#edb78f", 10, 4);
    oval(parts, sum(head, [10.2, -1.6, 1.2]), [2.65, 2.35, 3.05], "#ffc59c", 8, 3);
    oval(parts, sum(head, [-1.2, -.2, 8.15]), [4.7, 5.2, 1.65], "#393d4d", 10, 4);
    oval(parts, sum(head, [-1.3, -.2, 9.3]), [2.15, 2.65, .9], "#96704f", 8, 4);
    tube(parts, sum(head, [-4.4, 3.1, 8.5]), sum(head, [7.15, 2.35, 7.15]), 1.05, "#294353");
    oval(parts, sum(head, [8.6, 2, .3]), [4.8, 4.2, 8.1], "#233847", 12, 4);
    oval(parts, sum(head, [10.8, 2.5, .5]), [3.55, 2.85, 7.05], "#69bccc", 10, 4);
    tube(parts, sum(head, [11.85, 3.15, 4.05]), sum(head, [12.95, 3.3, 1.85]), .58, "#e7fdff");
    tube(parts, sum(head, [9.1, -4.15, 3.9]), sum(head, [11.5, -4.15, 1.9]), .45, "#a96555");
  }

  function moveParts(parts, first, offset, size = 1) {
    const move = (point) => sum(stretch(point, size), offset);
    for (let i = first; i < parts.length; i++) {
      const part = parts[i];
      part.vertices = part.vertices.map(move);
      part.center = move(part.center);
    }
  }

  // Contacts are in the mount mesh's own coordinates.
  const fittings = {
    hare: { foot: [-8, 23, 5.1], size: .82, stagger: 3.6 },
    yak: { foot: [-10, 23, 15.7], grip: [13, 46, 7.1], size: .88, stagger: 1.7 },
    sled: { foot: [-4, 16.5, 13.3], grip: [10, 36, 9.8], size: .88, stagger: 1.5 },
    eagle: { claw: [10, 1.95, 6.3], offset: [-4.5, 66, 0], size: 1, stagger: 1.5 }
  };
  const hareLift = (phase) => Math.abs(Math.sin(phase)) * 4;
  const sledBob = (phase) => Math.sin(phase * 2) * .59;

  function mountRiderPose(kind, phase, load) {
    const fit = fittings[kind];
    const beat = Math.sin(phase);
    if (kind === "hare") {
      const lift = hareLift(phase);
      return {
        hip: [-12 - load * 2, 41 + lift - load * 5.2, 0],
        shoulder: [1 + load * 4, 53 + lift - load * 7, 0],
        knee: [4, 34 + lift, 7.5], elbow: [7, 44 + lift - load * 5, 11.4],
        glove: [14 + load * 3.8, 42 + lift - load * 6.4, 12.2],
        ankle: sum(fit.foot, [0, lift + 3.9, 0]), stagger: fit.stagger, ski: 0
      };
    }
    if (kind === "yak") {
      const step = Math.cos(phase * 2) * .98;
      return {
        hip: [-9 + beat * 1.5, 49 + step + load * 2.9, beat * .54],
        shoulder: [3 + load * 7 + beat * 1.2, 66 + step - load * 4.5, beat * -.62],
        knee: [3, 35 + step, 16.6], elbow: [5, 53 - load * 3, 11.2],
        glove: fit.grip, ankle: sum(fit.foot, [0, 4, 0]), stagger: fit.stagger, ski: 0
      };
    }
    if (kind === "sled") {
      const bob = sledBob(phase);
      return {
        hip: [-13 + load * 4.5, 34 + bob + load * 4.6, 0],
        shoulder: [-4.2 + load * 5.7, 53.2 + bob - load * 4.1, 0],
        knee: [4, 28 + load * 1.5, 13.2], elbow: [-.7, 40 + bob - load * 1.9, 12.7],
        glove: sum(fit.grip, [0, bob, 0]), ankle: sum(fit.foot, [0, 4, 0]), stagger: fit.stagger, ski: 0
      };
    }
    const drift = beat * (.9 + load * 1.7);
    return {
      hip: [-9 - load * 4.8 + drift, 26 + load * 2.3, drift * .22],
      shoulder: [-1 - load * 3.1 + drift * .44, 49 + load, drift * .18],
      knee: [-5 - load * 5.6 + drift, 16 + load * 4.2, 6.25],
      elbow: [-2 - load * 2, 58, 10.3], glove: sum(fit.offset, fit.claw),
      ankle: [-14 - load * 4 + drift * 1.22, 8.6 + load * 5, 5.35], stagger: fit.stagger, ski: 1
    };
  }

  function mountedSkier(parts, phase, outfit, mount) {
    const { kind, load, attach, passengers, riderOnly, previousKind } = mount;
    const fit = fittings[kind];
    if (!riderOnly && kind === "eagle") {
      eagle(parts, phase, load);
      moveParts(parts, 0, fit.offset);
    } else if (!riderOnly) {
      builders[kind](parts, phase);
      for (const [index, animal] of passengers.entries()) {
        const first = parts.length;
        builders[animal](parts, phase + index * .6, .14);
        moveParts(parts, first, [-33 + index * 10.4, 22 + sledBob(phase), 0], .43);
      }
    }

    const target = mountRiderPose(kind, phase, load);
    const start = previousKind ? mountRiderPose(previousKind, phase, .26)
      : skierPose(kind === "eagle" ? "air" : "glide", 0);
    if (!previousKind) {
      start.ankle = [0, 8.8, 6.2 * start.spread];
      start.knee[2] = 7.2 * start.spread;
      start.elbow[2] = 10.8 * start.spread;
      start.glove[2] = 8.8 * start.spread;
      start.stagger = 1.8;
    }
    const startSize = previousKind ? fittings[previousKind].size : 1;
    const size = startSize + (fit.size - startSize) * attach;
    const pose = { spread: 1, pole: 8,
      ski: start.ski + (target.ski - start.ski) * attach,
      stagger: (start.stagger + (target.stagger - start.stagger) * attach) / size };
    for (const joint of ["hip", "shoulder", "knee", "elbow", "glove", "ankle"]) {
      pose[joint] = stretch(sum(start[joint], stretch(subtract(target[joint], start[joint]), attach)), 1 / size);
    }
    const first = parts.length;
    skierBody(parts, pose, outfit, phase / TAU, 0, kind === "eagle");
    moveParts(parts, first, [0, 0, 0], size);
  }
  function hare(parts, phase) {
    if (activeBiome === "valley") return fennecFox(parts, phase);
    if (activeBiome === "summit") return glowHopper(parts, phase);
    const lift = hareLift(phase);
    oval(parts, [-7, 12 + lift, 0], [16.5, 10.5, 8.4], "#eaf6fc");
    oval(parts, [-19, 13 + lift, -.5], [7, 5.2, 5.2], "#f3fcff", 8, 4);
    oval(parts, [-10, 9 + lift, 4.4], [11.1, 6.9, 5.05], "#d3e8f1");
    const pad = sum(fittings.hare.foot, [0, lift - 1, -fittings.hare.foot[2]]);
    oval(parts, pad, [10.8, 1.75, 7.5], "#537e88", 10, 4);
    tube(parts, sum(pad, [-7.8, .14, 4.4]), sum(pad, [6.8, .14, 4.4]), .57, "#d3e2ce");
    const head = [11, 19 + lift, .2];
    oval(parts, head, [11.15, 9.1, 7.3], "#f5fcff", 12);
    for (const side of [-1, 1]) {
      const base = [8 + side * 4.3, 23 + lift, side * 3.35];
      const tip = [3 + side * 5.7 + Math.sin(phase + side) * 2.7, 42 + lift, side * 5.2];
      shell(parts, base, tip, 2.6, 2.75, side > 0 ? "#ddedf7" : "#c7dfe9", 8);
      tapered(parts, sum(base, [.8, 3, 2.15]), sum(tip, [0, -3.2, 1.2]), 1.18, .5, "#e6a3b8");
      oval(parts, [14.3, 21.2 + lift, side * 6.47], [1.95, 2.25, .92], "#273b4d", 8, 4);
      oval(parts, [-3.5 + side * Math.sin(phase) * 5.4, 3.2 + lift, side * 6.65],
        [8.75, 2.75, 2.8], "#f4fcff", 8, 4);
    }
    oval(parts, [19.4, 15.7 + lift, 2.2], [4.85, 4.15, 4.1], "#fff6f4", 8, 4);
    oval(parts, [23.4, 17 + lift, 2.15], [1.9, 1.4, 1.9], "#ca829c", 8, 4);
    // Detail pass: eye glints, whiskers, fur tufts, harness, bell and tail.
    for (const side of [-1, 1]) {
      oval(parts, [15.1, 22.1 + lift, side * 7.15], [.62, .66, .3], "#ffffff", 6, 3);
      for (let i = 0; i < 3; i++) {
        tube(parts, [21.5, 15.6 + lift - i * .9, side * 4.2],
          [27.5, 17.6 + lift - i * 2.2 + Math.sin(phase) * .4, side * (9 + i * 2.2)], .16, "#e9f7ff", 4);
      }
      oval(parts, [12.5, 14.4 + lift, side * 6.4], [3.4, 3, 2.1], "#ffffff", 7, 3);
      tapered(parts, [-1.5 + side * .3, 3.6 + lift, side * 6.9], [3.4, 1.2 + lift, side * 7.4], .85, .3, "#9fb7c1", 5);
      for (let i = 0; i < 3; i++) {
        tapered(parts, [-9 - i * 1.4, 18.6 + lift - i * .5, side * (3 - i)],
          [-12 - i * 2.2, 22.4 + lift + i * 1.6, side * (3.6 - i * .8)], 1.1, .2, "#ffffff", 4);
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = i / 4 * 2.2 - 1.1;
      tapered(parts, [-24, 13 + lift, 0], [-29 - Math.cos(a) * 3.2, 15 + lift + Math.sin(a) * 6.4 + Math.sin(phase) * .6, 0],
        1.7, .35, i % 2 ? "#ffffff" : "#e5f4fb", 5);
    }
    // Saddle blanket and harness with a small golden bell.
    box(parts, -12, 18.7 + lift, -8.8, 14, 1.2, 17.6, "#4e91a2");
    box(parts, -11, 19.3 + lift, -9.1, 3, .9, 18.2, "#f2c46a");
    box(parts, -4.5, 19.3 + lift, -9.1, 1.4, .9, 18.2, "#f2c46a");
    tube(parts, [2.5, 12 + lift, -6.4], [3.7, 11.8 + lift, 6.4], .6, "#d9a24a");
    oval(parts, [4.6, 10.2 + lift, 6.6], [1.6, 1.7, 1.5], "#ffd36a", 8, 4);
    oval(parts, [4.9, 10.3 + lift, 6.9], [.45, .45, .4], "#a06a22", 5, 3);
  }

  function yak(parts, phase) {
    if (activeBiome === "valley") return desertCamel(parts, phase);
    if (activeBiome === "summit") return crystalBeast(parts, phase);
    const stride = Math.sin(phase * 2) * 5;
    oval(parts, [-5, 25, 0], [27.2, 17.8, 14.05], "#735049", 12);
    oval(parts, [2.3, 29.1, 1.2], [22.8, 16.2, 14.15], "#99694f", 12);
    shell(parts, [-29, 28, -.8], [-38 + stride * .5, 9.1 - Math.abs(stride) * .1, -.5], 1.8, 2.05, "#644244");
    oval(parts, [-38 + stride * .5, 10.2 - Math.abs(stride) * .1, -.5], [3.75, 5.8, 3], "#513c3e", 8, 4);
    // Diagonal trot: stance phase slides the hoof back under the body, swing phase lifts and reaches forward.
    for (const side of [-1, 1]) {
      for (const x of [-21, 12]) {
        const front = x > 0;
        const cycle = ((phase / TAU + ((front === side > 0) ? 0 : .5) + (front ? 0 : .04)) % 1 + 1) % 1;
        const stance = .56;
        let dx;
        let up = 0;
        if (cycle < stance) {
          dx = 7 * (1 - 2 * cycle / stance);
        } else {
          const s = (cycle - stance) / (1 - stance);
          dx = 7 * (-1 + 2 * s * s * (3 - 2 * s));
          up = Math.sin(Math.PI * s) * 7.5;
        }
        const hoof = [x + dx, 3.45 + up, side * 11.1];
        const hip = [x, 24, side * 10.1];
        const leg = fitLimb(hip, hoof, [x + (front ? 9 : -9), 12 + up * .5, side * 10.8], 12.5, 11.5);
        shell(parts, hip, leg.joint, 5.4, 4.7, "#5a4349", 8);
        shell(parts, leg.joint, leg.end, 3.9, 3.7, "#4f4148", 8);
        oval(parts, leg.joint, [3.6, 3.4, 3.6], "#6b4f4c", 7, 3);
        oval(parts, sum(leg.end, [1.6 + up * .12, -.35, .5]), [4.9, 2.8, 4.25], "#343741", 8, 4);
        // Shaggy fetlock fur over the hoof.
        tapered(parts, sum(leg.end, [0, 4.5, 0]), sum(leg.end, [-.6, 1.2, 0]), 3.4, 4.2, "#7a5a50", 6);
      }
    }
    for (let x = -23; x <= 15; x += 7) {
      const y = 9 + 5 * Math.cos(x);
      shell(parts, [x - 2, 28, 12.65], [x + 1.8, y + 2.5, 11.2], 4.4, 2.8,
        x % 2 === 0 ? "#815243" : "#a57150", 5);
    }
    oval(parts, [16.5, 30, 0], [13.35, 15.2, 10.2], "#593f43");
    oval(parts, [24.8, 25.5, 1.2], [8.6, 6.75, 8.5], "#a77765", 10, 4);
    oval(parts, [31.4, 26.6, 5.6], [1.4, 1.35, .9], "#503c45", 7, 3);
    for (const side of [-1, 1]) {
      const horn = [17, 37.2, side * 8.7];
      const bend = [20.7, 42, side * 15.6];
      tapered(parts, horn, bend, 3.4, 2.1, "#e3c697");
      tapered(parts, bend, [20.2, 51.4, side * 15.7], 2.15, .43, "#f7e2b9");
      oval(parts, [21.7, 33.15, side * 9.1], [1.85, 1.65, .9], "#292e3b", 7, 3);
    }
    shell(parts, [18, 41, 1.4], [21.3, 33, 9.4], 3.1, 3.3, "#b57a56");
    tube(parts, [4.1, 39.2, 12.45], [2, 20.1, 15.1], 1.67, "#509f9b");
    oval(parts, [3, 21.3, 15.8], [2.75, 3.4, 1.2], "#ecb763", 8, 4);
    oval(parts, [-9, 43.2, 0], [14.3, 3.9, 10.55], "#59413b", 10, 5);
    // Detail pass: woven saddle blanket, shaggy fur skirt, nose ring, bell and prayer flags.
    for (const side of [-1, 1]) {
      const bands = ["#d9533f", "#f2c46a", "#2f8f94", "#f6ead2"];
      for (let i = 0; i < 4; i++) {
        box(parts, -21 + i * 4.6, 36.2 - Math.abs(i - 1.5) * .6, side * 10.6 - .7, 3.4, 9, 1.4, bands[i]);
        tube(parts, [-19.3 + i * 4.6, 36, side * 11.5], [-19.3 + i * 4.6, 28.5, side * 11.8], .35, "#f6ead2", 4);
      }
      for (let x = -26; x <= 18; x += 5.5) {
        const sway = Math.sin(phase + x * .3) * 1.1;
        tapered(parts, [x, 20, side * 11.4], [x - 1.8 + sway, 6.8 + Math.abs(Math.sin(x)) * 2, side * 11.8], 2, .35,
          x % 11 ? "#6e4a42" : "#8b5c4a", 5);
      }
      oval(parts, [33.4, 24.4, side * 3.1], [.9, 1.1, .6], "#2b2a33", 6, 3);
      tapered(parts, [15, 40.5, side * 5], [11, 44.6, side * 6], 1.8, .3, "#f7d98d", 4);
      oval(parts, [23.7, 31.8, side * 8.5], [1.6, 1.3, .9], "#f4ead2", 6, 3);
    }
    tube(parts, [31.9, 24.8, 1.6], [32.4, 20.6, 1.7], .55, "#d4af58", 8);
    oval(parts, [32.3, 20.2, 1.7], [1.6, 1.6, .5], "#e8c76a", 8, 4);
    oval(parts, [18.7, 42.4, 0], [4.6, 3.2, 5.2], "#7a5444", 8, 4);
    oval(parts, [8, 21.2, 12.1], [1.3, 1.7, .8], "#ecb763", 6, 3);
    tube(parts, [-21, 43, 0], [-52, 40.6, 0], .35, "#c9b48a", 5);
    for (let i = 0; i < 4; i++) {
      const wave = Math.sin(phase + i) * 1.4;
      const fx0 = -26 - i * 6.2;
      const top = 42.4 - i * .2;
      prism(parts, [[fx0, top], [fx0 - 5, top - 1 + wave], [fx0 - 5.2, top - 6 + wave], [fx0, top - 5.4]],
        -.5, .5, ["#e8523d", "#f6c75b", "#3da3a6", "#fff2d4"][i]);
    }
    for (const side of [-1, 1]) {
      const [fx, fy, fz] = fittings.yak.foot;
      const [gx, gy, gz] = fittings.yak.grip;
      tube(parts, [26.5, 27.1, side * 8.17], [gx, gy, side * gz], .72, "#764e43");
      tube(parts, [-10.5, 41.3, side * 12.7], [fx, fy, side * fz], 1.05, "#664d45");
      box(parts, fx - 3.5, fy - 1.35, side * fz - 1.55, 8.5, 1.75, 3.1, "#939a96");
    }
  }

  function eagle(parts, phase, effort) {
    if (activeBiome === "valley") return solarFalcon(parts, phase, effort);
    if (activeBiome === "summit") return starManta(parts, phase, effort);
    const beat = Math.sin(phase);
    const lift = beat * (4 + effort * 22);
    const span = 1 - Math.abs(beat) * effort * .18;
    oval(parts, [-2, 15.1, 0], [21.2, 9.15, 8.55], "#594348", 12, 6);
    oval(parts, [3.8, 17.1, 0], [17.1, 8.3, 8.35], "#82706a", 12, 5);
    for (const side of [-1, 1]) {
      const root = [0, 18.3, side * 5.9];
      const elbow = [-1.5, 20.4 + lift * .47, side * 29 * span];
      const wrist = [-8, 21.7 + lift, side * 48 * span];
      shell(parts, root, elbow, 13.9, 3.75, "#806359", 8);
      shell(parts, elbow, wrist, 11, 2.75, "#614a4e", 8);
      for (let i = 0; i < 6; i++) {
        const base = sum(wrist, [4.25 - i * 2.6, -i * lift * .033, side * (2.1 - i * 2.15)]);
        const tip = sum(wrist, [-2.3 - i * 4.22, 1 - i * .35, side * (15.5 - i * 2.9) * span]);
        tapered(parts, base, tip, 2.95, .49, i % 2 ? "#302e3e" : "#493946", 6);
      }
      for (let i = 0; i < 4; i++) {
        const base = sum(elbow, [-2 - i * .5, -.8 + i * lift * .05, side * (i * 4.2 - 10)]);
        tapered(parts, base, sum(base, [-16.5 - i * 1.2, -2.1, side * 2.8]),
          3.25, .55, i % 2 ? "#60484d" : "#705354", 6);
      }
      for (let i = 0; i < 3; i++) {
        tapered(parts, [-14.2, 13.4, side * (i + 1.2)], [-34, 11.15, side * (3.9 + i * 2.3)],
          2.7, .7, i === 0 ? "#806457" : "#54414a", 6);
      }
      tube(parts, [6, 9.7, side * 4.9], [7, 3.4, side * 6.1], 1.45, "#b5844d");
      const [x, y, z] = fittings.eagle.claw;
      tube(parts, [7, 3.6, side * 6.1], [x, y, side * z], 1.17, "#d9a95b");
      tapered(parts, [9.6, 2.2, side * 6.2], [10.7, .7, side * 6.8], .84, .29, "#343744");
    }
    shell(parts, [7.1, 18, 0], [18.1, 22.5, 0], 8, 7.5, "#976d49");
    oval(parts, [18.2, 22.4, .15], [9.85, 7.8, 6.8], "#bf9461", 12, 6);
    oval(parts, [19.7, 25.4, .15], [8, 5.7, 6.35], "#d1a875", 10, 5);
    prism(parts, [[23.9, 24.6], [30.1, 23.1], [33.9, 20.1], [31, 16.3], [29.2, 20.1], [24.4, 20.6]],
      -2.2, 3.3, "#dfaa53");
    for (const side of [-1, 1]) {
      oval(parts, [22.15, 24.1, side * 5.7], [2.7, 1.93, 1.53], "#352f41", 9, 4);
      oval(parts, [22.65, 24.37, side * 6.73], [1.55, 1.38, .68], "#ecba56", 8, 4);
      oval(parts, [23.18, 24.32, side * 7.22], [.86, .91, .45], "#282736", 7, 4);
      tube(parts, [19.3, 25.45, side * 6.5], [24.25, 25.95, side * 5.8], .72, "#6d514b");
      // Detail pass: brow ridge, crest, hooked beak, feathered leg trousers, covert rows, long tail fan.
      tube(parts, [20.4, 27.6, side * 6.3], [25.8, 27.9, side * 5.2], .85, "#4b3a3d", 5);
      for (let i = 0; i < 3; i++) {
        tapered(parts, [15.5 - i * 1.6, 28.4 - i * .5, side * (1.4 + i * .4)],
          [8.8 - i * 3.2, 33.2 - i * 1.4 + Math.sin(phase + i) * .7, side * (2.2 + i * 1.1)], 1.45, .25, i % 2 ? "#efe0be" : "#f8f0d8", 5);
      }
      oval(parts, [6.4, 10.6, side * 5.7], [3.9, 5.1, 2.2], "#c4a06c", 7, 3);
      for (let i = 0; i < 3; i++) {
        tapered(parts, [6.6 + i * .7, 12.4 - i * 1.4, side * 7.7], [1.8 + i * .5, 8.6 - i * 1.8, side * 8.1], 1.55, .3,
          i % 2 ? "#a98159" : "#d9b57d", 5);
      }
      for (let i = 0; i < 3; i++) {
        tube(parts, [9.8 + i * .65, 2.3, side * (6.2 + (i - 1) * 1.15)], [11.3 + i * .5, .5, side * (6.5 + (i - 1) * 1.6)], .27, "#2c2d3a", 4);
      }
      for (let i = 0; i < 7; i++) {
        tapered(parts, [-14, 14, side * (i * .6)], [-38 - i * 1.2, 11.5 - i * .7 + Math.sin(phase + i) * .6, side * (4 + i * 2.1)],
          2.5, .55, i % 2 ? "#3a3441" : "#f1e7d0", 5);
      }
      for (let i = 0; i < 5; i++) {
        tapered(parts, [2 - i * 2.2, 20.9 + i * .08, side * (14 + i * 4.5)],
          [-9 - i * 4.1, 19 + i * .5 + lift * .2, side * (17 + i * 5.3) * span], 3, .6,
          i % 2 ? "#e0cfa3" : "#a8826b", 5);
      }
      if (side > 0) {
        oval(parts, [15.6, 18.6, 0], [4.7, 6.2, 8.9], "#f3e6c8", 9, 4);
        tapered(parts, [29.2, 22.2, 0], [31.8, 17.4, 0], 1.2, .25, "#b37b32", 4);
        for (let i = 0; i < 5; i++) {
          tapered(parts, [17 - i * 1.3, 27.8, (i - 2) * 1.1], [12 - i * 2.4, 33.5 + (2 - Math.abs(i - 2)) * 1.8, (i - 2) * 1.9], 1.2, .2, "#f4ebd2", 4);
        }
      }
    }
  }

  function sled(parts, phase) {
    if (activeBiome === "valley") return sandSkiff(parts, phase);
    if (activeBiome === "summit") return hoverCraft(parts, phase);
    const bob = sledBob(phase);
    // A continuous track and sprung front runners support the body.
    prism(parts, [[-36, 2], [-41, 6], [-38, 13], [11, 13], [16, 7], [10, 2]],
      -10, 10, "#26383f");
    for (const side of [-1, 1]) {
      for (let i = -30; i <= 8; i += 9) {
        oval(parts, [i, 8, side * 9.75], [4.05, 4.05, 1.55], "#566e75", 10, 4);
        oval(parts, [i, 8, side * 11.03], [1.65, 1.65, .69], "#c3a974", 8, 3);
      }
      prism(parts, [[13, 1.8], [38, 1.8], [47, 4.2], [44, 7.1], [37, 4.2], [13, 3.4]],
        side * 12.2 - 2.45, side * 12.2 + 2.45, "#8cb9c0");
      tube(parts, [22, 13, side * 7.15], [28, 3.8, side * 12.2], 2.25, "#3e565f");
      const [x, y, z] = fittings.sled.foot;
      box(parts, x - 10, y - 2.05, side * z - 2.25, 25, 2, 4.5, "#5b7881");
      tube(parts, [x - 8, y + .2, side * z], [x + 13, y + .2, side * z], .55, "#a8c2c3");
    }
    prism(parts, [[-42, 13], [-35, 23 + bob], [-13, 25 + bob], [8, 23 + bob],
      [22, 36 + bob], [39, 32 + bob], [46, 23], [38, 13]], -11.65, 11.65, "#196976");
    shell(parts, [11, 22.8 + bob, 0], [41, 27.6 + bob, 0], 7.45, 11.65, "#49b5b0", 8);
    oval(parts, [41, 25 + bob, 0], [4.65, 3.2, 8.6], "#31595e", 10, 4);
    for (const side of [-1, 1]) {
      oval(parts, [44, 26 + bob, side * 4.1], [2.15, 2.05, 2.9], "#ffe6a0", 8, 4);
    }
    prism(parts, [[17, 31 + bob], [20, 46 + bob], [30, 47 + bob], [36, 35 + bob]],
      -8.75, 8.75, "#397988");
    prism(parts, [[20.5, 33 + bob], [22.3, 44.6 + bob], [29.3, 45 + bob], [31, 36 + bob]],
      7.9, 9.15, "#91c8cd");
    const [gripX, gripY, gripZ] = fittings.sled.grip;
    tube(parts, [15, 27 + bob, 0], [gripX, gripY + bob, 0], 1.4, "#6b9298");
    tube(parts, [gripX, gripY + bob, -gripZ], [gripX, gripY + bob, gripZ], 1.25, "#233e49");
    shell(parts, [-26, 25 + bob, 0], [1, 25.2 + bob, 0], 4.7, 8.7, "#2d4149", 8);
    box(parts, -36, 21 + bob, 10.8, 14, 2.55, 1.55, "#f8b751");
    box(parts, -40, 17.7, 0, 4, 3.1, 9.6, "#ca5447");
    // Detail pass: side livery stripes, headlight rims, exhausts, fins, spare lantern and antenna.
    for (const side of [-1, 1]) {
      const z = side * 11.9;
      box(parts, -34, 20 + bob, z - .3, 52, 1.5, .8, "#f3b94f");
      box(parts, -30, 23.2 + bob, z - .3, 40, .8, .8, "#e4f7f2");
      for (let i = 0; i < 4; i++) box(parts, -26 + i * 6, 15.5, z - .35, 3, 3.4, .9, "#16424c");
      oval(parts, [44.8, 26 + bob, side * 4.1], [1.1, 1.2, 3.35], "#ffffff", 8, 4);
      oval(parts, [43.3, 26 + bob, side * 4.1], [3.1, 3, 3.4], "#3d8590", 8, 3);
      tube(parts, [-39, 19 + bob, side * 5.4], [-47, 17.2 + bob, side * 6], 1.7, "#3c4952", 7);
      oval(parts, [-47.5, 17.1 + bob, side * 6], [1.1, 2.1, 2.1], "#101d23", 7, 3);
      tapered(parts, [-36, 24 + bob, side * 8.4], [-48, 38 + bob, side * 10.5], 2.2, .5, "#e0654b", 5);
      oval(parts, [26, 4, side * 12.3], [3.4, 1.2, 1.6], "#e9fdff", 6, 3);
    }
    tube(parts, [-20, 35 + bob, -6], [-22, 52 + bob, -6.8], .3, "#233e49", 4);
    oval(parts, [-22, 52.8 + bob, -6.8], [1.2, 1.2, 1.2], "#ff8a6b", 6, 3);
    tube(parts, [-14, 25 + bob, 7.5], [-14, 32.5 + bob, 7.5], .45, "#d9a24a", 5);
    oval(parts, [-14, 34.6 + bob, 7.5], [2.2, 2.8, 2.2], "#ffd88a", 8, 4);
    box(parts, -14.9, 25 + bob, 6.6, 1.8, .8, 1.8, "#3b2e2f");
    prism(parts, [[40.5, 30 + bob], [47, 29.2 + bob], [47.5, 31.5 + bob], [41, 33 + bob]], -9, 9, "#dff6f5");
  }

  /* ---- Desert mounts (valley · 落日沙海) ---- */

  function fennecFox(parts, phase) {
    const lift = hareLift(phase);
    const wag = Math.sin(phase) * 3.5;
    // Crisp ivory-cream coat + royal turquoise desert saddle to pop against golden sand.
    oval(parts, [-6, 13 + lift, 0], [16.8, 9.6, 8.2], "#fff3dc", 12);
    oval(parts, [-8, 9.5 + lift, 3.6], [11.5, 6.2, 5.2], "#ffffff", 10);
    const pad = sum(fittings.hare.foot, [0, lift - 1, -fittings.hare.foot[2]]);
    oval(parts, pad, [10.8, 1.9, 7.7], "#159ea8", 10, 4);
    box(parts, -12, 19.2 + lift, -8.5, 13, 1.2, 17, "#2ee6dc");
    // Bushy cream tail with deep espresso tip.
    shell(parts, [-20, 14 + lift, 0], [-34, 19 + lift + wag * .6, 0], 5.2, 4.6, "#fae6c5", 8);
    tapered(parts, [-32, 18.5 + lift + wag * .5, 0], [-42, 22 + lift + wag, 0], 4.6, 1.4, "#241918", 7);
    // Head + pointed snout + turquoise collar.
    oval(parts, [11.5, 19 + lift, .2], [10.4, 8.2, 7.1], "#fff6e5", 12);
    tube(parts, [4, 13 + lift, -6.2], [5, 13 + lift, 6.2], 1.1, "#18b5b8", 6);
    tapered(parts, [16, 17.4 + lift, .2], [26, 15.8 + lift, .4], 4.8, 1.9, "#ffffff", 8);
    oval(parts, [26.2, 16.3 + lift, .4], [1.7, 1.4, 1.7], "#241918", 7, 3);
    for (const side of [-1, 1]) {
      const earBase = [9 + side * 2.2, 23.5 + lift, side * 4.4];
      const earTip = [2 + side * 4.5 + Math.sin(phase + side) * 2.2, 45 + lift, side * 11.5];
      tapered(parts, earBase, earTip, 5.6, .8, "#f7e3c1", 6);
      tapered(parts, sum(earBase, [1.2, 2.5, side * .6]), sum(earTip, [.8, -3, -side * .8]), 3.5, .4, "#22b8b8", 5);
      oval(parts, [14.8, 20.6 + lift, side * 6.3], [1.9, 2.1, .9], "#1e1717", 8, 4);
      oval(parts, [15.5, 21.4 + lift, side * 7.0], [.6, .6, .3], "#ffffff", 6, 3);
      const stride = side * Math.sin(phase) * 6;
      oval(parts, [-12 + stride, 3.4 + lift, side * 6.4], [7.2, 2.6, 2.6], "#362724", 8, 4);
      oval(parts, [8 - stride, 3.4 + lift, side * 6.2], [6.8, 2.6, 2.6], "#fff5e0", 8, 4);
    }
  }

  function desertCamel(parts, phase) {
    const stride = Math.sin(phase * 2) * 5;
    // Bright ivory-cream camel with royal turquoise & lapis caravan blanket for strong contrast on sand.
    oval(parts, [-5, 24.5, 0], [26, 14.5, 13.4], "#f2dfc0", 12);
    oval(parts, [-8, 38.5, 0], [14.5, 11.5, 10.6], "#e8cfa6", 12, 6);
    oval(parts, [-9, 43.2, 0], [14.4, 3.8, 10.7], "#146e8c", 10, 5);
    for (const side of [-1, 1]) {
      const bands = ["#16a3a8", "#2454a6", "#f7f2e4", "#16a3a8"];
      for (let i = 0; i < 4; i++) {
        box(parts, -20 + i * 4.5, 34 - Math.abs(i - 1.5) * .6, side * 10.6 - .7, 3.3, 9.5, 1.4, bands[i]);
        tube(parts, [-18.3 + i * 4.5, 33.8, side * 11.4], [-18.3 + i * 4.5, 26.2, side * 11.7], .38, "#3be8de", 4);
      }
      box(parts, -24, 21, side * 11.8 - 1.8, 12, 9.5, 3.6, "#1f355e");
      box(parts, -23, 28, side * 11.8 - 2, 10, 1.8, 4, "#3be8de");
    }
    shell(parts, [-28, 25, 0], [-36 + stride * .4, 11, 0], 1.5, 1.5, "#dfc49a");
    oval(parts, [-36 + stride * .4, 10, 0], [2.6, 4.2, 2.2], "#2b1d1a", 7, 3);
    for (const side of [-1, 1]) {
      for (const x of [-20, 12]) {
        const front = x > 0;
        const cycle = ((phase / TAU + ((front === side > 0) ? 0 : .5) + (front ? 0 : .04)) % 1 + 1) % 1;
        const stance = .56;
        let dx;
        let up = 0;
        if (cycle < stance) dx = 7 * (1 - 2 * cycle / stance);
        else {
          const s = (cycle - stance) / (1 - stance);
          dx = 7 * (-1 + 2 * s * s * (3 - 2 * s));
          up = Math.sin(Math.PI * s) * 7.5;
        }
        const hoof = [x + dx, 3.2 + up, side * 10.8];
        const hip = [x, 23.5, side * 9.8];
        const leg = fitLimb(hip, hoof, [x + (front ? 8 : -8), 12 + up * .5, side * 10.4], 12.6, 11.6);
        shell(parts, hip, leg.joint, 4.1, 3.8, "#ebd6b2", 8);
        shell(parts, leg.joint, leg.end, 3.1, 3.0, "#dec499", 8);
        oval(parts, leg.joint, [3.2, 3.0, 3.2], "#f7ebd4", 7, 3);
        oval(parts, sum(leg.end, [1.5, -.3, .4]), [5.2, 2.4, 4.4], "#2a2024", 8, 4);
      }
    }
    shell(parts, [12, 27, 0], [24, 34, 0], 7.4, 6.6, "#f2dfc0", 10);
    shell(parts, [22, 33, 0], [27, 45, 0], 5.6, 5.2, "#f7e8cc", 10);
    oval(parts, [31.5, 45.5, 0], [8.8, 5.6, 5.8], "#fff3de", 10, 5);
    oval(parts, [38.5, 44.5, 0], [5.4, 4.1, 4.8], "#ffffff", 9, 4);
    for (const side of [-1, 1]) {
      oval(parts, [33, 47.4, side * 5.2], [1.5, 1.5, .8], "#1c181a", 7, 3);
      oval(parts, [25.5, 49.5, side * 5.2], [2.4, 3.1, 1.4], "#e6cca3", 7, 3);
      const [fx, fy, fz] = fittings.yak.foot;
      const [gx, gy, gz] = fittings.yak.grip;
      tube(parts, [34, 43.2, side * 4.5], [gx, gy, side * gz], .7, "#18a8ad");
      tube(parts, [-10.5, 41.3, side * 12.7], [fx, fy, side * fz], 1.0, "#1f355e");
      box(parts, fx - 3.5, fy - 1.35, side * fz - 1.55, 8.5, 1.75, 3.1, "#3be8de");
    }
    tube(parts, [21, 35, 6.2], [21, 25, 6.4], .7, "#18a8ad");
    oval(parts, [21, 24, 6.4], [2.6, 3.2, 2.4], "#3be8de", 8, 4);
  }

  function solarFalcon(parts, phase, effort) {
    const beat = Math.sin(phase);
    const lift = beat * (4 + effort * 22);
    const span = 1 - Math.abs(beat) * effort * .18;
    // Crisp white & royal sapphire-turquoise oasis falcon — pops cleanly against the warm sunset sky.
    oval(parts, [-2, 15.1, 0], [21.5, 8.6, 8.0], "#1d4e8f", 12, 6);
    oval(parts, [4.2, 17.2, 0], [16.8, 7.8, 7.8], "#2b78b8", 12, 5);
    oval(parts, [13.5, 18.4, 0], [6.2, 6.4, 8.2], "#ffffff", 10, 4);
    for (const side of [-1, 1]) {
      const root = [0, 18.3, side * 5.9];
      const elbow = [-1.5, 20.4 + lift * .47, side * 29 * span];
      const wrist = [-8, 21.7 + lift, side * 49 * span];
      shell(parts, root, elbow, 13.5, 3.6, "#1f61a3", 8);
      shell(parts, elbow, wrist, 10.8, 2.7, "#20a8b5", 8);
      for (let i = 0; i < 6; i++) {
        const base = sum(wrist, [4.2 - i * 2.6, -i * lift * .033, side * (2.1 - i * 2.15)]);
        const tip = sum(wrist, [-3 - i * 4.4, 1 - i * .35, side * (16 - i * 2.9) * span]);
        tapered(parts, base, tip, 2.9, .48, i % 2 ? "#e8ffff" : "#2be3d8", 6);
      }
      for (let i = 0; i < 4; i++) {
        const base = sum(elbow, [-2 - i * .5, -.8 + i * lift * .05, side * (i * 4.2 - 10)]);
        tapered(parts, base, sum(base, [-17 - i * 1.2, -2, side * 2.8]), 3.1, .52, i % 2 ? "#2174b8" : "#c7f7ff", 6);
      }
      for (let i = 0; i < 4; i++) {
        tapered(parts, [-14, 13.8, side * (i * .9)], [-42 - i * 2.4, 11.5 + Math.sin(phase + i) * 1.5, side * (3.5 + i * 2.5)],
          2.6, .5, i % 2 ? "#3be8de" : "#1c4a8a", 5);
      }
      tube(parts, [6, 9.7, side * 4.9], [7, 3.4, side * 6.1], 1.4, "#24548a");
      const [x, y, z] = fittings.eagle.claw;
      tube(parts, [7, 3.6, side * 6.1], [x, y, side * z], 1.15, "#f7c854");
      tapered(parts, [9.6, 2.2, side * 6.2], [10.8, .7, side * 6.8], .8, .25, "#1b2436");
    }
    shell(parts, [7.1, 18, 0], [18.1, 22.5, 0], 7.6, 7.2, "#eef8ff");
    oval(parts, [18.5, 22.6, .15], [9.4, 7.4, 6.4], "#ffffff", 12, 6);
    for (let i = 0; i < 4; i++) {
      tapered(parts, [16 - i * 1.6, 28, 0], [6 - i * 3.2, 36 - i * 1.5 + Math.sin(phase + i) * 1.2, (i - 1.5) * 1.4],
        1.6, .3, i % 2 ? "#3be8de" : "#2566b8", 5);
    }
    prism(parts, [[23.9, 24.6], [30.4, 23.1], [34.2, 20.1], [31.2, 16.3], [29.2, 20.1], [24.4, 20.6]],
      -2.2, 3.3, "#ffcf54");
    for (const side of [-1, 1]) {
      oval(parts, [22.2, 24.1, side * 5.6], [2.4, 1.8, 1.3], "#1b2436", 8, 4);
      oval(parts, [22.8, 24.3, side * 6.5], [1.4, 1.3, .6], "#5ef7f0", 8, 4);
    }
  }

  function sandSkiff(parts, phase) {
    const bob = sledBob(phase);
    // Dark obsidian-navy & ivory skiff with vivid turquoise-cobalt sail — crisp contrast on golden sand.
    for (const side of [-1, 1]) {
      prism(parts, [[-38, 1.8], [36, 1.8], [48, 5.5], [45, 8.6], [35, 4.4], [-38, 4.4]],
        side * 12.2 - 2.4, side * 12.2 + 2.4, "#243b5e");
      tube(parts, [-22, 14, side * 8], [-22, 4, side * 12.2], 2.0, "#1c283d");
      tube(parts, [18, 14, side * 8], [24, 4, side * 12.2], 2.0, "#1c283d");
      const [x, y, z] = fittings.sled.foot;
      box(parts, x - 10, y - 2.05, side * z - 2.25, 25, 2, 4.5, "#1b2a42");
      tube(parts, [x - 8, y + .2, side * z], [x + 13, y + .2, side * z], .55, "#3be8de");
    }
    prism(parts, [[-41, 13], [-36, 24 + bob], [-12, 25 + bob], [10, 24 + bob],
      [25, 34 + bob], [42, 29 + bob], [48, 20], [38, 12]], -11.5, 11.5, "#233659");
    shell(parts, [10, 23 + bob, 0], [42, 26.5 + bob, 0], 7.0, 11.4, "#f7f1e3", 8);
    for (const side of [-1, 1]) {
      box(parts, -34, 20 + bob, side * 11.6 - .4, 58, 1.8, .9, "#2ee6dc");
      oval(parts, [44.2, 25 + bob, side * 4.2], [2.4, 2.4, 2.8], "#9efcff", 8, 4);
    }
    const [gripX, gripY, gripZ] = fittings.sled.grip;
    tube(parts, [15, 26 + bob, 0], [gripX, gripY + bob, 0], 1.4, "#3be8de");
    tube(parts, [gripX, gripY + bob, -gripZ], [gripX, gripY + bob, gripZ], 1.25, "#1c283d");
    shell(parts, [-26, 25 + bob, 0], [1, 25.2 + bob, 0], 4.6, 8.6, "#1b2840", 8);
    const billow = Math.sin(phase * 2) * 2.5;
    tube(parts, [-32, 23 + bob, 0], [-36, 62 + bob, 0], 1.35, "#f5ede0");
    prism(parts, [[-36, 60 + bob], [-58 + billow, 46 + bob], [-54 + billow, 29 + bob], [-33, 27 + bob]],
      -1.2, 1.2, "#15a8b0");
    prism(parts, [[-36, 48 + bob], [-56 + billow, 41 + bob], [-55 + billow, 36 + bob], [-34, 42 + bob]],
      -1.5, 1.5, "#ffffff");
    oval(parts, [-36, 63 + bob, 0], [2.2, 2.2, 2.2], "#3be8de", 7, 4);
  }

  /* ---- Alien mounts (summit · 星海萤境) ---- */

  function glowHopper(parts, phase) {
    const lift = hareLift(phase);
    const pulse = Math.sin(phase) * 2.5;
    // Bright pearl-white & luminous mint-aqua alien hopper — glows cleanly against deep indigo terrain.
    oval(parts, [-7, 12.5 + lift, 0], [16.5, 10.2, 8.4], "#e8ffff", 12);
    oval(parts, [-9, 9 + lift, 4.2], [11.2, 6.4, 5.2], "#5effd8", 10);
    const pad = sum(fittings.hare.foot, [0, lift - 1, -fittings.hare.foot[2]]);
    oval(parts, pad, [10.8, 1.75, 7.5], "#27b89c", 10, 4);
    box(parts, -12, 19 + lift, -8.4, 13, 1.0, 16.8, "#a8ff78");
    for (let i = 0; i < 4; i++) {
      tapered(parts, [-14 - i * 2.5, 17 + lift - i * .8, 0], [-20 - i * 3.5, 25 + lift + pulse * .4, 0],
        1.6, .25, i % 2 ? "#5effd8" : "#b8ff78", 5);
    }
    oval(parts, [11, 19 + lift, .2], [10.6, 8.6, 7.2], "#ffffff", 12);
    for (const side of [-1, 1]) {
      const base = [10, 24.5 + lift, side * 3.8];
      const tip = [5 + Math.sin(phase + side) * 3, 44 + lift, side * 7.8];
      tube(parts, base, tip, .95, "#5effd8", 6);
      oval(parts, tip, [2.8, 2.8, 2.8], side > 0 ? "#b8ff78" : "#78fff6", 8, 4);
      oval(parts, [15.5, 20.8 + lift, side * 6.2], [2.4, 2.2, 1.0], "#1b2847", 8, 4);
      oval(parts, [-3.5 + side * Math.sin(phase) * 5.8, 3.2 + lift, side * 6.6], [8.5, 2.7, 2.8], "#9cf7ec", 8, 4);
    }
    oval(parts, [21.5, 16.6 + lift, .5], [3.6, 2.8, 3.4], "#b8ffec", 8, 4);
  }

  function crystalBeast(parts, phase) {
    const stride = Math.sin(phase * 2) * 5;
    // Luminous silver-pearl & frost-mint armored beast — unmistakable against deep midnight-indigo map.
    oval(parts, [-5, 25, 0], [27.2, 17.2, 14.0], "#cbeeff", 12);
    oval(parts, [2.3, 29, 1.0], [22.4, 15.6, 13.8], "#eefbff", 12);
    for (let i = 0; i < 5; i++) {
      const cx = -22 + i * 9.5;
      tapered(parts, [cx, 38, 0], [cx - 3.5, 51 + (i % 2) * 4, 0], 3.8, .6, i % 2 ? "#52ffcb" : "#a8ff78", 5);
    }
    oval(parts, [-9, 43.2, 0], [14.3, 3.9, 10.55], "#1e8f8a", 10, 5);
    shell(parts, [-29, 27, 0], [-40 + stride * .5, 15, 0], 2.2, 2.2, "#9edef5");
    oval(parts, [-41 + stride * .5, 14, 0], [3.5, 3.5, 3.5], "#5effd8", 8, 4);
    for (const side of [-1, 1]) {
      for (const x of [-21, 12]) {
        const front = x > 0;
        const cycle = ((phase / TAU + ((front === side > 0) ? 0 : .5) + (front ? 0 : .04)) % 1 + 1) % 1;
        const stance = .56;
        let dx;
        let up = 0;
        if (cycle < stance) dx = 7 * (1 - 2 * cycle / stance);
        else {
          const s = (cycle - stance) / (1 - stance);
          dx = 7 * (-1 + 2 * s * s * (3 - 2 * s));
          up = Math.sin(Math.PI * s) * 7.5;
        }
        const hoof = [x + dx, 3.45 + up, side * 11.1];
        const hip = [x, 24, side * 10.1];
        const leg = fitLimb(hip, hoof, [x + (front ? 9 : -9), 12 + up * .5, side * 10.8], 12.5, 11.5);
        shell(parts, hip, leg.joint, 5.2, 4.6, "#b8e6fa", 8);
        shell(parts, leg.joint, leg.end, 3.8, 3.6, "#88cde8", 8);
        oval(parts, leg.joint, [3.5, 3.4, 3.5], "#5effd8", 7, 3);
        oval(parts, sum(leg.end, [1.6, -.35, .5]), [4.9, 2.8, 4.25], "#b8ff78", 8, 4);
      }
      for (let i = 0; i < 4; i++) {
        box(parts, -18 + i * 7.5, 22, side * 13.8 - .6, 2.4, 9.5, 1.2, i % 2 ? "#42e8c8" : "#9eff78");
      }
    }
    oval(parts, [17.5, 30.5, 0], [13.0, 13.8, 10.0], "#e6faff", 12);
    oval(parts, [26, 26.5, 0], [8.2, 6.2, 7.8], "#ffffff", 10, 4);
    for (const side of [-1, 1]) {
      const horn = [17.5, 37.5, side * 8.4];
      const bend = [21.5, 43, side * 15.6];
      tapered(parts, horn, bend, 3.4, 2.0, "#5effd8", 6);
      tapered(parts, bend, [21, 53.5, side * 16.0], 2.0, .4, "#c8ff78", 6);
      oval(parts, [22.8, 33.4, side * 8.8], [2.2, 1.8, .9], "#1a2442", 7, 3);
      const [fx, fy, fz] = fittings.yak.foot;
      const [gx, gy, gz] = fittings.yak.grip;
      tube(parts, [26.5, 27.1, side * 8.17], [gx, gy, side * gz], .72, "#24b8a6");
      tube(parts, [-10.5, 41.3, side * 12.7], [fx, fy, side * fz], 1.05, "#1e8f8a");
      box(parts, fx - 3.5, fy - 1.35, side * fz - 1.55, 8.5, 1.75, 3.1, "#b8ff78");
    }
  }

  function starManta(parts, phase, effort) {
    const beat = Math.sin(phase);
    const lift = beat * (5 + effort * 22);
    const span = 1 - Math.abs(beat) * effort * .16;
    // Bright pearl-white & aquamarine sky-manta with electric-mint wing ribbons.
    oval(parts, [1, 16, 0], [23, 6.8, 12.5], "#d8faff", 12, 6);
    oval(parts, [5, 18.2, 0], [16, 4.6, 9.2], "#ffffff", 12, 5);
    tapered(parts, [-18, 15.5, 0], [-48, 12 + beat * 4, 0], 2.4, .35, "#5effd8", 6);
    oval(parts, [-48, 12 + beat * 4, 0], [2.4, 2.4, 2.4], "#b8ff78", 7, 3);
    for (const side of [-1, 1]) {
      const root = [2, 17.5, side * 8];
      const mid = [-1, 19.5 + lift * .5, side * 31 * span];
      const tip = [-10, 21.5 + lift, side * 56 * span];
      shell(parts, root, mid, 15.5, 2.8, "#9ef2ff", 8);
      shell(parts, mid, tip, 11.5, 2.1, "#5effd8", 8);
      tube(parts, [-10, 16.5, side * 10], [-14, 18.5 + lift * .5, side * 31 * span], 1.6, "#b8ff78", 6);
      tube(parts, [-14, 18.5 + lift * .5, side * 31 * span], [-16, 20.5 + lift, side * 54 * span], 1.2, "#ffffff", 6);
      tapered(parts, [20, 16.5, side * 6.2], [31, 17.5, side * 7.8], 2.4, .6, "#5effd8", 5);
      oval(parts, [19, 19.5, side * 6.8], [2.2, 1.5, 1.0], "#1a2442", 7, 3);
      const [x, y, z] = fittings.eagle.claw;
      tube(parts, [7, 11, side * 5.4], [x, y, side * z], 1.25, "#5effd8", 6);
      oval(parts, [x, y, side * z], [2.1, 2.1, 2.1], "#b8ff78", 7, 3);
    }
  }

  function hoverCraft(parts, phase) {
    const bob = sledBob(phase) * 2.2;
    // Sleek pearl-white & titanium star-skiff with luminous mint thrusters — pops sharply against dark sky.
    prism(parts, [[-40, 13 + bob], [-33, 24 + bob], [-12, 26 + bob], [10, 25 + bob],
      [25, 36 + bob], [44, 30 + bob], [50, 21 + bob], [38, 12 + bob]], -12, 12, "#dbeeff");
    shell(parts, [8, 24 + bob, 0], [45, 26 + bob, 0], 7.4, 11.8, "#ffffff", 8);
    for (const side of [-1, 1]) {
      oval(parts, [-22, 8 + bob, side * 9.5], [11, 3.2, 4.2], "#426596", 10, 4);
      oval(parts, [-22, 6 + bob, side * 9.5], [9.5, 1.6, 3.4], "#5effd8", 8, 3);
      oval(parts, [24, 8 + bob, side * 11], [10, 3.0, 4.0], "#426596", 10, 4);
      oval(parts, [24, 6 + bob, side * 11], [8.5, 1.5, 3.2], "#5effd8", 8, 3);
      box(parts, -34, 20 + bob, side * 12.1 - .4, 64, 1.5, .8, "#2ce6c4");
      box(parts, -28, 23 + bob, side * 12.1 - .4, 46, .9, .8, "#b8ff78");
      tube(parts, [-38, 19 + bob, side * 6], [-48, 18 + bob, side * 6.4], 2.2, "#597eb3", 8);
      oval(parts, [-48.5, 18 + bob, side * 6.4], [1.2, 2.4, 2.4], "#5effd8", 8, 3);
      const [x, y, z] = fittings.sled.foot;
      box(parts, x - 10, y - 2.05, side * z - 2.25, 25, 2, 4.5, "#6b8ec2");
      tube(parts, [x - 8, y + .2, side * z], [x + 13, y + .2, side * z], .55, "#5effd8");
    }
    prism(parts, [[17, 31 + bob], [22, 46 + bob], [33, 45 + bob], [40, 33 + bob]], -8.6, 8.6, "#32d9cc");
    prism(parts, [[20, 33 + bob], [24, 44 + bob], [31, 43.5 + bob], [35, 35 + bob]], 8.0, 9.2, "#d8ffff");
    const [gripX, gripY, gripZ] = fittings.sled.grip;
    tube(parts, [15, 27 + bob, 0], [gripX, gripY + bob, 0], 1.4, "#597eb3");
    tube(parts, [gripX, gripY + bob, -gripZ], [gripX, gripY + bob, gripZ], 1.25, "#5effd8");
    shell(parts, [-26, 25 + bob, 0], [1, 25.2 + bob, 0], 4.6, 8.6, "#2c4673", 8);
    prism(parts, [[-34, 24 + bob], [-46, 41 + bob], [-40, 41 + bob], [-24, 25 + bob]], -1.2, 1.2, "#5effd8");
  }

  function rock(parts) {
    if (activeBiome === "valley") return desertRock(parts);
    if (activeBiome === "summit") return alienCrystalRock(parts);
    const lower = [[-27, 0, -10], [-11, -1, -18], [16, 1, -14], [24, 3, 1], [13, 0, 19], [-17, -1, 15]];
    const middle = [[-23, 15, -11], [-9, 30, -14], [12, 34, -8], [22, 22, 5], [7, 17, 17], [-18, 14, 16]];
    const upper = [[-18, 21, -10], [-8, 32, -13], [11, 35, -7], [20, 23, 6], [6, 20, 16], [-17, 16, 15]];
    const peak = [1, 36, -1];
    const earth = ["#597282", "#4c6476", "#354f63", "#496775", "#647f89", "#6a838c"];
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      object(parts, lower.concat(middle), [[i, j, middle.length + j, middle.length + i]], earth[i]);
    }
    const crown = upper.concat(middle, [peak]);
    for (let i = 0; i < upper.length; i++) {
      const j = (i + 1) % upper.length;
      object(parts, crown, [[i, j, 12]], i % 2 ? "#effbff" : "#dceef4");
      object(parts, crown, [[i, j, upper.length + j, upper.length + i]], "#bdd4e0");
    }
    tube(parts, [-7, 8, 15.7], [4.5, 13.8, 17.0], .63, "#83a1ab");
    tube(parts, [-9, 8, 15.3], [-16.5, 5.3, 15.2], .51, "#3f5565");
  }

  function log(parts, phase) {
    if (activeBiome === "valley") return desertPillar(parts, phase);
    if (activeBiome === "summit") return alienCore(parts, phase);
    const a = [-27, 9.6, -3.5];
    const b = [21.6, 13.45, 3.3];
    loft(parts, [a, b], [[0, 7.5, 7.85], [.52, 9.15, 8.1], [1, 7.95, 8.25]], "#8c5d4b", 10);
    tube(parts, b, [22.5, 13.55, 3.4], 7.55, "#e2ad75", 12);
    tube(parts, [22.4, 13.6, 3.4], [22.7, 13.65, 3.5], 5.85, "#aa7558", 12);
    tube(parts, [22.7, 13.65, 3.5], [23, 13.69, 3.6], 4.7, "#e4b783", 12);
    tube(parts, [23, 13.69, 3.6], [23.25, 13.74, 3.7], 2.5, "#a77050", 10);
    tube(parts, [-23, 11.7, 3.1], [15, 15.3, 11.1], .9, "#563b40");
    tube(parts, [-21, 8.8, 3.6], [15, 11.5, 11.3], .5, "#ba886a");
    shell(parts, [-24, 17.5, -4.5], [17, 22.2, 1.9], 2.25, 6.1, "#dfeef4");
    tapered(parts, [-10, 15, 1.85], [-14, 24.5, 7.45], 3.5, 2, "#9d6c4d");
    tube(parts, [-14, 24, 7.15], [-14.1, 24.7, 7.6], 1.75, "#ddb88d");
    if (!phase) return;
    const sin = Math.sin(phase);
    const cos = Math.cos(phase);
    const roll = ([x, y, z]) => [x, 12 + (y - 12) * cos - z * sin, (y - 12) * sin + z * cos];
    let bottom = Infinity;
    for (const part of parts) {
      part.vertices = part.vertices.map(roll);
      part.center = roll(part.center);
      for (const vertex of part.vertices) bottom = Math.min(bottom, vertex[1]);
    }
    if (bottom < 0) {
      for (const part of parts) {
        for (const vertex of part.vertices) vertex[1] -= bottom;
        part.center[1] -= bottom;
      }
    }
  }

  function gate(parts) {
    if (activeBiome === "valley") return desertGate(parts);
    if (activeBiome === "summit") return alienGate(parts);
    for (const x of [-24, 24]) {
      box(parts, x - 2.95, -2, -2.8, 5.9, 49.5, 5.6, "#795346");
      box(parts, x - 3.4, 45.85, -3.45, 6.8, 2.1, 6.9, "#e3f3f7");
    }
    for (const y of [13, 32]) {
      box(parts, -26.3, y, 1.85, 52.6, 7.25, 3.6, "#b07a53");
      tube(parts, [-22, y + 1.8, 5.5], [21.8, y + 2.85, 5.53], .45, "#dcaa7c");
      for (const x of [-23.4, 23.4]) oval(parts, [x, y + 3.1, 5.55], [.85, .95, .45], "#554e4f", 6, 3);
    }
    box(parts, -26.8, 39.2, 1.65, 53.6, 2.55, 4.3, "#eef8fb");
    prism(parts, [[-8, 14], [-3, 14], [11, 32], [6, 32]], 5.4, 7.15, "#ceaa79");
  }

  function ramp(parts) {
    if (activeBiome === "valley") return desertRamp(parts);
    if (activeBiome === "summit") return alienRamp(parts);
    prism(parts, [[-61, -2], [-56, 2.2], [-24, 14.4], [7, 33.5], [16, 27.5], [18, -2]],
      -17, 17, "#6592ab");
    prism(parts, [[-61, 0], [-57, 3.85], [-24, 17.65], [7, 36.65], [16, 30.2], [7, 32.55], [-24, 13.9]],
      -18.5, 18.5, "#e2f3f8");
    for (const side of [-1, 1]) {
      const z = side * 16.65;
      for (const [x, y] of [[-44, 7.3], [-20, 17.5], [3.3, 31.1]]) {
        box(parts, x, -1, z - .9, 2.95, y, 1.8, "#487287");
      }
    }
    tube(parts, [7, 36, -13], [7, 59.75, -13], 1.15, "#335564");
    prism(parts, [[7.5, 51], [7.5, 59.1], [26.2, 57.75], [23.1, 53.85]],
      -13.4, -12.6, "#ed9254");
  }
  function station(parts) {
    if (activeBiome === "valley") return desertStation(parts);
    if (activeBiome === "summit") return alienStation(parts);
    box(parts, -71, 0, -29, 97, 56, 58, "#7c6d61");
    box(parts, -74, 0, -31, 102, 8.5, 62, "#4c5358");
    prism(parts, [[-76, 54], [-24, 93], [30, 54]], -31.5, 31.5, "#62584e");
    prism(parts, [[-84, 53], [-25, 98], [35, 53], [30, 49.5], [-25, 89], [-79, 50]],
      -37, 37, "#31586a");
    prism(parts, [[-86, 54.6], [-24.5, 102], [37.5, 54.8], [31.6, 51], [-25, 94], [-80, 51]],
      -38.3, 38.3, "#effaff");
    for (let y = 10; y <= 51; y += 5.8) {
      box(parts, -71.1, y, 28.95, 97.3, 1.2, .62, "#584d47");
      box(parts, 25.9, y, -28.9, .58, 1.2, 58, "#60524a");
    }
    for (const x of [-70, 22]) box(parts, x, 7.5, 28.8, 4.8, 46.8, 1.35, "#61584e");
    box(parts, -17, -.5, 28.9, 34, 43, 1.45, "#244454");
    box(parts, -15.3, 2.35, 30.25, 29.8, 37.7, 1.75, "#234251");
    box(parts, -13.2, 7, 32.06, 25, 28.5, .7, "#2b4d58");
    box(parts, 6.9, 18.15, 32.85, 3.55, 1.85, 1.55, "#d6ac69");
    box(parts, -62, 22, 30.5, 32.8, 27.7, 1.7, "#2b4a58");
    box(parts, -59.9, 24.1, 32.1, 28.4, 23.6, .75, "#ebba6d");
    box(parts, -46.8, 24.1, 32.9, 1.65, 23.6, .9, "#806357");
    box(parts, -59.9, 34.75, 33, 28.4, 1.34, .9, "#806357");
    box(parts, -65, 18.7, 29.2, 38.3, 3.35, 5.8, "#99c6cc");
    box(parts, -57, 74, -16, 11.5, 23, 12.5, "#6e666c");
    box(parts, -58.25, 95, -17.2, 14, 3.25, 15, "#cfebf1");
    tube(parts, [-25.7, 100, .1], [-25.7, 121, .1], 1.2, "#415e6b");
    prism(parts, [[-25, 113], [-25, 120.9], [-2.6, 118.25], [-7.5, 114.75]],
      -.25, .43, "#e89460");
  }

  /* ---- Desert obstacles & station (valley · 落日沙海) ---- */

  function rollParts(parts, phase) {
    if (!phase) return;
    const sin = Math.sin(phase);
    const cos = Math.cos(phase);
    const roll = ([x, y, z]) => [x, 12 + (y - 12) * cos - z * sin, (y - 12) * sin + z * cos];
    let bottom = Infinity;
    for (const part of parts) {
      part.vertices = part.vertices.map(roll);
      part.center = roll(part.center);
      for (const vertex of part.vertices) bottom = Math.min(bottom, vertex[1]);
    }
    if (bottom < 0) {
      for (const part of parts) {
        for (const vertex of part.vertices) vertex[1] -= bottom;
        part.center[1] -= bottom;
      }
    }
  }

  function desertRock(parts) {
    // Layered wind-carved red sandstone mesa boulder + small desert cactus.
    prism(parts, [[-26, 0], [24, 0], [20, 14], [-22, 14]], -15, 15, "#a64c2e");
    prism(parts, [[-21, 13], [19, 13], [15, 25], [-17, 25]], -13, 13, "#c96638");
    prism(parts, [[-16, 24], [14, 24], [11, 34], [-13, 34]], -10, 10, "#e69a52");
    box(parts, -14, 33, -9.5, 26, 2.5, 19, "#f5ca7a");
    // Small prickly saguaro cactus growing beside the sandstone.
    tube(parts, [21, 0, 12], [21, 22, 12], 2.8, "#3e7342", 8);
    tube(parts, [21, 10, 12], [27, 10, 12], 2.0, "#3e7342", 6);
    tube(parts, [27, 10, 12], [27, 17, 12], 2.0, "#4b874d", 6);
  }

  function desertPillar(parts, phase) {
    // Fluted sandstone temple column drum with gilded hieroglyph rings.
    const a = [-26, 10, -3];
    const b = [22, 13.5, 3];
    loft(parts, [a, b], [[0, 8.6, 8.6], [.5, 8.9, 8.9], [1, 8.6, 8.6]], "#d49455", 12);
    loft(parts, [[-18, 10.6, -2], [-13, 11.0, -1.4]], [[0, 9.2, 9.2], [1, 9.2, 9.2]], "#f2c35a", 12);
    loft(parts, [[11, 12.7, 1.6], [16, 13.1, 2.2]], [[0, 9.2, 9.2], [1, 9.2, 9.2]], "#f2c35a", 12);
    tube(parts, b, [23, 13.6, 3.1], 7.4, "#edd098", 12);
    tube(parts, [22.8, 13.6, 3.1], [23.3, 13.65, 3.2], 3.2, "#9e5c32", 10);
    rollParts(parts, phase);
  }

  function desertGate(parts) {
    // Ancient sandstone ruin archway with sun-disk lintel & crimson banner.
    for (const x of [-24, 24]) {
      box(parts, x - 4.2, -2, -4.2, 8.4, 46, 8.4, "#c97b42");
      box(parts, x - 5.4, 42, -5.2, 10.8, 4.2, 10.4, "#e6a75a");
      box(parts, x - 4.8, 16, -4.6, 9.6, 2.4, 9.2, "#f2c86b");
    }
    box(parts, -30, 44, -4.5, 60, 8, 9, "#d98d4a");
    oval(parts, [0, 48, 4.8], [6.5, 6.5, 2.2], "#ffd56b", 10, 4);
    // Crimson desert cloth draped across the arch.
    prism(parts, [[-21, 44], [21, 44], [19, 32], [6, 37], [-7, 31], [-20, 36]], 3.6, 5.2, "#b83128");
  }

  function desertRamp(parts) {
    prism(parts, [[-61, -2], [-56, 2.2], [-24, 14.4], [7, 33.5], [16, 27.5], [18, -2]],
      -17, 17, "#b55d34");
    prism(parts, [[-61, 0], [-57, 3.85], [-24, 17.65], [7, 36.65], [16, 30.2], [7, 32.55], [-24, 13.9]],
      -18.5, 18.5, "#f5ca7a");
    for (const side of [-1, 1]) {
      const z = side * 16.65;
      for (const [x, y] of [[-44, 7.3], [-20, 17.5], [3.3, 31.1]]) {
        box(parts, x, -1, z - .9, 3.2, y, 1.8, "#8c4324");
      }
    }
    tube(parts, [7, 36, -13], [7, 60, -13], 1.15, "#6e3b22");
    prism(parts, [[7.5, 51], [7.5, 59.5], [27, 56.5], [23, 52.5]], -13.4, -12.6, "#c93528");
    oval(parts, [7, 61, -13], [2.2, 2.2, 2.2], "#ffd86e", 7, 3);
  }

  function desertStation(parts) {
    // Sandstone oasis caravan outpost with dome, striped awning & glowing doorway.
    box(parts, -71, 0, -29, 97, 54, 58, "#d49556");
    box(parts, -74, 0, -31, 102, 8.5, 62, "#9e5732");
    box(parts, -74, 52, -31, 102, 5.5, 62, "#e8b36b");
    // Rounded desert dome + brass finial.
    oval(parts, [-24, 62, 0], [34, 28, 28], "#e3a762", 14, 7);
    tube(parts, [-24, 88, 0], [-24, 108, 0], 1.5, "#f2c35a");
    oval(parts, [-24, 109, 0], [3.6, 3.6, 3.6], "#ffe07d", 8, 4);
    // Striped crimson & cream market awning over the front.
    for (let i = 0; i < 6; i++) {
      box(parts, -66 + i * 14.5, 42, 28, 14.5, 4, 16, i % 2 ? "#f7e3bd" : "#c43429");
    }
    // Warm glowing doorway & lantern windows.
    box(parts, -17, 0, 28.8, 32, 39, 1.8, "#6e371f");
    box(parts, -13, 3, 30.6, 24, 32, 1.0, "#ffcf73");
    box(parts, -58, 20, 29.2, 26, 18, 1.4, "#6e371f");
    box(parts, -55, 22, 30.6, 20, 14, .9, "#ffd980");
  }

  /* ---- Alien obstacles & station (summit · 星海萤境) ---- */

  function alienCrystalRock(parts) {
    // High-contrast coral-amber crystal cluster on dark basalt so hazards pop against the cool blue background.
    prism(parts, [[-25, 0], [23, 0], [18, 12], [-20, 12]], -15, 15, "#231e3d");
    tapered(parts, [0, 8, 0], [3, 40, -2], 9.8, 1.4, "#ff785a", 6);
    tapered(parts, [-13, 6, 4], [-21, 30, 7], 7.4, 1.1, "#ffbe55", 6);
    tapered(parts, [13, 6, 3], [21, 27, 6], 7.0, 1.1, "#ff5c8a", 6);
    tapered(parts, [-4, 8, -9], [-8, 31, -14], 6.4, 1.0, "#ffe08a", 6);
  }

  function alienCore(parts, phase) {
    // Rolling hazard energy core with bright amber-coral warning rings.
    const a = [-26, 10, -3];
    const b = [22, 13.5, 3];
    loft(parts, [a, b], [[0, 7.8, 7.8], [.5, 9.6, 9.6], [1, 7.8, 7.8]], "#362552", 10);
    loft(parts, [[-14, 10.9, -1.6], [-8, 11.3, -.8]], [[0, 10.4, 10.4], [1, 10.4, 10.4]], "#ff8552", 10);
    loft(parts, [[6, 12.3, .9], [12, 12.8, 1.7]], [[0, 10.4, 10.4], [1, 10.4, 10.4]], "#ffd466", 10);
    tube(parts, b, [23, 13.6, 3.1], 6.8, "#ff9e5e", 12);
    rollParts(parts, phase);
  }

  function alienGate(parts) {
    // Twin dark pylons with unmistakable warm coral-gold warning laser beams.
    for (const x of [-24, 24]) {
      box(parts, x - 3.8, -2, -3.8, 7.6, 48, 7.6, "#26234a");
      oval(parts, [x, 47.5, 0], [5.0, 5.0, 5.0], "#ffbe55", 8, 4);
      box(parts, x - 4.4, 14, -4.4, 8.8, 3.2, 8.8, "#ff6854");
      box(parts, x - 4.4, 32, -4.4, 8.8, 3.2, 8.8, "#ffbe55");
    }
    tube(parts, [-21, 15.5, 0], [21, 15.5, 0], 2.2, "#ff6854", 8);
    tube(parts, [-21, 33.5, 0], [21, 33.5, 0], 2.4, "#ffbe55", 8);
    tube(parts, [-21, 43, 0], [21, 43, 0], 1.4, "#fff2b2", 6);
  }

  function alienRamp(parts) {
    prism(parts, [[-61, -2], [-56, 2.2], [-24, 14.4], [7, 33.5], [16, 27.5], [18, -2]],
      -17, 17, "#1a2559");
    prism(parts, [[-61, 0], [-57, 3.85], [-24, 17.65], [7, 36.65], [16, 30.2], [7, 32.55], [-24, 13.9]],
      -18.5, 18.5, "#68f2f0");
    for (const side of [-1, 1]) {
      const z = side * 16.65;
      for (const [x, y] of [[-44, 7.3], [-20, 17.5], [3.3, 31.1]]) {
        box(parts, x, -1, z - .9, 3.0, y, 1.8, "#cf7dff");
      }
    }
    tube(parts, [7, 36, -13], [7, 60, -13], 1.15, "#596ec2");
    prism(parts, [[7.5, 51], [7.5, 59.5], [26.5, 57.5], [23, 53.5]], -13.4, -12.6, "#df82ff");
    oval(parts, [7, 61, -13], [2.4, 2.4, 2.4], "#7efcff", 7, 3);
  }

  function alienStation(parts) {
    // Sleek alien observatory dome with glowing cyan crystal canopy & floating energy spire.
    box(parts, -71, 0, -29, 97, 46, 58, "#1b2452");
    box(parts, -74, 0, -31, 102, 8.5, 62, "#11173b");
    box(parts, -74, 44, -31, 102, 4.5, 62, "#6ef7f0");
    // Translucent-look cyan observatory dome.
    oval(parts, [-22, 54, 0], [38, 34, 30], "#47d7eb", 14, 7);
    oval(parts, [-22, 62, 6], [24, 18, 20], "#a8ffff", 10, 5);
    // Floating crystal beacon above the dome.
    tapered(parts, [-22, 88, 0], [-22, 114, 0], 4.2, .8, "#df82ff", 6);
    oval(parts, [-22, 116, 0], [4.5, 4.5, 4.5], "#8cffff", 8, 4);
    // Glowing neon portal door & viewport.
    box(parts, -17, 0, 28.8, 32, 37, 1.8, "#5e36a8");
    box(parts, -13, 3, 30.6, 24, 30, 1.0, "#7efcff");
    oval(parts, [-48, 25, 30.2], [12, 10, 1.6], "#df82ff", 10, 4);
    oval(parts, [-48, 25, 31.2], [8.5, 7, 1.0], "#ffffff", 8, 3);
  }

  function coin(parts) {
    const profile = [[0, 10.4], [3.4, 9.8], [6.5, 8.15], [8.5, 5.65], [9.4, 2.9], [9.8, 0],
      [9.2, -3.4], [7.7, -6.5], [5.15, -8.7], [2.4, -10], [0, -10.4], [-3.4, -9.8],
      [-6.5, -8.15], [-8.5, -5.65], [-9.4, -2.9], [-9.8, 0], [-9.2, 3.4], [-7.7, 6.5],
      [-5.15, 8.7], [-2.4, 10]];
    prism(parts, profile, -2.05, 2.05, "#d59437");
    prism(parts, profile.map(([x, y]) => [x * .89, y * .89]), -2.45, 2.45, "#ffc359");
    prism(parts, profile.map(([x, y]) => [x * .73, y * .73]), -2.58, 2.58, "#edab44");
    prism(parts, [[0, 6.45], [4.1, 0], [0, -6.45], [-4.1, 0]], -2.99, 2.99, "#ffdf7b");
  }

  function sword(parts) {
    // Broad flat deck so a rider can stand on it.
    prism(parts, [[-31, 2.4], [30, -.6], [54, 4.6], [33, 9.5], [-31, 9.5]], -6.6, 6.6, "#4aa3c4");
    prism(parts, [[-31, 7.4], [32, 7.4], [47, 6.4], [33, 9.5], [-31, 9.5]], -6.9, 6.9, "#c7f3f7");
    for (const side of [-1, 1]) {
      box(parts, -29, 9.5, side * 6.4 - .5, 58, .5, 1, "#f1c46a");
      for (let i = 0; i < 4; i++) box(parts, -22 + i * 15, 9.5, side * 4.2 - .5, 7, .6, 1, "#7be3ff");
    }
    box(parts, 29, 9.5, -.5, 14, .5, 1, "#f1feff");
    box(parts, -31.8, -.6, -10.5, 5.7, 11, 21, "#a98959");
    box(parts, -31.8, 8.2, -11.6, 5.7, 1.6, 23.2, "#f1c46a");
    tapered(parts, [-31, 4.5, 0], [-45, 4.5, 0], 3.75, 3.1, "#315a66");
    oval(parts, [-45, 4.5, 0], [3.9, 4, 3.85], "#ccab65", 8, 4);
    oval(parts, [-45, 4.5, 0], [1.4, 1.4, 4.4], "#7be3ff", 6, 3);
  }

  function magnet(parts) {
    const band = [[-14, 10], [-14, -1], [-11, -10], [-5, -15], [5, -15], [11, -10], [14, -1], [14, 10]];
    for (let i = 1; i < band.length; i++) tube(parts, [...band[i - 1], 0], [...band[i], 0], 3.45, "#be5a43");
    for (const x of [-14, 14]) box(parts, x - 3.65, 7, -3.5, 7.3, 6.8, 7, "#f1dbc2");
  }

  function charm(parts) {
    const rim = [[0, 16], [-11, 11], [-10, -5], [0, -15], [10, -5], [11, 11]];
    prism(parts, rim, -3.7, 3.7, "#b8aae7");
    prism(parts, rim.map(([x, y]) => [x * .78, y * .78]), -4, 4, "#635db0");
    prism(parts, [[0, 8], [-5, 1], [0, -7], [5, 1]], -4.4, 4.4, "#ecdbff");
    oval(parts, [0, 16, 0], [2.5, 2.5, 2.5], "#eabf7b", 8, 4);
  }

  const builders = { skier, hare, yak, eagle, sled, rock, log, gate, ramp, station, coin, sword, magnet, charm };
  const animated = new Set(["skier", "hare", "yak", "eagle", "sled", "log"]);

  function paintTriangle(a, b, c, color, image, depth) {
    const [ax, ay, az] = a;
    const bx = b[0] - ax;
    const by = b[1] - ay;
    const cx = c[0] - ax;
    const cy = c[1] - ay;
    const area = bx * cy - by * cx;
    if (Math.abs(area) < .002) return;
    const inv = 1 / area;
    const minX = Math.max(0, Math.floor(Math.min(ax, b[0], c[0])));
    const minY = Math.max(0, Math.floor(Math.min(ay, b[1], c[1])));
    const maxX = Math.min(image.width - 1, Math.ceil(Math.max(ax, b[0], c[0])));
    const maxY = Math.min(image.height - 1, Math.ceil(Math.max(ay, b[1], c[1])));
    const dxU = cy * inv;
    const dxV = -by * inv;
    const dzU = b[2] - az;
    const dzV = c[2] - az;
    const [red, green, blue] = color;
    const pixels = image.data;
    for (let y = minY; y <= maxY; y++) {
      const distanceX = minX + .5 - ax;
      const distanceY = y + .5 - ay;
      let u = (distanceX * cy - distanceY * cx) * inv;
      let v = (bx * distanceY - by * distanceX) * inv;
      let index = y * image.width + minX;
      for (let x = minX; x <= maxX; x++, index++, u += dxU, v += dxV) {
        if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
        const z = az + dzU * u + dzV * v;
        if (z <= depth[index]) continue;
        depth[index] = z;
        const byte = index * 4;
        pixels[byte] = red;
        pixels[byte + 1] = green;
        pixels[byte + 2] = blue;
        pixels[byte + 3] = 255;
      }
    }
  }

  const terrainMaterials = new Set(["rock", "log", "gate", "ramp", "station"]);

  function addSurfaceGrain(image, rock) {
    const data = image.data;
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const pixel = (y * image.width + x) * 4;
        if (!data[pixel + 3]) continue;
        const grain = (Math.imul(x + 11, 773093) ^ Math.imul(y + 8, 15273) ^ Math.imul(x * y + 7, 1903)) & 15;
        const patch = (Math.imul((x >> 3) + 17, 4357) ^ Math.imul((y >> 3) + 19, 57731)) & 7;
        const striation = rock ? Math.sin(y * .61 + x * .22) * 3.1 : Math.sin(y * 1.12 + x * .054) * 1.7;
        const amount = (grain - 7.5) * .95 + (patch - 3.5) * .85 + striation;
        const snow = data[pixel] > 190 && data[pixel + 1] > 198 && data[pixel + 2] > 205;
        const value = snow ? amount * .52 : amount;
        data[pixel] += value;
        data[pixel + 1] += value;
        data[pixel + 2] += value;
      }
    }
  }

  function addSilhouetteOutline(image, depth, lighting, kind) {
    const w = image.width;
    const h = image.height;
    const data = image.data;
    const isBrightPickup = kind === "coin" || kind === "sword" || kind === "magnet" || kind === "charm";
    const r = lighting === "valley" ? 42 : lighting === "summit" ? 6 : 14;
    const g = lighting === "valley" ? 18 : lighting === "summit" ? 14 : 30;
    const b = lighting === "valley" ? 10 : lighting === "summit" ? 36 : 46;
    const a = isBrightPickup ? 235 : 205;
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        if (depth[idx] !== -Infinity) continue;
        if (depth[idx - 1] !== -Infinity || depth[idx + 1] !== -Infinity ||
            depth[idx - w] !== -Infinity || depth[idx + w] !== -Infinity) {
          const byte = idx * 4;
          data[byte] = r;
          data[byte + 1] = g;
          data[byte + 2] = b;
          data[byte + 3] = a;
        }
      }
    }
  }

  function renderSprite(kind, phase, pose, yaw, lighting, outfit, wind, mount) {
    activeBiome = lighting;
    const parts = [];
    if (mount) mountedSkier(parts, phase, outfit, mount);
    else builders[kind](parts, phase, pose, outfit, wind);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const pitch = .29;
    const observer = [sin * Math.cos(pitch), Math.sin(pitch), cos * Math.cos(pitch)];
    const shade = lighting === "summit" ? [.98, 1.02, 1.12] : lighting === "valley" ? [1.05, .99, .96] : [1, 1, 1];
    const project = ([x, y, z]) => {
      const depth = z * cos + x * sin;
      return [x * cos - z * sin, depth * Math.sin(pitch) - y * Math.cos(pitch), depth * Math.cos(pitch) + y * Math.sin(pitch)];
    };
    const faces = [];
    const bounds = [Infinity, Infinity, -Infinity, -Infinity];
    for (const part of parts) {
      const projected = part.vertices.map(project);
      for (const indices of part.faces) {
        const [a, b, c] = indices.map((index) => part.vertices[index]);
        const raw = cross(subtract(b, a), subtract(c, a));
        const normal = unit(dot(raw, subtract(a, part.center)) < 0 ? stretch(raw, -1) : raw);
        if (dot(normal, observer) <= .018) continue;
        const points = indices.map((index) => projected[index]);
        for (const [x, y] of points) {
          bounds[0] = Math.min(bounds[0], x);
          bounds[1] = Math.min(bounds[1], y);
          bounds[2] = Math.max(bounds[2], x);
          bounds[3] = Math.max(bounds[3], y);
        }
        faces.push({ points, paint: material(part.color, normal, shade) });
      }
    }
    const left = Math.floor(bounds[0] - 2);
    const top = Math.floor(bounds[1] - 2);
    const width = Math.ceil(bounds[2] + 2) - left;
    const height = Math.ceil(bounds[3] + 2) - top;
    const canvas = document.createElement("canvas");
    canvas.width = width * spriteScale;
    canvas.height = height * spriteScale;
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(canvas.width, canvas.height);
    const depth = new Float32Array(image.width * image.height).fill(-Infinity);
    for (const { points, paint } of faces) {
      const pixels = points.map(([x, y, z]) => [(x - left) * spriteScale, (y - top) * spriteScale, z]);
      for (let i = 1; i < pixels.length - 1; i++) {
        paintTriangle(pixels[0], pixels[i], pixels[i + 1], paint, image, depth);
      }
    }
    if (terrainMaterials.has(kind)) addSurfaceGrain(image, kind === "rock");
    addSilhouetteOutline(image, depth, lighting, kind);
    ctx.putImageData(image, 0, 0);
    return { canvas, left, top, width, height };
  }

  function getSprite(kind, options = {}) {
    if (!Object.hasOwn(builders, kind)) return null;
    const skierMotion = kind === "skier";
    const requested = options.mount;
    const mount = skierMotion && requested && Object.hasOwn(fittings, requested.kind)
      ? { kind: requested.kind, passengers: requested.passengers ?? [],
        load: Math.round(requested.load * 2) / 2, attach: Math.round(requested.attach * 3) / 3,
        riderOnly: requested.riderOnly ?? false,
        previousKind: requested.attach < 1 && Object.hasOwn(fittings, requested.previousKind) ? requested.previousKind : "" }
      : null;
    const animation = options.animation;
    const pose = !mount && skierMotion && Object.hasOwn(skierClips, animation?.name) ? animation.name : "glide";
    const phase = options.phase ?? 0;
    const count = mount ? 8 : kind === "coin" ? 12 : animated.has(kind) ? 8 : 1;
    const frame = skierMotion && !mount
      ? Math.round(Math.max(0, Math.min(1, animation?.progress ?? 0)) * 10)
      : ((Math.round(phase / TAU * count) % count) + count) % count;
    const sample = skierMotion && !mount ? frame / 10 : frame * TAU / count;
    const windFrame = pose === "carve" ? Math.round((options.wind ?? 0) * 4) % 4 : 0;
    const wind = pose === "carve" ? windFrame / 4 : sample;
    const yaw = kind === "coin" ? sample : options.yaw ?? .49;
    const effort = kind === "eagle" ? Math.round(Math.max(0, Math.min(1, options.wingEffort ?? 1 / 3)) * 2) / 2 : "";
    const lighting = options.lighting ?? "ridge";
    const outfit = options.outfit ?? neutralOutfit;
    const mountKey = mount ? [mount.kind, mount.load, mount.attach, mount.riderOnly, mount.previousKind, ...mount.passengers].join("/") : "";
    const key = [kind, frame, yaw, pose, effort, lighting, windFrame, mountKey, skierMotion ? outfit[1] : ""].join("/");
    let sprite = sprites.get(key);
    if (!sprite) {
      sprite = renderSprite(kind, sample, kind === "eagle" ? effort : pose, yaw, lighting, outfit, wind, mount);
      sprites.set(key, sprite);
      if (sprites.size > 1200) sprites.delete(sprites.keys().next().value);
    } else if (sprites.size > 900) {
      sprites.delete(key);
      sprites.set(key, sprite);
    }
    return sprite;
  }

  function draw(target, kind, options = {}) {
    const sprite = getSprite(kind, options);
    if (sprite) target.drawImage(sprite.canvas, sprite.left, sprite.top, sprite.width, sprite.height);
  }

  function prewarm(lighting, outfit) {
    const staticKinds = ["rock", "gate", "ramp", "sword", "magnet", "charm", "station"];
    for (const kind of staticKinds) getSprite(kind, { lighting });
    for (let i = 0; i < 6; i++) getSprite("coin", { phase: i * TAU / 6, lighting });
    getSprite("log", { phase: 0, lighting });
    getSprite("skier", { lighting, outfit, animation: { name: "carve", progress: .3 }, wind: 0 });
  }

  return { draw, prewarm };
})();

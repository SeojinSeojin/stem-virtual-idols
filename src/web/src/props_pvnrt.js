import * as THREE from "three";

const GOLD = "#e7bc84";
const SILVER = "#a4d9f4";
const BASE = .81;
const HIT_GLOW = lightMaterial("#fff0b3");

function lightMaterial(color) {
  return new THREE.MeshBasicMaterial({ color, toneMapped: false });
}
const WIDTH = .62;
const DEPTH = .40;
const HEIGHT = .58;
const PI = Math.PI;
const cell = (x) => ((x % 2) + 2) % 2;
const bounce = (x) => 1 - Math.abs(cell(x) - 1);
const range = (t, start, end) => Math.max(0, Math.min(1, (t - start) / (end - start)));
const ease = (u) => u * u * (3 - 2 * u);
const ramp = (t, a, b) => ease(range(t, a, b));
const std = (color, roughness = .32, metalness = .42) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const light = (color, strength = 1) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), toneMapped: false });

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function box(parent, material, w, h, d, x, y, z) {
  return mesh(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
}

function edges(parent, geometry, color, opacity) {
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geometry),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  parent.add(outline);
  return outline;
}

// Scenic layers stay behind the live chamber. The piston close-up and its
// surrounding wide shots share the same pressure hall and absolute clock.
function verseScenery(root, kind) {
  const hall = new THREE.Group();
  root.add(hall);
  const formula = kind === "Stage";
  const metal = std(formula ? "#312858" : "#533235", .36, .52);
  const rim = light(formula ? "#9591f8" : "#f49d58", .78);
  const accent = light(formula ? "#68dfed" : "#ffcf94", .84);
  const wall = light(formula ? "#171339" : "#301e29");
  box(hall, wall, 32, 16, .1, 0, 3, -7.5);
  if (formula) {
    // Receding hexagonal bays around the energy demonstration.
    for (let i = 0; i < 6; i++) {
      const z = -2.4 - i * .88;
      const radius = 2.46 + .10 * i;
      for (const [width, mat, dz] of [[.095, metal, 0], [.016, i % 2 ? rim : accent, .10]]) {
        const frame = mesh(hall, new THREE.TorusGeometry(radius, width, 8, 6), mat, 0, .87, z + dz);
        frame.rotation.z = PI / 6;
        frame.scale.y = 1.24;
      }
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const rail = box(hall, i % 2 ? accent : rim, .016, .018, 6, s * (1.16 + i * .38), .07, -4.2);
        rail.rotation.y = -s * .11;
      }
    }
  } else {
    // Copper ribs, radial graduations and a slowly turning instrument ring.
    const dial = new THREE.Group();
    dial.position.set(0, 1.04, -4.2);
    hall.add(dial);
    for (const [r, tube, mat] of [[2.31,.09,metal],[2.18,.017,rim],[1.91,.008,accent],[1.79,.04,metal]]) {
      mesh(dial, new THREE.TorusGeometry(r, tube, 8, 128), mat);
    }
    const marks = [];
    for (let i = 0; i < 120; i++) {
      const a = i * PI / 60;
      const r = i % 5 ? 2.06 : 1.98;
      for (const d of [r, 2.14]) marks.push(d * Math.cos(a), d * Math.sin(a), .02);
    }
    const ticks = new THREE.BufferGeometry();
    ticks.setAttribute("position", new THREE.Float32BufferAttribute(marks, 3));
    dial.add(new THREE.LineSegments(ticks, new THREE.LineBasicMaterial({ color: "#e6a36e" })));
    hall.userData.dial = dial;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = s * (2.36 + i * .54);
        box(hall, metal, .32, 6, .34, x, 2.8, -3.3);
        box(hall, rim, .035, 5.8, .04, x - s * .10, 2.8, -3.10);
      }
    }
  }
  return hall;
}

// Narrow shafts of haze behind the performers. The lamps chase in eighth
// notes, but each bank has a soft decay and the face lights stay constant.
function rapLights(root, kind) {
  const rig = new THREE.Group();
  root.add(rig);
  const palette = kind === "Stage" ? ["#66f5ff", "#bb93ff", "#57baff"]
    : kind === "Lab" ? ["#ffd278", "#ff9551", "#ffa87d"] : ["#8edaff", "#c3b3ff", "#83eeff"];
  const geometry = new THREE.PlaneGeometry(.8, 4.6);
  geometry.translate(0, 2.3, 0);
  const lamps = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const material = new THREE.ShaderMaterial({
        uniforms: { tint: { value: new THREE.Color(palette[i]) }, power: { value: 0 } },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          varying vec2 vUv;
          uniform vec3 tint;
          uniform float power;
          void main() {
            float y = vUv.y;
            float x = (vUv.x - .5) / (.05 + .38 * y);
            float beam = exp(-5. * x*x) + .5 * exp(-80. * x*x);
            float fade = (1. - smoothstep(.42, 1., y)) * (1. - .68*y);
            gl_FragColor = vec4(tint, beam * fade * power);
            #include <colorspace_fragment>
          }`,
      });
      const beam = mesh(rig, geometry, material, side * (.82 + .46*i), .06, -1.86 - .32*i);
      lamps.push({ beam, side, i });
    }
  }
  return (t, beat) => {
    rig.visible = t >= 12.88 && t < 41.9;
    if (!rig.visible) return;
    const envelope = ramp(t, 12.88, 13.08) * (1 - ramp(t, 41.62, 41.9));
    for (const { beam, side, i } of lamps) {
      const clock = beat - (side < 0 ? 0 : .5) - i * .12;
      const phase = clock - Math.floor(clock);
      const pulse = Math.exp(-5.4 * phase) + .85 * ramp(phase, .84, 1);
      const sweep = Math.sin(beat * PI / 2 + i * .61);
      beam.rotation.z = side * (.08 - .14*i + .26 * sweep);
      beam.material.uniforms.power.value = envelope * (.09 + .85 * pulse);
    }
  };
}

function makeSet(root, kind) {
  const floor = mesh(root, new THREE.CircleGeometry(18, 80), std(kind === "Stage" ? "#181627" : "#253444", .26, .48));
  floor.rotation.x = -PI / 2;
  floor.position.y = -.008;
  const inset = mesh(root, new THREE.CircleGeometry(2.3, 72), std("#263042", .30, .55));
  inset.rotation.x = -PI / 2;
  inset.position.y = -.004;
  const seam = mesh(root, new THREE.RingGeometry(2.27, 2.284, 100), light(kind === "Stage" ? GOLD : SILVER, .87));
  seam.rotation.x = -PI / 2;
  const wings = new THREE.Group();
  root.add(wings);
  root.userData.wings = wings;
  root.userData.hall = verseScenery(root, kind);
  for (const direction of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = direction * (1.54 + i * .53);
      const z = -1.9 - ((i % 3) * .49);
      const h = 2.1 + (i % 4) * .34;
      const geo = new THREE.CylinderGeometry(.12, .31, h, 5);
      const crystal = mesh(wings, geo, new THREE.MeshPhysicalMaterial({
        color: i % 2 ? "#91c4d9" : "#9a94be", roughness: .18, metalness: .65,
        transparent: true, opacity: .33, depthWrite: false,
      }), x, h / 2, z);
      crystal.rotation.y = i * .35;
      crystal.rotation.z = direction * (i % 2 ? .13 : -.12);
      edges(crystal, geo, kind === "Stage" && i % 2 ? GOLD : SILVER, .36);
      box(wings, light(i % 2 ? SILVER : GOLD, .8), .012, h * .83, .012, x + direction * .19, h * .52, z + .04);
    }
  }
  if (kind === "Stage") {
    const crystal = mesh(root, new THREE.IcosahedronGeometry(.34, 2), new THREE.MeshPhysicalMaterial({
      color: "#afdbf2", roughness: .17, metalness: .55, clearcoat: .7,
      transparent: true, opacity: .52, depthWrite: false, emissive: "#534252", emissiveIntensity: .42,
    }), 0, 2.32, -1.75);
    edges(crystal, crystal.geometry, GOLD, .36);
    root.userData.stageCrystal = crystal;
    for (let i = 0; i < 4; i++) {
      const arch = mesh(wings, new THREE.TorusGeometry(1.91 + i * .33, .011, 6, 96, PI),
        light(i % 2 ? SILVER : GOLD, 1.12), 0, .72, -2.5 - i * .62);
      arch.scale.y = 1.16;
    }
  }
}

// Temperature reads as color: cool blue below the start, cyan at the start
// and red as the gas heats (owner 2026-12-15).
const COLD = new THREE.Color("#4f86ff"), CALM = new THREE.Color("#7fd6ff"), HOT = new THREE.Color("#ff3b24");
const PARTICLE = new THREE.Color("#f5bf96"), PARTICLE_HOT = new THREE.Color("#ff7a45").multiplyScalar(1.6);
export function heatColor(temperature, target = new THREE.Color()) {
  if (temperature < 1) return target.copy(CALM).lerp(COLD, Math.min(1, (1 - temperature) * 3));
  return target.copy(CALM).lerp(HOT, Math.min(1, (temperature - 1) * 1.6));
}
const heat = (temperature) => Math.min(1, Math.max(0, (temperature - 1) * 1.6));

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed + 1) / 4294967297;
  };
}

export function gasState(t) {
  if (t < 12.88) return { volume: 1, temperature: 1, count: 24, mode: "idle" };
  // Owner 2026-12-15: the squeeze runs into the chamber close-up so it reads.
  if (t < 16.14) return { volume: 1 - .5 * ramp(t, 13.20, 14.52), temperature: 1, count: 24, mode: "compression" };
  if (t < 19.48) {
    const temperature = 1 + ramp(t, 16.57, 18.54);
    return { volume: temperature, temperature, count: 24, mode: "heat" };
  }
  if (t < 22.9) return { volume: 1, temperature: 1 + ramp(t, 19.48, 21.52), count: 24, mode: "lock" };
  if (t < 26.7) {
    const count = 24 + Math.floor(24 * ramp(t, 23.82, 24.85));
    return { volume: count / 24, temperature: 1, count, mode: "fill" };
  }
  if (t < 28.932) return { volume: 1, temperature: 1 + ramp(t, 26.7, 28.36), count: 24, mode: "kinetic" };
  if (t < 35.22) {
    const temperature = 1 + .48 * ramp(t, 29.06, 34.94);
    return { volume: temperature, temperature, count: 24, mode: t < 30.32 ? "heat" : "work" };
  }
  if (t < 37.30) return { volume: 1 + .43 * ramp(t, 35.22, 37.16), temperature: 1, count: 24, mode: "isothermal" };
  if (t < 38.76) return { volume: 1, temperature: 1 + .3 * ramp(t, 37.30, 38.52), count: 24, mode: "lock" };
  if (t < 41.90) {
    const volume = 1 + .8 * ramp(t, 40.28, 41.79);
    return { volume, temperature: volume ** (-2 / 3), count: 24, mode: "insulated" };
  }
  return { volume: 1 + .2 * Math.sin(t * 2.4), temperature: 1, count: 24, mode: "idle" };
}

// A forward-mounted linkage puts the grip within reach without concealing the gas.
export function compressionGrip(t) {
  return [-.23, BASE + HEIGHT * gasState(t).volume + .125, .21];
}

export const heaterGrip = [.30, BASE + .254, .15];

function chamber(root) {
  const shell = new THREE.Group();
  root.add(shell);
  shell.position.set(0, BASE, -.49);
  const nickel = std("#929fa9", .29, .67);
  const casing = std("#333d52");
  box(shell, casing, .72, .08, .52, 0, -.08, 0);
  box(shell, nickel, .65, .045, .43, 0, -.015, 0);
  const glass = new THREE.Group();
  shell.add(glass);
  const geo = new THREE.BoxGeometry(WIDTH, 1, DEPTH);
  mesh(glass, geo, new THREE.MeshPhysicalMaterial({
    color: "#a2d7e7", metalness: .36, roughness: .18, transparent: true,
    opacity: .12, depthWrite: false, side: THREE.FrontSide,
  }), 0, .5);
  edges(glass, geo, SILVER, .62).position.y = .5;
  const piston = new THREE.Group();
  shell.add(piston);
  box(piston, nickel, WIDTH * 1.038, .04, DEPTH * 1.065, 0, 0, 0);
  box(piston, light(GOLD, .95), WIDTH * 1.02, .011, .012, 0, .016, DEPTH / 2 + .013);
  box(piston, nickel, .066, .29, .069, 0, .16, 0);
  box(piston, casing, .26, .065, .15, 0, .32, 0);

  const linkage = new THREE.Group();
  piston.add(linkage);
  box(linkage, nickel, .03, .11, .034, -.23, .067, .18);
  box(linkage, nickel, .028, .033, .56, -.23, .105, .44);
  box(linkage, std("#4e3d33"), .14, .038, .048, -.23, .105, .70);

  const heater = new THREE.Group();
  shell.add(heater);
  box(heater, casing, .165, .11, .27, .30, .16, .56);
  const button = mesh(heater, new THREE.CylinderGeometry(.042, .042, .024, 20),
    light("#e0ac71"), .30, .227, .64);
  const conduit = box(heater, light(GOLD), .018, .012, .43, .30, .124, .33);

  const gauge = new THREE.Group();
  gauge.position.set(.38, .19, .24);
  shell.add(gauge);
  mesh(gauge, new THREE.CircleGeometry(.116, 32), light("#182233"));
  mesh(gauge, new THREE.RingGeometry(.109, .117, 40), light(SILVER), 0, 0, .003);
  for (let i = 0; i <= 8; i++) {
    const angle = i * PI / 8;
    box(gauge, light(SILVER), .014, .004, .005, Math.cos(angle) * .087, Math.sin(angle) * .087, .007).rotation.z = angle;
  }
  const needle = new THREE.Group();
  gauge.add(needle);
  box(needle, light(GOLD, 1.3), .081, .011, .006, .034, 0, .014);

  const jacket = new THREE.Group();
  shell.add(jacket);
  for (const x of [-.37, .37]) {
    box(jacket, std("#334972", .44, .35), .072, .74, .52, x, .32, -.015);
    for (let i = 0; i < 4; i++) box(jacket, light("#8daef7", .85), .061, .011, .012, x, .09 + .16 * i, .254);
  }
  const lock = box(shell, std("#a97065"), .12, .15, .14, -.31, HEIGHT + .025, .17);
  const interior = mesh(shell, new THREE.SphereGeometry(.092, 20, 12), new THREE.MeshBasicMaterial({
    color: "#e6b4a3", opacity: .3, transparent: true, depthWrite: false, toneMapped: false,
  }), 0, .31, -.06);
  const flow = new THREE.Group();
  shell.add(flow);
  const warmFlow = [];
  const workFlow = [];
  for (let i = 0; i < 8; i++) {
    warmFlow.push(mesh(flow, new THREE.OctahedronGeometry(.019), light(GOLD, 1.5)));
    workFlow.push(mesh(flow, new THREE.OctahedronGeometry(.018), light(SILVER, 1.35)));
  }
  // A glowing gas volume whose height is V, plus a dashed ghost of the start volume.
  const gas = mesh(shell, new THREE.BoxGeometry(WIDTH - .02, 1, DEPTH - .02).translate(0, .5, 0),
    new THREE.MeshBasicMaterial({ color: CALM, transparent: true, opacity: .14, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false }));
  const glowEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(WIDTH, 1, DEPTH).translate(0, .5, 0)),
    new THREE.LineBasicMaterial({ color: CALM, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  shell.add(glowEdges);
  const ghostGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(WIDTH + .012, HEIGHT, DEPTH + .012).translate(0, HEIGHT / 2, 0));
  const ghost = new THREE.LineSegments(ghostGeo, new THREE.LineDashedMaterial({
    color: "#f3f7ff", dashSize: .025, gapSize: .018, transparent: true, opacity: .75, depthWrite: false, toneMapped: false }));
  ghost.computeLineDistances();
  shell.add(ghost);
  const glints = new THREE.Group();
  shell.add(glints);
  const glintGeo = new THREE.OctahedronGeometry(.016);
  glintGeo.scale(1, 2.4, 1);
  for (let i = 0; i < 18; i++) {
    const g = mesh(glints, glintGeo, light(i % 3 ? "#fff4d6" : "#bfefff", 2.2));
    const edge = i % 4, u = ((i * .618) % 1) - .5;
    g.userData.home = edge < 2 ? [u * WIDTH, 0, (edge ? 1 : -1) * DEPTH / 2] : [(edge === 2 ? 1 : -1) * WIDTH / 2, 0, u * DEPTH];
    g.userData.phase = i * 2.39;
  }
  // Motion trails: fading ghost dots at earlier instants of the same path.
  const trails = new THREE.Group();
  shell.add(trails);
  const trailGeo = new THREE.SphereGeometry(.011, 8, 6);
  const trailMats = [.5, .32, .18, .09].map((opacity) => new THREE.MeshBasicMaterial({
    color: PARTICLE.clone(), transparent: true, opacity, depthWrite: false, toneMapped: false }));
  trails.userData.dots = trailMats.map((m) => Array.from({ length: 48 }, () => mesh(trails, trailGeo, m)));
  trails.userData.mats = trailMats;
  return { shell, glass, piston, linkage, needle, jacket, lock, heater, button, conduit, interior, warmFlow, workFlow,
    gas, glowEdges, ghost, glints, trails };
}

function particles(parent, size) {
  const group = new THREE.Group();
  parent.add(group);
  const sample = randomSequence(2048);
  const normal = () => Math.sqrt(-2 * Math.log(sample())) * Math.cos(2 * PI * sample());
  const geometry = new THREE.SphereGeometry(size, 12, 8);
  const material = new THREE.MeshBasicMaterial({ color: PARTICLE.clone(), toneMapped: false });
  return Array.from({ length: 48 }, () => ({
    mesh: mesh(group, geometry, material),
    material,
    position: [sample(), sample(), sample()],
    velocity: [normal(), normal(), normal()],
  }));
}

function placeParticles(points, phase, dims, center, count, previousPhase) {
  points.forEach(({ mesh: p, material, position, velocity }, i) => {
    p.visible = i < count;
    if (!p.visible) return;
    const reflected = position.map((x, axis) => x + velocity[axis] * phase[axis]);
    const hit = previousPhase && reflected.some((x, axis) =>
      Math.floor(x) !== Math.floor(position[axis] + velocity[axis] * previousPhase[axis]));
    p.material = hit ? HIT_GLOW : material;
    p.position.set(...reflected.map((x, axis) => center[axis] + (bounce(x) - .5) * dims[axis]));
  });
}

export function buildPV(world) {
  const chambers = {};
  const fields = {};
  for (const kind of ["Lab", "Molecular", "Stage"]) {
    const key = `pv${kind}`;
    const root = new THREE.Group();
    world.sets[key] = root;
    world.envMap[key] = "black";
    world.bloomMap[key] = 1.12;
    makeSet(root, kind);
    const item = chamber(root);
    item.lights = rapLights(root, kind);
    item.points = particles(item.shell, .013);
    chambers[key] = item;
    if (kind === "Molecular") {
      const points = particles(root, .033);
      const geometry = new THREE.BufferGeometry();
      const positions = new THREE.BufferAttribute(new Float32Array(points.length * 6), 3);
      geometry.setAttribute("position", positions);
      const streaks = new THREE.LineSegments(geometry,
        new THREE.LineBasicMaterial({ color: "#86c4de", transparent: true, opacity: .45, depthWrite: false }));
      streaks.frustumCulled = false;
      root.add(streaks);
      fields[key] = { points, positions, streaks };
    }
  }
  // Integrate the dimensionless travel in the evolving volume. At equilibrium
  // the three velocity components are Gaussian, with speed scale sqrt(T).
  const step = 1 / 120;
  const samples = [[0, 0, 0]];
  for (let i = 1; i <= Math.ceil(58 / step); i++) {
    const state = gasState((i - .5) * step);
    const distance = Math.sqrt(state.temperature) * step * .17;
    const widths = [WIDTH, HEIGHT * state.volume, DEPTH];
    samples.push(samples[i - 1].map((x, j) => x + distance / widths[j]));
  }

  return {
    update(key, t, { idols }) {
      if (!chambers[key]) return;
      const item = chambers[key];
      item.lights(t, idols.yul.choreo.beatF(t));
      const { hall, wings, stageCrystal } = world.sets[key].userData;
      hall.visible = t >= 12.88 && t < 41.9 && (t < 26.7 || key === "pvStage");
      wings.visible = !hall.visible;
      if (hall.userData.dial) hall.userData.dial.rotation.z = (t - 12.88) * .085;
      if (stageCrystal) {
        stageCrystal.visible = t >= 41.9;
        stageCrystal.rotation.set(.28, t * .34, -.22);
        const equationWindow = ramp(t, 44.25, 44.54) * (1 - ramp(t, 51.55, 51.84));
        stageCrystal.position.y = 2.32 - .19 * equationWindow;
        stageCrystal.position.x = .68 * equationWindow;
      }
      const state = gasState(t);
      const height = HEIGHT * state.volume;
      const phase = samples[Math.min(samples.length - 1, Math.max(0, Math.round(t / step)))];
      item.glass.scale.y = height;
      item.piston.position.y = height;
      item.linkage.visible = state.mode === "compression" && key === "pvLab";
      const pressure = state.temperature * state.count / (24 * state.volume);
      item.needle.rotation.z = PI * (1 - Math.min(pressure, 2.25) / 2.4);
      item.lock.visible = state.mode === "lock";
      item.heater.visible = key === "pvLab" && state.mode === "heat";
      item.conduit.visible = state.temperature > 1;
      item.button.position.y = .227 - .010 * ramp(t, 16.54, 16.69);
      item.jacket.visible = state.mode === "insulated";
      item.shell.visible = !(key === "pvMolecular" && t > 26.7) && !(key === "pvStage" && t >= 41.9);
      if (item.shell.visible) {
        item.interior.visible = t >= 28.932 && t < 41.9;
        item.interior.position.y = height * .5;
        item.interior.material.color.set(state.mode === "insulated" ? "#80b7f1" : "#edb17f");
        item.interior.scale.setScalar(Math.sqrt(state.temperature));
        const recent = state.mode === "compression" ? samples[Math.round((t - .10) / step)] : undefined;
        const dims = [WIDTH - .028, height - .028, DEPTH - .028];
        placeParticles(item.points, phase, dims, [0, height / 2, 0], state.count, recent);
        const hot = heat(state.temperature);
        const tint = heatColor(state.temperature);
        item.points[0].material.color.copy(PARTICLE).lerp(PARTICLE_HOT, hot);
        item.interior.material.color.copy(tint);
        item.gas.scale.y = height;
        item.gas.material.color.copy(tint);
        // Compression: edges flare and glints ride the piston rim as it falls.
        const squeeze = state.mode === "compression" ? ramp(t, 13.0, 13.25) * (1 - ramp(t, 15.4, 16.1)) : 0;
        const moving = state.mode === "compression" ? Math.sin(PI * ramp(t, 13.20, 14.52)) : 0;
        item.gas.material.opacity = .09 + .12 * squeeze + .07 * hot + .04 * Math.abs(1 - state.volume);
        item.glowEdges.scale.y = height;
        item.glowEdges.material.color.copy(tint).lerp(new THREE.Color("#ffffff"), .45 * squeeze);
        item.glowEdges.material.opacity = Math.min(1, .9 * squeeze + .7 * hot
          + (state.temperature < 1 ? (1 - state.temperature) * 2 : 0));
        item.ghost.visible = Math.abs(state.volume - 1) > .015;
        item.ghost.material.opacity = .65 * Math.min(1, Math.abs(state.volume - 1) * 8);
        item.glints.visible = squeeze > 0;
        item.glints.children.forEach((g) => {
          const [x, , z] = g.userData.home;
          const tw = Math.pow(Math.max(0, Math.sin(t * 9 + g.userData.phase)), 3);
          g.position.set(x, height + .02, z);
          g.scale.setScalar((.25 + 1.1 * tw) * squeeze * (.6 + .6 * moving));
        });
        // Short tracks show speed: longer and redder as the gas heats.
        const { dots, mats } = item.trails.userData;
        dots.forEach((row, k) => {
          const before = samples[Math.max(0, Math.round((t - .03 * (k + 1)) / step))];
          mats[k].color.copy(PARTICLE).lerp(PARTICLE_HOT, hot);
          row.forEach((dot, i) => {
            const { position, velocity } = item.points[i];
            dot.visible = i < state.count;
            if (dot.visible) dot.position.set(...position.map((x, axis) =>
              [0, height / 2, 0][axis] + (bounce(x + velocity[axis] * before[axis]) - .5) * dims[axis]));
          });
        });
        const heating = ["heat", "work", "isothermal", "lock"].includes(state.mode)
          && (key !== "pvLab" || state.mode !== "heat" || state.temperature > 1);
        const doingWork = (state.mode === "work" && t < 34.94)
          || (state.mode === "isothermal" && t < 37.16)
          || (state.mode === "insulated" && t >= 40.28 && t < 41.79);
        item.warmFlow.forEach((p, i) => {
          const u = (t * 1.3 + i / 8) % 1;
          p.visible = heating;
          p.position.set(-.85 + .57 * u, .24 + Math.sin(PI * u) * .15, .16);
        });
        item.workFlow.forEach((p, i) => {
          const u = (t * 1.2 + i / 8) % 1;
          p.visible = doingWork;
          p.position.set(.12 + .68 * u, height + .08 + .43 * u, .18);
        });
      }
      if (fields[key]) {
        const visible = t >= 26.7;
        const { points, positions, streaks } = fields[key];
        points[0].mesh.parent.visible = streaks.visible = visible;
        if (visible) {
          // Equal physical phase scaling per axis preserves the Gaussian velocity model.
          const dims = [5.2, 2.7, 1.8], center = [0, 1.7, -1.43];
          const travel = samples[Math.round(t / step)][0] * WIDTH;
          const past = samples[Math.round((t - .11) / step)][0] * WIDTH;
          placeParticles(points, dims.map((d) => travel / d), dims, center, 48);
          const hot = heat(state.temperature);
          points[0].material.color.copy(PARTICLE).lerp(PARTICLE_HOT, hot);
          streaks.material.color.set("#86c4de").lerp(HOT, hot);
          streaks.material.opacity = .45 + .3 * hot;
          points.forEach(({ mesh, position, velocity }, i) => {
            positions.setXYZ(2 * i, mesh.position.x, mesh.position.y, mesh.position.z);
            positions.setXYZ(2 * i + 1, ...position.map((x, j) =>
              center[j] + (bounce(x + velocity[j] * past / dims[j]) - .5) * dims[j]));
          });
          positions.needsUpdate = true;
        }
      }
    },
  };
}

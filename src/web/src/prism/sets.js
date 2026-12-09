import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const palettes = {
  crystal: { background: '#b9cbdd', floor: '#dce5ed', key: '#fff3eb', rim: '#b5dbff' },
  lounge: { background: '#b97491', floor: '#e2bac9', key: '#fff0e9', rim: '#ffd9ed' },
  mirror: { background: '#524254', floor: '#a58a7d', key: '#fff0dc', rim: '#ffd4a0' },
  midnight: { background: '#13192e', floor: '#303653', key: '#fbe8dc', rim: '#abcfff' },
  prism: { background: '#35364e', floor: '#79728b', key: '#fff6ee', rim: '#ebc3ff' },
};
const standard = (color, roughness = 0.42, metalness = 0.05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const lamp = (color) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.05) });
const silk = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.63, sheen: 0.8, sheenColor: new THREE.Color('#ffe3f2') });

function box(parent, material, size, position, radius = 0) {
  const geo = radius ? new RoundedBoxGeometry(...size, 3, radius) : new THREE.BoxGeometry(...size);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function sofa(parent, width, x, z, color) {
  const upholstery = silk(color);
  box(parent, standard('#423347'), [width, 0.13, 0.66], [x, 0.135, z], 0.07);
  box(parent, upholstery, [width + 0.10, 0.27, 0.77], [x, 0.28, z], 0.09);
  box(parent, upholstery, [width + 0.10, 0.54, 0.16], [x, 0.60, z - 0.35], 0.075);
  for (const side of [-1, 1]) {
    box(parent, upholstery, [0.16, 0.36, 0.76], [x + side * width / 2, 0.44, z], 0.072);
    const cushion = box(parent, silk(side < 0 ? '#e3bad3' : '#e9c3a8'), [0.28, 0.30, 0.12],
      [x + side * (width / 2 - 0.22), 0.60, z - 0.25], 0.056);
    cushion.rotation.z = side * 0.22;
  }
}

function bevelPanel(group, mat, x, y, z, w, h, yaw, bank) {
  const panel = box(group, mat, [w, h, 0.09], [x, y, z], 0.03);
  panel.rotation.set(0, yaw, bank);
}

export function buildSets(scene, width, height) {
  const groups = {};
  const brass = standard('#bd9160', 0.32, 0.63);
  const silver = standard('#adb8cd', 0.25, 0.48);
  const whiteLight = lamp('#f4f1ff');
  const peachLight = lamp('#ffd6ac');
  const frosted = new THREE.MeshPhysicalMaterial({
    color: '#c6e1f5', roughness: 0.31, metalness: 0.1, transparent: true, opacity: 0.67,
    depthWrite: false, clearcoat: 0.85,
  });
  for (const [name, colors] of Object.entries(palettes)) {
    const group = new THREE.Group();
    scene.add(group);
    group.visible = false;
    groups[name] = group;
    box(group, standard(colors.floor, 0.26, 0.13), [36, 0.15, 34], [0, -0.075, 0]);
    box(group, standard(colors.background, 0.61, 0.10), [32, 9, 0.22], [0, 4, -5.1]);
  }

  for (let i = -5; i <= 5; i++) {
    const x = i * 0.83;
    if (i !== 0) bevelPanel(groups.crystal, frosted, x, 1.9, -3.45 + 0.11 * Math.abs(i), 0.68, 4.4, -0.24, 0.23);
    bevelPanel(groups.crystal, i % 2 ? silver : whiteLight, x - 0.33, 1.9, -3.59, 0.023, 4.4, 0, 0.23);
  }

  const floorPortrait = new THREE.Group();
  groups.crystal.add(floorPortrait);
  const floorFabric = silk('#e6e8f2');
  const grassArt = document.createElement('canvas');
  grassArt.width = grassArt.height = 256;
  const grassContext = grassArt.getContext('2d');
  grassContext.fillStyle = '#74974c';
  grassContext.fillRect(0, 0, 256, 256);
  let grassSeed = 53;
  const grassRandom = () => {
    grassSeed = (Math.imul(grassSeed, 1664525) + 1013904223) >>> 0;
    return grassSeed / 4294967296;
  };
  for (let i = 0; i < 4300; i++) {
    const x = grassRandom() * 256, y = grassRandom() * 256;
    grassContext.strokeStyle = ['#8da454', '#648540', '#93a965', '#77934c'][i % 4];
    grassContext.beginPath();
    grassContext.moveTo(x, y);
    grassContext.lineTo(x + grassRandom() * 3 - 1.5, y - 2 - grassRandom() * 4);
    grassContext.stroke();
  }
  const grassTexture = new THREE.CanvasTexture(grassArt);
  grassTexture.colorSpace = THREE.SRGBColorSpace;
  grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping;
  grassTexture.repeat.set(4, 5);
  grassTexture.anisotropy = 8;
  const grass = new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 0.96 });
  const portraitFloor = box(floorPortrait, floorFabric, [1.78, 0.035, 2.70], [0, 0.015, 0.65], 0.017);
  const bluePillow = box(floorPortrait, silk('#b9c4df'), [0.43, 0.083, 0.36], [-0.29, 0.056, -0.14], 0.039);
  bluePillow.rotation.y = -0.09;
  const rosePillow = box(floorPortrait, silk('#e7c4d1'), [0.43, 0.083, 0.36], [0.29, 0.056, -0.14], 0.039);
  rosePillow.rotation.y = 0.09;

  const floorThrow = box(floorPortrait, silk('#ded6e8'), [1.45, 0.065, 1.45], [0, 0.24, 1.27], 0.031);
  floorThrow.rotation.y = -0.045;

  const lounge = groups.lounge;
  const pinkPlaster = standard('#bc839f', 0.62);
  for (let i = -4; i <= 4; i++) {
    box(lounge, pinkPlaster, [0.78, 3.8, 0.27], [i * 0.87, 1.9, -3.86], 0.11);
    box(lounge, brass, [0.026, 3.5, 0.04], [i * 0.87 + 0.395, 1.75, -3.68]);
  }
  const loungeSofa = new THREE.Group();
  lounge.add(loungeSofa);
  sofa(loungeSofa, 1.9, 0, -0.16, '#af7294');

  const loungeBench = new THREE.Group();
  lounge.add(loungeBench);
  const benchFrame = standard('#766381');
  box(loungeBench, benchFrame, [0.84, 0.075, 0.47], [0, 0.285, 0], 0.028);
  box(loungeBench, silk('#c499b8'), [0.94, 0.15, 0.56], [0, 0.35, 0], 0.062);
  for (const x of [-0.34, 0.34]) {
    for (const z of [-0.18, 0.18]) box(loungeBench, brass, [0.045, 0.26, 0.045], [x, 0.13, z], 0.018);
  }


  const dark = groups.midnight;
  const midnightPanels = new THREE.Group();
  dark.add(midnightPanels);
  const darkPanel = standard('#262a3e', 0.44, 0.30);
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.73;
    bevelPanel(midnightPanels, darkPanel, x, 2.2, -3.35, 0.59, 4.9, 0.14, -0.13);
    bevelPanel(midnightPanels, i % 3 ? brass : peachLight, x + 0.31, 2.2, -3.27, 0.023, 4.9, 0, -0.13);
  }
  const darkSeat = new THREE.Group();
  dark.add(darkSeat);
  sofa(darkSeat, 0.82, 0, -0.18, '#55516c');

  const prism = groups.prism;
  for (let i = -5; i <= 5; i++) {
    const colors = ['#7679ab', '#8ba7cd', '#bb85a6', '#c6a88d'];
    const mat = standard(colors[(i + 5) % colors.length], 0.25, 0.37);
    const shard = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.52, 3.1 + 0.2 * Math.abs(i), 3), mat);
    shard.position.set(i * 0.80, 1.52, -3.1 + 0.13 * Math.abs(i));
    shard.rotation.set(0.11, i * 0.77, i * 0.045);
    prism.add(shard);
    bevelPanel(prism, whiteLight, i * 0.80 - 0.35, 1.8, -4.0, 0.036, 4.2, 0, i * 0.11);
  }
  for (const side of [-1, 1]) {
    box(prism, silver, [0.035, 0.008, 7], [side * 1.9, 0.008, -0.4]);
  }

  const dressing = groups.mirror;
  const wood = standard('#47313c', 0.46, 0.12);
  const reflectionScale = Math.min(1, 1600 / Math.max(width, height));
  const mirror = new Reflector(new THREE.PlaneGeometry(2.05, 2.45), {
    textureWidth: Math.round(width * reflectionScale), textureHeight: Math.round(height * reflectionScale),
    color: '#dcd4d7', multisample: 4, clipBias: 0.003,
  });
  mirror.position.set(0.17, 1.32, -0.90);
  dressing.add(mirror);
  box(dressing, wood, [2.30, 2.66, 0.14], [0.17, 1.32, -1.0], 0.08);
  for (const side of [-1, 1]) {
    box(dressing, brass, [0.052, 2.53, 0.08], [0.17 + side * 1.06, 1.32, -0.87], 0.017);
    for (let i = 0; i < 9; i++) {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), peachLight);
      globe.position.set(0.17 + side * 1.06, 0.28 + i * 0.26, -0.81);
      dressing.add(globe);
    }
    box(dressing, wood, [0.61, 2.45, 0.18], [side * 1.67, 1.21, -1.05], 0.035);
  }
  box(dressing, brass, [2.22, 0.065, 0.08], [0.17, 2.58, -0.87], 0.02);

  const hemi = new THREE.HemisphereLight('#fffaff', '#9b879c', 1.48);
  const key = new THREE.DirectionalLight('#fff4eb', 1.58);
  const rim = new THREE.DirectionalLight('#c9dcff', 1.42);
  const fill = new THREE.DirectionalLight('#e2ebff', 0.69);
  key.position.set(-2.75, 4.1, 4.8);
  rim.position.set(2.2, 3.5, -3.3);
  fill.position.set(3.0, 2.45, 4.1);
  const vanity = new THREE.DirectionalLight('#ffe6cb', 1.5);
  vanity.position.set(0.2, 2.6, -1.1);
  scene.add(hemi, key, rim, fill, vanity);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(35,20,46,.6)');
  gradient.addColorStop(1, 'rgba(35,20,46,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadowTexture = new THREE.CanvasTexture(canvas);
  const shadows = Array.from({ length: 4 }, () => {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.60),
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    scene.add(shadow);
    return shadow;
  });

  let active;
  return {
    mirror,
    select(shot) {
      if (active !== shot.set) {
        if (active) groups[active].visible = false;
        active = shot.set;
        groups[active].visible = true;
        const palette = palettes[active];
        scene.background = new THREE.Color(palette.background);
        key.color.set(palette.key);
        rim.color.set(palette.rim);
        vanity.visible = active === 'mirror';
      }
      floorPortrait.visible = shot.action === 'skyRecline';
      if (floorPortrait.visible) {
        const solo = shot.cast.length === 1;
        bluePillow.visible = !solo;
        rosePillow.visible = !solo;
        floorThrow.visible = !solo;
        portraitFloor.material = solo ? grass : floorFabric;
      }
      loungeBench.visible = shot.action === 'backToBack';
      loungeSofa.visible = ['sofa', 'groupSofa'].includes(shot.action);
      midnightPanels.visible = !shot.cleanBackdrop;
      darkSeat.visible = shot.framing === 'seat';
    },
    floorShadows(marks) {
      shadows.forEach((shadow, i) => {
        shadow.visible = i < marks.length && !marks[i].seated;
        if (shadow.visible) {
          shadow.position.set(marks[i].x, marks[i].reclining ? 0.033 : 0.005, marks[i].z);
          shadow.scale.set(marks[i].reclining ? 0.71 : 1, marks[i].reclining ? 2.8 : 1, 1);
        }
      });
    },
  };
}

// ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
// GENESI — Voiture procédurale (~55 pièces visibles individuellement)
// Style : low-poly cinema, matériaux PBR Ferrari, scroll-driven assembly
// ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ─────────────────────────────────────────────────────────────
// SHOTS cinématographiques (inchangés)
// ─────────────────────────────────────────────────────────────
const SHOTS = [
  { name:'Wide Establish',     pos:[12.0, 2.2, 9.0], target:[ 0.0, 0.60, 0.0], fov:35, start:0.00, end:0.14, easing:'easeInOutCubic' },
  { name:'Low Menace Push-In', pos:[ 6.5, 0.4, 3.2], target:[ 1.2, 0.80, 0.0], fov:28, start:0.12, end:0.27, easing:'easeOutQuart'   },
  { name:'Hood Vent Macro',    pos:[ 2.6, 1.4, 1.1], target:[ 1.4, 1.00, 0.0], fov:32, start:0.25, end:0.40, easing:'easeInOutCubic' },
  { name:'Wheel Dolly',        pos:[ 1.8, 0.5, 2.8], target:[ 1.6, 0.45, 0.9], fov:40, start:0.38, end:0.53, easing:'linear'         },
  { name:'Overhead Crane',     pos:[ 0.0, 7.5, 0.2], target:[ 0.0, 0.00, 0.0], fov:45, start:0.50, end:0.65, easing:'easeInOutCubic' },
  { name:'Hero 3/4',           pos:[ 5.5, 1.6, 4.5], target:[ 0.0, 0.80, 0.0], fov:33, start:0.62, end:0.78, easing:'easeOutQuart'   },
  { name:'Rear Pull-Back',     pos:[-6.5, 1.2, 3.8], target:[-1.0, 0.90, 0.0], fov:30, start:0.74, end:0.90, easing:'easeInOutCubic' },
  { name:'Final Hero Hold',    pos:[ 4.2, 1.4, 6.2], target:[ 0.0, 0.75, 0.0], fov:36, start:0.86, end:1.00, easing:'easeOutQuart'   },
];

const Easing = {
  linear: t => t,
  easeInCubic: t => t*t*t,
  easeOutCubic: t => 1 - Math.pow(1-t, 3),
  easeInOutCubic: t => t<0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2,
  easeOutQuart: t => 1 - Math.pow(1-t, 4),
  easeInOutQuart: t => t<0.5 ? 8*t*t*t*t : 1 - Math.pow(-2*t+2, 4)/2,
  easeOutExpo: t => t === 1 ? 1 : 1 - Math.pow(2, -10*t),
};
const clamp01 = v => Math.max(0, Math.min(1, v));
const invLerp = (a,b,v) => clamp01((v-a)/(b-a));
const smoothstep = (a,b,v) => { const t = clamp01((v-a)/(b-a)); return t*t*(3-2*t); };
const lerp = (a,b,t) => a + (b-a) * t;

SHOTS.forEach(s => {
  s.posV = new THREE.Vector3(...s.pos);
  s.targetV = new THREE.Vector3(...s.target);
});

// ─────────────────────────────────────────────────────────────
// Renderer + scene + camera
// ─────────────────────────────────────────────────────────────
const canvas = document.getElementById('three-canvas');
const loaderEl = document.getElementById('three-loader');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(35, 2, 0.1, 200);
camera.position.copy(SHOTS[0].posV);
camera.lookAt(SHOTS[0].targetV);

// Environment : RoomEnv en attendant la HDR
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
if ('environmentIntensity' in scene) scene.environmentIntensity = 1.4;

// Upgrade vers vraie HDR studio (reflets photoréalistes)
new RGBELoader().load('assets/hdri/studio.hdr', (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const envMap = pmrem.fromEquirectangular(hdr).texture;
  scene.environment = envMap;
  hdr.dispose();
  console.log('HDR studio chargée');
}, undefined, () => console.warn('HDR fallback to RoomEnvironment'));

// ─────────────────────────────────────────────────────────────
// Lighting — 3-point + cyclorama + rim Ferrari
// ─────────────────────────────────────────────────────────────
scene.add(new THREE.HemisphereLight(0x6c6878, 0x12080a, 0.55));

const keyLight = new THREE.DirectionalLight(0xffe5c0, 4.0);
keyLight.position.set(-5, 7, 4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.0005;
keyLight.shadow.camera.left = -8;
keyLight.shadow.camera.right = 8;
keyLight.shadow.camera.top = 8;
keyLight.shadow.camera.bottom = -8;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 30;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xd8e4ff, 2.0);
fillLight.position.set(4, 3, 4);
scene.add(fillLight);

const topStrip = new THREE.RectAreaLight(0xffffff, 3.5, 14, 2);
topStrip.position.set(0, 7, 0);
topStrip.lookAt(0, 0, 0);
scene.add(topStrip);

const rimLight = new THREE.SpotLight(0xff1f3c, 18, 25, Math.PI / 5, 0.6, 1.5);
rimLight.position.set(-6, 4, -2);
rimLight.target.position.set(0, 0.5, 0);
scene.add(rimLight, rimLight.target);

// ─────────────────────────────────────────────────────────────
// Floor
// ─────────────────────────────────────────────────────────────
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(25, 64),
  new THREE.MeshStandardMaterial({ color: 0x0a0608, roughness: 0.35, metalness: 0.55 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// ─────────────────────────────────────────────────────────────
// MATÉRIAUX Ferrari
// ─────────────────────────────────────────────────────────────
const M = {
  // Rosso Corsa gloss — carrosserie
  body: new THREE.MeshPhysicalMaterial({
    color: 0xc8102e, metalness: 0.7, roughness: 0.22,
    clearcoat: 1.0, clearcoatRoughness: 0.04,
    envMapIntensity: 1.6, ior: 1.5,
  }),
  // Châssis aluminium nu
  chassis: new THREE.MeshPhysicalMaterial({
    color: 0x6b6e76, metalness: 0.9, roughness: 0.35,
    envMapIntensity: 1.3,
  }),
  // Carbone gloss noir
  carbon: new THREE.MeshPhysicalMaterial({
    color: 0x0a0a0a, metalness: 0.85, roughness: 0.30,
    clearcoat: 1.0, clearcoatRoughness: 0.05,
    envMapIntensity: 1.2,
  }),
  // Pneu — caoutchouc absorbant
  tire: new THREE.MeshStandardMaterial({
    color: 0x070708, metalness: 0.0, roughness: 0.95,
    envMapIntensity: 0.15,
  }),
  // Jante alu brossé
  rim: new THREE.MeshPhysicalMaterial({
    color: 0xd5d8dc, metalness: 1.0, roughness: 0.18,
    clearcoat: 0.5, clearcoatRoughness: 0.2,
    envMapIntensity: 2.0,
  }),
  // Disque de frein
  brake: new THREE.MeshPhysicalMaterial({
    color: 0x4a4a52, metalness: 0.95, roughness: 0.5,
    envMapIntensity: 1.0,
  }),
  // Étrier de frein rouge
  caliper: new THREE.MeshPhysicalMaterial({
    color: 0xc8102e, metalness: 0.6, roughness: 0.3,
    clearcoat: 0.8, clearcoatRoughness: 0.1,
    envMapIntensity: 1.4,
  }),
  // Chrome miroir
  chrome: new THREE.MeshPhysicalMaterial({
    color: 0xf5f5f5, metalness: 1.0, roughness: 0.03,
    envMapIntensity: 2.5,
  }),
  // Verre teinté
  glass: new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.05,
    transmission: 0.8, thickness: 0.3, ior: 1.52,
    attenuationColor: new THREE.Color(0x0a0a0a),
    attenuationDistance: 0.3,
    clearcoat: 1.0, clearcoatRoughness: 0.0,
    envMapIntensity: 1.5, side: THREE.DoubleSide,
  }),
  // Phares avant — émissif blanc
  headlight: new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xfff8e0, emissiveIntensity: 2.5,
    metalness: 0.3, roughness: 0.2,
  }),
  // Feux arrière — émissif rouge
  tailLight: new THREE.MeshStandardMaterial({
    color: 0xff0a0a, emissive: 0xff1f3c, emissiveIntensity: 1.8,
    metalness: 0.3, roughness: 0.4, transparent: true, opacity: 0.85,
  }),
  // Bloc moteur
  engine: new THREE.MeshPhysicalMaterial({
    color: 0x2a2a30, metalness: 0.85, roughness: 0.45,
    envMapIntensity: 0.8,
  }),
  // Cache moteur rouge Ferrari
  engineRed: new THREE.MeshPhysicalMaterial({
    color: 0xc8102e, metalness: 0.6, roughness: 0.25,
    clearcoat: 0.8, clearcoatRoughness: 0.1,
    envMapIntensity: 1.4,
  }),
  // Tuyaux d'échappement
  exhaust: new THREE.MeshPhysicalMaterial({
    color: 0x2a2a32, metalness: 0.95, roughness: 0.4,
    envMapIntensity: 1.4,
  }),
};

// Toutes les matériaux passent en transparent pour fade-in
for (const key in M) {
  if (M[key].transparent === undefined || M[key].transparent === false) {
    M[key].transparent = true;
  }
}

// ─────────────────────────────────────────────────────────────
// STAGES — timing de chaque groupe au scroll
// ─────────────────────────────────────────────────────────────
const STAGES = {
  chassis:     [0.02, 0.12],
  suspension:  [0.10, 0.20],
  powertrain:  [0.18, 0.32],
  wheels:      [0.28, 0.42],
  bodyShell:   [0.42, 0.58],
  doors:       [0.55, 0.66],
  glass:       [0.62, 0.72],
  lights:      [0.70, 0.78],
  aero:        [0.76, 0.83],
  details:     [0.80, 0.86],
};

const FROM_DIRS = {
  above:      new THREE.Vector3(0, 1, 0),
  below:      new THREE.Vector3(0, -1, 0),
  left:       new THREE.Vector3(0, 0, -1),
  right:      new THREE.Vector3(0, 0, 1),
  front:      new THREE.Vector3(1, 0, 0),
  back:       new THREE.Vector3(-1, 0, 0),
  aboveLeft:  new THREE.Vector3(0, 1, -1).normalize(),
  aboveRight: new THREE.Vector3(0, 1, 1).normalize(),
  aboveFront: new THREE.Vector3(1, 1, 0).normalize(),
  aboveBack:  new THREE.Vector3(-1, 1, 0).normalize(),
};

// ─────────────────────────────────────────────────────────────
// Car group + part registry
// ─────────────────────────────────────────────────────────────
const car = new THREE.Group();
scene.add(car);
const carParts = []; // chaque élément = mesh ou Group avec userData

function registerPart(node, stage, fromKey = 'above', fromMag = 4.5) {
  node.userData.finalPos = node.position.clone();
  node.userData.fromOffset = (FROM_DIRS[fromKey] || FROM_DIRS.above).clone().multiplyScalar(fromMag);

  // Timing avec jitter déterministe par index
  const [stageStart, stageEnd] = STAGES[stage];
  const range = stageEnd - stageStart;
  const idx = carParts.length;
  const jitter = ((idx * 37) % 100) / 100;
  const start = stageStart + jitter * 0.55 * range;
  const partDur = 0.04 + (1 - jitter) * 0.05;
  node.userData.scrollStart = start;
  node.userData.scrollEnd = Math.min(stageEnd + 0.02, start + partDur);

  // Opacités cumulées (traversée du Group)
  node.traverse((o) => {
    if (o.isMesh && o.material && !Array.isArray(o.material)) {
      if (o.material.opacity === undefined) o.material.opacity = 1;
      o.userData._origOp = o.material.opacity;
    }
  });

  // État initial = caché
  node.position.copy(node.userData.finalPos).add(node.userData.fromOffset);
  node.visible = false;

  carParts.push(node);
  car.add(node);
  return node;
}

// ─────────────────────────────────────────────────────────────
// HELPERS de construction
// ─────────────────────────────────────────────────────────────
function box(w, h, d, mat, castShadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = castShadow;
  m.receiveShadow = false;
  return m;
}
function cyl(rT, rB, h, mat, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, h, seg), mat);
  m.castShadow = true;
  return m;
}
function torus(r, tube, mat, seg1 = 24, seg2 = 16) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, seg2, seg1), mat);
  m.castShadow = true;
  return m;
}

// ─────────────────────────────────────────────────────────────
// 1. CHASSIS — plate-forme + rails + poutres
// ─────────────────────────────────────────────────────────────
function buildChassis() {
  // Plate-forme principale
  const platform = box(4.0, 0.06, 1.7, M.chassis);
  platform.position.set(0, 0.18, 0);
  registerPart(platform, 'chassis', 'below', 3);

  // Rails latéraux
  for (const z of [-0.78, 0.78]) {
    const rail = box(4.0, 0.12, 0.10, M.chassis);
    rail.position.set(0, 0.25, z);
    registerPart(rail, 'chassis', 'below', 3);
  }

  // Cross beams
  for (const x of [-1.7, -0.6, 0.6, 1.7]) {
    const beam = box(0.08, 0.10, 1.6, M.chassis);
    beam.position.set(x, 0.25, 0);
    registerPart(beam, 'chassis', 'below', 3);
  }

  // Tunnel central
  const tunnel = box(1.8, 0.18, 0.30, M.chassis);
  tunnel.position.set(0, 0.40, 0);
  registerPart(tunnel, 'chassis', 'below', 2);

  // Firewall (paroi arrière cabine)
  const firewall = box(0.06, 0.55, 1.5, M.chassis);
  firewall.position.set(-0.55, 0.55, 0);
  registerPart(firewall, 'chassis', 'above', 3);
}

// ─────────────────────────────────────────────────────────────
// 2. SUSPENSION — amortisseurs + bras
// ─────────────────────────────────────────────────────────────
function buildSuspension() {
  const corners = [
    [ 1.40,  0.80, 'aboveFront'],
    [ 1.40, -0.80, 'aboveFront'],
    [-1.40,  0.80, 'aboveBack'],
    [-1.40, -0.80, 'aboveBack'],
  ];
  for (const [x, z, dir] of corners) {
    // Amortisseur
    const shock = cyl(0.045, 0.060, 0.40, M.chrome, 16);
    shock.position.set(x, 0.50, z);
    registerPart(shock, 'suspension', dir, 3);

    // Bras inférieur
    const arm = box(0.50, 0.04, 0.05, M.chassis);
    arm.position.set(x, 0.32, z * 0.6);
    arm.rotation.y = z > 0 ? -0.25 : 0.25;
    registerPart(arm, 'suspension', dir, 3);
  }
}

// ─────────────────────────────────────────────────────────────
// 3. POWERTRAIN — V8 biturbo mid-engine + boîte + échappements
// ─────────────────────────────────────────────────────────────
function buildPowertrain() {
  // Bloc moteur
  const block = box(0.95, 0.55, 0.85, M.engine);
  block.position.set(-1.00, 0.60, 0);
  registerPart(block, 'powertrain', 'above', 5);

  // 2× cylindres V (banks)
  for (const z of [-0.25, 0.25]) {
    const bank = box(0.85, 0.15, 0.28, M.engineRed);
    bank.position.set(-1.00, 0.85, z);
    bank.rotation.x = z > 0 ? -0.35 : 0.35;
    registerPart(bank, 'powertrain', 'above', 4);
  }

  // Intake plenum (au sommet)
  const intake = box(0.60, 0.12, 0.40, M.carbon);
  intake.position.set(-1.00, 0.98, 0);
  registerPart(intake, 'powertrain', 'above', 4);

  // 2× turbos
  for (const z of [-0.50, 0.50]) {
    const turbo = cyl(0.11, 0.11, 0.22, M.chrome, 24);
    turbo.rotation.z = Math.PI / 2;
    turbo.position.set(-1.00, 0.70, z);
    registerPart(turbo, 'powertrain', z > 0 ? 'right' : 'left', 4);
  }

  // Transmission (boîte de vitesses derrière le moteur)
  const trans = box(0.45, 0.35, 0.45, M.engine);
  trans.position.set(-1.60, 0.50, 0);
  registerPart(trans, 'powertrain', 'back', 4);

  // 4× embouts d'échappement (rear)
  for (const z of [-0.55, -0.20, 0.20, 0.55]) {
    const pipe = cyl(0.055, 0.055, 0.30, M.chrome, 16);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-2.10, 0.40, z);
    registerPart(pipe, 'powertrain', 'back', 3);
  }
}

// ─────────────────────────────────────────────────────────────
// 4. WHEELS — 4 roues, chaque roue = Group complet
// ─────────────────────────────────────────────────────────────
function buildWheel(x, z, label) {
  const wheel = new THREE.Group();
  wheel.position.set(x, 0.33, z);

  // Pneu (Torus)
  const tire = torus(0.32, 0.13, M.tire, 32, 16);
  tire.rotation.y = Math.PI / 2;
  wheel.add(tire);

  // Jante (Cylinder épais)
  const rim = cyl(0.22, 0.22, 0.20, M.rim, 32);
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);

  // 5 rayons
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const spoke = box(0.04, 0.32, 0.06, M.rim);
    spoke.rotation.z = angle;
    spoke.position.set(0, 0, 0);
    wheel.add(spoke);
  }

  // Centre jante (couronne)
  const center = cyl(0.07, 0.07, 0.22, M.chassis, 16);
  center.rotation.z = Math.PI / 2;
  wheel.add(center);

  // Disque de frein (à l'intérieur)
  const disc = cyl(0.18, 0.18, 0.025, M.brake, 32);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = z > 0 ? -0.05 : 0.05;
  wheel.add(disc);

  // Étrier de frein (rouge, sur le dessus)
  const caliper = box(0.10, 0.18, 0.06, M.caliper);
  caliper.position.set(z > 0 ? -0.04 : 0.04, 0.18, 0);
  wheel.add(caliper);

  wheel.userData.label = label;
  return wheel;
}

function buildWheels() {
  const wheels = [
    [ 1.40,  0.80, 'wheel-FR'],
    [ 1.40, -0.80, 'wheel-FL'],
    [-1.40,  0.80, 'wheel-RR'],
    [-1.40, -0.80, 'wheel-RL'],
  ];
  for (const [x, z, lbl] of wheels) {
    const w = buildWheel(x, z, lbl);
    registerPart(w, 'wheels', 'above', 5);
  }
}

// ─────────────────────────────────────────────────────────────
// 5. BODY SHELL — pare-chocs, capot, ailes, portes, toit, etc.
// ─────────────────────────────────────────────────────────────
function buildBody() {
  // Front bumper
  const fBumper = box(0.30, 0.32, 1.90, M.body);
  fBumper.position.set(1.95, 0.45, 0);
  registerPart(fBumper, 'bodyShell', 'aboveFront', 6);

  // Capot (front, hood)
  const hood = box(0.95, 0.10, 1.55, M.body);
  hood.position.set(1.05, 0.86, 0);
  hood.rotation.z = -0.06;
  registerPart(hood, 'bodyShell', 'above', 6);

  // Ailes avant (fenders)
  for (const z of [-0.85, 0.85]) {
    const fender = box(1.10, 0.42, 0.20, M.body);
    fender.position.set(1.10, 0.55, z);
    registerPart(fender, 'bodyShell', 'above', 5);
  }

  // Ailes arrière
  for (const z of [-0.85, 0.85]) {
    const rFender = box(1.10, 0.48, 0.20, M.body);
    rFender.position.set(-1.10, 0.57, z);
    registerPart(rFender, 'bodyShell', 'above', 5);
  }

  // Side skirts
  for (const z of [-0.92, 0.92]) {
    const skirt = box(2.20, 0.10, 0.08, M.carbon);
    skirt.position.set(0, 0.30, z);
    registerPart(skirt, 'bodyShell', 'above', 4);
  }

  // Pilier A (windshield posts)
  for (const z of [-0.78, 0.78]) {
    const pilA = box(0.06, 0.40, 0.05, M.body);
    pilA.position.set(0.55, 1.00, z);
    pilA.rotation.z = 0.45;
    registerPart(pilA, 'bodyShell', 'above', 4);
  }

  // Toit (roof)
  const roof = box(1.05, 0.05, 1.40, M.body);
  roof.position.set(0.05, 1.20, 0);
  registerPart(roof, 'bodyShell', 'above', 6);

  // Pilier C (rear posts)
  for (const z of [-0.78, 0.78]) {
    const pilC = box(0.06, 0.40, 0.05, M.body);
    pilC.position.set(-0.55, 1.00, z);
    pilC.rotation.z = -0.45;
    registerPart(pilC, 'bodyShell', 'above', 4);
  }

  // Capot moteur arrière (engine cover, partly glass)
  const engineCover = box(0.85, 0.08, 1.40, M.body);
  engineCover.position.set(-1.20, 1.00, 0);
  registerPart(engineCover, 'bodyShell', 'above', 5);

  // Rear bumper + diffuseur housing
  const rBumper = box(0.30, 0.38, 1.85, M.body);
  rBumper.position.set(-2.05, 0.50, 0);
  registerPart(rBumper, 'bodyShell', 'aboveBack', 5);

  // Rear deck panel (between rear fenders, behind engine cover)
  const rDeck = box(0.30, 0.06, 1.40, M.body);
  rDeck.position.set(-1.75, 0.85, 0);
  rDeck.rotation.z = -0.15;
  registerPart(rDeck, 'bodyShell', 'above', 4);
}

// ─────────────────────────────────────────────────────────────
// 6. DOORS — portes (animation pivot pour fermeture)
// ─────────────────────────────────────────────────────────────
function buildDoors() {
  for (const z of [-0.90, 0.90]) {
    const door = box(1.10, 0.55, 0.07, M.body);
    door.position.set(0.10, 0.70, z);
    registerPart(door, 'doors', z > 0 ? 'right' : 'left', 3.5);
  }
}

// ─────────────────────────────────────────────────────────────
// 7. GLASS — pare-brise + 2 vitres latérales + lunette
// ─────────────────────────────────────────────────────────────
function buildGlass() {
  // Pare-brise (incliné)
  const ws = box(0.04, 0.40, 1.40, M.glass);
  ws.position.set(0.60, 1.05, 0);
  ws.rotation.z = -0.55;
  registerPart(ws, 'glass', 'above', 4);

  // Vitres latérales
  for (const z of [-0.85, 0.85]) {
    const win = box(0.95, 0.30, 0.03, M.glass);
    win.position.set(0.05, 1.05, z);
    registerPart(win, 'glass', 'above', 3);
  }

  // Lunette arrière
  const rw = box(0.04, 0.30, 1.30, M.glass);
  rw.position.set(-0.55, 1.10, 0);
  rw.rotation.z = 0.50;
  registerPart(rw, 'glass', 'above', 4);
}

// ─────────────────────────────────────────────────────────────
// 8. LIGHTS — phares avant + feux arrière + DRL
// ─────────────────────────────────────────────────────────────
function buildLights() {
  // Phares avant (chrome boitier + lentille émissive)
  for (const z of [-0.60, 0.60]) {
    const housing = box(0.12, 0.14, 0.32, M.chrome);
    housing.position.set(1.98, 0.65, z);
    registerPart(housing, 'lights', 'front', 4);

    const lens = box(0.04, 0.10, 0.28, M.headlight);
    lens.position.set(2.05, 0.65, z);
    registerPart(lens, 'lights', 'front', 4);
  }

  // DRL strips (bandeau LED)
  for (const z of [-0.60, 0.60]) {
    const drl = box(0.04, 0.025, 0.28, M.headlight);
    drl.position.set(2.05, 0.78, z);
    registerPart(drl, 'lights', 'front', 3);
  }

  // Feux arrière
  for (const z of [-0.65, 0.65]) {
    const tail = box(0.10, 0.10, 0.30, M.tailLight);
    tail.position.set(-2.08, 0.72, z);
    registerPart(tail, 'lights', 'back', 4);
  }
}

// ─────────────────────────────────────────────────────────────
// 9. AERO — splitter + diffuseur + aileron
// ─────────────────────────────────────────────────────────────
function buildAero() {
  // Front splitter (carbone)
  const split = box(0.30, 0.04, 1.70, M.carbon);
  split.position.set(2.10, 0.28, 0);
  registerPart(split, 'aero', 'front', 4);

  // Rear diffuser (carbone, plusieurs ailettes)
  for (const z of [-0.50, -0.20, 0.20, 0.50]) {
    const fin = box(0.42, 0.08, 0.04, M.carbon);
    fin.position.set(-2.20, 0.28, z);
    fin.rotation.z = -0.30;
    registerPart(fin, 'aero', 'back', 4);
  }

  // Rear wing supports
  for (const z of [-0.45, 0.45]) {
    const sup = box(0.06, 0.22, 0.05, M.carbon);
    sup.position.set(-1.65, 1.18, z);
    registerPart(sup, 'aero', 'above', 4);
  }

  // Aileron blade
  const blade = box(0.55, 0.04, 1.10, M.carbon);
  blade.position.set(-1.65, 1.32, 0);
  registerPart(blade, 'aero', 'above', 4);
}

// ─────────────────────────────────────────────────────────────
// 10. DETAILS — rétros + poignées + badge
// ─────────────────────────────────────────────────────────────
function buildDetails() {
  // Rétroviseurs
  for (const z of [-1.00, 1.00]) {
    const mirror = box(0.18, 0.10, 0.20, M.body);
    mirror.position.set(0.85, 1.02, z);
    registerPart(mirror, 'details', 'above', 3);
  }

  // Poignées de porte (chrome)
  for (const z of [-0.94, 0.94]) {
    const handle = box(0.22, 0.04, 0.04, M.chrome);
    handle.position.set(0.05, 0.88, z);
    registerPart(handle, 'details', 'left', 3);
  }

  // Badge avant (Ferrari shield rectangle)
  const badge = box(0.10, 0.02, 0.20, M.chrome);
  badge.position.set(1.60, 0.90, 0);
  registerPart(badge, 'details', 'front', 3);

  // Plaque "F8 TRIBUTO" arrière
  const plate = box(0.04, 0.06, 0.50, M.chrome);
  plate.position.set(-2.07, 0.55, 0);
  registerPart(plate, 'details', 'back', 3);
}

// Construction complète
buildChassis();
buildSuspension();
buildPowertrain();
buildWheels();
buildBody();
buildDoors();
buildGlass();
buildLights();
buildAero();
buildDetails();

console.log(`Voiture procédurale : ${carParts.length} pièces animées`);

// Hide loader
if (loaderEl) {
  loaderEl.style.opacity = '0';
  setTimeout(() => { if (loaderEl) loaderEl.style.display = 'none'; }, 600);
}

// ─────────────────────────────────────────────────────────────
// Post-processing pipeline
// ─────────────────────────────────────────────────────────────
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloom = new UnrealBloomPass(new THREE.Vector2(1024, 768), 0.55, 0.9, 0.78);
composer.addPass(bloom);

const ChromaticShader = {
  uniforms: { tDiffuse: { value: null }, uAmount: { value: 0.0010 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uAmount; varying vec2 vUv;
    void main(){
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec2 off = d * uAmount * r2 * 4.0;
      float r = texture2D(tDiffuse, vUv + off).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - off).b;
      gl_FragColor = vec4(r, g, b, 1.0);
    }`,
};
composer.addPass(new ShaderPass(ChromaticShader));

const VignetteShader = {
  uniforms: { tDiffuse: { value: null }, uOffset: { value: 1.35 }, uDarkness: { value: 0.30 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uOffset; uniform float uDarkness; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 uv = (vUv - 0.5) * uOffset;
      float v = smoothstep(0.85, 0.2, 1.0 - dot(uv, uv));
      c.rgb *= mix(1.0, v, uDarkness);
      gl_FragColor = c;
    }`,
};
composer.addPass(new ShaderPass(VignetteShader));

composer.addPass(new OutputPass());

// ─────────────────────────────────────────────────────────────
// Resize
// ─────────────────────────────────────────────────────────────
function resize() {
  const stage = canvas.parentElement;
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ─────────────────────────────────────────────────────────────
// Camera multi-shots (damped)
// ─────────────────────────────────────────────────────────────
const track = document.querySelector('.genesis-track');
function getScrollProgress() {
  if (!track) return 0;
  const rect = track.getBoundingClientRect();
  const viewH = window.innerHeight;
  const scrollable = rect.height - viewH;
  if (scrollable <= 0) return 0;
  return clamp01(-rect.top / scrollable);
}

const _camPosTmp = new THREE.Vector3();
const _camTargetTmp = new THREE.Vector3();

function sampleCamera(scroll) {
  let i = SHOTS.findIndex(s => scroll >= s.start && scroll <= s.end);
  if (i === -1) i = scroll < SHOTS[0].start ? 0 : SHOTS.length - 1;
  const a = SHOTS[i];
  const b = SHOTS[Math.min(i + 1, SHOTS.length - 1)];
  const tRaw = invLerp(a.start, a.end, scroll);
  const easeFn = Easing[a.easing] || Easing.easeInOutCubic;
  const t = easeFn(tRaw);
  _camPosTmp.copy(a.posV).lerp(b.posV, t);
  _camTargetTmp.copy(a.targetV).lerp(b.targetV, t);
  const fov = a.fov + (b.fov - a.fov) * t;
  return { pos: _camPosTmp, target: _camTargetTmp, fov, shotIndex: i };
}

const smoothedPos = new THREE.Vector3().copy(SHOTS[0].posV);
const smoothedTarget = new THREE.Vector3().copy(SHOTS[0].targetV);
let smoothedFov = SHOTS[0].fov;
const shakeOffset = new THREE.Vector3();

const cheapNoise = (t, seed) => Math.sin(t * seed) * Math.cos(t * seed * 1.37);
function updateShake(time, scroll) {
  const heroIntensity = smoothstep(0.52, 0.62, scroll) * (1 - smoothstep(0.78, 0.86, scroll)) * 0.025;
  const finalBreath = smoothstep(0.86, 0.94, scroll) * 0.006;
  const intensity = heroIntensity + finalBreath;
  shakeOffset.set(
    cheapNoise(time, 11.1) * intensity,
    cheapNoise(time, 7.3) * intensity,
    cheapNoise(time, 5.9) * intensity * 0.5,
  );
}

let breathT = 0;
function fovBreath(dt) {
  breathT += dt;
  return Math.sin(breathT * 0.6) * 0.3;
}

function updateCamera(scroll, dt) {
  const s = sampleCamera(scroll);
  const k = 1 - Math.exp(-dt * 8);
  smoothedPos.lerp(s.pos, k);
  smoothedTarget.lerp(s.target, k);
  smoothedFov += (s.fov - smoothedFov) * k;

  camera.position.copy(smoothedPos).add(shakeOffset);
  camera.lookAt(smoothedTarget);
  camera.fov = smoothedFov + fovBreath(dt);
  camera.updateProjectionMatrix();
  return s.shotIndex;
}

// ─────────────────────────────────────────────────────────────
// Animation des pièces : chaque pièce du registre s'assemble
// individuellement au scroll
// ─────────────────────────────────────────────────────────────
function updateAssembly(p) {
  for (const node of carParts) {
    const sP = node.userData.scrollStart;
    const eP = node.userData.scrollEnd;

    if (p < sP - 0.005) {
      node.visible = false;
      continue;
    }
    node.visible = true;

    const tRaw = (p - sP) / (eP - sP);
    const t = Easing.easeOutQuart(clamp01(tRaw));

    // Position lerp depuis (final + offset) vers final
    const fp = node.userData.finalPos;
    const fo = node.userData.fromOffset;
    node.position.x = fp.x + fo.x * (1 - t);
    node.position.y = fp.y + fo.y * (1 - t);
    node.position.z = fp.z + fo.z * (1 - t);

    // Fade-in opacité (traverser le Group)
    const opa = clamp01(t * 1.4);
    node.traverse((o) => {
      if (o.isMesh && o.material && !Array.isArray(o.material)) {
        o.material.opacity = (o.userData._origOp ?? 1) * opa;
      }
    });
  }
}

// ─────────────────────────────────────────────────────────────
// UI captions / progress
// ─────────────────────────────────────────────────────────────
const captionTitles = document.querySelectorAll('.caption-title');
const captionBodies = document.querySelectorAll('.caption-body');
const stepNum = document.querySelector('.caption-step .step-num');
const progressFill = document.querySelector('.progress-fill');
const progressDots = document.querySelectorAll('.progress-steps .dot');
let lastShot = -1;

function updateUI(shotIndex, scrollProgress) {
  if (shotIndex !== lastShot) {
    lastShot = shotIndex;
    captionTitles.forEach((t, i) => t.classList.toggle('hidden', i !== shotIndex));
    captionBodies.forEach((t, i) => t.classList.toggle('hidden', i !== shotIndex));
    if (stepNum) stepNum.textContent = String(shotIndex + 1).padStart(2, '0');
    progressDots.forEach((d, i) => d.classList.toggle('active', i <= shotIndex));
  }
  if (progressFill) progressFill.style.right = `${(1 - scrollProgress) * 100}%`;
}

// ─────────────────────────────────────────────────────────────
// Render loop
// ─────────────────────────────────────────────────────────────
const clock = new THREE.Clock();

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = performance.now() * 0.001;
  const p = getScrollProgress();

  updateShake(time, p);
  const shotIndex = updateCamera(p, dt);
  updateAssembly(p);
  updateUI(shotIndex, p);

  composer.render();

  requestAnimationFrame(tick);
}
tick();

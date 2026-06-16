// ──────────────────────────────────────────────────────────────────────
// FERRARI F8 TRIBUTO — Vrai modèle GLB, scroll-driven assembly
// 51 meshes nommés, 7 stages de révélation, 8 shots caméra cinéma
// ──────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLTFLoader }       from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader }      from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader }       from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer }   from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass }       from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass }  from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass }       from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass }       from 'three/addons/postprocessing/ShaderPass.js';

// ─── helpers ───────────────────────────────────────────────────────────
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp  = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, t) => {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const easeOutQuart    = t => 1 - (1 - t) ** 4;
const easeInOutCubic  = t => t < 0.5 ? 4*t*t*t : 1 - (-2*t+2)**3/2;

// ─── renderer ──────────────────────────────────────────────────────────
const canvas   = document.getElementById('three-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping         = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;
renderer.outputColorSpace    = THREE.SRGBColorSpace;
renderer.shadowMap.enabled   = true;
renderer.shadowMap.type      = THREE.PCFSoftShadowMap;

// ─── scene & camera ────────────────────────────────────────────────────
const scene  = new THREE.Scene();
scene.background = new THREE.Color(0x080808);
scene.fog = new THREE.Fog(0x080808, 14, 30);

const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 80);
camera.position.set(4.5, 1.6, 4.5);
camera.lookAt(0, 0.4, 0);

// ─── lights ────────────────────────────────────────────────────────────
scene.add(new THREE.AmbientLight(0xfff0e0, 0.14));

const keyLight = new THREE.DirectionalLight(0xfff5e0, 1.5);
keyLight.position.set(-3.5, 5, 3);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
Object.assign(keyLight.shadow.camera, { near:0.5, far:20, left:-5, right:5, top:5, bottom:-5 });
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x8899cc, 0.35);
fillLight.position.set(5, 2, -2);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xff1a00, 0.45);
rimLight.position.set(0, 4, -7);
scene.add(rimLight);

scene.add(new THREE.HemisphereLight(0x0a0a0a, 0x111111, 0.18));

// Ground plane (glossy dark concrete)
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: 0.85, metalness: 0.15 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ─── post-processing ───────────────────────────────────────────────────
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

// Threshold haut + strength faible : seuls les émissifs (LEDs, feux) glow,
// la carrosserie ne "crame" plus
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.45, 0.92);
composer.addPass(bloom);

// Chromatic aberration
const chromaPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, amount: { value: 0.0010 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float amount; varying vec2 vUv;
    void main(){
      vec2 d=(vUv-.5)*amount;
      float r=texture2D(tDiffuse,vUv-d).r;
      float g=texture2D(tDiffuse,vUv   ).g;
      float b=texture2D(tDiffuse,vUv+d).b;
      gl_FragColor=vec4(r,g,b,1.);
    }`
});
composer.addPass(chromaPass);

// Vignette
const vigPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, strength: { value: 0.45 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float strength; varying vec2 vUv;
    void main(){
      vec4 c=texture2D(tDiffuse,vUv);
      float d=length(vUv-.5)*1.65;
      gl_FragColor=vec4(c.rgb*(1.-d*d*strength),c.a);
    }`
});
composer.addPass(vigPass);
composer.addPass(new OutputPass());

// ─── reveal stages ─────────────────────────────────────────────────────
// Keyword list: mesh name must INCLUDE one of these (case-insensitive)
// fromY: vertical offset meshes start from (positive=above, negative=below)
const STAGES = [
  // Stage 1 — L'ossatura : carrosserie brute + structure
  { keys:['body','metal','plastic'],       start:0.08, end:0.22, fromY: 1.6  },
  // Stage 2 — Il cuore : habitacle + volant
  { keys:['interior','leather','carpet','steering'], start:0.21, end:0.34, fromY: 0.7  },
  // Stage 3 — L'appoggio : roues, pneus, freins, jantes, écrous
  { keys:['wheel','rim','tire','brake','nuts','centre'], start:0.33, end:0.48, fromY:-0.9  },
  // Stage 4 — La caduta : chrome, trim, carbon
  { keys:['chrome','trim','carbon'],       start:0.46, end:0.60, fromY: 0.4  },
  // Stage 5 — Il cavallino : optiques
  { keys:['leds','lights','light'],        start:0.58, end:0.70, fromY: 0.0  },
  // Stage 6 — La coda : détails (grilles, essuie-glaces, accents couleur)
  { keys:['grills','wipers','yellow','blue'], start:0.68, end:0.80, fromY:-0.2  },
  // Stage 7 — Eccola : vitrages (en dernier = sur le dessus visuellement)
  { keys:['glass'],                         start:0.78, end:0.93, fromY: 0.15 },
];

// After load, populated with arrays of { mesh, finalY, fromY }
const stageMeshes = STAGES.map(() => []);

function stageForMesh(name) {
  const n = name.toLowerCase();
  for (let i = 0; i < STAGES.length; i++) {
    if (STAGES[i].keys.some(k => n.includes(k))) return i;
  }
  return -1; // non assigné → toujours visible
}

// ─── camera orbit ──────────────────────────────────────────────────────
// Orbit radius/height driven by scroll progress p (0-1)
// Angle goes: front-right → sweeps left (side) → rear → front hero
const R = 4.4;

function camStateAt(p) {
  let angle, h, ty, fov;

  if (p < 0.13) {
    // Ouverture : plan large front-right statique
    angle = lerp(0.72, 0.58, p / 0.13);
    h     = lerp(1.7,  1.4,  p / 0.13);
    ty = 0.5; fov = 38;
  } else if (p < 0.40) {
    // Sweep vers l'arrière droit
    const t = easeInOutCubic((p - 0.13) / 0.27);
    angle = lerp(0.58, -0.9, t);
    h     = lerp(1.4,  1.65, t);
    ty = lerp(0.5, 0.55, t); fov = lerp(38, 35, t);
  } else if (p < 0.62) {
    // Arrière → côté gauche (flanc conducteur)
    const t = easeInOutCubic((p - 0.40) / 0.22);
    angle = lerp(-0.9, -2.0, t);
    h     = lerp(1.65, 1.2, t);
    ty = 0.5; fov = lerp(35, 37, t);
  } else if (p < 0.80) {
    // Côté gauche → avant-gauche
    const t = easeInOutCubic((p - 0.62) / 0.18);
    angle = lerp(-2.0, -(Math.PI - 0.35), t);
    h     = lerp(1.2,  1.5,  t);
    ty = lerp(0.5, 0.42, t); fov = lerp(37, 38, t);
  } else {
    // Reveal final : face avant, on recule légèrement
    const t = easeOutQuart((p - 0.80) / 0.20);
    angle = lerp(-(Math.PI - 0.35), -(Math.PI - 0.18), t);
    h     = lerp(1.5, 1.75, t);
    ty = lerp(0.42, 0.38, t); fov = lerp(38, 34, t);
  }

  return {
    x:  Math.sin(angle) * R,
    y:  h,
    z:  Math.cos(angle) * R,
    ty, fov
  };
}

// ─── caption sync ──────────────────────────────────────────────────────
const CAPTION_BREAKS = [0, 0.08, 0.22, 0.36, 0.50, 0.64, 0.75, 0.85];
let currentCap = 0;

const capTitles  = document.querySelectorAll('.caption-title');
const capBodies  = document.querySelectorAll('.caption-body');
const stepNum    = document.querySelector('.step-num');
const progressFill = document.querySelector('.progress-fill');
const progressDots = document.querySelectorAll('.progress-steps .dot');

function syncCaptions(p) {
  let cap = 0;
  for (let i = CAPTION_BREAKS.length - 1; i >= 0; i--) {
    if (p >= CAPTION_BREAKS[i]) { cap = i; break; }
  }
  if (cap !== currentCap) {
    currentCap = cap;
    capTitles.forEach((el, i) => el.classList.toggle('hidden', i !== cap));
    capBodies.forEach((el, i)  => el.classList.toggle('hidden', i !== cap));
    progressDots.forEach((d, i) => d.classList.toggle('active', i === cap));
    if (stepNum) stepNum.textContent = String(cap + 1).padStart(2, '0');
  }
  if (progressFill) progressFill.style.transform = `scaleX(${p})`;
}

// ─── scroll tracking ───────────────────────────────────────────────────
let scrollP = 0;
const genesis = document.getElementById('genesis');

function readScroll() {
  if (!genesis) return;
  const rect  = genesis.getBoundingClientRect();
  const total = genesis.offsetHeight - window.innerHeight;
  scrollP = clamp(-rect.top / total, 0, 1);
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

// ─── load HDRI + GLB ───────────────────────────────────────────────────
let modelReady = false;
const loaderEl = document.getElementById('three-loader');
const loaderSpan = loaderEl ? loaderEl.querySelector('span') : null;

new RGBELoader().load('assets/hdri/studio.hdr', hdr => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdr;
});

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

gltfLoader.load(
  'assets/models/ferrari.glb',

  // ── onLoad ──
  gltf => {
    const model = gltf.scene;

    // Center and scale
    const box    = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size   = box.getSize(new THREE.Vector3());
    const scale  = 4.6 / Math.max(size.x, size.z);
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    scene.add(model);

    // Assign meshes to stages + override materials
    model.traverse(child => {
      if (!child.isMesh) return;
      child.castShadow = child.receiveShadow = true;

      // Clone material(s) for independent opacity control
      if (Array.isArray(child.material)) {
        child.material = child.material.map(m => m.clone());
      } else {
        child.material = child.material.clone();
      }

      const n    = child.name.toLowerCase();
      const mats = Array.isArray(child.material) ? child.material : [child.material];

      // Atténuer les reflets de l'environnement studio (sinon tout brille / délave)
      mats.forEach(m => { if (m.envMapIntensity !== undefined) m.envMapIntensity = 0.4; });

      // Body → Rosso Corsa profond (moins métallique = couleur plus pleine, moins "miroir")
      if (n === 'body') {
        mats.forEach(m => {
          m.color     = new THREE.Color(0xb00d20);
          m.metalness = 0.55;
          m.roughness = 0.28;
          m.envMapIntensity = 0.55;
          if (m.clearcoat !== undefined) { m.clearcoat = 1; m.clearcoatRoughness = 0.12; }
        });
      }

      // Glass → semi-transparent dark tint
      if (n === 'glass') {
        mats.forEach(m => {
          m.color     = new THREE.Color(0x1a2233);
          m.roughness = 0.04;
          m.metalness = 0.05;
          m.transparent = true;
          m.opacity   = 0.28;
        });
      }

      // LEDs → emissive (calmé pour éviter le halo)
      if (n === 'leds') {
        mats.forEach(m => { m.emissive = new THREE.Color(0xffd080); m.emissiveIntensity = 1.2; });
      }
      if (n === 'lights_red') {
        mats.forEach(m => { m.emissive = new THREE.Color(0xff1a00); m.emissiveIntensity = 0.9; });
      }

      const stageIdx = stageForMesh(child.name);

      if (stageIdx !== -1) {
        // Hide until its stage arrives
        mats.forEach(m => {
          if (n !== 'glass') { m.transparent = true; m.opacity = 0; m.depthWrite = false; }
          else { m.opacity = 0; } // glass already transparent
        });
        const finalY   = child.position.y;
        const fromOff  = STAGES[stageIdx].fromY;
        child.position.y += fromOff;
        stageMeshes[stageIdx].push({ mesh: child, finalY, fromOff });
      }
    });

    if (loaderEl) loaderEl.style.display = 'none';
    modelReady = true;
  },

  // ── onProgress ──
  xhr => {
    if (loaderSpan && xhr.total) {
      const pct = Math.round((xhr.loaded / xhr.total) * 100);
      loaderSpan.textContent = `Caricamento... ${pct}%`;
    }
  },

  // ── onError ──
  err => {
    console.error('GLB load error:', err);
    if (loaderSpan) loaderSpan.textContent = 'Errore caricamento modello.';
  }
);

// ─── resize ────────────────────────────────────────────────────────────
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (renderer.domElement.width !== w || renderer.domElement.height !== h) {
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}

// ─── main loop ─────────────────────────────────────────────────────────
let dampP = 0;
const CAM_DAMP = 0.055;

function tick() {
  requestAnimationFrame(tick);
  resize();

  dampP += (scrollP - dampP) * CAM_DAMP;
  const p = dampP;

  syncCaptions(p);

  if (modelReady) {
    // Reveal stages
    for (let i = 0; i < STAGES.length; i++) {
      const { start, end } = STAGES[i];
      const raw   = smoothstep(start, end, p);
      const eased = easeOutQuart(raw);

      for (const item of stageMeshes[i]) {
        const { mesh, finalY, fromOff } = item;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

        mats.forEach(m => {
          // Glass has its own base opacity
          m.opacity = mesh.name.toLowerCase() === 'glass'
            ? eased * 0.28
            : eased;
        });

        mesh.position.y = lerp(finalY + fromOff, finalY, eased);
      }
    }

    // Camera orbit
    const cs = camStateAt(p);
    camera.position.x += (cs.x - camera.position.x) * 0.038;
    camera.position.y += (cs.y - camera.position.y) * 0.038;
    camera.position.z += (cs.z - camera.position.z) * 0.038;
    camera.fov += (cs.fov - camera.fov) * 0.06;
    camera.updateProjectionMatrix();
    camera.lookAt(0, cs.ty, 0);
  }

  composer.render();
}

tick();

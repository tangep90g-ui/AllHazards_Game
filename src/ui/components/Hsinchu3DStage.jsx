import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RotateCcw, CloudRain, Sun, Sunset, Megaphone, Compass, Camera } from 'lucide-react';
import { useSkin } from '../theme/SkinContext';

// ============================================================================
// Blender 5.2 Turbo GLB Asset Loader — Scenario-Scoped Lazy Load + Preload Cache
// ============================================================================
const CORE_MODEL_KEYS = [
  'ambulance',
  'fire_truck',
  'icp_van',
  'tarp',
  'tree',
  'triage_tent',
  'decon_tent',
  'road_barrier',
  'stretcher',
  'traffic_cone',
  'body_sheet',
  'zone_flag',
  'firefighter_rigged',
  'patient_rigged',
  'patient_female',
  'patient_elderly',
  'patient_child',
  'emt_rigged'
];

const SCENARIO_EXTRA_KEYS = {
  scenario_collapse: ['shophouse', 'scooter', 'rubble_pile'],
  scenario_train: ['bg_qianjia_station', 'train_coach', 'rubble_pile'],
  scenario_chemical: ['bg_hsp_fab', 'hazmat_cluster'],
  scenario_stadium: ['bg_hsinchu_stadium', 'rubble_pile'],
  scenario_pileup: ['bg_freeway_gantry', 'train_coach', 'sedan_car', 'rubble_pile']
};

// Small ground props already have baked contact shadows -> skip shadow-map pass for 60FPS!
const NO_SHADOW_KEYS = new Set(['traffic_cone', 'zone_flag', 'body_sheet', 'tarp', 'stretcher']);

// Deterministic diverse Taiwan MCI demographics (男女老少)
function getPatientDemographic(patientId) {
  const h = (patientId * 37 + 13) % 100;
  if (h < 32) return 'male';
  if (h < 64) return 'female';
  if (h < 86) return 'elderly';
  return 'child';
}

const DEMOGRAPHIC_SHIRTS = {
  male: [0x0f766e, 0x3b5998, 0x475569, 0x3f6212, 0x1e3a8a, 0x7f1d1d],
  female: [0xf472b6, 0xa78bfa, 0x38bdf8, 0xfef3c7, 0x34d399, 0xe11d48],
  elderly: [0xd6c7b2, 0x881337, 0x64748b, 0x4d7c0f, 0x334155, 0x78716c],
  child: [0xfacc15, 0x0ea5e9, 0x22c55e, 0xf97316, 0xec4899, 0x6366f1]
};

// 5 Permanent Fixed Ambulance Parking Bays (Center-out allocation so parked units NEVER crab-slide!)
const FIXED_BAY_X = [-6.9, -3.45, 0.0, 3.45, 6.9];
const BAY_ALLOC_ORDER = [2, 1, 3, 0, 4];

const modelAssetCache = new Map();
const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();

let pbrTexCachePromise = null;
function loadPolyHavenPBR() {
  if (pbrTexCachePromise) return pbrTexCachePromise;
  const loadTex = (url, repeatX, repeatY, isSRGB = false) =>
    new Promise((resolve) => {
      texLoader.load(
        url,
        (t) => {
          t.wrapS = THREE.RepeatWrapping;
          t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(repeatX, repeatY);
          t.anisotropy = 4;
          if (isSRGB) t.colorSpace = THREE.SRGBColorSpace;
          resolve(t);
        },
        undefined,
        () => resolve(null)
      );
    });

  pbrTexCachePromise = Promise.all([
    loadTex('/textures/asphalt_diff.jpg', 9, 9, true),
    loadTex('/textures/asphalt_nor.jpg', 9, 9, false),
    loadTex('/textures/asphalt_rough.jpg', 9, 9, false),
    loadTex('/textures/fabric_nor.jpg', 5, 5, false),
    loadTex('/textures/fabric_rough.jpg', 5, 5, false)
  ]).then(([asphaltDiff, asphaltNor, asphaltRough, fabricNor, fabricRough]) => ({
    asphaltDiff,
    asphaltNor,
    asphaltRough,
    fabricNor,
    fabricRough
  }));
  return pbrTexCachePromise;
}

function loadSingleModel(key) {
  if (modelAssetCache.has(key)) return modelAssetCache.get(key);
  const castShad = !NO_SHADOW_KEYS.has(key);
  const p = new Promise((resolve) => {
    gltfLoader.load(
      `/models/realistic/${key}.glb`,
      (gltf) => {
        gltf.scene.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = castShad;
            child.receiveShadow = true;
          }
        });
        resolve({ key, scene: gltf.scene, anims: gltf.animations || [] });
      },
      undefined,
      (err) => {
        console.warn(`[AllHazards 3D] Failed to load /models/realistic/${key}.glb`, err);
        resolve({ key, scene: null, anims: [] });
      }
    );
  });
  modelAssetCache.set(key, p);
  return p;
}

/**
 * Load ONLY Core + Active Scenario GLB assets (cuts initial download & parse time massively!)
 */
function loadScenarioKit(scenarioId = 'scenario_collapse') {
  const extras = SCENARIO_EXTRA_KEYS[scenarioId] || SCENARIO_EXTRA_KEYS.scenario_collapse;
  const keys = Array.from(new Set([...CORE_MODEL_KEYS, ...extras]));
  return Promise.all(keys.map((k) => loadSingleModel(k))).then((items) => {
    const kit = { _anims: {} };
    items.forEach(({ key, scene, anims }) => {
      if (scene) {
        kit[key] = scene;
        kit._anims[key] = anims;
      }
    });
    return kit;
  });
}

/**
 * Background preloader invoked right on the Launch Lobby so tapping "出發" enters 3D instantaneously!
 */
export function preloadScenarioAssets(scenarioId = 'scenario_collapse') {
  loadPolyHavenPBR();
  return loadScenarioKit(scenarioId);
}

function cloneModel(template) {
  if (!template) return new THREE.Group();
  const clone = template.clone(true);
  clone.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return clone;
}

/**
 * Instantiate an independently animated SkinnedMesh actor from a rigged Blender GLB.
 * Uses SkeletonUtils.clone() so every clone owns its own live Skeleton + AnimationMixer!
 */
function createRiggedActor(templateScene, clips = [], initialClip = 'Idle', opts = {}) {
  if (!templateScene) {
    return {
      model: new THREE.Group(),
      mixer: null,
      actions: {},
      fadeTo: () => {},
      getCurrent: () => null
    };
  }

  const model = SkeletonUtils.clone(templateScene);
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      // Prevent frustum culling from hiding SkinnedMeshes whose animated pose moves outside rest bbox!
      if (child.isSkinnedMesh) child.frustumCulled = false;
      if (opts.shirtHex && child.material?.name?.includes('PatientShirt')) {
        child.material = child.material.clone();
        child.material.color.setHex(opts.shirtHex);
      }
    }
  });

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  (clips || []).forEach((clip) => {
    const act = mixer.clipAction(clip);
    act.setLoop(THREE.LoopRepeat, Infinity);
    actions[clip.name] = act;
  });

  let currentClip = null;
  const fadeTo = (clipName, duration = 0.2, timeScale = 1.0) => {
    const next = actions[clipName];
    if (!next) return;
    if (currentClip === clipName) {
      next.timeScale = timeScale;
      return;
    }
    const prev = currentClip ? actions[currentClip] : null;
    next.reset();
    next.enabled = true;
    next.setEffectiveTimeScale(timeScale);
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, duration, false);
    }
    currentClip = clipName;
  };

  if (actions[initialClip]) {
    const act = actions[initialClip];
    act.reset().play();
    // Stagger phase slightly so crowds don't breathe/step in eerie robot lockstep
    act.time = Math.random() * Math.max(0.1, act.getClip().duration);
    currentClip = initialClip;
    mixer.update(0); // Evaluate initial pose immediately on frame 0 (ZERO rest A-pose flash!)
  }

  return {
    model,
    mixer,
    actions,
    fadeTo,
    getCurrent: () => currentClip
  };
}

// ============================================================================
// Soft Baked Contact Shadow (AO Decal under vehicles, tents & humans!)
// ============================================================================
let sharedShadowTex = null;
function getContactShadowTexture() {
  if (sharedShadowTex) return sharedShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  sharedShadowTex = new THREE.CanvasTexture(c);
  return sharedShadowTex;
}

function createContactShadow(w, d, opacity = 0.65) {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.022;
  return mesh;
}

// ============================================================================
// Taiwanese Street Markings Overlay (Transparent over Real Poly Haven Asphalt!)
// ============================================================================
function createRoadMarkingsTexture(isClay = false) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');

  if (isClay) {
    // Smooth warm charcoal road for Clay style
    ctx.fillStyle = '#4c515b';
    ctx.fillRect(0, 0, 1024, 1024);
  } else {
    // Transparent canvas so real Poly Haven PBR asphalt grain & cracks shine right through!
    ctx.clearRect(0, 0, 1024, 1024);
    // Subtle dark road wear vignette along traffic lanes
    const laneGrad = ctx.createLinearGradient(0, 130, 0, 1024);
    laneGrad.addColorStop(0, 'rgba(12, 14, 18, 0.28)');
    laneGrad.addColorStop(0.5, 'rgba(18, 20, 24, 0.14)');
    laneGrad.addColorStop(1, 'rgba(12, 14, 18, 0.24)');
    ctx.fillStyle = laneGrad;
    ctx.fillRect(0, 132, 1024, 892);
  }

  // North Sidewalk Concrete Apron
  ctx.fillStyle = isClay ? '#d8c9b4' : 'rgba(132, 128, 120, 0.92)';
  ctx.fillRect(0, 0, 1024, 132);
  ctx.strokeStyle = isClay ? 'rgba(120, 96, 72, 0.18)' : 'rgba(35, 34, 32, 0.32)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 1024; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 132);
    ctx.stroke();
  }
  // Red no-parking curb paint (slightly weathered in realistic mode)
  ctx.fillStyle = isClay ? '#ef4444' : 'rgba(195, 36, 32, 0.88)';
  ctx.fillRect(0, 130, 1024, 9);

  // Double yellow road divider line down center
  ctx.fillStyle = isClay ? '#facc15' : 'rgba(222, 168, 22, 0.88)';
  ctx.fillRect(499, 146, 8, 558);
  ctx.fillRect(517, 146, 8, 558);

  // White zebra crosswalks (Left, Right & Staging boundary)
  ctx.fillStyle = isClay ? 'rgba(255, 251, 240, 0.94)' : 'rgba(232, 234, 236, 0.80)';
  for (let y = 185; y < 650; y += 52) {
    ctx.fillRect(46, y, 100, 26);
    ctx.fillRect(878, y, 100, 26);
  }
  for (let x = 155; x < 870; x += 44) {
    ctx.fillRect(x, 666, 22, 46);
  }

  // Foreground Yellow Cross-Hatched Keep-Clear Staging Box (網狀線)
  ctx.save();
  ctx.strokeStyle = isClay ? 'rgba(250, 204, 21, 0.88)' : 'rgba(224, 170, 24, 0.78)';
  ctx.lineWidth = isClay ? 9 : 7;
  ctx.strokeRect(110, 728, 804, 248);
  ctx.beginPath();
  ctx.rect(110, 728, 804, 248);
  ctx.clip();
  for (let x = -240; x < 1200; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 728);
    ctx.lineTo(x + 250, 976);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 250, 728);
    ctx.lineTo(x, 976);
    ctx.stroke();
  }
  ctx.restore();

  // Tire skid marks + oil grime (realistic mode)
  if (!isClay) {
    ctx.strokeStyle = 'rgba(12, 14, 16, 0.56)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(150, 290);
    ctx.quadraticCurveTo(310, 305, 420, 195);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(166, 316);
    ctx.quadraticCurveTo(324, 332, 438, 214);
    ctx.stroke();
  }

  // Iron Manhole covers
  [
    [512, 412],
    [230, 580],
    [790, 520]
  ].forEach(([mx, my]) => {
    ctx.fillStyle = isClay ? '#3f454f' : '#26292e';
    ctx.beginPath();
    ctx.arc(mx, my, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSignboardTexture(text, subtext, bgHex, fgHex = '#ffffff', accentHex = '#fde047', weathered = false) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.fillStyle = fgHex;
  ctx.font = '900 56px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, subtext ? 82 : 102);
  if (subtext) {
    ctx.fillStyle = accentHex;
    ctx.font = '800 28px "PingFang TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(subtext, 256, 128);
  }
  if (weathered) {
    // Subtle aged urban rain-streak patina on real Taiwanese storefront signs
    const g = ctx.createLinearGradient(0, 0, 0, 160);
    g.addColorStop(0, 'rgba(0,0,0,0.22)');
    g.addColorStop(0.4, 'rgba(0,0,0,0.0)');
    g.addColorStop(1, 'rgba(0,0,0,0.26)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 160);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeVerticalSignTexture(chars, bgHex, fgHex = '#ffffff', weathered = false) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 384);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 116, 372);
  ctx.fillStyle = fgHex;
  ctx.font = '900 58px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [...chars].slice(0, 4).forEach((ch, idx) => {
    ctx.fillText(ch, 64, 62 + idx * 86);
  });
  if (weathered) {
    ctx.fillStyle = 'rgba(18, 16, 14, 0.16)';
    ctx.fillRect(0, 0, 128, 384);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Mirrored "119" Front Hood Decal Texture (Authentic Taiwan Ambulance Signature!)
 */
let sharedHood119Tex = null;
function getMirrored119Texture() {
  if (sharedHood119Tex) return sharedHood119Tex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  ctx.save();
  ctx.translate(128, 92);
  ctx.scale(-1, 1);
  ctx.fillStyle = '#b91c1c';
  ctx.font = '900 88px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('119', 0, 0);
  ctx.restore();
  sharedHood119Tex = new THREE.CanvasTexture(c);
  sharedHood119Tex.colorSpace = THREE.SRGBColorSpace;
  return sharedHood119Tex;
}

/**
 * Triage Tarp Stencil Texture (Right-side up! flipY = true matches Blender UV v=1 at North/+Y!)
 */
function makeTriageTarpTexture(bgHex, borderHex, title, subtitle, textHex = '#ffffff', isClay = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 512);

  if (!isClay) {
    // Realistic weathered tarp fabric folds & subtle outdoor grime!
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 512; i += 10) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 10 + (i % 3) * 4;
      ctx.beginPath();
      ctx.moveTo(0, i * 30);
      ctx.bezierCurveTo(160, i * 30 + 16, 350, i * 30 - 16, 512, i * 30);
      ctx.stroke();
    }
    // Subtle corner dust/wear around sandbag edges
    const vig = ctx.createRadialGradient(256, 256, 140, 256, 256, 360);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 512, 512);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 8;
    ctx.setLineDash([18, 12]);
    ctx.strokeRect(24, 24, 464, 464);
    ctx.setLineDash([]);
  }

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = isClay ? 18 : 14;
  ctx.strokeRect(8, 8, 496, 496);

  // Crisp Traditional Chinese Priority Stencil at Top-Left & Top-Right (just like reference!)
  ctx.fillStyle = textHex;
  ctx.font = '900 58px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, 34, 78);

  ctx.font = '800 28px "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.globalAlpha = 0.92;
  ctx.fillText(subtitle, 34, 120);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.flipY = false; // Blender glTF UV export uses top-left origin -> flipY=false puts Chinese text RIGHT-SIDE UP at North!
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawCircularPatientMarker(canvas, patient, isSelected, isClay = false, role = 'TRIAGE') {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 160, 160);

  const hp = Math.max(0, Math.min(100, patient.hp ?? 100));
  const status = patient.status;

  let coreBg = '#0284c7';
  let symbol = '?';

  if (status === 'unknown') {
    coreBg = '#0284c7';
    symbol = '?';
  } else if (status === 'black') {
    coreBg = '#334155';
    symbol = patient.coveredBlack ? '✓' : '—';
  } else if (role !== 'TREATMENT' && patient.hasDeteriorated && status === 'yellow') {
    coreBg = '#dc2626';
    symbol = '!';
  } else if (role === 'TRANSPORT' && patient.hasMatCare === false) {
    coreBg = '#dc2626';
    symbol = '!';
  } else if (patient.isStabilized || status === 'green') {
    coreBg = '#2563eb';
    symbol = '🚑';
  } else {
    coreBg = status === 'red' ? '#dc2626' : '#d97706';
    symbol = '+';
  }

  const cx = 80;
  const cy = 66;
  const r = 38;

  ctx.fillStyle = isSelected ? (isClay ? '#fb923c' : '#38bdf8') : '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - 11, cy + r + 5);
  ctx.lineTo(cx + 11, cy + r + 5);
  ctx.lineTo(cx, cy + r + 20);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = coreBg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  if (status !== 'black') {
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * hp) / 100);
    ctx.stroke();
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = symbol === '🚑' ? '30px sans-serif' : '900 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, cx, cy + 2);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(46, 126, 68, 25, 10);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 17px ui-monospace, monospace';
  ctx.fillText(`#${patient.id}`, cx, 140);
}

// ============================================================================
// Blender GLB Assemblers (with Contact AO & Poly Haven PBR Maps!)
// ============================================================================
function buildBlenderTriagePad(kit, cfg, isClay, pbr) {
  const group = new THREE.Group();
  group.position.set(cfg.x, 0, cfg.z);

  const tarpModel = cloneModel(kit.tarp);
  const deckTex = makeTriageTarpTexture(
    isClay ? cfg.clayBg : cfg.bg,
    cfg.border,
    cfg.title,
    cfg.sub,
    cfg.fg,
    isClay
  );

  tarpModel.traverse((child) => {
    if (child.isMesh && child.name.includes('Tarp_Cloth')) {
      const matParams = {
        map: deckTex,
        roughness: isClay ? 0.86 : 0.84,
        metalness: 0.02,
        side: THREE.DoubleSide // Guaranteed visible from every angle!
      };
      if (!isClay && pbr?.fabricNor) {
        matParams.normalMap = pbr.fabricNor;
        matParams.normalScale = new THREE.Vector2(0.85, 0.85);
      }
      if (!isClay && pbr?.fabricRough) {
        matParams.roughnessMap = pbr.fabricRough;
      }
      child.material = new THREE.MeshStandardMaterial(matParams);
      child.receiveShadow = true;
      child.castShadow = true;
    }
  });
  group.add(tarpModel);

  // Subtle AO shadow rim under the tarp
  group.add(createContactShadow(6.55, 5.55, isClay ? 0.25 : 0.42));

  // Colored 3D Waving Zone Flag mounted cleanly on the North-West Blender flagpole!
  if (!isClay && kit.zone_flag) {
    const flag = cloneModel(kit.zone_flag);
    flag.traverse((ch) => {
      if (ch.isMesh) {
        ch.material = new THREE.MeshStandardMaterial({
          color: cfg.archHex,
          roughness: 0.65,
          side: THREE.DoubleSide
        });
        ch.castShadow = true;
      }
    });
    flag.position.set(-3.32, 1.82, -2.15);
    group.add(flag);
  } else {
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.44, 0.05),
      new THREE.MeshStandardMaterial({ color: cfg.archHex, roughness: isClay ? 0.78 : 0.6 })
    );
    flag.position.set(-2.92, 1.82, -2.15);
    flag.castShadow = true;
    group.add(flag);
  }

  return group;
}

function buildScenarioBackdropGroup(scenId, kit, isClay) {
  const holder = new THREE.Group();

  const addTrees = (coords) => {
    coords.forEach(([tx, tz, sc], idx) => {
      const t = cloneModel(kit.tree);
      t.position.set(tx, 0, tz);
      t.rotation.y = idx * 1.15;
      t.scale.setScalar(sc);
      t.add(createContactShadow(3.6, 3.6, isClay ? 0.3 : 0.52));
      holder.add(t);
    });
  };

  if (scenId === 'scenario_train' && kit.bg_qianjia_station) {
    // 臺鐵六家線千甲車站高架月台 + 架空電車線 + 頭前溪河堤
    const st = cloneModel(kit.bg_qianjia_station);
    st.position.set(0, 0, -18.8);
    holder.add(st);

    const signTex = makeSignboardTexture('臺鐵 千甲車站', '六家線・公道五路一段', '#0c4a6e', '#ffffff', '#bae6fd', !isClay);
    const signBox = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.1, 0.24),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: isClay ? 0.65 : 0.42 })
    );
    signBox.position.set(0, 3.9, -15.6);
    signBox.castShadow = true;
    holder.add(signBox);

    addTrees([
      [-17.2, -13.6, 1.05],
      [-11.8, -14.2, 0.92],
      [11.8, -14.2, 0.95],
      [17.2, -13.6, 1.06],
      [-16.4, 7.6, 0.98],
      [16.4, 7.6, 0.98]
    ]);
    return holder;
  }

  if (scenId === 'scenario_chemical' && kit.bg_hsp_fab) {
    // 新竹科學園區半導體無塵室廠房雙翼 + 化學管橋 + 雙座儲槽
    const fab = cloneModel(kit.bg_hsp_fab);
    fab.position.set(0, 0, -19.2);
    holder.add(fab);

    const fabSignL = makeSignboardTexture('新竹科學園區・力行晶圓廠', 'HSINCHU SCIENCE PARK FAB-12', '#0f172a', '#ffffff', '#38bdf8', !isClay);
    const signL = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 1.15, 0.24),
      new THREE.MeshStandardMaterial({ map: fabSignL, roughness: isClay ? 0.65 : 0.4 })
    );
    signL.position.set(-10.5, 7.55, -15.85);
    holder.add(signL);

    const hazSignR = makeSignboardTexture('⚠️ 化學品與特氣管制區', 'HAZMAT RESTRICTED・力行一路', '#854d0e', '#fef08a', '#ffffff', !isClay);
    const signR = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 1.15, 0.24),
      new THREE.MeshStandardMaterial({ map: hazSignR, roughness: isClay ? 0.65 : 0.4 })
    );
    signR.position.set(10.5, 7.55, -15.85);
    holder.add(signR);

    addTrees([
      [-18.8, -13.2, 0.92],
      [18.8, -13.2, 0.92],
      [-16.5, 7.4, 0.96],
      [16.5, 7.4, 0.96]
    ]);
    return holder;
  }

  if (scenId === 'scenario_stadium' && kit.bg_hsinchu_stadium) {
    // 新竹市立體育館弧形金屬屋頂 + 散場大階梯 + 新竹公園綠帶
    const stad = cloneModel(kit.bg_hsinchu_stadium);
    stad.position.set(0, 0, -19.5);
    holder.add(stad);

    const stadSign = makeSignboardTexture('新竹市立體育館', 'HSINCHU MUNICIPAL STADIUM・公園路295號', '#991b1b', '#ffffff', '#fde68a', !isClay);
    const signBox = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 1.15, 0.26),
      new THREE.MeshStandardMaterial({ map: stadSign, roughness: isClay ? 0.65 : 0.4 })
    );
    signBox.position.set(0, 5.45, -14.85);
    holder.add(signBox);

    addTrees([
      [-17.4, -14.6, 1.18],
      [-14.2, -13.2, 1.06],
      [14.2, -13.2, 1.06],
      [17.4, -14.6, 1.18],
      [-16.2, 7.2, 1.08],
      [16.2, 7.2, 1.08]
    ]);
    return holder;
  }

  if (scenId === 'scenario_pileup' && kit.bg_freeway_gantry) {
    // 國道三號 109K 香山交流道跨線鋼構門架 + 3面國道綠牌 + 防眩板護欄 + 香山綠丘
    const fwy = cloneModel(kit.bg_freeway_gantry);
    fwy.position.set(0, 0, -17.6);
    holder.add(fwy);

    const gantrySigns = [
      { x: -8.8, w: 6.0, t1: '國道 3 號 南下', t2: '109K 香山段' },
      { x: 0.0, w: 9.0, t1: '香山交流道  109 ↗', t2: '中華路六段・台1線' },
      { x: 8.8, w: 6.0, t1: '竹南  頭份 ⬇', t2: '苗栗方向  靠左直行' }
    ];
    gantrySigns.forEach((gs) => {
      const gTex = makeSignboardTexture(gs.t1, gs.t2, '#065f46', '#ffffff', '#bbf7d0', !isClay);
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(gs.w, 1.98),
        new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.36 })
      );
      board.position.set(gs.x, 7.25, -16.82);
      holder.add(board);
    });

    addTrees([
      [-18.2, -15.4, 1.12],
      [18.2, -15.4, 1.12]
    ]);
    return holder;
  }

  // Default: scenario_collapse — 光復路二段 × 忠孝路 台灣連棟透天店面 + 路邊機車 + 行道樹
  const buildings = [
    { x: -15.6, z: -17.8, sign: ['竹科生活館', '醫療器材・藥局', '#0e7490', '#ffffff', '#67e8f9'], vSign: ['竹科藥局', '#0e7490'], scaleY: 0.96 },
    { x: -5.2, z: -18.0, sign: ['新竹城隍米粉', '貢丸湯・小吃', '#991b1b', '#ffffff', '#fde047'], vSign: ['城隍米粉', '#991b1b'], scaleY: 1.08 },
    { x: 5.2, z: -18.0, sign: ['光復眼鏡中心', '專業驗光配鏡', '#1e40af', '#ffffff', '#93c5fd'], vSign: ['光復眼鏡', '#1e40af'], scaleY: 1.02 },
    { x: 15.6, z: -17.8, sign: ['東門聯合診所', '家庭醫學・急診', '#065f46', '#ffffff', '#a7f3d0'], vSign: ['東門診所', '#065f46'], scaleY: 0.94 }
  ];

  buildings.forEach((b) => {
    const grp = new THREE.Group();
    grp.position.set(b.x, 0, b.z);
    const sh = cloneModel(kit.shophouse);
    sh.scale.set(1.04, b.scaleY, 1.0);
    grp.add(sh);

    const sTex = makeSignboardTexture(...b.sign, !isClay);
    const signBox = new THREE.Mesh(
      new THREE.BoxGeometry(8.1, 1.25, 0.28),
      new THREE.MeshStandardMaterial({ map: sTex, roughness: isClay ? 0.65 : 0.42 })
    );
    signBox.position.set(0, 3.65, 3.28);
    signBox.castShadow = true;
    grp.add(signBox);

    const vTex = makeVerticalSignTexture(b.vSign[0], b.vSign[1], '#ffffff', !isClay);
    const vSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 3.5, 0.86),
      new THREE.MeshStandardMaterial({ map: vTex, roughness: isClay ? 0.65 : 0.42 })
    );
    vSign.position.set(4.15, 6.2, 3.65);
    vSign.castShadow = true;
    grp.add(vSign);

    holder.add(grp);
  });

  // Blender Taiwanese Scooters parked neatly along commercial shophouse curb
  const scooterColors = [0xb91c1c, 0x1d4ed8, 0xe2e8f0, 0x1e293b, 0x047857, 0xd97706];
  [
    [-12.2, -9.8, 0.22],
    [-11.1, -9.8, 0.16],
    [-10.0, -9.8, 0.25],
    [11.4, -9.8, -0.22],
    [12.5, -9.8, -0.15],
    [13.6, -9.8, -0.24]
  ].forEach(([sx, sz, rot], idx) => {
    const sc = cloneModel(kit.scooter);
    sc.position.set(sx, 0, sz);
    sc.rotation.y = rot;
    sc.scale.setScalar(1.15);
    sc.add(createContactShadow(0.95, 1.5, 0.55));
    sc.traverse((child) => {
      if (child.isMesh && child.material?.name?.includes('ScooterBody')) {
        child.material = child.material.clone();
        child.material.color.setHex(scooterColors[idx % scooterColors.length]);
      }
    });
    holder.add(sc);
  });

  addTrees([
    [-13.8, -12.6, 0.96],
    [0.0, -12.8, 1.08],
    [13.8, -12.6, 1.0],
    [-15.0, 7.2, 1.04],
    [15.0, 7.2, 1.04]
  ]);
  return holder;
}

function buildBlenderUrbanBackdrop(scene, kit, isClay, sceneStrobes = [], ambientActors = []) {
  // Blender White Pop-Up Triage Station Tent ("檢傷站") + HCFD Triage Officer EMT
  const tent = new THREE.Group();
  tent.position.set(9.0, 0, -6.4);
  tent.add(cloneModel(kit.triage_tent));
  tent.add(createContactShadow(4.2, 4.2, isClay ? 0.35 : 0.55));
  const bannerTex = makeSignboardTexture('檢 傷 站', '', '#f8fafc', '#b91c1c', '#b91c1c', !isClay);
  const valance = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.52, 0.08),
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.6 })
  );
  valance.position.set(0, 2.24, 1.92);
  tent.add(valance);
  if (!isClay && kit.emt_rigged) {
    const officer = createRiggedActor(kit.emt_rigged, kit._anims?.emt_rigged || [], 'Idle');
    officer.model.position.set(-0.35, 0.02, 0.45);
    officer.model.rotation.y = -0.35;
    tent.add(officer.model);
    ambientActors.push(officer);
  }
  scene.add(tent);

  // Movable Blender ICP Fire Command SUV (新竹市消防局 前進指揮車 + 雙紅爆閃燈!)
  const icp = new THREE.Group();
  icp.position.set(-12.6, 0, -2.0);
  icp.rotation.y = 0.22;
  const icpModel = cloneModel(kit.icp_van);
  const icpLeftMats = [];
  const icpRightMats = [];
  icpModel.traverse((child) => {
    if (!child.isMesh) return;
    const nm = child.name || '';
    if (nm.startsWith('Siren_Red') || nm.startsWith('ICP_MastBeacon')) {
      child.material = child.material.clone();
      child.material.color?.setHex(0xfa120c);
      child.material.emissive?.setHex(0xff140a);
      icpLeftMats.push(child.material);
    } else if (nm.startsWith('Siren_Blue')) {
      child.material = child.material.clone();
      child.material.color?.setHex(0xfa120c);
      child.material.emissive?.setHex(0xff140a);
      icpRightMats.push(child.material);
    }
  });
  if (icpLeftMats.length || icpRightMats.length) {
    sceneStrobes.push({ leftMats: icpLeftMats, rightMats: icpRightMats, speed: 6.2, phase: 0.4 });
  }
  icp.add(icpModel);
  icp.add(createContactShadow(2.8, 5.4, 0.68));
  const icpSign = makeSignboardTexture('前進指揮所 ICP', '新竹市消防局', '#0f172a', '#f8fafc', '#ef4444', !isClay);
  const icpBoard = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.72, 0.1), new THREE.MeshBasicMaterial({ map: icpSign }));
  icpBoard.position.set(0, 2.48, 0.25);
  icp.add(icpBoard);
  if (!isClay && kit.emt_rigged) {
    const cmdOfficer = createRiggedActor(kit.emt_rigged, kit._anims?.emt_rigged || [], 'Idle');
    cmdOfficer.model.position.set(1.65, 0.02, 0.4);
    cmdOfficer.model.rotation.y = 1.15;
    icp.add(cmdOfficer.model);
    ambientActors.push(cmdOfficer);
  }
  scene.add(icp);

  // Movable Blender Yellow Inflatable Hazmat Decon Corridor Tent (消防局化災除污走廊帳篷!)
  const decon = new THREE.Group();
  decon.position.set(12.2, 0, -5.2);
  if (kit.decon_tent) {
    decon.add(cloneModel(kit.decon_tent));
  }
  decon.add(createContactShadow(4.8, 3.6, isClay ? 0.35 : 0.55));
  const deconSign = makeSignboardTexture('🚿 化災除污走廊 DECON', '消防局除污帳篷', '#854d0e', '#fef08a', '#ffffff', !isClay);
  const deconBoard = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.65, 0.1), new THREE.MeshBasicMaterial({ map: deconSign }));
  deconBoard.position.set(0, 2.95, 1.32);
  decon.add(deconBoard);
  decon.visible = false;
  scene.add(decon);

  // Animated Rigged Taiwan Firefighters guarding Hot Zone Perimeter (NO frozen wax statues!)
  if (!isClay && kit.firefighter_rigged) {
    const ffClips = kit._anims?.firefighter_rigged || [];
    const ffGuard = createRiggedActor(kit.firefighter_rigged, ffClips, 'Idle');
    ffGuard.model.position.set(-8.9, 0.02, -5.8);
    ffGuard.model.rotation.y = 0.45;
    ffGuard.model.add(createContactShadow(1.05, 1.05, 0.5));
    scene.add(ffGuard.model);
    ambientActors.push(ffGuard);

    const ffPatrol = createRiggedActor(kit.firefighter_rigged, ffClips, 'Walk');
    ffPatrol.model.position.set(-6.8, 0.02, -6.5);
    ffPatrol.model.add(createContactShadow(1.05, 1.05, 0.5));
    ffPatrol.patrol = { xMin: -8.2, xMax: -4.4, z: -6.5, dir: 1, pause: 0 };
    scene.add(ffPatrol.model);
    ambientActors.push(ffPatrol);
  } else {
    [
      [-8.8, -5.8, 0.35],
      [-7.3, -6.1, 0.2]
    ].forEach(([fx, fz, fy]) => {
      const ff = cloneModel(kit.human_firefighter);
      ff.position.set(fx, 0.04, fz);
      ff.rotation.y = fy;
      ff.add(createContactShadow(1.1, 1.1, 0.5));
      scene.add(ff);
    });
  }

  return { icpGroup: icp, deconGroup: decon };
}

// Reusable Yellow/Black Taiwan Hazard Cordon Tape Texture
let sharedHazardTapeTex = null;
function getHazardTapeTexture() {
  if (sharedHazardTapeTex) return sharedHazardTapeTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 32);
  ctx.fillStyle = '#111827';
  for (let x = -32; x < 288; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 22, 0);
    ctx.lineTo(x + 6, 32);
    ctx.lineTo(x - 16, 32);
    ctx.closePath();
    ctx.fill();
  }
  sharedHazardTapeTex = new THREE.CanvasTexture(c);
  sharedHazardTapeTex.wrapS = THREE.RepeatWrapping;
  sharedHazardTapeTex.repeat.set(16, 1);
  sharedHazardTapeTex.colorSpace = THREE.SRGBColorSpace;
  return sharedHazardTapeTex;
}

function buildBlenderDisasterGroup(scenarioId, kit, isClay, sceneStrobes = []) {
  const g = new THREE.Group();
  g.position.set(-1.6, 0, -11.4);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: isClay ? 0xb5a898 : 0x5c5e62,
    roughness: 0.9
  });

  if (scenarioId === 'scenario_train') {
    // Realistic weathered rail bed + twin steel rails + derailed transit coaches + concrete rubble!
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(22, 0.24, 4.0), concreteMat);
    ballast.position.y = 0.12;
    ballast.receiveShadow = true;
    g.add(ballast);

    const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.85 });
    [-0.72, 0.72].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(22, 0.12, 0.1), railMat);
      rail.position.set(0, 0.28, rz);
      g.add(rail);
    });

    [
      [-4.1, 1.38, -0.22, 0.14],
      [4.2, -1.72, 0.18, -0.14]
    ].forEach(([cx, ry, rz, rx]) => {
      const car = cloneModel(kit.train_coach);
      car.position.set(cx, 0.15, 0);
      car.rotation.set(rx, ry, rz);
      g.add(car);
    });
    if (!isClay && kit.rubble_pile) {
      const rp = cloneModel(kit.rubble_pile);
      rp.position.set(0.2, 0.0, 1.25);
      rp.scale.setScalar(0.72);
      g.add(rp);
    }
  } else if (scenarioId === 'scenario_chemical') {
    // Authentic Hsinchu Science Park Hazmat Leak: Real Poly Haven Hazmat Drum Spills + Yellow Decon Canopy Tent!
    // (Removed weird floating yellow TorusGeometry arch in front of the fire truck!)
    if (!isClay && kit.hazmat_cluster) {
      [
        [-3.2, 0.0, 0.2, 1.25, 0.3],
        [1.4, 0.0, -0.3, 1.15, -1.6]
      ].forEach(([hx, hy, hz, sc, yaw]) => {
        const hzObj = cloneModel(kit.hazmat_cluster);
        hzObj.position.set(hx, hy, hz);
        hzObj.rotation.y = yaw;
        hzObj.scale.setScalar(sc);
        hzObj.add(createContactShadow(3.6 * sc, 3.2 * sc, 0.5));
        g.add(hzObj);
      });
    } else {
      const tankMat = new THREE.MeshStandardMaterial({ color: 0xbec7d1, roughness: 0.26, metalness: 0.15 });
      [-4.2, -0.6].forEach((tx, i) => {
        const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 4.2, 24), tankMat);
        silo.position.set(tx, 2.1, 0);
        silo.rotation.z = i === 1 ? 0.22 : 0;
        silo.castShadow = true;
        g.add(silo);
      });
    }

    // Real Sketchfab Pop-Up Yellow Hazmat Decontamination Tent cleanly positioned to the West side!
    if (kit.triage_tent) {
      const deconTent = new THREE.Group();
      deconTent.position.set(-6.8, 0.0, 1.1);
      const tentModel = cloneModel(kit.triage_tent);
      tentModel.traverse((ch) => {
        if (ch.isMesh && ch.material?.name?.includes('Tent_EMS_')) {
          ch.material = ch.material.clone();
          ch.material.color.setHex(ch.material.name.includes('Red') ? 0xd97706 : 0xfef08a);
        }
      });
      tentModel.scale.setScalar(0.88);
      deconTent.add(tentModel);
      const deconBanner = makeSignboardTexture('化災除污區', 'DECON STATION', '#713f12', '#fef08a', '#facc15', !isClay);
      const dSign = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 0.46, 0.08),
        new THREE.MeshStandardMaterial({ map: deconBanner, roughness: 0.6 })
      );
      dSign.position.set(0, 2.02, 1.65);
      deconTent.add(dSign);
      deconTent.add(createContactShadow(3.4, 3.4, 0.48));
      g.add(deconTent);
    }
  } else if (scenarioId === 'scenario_stadium') {
    // Layered Hsinchu Municipal Stadium Exit 3 Architectural Entrance + Collapsed Debris!
    const facadeMat = new THREE.MeshStandardMaterial({ color: isClay ? 0xd6cfc2 : 0x6b7280, roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.4 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4, metalness: 0.5 });

    const archWall = new THREE.Mesh(new THREE.BoxGeometry(14.0, 4.6, 2.2), facadeMat);
    archWall.position.set(0, 2.3, -0.7);
    archWall.castShadow = true;
    archWall.receiveShadow = true;
    g.add(archWall);

    // Wide architectural glass entry bay + overhanging steel entrance canopy + concrete steps
    const entryGlass = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.4, 0.16), glassMat);
    entryGlass.position.set(0, 1.25, 0.44);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.24, 1.8), canopyMat);
    canopy.position.set(0, 2.65, 1.0);
    canopy.castShadow = true;
    const steps = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.22, 1.4), concreteMat);
    steps.position.set(0, 0.11, 1.0);
    g.add(entryGlass, canopy, steps);

    const signTex = makeSignboardTexture('新竹市立體育館', '三號出口 EXIT 3', '#1e3a8a', '#ffffff', '#38bdf8', !isClay);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.25, 0.2), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, 3.55, 0.48);
    g.add(sign);

    if (!isClay && kit.rubble_pile) {
      const rp = cloneModel(kit.rubble_pile);
      rp.position.set(-4.6, 0.0, 1.35);
      rp.scale.setScalar(0.65);
      g.add(rp);
    }
  } else if (scenarioId === 'scenario_pileup') {
    // Realistic Taiwan Freeway 1 Multi-Vehicle Pileup: Real Sketchfab Sedans + Angled Bus + Debris!
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.7 });
    const pillarL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 5.8, 12), darkMetal);
    pillarL.position.set(-8.2, 2.9, -1.2);
    const pillarR = pillarL.clone();
    pillarR.position.x = 8.2;
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(17, 0.26, 0.28), darkMetal);
    beamTop.position.set(0, 5.55, -1.2);
    const beamBot = new THREE.Mesh(new THREE.BoxGeometry(17, 0.22, 0.24), darkMetal);
    beamBot.position.set(0, 4.75, -1.2);
    g.add(pillarL, pillarR, beamTop, beamBot);

    const fwyTex = makeSignboardTexture('國道 3 號 香山交流道', '南下 109K 頭份・竹南 →', '#065f46', '#ffffff', '#ffffff', !isClay);
    const fwySign = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.0, 0.18), new THREE.MeshBasicMaterial({ map: fwyTex }));
    fwySign.position.set(0, 5.15, -1.0);
    g.add(fwySign);

    // Real angled City Bus + 3 Collided Sedan Cars in realistic commuter colors!
    const bus = cloneModel(kit.train_coach);
    bus.position.set(-3.2, 0.04, -0.3);
    bus.rotation.set(0.06, 1.32, 0.12);
    g.add(bus);

    if (!isClay && kit.sedan_car) {
      [
        [1.8, 0.02, 0.65, 0.04, -0.95, 0.05, 0xdbeafe],
        [4.2, 0.02, -0.55, -0.05, 2.25, -0.08, 0x1e293b],
        [-0.4, 0.02, 1.55, 0.02, 0.45, 0.04, 0x991b1b]
      ].forEach(([cx, cy, cz, rx, ry, rz, tint]) => {
        const car = cloneModel(kit.sedan_car);
        car.position.set(cx, cy, cz);
        car.rotation.set(rx, ry, rz);
        car.traverse((ch) => {
          if (ch.isMesh && ch.material?.name?.toLowerCase().includes('chassis')) {
            ch.material = ch.material.clone();
            ch.material.color.setHex(tint);
          }
        });
        car.add(createContactShadow(2.2, 4.5, 0.55));
        g.add(car);
      });
    }
    if (!isClay && kit.rubble_pile) {
      const rp = cloneModel(kit.rubble_pile);
      rp.position.set(0.8, 0.0, 0.2);
      rp.scale.setScalar(0.55);
      g.add(rp);
    }
  } else {
    // Earthquake / Building Collapse: Use real 3D-Scanned Concrete Debris Rubble Piles in Realistic mode!
    if (!isClay && kit.rubble_pile) {
      [
        [-3.2, 0.0, 0.2, 1.15, 0.25],
        [2.2, 0.0, -0.2, 1.05, -1.85],
        [-0.4, 0.0, 0.9, 0.78, 2.4]
      ].forEach(([rx, ry, rz, sc, yaw]) => {
        const pile = cloneModel(kit.rubble_pile);
        pile.position.set(rx, ry, rz);
        pile.rotation.y = yaw;
        pile.scale.setScalar(sc);
        pile.add(createContactShadow(4.8 * sc, 4.8 * sc, 0.52));
        g.add(pile);
      });
    } else {
      [
        [-3.2, 1.45, 0, 7.0, 0.52, 3.8, 0.3, 0.14, -0.24],
        [2.1, 2.1, -0.35, 6.4, 0.52, 3.5, -0.22, -0.18, 0.28]
      ].forEach(([sx, sy, sz, sw, sh, sd, rx, ry, rz]) => {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), concreteMat);
        slab.position.set(sx, sy, sz);
        slab.rotation.set(rx, ry, rz);
        slab.castShadow = true;
        slab.receiveShadow = true;
        g.add(slab);
      });
      for (let r = 0; r < 12; r++) {
        const rock = new THREE.Mesh(
          isClay ? new THREE.SphereGeometry(0.42 + (r % 3) * 0.16, 12, 10) : new THREE.DodecahedronGeometry(0.42 + (r % 3) * 0.22),
          concreteMat
        );
        rock.position.set(-5.2 + r * 0.92, 0.32, 1.35 + Math.sin(r) * 0.8);
        rock.castShadow = true;
        g.add(rock);
      }
    }
  }

  // Blender Sculpted Taiwan Mercedes-Benz Atego Water Tender Fire Engine + Built-in Flush Dual Red Strobes!
  const fireTruck = cloneModel(kit.fire_truck);
  fireTruck.position.set(9.8, 0, 1.2);
  fireTruck.rotation.y = -1.22;
  fireTruck.add(createContactShadow(3.1, 7.6, 0.68));
  if (!isClay) {
    const ftLeftMats = [];
    const ftRightMats = [];
    fireTruck.traverse((child) => {
      if (!child.isMesh) return;
      const nm = child.name || '';
      if (nm.startsWith('Siren_Red_RR') || (nm.startsWith('Siren_Red') && !nm.startsWith('Siren_Red_RL'))) {
        child.material = child.material.clone();
        child.material.color?.setHex(0xfa120c);
        child.material.emissive?.setHex(0xff140a);
        ftLeftMats.push(child.material);
      } else if (nm.startsWith('Siren_Blue') || nm.startsWith('Siren_Red_RL')) {
        child.material = child.material.clone();
        child.material.color?.setHex(0xfa120c);
        child.material.emissive?.setHex(0xff140a);
        ftRightMats.push(child.material);
      }
    });
    if (ftLeftMats.length || ftRightMats.length) {
      sceneStrobes.push({ leftMats: ftLeftMats, rightMats: ftRightMats, speed: 7.4, phase: 1.1 });
    }
  }
  g.add(fireTruck);

  // Realistic Poly Haven Concrete Road Barriers (Realistic mode!) + Orange Traffic Cones
  if (!isClay && kit.road_barrier) {
    [-6.2, -1.4, 3.4].forEach((bx, bi) => {
      const bar = cloneModel(kit.road_barrier);
      bar.position.set(bx, 0, 3.35);
      bar.rotation.y = (bi - 1) * 0.08;
      bar.add(createContactShadow(2.0, 0.9, 0.55));
      g.add(bar);
    });
  }

  // Real Sketchfab Worn Reflective Traffic Cones + Yellow/Black Hazard Cordon Tape separating Hot Zone!
  if (!isClay && kit.traffic_cone) {
    for (let c = -4; c <= 4; c++) {
      const cone = cloneModel(kit.traffic_cone);
      cone.position.set(c * 2.2, 0.01, 3.6);
      cone.rotation.y = (c * 1.1) % Math.PI;
      cone.add(createContactShadow(0.55, 0.55, 0.45));
      g.add(cone);
    }
    const tape = new THREE.Mesh(
      new THREE.PlaneGeometry(17.6, 0.11),
      new THREE.MeshStandardMaterial({
        map: getHazardTapeTexture(),
        roughness: 0.45,
        side: THREE.DoubleSide
      })
    );
    tape.position.set(0, 0.56, 3.6);
    g.add(tape);
  } else {
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: isClay ? 0.76 : 0.48 });
    const coneStripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    for (let c = -4; c <= 4; c++) {
      const cg = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 12), coneMat);
      cone.position.y = 0.31;
      cone.castShadow = true;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 0.12, 12), coneStripeMat);
      band.position.y = 0.36;
      cg.add(cone, band);
      cg.position.set(c * 2.2, 0, 3.6);
      g.add(cg);
    }
  }

  return g;
}

function buildBlenderAmbulance(vehicle, kit, isClay) {
  const group = new THREE.Group();
  const model = cloneModel(kit.ambulance);

  let doorL = null;
  let doorR = null;
  let gurney = null;
  const sirenLeftMats = [];
  const sirenRightMats = [];

  model.traverse((child) => {
    const nm = child.name || '';
    // Match Door_L / Door_L.002 / Door_L002 (GLTFLoader strips dots!) without matching Door_L_Panel
    if (/^Door_L(\.?\d+)?$/.test(nm)) doorL = child;
    if (/^Door_R(\.?\d+)?$/.test(nm)) doorR = child;
    if (nm === 'Gurney') gurney = child;
    // Taiwan Fire Ambulance Dual-Red Alternating LED Strobe Bars (Front & Rear BOTH RED!)
    if (child.isMesh && (nm.startsWith('Siren_Red_RR') || (nm.startsWith('Siren_Red') && !nm.startsWith('Siren_Red_RL')))) {
      child.material = child.material.clone();
      if (!isClay) {
        child.material.color?.setHex(0xfa120c);
        child.material.emissive?.setHex(0xff140a);
      }
      sirenLeftMats.push(child.material);
    }
    if (child.isMesh && (nm.startsWith('Siren_Blue') || nm.startsWith('Siren_Red_RL'))) {
      child.material = child.material.clone();
      if (!isClay) {
        child.material.color?.setHex(0xfa120c);
        child.material.emissive?.setHex(0xff140a);
      }
      sirenRightMats.push(child.material);
    }
    if (vehicle.isMutualAid && child.isMesh && (child.material?.name?.includes('_Red') || child.material?.name?.includes('Battenburg_Red'))) {
      child.material = child.material.clone();
      child.material.color.setHex(0xd97706);
    }
  });

  group.add(model);

  // Baked Ground Contact Shadow under tires & chassis (makes VW T4 sit heavy on asphalt!)
  group.add(createContactShadow(2.55, 5.25, isClay ? 0.45 : 0.74));

  // Crisp Mirrored "119" Decal right on the sloped VW T4 front hood!
  const hoodDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.46),
    new THREE.MeshBasicMaterial({ map: getMirrored119Texture(), transparent: true, depthWrite: false })
  );
  hoodDecal.position.set(0, isClay ? 1.24 : 1.18, isClay ? 2.18 : 2.02);
  hoodDecal.rotation.x = -Math.PI / 2 + (isClay ? 0.24 : 0.36);
  group.add(hoodDecal);

  // Floating Callsign Plate (三民 91 / 竹北 91)
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 256;
  csCanvas.height = 80;
  const cctx = csCanvas.getContext('2d');
  cctx.fillStyle = vehicle.isMutualAid ? 'rgba(120, 53, 15, 0.92)' : 'rgba(15, 23, 42, 0.88)';
  cctx.beginPath();
  cctx.roundRect(8, 8, 240, 64, 16);
  cctx.fill();
  cctx.strokeStyle = vehicle.isMutualAid ? '#fbbf24' : '#38bdf8';
  cctx.lineWidth = 4;
  cctx.stroke();
  cctx.fillStyle = '#ffffff';
  cctx.font = '900 32px "PingFang TC", "Microsoft JhengHei", sans-serif';
  cctx.textAlign = 'center';
  cctx.fillText(vehicle.callsign, 128, 51);
  const badgeTex = new THREE.CanvasTexture(csCanvas);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, depthTest: false }));
  badge.scale.set(2.35, 0.74, 1);
  badge.position.set(0, 2.85, 0.1);
  group.add(badge);

  group.userData = {
    vehicleId: vehicle.id,
    doorL,
    doorR,
    gurney,
    sirenLeftMats,
    sirenRightMats
  };

  return group;
}

function buildBlenderPatient(role, kit, shirtHex) {
  const model = cloneModel(role === 'sitting' ? kit.human_sitting : kit.human_supine);
  model.traverse((child) => {
    if (child.isMesh && child.material?.name?.includes('PatientShirt')) {
      child.material = child.material.clone();
      child.material.color.setHex(shirtHex);
    }
  });
  return model;
}

/**
 * Create a 2-Person Stretcher Carrier Pair (Front & Rear EMTs walking in sync while gripping stretcher handles!)
 * Eliminates floating stretchers in BOTH Realistic (skeletal CarryStretcher) and Clay modes.
 */
function buildCarrierPair(kit, isClay) {
  const pairGroup = new THREE.Group();
  pairGroup.visible = false;

  if (!isClay && kit.emt_rigged) {
    const emtClips = kit._anims?.emt_rigged || [];
    // Rear EMT pushes the wheeled spring gurney (PushGurney); Front EMT steers & guides from front!
    const front = createRiggedActor(kit.emt_rigged, emtClips, 'PushGurney');
    const rear = createRiggedActor(kit.emt_rigged, emtClips, 'PushGurney');
    if (front.actions.PushGurney && rear.actions.PushGurney) {
      rear.actions.PushGurney.time = front.actions.PushGurney.time;
    }
    front.model.position.set(0, 0, 1.18);
    rear.model.position.set(0, 0, -1.16);
    pairGroup.add(front.model, rear.model);

    const shF = createContactShadow(0.95, 0.95, 0.48);
    shF.position.set(0, 0.022, 1.18);
    const shR = createContactShadow(0.95, 0.95, 0.48);
    shR.position.set(0, 0.022, -1.16);
    pairGroup.add(shF, shR);

    return {
      group: pairGroup,
      frontActor: front,
      rearActor: rear,
      frontMesh: front.model,
      rearMesh: rear.model,
      assignedPatientId: null,
      isRigged: true
    };
  }

  // Clay style: 2 cute clay EMT figurines carrying front & rear ends of the stretcher
  const frontMesh = cloneModel(kit.human_emt_kneel);
  frontMesh.position.set(0, 0, 1.02);
  const rearMesh = cloneModel(kit.human_emt_kneel);
  rearMesh.position.set(0, 0, -1.02);
  pairGroup.add(frontMesh, rearMesh);

  return {
    group: pairGroup,
    frontActor: null,
    rearActor: null,
    frontMesh,
    rearMesh,
    assignedPatientId: null,
    isRigged: false
  };
}

const ZONE_STATIONS = {
  black: {
    x: -4.2,
    z: -2.2,
    archHex: 0x334155,
    bg: '#181b20',
    clayBg: '#272b33',
    border: '#cbd5e1',
    title: '黑區 死亡',
    sub: '不後送 MORGUE',
    fg: '#f1f5f9'
  },
  green: {
    x: 4.2,
    z: -2.2,
    archHex: 0x16a34a,
    bg: '#166534',
    clayBg: '#16a34a',
    border: '#bbf7d0',
    title: '綠區 輕傷',
    sub: '第三優先 MINOR',
    fg: '#ffffff'
  },
  red: {
    x: -4.2,
    z: 4.0,
    archHex: 0xdc2626,
    bg: '#991b1b',
    clayBg: '#dc2626',
    border: '#fecaca',
    title: '紅區 危急',
    sub: '第一優先 IMMEDIATE',
    fg: '#ffffff'
  },
  yellow: {
    x: 4.2,
    z: 4.0,
    archHex: 0xeab308,
    bg: '#b48208',
    clayBg: '#eab308',
    border: '#fef08a',
    title: '黃區 緊急',
    sub: '第二優先 DELAYED',
    fg: '#111827'
  }
};

function getCameraPresets(isPortrait) {
  return {
    OVERVIEW: {
      label: '全景',
      pos: isPortrait ? [0, 39, 27] : [0, 29, 30],
      target: isPortrait ? [0, 0.2, 2.2] : [0, 0.4, 1.4]
    },
    TRIAGE_VIEW: {
      label: '檢傷視角',
      pos: isPortrait ? [0, 25.5, 11.2] : [0, 19.5, 11.0],
      target: [0.4, 0.5, -5.6]
    },
    TREATMENT_VIEW: {
      label: '處置視角',
      pos: isPortrait ? [0, 20.5, 16.2] : [0, 15.5, 15.6],
      target: [0, 0.5, 3.6]
    },
    COMMAND_VIEW: {
      label: '指揮沙盤',
      pos: isPortrait ? [0, 46, 22] : [0, 35, 22],
      target: [0, 0.2, -0.5]
    },
    HOTZONE: {
      label: '熱區',
      pos: [-6, 16, 4],
      target: [-1.5, 1.2, -10.0]
    },
    MEDICAL: {
      label: '地墊',
      pos: [0, 22, 16],
      target: [0, 0.4, 1.2]
    },
    STAGING: {
      label: '車道',
      pos: [10, 14, 24],
      target: [0, 1.0, 10.2]
    }
  };
}

function getDefaultPresetForRole(role) {
  if (role === 'TRIAGE') return 'TRIAGE_VIEW';
  if (role === 'TREATMENT') return 'TREATMENT_VIEW';
  if (role === 'COMMANDER') return 'COMMAND_VIEW';
  return 'OVERVIEW';
}

const PRESET_KEYS = ['OVERVIEW', 'TRIAGE_VIEW', 'TREATMENT_VIEW', 'COMMAND_VIEW', 'STAGING'];

/**
 * Authentic ICS Spatial Zone Classifier aligned 1:1 with the 3D Hsinchu Diorama:
 * - HOT ZONE (紅區熱區): North disaster wreckage & immediate clearing (z < -4.6, |x| < 12.5)
 * - WARM ZONE (黃區暖區): Central treatment mat corridor (-4.6 <= z <= 7.2, |x| <= 9.6)
 * - COLD ZONE (藍區冷區): South staging road (z > 7.2) & West/East outer safe aprons (|x| > 9.6)
 */
export function classifyWorldZone(x, z) {
  if (z < -4.6 && Math.abs(x) < 12.5) return 'hot';
  if (z >= -4.6 && z <= 7.2 && Math.abs(x) <= 9.6) return 'warm';
  return 'cold';
}

function makeZoneBandMesh(w, d, fillRgba, borderHex, labelText) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = fillRgba;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.setLineDash([22, 14]);
  ctx.strokeRect(8, 8, 496, 240);
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 8;
  ctx.font = '900 34px "PingFang TC", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, 256, 44);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  });
  return new THREE.Mesh(geo, mat);
}

function makeEmtRoleBadge(label, bgHex, fgHex = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(10, 12, 108, 40, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = fgHex;
  ctx.font = '900 24px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sp.scale.set(1.15, 0.56, 1);
  sp.position.set(0, 2.25, 0);
  return sp;
}

function drawCommanderSectionPlate(canvas, title, staffCount, queueLabel, isAlert) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 280, 96);
  ctx.fillStyle = isAlert ? 'rgba(185, 28, 28, 0.92)' : 'rgba(15, 23, 42, 0.84)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 264, 72, 18);
  ctx.fill();
  ctx.strokeStyle = isAlert ? '#fca5a5' : '#38bdf8';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = isAlert ? '#fef08a' : '#7dd3fc';
  ctx.font = '900 22px "PingFang TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${title}・${staffCount}組`, 140, 36);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px "PingFang TC", monospace';
  ctx.fillText(queueLabel, 140, 64);
}

export default function Hsinchu3DStage({
  gameStateData,
  selectedPatientId,
  pendingAction = null,
  onPatientSelect,
  onVehicleSelect,
  onMapZoneClick,
  onMegaphoneClick,
  rightControlsTop = 104,
  paused = false
}) {
  const { copy } = useSkin();
  const isClay = false;
  const playerRole = gameStateData?.playerRole || 'TRIAGE';
  const activeScenarioId = gameStateData?.currentScenario?.id || 'scenario_collapse';
  const mountRef = useRef(null);
  const engineRef = useRef(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const callbacksRef = useRef({ onPatientSelect, onVehicleSelect, onMapZoneClick });
  callbacksRef.current = { onPatientSelect, onVehicleSelect, onMapZoneClick };

  const [webglFailed, setWebglFailed] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);
  const [weatherMode, setWeatherMode] = useState('day');
  const [activePreset, setActivePreset] = useState(() => getDefaultPresetForRole(playerRole));
  const [showTacticalOverlay, setShowTacticalOverlay] = useState(true);
  const lastRoleRef = useRef(playerRole);
  const lastFocusedPatientRef = useRef(null);

  // 1. Initialize Three.js Cinema Diorama Engine + Stream Blender GLBs & Poly Haven PBR Maps
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    setModelsReady(false);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const wInit = container.clientWidth || 360;
    const hInit = container.clientHeight || 640;
    const isPortraitInit = wInit / hInit < 0.88;
    const presetsInit = getCameraPresets(isPortraitInit);

    // Mobile-optimal DPR cap (razor-sharp on phones while cutting GPU fragment load by ~55%!)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPortraitInit ? 1.45 : 1.75));
    renderer.setSize(wInit, hInit);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Crisp sky background, ZERO milky fog washing out shadows in daytime!
    scene.background = new THREE.Color(isClay ? 0xf2e6d8 : 0x2a313b);
    scene.fog = null;

    // Controlled PMREM IBL for sleek windshield/chrome reflections WITHOUT washing out dark shadows!
    // Wrapped in try/catch so mobile GPUs without float render-target support NEVER crash or black-screen!
    let pmremGen = null;
    let envRT = null;
    try {
      pmremGen = new THREE.PMREMGenerator(renderer);
      envRT = pmremGen.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = isClay ? 0.36 : 0.26;
    } catch (e) {
      console.warn('[AllHazards 3D] PMREM fallback (using direct lighting):', e);
    }

    const onContextLost = (ev) => {
      ev.preventDefault();
      console.warn('[AllHazards 3D] WebGL context lost — waiting for restore');
    };
    const onContextRestored = () => {
      renderer.setSize(container.clientWidth || 360, container.clientHeight || 640);
      renderer.render(scene, camera);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    const initialPresetKey = getDefaultPresetForRole(playerRole);
    const initialPreset = presetsInit[initialPresetKey] || presetsInit.OVERVIEW;
    const camera = new THREE.PerspectiveCamera(34, wInit / hInit, 0.5, 220);
    camera.position.set(...initialPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minDistance = 13;
    controls.maxDistance = 68;

    // Cinema Golden-Hour Lighting Rig (Strong Low-Angle Warm Sun vs Deep Cool Shadow Fill!)
    const hemiLight = new THREE.HemisphereLight(
      isClay ? 0xfff5e0 : 0x89aacf,
      isClay ? 0xb88b68 : 0x201c19,
      isClay ? 0.62 : 0.42
    );
    scene.add(hemiLight);

    // Low-angle afternoon golden sun casting dramatic crisp shadows across road & tarps!
    const dirLight = new THREE.DirectionalLight(0xffdda4, 3.15);
    dirLight.position.set(30, 21, 15);
    dirLight.castShadow = true;
    const shadowRes = isPortraitInit ? 1024 : 2048;
    dirLight.shadow.mapSize.set(shadowRes, shadowRes);
    dirLight.shadow.camera.left = -26;
    dirLight.shadow.camera.right = 26;
    dirLight.shadow.camera.top = 26;
    dirLight.shadow.camera.bottom = -26;
    dirLight.shadow.bias = -0.0004;
    dirLight.shadow.normalBias = 0.03;
    scene.add(dirLight);

    const fireLight = new THREE.PointLight(0xff5a00, 3.4, 18);
    fireLight.position.set(-2.0, 2.8, -11.0);
    scene.add(fireLight);

    // Layer A: Real Poly Haven PBR Asphalt Base Plane (receives maps once loaded)
    const groundBaseMat = new THREE.MeshStandardMaterial({
      color: isClay ? 0x4c515b : 0x62676f,
      roughness: isClay ? 0.86 : 0.85,
      metalness: 0.02
    });
    const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(46, 44), groundBaseMat);
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    // Layer B: Crisp Weathered Taiwanese Street Markings Overlay (transparent over real asphalt!)
    const markingsTex = createRoadMarkingsTexture(isClay);
    const markingsPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 44),
      new THREE.MeshStandardMaterial({
        map: markingsTex,
        transparent: !isClay,
        roughness: isClay ? 0.86 : 0.78,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1
      })
    );
    markingsPlane.rotation.x = -Math.PI / 2;
    markingsPlane.position.y = 0.012;
    markingsPlane.receiveShadow = true;
    scene.add(markingsPlane);

    const outerSurround = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ color: isClay ? 0xd8cab8 : 0x2d323a, roughness: 0.96 })
    );
    outerSurround.rotation.x = -Math.PI / 2;
    outerSurround.position.y = -0.02;
    outerSurround.receiveShadow = true;
    scene.add(outerSurround);

    const disasterHolder = new THREE.Group();
    scene.add(disasterHolder);

    const backdropHolder = new THREE.Group();
    scene.add(backdropHolder);

    const matsClusterGroup = new THREE.Group();
    scene.add(matsClusterGroup);

    const interferenceVisualGroup = new THREE.Group();
    scene.add(interferenceVisualGroup);

    // Rising Smoke Puffs
    const smokePuffs = [];
    const smokeGeo = isClay ? new THREE.SphereGeometry(0.95, 16, 14) : new THREE.DodecahedronGeometry(0.9, 1);
    for (let i = 0; i < 10; i++) {
      const smMat = new THREE.MeshStandardMaterial({
        color: isClay ? 0xf8fafc : 0x4b5563,
        transparent: true,
        opacity: isClay ? 0.74 : 0.48,
        roughness: 1
      });
      const puff = new THREE.Mesh(smokeGeo, smMat);
      const ox = -2.0 + (Math.random() - 0.5) * 4.0;
      const oz = -11.2 + (Math.random() - 0.5) * 2.2;
      puff.position.set(ox, 1 + i * 0.9, oz);
      scene.add(puff);
      smokePuffs.push({ mesh: puff, originX: ox, originZ: oz, phase: i * 0.72, baseOpacity: isClay ? 0.78 : 0.48 });
    }

    // Diagonal Rainfall
    const rainCount = 300;
    const rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 22;
      const rz = (Math.random() - 0.5) * 38;
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx + 0.35;
      rainPos[i * 6 + 4] = ry - 1.35;
      rainPos[i * 6 + 5] = rz + 0.15;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.34 })
    );
    rainLines.visible = false;
    scene.add(rainLines);

    // Selection Halo
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 128;
    haloCanvas.height = 128;
    const hctx = haloCanvas.getContext('2d');
    const grad = hctx.createRadialGradient(64, 64, 18, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.55, isClay ? 'rgba(251,146,60,0.92)' : 'rgba(56,189,248,0.92)');
    grad.addColorStop(1, 'rgba(56,189,248,0.0)');
    hctx.fillStyle = grad;
    hctx.fillRect(0, 0, 128, 128);
    const haloTex = new THREE.CanvasTexture(haloCanvas);
    const haloGeo = new THREE.PlaneGeometry(2.35, 2.35);
    haloGeo.rotateX(-Math.PI / 2);

    // 3D ICS Hot / Warm / Cold Tactical Zone Overlay (for Commander!)
    const tacticalZonesGroup = new THREE.Group();
    const hotBand = makeZoneBandMesh(24.6, 9.6, 'rgba(220, 38, 38, 0.24)', '#f87171', '🔥 熱區 HOT ZONE（高危害・禁設指揮站）');
    hotBand.position.set(0, 0.045, -9.6);
    const warmBand = makeZoneBandMesh(19.2, 11.8, 'rgba(234, 179, 8, 0.16)', '#facc15', '⚕️ 暖區 WARM ZONE（適合設處置區）');
    warmBand.position.set(0, 0.042, 1.3);
    const coldSouthBand = makeZoneBandMesh(32.0, 8.6, 'rgba(14, 165, 233, 0.18)', '#38bdf8', '🛡️ 冷區 COLD ZONE（適合 ICP ／ 車輛集結區）');
    coldSouthBand.position.set(0, 0.04, 11.6);
    const coldWestBand = makeZoneBandMesh(8.0, 15.0, 'rgba(14, 165, 233, 0.18)', '#38bdf8', '🛡️ 冷區上風處');
    coldWestBand.position.set(-13.8, 0.04, 0.0);
    tacticalZonesGroup.add(hotBand, warmBand, coldSouthBand, coldWestBand);
    tacticalZonesGroup.visible = false;
    scene.add(tacticalZonesGroup);

    // 3D Placed Facility Beacons (ICP / Treatment / Staging)
    const tacticalMarkersGroup = new THREE.Group();
    scene.add(tacticalMarkersGroup);

    // 3D Floating Section Bottleneck Plates for Commander
    const cmdSectionBadges = {};
    [
      { key: 'triage', pos: [0, 4.6, -8.8] },
      { key: 'treatment', pos: [0, 4.4, 3.8] },
      { key: 'transport', pos: [0, 4.4, 11.4] }
    ].forEach((def) => {
      const cv = document.createElement('canvas');
      cv.width = 280;
      cv.height = 96;
      const tx = new THREE.CanvasTexture(cv);
      tx.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false }));
      sp.scale.set(5.4, 1.85, 1);
      sp.position.set(...def.pos);
      sp.visible = false;
      scene.add(sp);
      cmdSectionBadges[def.key] = { sprite: sp, canvas: cv, tex: tx };
    });

    // Clinical ring geometry (Arterial bleed / Airway / Deterioration / Active Care)
    const clinicalRingGeo = new THREE.RingGeometry(0.85, 1.15, 28);
    clinicalRingGeo.rotateX(-Math.PI / 2);

    // 3D Megaphone Broadcast Soundwave Pulse Ring (radiates from Triage Tent across Hot Zone!)
    const megaphoneWaveMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const megaphoneWaveMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.15, 48).rotateX(-Math.PI / 2),
      megaphoneWaveMat
    );
    megaphoneWaveMesh.position.set(8.6, 0.25, -6.2);
    megaphoneWaveMesh.visible = false;
    scene.add(megaphoneWaveMesh);
    const megaphonePulse = { active: false, age: 0 };

    const patientNodes = new Map();
    const vehicleNodes = new Map();
    const emtPool = [];
    const carrierPairPool = [];
    const sceneStrobes = [];
    const ambientActors = [];
    const cameraGlide = { active: false, pos: new THREE.Vector3(), target: new THREE.Vector3() };

    const releaseCarrierPair = (node) => {
      if (node && node.carrierPair) {
        node.carrierPair.group.visible = false;
        node.carrierPair.assignedPatientId = null;
        node.carrierPair = null;
      }
    };

    const acquireCarrierPair = (pid) => {
      const free = carrierPairPool.find((p) => p.assignedPatientId === null);
      if (!free) return null;
      free.assignedPatientId = pid;
      free.group.visible = true;
      return free;
    };

    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (ev) => {
      pointerDownPos.x = ev.clientX;
      pointerDownPos.y = ev.clientY;
      cameraGlide.active = false;
    };

    const handlePointerUp = (ev) => {
      const moveDist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moveDist > 8) return;

      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);

      const clickableTargets = [];
      patientNodes.forEach((node) => {
        if (node.group.visible) clickableTargets.push(node.group);
      });
      vehicleNodes.forEach((node) => {
        if (node.group.visible) clickableTargets.push(node.group);
      });

      const hits = raycaster.intersectObjects(clickableTargets, true);
      if (hits.length > 0) {
        let obj = hits[0].object;
        while (obj) {
          if (obj.userData?.patientId && callbacksRef.current.onPatientSelect) {
            callbacksRef.current.onPatientSelect(obj.userData.patientId);
            return;
          }
          if (obj.userData?.vehicleId && callbacksRef.current.onVehicleSelect) {
            callbacksRef.current.onVehicleSelect(obj.userData.vehicleId);
            return;
          }
          obj = obj.parent;
        }
      }

      if (callbacksRef.current.onMapZoneClick) {
        const groundHits = raycaster.intersectObject(groundPlane, false);
        if (groundHits.length > 0) {
          const pt = groundHits[0].point;
          const pctX = Math.max(5, Math.min(95, ((pt.x + 20) / 40) * 100));
          const pctY = Math.max(5, Math.min(95, ((pt.z + 15) / 30) * 100));
          const zone = classifyWorldZone(pt.x, pt.z);
          callbacksRef.current.onMapZoneClick({
            x: pctX,
            y: pctY,
            worldX: pt.x,
            worldZ: pt.z,
            zone
          });
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 640;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let animId;
    const startNow = performance.now();
    let prevNow = startNow;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const nowMs = performance.now();
      if (pausedRef.current) {
        prevNow = nowMs;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevNow) / 1000));
      prevNow = nowMs;
      const t = (nowMs - startNow) / 1000;

      if (cameraGlide.active) {
        camera.position.lerp(cameraGlide.pos, 0.1);
        controls.target.lerp(cameraGlide.target, 0.1);
        if (camera.position.distanceTo(cameraGlide.pos) < 0.25) {
          cameraGlide.active = false;
        }
      }
      controls.update();

      const windDeg = engineRef.current?.liveWindDeg ?? 45;
      const toRad = (((windDeg + 180) % 360) * Math.PI) / 180;
      const wdx = Math.sin(toRad) * 0.55;
      const wdz = -Math.cos(toRad) * 0.55;
      fireLight.intensity = 2.8 + Math.sin(t * 11) * 0.8 + Math.cos(t * 17) * 0.35;
      smokePuffs.forEach((p) => {
        const cycle = (t * 0.95 + p.phase) % 7.5;
        p.mesh.position.x = p.originX + wdx * cycle;
        p.mesh.position.z = p.originZ + wdz * cycle;
        p.mesh.position.y = 1.2 + cycle * 0.95;
        const s = 0.6 + cycle * 0.24;
        p.mesh.scale.set(s, s, s);
        p.mesh.material.opacity = Math.max(0, p.baseOpacity - cycle * (p.baseOpacity / 7.5));
      });

      if (rainLines.visible) {
        const arr = rainGeo.attributes.position.array;
        for (let i = 0; i < rainCount; i++) {
          arr[i * 6 + 1] -= 0.55;
          arr[i * 6 + 4] -= 0.55;
          if (arr[i * 6 + 1] < 0) {
            const ny = 20 + Math.random() * 4;
            arr[i * 6 + 1] = ny;
            arr[i * 6 + 4] = ny - 1.35;
          }
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      // Animate ambient officers (Triage Tent, ICP Command SUV & Patrolling Hot Zone Firefighter!)
      ambientActors.forEach((act) => {
        act.mixer?.update(dt);
        if (act.patrol && act.model) {
          const p = act.patrol;
          if (p.pause > 0) {
            p.pause -= dt;
            act.fadeTo('Idle', 0.25, 1.0);
          } else {
            act.fadeTo('Walk', 0.2, 0.95);
            act.model.position.x += p.dir * 1.35 * dt;
            const targetYaw = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
            let diff = targetYaw - act.model.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            act.model.rotation.y += diff * Math.min(1, dt * 6);
            if (act.model.position.x >= p.xMax) {
              p.dir = -1;
              p.pause = 2.2;
            } else if (act.model.position.x <= p.xMin) {
              p.dir = 1;
              p.pause = 2.2;
            }
          }
        }
      });
      sceneStrobes.forEach((st) => {
        const onLeft = Math.floor(t * st.speed + st.phase) % 2 === 0;
        st.leftMats.forEach((m) => {
          if (m && 'emissiveIntensity' in m) m.emissiveIntensity = onLeft ? 3.8 : 0.22;
        });
        st.rightMats.forEach((m) => {
          if (m && 'emissiveIntensity' in m) m.emissiveIntensity = !onLeft ? 3.8 : 0.22;
        });
      });

      if (megaphonePulse.active) {
        megaphonePulse.age += dt;
        const p = megaphonePulse.age / 1.45;
        if (p >= 1) {
          megaphonePulse.active = false;
          megaphoneWaveMesh.visible = false;
        } else {
          megaphoneWaveMesh.visible = true;
          const sc = 1 + p * 18;
          megaphoneWaveMesh.scale.set(sc, 1, sc);
          megaphoneWaveMat.opacity = (1 - p) * 0.78;
        }
      }

      // Realistic Skeletal Walking & Wheeled Spring Gurney Pushing (ZERO Floating / ZERO Sliding!)
      patientNodes.forEach((node, pid) => {
        if (!node.group.visible) {
          releaseCarrierPair(node);
          return;
        }
        const cur = node.group.position;
        const dx = node.targetPos.x - cur.x;
        const dz = node.targetPos.z - cur.z;
        const dist = Math.hypot(dx, dz);
        const isMoving = dist > 0.12;
        const isWalkPose = node.pose === 'sitting' || node.pose === 'standing';
        const speed = node.isBoarding ? 4.4 : isWalkPose ? 2.45 : 3.0;

        if (isMoving) {
          const step = Math.min(dist, speed * dt);
          cur.x += (dx / dist) * step;
          cur.z += (dz / dist) * step;
          cur.y += (0.02 - cur.y) * Math.min(1, dt * 8);
          // Orient naturally toward travel direction
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - node.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          node.group.rotation.y += diff * Math.min(1, dt * 8);
        } else {
          cur.x = node.targetPos.x;
          cur.z = node.targetPos.z;
          cur.y += (node.targetPos.y - cur.y) * Math.min(1, dt * 10);
          // Rest neatly aligned (walking untriaged gently looks around while waiting)
          const restYaw = node.pose === 'standing' ? Math.sin(t * 0.8 + pid) * 0.35 : 0;
          let diff = restYaw - node.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          node.group.rotation.y += diff * Math.min(1, dt * 6);
        }

        // Drive real skeletal AnimationMixer + Wheeled Spring Gurney (彈動擔架床) Choreography!
        if (node.isRigged && node.actor) {
          node.actor.mixer.update(dt);
          if (isWalkPose) {
            // Ambulatory / Green Patient: NEVER uses a stretcher or EMT carriers — walks on own two feet!
            releaseCarrierPair(node);
            if (node.stretcherMesh) {
              node.stretcherMesh.visible = false;
              node.stretcherMesh.scale.y = 1.0;
            }
            node.actor.model.position.y += (0.0 - node.actor.model.position.y) * Math.min(1, dt * 12);
            node.carrySubGroup.position.y += (0 - node.carrySubGroup.position.y) * Math.min(1, dt * 12);
            if (isMoving) {
              node.actor.fadeTo('Walk', 0.16, speed / 2.1);
            } else if (node.isBoarding || node.pose === 'standing') {
              node.actor.fadeTo('Idle', 0.2, 1.0);
            } else {
              node.actor.fadeTo('SitIdle', 0.28, 1.0);
            }
          } else {
            // Non-ambulatory Red / Yellow / Black / Untriaged Patient on Wheeled Spring Gurney (彈動擔架床)!
            // Gurney wheels roll strictly ON THE GROUND (y = 0, ZERO floating!), patient lies flush on 0.67m orange mattress!
            // During ambulance loading (isBoarding & near tailgate), spring legs compress smoothly from 1.0 -> 0.56!
            const boardingFold = node.isBoarding && dist < 1.85 ? Math.max(0.56, 0.56 + (dist / 1.85) * 0.44) : 1.0;
            if (node.stretcherMesh) {
              node.stretcherMesh.visible = true;
              node.stretcherMesh.scale.y += (boardingFold - node.stretcherMesh.scale.y) * Math.min(1, dt * 9);
            }
            const baseSupineY = node.demographic === 'child' ? 0.55 : 0.51;
            const targetPatientY = baseSupineY * (node.stretcherMesh ? node.stretcherMesh.scale.y : 1.0);
            node.actor.model.position.y += (targetPatientY - node.actor.model.position.y) * Math.min(1, dt * 10);
            if (node.sheetGroup) {
              node.sheetGroup.position.y = node.actor.model.position.y;
            }
            node.carrySubGroup.position.y += (0.0 - node.carrySubGroup.position.y) * Math.min(1, dt * 10);
            node.actor.fadeTo('LieSupine', 0.22, 1.0);

            if (isMoving) {
              if (!node.carrierPair) {
                node.carrierPair = acquireCarrierPair(pid);
              }
              if (node.carrierPair) {
                const pair = node.carrierPair;
                pair.group.visible = true;
                pair.group.position.set(cur.x, 0.02, cur.z);
                pair.group.rotation.y = node.group.rotation.y;
                const pushScale = speed / 2.35;
                pair.frontActor.fadeTo('PushGurney', 0.14, pushScale);
                pair.rearActor.fadeTo('PushGurney', 0.14, pushScale);
                pair.frontActor.mixer.update(dt);
                pair.rearActor.mixer.update(dt);
              }
            } else {
              releaseCarrierPair(node);
            }
          }
        } else {
          // Clay style fallback: cute waddle + 2 Clay carrier EMTs when stretcher moves!
          if (node.pose === 'supine' && isMoving) {
            if (!node.carrierPair) {
              node.carrierPair = acquireCarrierPair(pid);
            }
            const targetLift = node.carrierPair ? 0.42 : 0.0;
            node.carrySubGroup.position.y += (targetLift - node.carrySubGroup.position.y) * Math.min(1, dt * 10);
            if (node.carrierPair) {
              const pair = node.carrierPair;
              pair.group.visible = true;
              pair.group.position.set(cur.x, 0.04, cur.z);
              pair.group.rotation.y = node.group.rotation.y;
              const waddle = Math.sin(t * 10 + pid) * 0.12;
              pair.frontMesh.rotation.z = waddle;
              pair.rearMesh.rotation.z = waddle;
            }
          } else {
            node.carrySubGroup.position.y += (0 - node.carrySubGroup.position.y) * Math.min(1, dt * 10);
            if (isMoving && isWalkPose) {
              node.carrySubGroup.rotation.z = Math.sin(t * 10 + pid) * 0.12;
            } else {
              node.carrySubGroup.rotation.z *= 0.8;
            }
            releaseCarrierPair(node);
          }
        }

        if (node.haloMesh.visible) {
          const pulse = 1 + Math.sin(t * 5) * 0.08;
          node.haloMesh.scale.set(pulse, 1, pulse);
        }
        if (node.clinicalRingMesh && node.clinicalRingMesh.visible) {
          const cPulse = 1 + Math.sin(t * 7.5 + pid) * 0.13;
          node.clinicalRingMesh.scale.set(cPulse, 1, cPulse);
        }
      });

      // Realistic Skeletal HCFD EMT Walking, Standing Gurney Care (StandTreat) & Standby Idle!
      emtPool.forEach((emt, idx) => {
        if (!emt.visible) return;
        const actor = emt.userData.actor;
        if (actor && actor.mixer) {
          actor.mixer.update(dt);
        }
        const tgt = emt.userData.targetPos;
        if (tgt) {
          const dx = tgt.x - emt.position.x;
          const dz = tgt.z - emt.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.12) {
            const step = Math.min(dist, 4.0 * dt);
            emt.position.x += (dx / dist) * step;
            emt.position.z += (dz / dist) * step;
            emt.position.y = actor ? 0.02 : 0.06 + Math.abs(Math.sin(t * 10 + idx)) * 0.06;
            const walkYaw = Math.atan2(dx, dz);
            let diff = walkYaw - emt.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            emt.rotation.y += diff * Math.min(1, dt * 10);
            if (actor) actor.fadeTo('Walk', 0.18, 1.45);
          } else {
            emt.position.y = actor ? 0.02 : 0.05 + Math.abs(Math.sin(t * 4.2 + idx)) * 0.04;
            const restYaw = emt.userData.restYaw ?? -Math.PI / 2;
            let diff = restYaw - emt.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            emt.rotation.y += diff * Math.min(1, dt * 6);
            if (actor) {
              // StandTreat leans naturally over the 0.67m wheeled gurney!
              const treatClip = actor.actions.StandTreat ? 'StandTreat' : 'KneelTreat';
              actor.fadeTo(emt.userData.isTreating ? treatClip : 'Idle', 0.25, 1.0);
            }
          }
        }
      });

      // Realistic Ackermann-Aligned Roadway Traffic & Collision-Free Ambulance Choreography!
      // Fixed Bays at z = 10.4 | Arrival Lane at z = 14.8 (Westbound -X) | Departure Lane at z = 17.0 (Westbound -X)
      // EVERY vehicle strictly drives forward/backward along its own nose heading — ZERO sideways crabbing!
      const allVNodes = Array.from(vehicleNodes.values());

      const isLaneBlockedAhead = (selfNode, laneZ, dirX, minGap = 6.8) => {
        const sx = selfNode.group.position.x;
        for (const other of allVNodes) {
          if (other === selfNode || !other.group.visible) continue;
          const oz = other.group.position.z;
          const ox = other.group.position.x;
          if (Math.abs(oz - laneZ) < 2.2) {
            const ahead = (ox - sx) * dirX;
            if (ahead > 0.2 && ahead < minGap) return true;
          }
        }
        return false;
      };

      const isBayAreaBlocked = (selfNode, targetX, zMin, zMax) => {
        for (const other of allVNodes) {
          if (other === selfNode || !other.group.visible) continue;
          const ox = other.group.position.x;
          const oz = other.group.position.z;
          if (Math.abs(ox - targetX) < 2.5 && oz >= zMin && oz <= zMax) return true;
        }
        return false;
      };

      allVNodes.forEach((vNode, idx) => {
        const g = vNode.group;
        const BAY_Z = vNode.bayZ;
        const ARRIVE_Z = 14.8;
        const TURN_R = 2.6;
        const PULL_END_Z = 14.4;
        const EXIT_Z = PULL_END_Z + TURN_R; // 17.0

        // 1. Handle DEPARTED trigger (only start closing doors if currently parked/boarding)
        if (vNode.mode === 'DEPARTED') {
          if (vNode.phase === 'PARKED' || vNode.phase === 'BOARDING') {
            vNode.phase = 'CLOSING';
            vNode.phaseTimer = 0.65;
          }
        } else if (vNode.mode === 'ARRIVING') {
          if (vNode.phase === 'OFFSCREEN') {
            // Enter cleanly at road level from Eastbound arrival lane (NEVER fly in!)
            g.position.set(32, 0.02, ARRIVE_Z);
            g.rotation.y = -Math.PI / 2;
            vNode.phase = 'ARRIVE_LANE';
            vNode.turnTheta = 0;
          }
        }

        // 2. Execute current physical phase to natural completion (NEVER interrupt a turn or reverse mid-maneuver!)
        if (vNode.phase === 'CLOSING') {
          g.position.set(vNode.bayX, 0.02, BAY_Z);
          g.rotation.y = 0;
          vNode.phaseTimer -= dt;
          if (vNode.phaseTimer <= 0) {
            vNode.phase = 'PULL_OUT';
          }
        } else if (vNode.phase === 'PULL_OUT') {
          // Drive STRAIGHT FORWARD South (+Z, yaw = 0) out of bay to clear neighboring ambulances!
          g.position.x = vNode.bayX;
          g.rotation.y = 0;
          const blockedFront = g.position.z > 13.0 && isLaneBlockedAhead(vNode, EXIT_Z, -1, 7.2);
          if (!blockedFront) {
            g.position.z = Math.min(PULL_END_Z, g.position.z + 4.2 * dt);
            if (g.position.z >= PULL_END_Z - 0.02) {
              vNode.turnTheta = 0;
              vNode.phase = 'TURN_EXIT';
            }
          }
        } else if (vNode.phase === 'TURN_EXIT') {
          // Smooth 90° Right-Turn circular arc around (bayX - R, PULL_END_Z), nose tangent strictly 0 -> -PI/2!
          const blocked = vNode.turnTheta < 0.15 && isLaneBlockedAhead(vNode, EXIT_Z, -1, 7.0);
          if (!blocked) {
            vNode.turnTheta = Math.min(Math.PI / 2, (vNode.turnTheta || 0) + (4.8 / TURN_R) * dt);
            const th = vNode.turnTheta;
            g.position.x = vNode.bayX - TURN_R + TURN_R * Math.cos(th);
            g.position.z = PULL_END_Z + TURN_R * Math.sin(th);
            g.rotation.y = -th; // exact tangent heading!
            if (th >= Math.PI / 2 - 0.001) {
              g.position.set(vNode.bayX - TURN_R, 0.02, EXIT_Z);
              g.rotation.y = -Math.PI / 2;
              vNode.phase = 'EXIT_LANE';
            }
          }
        } else if (vNode.phase === 'EXIT_LANE') {
          // Accelerate Westbound (-X) along departure lane z = 17.0 with safe following gap!
          g.position.z = EXIT_Z;
          g.rotation.y = -Math.PI / 2;
          if (!isLaneBlockedAhead(vNode, EXIT_Z, -1, 7.2)) {
            g.position.x -= 10.5 * dt;
          }
          if (g.position.x < -34) {
            vNode.phase = 'OFFSCREEN';
          }
        } else if (vNode.phase === 'ARRIVE_LANE') {
          // Drive straight West (-X) along arrival lane z = 14.8 until 1 turning radius BEFORE bayX!
          g.position.z = ARRIVE_Z;
          g.rotation.y = -Math.PI / 2;
          const stopX = vNode.bayX + TURN_R;
          if (g.position.x > stopX + 0.05) {
            if (!isLaneBlockedAhead(vNode, ARRIVE_Z, -1, 6.8)) {
              g.position.x = Math.max(stopX, g.position.x - 8.0 * dt);
            }
          } else {
            // Only swing into bay once bay area is clear!
            if (!isBayAreaBlocked(vNode, vNode.bayX, BAY_Z - 1.0, ARRIVE_Z + TURN_R + 1.0)) {
              vNode.turnTheta = 0;
              vNode.phase = 'SWING_IN';
            }
          }
        } else if (vNode.phase === 'SWING_IN') {
          // Smooth 90° Left-Turn arc around (bayX + R, ARRIVE_Z + R): nose swings West (-PI/2) -> South (0)
          // aligning rear bumper DEAD-CENTER with empty bay at x = bayX!
          vNode.turnTheta = Math.min(Math.PI / 2, (vNode.turnTheta || 0) + (4.2 / TURN_R) * dt);
          const th = vNode.turnTheta;
          g.position.x = vNode.bayX + TURN_R - TURN_R * Math.sin(th);
          g.position.z = ARRIVE_Z + TURN_R - TURN_R * Math.cos(th);
          g.rotation.y = -Math.PI / 2 + th; // exact tangent heading!
          if (th >= Math.PI / 2 - 0.001) {
            g.position.set(vNode.bayX, 0.02, ARRIVE_Z + TURN_R);
            g.rotation.y = 0;
            vNode.phase = 'REVERSE_IN';
          }
        } else if (vNode.phase === 'REVERSE_IN') {
          // Straight careful reverse North (-Z, yaw strictly 0) directly into parking bay!
          g.position.x = vNode.bayX;
          g.rotation.y = 0;
          g.position.z = Math.max(BAY_Z, g.position.z - 3.8 * dt);
          if (g.position.z <= BAY_Z + 0.02) {
            g.position.set(vNode.bayX, 0.02, BAY_Z);
            g.rotation.y = 0;
            vNode.phase = vNode.mode === 'BOARDING' ? 'BOARDING' : 'PARKED';
          }
        } else if (vNode.phase === 'PARKED' || vNode.phase === 'BOARDING') {
          // Firmly parked on its permanent bay spot — ZERO drift, ZERO crabbing!
          g.position.set(vNode.bayX, 0.02, BAY_Z);
          g.rotation.y = 0;
          if (vNode.mode === 'BOARDING' || vNode.mode === 'PARKED') {
            vNode.phase = vNode.mode;
          }
        } else if (vNode.phase === 'OFFSCREEN' && (vNode.mode === 'PARKED' || vNode.mode === 'BOARDING')) {
          // Returning vehicle that just became ready: drive in properly instead of popping!
          g.position.set(32, 0.02, ARRIVE_Z);
          g.rotation.y = -Math.PI / 2;
          vNode.phase = 'ARRIVE_LANE';
        }

        // Rear doors & gurney ONLY open when vehicle is completely PARKED or BOARDING!
        const doorsOpen = vNode.phase === 'PARKED' || vNode.phase === 'BOARDING';
        const targetAngle = doorsOpen ? (isClay ? 1.45 : 1.85) : 0;
        if (g.userData.doorL) {
          g.userData.doorL.rotation.y += (targetAngle - g.userData.doorL.rotation.y) * Math.min(1, dt * 8);
        }
        if (g.userData.doorR) {
          g.userData.doorR.rotation.y += (-targetAngle - g.userData.doorR.rotation.y) * Math.min(1, dt * 8);
        }
        if (g.userData.gurney) {
          // Only pull out the ambulance electric gurney for non-ambulatory / stretcher loads (NEVER for walking-only minor boarding!)
          g.userData.gurney.visible = doorsOpen && !vNode.minorOnly;
        }

        const isDriving =
          vNode.phase === 'PULL_OUT' ||
          vNode.phase === 'TURN_EXIT' ||
          vNode.phase === 'EXIT_LANE' ||
          vNode.phase === 'ARRIVE_LANE' ||
          vNode.phase === 'SWING_IN' ||
          vNode.phase === 'REVERSE_IN';
        const flashSpeed = isDriving ? 9.5 : vNode.phase === 'BOARDING' ? 7.2 : 4.8;
        const strobePhase = Math.floor(t * flashSpeed + idx) % 2 === 0;
        // Authentic Taiwan Fire Ambulance Dual-Red Alternating LED Strobe Flash!
        (g.userData.sirenLeftMats || []).forEach((m) => {
          if (m && 'emissiveIntensity' in m) m.emissiveIntensity = strobePhase ? 4.0 : 0.2;
        });
        (g.userData.sirenRightMats || []).forEach((m) => {
          if (m && 'emissiveIntensity' in m) m.emissiveIntensity = !strobePhase ? 4.0 : 0.2;
        });

        g.visible = vNode.phase !== 'OFFSCREEN' && Math.abs(g.position.x) < 35;
      });

      renderer.render(scene, camera);
    };
    animate();

    engineRef.current = {
      scene,
      camera,
      controls,
      cameraGlide,
      hemiLight,
      dirLight,
      rainLines,
      groundPlane,
      markingsPlane,
      disasterHolder,
      backdropHolder,
      matsClusterGroup,
      interferenceVisualGroup,
      icpGroup: null,
      deconGroup: null,
      loadedScenarioId: null,
      patientNodes,
      vehicleNodes,
      emtPool,
      carrierPairPool,
      sceneStrobes,
      ambientActors,
      releaseCarrierPair,
      haloGeo,
      haloTex,
      clinicalRingGeo,
      megaphonePulse,
      lastMegaphoneTs: 0,
      tacticalZonesGroup,
      tacticalMarkersGroup,
      cmdSectionBadges,
      kit: null,
      isClay
    };

    // Load ONLY Core + Active Scenario Blender GLBs + Poly Haven PBR textures in parallel!
    Promise.all([loadScenarioKit(activeScenarioId), loadPolyHavenPBR()]).then(([kit, pbr]) => {
      if (cancelled || !engineRef.current) return;
      engineRef.current.kit = kit;

      // Bind Real Poly Haven Asphalt Diffuse + Normal + Roughness onto ground
      if (pbr) {
        if (pbr.asphaltDiff) groundBaseMat.map = pbr.asphaltDiff;
        if (pbr.asphaltNor) {
          groundBaseMat.normalMap = pbr.asphaltNor;
          groundBaseMat.normalScale = new THREE.Vector2(1.4, 1.4);
        }
        if (pbr.asphaltRough) groundBaseMat.roughnessMap = pbr.asphaltRough;
        groundBaseMat.color.setHex(0xc8cdd4);
        groundBaseMat.needsUpdate = true;
      }

      const opsProps = buildBlenderUrbanBackdrop(scene, kit, false, sceneStrobes, ambientActors);
      if (engineRef.current) {
        engineRef.current.icpGroup = opsProps.icpGroup;
        engineRef.current.deconGroup = opsProps.deconGroup;
      }

      Object.values(ZONE_STATIONS).forEach((cfg) => {
        matsClusterGroup.add(buildBlenderTriagePad(kit, cfg, false, pbr));
      });

      const emtClips = kit._anims?.emt_rigged || [];
      for (let e = 0; e < 8; e++) {
        const emtGroup = new THREE.Group();
        if (kit.emt_rigged) {
          const actor = createRiggedActor(kit.emt_rigged, emtClips, 'Idle');
          emtGroup.add(actor.model);
          emtGroup.userData.actor = actor;
        }
        const alsBadge = makeEmtRoleBadge('ALS', '#d97706', '#ffffff');
        const blsBadge = makeEmtRoleBadge('BLS', '#0284c7', '#ffffff');
        alsBadge.visible = false;
        blsBadge.visible = false;
        emtGroup.add(alsBadge, blsBadge);
        emtGroup.userData.alsBadge = alsBadge;
        emtGroup.userData.blsBadge = blsBadge;
        emtGroup.add(createContactShadow(1.05, 1.05, 0.5));
        emtGroup.visible = false;
        scene.add(emtGroup);
        emtPool.push(emtGroup);
      }

      // Pool of 4 reusable 2-Person Stretcher Carrier Pairs (lean & 60FPS mobile-friendly!)
      for (let c = 0; c < 4; c++) {
        const pair = buildCarrierPair(kit, false);
        scene.add(pair.group);
        carrierPairPool.push(pair);
      }

      setModelsReady(true);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(animId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      patientNodes.forEach((n) => n.actor?.mixer?.stopAllAction());
      emtPool.forEach((e) => e.userData?.actor?.mixer?.stopAllAction());
      ambientActors.forEach((a) => a.mixer?.stopAllAction());
      carrierPairPool.forEach((p) => {
        p.frontActor?.mixer?.stopAllAction();
        p.rearActor?.mixer?.stopAllAction();
      });
      controls.dispose();
      envRT?.dispose();
      pmremGen?.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, []);

  // 2. Sync Cinema Weather & Atmosphere ('day' = Golden Hour | 'dusk' = Deep Sunset | 'rain_night')
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    if (weatherMode === 'rain_night') {
      eng.scene.background.setHex(0x0c1320);
      eng.scene.fog = new THREE.FogExp2(0x0c1320, 0.011);
      eng.scene.environmentIntensity = 0.22;
      eng.hemiLight.intensity = 0.38;
      eng.dirLight.color.setHex(0x93c5fd);
      eng.dirLight.intensity = 1.45;
      eng.dirLight.position.set(22, 26, 16);
      eng.rainLines.visible = true;
      eng.groundPlane.material.roughness = 0.26;
      eng.markingsPlane.material.roughness = 0.28;
    } else if (weatherMode === 'dusk') {
      eng.scene.background.setHex(0x1e2532);
      eng.scene.fog = null;
      eng.scene.environmentIntensity = 0.24;
      eng.hemiLight.intensity = 0.42;
      eng.dirLight.color.setHex(0xffb46e);
      eng.dirLight.intensity = 2.85;
      eng.dirLight.position.set(34, 15, 14);
      eng.rainLines.visible = false;
      eng.groundPlane.material.roughness = 0.72;
      eng.markingsPlane.material.roughness = 0.70;
    } else {
      eng.scene.background.setHex(0x2a313b);
      eng.scene.fog = null;
      eng.scene.environmentIntensity = 0.26;
      eng.hemiLight.intensity = 0.42;
      eng.dirLight.color.setHex(0xffdda4);
      eng.dirLight.intensity = 3.15;
      eng.dirLight.position.set(30, 21, 15);
      eng.rainLines.visible = false;
      eng.groundPlane.material.roughness = 0.85;
      eng.markingsPlane.material.roughness = 0.78;
    }
  }, [weatherMode]);

  // 3. Sync Scenario Disaster, Blender Patients, EMTs & Open-Door 119 Ambulances
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !eng.kit || !gameStateData || !modelsReady) return;

    const {
      patients = [],
      vehicles = [],
      emts = [],
      manpower = {},
      currentScenario = {},
      tacticalAssets = [],
      staffAllocation = { triage: 2, treatment: 2, transport: 2 }
    } = gameStateData;
    const role = gameStateData.playerRole || 'TRIAGE';
    eng.liveWindDeg = gameStateData.commander?.currentWindDeg ?? 45;
    const {
      patientNodes,
      vehicleNodes,
      emtPool,
      sceneStrobes,
      releaseCarrierPair,
      scene,
      disasterHolder,
      backdropHolder,
      matsClusterGroup,
      interferenceVisualGroup,
      icpGroup,
      deconGroup,
      haloGeo,
      haloTex,
      clinicalRingGeo,
      tacticalZonesGroup,
      tacticalMarkersGroup,
      cmdSectionBadges,
      kit
    } = eng;

    // Auto-switch camera smoothly whenever the active role changes!
    if (lastRoleRef.current !== role) {
      lastRoleRef.current = role;
      const targetPreset = getDefaultPresetForRole(role);
      const container = mountRef.current;
      const isPortrait = container ? container.clientWidth / Math.max(1, container.clientHeight) < 0.88 : true;
      const pDef = getCameraPresets(isPortrait)[targetPreset];
      if (pDef) {
        setActivePreset(targetPreset);
        eng.cameraGlide.pos.set(...pDef.pos);
        eng.cameraGlide.target.set(...pDef.target);
        eng.cameraGlide.active = true;
      }
    }

    // 3.0 Sync Commander 3D ICS Tactical Zones, Placed Facility Beacons & 3-Section Bottleneck Plates!
    if (tacticalZonesGroup) {
      const showBands = Boolean(pendingAction) || (role === 'COMMANDER' && showTacticalOverlay);
      tacticalZonesGroup.visible = showBands;
      tacticalZonesGroup.children.forEach((m) => {
        if (m.material) m.material.opacity = pendingAction ? 0.88 : 0.42;
      });
    }
    if (tacticalMarkersGroup) {
      tacticalMarkersGroup.clear();
      // In COMMANDER or CHAIN mode, real 3D ICP SUV, Decon Tent, Treatment Mats & Staging Bays physically relocate!
      if (role !== 'COMMANDER' && !gameStateData.chainMode?.active && tacticalAssets.length > 0) {
        const assetTitles = {
          action_icp: '📡 前進指揮站 ICP',
          action_setup_treatment: '⛺ 傷患處置區',
          action_setup_staging: '🚑 車輛集結區'
        };
        tacticalAssets.forEach((asset) => {
          const wx = asset.worldX ?? (asset.x / 100) * 40 - 20;
          const wz = asset.worldZ ?? (asset.y / 100) * 30 - 15;
          const colorHex = asset.zone === 'hot' ? 0xef4444 : asset.optimal ? 0x22c55e : 0xfacc15;

          const marker = new THREE.Group();
          marker.position.set(wx, 0.06, wz);

          const ring = new THREE.Mesh(
            new THREE.RingGeometry(1.4, 1.85, 32),
            new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
          );
          ring.rotation.x = -Math.PI / 2;
          marker.add(ring);

          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8),
            new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.6 })
          );
          pole.position.y = 1.6;
          marker.add(pole);

          const signTex = makeSignboardTexture(
            assetTitles[asset.id] || '戰術設施',
            asset.zone === 'hot' ? '⚠️ 誤設熱區・建議重設' : asset.optimal ? '✓ 最佳分區' : '可移往建議分區',
            asset.zone === 'hot' ? '#991b1b' : asset.optimal ? '#065f46' : '#854d0e',
            '#ffffff',
            '#fde047',
            false
          );
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex, depthTest: false }));
          sp.scale.set(4.2, 1.35, 1);
          sp.position.set(0, 3.6, 0);
          marker.add(sp);
          tacticalMarkersGroup.add(marker);
        });
      }
    }
    if (cmdSectionBadges) {
      const showCmdBadges = role === 'COMMANDER';
      const triageQ = patients.filter((p) => !p.transported && p.status === 'unknown').length;
      const treatQ = patients.filter(
        (p) => !p.transported && !p.isStabilized && p.hp > 0 && (p.status === 'red' || p.status === 'yellow')
      ).length;
      const transQ = patients.filter(
        (p) => !p.transported && !p.assignedVehicleId && (p.isStabilized || p.status === 'green') && p.status !== 'black' && p.status !== 'unknown'
      ).length;

      const specs = [
        { key: 'triage', title: '🔍 檢傷區', staff: staffAllocation.triage, qText: triageQ >= 4 && staffAllocation.triage <= 1 ? `🔥 積壓 ${triageQ} 人` : `待檢 ${triageQ} 人`, alert: triageQ >= 4 && staffAllocation.triage <= 1 },
        { key: 'treatment', title: '⚕️ 處置區', staff: staffAllocation.treatment, qText: treatQ >= 3 && staffAllocation.treatment <= 1 ? `🔥 過載 ${treatQ} 人` : `待穩 ${treatQ} 人`, alert: treatQ >= 3 && staffAllocation.treatment <= 1 },
        { key: 'transport', title: '🚑 後送區', staff: staffAllocation.transport, qText: transQ >= 4 && staffAllocation.transport <= 1 ? `🔥 塞車 ${transQ} 人` : `待運 ${transQ} 人`, alert: transQ >= 4 && staffAllocation.transport <= 1 }
      ];
      specs.forEach((s) => {
        const b = cmdSectionBadges[s.key];
        if (!b) return;
        b.sprite.visible = showCmdBadges;
        if (showCmdBadges) {
          drawCommanderSectionPlate(b.canvas, s.title, s.staff, s.qText, s.alert);
          b.tex.needsUpdate = true;
        }
      });
    }

    const scenId = currentScenario.id || 'scenario_collapse';
    if (eng.loadedScenarioId !== scenId) {
      eng.loadedScenarioId = scenId;
      const neededExtras = SCENARIO_EXTRA_KEYS[scenId] || [];
      const missingExtras = neededExtras.filter((k) => !kit[k]);
      if (missingExtras.length > 0) {
        Promise.all(missingExtras.map((k) => loadSingleModel(k))).then((loaded) => {
          loaded.forEach(({ key, scene: sc, anims }) => {
            if (sc) {
              kit[key] = sc;
              kit._anims[key] = anims;
            }
          });
          if (engineRef.current && engineRef.current.loadedScenarioId === scenId) {
            disasterHolder.clear();
            disasterHolder.add(buildBlenderDisasterGroup(scenId, kit, false, sceneStrobes));
            if (backdropHolder) {
              backdropHolder.clear();
              backdropHolder.add(buildScenarioBackdropGroup(scenId, kit, false));
            }
          }
        });
      } else {
        disasterHolder.clear();
        disasterHolder.add(buildBlenderDisasterGroup(scenId, kit, false, sceneStrobes));
        if (backdropHolder) {
          backdropHolder.clear();
          backdropHolder.add(buildScenarioBackdropGroup(scenId, kit, false));
        }
      }
    }

    // 3.0B Apply Stage-1 Commander Relative Facility Layout (ICP, Decon Tent, Treatment Mats, Ambulance Bays)
    // Applies in both COMMANDER mode AND CHAIN mode (Acts 2-4 inherit your Act 1 spatial decisions!)
    const useCmdSpatial = role === 'COMMANDER' || Boolean(gameStateData.chainMode?.active);
    const cmdLayout = useCmdSpatial ? gameStateData.commander?.stage3DLayout : null;
    const cmdInterference = useCmdSpatial ? gameStateData.commander?.interference : null;
    const matsOffX = cmdLayout?.matsOffset?.x ?? 0;
    const matsOffZ = cmdLayout?.matsOffset?.z ?? 0;
    const stagingShiftX = cmdLayout?.stagingShiftX ?? 0;
    const stagingBayZ = cmdLayout?.stagingBayZ ?? 10.4;

    if (matsClusterGroup) {
      matsClusterGroup.position.set(matsOffX, 0, matsOffZ);
    }
    if (icpGroup) {
      if (cmdLayout) {
        icpGroup.visible = cmdLayout.icpVisible;
        icpGroup.position.set(cmdLayout.icpPos.x, 0, cmdLayout.icpPos.z);
        icpGroup.rotation.y = cmdLayout.icpPos.rotY;
      } else {
        icpGroup.visible = true;
        icpGroup.position.set(-12.6, 0, -2.0);
        icpGroup.rotation.y = 0.22;
      }
    }
    if (deconGroup) {
      if (cmdLayout) {
        deconGroup.visible = cmdLayout.deconVisible;
        deconGroup.position.set(cmdLayout.deconPos.x, 0, cmdLayout.deconPos.z);
        deconGroup.rotation.y = cmdLayout.deconPos.rotY;
      } else {
        deconGroup.visible = scenId === 'scenario_chemical';
        deconGroup.position.set(13.2, 0, -5.6);
        deconGroup.rotation.y = -0.18;
      }
    }
    if (cmdSectionBadges) {
      if (cmdSectionBadges.treatment?.sprite) {
        cmdSectionBadges.treatment.sprite.position.set(matsOffX, 4.4, 3.8 + matsOffZ);
      }
      if (cmdSectionBadges.transport?.sprite) {
        cmdSectionBadges.transport.sprite.position.set(stagingShiftX, 4.4, stagingBayZ + 1.0);
      }
    }

    if (interferenceVisualGroup) {
      interferenceVisualGroup.clear();
      const issues = cmdInterference?.issues || [];
      if (role === 'COMMANDER' && issues.length > 0) {
        const anchors = {
          hazard: new THREE.Vector3(0, 0.25, -9.6),
          treatment: new THREE.Vector3(matsOffX, 0.25, 1.2 + matsOffZ),
          staging: new THREE.Vector3(stagingShiftX, 0.25, stagingBayZ),
          icp: new THREE.Vector3(cmdLayout?.icpPos?.x ?? -12.6, 0.25, cmdLayout?.icpPos?.z ?? -2.0),
          decon: new THREE.Vector3(cmdLayout?.deconPos?.x ?? 12.2, 0.25, cmdLayout?.deconPos?.z ?? -5.2)
        };
        issues.forEach((iss, idx) => {
          const pA = anchors[iss.from] || anchors.treatment;
          const pB = anchors[iss.to] || anchors.staging;
          const colHex = iss.severity === 'high' ? 0xef4444 : 0xf59e0b;

          // Pulsing ground warning ring around destination station
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(2.6, 3.15, 36).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
          );
          ring.position.set(pB.x, 0.12, pB.z);
          interferenceVisualGroup.add(ring);

          // Red/Amber warning link line between interfering stations
          const lineGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(pA.x, 0.45, pA.z),
            new THREE.Vector3(pB.x, 0.45, pB.z)
          ]);
          const line = new THREE.Line(
            lineGeo,
            new THREE.LineBasicMaterial({ color: colHex, transparent: true, opacity: 0.9 })
          );
          interferenceVisualGroup.add(line);

          // Floating 3D Interference Alert Plate at midpoint
          const midX = (pA.x + pB.x) / 2;
          const midZ = (pA.z + pB.z) / 2;
          const iTex = makeSignboardTexture(
            `⚠️ ${iss.title}`,
            '空間配置干涉・可至巨觀圖調整',
            iss.severity === 'high' ? '#991b1b' : '#92400e',
            '#ffffff',
            '#fde047',
            false
          );
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: iTex, depthTest: false }));
          sp.scale.set(5.4, 1.38, 1);
          sp.position.set(midX, 3.3 + idx * 1.15, midZ);
          interferenceVisualGroup.add(sp);
        });
      }
    }

    // 3A. Sync Ambulances with PERMANENT FIXED BAYS (shifted dynamically by Commander Staging placement!)
    const bayCoordsByVehId = new Map();
    const usedBayIndices = new Set();
    vehicleNodes.forEach((vn) => {
      if (vn.phase !== 'OFFSCREEN' && vn.bayIdx !== undefined) {
        usedBayIndices.add(vn.bayIdx);
      }
    });

    vehicles.forEach((v, idx) => {
      let vNode = vehicleNodes.get(v.id);
      const bayZ = stagingBayZ;

      if (!vNode) {
        // Claim first free permanent bay center-out ([2, 1, 3, 0, 4])!
        let chosenBay = BAY_ALLOC_ORDER.find((bi) => !usedBayIndices.has(bi));
        if (chosenBay === undefined) chosenBay = idx % FIXED_BAY_X.length;
        usedBayIndices.add(chosenBay);
        const bayX = FIXED_BAY_X[chosenBay] + stagingShiftX;

        const group = buildBlenderAmbulance(v, kit, isClay);
        if (v.arriving) {
          group.position.set(32, 0.02, 14.8);
          group.rotation.y = -Math.PI / 2;
        } else {
          group.position.set(bayX, 0.02, bayZ);
          group.rotation.y = 0;
        }
        scene.add(group);
        vNode = {
          group,
          bayIdx: chosenBay,
          bayX,
          bayZ,
          mode: v.arriving ? 'ARRIVING' : 'PARKED',
          phase: v.arriving ? 'ARRIVE_LANE' : 'PARKED',
          phaseTimer: 0,
          turnTheta: 0
        };
        vehicleNodes.set(v.id, vNode);
      } else {
        // Update bay coordinates cleanly if Commander relocated Staging while car is parked or offscreen
        if (vNode.phase === 'PARKED' || vNode.phase === 'OFFSCREEN') {
          vNode.bayX = FIXED_BAY_X[vNode.bayIdx] + stagingShiftX;
          vNode.bayZ = stagingBayZ;
        }
        if (vNode.phase === 'OFFSCREEN' && !v.departed) {
          if (usedBayIndices.has(vNode.bayIdx)) {
            const freeBay = BAY_ALLOC_ORDER.find((bi) => !usedBayIndices.has(bi));
            if (freeBay !== undefined) {
              vNode.bayIdx = freeBay;
              vNode.bayX = FIXED_BAY_X[freeBay] + stagingShiftX;
            }
          }
          usedBayIndices.add(vNode.bayIdx);
        }
      }

      bayCoordsByVehId.set(v.id, { x: vNode.bayX, z: vNode.bayZ });
      vNode.minorOnly = Boolean(v.carryingMinorOnly);
      if (v.departed) {
        vNode.mode = 'DEPARTED';
      } else if (v.boarding) {
        vNode.mode = 'BOARDING';
      } else if (v.arriving) {
        vNode.mode = 'ARRIVING';
      } else {
        vNode.mode = 'PARKED';
      }
    });

    // Trigger 3D megaphone soundwave pulse whenever player broadcasts evacuation!
    if (gameStateData.lastMegaphoneTs && gameStateData.lastMegaphoneTs !== eng.lastMegaphoneTs) {
      eng.lastMegaphoneTs = gameStateData.lastMegaphoneTs;
      if (eng.megaphonePulse) {
        eng.megaphonePulse.active = true;
        eng.megaphonePulse.age = 0;
      }
    }

    // 3B. Sync Diverse Patients (男女老少 + Stryker Electric Gurney + Live Walking/Boarding!)
    const zoneBuckets = { unknown: [], red: [], yellow: [], green: [], black: [] };
    patients.forEach((p) => {
      if (p.transported) return;
      const bucket = zoneBuckets[p.status] || zoneBuckets.unknown;
      bucket.push(p);
    });

    const activeIds = new Set();
    const caredLocations = [];

    const useRiggedPatient = !isClay && Boolean(kit.patient_rigged);

    Object.entries(zoneBuckets).forEach(([zoneKey, list]) => {
      list.forEach((p, slotIdx) => {
        activeIds.add(p.id);
        let node = patientNodes.get(p.id);
        // ANY walking-capable casualty OR patient triaged Green MUST NEVER use or carry a stretcher!
        const isAmbulatory =
          zoneKey === 'green' ||
          p.category === 'green' ||
          p.vitals?.mentalRaw === 'obedient_walking' ||
          p.vitals?.initialMentalRaw === 'obedient_walking';
        const desiredPose = isAmbulatory ? (zoneKey === 'green' ? 'sitting' : 'standing') : 'supine';
        const demographic = getPatientDemographic(p.id);

        // In rigged mode, ONE persistent multi-clip actor smoothly transitions LieSupine <-> Walk <-> SitIdle!
        // In clay mode, swap static clay pose mesh when transitioning supine <-> sitting.
        const needsBuild = !node || (!node.isRigged && node.pose !== desiredPose);
        if (needsBuild) {
          if (node) {
            releaseCarrierPair(node);
            node.actor?.mixer?.stopAllAction();
            scene.remove(node.group);
          }

          const shirtPalette = isClay
            ? [0x38bdf8, 0xf97316, 0xa855f7, 0x10b981, 0xec4899, 0x3b82f6]
            : DEMOGRAPHIC_SHIRTS[demographic] || DEMOGRAPHIC_SHIRTS.male;
          const shirtHex = shirtPalette[p.id % shirtPalette.length];

          const group = new THREE.Group();
          const carrySubGroup = new THREE.Group();
          group.add(carrySubGroup);

          let actor = null;
          let stretcherMesh = null;
          let backpackMesh = null;

          if (useRiggedPatient) {
            const rigKeyMap = {
              male: 'patient_rigged',
              female: 'patient_female',
              elderly: 'patient_elderly',
              child: 'patient_child'
            };
            const rigKey = kit[rigKeyMap[demographic]] ? rigKeyMap[demographic] : 'patient_rigged';
            const clips = kit._anims?.[rigKey] || [];
            actor = createRiggedActor(
              kit[rigKey],
              clips,
              desiredPose === 'sitting' ? 'SitIdle' : desiredPose === 'standing' ? 'Idle' : 'LieSupine',
              { shirtHex }
            );
            actor.model.traverse((ch) => {
              if (ch.name && ch.name.includes('Backpack')) backpackMesh = ch;
            });
            const supineY = demographic === 'child' ? 0.55 : 0.51;
            actor.model.position.y = desiredPose === 'supine' ? supineY : 0.0;
            if (backpackMesh) backpackMesh.visible = desiredPose !== 'supine';
            carrySubGroup.add(actor.model);

            if (kit.stretcher && !isAmbulatory) {
              stretcherMesh = cloneModel(kit.stretcher);
              stretcherMesh.visible = desiredPose === 'supine';
              carrySubGroup.add(stretcherMesh);
            }
          } else {
            carrySubGroup.add(buildBlenderPatient(desiredPose === 'supine' ? 'supine' : 'sitting', kit, shirtHex));
          }

          const contactShadow = createContactShadow(1.15, 2.15, 0.55);
          if (desiredPose !== 'supine') contactShadow.scale.set(0.84, 1, 0.48);
          group.add(contactShadow);
          group.userData = { patientId: p.id };

          const haloMesh = new THREE.Mesh(
            haloGeo,
            new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false })
          );
          haloMesh.position.y = 0.08;
          haloMesh.visible = false;
          group.add(haloMesh);

          const clinicalRingMesh = new THREE.Mesh(
            clinicalRingGeo,
            new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.78, depthWrite: false })
          );
          clinicalRingMesh.position.y = 0.11;
          clinicalRingMesh.visible = false;
          group.add(clinicalRingMesh);

          const sheetGroup = new THREE.Group();
          if (!isClay && kit.body_sheet) {
            const draped = cloneModel(kit.body_sheet);
            draped.position.y = 0.15;
            sheetGroup.add(draped);
          } else {
            const mainSheet = new THREE.Mesh(
              new THREE.CapsuleGeometry(0.32, 1.05, 6, 12),
              new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.92 })
            );
            mainSheet.rotation.x = Math.PI / 2;
            mainSheet.scale.set(1.15, 1.0, 0.52);
            mainSheet.position.y = 0.28;
            sheetGroup.add(mainSheet);
          }
          sheetGroup.visible = false;
          carrySubGroup.add(sheetGroup);

          const badgeCanvas = document.createElement('canvas');
          badgeCanvas.width = 160;
          badgeCanvas.height = 160;
          const badgeTex = new THREE.CanvasTexture(badgeCanvas);
          badgeTex.colorSpace = THREE.SRGBColorSpace;
          const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, depthTest: false }));
          sprite.scale.set(isClay ? 1.9 : 1.72, isClay ? 1.9 : 1.72, 1);
          const badgeY = demographic === 'child' ? (desiredPose === 'sitting' ? 1.85 : 2.15) : (desiredPose === 'sitting' ? 2.2 : 2.35);
          sprite.position.set(0, badgeY, 0);
          group.add(sprite);

          const spawnCol = slotIdx % 4;
          const spawnRow = Math.floor(slotIdx / 4);
          const prevPos = node
            ? node.group.position.clone()
            : new THREE.Vector3(-5.4 + spawnCol * 3.6, 0.02, -6.5 - spawnRow * 2.5);
          group.position.copy(prevPos);
          scene.add(group);

          node = {
            group,
            carrySubGroup,
            actor,
            stretcherMesh,
            backpackMesh,
            demographic,
            contactShadow,
            isRigged: useRiggedPatient,
            carrierPair: null,
            pose: desiredPose,
            badgeCanvas,
            badgeTex,
            badgeSprite: sprite,
            haloMesh,
            clinicalRingMesh,
            sheetGroup,
            isBoarding: false,
            targetPos: prevPos.clone()
          };
          patientNodes.set(p.id, node);
        }

        node.pose = desiredPose;
        if (node.stretcherMesh) {
          node.stretcherMesh.visible = desiredPose === 'supine';
        }
        if (desiredPose !== 'supine') {
          releaseCarrierPair(node);
        }
        if (node.backpackMesh) {
          node.backpackMesh.visible = desiredPose !== 'supine';
        }
        if (node.contactShadow) {
          if (desiredPose !== 'supine') {
            node.contactShadow.scale.set(0.84, 1, 0.48);
          } else {
            node.contactShadow.scale.set(1, 1, 1);
          }
        }
        if (node.badgeSprite) {
          const isKid = node.demographic === 'child';
          node.badgeSprite.position.y = isKid ? (desiredPose !== 'supine' ? 1.85 : 2.15) : (desiredPose !== 'supine' ? 2.2 : 2.35);
        }
        node.group.visible = true;
        const isSel = selectedPatientId === p.id;
        node.haloMesh.visible = isSel;
        node.sheetGroup.visible = Boolean(p.coveredBlack);

        // Role-Specific 3D Clinical Cue Rings
        // NOTE: In BOTH TREATMENT and TRIAGE modes, ZERO diagnostic/LSI hint rings — officers must assess vitals clinically!
        if (node.clinicalRingMesh) {
          const activeTreatingEmt = emts.find((e) => e.patientId === p.id);
          if (role === 'TREATMENT') {
            if (activeTreatingEmt) {
              node.clinicalRingMesh.visible = true;
              node.clinicalRingMesh.material.color.setHex(activeTreatingEmt.type === 'ALS' ? 0xf59e0b : 0x38bdf8);
            } else {
              node.clinicalRingMesh.visible = false;
            }
          } else if (role === 'TRIAGE') {
            node.clinicalRingMesh.visible = false;
          } else if ((p.vitals?.hasLimbBleed && !p.vitals?.tourniquetApplied) || (p.vitals?.hasTorsoBleed && !p.vitals?.pressureDressingApplied)) {
            if (p.hp > 0 && p.status !== 'black') {
              node.clinicalRingMesh.visible = true;
              node.clinicalRingMesh.material.color.setHex(0xef4444);
            } else {
              node.clinicalRingMesh.visible = false;
            }
          } else {
            node.clinicalRingMesh.visible = false;
          }
        }

        // Dirty-check patient badge key -> avoids 95% of redundant CPU Canvas & GPU texture uploads!
        const badgeKey = `${p.status}|${Math.round((p.hp ?? 100) / 5)}|${p.isStabilized ? 1 : 0}|${p.hasMatCare ? 1 : 0}|${p.coveredBlack ? 1 : 0}|${isSel ? 1 : 0}|${role}`;
        if (node.lastBadgeKey !== badgeKey) {
          node.lastBadgeKey = badgeKey;
          drawCircularPatientMarker(node.badgeCanvas, p, isSel, false, role);
          node.badgeTex.needsUpdate = true;
        }

        if (p.boardingVehicleId && bayCoordsByVehId.has(p.boardingVehicleId)) {
          // Patient is actively walking (Green) or carried by 2 EMTs (Red/Yellow) to ambulance tailgate!
          const bay = bayCoordsByVehId.get(p.boardingVehicleId);
          node.isBoarding = true;
          node.targetPos.set(bay.x, 0.02, bay.z - 2.95);
          // Escorting EMT stands cleanly beside rear ambulance doors ready to receive patient
          caredLocations.unshift({ x: bay.x + 1.05, z: bay.z - 2.55, yaw: -Math.PI / 2, isTreating: false });
        } else if (zoneKey === 'unknown') {
          node.isBoarding = false;
          // Generous spacing (3.6m x 2.6m) so stretchers NEVER overlap!
          const col = slotIdx % 4;
          const row = Math.floor(slotIdx / 4);
          node.targetPos.set(-5.4 + col * 3.6, 0.02, -6.4 - row * 2.6);
        } else {
          node.isBoarding = false;
          const st = ZONE_STATIONS[zoneKey];
          const cols = zoneKey === 'green' ? 3 : 2;
          const col = slotIdx % cols;
          const row = Math.floor(slotIdx / cols);
          const spacingX = zoneKey === 'green' ? 1.8 : 2.55;
          const spacingZ = zoneKey === 'green' ? 1.55 : 2.15;
          const tx = st.x + matsOffX - ((cols - 1) * spacingX) / 2 + col * spacingX;
          const tz = st.z + matsOffZ - 1.0 + row * spacingZ;
          // Sit/lie directly on top of the tarp surface (tarp cloth is at y=0.085..0.095)
          node.targetPos.set(tx, isClay ? 0.14 : 0.095, tz);

          if (p.hasMatCare && zoneKey !== 'black' && zoneKey !== 'green') {
            caredLocations.push({ x: tx + 0.78, z: tz + 0.15, yaw: -Math.PI / 2, isTreating: true });
          }
        }
      });
    });

    patientNodes.forEach((node, pid) => {
      if (!activeIds.has(pid)) {
        node.group.visible = false;
        releaseCarrierPair(node);
      }
    });

    // Auto-frame newly selected untriaged patient gently in TRIAGE mode
    if (role === 'TRIAGE' && selectedPatientId && lastFocusedPatientRef.current !== selectedPatientId) {
      lastFocusedPatientRef.current = selectedPatientId;
      const selNode = patientNodes.get(selectedPatientId);
      const selPatient = patients.find((p) => p.id === selectedPatientId);
      if (selNode && selPatient && selPatient.status === 'unknown') {
        const container = mountRef.current;
        const isPortrait = container ? container.clientWidth / Math.max(1, container.clientHeight) < 0.88 : true;
        const fx = selNode.targetPos.x * 0.42;
        const fz = selNode.targetPos.z;
        eng.cameraGlide.pos.set(fx, isPortrait ? 18.5 : 14.5, fz + (isPortrait ? 12.8 : 11.5));
        eng.cameraGlide.target.set(fx, 0.7, fz);
        eng.cameraGlide.active = true;
      }
    }

    // 3C. Assign EMT walking target positions (Treatment Officer sees LIVE ALS vs BLS roster!)
    if (role === 'TREATMENT') {
      emtPool.forEach((emtMesh, idx) => {
        const emtRec = emts[idx];
        if (!emtRec) {
          emtMesh.visible = false;
          if (emtMesh.userData.alsBadge) emtMesh.userData.alsBadge.visible = false;
          if (emtMesh.userData.blsBadge) emtMesh.userData.blsBadge.visible = false;
          return;
        }
        emtMesh.visible = true;
        if (emtMesh.userData.alsBadge) emtMesh.userData.alsBadge.visible = emtRec.type === 'ALS';
        if (emtMesh.userData.blsBadge) emtMesh.userData.blsBadge.visible = emtRec.type !== 'ALS';

        const assignedNode = emtRec.patientId ? patientNodes.get(emtRec.patientId) : null;
        if (assignedNode && assignedNode.group.visible) {
          const tx = assignedNode.targetPos.x + 0.82;
          const tz = assignedNode.targetPos.z + 0.12;
          if (!emtMesh.userData.targetPos) emtMesh.position.set(tx, 0.02, tz);
          emtMesh.userData.targetPos = new THREE.Vector3(tx, 0.02, tz);
          emtMesh.userData.restYaw = -Math.PI / 2;
          emtMesh.userData.isTreating = true;
        } else {
          // Idle ALS/BLS EMT waits cleanly along the West Treatment staging curb!
          const sx = emtRec.type === 'ALS' ? -9.2 : 9.2;
          const sz = 2.0 + (idx % 3) * 1.75;
          if (!emtMesh.userData.targetPos) emtMesh.position.set(sx, 0.02, sz);
          emtMesh.userData.targetPos = new THREE.Vector3(sx, 0.02, sz);
          emtMesh.userData.restYaw = emtRec.type === 'ALS' ? Math.PI / 2 : -Math.PI / 2;
          emtMesh.userData.isTreating = false;
        }
      });
    } else {
      const emtLimit = Math.min(emtPool.length, manpower.onSceneEmts || 2);
      emtPool.forEach((emtMesh, idx) => {
        if (emtMesh.userData.alsBadge) emtMesh.userData.alsBadge.visible = false;
        if (emtMesh.userData.blsBadge) emtMesh.userData.blsBadge.visible = false;
        if (idx < emtLimit && idx < caredLocations.length) {
          const loc = caredLocations[idx];
          if (!emtMesh.visible) {
            emtMesh.position.set(loc.x, 0.02, loc.z);
          }
          emtMesh.visible = true;
          emtMesh.userData.targetPos = new THREE.Vector3(loc.x, 0.02, loc.z);
          emtMesh.userData.restYaw = loc.yaw ?? -Math.PI / 2;
          emtMesh.userData.isTreating = loc.isTreating !== false;
        } else if (idx < Math.min(2, emtLimit)) {
          const sx = -9.4 + idx * 1.4;
          const sz = 1.6;
          if (!emtMesh.visible) {
            emtMesh.position.set(sx, 0.02, sz);
          }
          emtMesh.visible = true;
          emtMesh.userData.targetPos = new THREE.Vector3(sx, 0.02, sz);
          emtMesh.userData.restYaw = 0.5;
          emtMesh.userData.isTreating = false;
        } else {
          emtMesh.visible = false;
        }
      });
    }
  }, [gameStateData, selectedPatientId, pendingAction, showTacticalOverlay, modelsReady]);

  const flyToPreset = (key) => {
    const eng = engineRef.current;
    const container = mountRef.current;
    if (!eng || !container) return;
    const isPortrait = container.clientWidth / Math.max(1, container.clientHeight) < 0.88;
    const preset = getCameraPresets(isPortrait)[key];
    if (!preset) return;
    setActivePreset(key);
    eng.cameraGlide.pos.set(...preset.pos);
    eng.cameraGlide.target.set(...preset.target);
    eng.cameraGlide.active = true;
  };

  const cycleCameraPreset = () => {
    const idx = PRESET_KEYS.indexOf(activePreset);
    const nextKey = PRESET_KEYS[(idx + 1) % PRESET_KEYS.length];
    flyToPreset(nextKey);
  };

  const cycleWeather = () => {
    setWeatherMode((prev) => (prev === 'day' ? 'dusk' : prev === 'dusk' ? 'rain_night' : 'day'));
  };

  const megaphoneCd = gameStateData?.skillsCooldown?.action_megaphone || 0;
  const activePresetLabel = getCameraPresets(true)[activePreset]?.label || '全景';

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: isClay ? '#e7d9c9' : '#1e2530'
      }}
    >
      <div ref={mountRef} style={{ width: '100%', height: '100%', touchAction: 'none' }} />

      {!modelsReady && !webglFailed && (
        <div
          className="ah-hud-glass"
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            padding: '0.5rem 1rem',
            borderRadius: '999px',
            fontSize: '0.78rem',
            fontWeight: 800,
            zIndex: 35,
            pointerEvents: 'none'
          }}
        >
          ⏳ 載入寫實 PBR 3D 場景中...
        </div>
      )}

      {webglFailed && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            textAlign: 'center',
            backgroundColor: 'var(--bg-app)',
            color: 'var(--text-main)',
            gap: '0.5rem',
            zIndex: 40
          }}
        >
          <Compass size={32} color="var(--accent)" />
          <div style={{ fontWeight: 900, fontSize: '0.95rem' }}>此瀏覽器分頁尚未開啟 WebGL 硬體 3D 加速</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', maxWidth: '380px', lineHeight: 1.5 }}>
            請於手機 Safari／Chrome 開啟，或在電腦 Chrome 設定開啟「使用圖形加速功能」以體驗 360° 3D 新竹災害現場。
          </div>
        </div>
      )}

      {/* Compact Translucent Floating Right-Edge Controls */}
      <div
        style={{
          position: 'absolute',
          top: `${rightControlsTop}px`,
          right: '10px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '6px',
          zIndex: 24,
          pointerEvents: 'none'
        }}
      >
        <button
          type="button"
          onClick={() => flyToPreset(getDefaultPresetForRole(playerRole))}
          className="ah-btn ah-hud-glass"
          title="回正目前角色專屬主視角"
          style={{ pointerEvents: 'auto', padding: '6px 10px', borderRadius: '999px', fontSize: '0.72rem' }}
        >
          <RotateCcw size={13} />
          <span>回正</span>
        </button>

        {playerRole === 'COMMANDER' && (
          <button
            type="button"
            onClick={() => setShowTacticalOverlay((v) => !v)}
            className="ah-btn ah-hud-glass"
            title="切換熱／暖／冷 ICS 分區框線"
            style={{
              pointerEvents: 'auto',
              padding: '6px 10px',
              borderRadius: '999px',
              fontSize: '0.72rem',
              borderColor: showTacticalOverlay ? 'var(--accent)' : 'var(--hud-border)'
            }}
          >
            <Compass size={13} color={showTacticalOverlay ? '#38bdf8' : 'var(--hud-text-dim)'} />
            <span>{showTacticalOverlay ? '分區開' : '分區關'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={cycleCameraPreset}
          className="ah-btn ah-hud-glass"
          title="切換鏡頭視角（全景／地墊／熱區／車道）"
          style={{ pointerEvents: 'auto', padding: '6px 10px', borderRadius: '999px', fontSize: '0.72rem' }}
        >
          <Camera size={13} color="var(--accent)" />
          <span>{activePresetLabel}</span>
        </button>

        <button
          type="button"
          onClick={cycleWeather}
          className="ah-btn ah-hud-glass"
          title="切換光影氛圍（晴午／黃昏／雨夜）"
          style={{ pointerEvents: 'auto', padding: '6px 10px', borderRadius: '999px', fontSize: '0.72rem' }}
        >
          {weatherMode === 'rain_night' ? (
            <>
              <CloudRain size={13} color="#38bdf8" /> 雨夜
            </>
          ) : weatherMode === 'dusk' ? (
            <>
              <Sunset size={13} color="#fb923c" /> 黃昏
            </>
          ) : (
            <>
              <Sun size={13} color="#facc15" /> 晴午
            </>
          )}
        </button>

        {onMegaphoneClick && (
          <button
            type="button"
            disabled={megaphoneCd > 0}
            onClick={onMegaphoneClick}
            className="ah-btn ah-glass-pill"
            title="擴音器廣播：引導可行走輕傷集中綠區"
            style={{
              pointerEvents: 'auto',
              padding: '6px 10px',
              borderRadius: '999px',
              backgroundColor: megaphoneCd > 0 ? 'var(--hud-bg)' : isClay ? 'rgba(234,88,12,0.88)' : 'rgba(8,145,178,0.88)',
              color: megaphoneCd > 0 ? 'var(--hud-text-dim)' : '#ffffff',
              border: '1px solid rgba(255,255,255,0.28)',
              fontSize: '0.72rem'
            }}
          >
            <Megaphone size={13} />
            <span>{megaphoneCd > 0 ? `${megaphoneCd}s` : copy.hud.megaphoneBtn}</span>
          </button>
        )}
      </div>
    </div>
  );
}

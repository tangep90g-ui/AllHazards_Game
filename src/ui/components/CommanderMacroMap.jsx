import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  Layers,
  Wind,
  Compass,
  Eye,
  EyeOff,
  Map as MapIcon,
  Satellite,
  AlertTriangle,
  Box,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  ShieldCheck
} from 'lucide-react';
import {
  getCommanderSiteConfig,
  getWindCompassLabel,
  getDownwindVectorPct,
  evaluateMacroPlacement
} from '../../assets/data/commander_sites';

const BOARD_W = 160;
const BOARD_H = 120;

// Module-level texture caches so switching Macro <-> Close-Up 3D is instant with a single WebGL context!
const sharedAerialTextures = new Map();
const sharedVectorTextures = new Map();

// Cached lightweight Blender 3D miniature facility models (Realistic only, zero Clay overhead!)
let macroMiniKitPromise = null;
export function loadMacroMiniKit() {
  if (macroMiniKitPromise) return macroMiniKitPromise;
  const loader = new GLTFLoader();
  const keys = ['icp_van', 'decon_tent', 'ambulance'];
  macroMiniKitPromise = Promise.all(
    keys.map(
      (k) =>
        new Promise((resolve) => {
          loader.load(
            `/models/realistic/${k}.glb`,
            (gltf) => resolve([k, gltf.scene]),
            undefined,
            () => resolve([k, null])
          );
        })
    )
  ).then((entries) => {
    const kit = {};
    entries.forEach(([k, scene]) => {
      if (scene) kit[k] = scene;
    });
    return kit;
  });
  return macroMiniKitPromise;
}

function disposeGroupResources(grp) {
  if (!grp) return;
  grp.traverse((child) => {
    if (child.isSprite && child.material?.map) {
      child.material.map.dispose();
      child.material.dispose();
    } else if (child.isLine && child.geometry) {
      child.geometry.dispose();
      child.material?.dispose?.();
    }
  });
  grp.clear();
}

function buildMini4ColorMatsMesh() {
  const grp = new THREE.Group();
  const padDefs = [
    { x: -2.4, z: 2.1, hex: 0xdc2626 },  // Red
    { x: 2.4, z: 2.1, hex: 0xeab308 },   // Yellow
    { x: 2.4, z: -2.1, hex: 0x16a34a },  // Green
    { x: -2.4, z: -2.1, hex: 0x1e293b }  // Black
  ];
  padDefs.forEach((pd) => {
    const matMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.1, 0.24, 3.4),
      new THREE.MeshStandardMaterial({ color: pd.hex, roughness: 0.72 })
    );
    matMesh.position.set(pd.x, 0.14, pd.z);
    grp.add(matMesh);
    const border = new THREE.Mesh(
      new THREE.BoxGeometry(4.3, 0.12, 3.6),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
    );
    border.position.set(pd.x, 0.08, pd.z);
    grp.add(border);
  });
  return grp;
}

const FACILITY_META = {
  icp: { label: 'ICP 指揮站', short: 'ICP指揮站', icon: '📡', bg: '#0f172a', hex: 0x38bdf8 },
  decon: { label: '除污站 Decon', short: '除污站', icon: '🚿', bg: '#7c2d12', hex: 0xfb923c },
  treatment: { label: '醫療處置區', short: '處置區', icon: '⚕️', bg: '#065f46', hex: 0x4ade80 },
  staging: { label: '車輛集結區', short: '集結區', icon: '🚑', bg: '#4c1d95', hex: 0xa78bfa }
};

function pctToWorld(xPct, yPct) {
  return {
    x: ((xPct / 100) - 0.5) * BOARD_W,
    z: ((yPct / 100) - 0.5) * BOARD_H
  };
}

function worldToPct(wx, wz) {
  return {
    x: Math.max(3, Math.min(97, (wx / BOARD_W + 0.5) * 100)),
    y: Math.max(4, Math.min(96, (wz / BOARD_H + 0.5) * 100))
  };
}

/**
 * Render a crisp 2048x1536 Google-Maps-style Hidden-Buildings Vector Road/Park/Lot CanvasTexture
 */
function buildVectorMapTexture(site) {
  const W = 2048;
  const H = 1536;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, W, H);

  // Subtle tactical coordinate grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 2;
  for (let gx = 0; gx <= W; gx += 128) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy <= H; gy += 128) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  const sx = (p) => (p / 100) * W;
  const sy = (p) => (p / 100) * H;

  // Parks (mint green)
  (site.schematic?.parks || []).forEach((pk) => {
    ctx.fillStyle = '#d1fae5';
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(sx(pk.x), sy(pk.y), sx(pk.w), sy(pk.h), 20);
    ctx.fill();
    ctx.stroke();
  });

  // Open Staging Parking Lots (soft sky blue)
  (site.schematic?.lots || []).forEach((lt) => {
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(sx(lt.x), sy(lt.y), sx(lt.w), sy(lt.h), 18);
    ctx.fill();
    ctx.stroke();
  });

  // Hidden real buildings -> clean Google-Maps faded light-gray footprints
  (site.schematic?.buildings || []).forEach((bl) => {
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(sx(bl.x), sy(bl.y), sx(bl.w), sy(bl.h), 14);
    ctx.fill();
    ctx.stroke();
  });

  // Crisp arterial roads & railway tracks
  (site.schematic?.roads || []).forEach((rd) => {
    const rx = sx(rd.x);
    const ry = sy(rd.y);
    const rw = sx(rd.w);
    const rh = sy(rd.h);
    ctx.fillStyle = rd.axis === 'rail' ? '#cbd5e1' : '#ffffff';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 5;
    ctx.strokeRect(rx, ry, rw, rh);

    if (rd.axis === 'h') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(rx, ry + rh / 2);
      ctx.lineTo(rx + rw, ry + rh / 2);
      ctx.stroke();
    } else if (rd.axis === 'v') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(rx + rw / 2, ry);
      ctx.lineTo(rx + rw / 2, ry + rh);
      ctx.stroke();
    } else if (rd.axis === 'rail') {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 10;
      ctx.setLineDash([28, 18]);
      ctx.beginPath();
      ctx.moveTo(rx, ry + rh / 2);
      ctx.lineTo(rx + rw, ry + rh / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Create a high-DPI crisp rounded pill billboard Sprite for 3D roads, landmarks, stations & crisis actions
 */
function makePillSprite(text, { sub = '', bg = 'rgba(15,23,42,0.92)', fg = '#ffffff', border = '#38bdf8', scaleX = 18, scaleY = 4.6 } = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = sub ? 148 : 112;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  // Drop shadow + rounded pill
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(14, 12, c.width - 28, c.height - 24, 26);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(14, 12, c.width - 28, c.height - 24, 26);
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 32px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(text, c.width / 2, sub ? 54 : c.height / 2 + 1);

  if (sub) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 22px "PingFang TC", "Noto Sans TC", sans-serif';
    ctx.fillText(sub.slice(0, 22), c.width / 2, 102);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(scaleX, sub ? scaleY * 1.32 : scaleY, 1);
  return sp;
}

export default function CommanderMacroMap({
  gameStateData,
  pendingFacility,
  pendingCrisisDeployment,
  onPlaceFacility,
  onPlaceCrisisMarker,
  onSwitchTo3D,
  rightControlsTop = 104,
  paused = false
}) {
  const scenarioId = gameStateData?.currentScenario?.id || 'scenario_collapse';
  const difficulty = gameStateData?.difficulty || 'combat';
  const isTrain = difficulty === 'train';
  const isNightmare = difficulty === 'nightmare';
  const cmd = gameStateData?.commander || {};
  const site = getCommanderSiteConfig(scenarioId);
  const preset = cmd.weatherPreset || site.presets[0];
  const windDeg = cmd.currentWindDeg ?? preset.windFromDeg;
  const windSpeed = cmd.windSpeedMs ?? preset.windSpeedMs;
  const placements = cmd.placements || {};
  const crisisMarkers = cmd.crisisMarkers || [];
  const interferenceIssues = cmd.interference?.issues || [];
  const cmdPhase = cmd.phase || 'SETUP';
  const patients = gameStateData?.patients || [];
  const staffAlloc = gameStateData?.staffAllocation || { triage: 2, treatment: 2, transport: 2 };

  // Live Stage-2 Section Queues for floating 3D bottleneck plates on the sandtable
  const triageQ = patients.filter((p) => !p.transported && p.status === 'unknown').length;
  const treatQ = patients.filter(
    (p) => !p.transported && !p.isStabilized && p.hp > 0 && (p.status === 'red' || p.status === 'yellow')
  ).length;
  const transQ = patients.filter(
    (p) => !p.transported && !p.assignedVehicleId && (p.isStabilized || p.status === 'green') && p.status !== 'black' && p.status !== 'unknown'
  ).length;

  // Deterministic fingerprints so React ALWAYS redraws 3D facilities & flows immediately on click!
  const placementsKey = JSON.stringify(
    ['icp', 'decon', 'treatment', 'staging'].map((k) => {
      const r = placements[k];
      return r ? [k, r.x, r.y, r.danger, r.optimal] : null;
    })
  );
  const crisisKey = JSON.stringify(crisisMarkers.map((m) => [m.id, m.x, m.y, m.safe]));
  const interKey = JSON.stringify(interferenceIssues.map((it) => [it.code, it.from, it.to]));

  // Google-Maps-Style 5 Independent Toggleable Layers + 3D Camera State
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);
  const [showRealBuildings, setShowRealBuildings] = useState(true);
  const [showRoads, setShowRoads] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [showWindPlume, setShowWindPlume] = useState(true);
  const [showCrisisLayer, setShowCrisisLayer] = useState(true);
  const [showZoneGuide, setShowZoneGuide] = useState(isTrain);
  const [is3DTilt, setIs3DTilt] = useState(true);
  const [trainConfirm, setTrainConfirm] = useState(null);
  const [miniKitVer, setMiniKitVer] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);

  const mountRef = useRef(null);
  const engRef = useRef(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const miniKitRef = useRef({});
  const prevCmdPhaseRef = useRef(cmdPhase);
  const livePropsRef = useRef({
    pendingFacility,
    pendingCrisisDeployment,
    cmdPhase,
    isTrain,
    site,
    windDeg,
    preset,
    onPlaceFacility,
    onPlaceCrisisMarker,
    onSwitchTo3D
  });
  livePropsRef.current = {
    pendingFacility,
    pendingCrisisDeployment,
    cmdPhase,
    isTrain,
    site,
    windDeg,
    preset,
    onPlaceFacility,
    onPlaceCrisisMarker,
    onSwitchTo3D
  };

  // Load lightweight Blender 3D miniature models (icp_van, decon_tent, ambulance)
  useEffect(() => {
    let active = true;
    loadMacroMiniKit().then((kit) => {
      if (!active) return;
      miniKitRef.current = kit || {};
      setMiniKitVer((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  // 1. Initialize True Three.js Interactive 3D District Tactical Tabletop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const onContextLost = (ev) => {
      ev.preventDefault();
    };
    const onContextRestored = () => {
      renderer.setSize(container.clientWidth || 360, container.clientHeight || 640);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    const wInit = container.clientWidth || 360;
    const hInit = container.clientHeight || 640;
    const isPortrait = wInit / hInit < 0.9;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPortrait ? 1.45 : 1.75));
    renderer.setSize(wInit, hInit);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);

    const camera = new THREE.PerspectiveCamera(40, wInit / hInit, 1, 600);
    // Start in an impressive 3D elevated district perspective (easily toggleable to pure 90° top-down!)
    camera.position.set(0, isPortrait ? 132 : 108, isPortrait ? 86 : 74);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.screenSpacePanning = false;
    controls.minPolarAngle = 0.04; // Allows pure 90° top-down Google-Maps view!
    controls.maxPolarAngle = 1.18; // Allows dramatic 3D oblique perspective!
    controls.minDistance = 42;
    controls.maxDistance = 235;

    const hemi = new THREE.HemisphereLight(0xe2f1ff, 0x1e293b, 0.9);
    const sun = new THREE.DirectionalLight(0xfff4d6, 1.35);
    sun.position.set(55, 95, 45);
    scene.add(hemi, sun);

    // Wide Dark Tactical Surround Apron (so zooming out never reveals empty void!)
    const surroundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 340),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 })
    );
    surroundMesh.rotation.x = -Math.PI / 2;
    surroundMesh.position.y = -0.15;
    scene.add(surroundMesh);

    // Main Interactive 160m x 120m Hsinchu District Map Board
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.02
    });
    const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W, BOARD_H), boardMat);
    boardMesh.rotation.x = -Math.PI / 2;
    scene.add(boardMesh);

    // Crisp tactical border frame around the 160x120 board
    const borderPts = [
      new THREE.Vector3(-BOARD_W / 2, 0.25, -BOARD_H / 2),
      new THREE.Vector3(BOARD_W / 2, 0.25, -BOARD_H / 2),
      new THREE.Vector3(BOARD_W / 2, 0.25, BOARD_H / 2),
      new THREE.Vector3(-BOARD_W / 2, 0.25, BOARD_H / 2),
      new THREE.Vector3(-BOARD_W / 2, 0.25, -BOARD_H / 2)
    ];
    const borderLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(borderPts),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    scene.add(borderLine);

    // Dedicated Layer Groups
    const buildings3DGroup = new THREE.Group();
    const roadsLayerGroup = new THREE.Group();
    const landmarksLayerGroup = new THREE.Group();
    const zoneGuideGroup = new THREE.Group();
    const windPlumeGroup = new THREE.Group();
    const stationsGroup = new THREE.Group();
    const liveOpsGroup = new THREE.Group();
    const crisisMarkersGroup = new THREE.Group();
    scene.add(
      buildings3DGroup,
      zoneGuideGroup,
      windPlumeGroup,
      roadsLayerGroup,
      landmarksLayerGroup,
      stationsGroup,
      liveOpsGroup,
      crisisMarkersGroup
    );

    // Volumetric 3D Animated Smoke / Chemical Plume Clouds (drifts continuously along live wind!)
    const smokePuffs = [];
    const puffGeo = new THREE.DodecahedronGeometry(3.2, 1);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        transparent: true,
        opacity: 0.45,
        roughness: 1,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(puffGeo, mat);
      windPlumeGroup.add(mesh);
      smokePuffs.push({ mesh, phase: i / 16 });
    }

    // 3D Wind Direction Arrow Indicator hovering near hazard
    const windArrowGroup = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 11, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.5 })
    );
    shaft.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 4.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.65 })
    );
    head.rotation.x = Math.PI / 2;
    head.position.z = 7.2;
    windArrowGroup.add(shaft, head);
    windPlumeGroup.add(windArrowGroup);

    const cameraGlide = { active: false, pos: new THREE.Vector3(), target: new THREE.Vector3() };

    // Raycast click handler (ignores drag/orbit gestures > 8px so rotation never misfires placement!)
    const raycaster = new THREE.Raycaster();
    const downPos = { x: 0, y: 0 };

    const onPointerDown = (ev) => {
      downPos.x = ev.clientX;
      downPos.y = ev.clientY;
      cameraGlide.active = false;
    };

    const onPointerUp = (ev) => {
      const lp = livePropsRef.current;
      if (Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) > 8) return;

      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);

      const activeMode = lp.pendingFacility ? 'facility' : lp.pendingCrisisDeployment ? 'crisis' : null;
      if (!activeMode) {
        // Plan 3: In Stage 2 OPS, tapping any placed 3D station inspects it in Close-Up 3D!
        if (lp.cmdPhase === 'OPS' && lp.onSwitchTo3D) {
          const stHits = raycaster.intersectObjects(stationsGroup.children, true);
          if (stHits.length > 0) {
            lp.onSwitchTo3D();
          }
        }
        return;
      }

      const hits = raycaster.intersectObject(boardMesh, false);
      if (hits.length === 0) return;

      const pt3 = hits[0].point;
      const pctPt = worldToPct(pt3.x, pt3.z);

      if (activeMode === 'crisis') {
        if (lp.isTrain) {
          const check = evaluateMacroPlacement(
            lp.site,
            lp.pendingCrisisDeployment.rule === 'cold' ? 'staging' : 'decon',
            pctPt,
            lp.windDeg,
            lp.preset
          );
          if (check.inPlume || (lp.pendingCrisisDeployment.rule !== 'perimeter' && check.inHot)) {
            setTrainConfirm({
              mode: 'crisis',
              pt: pctPt,
              reason: `【${lp.pendingCrisisDeployment.label}】${check.reason}`
            });
            return;
          }
        }
        setTrainConfirm(null);
        lp.onPlaceCrisisMarker?.(pctPt);
        return;
      }

      if (lp.isTrain) {
        const check = evaluateMacroPlacement(lp.site, lp.pendingFacility, pctPt, lp.windDeg, lp.preset);
        if (check.danger) {
          setTrainConfirm({ mode: 'facility', facility: lp.pendingFacility, pt: pctPt, reason: check.reason });
          return;
        }
      }
      setTrainConfirm(null);
      lp.onPlaceFacility?.(lp.pendingFacility, pctPt);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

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
        camera.position.lerp(cameraGlide.pos, 0.12);
        controls.target.lerp(cameraGlide.target, 0.12);
        if (camera.position.distanceTo(cameraGlide.pos) < 0.6) {
          cameraGlide.active = false;
        }
      }
      controls.update();

      // Animate 3D volumetric drifting smoke/hazmat plume along live wind vector!
      const eng = engRef.current;
      if (eng && windPlumeGroup.visible) {
        const hz = eng.hazardWorld || { x: 0, z: 0 };
        const wDeg = eng.windDeg ?? 45;
        const plumeDist = eng.plumeWorldLen ?? 72;
        const { dx, dy } = getDownwindVectorPct(wDeg);
        const isHaz = Boolean(eng.isHazmat);
        const speedFactor = 0.14 + Math.min(0.18, (eng.windSpeed || 8) * 0.012);

        smokePuffs.forEach((p, idx) => {
          const prog = (t * speedFactor + p.phase) % 1.0;
          const spread = (idx % 2 === 0 ? 1 : -1) * (0.14 + (idx % 3) * 0.08) * prog * plumeDist * 0.42;
          // Perpendicular vector (-dy, dx)
          p.mesh.position.set(
            hz.x + dx * prog * plumeDist + -dy * spread,
            2.2 + prog * 13.5,
            hz.z + dy * prog * plumeDist + dx * spread
          );
          const sc = 0.65 + prog * 2.5;
          p.mesh.scale.set(sc, sc * 0.72, sc);
          p.mesh.material.color.setHex(isHaz ? 0xfacc15 : 0x94a3b8);
          p.mesh.material.opacity = (isHaz ? 0.56 : 0.46) * (1 - prog * 0.75);
        });

        windArrowGroup.position.set(hz.x + dx * 16, 8.5 + Math.sin(t * 2.8) * 0.6, hz.z + dy * 16);
        windArrowGroup.rotation.y = Math.atan2(dx, dy);
      }

      // Animate Stage-2 live rescue casualty/ambulance flow particles along real Commander corridors!
      if (eng && Array.isArray(eng.flowParticles)) {
        eng.flowParticles.forEach((fp) => {
          const prog = (t * fp.speed + fp.phase) % 1.0;
          fp.mesh.position.set(
            fp.a.x + (fp.b.x - fp.a.x) * prog,
            1.45 + Math.sin(prog * Math.PI) * 0.65,
            fp.a.z + (fp.b.z - fp.a.z) * prog
          );
        });
      }

      // Gentle pulse on crisis cordon rings & interference rings
      crisisMarkersGroup.children.forEach((grp) => {
        const ring = grp.userData?.pulseRing;
        if (ring) {
          const s = 1 + Math.sin(t * 4.2) * 0.05;
          ring.scale.set(s, s, 1);
        }
      });

      renderer.render(scene, camera);
    };
    animate();

    engRef.current = {
      scene,
      camera,
      controls,
      cameraGlide,
      boardMat,
      surroundMesh,
      buildings3DGroup,
      roadsLayerGroup,
      landmarksLayerGroup,
      zoneGuideGroup,
      windPlumeGroup,
      stationsGroup,
      liveOpsGroup,
      crisisMarkersGroup,
      flowParticles: [],
      aerialTextures: sharedAerialTextures,
      vectorTextures: sharedVectorTextures,
      loadedSiteId: null,
      hazardWorld: { x: 0, z: 0 },
      windDeg: 45,
      windSpeed: 8,
      plumeWorldLen: 72,
      isHazmat: false
    };

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      renderer.dispose();
      engRef.current = null;
    };
  }, []);

  // 2. Sync Site Textures (Satellite vs Hidden-Buildings Vector), 3D Building Massing, Roads & Landmarks
  useEffect(() => {
    const eng = engRef.current;
    if (!eng) return;

    const texLoader = new THREE.TextureLoader();

    // Update base texture: Satellite Aerial Photo OR Clean Google-Maps Vector Road Texture
    if (showRealBuildings) {
      eng.scene.background.setHex(0x0b1220);
      eng.surroundMesh.material.color.setHex(0x0f172a);
      if (eng.aerialTextures.has(site.id)) {
        eng.boardMat.map = eng.aerialTextures.get(site.id);
        eng.boardMat.color.setHex(isNightmare ? 0xbcc6d4 : 0xffffff);
        eng.boardMat.needsUpdate = true;
      } else {
        // Show crisp vector map immediately while aerial satellite photo streams in (ZERO black board!)
        if (!eng.vectorTextures.has(site.id)) {
          eng.vectorTextures.set(site.id, buildVectorMapTexture(site));
        }
        eng.boardMat.map = eng.vectorTextures.get(site.id);
        eng.boardMat.color.setHex(0xffffff);
        eng.boardMat.needsUpdate = true;

        const targetSiteId = site.id;
        texLoader.load(
          site.aerialImage,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 8;
            tex.needsUpdate = true;
            eng.aerialTextures.set(targetSiteId, tex);
            if (engRef.current && (!engRef.current.loadedSiteId || engRef.current.loadedSiteId === targetSiteId)) {
              engRef.current.boardMat.map = tex;
              engRef.current.boardMat.color.setHex(isNightmare ? 0xbcc6d4 : 0xffffff);
              engRef.current.boardMat.needsUpdate = true;
            }
          },
          undefined,
          () => {
            // Keep vector map gracefully if aerial image fails on offline/cellular network
          }
        );
      }
    } else {
      eng.scene.background.setHex(0xdbe4ef);
      eng.surroundMesh.material.color.setHex(0xe2e8f0);
      if (!eng.vectorTextures.has(site.id)) {
        eng.vectorTextures.set(site.id, buildVectorMapTexture(site));
      }
      eng.boardMat.map = eng.vectorTextures.get(site.id);
      eng.boardMat.color.setHex(0xffffff);
      eng.boardMat.needsUpdate = true;
    }

    // Rebuild site-specific 3D building extrusions, road pills & landmark pills when site changes
    if (eng.loadedSiteId !== site.id) {
      eng.loadedSiteId = site.id;

      // Subtle translucent 3D building massing blocks (gives rich 3D depth when tilted, hides in Vector mode!)
      eng.buildings3DGroup.clear();
      (site.schematic?.buildings || []).forEach((bl, idx) => {
        const bw = (bl.w / 100) * BOARD_W;
        const bd = (bl.h / 100) * BOARD_H;
        const bh = site.id === 'scenario_stadium' ? 9.5 : 4.5 + (idx % 3) * 2.2;
        const cx = ((bl.x + bl.w / 2) / 100 - 0.5) * BOARD_W;
        const cz = ((bl.y + bl.h / 2) / 100 - 0.5) * BOARD_H;
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          new THREE.MeshStandardMaterial({
            color: 0x94a3b8,
            transparent: true,
            opacity: 0.24,
            roughness: 0.7
          })
        );
        box.position.set(cx, bh / 2, cz);
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(box.geometry),
          new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.36 })
        );
        box.add(edges);
        eng.buildings3DGroup.add(box);
      });

      // Layer 1: Road Name Billboard Sprites
      eng.roadsLayerGroup.clear();
      (site.roadLabels || []).forEach((rd) => {
        const wPos = pctToWorld(rd.x, rd.y);
        const sp = makePillSprite(rd.text, {
          bg: 'rgba(15, 23, 42, 0.90)',
          fg: '#f8fafc',
          border: '#38bdf8',
          scaleX: 25,
          scaleY: 4.5
        });
        sp.position.set(wPos.x, 3.2, wPos.z);
        eng.roadsLayerGroup.add(sp);
      });

      // Layer 2: Key Building & Plaza Landmark Sprites
      eng.landmarksLayerGroup.clear();
      const lmStyles = {
        hazard: { bg: 'rgba(185, 28, 28, 0.94)', border: '#fca5a5' },
        park: { bg: 'rgba(21, 128, 61, 0.90)', border: '#86efac' },
        special: { bg: 'rgba(180, 83, 9, 0.92)', border: '#fde047' },
        lot: { bg: 'rgba(3, 105, 161, 0.90)', border: '#7dd3fc' }
      };
      (site.landmarkLabels || []).forEach((lm) => {
        const wPos = pctToWorld(lm.x, lm.y);
        const st = lmStyles[lm.kind] || lmStyles.lot;
        const sp = makePillSprite(lm.text, {
          bg: st.bg,
          fg: '#ffffff',
          border: st.border,
          scaleX: 23,
          scaleY: 4.5
        });
        sp.position.set(wPos.x, 5.4, wPos.z);
        eng.landmarksLayerGroup.add(sp);
      });
    }

    // Apply layer visibilities
    eng.buildings3DGroup.visible = showRealBuildings;
    eng.roadsLayerGroup.visible = showRoads;
    eng.landmarksLayerGroup.visible = showLandmarks;
    eng.windPlumeGroup.visible = showWindPlume;
    eng.crisisMarkersGroup.visible = showCrisisLayer;
  }, [site, showRealBuildings, showRoads, showLandmarks, showWindPlume, showCrisisLayer, isNightmare]);

  // 3. Sync Live Wind, Train-Only Reference Rings, Placed Stations & Resolved Crisis Markers
  useEffect(() => {
    const eng = engRef.current;
    if (!eng) return;

    const hz = pctToWorld(site.hazard.x, site.hazard.y);
    eng.hazardWorld = hz;
    eng.windDeg = windDeg;
    eng.windSpeed = windSpeed;
    eng.plumeWorldLen = ((preset?.plumeLengthPct ?? 56) / 100) * BOARD_W * 0.85;
    eng.isHazmat = site.requiresDecon;

    // Layer 4A: Train-Mode Only Hot/Warm Reference Circles + Downwind Plume Cone
    eng.zoneGuideGroup.clear();
    if (isTrain && showZoneGuide) {
      const hotR = (site.hotRadiusPct / 100) * BOARD_H;
      const warmR = (site.warmRadiusPct / 100) * BOARD_H;

      const hotRing = new THREE.Mesh(
        new THREE.RingGeometry(hotR - 0.8, hotR, 48),
        new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
      );
      hotRing.rotation.x = -Math.PI / 2;
      hotRing.position.set(hz.x, 0.35, hz.z);

      const warmRing = new THREE.Mesh(
        new THREE.RingGeometry(warmR - 0.7, warmR, 48),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
      );
      warmRing.rotation.x = -Math.PI / 2;
      warmRing.position.set(hz.x, 0.32, hz.z);

      // Downwind warning sector
      const { dx, dy } = getDownwindVectorPct(windDeg);
      const halfAng = ((preset?.plumeHalfAngleDeg ?? 28) * Math.PI) / 180;
      const coneLen = eng.plumeWorldLen;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.absarc(0, 0, coneLen, -halfAng, halfAng, false);
      shape.lineTo(0, 0);
      const coneMesh = new THREE.Mesh(
        new THREE.ShapeGeometry(shape, 24),
        new THREE.MeshBasicMaterial({
          color: site.requiresDecon ? 0xf59e0b : 0xef4444,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      coneMesh.rotation.x = -Math.PI / 2;
      coneMesh.rotation.z = -Math.atan2(dy, dx);
      coneMesh.position.set(hz.x, 0.28, hz.z);

      eng.zoneGuideGroup.add(hotRing, warmRing, coneMesh);
    }

    // Layer 4B: Placed Real Blender 3D Miniature Facilities — ONLY rebuild when placements/kit actually change!
    const posByKey = {};
    Object.entries(placements).forEach(([fKey, rec]) => {
      if (rec) posByKey[fKey] = pctToWorld(rec.x, rec.y);
    });
    const stRebuildSig = `${site.id}|${placementsKey}|${isTrain ? 1 : 0}|${miniKitVer}`;
    if (eng.lastStationsSig !== stRebuildSig) {
      eng.lastStationsSig = stRebuildSig;
      disposeGroupResources(eng.stationsGroup);
      const miniKit = miniKitRef.current || {};
      Object.entries(placements).forEach(([fKey, rec]) => {
        if (!rec) return;
        const meta = FACILITY_META[fKey];
        if (!meta) return;
        const wp = posByKey[fKey];

        const colorHex = isTrain ? (rec.danger ? 0xef4444 : rec.optimal ? 0x22c55e : 0xfacc15) : meta.hex;
        const borderStr = isTrain ? (rec.danger ? '#ef4444' : rec.optimal ? '#4ade80' : '#facc15') : `#${meta.hex.toString(16).padStart(6, '0')}`;

        const station = new THREE.Group();
        station.position.set(wp.x, 0.22, wp.z);
        station.userData.stationKey = fKey;

        const ringRadius = fKey === 'treatment' || fKey === 'staging' ? 6.2 : 5.0;
        const baseRing = new THREE.Mesh(
          new THREE.RingGeometry(ringRadius - 0.85, ringRadius, 36),
          new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
        );
        baseRing.rotation.x = -Math.PI / 2;
        station.add(baseRing);

        const baseFill = new THREE.Mesh(
          new THREE.CircleGeometry(ringRadius - 0.85, 32),
          new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
        );
        baseFill.rotation.x = -Math.PI / 2;
        station.add(baseFill);

        const yawToHazard = Math.atan2(hz.x - wp.x, hz.z - wp.z);
        if (fKey === 'icp' && miniKit.icp_van) {
          const m = miniKit.icp_van.clone(true);
          m.scale.setScalar(2.15);
          m.rotation.y = yawToHazard;
          station.add(m);
        } else if (fKey === 'decon' && miniKit.decon_tent) {
          const m = miniKit.decon_tent.clone(true);
          m.scale.setScalar(2.05);
          m.rotation.y = yawToHazard + Math.PI / 2;
          station.add(m);
        } else if (fKey === 'treatment') {
          const mats = buildMini4ColorMatsMesh();
          mats.rotation.y = yawToHazard;
          station.add(mats);
        } else if (fKey === 'staging' && miniKit.ambulance) {
          [-3.4, 0, 3.4].forEach((ox) => {
            const amb = miniKit.ambulance.clone(true);
            amb.scale.setScalar(1.68);
            amb.position.set(ox, 0, 0);
            station.add(amb);
          });
        } else {
          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.45, 6.5, 10),
            new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.55 })
          );
          pole.position.y = 3.25;
          station.add(pole);
        }

        const sp = makePillSprite(`${meta.icon} ${meta.short}${isTrain && rec.danger ? ' ⚠️' : ''}`, {
          bg: meta.bg,
          fg: '#ffffff',
          border: borderStr,
          scaleX: 18,
          scaleY: 4.3
        });
        sp.position.y = 9.4;
        station.add(sp);
        eng.stationsGroup.add(station);
      });

      const addLink = (a, b, hex) => {
        if (!a || !b) return;
        const geo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(a.x, 0.75, a.z),
          new THREE.Vector3(b.x, 0.75, b.z)
        ]);
        const mat = new THREE.LineDashedMaterial({ color: hex, dashSize: 2.8, gapSize: 1.6 });
        const ln = new THREE.Line(geo, mat);
        ln.computeLineDistances();
        eng.stationsGroup.add(ln);
      };
      if (posByKey.decon) addLink(hz, posByKey.decon, 0xfb923c);
      if (posByKey.treatment) addLink(posByKey.decon || hz, posByKey.treatment, 0x4ade80);
      if (posByKey.treatment && posByKey.staging) addLink(posByKey.treatment, posByKey.staging, 0x38bdf8);
    }

    // Layer 4B-2: Stage-2 Live Ops Animated Rescue Flows, Bottleneck Plates & Spatial Interference Alerts!
    disposeGroupResources(eng.liveOpsGroup);
    eng.flowParticles = [];
    if (cmdPhase === 'OPS') {
      const addFlowParticles = (a, b, hex, count = 3, speed = 0.22) => {
        if (!a || !b) return;
        const orbGeo = new THREE.SphereGeometry(0.85, 10, 10);
        const orbMat = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.9 });
        for (let i = 0; i < count; i++) {
          const mesh = new THREE.Mesh(orbGeo, orbMat);
          eng.liveOpsGroup.add(mesh);
          eng.flowParticles.push({ mesh, a, b, phase: i / count, speed });
        }
      };

      if (posByKey.decon) {
        addFlowParticles(hz, posByKey.decon, 0xfbbf24, 3, 0.24);
        if (posByKey.treatment) addFlowParticles(posByKey.decon, posByKey.treatment, 0x34d399, 3, 0.24);
      } else if (posByKey.treatment) {
        addFlowParticles(hz, posByKey.treatment, 0x34d399, 4, 0.22);
      }
      if (posByKey.treatment && posByKey.staging) {
        addFlowParticles(posByKey.treatment, posByKey.staging, 0x38bdf8, 3, 0.26);
      }

      // Live 3D Section Queue / Bottleneck Floating Plates above real coordinates!
      const triAlert = triageQ >= 4 && staffAlloc.triage <= 1;
      const trtAlert = treatQ >= 3 && staffAlloc.treatment <= 1;
      const trnAlert = transQ >= 4 && staffAlloc.transport <= 1;

      const addQueuePlate = (pt, text, alert, yOff = 14.2) => {
        if (!pt) return;
        const sp = makePillSprite(text, {
          bg: alert ? 'rgba(185, 28, 28, 0.95)' : 'rgba(15, 23, 42, 0.92)',
          fg: '#ffffff',
          border: alert ? '#fca5a5' : '#38bdf8',
          scaleX: 16.5,
          scaleY: 3.9
        });
        sp.position.set(pt.x, yOff, pt.z);
        eng.liveOpsGroup.add(sp);
      };
      addQueuePlate(hz, `🔍 檢傷 ${triAlert ? '🔥積壓' : '待檢'} ${triageQ}`, triAlert, 12.6);
      if (posByKey.treatment) addQueuePlate(posByKey.treatment, `⚕️ 處置 ${trtAlert ? '🔥過載' : '待穩'} ${treatQ}`, trtAlert, 14.2);
      if (posByKey.staging) addQueuePlate(posByKey.staging, `🚑 後送 ${trnAlert ? '🔥塞車' : '待運'} ${transQ}`, trnAlert, 14.2);

      // Red Spatial Interference Warning Lines directly between interfering facilities!
      const anchorMap = { hazard: hz, ...posByKey };
      interferenceIssues.forEach((iss, idx) => {
        const pA = anchorMap[iss.from] || posByKey.treatment || hz;
        const pB = anchorMap[iss.to] || posByKey.staging || hz;
        if (!pA || !pB) return;
        const cHex = iss.severity === 'high' ? 0xef4444 : 0xf59e0b;
        const lGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(pA.x, 1.35, pA.z),
          new THREE.Vector3(pB.x, 1.35, pB.z)
        ]);
        const ln = new THREE.Line(lGeo, new THREE.LineBasicMaterial({ color: cHex }));
        eng.liveOpsGroup.add(ln);

        const midX = (pA.x + pB.x) / 2;
        const midZ = (pA.z + pB.z) / 2;
        const warnSp = makePillSprite(`⚠️ ${iss.title}`, {
          bg: iss.severity === 'high' ? 'rgba(153, 27, 27, 0.94)' : 'rgba(146, 64, 14, 0.94)',
          fg: '#ffffff',
          border: '#fde047',
          scaleX: 22,
          scaleY: 4.1
        });
        warnSp.position.set(midX, 11.2 + idx * 3.4, midZ);
        eng.liveOpsGroup.add(warnSp);
      });
    }

    // Layer 4C: Resolved Crisis Action Markers plotted directly onto the 3D Macro Map!
    if (eng.lastCrisisSig !== crisisKey) {
      eng.lastCrisisSig = crisisKey;
      disposeGroupResources(eng.crisisMarkersGroup);
      crisisMarkers.forEach((cm) => {
        const wp = pctToWorld(cm.x, cm.y);
        const hex = cm.safe ? 0x10b981 : 0xef4444;
        const rWorld = Math.max(6, ((cm.radiusPct || 10) / 100) * BOARD_H);

        const grp = new THREE.Group();
        grp.position.set(wp.x, 0.4, wp.z);

        const cordonRing = new THREE.Mesh(
          new THREE.RingGeometry(rWorld - 0.9, rWorld, 40),
          new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
        );
        cordonRing.rotation.x = -Math.PI / 2;
        grp.add(cordonRing);
        grp.userData.pulseRing = cordonRing;

        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(rWorld - 0.9, 36),
          new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
        );
        disc.rotation.x = -Math.PI / 2;
        grp.add(disc);

        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.35, 7.5, 8),
          new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.6 })
        );
        beacon.position.y = 3.75;
        grp.add(beacon);

        const sp = makePillSprite(`${cm.icon} ${cm.label}`, {
          sub: `${cm.time}・${cm.sub || ''}`,
          bg: cm.safe ? 'rgba(6, 78, 59, 0.94)' : 'rgba(127, 29, 29, 0.94)',
          fg: '#ffffff',
          border: cm.safe ? '#34d399' : '#f87171',
          scaleX: 22,
          scaleY: 4.5
        });
        sp.position.y = 9.8;
        grp.add(sp);
        eng.crisisMarkersGroup.add(grp);
      });
    }
  }, [
    site,
    windDeg,
    windSpeed,
    preset,
    placementsKey,
    crisisKey,
    interKey,
    cmdPhase,
    triageQ,
    treatQ,
    transQ,
    staffAlloc.triage,
    staffAlloc.treatment,
    staffAlloc.transport,
    isTrain,
    showZoneGuide,
    miniKitVer
  ]);

  // 4. Plan 3 Seamless Stage-1 -> Stage-2 Camera Glide (zoom smoothly closer onto Commander's ops zone!)
  useEffect(() => {
    if (prevCmdPhaseRef.current === 'SETUP' && cmdPhase === 'OPS') {
      const eng = engRef.current;
      const container = mountRef.current;
      if (eng && container) {
        const isPortrait = container.clientWidth / Math.max(1, container.clientHeight) < 0.9;
        const pts = [pctToWorld(site.hazard.x, site.hazard.y)];
        ['icp', 'decon', 'treatment', 'staging'].forEach((k) => {
          if (placements[k]) pts.push(pctToWorld(placements[k].x, placements[k].y));
        });
        const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
        const cz = pts.reduce((s, p) => s + p.z, 0) / pts.length;
        setIs3DTilt(true);
        eng.cameraGlide.target.set(cx * 0.6, 0, cz * 0.6);
        eng.cameraGlide.pos.set(cx * 0.6, isPortrait ? 94 : 76, cz * 0.6 + (isPortrait ? 64 : 52));
        eng.cameraGlide.active = true;
      }
    }
    prevCmdPhaseRef.current = cmdPhase;
  }, [cmdPhase, site, placementsKey]);

  // Camera Utility Controls (3D Tilt <-> 2D Top-Down, Reset North, Zoom In/Out)
  const flyCamera = (next3D) => {
    const eng = engRef.current;
    const container = mountRef.current;
    if (!eng || !container) return;
    const isPortrait = container.clientWidth / Math.max(1, container.clientHeight) < 0.9;
    setIs3DTilt(next3D);
    eng.cameraGlide.target.set(0, 0, 0);
    if (next3D) {
      eng.cameraGlide.pos.set(0, isPortrait ? 132 : 108, isPortrait ? 86 : 74);
    } else {
      eng.cameraGlide.pos.set(0, isPortrait ? 175 : 142, 4);
    }
    eng.cameraGlide.active = true;
  };

  const nudgeZoom = (scale) => {
    const eng = engRef.current;
    if (!eng) return;
    const offset = eng.camera.position.clone().sub(eng.controls.target);
    const nextLen = Math.max(44, Math.min(225, offset.length() * scale));
    offset.setLength(nextLen);
    eng.cameraGlide.target.copy(eng.controls.target);
    eng.cameraGlide.pos.copy(eng.controls.target).add(offset);
    eng.cameraGlide.active = true;
  };

  const windArrowAngle = (windDeg + 180) % 360;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: showRealBuildings ? '#0b1220' : '#dbe4ef',
        userSelect: 'none'
      }}
    >
      {/* Full-Screen 3D Rotatable / Zoomable Macro District Canvas */}
      <div
        ref={mountRef}
        style={{
          width: '100%',
          height: '100%',
          touchAction: 'none',
          cursor: pendingFacility || pendingCrisisDeployment ? 'crosshair' : 'grab'
        }}
      />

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
            backgroundColor: '#0b1220',
            color: '#f8fafc',
            gap: '0.5rem',
            zIndex: 40
          }}
        >
          <Compass size={32} color="#38bdf8" />
          <div style={{ fontWeight: 900, fontSize: '0.95rem' }}>此裝置分頁暫無法初始化 3D 巨觀沙盤</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8', maxWidth: '340px' }}>
            請關閉其他占用 GPU 的分頁後重新整理，或使用 Safari／Chrome 開啟。
          </div>
        </div>
      )}

      {/* Top-Left Live Compass, Wind Vane & Gesture Hint */}
      <div
        className="ah-hud-glass"
        style={{
          position: 'absolute',
          top: `${rightControlsTop}px`,
          left: '10px',
          borderRadius: '12px',
          padding: '0.32rem 0.55rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '2px',
          fontSize: '0.68rem',
          fontWeight: 800,
          zIndex: 22,
          pointerEvents: 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#7dd3fc' }}>
            <Compass size={13} /> N↑
          </span>
          <span style={{ opacity: 0.35 }}>|</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: cmd.windShifted ? '#fde047' : 'var(--hud-text)' }}>
            <Wind size={13} color={cmd.windShifted ? '#facc15' : '#38bdf8'} />
            <span
              style={{
                display: 'inline-block',
                transform: `rotate(${windArrowAngle}deg)`,
                fontWeight: 900,
                fontSize: '0.82rem',
                color: '#fde047'
              }}
            >
              ↑
            </span>
            <span className="ah-num">
              {getWindCompassLabel(windDeg)} {windSpeed}m/s
            </span>
          </span>
        </div>
        <div style={{ fontSize: '0.6rem', color: 'var(--hud-text-dim)' }}>
          拖曳旋轉 360°・雙指縮放／傾角調整
        </div>
      </div>

      {/* Bottom-Left Compact Crisis Markers Log Badge (when Commander has resolved crises!) */}
      {crisisMarkers.length > 0 && (
        <div
          className="ah-hud-glass"
          style={{
            position: 'absolute',
            top: `${rightControlsTop + 48}px`,
            left: '10px',
            borderRadius: '10px',
            padding: '0.28rem 0.5rem',
            fontSize: '0.64rem',
            fontWeight: 800,
            color: '#86efac',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            maxWidth: '185px',
            zIndex: 22,
            pointerEvents: 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#7dd3fc' }}>
            <ShieldCheck size={12} /> 已標示危機處置 ({crisisMarkers.length})
          </div>
          {crisisMarkers.map((cm) => (
            <div key={cm.id} style={{ color: cm.safe ? '#86efac' : '#fca5a5', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {cm.icon} {cm.label}
            </div>
          ))}
        </div>
      )}

      {/* Right-Edge Google-Maps Layer & 3D Camera Controls */}
      <div
        style={{
          position: 'absolute',
          top: `${rightControlsTop}px`,
          right: '10px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '5px',
          zIndex: 26
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            onClick={() => flyCamera(!is3DTilt)}
            className="ah-btn ah-hud-glass"
            title="切換 3D 斜角沙盤 / 2D 正俯視圖"
            style={{ padding: '5px 9px', borderRadius: '999px', fontSize: '0.7rem' }}
          >
            <Box size={13} color="var(--accent)" />
            <span>{is3DTilt ? '3D斜角' : '2D俯視'}</span>
          </button>

          <button
            type="button"
            onClick={() => flyCamera(is3DTilt)}
            className="ah-btn ah-hud-glass"
            title="回正指北"
            style={{ padding: '5px 8px', borderRadius: '999px', fontSize: '0.7rem' }}
          >
            <RotateCcw size={13} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            onClick={() => nudgeZoom(0.76)}
            className="ah-btn ah-hud-glass"
            title="放大地圖"
            style={{ padding: '5px 8px', borderRadius: '999px' }}
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            onClick={() => nudgeZoom(1.3)}
            className="ah-btn ah-hud-glass"
            title="縮小視野"
            style={{ padding: '5px 8px', borderRadius: '999px' }}
          >
            <ZoomOut size={13} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setLayerMenuOpen((v) => !v)}
          className="ah-btn ah-hud-glass"
          style={{
            padding: '5px 10px',
            borderRadius: '999px',
            fontSize: '0.7rem',
            borderColor: layerMenuOpen ? 'var(--accent)' : 'var(--hud-border)'
          }}
        >
          <Layers size={13} color="var(--accent)" />
          <span>圖層</span>
        </button>

        <button
          type="button"
          onClick={() => setShowRealBuildings((v) => !v)}
          className="ah-btn ah-hud-glass"
          title="類似 Google Maps：一鍵隱藏真實建物切換純路網圖資"
          style={{ padding: '5px 10px', borderRadius: '999px', fontSize: '0.7rem' }}
        >
          {showRealBuildings ? <MapIcon size={13} color="#4ade80" /> : <Satellite size={13} color="#38bdf8" />}
          <span>{showRealBuildings ? '隱藏建物' : '衛星實景'}</span>
        </button>

        {cmdPhase === 'OPS' && onSwitchTo3D && (
          <button
            type="button"
            onClick={onSwitchTo3D}
            className="ah-btn"
            style={{
              padding: '6px 11px',
              borderRadius: '999px',
              fontSize: '0.72rem',
              fontWeight: 900,
              backgroundColor: '#0ea5e9',
              color: '#ffffff',
              border: '1px solid #7dd3fc',
              boxShadow: '0 4px 16px rgba(14,165,233,0.48)'
            }}
          >
            <Eye size={13} />
            <span>近景 3D 巡檢</span>
          </button>
        )}

        {layerMenuOpen && (
          <div
            className="ah-hud-glass-strong anim-slide-up"
            style={{
              borderRadius: '12px',
              padding: '0.5rem 0.6rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.32rem',
              minWidth: '166px',
              fontSize: '0.7rem',
              fontWeight: 800
            }}
          >
            <div style={{ fontSize: '0.64rem', color: 'var(--hud-text-dim)', marginBottom: '2px' }}>類 Google Maps 圖層控制</div>
            {[
              { label: '真實建物（衛星＋3D）', val: showRealBuildings, toggle: () => setShowRealBuildings((v) => !v) },
              { label: '路名與醫院方位', val: showRoads, toggle: () => setShowRoads((v) => !v) },
              { label: '關鍵建物與腹地', val: showLandmarks, toggle: () => setShowLandmarks((v) => !v) },
              { label: '3D 風向與煙霧羽流', val: showWindPlume, toggle: () => setShowWindPlume((v) => !v) },
              { label: '突發危機處置標示', val: showCrisisLayer, toggle: () => setShowCrisisLayer((v) => !v) },
              ...(isTrain
                ? [{ label: '熱暖冷參考圈(訓練)', val: showZoneGuide, toggle: () => setShowZoneGuide((v) => !v) }]
                : [])
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={row.toggle}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.45rem',
                  border: 'none',
                  background: row.val ? 'rgba(56,189,248,0.16)' : 'rgba(255,255,255,0.05)',
                  color: row.val ? '#ffffff' : 'var(--hud-text-dim)',
                  padding: '4px 7px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '0.68rem',
                  fontWeight: 800
                }}
              >
                <span>{row.label}</span>
                {row.val ? <Eye size={12} color="#38bdf8" /> : <EyeOff size={12} />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Train-Mode Safety Confirmation Pill (NEVER shown in Combat / Nightmare!) */}
      {isTrain && trainConfirm && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="ah-hud-glass-strong anim-slide-up"
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            padding: '0.75rem 0.9rem',
            borderRadius: '14px',
            border: '2px solid #facc15',
            maxWidth: '330px',
            width: '88%',
            zIndex: 45,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#fde047', fontWeight: 900, fontSize: '0.82rem' }}>
            <AlertTriangle size={16} />
            <span>訓練模式安全提醒</span>
          </div>
          <div style={{ fontSize: '0.76rem', color: '#f8fafc', lineHeight: 1.45 }}>
            {trainConfirm.reason}。建議點擊上風安全處重新設置！
          </div>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              type="button"
              onClick={() => setTrainConfirm(null)}
              className="ah-btn"
              style={{ flex: 1, minHeight: '36px', backgroundColor: 'var(--accent)', color: 'var(--accent-fg)', fontSize: '0.74rem' }}
            >
              重選安全位置
            </button>
            <button
              type="button"
              onClick={() => {
                if (trainConfirm.mode === 'crisis') {
                  onPlaceCrisisMarker?.(trainConfirm.pt);
                } else {
                  onPlaceFacility?.(trainConfirm.facility, trainConfirm.pt);
                }
                setTrainConfirm(null);
              }}
              className="ah-btn"
              style={{ padding: '0 0.7rem', minHeight: '36px', backgroundColor: 'rgba(255,255,255,0.1)', color: '#cbd5e1', fontSize: '0.72rem' }}
            >
              仍設此處
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RotateCcw, Sun, Moon, Megaphone, Compass } from 'lucide-react';
import { useSkin } from '../theme/SkinContext';

/**
 * Helper: paint crisp Traditional Chinese label onto a CanvasTexture for 3D mats
 */
function makeMatTexture(bgHex, borderHex, title, subtitle, textHex = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 384);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 18;
  ctx.strokeRect(12, 12, 488, 360);

  ctx.fillStyle = textHex;
  ctx.font = '900 58px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 78);

  ctx.font = '700 32px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.globalAlpha = 0.88;
  ctx.fillText(subtitle, 256, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Helper: paint floating 3D sprite badge for patients (#id + circular HP ring + care badge)
 */
function updatePatientBadgeCanvas(canvas, patient, isSelected) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 160);

  const hp = Math.max(0, Math.min(100, patient.hp ?? 100));
  const status = patient.status;

  const ringColors = {
    red: '#ef4444',
    yellow: '#facc15',
    green: '#22c55e',
    black: '#64748b',
    unknown: '#38bdf8'
  };
  const ringCol = ringColors[status] || '#38bdf8';

  // Pill background
  ctx.fillStyle = isSelected ? 'rgba(6, 182, 212, 0.96)' : 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(28, 18, 200, 88, 24);
  ctx.fill();

  ctx.lineWidth = isSelected ? 6 : 4;
  ctx.strokeStyle = isSelected ? '#ffffff' : ringCol;
  ctx.stroke();

  // HP arc on left
  const cx = 70;
  const cy = 62;
  const r = 26;
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = patient.isStabilized ? '#22c55e' : ringCol;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * hp) / 100);
  ctx.stroke();

  // Status symbol inside ring
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const sym =
    status === 'unknown'
      ? '?'
      : patient.isStabilized
        ? '✓'
        : patient.hasMatCare === false && status !== 'black'
          ? '!'
          : `${Math.round(hp)}`;
  ctx.fillText(sym, cx, cy + 1);

  // Patient ID text
  ctx.fillStyle = isSelected ? '#042f2e' : '#ffffff';
  ctx.font = '900 36px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`#${patient.id}`, 108, 56);

  // Sub-status tag
  let sub = status === 'unknown' ? '待檢傷' : patient.isStabilized ? '已穩定' : '處置中';
  let subCol = isSelected ? '#083344' : '#cbd5e1';
  if (patient.hasDeteriorated && status === 'yellow') {
    sub = '⚠惡化!';
    subCol = '#fca5a5';
  } else if (patient.hasMatCare === false && status !== 'unknown' && status !== 'black') {
    sub = '!缺人顧';
    subCol = '#fca5a5';
  } else if (status === 'black') {
    sub = patient.coveredBlack ? '已覆蓋' : '不後送';
  }
  ctx.fillStyle = subCol;
  ctx.font = '800 22px "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(sub, 108, 86);
}

/**
 * Helper: paint crisp callsign sprite for 3D Taiwan 119 Ambulance (e.g., 三民 91 / 竹北 91)
 */
function makeCallsignSprite(callsign, jurisdiction, isMutualAid) {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isMutualAid ? 'rgba(120, 53, 15, 0.94)' : 'rgba(15, 23, 42, 0.92)';
  ctx.beginPath();
  ctx.roundRect(10, 10, 260, 76, 18);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = isMutualAid ? '#fbbf24' : '#ef4444';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(callsign, 140, 52);

  ctx.fillStyle = isMutualAid ? '#fde68a' : '#93c5fd';
  ctx.font = '800 20px "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(isMutualAid ? `${jurisdiction}跨轄支援` : `${jurisdiction}消防局`, 140, 78);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.2, 1.1, 1);
  sprite.position.set(0, 2.75, 0);
  return sprite;
}

/**
 * Build a procedural 3D Taiwan 119 Box Ambulance Group
 */
function create3DAmbulanceMesh(vehicle) {
  const group = new THREE.Group();

  const bodyWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.08 });
  const stripeRed = new THREE.MeshStandardMaterial({
    color: vehicle.isMutualAid ? 0xd97706 : 0xdc2626,
    roughness: 0.4
  });
  const glassDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

  // Main rear medical box
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.65, 3.2), bodyWhite);
  box.position.set(0, 1.15, -0.35);
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  // Reflective Taiwan 119 side & rear belt stripe
  const belt = new THREE.Mesh(new THREE.BoxGeometry(2.19, 0.34, 3.24), stripeRed);
  belt.position.set(0, 1.02, -0.35);
  group.add(belt);

  // Front cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.32, 1.35), bodyWhite);
  cab.position.set(0, 0.98, 1.82);
  cab.castShadow = true;
  group.add(cab);

  // Windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.56, 0.12), glassDark);
  windshield.position.set(0, 1.24, 2.47);
  windshield.rotation.x = -0.18;
  group.add(windshield);

  // Headlights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headMat);
  hlL.position.set(-0.68, 0.68, 2.51);
  const hlR = hlL.clone();
  hlR.position.x = 0.68;
  group.add(hlL, hlR);

  // 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-1.02, 0.38, 1.65],
    [1.02, 0.38, 1.65],
    [-1.02, 0.38, -1.2],
    [1.02, 0.38, -1.2]
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    group.add(w);
  });

  // Roof Red & Blue 3D Flashing Siren Bar
  const ledRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
  const ledBlueMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
  const sirenR = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.32), ledRedMat);
  sirenR.position.set(-0.42, 2.08, 1.05);
  const sirenB = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.32), ledBlueMat);
  sirenB.position.set(0.42, 2.08, 1.05);
  group.add(sirenR, sirenB);

  // Floating Callsign Sprite
  const badge = makeCallsignSprite(vehicle.callsign, vehicle.jurisdiction, vehicle.isMutualAid);
  group.add(badge);

  group.userData = {
    vehicleId: vehicle.id,
    ledRedMat,
    ledBlueMat
  };

  return group;
}

/**
 * Build a procedural 3D Human Character (Casualty or Reflective-Vest EMT)
 */
function create3DHumanMesh({ isEmt = false, shirtHex = 0x38bdf8, lying = true }) {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: isEmt ? 0x84cc16 : shirtHex, roughness: 0.5 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: isEmt ? 0x1e3a8a : 0x334155, roughness: 0.7 });

  const body = new THREE.Group();

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skinMat);
  head.position.set(0, 1.38, 0);
  head.castShadow = true;
  body.add(head);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.3), torsoMat);
  torso.position.set(0, 0.9, 0);
  torso.castShadow = true;
  body.add(torso);

  // Reflective silver stripe for Hsinchu EMTs
  if (isEmt) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.12, 0.32),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    stripe.position.set(0, 0.88, 0);
    body.add(stripe);
  }

  // Legs
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.56, 0.24), pantsMat);
  legL.position.set(-0.14, 0.3, 0);
  const legR = legL.clone();
  legR.position.x = 0.14;
  body.add(legL, legR);

  if (lying && !isEmt) {
    body.rotation.x = -Math.PI / 2;
    body.position.y = 0.22;
    body.position.z = -0.65;
  }

  group.add(body);
  return group;
}

const MAT_CENTERS = {
  red: { x: -10.8, z: 0.8, bg: '#b91c1c', border: '#fca5a5', title: '紅區 極危險', sub: '第一優先 IMMEDIATE', fg: '#ffffff' },
  yellow: { x: -3.6, z: 0.8, bg: '#eab308', border: '#fef08a', title: '黃區 危險', sub: '第二優先 DELAYED', fg: '#111827' },
  green: { x: 3.6, z: 0.8, bg: '#15803d', border: '#86efac', title: '綠區 輕傷', sub: '第三優先 MINOR', fg: '#ffffff' },
  black: { x: 10.8, z: 0.8, bg: '#1e293b', border: '#94a3b8', title: '黑區 死亡', sub: '不派救護車 MORGUE', fg: '#e2e8f0' }
};

export default function Hsinchu3DStage({
  gameStateData,
  selectedPatientId,
  onPatientSelect,
  onVehicleSelect,
  onMapZoneClick,
  onMegaphoneClick,
  compactMobile = false
}) {
  const { isPro, copy } = useSkin();
  const mountRef = useRef(null);
  const engineRef = useRef(null);
  const callbacksRef = useRef({ onPatientSelect, onVehicleSelect, onMapZoneClick });
  callbacksRef.current = { onPatientSelect, onVehicleSelect, onMapZoneClick };

  const [webglFailed, setWebglFailed] = useState(false);
  const [daylightMode, setDaylightMode] = useState(!isPro);
  const [cameraMoved, setCameraMoved] = useState(false);

  // Sync default daylight with Pro (dusk/night tactical floodlights) vs Public (sunny daylight)
  useEffect(() => {
    setDaylightMode(!isPro);
  }, [isPro]);

  // 1. Initialize Three.js WebGL Scene, Camera, OrbitControls, Road, Crash Site & 4 Triage Mats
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

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 360, container.clientHeight || 280);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.012);

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 360) / (container.clientHeight || 280),
      0.5,
      180
    );
    const defaultCamPos = new THREE.Vector3(0, 25, 29);
    const defaultTarget = new THREE.Vector3(0, 0, 1.5);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2.22;
    controls.minDistance = 14;
    controls.maxDistance = 54;
    controls.addEventListener('change', () => {
      const distMoved = camera.position.distanceTo(defaultCamPos);
      setCameraMoved(distMoved > 1.5);
    });

    // Lighting rig
    const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.85);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
    dirLight.position.set(16, 28, 18);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.left = -26;
    dirLight.shadow.camera.right = 26;
    dirLight.shadow.camera.top = 24;
    dirLight.shadow.camera.bottom = -24;
    scene.add(dirLight);

    const fireLight = new THREE.PointLight(0xff5500, 3.2, 18);
    fireLight.position.set(-7, 2.5, -9.5);
    scene.add(fireLight);

    // Ground & Hsinchu Road Intersection
    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 })
    );
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.receiveShadow = true;
    groundPlane.name = 'GROUND_PLANE';
    scene.add(groundPlane);

    // Asphalt avenue
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x273244, roughness: 0.86 });
    const mainRoad = new THREE.Mesh(new THREE.BoxGeometry(76, 0.06, 28), roadMat);
    mainRoad.position.set(0, 0.03, 2);
    mainRoad.receiveShadow = true;
    scene.add(mainRoad);

    // Double yellow road divider & staging lane markings
    const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const line1 = new THREE.Mesh(new THREE.BoxGeometry(70, 0.08, 0.16), yellowLineMat);
    line1.position.set(0, 0.05, 5.6);
    scene.add(line1);

    // White crosswalk stripes on left & right
    const whiteStripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    for (let s = -4; s <= 4; s++) {
      const cw = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.65), whiteStripeMat);
      cw.position.set(-18.5, 0.05, s * 1.4 + 1);
      scene.add(cw);
    }

    // 8 Angled Foreground Ambulance Parking Bay Outlines (z = 9.8)
    const bayBorderMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
    for (let b = 0; b < 7; b++) {
      const bx = -13.5 + b * 4.5;
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 5.2), bayBorderMat);
      leftBar.position.set(bx - 1.7, 0.05, 9.8);
      leftBar.rotation.y = -0.18;
      scene.add(leftBar);
    }

    // Low-poly surrounding Hsinchu city block buildings (background depth when rotating 360°)
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    [
      [-24, -18, 8, 12, 7],
      [-13, -20, 9, 16, 7],
      [14, -20, 10, 14, 8],
      [25, -18, 8, 11, 7]
    ].forEach(([bx, bz, bw, bh, bd]) => {
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgMat);
      bMesh.position.set(bx, bh / 2, bz);
      bMesh.castShadow = true;
      bMesh.receiveShadow = true;
      scene.add(bMesh);
    });

    // Rear Crash Site: Overturned Transit Bus + Fire Engine + Smoke Particles
    const busGroup = new THREE.Group();
    const busBody = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 2.5, 2.7),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 })
    );
    busBody.castShadow = true;
    busGroup.add(busBody);
    const busWindows = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.85, 2.76),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 })
    );
    busWindows.position.y = 0.45;
    busGroup.add(busWindows);
    busGroup.position.set(-5.5, 1.35, -9.2);
    busGroup.rotation.set(0.28, 0.24, 0.35); // dramatically tilted crash!
    scene.add(busGroup);

    // Hsinchu Fire Engine (新竹消防水箱車) guarding Hot Zone
    const fireTruck = new THREE.Group();
    const ftBody = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.3, 2.3),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35 })
    );
    ftBody.position.y = 1.35;
    ftBody.castShadow = true;
    fireTruck.add(ftBody);
    const ftBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.25, 1.4),
      new THREE.MeshBasicMaterial({ color: 0xff2222 })
    );
    ftBeacon.position.set(2.1, 2.6, 0);
    fireTruck.add(ftBeacon);
    fireTruck.position.set(7.5, 0, -9.2);
    fireTruck.rotation.y = -0.32;
    scene.add(fireTruck);

    // Rising 3D Smoke puffs
    const smokePuffs = [];
    const smokeGeo = new THREE.SphereGeometry(0.95, 10, 10);
    for (let i = 0; i < 11; i++) {
      const smMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.48,
        roughness: 1
      });
      const puff = new THREE.Mesh(smokeGeo, smMat);
      puff.position.set(-7 + (Math.random() - 0.5) * 3.5, 1 + i * 0.85, -9.2 + (Math.random() - 0.5) * 2.5);
      scene.add(puff);
      smokePuffs.push({ mesh: puff, phase: i * 0.6 });
    }

    // 4 Extruded 3D Triage Ground Mats (Red / Yellow / Green / Black)
    Object.entries(MAT_CENTERS).forEach(([, cfg]) => {
      const tex = makeMatTexture(cfg.bg, cfg.border, cfg.title, cfg.sub, cfg.fg);
      const matMesh = new THREE.Mesh(
        new THREE.BoxGeometry(6.3, 0.16, 6.8),
        [
          new THREE.MeshStandardMaterial({ color: cfg.bg }),
          new THREE.MeshStandardMaterial({ color: cfg.bg }),
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 }),
          new THREE.MeshStandardMaterial({ color: cfg.bg }),
          new THREE.MeshStandardMaterial({ color: cfg.bg }),
          new THREE.MeshStandardMaterial({ color: cfg.bg })
        ]
      );
      matMesh.position.set(cfg.x, 0.11, cfg.z);
      matMesh.receiveShadow = true;
      scene.add(matMesh);
    });

    // Dynamic entity pools
    const patientNodes = new Map(); // id -> { group, badgeCanvas, badgeTex, ringMesh, sheetMesh, targetPos }
    const vehicleNodes = new Map(); // id -> { group, targetX, targetZ, targetRotY }
    const emtPool = [];
    for (let e = 0; e < 14; e++) {
      const emtMesh = create3DHumanMesh({ isEmt: true, lying: false });
      emtMesh.visible = false;
      scene.add(emtMesh);
      emtPool.push(emtMesh);
    }

    // Selection Ring geometry
    const selRingGeo = new THREE.RingGeometry(0.75, 1.02, 24);
    selRingGeo.rotateX(-Math.PI / 2);

    // Raycaster for crisp touch/click picking without blocking OrbitControls drag
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (ev) => {
      pointerDownPos.x = ev.clientX;
      pointerDownPos.y = ev.clientY;
    };

    const handlePointerUp = (ev) => {
      const moveDist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moveDist > 8) return; // Was a camera orbit drag, not a tap!

      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);

      // Check patient hits first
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

      // Optional ground click for Commander tactical asset placement
      if (callbacksRef.current.onMapZoneClick) {
        const groundHits = raycaster.intersectObject(groundPlane, false);
        if (groundHits.length > 0) {
          const pt = groundHits[0].point;
          const pctX = Math.max(5, Math.min(95, ((pt.x + 20) / 40) * 100));
          const pctY = Math.max(5, Math.min(95, ((pt.z + 15) / 30) * 100));
          callbacksRef.current.onMapZoneClick({ x: pctX, y: pctY });
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver so rotating phone or collapsing panels resizes 3D canvas cleanly
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 260;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // 60 FPS Animation Loop
    let animId;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      controls.update();

      // Flickering fire light & rising smoke
      fireLight.intensity = 2.6 + Math.sin(t * 11) * 0.8 + Math.cos(t * 17) * 0.4;
      ftBeacon.material.color.setHex(Math.floor(t * 5) % 2 === 0 ? 0xff1e1e : 0x450a0a);

      smokePuffs.forEach((p) => {
        const cycle = ((t * 1.1 + p.phase) % 7.5);
        p.mesh.position.y = 1.2 + cycle * 1.15;
        const s = 0.7 + cycle * 0.28;
        p.mesh.scale.set(s, s, s);
        p.mesh.material.opacity = Math.max(0, 0.5 - cycle * 0.065);
      });

      // Smoothly lerp 3D patients to their mat slots
      patientNodes.forEach((node) => {
        if (!node.group.visible) return;
        node.group.position.lerp(node.targetPos, 0.12);
      });

      // Smoothly animate EMT kneeling treatment motion
      emtPool.forEach((emt, idx) => {
        if (!emt.visible) return;
        emt.position.y = 0.15 + Math.abs(Math.sin(t * 4.2 + idx)) * 0.08;
      });

      // Smoothly drive 3D ambulances into angled bays or out down Hsinchu Avenue + flash 119 sirens!
      vehicleNodes.forEach((vNode, idx) => {
        const g = vNode.group;
        g.position.x += (vNode.targetX - g.position.x) * 0.085;
        g.position.z += (vNode.targetZ - g.position.z) * 0.085;
        g.rotation.y += (vNode.targetRotY - g.rotation.y) * 0.1;

        const flashSpeed = vNode.isMoving ? 9 : 4.2;
        const phase = Math.floor(t * flashSpeed + idx) % 2 === 0;
        g.userData.ledRedMat.color.setHex(phase ? 0xff1e1e : 0x450a0a);
        g.userData.ledBlueMat.color.setHex(!phase ? 0x3b82f6 : 0x172554);

        g.visible = Math.abs(g.position.x) < 33;
      });

      renderer.render(scene, camera);
    };
    animate();

    engineRef.current = {
      scene,
      camera,
      controls,
      defaultCamPos,
      defaultTarget,
      ambientLight,
      dirLight,
      patientNodes,
      vehicleNodes,
      emtPool,
      selRingGeo
    };

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // 2. Sync Day / Night lighting theme
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (daylightMode) {
      eng.scene.background.setHex(0xdbeafe);
      eng.scene.fog.color.setHex(0xdbeafe);
      eng.ambientLight.intensity = 1.45;
      eng.dirLight.intensity = 2.0;
    } else {
      eng.scene.background.setHex(0x070d19);
      eng.scene.fog.color.setHex(0x070d19);
      eng.ambientLight.intensity = 0.78;
      eng.dirLight.intensity = 1.35;
    }
  }, [daylightMode]);

  // 3. Sync Live Game State (Patients on Mats, Coupled EMTs, 91/92 Ambulances Driving In/Out)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !gameStateData) return;

    const { patients = [], vehicles = [], manpower = {} } = gameStateData;
    const { patientNodes, vehicleNodes, emtPool, scene, selRingGeo } = eng;

    // Group on-scene patients by zone to place neatly in 3D mat slots
    const zoneBuckets = { unknown: [], red: [], yellow: [], green: [], black: [] };
    patients.forEach((p) => {
      if (p.transported) return;
      const bucket = zoneBuckets[p.status] || zoneBuckets.unknown;
      bucket.push(p);
    });

    const activeIds = new Set();
    const caredLocations = [];

    Object.entries(zoneBuckets).forEach(([zoneKey, list]) => {
      list.forEach((p, slotIdx) => {
        activeIds.add(p.id);
        let node = patientNodes.get(p.id);

        if (!node) {
          const shirtPalette = [0x38bdf8, 0xf472b6, 0xa78bfa, 0xfb923c, 0x2dd4bf];
          const group = create3DHumanMesh({
            isEmt: false,
            shirtHex: shirtPalette[p.id % shirtPalette.length],
            lying: true
          });
          group.userData = { patientId: p.id };

          // Selection ring
          const ringMesh = new THREE.Mesh(
            selRingGeo,
            new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide })
          );
          ringMesh.position.y = 0.08;
          ringMesh.visible = false;
          group.add(ringMesh);

          // White cover sheet for Black covered patients
          const sheetMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.75, 0.28, 1.55),
            new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 })
          );
          sheetMesh.position.set(0, 0.2, 0);
          sheetMesh.visible = false;
          group.add(sheetMesh);

          // Overhead sprite badge
          const badgeCanvas = document.createElement('canvas');
          badgeCanvas.width = 256;
          badgeCanvas.height = 160;
          const badgeTex = new THREE.CanvasTexture(badgeCanvas);
          const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, depthTest: false }));
          sprite.scale.set(2.5, 1.55, 1);
          sprite.position.set(0, 2.05, 0);
          group.add(sprite);

          // Start near crash site
          group.position.set(-8 + (p.id % 5) * 3.2, 0.18, -6.5);
          scene.add(group);

          node = {
            group,
            badgeCanvas,
            badgeTex,
            ringMesh,
            sheetMesh,
            targetPos: group.position.clone()
          };
          patientNodes.set(p.id, node);
        }

        node.group.visible = true;
        const isSel = selectedPatientId === p.id;
        node.ringMesh.visible = isSel;
        node.sheetMesh.visible = Boolean(p.coveredBlack);

        updatePatientBadgeCanvas(node.badgeCanvas, p, isSel);
        node.badgeTex.needsUpdate = true;

        // Calculate 3D target slot coordinate
        if (zoneKey === 'unknown') {
          const col = slotIdx % 5;
          const row = Math.floor(slotIdx / 5);
          node.targetPos.set(-9.5 + col * 4.4, 0.12, -5.4 - row * 1.9);
        } else {
          const mat = MAT_CENTERS[zoneKey];
          const col = slotIdx % 2;
          const row = Math.floor(slotIdx / 2);
          const tx = mat.x - 1.35 + col * 2.7;
          const tz = mat.z - 1.1 + row * 1.85;
          node.targetPos.set(tx, 0.2, tz);

          if (p.hasMatCare && zoneKey !== 'black') {
            caredLocations.push({ x: tx + 0.85, z: tz + 0.35 });
          }
        }
      });
    });

    // Hide transported patients
    patientNodes.forEach((node, pid) => {
      if (!activeIds.has(pid)) {
        node.group.visible = false;
      }
    });

    // Position 3D Hsinchu EMT characters next to cared patients (up to manpower.onSceneEmts)
    const emtLimit = Math.min(emtPool.length, manpower.onSceneEmts || 2);
    emtPool.forEach((emtMesh, idx) => {
      if (idx < emtLimit && idx < caredLocations.length) {
        emtMesh.visible = true;
        emtMesh.position.x = caredLocations[idx].x;
        emtMesh.position.z = caredLocations[idx].z;
        emtMesh.rotation.y = -0.6;
      } else if (idx < Math.min(2, emtLimit)) {
        // Base triage officers standing guard near command post
        emtMesh.visible = true;
        emtMesh.position.x = -15 + idx * 1.8;
        emtMesh.position.z = -3.5;
        emtMesh.rotation.y = 0.4;
      } else {
        emtMesh.visible = false;
      }
    });

    // Sync 3D Taiwan 119 Ambulances (Parked in angled bays vs Driving In vs Departing to Hospital)
    vehicles.forEach((v, idx) => {
      let vNode = vehicleNodes.get(v.id);
      const bayX = -13.5 + (idx % 7) * 4.5;
      const bayZ = 9.8;

      if (!vNode) {
        const group = create3DAmbulanceMesh(v);
        // Spawn off-screen right if arriving, or directly in bay at t=0
        group.position.set(v.arriving ? 29 : bayX, 0.06, v.arriving ? 12.5 : bayZ);
        group.rotation.y = v.arriving ? -Math.PI / 2 : -0.18;
        scene.add(group);
        vNode = { group, targetX: bayX, targetZ: bayZ, targetRotY: -0.18, isMoving: false };
        vehicleNodes.set(v.id, vNode);
      }

      if (v.departed) {
        // Drive out left toward Hsinchu hospitals!
        vNode.targetX = -35;
        vNode.targetZ = 13.2;
        vNode.targetRotY = -Math.PI / 2;
        vNode.isMoving = true;
      } else if (v.arriving) {
        // Pull into assigned angled parking bay from right avenue
        if (vNode.group.position.x < -20) {
          // Reset back to right entry avenue before pulling in!
          vNode.group.position.set(30, 0.06, 12.5);
        }
        vNode.targetX = bayX;
        vNode.targetZ = bayZ;
        vNode.targetRotY = -0.18;
        vNode.isMoving = true;
      } else {
        vNode.targetX = bayX;
        vNode.targetZ = bayZ;
        vNode.targetRotY = -0.18;
        vNode.isMoving = false;
      }
    });
  }, [gameStateData, selectedPatientId]);

  const resetCamera = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.camera.position.copy(eng.defaultCamPos);
    eng.controls.target.copy(eng.defaultTarget);
    eng.controls.update();
    setCameraMoved(false);
  };

  const megaphoneCd = gameStateData?.skillsCooldown?.action_megaphone || 0;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: compactMobile ? '230px' : '280px',
        overflow: 'hidden',
        backgroundColor: '#070d19'
      }}
    >
      {/* 3D WebGL Mount Container */}
      <div ref={mountRef} style={{ width: '100%', height: '100%', touchAction: 'none' }} />

      {/* Fallback Banner only if browser disabled WebGL */}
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
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-main)',
            gap: '0.5rem'
          }}
        >
          <Compass size={32} color="var(--accent)" />
          <div style={{ fontWeight: 900, fontSize: '0.95rem' }}>此瀏覽器分頁尚未開啟 WebGL 硬體 3D 加速</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', maxWidth: '420px', lineHeight: 1.5 }}>
            請於手機 Safari／Chrome 開啟，或在電腦 Chrome 設定開啟「使用圖形加速功能」即可體驗 360° 真 3D 旋轉現場（下方操作面板仍可正常遊玩！）。
          </div>
        </div>
      )}

      {/* Top-Left 3D Camera & Hint Pill */}
      <div
        style={{
          position: 'absolute',
          top: '8px',
          left: '10px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          zIndex: 20,
          pointerEvents: 'none'
        }}
      >
        <span
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.78)',
            backdropFilter: 'blur(6px)',
            color: '#e2e8f0',
            border: '1px solid rgba(148, 163, 184, 0.3)',
            padding: '3px 9px',
            borderRadius: '999px',
            fontSize: '0.7rem',
            fontWeight: 700
          }}
        >
          🎥 拖曳旋轉 3D 視角・點擊地墊傷患
        </span>
      </div>

      {/* Top-Right 3D Controls (Day/Night + Reset Camera) */}
      <div
        style={{
          position: 'absolute',
          top: '8px',
          right: '10px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          zIndex: 25
        }}
      >
        {cameraMoved && (
          <button
            type="button"
            onClick={resetCamera}
            className="ah-btn"
            style={{
              padding: '4px 9px',
              borderRadius: '999px',
              backgroundColor: 'rgba(6, 182, 212, 0.9)',
              color: '#042f2e',
              fontSize: '0.72rem',
              boxShadow: '0 4px 12px rgba(0,0,0,0.35)'
            }}
          >
            <RotateCcw size={13} /> 重置視角
          </button>
        )}

        <button
          type="button"
          onClick={() => setDaylightMode((d) => !d)}
          className="ah-btn"
          title="切換日夜光影"
          style={{
            padding: '5px 9px',
            borderRadius: '999px',
            backgroundColor: 'rgba(15, 23, 42, 0.82)',
            color: '#f8fafc',
            border: '1px solid rgba(148, 163, 184, 0.35)',
            fontSize: '0.72rem'
          }}
        >
          {daylightMode ? <Moon size={13} /> : <Sun size={13} />}
        </button>
      </div>

      {/* Floating Megaphone Button on 3D Stage */}
      {onMegaphoneClick && (
        <button
          type="button"
          disabled={megaphoneCd > 0}
          onClick={onMegaphoneClick}
          className="ah-btn"
          style={{
            position: 'absolute',
            right: '10px',
            bottom: '10px',
            padding: '0.45rem 0.85rem',
            borderRadius: '999px',
            backgroundColor: megaphoneCd > 0 ? 'rgba(15,23,42,0.85)' : (isPro ? '#0891b2' : '#ea580c'),
            color: megaphoneCd > 0 ? '#94a3b8' : '#ffffff',
            border: '1.5px solid rgba(255,255,255,0.35)',
            boxShadow: '0 4px 14px rgba(0,0,0,0.4)',
            fontSize: '0.74rem',
            zIndex: 25
          }}
        >
          <Megaphone size={14} />
          <span>{megaphoneCd > 0 ? `${megaphoneCd}s` : copy.hud.megaphoneBtn}</span>
        </button>
      )}
    </div>
  );
}

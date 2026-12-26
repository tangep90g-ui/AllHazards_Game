import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RotateCcw, CloudRain, Sun, Sunset, Megaphone, Compass, Camera } from 'lucide-react';
import { useSkin } from '../theme/SkinContext';

/**
 * Taiwanese Intersection Road Texture (Style-Aware: Realistic Weathered Asphalt vs Smooth Clay Road)
 */
function createBoulevardRoadTexture(isClay = false) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');

  // Base road asphalt
  ctx.fillStyle = isClay ? '#4b5059' : '#3a404a';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle asphalt aggregate grain
  const grainCount = isClay ? 1800 : 6500;
  for (let i = 0; i < grainCount; i++) {
    const v = isClay ? 68 + Math.floor(Math.random() * 16) : 44 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, isClay ? 3 : 2, isClay ? 3 : 2);
  }

  // Top & Side Sidewalk Concrete Aprons
  ctx.fillStyle = isClay ? '#d6c7b2' : '#7b8089';
  ctx.fillRect(0, 0, 1024, 128);
  // Subtle sidewalk tile joints
  ctx.strokeStyle = isClay ? 'rgba(120, 100, 80, 0.16)' : 'rgba(30, 41, 59, 0.22)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 1024; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  // Red no-parking curb line
  ctx.fillStyle = isClay ? '#ef4444' : '#dc2626';
  ctx.fillRect(0, 128, 1024, 8);

  // Double yellow road divider line down the center (runs neatly between Left/Right triage tarps!)
  ctx.fillStyle = isClay ? '#facc15' : '#eab308';
  ctx.fillRect(500, 142, 8, 565);
  ctx.fillRect(516, 142, 8, 565);

  // White zebra crosswalks (Left, Right, and Bottom staging boundary)
  ctx.fillStyle = isClay ? 'rgba(255, 251, 240, 0.94)' : 'rgba(241, 245, 249, 0.86)';
  for (let y = 185; y < 650; y += 52) {
    ctx.fillRect(46, y, 100, 26);
    ctx.fillRect(878, y, 100, 26);
  }
  // Horizontal pedestrian stripes separating triage area & ambulance staging
  for (let x = 155; x < 870; x += 44) {
    ctx.fillRect(x, 666, 22, 46);
  }

  // Foreground Yellow Cross-Hatched Keep-Clear Staging Box (網狀線)
  ctx.save();
  ctx.strokeStyle = isClay ? 'rgba(250, 204, 21, 0.88)' : 'rgba(234, 179, 8, 0.78)';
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

  // Tire skid marks (realistic mode only)
  if (!isClay) {
    ctx.strokeStyle = 'rgba(15, 18, 24, 0.52)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(150, 290);
    ctx.quadraticCurveTo(310, 305, 420, 195);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(166, 316);
    ctx.quadraticCurveTo(324, 332, 438, 214);
    ctx.stroke();
  }

  // Manhole covers
  [
    [512, 412],
    [230, 580],
    [790, 520]
  ].forEach(([mx, my]) => {
    ctx.fillStyle = isClay ? '#3f454f' : '#252b34';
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

/**
 * Storefront / Tent Signboard Texture
 */
function makeSignboardTexture(text, subtext, bgHex, fgHex = '#ffffff', accentHex = '#fde047') {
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

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Vertical Taiwanese Street Signboard Texture (e.g., 龍門棋院 / 新竹米粉)
 */
function makeVerticalSignTexture(chars, bgHex, fgHex = '#ffffff') {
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
  const arr = [...chars].slice(0, 4);
  arr.forEach((ch, idx) => {
    ctx.fillText(ch, 64, 62 + idx * 86);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Triage Tarp / Clay Mat Texture with Authentic Taiwanese Stencil Typography
 */
function makeTriageTarpTexture(bgHex, borderHex, title, subtitle, textHex = '#ffffff', isClay = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 512);

  // Realistic woven cloth grid & soft crease shading vs clean matte clay
  if (!isClay) {
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 512; i += 12) {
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
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.1)';
      ctx.lineWidth = 8 + (i % 3) * 4;
      ctx.beginPath();
      ctx.moveTo(0, i * 30);
      ctx.bezierCurveTo(160, i * 30 + 12, 350, i * 30 - 12, 512, i * 30);
      ctx.stroke();
    }
  } else {
    // Soft clay quilt stitching border
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 8;
    ctx.setLineDash([18, 12]);
    ctx.strokeRect(24, 24, 464, 464);
    ctx.setLineDash([]);
  }

  // Crisp outer hem border
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = isClay ? 18 : 14;
  ctx.strokeRect(8, 8, 496, 496);

  // Stencil Title & Priority Label
  ctx.fillStyle = textHex;
  ctx.font = '900 58px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, 34, 76);

  ctx.font = '800 30px "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.globalAlpha = 0.92;
  ctx.fillText(subtitle, 34, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Clean Circular Radial Patient Status Marker Sprite
 */
function drawCircularPatientMarker(canvas, patient, isSelected, isClay = false) {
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
  } else if (patient.hasDeteriorated && status === 'yellow') {
    coreBg = '#dc2626';
    symbol = '!';
  } else if (patient.hasMatCare === false) {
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

  // Outer white/highlight backing disc + pointer caret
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

  // Core colored circle
  ctx.fillStyle = coreBg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Radial HP arc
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

  // Compact #ID pill
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(46, 126, 68, 25, 10);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 17px ui-monospace, monospace';
  ctx.fillText(`#${patient.id}`, cx, 140);
}

/**
 * Style-Aware Triage Zone Pad:
 * - Style 1 ('realistic'): Subdivided cloth-wrinkled fabric tarp + beige corner sandbags + zone flag + O2/trauma props
 * - Style 3 ('clay'): Plump matte clay cushion mat + rounded corner pillows + colorful miniature bunting flags!
 */
function createTriageZonePad({ x, z, w, d, archColorHex, deckTex, isCritical = false, isClay = false }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  if (!isClay) {
    // Style 1: Realistically wrinkled fabric tarp laid directly on the asphalt
    const tarpGeo = new THREE.PlaneGeometry(w, d, 18, 18);
    tarpGeo.rotateX(-Math.PI / 2);
    const posAttr = tarpGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const edgeFactor =
        Math.min(1, (w / 2 - Math.abs(vx)) * 0.9) * Math.min(1, (d / 2 - Math.abs(vz)) * 0.9);
      const wave =
        (Math.sin(vx * 2.1 + vz * 1.4) * 0.032 +
          Math.cos(vx * 3.8 - vz * 2.7) * 0.018 +
          Math.sin(vz * 4.5) * 0.012) *
        (0.35 + edgeFactor * 0.65);
      posAttr.setY(i, 0.065 + wave);
    }
    tarpGeo.computeVertexNormals();

    const tarpMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: 0.84,
      metalness: 0.02
    });
    const tarpMesh = new THREE.Mesh(tarpGeo, tarpMat);
    tarpMesh.receiveShadow = true;
    tarpMesh.castShadow = true;
    group.add(tarpMesh);

    // Realistic contoured beige sandbags weighting the 4 corners
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xcbb99d, roughness: 0.92 });
    [
      [-w / 2 + 0.35, -d / 2 + 0.35, 0.35],
      [w / 2 - 0.35, -d / 2 + 0.35, -0.35],
      [-w / 2 + 0.35, d / 2 - 0.35, -0.35],
      [w / 2 - 0.35, d / 2 - 0.35, 0.35]
    ].forEach(([sx, sz, rot]) => {
      const sb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), sandbagMat);
      sb.scale.set(1.25, 0.48, 0.72);
      sb.position.set(sx, 0.14, sz);
      sb.rotation.y = rot;
      sb.castShadow = true;
      sb.receiveShadow = true;
      group.add(sb);
    });
  } else {
    // Style 3: Plump rounded matte clay mat + cute corner cushions + bunting string
    const matBody = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.22, d),
      [
        new THREE.MeshStandardMaterial({ color: archColorHex, roughness: 0.82 }),
        new THREE.MeshStandardMaterial({ color: archColorHex, roughness: 0.82 }),
        new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.82 }),
        new THREE.MeshStandardMaterial({ color: archColorHex, roughness: 0.82 }),
        new THREE.MeshStandardMaterial({ color: archColorHex, roughness: 0.82 }),
        new THREE.MeshStandardMaterial({ color: archColorHex, roughness: 0.82 })
      ]
    );
    matBody.position.y = 0.12;
    matBody.receiveShadow = true;
    matBody.castShadow = true;
    group.add(matBody);

    // Cute rounded clay sandbags
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xe7d5be, roughness: 0.88 });
    [
      [-w / 2 + 0.22, -d / 2 + 0.22],
      [w / 2 - 0.22, -d / 2 + 0.22],
      [-w / 2 + 0.22, d / 2 - 0.22],
      [w / 2 - 0.22, d / 2 - 0.22]
    ].forEach(([sx, sz]) => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), pillowMat);
      p.scale.set(1.1, 0.58, 0.9);
      p.position.set(sx, 0.2, sz);
      p.castShadow = true;
      group.add(p);
    });

    // Miniature corner posts + colorful triangular bunting flags along top edge!
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });
    [-w / 2 - 0.18, w / 2 + 0.18].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 10), postMat);
      post.position.set(px, 0.68, -d / 2 - 0.15);
      post.castShadow = true;
      group.add(post);
    });
    const buntingColors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xf97316];
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const bx = -w / 2 + t * w;
      const sag = Math.sin(t * Math.PI) * 0.18;
      const pennant = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.34, 3),
        new THREE.MeshStandardMaterial({ color: buntingColors[i % buntingColors.length], roughness: 0.72 })
      );
      pennant.rotation.x = Math.PI;
      pennant.position.set(bx, 1.12 - sag, -d / 2 - 0.15);
      group.add(pennant);
    }
  }

  // Zone Signpost Flag
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 2.0, 8),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: isClay ? 0.1 : 0.6, roughness: isClay ? 0.65 : 0.35 })
  );
  pole.position.set(-w / 2 - 0.3, 1.0, -d / 2 + 0.35);
  group.add(pole);

  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.44, 0.06),
    new THREE.MeshStandardMaterial({ color: archColorHex, roughness: isClay ? 0.78 : 0.5 })
  );
  flag.position.set(-w / 2 + 0.08, 1.82, -d / 2 + 0.35);
  flag.castShadow = true;
  group.add(flag);

  // Red medical kits beside zone
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: isClay ? 0.75 : 0.48 });
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.32, 0.36), bagMat);
  bag.position.set(w / 2 + 0.38, 0.18, 0.4);
  bag.castShadow = true;
  group.add(bag);

  if (isCritical) {
    const o2Mat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: isClay ? 0.68 : 0.32 });
    [-0.22, 0.18].forEach((oz) => {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.88, 12), o2Mat);
      cyl.position.set(-w / 2 - 0.38, 0.46, oz + 0.6);
      cyl.castShadow = true;
      group.add(cyl);
    });
  }

  return group;
}

/**
 * White Pop-Up Triage Station Tent ("檢傷站")
 */
function createPopUpTriageTent(isClay = false) {
  const g = new THREE.Group();
  g.position.set(8.6, 0, -6.2);

  const legMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: isClay ? 0.1 : 0.65, roughness: 0.45 });
  [
    [-1.7, -1.7],
    [1.7, -1.7],
    [-1.7, 1.7],
    [1.7, 1.7]
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.35, 8), legMat);
    leg.position.set(lx, 1.18, lz);
    leg.castShadow = true;
    g.add(leg);
  });

  // Sloped white canopy pyramid
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(2.72, 1.05, 4),
    new THREE.MeshStandardMaterial({ color: isClay ? 0xfffbeb : 0xf8fafc, roughness: isClay ? 0.82 : 0.62 })
  );
  canopy.rotation.y = Math.PI / 4;
  canopy.position.y = 2.88;
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  g.add(canopy);

  // Front banner valance ("檢傷站")
  const bannerTex = makeSignboardTexture('檢 傷 站', '', '#ffffff', '#dc2626', '#dc2626');
  const valance = new THREE.Mesh(
    new THREE.BoxGeometry(3.65, 0.56, 0.12),
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.6 })
  );
  valance.position.set(0, 2.25, 1.82);
  g.add(valance);

  // Folding medical table inside tent
  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.1, 0.85),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 })
  );
  tableTop.position.set(0, 0.82, 0);
  tableTop.castShadow = true;
  g.add(tableTop);

  // Red first-aid box on table
  const kit = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.24, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
  );
  kit.position.set(-0.45, 0.98, 0.05);
  g.add(kit);

  return g;
}

/**
 * Parked Taiwanese Scooters along Sidewalk Bay
 */
function createScooterRow(isClay = false) {
  const row = new THREE.Group();
  const colors = [0xef4444, 0x3b82f6, 0xf8fafc, 0x1e293b, 0x10b981, 0xf59e0b];

  const positions = [
    [-12.2, -9.8, 0.2],
    [-11.1, -9.8, 0.15],
    [-10.0, -9.8, 0.25],
    [11.4, -9.8, -0.2],
    [12.5, -9.8, -0.15],
    [13.6, -9.8, -0.22]
  ];

  positions.forEach(([sx, sz, rot], idx) => {
    const s = new THREE.Group();
    s.position.set(sx, 0, sz);
    s.rotation.y = rot;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: colors[idx % colors.length],
      roughness: isClay ? 0.75 : 0.35
    });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

    const body = new THREE.Mesh(
      isClay ? new THREE.CapsuleGeometry(0.24, 0.55, 6, 10) : new THREE.BoxGeometry(0.44, 0.44, 1.05),
      bodyMat
    );
    if (isClay) body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.42, 0);
    body.castShadow = true;
    s.add(body);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.12), seatMat);
    handle.position.set(0, 0.92, 0.32);
    s.add(handle);

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.2), bodyMat);
    stem.position.set(0, 0.68, 0.34);
    s.add(stem);

    row.add(s);
  });

  return row;
}

/**
 * Scenario-Specific 3D Disaster Landmark in Hot Zone (Style-Aware)
 */
function buildScenarioDisasterGroup(scenarioId, isClay = false) {
  const g = new THREE.Group();
  g.position.set(-2.2, 0, -11.4);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: isClay ? 0xb5a898 : 0x6b7280,
    roughness: isClay ? 0.88 : 0.86
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: isClay ? 0.72 : 0.4,
    metalness: isClay ? 0.08 : 0.55
  });

  if (scenarioId === 'scenario_train') {
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(22, 0.32, 3.8), concreteMat);
    ballast.position.y = 0.16;
    g.add(ballast);

    const coachMat = new THREE.MeshStandardMaterial({
      color: isClay ? 0xf8fafc : 0xe2e8f0,
      roughness: isClay ? 0.76 : 0.32,
      metalness: isClay ? 0.05 : 0.32
    });
    const stripeOrange = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: isClay ? 0.75 : 0.4 });
    [
      [-4.0, 0.22, -0.32, 0.14],
      [4.2, -0.3, 0.25, -0.2]
    ].forEach(([cx, ry, rz, rx]) => {
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(7.8, 2.4, 2.4), coachMat);
      body.castShadow = true;
      car.add(body);
      const band = new THREE.Mesh(new THREE.BoxGeometry(7.86, 0.42, 2.46), stripeOrange);
      band.position.y = -0.2;
      car.add(band);
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(7.1, 0.68, 2.48),
        new THREE.MeshBasicMaterial({ color: isClay ? 0x93c5fd : 0xfef08a })
      );
      win.position.y = 0.42;
      car.add(win);
      car.position.set(cx, 1.48, 0);
      car.rotation.set(rx, ry, rz);
      g.add(car);
    });
  } else if (scenarioId === 'scenario_chemical') {
    const tankMat = new THREE.MeshStandardMaterial({
      color: isClay ? 0xe2e8f0 : 0xcbd5e1,
      roughness: isClay ? 0.72 : 0.28,
      metalness: isClay ? 0.08 : 0.62
    });
    [-4.2, -0.6].forEach((tx, i) => {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 4.8, 20), tankMat);
      silo.position.set(tx, 2.35, 0);
      silo.rotation.z = i === 1 ? 0.25 : 0;
      silo.castShadow = true;
      g.add(silo);
    });
    const deconArch = new THREE.Mesh(
      new THREE.TorusGeometry(2.0, 0.28, 12, 24, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: isClay ? 0.78 : 0.42 })
    );
    deconArch.position.set(4.8, 0.1, 2.2);
    deconArch.castShadow = true;
    g.add(deconArch);
  } else if (scenarioId === 'scenario_stadium') {
    const archWall = new THREE.Mesh(new THREE.BoxGeometry(13.5, 4.4, 2.1), concreteMat);
    archWall.position.set(0, 2.2, -0.5);
    archWall.castShadow = true;
    g.add(archWall);
    const signTex = makeSignboardTexture('新竹市立體育館', '三號出口 EXIT 3', '#1e3a8a', '#ffffff', '#38bdf8');
    const sign = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.4, 0.2), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, 3.3, 0.6);
    g.add(sign);
  } else if (scenarioId === 'scenario_pileup') {
    const pillarL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 5.8, 10), darkMetal);
    pillarL.position.set(-8.2, 2.9, -1.0);
    const pillarR = pillarL.clone();
    pillarR.position.x = 8.2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(17, 0.35, 0.35), darkMetal);
    beam.position.set(0, 5.4, -1.0);
    g.add(pillarL, pillarR, beam);

    const fwyTex = makeSignboardTexture('國道 1 號 新竹 / 香山', '南下 103K 頭份・竹南 →', '#065f46', '#ffffff', '#ffffff');
    const fwySign = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.0, 0.18), new THREE.MeshBasicMaterial({ map: fwyTex }));
    fwySign.position.set(0, 5.2, -0.82);
    g.add(fwySign);

    const car1 = new THREE.Mesh(
      new THREE.BoxGeometry(isClay ? 3.2 : 3.6, isClay ? 1.55 : 1.35, 1.9),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: isClay ? 0.78 : 0.38 })
    );
    car1.position.set(-2.4, 0.85, 0.6);
    car1.rotation.y = 0.42;
    car1.castShadow = true;
    const car2 = new THREE.Mesh(
      new THREE.BoxGeometry(isClay ? 3.1 : 3.4, isClay ? 1.5 : 1.3, 1.85),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: isClay ? 0.78 : 0.35 })
    );
    car2.position.set(1.2, 0.8, 0.9);
    car2.rotation.y = -0.35;
    car2.castShadow = true;
    g.add(car1, car2);
  } else {
    // Default / scenario_collapse (光復路商業大樓氣爆崩塌)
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
        isClay ? new THREE.SphereGeometry(0.42 + (r % 3) * 0.16, 10, 8) : new THREE.DodecahedronGeometry(0.42 + (r % 3) * 0.22),
        concreteMat
      );
      rock.position.set(-5.2 + r * 0.92, 0.32, 1.35 + Math.sin(r) * 0.8);
      rock.castShadow = true;
      g.add(rock);
    }
  }

  // Hsinchu Fire Engine (新竹消防 11 水箱車)
  const fireTruck = new THREE.Group();
  const ftBody = new THREE.Mesh(
    new THREE.BoxGeometry(isClay ? 5.2 : 5.6, isClay ? 2.45 : 2.25, isClay ? 2.4 : 2.25),
    new THREE.MeshStandardMaterial({ color: isClay ? 0xef4444 : 0xb91c1c, roughness: isClay ? 0.74 : 0.32 })
  );
  ftBody.position.y = 1.35;
  ftBody.castShadow = true;
  fireTruck.add(ftBody);
  const ftStripe = new THREE.Mesh(
    new THREE.BoxGeometry(isClay ? 5.28 : 5.66, 0.3, isClay ? 2.46 : 2.3),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  ftStripe.position.y = 0.95;
  fireTruck.add(ftStripe);
  const ftLight = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.24, 0.36),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  ftLight.position.set(-1.6, 2.6, 0);
  fireTruck.add(ftLight);
  fireTruck.position.set(10.6, 0, 1.1);
  fireTruck.rotation.y = -0.32;
  g.add(fireTruck);

  // Orange traffic cones cordoning Hot Zone
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: isClay ? 0.76 : 0.5 });
  for (let c = -4; c <= 4; c++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.64, 10), coneMat);
    cone.position.set(c * 2.2, 0.32, 3.3);
    cone.castShadow = true;
    g.add(cone);
  }

  return g;
}

/**
 * Hsinchu Urban Shophouse Arcades (`騎樓`) + Vertical Signs + AC Units + Street Trees + ICP Van
 */
function buildHsinchuUrbanBackdrop(scene, isClay = false) {
  const bldgPalette = isClay
    ? [0xf5ebe0, 0xede0d4, 0xe8d8c8, 0xf2e4d5]
    : [0x949ba5, 0x868e98, 0x9fa3a9, 0x8c929c];
  const warmShopMat = new THREE.MeshBasicMaterial({ color: isClay ? 0xfef3c7 : 0xfde68a });

  const buildings = [
    { x: -16.2, z: -17.8, w: 9.2, h: isClay ? 9.5 : 12.5, sign: ['竹科生活館', '醫療器材・藥局', '#0e7490', '#ffffff', '#67e8f9'], vSign: ['竹科藥局', '#0e7490'], awning: 0x16a34a },
    { x: -5.6, z: -18.0, w: 9.0, h: isClay ? 10.5 : 14.2, sign: ['新竹城隍米粉', '貢丸湯・小吃', '#b91c1c', '#ffffff', '#fde047'], vSign: ['城隍米粉', '#b91c1c'], awning: 0xea580c },
    { x: 5.2, z: -18.0, w: 9.2, h: isClay ? 10.0 : 13.4, sign: ['光復眼鏡中心', '專業驗光配鏡', '#1d4ed8', '#ffffff', '#93c5fd'], vSign: ['光復眼鏡', '#1d4ed8'], awning: 0x0284c7 },
    { x: 16.0, z: -17.8, w: 9.2, h: isClay ? 9.2 : 12.0, sign: ['東門聯合診所', '家庭醫學・急診', '#047857', '#ffffff', '#a7f3d0'], vSign: ['東門診所', '#047857'], awning: 0x15803d }
  ];

  buildings.forEach((b, idx) => {
    const grp = new THREE.Group();
    grp.position.set(b.x, 0, b.z);
    const bldgMat = new THREE.MeshStandardMaterial({
      color: bldgPalette[idx % bldgPalette.length],
      roughness: isClay ? 0.88 : 0.85
    });

    const upper = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h - 3.2, 6.2), bldgMat);
    upper.position.y = 3.2 + (b.h - 3.2) / 2;
    upper.castShadow = true;
    upper.receiveShadow = true;
    grp.add(upper);

    // Subtle dark window rows on facade
    const winMat = new THREE.MeshStandardMaterial({ color: isClay ? 0x475569 : 0x334155, roughness: 0.45 });
    for (let row = 0; row < 2; row++) {
      for (let col = -1; col <= 1; col++) {
        const wMesh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 0.12), winMat);
        wMesh.position.set(col * 2.5, 5.4 + row * 2.6, 3.12);
        grp.add(wMesh);
      }
    }

    // Recessed Arcade (`騎樓`) + Pillars
    const shopBack = new THREE.Mesh(new THREE.BoxGeometry(b.w - 1.2, 2.9, 4.0), warmShopMat);
    shopBack.position.set(0, 1.45, -0.7);
    grp.add(shopBack);

    [-b.w / 2 + 0.45, b.w / 2 - 0.45].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.2, 0.75), bldgMat);
      pillar.position.set(px, 1.6, 2.5);
      pillar.castShadow = true;
      grp.add(pillar);
    });

    // Cute awning in Clay mode
    if (isClay) {
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(b.w - 0.6, 0.32, 1.25),
        new THREE.MeshStandardMaterial({ color: b.awning, roughness: 0.8 })
      );
      awning.position.set(0, 2.95, 3.25);
      awning.rotation.x = 0.25;
      awning.castShadow = true;
      grp.add(awning);
    }

    // AC outdoor units (Taiwanese street signature!)
    const acMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    [-2.4, 2.1].forEach((ax) => {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.45), acMat);
      ac.position.set(ax, 5.2, 3.28);
      ac.castShadow = true;
      grp.add(ac);
    });

    // Horizontal storefront signboard
    const sTex = makeSignboardTexture(...b.sign);
    const signBox = new THREE.Mesh(
      new THREE.BoxGeometry(b.w - 0.8, 1.35, 0.4),
      new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.55 })
    );
    signBox.position.set(0, 3.65, 3.25);
    grp.add(signBox);

    // Protruding vertical Taiwanese signboard
    const vTex = makeVerticalSignTexture(b.vSign[0], b.vSign[1]);
    const vSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 3.8, 0.92),
      new THREE.MeshStandardMaterial({ map: vTex, roughness: 0.55 })
    );
    vSign.position.set(b.w / 2 - 0.35, 6.2, 3.65);
    vSign.castShadow = true;
    grp.add(vSign);

    scene.add(grp);
  });

  // Street Trees (Realistic organic clusters vs Puffy clay spheres!)
  const trunkMat = new THREE.MeshStandardMaterial({ color: isClay ? 0x854d0e : 0x5c3a21, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: isClay ? 0x4ade80 : 0x2f6b3c,
    roughness: isClay ? 0.82 : 0.85
  });
  [
    [-13.8, -13.0],
    [-0.2, -13.2],
    [13.8, -13.0],
    [-15.2, 7.2],
    [15.2, 7.2]
  ].forEach(([tx, tz]) => {
    const tGrp = new THREE.Group();
    tGrp.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(isClay ? 0.32 : 0.22, isClay ? 0.4 : 0.32, 2.5, 10),
      trunkMat
    );
    trunk.position.y = 1.25;
    trunk.castShadow = true;
    tGrp.add(trunk);

    const spheres = isClay
      ? [
          [0, 3.4, 0, 1.7],
          [-0.95, 2.85, 0.55, 1.25],
          [0.95, 2.95, -0.45, 1.3],
          [0.15, 2.9, 0.85, 1.15]
        ]
      : [
          [0, 3.3, 0, 1.75],
          [-0.85, 2.85, 0.45, 1.25],
          [0.85, 2.9, -0.35, 1.3]
        ];
    spheres.forEach(([lx, ly, lz, lr]) => {
      const crown = new THREE.Mesh(
        isClay ? new THREE.SphereGeometry(lr, 16, 14) : new THREE.DodecahedronGeometry(lr, 1),
        leafMat
      );
      crown.position.set(lx, ly, lz);
      crown.castShadow = true;
      crown.receiveShadow = true;
      tGrp.add(crown);
    });
    scene.add(tGrp);
  });

  // Mobile ICP Command Van
  const icpVan = new THREE.Group();
  icpVan.position.set(-13.8, 0, -2.5);
  icpVan.rotation.y = 0.18;
  const vanBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 2.1, 4.8),
    new THREE.MeshStandardMaterial({ color: isClay ? 0xef4444 : 0x991b1b, roughness: isClay ? 0.75 : 0.35 })
  );
  vanBody.position.y = 1.25;
  vanBody.castShadow = true;
  icpVan.add(vanBody);
  const icpSign = makeSignboardTexture('前進指揮所 ICP', '新竹市消防局', '#0f172a', '#38bdf8', '#38bdf8');
  const icpBoard = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.82, 0.14), new THREE.MeshBasicMaterial({ map: icpSign }));
  icpBoard.position.set(0, 2.75, 0.3);
  icpVan.add(icpBoard);
  scene.add(icpVan);

  // Add Taiwanese roadside scooters
  scene.add(createScooterRow(isClay));
}

/**
 * Style-Aware Taiwan 119 Ambulance with Battenburg Checkerboard, Mirrored "119" Hood,
 * Animated Rear Double Doors & Stretcher Gurney!
 */
function createDetailedTaiwanAmbulance(vehicle, isClay = false) {
  const group = new THREE.Group();

  // Side Battenburg livery canvas
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 256;
  sideCanvas.height = 128;
  const sctx = sideCanvas.getContext('2d');
  sctx.fillStyle = isClay ? '#fffdf9' : '#f8fafc';
  sctx.fillRect(0, 0, 256, 128);
  // Tinted side window + 119 decal
  sctx.fillStyle = '#1e293b';
  sctx.fillRect(24, 16, 118, 42);
  sctx.fillStyle = '#38bdf8';
  sctx.font = '900 28px sans-serif';
  sctx.fillText('119', 56, 46);
  // Red + lime-yellow Battenburg checker stripe
  const c1 = vehicle.isMutualAid ? '#d97706' : '#dc2626';
  const c2 = '#bef264';
  for (let b = 0; b < 8; b++) {
    sctx.fillStyle = b % 2 === 0 ? c1 : c2;
    sctx.fillRect(b * 32, 72, 32, 18);
    sctx.fillStyle = b % 2 === 1 ? c1 : c2;
    sctx.fillRect(b * 32, 90, 32, 18);
  }
  const sideTex = new THREE.CanvasTexture(sideCanvas);
  sideTex.colorSpace = THREE.SRGBColorSpace;

  // Front hood mirrored "119" texture
  const hoodCanvas = document.createElement('canvas');
  hoodCanvas.width = 256;
  hoodCanvas.height = 128;
  const hctx = hoodCanvas.getContext('2d');
  hctx.fillStyle = isClay ? '#fffdf9' : '#f8fafc';
  hctx.fillRect(0, 0, 256, 128);
  hctx.save();
  hctx.translate(128, 86);
  hctx.scale(-1, 1);
  hctx.fillStyle = '#dc2626';
  hctx.font = '900 72px sans-serif';
  hctx.textAlign = 'center';
  hctx.fillText('119', 0, 0);
  hctx.restore();
  const hoodTex = new THREE.CanvasTexture(hoodCanvas);
  hoodTex.colorSpace = THREE.SRGBColorSpace;

  const bodyWhite = new THREE.MeshStandardMaterial({
    color: isClay ? 0xfffdf9 : 0xf8fafc,
    roughness: isClay ? 0.72 : 0.28,
    metalness: isClay ? 0.02 : 0.1
  });
  const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: isClay ? 0.74 : 0.3 });
  const hoodMat = new THREE.MeshStandardMaterial({ map: hoodTex, roughness: isClay ? 0.74 : 0.3 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
  const glassDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: isClay ? 0.35 : 0.14, metalness: isClay ? 0.1 : 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });

  // Slightly chunkier proportions for Clay toy style!
  const wScale = isClay ? 1.1 : 1.0;
  const hScale = isClay ? 1.12 : 1.0;

  const box = new THREE.Mesh(new THREE.BoxGeometry(2.15 * wScale, 1.65 * hScale, 3.2), [
    sideMat,
    sideMat,
    bodyWhite,
    bodyWhite,
    bodyWhite,
    interiorMat
  ]);
  box.position.set(0, 1.15 * hScale, -0.3);
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  // Rear Double Doors (swing open toward the triage mats!)
  const halfW = (2.15 * wScale) / 2 - 0.04;
  const doorL = new THREE.Group();
  doorL.position.set(-halfW, 1.15 * hScale, -1.9);
  const doorLMesh = new THREE.Mesh(new THREE.BoxGeometry(halfW, 1.52 * hScale, 0.09), bodyWhite);
  doorLMesh.position.set(halfW / 2, 0, 0);
  doorL.add(doorLMesh);
  group.add(doorL);

  const doorR = new THREE.Group();
  doorR.position.set(halfW, 1.15 * hScale, -1.9);
  const doorRMesh = new THREE.Mesh(new THREE.BoxGeometry(halfW, 1.52 * hScale, 0.09), bodyWhite);
  doorRMesh.position.set(-halfW / 2, 0, 0);
  doorR.add(doorRMesh);
  group.add(doorR);

  // Yellow Stretcher Gurney at rear tailgate
  const gurney = new THREE.Group();
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.16, 1.58),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: isClay ? 0.78 : 0.5 })
  );
  mattress.position.y = 0.65;
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.48, 1.35),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: isClay ? 0.15 : 0.7 })
  );
  frame.position.y = 0.32;
  gurney.add(mattress, frame);
  gurney.position.set(0, 0, -2.75);
  group.add(gurney);

  // Cab + Mirrored 119 Hood
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.04 * wScale, 1.32 * hScale, 1.35), [
    bodyWhite,
    bodyWhite,
    bodyWhite,
    bodyWhite,
    hoodMat,
    bodyWhite
  ]);
  cab.position.set(0, 0.98 * hScale, 1.85);
  cab.castShadow = true;
  group.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.86 * wScale, 0.6 * hScale, 0.12), glassDark);
  windshield.position.set(0, 1.32 * hScale, 2.5);
  windshield.rotation.x = -0.22;
  group.add(windshield);

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(isClay ? 0.44 : 0.38, isClay ? 0.44 : 0.38, 0.32, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-1.04 * wScale, 0.4, 1.65],
    [1.04 * wScale, 0.4, 1.65],
    [-1.04 * wScale, 0.4, -1.2],
    [1.04 * wScale, 0.4, -1.2]
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    group.add(w);
  });

  // Roof Strobe Lightbar (chunkier & brighter in Clay style)
  const ledRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
  const ledBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const barW = isClay ? 0.85 : 0.72;
  const barH = isClay ? 0.3 : 0.2;
  const sirenR = new THREE.Mesh(new THREE.BoxGeometry(barW, barH, 0.36), ledRedMat);
  sirenR.position.set(-0.46, 2.08 * hScale, 1.05);
  const sirenB = new THREE.Mesh(new THREE.BoxGeometry(barW, barH, 0.36), ledBlueMat);
  sirenB.position.set(0.46, 2.08 * hScale, 1.05);
  group.add(sirenR, sirenB);

  // Clean Floating Callsign Plate
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 256;
  csCanvas.height = 80;
  const cctx = csCanvas.getContext('2d');
  cctx.fillStyle = vehicle.isMutualAid ? 'rgba(120, 53, 15, 0.92)' : 'rgba(15, 23, 42, 0.86)';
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
  badge.scale.set(2.45, 0.78, 1);
  badge.position.set(0, 2.65 * hScale, 0.2);
  group.add(badge);

  group.userData = {
    vehicleId: vehicle.id,
    ledRedMat,
    ledBlueMat,
    doorL,
    doorR,
    gurney
  };

  return group;
}

/**
 * Style-Aware 3D Human Character:
 * - Style 1 ('realistic'): Authentic 1:7 miniature responder / casualty proportions
 * - Style 3 ('clay'): Expressive 3.5-head-tall rounded toy clay figurine (easy to spot & tap on mobile!)
 */
function createArticulatedHuman({ role = 'supine', shirtHex = 0x38bdf8, seed = 1, isClay = false }) {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: isClay ? 0xfed7aa : 0xfdba74,
    roughness: isClay ? 0.78 : 0.65
  });

  const isEmt = role === 'emt_kneel';
  const isFire = role === 'firefighter';
  const jacketHex = isEmt ? 0xea580c : isFire ? 0xeab308 : shirtHex;
  const pantsHex = isEmt ? 0x1e293b : isFire ? 0xb45309 : 0x334155;

  const torsoMat = new THREE.MeshStandardMaterial({ color: jacketHex, roughness: isClay ? 0.8 : 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: isClay ? 0.82 : 0.75 });

  const figure = new THREE.Group();

  // Head (+ cute oversized head in Clay style!)
  const headRadius = isClay ? 0.36 : 0.22;
  const headY = isClay ? 1.48 : 1.44;
  const head = new THREE.Mesh(new THREE.SphereGeometry(headRadius, 16, 14), skinMat);
  head.position.set(0, headY, 0);
  head.castShadow = true;
  figure.add(head);

  if (isClay) {
    // Expressive little dark eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    [-0.12, 0.12].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeMat);
      eye.position.set(ex, headY + 0.02, headRadius * 0.88);
      figure.add(eye);
    });
  }

  if (isEmt || isFire) {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(headRadius + 0.04, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({
        color: isEmt ? (isClay ? 0xf97316 : 0xf8fafc) : 0xfacc15,
        roughness: isClay ? 0.68 : 0.28
      })
    );
    helmet.position.set(0, headY + 0.04, 0);
    helmet.castShadow = true;
    figure.add(helmet);
  }

  // Torso
  const torso = new THREE.Mesh(
    isClay ? new THREE.CapsuleGeometry(0.28, 0.34, 6, 12) : new THREE.BoxGeometry(0.48, 0.6, 0.26),
    torsoMat
  );
  torso.position.set(0, isClay ? 0.9 : 0.98, 0);
  torso.castShadow = true;
  figure.add(torso);

  if (isEmt || isFire) {
    const hiVis = new THREE.Mesh(
      new THREE.BoxGeometry(isClay ? 0.58 : 0.5, 0.11, isClay ? 0.42 : 0.28),
      new THREE.MeshBasicMaterial({ color: 0xd9f99d })
    );
    hiVis.position.set(0, isClay ? 0.9 : 0.96, 0);
    figure.add(hiVis);
  }

  // Arms
  const armGeo = isClay ? new THREE.CapsuleGeometry(0.11, 0.32, 4, 8) : new THREE.BoxGeometry(0.14, 0.5, 0.15);
  const armL = new THREE.Mesh(armGeo, torsoMat);
  const armR = new THREE.Mesh(armGeo, torsoMat);
  armL.position.set(isClay ? -0.36 : -0.33, isClay ? 0.92 : 0.98, 0);
  armR.position.set(isClay ? 0.36 : 0.33, isClay ? 0.92 : 0.98, 0);
  armL.castShadow = true;
  armR.castShadow = true;
  figure.add(armL, armR);

  // Legs
  const legGeo = isClay ? new THREE.CapsuleGeometry(0.12, 0.3, 4, 8) : new THREE.BoxGeometry(0.19, 0.6, 0.21);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  const legR = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(isClay ? -0.15 : -0.13, isClay ? 0.32 : 0.34, 0);
  legR.position.set(isClay ? 0.15 : 0.13, isClay ? 0.32 : 0.34, 0);
  legL.castShadow = true;
  legR.castShadow = true;
  figure.add(legL, legR);

  if (role === 'sitting') {
    torso.position.set(0, 0.54, -0.08);
    torso.rotation.x = 0.12;
    head.position.set(0, isClay ? 1.12 : 0.98, -0.04);
    legL.rotation.x = -Math.PI / 2.2;
    legR.rotation.x = -Math.PI / 2.2;
    legL.position.set(-0.15, 0.22, 0.24);
    legR.position.set(0.15, 0.22, 0.24);
    armL.position.set(-0.32, 0.55, 0.12);
    armR.position.set(0.32, 0.55, 0.12);
    // In clay style, green patient raises one hand slightly to wave!
    armL.rotation.x = -0.65;
    armR.rotation.x = isClay ? -2.2 : -0.65;
  } else if (role === 'supine') {
    figure.rotation.x = -Math.PI / 2;
    figure.position.set(0, isClay ? 0.3 : 0.22, -0.68);
    const splay = ((seed % 3) - 1) * 0.2;
    legL.rotation.z = -0.12 + splay * 0.4;
    legR.rotation.z = 0.16;
    armL.rotation.z = -0.32;
    armR.rotation.z = 0.26;
    if (seed % 2 === 0) {
      const bandage = new THREE.Mesh(
        new THREE.BoxGeometry(isClay ? 0.74 : 0.23, isClay ? 0.14 : 0.34, isClay ? 0.74 : 0.24),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 })
      );
      if (isClay) {
        bandage.position.set(0, headY + 0.14, 0);
      } else {
        bandage.position.copy(legR.position);
      }
      figure.add(bandage);
    }
  } else if (isEmt) {
    torso.position.set(0, 0.76, 0.1);
    torso.rotation.x = 0.44;
    head.position.set(0, isClay ? 1.24 : 1.16, 0.28);
    armL.position.set(-0.28, 0.68, 0.34);
    armR.position.set(0.28, 0.68, 0.34);
    armL.rotation.x = -0.9;
    armR.rotation.x = -0.9;
    legL.scale.y = 0.65;
    legR.scale.y = 0.65;
    legL.position.y = 0.22;
    legR.position.y = 0.22;
  } else if (isFire) {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.7, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: isClay ? 0.72 : 0.4 })
    );
    board.position.set(0.46, 0.92, 0.08);
    board.rotation.z = -0.12;
    board.castShadow = true;
    figure.add(board);
  }

  root.add(figure);
  return root;
}

/**
 * 2x2 Taiwanese Street Triage Grid (Frames cleanly on BOTH portrait mobile and desktop!)
 */
const ZONE_STATIONS = {
  black: {
    x: -4.2,
    z: -2.2,
    w: 6.2,
    d: 5.2,
    archHex: 0x334155,
    bg: '#1c2026',
    border: '#cbd5e1',
    title: '黑區 死亡',
    sub: '不後送 MORGUE',
    fg: '#f1f5f9',
    isCritical: false
  },
  green: {
    x: 4.2,
    z: -2.2,
    w: 6.2,
    d: 5.2,
    archHex: 0x16a34a,
    bg: '#15803d',
    border: '#bbf7d0',
    title: '綠區 輕傷',
    sub: '第三優先 MINOR',
    fg: '#ffffff',
    isCritical: false
  },
  red: {
    x: -4.2,
    z: 4.0,
    w: 6.2,
    d: 5.2,
    archHex: 0xdc2626,
    bg: '#b91c1c',
    border: '#fecaca',
    title: '紅區 危急',
    sub: '第一優先 IMMEDIATE',
    fg: '#ffffff',
    isCritical: true
  },
  yellow: {
    x: 4.2,
    z: 4.0,
    w: 6.2,
    d: 5.2,
    archHex: 0xeab308,
    bg: '#ca8a04',
    border: '#fef08a',
    title: '黃區 緊急',
    sub: '第二優先 DELAYED',
    fg: '#111827',
    isCritical: false
  }
};

function getCameraPresets(isPortrait) {
  return {
    OVERVIEW: {
      label: '全景',
      pos: isPortrait ? [0, 39, 27] : [0, 29, 30],
      target: isPortrait ? [0, 0.2, 2.2] : [0, 0.4, 1.4]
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

const PRESET_KEYS = ['OVERVIEW', 'MEDICAL', 'HOTZONE', 'STAGING'];

export default function Hsinchu3DStage({
  gameStateData,
  selectedPatientId,
  onPatientSelect,
  onVehicleSelect,
  onMapZoneClick,
  onMegaphoneClick,
  rightControlsTop = 98
}) {
  const { style, isClay, copy } = useSkin();
  const mountRef = useRef(null);
  const engineRef = useRef(null);
  const callbacksRef = useRef({ onPatientSelect, onVehicleSelect, onMapZoneClick });
  callbacksRef.current = { onPatientSelect, onVehicleSelect, onMapZoneClick };

  const [webglFailed, setWebglFailed] = useState(false);
  // Default to warm golden daylight for both Scheme 1 & Scheme 3!
  const [weatherMode, setWeatherMode] = useState('day');
  const [activePreset, setActivePreset] = useState('OVERVIEW');

  // 1. Initialize / Rebuild Three.js Diorama Engine whenever Art Style changes ('realistic' | 'clay')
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

    const wInit = container.clientWidth || 360;
    const hInit = container.clientHeight || 640;
    const isPortraitInit = wInit / hInit < 0.88;
    const presetsInit = getCameraPresets(isPortraitInit);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(wInit, hInit);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isClay ? 1.14 : 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isClay ? 0xf5ebe0 : 0xdbe4ee);
    scene.fog = new THREE.FogExp2(isClay ? 0xf5ebe0 : 0xdbe4ee, isClay ? 0.0065 : 0.008);

    // Telephoto Diorama FOV (eliminates distortion and enhances miniature look)
    const camera = new THREE.PerspectiveCamera(34, wInit / hInit, 0.5, 220);
    camera.position.set(...presetsInit.OVERVIEW.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...presetsInit.OVERVIEW.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minDistance = 14;
    controls.maxDistance = 68;

    // Style-Tailored Lighting Rig
    const hemiLight = new THREE.HemisphereLight(
      isClay ? 0xfffbeb : 0xc8e4ff,
      isClay ? 0xd6a67e : 0x525d6e,
      isClay ? 1.25 : 1.05
    );
    scene.add(hemiLight);

    // Warm Golden Afternoon Key Light casting crisp long miniature shadows!
    const dirLight = new THREE.DirectionalLight(isClay ? 0xfff4d6 : 0xffe4b8, isClay ? 2.1 : 2.25);
    dirLight.position.set(22, 28, 14);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.left = -26;
    dirLight.shadow.camera.right = 26;
    dirLight.shadow.camera.top = 26;
    dirLight.shadow.camera.bottom = -26;
    dirLight.shadow.bias = -0.0004;
    scene.add(dirLight);

    const fireLight = new THREE.PointLight(0xff5500, 3.2, 18);
    fireLight.position.set(-2.5, 2.8, -11.0);
    scene.add(fireLight);

    // Taiwanese Intersection Boulevard Ground
    const roadTex = createBoulevardRoadTexture(isClay);
    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 44),
      new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: isClay ? 0.85 : 0.72,
        metalness: isClay ? 0.02 : 0.08
      })
    );
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    const outerSurround = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({
        color: isClay ? 0xded2c3 : 0x454d59,
        roughness: 0.94
      })
    );
    outerSurround.rotation.x = -Math.PI / 2;
    outerSurround.position.y = -0.02;
    scene.add(outerSurround);

    // Hsinchu Urban Shophouses, Street Trees, Scooters & ICP Van
    buildHsinchuUrbanBackdrop(scene, isClay);

    // White Pop-Up Triage Station Tent ("檢傷站")
    scene.add(createPopUpTriageTent(isClay));

    // 2x2 Triage Tarps / Clay Cushions
    Object.values(ZONE_STATIONS).forEach((cfg) => {
      const dTex = makeTriageTarpTexture(cfg.bg, cfg.border, cfg.title, cfg.sub, cfg.fg, isClay);
      const pad = createTriageZonePad({
        x: cfg.x,
        z: cfg.z,
        w: cfg.w,
        d: cfg.d,
        archColorHex: cfg.archHex,
        deckTex: dTex,
        isCritical: cfg.isCritical,
        isClay
      });
      scene.add(pad);
    });

    // Standing Bunker-Gear Firefighters with Yellow Spineboards at Hot-Zone Perimeter
    [
      [-9.2, -5.8, 0.3],
      [-7.8, -6.1, 0.2]
    ].forEach(([fx, fz, fy]) => {
      const ff = createArticulatedHuman({ role: 'firefighter', isClay });
      ff.position.set(fx, 0.06, fz);
      ff.rotation.y = fy;
      scene.add(ff);
    });

    // Scenario-Specific Disaster Container
    const disasterHolder = new THREE.Group();
    scene.add(disasterHolder);

    // Rising Smoke Puffs (Weathered dark grey in Realistic vs Puffy white cotton clouds in Clay!)
    const smokePuffs = [];
    const smokeGeo = isClay ? new THREE.SphereGeometry(0.95, 14, 12) : new THREE.DodecahedronGeometry(0.9, 1);
    for (let i = 0; i < 10; i++) {
      const smMat = new THREE.MeshStandardMaterial({
        color: isClay ? 0xf8fafc : 0x64748b,
        transparent: true,
        opacity: isClay ? 0.72 : 0.42,
        roughness: 1
      });
      const puff = new THREE.Mesh(smokeGeo, smMat);
      puff.position.set(-2.5 + (Math.random() - 0.5) * 4.0, 1 + i * 0.9, -11.2 + (Math.random() - 0.5) * 2.2);
      scene.add(puff);
      smokePuffs.push({ mesh: puff, phase: i * 0.72, baseOpacity: isClay ? 0.78 : 0.44 });
    }

    // 3D Diagonal Rainfall System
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

    // Dynamic Entity Pools
    const patientNodes = new Map();
    const vehicleNodes = new Map();
    const emtPool = [];
    for (let e = 0; e < 14; e++) {
      const emtMesh = createArticulatedHuman({ role: 'emt_kneel', isClay });
      emtMesh.visible = false;
      scene.add(emtMesh);
      emtPool.push(emtMesh);
    }

    // Glowing Ground Selection Halo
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

    const cameraGlide = { active: false, pos: new THREE.Vector3(), target: new THREE.Vector3() };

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
          callbacksRef.current.onMapZoneClick({ x: pctX, y: pctY });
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
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (cameraGlide.active) {
        camera.position.lerp(cameraGlide.pos, 0.1);
        controls.target.lerp(cameraGlide.target, 0.1);
        if (camera.position.distanceTo(cameraGlide.pos) < 0.25) {
          cameraGlide.active = false;
        }
      }
      controls.update();

      fireLight.intensity = 2.6 + Math.sin(t * 11) * 0.7 + Math.cos(t * 17) * 0.3;
      smokePuffs.forEach((p) => {
        const cycle = (t * 0.95 + p.phase) % 7.5;
        p.mesh.position.y = 1.2 + cycle * 1.05;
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

      patientNodes.forEach((node) => {
        if (!node.group.visible) return;
        node.group.position.lerp(node.targetPos, 0.12);
        if (node.haloMesh.visible) {
          const pulse = 1 + Math.sin(t * 5) * 0.08;
          node.haloMesh.scale.set(pulse, 1, pulse);
        }
      });

      emtPool.forEach((emt, idx) => {
        if (!emt.visible) return;
        emt.position.y = 0.16 + Math.abs(Math.sin(t * 4.5 + idx)) * 0.07;
      });

      vehicleNodes.forEach((vNode, idx) => {
        const g = vNode.group;
        g.position.x += (vNode.targetX - g.position.x) * 0.085;
        g.position.z += (vNode.targetZ - g.position.z) * 0.085;
        g.rotation.y += (vNode.targetRotY - g.rotation.y) * 0.1;

        const isParkedStill = !vNode.isMoving && Math.abs(g.position.x - vNode.targetX) < 0.4;
        const targetDoorAngle = isParkedStill ? 1.35 : 0;
        g.userData.doorL.rotation.y += (-targetDoorAngle - g.userData.doorL.rotation.y) * 0.15;
        g.userData.doorR.rotation.y += (targetDoorAngle - g.userData.doorR.rotation.y) * 0.15;
        g.userData.gurney.visible = isParkedStill;

        const flashSpeed = vNode.isMoving ? 9.5 : 4.5;
        const phase = Math.floor(t * flashSpeed + idx) % 2 === 0;
        g.userData.ledRedMat.color.setHex(phase ? 0xff1e1e : 0x450a0a);
        g.userData.ledBlueMat.color.setHex(!phase ? 0x3b82f6 : 0x172554);

        g.visible = Math.abs(g.position.x) < 34;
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
      disasterHolder,
      loadedScenarioId: null,
      patientNodes,
      vehicleNodes,
      emtPool,
      haloGeo,
      haloTex,
      isClay
    };

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, [style, isClay]);

  // 2. Sync Weather & Atmosphere ('day' | 'dusk' | 'rain_night')
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    if (weatherMode === 'rain_night') {
      eng.scene.background.setHex(0x111a2a);
      eng.scene.fog.color.setHex(0x111a2a);
      eng.hemiLight.intensity = 0.78;
      eng.dirLight.color.setHex(0x93c5fd);
      eng.dirLight.intensity = 1.25;
      eng.rainLines.visible = true;
      eng.groundPlane.material.roughness = isClay ? 0.55 : 0.28;
    } else if (weatherMode === 'dusk') {
      eng.scene.background.setHex(isClay ? 0x4c352a : 0x2c3648);
      eng.scene.fog.color.setHex(isClay ? 0x4c352a : 0x2c3648);
      eng.hemiLight.intensity = 1.0;
      eng.dirLight.color.setHex(0xfdba74);
      eng.dirLight.intensity = 1.85;
      eng.rainLines.visible = false;
      eng.groundPlane.material.roughness = isClay ? 0.78 : 0.52;
    } else {
      eng.scene.background.setHex(isClay ? 0xf5ebe0 : 0xdbe4ee);
      eng.scene.fog.color.setHex(isClay ? 0xf5ebe0 : 0xdbe4ee);
      eng.hemiLight.intensity = isClay ? 1.28 : 1.1;
      eng.dirLight.color.setHex(isClay ? 0xfff4d6 : 0xffe4b8);
      eng.dirLight.intensity = isClay ? 2.1 : 2.25;
      eng.rainLines.visible = false;
      eng.groundPlane.material.roughness = isClay ? 0.85 : 0.72;
    }
  }, [weatherMode, style, isClay]);

  // 3. Sync Scenario Disaster, Articulated Patients, EMTs & Open-Door 119 Ambulances
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !gameStateData) return;

    const { patients = [], vehicles = [], manpower = {}, currentScenario = {} } = gameStateData;
    const { patientNodes, vehicleNodes, emtPool, scene, disasterHolder, haloGeo, haloTex } = eng;

    const scenId = currentScenario.id || 'scenario_collapse';
    if (eng.loadedScenarioId !== scenId) {
      eng.loadedScenarioId = scenId;
      disasterHolder.clear();
      disasterHolder.add(buildScenarioDisasterGroup(scenId, isClay));
    }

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
        const desiredPose = zoneKey === 'green' ? 'sitting' : 'supine';

        if (!node || node.pose !== desiredPose) {
          if (node) scene.remove(node.group);

          const shirtPalette = isClay
            ? [0x38bdf8, 0xf97316, 0xa855f7, 0x10b981, 0xec4899, 0x3b82f6]
            : [0x0d9488, 0x6366f1, 0x64748b, 0x9333ea, 0x0284c7, 0xbe185d];
          const group = createArticulatedHuman({
            role: desiredPose,
            shirtHex: shirtPalette[p.id % shirtPalette.length],
            seed: p.id,
            isClay
          });
          group.userData = { patientId: p.id };

          const haloMesh = new THREE.Mesh(
            haloGeo,
            new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false })
          );
          haloMesh.position.y = 0.08;
          haloMesh.visible = false;
          group.add(haloMesh);

          // White cloth sheet for covered Black-zone patients
          const sheetGroup = new THREE.Group();
          const mainSheet = new THREE.Mesh(
            new THREE.BoxGeometry(0.78, 0.24, 1.6),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
          );
          const headBump = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 12, 10),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })
          );
          headBump.position.set(0, 0.12, -0.5);
          sheetGroup.add(mainSheet, headBump);
          sheetGroup.position.y = 0.18;
          sheetGroup.visible = false;
          group.add(sheetGroup);

          // Circular Marker Sprite
          const badgeCanvas = document.createElement('canvas');
          badgeCanvas.width = 160;
          badgeCanvas.height = 160;
          const badgeTex = new THREE.CanvasTexture(badgeCanvas);
          badgeTex.colorSpace = THREE.SRGBColorSpace;
          const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, depthTest: false }));
          sprite.scale.set(isClay ? 1.95 : 1.75, isClay ? 1.95 : 1.75, 1);
          sprite.position.set(0, desiredPose === 'sitting' ? 2.15 : 1.95, 0);
          group.add(sprite);

          const prevPos = node ? node.group.position.clone() : new THREE.Vector3(-4.5 + (p.id % 4) * 2.8, 0.12, -6.5);
          group.position.copy(prevPos);
          scene.add(group);

          node = {
            group,
            pose: desiredPose,
            badgeCanvas,
            badgeTex,
            haloMesh,
            sheetGroup,
            targetPos: prevPos.clone()
          };
          patientNodes.set(p.id, node);
        }

        node.group.visible = true;
        const isSel = selectedPatientId === p.id;
        node.haloMesh.visible = isSel;
        node.sheetGroup.visible = Boolean(p.coveredBlack);

        drawCircularPatientMarker(node.badgeCanvas, p, isSel, isClay);
        node.badgeTex.needsUpdate = true;

        if (zoneKey === 'unknown') {
          const col = slotIdx % 4;
          const row = Math.floor(slotIdx / 4);
          node.targetPos.set(-4.8 + col * 3.1, 0.12, -6.8 - row * 1.7);
        } else {
          const st = ZONE_STATIONS[zoneKey];
          const cols = zoneKey === 'green' ? 3 : 2;
          const col = slotIdx % cols;
          const row = Math.floor(slotIdx / cols);
          const spacingX = zoneKey === 'green' ? 1.75 : 2.35;
          const tx = st.x - ((cols - 1) * spacingX) / 2 + col * spacingX;
          const tz = st.z - 0.95 + row * 1.65;
          node.targetPos.set(tx, 0.16, tz);

          if (p.hasMatCare && zoneKey !== 'black' && zoneKey !== 'green') {
            caredLocations.push({ x: tx + 0.72, z: tz + 0.25 });
          }
        }
      });
    });

    patientNodes.forEach((node, pid) => {
      if (!activeIds.has(pid)) node.group.visible = false;
    });

    const emtLimit = Math.min(emtPool.length, manpower.onSceneEmts || 2);
    emtPool.forEach((emtMesh, idx) => {
      if (idx < emtLimit && idx < caredLocations.length) {
        emtMesh.visible = true;
        emtMesh.position.set(caredLocations[idx].x, 0.14, caredLocations[idx].z);
        emtMesh.rotation.y = -0.85;
      } else if (idx < Math.min(2, emtLimit)) {
        emtMesh.visible = true;
        emtMesh.position.set(-9.4 + idx * 1.3, 0.14, 1.5);
        emtMesh.rotation.y = 0.5;
      } else {
        emtMesh.visible = false;
      }
    });

    // Line up Taiwan 119 Ambulances along the Foreground Yellow Cross-Hatch Grid!
    const totalCols = Math.min(5, Math.max(3, vehicles.length));
    vehicles.forEach((v, idx) => {
      let vNode = vehicleNodes.get(v.id);
      const col = idx % totalCols;
      const spread = 3.15;
      const bayX = -((totalCols - 1) * spread) / 2 + col * spread;
      const bayZ = 10.6;

      if (!vNode) {
        const group = createDetailedTaiwanAmbulance(v, isClay);
        group.position.set(v.arriving ? 28 : bayX, 0.04, v.arriving ? 12.6 : bayZ);
        group.rotation.y = v.arriving ? -Math.PI / 2 : -0.14;
        scene.add(group);
        vNode = { group, targetX: bayX, targetZ: bayZ, targetRotY: -0.14, isMoving: false };
        vehicleNodes.set(v.id, vNode);
      }

      if (v.departed) {
        vNode.targetX = -32;
        vNode.targetZ = 12.8;
        vNode.targetRotY = -Math.PI / 2;
        vNode.isMoving = true;
      } else if (v.arriving) {
        if (vNode.group.position.x < -20) {
          vNode.group.position.set(28, 0.04, 12.6);
        }
        vNode.targetX = bayX;
        vNode.targetZ = bayZ;
        vNode.targetRotY = -0.14;
        vNode.isMoving = true;
      } else {
        vNode.targetX = bayX;
        vNode.targetZ = bayZ;
        vNode.targetRotY = -0.14;
        vNode.isMoving = false;
      }
    });
  }, [gameStateData, selectedPatientId, style, isClay]);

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
        backgroundColor: isClay ? '#e7d9c9' : '#1e293b'
      }}
    >
      <div ref={mountRef} style={{ width: '100%', height: '100%', touchAction: 'none' }} />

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

      {/* Compact Translucent Floating Right-Edge Camera & Atmosphere Controls */}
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
          onClick={() => flyToPreset('OVERVIEW')}
          className="ah-btn ah-hud-glass"
          title="回正標準沙盤視角"
          style={{
            pointerEvents: 'auto',
            padding: '6px 10px',
            borderRadius: '999px',
            fontSize: '0.72rem'
          }}
        >
          <RotateCcw size={13} />
          <span>回正</span>
        </button>

        <button
          type="button"
          onClick={cycleCameraPreset}
          className="ah-btn ah-hud-glass"
          title="切換鏡頭視角（全景／地墊／熱區／車道）"
          style={{
            pointerEvents: 'auto',
            padding: '6px 10px',
            borderRadius: '999px',
            fontSize: '0.72rem'
          }}
        >
          <Camera size={13} color="var(--accent)" />
          <span>{activePresetLabel}</span>
        </button>

        <button
          type="button"
          onClick={cycleWeather}
          className="ah-btn ah-hud-glass"
          title="切換光影氛圍（晴午／黃昏／雨夜）"
          style={{
            pointerEvents: 'auto',
            padding: '6px 10px',
            borderRadius: '999px',
            fontSize: '0.72rem'
          }}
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

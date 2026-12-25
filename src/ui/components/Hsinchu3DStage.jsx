import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RotateCcw, CloudRain, Sun, Sunset, Megaphone, Compass } from 'lucide-react';
import { useSkin } from '../theme/SkinContext';

/**
 * Procedural Wet-Asphalt Road Texture with crosswalks, yellow keep-clear grid,
 * manhole covers, storm drains & curved tire skid marks.
 */
function createBoulevardRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');

  // Base dark slate asphalt with micro-grain
  ctx.fillStyle = '#262c36';
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 4500; i++) {
    const v = 32 + Math.floor(Math.random() * 22);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }

  // Sidewalk concrete apron at far north (top)
  ctx.fillStyle = '#3b4252';
  ctx.fillRect(0, 0, 1024, 135);
  // Red no-parking curb line
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 135, 1024, 7);

  // Double yellow road divider line
  ctx.fillStyle = '#eab308';
  ctx.fillRect(496, 145, 8, 560);
  ctx.fillRect(512, 145, 8, 560);

  // White zebra crosswalks (Left & Right)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  for (let y = 190; y < 650; y += 54) {
    ctx.fillRect(72, y, 105, 28);
    ctx.fillRect(845, y, 105, 28);
  }

  // Foreground Yellow Cross-Hatched Keep-Clear Staging Box (網狀線)
  ctx.save();
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.72)';
  ctx.lineWidth = 7;
  ctx.strokeRect(130, 715, 764, 250);
  ctx.beginPath();
  ctx.rect(130, 715, 764, 250);
  ctx.clip();
  for (let x = -220; x < 1150; x += 68) {
    ctx.beginPath();
    ctx.moveTo(x, 715);
    ctx.lineTo(x + 250, 965);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 250, 715);
    ctx.lineTo(x, 965);
    ctx.stroke();
  }
  ctx.restore();

  // Curved dark tire skid marks from crash zone
  ctx.strokeStyle = 'rgba(10, 12, 16, 0.65)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(120, 320);
  ctx.quadraticCurveTo(280, 340, 390, 225);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(135, 348);
  ctx.quadraticCurveTo(295, 368, 412, 245);
  ctx.stroke();

  // Manhole covers
  [
    [250, 560],
    [770, 510]
  ].forEach(([mx, my]) => {
    ctx.fillStyle = '#1e242d';
    ctx.beginPath();
    ctx.arc(mx, my, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Glowing Storefront Signboard Texture for Hsinchu Arcade Shophouses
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
  ctx.font = '900 58px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, 82);

  if (subtext) {
    ctx.fillStyle = accentHex;
    ctx.font = '800 28px "PingFang TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText(subtext, 256, 128);
  }

  const tex = new THREE.CanvasTexture(c);
  return tex;
}

/**
 * Medical Zone Floor Deck Texture with fabric/deck texture + crisp Chinese stencil
 */
function makeMedicalDeckTexture(bgHex, borderHex, title, subtitle, textHex = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle fabric weave / crease lines so it never looks like flat plastic
  for (let i = 0; i < 28; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 6 + (i % 4) * 3;
    ctx.beginPath();
    ctx.moveTo(0, i * 19);
    ctx.bezierCurveTo(170, i * 19 + 8, 340, i * 19 - 8, 512, i * 19);
    ctx.stroke();
  }

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 492);

  ctx.fillStyle = textHex;
  ctx.font = '900 54px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, 34, 72);

  ctx.font = '800 30px "PingFang TC", "Microsoft JhengHei", sans-serif';
  ctx.globalAlpha = 0.9;
  ctx.fillText(subtitle, 34, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Minimalist Circular Radial Icon Badge (Clean Diorama Style — No Cluttered Text Boxes!)
 */
function drawCircularPatientMarker(canvas, patient, isSelected) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 160, 160);

  const hp = Math.max(0, Math.min(100, patient.hp ?? 100));
  const status = patient.status;

  let coreBg = '#0284c7'; // Ready / Untriaged blue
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
  const r = 40;

  // Outer white backing disc + downward pointer caret
  ctx.fillStyle = isSelected ? '#22d3ee' : '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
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

  // Radial HP / countdown arc inside border
  if (status !== 'black') {
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * hp) / 100);
    ctx.stroke();
  }

  // Center symbol
  ctx.fillStyle = '#ffffff';
  ctx.font = symbol === '🚑' ? '32px sans-serif' : '900 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, cx, cy + 2);

  // Small crisp #ID pill at bottom
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.beginPath();
  ctx.roundRect(44, 128, 72, 26, 10);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 18px ui-monospace, monospace';
  ctx.fillText(`#${patient.id}`, cx, 142);
}

/**
 * Build an Inflatable Arch-Ribbed DMAT Field Medical Tent Canopy + Medical Props
 * (Original AllHazards signature — visually distinct from flat pavement tarps!)
 */
function createDMATMedicalTent({ x, z, w, d, archColorHex, deckTex, hasCanopy = true, isCritical = false }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // Raised padded medical floor deck
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.16, d),
    [
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
      new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    ]
  );
  deck.position.y = 0.09;
  deck.receiveShadow = true;
  group.add(deck);

  // White sandbags weighting the 4 corners
  const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
  [
    [-w / 2 + 0.3, -d / 2 + 0.3],
    [w / 2 - 0.3, -d / 2 + 0.3],
    [-w / 2 + 0.3, d / 2 - 0.3],
    [w / 2 - 0.3, d / 2 - 0.3]
  ].forEach(([sx, sz]) => {
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.2, 0.34), sandbagMat);
    sb.position.set(sx, 0.18, sz);
    sb.rotation.y = sx * sz > 0 ? 0.3 : -0.3;
    sb.castShadow = true;
    group.add(sb);
  });

  // Standing Zone Signpost Flag
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.6 })
  );
  pole.position.set(-w / 2 - 0.35, 1.1, -d / 2 + 0.4);
  group.add(pole);
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.45, 0.06),
    new THREE.MeshStandardMaterial({ color: archColorHex, roughness: 0.4 })
  );
  flag.position.set(-w / 2 + 0.02, 1.95, -d / 2 + 0.4);
  group.add(flag);

  // Inflatable DMAT Ribbed Arch Frame (Open-top translucent sides so camera sees patients clearly!)
  if (hasCanopy) {
    const ribMat = new THREE.MeshStandardMaterial({ color: archColorHex, roughness: 0.45 });
    const archRadius = w / 2 - 0.15;
    [-d / 2 + 0.55, d / 2 - 0.55].forEach((rz) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(archRadius, 0.16, 10, 24, Math.PI), ribMat);
      arch.position.set(0, 0.15, rz);
      arch.castShadow = true;
      group.add(arch);
    });
    // Translucent top ridge spine beam
    const spine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, d - 0.9, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, archRadius + 0.15, 0);
    group.add(spine);
  }

  // Medical equipment props along perimeter: Red EMS trauma bags, Green O2 cylinders, IV drip stands
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  for (let b = 0; b < 2; b++) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.32), bagMat);
    bag.position.set(w / 2 - 0.45, 0.28, -0.8 + b * 1.6);
    bag.castShadow = true;
    group.add(bag);
  }

  if (isCritical) {
    // Green Oxygen Cylinders
    const o2Mat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.3, metalness: 0.3 });
    [-0.4, 0.05].forEach((oz) => {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.95, 12), o2Mat);
      cyl.position.set(-w / 2 + 0.4, 0.6, oz - d / 2 + 1.1);
      cyl.castShadow = true;
      group.add(cyl);
    });

    // Silver IV Drip Stand + Glowing ECG Vital Monitor
    const ivPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 1.85, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8 })
    );
    ivPole.position.set(0, 1.0, -d / 2 + 0.85);
    group.add(ivPole);
    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.34, 0.25),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    monitor.position.set(0.55, 0.75, -d / 2 + 0.85);
    group.add(monitor);
  }

  return group;
}

/**
 * Scenario-Specific 3D Disaster Landmark in Hot Zone (5 Unique Hsinchu Disasters!)
 */
function buildScenarioDisasterGroup(scenarioId) {
  const g = new THREE.Group();
  g.position.set(-2.5, 0, -10.8);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });

  if (scenarioId === 'scenario_train') {
    // Derailment: Gravel ballast + rails + 2 jackknifed silver/orange Taiwan commuter rail coaches!
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(24, 0.35, 4.2), concreteMat);
    ballast.position.y = 0.18;
    g.add(ballast);

    const coachMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.35 });
    const stripeOrange = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 });
    [
      [-4.2, 0.22, -0.35, 0.16],
      [4.5, -0.32, 0.28, -0.22]
    ].forEach(([cx, ry, rz, rx]) => {
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.5, 2.5), coachMat);
      body.castShadow = true;
      car.add(body);
      const band = new THREE.Mesh(new THREE.BoxGeometry(8.26, 0.42, 2.54), stripeOrange);
      band.position.y = -0.2;
      car.add(band);
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(7.4, 0.72, 2.56),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      win.position.y = 0.42;
      car.add(win);
      car.position.set(cx, 1.55, 0);
      car.rotation.set(rx, ry, rz);
      g.add(car);
    });
  } else if (scenarioId === 'scenario_chemical') {
    // Science Park Chemical Explosion: Twin stainless reactor silos + piping + yellow Decon Arch!
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.65 });
    [-4.5, -0.8].forEach((tx, i) => {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 5.2, 20), tankMat);
      silo.position.set(tx, 2.5, 0);
      silo.rotation.z = i === 1 ? 0.28 : 0;
      silo.castShadow = true;
      g.add(silo);
    });
    // Yellow Inflatable Decontamination Shower Arch (除污拱門)
    const deconArch = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.28, 12, 24, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    deconArch.position.set(5.2, 0.1, 2.4);
    deconArch.castShadow = true;
    g.add(deconArch);
  } else if (scenarioId === 'scenario_stadium') {
    // Hsinchu Municipal Stadium Exit Portal + Toppled Crowd Barriers + Floodlight Mast
    const archWall = new THREE.Mesh(new THREE.BoxGeometry(14, 4.8, 2.2), concreteMat);
    archWall.position.set(0, 2.4, -0.6);
    archWall.castShadow = true;
    g.add(archWall);
    const signTex = makeSignboardTexture('新竹市立體育館', '三號出口通道 EXIT 3', '#1e3a8a', '#ffffff', '#38bdf8');
    const sign = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.5, 0.2), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, 3.6, 0.55);
    g.add(sign);
  } else if (scenarioId === 'scenario_pileup') {
    // National Freeway No.1 Hsinchu/Xiangshan Pile-up: Overhead Green Freeway Gantry + Semi-Truck + Cars
    const pillarL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 6.2, 10), darkMetal);
    pillarL.position.set(-8.5, 3.1, -1.2);
    const pillarR = pillarL.clone();
    pillarR.position.x = 8.5;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.35, 0.35), darkMetal);
    beam.position.set(0, 5.8, -1.2);
    g.add(pillarL, pillarR, beam);

    const fwyTex = makeSignboardTexture('國道 1 號  新竹 / 香山', '南下 103K  頭份・竹南 →', '#065f46', '#ffffff', '#ffffff');
    const fwySign = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.1, 0.18), new THREE.MeshBasicMaterial({ map: fwyTex }));
    fwySign.position.set(0, 5.6, -1.0);
    g.add(fwySign);

    const trailer = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 2.8, 2.5),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 })
    );
    trailer.position.set(-2.5, 1.5, 0.4);
    trailer.rotation.set(0.08, 0.38, 0.18);
    trailer.castShadow = true;
    g.add(trailer);
  } else {
    // Default / scenario_collapse (東區光復路商業大樓氣爆崩塌): Canted concrete slabs + rebar + rubble
    [
      [-3.5, 1.6, 0, 7.5, 0.55, 4.2, 0.32, 0.15, -0.26],
      [2.2, 2.4, -0.4, 6.8, 0.55, 3.8, -0.24, -0.2, 0.32]
    ].forEach(([sx, sy, sz, sw, sh, sd, rx, ry, rz]) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), concreteMat);
      slab.position.set(sx, sy, sz);
      slab.rotation.set(rx, ry, rz);
      slab.castShadow = true;
      slab.receiveShadow = true;
      g.add(slab);
    });
    for (let r = 0; r < 14; r++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (r % 3) * 0.25), concreteMat);
      rock.position.set(-6 + r * 0.95, 0.35, 1.4 + Math.sin(r) * 0.9);
      rock.castShadow = true;
      g.add(rock);
    }
  }

  // Shared Hot-Zone Hsinchu Fire Engine (新竹消防 11 水箱車) + Traffic Cones
  const fireTruck = new THREE.Group();
  const ftBody = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 2.35, 2.3),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.32 })
  );
  ftBody.position.y = 1.35;
  ftBody.castShadow = true;
  fireTruck.add(ftBody);
  const ftStripe = new THREE.Mesh(
    new THREE.BoxGeometry(5.66, 0.28, 2.34),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  ftStripe.position.y = 0.95;
  fireTruck.add(ftStripe);
  fireTruck.position.set(11.5, 0, 1.2);
  fireTruck.rotation.y = -0.38;
  g.add(fireTruck);

  // Orange traffic cones cordoning Hot Zone
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  for (let c = -4; c <= 4; c++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 10), coneMat);
    cone.position.set(c * 2.4, 0.31, 3.6);
    cone.castShadow = true;
    g.add(cone);
  }

  return g;
}

/**
 * Build Hsinchu Urban Arcade (`騎樓`) Buildings + Illuminated Storefront Signs + Street Trees + ICP Command Van
 */
function buildHsinchuUrbanBackdrop(scene) {
  const bldgConcrete = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
  const warmShopMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  const buildings = [
    { x: -16.5, z: -17.5, w: 9.5, h: 13, sign: ['竹科生活館', '醫療器材・藥局', '#0e7490', '#ffffff', '#67e8f9'] },
    { x: -5.8, z: -17.8, w: 9.2, h: 15, sign: ['新竹城隍米粉', '貢丸湯・傳統小吃', '#b91c1c', '#ffffff', '#fde047'] },
    { x: 5.2, z: -17.8, w: 9.4, h: 14, sign: ['光復眼鏡中心', '專業驗光配鏡', '#1d4ed8', '#ffffff', '#93c5fd'] },
    { x: 16.2, z: -17.5, w: 9.5, h: 12.5, sign: ['東門聯合診所', '家庭醫學・復健', '#047857', '#ffffff', '#a7f3d0'] }
  ];

  buildings.forEach((b) => {
    const grp = new THREE.Group();
    grp.position.set(b.x, 0, b.z);

    // Upper floors
    const upper = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h - 3.2, 6.5), bldgConcrete);
    upper.position.y = 3.2 + (b.h - 3.2) / 2;
    upper.castShadow = true;
    upper.receiveShadow = true;
    grp.add(upper);

    // Recessed Taiwan Arcade (`騎樓`) columns + glowing ground-floor shop interior
    const shopBack = new THREE.Mesh(new THREE.BoxGeometry(b.w - 1.2, 2.9, 4.2), warmShopMat);
    shopBack.position.set(0, 1.45, -0.8);
    grp.add(shopBack);

    [-b.w / 2 + 0.45, b.w / 2 - 0.45].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.2, 0.75), bldgConcrete);
      pillar.position.set(px, 1.6, 2.6);
      pillar.castShadow = true;
      grp.add(pillar);
    });

    // AC outdoor condenser boxes on facade
    const acMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 });
    [-2.2, 1.8].forEach((ax) => {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.45), acMat);
      ac.position.set(ax, 6.2, 3.35);
      grp.add(ac);
    });

    // Illuminated Taiwan storefront signboard + warm sidewalk light pool
    const sTex = makeSignboardTexture(...b.sign);
    const signBox = new THREE.Mesh(
      new THREE.BoxGeometry(b.w - 0.8, 1.45, 0.45),
      new THREE.MeshBasicMaterial({ map: sTex })
    );
    signBox.position.set(0, 3.7, 3.35);
    grp.add(signBox);

    scene.add(grp);
  });

  // Lush Taiwan Banyan / Camphor Street Trees in square planters
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.78 });
  [
    [-11.2, -12.8],
    [0.2, -12.8],
    [11.4, -12.8],
    [-19.2, 6.5],
    [19.2, 6.5]
  ].forEach(([tx, tz]) => {
    const tGrp = new THREE.Group();
    tGrp.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.8, 8), trunkMat);
    trunk.position.y = 1.4;
    trunk.castShadow = true;
    tGrp.add(trunk);
    [
      [0, 3.4, 0, 1.85],
      [-0.85, 2.9, 0.5, 1.35],
      [0.9, 3.0, -0.4, 1.4]
    ].forEach(([lx, ly, lz, lr]) => {
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(lr, 1), leafMat);
      crown.position.set(lx, ly, lz);
      crown.castShadow = true;
      tGrp.add(crown);
    });
    scene.add(tGrp);
  });

  // Mobile ICP Command Van (新竹市消防局前進指揮車) on Left Command Plaza!
  const icpVan = new THREE.Group();
  icpVan.position.set(-16.8, 0, 0.8);
  icpVan.rotation.y = 0.25;
  const vanBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.2, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.32 })
  );
  vanBody.position.y = 1.35;
  vanBody.castShadow = true;
  icpVan.add(vanBody);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.09, 4.4, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8 })
  );
  mast.position.set(0, 3.8, -1.5);
  icpVan.add(mast);
  const icpSign = makeSignboardTexture('前進指揮所 ICP', '新竹市消防局指揮車', '#083344', '#22d3ee', '#22d3ee');
  const icpBoard = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.85, 0.14), new THREE.MeshBasicMaterial({ map: icpSign }));
  icpBoard.position.set(0, 2.85, 0.4);
  icpVan.add(icpBoard);
  scene.add(icpVan);
}

/**
 * Detailed Taiwan 119 Ambulance with Battenburg Checkerboard, Hood "119",
 * Animated Rear Double Doors (`doorL`, `doorR`) & Stretcher Gurney!
 */
function createDetailedTaiwanAmbulance(vehicle) {
  const group = new THREE.Group();

  // Create side Battenburg high-vis stripe canvas texture
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 256;
  sideCanvas.height = 128;
  const sctx = sideCanvas.getContext('2d');
  sctx.fillStyle = '#f8fafc';
  sctx.fillRect(0, 0, 256, 128);
  // Dark tinted side window
  sctx.fillStyle = '#0f172a';
  sctx.fillRect(28, 18, 110, 38);
  // Battenburg red & fluorescent lime-yellow checker blocks!
  const c1 = vehicle.isMutualAid ? '#d97706' : '#dc2626';
  const c2 = '#bef264';
  for (let b = 0; b < 8; b++) {
    sctx.fillStyle = b % 2 === 0 ? c1 : c2;
    sctx.fillRect(b * 32, 74, 32, 18);
    sctx.fillStyle = b % 2 === 1 ? c1 : c2;
    sctx.fillRect(b * 32, 92, 32, 18);
  }
  const sideTex = new THREE.CanvasTexture(sideCanvas);

  const bodyWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.1 });
  const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.28 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const glassDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

  // Main box (left/right textured with Battenburg livery!)
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.72, 3.35), [
    sideMat,
    sideMat,
    bodyWhite,
    bodyWhite,
    bodyWhite,
    interiorMat
  ]);
  box.position.set(0, 1.2, -0.35);
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  // Swinging Rear Double Doors (pivot hinges at left/right rear corners!)
  const doorL = new THREE.Group();
  doorL.position.set(-1.08, 1.2, -2.03);
  const doorLMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.58, 0.08), bodyWhite);
  doorLMesh.position.set(0.52, 0, 0);
  doorL.add(doorLMesh);
  group.add(doorL);

  const doorR = new THREE.Group();
  doorR.position.set(1.08, 1.2, -2.03);
  const doorRMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.58, 0.08), bodyWhite);
  doorRMesh.position.set(-0.52, 0, 0);
  doorR.add(doorRMesh);
  group.add(doorR);

  // Yellow wheeled ambulance stretcher gurney at rear tailgate when doors open!
  const gurney = new THREE.Group();
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.16, 1.65),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
  );
  mattress.position.y = 0.68;
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.52, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7 })
  );
  frame.position.y = 0.34;
  gurney.add(mattress, frame);
  gurney.position.set(0, 0, -2.95);
  group.add(gurney);

  // Sloped Van Cab + "119" Hood
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.38, 1.45), bodyWhite);
  cab.position.set(0, 1.02, 1.92);
  cab.castShadow = true;
  group.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 0.1), glassDark);
  windshield.position.set(0, 1.3, 2.62);
  windshield.rotation.x = -0.22;
  group.add(windshield);

  // Headlights + Taillights (for wet-asphalt red glow!)
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
  [-0.72, 0.72].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.08), headMat);
    hl.position.set(hx, 0.72, 2.65);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.08), tailMat);
    tl.position.set(hx * 1.2, 1.05, -2.04);
    group.add(hl, tl);
  });

  // 4 Wheels with silver alloy hubs
  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-1.06, 0.4, 1.75],
    [1.06, 0.4, 1.75],
    [-1.06, 0.4, -1.25],
    [1.06, 0.4, -1.25]
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    group.add(w);
  });

  // Roof Red & Blue Strobe Bar
  const ledRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
  const ledBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const sirenR = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.34), ledRedMat);
  sirenR.position.set(-0.46, 2.16, 1.1);
  const sirenB = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.34), ledBlueMat);
  sirenB.position.set(0.46, 2.16, 1.1);
  group.add(sirenR, sirenB);

  // Clean Floating Callsign Plate (三民 91 / 竹北 91)
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 256;
  csCanvas.height = 84;
  const cctx = csCanvas.getContext('2d');
  cctx.fillStyle = vehicle.isMutualAid ? 'rgba(120, 53, 15, 0.92)' : 'rgba(15, 23, 42, 0.9)';
  cctx.beginPath();
  cctx.roundRect(8, 8, 240, 68, 16);
  cctx.fill();
  cctx.strokeStyle = vehicle.isMutualAid ? '#fbbf24' : '#38bdf8';
  cctx.lineWidth = 4;
  cctx.stroke();
  cctx.fillStyle = '#ffffff';
  cctx.font = '900 34px "PingFang TC", "Microsoft JhengHei", sans-serif';
  cctx.textAlign = 'center';
  cctx.fillText(vehicle.callsign, 128, 53);
  const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(csCanvas), depthTest: false }));
  badge.scale.set(2.7, 0.9, 1);
  badge.position.set(0, 2.75, 0.2);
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
 * Articulated Multi-Pose 3D Human Character:
 * - 'supine': Sprawled trauma patient with angled limbs & optional leg splint
 * - 'sitting': Upright seated Green-zone casualty hugging/bending knees
 * - 'emt_kneel': Orange-red Taiwan EMS paramedic in white helmet kneeling & leaning forward
 * - 'firefighter': Tan/gold bunker-gear firefighter with yellow helmet & yellow spineboard
 */
function createArticulatedHuman({ role = 'supine', shirtHex = 0x38bdf8, seed = 1 }) {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });

  const isEmt = role === 'emt_kneel';
  const isFire = role === 'firefighter';
  const jacketHex = isEmt ? 0xea580c : isFire ? 0xd97706 : shirtHex;
  const pantsHex = isEmt ? 0x1e293b : isFire ? 0xb45309 : 0x334155;

  const torsoMat = new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.52 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.72 });

  const figure = new THREE.Group();

  // Head + Helmet for Responders
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat);
  head.position.set(0, 1.44, 0);
  head.castShadow = true;
  figure.add(head);

  if (isEmt || isFire) {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: isEmt ? 0xf8fafc : 0xfacc15, roughness: 0.25 })
    );
    helmet.position.set(0, 1.47, 0);
    figure.add(helmet);
  }

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.28), torsoMat);
  torso.position.set(0, 0.98, 0);
  torso.castShadow = true;
  figure.add(torso);

  if (isEmt || isFire) {
    const hiVis = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.11, 0.3),
      new THREE.MeshBasicMaterial({ color: 0xd9f99d })
    );
    hiVis.position.set(0, 0.96, 0);
    figure.add(hiVis);
  }

  // Arms
  const armGeo = new THREE.BoxGeometry(0.15, 0.52, 0.16);
  const armL = new THREE.Mesh(armGeo, torsoMat);
  const armR = new THREE.Mesh(armGeo, torsoMat);
  armL.position.set(-0.34, 0.98, 0);
  armR.position.set(0.34, 0.98, 0);
  armL.castShadow = true;
  armR.castShadow = true;
  figure.add(armL, armR);

  // Legs
  const legGeo = new THREE.BoxGeometry(0.2, 0.62, 0.22);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  const legR = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(-0.14, 0.34, 0);
  legR.position.set(0.14, 0.34, 0);
  legL.castShadow = true;
  legR.castShadow = true;
  figure.add(legL, legR);

  if (role === 'sitting') {
    // Seated posture for Green Minor Shelter!
    torso.position.set(0, 0.56, -0.1);
    torso.rotation.x = 0.14;
    head.position.set(0, 1.0, -0.05);
    legL.rotation.x = -Math.PI / 2.2;
    legR.rotation.x = -Math.PI / 2.2;
    legL.position.set(-0.15, 0.22, 0.26);
    legR.position.set(0.15, 0.22, 0.26);
    armL.position.set(-0.3, 0.54, 0.12);
    armR.position.set(0.3, 0.54, 0.12);
    armL.rotation.x = -0.7;
    armR.rotation.x = -0.7;
  } else if (role === 'supine') {
    // Natural varied supine trauma pose
    figure.rotation.x = -Math.PI / 2;
    figure.position.set(0, 0.22, -0.72);
    const splay = ((seed % 3) - 1) * 0.22;
    legL.rotation.z = -0.14 + splay * 0.4;
    legR.rotation.z = 0.18;
    armL.rotation.z = -0.35;
    armR.rotation.z = 0.28;
    if (seed % 2 === 0) {
      // White leg splint bandage detail
      const splint = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.36, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc })
      );
      splint.position.copy(legR.position);
      figure.add(splint);
    }
  } else if (isEmt) {
    // Kneeling forward actively treating patient!
    torso.position.set(0, 0.78, 0.12);
    torso.rotation.x = 0.48;
    head.position.set(0, 1.18, 0.3);
    armL.position.set(-0.28, 0.68, 0.38);
    armR.position.set(0.28, 0.68, 0.38);
    armL.rotation.x = -0.95;
    armR.rotation.x = -0.95;
    legL.scale.y = 0.65;
    legR.scale.y = 0.65;
    legL.position.y = 0.22;
    legR.position.y = 0.22;
  } else if (isFire) {
    // Standing firefighter holding bright yellow spineboard!
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.75, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    board.position.set(0.45, 0.92, 0.08);
    board.rotation.z = -0.12;
    board.castShadow = true;
    figure.add(board);
  }

  root.add(figure);
  return root;
}

// Semi-circular / Fan-arranged DMAT Field Medical Plaza Layout (Original AllHazards layout!)
const ZONE_STATIONS = {
  red: {
    x: -7.6,
    z: 0.4,
    w: 6.4,
    d: 5.8,
    archHex: 0xdc2626,
    bg: '#991b1b',
    border: '#fca5a5',
    title: '紅區 復甦帳',
    sub: '第一優先 IMMEDIATE',
    fg: '#ffffff',
    hasCanopy: true,
    isCritical: true
  },
  yellow: {
    x: -0.4,
    z: 1.4,
    w: 6.4,
    d: 5.8,
    archHex: 0xeab308,
    bg: '#ca8a04',
    border: '#fef08a',
    title: '黃區 處置帳',
    sub: '第二優先 DELAYED',
    fg: '#111827',
    hasCanopy: true,
    isCritical: false
  },
  green: {
    x: 6.8,
    z: 0.4,
    w: 6.2,
    d: 5.6,
    archHex: 0x16a34a,
    bg: '#15803d',
    border: '#86efac',
    title: '綠區 集結亭',
    sub: '第三優先 MINOR',
    fg: '#ffffff',
    hasCanopy: true,
    isCritical: false
  },
  black: {
    x: 13.2,
    z: -1.8,
    w: 4.8,
    d: 4.8,
    archHex: 0x475569,
    bg: '#1e293b',
    border: '#94a3b8',
    title: '黑區 暫置',
    sub: '不後送 MORGUE',
    fg: '#e2e8f0',
    hasCanopy: false,
    isCritical: false
  }
};

const CAMERA_PRESETS = {
  OVERVIEW: { label: '全景', pos: [0, 31, 36], target: [0, 0.5, 1.5] },
  HOTZONE: { label: '熱區', pos: [-9, 15, 7], target: [-2.5, 1.4, -10.2] },
  MEDICAL: { label: '醫療帳', pos: [2, 16, 17], target: [-2.5, 1.0, 1.0] },
  STAGING: { label: '集結道', pos: [14, 13, 25], target: [-1, 1.0, 9.8] }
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
  // 'rain_night' | 'dusk' | 'day'
  const [weatherMode, setWeatherMode] = useState(isPro ? 'rain_night' : 'day');
  const [activePreset, setActivePreset] = useState('OVERVIEW');

  useEffect(() => {
    setWeatherMode(isPro ? 'rain_night' : 'day');
  }, [isPro]);

  // 1. Initialize Three.js Diorama Engine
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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111827);
    scene.fog = new THREE.FogExp2(0x111827, 0.011);

    // Narrow 32-degree Telephoto Diorama FOV (eliminates wide-angle distortion!)
    const camera = new THREE.PerspectiveCamera(
      32,
      (container.clientWidth || 360) / (container.clientHeight || 280),
      0.5,
      200
    );
    camera.position.set(...CAMERA_PRESETS.OVERVIEW.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.OVERVIEW.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minDistance = 15;
    controls.maxDistance = 62;

    // Cinematic Cold-vs-Warm Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.9);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.75);
    dirLight.position.set(18, 32, 20);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.left = -26;
    dirLight.shadow.camera.right = 26;
    dirLight.shadow.camera.top = 24;
    dirLight.shadow.camera.bottom = -24;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    // Warm Golden Arcade Streetlamp Pools + Hot-Zone Flickering Fire Light
    const streetLampL = new THREE.PointLight(0xfbbf24, 3.2, 20);
    streetLampL.position.set(-9, 5.2, -12);
    const streetLampR = new THREE.PointLight(0xfbbf24, 3.2, 20);
    streetLampR.position.set(9, 5.2, -12);
    const medicalTentLight = new THREE.PointLight(0xfff7ed, 2.4, 16);
    medicalTentLight.position.set(-3.5, 4.2, 1.0);
    const fireLight = new THREE.PointLight(0xff5500, 4.0, 20);
    fireLight.position.set(-4.5, 2.8, -10.5);
    scene.add(streetLampL, streetLampR, medicalTentLight, fireLight);

    // Wet Satin-Gloss Asphalt Boulevard
    const roadTex = createBoulevardRoadTexture();
    const groundPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 46),
      new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: 0.3,
        metalness: 0.2
      })
    );
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    const outerSurround = new THREE.Mesh(
      new THREE.PlaneGeometry(150, 150),
      new THREE.MeshStandardMaterial({ color: 0x181e29, roughness: 0.92 })
    );
    outerSurround.rotation.x = -Math.PI / 2;
    outerSurround.position.y = -0.02;
    scene.add(outerSurround);

    // Hsinchu Arcade Shophouses, Trees & Mobile ICP Command Van
    buildHsinchuUrbanBackdrop(scene);

    // DMAT Inflatable Arch Medical Tents & Zones
    Object.values(ZONE_STATIONS).forEach((cfg) => {
      const dTex = makeMedicalDeckTexture(cfg.bg, cfg.border, cfg.title, cfg.sub, cfg.fg);
      const tent = createDMATMedicalTent({
        x: cfg.x,
        z: cfg.z,
        w: cfg.w,
        d: cfg.d,
        archColorHex: cfg.archHex,
        deckTex: dTex,
        hasCanopy: cfg.hasCanopy,
        isCritical: cfg.isCritical
      });
      scene.add(tent);
    });

    // Standing Bunker-Gear Firefighters with Yellow Spineboards at Hot-Zone Perimeter
    [
      [-11.8, -4.8, 0.3],
      [-10.4, -5.2, 0.2]
    ].forEach(([fx, fz, fy]) => {
      const ff = createArticulatedHuman({ role: 'firefighter' });
      ff.position.set(fx, 0.08, fz);
      ff.rotation.y = fy;
      scene.add(ff);
    });

    // Scenario-specific 3D Disaster Container (rebuilt dynamically when scenario changes!)
    const disasterHolder = new THREE.Group();
    scene.add(disasterHolder);

    // Volumetric Rising Smoke Puffs
    const smokePuffs = [];
    const smokeGeo = new THREE.DodecahedronGeometry(0.95, 1);
    for (let i = 0; i < 12; i++) {
      const smMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.44,
        roughness: 1
      });
      const puff = new THREE.Mesh(smokeGeo, smMat);
      puff.position.set(-4 + (Math.random() - 0.5) * 4.5, 1 + i * 0.9, -10.5 + (Math.random() - 0.5) * 2.5);
      scene.add(puff);
      smokePuffs.push({ mesh: puff, phase: i * 0.65 });
    }

    // 3D Diagonal Rainfall System (`THREE.LineSegments`)
    const rainCount = 320;
    const rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 46;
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
      new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.32 })
    );
    scene.add(rainLines);

    // Dynamic Entity Pools
    const patientNodes = new Map();
    const vehicleNodes = new Map();
    const emtPool = [];
    for (let e = 0; e < 14; e++) {
      const emtMesh = createArticulatedHuman({ role: 'emt_kneel' });
      emtMesh.visible = false;
      scene.add(emtMesh);
      emtPool.push(emtMesh);
    }

    // Soft Glowing Ground Selection Halo Texture
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 128;
    haloCanvas.height = 128;
    const hctx = haloCanvas.getContext('2d');
    const grad = hctx.createRadialGradient(64, 64, 18, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(34,211,238,0.0)');
    hctx.fillStyle = grad;
    hctx.fillRect(0, 0, 128, 128);
    const haloTex = new THREE.CanvasTexture(haloCanvas);
    const haloGeo = new THREE.PlaneGeometry(2.3, 2.3);
    haloGeo.rotateX(-Math.PI / 2);

    // Smooth camera preset flight target
    const cameraGlide = { active: false, pos: new THREE.Vector3(), target: new THREE.Vector3() };

    // Raycaster for crisp tap selection
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (ev) => {
      pointerDownPos.x = ev.clientX;
      pointerDownPos.y = ev.clientY;
      cameraGlide.active = false; // User manual drag cancels preset glide immediately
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
      const h = container.clientHeight || 260;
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

      // Flickering fire & rising volumetric smoke
      fireLight.intensity = 3.2 + Math.sin(t * 12) * 0.9 + Math.cos(t * 19) * 0.4;
      smokePuffs.forEach((p) => {
        const cycle = (t * 1.05 + p.phase) % 8.0;
        p.mesh.position.y = 1.2 + cycle * 1.1;
        const s = 0.65 + cycle * 0.26;
        p.mesh.scale.set(s, s, s);
        p.mesh.material.opacity = Math.max(0, 0.46 - cycle * 0.056);
      });

      // Falling diagonal rain streaks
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

      // Smoothly move patients & pulse selection ground halo
      patientNodes.forEach((node) => {
        if (!node.group.visible) return;
        node.group.position.lerp(node.targetPos, 0.12);
        if (node.haloMesh.visible) {
          const pulse = 1 + Math.sin(t * 5) * 0.08;
          node.haloMesh.scale.set(pulse, 1, pulse);
        }
      });

      // Active kneeling EMT treatment bobbing
      emtPool.forEach((emt, idx) => {
        if (!emt.visible) return;
        emt.position.y = 0.16 + Math.abs(Math.sin(t * 4.5 + idx)) * 0.07;
      });

      // Smoothly drive ambulances + swing rear double doors open when parked!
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
      haloTex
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

  // 2. Sync Weather & Atmosphere ('rain_night' | 'dusk' | 'day')
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    if (weatherMode === 'rain_night') {
      eng.scene.background.setHex(0x0f1724);
      eng.scene.fog.color.setHex(0x0f1724);
      eng.hemiLight.intensity = 0.72;
      eng.dirLight.intensity = 1.25;
      eng.rainLines.visible = true;
      eng.groundPlane.material.roughness = 0.24; // Wet shiny rainy street!
    } else if (weatherMode === 'dusk') {
      eng.scene.background.setHex(0x1e293b);
      eng.scene.fog.color.setHex(0x1e293b);
      eng.hemiLight.intensity = 1.15;
      eng.dirLight.intensity = 1.75;
      eng.rainLines.visible = false;
      eng.groundPlane.material.roughness = 0.45;
    } else {
      eng.scene.background.setHex(0xcbd5e1);
      eng.scene.fog.color.setHex(0xcbd5e1);
      eng.hemiLight.intensity = 1.55;
      eng.dirLight.intensity = 2.15;
      eng.rainLines.visible = false;
      eng.groundPlane.material.roughness = 0.65;
    }
  }, [weatherMode]);

  // 3. Sync Scenario-Specific 3D Disaster, Articulated Patients, EMTs & Open-Door 119 Ambulances
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !gameStateData) return;

    const { patients = [], vehicles = [], manpower = {}, currentScenario = {} } = gameStateData;
    const { patientNodes, vehicleNodes, emtPool, scene, disasterHolder, haloGeo, haloTex } = eng;

    // Rebuild 3D Disaster Setpiece whenever scenario changes!
    const scenId = currentScenario.id || 'scenario_collapse';
    if (eng.loadedScenarioId !== scenId) {
      eng.loadedScenarioId = scenId;
      disasterHolder.clear();
      disasterHolder.add(buildScenarioDisasterGroup(scenId));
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

          const shirtPalette = [0x0d9488, 0x6366f1, 0x64748b, 0x9333ea, 0x0284c7, 0xbe185d];
          const group = createArticulatedHuman({
            role: desiredPose,
            shirtHex: shirtPalette[p.id % shirtPalette.length],
            seed: p.id
          });
          group.userData = { patientId: p.id };

          // Soft glowing white/cyan ground selection halo
          const haloMesh = new THREE.Mesh(
            haloGeo,
            new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false })
          );
          haloMesh.position.y = 0.08;
          haloMesh.visible = false;
          group.add(haloMesh);

          // Contoured 3D draped white cloth sheet for Black zone
          const sheetGroup = new THREE.Group();
          const mainSheet = new THREE.Mesh(
            new THREE.BoxGeometry(0.76, 0.24, 1.62),
            new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88 })
          );
          const headBump = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 12, 10),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })
          );
          headBump.position.set(0, 0.12, -0.52);
          sheetGroup.add(mainSheet, headBump);
          sheetGroup.position.y = 0.18;
          sheetGroup.visible = false;
          group.add(sheetGroup);

          // Clean Circular Radial Marker Sprite
          const badgeCanvas = document.createElement('canvas');
          badgeCanvas.width = 160;
          badgeCanvas.height = 160;
          const badgeTex = new THREE.CanvasTexture(badgeCanvas);
          const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, depthTest: false }));
          sprite.scale.set(1.85, 1.85, 1);
          sprite.position.set(0, desiredPose === 'sitting' ? 2.1 : 1.95, 0);
          group.add(sprite);

          const prevPos = node ? node.group.position.clone() : new THREE.Vector3(-6 + (p.id % 5) * 2.8, 0.15, -6.2);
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

        drawCircularPatientMarker(node.badgeCanvas, p, isSel);
        node.badgeTex.needsUpdate = true;

        if (zoneKey === 'unknown') {
          const col = slotIdx % 5;
          const row = Math.floor(slotIdx / 5);
          node.targetPos.set(-8.5 + col * 3.8, 0.12, -5.6 - row * 1.7);
        } else {
          const st = ZONE_STATIONS[zoneKey];
          const cols = zoneKey === 'green' ? 3 : 2;
          const col = slotIdx % cols;
          const row = Math.floor(slotIdx / cols);
          const spacingX = zoneKey === 'green' ? 1.75 : 2.5;
          const tx = st.x - ((cols - 1) * spacingX) / 2 + col * spacingX;
          const tz = st.z - 1.2 + row * 1.75;
          node.targetPos.set(tx, 0.18, tz);

          if (p.hasMatCare && zoneKey !== 'black' && zoneKey !== 'green') {
            caredLocations.push({ x: tx + 0.72, z: tz + 0.25 });
          }
        }
      });
    });

    patientNodes.forEach((node, pid) => {
      if (!activeIds.has(pid)) node.group.visible = false;
    });

    // Position Kneeling Hsinchu EMTs beside patients in DMAT medical tents
    const emtLimit = Math.min(emtPool.length, manpower.onSceneEmts || 2);
    emtPool.forEach((emtMesh, idx) => {
      if (idx < emtLimit && idx < caredLocations.length) {
        emtMesh.visible = true;
        emtMesh.position.set(caredLocations[idx].x, 0.16, caredLocations[idx].z);
        emtMesh.rotation.y = -0.85;
      } else if (idx < Math.min(2, emtLimit)) {
        emtMesh.visible = true;
        emtMesh.position.set(-13.8 + idx * 1.4, 0.16, 0.5);
        emtMesh.rotation.y = 0.5;
      } else {
        emtMesh.visible = false;
      }
    });

    // Sync Detailed Open-Door Taiwan 119 Ambulances along Foreground Keep-Clear Staging Lane
    vehicles.forEach((v, idx) => {
      let vNode = vehicleNodes.get(v.id);
      const bayX = -11.5 + (idx % 6) * 4.4;
      const bayZ = 9.6;

      if (!vNode) {
        const group = createDetailedTaiwanAmbulance(v);
        group.position.set(v.arriving ? 29 : bayX, 0.05, v.arriving ? 12.2 : bayZ);
        group.rotation.y = v.arriving ? -Math.PI / 2 : -0.22;
        scene.add(group);
        vNode = { group, targetX: bayX, targetZ: bayZ, targetRotY: -0.22, isMoving: false };
        vehicleNodes.set(v.id, vNode);
      }

      if (v.departed) {
        vNode.targetX = -34;
        vNode.targetZ = 12.8;
        vNode.targetRotY = -Math.PI / 2;
        vNode.isMoving = true;
      } else if (v.arriving) {
        if (vNode.group.position.x < -20) {
          vNode.group.position.set(30, 0.05, 12.2);
        }
        vNode.targetX = bayX;
        vNode.targetZ = bayZ;
        vNode.targetRotY = -0.22;
        vNode.isMoving = true;
      } else {
        vNode.targetX = bayX;
        vNode.targetZ = bayZ;
        vNode.targetRotY = -0.22;
        vNode.isMoving = false;
      }
    });
  }, [gameStateData, selectedPatientId]);

  const flyToPreset = (key) => {
    const eng = engineRef.current;
    const preset = CAMERA_PRESETS[key];
    if (!eng || !preset) return;
    setActivePreset(key);
    eng.cameraGlide.pos.set(...preset.pos);
    eng.cameraGlide.target.set(...preset.target);
    eng.cameraGlide.active = true;
  };

  const cycleWeather = () => {
    setWeatherMode((prev) => (prev === 'rain_night' ? 'dusk' : prev === 'dusk' ? 'day' : 'rain_night'));
  };

  const megaphoneCd = gameStateData?.skillsCooldown?.action_megaphone || 0;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: compactMobile ? '235px' : '290px',
        overflow: 'hidden',
        backgroundColor: '#0f1724'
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
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-main)',
            gap: '0.5rem'
          }}
        >
          <Compass size={32} color="var(--accent)" />
          <div style={{ fontWeight: 900, fontSize: '0.95rem' }}>此瀏覽器分頁尚未開啟 WebGL 硬體 3D 加速</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', maxWidth: '420px', lineHeight: 1.5 }}>
            請於手機 Safari／Chrome 開啟，或在電腦 Chrome 設定開啟「使用圖形加速功能」即可體驗 360° 真 3D 新竹災難現場。
          </div>
        </div>
      )}

      {/* Top-Left 4-Zone Cinematic Camera Preset Switcher */}
      <div
        style={{
          position: 'absolute',
          top: '8px',
          left: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          zIndex: 25,
          backgroundColor: 'rgba(15, 23, 42, 0.78)',
          backdropFilter: 'blur(6px)',
          padding: '3px',
          borderRadius: '999px',
          border: '1px solid rgba(148, 163, 184, 0.28)'
        }}
      >
        {Object.entries(CAMERA_PRESETS).map(([k, p]) => {
          const active = activePreset === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => flyToPreset(k)}
              style={{
                border: 'none',
                padding: '3px 8px',
                borderRadius: '999px',
                fontSize: '0.68rem',
                fontWeight: 800,
                cursor: 'pointer',
                backgroundColor: active ? '#22d3ee' : 'transparent',
                color: active ? '#042f2e' : '#e2e8f0'
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Top-Right Weather / Time-of-Day Cycle + Reset View */}
      <div
        style={{
          position: 'absolute',
          top: '8px',
          right: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          zIndex: 25
        }}
      >
        <button
          type="button"
          onClick={() => flyToPreset('OVERVIEW')}
          className="ah-btn"
          title="重置標準沙盤視角"
          style={{
            padding: '5px 8px',
            borderRadius: '999px',
            backgroundColor: 'rgba(15, 23, 42, 0.82)',
            color: '#f8fafc',
            border: '1px solid rgba(148, 163, 184, 0.35)',
            fontSize: '0.7rem'
          }}
        >
          <RotateCcw size={13} />
        </button>

        <button
          type="button"
          onClick={cycleWeather}
          className="ah-btn"
          title="切換雨夜／黃昏／晴天氛圍"
          style={{
            padding: '4px 9px',
            borderRadius: '999px',
            backgroundColor: 'rgba(15, 23, 42, 0.82)',
            color: '#f8fafc',
            border: '1px solid rgba(148, 163, 184, 0.35)',
            fontSize: '0.7rem'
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
              <Sun size={13} color="#facc15" /> 晴天
            </>
          )}
        </button>
      </div>

      {/* Floating Megaphone Button */}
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

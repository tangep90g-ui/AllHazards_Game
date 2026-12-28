import React, { useState, useEffect, useMemo } from 'react';
import { gameState } from '../../core/StateManager';
import { LeaderboardService } from '../../services/leaderboardService';
import { supabase } from '../../services/supabaseClient';
import { useSkin } from '../theme/SkinContext';
import { explainStartPath, ROLES_ORDER } from '../theme/skinCopy';
import { getCareerRank } from './DispatchMapUI';
import AudioControlPill from '../components/AudioControlPill';
import MistakeDrillCard from '../components/MistakeDrillCard';
import {
  Award,
  Play,
  AlertCircle,
  CheckCircle2,
  Trophy,
  Star,
  ScanEye,
  HeartPulse,
  Ambulance,
  Radio,
  TrendingUp,
  Download,
  Share2,
  Link2
} from 'lucide-react';
import { HistoryService, ROLE_RUBRIC_AXES } from '../../services/historyService';

const ROLE_ICON = {
  TRIAGE: ScanEye,
  TREATMENT: HeartPulse,
  TRANSPORT: Ambulance,
  COMMANDER: Radio
};

const COLOR_BADGE = {
  red: { pro: '紅傷 RED', pub: '紅・馬上救', bg: 'var(--color-red)', fg: '#fff', hex: '#ef4444' },
  yellow: { pro: '黃傷 YEL', pub: '黃・可稍等', bg: 'var(--color-yellow)', fg: '#111', hex: '#facc15' },
  green: { pro: '綠傷 GRN', pub: '綠・輕傷', bg: 'var(--color-green)', fg: '#fff', hex: '#22c55e' },
  black: { pro: '黑傷 BLK', pub: '黑・無跡象', bg: 'var(--color-black)', fg: '#fff', hex: '#64748b' }
};

function formatSecClock(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  return `${Math.floor(s / 60)
    .toString()
    .padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
}

function parseClockToSec(clockStr, fallbackSec = 0) {
  if (typeof clockStr !== 'string' || !clockStr.includes(':')) return fallbackSec;
  const [m, s] = clockStr.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(m) || Number.isNaN(s)) return fallbackSec;
  return m * 60 + s;
}

function pickPrimaryDispatchColor(colors = []) {
  if (colors.includes('red')) return '#ef4444';
  if (colors.includes('yellow')) return '#facc15';
  if (colors.includes('green')) return '#22c55e';
  return '#94a3b8';
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Renders an original 1200x900 AllHazards 4-in-1 Tactical Command & 5-Axis Share Card onto an HTML5 Canvas
 */
function renderTacticalShareCardCanvas({
  state,
  evalData,
  roleName,
  callsign,
  accuracy,
  evacuatedCount,
  firstRedStr,
  timelineSeries,
  dispatchPoints,
  totalDuration
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const fontSans = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';
  const fontMono = '"JetBrains Mono", "SF Mono", Menlo, monospace';

  // Background gradient + subtle tactical grid
  const bgGrad = ctx.createLinearGradient(0, 0, 1200, 900);
  bgGrad.addColorStop(0, '#06101e');
  bgGrad.addColorStop(0.55, '#0b192c');
  bgGrad.addColorStop(1, '#071220');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1200, 900);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= 1200; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, 900);
    ctx.stroke();
  }
  for (let gy = 0; gy <= 900; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(1200, gy);
    ctx.stroke();
  }

  // Top glow accent bar
  const topBar = ctx.createLinearGradient(0, 0, 1200, 0);
  topBar.addColorStop(0, '#ef4444');
  topBar.addColorStop(0.33, '#facc15');
  topBar.addColorStop(0.66, '#22c55e');
  topBar.addColorStop(1, '#38bdf8');
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 0, 1200, 7);

  // Header Section
  const scenarioTitle = state.currentScenario?.title || '大新竹重大傷亡全災害演練';
  ctx.fillStyle = '#38bdf8';
  ctx.font = `800 16px ${fontMono}`;
  ctx.fillText('ALL-HAZARDS 3D MCI COMMAND  |  指揮・檢傷・處置・後送 四位一體戰術復盤卡', 44, 46);

  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 34px ${fontSans}`;
  ctx.fillText(scenarioTitle, 44, 90);

  // Role & Callsign Pills
  roundRectPath(ctx, 44, 108, 200, 34, 17);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `800 15px ${fontSans}`;
  ctx.fillText(`執勤角色：${roleName}`, 60, 130);

  roundRectPath(ctx, 256, 108, 220, 34, 17);
  ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.45)';
  ctx.stroke();
  ctx.fillStyle = '#86efac';
  ctx.fillText(`學員代號：${callsign}`, 272, 130);

  roundRectPath(ctx, 488, 108, 250, 34, 17);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `700 14px ${fontMono}`;
  ctx.fillText(`SEED: ${(state.seedString || 'HSINCHU').slice(0, 16)}`, 504, 130);

  // Grade & Mastery Seal (Top Right)
  const gradeColors = {
    S: { fg: '#fde047', glow: 'rgba(250, 204, 21, 0.25)', border: '#facc15' },
    A: { fg: '#4ade80', glow: 'rgba(34, 197, 94, 0.22)', border: '#22c55e' },
    B: { fg: '#38bdf8', glow: 'rgba(56, 189, 248, 0.22)', border: '#38bdf8' },
    C: { fg: '#f87171', glow: 'rgba(239, 68, 68, 0.22)', border: '#ef4444' }
  };
  const gTheme = gradeColors[evalData.grade] || gradeColors.B;

  roundRectPath(ctx, 830, 30, 326, 116, 18);
  ctx.fillStyle = gTheme.glow;
  ctx.fill();
  ctx.strokeStyle = gTheme.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = gTheme.fg;
  ctx.font = `900 68px ${fontMono}`;
  ctx.fillText(evalData.grade, 854, 112);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `800 14px ${fontSans}`;
  ctx.fillText('綜合應變指數 MASTERY', 926, 62);

  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 34px ${fontMono}`;
  ctx.fillText(`${evalData.mastery} / 100`, 926, 98);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `700 14px ${fontMono}`;
  ctx.fillText(`SCORE ${(state.score || 0).toLocaleString()} PTS`, 926, 124);

  // Left Panel: 5-Axis AllHazards Competency Pentagon Radar
  roundRectPath(ctx, 44, 166, 480, 520, 18);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = `900 20px ${fontSans}`;
  ctx.fillText('🛡️ 全災害五維指揮戰力雷達', 68, 204);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 13px ${fontSans}`;
  ctx.fillText('涵蓋 START/10s TST 檢傷、LSI 救命處置、車走人走耦合與分流後送', 68, 228);

  const dims = evalData.dimensions || {
    triage: 75,
    treatment: 75,
    evacuation: 75,
    resource: 75,
    survival: 75
  };
  const roleAxisDefs = ROLE_RUBRIC_AXES[state.playerRole || 'TRIAGE'] || ROLE_RUBRIC_AXES.TRIAGE;
  const axes =
    Array.isArray(evalData.roleAxes) && evalData.roleAxes.length === 5
      ? evalData.roleAxes
      : roleAxisDefs.map((ax) => ({ ...ax, val: dims[ax.key] ?? 75 }));

  const cx = 284;
  const cy = 435;
  const maxR = 142;

  // Radar concentric pentagons
  [0.25, 0.5, 0.75, 1.0].forEach((lvl) => {
    ctx.beginPath();
    axes.forEach((_, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const px = cx + Math.cos(ang) * maxR * lvl;
      const py = cy + Math.sin(ang) * maxR * lvl;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = lvl === 1 ? 'rgba(148, 163, 184, 0.36)' : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Axis spokes
  axes.forEach((_, i) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.stroke();
  });

  // Filled player radar polygon
  ctx.beginPath();
  axes.forEach((ax, i) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const r = maxR * (Math.max(8, ax.val) / 100);
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.26)';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Radar vertices + labels
  axes.forEach((ax, i) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const r = maxR * (Math.max(8, ax.val) / 100);
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;

    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    const lx = cx + Math.cos(ang) * (maxR + 42);
    const ly = cy + Math.sin(ang) * (maxR + 36);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `800 15px ${fontSans}`;
    ctx.fillText(ax.label, lx, ly - 4);
    ctx.fillStyle = ax.val >= 80 ? '#4ade80' : ax.val >= 65 ? '#38bdf8' : '#f87171';
    ctx.font = `900 17px ${fontMono}`;
    ctx.fillText(`${ax.val}`, lx, ly + 17);
  });
  ctx.textAlign = 'left';

  // Right Panel: KPIs + Fleet & Multi-Color Dispatch Timeline
  roundRectPath(ctx, 546, 166, 610, 520, 18);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = `900 20px ${fontSans}`;
  ctx.fillText('🚑 大新竹救護車力耦合 ＆ 分流派遣時間軸', 570, 204);

  // 4 KPI Mini Cards
  const kpis = [
    { label: '成功後送', val: `${evacuatedCount} 人`, color: '#4ade80' },
    { label: '檢傷正確率', val: `${accuracy}%`, color: accuracy >= 80 ? '#4ade80' : '#f87171' },
    { label: '首名紅傷送出', val: firstRedStr, color: '#38bdf8' },
    {
      label: '可避免死亡',
      val: `${state.metrics?.avoidableDeaths || 0} 人`,
      color: (state.metrics?.avoidableDeaths || 0) === 0 ? '#4ade80' : '#ef4444'
    }
  ];
  kpis.forEach((k, idx) => {
    const kx = 570 + idx * 143;
    const ky = 222;
    roundRectPath(ctx, kx, ky, 133, 74, 12);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 13px ${fontSans}`;
    ctx.fillText(k.label, kx + 14, ky + 25);

    ctx.fillStyle = k.color;
    ctx.font = `900 24px ${fontMono}`;
    ctx.fillText(k.val, kx + 14, ky + 57);
  });

  // Fleet Step-Area Chart Box
  const chartX = 594;
  const chartY = 334;
  const chartW = 534;
  const chartH = 210;
  const maxDur = Math.max(60, totalDuration || 180);
  const maxCars = Math.max(4, ...timelineSeries.map((pt) => pt.parkedCars), 5);

  roundRectPath(ctx, chartX - 24, chartY - 18, chartW + 38, chartH + 114, 14);
  ctx.fillStyle = 'rgba(7, 15, 29, 0.85)';
  ctx.fill();

  // Danger / Shortage vertical bands
  for (let i = 0; i < timelineSeries.length - 1; i++) {
    const cur = timelineSeries[i];
    const nxt = timelineSeries[i + 1];
    if (!cur.noCarDanger && !cur.shortage) continue;
    const x1 = chartX + (cur.sec / maxDur) * chartW;
    const x2 = chartX + (nxt.sec / maxDur) * chartW;
    ctx.fillStyle = cur.noCarDanger ? 'rgba(239, 68, 68, 0.24)' : 'rgba(250, 204, 21, 0.12)';
    ctx.fillRect(x1, chartY, Math.max(2, x2 - x1), chartH);
  }

  // Horizontal grid lines for car counts
  for (let c = 0; c <= maxCars; c++) {
    const gy = chartY + chartH - (c / maxCars) * chartH;
    ctx.beginPath();
    ctx.moveTo(chartX, gy);
    ctx.lineTo(chartX + chartW, gy);
    ctx.strokeStyle = c === 0 ? 'rgba(239, 68, 68, 0.45)' : 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (c % 2 === 0 || c === maxCars) {
      ctx.fillStyle = '#64748b';
      ctx.font = `700 12px ${fontMono}`;
      ctx.fillText(`${c}車`, chartX - 22, gy + 4);
    }
  }

  // Step-area path of parked ambulances
  if (timelineSeries.length > 0) {
    ctx.beginPath();
    timelineSeries.forEach((pt, idx) => {
      const px = chartX + (Math.min(maxDur, pt.sec) / maxDur) * chartW;
      const py = chartY + chartH - (pt.parkedCars / maxCars) * chartH;
      if (idx === 0) {
        ctx.moveTo(px, chartY + chartH);
        ctx.lineTo(px, py);
      } else {
        const prevPy = chartY + chartH - (timelineSeries[idx - 1].parkedCars / maxCars) * chartH;
        ctx.lineTo(px, prevPy);
        ctx.lineTo(px, py);
      }
    });
    const lastPt = timelineSeries[timelineSeries.length - 1];
    const lastX = chartX + (Math.min(maxDur, lastPt.sec) / maxDur) * chartW;
    ctx.lineTo(lastX, chartY + chartH);
    ctx.closePath();
    const areaGrad = ctx.createLinearGradient(0, chartY, 0, chartY + chartH);
    areaGrad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
    areaGrad.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Stroke step line
    ctx.beginPath();
    timelineSeries.forEach((pt, idx) => {
      const px = chartX + (Math.min(maxDur, pt.sec) / maxDur) * chartW;
      const py = chartY + chartH - (pt.parkedCars / maxCars) * chartH;
      if (idx === 0) {
        ctx.moveTo(px, py);
      } else {
        const prevPy = chartY + chartH - (timelineSeries[idx - 1].parkedCars / maxCars) * chartH;
        ctx.lineTo(px, prevPy);
        ctx.lineTo(px, py);
      }
    });
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // Dispatch dots track below step chart
  const trackY = chartY + chartH + 42;
  ctx.beginPath();
  ctx.moveTo(chartX, trackY);
  ctx.lineTo(chartX + chartW, trackY);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();

  dispatchPoints.forEach((dp, idx) => {
    const dx = chartX + (Math.min(maxDur, dp.sec) / maxDur) * chartW;
    const jitterY = idx % 2 === 0 ? trackY - 6 : trackY + 6;
    const dotColor = pickPrimaryDispatchColor(dp.colors);

    ctx.beginPath();
    ctx.arc(dx, jitterY, dp.count > 1 ? 10 : 7.5, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (dp.count > 1) {
      ctx.fillStyle = dotColor === '#facc15' ? '#0f172a' : '#ffffff';
      ctx.font = `900 11px ${fontMono}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${dp.count}`, dx, jitterY + 4);
      ctx.textAlign = 'left';
    }
  });

  // Time labels + Legend
  [0, Math.round(maxDur / 2), maxDur].forEach((tSec) => {
    const tx = chartX + (tSec / maxDur) * chartW;
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 12px ${fontMono}`;
    ctx.textAlign = tSec === 0 ? 'left' : tSec === maxDur ? 'right' : 'center';
    ctx.fillText(formatSecClock(tSec), tx, trackY + 34);
  });
  ctx.textAlign = 'left';

  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 12px ${fontSans}`;
  ctx.fillText('藍線：現場待命救護車數  |  紅底：無車缺口  |  圓點：紅/黃/綠傷發車（數字為共乘人數）', chartX - 8, chartY - 2);

  // Bottom Tactical Diagnosis Strip
  const hasMistake = Boolean(state.keyMistakeInsight);
  roundRectPath(ctx, 44, 708, 1112, 112, 16);
  ctx.fillStyle = hasMistake ? 'rgba(127, 29, 29, 0.34)' : 'rgba(20, 83, 45, 0.34)';
  ctx.fill();
  ctx.strokeStyle = hasMistake ? 'rgba(248, 113, 113, 0.55)' : 'rgba(74, 222, 128, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = hasMistake ? '#fca5a5' : '#86efac';
  ctx.font = `900 18px ${fontSans}`;
  ctx.fillText(
    hasMistake ? '⚠️ 關鍵戰術因果診斷（車走人也走 ＆ 優先序復盤）' : '✅ 戰術診斷：現場車力、救護人力與紅傷優先後送維持高水準平衡！',
    68,
    742
  );

  const diagText =
    (Array.isArray(evalData.coaching) && evalData.coaching[0]) ||
    state.keyMistakeInsight ||
    `本局完成 ${evacuatedCount} 名傷患分流後送，檢傷正確率 ${accuracy}%，LSI 救命處置 ${state.metrics?.lsiPerformed || 0} 次，跨轄區與責任醫院能量調度穩健。`;
  ctx.fillStyle = '#f1f5f9';
  ctx.font = `700 16px ${fontSans}`;
  const clippedDiag = diagText.length > 64 ? `${diagText.slice(0, 64)}...` : diagText;
  ctx.fillText(clippedDiag, 68, 776);
  if (diagText.length > 64) {
    ctx.fillText(diagText.slice(64, 128), 68, 802);
  }

  // Footer Branding
  ctx.fillStyle = '#64748b';
  ctx.font = `700 14px ${fontMono}`;
  ctx.fillText('AllHazards 大新竹 3D 大量傷病患全災害應變模擬系統 v2.1', 44, 864);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('https://all-hazards-game-project.vercel.app', 1156, 864);
  ctx.textAlign = 'left';

  return canvas;
}

export default function AfterActionReportUI({ gameStateData }) {
  const { skin, isPro, copy } = useSkin();
  const state = gameStateData || gameState.getState();
  const {
    score = 0,
    patients = [],
    metrics = {},
    careerXp = 0,
    earnedXp = 0,
    seedString = '',
    playerRole = 'TRIAGE',
    keyMistakeInsight = null,
    dispatchHistory = [],
    fleetTimeline = [],
    totalDuration = 180,
    lastSavedRecord = null
  } = state;

  const [nickname, setNickname] = useState(() => state.playerCallsign || HistoryService.getActivePlayer());
  const [leaderboard, setLeaderboard] = useState([]);
  const [userRank, setUserRank] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState(null);
  const [exportToast, setExportToast] = useState('');

  const triagedPatients = patients.filter((p) => p.status !== 'unknown');
  const correctlyTriaged = triagedPatients.filter((p) => p.status === p.trueTriageStatus).length;
  const accuracy = triagedPatients.length > 0 ? Math.round((correctlyTriaged / triagedPatients.length) * 100) : 100;
  const evacuatedCount = metrics.evacuatedCount || patients.filter((p) => p.transported).length;

  const mistakes = triagedPatients.filter((p) => p.status !== p.trueTriageStatus && !p.diedAvoidably);

  const firstRedStr =
    metrics.firstRedTransportSec !== null && metrics.firstRedTransportSec !== undefined
      ? formatSecClock(metrics.firstRedTransportSec)
      : '--:--';

  const stars = score >= 1500 && (metrics.avoidableDeaths || 0) === 0 ? 3 : score >= 700 ? 2 : 1;
  const rank = getCareerRank(careerXp, isPro);
  const currentRoleCopy = copy.roles[playerRole] || copy.roles.TRIAGE;

  const evalData = useMemo(() => {
    const fresh = HistoryService.evaluateMatchDimensions(state);
    if (lastSavedRecord && lastSavedRecord.dimensions) {
      return {
        ...fresh,
        ...lastSavedRecord,
        roleAxes: lastSavedRecord.roleAxes || fresh.roleAxes,
        coaching: lastSavedRecord.coaching || fresh.coaching
      };
    }
    return fresh;
  }, [lastSavedRecord, state]);

  // Role-Tailored 4 Hero KPIs
  const roleKpis = useMemo(() => {
    if (playerRole === 'TRIAGE') {
      const decs = metrics.triageDecisionSecs || [];
      const avgSec = decs.length > 0 ? `${Math.round(decs.reduce((s, v) => s + v, 0) / decs.length)} 秒/人` : '--';
      const lsiDone = (metrics.lsiDoneAirway || 0) + (metrics.lsiDoneBleed || 0);
      const lsiMissed = (metrics.lsiMissedAirway || 0) + (metrics.lsiMissedBleed || 0);
      return [
        { label: '檢傷正確率', val: `${accuracy}%`, color: accuracy >= 85 ? 'var(--color-green)' : 'var(--color-red)' },
        {
          label: '低估(致命) / 高估',
          val: `${evalData.undertriagedCount || 0} / ${evalData.overtriagedCount || 0}`,
          color: (evalData.undertriagedCount || 0) === 0 ? 'var(--color-green)' : 'var(--color-red)'
        },
        {
          label: 'LSI 執行 / 漏做',
          val: `${lsiDone} / ${lsiMissed}`,
          color: lsiMissed === 0 ? 'var(--color-green)' : '#f59e0b'
        },
        { label: '10s-TST 均速', val: avgSec, color: 'var(--accent)' }
      ];
    }
    if (playerRole === 'TREATMENT') {
      const stabTotal = (metrics.stabilizedRedCount || 0) + (metrics.stabilizedYellowCount || 0);
      const alsTot = (metrics.alsToRedCount || 0) + (metrics.alsToYellowCount || 0);
      const alsMatchPct = alsTot > 0 ? `${Math.round(((metrics.alsToRedCount || 0) / alsTot) * 100)}%` : '100%';
      return [
        { label: '紅 / 黃傷穩定數', val: `${metrics.stabilizedRedCount || 0} 紅 / ${metrics.stabilizedYellowCount || 0} 黃`, color: 'var(--color-green)' },
        {
          label: '潛伏紅傷攔截',
          val: `${metrics.interceptedUpgrades || 0} / ${Math.max(metrics.interceptedUpgrades || 0, metrics.underTriageSpawned || 0)}`,
          color: (metrics.interceptedUpgrades || 0) > 0 ? 'var(--color-green)' : '#f59e0b'
        },
        { label: 'ALS 紅傷匹配率', val: alsMatchPct, color: 'var(--accent)' },
        {
          label: '醫療區可避免死亡',
          val: `${metrics.avoidableDeaths || 0} 人`,
          color: (metrics.avoidableDeaths || 0) === 0 ? 'var(--color-green)' : 'var(--color-red)'
        }
      ];
    }
    if (playerRole === 'COMMANDER') {
      const cmd = state.commander || {};
      const pl = cmd.placements || {};
      const safeStations = ['icp', 'treatment', 'staging'].filter((k) => pl[k] && !pl[k].danger).length;
      const totSec = Math.max(1, (metrics.bottleneckSec || 0) + (metrics.balancedSec || 0));
      const balPct = Math.round(((metrics.balancedSec || 0) / totSec) * 100);
      const cfList = evalData.criticalFails || cmd.criticalFails || [];
      return [
        { label: '上風安全設站', val: `${safeStations} / 3 站`, color: safeStations >= 3 ? 'var(--color-green)' : '#f59e0b' },
        {
          label: 'METHANE 初報',
          val: cmd.methaneReport?.submitted ? (cmd.methaneReport.accurateHazard ? '✓ 精準' : '△ 已報') : '✗ 未報',
          color: cmd.methaneReport?.submitted ? 'var(--color-green)' : 'var(--color-red)'
        },
        { label: '三區無瓶頸比例', val: `${balPct}%`, color: balPct >= 75 ? 'var(--color-green)' : '#f59e0b' },
        {
          label: 'Critical Fail',
          val: cfList.length === 0 ? '0 項通過' : `${cfList.length} 項觸發`,
          color: cfList.length === 0 ? 'var(--color-green)' : 'var(--color-red)'
        }
      ];
    }
    return [
      { label: copy.aar.kpis.evacuated, val: `${evacuatedCount} 人`, color: 'var(--color-green)' },
      { label: copy.aar.kpis.accuracy, val: `${accuracy}%`, color: accuracy >= 80 ? 'var(--color-green)' : 'var(--color-red)' },
      { label: copy.aar.kpis.firstRed, val: firstRedStr, color: 'var(--text-main)' },
      {
        label: copy.aar.kpis.avoidableDeaths,
        val: `${metrics.avoidableDeaths || 0}`,
        color: (metrics.avoidableDeaths || 0) === 0 ? 'var(--color-green)' : 'var(--color-red)'
      }
    ];
  }, [playerRole, metrics, accuracy, evalData, evacuatedCount, firstRedStr, copy.aar.kpis]);

  // Case-by-case clinical audit items for Treatment Officer (逐案說明，局中零暗示!)
  const treatmentCaseReviews = useMemo(() => {
    if (playerRole !== 'TREATMENT') return [];
    const medicalCases = patients.filter(
      (p) =>
        p.status === 'red' ||
        p.status === 'yellow' ||
        p.trueTriageStatus === 'red' ||
        p.trueTriageStatus === 'yellow' ||
        (p.treatmentLog && p.treatmentLog.length > 0)
    );
    return medicalCases
      .map((p) => {
        const log = p.treatmentLog || [];
        const notes = [];
        let hasIssue = false;

        // 1. Under-triage / deterioration re-triage check
        const upgradeEntry = log.find((e) => e.action === 'upgrade_red');
        const wasLatentOrWorsened =
          p.aiUnderTriaged ||
          p.hasDeteriorated ||
          (upgradeEntry && upgradeEntry.wasTrulyRed);
        if (upgradeEntry) {
          if (upgradeEntry.wasTrulyRed) {
            notes.push({
              ok: true,
              text: `✓ 複核升紅精準：呼吸 ${upgradeEntry.resp}/分、CRT ${upgradeEntry.crt}s 已達危急標準，成功從黃區攔截潛伏／惡化紅傷。`
            });
          } else {
            hasIssue = true;
            notes.push({
              ok: false,
              text: `⚠️ 過度升紅：呼吸 ${upgradeEntry.resp}/分、CRT ${upgradeEntry.crt}s 且意識清醒，實為穩定黃傷，升紅會排擠真正重傷的 ALS 與救護車。`
            });
          }
        } else if (p.status === 'yellow' && (p.trueTriageStatus === 'red' || p.aiUnderTriaged || p.hasDeteriorated)) {
          hasIssue = true;
          notes.push({
            ok: false,
            text: `⚠️ 漏抓潛伏／惡化紅傷：此案呼吸 ${p.vitals.resp}/分、CRT ${p.vitals.crt}s，應改掛紅傷並優先安排 ALS 與後送。`
          });
        }

        // 2. LSI Airway, Limb Tourniquet & Torso Direct Pressure / Chest Seal check
        const airwayLog = log.find((e) => e.action === 'lsi_airway');
        const tqLog = log.find((e) => e.action === 'lsi_tourniquet');
        const prLog = log.find((e) => e.action === 'lsi_pressure');
        if (p.vitals.initialApnea || p.vitals.airwayObstruction) {
          if (p.vitals.airwayOpened) {
            notes.push({ ok: true, text: '✓ 及時暢通呼吸道（LSI），有效解除舌根阻塞並確認呼吸狀態。' });
          } else {
            hasIssue = true;
            notes.push({ ok: false, text: '⚠️ 漏做暢通呼吸道：此案無呼吸，依 START 原則須第一時間暢通呼吸道確認。' });
          }
        } else if (airwayLog && !airwayLog.needed) {
          notes.push({ ok: false, text: '💡 呼吸道本即暢通（有自發呼吸），無須額外執行暢通呼吸道。' });
        }

        if (p.vitals.hasLimbBleed) {
          if (p.vitals.tourniquetApplied) {
            notes.push({ ok: true, text: '✓ 正確使用「四肢止血帶」控制四肢動脈大出血，有效減緩休克惡化。' });
          } else {
            hasIssue = true;
            notes.push({ ok: false, text: '⚠️ 漏綁四肢止血帶：此案為四肢動脈大出血，應第一時間使用四肢止血帶止血。' });
          }
        } else if (p.vitals.hasTorsoBleed) {
          if (p.vitals.tourniquetWrongSite || tqLog?.wrongSite) {
            hasIssue = true;
            notes.push({
              ok: false,
              text: '⛔ 臨床禁忌誤用止血帶：此案為胸腹部／軀幹穿刺出血，止血帶僅適用於四肢動脈，絕不可用於胸腹部！應改採「加壓止血／胸封」並優先後送手術。'
            });
          }
          if (p.vitals.pressureDressingApplied) {
            notes.push({ ok: true, text: '✓ 正確採「加壓止血／胸封」處置胸腹部穿刺出血，符合臨床創傷指引。' });
          } else {
            hasIssue = true;
            notes.push({ ok: false, text: '⚠️ 漏做加壓止血／胸封：胸腹部出血無法上止血帶，應以「加壓／胸封」控制滲血並盡速後送。' });
          }
        } else {
          if (tqLog && !tqLog.needed) {
            notes.push({ ok: false, text: '💡 此案無四肢動脈大出血，無須施用四肢止血帶。' });
          }
          if (prLog && !prLog.needed) {
            notes.push({ ok: false, text: '💡 此案無胸腹部穿刺大出血，無須施用加壓／胸封處置。' });
          }
        }

        // 3. ALS vs BLS matching check
        const emtLogs = log.filter((e) => e.action === 'assign_emt');
        emtLogs.forEach((el) => {
          if (el.emtType === 'ALS' && el.trueStatus !== 'red' && el.hadRedWaiting) {
            hasIssue = true;
            notes.push({
              ok: false,
              text: `⚠️ ALS 配置失衡：${el.time} 紅區仍有重傷等待，卻將高級 ${el.emtId}（+19%/s）派給黃傷，建議優先配給紅傷、黃傷交由 BLS 照護。`
            });
          } else if (el.emtType === 'ALS' && el.trueStatus === 'red') {
            notes.push({ ok: true, text: `✓ 派員適切：指派高級 ${el.emtId} 優先搶救危急紅傷。` });
          } else if (el.emtType === 'BLS' && el.trueStatus === 'yellow') {
            notes.push({ ok: true, text: `✓ 人力分級得宜：由 ${el.emtId} 照護黃傷，保留 ALS 給紅區重傷。` });
          }
        });

        // 4. Emergency IV Kit check
        log
          .filter((e) => e.action === 'kit')
          .forEach((kl) => {
            if (kl.isSmart) {
              notes.push({ ok: true, text: `✓ 快速輸液時機精準（${kl.time} 於 HP ${kl.hpBefore}% 投予）。` });
            } else {
              hasIssue = true;
              notes.push({
                ok: false,
                text: `💡 輸液包可再優化：${kl.time} 投予時為高血量黃傷（HP ${kl.hpBefore}%），留給低血量紅傷效益更大。`
              });
            }
          });

        // 5. Survival / outcome check
        if (p.diedAvoidably) {
          hasIssue = true;
          notes.push({ ok: false, text: '⚠️ 結果：等待穩定期間血量歸零病故，須加快紅傷處置優先序。' });
        } else if (p.isStabilized || p.transported) {
          if (notes.length === 0) {
            notes.push({ ok: true, text: '✓ 順利穩定傷患並移交後送，處置節奏良好。' });
          }
        } else if (emtLogs.length === 0) {
          hasIssue = true;
          notes.push({ ok: false, text: '⚠️ 尚未指派救護員穩定此案。' });
        }

        const actionChips = [];
        emtLogs.forEach((el) => actionChips.push(`派 ${el.emtId}`));
        if (p.vitals.airwayOpened) actionChips.push('開呼吸道');
        if (p.vitals.tourniquetApplied) actionChips.push('四肢止血帶');
        else if (p.vitals.tourniquetWrongSite) actionChips.push('⛔誤用止血帶(胸腹)');
        if (p.vitals.pressureDressingApplied) actionChips.push('加壓／胸封');
        log.filter((e) => e.action === 'kit').forEach((kl) => actionChips.push(`輸液(${kl.hpBefore}%)`));
        if (upgradeEntry) actionChips.push('改掛紅傷');
        if (p.diedAvoidably) actionChips.push('病故');
        else if (p.isStabilized || p.transported) actionChips.push('已穩定');

        return { patient: p, notes, actionChips, hasIssue, wasLatentOrWorsened };
      })
      .sort((a, b) => Number(b.hasIssue) - Number(a.hasIssue));
  }, [playerRole, patients]);

  // Case-by-case LSI Clinical Debrief for Triage Officer (audits airway, limb tourniquet vs torso pressure!)
  const triageLsiReviews = useMemo(() => {
    if (playerRole !== 'TRIAGE') return [];
    return patients
      .filter((p) => {
        const log = p.treatmentLog || [];
        return (
          p.vitals.initialApnea ||
          p.vitals.airwayObstruction ||
          p.vitals.hasLimbBleed ||
          p.vitals.hasTorsoBleed ||
          p.vitals.tourniquetWrongSite ||
          log.some((e) => e.action?.startsWith('lsi_'))
        );
      })
      .map((p) => {
        const log = p.treatmentLog || [];
        const notes = [];
        let hasIssue = false;

        if (p.vitals.initialApnea || p.vitals.airwayObstruction) {
          if (p.vitals.airwayOpened) {
            notes.push({ ok: true, text: '✓ 無呼吸傷患已先執行「暢通呼吸道」確認是否恢復呼吸。' });
          } else {
            hasIssue = true;
            notes.push({ ok: false, text: '⚠️ 漏做暢通呼吸道：遇無呼吸傷患必先開呼吸道確認，不可直接貼黑牌！' });
          }
        } else if (log.some((e) => e.action === 'lsi_airway' && !e.needed)) {
          notes.push({ ok: false, text: '💡 此案已有自發呼吸，無須執行暢通呼吸道。' });
        }

        if (p.vitals.hasLimbBleed) {
          if (p.vitals.tourniquetApplied) {
            notes.push({ ok: true, text: '✓ 四肢動脈大出血已優先施用「四肢止血帶」止血。' });
          } else {
            hasIssue = true;
            notes.push({ ok: false, text: '⚠️ 漏綁四肢止血帶：大腿股動脈大出血應於檢傷當下立即綁止血帶！' });
          }
        } else if (p.vitals.hasTorsoBleed) {
          if (p.vitals.tourniquetWrongSite) {
            hasIssue = true;
            notes.push({
              ok: false,
              text: '⛔ 禁忌誤用止血帶：此案為胸腹部穿刺出血，止血帶絕不可用於胸腹部！應改採「加壓／胸封」。'
            });
          }
          if (p.vitals.pressureDressingApplied) {
            notes.push({ ok: true, text: '✓ 胸腹部穿刺出血正確執行「加壓／胸封」處置。' });
          } else {
            hasIssue = true;
            notes.push({ ok: false, text: '⚠️ 胸腹部大出血不可上止血帶，應執行「加壓／胸封」並立即判紅優先後送。' });
          }
        } else {
          if (log.some((e) => e.action === 'lsi_tourniquet' && !e.needed)) {
            hasIssue = true;
            notes.push({ ok: false, text: '💡 此案無四肢動脈大出血，無須綁止血帶。' });
          }
          if (log.some((e) => e.action === 'lsi_pressure' && !e.needed)) {
            notes.push({ ok: false, text: '💡 此案無胸腹部穿刺出血，無須施用加壓／胸封。' });
          }
        }

        return { patient: p, notes, hasIssue };
      })
      .filter((r) => r.notes.length > 0)
      .sort((a, b) => Number(b.hasIssue) - Number(a.hasIssue));
  }, [playerRole, patients]);

  // Normalize fleet timeline & dispatch markers for SVG & Canvas rendering
  const timelineSeries = useMemo(() => {
    if (Array.isArray(fleetTimeline) && fleetTimeline.length >= 2) {
      return fleetTimeline;
    }
    // Reconstruct fallback step timeline from dispatchHistory if needed
    const pts = [{ sec: 0, parkedCars: 3, noCarDanger: false, shortage: false }];
    dispatchHistory.forEach((d, idx) => {
      const sec = d.elapsedSec ?? parseClockToSec(d.time, (idx + 1) * 18);
      pts.push({
        sec,
        parkedCars: d.carsLeft ?? 1,
        noCarDanger: (d.carsLeft ?? 1) === 0,
        shortage: (d.emtsLeft ?? 2) < 3
      });
    });
    pts.push({
      sec: Math.max(60, totalDuration),
      parkedCars: state.manpower?.parkedCars ?? 2,
      noCarDanger: false,
      shortage: false
    });
    return pts;
  }, [fleetTimeline, dispatchHistory, totalDuration, state.manpower]);

  const dispatchPoints = useMemo(
    () =>
      dispatchHistory.map((d, idx) => ({
        ...d,
        sec: d.elapsedSec ?? parseClockToSec(d.time, (idx + 1) * 16)
      })),
    [dispatchHistory]
  );

  useEffect(() => {
    fetchLeaderboard();
    let channel = null;
    try {
      if (supabase) {
        channel = LeaderboardService.subscribeToChanges(() => fetchLeaderboard());
      }
    } catch {
      // ignore
    }
    return () => {
      try {
        if (supabase && channel) supabase.removeChannel(channel);
      } catch {
        // ignore
      }
    };
  }, []);

  const fetchLeaderboard = async () => {
    try {
      const data = await LeaderboardService.getTopScores();
      setLeaderboard(data.leaderboard || []);
    } catch {
      // ignore offline
    }
  };

  const handleExportShareCard = async (tryNativeShare = false) => {
    const callsign = (nickname || state.playerCallsign || '救護學員A').trim();
    const canvas = renderTacticalShareCardCanvas({
      state,
      evalData,
      roleName: currentRoleCopy.name,
      callsign,
      accuracy,
      evacuatedCount,
      firstRedStr,
      timelineSeries,
      dispatchPoints,
      totalDuration
    });
    if (!canvas) return;

    const fileName = `AllHazards_五維戰報_${callsign}_${evalData.grade}級.png`;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      if (tryNativeShare && navigator.canShare) {
        try {
          const file = new File([blob], fileName, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `AllHazards 全災害五維指揮戰報 — ${evalData.grade} 級 (${evalData.mastery}/100)`,
              text: `我在《AllHazards 大新竹 3D 大量傷病患應變模擬》擔任【${currentRoleCopy.name}】獲得 ${evalData.grade} 級（${evalData.mastery}/100）！`,
              files: [file]
            });
            setExportToast('✓ 已開啟系統分享選單！');
            return;
          }
        } catch {
          // Fall back to direct PNG download if user cancels or share unavailable
        }
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setExportToast(`✓ 已匯出高清戰報圖卡：${fileName}`);
    }, 'image/png');
  };

  const handleSubmitScore = async (e) => {
    e.preventDefault();
    if (!nickname.trim()) return;
    gameState.setPlayerCallsign(nickname.trim());
    setIsSubmitting(true);
    setError(null);
    try {
      const result = await LeaderboardService.submitScore(nickname.trim(), score);
      if (result.success) {
        setUserRank(result.rank);
        setSubmitted(true);
        fetchLeaderboard();
      }
    } catch {
      setError('本機成績與職涯經驗值已自動儲存（雲端排行榜尚未連線）。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReplayAsRole = (nextRole) => {
    gameState.resetGame({
      difficulty: state.difficulty,
      seedMode: state.seedMode,
      customSeed: state.seedString,
      forcedScenarioId: state.currentScenario?.id,
      playerRole: nextRole
    });
    gameState.initResponsePhase();
  };

  const handleCopyClassroomLink = () => {
    const scenId = state.currentScenario?.id || 'scenario_collapse';
    const url = `${window.location.origin}${window.location.pathname}?seed=${encodeURIComponent(seedString || 'DAILY')}&scen=${encodeURIComponent(scenId)}&role=${encodeURIComponent(playerRole)}&diff=${encodeURIComponent(state.difficulty || 'combat')}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(
        () => setExportToast('✓ 已複製「課堂同題挑戰連結」！貼給全班即可跑完全相同的災情與傷患！'),
        () => setExportToast(`課堂同題連結：${url}`)
      );
    } else {
      setExportToast(`課堂同題連結：${url}`);
    }
  };

  // Build SVG Step-Area coordinates for inline Fleet & Dispatch Timeline
  const svgChart = useMemo(() => {
    const W = 560;
    const H = 112;
    const padL = 30;
    const padR = 14;
    const padT = 12;
    const plotW = W - padL - padR;
    const plotH = H - padT - 18;
    const maxDur = Math.max(60, totalDuration || 180);
    const maxCars = Math.max(4, ...timelineSeries.map((pt) => pt.parkedCars), 5);

    const xOf = (sec) => padL + (Math.min(maxDur, Math.max(0, sec)) / maxDur) * plotW;
    const yOf = (cars) => padT + plotH - (Math.min(maxCars, Math.max(0, cars)) / maxCars) * plotH;

    let lineD = '';
    let areaD = '';
    timelineSeries.forEach((pt, idx) => {
      const px = xOf(pt.sec);
      const py = yOf(pt.parkedCars);
      if (idx === 0) {
        lineD += `M ${px.toFixed(1)} ${py.toFixed(1)}`;
        areaD += `M ${px.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${px.toFixed(1)} ${py.toFixed(1)}`;
      } else {
        const prevPy = yOf(timelineSeries[idx - 1].parkedCars);
        lineD += ` L ${px.toFixed(1)} ${prevPy.toFixed(1)} L ${px.toFixed(1)} ${py.toFixed(1)}`;
        areaD += ` L ${px.toFixed(1)} ${prevPy.toFixed(1)} L ${px.toFixed(1)} ${py.toFixed(1)}`;
      }
    });
    if (timelineSeries.length > 0) {
      const lastX = xOf(timelineSeries[timelineSeries.length - 1].sec);
      areaD += ` L ${lastX.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
    }

    const bands = [];
    for (let i = 0; i < timelineSeries.length - 1; i++) {
      const cur = timelineSeries[i];
      const nxt = timelineSeries[i + 1];
      if (!cur.noCarDanger && !cur.shortage) continue;
      const bx = xOf(cur.sec);
      const bw = Math.max(2, xOf(nxt.sec) - bx);
      bands.push({
        x: bx,
        w: bw,
        danger: cur.noCarDanger
      });
    }

    return { W, H, padL, padT, plotW, plotH, maxDur, maxCars, xOf, yOf, lineD, areaD, bands };
  }, [timelineSeries, totalDuration]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        padding: '0.9rem 1rem calc(1.5rem + env(safe-area-inset-bottom, 0px))',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      <div style={{ width: '100%', maxWidth: '680px', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {/* Header */}
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div>
            <h1 style={{ fontSize: '1.12rem', fontWeight: 900, color: 'var(--accent)' }}>
              {state.gameMode === 'CHAIN' ? '🔥 四職接力戰役復盤報告' : `${copy.aar.title} — ${currentRoleCopy.name}`}
            </h1>
            <div className="ah-num" style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
              SEED: {seedString}
              {state.surgeWave > 0 ? ` ・ ⚡ 無盡湧入第 ${state.surgeWave} 波` : ''}
            </div>
          </div>
          <AudioControlPill compact />
        </header>

        {/* Hero Score + KPIs */}
        <div className="ah-card" style={{ padding: '1.1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.35rem' }}>
            {[1, 2, 3].map((idx) => (
              <Star
                key={idx}
                size={26}
                fill={idx <= stars ? '#facc15' : 'transparent'}
                color={idx <= stars ? '#facc15' : 'var(--text-dim)'}
              />
            ))}
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-dim)' }}>{copy.aar.kpis.score}</div>
            <div className="ah-num" style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--accent)', lineHeight: 1.15 }}>
              {score.toLocaleString()}
            </div>
            <div style={{ marginTop: '4px', fontSize: '0.8rem', fontWeight: 900, color: 'var(--color-green)' }}>
              本局綜合應變指數：{evalData.mastery} / 100（{evalData.grade} 級）
              {lastSavedRecord ? ` — 已存入【${lastSavedRecord.player}】演練履歷` : ''}
            </div>
          </div>

          {/* 1-Click Shareable AllHazards 5-Axis Tactical Card Export + Classroom Link */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '0.4rem' }}>
            <button
              type="button"
              onClick={() => handleExportShareCard(false)}
              className="ah-btn"
              style={{
                minHeight: '46px',
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
                fontSize: '0.8rem',
                fontWeight: 900
              }}
            >
              <Download size={15} />
              <span>📸 匯出戰報 PNG</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportShareCard(true)}
              className="ah-btn"
              title="手機一鍵分享戰報圖卡"
              style={{
                minHeight: '46px',
                padding: '0 0.72rem',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-main)',
                border: '1.5px solid var(--border-main)',
                fontSize: '0.78rem',
                fontWeight: 800
              }}
            >
              <Share2 size={15} />
              <span>分享</span>
            </button>
            <button
              type="button"
              onClick={handleCopyClassroomLink}
              className="ah-btn"
              title="複製課堂同題網址，讓全班演練完全相同的災情、風向與傷患"
              style={{
                minHeight: '46px',
                padding: '0 0.72rem',
                backgroundColor: 'rgba(14, 165, 233, 0.16)',
                color: '#7dd3fc',
                border: '1.5px solid rgba(56, 189, 248, 0.45)',
                fontSize: '0.78rem',
                fontWeight: 800
              }}
            >
              <Link2 size={15} />
              <span>同題連結</span>
            </button>
          </div>

          {exportToast && (
            <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-green)' }}>{exportToast}</div>
          )}

          <button
            type="button"
            onClick={() => gameState.openProgressReview('AFTER_ACTION_REPORT')}
            className="ah-btn"
            style={{
              width: '100%',
              minHeight: '42px',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1.5px solid var(--border-main)',
              fontSize: '0.82rem'
            }}
          >
            <TrendingUp size={16} />
            <span>📊 查看個人與全體「成長曲線 ＆ 五維能力檢討分頁」→</span>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem', textAlign: 'center' }}>
            {roleKpis.map((kpi) => (
              <div key={kpi.label} style={{ padding: '0.55rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', fontWeight: 700 }}>{kpi.label}</div>
                <div className="ah-num" style={{ fontSize: '1.1rem', fontWeight: 900, color: kpi.color }}>
                  {kpi.val}
                </div>
              </div>
            ))}
          </div>

          {/* Career Progression Bar */}
          <div
            style={{
              padding: '0.65rem 0.8rem',
              borderRadius: 'var(--radius-btn)',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              textAlign: 'left'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', fontWeight: 800 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Award size={16} color="var(--accent)" />
                {rank.title}
              </span>
              <span className="ah-num" style={{ color: 'var(--color-green)' }}>
                +{earnedXp} XP（總計 {rank.xp} XP）
              </span>
            </div>
            <div style={{ height: '7px', backgroundColor: 'var(--bg-card)', borderRadius: '999px', overflow: 'hidden', marginTop: '6px' }}>
              <div style={{ width: `${rank.progress}%`, height: '100%', backgroundColor: 'var(--accent)', transition: 'width 0.4s ease' }} />
            </div>
          </div>
        </div>

        {/* Role-Specific 5-Axis Clinical Competency Rubric & Instructor Coaching */}
        <section className="ah-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
            <h2 style={{ fontSize: '0.92rem', fontWeight: 900, color: 'var(--accent)' }}>
              🎯 【{currentRoleCopy.name}】專屬五維核心評分與臨床回饋
            </h2>
            <span className="ah-num" style={{ fontSize: '0.74rem', fontWeight: 900, color: 'var(--color-green)' }}>
              等第 {evalData.grade} ・ {evalData.mastery}/100
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {(evalData.roleAxes || []).map((ax) => {
              const barColor = ax.val >= 82 ? '#22c55e' : ax.val >= 65 ? '#38bdf8' : '#ef4444';
              return (
                <div key={ax.key} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '0.76rem' }}>
                    <span>
                      <strong style={{ color: 'var(--text-main)' }}>{ax.label}</strong>
                      <span style={{ color: 'var(--text-dim)', fontSize: '0.68rem', marginLeft: '6px' }}>{ax.sub}</span>
                    </span>
                    <span className="ah-num" style={{ fontWeight: 900, color: barColor }}>{ax.val} 分</span>
                  </div>
                  <div style={{ height: '7px', borderRadius: '999px', backgroundColor: 'var(--bg-surface)', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.max(4, ax.val)}%`, height: '100%', backgroundColor: barColor, borderRadius: '999px' }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Actionable Instructor Coaching Takeaways */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem', marginTop: '0.2rem' }}>
            {(evalData.coaching || []).map((tip, idx) => (
              <div
                key={idx}
                style={{
                  padding: '0.6rem 0.72rem',
                  borderRadius: 'var(--radius-btn)',
                  backgroundColor: 'var(--bg-surface)',
                  borderLeft: '3.5px solid var(--accent)',
                  fontSize: '0.78rem',
                  lineHeight: 1.5,
                  color: 'var(--text-main)',
                  fontWeight: 600
                }}
              >
                💡 {tip}
              </div>
            ))}
          </div>

          {/* Commander CSCATTT x CCIO + Critical Fail Verdict Breakdown */}
          {playerRole === 'COMMANDER' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginTop: '0.2rem' }}>
              {(evalData.criticalFails || []).length > 0 && (
                <div
                  style={{
                    padding: '0.7rem 0.78rem',
                    borderRadius: 'var(--radius-btn)',
                    backgroundColor: 'rgba(220, 38, 38, 0.16)',
                    border: '1.5px solid #ef4444',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.35rem'
                  }}
                >
                  <div style={{ fontSize: '0.82rem', fontWeight: 900, color: '#f87171' }}>
                    ⛔ Critical Fail 重大指揮失誤裁決
                    {evalData.criticalFailLocked ? '（本局最高等第鎖定 C 級）' : '（已納入檢討）'}
                  </div>
                  {(evalData.criticalFails || []).map((cf, i) => (
                    <div key={`${cf.code}-${i}`} style={{ fontSize: '0.75rem', lineHeight: 1.45, color: 'var(--text-main)' }}>
                      <strong style={{ color: cf.mitigated ? '#fde047' : '#fca5a5' }}>
                        [{cf.code}・{cf.time}] {cf.title}
                      </strong>
                      ：{cf.desc}
                      {cf.mitigated && <span style={{ color: '#4ade80', fontWeight: 800 }}>（✓ 階段 2 已補救）</span>}
                    </div>
                  ))}
                </div>
              )}

              {/* CCIO 4-Pillar Score Cards */}
              {Array.isArray(evalData.ccioScores) && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.4rem' }}>
                  {evalData.ccioScores.map((c) => (
                    <div
                      key={c.key}
                      style={{
                        padding: '0.48rem 0.6rem',
                        borderRadius: 'var(--radius-btn)',
                        backgroundColor: 'var(--bg-surface)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.74rem',
                        fontWeight: 800
                      }}
                    >
                      <span style={{ color: 'var(--text-dim)' }}>{c.label}</span>
                      <span className="ah-num" style={{ color: c.val >= 80 ? '#22c55e' : c.val >= 65 ? '#38bdf8' : '#ef4444', fontWeight: 900 }}>
                        {c.val} 分
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Spatial Relative Layout & Interference Audit */}
              <div
                style={{
                  padding: '0.62rem 0.72rem',
                  borderRadius: 'var(--radius-btn)',
                  backgroundColor: (evalData.spatialInterference || []).length > 0
                    ? 'rgba(245, 158, 11, 0.14)'
                    : 'rgba(22, 163, 74, 0.12)',
                  border: `1.5px solid ${(evalData.spatialInterference || []).length > 0 ? '#f59e0b' : '#22c55e'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.3rem'
                }}
              >
                <div
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 900,
                    color: (evalData.spatialInterference || []).length > 0 ? '#fbbf24' : '#4ade80'
                  }}
                >
                  📐 空間相對配置與動線干涉檢討（ICP ／ 除污 ／ 處置 ／ 集結）
                </div>
                {(evalData.spatialInterference || []).length === 0 ? (
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-main)', lineHeight: 1.45 }}>
                    ✓ 各區相對間距、搬運半徑與除污／後送動線銜接順暢，階段 2 零空間干涉！
                  </div>
                ) : (
                  (evalData.spatialInterference || []).map((iss, idx) => (
                    <div key={`${iss.code}-${idx}`} style={{ fontSize: '0.74rem', lineHeight: 1.45, color: 'var(--text-main)' }}>
                      <strong style={{ color: iss.severity === 'high' ? '#fca5a5' : '#fde047' }}>
                        • {iss.title}：
                      </strong>
                      {iss.detail}
                    </div>
                  ))
                )}
              </div>

              {/* CSCATTT 7-Step Structured Checklist */}
              {Array.isArray(evalData.cscatttItems) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 900, color: 'var(--accent)' }}>
                    📋 CSCATTT 七大指揮標準流程檢核
                  </div>
                  {evalData.cscatttItems.map((it, idx) => (
                    <div
                      key={`${it.code}-${idx}`}
                      style={{
                        padding: '0.48rem 0.62rem',
                        borderRadius: 'var(--radius-btn)',
                        backgroundColor: 'var(--bg-surface)',
                        borderLeft: `3.5px solid ${it.ok ? '#22c55e' : '#ef4444'}`,
                        fontSize: '0.74rem',
                        lineHeight: 1.42
                      }}
                    >
                      <strong style={{ color: it.ok ? '#4ade80' : '#fca5a5' }}>
                        {it.ok ? '✓' : '✗'} [{it.code}] {it.name}：
                      </strong>
                      <span style={{ color: 'var(--text-main)' }}>{it.detail}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {playerRole === 'TREATMENT' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem', marginTop: '0.2rem' }}>
              <div style={{ padding: '0.45rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)', textAlign: 'center' }}>
                <div style={{ fontSize: '0.66rem', color: 'var(--text-dim)', fontWeight: 700 }}>ALS 派紅 / 派黃</div>
                <div className="ah-num" style={{ fontSize: '0.88rem', fontWeight: 900, color: '#f59e0b' }}>
                  {metrics.alsToRedCount || 0} / {metrics.alsToYellowCount || 0}
                </div>
              </div>
              <div style={{ padding: '0.45rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)', textAlign: 'center' }}>
                <div style={{ fontSize: '0.66rem', color: 'var(--text-dim)', fontWeight: 700 }}>誤將穩定黃傷升紅</div>
                <div className="ah-num" style={{ fontSize: '0.88rem', fontWeight: 900, color: (metrics.falseUpgrades || 0) === 0 ? 'var(--color-green)' : 'var(--color-red)' }}>
                  {metrics.falseUpgrades || 0} 次
                </div>
              </div>
              <div style={{ padding: '0.45rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)', textAlign: 'center' }}>
                <div style={{ fontSize: '0.66rem', color: 'var(--text-dim)', fontWeight: 700 }}>輸液急救包精準</div>
                <div className="ah-num" style={{ fontSize: '0.88rem', fontWeight: 900, color: 'var(--accent)' }}>
                  {metrics.emergencyKitSmartCount || 0} 精準 / {metrics.emergencyKitWastedCount || 0} 溢用
                </div>
              </div>
            </div>
          )}

          {playerRole === 'TRIAGE' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem', marginTop: '0.2rem' }}>
              <div style={{ padding: '0.45rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)', textAlign: 'center' }}>
                <div style={{ fontSize: '0.66rem', color: 'var(--text-dim)', fontWeight: 700 }}>暢通呼吸道(開/漏)</div>
                <div className="ah-num" style={{ fontSize: '0.88rem', fontWeight: 900, color: (metrics.lsiMissedAirway || 0) === 0 ? 'var(--color-green)' : 'var(--color-red)' }}>
                  {metrics.lsiDoneAirway || 0} / {metrics.lsiMissedAirway || 0}
                </div>
              </div>
              <div style={{ padding: '0.45rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)', textAlign: 'center' }}>
                <div style={{ fontSize: '0.66rem', color: 'var(--text-dim)', fontWeight: 700 }}>止血處置(對/漏誤)</div>
                <div className="ah-num" style={{ fontSize: '0.88rem', fontWeight: 900, color: (metrics.lsiMissedBleed || 0) === 0 ? 'var(--color-green)' : 'var(--color-red)' }}>
                  {metrics.lsiDoneBleed || 0} / {metrics.lsiMissedBleed || 0}
                </div>
              </div>
              <div style={{ padding: '0.45rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)', textAlign: 'center' }}>
                <div style={{ fontSize: '0.66rem', color: 'var(--text-dim)', fontWeight: 700 }}>擴音疏散輕傷</div>
                <div className="ah-num" style={{ fontSize: '0.88rem', fontWeight: 900, color: 'var(--color-green)' }}>
                  {metrics.megaphoneEvacCount || 0} 人
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Combined Fleet-Availability Step Chart & Multi-Color Dispatch Timeline Whiteboard (Primary for Transport / Commander) */}
        {(playerRole === 'TRANSPORT' || playerRole === 'COMMANDER') && (
        <section className="ah-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
            <h2 style={{ fontSize: '0.92rem', fontWeight: 900, color: 'var(--accent)' }}>
              📋 大新竹救護車力耦合 ＆ 分流時間軸復盤白板
            </h2>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 700 }}>
              藍線：現場待命車數 ｜ 紅區段：無車缺口 ｜ 圓點：四色發車
            </span>
          </div>

          {keyMistakeInsight ? (
            <div
              style={{
                padding: '0.75rem',
                borderRadius: 'var(--radius-btn)',
                backgroundColor: 'rgba(239, 68, 68, 0.14)',
                borderLeft: '4px solid var(--color-red)',
                fontSize: '0.8rem',
                fontWeight: 700,
                lineHeight: 1.5
              }}
            >
              ⚠️ 關鍵因果失誤：{keyMistakeInsight}
            </div>
          ) : (
            <div
              style={{
                padding: '0.65rem 0.75rem',
                borderRadius: 'var(--radius-btn)',
                backgroundColor: 'rgba(34, 197, 94, 0.11)',
                borderLeft: '4px solid var(--color-green)',
                fontSize: '0.78rem',
                fontWeight: 700,
                color: 'var(--color-green)'
              }}
            >
              ✓ 車力與現場救護人力維持穩健，未發生「輕傷占光最後一台救護車導致紅傷無車可派」之斷層。
            </div>
          )}

          {/* SVG Fleet Step-Area + Dispatch Dots Timeline */}
          <div
            style={{
              padding: '0.55rem 0.45rem 0.35rem',
              borderRadius: 'var(--radius-btn)',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <svg viewBox={`0 0 ${svgChart.W} ${svgChart.H + 34}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              <defs>
                <linearGradient id="ahFleetFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.03" />
                </linearGradient>
              </defs>

              {/* Shortage / No-Car Danger Bands */}
              {svgChart.bands.map((b, idx) => (
                <rect
                  key={idx}
                  x={b.x}
                  y={svgChart.padT}
                  width={b.w}
                  height={svgChart.plotH}
                  fill={b.danger ? 'rgba(239, 68, 68, 0.25)' : 'rgba(250, 204, 21, 0.12)'}
                />
              ))}

              {/* Horizontal Reference Lines */}
              {[0, Math.ceil(svgChart.maxCars / 2), svgChart.maxCars].map((c) => {
                const gy = svgChart.yOf(c);
                return (
                  <g key={c}>
                    <line
                      x1={svgChart.padL}
                      y1={gy}
                      x2={svgChart.padL + svgChart.plotW}
                      y2={gy}
                      stroke={c === 0 ? 'rgba(239,68,68,0.45)' : 'rgba(148,163,184,0.18)'}
                      strokeDasharray={c === 0 ? 'none' : '3 3'}
                    />
                    <text x={4} y={gy + 4} fontSize="10" fontWeight="700" fill="var(--text-dim)">
                      {c}車
                    </text>
                  </g>
                );
              })}

              {/* Fleet Step Area & Line */}
              {svgChart.areaD && <path d={svgChart.areaD} fill="url(#ahFleetFill)" />}
              {svgChart.lineD && <path d={svgChart.lineD} fill="none" stroke="#38bdf8" strokeWidth="2.2" />}

              {/* Dispatch Timeline Axis */}
              <line
                x1={svgChart.padL}
                y1={svgChart.H + 8}
                x2={svgChart.padL + svgChart.plotW}
                y2={svgChart.H + 8}
                stroke="rgba(148,163,184,0.35)"
                strokeWidth="1.5"
              />

              {dispatchPoints.map((dp, idx) => {
                const cx = svgChart.xOf(dp.sec);
                const cy = svgChart.H + 8 + (idx % 2 === 0 ? -3 : 3);
                const dotColor = pickPrimaryDispatchColor(dp.colors);
                return (
                  <g key={idx}>
                    <title>{`${dp.time} ${dp.callsign} → ${dp.hospital} (${dp.count}人)`}</title>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={dp.count > 1 ? 7.5 : 5.8}
                      fill={dotColor}
                      stroke="#0f172a"
                      strokeWidth="1.6"
                    />
                    {dp.count > 1 && (
                      <text
                        x={cx}
                        y={cy + 3.5}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="900"
                        fill={dotColor === '#facc15' ? '#0f172a' : '#ffffff'}
                      >
                        {dp.count}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Time Labels */}
              {[0, Math.round(svgChart.maxDur / 2), svgChart.maxDur].map((tSec) => (
                <text
                  key={tSec}
                  x={svgChart.xOf(tSec)}
                  y={svgChart.H + 29}
                  textAnchor={tSec === 0 ? 'start' : tSec === svgChart.maxDur ? 'end' : 'middle'}
                  fontSize="10"
                  fontWeight="700"
                  fill="var(--text-dim)"
                >
                  {formatSecClock(tSec)}
                </text>
              ))}
            </svg>
          </div>

          {dispatchHistory.length > 0 && (
            <div style={{ maxHeight: '160px', overflowY: 'auto', borderRadius: 'var(--radius-btn)', border: '1px solid var(--border-subtle)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-dim)', textAlign: 'left' }}>
                    <th style={{ padding: '0.4rem 0.55rem' }}>時間</th>
                    <th style={{ padding: '0.4rem 0.55rem' }}>出勤車號</th>
                    <th style={{ padding: '0.4rem 0.55rem' }}>後送醫院</th>
                    <th style={{ padding: '0.4rem 0.55rem', textAlign: 'right' }}>派出後現場車/人</th>
                  </tr>
                </thead>
                <tbody>
                  {dispatchHistory.map((d, idx) => (
                    <tr key={idx} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                      <td className="ah-num" style={{ padding: '0.38rem 0.55rem' }}>{d.time}</td>
                      <td style={{ padding: '0.38rem 0.55rem', fontWeight: 800 }}>
                        <span
                          style={{
                            display: 'inline-block',
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: pickPrimaryDispatchColor(d.colors),
                            marginRight: '6px'
                          }}
                        />
                        {d.callsign} ({d.count}人)
                      </td>
                      <td style={{ padding: '0.38rem 0.55rem' }}>
                        <span>{d.hospital}</span>
                        {d.specialtyNote && (
                          <span style={{ display: 'block', fontSize: '0.62rem', color: '#4ade80', fontWeight: 800 }}>
                            ✓ {d.specialtyNote}
                          </span>
                        )}
                      </td>
                      <td className="ah-num" style={{ padding: '0.38rem 0.55rem', textAlign: 'right' }}>
                        剩 {d.carsLeft} 車 / {d.emtsLeft} 人
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        )}

        {/* 4x Replay Hook: Switch Role on the Exact Same Incident! */}
        <section className="ah-card" style={{ padding: '0.95rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 900, color: 'var(--text-main)' }}>
            🔁 {copy.aar.switchRoleTitle}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
            {ROLES_ORDER.map((rKey) => {
              const IconComp = ROLE_ICON[rKey] || ScanEye;
              const rCopy = copy.roles[rKey];
              const isCurrent = playerRole === rKey;
              return (
                <button
                  key={rKey}
                  type="button"
                  onClick={() => handleReplayAsRole(rKey)}
                  className="ah-btn"
                  style={{
                    minHeight: '46px',
                    padding: '0.55rem 0.7rem',
                    backgroundColor: isCurrent ? 'var(--bg-surface)' : 'var(--accent-soft)',
                    color: isCurrent ? 'var(--text-secondary)' : 'var(--accent)',
                    border: `1.5px solid ${isCurrent ? 'var(--border-subtle)' : 'var(--border-main)'}`,
                    fontSize: '0.8rem'
                  }}
                >
                  <IconComp size={16} />
                  <span>{isCurrent ? `再玩一次${rCopy.name}` : `改當【${rCopy.name}】`}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              gameState.resetGame({
                difficulty: state.difficulty,
                seedMode: 'random',
                playerRole: state.playerRole
              })
            }
            className="ah-btn"
            style={{
              width: '100%',
              minHeight: '48px',
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
              fontSize: '0.9rem'
            }}
          >
            <Play size={16} />
            {copy.aar.newGameBtn}
          </button>
        </section>

        {/* Case-by-Case Treatment Officer Clinical Debrief (逐案說明，對應局中零暗示原則!) */}
        {playerRole === 'TREATMENT' && treatmentCaseReviews.length > 0 && (
          <section className="ah-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
              <h2 style={{ fontSize: '0.92rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--accent)' }}>
                <HeartPulse size={17} color="var(--accent)" />
                🩺 處置官逐案臨床復盤（共 {treatmentCaseReviews.length} 案）
              </h2>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                局中零提示自主處置 ・ 賽後逐案檢視臨床決策
              </span>
            </div>

            {treatmentCaseReviews.map(({ patient: p, notes, actionChips, hasIssue }) => {
              const trueBadge = COLOR_BADGE[p.trueTriageStatus] || COLOR_BADGE.yellow;
              const mentalTxt =
                p.vitals.mentalRaw === 'unconscious'
                  ? '昏迷'
                  : p.vitals.mentalRaw === 'confused_immobile'
                    ? '意識混亂'
                    : '清醒';
              return (
                <div
                  key={p.id}
                  style={{
                    padding: '0.78rem',
                    borderRadius: 'var(--radius-btn)',
                    backgroundColor: 'var(--bg-surface)',
                    borderLeft: `4px solid ${hasIssue ? 'var(--color-red)' : 'var(--color-green)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.42rem'
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontWeight: 900, fontSize: '0.84rem' }}>
                      #{p.id} — {p.vitals.injuryPro}
                    </span>
                    <span
                      style={{
                        padding: '2px 7px',
                        borderRadius: '5px',
                        backgroundColor: trueBadge.bg,
                        color: trueBadge.fg,
                        fontSize: '0.7rem',
                        fontWeight: 900
                      }}
                    >
                      實際等級：{trueBadge.pro}
                    </span>
                  </div>

                  <div className="ah-num" style={{ fontSize: '0.72rem', color: 'var(--text-dim)', display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                    <span>🫁 呼吸 {p.vitals.initialResp}→{p.vitals.resp}/分</span>
                    <span>✋ CRT {p.vitals.initialCrt}s</span>
                    <span>🧠 {mentalTxt}</span>
                    {actionChips.length > 0 && (
                      <span style={{ color: 'var(--accent)', fontWeight: 800 }}>
                        本局處置：{actionChips.join(' ・ ')}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.24rem' }}>
                    {notes.map((n, i) => (
                      <div
                        key={i}
                        style={{
                          fontSize: '0.76rem',
                          lineHeight: 1.48,
                          color: n.ok ? 'var(--color-green)' : 'var(--text-main)',
                          fontWeight: 600
                        }}
                      >
                        {n.text}
                      </div>
                    ))}
                  </div>
                  {hasIssue && <MistakeDrillCard patient={p} requireTag={false} />}
                </div>
              );
            })}
          </section>
        )}

        {/* Case-by-Case Triage Officer LSI Clinical Debrief (局中完整選項零提示・賽後逐案說明!) */}
        {playerRole === 'TRIAGE' && triageLsiReviews.length > 0 && (
          <section className="ah-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
              <h2 style={{ fontSize: '0.92rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--accent)' }}>
                <HeartPulse size={17} color="var(--accent)" />
                🩺 檢傷官 LSI 救命處置逐案復盤（共 {triageLsiReviews.length} 案）
              </h2>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                局中完整選項自主判斷 ・ 賽後檢視呼吸道／四肢止血帶／胸腹加壓適切性
              </span>
            </div>

            {triageLsiReviews.map(({ patient: p, notes, hasIssue }) => (
              <div
                key={p.id}
                style={{
                  padding: '0.72rem',
                  borderRadius: 'var(--radius-btn)',
                  backgroundColor: 'var(--bg-surface)',
                  borderLeft: `4px solid ${hasIssue ? 'var(--color-red)' : 'var(--color-green)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.3rem'
                }}
              >
                <div style={{ fontWeight: 900, fontSize: '0.83rem' }}>
                  #{p.id} — {p.vitals.injuryPro}
                </div>
                {notes.map((n, idx) => (
                  <div
                    key={idx}
                    style={{
                      fontSize: '0.76rem',
                      lineHeight: 1.48,
                      color: n.ok ? 'var(--color-green)' : 'var(--text-main)',
                      fontWeight: 600
                    }}
                  >
                    {n.text}
                  </div>
                ))}
                {hasIssue && <MistakeDrillCard patient={p} requireTag />}
              </div>
            ))}
          </section>
        )}

        {/* Per-Patient START Flowchart Mistake Review */}
        {(playerRole === 'TRIAGE' || mistakes.length > 0) && playerRole !== 'TREATMENT' && (
          <section className="ah-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <h2 style={{ fontSize: '0.92rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <AlertCircle size={17} color="var(--accent)" />
              {copy.aar.mistakesTitle}
            </h2>

            {mistakes.length === 0 ? (
              <div
                style={{
                  padding: '0.85rem',
                  borderRadius: 'var(--radius-btn)',
                  backgroundColor: 'rgba(22, 163, 74, 0.12)',
                  border: '1px solid var(--color-green)',
                  color: 'var(--color-green)',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <CheckCircle2 size={18} />
                <span>{copy.aar.perfectText}</span>
              </div>
            ) : (
              mistakes.map((p) => {
                const flow = explainStartPath(p, skin);
                const decisiveStep = flow.find((s) => s.decisive) || flow[flow.length - 1];
                const userBadge = COLOR_BADGE[p.status] || COLOR_BADGE.green;
                const trueBadge = COLOR_BADGE[p.trueTriageStatus] || COLOR_BADGE.red;

                return (
                  <div
                    key={p.id}
                    style={{
                      padding: '0.8rem',
                      borderRadius: 'var(--radius-btn)',
                      backgroundColor: 'var(--bg-surface)',
                      borderLeft: '4px solid var(--color-red)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem'
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ fontWeight: 900, fontSize: '0.86rem' }}>
                        #{p.id} — {isPro ? p.vitals.injuryPro : p.vitals.injuryPublic}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', fontWeight: 800 }}>
                        <span style={{ padding: '2px 6px', borderRadius: '4px', backgroundColor: userBadge.bg, color: userBadge.fg }}>
                          {isPro ? userBadge.pro : userBadge.pub}
                        </span>
                        <span>→</span>
                        <span style={{ padding: '2px 6px', borderRadius: '4px', backgroundColor: trueBadge.bg, color: trueBadge.fg }}>
                          正解：{isPro ? trueBadge.pro : trueBadge.pub}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                      {flow.map((node, idx) => (
                        <React.Fragment key={node.step}>
                          {idx > 0 && <span style={{ color: 'var(--text-dim)', fontSize: '0.75rem' }}>→</span>}
                          <div
                            style={{
                              padding: '0.28rem 0.55rem',
                              borderRadius: 'var(--radius-pill)',
                              backgroundColor: node.decisive ? 'rgba(239,68,68,0.18)' : 'var(--bg-card)',
                              border: `1.5px solid ${node.decisive ? 'var(--color-red)' : 'var(--border-subtle)'}`,
                              color: node.decisive ? 'var(--color-red)' : 'var(--text-secondary)',
                              fontSize: '0.72rem',
                              fontWeight: node.decisive ? 900 : 600
                            }}
                          >
                            {node.step}：{node.value}
                          </div>
                        </React.Fragment>
                      ))}
                    </div>

                    {decisiveStep?.reason && (
                      <div style={{ fontSize: '0.78rem', lineHeight: 1.5, color: 'var(--text-main)', fontWeight: 600 }}>
                        💡 {decisiveStep.reason}
                      </div>
                    )}

                    <MistakeDrillCard patient={p} requireTag />
                  </div>
                );
              })
            )}
          </section>
        )}

        {/* Leaderboard */}
        <section className="ah-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '0.92rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Trophy size={17} color="var(--color-yellow)" />
              {isPro ? '全球英雄榜 (TOP 10)' : '救援英雄排行榜 (TOP 10)'}
            </h2>
            {submitted && userRank && (
              <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--color-green)' }}>
                ✓ 排名 #{userRank}
              </span>
            )}
          </div>

          {!submitted && (
            <form onSubmit={handleSubmitScore} style={{ display: 'flex', gap: '0.45rem' }}>
              <input
                type="text"
                placeholder={isPro ? '輸入救護代號 (最多 8 字)...' : '輸入你的暱稱 (最多 8 字)...'}
                value={nickname}
                onChange={(e) => setNickname(e.target.value.slice(0, 8))}
                required
                style={{
                  flex: 1,
                  minHeight: '42px',
                  padding: '0 0.75rem',
                  borderRadius: 'var(--radius-btn)',
                  border: '1.5px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-main)',
                  fontSize: '0.82rem'
                }}
              />
              <button
                type="submit"
                disabled={isSubmitting || !nickname.trim()}
                className="ah-btn"
                style={{
                  padding: '0 1rem',
                  backgroundColor: 'var(--color-green)',
                  color: '#ffffff',
                  fontSize: '0.82rem'
                }}
              >
                {isSubmitting ? '提交中...' : '登錄排行'}
              </button>
            </form>
          )}

          {error && <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>{error}</div>}

          {leaderboard.length > 0 && (
            <div style={{ maxHeight: '190px', overflowY: 'auto', borderRadius: 'var(--radius-btn)', border: '1px solid var(--border-subtle)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-dim)', textAlign: 'left' }}>
                    <th style={{ padding: '0.5rem 0.65rem' }}>名次</th>
                    <th style={{ padding: '0.5rem 0.65rem' }}>代號</th>
                    <th style={{ padding: '0.5rem 0.65rem', textAlign: 'right' }}>分數</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry, idx) => (
                    <tr key={idx} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                      <td className="ah-num" style={{ padding: '0.45rem 0.65rem', fontWeight: 800 }}>
                        #{entry.rank}
                      </td>
                      <td style={{ padding: '0.45rem 0.65rem', fontWeight: 700 }}>{entry.name}</td>
                      <td className="ah-num" style={{ padding: '0.45rem 0.65rem', textAlign: 'right', fontWeight: 800, color: 'var(--color-green)' }}>
                        {entry.score.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

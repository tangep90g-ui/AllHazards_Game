import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin, SkinSwitchPill } from '../theme/SkinContext';
import {
  ScanEye,
  HeartPulse,
  Ambulance,
  Radio,
  BookOpen,
  X,
  Flame,
  Flag,
  Truck,
  PhoneCall,
  Minus,
  Plus,
  AlertTriangle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import expectedActionsData from '../../assets/data/expected_actions.json';

import TriagePhaseUI from './TriagePhaseUI';
import TransportUI from './TransportUI';
import TreatmentUI from './TreatmentUI';
import Hsinchu3DStage from '../components/Hsinchu3DStage';
import GameManualModal from '../components/GameManualModal';

const ROLE_ICON = {
  TRIAGE: ScanEye,
  TREATMENT: HeartPulse,
  TRANSPORT: Ambulance,
  COMMANDER: Radio
};

function CommanderControlsDock({ gameStateData, pendingAction, setPendingAction, onCollapseForPlacement }) {
  const { copy } = useSkin();
  const {
    patients = [],
    actionChecklist = {},
    skillsCooldown = {},
    metrics = {},
    staffAllocation = { triage: 2, treatment: 2, transport: 2, totalPool: 6 }
  } = gameStateData;

  const zonePlacements = metrics.zonePlacements || {};
  const triageQ = patients.filter((p) => !p.transported && p.status === 'unknown').length;
  const treatQ = patients.filter(
    (p) => !p.transported && !p.isStabilized && p.hp > 0 && (p.status === 'red' || p.status === 'yellow')
  ).length;
  const transportQ = patients.filter(
    (p) => !p.transported && !p.assignedVehicleId && (p.isStabilized || p.status === 'green') && p.status !== 'black' && p.status !== 'unknown'
  ).length;
  const queueByGroup = {
    triage: { count: triageQ, label: `待檢 ${triageQ}`, alert: triageQ >= 4 && staffAllocation.triage <= 1 },
    treatment: { count: treatQ, label: `待穩 ${treatQ}`, alert: treatQ >= 3 && staffAllocation.treatment <= 1 },
    transport: { count: transportQ, label: `待運 ${transportQ}`, alert: transportQ >= 4 && staffAllocation.transport <= 1 }
  };

  const handleFacilityBtn = (actionId) => {
    if (actionId === 'action_request_als') {
      gameState.requestMutualAidFleet();
      return;
    }
    const def = expectedActionsData.find((a) => a.id === actionId);
    if (!def) return;
    if (def.requiresPlacement) {
      const next = pendingAction?.id === def.id ? null : def;
      setPendingAction(next);
      if (next && onCollapseForPlacement) onCollapseForPlacement();
    } else {
      gameState.processActionChecklist(actionId);
    }
  };

  const tacticalButtons = [
    { id: 'action_icp', icon: Flag, label: 'ICP', hint: '冷區' },
    { id: 'action_setup_treatment', icon: HeartPulse, label: '處置區', hint: '暖區' },
    { id: 'action_setup_staging', icon: Truck, label: '集結區', hint: '冷區' },
    { id: 'action_request_als', icon: Radio, label: '跨轄支援', cdKey: 'req_als' },
    { id: 'action_hospital_comms', icon: PhoneCall, label: '醫院333', cdKey: 'hosp_comms' }
  ];

  const zoneTag = { hot: '熱區!', warm: '暖區', cold: '冷區' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
      {/* Row 1: ICS Facility Placement (Hot/Warm/Cold) & Cross-County / Hospital Support */}
      <div className="no-scrollbar" style={{ display: 'flex', gap: '0.32rem', overflowX: 'auto' }}>
        {tacticalButtons.map((btn) => {
          const IconComp = btn.icon;
          const zp = zonePlacements[btn.id];
          const isOptimal = zp?.optimal;
          const isDanger = zp?.dangerHot;
          const done = Boolean(actionChecklist[btn.id]) && !btn.cdKey;
          const cd = btn.cdKey ? skillsCooldown[btn.cdKey] || 0 : 0;
          const isPlacing = pendingAction?.id === btn.id;

          let bg = 'rgba(255,255,255,0.1)';
          let fg = 'var(--hud-text)';
          let border = 'var(--hud-border)';
          if (isPlacing) {
            bg = 'var(--color-yellow)';
            fg = '#111827';
            border = '#fde047';
          } else if (isDanger) {
            bg = 'rgba(220,38,38,0.34)';
            fg = '#fca5a5';
            border = '#f87171';
          } else if (isOptimal || (done && !zp)) {
            bg = 'rgba(22,163,74,0.28)';
            fg = '#86efac';
            border = '#4ade80';
          } else if (zp) {
            bg = 'rgba(234,179,8,0.25)';
            fg = '#fde047';
            border = '#facc15';
          }

          const btnLabel =
            cd > 0
              ? `${btn.label} ${cd}s`
              : zp
                ? `${isDanger ? '⚠️' : isOptimal ? '✓' : '△'}${btn.label}(${zoneTag[zp.zone] || ''})`
                : btn.hint
                  ? `${btn.label}→${btn.hint}`
                  : btn.label;

          return (
            <button
              key={btn.id}
              type="button"
              disabled={cd > 0}
              onClick={() => handleFacilityBtn(btn.id)}
              className="ah-btn"
              style={{
                flexShrink: 0,
                padding: '0.34rem 0.52rem',
                fontSize: '0.7rem',
                backgroundColor: bg,
                color: fg,
                border: `1px solid ${border}`
              }}
            >
              <IconComp size={12} />
              <span>{btnLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Row 2: Live 3-Section Queue + Manpower Allocation */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.32rem' }}>
        {['triage', 'treatment', 'transport'].map((gKey) => {
          const gCopy = copy.commander.groups[gKey];
          const val = staffAllocation[gKey] || 0;
          const q = queueByGroup[gKey];
          return (
            <div
              key={gKey}
              style={{
                padding: '0.32rem 0.28rem',
                borderRadius: 'var(--radius-btn)',
                backgroundColor: q.alert ? 'rgba(185, 28, 28, 0.28)' : 'rgba(0,0,0,0.24)',
                border: `1px solid ${q.alert ? '#f87171' : 'var(--hud-border)'}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.2rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.66rem', fontWeight: 800 }}>
                <span style={{ color: 'var(--hud-text-dim)' }}>{gCopy.name}</span>
                <span className="ah-num" style={{ color: q.alert ? '#fca5a5' : '#7dd3fc', fontWeight: 900 }}>
                  {q.alert ? `🔥${q.label}` : q.label}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem' }}>
                <button
                  type="button"
                  disabled={val <= 0}
                  onClick={() => gameState.adjustStaffAllocation(gKey, -1)}
                  className="ah-btn"
                  style={{
                    width: '25px',
                    height: '25px',
                    backgroundColor: 'rgba(255,255,255,0.1)',
                    color: 'var(--hud-text)',
                    border: '1px solid var(--hud-border)'
                  }}
                >
                  <Minus size={12} />
                </button>
                <span className="ah-num" style={{ fontSize: '0.94rem', fontWeight: 900, minWidth: '14px', textAlign: 'center', color: 'var(--accent)' }}>
                  {val}
                </span>
                <button
                  type="button"
                  onClick={() => gameState.adjustStaffAllocation(gKey, 1)}
                  className="ah-btn"
                  style={{
                    width: '25px',
                    height: '25px',
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)'
                  }}
                >
                  <Plus size={12} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function CommandCenterUI() {
  const { copy } = useSkin();
  const [gameStateData, setGameStateData] = useState(gameState.getState());
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [showManual, setShowManual] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [eventBanner, setEventBanner] = useState(null);

  useEffect(() => {
    const onStateUpdate = (newState) => setGameStateData(newState);
    const onIncidentEvent = (evt) => setEventBanner(evt);
    globalEvents.on('STATE_UPDATE', onStateUpdate);
    globalEvents.on('INCIDENT_EVENT', onIncidentEvent);
    return () => {
      globalEvents.off('STATE_UPDATE', onStateUpdate);
      globalEvents.off('INCIDENT_EVENT', onIncidentEvent);
    };
  }, []);

  useEffect(() => {
    if (!eventBanner) return;
    const id = setTimeout(() => setEventBanner(null), 4000);
    return () => clearTimeout(id);
  }, [eventBanner]);

  const {
    score = 0,
    timeLeft = 0,
    combo = 0,
    playerRole = 'TRIAGE',
    patients = [],
    vehicles = [],
    manpower = { parkedCars: 0, onSceneEmts: 2, neededEmts: 0, isShortage: false },
    activeCrisis
  } = gameStateData;

  const roleCopy = copy.roles[playerRole] || copy.roles.TRIAGE;
  const RoleIcon = ROLE_ICON[playerRole] || ScanEye;

  const activePatients = patients.filter((p) => !p.transported && !p.boardingVehicleId);
  const byZone = {
    unknown: activePatients.filter((p) => p.status === 'unknown'),
    red: activePatients.filter((p) => p.status === 'red' && p.hp > 0).sort((a, b) => a.hp - b.hp),
    yellow: activePatients.filter((p) => p.status === 'yellow' && p.hp > 0).sort((a, b) => a.hp - b.hp),
    green: activePatients.filter((p) => p.status === 'green'),
    black: activePatients.filter((p) => p.status === 'black' && !p.coveredBlack)
  };

  // Cycle most urgent patient in a given triage color when tapping bottom dock chip
  const handleQuickColorSelect = (zoneKey) => {
    const list = byZone[zoneKey] || [];
    if (list.length > 0) {
      const curIdx = list.findIndex((p) => p.id === selectedPatientId);
      const next = list[(curIdx + 1) % list.length];
      setSelectedPatientId(next.id);
    }
    setPanelOpen(true);
  };

  const handle3DZonePlacement = (coords) => {
    if (!pendingAction) return;
    const zone = coords.zone || (coords.y < 34 ? 'hot' : coords.y < 74 ? 'warm' : 'cold');
    const bonus = pendingAction.zoneRule?.[zone] || 150;
    gameState.processActionChecklist(pendingAction.id, bonus, coords, zone);
    setPendingAction(null);
    setPanelOpen(true);
  };

  const emts = gameStateData.emts || [];
  const metrics = gameStateData.metrics || {};
  const staffAlloc = gameStateData.staffAllocation || { triage: 2, treatment: 2, transport: 2, totalPool: 6 };

  // Role-Specific Top HUD live clinical KPIs
  const triagedAll = patients.filter((p) => p.status !== 'unknown');
  const triagedCorrect = triagedAll.filter((p) => p.status === p.trueTriageStatus).length;
  const liveAccuracyPct = triagedAll.length > 0 ? Math.round((triagedCorrect / triagedAll.length) * 100) : 100;
  const triageProgressPct = Math.round((triagedAll.length / Math.max(1, patients.length)) * 100);
  const avgTriageSec =
    (metrics.triageDecisionSecs || []).length > 0
      ? Math.round(metrics.triageDecisionSecs.reduce((s, v) => s + v, 0) / metrics.triageDecisionSecs.length)
      : null;

  const alsIdle = emts.filter((e) => e.type === 'ALS' && e.status === 'idle').length;
  const alsTotal = emts.filter((e) => e.type === 'ALS').length;
  const blsIdle = emts.filter((e) => e.type === 'BLS' && e.status === 'idle').length;
  const blsTotal = emts.filter((e) => e.type === 'BLS').length;
  const redUnstable = byZone.red.filter((p) => !p.isStabilized).length;
  const yellowUnstable = byZone.yellow.filter((p) => !p.isStabilized).length;
  const stabilizedTotal = patients.filter((p) => p.isStabilized || p.transported).length;

  const cmdOptZones = Object.values(metrics.zonePlacements || {}).filter((z) => z.optimal).length;
  const cmdBottleneck =
    byZone.unknown.length >= 4 && staffAlloc.triage <= 1
      ? '⚠️ 熱區檢傷塞車'
      : redUnstable + yellowUnstable >= 3 && staffAlloc.treatment <= 1
        ? '⚠️ 處置區過載'
        : activePatients.filter((p) => p.isStabilized || p.status === 'green').length >= 4 && staffAlloc.transport <= 1
          ? '⚠️ 後送區塞車'
          : null;

  const emtCapacityPct = Math.min(
    100,
    Math.round(((manpower.neededEmts || 0) / Math.max(1, manpower.onSceneEmts || 2)) * 100)
  );

  return (
    <div className="stage-fullscreen-root">
      {/* Layer 1: Full-Bleed 100% 3D Hsinchu Diorama Canvas */}
      <div className="stage-canvas-layer">
        <Hsinchu3DStage
          gameStateData={gameStateData}
          selectedPatientId={selectedPatientId}
          pendingAction={pendingAction}
          onPatientSelect={(pid) => {
            setSelectedPatientId(pid);
            setPanelOpen(true);
          }}
          onMapZoneClick={pendingAction ? handle3DZonePlacement : null}
          onMegaphoneClick={
            playerRole === 'TRIAGE' || playerRole === 'COMMANDER'
              ? () => gameState.processActionChecklist('action_megaphone')
              : null
          }
          rightControlsTop={eventBanner ? 156 : 104}
        />
      </div>

      {/* Layer 2: Translucent Floating Mobile-First HUD Overlays */}
      <div className="hud-overlay-layer">
        {/* TOP FLOATING TRANSLUCENT STATUS HUD (Reference-Inspired Compact Glass Bar) */}
        <div className="hud-top-bar-wrap">
          <header
            className="ah-hud-glass hud-interactive"
            style={{
              borderRadius: 'var(--radius-card)',
              padding: '0.42rem 0.62rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.32rem'
            }}
          >
            {/* Row 1: Clock + Live Ambulance Strip + Role/Score + Style Switch + Help */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem', minWidth: 0 }}>
                <span
                  className="ah-num"
                  style={{
                    fontSize: '1.15rem',
                    fontWeight: 900,
                    lineHeight: 1,
                    color: timeLeft <= 30 ? '#f87171' : 'var(--hud-text)'
                  }}
                >
                  {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                </span>

                {/* Role-Tailored Compact Live KPI Strip (Instead of Transport-only Ambulance Bar!) */}
                <div
                  className="no-scrollbar"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.32rem',
                    paddingLeft: '0.38rem',
                    borderLeft: '1px solid var(--hud-border)',
                    overflowX: 'auto'
                  }}
                >
                  {playerRole === 'TRIAGE' && (
                    <>
                      <span className="ah-num" style={{ fontSize: '0.72rem', fontWeight: 900, color: byZone.unknown.length > 0 ? '#7dd3fc' : '#86efac', whiteSpace: 'nowrap' }}>
                        待檢 {byZone.unknown.length}
                      </span>
                      <span className="ah-num" style={{ fontSize: '0.72rem', fontWeight: 900, color: liveAccuracyPct >= 85 ? '#86efac' : '#fca5a5', whiteSpace: 'nowrap' }}>
                        準 {liveAccuracyPct}%
                      </span>
                      <span className="ah-num" style={{ fontSize: '0.72rem', fontWeight: 900, color: '#fde047', whiteSpace: 'nowrap' }}>
                        LSI {metrics.lsiPerformed || 0}
                      </span>
                    </>
                  )}

                  {playerRole === 'TREATMENT' && (
                    <>
                      <span className="ah-num" style={{ fontSize: '0.72rem', fontWeight: 900, color: redUnstable > 0 ? '#f87171' : '#86efac', whiteSpace: 'nowrap' }}>
                        紅待穩 {redUnstable}
                      </span>
                      <span className="ah-num" style={{ fontSize: '0.72rem', fontWeight: 900, color: '#fde047', whiteSpace: 'nowrap' }}>
                        黃 {yellowUnstable}
                      </span>
                      <span className="ah-num" style={{ fontSize: '0.72rem', fontWeight: 900, color: '#86efac', whiteSpace: 'nowrap' }}>
                        已穩 {stabilizedTotal}
                      </span>
                    </>
                  )}

                  {playerRole === 'COMMANDER' && (
                    <>
                      <span className="ah-num" style={{ fontSize: '0.72rem', fontWeight: 900, color: cmdOptZones >= 3 ? '#86efac' : '#fde047', whiteSpace: 'nowrap' }}>
                        ICS設站 {cmdOptZones}/3
                      </span>
                      <span className="ah-num" style={{ fontSize: '0.7rem', fontWeight: 900, color: '#7dd3fc', whiteSpace: 'nowrap' }}>
                        待檢{byZone.unknown.length}・待穩{redUnstable + yellowUnstable}
                      </span>
                    </>
                  )}

                  {playerRole === 'TRANSPORT' && (
                    <>
                      <span className="ah-num" style={{ fontSize: '0.72rem', fontWeight: 900, color: 'var(--hud-text)', whiteSpace: 'nowrap' }}>
                        {manpower.parkedCars}台
                      </span>
                      {vehicles.slice(0, 5).map((v) => {
                        const statusTxt = v.boarding
                          ? '上車'
                          : v.arriving
                            ? '進場'
                            : v.departed
                              ? `${v.returnInSec}s`
                              : '可派';
                        const statusClr = v.boarding
                          ? '#38bdf8'
                          : v.arriving
                            ? '#fde047'
                            : v.departed
                              ? '#94a3b8'
                              : '#86efac';
                        return (
                          <span
                            key={v.id}
                            title={`${v.callsign}：${statusTxt}`}
                            style={{
                              display: 'inline-flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              lineHeight: 1,
                              opacity: v.departed ? 0.45 : 1,
                              fontSize: '0.68rem'
                            }}
                          >
                            <span>🚑</span>
                            <span
                              className="ah-num"
                              style={{
                                fontSize: '0.52rem',
                                fontWeight: 800,
                                color: statusClr,
                                marginTop: '1px'
                              }}
                            >
                              {statusTxt}
                            </span>
                          </span>
                        );
                      })}
                    </>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem', flexShrink: 0 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    padding: '2px 6px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    fontSize: '0.65rem',
                    fontWeight: 900
                  }}
                >
                  <RoleIcon size={11} />
                  {roleCopy.name}
                </span>

                <span className="ah-num" style={{ fontSize: '0.74rem', fontWeight: 900, color: 'var(--hud-text)' }}>
                  {score.toLocaleString()}
                </span>

                {combo >= 2 && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '1px',
                      padding: '1px 5px',
                      borderRadius: '999px',
                      backgroundColor: 'rgba(250,204,21,0.22)',
                      color: '#fde047',
                      fontSize: '0.64rem',
                      fontWeight: 900
                    }}
                  >
                    <Flame size={10} />x{combo}
                  </span>
                )}

                <SkinSwitchPill />

                <button
                  type="button"
                  onClick={() => setShowManual(true)}
                  className="ah-btn"
                  title="玩法說明"
                  style={{
                    padding: '0.26rem 0.36rem',
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    color: 'var(--hud-text)',
                    border: '1px solid var(--hud-border)'
                  }}
                >
                  <BookOpen size={13} />
                </button>
              </div>
            </div>

            {/* Row 2: Role-Tailored Clinical Progress / Resource Bar */}
            {playerRole === 'TRIAGE' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.68rem', fontWeight: 800 }}>
                <span className="ah-num" style={{ color: 'var(--hud-text-dim)', whiteSpace: 'nowrap' }}>
                  檢傷進度 <strong style={{ color: 'var(--hud-text)' }}>{triagedAll.length}/{patients.length}</strong>
                  {avgTriageSec !== null && (
                    <> ・ 均速 <strong style={{ color: avgTriageSec <= 12 ? '#4ade80' : '#facc15' }}>{avgTriageSec}s</strong></>
                  )}
                </span>
                <div style={{ flex: 1, height: '6px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.max(6, triageProgressPct)}%`, height: '100%', borderRadius: '999px', backgroundColor: '#38bdf8', transition: 'width 0.25s ease' }} />
                </div>
                <span className="ah-num" style={{ fontSize: '0.66rem', fontWeight: 900, color: (metrics.underTriageCount || 0) > 0 ? '#f87171' : '#4ade80', whiteSpace: 'nowrap' }}>
                  {(metrics.underTriageCount || 0) > 0 ? `⚠️ 低估 ${metrics.underTriageCount}` : '✓ 零低估'}
                </span>
              </div>
            )}

            {playerRole === 'TREATMENT' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.68rem', fontWeight: 800 }}>
                <span className="ah-num" style={{ color: '#fde047', whiteSpace: 'nowrap' }}>
                  ALS {alsIdle}/{alsTotal}
                </span>
                <span className="ah-num" style={{ color: '#7dd3fc', whiteSpace: 'nowrap' }}>
                  BLS {blsIdle}/{blsTotal}
                </span>
                <div style={{ flex: 1, height: '6px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.max(8, Math.round(((alsTotal + blsTotal - alsIdle - blsIdle) / Math.max(1, alsTotal + blsTotal)) * 100))}%`,
                      height: '100%',
                      borderRadius: '999px',
                      backgroundColor: alsIdle === 0 && redUnstable > 0 ? '#f59e0b' : '#4ade80',
                      transition: 'width 0.25s ease'
                    }}
                  />
                </div>
                <span className="ah-num" style={{ fontSize: '0.66rem', fontWeight: 900, color: 'var(--hud-text-dim)', whiteSpace: 'nowrap' }}>
                  待穩 {redUnstable + yellowUnstable} 人
                </span>
              </div>
            )}

            {playerRole === 'COMMANDER' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.68rem', fontWeight: 800 }}>
                <span className="ah-num" style={{ color: 'var(--hud-text-dim)', whiteSpace: 'nowrap' }}>
                  人力 檢<strong style={{ color: 'var(--hud-text)' }}>{staffAlloc.triage}</strong>/處<strong style={{ color: 'var(--hud-text)' }}>{staffAlloc.treatment}</strong>/運<strong style={{ color: 'var(--hud-text)' }}>{staffAlloc.transport}</strong>
                </span>
                <div style={{ flex: 1, height: '6px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.max(12, Math.round((cmdOptZones / 3) * 100))}%`,
                      height: '100%',
                      borderRadius: '999px',
                      backgroundColor: cmdBottleneck ? '#ef4444' : cmdOptZones >= 3 ? '#4ade80' : '#facc15',
                      transition: 'width 0.25s ease'
                    }}
                  />
                </div>
                <span style={{ fontSize: '0.66rem', fontWeight: 900, color: cmdBottleneck ? '#f87171' : '#4ade80', whiteSpace: 'nowrap' }}>
                  {cmdBottleneck || '✓ 三區暢通'}
                </span>
              </div>
            )}

            {playerRole === 'TRANSPORT' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.68rem', fontWeight: 800 }}>
                <span className="ah-num" style={{ color: 'var(--hud-text-dim)', whiteSpace: 'nowrap' }}>
                  救護員 <strong style={{ color: 'var(--hud-text)' }}>{manpower.onSceneEmts}</strong> 名，照顧需要{' '}
                  <strong style={{ color: manpower.isShortage ? '#f87171' : 'var(--hud-text)' }}>{manpower.neededEmts}</strong> 名
                </span>
                <div
                  style={{
                    flex: 1,
                    height: '6px',
                    borderRadius: '999px',
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(8, emtCapacityPct)}%`,
                      height: '100%',
                      borderRadius: '999px',
                      backgroundColor: manpower.isShortage ? '#ef4444' : emtCapacityPct > 70 ? '#facc15' : '#4ade80',
                      transition: 'width 0.25s ease'
                    }}
                  />
                </div>
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 900,
                    color: manpower.isShortage ? '#f87171' : '#4ade80',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {manpower.isShortage ? '⚠️ 吃緊' : '充裕'}
                </span>
              </div>
            )}
          </header>

          {/* Compact Floating Radio / Causal Toast (Non-Blocking) */}
          {eventBanner && (
            <div
              onClick={() => setEventBanner(null)}
              className="anim-slide-up hud-interactive"
              style={{
                backgroundColor:
                  eventBanner.type === 'PENALTY'
                    ? 'rgba(220,38,38,0.88)'
                    : eventBanner.type === 'WARNING'
                      ? 'rgba(217,119,6,0.9)'
                      : 'rgba(14,116,144,0.88)',
                backdropFilter: 'blur(8px)',
                color: '#ffffff',
                padding: '0.34rem 0.65rem',
                borderRadius: '10px',
                fontSize: '0.72rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.45rem',
                cursor: 'pointer'
              }}
            >
              <div style={{ lineHeight: 1.3 }}>
                <strong>📻 {eventBanner.name}：</strong>
                <span>{eventBanner.description}</span>
              </div>
              <X size={13} style={{ flexShrink: 0 }} />
            </div>
          )}

          {/* Facility Placement Hint Pill */}
          {pendingAction && (
            <div
              className="hud-interactive anim-slide-up"
              style={{
                alignSelf: 'center',
                backgroundColor: 'rgba(234,179,8,0.92)',
                color: '#111827',
                borderRadius: '999px',
                padding: '0.32rem 0.8rem',
                fontSize: '0.74rem',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                boxShadow: '0 4px 16px rgba(0,0,0,0.35)'
              }}
            >
              <span>
                📍 請點 3D【{pendingAction.id === 'action_setup_treatment' ? '黃色暖區' : '藍色冷區'}】設置【{(copy.actions[pendingAction.id] || pendingAction).title}】
              </span>
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                style={{ border: 'none', background: 'rgba(0,0,0,0.16)', borderRadius: '999px', padding: '2px 5px', cursor: 'pointer', fontWeight: 900 }}
              >
                取消
              </button>
            </div>
          )}
        </div>

        {/* BOTTOM FLOATING TRANSLUCENT ACTION CARD + PERSISTENT 4-COLOR QUICK DOCK */}
        <div className="hud-bottom-dock-wrap">
          {/* Contextual Compact Role Action Card (Collapsible -> Maximizes 3D Viewport!) */}
          {panelOpen && (
            <div
              className="ah-hud-glass-strong hud-interactive anim-slide-up"
              style={{
                borderRadius: 'var(--radius-card)',
                padding: '0.52rem 0.62rem',
                position: 'relative'
              }}
            >
              {playerRole === 'TRIAGE' && (
                <TriagePhaseUI
                  selectedPatientId={selectedPatientId}
                  setSelectedPatientId={setSelectedPatientId}
                  onCollapse={() => setPanelOpen(false)}
                />
              )}
              {playerRole === 'TREATMENT' && (
                <TreatmentUI
                  selectedPatientId={selectedPatientId}
                  setSelectedPatientId={setSelectedPatientId}
                  onCollapse={() => setPanelOpen(false)}
                />
              )}
              {playerRole === 'TRANSPORT' && (
                <TransportUI
                  selectedPatientId={selectedPatientId}
                  setSelectedPatientId={setSelectedPatientId}
                  onCollapse={() => setPanelOpen(false)}
                />
              )}
              {playerRole === 'COMMANDER' && (
                <CommanderControlsDock
                  gameStateData={gameStateData}
                  pendingAction={pendingAction}
                  setPendingAction={setPendingAction}
                  onCollapseForPlacement={() => setPanelOpen(false)}
                />
              )}
            </div>
          )}

          {/* Persistent Ultra-Compact Bottom Translucent Color Quick-Select Bar (Like Reference!) */}
          <div
            className="ah-hud-glass hud-interactive"
            style={{
              borderRadius: 'var(--radius-card)',
              padding: '0.35rem 0.42rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.32rem'
            }}
          >
            {playerRole === 'TRIAGE' && byZone.unknown.length > 0 && (
              <button
                type="button"
                onClick={() => handleQuickColorSelect('unknown')}
                className="ah-btn ah-num"
                style={{
                  padding: '0.36rem 0.5rem',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(2,132,199,0.88)',
                  color: '#ffffff',
                  fontSize: '0.74rem',
                  flexShrink: 0
                }}
              >
                <span>?</span>
                <span>{byZone.unknown.length}</span>
              </button>
            )}

            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.28rem' }}>
              {[
                { key: 'red', label: '紅', bg: '#dc2626', fg: '#ffffff' },
                { key: 'yellow', label: '黃', bg: '#ca8a04', fg: '#ffffff' },
                { key: 'green', label: '綠', bg: '#16a34a', fg: '#ffffff' },
                { key: 'black', label: '黑', bg: '#334155', fg: '#e2e8f0' }
              ].map((c) => {
                const count = byZone[c.key].length;
                const selMatch = patients.find((p) => p.id === selectedPatientId)?.status === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => handleQuickColorSelect(c.key)}
                    className="ah-btn ah-num"
                    style={{
                      padding: '0.36rem 0.25rem',
                      borderRadius: '10px',
                      backgroundColor: count > 0 ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.03)',
                      color: 'var(--hud-text)',
                      border: selMatch ? '1.5px solid var(--accent)' : '1px solid var(--hud-border)',
                      opacity: count === 0 ? 0.52 : 1,
                      fontSize: '0.78rem'
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '20px',
                        height: '20px',
                        borderRadius: '6px',
                        backgroundColor: c.bg,
                        color: c.fg,
                        fontSize: '0.68rem',
                        fontWeight: 900
                      }}
                    >
                      {c.label}
                    </span>
                    <span style={{ fontWeight: 900 }}>{count}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setPanelOpen((v) => !v)}
              className="ah-btn"
              title={panelOpen ? '收合操作卡以檢視全畫面 3D 現場' : '展開操作卡'}
              style={{
                padding: '0.36rem 0.48rem',
                borderRadius: '10px',
                backgroundColor: panelOpen ? 'rgba(255,255,255,0.1)' : 'var(--accent)',
                color: panelOpen ? 'var(--hud-text)' : 'var(--accent-fg)',
                border: '1px solid var(--hud-border)',
                fontSize: '0.7rem',
                flexShrink: 0
              }}
            >
              {panelOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
            </button>
          </div>
        </div>
      </div>

      {/* Commander Crisis Decision Modal */}
      {activeCrisis && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'var(--bg-overlay)',
            backdropFilter: 'blur(6px)',
            zIndex: 85,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            className="ah-card anim-slide-up"
            style={{
              maxWidth: '460px',
              width: '100%',
              padding: '1rem',
              border: '2px solid var(--color-red)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem'
            }}
          >
            <div style={{ fontSize: '0.76rem', fontWeight: 900, color: '#f87171', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <AlertTriangle size={16} />
              <span>{copy.commander.crisisTitle}</span>
            </div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 900 }}>{activeCrisis.name}</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {activeCrisis.description}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {activeCrisis.choices.map((ch, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => gameState.resolveCrisis(idx)}
                  className="ah-btn"
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.55rem 0.8rem',
                    backgroundColor: idx === 0 ? 'var(--accent)' : 'rgba(255,255,255,0.08)',
                    color: idx === 0 ? 'var(--accent-fg)' : 'var(--text-main)',
                    border: '1px solid var(--border-main)',
                    fontSize: '0.8rem',
                    textAlign: 'left',
                    justifyContent: 'flex-start'
                  }}
                >
                  {ch.proLabel || ch.pubLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showManual && <GameManualModal onClose={() => setShowManual(false)} />}
    </div>
  );
}

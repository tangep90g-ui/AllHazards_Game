import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin } from '../theme/SkinContext';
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
  ChevronUp,
  Map as MapIcon,
  ShieldAlert,
  Play
} from 'lucide-react';
import expectedActionsData from '../../assets/data/expected_actions.json';
import { getCommanderSiteConfig, getWindCompassLabel } from '../../assets/data/commander_sites';

import TriagePhaseUI from './TriagePhaseUI';
import TransportUI from './TransportUI';
import TreatmentUI from './TreatmentUI';
import Hsinchu3DStage from '../components/Hsinchu3DStage';
import CommanderMacroMap from '../components/CommanderMacroMap';
import CommanderMiniMapPiP from '../components/CommanderMiniMapPiP';
import AudioControlPill from '../components/AudioControlPill';
import MethaneReportModal from '../components/MethaneReportModal';
import { soundEngine } from '../../core/SoundEngine';
import GameManualModal from '../components/GameManualModal';

const ROLE_ICON = {
  TRIAGE: ScanEye,
  TREATMENT: HeartPulse,
  TRANSPORT: Ambulance,
  COMMANDER: Radio
};

function CommanderControlsDock({
  gameStateData,
  pendingFacility,
  setPendingFacility,
  onOpenMethane
}) {
  const { copy } = useSkin();
  const {
    patients = [],
    skillsCooldown = {},
    difficulty = 'combat',
    currentScenario = {},
    commander = {},
    staffAllocation = { triage: 2, treatment: 2, transport: 2, totalPool: 6 }
  } = gameStateData;

  const site = getCommanderSiteConfig(currentScenario.id);
  const isTrain = difficulty === 'train';
  const cmdPhase = commander.phase || 'SETUP';
  const placements = commander.placements || {};
  const methane = commander.methaneReport || {};
  const relocCd = commander.relocateCooldownSec || 0;
  const macroOpen = Boolean(commander.macroMapOpen);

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

  const facilityButtons = [
    { key: 'icp', icon: Flag, label: 'ICP指揮站' },
    { key: 'decon', icon: ShieldAlert, label: '除污站' },
    { key: 'treatment', icon: HeartPulse, label: '處置區' },
    { key: 'staging', icon: Truck, label: '集結區' }
  ];

  const handleSelectFacility = (fKey) => {
    if (cmdPhase === 'OPS' && !macroOpen) {
      gameState.toggleCommanderMacroMap(true);
    }
    setPendingFacility((prev) => (prev === fKey ? null : fKey));
  };

  // STAGE 1 (SETUP): 0 Patients, Macro Recon, CSCATTT Building Phase!
  if (cmdPhase === 'SETUP') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
        {/* Compact 119 Site Briefing */}
        <div
          style={{
            fontSize: '0.7rem',
            lineHeight: 1.38,
            color: 'var(--hud-text)',
            backgroundColor: 'rgba(0,0,0,0.28)',
            border: '1px solid var(--hud-border)',
            borderRadius: '10px',
            padding: '0.35rem 0.52rem'
          }}
        >
          <strong style={{ color: '#7dd3fc' }}>📻 119 現場情資（{site.shortSite}）：</strong>
          <span>{site.briefing119}</span>
        </div>

        {/* Row 1: Macro Facility Placement + METHANE Report */}
        <div className="no-scrollbar" style={{ display: 'flex', gap: '0.3rem', overflowX: 'auto' }}>
          {facilityButtons.map((btn) => {
            const IconComp = btn.icon;
            const rec = placements[btn.key];
            const isPlacing = pendingFacility === btn.key;
            let bg = 'rgba(255,255,255,0.1)';
            let fg = 'var(--hud-text)';
            let bd = 'var(--hud-border)';
            if (isPlacing) {
              bg = '#facc15';
              fg = '#111827';
              bd = '#fde047';
            } else if (rec) {
              if (isTrain && rec.danger) {
                bg = 'rgba(220,38,38,0.34)';
                fg = '#fca5a5';
                bd = '#f87171';
              } else {
                bg = 'rgba(22,163,74,0.28)';
                fg = '#86efac';
                bd = '#4ade80';
              }
            }
            return (
              <button
                key={btn.key}
                type="button"
                onClick={() => handleSelectFacility(btn.key)}
                className="ah-btn"
                style={{
                  flexShrink: 0,
                  padding: '0.34rem 0.52rem',
                  fontSize: '0.7rem',
                  backgroundColor: bg,
                  color: fg,
                  border: `1px solid ${bd}`
                }}
              >
                <IconComp size={12} />
                <span>{rec ? `✓${btn.label}` : btn.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenMethane}
            className="ah-btn"
            style={{
              flexShrink: 0,
              padding: '0.34rem 0.56rem',
              fontSize: '0.7rem',
              backgroundColor: methane.submitted ? 'rgba(22,163,74,0.28)' : 'rgba(14,165,233,0.26)',
              color: methane.submitted ? '#86efac' : '#7dd3fc',
              border: `1px solid ${methane.submitted ? '#4ade80' : '#38bdf8'}`
            }}
          >
            <Radio size={12} />
            <span>{methane.submitted ? '✓METHANE初報' : 'METHANE初報'}</span>
          </button>
        </div>

        {/* Row 2: Authorize Rescue Entry -> Transition to Stage 2 Live Ops (or Act 2 in CHAIN mode!) */}
        <button
          type="button"
          onClick={() => {
            setPendingFacility(null);
            gameState.launchCommanderRescue(false);
          }}
          className="ah-btn"
          style={{
            width: '100%',
            minHeight: '44px',
            backgroundColor: gameStateData.chainMode?.active ? '#ea580c' : '#16a34a',
            color: '#ffffff',
            fontSize: '0.82rem',
            fontWeight: 900,
            boxShadow: gameStateData.chainMode?.active
              ? '0 4px 16px rgba(234,88,12,0.45)'
              : '0 4px 14px rgba(22,163,74,0.38)'
          }}
        >
          <Play size={15} />
          <span>
            {gameStateData.chainMode?.active
              ? '核准搜救・無縫接力進入【第 2 幕｜檢傷官】'
              : '核准搜救進入熱區・啟動階段 2 救援運轉'}
          </span>
        </button>
      </div>
    );
  }

  // STAGE 2 (OPS): Macro Relocation + Support Comms + Live 3-Section Manpower Allocation
  const interIssues = commander.interference?.issues || [];
  const pendingCrisis = commander.pendingCrisisDeployment;
  const hasUrgentMacroAlert = !macroOpen && (Boolean(pendingCrisis) || commander.windShifted || interIssues.length > 0);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
      <div className="no-scrollbar" style={{ display: 'flex', gap: '0.3rem', overflowX: 'auto' }}>
        <button
          type="button"
          onClick={() => {
            setPendingFacility(null);
            gameState.toggleCommanderMacroMap();
          }}
          className="ah-btn"
          style={{
            flexShrink: 0,
            padding: '0.34rem 0.54rem',
            fontSize: '0.7rem',
            backgroundColor: hasUrgentMacroAlert
              ? pendingCrisis || interIssues.some((x) => x.severity === 'high')
                ? 'rgba(220,38,38,0.92)'
                : 'rgba(234,179,8,0.9)'
              : macroOpen
                ? 'var(--accent)'
                : 'rgba(255,255,255,0.12)',
            color: hasUrgentMacroAlert
              ? pendingCrisis || interIssues.some((x) => x.severity === 'high')
                ? '#ffffff'
                : '#111827'
              : macroOpen
                ? 'var(--accent-fg)'
                : 'var(--hud-text)',
            border: '1px solid var(--hud-border)'
          }}
        >
          <MapIcon size={12} />
          <span>
            {macroOpen
              ? '👁️ 近景巡檢'
              : pendingCrisis
                ? `📍待指定:${pendingCrisis.label}`
                : interIssues.length > 0
                  ? `⚠️動線干涉(${interIssues.length})・回沙盤`
                  : commander.windShifted
                    ? '⚠️風向突變・回沙盤'
                    : (commander.crisisMarkers || []).length > 0
                      ? `🗺️巨觀沙盤(${commander.crisisMarkers.length})`
                      : '🗺️回巨觀沙盤'}
          </span>
        </button>

        {macroOpen &&
          facilityButtons.map((btn) => {
            const IconComp = btn.icon;
            const isPlacing = pendingFacility === btn.key;
            return (
              <button
                key={btn.key}
                type="button"
                disabled={relocCd > 0}
                onClick={() => handleSelectFacility(btn.key)}
                className="ah-btn"
                style={{
                  flexShrink: 0,
                  padding: '0.34rem 0.48rem',
                  fontSize: '0.68rem',
                  backgroundColor: isPlacing ? '#facc15' : 'rgba(255,255,255,0.1)',
                  color: isPlacing ? '#111827' : 'var(--hud-text)',
                  border: '1px solid var(--hud-border)'
                }}
              >
                <IconComp size={11} />
                <span>{relocCd > 0 ? `${relocCd}s` : `遷${btn.label}`}</span>
              </button>
            );
          })}

        <button
          type="button"
          onClick={onOpenMethane}
          className="ah-btn"
          style={{
            flexShrink: 0,
            padding: '0.34rem 0.5rem',
            fontSize: '0.68rem',
            backgroundColor: methane.submitted ? 'rgba(22,163,74,0.24)' : 'rgba(14,165,233,0.26)',
            color: methane.submitted ? '#86efac' : '#7dd3fc',
            border: `1px solid ${methane.submitted ? '#4ade80' : '#38bdf8'}`
          }}
        >
          <Radio size={11} />
          <span>{methane.submitted ? '✓初報' : 'METHANE'}</span>
        </button>

        <button
          type="button"
          disabled={(skillsCooldown.req_als || 0) > 0}
          onClick={() => gameState.requestMutualAidFleet()}
          className="ah-btn"
          style={{
            flexShrink: 0,
            padding: '0.34rem 0.5rem',
            fontSize: '0.68rem',
            backgroundColor: 'rgba(255,255,255,0.1)',
            color: 'var(--hud-text)',
            border: '1px solid var(--hud-border)'
          }}
        >
          <Ambulance size={11} />
          <span>{(skillsCooldown.req_als || 0) > 0 ? `支援 ${skillsCooldown.req_als}s` : '跨轄支援'}</span>
        </button>

        <button
          type="button"
          disabled={(skillsCooldown.hosp_comms || 0) > 0}
          onClick={() => gameState.processActionChecklist('action_hospital_comms')}
          className="ah-btn"
          style={{
            flexShrink: 0,
            padding: '0.34rem 0.5rem',
            fontSize: '0.68rem',
            backgroundColor: 'rgba(255,255,255,0.1)',
            color: 'var(--hud-text)',
            border: '1px solid var(--hud-border)'
          }}
        >
          <PhoneCall size={11} />
          <span>{(skillsCooldown.hosp_comms || 0) > 0 ? `擴床 ${skillsCooldown.hosp_comms}s` : '醫院333'}</span>
        </button>
      </div>

      {/* Live 3-Section Queue + Manpower Allocation */}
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
  const [pendingFacility, setPendingFacility] = useState(null);
  const [showMethaneModal, setShowMethaneModal] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [eventBanner, setEventBanner] = useState(null);

  useEffect(() => {
    const onStateUpdate = (newState) => setGameStateData(newState);
    const onIncidentEvent = (evt) => {
      setEventBanner(evt);
      soundEngine.playRadioSquelch();
    };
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
    activeCrisis,
    chainMode = null,
    surgeWave = 0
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

  const cmd = gameStateData.commander || {};
  const isCmdMacroView =
    playerRole === 'COMMANDER' && (cmd.phase === 'SETUP' || Boolean(cmd.macroMapOpen));
  const isCmdSetup = playerRole === 'COMMANDER' && cmd.phase === 'SETUP';
  const cmdSite = getCommanderSiteConfig(gameStateData.currentScenario?.id);
  const isTrainDiff = gameStateData.difficulty === 'train';

  const handleMacroFacilityPlace = (facilityKey, pt) => {
    gameState.placeCommanderFacility(facilityKey, pt);
    setPendingFacility(null);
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

  const cmdPlacements = cmd.placements || {};
  const cmdPlacedCount = ['icp', 'treatment', 'staging'].filter((k) => Boolean(cmdPlacements[k])).length;
  const cmdBottleneck =
    cmd.deconContaminationSec > 0
      ? `☣️ 污染受阻 ${cmd.deconContaminationSec}s`
      : byZone.unknown.length >= 4 && staffAlloc.triage <= 1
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

  const facilityLabelMap = {
    icp: 'ICP 前進指揮站',
    decon: '除污站（Decon）',
    treatment: '醫療處置區',
    staging: '車輛集結區'
  };

  // Adaptive Steam-Grade Soundtrack Controller (SETUP -> OPS Calm / Tense / Climax)
  const hasCriticalTension =
    Boolean(activeCrisis) ||
    Boolean(manpower.isShortage) ||
    redUnstable >= 2 ||
    Boolean(cmd.windShifted && (cmd.interference?.issues || []).length > 0);
  useEffect(() => {
    if (isCmdSetup) {
      soundEngine.setMusicState('SETUP', 0);
    } else {
      const intensity = timeLeft <= 35 ? 2 : hasCriticalTension ? 1 : 0;
      soundEngine.setMusicState('OPS', intensity);
    }
  }, [isCmdSetup, timeLeft <= 35, hasCriticalTension]);

  return (
    <div className="stage-fullscreen-root">
      {/* Layer 1: Dual-Canvas Keep-Alive (0ms Instant Switch between 3D Macro Sandtable & Close-Up 3D Diorama!) */}
      <div className="stage-canvas-layer">
        {playerRole === 'COMMANDER' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              visibility: isCmdMacroView ? 'visible' : 'hidden',
              pointerEvents: isCmdMacroView ? 'auto' : 'none',
              zIndex: isCmdMacroView ? 2 : 1
            }}
          >
            <CommanderMacroMap
              gameStateData={gameStateData}
              pendingFacility={pendingFacility}
              pendingCrisisDeployment={cmd.pendingCrisisDeployment}
              onPlaceFacility={handleMacroFacilityPlace}
              onPlaceCrisisMarker={(pt) => gameState.placeCrisisMarker(pt)}
              onSwitchTo3D={() => {
                soundEngine.playTap();
                gameState.toggleCommanderMacroMap(false);
              }}
              rightControlsTop={(eventBanner ? 156 : 104) + (chainMode?.active ? 28 : 0)}
              paused={!isCmdMacroView}
            />
          </div>
        )}

        {(playerRole !== 'COMMANDER' || cmd.phase === 'OPS') && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              visibility: isCmdMacroView ? 'hidden' : 'visible',
              pointerEvents: isCmdMacroView ? 'none' : 'auto',
              zIndex: isCmdMacroView ? 1 : 2
            }}
          >
            <Hsinchu3DStage
              gameStateData={gameStateData}
              selectedPatientId={selectedPatientId}
              onPatientSelect={(pid) => {
                soundEngine.playTap();
                setSelectedPatientId(pid);
                setPanelOpen(true);
              }}
              onMegaphoneClick={
                playerRole === 'TRIAGE' || playerRole === 'COMMANDER'
                  ? () => gameState.processActionChecklist('action_megaphone')
                  : null
              }
              rightControlsTop={(eventBanner ? 156 : 104) + (chainMode?.active ? 28 : 0)}
              paused={isCmdMacroView}
            />
            {playerRole === 'COMMANDER' && cmd.phase === 'OPS' && !isCmdMacroView && (
              <CommanderMiniMapPiP
                gameStateData={gameStateData}
                onReturnToMacro={() => {
                  soundEngine.playTap();
                  gameState.toggleCommanderMacroMap(true);
                }}
                topOffset={(eventBanner ? 156 : 104) + (chainMode?.active ? 28 : 0)}
              />
            )}
          </div>
        )}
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
            {/* CHAIN Mode 4-Act Progress Ribbon (Visible Only in Flagship 4-Act Relay Mode) */}
            {chainMode?.active && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.35rem',
                  paddingBottom: '0.26rem',
                  borderBottom: '1px solid rgba(251, 146, 60, 0.28)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.24rem', flex: 1 }}>
                  {['1.指揮', '2.檢傷', '3.處置', '4.後送'].map((lbl, idx) => {
                    const actNum = idx + 1;
                    const done = actNum < chainMode.act;
                    const active = actNum === chainMode.act;
                    return (
                      <span
                        key={lbl}
                        style={{
                          flex: 1,
                          textAlign: 'center',
                          padding: '2px 3px',
                          borderRadius: '6px',
                          fontSize: '0.6rem',
                          fontWeight: 900,
                          backgroundColor: active
                            ? 'rgba(234, 88, 12, 0.88)'
                            : done
                              ? 'rgba(22, 163, 74, 0.28)'
                              : 'rgba(255,255,255,0.06)',
                          color: active ? '#ffffff' : done ? '#86efac' : 'var(--hud-text-dim)'
                        }}
                      >
                        {done ? `✓${lbl}` : lbl}
                      </span>
                    );
                  })}
                </div>

                <span className="ah-num" style={{ fontSize: '0.68rem', fontWeight: 900, color: '#fdba74', whiteSpace: 'nowrap' }}>
                  本幕 {chainMode.actTimeLeft}s
                </span>

                {chainMode.act >= 2 && chainMode.act < 4 && (
                  <button
                    type="button"
                    onClick={() => gameState.advanceChainAct(true)}
                    className="ah-btn"
                    style={{
                      padding: '2px 7px',
                      fontSize: '0.62rem',
                      backgroundColor: 'rgba(251, 146, 60, 0.24)',
                      color: '#fdba74',
                      border: '1px solid rgba(251, 146, 60, 0.5)'
                    }}
                  >
                    下一幕 ▶
                  </button>
                )}
              </div>
            )}

            {/* Row 1: Clock + Live Ambulance Strip + Role/Score + Audio + Help */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem', minWidth: 0 }}>
                <span
                  className="ah-num"
                  style={{
                    fontSize: '1.12rem',
                    fontWeight: 900,
                    lineHeight: 1,
                    color:
                      isCmdSetup
                        ? cmd.setupTimeLeft !== null && cmd.setupTimeLeft <= 12
                          ? '#f87171'
                          : '#fde047'
                        : timeLeft <= 30
                          ? '#f87171'
                          : 'var(--hud-text)'
                  }}
                >
                  {isCmdSetup
                    ? cmd.setupTimeLeft !== null
                      ? `建置 ${cmd.setupTimeLeft}s`
                      : `建置 ${cmd.setupElapsedSec || 0}s`
                    : `${Math.floor(timeLeft / 60)}:${(timeLeft % 60).toString().padStart(2, '0')}`}
                </span>

                {surgeWave > 0 && (
                  <span
                    className="ah-num"
                    style={{
                      padding: '1px 5px',
                      borderRadius: '6px',
                      backgroundColor: 'rgba(234, 88, 12, 0.26)',
                      color: '#fdba74',
                      border: '1px solid rgba(251, 146, 60, 0.45)',
                      fontSize: '0.62rem',
                      fontWeight: 900,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    ⚡W{surgeWave}
                  </span>
                )}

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
                      <span className="ah-num" style={{ fontSize: '0.7rem', fontWeight: 900, color: '#7dd3fc', whiteSpace: 'nowrap' }}>
                        {isCmdSetup ? cmdSite.shortSite : `已設 ${cmdPlacedCount}/3`}
                      </span>
                      {!isCmdSetup && (
                        <span className="ah-num" style={{ fontSize: '0.68rem', fontWeight: 900, color: '#fde047', whiteSpace: 'nowrap' }}>
                          💨{getWindCompassLabel(cmd.currentWindDeg ?? 45)}
                        </span>
                      )}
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

                <AudioControlPill compact />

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

            {playerRole === 'COMMANDER' && isCmdSetup && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', fontSize: '0.66rem', fontWeight: 800 }}>
                {isTrainDiff ? (
                  <div className="no-scrollbar" style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', overflowX: 'auto' }}>
                    <span style={{ color: cmdPlacements.icp ? '#4ade80' : '#fde047' }}>{cmdPlacements.icp ? '✓' : '1.'}C指揮</span>
                    <span style={{ color: cmd.methaneReport?.submitted ? '#4ade80' : 'var(--hud-text-dim)' }}>{cmd.methaneReport?.submitted ? '✓' : '2.'}C初報</span>
                    {cmdSite.requiresDecon && (
                      <span style={{ color: cmdPlacements.decon ? '#4ade80' : '#fb923c' }}>{cmdPlacements.decon ? '✓' : '3.'}S除污</span>
                    )}
                    <span style={{ color: cmdPlacements.treatment ? '#4ade80' : 'var(--hud-text-dim)' }}>{cmdPlacements.treatment ? '✓' : '4.'}T處置</span>
                    <span style={{ color: cmdPlacements.staging ? '#4ade80' : 'var(--hud-text-dim)' }}>{cmdPlacements.staging ? '✓' : '5.'}T集結</span>
                  </div>
                ) : (
                  <span style={{ color: 'var(--hud-text-dim)' }}>
                    階段 1 到場偵查（0 傷患）— 判讀風向與地形後自主設站與初報
                  </span>
                )}
                <span className="ah-num" style={{ color: '#7dd3fc', whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {cmd.weatherPreset?.label || ''}
                </span>
              </div>
            )}

            {playerRole === 'COMMANDER' && !isCmdSetup && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.68rem', fontWeight: 800 }}>
                <span className="ah-num" style={{ color: 'var(--hud-text-dim)', whiteSpace: 'nowrap' }}>
                  人力 檢<strong style={{ color: 'var(--hud-text)' }}>{staffAlloc.triage}</strong>/處<strong style={{ color: 'var(--hud-text)' }}>{staffAlloc.treatment}</strong>/運<strong style={{ color: 'var(--hud-text)' }}>{staffAlloc.transport}</strong>
                </span>
                <div style={{ flex: 1, height: '6px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.max(12, Math.round((cmdPlacedCount / 3) * 100))}%`,
                      height: '100%',
                      borderRadius: '999px',
                      backgroundColor: cmdBottleneck ? '#ef4444' : cmdPlacedCount >= 3 ? '#4ade80' : '#facc15',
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

          {/* Commander Crisis Manual Deployment Hint Pill */}
          {!pendingFacility && playerRole === 'COMMANDER' && cmd.pendingCrisisDeployment && (
            <div
              className="hud-interactive anim-slide-up"
              style={{
                alignSelf: 'center',
                backgroundColor: 'rgba(220,38,38,0.95)',
                color: '#ffffff',
                border: '1.5px solid #fde047',
                borderRadius: '999px',
                padding: '0.36rem 0.85rem',
                fontSize: '0.75rem',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                boxShadow: '0 4px 18px rgba(220,38,38,0.45)'
              }}
            >
              <span>
                📍 請指揮官點選巨觀地圖部署【{cmd.pendingCrisisDeployment.icon} {cmd.pendingCrisisDeployment.label}】— {cmd.pendingCrisisDeployment.hint}
              </span>
            </div>
          )}

          {/* Facility Placement Hint Pill */}
          {pendingFacility && (
            <div
              className="hud-interactive anim-slide-up"
              style={{
                alignSelf: 'center',
                backgroundColor: 'rgba(234,179,8,0.94)',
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
                📍 請直接點擊俯視地圖設置【{facilityLabelMap[pendingFacility] || pendingFacility}】
              </span>
              <button
                type="button"
                onClick={() => setPendingFacility(null)}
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
                  pendingFacility={pendingFacility}
                  setPendingFacility={setPendingFacility}
                  onOpenMethane={() => setShowMethaneModal(true)}
                />
              )}
            </div>
          )}

          {/* Persistent Ultra-Compact Bottom Translucent Color Quick-Select Bar (Hidden in Commander Stage 1 where 0 patients exist!) */}
          {!isCmdSetup && (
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
          )}
        </div>
      </div>

      {/* Commander 119 METHANE Initial Report Modal */}
      {showMethaneModal && (
        <MethaneReportModal
          gameStateData={gameStateData}
          onSubmit={(payload) => gameState.submitMethaneReport(payload)}
          onClose={() => setShowMethaneModal(false)}
        />
      )}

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

      {/* Cinematic CHAIN Mode Act-Transition Fanfare Banner */}
      {chainMode?.banner && (
        <div
          className="anim-slide-up"
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: 75,
            width: 'min(90vw, 420px)',
            padding: '1rem 1.2rem',
            borderRadius: '18px',
            background: 'linear-gradient(135deg, rgba(15,23,42,0.94), rgba(30,41,59,0.94))',
            border: '2px solid #fb923c',
            boxShadow: '0 20px 50px rgba(0,0,0,0.65), 0 0 28px rgba(251,146,60,0.35)',
            textAlign: 'center',
            pointerEvents: 'none'
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 900, letterSpacing: '0.12em', color: '#fdba74', marginBottom: '4px' }}>
            🔥 全災害四職接力戰役 ・ ACT {chainMode.banner.act} / 4
          </div>
          <div style={{ fontSize: '1.18rem', fontWeight: 900, color: '#ffffff', marginBottom: '6px' }}>
            {chainMode.banner.title}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#cbd5e1', lineHeight: 1.45, fontWeight: 600 }}>
            {chainMode.banner.subtitle}
          </div>
        </div>
      )}

      {showManual && <GameManualModal onClose={() => setShowManual(false)} />}
    </div>
  );
}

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
  Maximize2,
  Minimize2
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

function CommanderControlsDock({ gameStateData, pendingAction, setPendingAction }) {
  const { isPro, copy } = useSkin();
  const {
    actionChecklist = {},
    skillsCooldown = {},
    staffAllocation = { triage: 2, treatment: 2, transport: 2, totalPool: 6 }
  } = gameStateData;

  const handleFacilityBtn = (actionId) => {
    if (actionId === 'action_request_als') {
      gameState.requestMutualAidFleet();
      return;
    }
    const def = expectedActionsData.find((a) => a.id === actionId);
    if (!def) return;
    if (def.requiresPlacement) {
      setPendingAction(pendingAction?.id === def.id ? null : def);
    } else {
      gameState.processActionChecklist(actionId);
    }
  };

  const tacticalButtons = [
    { id: 'action_icp', icon: Flag, label: isPro ? '指揮站 ICP' : '指揮帳篷' },
    { id: 'action_setup_treatment', icon: HeartPulse, label: isPro ? '處置區' : '急救區' },
    { id: 'action_setup_staging', icon: Truck, label: isPro ? '集結區' : '救護車區' },
    { id: 'action_request_als', icon: Radio, label: isPro ? '呼叫竹縣/苗栗支援' : '叫竹縣/苗栗支援', cdKey: 'req_als' },
    { id: 'action_hospital_comms', icon: PhoneCall, label: isPro ? '五院 333 擴床' : '通知醫院加床', cdKey: 'hosp_comms' }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto', padding: '0.7rem 0.85rem calc(0.85rem + env(safe-area-inset-bottom, 0px))', gap: '0.75rem', backgroundColor: 'var(--bg-app)' }}>
      {/* Tactical Deployment Strip */}
      <div>
        <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-dim)', marginBottom: '0.4rem' }}>
          {isPro ? '戰術設施與跨縣市聯防指令' : '救援設施與跨縣市支援指令'}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {tacticalButtons.map((btn) => {
            const IconComp = btn.icon;
            const done = Boolean(actionChecklist[btn.id]) && !btn.cdKey;
            const cd = btn.cdKey ? skillsCooldown[btn.cdKey] || 0 : 0;
            const isPlacing = pendingAction?.id === btn.id;

            return (
              <button
                key={btn.id}
                type="button"
                disabled={cd > 0}
                onClick={() => handleFacilityBtn(btn.id)}
                className="ah-btn"
                style={{
                  padding: '0.45rem 0.72rem',
                  fontSize: '0.75rem',
                  backgroundColor: isPlacing
                    ? 'var(--color-yellow)'
                    : done
                      ? 'rgba(22,163,74,0.16)'
                      : 'var(--bg-card)',
                  color: isPlacing ? '#111' : done ? 'var(--color-green)' : 'var(--text-main)',
                  border: `1.5px solid ${done ? 'var(--color-green)' : 'var(--border-main)'}`
                }}
              >
                <IconComp size={14} />
                <span>{cd > 0 ? `${btn.label} (${cd}s)` : `${done ? '✓ ' : ''}${btn.label}`}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Manpower Allocation */}
      <div className="ah-card" style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem', fontWeight: 900 }}>
          <span style={{ color: 'var(--accent)' }}>{copy.commander.allocTitle}</span>
          <span className="ah-num" style={{ color: 'var(--text-dim)' }}>
            總小隊 {staffAllocation.totalPool}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
          {['triage', 'treatment', 'transport'].map((gKey) => {
            const gCopy = copy.commander.groups[gKey];
            const val = staffAllocation[gKey] || 0;
            return (
              <div
                key={gKey}
                style={{
                  padding: '0.55rem 0.45rem',
                  borderRadius: 'var(--radius-btn)',
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <span style={{ fontSize: '0.74rem', fontWeight: 800, textAlign: 'center' }}>{gCopy.name}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <button
                    type="button"
                    disabled={val <= 0}
                    onClick={() => gameState.adjustStaffAllocation(gKey, -1)}
                    className="ah-btn"
                    style={{
                      width: '32px',
                      height: '32px',
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <Minus size={14} />
                  </button>
                  <span className="ah-num" style={{ fontSize: '1.1rem', fontWeight: 900, minWidth: '18px', textAlign: 'center', color: 'var(--accent)' }}>
                    {val}
                  </span>
                  <button
                    type="button"
                    onClick={() => gameState.adjustStaffAllocation(gKey, 1)}
                    className="ah-btn"
                    style={{
                      width: '32px',
                      height: '32px',
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-fg)'
                    }}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function CommandCenterUI() {
  const { isPro, copy } = useSkin();
  const [gameStateData, setGameStateData] = useState(gameState.getState());
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [showManual, setShowManual] = useState(false);
  const [full3DMode, setFull3DMode] = useState(false);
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
    const id = setTimeout(() => setEventBanner(null), 4400);
    return () => clearTimeout(id);
  }, [eventBanner]);

  const {
    score,
    timeLeft,
    combo = 0,
    playerRole = 'TRIAGE',
    manpower = { parkedCars: 0, onSceneEmts: 2, neededEmts: 0, isShortage: false },
    activeCrisis
  } = gameStateData;

  const roleCopy = copy.roles[playerRole] || copy.roles.TRIAGE;
  const RoleIcon = ROLE_ICON[playerRole] || ScanEye;

  const handle3DZonePlacement = (coords) => {
    if (!pendingAction) return;
    const dist = Math.sqrt(Math.pow(coords.x - 50, 2) + Math.pow(coords.y - 50, 2));
    let zone = 'cold';
    if (dist < 16) zone = 'hot';
    else if (dist < 34) zone = 'warm';
    const bonus = pendingAction.zoneRule?.[zone] || 150;
    gameState.processActionChecklist(pendingAction.id, bonus, coords);
    setPendingAction(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', overflow: 'hidden', backgroundColor: 'var(--bg-app)' }}>
      {/* Top Translucent Command & Coupled Resource HUD */}
      <header
        style={{
          backgroundColor: 'var(--bg-header)',
          borderBottom: '1px solid var(--border-subtle)',
          padding: '0.45rem 0.75rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.45rem',
          flexShrink: 0,
          zIndex: 45
        }}
      >
        {/* Left: Role + Clock + Score + Coupled Cars & EMTs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.28rem',
              padding: '2px 8px',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              fontSize: '0.73rem',
              fontWeight: 900
            }}
          >
            <RoleIcon size={13} />
            {roleCopy.name}
          </span>

          <div
            className="ah-num"
            style={{
              fontSize: '1.1rem',
              fontWeight: 900,
              color: timeLeft <= 30 ? 'var(--color-red)' : 'var(--timer-color)'
            }}
          >
            {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
          </div>

          <span
            className="ah-num"
            style={{
              padding: '2px 7px',
              borderRadius: '6px',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.72rem',
              fontWeight: 800,
              color: 'var(--text-main)'
            }}
          >
            🚑 在場 {manpower.parkedCars} 台
          </span>

          <span
            className="ah-num"
            style={{
              padding: '2px 7px',
              borderRadius: '6px',
              backgroundColor: manpower.isShortage ? 'rgba(239,68,68,0.18)' : 'var(--bg-surface)',
              border: `1px solid ${manpower.isShortage ? 'var(--color-red)' : 'var(--border-subtle)'}`,
              fontSize: '0.72rem',
              fontWeight: 800,
              color: manpower.isShortage ? 'var(--color-red)' : 'var(--color-green)'
            }}
          >
            👨‍⚕️ 救護員 {manpower.onSceneEmts}（需 {manpower.neededEmts}）
          </span>

          <span className="ah-num" style={{ fontSize: '0.82rem', fontWeight: 900 }}>
            {score.toLocaleString()}分
          </span>

          {combo >= 2 && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
                padding: '2px 6px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'rgba(234,179,8,0.18)',
                color: isPro ? '#fde047' : '#b45309',
                fontSize: '0.7rem',
                fontWeight: 900
              }}
            >
              <Flame size={11} /> x{combo}
            </span>
          )}
        </div>

        {/* Right: Expand 3D View + Skin Switch + Help */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <button
            type="button"
            onClick={() => setFull3DMode((v) => !v)}
            className="ah-btn mobile-only"
            title="展開／收合全景 3D 現場"
            style={{
              padding: '0.3rem 0.55rem',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--accent)',
              border: '1.5px solid var(--border-subtle)',
              fontSize: '0.72rem'
            }}
          >
            {full3DMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{full3DMode ? '操作艙' : '全景3D'}</span>
          </button>

          <SkinSwitchPill />

          <button
            type="button"
            onClick={() => setShowManual(true)}
            className="ah-btn"
            style={{
              padding: '0.32rem 0.48rem',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
              border: '1.5px solid var(--border-subtle)'
            }}
          >
            <BookOpen size={15} />
          </button>
        </div>
      </header>

      {/* Deduplicated Single-Slot Radio / Causal Coaching Toast */}
      {eventBanner && (
        <div
          onClick={() => setEventBanner(null)}
          className="anim-slide-up"
          style={{
            backgroundColor:
              eventBanner.type === 'PENALTY'
                ? 'rgba(220,38,38,0.95)'
                : eventBanner.type === 'WARNING'
                  ? 'rgba(217,119,6,0.95)'
                  : isPro
                    ? 'rgba(8,145,178,0.94)'
                    : 'rgba(234,88,12,0.95)',
            color: '#ffffff',
            padding: '0.42rem 0.85rem',
            fontSize: '0.76rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
            cursor: 'pointer',
            flexShrink: 0,
            zIndex: 44
          }}
        >
          <div style={{ lineHeight: 1.35 }}>
            <strong style={{ marginRight: '0.4rem' }}>
              📻 {isPro ? eventBanner.name : (eventBanner.publicName || eventBanner.name)}:
            </strong>
            <span>{isPro ? eventBanner.description : (eventBanner.publicDescription || eventBanner.description)}</span>
          </div>
          <X size={14} style={{ flexShrink: 0 }} />
        </div>
      )}

      {/* Responsive Split: Real 3D Hsinchu Stage (Top on Mobile / Left on Desktop) + Role Dock */}
      <div className="hsinchu-3d-layout" style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative', minHeight: 0 }}>
        {/* 3D Hsinchu Stage Protagonist */}
        <div
          className="stage-pane"
          style={{
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          {pendingAction && (
            <div
              style={{
                position: 'absolute',
                bottom: '12px',
                left: '50%',
                transform: 'translateX(-50%)',
                backgroundColor: 'var(--bg-card)',
                border: '2px solid var(--color-yellow)',
                borderRadius: 'var(--radius-card)',
                padding: '0.45rem 0.85rem',
                zIndex: 35,
                fontSize: '0.76rem',
                fontWeight: 900
              }}
            >
              請點擊 3D 地面設置【{(copy.actions[pendingAction.id] || pendingAction).title}】
            </div>
          )}

          <Hsinchu3DStage
            gameStateData={gameStateData}
            selectedPatientId={selectedPatientId}
            onPatientSelect={(pid) => {
              setSelectedPatientId(pid);
              if (full3DMode) setFull3DMode(false);
            }}
            onMapZoneClick={pendingAction ? handle3DZonePlacement : null}
            onMegaphoneClick={() => gameState.processActionChecklist('action_megaphone')}
            compactMobile={true}
          />
        </div>

        {/* Role Control Dock (Bottom on Mobile, Right Sidebar on Desktop) */}
        {!full3DMode && (
          <div className="dock-pane">
            {playerRole === 'TRIAGE' && (
              <TriagePhaseUI selectedPatientId={selectedPatientId} setSelectedPatientId={setSelectedPatientId} />
            )}
            {playerRole === 'TREATMENT' && <TreatmentUI />}
            {playerRole === 'TRANSPORT' && (
              <TransportUI selectedPatientId={selectedPatientId} setSelectedPatientId={setSelectedPatientId} />
            )}
            {playerRole === 'COMMANDER' && (
              <CommanderControlsDock
                gameStateData={gameStateData}
                pendingAction={pendingAction}
                setPendingAction={setPendingAction}
              />
            )}
          </div>
        )}

        {/* Commander Crisis Decision Modal */}
        {activeCrisis && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'var(--bg-overlay)',
              backdropFilter: 'blur(5px)',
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
                maxWidth: '480px',
                width: '100%',
                padding: '1.1rem',
                border: '2px solid var(--color-red)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem'
              }}
            >
              <div style={{ fontSize: '0.76rem', fontWeight: 900, color: 'var(--color-red)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <AlertTriangle size={16} />
                <span>{copy.commander.crisisTitle}</span>
              </div>
              <h3 style={{ fontSize: '1.08rem', fontWeight: 900 }}>
                {isPro ? activeCrisis.name : (activeCrisis.publicName || activeCrisis.name)}
              </h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {isPro ? activeCrisis.description : (activeCrisis.publicDescription || activeCrisis.description)}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {activeCrisis.choices.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => gameState.resolveCrisis(idx)}
                    className="ah-btn"
                    style={{
                      width: '100%',
                      minHeight: '46px',
                      padding: '0.6rem 0.85rem',
                      backgroundColor: idx === 0 ? 'var(--accent)' : 'var(--bg-surface)',
                      color: idx === 0 ? 'var(--accent-fg)' : 'var(--text-main)',
                      border: '1.5px solid var(--border-main)',
                      fontSize: '0.82rem',
                      textAlign: 'left',
                      justifyContent: 'flex-start'
                    }}
                  >
                    {isPro ? ch.proLabel : ch.pubLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {showManual && <GameManualModal onClose={() => setShowManual(false)} />}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin } from '../theme/SkinContext';
import { HeartPulse, Activity, ShieldCheck, UserCheck, Droplets, Zap, ArrowUpCircle } from 'lucide-react';
import { LiveVitalWaveform } from '../components/SensoryVitalsWidget';

export default function TreatmentUI({ selectedPatientId, setSelectedPatientId }) {
  const { copy } = useSkin();
  const [gameStateData, setGameStateData] = useState(gameState.getState());

  useEffect(() => {
    const onStateUpdate = (newState) => setGameStateData(newState);
    globalEvents.on('STATE_UPDATE', onStateUpdate);
    return () => globalEvents.off('STATE_UPDATE', onStateUpdate);
  }, []);

  const { patients = [], emts = [], skillsCooldown = {} } = gameStateData;
  const kitCd = skillsCooldown.emergency_kit || 0;
  const searchCd = skillsCooldown.search_wave || 0;

  const activePatients = patients
    .filter((p) => !p.transported && !p.boardingVehicleId && (p.status === 'red' || p.status === 'yellow') && !p.assignedVehicleId)
    .sort((a, b) => {
      if (a.isStabilized !== b.isStabilized) return a.isStabilized ? 1 : -1;
      return (a.hp || 100) - (b.hp || 100);
    });

  const idleAlsCount = emts.filter((e) => e.status === 'idle' && e.type === 'ALS').length;
  const idleBlsCount = emts.filter((e) => e.status === 'idle' && e.type === 'BLS').length;

  // Focus currently selected Red/Yellow patient (or most urgent one automatically)
  const sel =
    activePatients.find((p) => p.id === selectedPatientId) ||
    activePatients[0] ||
    null;

  if (!sel) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
        <div style={{ fontSize: '0.76rem', color: 'var(--hud-text-dim)' }}>
          <HeartPulse size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '4px', color: 'var(--accent)' }} />
          {copy.treatment.emptyQueue}
        </div>
        <button
          type="button"
          disabled={searchCd > 0}
          onClick={() => gameState.requestMoreCasualties()}
          className="ah-btn"
          style={{
            padding: '0.38rem 0.68rem',
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
            fontSize: '0.74rem',
            flexShrink: 0
          }}
        >
          <Zap size={13} />
          <span>{searchCd > 0 ? `${searchCd}s` : '下一波'}</span>
        </button>
      </div>
    );
  }

  const hp = Math.max(0, Math.round(sel.hp ?? 100));
  const treatingEmt = emts.find((e) => e.patientId === sel.id);
  const tagColor = sel.status === 'red' ? '#dc2626' : '#eab308';
  const isYellowPatient = sel.status === 'yellow';
  const mentalLabel =
    sel.vitals.mentalRaw === 'unconscious'
      ? '昏迷'
      : sel.vitals.mentalRaw === 'confused_immobile'
        ? '混亂'
        : '清醒';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
      {/* Row 1: Compact Horizontal Red/Yellow Queue Pills + Idle EMT Count */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
        <div className="no-scrollbar" style={{ display: 'flex', gap: '0.26rem', overflowX: 'auto', flex: 1 }}>
          {activePatients.map((p) => {
            const isSel = p.id === sel.id;
            const isRed = p.status === 'red';
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPatientId?.(p.id)}
                className="ah-btn ah-num"
                style={{
                  flexShrink: 0,
                  padding: '0.22rem 0.48rem',
                  fontSize: '0.68rem',
                  backgroundColor: isRed ? 'rgba(220,38,38,0.82)' : 'rgba(202,138,4,0.85)',
                  color: '#ffffff',
                  outline: isSel ? '2px solid #ffffff' : 'none',
                  opacity: p.isStabilized ? 0.55 : 1
                }}
              >
                #{p.id} {Math.round(p.hp ?? 100)}%
              </button>
            );
          })}
        </div>

        <span className="ah-num" style={{ fontSize: '0.66rem', fontWeight: 800, color: 'var(--accent)', whiteSpace: 'nowrap', flexShrink: 0 }}>
          <span style={{ color: '#fde047' }}>ALS:{idleAlsCount}</span> ・ <span style={{ color: '#7dd3fc' }}>BLS:{idleBlsCount}</span>
        </span>
      </div>

      {/* Row 2: Selected Patient Vitals + HP Bar */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.26rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', minWidth: 0 }}>
            <span
              style={{
                padding: '1px 6px',
                borderRadius: '6px',
                backgroundColor: tagColor,
                color: sel.status === 'yellow' ? '#111' : '#fff',
                fontSize: '0.66rem',
                fontWeight: 900,
                flexShrink: 0
              }}
            >
              {sel.status === 'red' ? '紅傷' : '黃傷'} #{sel.id}
            </span>
            <span
              style={{
                fontSize: '0.72rem',
                color: 'var(--hud-text-dim)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {sel.vitals.injuryPro}
            </span>
          </div>

          <div className="ah-num" style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', fontSize: '0.68rem', fontWeight: 800, flexShrink: 0, color: 'var(--hud-text)' }}>
            <LiveVitalWaveform resp={sel.vitals.resp} crt={sel.vitals.crt} mode="ecg" compact />
            <span>🫁{sel.vitals.resp}</span>
            <span>✋{sel.vitals.crt}s</span>
            <span>🧠{mentalLabel}</span>
            <span style={{ fontWeight: 900 }}>{hp}%</span>
          </div>
        </div>

        <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: '999px', overflow: 'hidden' }}>
          <div
            style={{
              width: `${hp}%`,
              height: '100%',
              backgroundColor: sel.isStabilized ? '#4ade80' : hp < 38 ? '#ef4444' : '#facc15',
              transition: 'width 0.25s ease'
            }}
          />
        </div>
      </div>

      {/* Row 3: Single-Row Hands-On Medical Actions */}
      {sel.isStabilized ? (
        <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#86efac', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <ShieldCheck size={15} />
          <span>{copy.treatment.stabilizedBadge}</span>
        </div>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
          {isYellowPatient && (
            <button
              type="button"
              onClick={() => gameState.upgradePatientToRed(sel.id)}
              className="ah-btn"
              style={{
                minHeight: '38px',
                padding: '0 0.5rem',
                backgroundColor: 'rgba(255,255,255,0.1)',
                color: 'var(--hud-text)',
                border: '1px solid var(--hud-border)',
                fontSize: '0.7rem'
              }}
            >
              <ArrowUpCircle size={13} />
              <span>改掛紅傷</span>
            </button>
          )}

          <button
            type="button"
            disabled={sel.vitals.airwayOpened}
            onClick={() => gameState.performPatientLSI(sel.id, 'airway')}
            className="ah-btn"
            style={{
              minHeight: '38px',
              padding: '0 0.46rem',
              backgroundColor: sel.vitals.airwayOpened ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)',
              color: sel.vitals.airwayOpened ? 'var(--hud-text-dim)' : 'var(--hud-text)',
              border: '1px solid var(--hud-border)',
              fontSize: '0.68rem'
            }}
          >
            {sel.vitals.airwayOpened ? '✓呼吸道' : '開呼吸道'}
          </button>

          <button
            type="button"
            disabled={sel.vitals.tourniquetApplied || sel.vitals.tourniquetAttemptedUnneeded}
            onClick={() => gameState.performPatientLSI(sel.id, 'tourniquet')}
            className="ah-btn"
            style={{
              minHeight: '38px',
              padding: '0 0.44rem',
              backgroundColor:
                sel.vitals.tourniquetApplied || sel.vitals.tourniquetAttemptedUnneeded
                  ? 'rgba(255,255,255,0.05)'
                  : 'rgba(255,255,255,0.1)',
              color:
                sel.vitals.tourniquetApplied || sel.vitals.tourniquetAttemptedUnneeded
                  ? 'var(--hud-text-dim)'
                  : 'var(--hud-text)',
              border: '1px solid var(--hud-border)',
              fontSize: '0.67rem'
            }}
          >
            {sel.vitals.tourniquetApplied || sel.vitals.tourniquetAttemptedUnneeded ? '✓四肢止血帶' : '四肢止血帶'}
          </button>

          <button
            type="button"
            disabled={sel.vitals.pressureDressingApplied || sel.vitals.pressureAttemptedUnneeded}
            onClick={() => gameState.performPatientLSI(sel.id, 'pressure')}
            className="ah-btn"
            style={{
              minHeight: '38px',
              padding: '0 0.44rem',
              backgroundColor:
                sel.vitals.pressureDressingApplied || sel.vitals.pressureAttemptedUnneeded
                  ? 'rgba(255,255,255,0.05)'
                  : 'rgba(255,255,255,0.1)',
              color:
                sel.vitals.pressureDressingApplied || sel.vitals.pressureAttemptedUnneeded
                  ? 'var(--hud-text-dim)'
                  : 'var(--hud-text)',
              border: '1px solid var(--hud-border)',
              fontSize: '0.67rem'
            }}
          >
            {sel.vitals.pressureDressingApplied || sel.vitals.pressureAttemptedUnneeded ? '✓加壓／胸封' : '加壓／胸封'}
          </button>

          <button
            type="button"
            disabled={kitCd > 0}
            onClick={() => gameState.applyEmergencyKit(sel.id)}
            className="ah-btn"
            style={{
              minHeight: '38px',
              padding: '0 0.5rem',
              backgroundColor: kitCd > 0 ? 'rgba(255,255,255,0.06)' : 'var(--accent-soft)',
              color: kitCd > 0 ? 'var(--hud-text-dim)' : 'var(--accent)',
              border: '1px solid var(--hud-border)',
              fontSize: '0.7rem'
            }}
          >
            <Droplets size={13} />
            <span>{kitCd > 0 ? `${kitCd}s` : '輸液+30%'}</span>
          </button>

          {treatingEmt ? (
            <button
              type="button"
              onClick={() => gameState.unassignEmt(treatingEmt.id)}
              className="ah-btn"
              style={{
                flex: 1,
                minHeight: '38px',
                backgroundColor: 'rgba(255,255,255,0.1)',
                color: treatingEmt.type === 'ALS' ? '#fde047' : '#7dd3fc',
                border: `1px solid ${treatingEmt.type === 'ALS' ? '#facc15' : '#38bdf8'}`,
                fontSize: '0.72rem'
              }}
            >
              <Activity size={13} className="anim-soft-pulse" />
              <span>{copy.treatment.treatingBadge(treatingEmt.id)}</span>
            </button>
          ) : (
            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.28rem', minWidth: '148px' }}>
              <button
                type="button"
                disabled={idleAlsCount === 0}
                onClick={() => gameState.assignEmtByType(sel.id, 'ALS')}
                className="ah-btn"
                style={{
                  minHeight: '42px',
                  padding: '0 0.4rem',
                  backgroundColor: idleAlsCount > 0 ? '#d97706' : 'rgba(255,255,255,0.06)',
                  color: idleAlsCount > 0 ? '#ffffff' : 'var(--hud-text-dim)',
                  fontSize: '0.74rem'
                }}
              >
                <UserCheck size={13} />
                <span>派 ALS ({idleAlsCount})</span>
              </button>
              <button
                type="button"
                disabled={idleBlsCount === 0}
                onClick={() => gameState.assignEmtByType(sel.id, 'BLS')}
                className="ah-btn"
                style={{
                  minHeight: '42px',
                  padding: '0 0.4rem',
                  backgroundColor: idleBlsCount > 0 ? '#0284c7' : 'rgba(255,255,255,0.06)',
                  color: idleBlsCount > 0 ? '#ffffff' : 'var(--hud-text-dim)',
                  fontSize: '0.74rem'
                }}
              >
                <UserCheck size={13} />
                <span>派 BLS ({idleBlsCount})</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin } from '../theme/SkinContext';
import { HeartPulse, Activity, ShieldCheck, UserCheck, Droplets, Zap, ArrowUpCircle } from 'lucide-react';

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

  const idleEmtsCount = emts.filter((e) => e.status === 'idle').length;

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
  const showUpgradeAlert = sel.status === 'yellow' && sel.trueTriageStatus === 'red';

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

        <span className="ah-num" style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--accent)', whiteSpace: 'nowrap', flexShrink: 0 }}>
          待命 EMT {idleEmtsCount}/{emts.length}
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

          <div className="ah-num" style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', fontSize: '0.68rem', fontWeight: 800, flexShrink: 0 }}>
            <span style={{ color: sel.vitals.resp === 0 || sel.vitals.resp > 30 ? '#fca5a5' : 'var(--hud-text-dim)' }}>
              🫁{sel.vitals.resp}
            </span>
            <span style={{ color: sel.vitals.crt > 2.0 ? '#fca5a5' : 'var(--hud-text-dim)' }}>
              ✋{sel.vitals.crt}s
            </span>
            <span style={{ color: hp < 40 ? '#f87171' : 'var(--hud-text)', fontWeight: 900 }}>
              HP {hp}%
            </span>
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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.32rem' }}>
          {showUpgradeAlert && (
            <button
              type="button"
              onClick={() => gameState.upgradePatientToRed(sel.id)}
              className="ah-btn"
              style={{
                minHeight: '38px',
                padding: '0 0.55rem',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontSize: '0.72rem'
              }}
            >
              <ArrowUpCircle size={13} />
              <span>惡化改紅 +150</span>
            </button>
          )}

          {sel.vitals.resp === 0 && !sel.vitals.airwayOpened && (
            <button
              type="button"
              onClick={() => gameState.performPatientLSI(sel.id, 'airway')}
              className="ah-btn"
              style={{ minHeight: '38px', padding: '0 0.55rem', backgroundColor: '#dc2626', color: '#fff', fontSize: '0.72rem' }}
            >
              {copy.triage.lsiAirwayBtn}
            </button>
          )}

          {sel.vitals.hasMassiveBleed && !sel.vitals.tourniquetApplied && (
            <button
              type="button"
              onClick={() => gameState.performPatientLSI(sel.id, 'tourniquet')}
              className="ah-btn"
              style={{ minHeight: '38px', padding: '0 0.55rem', backgroundColor: '#ea580c', color: '#fff', fontSize: '0.72rem' }}
            >
              {copy.triage.lsiTourniquetBtn}
            </button>
          )}

          <button
            type="button"
            disabled={kitCd > 0}
            onClick={() => gameState.applyEmergencyKit(sel.id)}
            className="ah-btn"
            style={{
              minHeight: '38px',
              padding: '0 0.58rem',
              backgroundColor: kitCd > 0 ? 'rgba(255,255,255,0.06)' : 'var(--accent-soft)',
              color: kitCd > 0 ? 'var(--hud-text-dim)' : 'var(--accent)',
              border: '1px solid var(--hud-border)',
              fontSize: '0.72rem'
            }}
          >
            <Droplets size={13} />
            <span>{kitCd > 0 ? `${kitCd}s` : '+30% 急救包'}</span>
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
                color: 'var(--accent)',
                border: '1px solid var(--accent)',
                fontSize: '0.74rem'
              }}
            >
              <Activity size={13} className="anim-soft-pulse" />
              <span>{copy.treatment.treatingBadge(treatingEmt.id)}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={idleEmtsCount === 0}
              onClick={() => gameState.assignBestAvailableEmt(sel.id)}
              className="ah-btn"
              style={{
                flex: 1,
                minHeight: '38px',
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
                fontSize: '0.76rem'
              }}
            >
              <UserCheck size={14} />
              <span>
                {idleEmtsCount === 0
                  ? '救護員忙碌中'
                  : copy.treatment.assignBtn(emts.some((e) => e.status === 'idle' && e.type === 'ALS') ? 'ALS' : 'BLS')}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

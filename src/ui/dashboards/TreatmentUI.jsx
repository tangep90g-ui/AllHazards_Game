import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin } from '../theme/SkinContext';
import { HeartPulse, Activity, ShieldCheck, UserCheck, Droplets, Zap, ArrowUpCircle } from 'lucide-react';

export default function TreatmentUI() {
  const { isPro, copy } = useSkin();
  const [gameStateData, setGameStateData] = useState(gameState.getState());
  const [selectedEmtId, setSelectedEmtId] = useState(null);

  useEffect(() => {
    const onStateUpdate = (newState) => setGameStateData(newState);
    globalEvents.on('STATE_UPDATE', onStateUpdate);
    return () => globalEvents.off('STATE_UPDATE', onStateUpdate);
  }, []);

  const { patients, emts, skillsCooldown = {} } = gameStateData;
  const kitCd = skillsCooldown.emergency_kit || 0;
  const searchCd = skillsCooldown.search_wave || 0;

  const handleEmtTap = (emt) => {
    if (emt.status === 'busy') {
      gameState.unassignEmt(emt.id);
      setSelectedEmtId(null);
    } else {
      setSelectedEmtId(emt.id === selectedEmtId ? null : emt.id);
    }
  };

  const handleQuickTreat = (patientId) => {
    if (selectedEmtId) {
      gameState.assignEmt(selectedEmtId, patientId);
      setSelectedEmtId(null);
    } else {
      gameState.assignBestAvailableEmt(patientId);
    }
  };

  const activePatients = patients
    .filter((p) => !p.transported && (p.status === 'red' || p.status === 'yellow') && !p.assignedVehicleId)
    .sort((a, b) => {
      if (a.isStabilized !== b.isStabilized) return a.isStabilized ? 1 : -1;
      return (a.hp || 100) - (b.hp || 100);
    });

  const idleEmtsCount = emts.filter((e) => e.status === 'idle').length;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        maxWidth: '720px',
        margin: '0 auto',
        overflow: 'hidden'
      }}
    >
      {/* Top EMT Staff & Call-Next-Wave Strip */}
      <div style={{ padding: '0.65rem 0.9rem', backgroundColor: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 900, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <HeartPulse size={17} />
            <span>{copy.treatment.staffTitle}（待命 {idleEmtsCount}/{emts.length}）</span>
          </div>

          <button
            type="button"
            disabled={searchCd > 0}
            onClick={() => gameState.requestMoreCasualties()}
            className="ah-btn"
            style={{
              padding: '0.32rem 0.65rem',
              fontSize: '0.73rem',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--accent)',
              border: '1.5px solid var(--border-main)'
            }}
          >
            <Zap size={13} />
            <span>{searchCd > 0 ? `${searchCd}s` : copy.treatment.callNextWaveBtn}</span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '2px' }}>
          {emts.map((emt) => {
            const isSelected = selectedEmtId === emt.id;
            const isBusy = emt.status === 'busy';
            return (
              <button
                key={emt.id}
                type="button"
                onClick={() => handleEmtTap(emt)}
                className="ah-btn"
                style={{
                  flexShrink: 0,
                  flexDirection: 'column',
                  gap: '1px',
                  padding: '0.38rem 0.7rem',
                  backgroundColor: isSelected ? 'var(--accent)' : isBusy ? 'var(--bg-app)' : 'var(--bg-card)',
                  color: isSelected ? 'var(--accent-fg)' : isBusy ? 'var(--text-dim)' : 'var(--text-main)',
                  border: `1.5px solid ${isSelected ? 'var(--accent)' : isBusy ? 'var(--border-subtle)' : 'var(--border-main)'}`,
                  fontSize: '0.74rem'
                }}
              >
                <span style={{ fontWeight: 800 }}>
                  {isPro ? emt.id : (emt.type === 'ALS' ? `高級救護 ${emt.id.split('-')[1]}` : `一般救護 ${emt.id.split('-')[1]}`)}
                </span>
                <span style={{ fontSize: '0.63rem' }}>
                  {isBusy ? `搶救 #${emt.patientId} (${copy.treatment.recallBtn})` : '待命中'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Emergency Treatment Tent Bays */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '0.75rem 0.9rem calc(1rem + env(safe-area-inset-bottom, 0px))',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.7rem'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-dim)' }}>
            {copy.treatment.queueTitle(activePatients.length)}
          </span>
          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: kitCd > 0 ? 'var(--text-dim)' : 'var(--accent)' }}>
            {kitCd > 0 ? `💧 急救包補充中 (${kitCd}s)` : '💧 急救包就緒（點擊任一傷患立即 +30% 血量）'}
          </span>
        </div>

        {activePatients.length === 0 && (
          <div className="ah-card" style={{ padding: '1.6rem 1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.8rem' }}>
            <div style={{ color: 'var(--text-dim)', fontSize: '0.84rem' }}>{copy.treatment.emptyQueue}</div>
            <button
              type="button"
              disabled={searchCd > 0}
              onClick={() => gameState.requestMoreCasualties()}
              className="ah-btn"
              style={{
                padding: '0.65rem 1.2rem',
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
                fontSize: '0.84rem'
              }}
            >
              {copy.treatment.callNextWaveBtn}
            </button>
          </div>
        )}

        {activePatients.map((p) => {
          const hp = Math.max(0, Math.round(p.hp ?? 100));
          const treatingEmt = emts.find((e) => e.patientId === p.id);
          const tagColor = p.status === 'red' ? 'var(--color-red)' : 'var(--color-yellow)';
          // Suspect mis-triage or deterioration if tagged Yellow while trueTriageStatus is Red!
          const showUpgradeAlert = p.status === 'yellow' && p.trueTriageStatus === 'red';

          return (
            <div
              key={p.id}
              className="ah-card"
              style={{
                padding: '0.85rem',
                borderLeft: `5px solid ${p.isStabilized ? 'var(--color-green)' : tagColor}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: tagColor,
                      color: p.status === 'yellow' ? '#111' : '#fff',
                      fontSize: '0.72rem',
                      fontWeight: 900
                    }}
                  >
                    {p.status === 'red' ? (isPro ? 'RED 紅傷' : '紅牌') : (isPro ? 'YEL 黃傷' : '黃牌')}
                  </span>
                  <span style={{ fontWeight: 900, fontSize: '0.94rem' }}>#{p.id}</span>

                  {/* Vital Telemetry Chips so Treatment Officer can spot hidden Red symptoms! */}
                  <span className="ah-num" style={{ fontSize: '0.72rem', padding: '2px 6px', borderRadius: '4px', backgroundColor: 'var(--bg-surface)', color: p.vitals.resp === 0 || p.vitals.resp > 30 ? 'var(--color-red)' : 'var(--text-secondary)', fontWeight: 800 }}>
                    🫁 {p.vitals.resp}/分
                  </span>
                  <span className="ah-num" style={{ fontSize: '0.72rem', padding: '2px 6px', borderRadius: '4px', backgroundColor: 'var(--bg-surface)', color: p.vitals.crt > 2.0 ? 'var(--color-red)' : 'var(--text-secondary)', fontWeight: 800 }}>
                    ✋ {p.vitals.crt}s
                  </span>
                </div>

                <span className="ah-num" style={{ fontSize: '0.84rem', fontWeight: 900, color: hp < 40 ? 'var(--color-red)' : 'var(--text-main)' }}>
                  HP {hp}%
                </span>
              </div>

              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {isPro ? p.vitals.injuryPro : p.vitals.injuryPublic}
              </div>

              {/* Upgrade Yellow -> Red Button when rookie AI under-triaged or patient deteriorated */}
              {showUpgradeAlert && !p.isStabilized && (
                <button
                  type="button"
                  onClick={() => gameState.upgradePatientToRed(p.id)}
                  className="ah-btn"
                  style={{
                    padding: '0.45rem 0.7rem',
                    backgroundColor: 'rgba(239, 68, 68, 0.16)',
                    color: 'var(--color-red)',
                    border: '1.5px solid var(--color-red)',
                    fontSize: '0.76rem'
                  }}
                >
                  <ArrowUpCircle size={15} />
                  <span>{copy.treatment.upgradeRedBtn}</span>
                </button>
              )}

              {/* HP Progress Bar */}
              <div style={{ width: '100%', height: '9px', backgroundColor: 'var(--bg-surface)', borderRadius: '999px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${hp}%`,
                    height: '100%',
                    backgroundColor: p.isStabilized ? 'var(--color-green)' : hp < 38 ? 'var(--color-red)' : 'var(--color-yellow)',
                    transition: 'width 0.3s ease'
                  }}
                />
              </div>

              {/* Hands-On Medical Interventions Row */}
              {p.isStabilized ? (
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--color-green)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <ShieldCheck size={16} />
                  <span>{copy.treatment.stabilizedBadge}</span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  {p.vitals.resp === 0 && !p.vitals.airwayOpened && (
                    <button
                      type="button"
                      onClick={() => gameState.performPatientLSI(p.id, 'airway')}
                      className="ah-btn"
                      style={{ minHeight: '40px', padding: '0 0.7rem', backgroundColor: 'var(--color-red)', color: '#fff', fontSize: '0.75rem' }}
                    >
                      {copy.triage.lsiAirwayBtn}
                    </button>
                  )}

                  {p.vitals.hasMassiveBleed && !p.vitals.tourniquetApplied && (
                    <button
                      type="button"
                      onClick={() => gameState.performPatientLSI(p.id, 'tourniquet')}
                      className="ah-btn"
                      style={{ minHeight: '40px', padding: '0 0.7rem', backgroundColor: isPro ? '#be123c' : '#ea580c', color: '#fff', fontSize: '0.75rem' }}
                    >
                      {copy.triage.lsiTourniquetBtn}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={kitCd > 0}
                    onClick={() => gameState.applyEmergencyKit(p.id)}
                    className="ah-btn"
                    style={{
                      minHeight: '40px',
                      padding: '0 0.7rem',
                      backgroundColor: kitCd > 0 ? 'var(--bg-surface)' : 'var(--accent-soft)',
                      color: kitCd > 0 ? 'var(--text-dim)' : 'var(--accent)',
                      border: '1.5px solid var(--border-main)',
                      fontSize: '0.75rem'
                    }}
                  >
                    <Droplets size={14} />
                    <span>{kitCd > 0 ? `${kitCd}s` : '+30% 急救包'}</span>
                  </button>

                  {treatingEmt ? (
                    <button
                      type="button"
                      onClick={() => gameState.unassignEmt(treatingEmt.id)}
                      className="ah-btn"
                      style={{
                        flex: 1,
                        minHeight: '40px',
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--accent)',
                        border: '1.5px solid var(--accent)',
                        fontSize: '0.76rem'
                      }}
                    >
                      <Activity size={14} className="anim-soft-pulse" />
                      <span>{copy.treatment.treatingBadge(treatingEmt.id)}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={idleEmtsCount === 0 && !selectedEmtId}
                      onClick={() => handleQuickTreat(p.id)}
                      className="ah-btn"
                      style={{
                        flex: 1,
                        minHeight: '40px',
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                        fontSize: '0.78rem'
                      }}
                    >
                      <UserCheck size={15} />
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
        })}
      </div>
    </div>
  );
}

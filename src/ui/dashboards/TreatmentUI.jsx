import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin } from '../theme/SkinContext';
import { HeartPulse, Activity, ShieldCheck, UserCheck, Droplets, Zap, ArrowUpCircle, Maximize2, Minimize2 } from 'lucide-react';
import { LiveVitalWaveform, InteractiveCrtPad } from '../components/SensoryVitalsWidget';
import VisualBodyTraumaDiagram from '../components/VisualBodyTraumaDiagram';

export default function TreatmentUI({ selectedPatientId, setSelectedPatientId }) {
  const { copy } = useSkin();
  const [gameStateData, setGameStateData] = useState(gameState.getState());
  // Default FULL visual-assessment mode (visual body diagram + live monitors + press-to-test CRT!)
  const [expandedInfo, setExpandedInfo] = useState(true);
  // Strictly hide numeric CRT until the officer physically presses & tests the fingertip pad!
  const [measuredCrtMap, setMeasuredCrtMap] = useState({});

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
      ? '叫喚無反應（昏迷）'
      : sel.vitals.mentalRaw === 'confused_immobile'
        ? '意識混亂・無法遵從指令'
        : '意識清醒・可遵從指令';

  const crtMeasureKey = `${sel.id}-${sel.vitals.crt}`;
  const measuredCrtVal = crtMeasureKey in measuredCrtMap ? measuredCrtMap[crtMeasureKey] : null;
  const handleCrtMeasured = (secVal) => {
    setMeasuredCrtMap((prev) => ({ ...prev, [crtMeasureKey]: secVal }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
      {/* Row 1: Compact Horizontal Red/Yellow Queue Pills + Idle EMT Count + Toggle */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.3rem' }}>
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

        <span className="ah-num" style={{ fontSize: '0.64rem', fontWeight: 800, color: 'var(--accent)', whiteSpace: 'nowrap', flexShrink: 0 }}>
          <span style={{ color: '#fde047' }}>ALS:{idleAlsCount}</span>・<span style={{ color: '#7dd3fc' }}>BLS:{idleBlsCount}</span>
        </span>

        <button
          type="button"
          onClick={() => setExpandedInfo((v) => !v)}
          className="ah-btn"
          title={expandedInfo ? '切換為精簡顯示' : '展開人形圖與完整實測面板'}
          style={{
            padding: '0.2rem 0.42rem',
            fontSize: '0.64rem',
            backgroundColor: expandedInfo ? 'rgba(255,255,255,0.12)' : 'rgba(56,189,248,0.18)',
            color: expandedInfo ? 'var(--hud-text-dim)' : '#7dd3fc',
            border: '1px solid var(--hud-border)',
            flexShrink: 0
          }}
        >
          {expandedInfo ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
          <span>{expandedInfo ? '精簡' : '完整圖'}</span>
        </button>
      </div>

      {/* Row 2: DEFAULT FULL Visual Body Diagram + Live ECG/Resp + Press-to-Test CRT (NO exam-card text!) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        {expandedInfo ? (
          <div
            className="anim-slide-up"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.38rem',
              padding: '0.45rem 0.5rem',
              borderRadius: 'var(--radius-btn)',
              backgroundColor: 'rgba(2, 6, 23, 0.58)',
              border: '1px solid rgba(56, 189, 248, 0.34)',
              maxHeight: '42dvh',
              overflowY: 'auto'
            }}
          >
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'stretch' }}>
              <VisualBodyTraumaDiagram patient={sel} />

              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.28rem' }}>
                {/* Patient Tag & Stability Header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                  <span
                    style={{
                      padding: '2px 7px',
                      borderRadius: '6px',
                      backgroundColor: tagColor,
                      color: sel.status === 'yellow' ? '#111' : '#fff',
                      fontSize: '0.68rem',
                      fontWeight: 900
                    }}
                  >
                    {sel.status === 'red' ? '紅傷' : '黃傷'} #{sel.id}
                  </span>
                  <span className="ah-num" style={{ fontSize: '0.76rem', fontWeight: 900, color: hp < 38 ? '#f87171' : '#f8fafc' }}>
                    HP {hp}%
                  </span>
                </div>

                {/* Live ECG & Respiration Waveforms */}
                <div
                  style={{
                    padding: '0.28rem 0.42rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(15, 23, 42, 0.78)',
                    border: '1px solid var(--hud-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.22rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                    <span style={{ fontSize: '0.6rem', fontWeight: 800, color: '#34d399' }}>ECG</span>
                    <LiveVitalWaveform resp={sel.vitals.resp} crt={sel.vitals.crt} mode="ecg" compact />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                    <span className="ah-num" style={{ fontSize: '0.6rem', fontWeight: 800, color: '#38bdf8' }}>
                      🫁{sel.vitals.resp}/分
                    </span>
                    <LiveVitalWaveform resp={sel.vitals.resp} crt={sel.vitals.crt} mode="resp" compact />
                  </div>
                </div>

                {/* Interactive CRT Pad (Strictly hidden until pressed!) */}
                <div
                  style={{
                    padding: '0.28rem 0.42rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(15, 23, 42, 0.78)',
                    border: '1px solid var(--hud-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.18rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.6rem', fontWeight: 800, color: '#f472b6' }}>✋ CRT 灌流</span>
                    <span className="ah-num" style={{ fontSize: '0.68rem', fontWeight: 900, color: measuredCrtVal === null ? 'var(--hud-text-dim)' : 'var(--hud-text)' }}>
                      {measuredCrtVal === null
                        ? '未測'
                        : measuredCrtVal === 0
                          ? '無回血'
                          : `${measuredCrtVal.toFixed(1)} 秒`}
                    </span>
                  </div>
                  <InteractiveCrtPad
                    crt={sel.vitals.crt}
                    resp={sel.vitals.resp}
                    patientId={crtMeasureKey}
                    initialMeasuredSec={measuredCrtVal}
                    onMeasured={handleCrtMeasured}
                  />
                </div>

                {/* Mental Response */}
                <div
                  style={{
                    padding: '0.26rem 0.42rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(15, 23, 42, 0.78)',
                    border: '1px solid var(--hud-border)',
                    fontSize: '0.68rem',
                    fontWeight: 900,
                    color: 'var(--hud-text)'
                  }}
                >
                  🧠 {mentalLabel}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem' }}>
              <span
                style={{
                  padding: '2px 6px',
                  borderRadius: '6px',
                  backgroundColor: tagColor,
                  color: sel.status === 'yellow' ? '#111' : '#fff',
                  fontSize: '0.68rem',
                  fontWeight: 900
                }}
              >
                {sel.status === 'red' ? '紅傷' : '黃傷'} #{sel.id}
              </span>
              <LiveVitalWaveform resp={sel.vitals.resp} crt={sel.vitals.crt} mode="ecg" compact />
            </div>

            <div className="ah-num" style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', fontSize: '0.68rem', fontWeight: 800, color: 'var(--hud-text)' }}>
              <span>🫁{sel.vitals.resp}</span>
              <span>✋{measuredCrtVal === null ? '未測' : `${measuredCrtVal.toFixed(1)}s`}</span>
              <span style={{ fontWeight: 900 }}>{hp}%</span>
            </div>
          </div>
        )}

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

      {/* Row 3: Hands-On Medical Actions (Unfiltered Neutral Options!) */}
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

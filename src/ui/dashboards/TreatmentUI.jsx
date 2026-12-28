import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin } from '../theme/SkinContext';
import { HeartPulse, Activity, ShieldCheck, UserCheck, Droplets, Zap, ArrowUpCircle, Maximize2, Minimize2 } from 'lucide-react';
import { LiveVitalWaveform, InteractiveCrtPad } from '../components/SensoryVitalsWidget';

export default function TreatmentUI({ selectedPatientId, setSelectedPatientId }) {
  const { copy } = useSkin();
  const [gameStateData, setGameStateData] = useState(gameState.getState());
  const [expandedInfo, setExpandedInfo] = useState(false);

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

      {/* Row 2: Selected Patient Vitals + Expandable Full Triage Data Panel + HP Bar */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.35rem' }}>
          <div
            onClick={() => setExpandedInfo((v) => !v)}
            style={{ display: 'flex', alignItems: 'flex-start', gap: '0.34rem', minWidth: 0, flex: 1, cursor: 'pointer' }}
          >
            <span
              style={{
                padding: '2px 6px',
                borderRadius: '6px',
                backgroundColor: tagColor,
                color: sel.status === 'yellow' ? '#111' : '#fff',
                fontSize: '0.68rem',
                fontWeight: 900,
                flexShrink: 0,
                marginTop: '1px'
              }}
            >
              {sel.status === 'red' ? '紅傷' : '黃傷'} #{sel.id}
            </span>
            <span
              style={{
                fontSize: expandedInfo ? '0.82rem' : '0.75rem',
                fontWeight: expandedInfo ? 800 : 600,
                color: expandedInfo ? 'var(--hud-text)' : 'var(--hud-text-dim)',
                lineHeight: 1.38,
                ...(expandedInfo
                  ? {}
                  : {
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden'
                    })
              }}
            >
              {sel.vitals.injuryPro}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setExpandedInfo((v) => !v)}
            className="ah-btn"
            title={expandedInfo ? '收合為精簡顯示' : '放大檢視完整檢傷與生命徵象資料'}
            style={{
              padding: '0.22rem 0.48rem',
              fontSize: '0.66rem',
              backgroundColor: expandedInfo ? 'var(--accent)' : 'rgba(56,189,248,0.16)',
              color: expandedInfo ? 'var(--accent-fg)' : '#7dd3fc',
              border: '1px solid rgba(56,189,248,0.42)',
              flexShrink: 0
            }}
          >
            {expandedInfo ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
            <span>{expandedInfo ? '精簡' : '放大資料'}</span>
          </button>
        </div>

        {expandedInfo ? (
          <div
            className="anim-slide-up"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.42rem',
              padding: '0.52rem 0.6rem',
              borderRadius: 'var(--radius-btn)',
              backgroundColor: 'rgba(2, 6, 23, 0.56)',
              border: '1px solid rgba(56, 189, 248, 0.36)',
              maxHeight: '40dvh',
              overflowY: 'auto'
            }}
          >
            {sel.vitals.traumaSymptomPro && (
              <div
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: '#e2e8f0',
                  padding: '0.3rem 0.48rem',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255,255,255,0.06)',
                  borderLeft: '3px solid var(--accent)',
                  lineHeight: 1.4
                }}
              >
                現場觀察徵象：{sel.vitals.traumaSymptomPro}
              </div>
            )}

            {/* Dual Live Medical Waveforms: ECG + Respiration */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#34d399' }}>ECG</span>
                <LiveVitalWaveform resp={sel.vitals.resp} crt={sel.vitals.crt} mode="ecg" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#38bdf8' }}>RESP</span>
                <LiveVitalWaveform resp={sel.vitals.resp} crt={sel.vitals.crt} mode="resp" />
              </div>
            </div>

            {/* Complete 2x2 Objective START Vitals Grid (Zero Diagnostic Hints!) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.36rem' }}>
              <div style={{ padding: '0.38rem 0.48rem', borderRadius: '8px', backgroundColor: 'rgba(15,23,42,0.72)', border: '1px solid var(--hud-border)' }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--accent)' }}>1. 行走能力</div>
                <div className="ah-num" style={{ fontSize: '0.8rem', fontWeight: 900, color: 'var(--hud-text)', marginTop: '2px' }}>
                  {sel.vitals.mentalRaw === 'obedient_walking' ? '可自行行走' : '無法行走'}
                </div>
              </div>

              <div style={{ padding: '0.38rem 0.48rem', borderRadius: '8px', backgroundColor: 'rgba(15,23,42,0.72)', border: '1px solid var(--hud-border)' }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--accent)' }}>2. 呼吸頻率</div>
                <div className="ah-num" style={{ fontSize: '0.8rem', fontWeight: 900, color: 'var(--hud-text)', marginTop: '2px' }}>
                  {sel.vitals.resp === 0 ? '0 次/分（無自發呼吸）' : `${sel.vitals.resp} 次/分`}
                  <span style={{ fontSize: '0.64rem', color: 'var(--hud-text-dim)', marginLeft: '4px' }}>
                    (初檢 {sel.vitals.initialResp})
                  </span>
                </div>
              </div>

              <div style={{ padding: '0.38rem 0.48rem', borderRadius: '8px', backgroundColor: 'rgba(15,23,42,0.72)', border: '1px solid var(--hud-border)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--accent)' }}>3. 循環灌流 (CRT)</div>
                <div className="ah-num" style={{ fontSize: '0.8rem', fontWeight: 900, color: 'var(--hud-text)' }}>
                  {sel.vitals.crt === 0 ? '無脈搏灌流' : `CRT ${sel.vitals.crt} 秒`}
                </div>
                <InteractiveCrtPad crt={sel.vitals.crt} resp={sel.vitals.resp} patientId={sel.id} />
              </div>

              <div style={{ padding: '0.38rem 0.48rem', borderRadius: '8px', backgroundColor: 'rgba(15,23,42,0.72)', border: '1px solid var(--hud-border)' }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 800, color: 'var(--accent)' }}>4. 意識狀態</div>
                <div style={{ fontSize: '0.8rem', fontWeight: 900, color: 'var(--hud-text)', marginTop: '2px', lineHeight: 1.3 }}>
                  {sel.vitals.mentalRaw === 'unconscious'
                    ? '昏迷無反應'
                    : sel.vitals.mentalRaw === 'confused_immobile'
                      ? '意識混亂・無法遵從指令'
                      : '意識清醒・可遵從指令'}
                </div>
              </div>
            </div>

            {/* Current Treatment & LSI Execution Record */}
            <div className="ah-num" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem', fontSize: '0.68rem', color: 'var(--hud-text-dim)' }}>
              <span>
                穩定度 <strong style={{ color: 'var(--hud-text)' }}>{hp}%</strong> ・ 照護：
                <strong style={{ color: treatingEmt ? '#fde047' : 'var(--hud-text)' }}>
                  {treatingEmt ? treatingEmt.id : '尚未派員'}
                </strong>
              </span>
              <span>
                已執行 LSI：
                {[
                  sel.vitals.airwayOpened && '呼吸道',
                  (sel.vitals.tourniquetApplied || sel.vitals.tourniquetAttemptedUnneeded) && '四肢止血帶',
                  (sel.vitals.pressureDressingApplied || sel.vitals.pressureAttemptedUnneeded) && '加壓／胸封'
                ]
                  .filter(Boolean)
                  .join('、') || '尚無'}
              </span>
            </div>
          </div>
        ) : (
          <div className="ah-num" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem', fontSize: '0.7rem', fontWeight: 800, color: 'var(--hud-text)' }}>
            <LiveVitalWaveform resp={sel.vitals.resp} crt={sel.vitals.crt} mode="ecg" compact />
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', flexWrap: 'wrap' }}>
              <span>🫁{sel.vitals.resp}/分</span>
              <span>✋{sel.vitals.crt}s</span>
              <span>🧠{mentalLabel}</span>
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

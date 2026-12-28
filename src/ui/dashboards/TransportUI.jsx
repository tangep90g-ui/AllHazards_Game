import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { Ambulance, PhoneCall, Radio, Users, CheckSquare } from 'lucide-react';

export default function TransportUI({ selectedPatientId }) {
  const [gameStateData, setGameStateData] = useState(gameState.getState());

  useEffect(() => {
    const onStateUpdate = (newState) => setGameStateData(newState);
    globalEvents.on('STATE_UPDATE', onStateUpdate);
    return () => globalEvents.off('STATE_UPDATE', onStateUpdate);
  }, []);

  const {
    patients = [],
    vehicles = [],
    hospitals = [],
    selectedHospitalId,
    manpower = {},
    skillsCooldown = {}
  } = gameStateData;

  const hospCommsCd = skillsCooldown.hosp_comms || 0;
  const reqAlsCd = skillsCooldown.req_als || 0;

  const onMatByColor = {
    red: patients.filter((p) => !p.transported && !p.boardingVehicleId && p.status === 'red' && p.hp > 0).sort((a, b) => a.hp - b.hp),
    yellow: patients.filter((p) => !p.transported && !p.boardingVehicleId && p.status === 'yellow' && p.hp > 0).sort((a, b) => a.hp - b.hp),
    green: patients.filter((p) => !p.transported && !p.boardingVehicleId && p.status === 'green'),
    black: patients.filter((p) => !p.transported && !p.boardingVehicleId && p.status === 'black' && !p.coveredBlack)
  };

  // Focus selected patient or auto-pick most urgent
  const sel =
    patients.find((p) => p.id === selectedPatientId && !p.transported && !p.boardingVehicleId && !p.coveredBlack && p.status !== 'unknown') ||
    onMatByColor.red[0] ||
    onMatByColor.yellow[0] ||
    onMatByColor.green[0] ||
    onMatByColor.black[0] ||
    null;

  const parkedVehicles = vehicles.filter((v) => !v.departed && !v.boarding && !v.arriving);
  const selectedHosp = hospitals.find((h) => h.id === selectedHospitalId) || hospitals[0];

  const nextVeh =
    sel?.status === 'red'
      ? parkedVehicles.find((v) => v.level === 'ALS') || parkedVehicles[0]
      : parkedVehicles.find((v) => v.level === 'BLS') || parkedVehicles[0];

  const carsAfter = Math.max(0, parkedVehicles.length - 1);
  const emtsAfter = 2 + carsAfter * 2;
  const needAfter = Math.max(0, (manpower.neededEmts || 0) - (sel?.status === 'red' ? 1 : 0));
  const willShortage = emtsAfter < needAfter;

  const canCarpoolYellowGreen = sel?.status === 'yellow' && onMatByColor.green.length > 0;
  const canCarpoolGreens = sel?.status === 'green' && onMatByColor.green.length >= 2;

  const statusColorMap = {
    red: { bg: '#dc2626', fg: '#ffffff', label: '紅區' },
    yellow: { bg: '#eab308', fg: '#111827', label: '黃區' },
    green: { bg: '#16a34a', fg: '#ffffff', label: '綠區' },
    black: { bg: '#334155', fg: '#f1f5f9', label: '黑區' }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
      {/* Row 1: Selected Patient Header + Quick Support Pills (醫院擴床 / 跨轄支援) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
        {sel ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', minWidth: 0 }}>
            <span
              style={{
                padding: '1px 6px',
                borderRadius: '6px',
                backgroundColor: (statusColorMap[sel.status] || statusColorMap.red).bg,
                color: (statusColorMap[sel.status] || statusColorMap.red).fg,
                fontSize: '0.66rem',
                fontWeight: 900,
                flexShrink: 0
              }}
            >
              {(statusColorMap[sel.status] || statusColorMap.red).label} #{sel.id}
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
            {sel.status !== 'black' && (
              <span className="ah-num" style={{ fontSize: '0.7rem', fontWeight: 900, color: sel.hp < 40 ? '#f87171' : 'var(--accent)', flexShrink: 0 }}>
                {Math.round(sel.hp ?? 100)}%
              </span>
            )}
          </div>
        ) : (
          <span style={{ fontSize: '0.74rem', color: 'var(--hud-text-dim)' }}>地墊暫無待送傷患，等待搜救組...</span>
        )}

        <div style={{ display: 'flex', gap: '0.26rem', flexShrink: 0 }}>
          <button
            type="button"
            disabled={hospCommsCd > 0}
            onClick={() => gameState.processActionChecklist('action_hospital_comms')}
            className="ah-btn"
            style={{
              padding: '0.22rem 0.46rem',
              fontSize: '0.66rem',
              backgroundColor: 'rgba(255,255,255,0.08)',
              color: hospCommsCd > 0 ? 'var(--hud-text-dim)' : 'var(--accent)',
              border: '1px solid var(--hud-border)'
            }}
          >
            <PhoneCall size={11} />
            <span>{hospCommsCd > 0 ? `${hospCommsCd}s` : '擴床'}</span>
          </button>

          <button
            type="button"
            disabled={reqAlsCd > 0}
            onClick={() => gameState.requestMutualAidFleet()}
            className="ah-btn"
            style={{
              padding: '0.22rem 0.48rem',
              fontSize: '0.66rem',
              backgroundColor: reqAlsCd > 0 ? 'rgba(255,255,255,0.08)' : '#d97706',
              color: reqAlsCd > 0 ? 'var(--hud-text-dim)' : '#ffffff'
            }}
          >
            <Radio size={11} />
            <span>{reqAlsCd > 0 ? `${reqAlsCd}s` : '叫支援'}</span>
          </button>
        </div>
      </div>

      {/* Row 2: Horizontal Single-Row Greater Hsinchu Hospital Selector (Zero Vertical Scroll!) */}
      {sel && sel.status !== 'black' && (
        <div className="no-scrollbar" style={{ display: 'flex', gap: '0.32rem', overflowX: 'auto' }}>
          {hospitals.map((h) => {
            const isSelected = selectedHospitalId === h.id;
            const redFull = !h.acceptsRed || h.redUsed >= h.redCap;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => gameState.selectHospital(h.id)}
                className="ah-btn"
                style={{
                  flexShrink: 0,
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: '1px',
                  padding: '0.28rem 0.5rem',
                  borderRadius: '9px',
                  border: `1.5px solid ${isSelected ? 'var(--accent)' : 'var(--hud-border)'}`,
                  backgroundColor: isSelected ? 'var(--accent-soft)' : 'rgba(0,0,0,0.26)',
                  color: 'var(--hud-text)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', fontWeight: 900 }}>
                  <span>{h.shortName || h.name}</span>
                  <span className="ah-num" style={{ fontSize: '0.62rem', color: 'var(--accent)' }}>
                    {h.etaMin}分
                  </span>
                </div>
                {h.specialtyShort && (
                  <div style={{ fontSize: '0.57rem', fontWeight: 700, color: h.diverting ? '#fca5a5' : '#94a3b8', lineHeight: 1.1 }}>
                    {h.diverting ? '⚠️滿載減床・待333' : h.specialtyShort}
                  </div>
                )}
                <div className="ah-num" style={{ display: 'flex', gap: '0.35rem', fontSize: '0.62rem', fontWeight: 800 }}>
                  <span style={{ color: redFull ? '#fca5a5' : '#86efac' }}>
                    {h.acceptsRed ? `紅${h.redUsed}/${h.redCap}` : '無紅床'}
                  </span>
                  <span style={{ color: 'var(--hud-text-dim)' }}>黃{h.yellowUsed}/{h.yellowCap}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Row 3: 1-Line Consequence Preview + Primary Dispatch / Carpool CTA */}
      {sel && (
        sel.status === 'black' ? (
          <button
            type="button"
            onClick={() => gameState.coverBlackPatient(sel.id)}
            className="ah-btn"
            style={{
              width: '100%',
              minHeight: '40px',
              backgroundColor: '#334155',
              color: '#ffffff',
              fontSize: '0.78rem'
            }}
          >
            <CheckSquare size={15} />
            <span>覆蓋白布・交由警方處理（不占救護車 +60）</span>
          </button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            <div
              className="ah-num"
              style={{
                fontSize: '0.66rem',
                fontWeight: 700,
                color: willShortage ? '#fca5a5' : 'var(--hud-text-dim)'
              }}
            >
              {nextVeh
                ? `派【${nextVeh.callsign}】後現場剩 ${carsAfter} 車・${emtsAfter} 救護員（需 ${needAfter}${willShortage ? ' ⚠️將吃緊' : ' ✓充裕'}）`
                : '⚠️ 目前無待命救護車，請等待返場或點右上「叫支援」'}
            </div>

            <div style={{ display: 'flex', gap: '0.35rem' }}>
              <button
                type="button"
                disabled={!nextVeh}
                onClick={() => gameState.quickDispatchPatient(sel.id, 'solo')}
                className="ah-btn"
                style={{
                  flex: 1,
                  minHeight: '44px',
                  padding: '0.38rem 0.65rem',
                  backgroundColor: !nextVeh ? 'rgba(255,255,255,0.08)' : '#16a34a',
                  color: !nextVeh ? 'var(--hud-text-dim)' : '#ffffff',
                  fontSize: '0.8rem',
                  boxShadow: !nextVeh ? 'none' : '0 4px 12px rgba(22,163,74,0.35)'
                }}
              >
                <Ambulance size={15} />
                <span>
                  {nextVeh ? `派【${nextVeh.callsign}】送 ${selectedHosp?.shortName || '醫院'}` : '等待返場...'}
                </span>
              </button>

              {canCarpoolYellowGreen && (
                <button
                  type="button"
                  disabled={!nextVeh}
                  onClick={() => gameState.quickDispatchPatient(sel.id, 'carpool')}
                  className="ah-btn"
                  style={{
                    flex: 1,
                    minHeight: '40px',
                    padding: '0.35rem 0.55rem',
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                    fontSize: '0.74rem'
                  }}
                >
                  <Users size={14} />
                  <span>黃＋綠共乘 (#{onMatByColor.green[0].id})</span>
                </button>
              )}

              {canCarpoolGreens && (
                <button
                  type="button"
                  disabled={!nextVeh}
                  onClick={() => gameState.quickDispatchPatient(sel.id, 'carpool')}
                  className="ah-btn"
                  style={{
                    flex: 1,
                    minHeight: '40px',
                    padding: '0.35rem 0.55rem',
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                    fontSize: '0.74rem'
                  }}
                >
                  <Users size={14} />
                  <span>綠傷 {Math.min(3, onMatByColor.green.length)} 人共乘</span>
                </button>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin } from '../theme/SkinContext';
import { Ambulance, Building2, PhoneCall, Radio, Clock, Users, CheckSquare } from 'lucide-react';

export default function TransportUI({ selectedPatientId, setSelectedPatientId }) {
  const { isPro, copy } = useSkin();
  const [gameStateData, setGameStateData] = useState(gameState.getState());

  useEffect(() => {
    const onStateUpdate = (newState) => setGameStateData(newState);
    globalEvents.on('STATE_UPDATE', onStateUpdate);
    return () => globalEvents.off('STATE_UPDATE', onStateUpdate);
  }, []);

  const {
    patients = [],
    vehicles = [],
    incomingMutualAid = [],
    hospitals = [],
    selectedHospitalId,
    manpower = {},
    skillsCooldown = {}
  } = gameStateData;

  const hospCommsCd = skillsCooldown.hosp_comms || 0;
  const reqAlsCd = skillsCooldown.req_als || 0;

  const onMatByColor = {
    red: patients.filter((p) => !p.transported && p.status === 'red' && p.hp > 0).sort((a, b) => a.hp - b.hp),
    yellow: patients.filter((p) => !p.transported && p.status === 'yellow' && p.hp > 0).sort((a, b) => a.hp - b.hp),
    green: patients.filter((p) => !p.transported && p.status === 'green'),
    black: patients.filter((p) => !p.transported && p.status === 'black' && !p.coveredBlack)
  };

  // Auto-pick most urgent patient if none selected
  const sel =
    patients.find((p) => p.id === selectedPatientId && !p.transported && !p.coveredBlack && p.status !== 'unknown') ||
    onMatByColor.red[0] ||
    onMatByColor.yellow[0] ||
    onMatByColor.green[0] ||
    onMatByColor.black[0] ||
    null;

  // Smart cycle through a color mat (`pickNext`)
  const handleColorChipTap = (color) => {
    const list = onMatByColor[color] || [];
    if (list.length === 0) return;
    const curIdx = list.findIndex((p) => p.id === sel?.id);
    const next = list[(curIdx + 1) % list.length];
    if (setSelectedPatientId) setSelectedPatientId(next.id);
  };

  const parkedVehicles = vehicles.filter((v) => !v.departed);
  const selectedHosp = hospitals.find((h) => h.id === selectedHospitalId) || hospitals[0];

  // Determine which ambulance will take this patient & preview remaining cars/EMTs AFTER dispatch!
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', backgroundColor: 'var(--bg-app)' }}>
      {/* Top Quick Color Mat Chips + Mutual Aid Radio */}
      <div style={{ padding: '0.55rem 0.8rem', backgroundColor: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', flexShrink: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          {[
            { key: 'red', label: isPro ? '紅區' : '馬上救', bg: 'var(--color-red)', fg: '#fff' },
            { key: 'yellow', label: isPro ? '黃區' : '可稍等', bg: 'var(--color-yellow)', fg: '#111' },
            { key: 'green', label: isPro ? '綠區' : '輕傷', bg: 'var(--color-green)', fg: '#fff' },
            { key: 'black', label: isPro ? '黑區' : '覆蓋', bg: 'var(--color-black)', fg: '#fff' }
          ].map((c) => {
            const count = onMatByColor[c.key].length;
            const active = sel?.status === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => handleColorChipTap(c.key)}
                className="ah-btn ah-num"
                style={{
                  padding: '0.3rem 0.58rem',
                  fontSize: '0.73rem',
                  backgroundColor: c.bg,
                  color: c.fg,
                  opacity: count === 0 ? 0.38 : 1,
                  outline: active ? '2.5px solid var(--accent)' : 'none'
                }}
              >
                {c.label} {count}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <button
            type="button"
            disabled={hospCommsCd > 0}
            onClick={() => gameState.processActionChecklist('action_hospital_comms')}
            className="ah-btn"
            style={{
              padding: '0.3rem 0.55rem',
              fontSize: '0.71rem',
              backgroundColor: 'var(--bg-card)',
              color: hospCommsCd > 0 ? 'var(--text-dim)' : 'var(--accent)',
              border: '1px solid var(--border-main)'
            }}
          >
            <PhoneCall size={12} />
            <span>{hospCommsCd > 0 ? `${hospCommsCd}s` : (isPro ? '醫院擴床' : '請醫院加床')}</span>
          </button>

          <button
            type="button"
            disabled={reqAlsCd > 0}
            onClick={() => gameState.requestMutualAidFleet()}
            className="ah-btn"
            style={{
              padding: '0.3rem 0.6rem',
              fontSize: '0.71rem',
              backgroundColor: reqAlsCd > 0 ? 'var(--bg-card)' : '#d97706',
              color: reqAlsCd > 0 ? 'var(--text-dim)' : '#ffffff'
            }}
          >
            <Radio size={12} />
            <span>{reqAlsCd > 0 ? `${reqAlsCd}s` : (isPro ? '呼叫竹縣/苗栗支援' : '叫竹縣/苗栗救護車')}</span>
          </button>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '0.65rem 0.85rem calc(0.85rem + env(safe-area-inset-bottom, 0px))',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem'
        }}
      >
        {/* 1. Selected Patient Consequence Preview & 1-Click Solo / Carpool Dispatch Card */}
        {sel ? (
          <div
            className="ah-card"
            style={{
              padding: '0.8rem',
              borderLeft: `5px solid ${
                sel.status === 'red'
                  ? 'var(--color-red)'
                  : sel.status === 'yellow'
                    ? 'var(--color-yellow)'
                    : sel.status === 'green'
                      ? 'var(--color-green)'
                      : 'var(--color-black)'
              }`,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ fontWeight: 900, fontSize: '0.92rem' }}>
                傷患 #{sel.id} — {isPro ? sel.vitals.injuryPro : sel.vitals.injuryPublic}
              </span>
              {sel.status !== 'black' && (
                <span className="ah-num" style={{ fontSize: '0.78rem', fontWeight: 900, color: sel.hp < 40 ? 'var(--color-red)' : 'var(--accent)' }}>
                  HP {Math.round(sel.hp ?? 100)}%
                </span>
              )}
            </div>

            {sel.status === 'black' ? (
              <button
                type="button"
                onClick={() => gameState.coverBlackPatient(sel.id)}
                className="ah-btn"
                style={{
                  width: '100%',
                  minHeight: '46px',
                  backgroundColor: 'var(--color-black)',
                  color: '#ffffff',
                  fontSize: '0.86rem'
                }}
              >
                <CheckSquare size={16} />
                <span>{isPro ? '覆蓋白布・交由警方處理（不占救護車 +60）' : '蓋上白布交給警察（把救護車留給活著的人 +60）'}</span>
              </button>
            ) : (
              <>
                {/* Feed-Forward Consequence Preview ("車走人也走") */}
                <div
                  style={{
                    padding: '0.42rem 0.65rem',
                    borderRadius: 'var(--radius-btn)',
                    backgroundColor: willShortage ? 'rgba(239,68,68,0.14)' : 'var(--bg-surface)',
                    border: `1px solid ${willShortage ? 'var(--color-red)' : 'var(--border-subtle)'}`,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: willShortage ? 'var(--color-red)' : 'var(--text-secondary)'
                  }}
                >
                  {nextVeh ? (
                    <>
                      📊 派車後果預覽：派出【{nextVeh.callsign}】後，現場剩 <strong>{carsAfter} 台車</strong>、<strong>{emtsAfter} 名救護員</strong>（地墊照顧需 {needAfter} 名{willShortage ? ' ⚠️ 人手將不足加速惡化！' : ' ✓ 充裕'}）
                    </>
                  ) : (
                    <span>⚠️ 現場停車格目前已無救護車！請等待返程或呼叫竹縣／苗栗支援</span>
                  )}
                </div>

                {/* Primary Solo + Secondary Carpool Buttons */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  <button
                    type="button"
                    disabled={!nextVeh}
                    onClick={() => gameState.quickDispatchPatient(sel.id, 'solo')}
                    className="ah-btn"
                    style={{
                      flex: 1,
                      minHeight: '46px',
                      padding: '0.5rem 0.75rem',
                      backgroundColor: !nextVeh ? 'var(--bg-surface)' : 'var(--color-green)',
                      color: !nextVeh ? 'var(--text-dim)' : '#ffffff',
                      fontSize: '0.84rem'
                    }}
                  >
                    <Ambulance size={16} />
                    <span>
                      {nextVeh
                        ? `派【${nextVeh.callsign}】送 ${selectedHosp?.shortName || '醫院'}`
                        : '等待救護車返場...'}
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
                        minHeight: '46px',
                        padding: '0.5rem 0.75rem',
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                        fontSize: '0.8rem'
                      }}
                    >
                      <Users size={15} />
                      <span>黃＋綠共乘（順載 #{onMatByColor.green[0].id}）</span>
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
                        minHeight: '46px',
                        padding: '0.5rem 0.75rem',
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                        fontSize: '0.8rem'
                      }}
                    >
                      <Users size={15} />
                      <span>綠傷 {Math.min(3, onMatByColor.green.length)} 人同車共乘</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="ah-card" style={{ padding: '0.9rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-dim)' }}>
            目前地墊上無待送傷患，等待搜救隊送出下一波...
          </div>
        )}

        {/* 2. Greater Hsinchu 5 Emergency Responsibility Hospitals Selector */}
        <section>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dim)', marginBottom: '0.38rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Building2 size={14} />
            <span>大新竹急救責任醫院（先點選目標醫院，再派車）</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.45rem' }}>
            {hospitals.map((h) => {
              const isSelected = selectedHospitalId === h.id;
              const redFull = !h.acceptsRed || h.redUsed >= h.redCap;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => gameState.selectHospital(h.id)}
                  className="ah-card"
                  style={{
                    textAlign: 'left',
                    padding: '0.55rem 0.7rem',
                    cursor: 'pointer',
                    border: `2px solid ${isSelected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-card)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.3rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 900, color: 'var(--text-main)' }}>
                      {isSelected ? '● ' : ''}{h.shortName || h.name}
                    </span>
                    <span className="ah-num" style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--accent)' }}>
                      {h.etaMin}分
                    </span>
                  </div>
                  <div className="ah-num" style={{ display: 'flex', gap: '0.5rem', marginTop: '0.3rem', fontSize: '0.7rem', fontWeight: 800 }}>
                    {h.acceptsRed ? (
                      <span style={{ color: redFull ? 'var(--color-red)' : 'var(--color-green)' }}>
                        紅床 {h.redUsed}/{h.redCap}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--color-red)' }}>無紅床</span>
                    )}
                    <span style={{ color: 'var(--text-secondary)' }}>
                      黃床 {h.yellowUsed}/{h.yellowCap}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Hsinchu 91/92 & Mutual-Aid Fleet Status */}
        <section>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dim)', marginBottom: '0.38rem' }}>
            現場與跨轄救護車隊動態（竹市 91/92 主力・竹縣／苗栗支援）
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {vehicles.map((v) => (
              <div
                key={v.id}
                style={{
                  padding: '0.35rem 0.65rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: v.departed ? 'var(--bg-surface)' : 'var(--bg-card)',
                  border: `1.5px solid ${v.departed ? 'var(--border-subtle)' : v.isMutualAid ? '#f59e0b' : 'var(--color-green)'}`,
                  fontSize: '0.73rem',
                  fontWeight: 800,
                  opacity: v.departed ? 0.72 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <span>🚑 {v.callsign}</span>
                {v.departed ? (
                  <span className="ah-num" style={{ color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                    <Clock size={11} /> 往{v.destHospitalShort} {v.returnInSec}s
                  </span>
                ) : (
                  <span style={{ color: 'var(--color-green)' }}>待命</span>
                )}
              </div>
            ))}

            {incomingMutualAid.map((inc, idx) => (
              <div
                key={`inc-${idx}`}
                style={{
                  padding: '0.35rem 0.65rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'rgba(245, 158, 11, 0.14)',
                  border: '1.5px dashed #f59e0b',
                  fontSize: '0.73rem',
                  fontWeight: 800,
                  color: '#f59e0b'
                }}
              >
                📻 {inc.spec.jurisdiction}【{inc.spec.callsign}】趕赴中 {inc.arriveInSec}s
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

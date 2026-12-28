import React from 'react';
import { User, LocateFixed, HeartPulse, Truck, Flag, Ambulance, Megaphone, AlertCircle } from 'lucide-react';
import { useSkin } from '../theme/SkinContext';

const ASSET_CONFIG = {
  action_icp: { icon: Flag, color: '#06b6d4', proLabel: 'ICP 指揮站', pubLabel: '指揮帳篷' },
  action_setup_treatment: { icon: HeartPulse, color: '#eab308', proLabel: '傷患處置區', pubLabel: '急救照顧區' },
  action_setup_staging: { icon: Truck, color: '#22c55e', proLabel: '車輛集結區', pubLabel: '救護車區' }
};

export default function IntegratedMap({
  gameStateData,
  selectedPatientId,
  onPatientSelect,
  onVehicleClick,
  onMapClick,
  onMegaphoneClick,
  hideDrawer = false,
  showPatients = true
}) {
  const { isPro, copy } = useSkin();
  if (!gameStateData) return <div style={{ flex: 1 }} />;

  const { patients = [], tacticalAssets = [], currentScenario = {}, vehicles = [], skillsCooldown = {} } = gameStateData;
  const untriagedList = patients.filter((p) => !p.transported && p.status === 'unknown');
  const megaphoneCd = skillsCooldown.action_megaphone || 0;

  // Status summary counts
  const counts = {
    red: patients.filter((p) => !p.transported && p.status === 'red').length,
    yellow: patients.filter((p) => !p.transported && p.status === 'yellow').length,
    green: patients.filter((p) => !p.transported && p.status === 'green').length,
    black: patients.filter((p) => !p.transported && p.status === 'black').length
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden', minHeight: 0 }}>
      {/* Interactive Tactical / Illustrated Canvas */}
      <div
        onClick={(e) => {
          if (onMapClick) {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 100;
            const y = ((e.clientY - rect.top) / rect.height) * 100;
            onMapClick({ x, y });
          }
        }}
        style={{
          flex: 1,
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: isPro ? '#070b14' : '#e7f5e8',
          cursor: onMapClick ? 'crosshair' : 'default'
        }}
      >
        {/* Background Layer: Dark Photo+Radar in Pro, Friendly Illustrated Vector Map in Public */}
        {isPro ? (
          <>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage: `url(${currentScenario?.bgImage || '/maps/site_collapse.jpg'})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                opacity: 0.42,
                pointerEvents: 'none'
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage:
                  'radial-gradient(circle at 50% 48%, rgba(239,68,68,0.16) 0%, transparent 55%), linear-gradient(rgba(34,211,238,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.05) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 36px 36px, 36px 36px',
                pointerEvents: 'none'
              }}
            />
          </>
        ) : (
          /* Friendly Public-Edition Illustrated Top-Down Intersection SVG */
          <svg
            viewBox="0 0 400 400"
            preserveAspectRatio="none"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          >
            <rect width="400" height="400" fill="#dcfce7" />
            {/* Soft park grass patches */}
            <circle cx="55" cy="65" r="45" fill="#bbf7d0" />
            <circle cx="340" cy="70" r="50" fill="#bbf7d0" />
            <circle cx="65" cy="335" r="55" fill="#bbf7d0" />
            {/* Diagonal / Cross Roads */}
            <rect x="0" y="155" width="400" height="90" fill="#cbd5e1" />
            <rect x="155" y="0" width="90" height="400" fill="#cbd5e1" />
            <line x1="0" y1="200" x2="400" y2="200" stroke="#ffffff" strokeWidth="3" strokeDasharray="12 10" />
            <line x1="200" y1="0" x2="200" y2="400" stroke="#ffffff" strokeWidth="3" strokeDasharray="12 10" />
            {/* Safe Green Gathering Corner */}
            <rect x="285" y="275" width="105" height="110" rx="18" fill="#bbf7d0" stroke="#22c55e" strokeWidth="2.5" strokeDasharray="6 4" />
          </svg>
        )}

        {/* Subtle Hot / Warm Zone Rings */}
        <div
          style={{
            position: 'absolute',
            top: '48%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '66%',
            height: '62%',
            borderRadius: '50%',
            border: isPro ? '1.5px dashed rgba(234,179,8,0.35)' : '2px dashed rgba(249,115,22,0.45)',
            pointerEvents: 'none'
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: '48%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '32%',
            height: '30%',
            borderRadius: '50%',
            border: '2px dashed rgba(239,68,68,0.55)',
            backgroundColor: 'rgba(239,68,68,0.08)',
            pointerEvents: 'none'
          }}
        />

        {/* Top-Left Live Triage Summary Chips */}
        <div
          style={{
            position: 'absolute',
            top: '10px',
            left: '10px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '5px',
            zIndex: 35,
            pointerEvents: 'none'
          }}
        >
          {[
            { key: 'red', label: isPro ? '紅' : '馬上救', val: counts.red, bg: 'var(--color-red)', fg: '#fff' },
            { key: 'yellow', label: isPro ? '黃' : '可稍等', val: counts.yellow, bg: 'var(--color-yellow)', fg: '#111' },
            { key: 'green', label: isPro ? '綠' : '輕傷', val: counts.green, bg: 'var(--color-green)', fg: '#fff' },
            { key: 'black', label: isPro ? '黑' : '無跡象', val: counts.black, bg: 'var(--color-black)', fg: '#fff' }
          ].map((c) => (
            <span
              key={c.key}
              className="ah-num"
              style={{
                backgroundColor: c.bg,
                color: c.fg,
                fontSize: '0.7rem',
                fontWeight: 800,
                padding: '2px 8px',
                borderRadius: 'var(--radius-pill)',
                boxShadow: '0 2px 6px rgba(0,0,0,0.25)'
              }}
            >
              {c.label} {c.val}
            </span>
          ))}
        </div>

        {/* Tactical Assets Layer */}
        {tacticalAssets.map((asset, idx) => {
          const cfg = ASSET_CONFIG[asset.type] || { icon: LocateFixed, color: '#38bdf8', proLabel: '戰術點', pubLabel: '救援點' };
          const IconComp = cfg.icon;
          return (
            <div
              key={`asset-${idx}`}
              style={{
                position: 'absolute',
                top: `${asset.y}%`,
                left: `${asset.x}%`,
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
                zIndex: 32,
                pointerEvents: 'none'
              }}
            >
              <div
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: `2px solid ${cfg.color}`,
                  borderRadius: '50%',
                  padding: '6px',
                  color: cfg.color,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.35)'
                }}
              >
                <IconComp size={18} />
              </div>
              <span
                style={{
                  fontSize: '0.64rem',
                  fontWeight: 800,
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  padding: '1px 6px',
                  borderRadius: '4px',
                  border: '1px solid var(--border-subtle)',
                  whiteSpace: 'nowrap'
                }}
              >
                {isPro ? cfg.proLabel : cfg.pubLabel}
              </span>
            </div>
          );
        })}

        {/* Ambulances Marker */}
        {vehicles.filter((v) => !v.departed).slice(0, 1).map((v) => {
          const readyCount = vehicles.filter((veh) => !veh.departed).length;
          return (
            <button
              key={`veh-${v.id}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onVehicleClick) onVehicleClick(v.id);
              }}
              style={{
                position: 'absolute',
                top: `${Math.min(88, v.y)}%`,
                left: `${Math.min(90, v.x)}%`,
                transform: 'translate(-50%, -50%)',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--accent)',
                border: '2px solid var(--accent)',
                borderRadius: 'var(--radius-pill)',
                padding: '4px 8px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.72rem',
                fontWeight: 800,
                cursor: 'pointer',
                zIndex: 38,
                boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
              }}
            >
              <Ambulance size={16} />
              <span>x{readyCount}</span>
            </button>
          );
        })}

        {/* Patients Markers Layer */}
        {showPatients &&
          patients.map((patient) => {
            if (patient.transported) return null;
            const isSel = selectedPatientId === patient.id;
            const isUntriaged = patient.status === 'unknown';
            const needsRetriage = patient.hasDeteriorated && patient.status === 'yellow';

            let bg = isPro ? '#475569' : '#ffffff';
            let fg = isPro ? '#ffffff' : '#1e293b';
            if (patient.status === 'red') {
              bg = 'var(--color-red)';
              fg = '#ffffff';
            } else if (patient.status === 'yellow') {
              bg = 'var(--color-yellow)';
              fg = '#111827';
            } else if (patient.status === 'green') {
              bg = 'var(--color-green)';
              fg = '#ffffff';
            } else if (patient.status === 'black') {
              bg = 'var(--color-black)';
              fg = '#ffffff';
            }

            return (
              <button
                key={patient.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onPatientSelect) onPatientSelect(patient.id);
                }}
                className={isUntriaged || needsRetriage ? 'anim-pulse-marker' : ''}
                style={{
                  position: 'absolute',
                  top: `${patient.y}%`,
                  left: `${patient.x}%`,
                  transform: `translate(-50%, -50%) ${isSel ? 'scale(1.18)' : 'scale(1)'}`,
                  minWidth: '38px',
                  height: '38px',
                  padding: '0 6px',
                  borderRadius: isPro ? '50%' : '999px',
                  backgroundColor: bg,
                  color: fg,
                  border: isSel
                    ? '3px solid var(--accent)'
                    : needsRetriage
                      ? '3px solid #ef4444'
                      : isUntriaged && !isPro
                        ? '2.5px solid #ea580c'
                        : '2px solid rgba(255,255,255,0.85)',
                  boxShadow: isSel
                    ? '0 0 0 4px rgba(34,211,238,0.35), 0 6px 16px rgba(0,0,0,0.45)'
                    : '0 4px 10px rgba(0,0,0,0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '2px',
                  fontWeight: 900,
                  fontSize: '0.76rem',
                  cursor: 'pointer',
                  zIndex: isSel ? 46 : isUntriaged ? 42 : 36
                }}
              >
                {needsRetriage ? (
                  <AlertCircle size={15} color="#dc2626" />
                ) : isUntriaged ? (
                  <span>?</span>
                ) : (
                  <User size={12} />
                )}
                <span className="ah-num">#{patient.id}</span>
              </button>
            );
          })}

        {/* Floating Megaphone Quick Action Button */}
        {onMegaphoneClick && (
          <button
            type="button"
            disabled={megaphoneCd > 0}
            onClick={(e) => {
              e.stopPropagation();
              onMegaphoneClick();
            }}
            className="ah-btn"
            style={{
              position: 'absolute',
              right: '12px',
              bottom: '12px',
              padding: '0.65rem 0.95rem',
              borderRadius: '999px',
              backgroundColor: megaphoneCd > 0 ? 'var(--bg-card)' : (isPro ? '#0891b2' : '#ea580c'),
              color: megaphoneCd > 0 ? 'var(--text-dim)' : '#ffffff',
              border: '2px solid rgba(255,255,255,0.35)',
              boxShadow: '0 6px 18px rgba(0,0,0,0.35)',
              fontSize: '0.78rem',
              zIndex: 48
            }}
          >
            <Megaphone size={16} />
            <span>{megaphoneCd > 0 ? `${megaphoneCd}s` : copy.hud.megaphoneBtn}</span>
          </button>
        )}
      </div>

      {/* Bottom Untriaged Patient Queue Peek Drawer */}
      {!hideDrawer && (
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          borderTop: '1.5px solid var(--border-subtle)',
          padding: '0.55rem 0.8rem',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: untriagedList.length > 0 ? '0.4rem' : 0 }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: untriagedList.length > 0 ? 'var(--accent)' : 'var(--color-green)' }}>
            {untriagedList.length > 0 ? `未檢傷 (${untriagedList.length})` : '✓ 現場傷患皆已檢傷'}
          </span>
        </div>

        {untriagedList.length > 0 && (
          <div style={{ display: 'flex', gap: '0.45rem', overflowX: 'auto', paddingBottom: '2px' }}>
            {untriagedList.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onPatientSelect && onPatientSelect(p.id)}
                className="ah-btn"
                style={{
                  flexShrink: 0,
                  padding: '0.4rem 0.75rem',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-main)',
                  border: '1.5px solid var(--border-main)',
                  fontSize: '0.76rem'
                }}
              >
                <span>? #{p.id}</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--accent)' }}>檢查 →</span>
              </button>
            ))}
          </div>
        )}
      </div>
      )}
    </div>
  );
}

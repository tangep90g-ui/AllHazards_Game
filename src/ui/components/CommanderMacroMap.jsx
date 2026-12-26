import React, { useState, useRef } from 'react';
import { Layers, Wind, Compass, Eye, EyeOff, Map as MapIcon, Satellite, AlertTriangle } from 'lucide-react';
import {
  getCommanderSiteConfig,
  getWindCompassLabel,
  getDownwindVectorPct,
  evaluateMacroPlacement
} from '../../assets/data/commander_sites';

const FACILITY_META = {
  icp: { label: 'ICP 指揮站', short: 'ICP', icon: '📡', bg: '#0f172a', border: '#38bdf8' },
  decon: { label: '除污站 Decon', short: '除污站', icon: '🚿', bg: '#7c2d12', border: '#fb923c' },
  treatment: { label: '醫療處置區', short: '處置區', icon: '⛺', bg: '#065f46', border: '#4ade80' },
  staging: { label: '車輛集結區', short: '集結區', icon: '🚑', bg: '#1e3a8a', border: '#60a5fa' }
};

export default function CommanderMacroMap({
  gameStateData,
  pendingFacility,
  onPlaceFacility,
  onSwitchTo3D,
  rightControlsTop = 104
}) {
  const scenarioId = gameStateData?.currentScenario?.id || 'scenario_collapse';
  const difficulty = gameStateData?.difficulty || 'combat';
  const isTrain = difficulty === 'train';
  const isNightmare = difficulty === 'nightmare';
  const cmd = gameStateData?.commander || {};
  const site = getCommanderSiteConfig(scenarioId);
  const preset = cmd.weatherPreset || site.presets[0];
  const windDeg = cmd.currentWindDeg ?? preset.windFromDeg;
  const windSpeed = cmd.windSpeedMs ?? preset.windSpeedMs;
  const placements = cmd.placements || {};
  const cmdPhase = cmd.phase || 'SETUP';

  // Google-Maps-style 5 independent toggleable layers
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);
  const [showRealBuildings, setShowRealBuildings] = useState(true); // Layer 0: Satellite vs Hidden-Buildings Vector Map
  const [showRoads, setShowRoads] = useState(true); // Layer 1: Road names & hospital vectors
  const [showLandmarks, setShowLandmarks] = useState(true); // Layer 2: Key buildings & open plazas
  const [showWindPlume, setShowWindPlume] = useState(true); // Layer 3: Wind vane & drifting smoke/plume
  const [showZoneGuide, setShowZoneGuide] = useState(isTrain); // Layer 4: Hot/Warm/Cold guide (train mode ONLY)

  // Train-mode gentle safety confirmation guard
  const [trainConfirm, setTrainConfirm] = useState(null);
  const mapFrameRef = useRef(null);

  const handleMapClick = (ev) => {
    if (!pendingFacility || !mapFrameRef.current) return;
    const rect = mapFrameRef.current.getBoundingClientRect();
    const xPct = Math.max(3, Math.min(97, ((ev.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(4, Math.min(96, ((ev.clientY - rect.top) / rect.height) * 100));

    if (isTrain) {
      const check = evaluateMacroPlacement(site, pendingFacility, { x: xPct, y: yPct }, windDeg, preset);
      if (check.danger) {
        setTrainConfirm({ facility: pendingFacility, pt: { x: xPct, y: yPct }, reason: check.reason });
        return;
      }
    }
    setTrainConfirm(null);
    onPlaceFacility?.(pendingFacility, { x: xPct, y: yPct });
  };

  // Compute SVG plume polygon along live downwind vector
  const hx = site.hazard.x;
  const hy = site.hazard.y;
  const halfAng = ((preset?.plumeHalfAngleDeg ?? 28) * Math.PI) / 180;
  const plumeLen = preset?.plumeLengthPct ?? 56;
  const { dx, dy } = getDownwindVectorPct(windDeg);
  const baseAngle = Math.atan2(dy, dx);
  const pLeftX = hx + Math.cos(baseAngle - halfAng) * plumeLen;
  const pLeftY = hy + Math.sin(baseAngle - halfAng) * plumeLen;
  const pRightX = hx + Math.cos(baseAngle + halfAng) * plumeLen;
  const pRightY = hy + Math.sin(baseAngle + halfAng) * plumeLen;
  const plumePoints = `${hx},${hy} ${pLeftX.toFixed(1)},${pLeftY.toFixed(1)} ${pRightX.toFixed(1)},${pRightY.toFixed(1)}`;

  // Animated realistic smoke puffs drifting downwind
  const smokeOffsets = [0.16, 0.34, 0.52, 0.70, 0.88].map((frac, idx) => ({
    cx: hx + dx * plumeLen * frac,
    cy: hy + dy * plumeLen * frac,
    r: 3.4 + frac * 7.8,
    opacity: (site.requiresDecon ? 0.44 : 0.36) * (1 - frac * 0.45),
    key: idx
  }));

  const windArrowAngle = (windDeg + 180) % 360; // arrow points where wind blows TO
  const isHazmat = site.requiresDecon;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        backgroundColor: showRealBuildings ? '#0b1220' : '#e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        userSelect: 'none'
      }}
    >
      {/* Responsive Aspect-Locked Interactive Tactical Map Viewport */}
      <div
        ref={mapFrameRef}
        onClick={handleMapClick}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          maxWidth: '100%',
          maxHeight: '100%',
          cursor: pendingFacility ? 'crosshair' : 'default',
          overflow: 'hidden'
        }}
      >
        {/* LAYER 0A: Satellite Real-World Aerial Photography (Show Real Buildings) */}
        {showRealBuildings ? (
          <img
            src={site.aerialImage}
            alt={site.siteName}
            draggable={false}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: isNightmare ? 'brightness(0.76) contrast(1.08) saturate(0.88)' : 'brightness(0.96)',
              pointerEvents: 'none'
            }}
          />
        ) : (
          /* LAYER 0B: Hidden Real Buildings -> Google Maps Clean Vector Road & Zone Map! */
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          >
            <rect x="0" y="0" width="100" height="100" fill="#f1f5f9" />
            {(site.schematic?.parks || []).map((pk, i) => (
              <rect key={`pk-${i}`} x={pk.x} y={pk.y} width={pk.w} height={pk.h} rx="1.6" fill="#d1fae5" stroke="#6ee7b7" strokeWidth="0.35" />
            ))}
            {(site.schematic?.lots || []).map((lt, i) => (
              <rect key={`lt-${i}`} x={lt.x} y={lt.y} width={lt.w} height={lt.h} rx="1.4" fill="#e0f2fe" stroke="#7dd3fc" strokeWidth="0.35" />
            ))}
            {(site.schematic?.buildings || []).map((bl, i) => (
              <rect key={`bl-${i}`} x={bl.x} y={bl.y} width={bl.w} height={bl.h} rx="1.2" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="0.3" />
            ))}
            {(site.schematic?.roads || []).map((rd, i) => (
              <g key={`rd-${i}`}>
                <rect
                  x={rd.x}
                  y={rd.y}
                  width={rd.w}
                  height={rd.h}
                  fill={rd.axis === 'rail' ? '#cbd5e1' : '#ffffff'}
                  stroke="#94a3b8"
                  strokeWidth="0.35"
                />
                {rd.axis === 'h' && (
                  <line
                    x1={rd.x}
                    y1={rd.y + rd.h / 2}
                    x2={rd.x + rd.w}
                    y2={rd.y + rd.h / 2}
                    stroke="#facc15"
                    strokeWidth="0.45"
                  />
                )}
                {rd.axis === 'v' && (
                  <line
                    x1={rd.x + rd.w / 2}
                    y1={rd.y}
                    x2={rd.x + rd.w / 2}
                    y2={rd.y + rd.h}
                    stroke="#facc15"
                    strokeWidth="0.45"
                  />
                )}
                {rd.axis === 'rail' && (
                  <line
                    x1={rd.x}
                    y1={rd.y + rd.h / 2}
                    x2={rd.x + rd.w}
                    y2={rd.y + rd.h / 2}
                    stroke="#475569"
                    strokeWidth="0.7"
                    strokeDasharray="1.8 1.2"
                  />
                )}
              </g>
            ))}
          </svg>
        )}

        {/* LAYER 3 & 4 SVG OVERLAY: Dynamic Wind Plume, Train-Only Safety Rings, Logistics Lines */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
        >
          <defs>
            <radialGradient id="ahSmokePuff" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={isHazmat ? '#fef08a' : '#cbd5e1'} stopOpacity="0.88" />
              <stop offset="55%" stopColor={isHazmat ? '#eab308' : '#64748b'} stopOpacity="0.48" />
              <stop offset="100%" stopColor={isHazmat ? '#ca8a04' : '#334155'} stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ahPlumeCone" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={isHazmat ? '#f59e0b' : '#ef4444'} stopOpacity="0.32" />
              <stop offset="100%" stopColor={isHazmat ? '#f59e0b' : '#ef4444'} stopOpacity="0.06" />
            </linearGradient>
          </defs>

          {/* Train-Mode Only: Translucent Hot & Warm Reference Circles */}
          {isTrain && showZoneGuide && (
            <g>
              <circle
                cx={hx}
                cy={hy}
                r={site.warmRadiusPct}
                fill="rgba(234, 179, 8, 0.08)"
                stroke="#facc15"
                strokeWidth="0.45"
                strokeDasharray="1.6 1.2"
              />
              <circle
                cx={hx}
                cy={hy}
                r={site.hotRadiusPct}
                fill="rgba(220, 38, 38, 0.16)"
                stroke="#ef4444"
                strokeWidth="0.55"
                strokeDasharray="1.4 1.0"
              />
            </g>
          )}

          {/* Layer 3: Wind Plume (Train shows explicit warning cone; Combat/Nightmare show realistic smoke drift ONLY!) */}
          {showWindPlume && (
            <g>
              {isTrain && (
                <polygon
                  points={plumePoints}
                  fill="url(#ahPlumeCone)"
                  stroke={isHazmat ? '#f59e0b' : '#f87171'}
                  strokeWidth="0.45"
                  strokeDasharray="1.4 1.0"
                />
              )}
              {smokeOffsets.map((p) => (
                <circle
                  key={p.key}
                  cx={p.cx}
                  cy={p.cy}
                  r={p.r}
                  fill="url(#ahSmokePuff)"
                  opacity={p.opacity}
                />
              ))}
              {/* Subtle pulsing hazard epicenter ring */}
              <circle cx={hx} cy={hy} r="2.8" fill="rgba(239, 68, 68, 0.35)" stroke="#ef4444" strokeWidth="0.55" />
            </g>
          )}

          {/* Connected ICS Logistics Path: Hazard -> (Decon) -> Treatment -> Staging */}
          {placements.treatment && (
            <line
              x1={placements.decon ? placements.decon.x : hx}
              y1={placements.decon ? placements.decon.y : hy}
              x2={placements.treatment.x}
              y2={placements.treatment.y}
              stroke="#4ade80"
              strokeWidth="0.5"
              strokeDasharray="1.5 1.1"
              opacity="0.82"
            />
          )}
          {placements.decon && (
            <line
              x1={hx}
              y1={hy}
              x2={placements.decon.x}
              y2={placements.decon.y}
              stroke="#fb923c"
              strokeWidth="0.5"
              strokeDasharray="1.5 1.1"
              opacity="0.85"
            />
          )}
          {placements.treatment && placements.staging && (
            <line
              x1={placements.treatment.x}
              y1={placements.treatment.y}
              x2={placements.staging.x}
              y2={placements.staging.y}
              stroke="#38bdf8"
              strokeWidth="0.5"
              strokeDasharray="1.5 1.1"
              opacity="0.85"
            />
          )}
        </svg>

        {/* LAYER 1: Real Hsinchu Road Names & Hospital Direction Vectors */}
        {showRoads &&
          (site.roadLabels || []).map((rd, idx) => (
            <div
              key={`rd-lbl-${idx}`}
              style={{
                position: 'absolute',
                left: `${rd.x}%`,
                top: `${rd.y}%`,
                transform: 'translate(-50%, -50%)',
                padding: '2px 7px',
                borderRadius: '999px',
                backgroundColor: 'rgba(15, 23, 42, 0.84)',
                color: '#f8fafc',
                border: '1px solid rgba(56, 189, 248, 0.72)',
                fontSize: 'clamp(0.56rem, 1.35vw, 0.72rem)',
                fontWeight: 800,
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
                boxShadow: '0 2px 6px rgba(0,0,0,0.45)'
              }}
            >
              {rd.text}
            </div>
          ))}

        {/* LAYER 2: Key Scenario Buildings & Open Staging Plazas */}
        {showLandmarks &&
          (site.landmarkLabels || []).map((lm, idx) => {
            const palette = {
              hazard: { bg: 'rgba(185, 28, 28, 0.92)', bd: '#fca5a5' },
              park: { bg: 'rgba(21, 128, 61, 0.88)', bd: '#86efac' },
              special: { bg: 'rgba(180, 83, 9, 0.90)', bd: '#fde047' },
              lot: { bg: 'rgba(3, 105, 161, 0.88)', bd: '#7dd3fc' }
            };
            const st = palette[lm.kind] || palette.lot;
            return (
              <div
                key={`lm-lbl-${idx}`}
                style={{
                  position: 'absolute',
                  left: `${lm.x}%`,
                  top: `${lm.y}%`,
                  transform: 'translate(-50%, -50%)',
                  padding: '2px 7px',
                  borderRadius: '999px',
                  backgroundColor: st.bg,
                  color: '#ffffff',
                  border: `1px solid ${st.bd}`,
                  fontSize: 'clamp(0.56rem, 1.35vw, 0.72rem)',
                  fontWeight: 900,
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.48)'
                }}
              >
                {lm.text}
              </div>
            );
          })}

        {/* LAYER 4: Placed Commander Station Pins */}
        {Object.entries(placements).map(([fKey, rec]) => {
          if (!rec) return null;
          const meta = FACILITY_META[fKey];
          if (!meta) return null;
          // In train mode show live safety color; in combat/nightmare keep neutral so ZERO mid-game spoiler!
          const borderClr = isTrain ? (rec.danger ? '#ef4444' : rec.optimal ? '#4ade80' : '#facc15') : meta.border;
          return (
            <div
              key={fKey}
              style={{
                position: 'absolute',
                left: `${rec.x}%`,
                top: `${rec.y}%`,
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                pointerEvents: 'none',
                zIndex: 14
              }}
            >
              <div
                style={{
                  padding: '3px 8px',
                  borderRadius: '10px',
                  backgroundColor: meta.bg,
                  color: '#ffffff',
                  border: `2px solid ${borderClr}`,
                  fontSize: '0.72rem',
                  fontWeight: 900,
                  whiteSpace: 'nowrap',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.55)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                <span>{meta.icon}</span>
                <span>{meta.short}</span>
                {isTrain && rec.danger && <span style={{ color: '#fca5a5' }}>⚠️</span>}
              </div>
              <div
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  backgroundColor: borderClr,
                  border: '2px solid #ffffff',
                  marginTop: '2px'
                }}
              />
            </div>
          );
        })}

        {/* Live Wind Vane & North Compass Badge (Top-Left below Top Bar) */}
        <div
          className="ah-hud-glass"
          style={{
            position: 'absolute',
            top: `${rightControlsTop}px`,
            left: '10px',
            borderRadius: '12px',
            padding: '0.32rem 0.55rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            fontSize: '0.68rem',
            fontWeight: 800,
            zIndex: 22,
            pointerEvents: 'none'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#7dd3fc' }}>
            <Compass size={13} /> N↑
          </span>
          <span style={{ opacity: 0.35 }}>|</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: cmd.windShifted ? '#fde047' : 'var(--hud-text)' }}>
            <Wind size={13} color={cmd.windShifted ? '#facc15' : '#38bdf8'} />
            <span
              style={{
                display: 'inline-block',
                transform: `rotate(${windArrowAngle}deg)`,
                fontWeight: 900,
                fontSize: '0.82rem',
                color: '#fde047'
              }}
            >
              ↑
            </span>
            <span className="ah-num">
              {getWindCompassLabel(windDeg)} {windSpeed}m/s
            </span>
          </span>
        </div>

        {/* Google-Maps-Style Floating Layer Switcher & 3D Toggle (Right Edge) */}
        <div
          style={{
            position: 'absolute',
            top: `${rightControlsTop}px`,
            right: '10px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: '6px',
            zIndex: 26
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setLayerMenuOpen((v) => !v)}
            className="ah-btn ah-hud-glass"
            style={{
              padding: '6px 10px',
              borderRadius: '999px',
              fontSize: '0.72rem',
              borderColor: layerMenuOpen ? 'var(--accent)' : 'var(--hud-border)'
            }}
          >
            <Layers size={13} color="var(--accent)" />
            <span>圖層</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRealBuildings((v) => !v)}
            className="ah-btn ah-hud-glass"
            title="類似 Google Maps：一鍵切換衛星實景建物與純路網圖資"
            style={{ padding: '6px 10px', borderRadius: '999px', fontSize: '0.72rem' }}
          >
            {showRealBuildings ? <MapIcon size={13} color="#4ade80" /> : <Satellite size={13} color="#38bdf8" />}
            <span>{showRealBuildings ? '隱藏建物' : '衛星實景'}</span>
          </button>

          {cmdPhase === 'OPS' && onSwitchTo3D && (
            <button
              type="button"
              onClick={onSwitchTo3D}
              className="ah-btn"
              style={{
                padding: '6px 11px',
                borderRadius: '999px',
                fontSize: '0.72rem',
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
                boxShadow: '0 4px 14px rgba(0,0,0,0.38)'
              }}
            >
              <span>返回 3D 實戰 →</span>
            </button>
          )}

          {layerMenuOpen && (
            <div
              className="ah-hud-glass-strong anim-slide-up"
              style={{
                borderRadius: '12px',
                padding: '0.5rem 0.6rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.34rem',
                minWidth: '158px',
                fontSize: '0.72rem',
                fontWeight: 800
              }}
            >
              <div style={{ fontSize: '0.66rem', color: 'var(--hud-text-dim)', marginBottom: '2px' }}>地圖顯示圖層</div>
              {[
                { label: '真實建物（衛星底圖）', val: showRealBuildings, toggle: () => setShowRealBuildings((v) => !v) },
                { label: '路名與醫院方位', val: showRoads, toggle: () => setShowRoads((v) => !v) },
                { label: '關鍵建物與腹地', val: showLandmarks, toggle: () => setShowLandmarks((v) => !v) },
                { label: '風向與煙霧羽流', val: showWindPlume, toggle: () => setShowWindPlume((v) => !v) },
                ...(isTrain
                  ? [{ label: '熱暖冷參考圈(訓練)', val: showZoneGuide, toggle: () => setShowZoneGuide((v) => !v) }]
                  : [])
              ].map((row) => (
                <button
                  key={row.label}
                  type="button"
                  onClick={row.toggle}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.45rem',
                    border: 'none',
                    background: row.val ? 'rgba(56,189,248,0.16)' : 'rgba(255,255,255,0.05)',
                    color: row.val ? '#ffffff' : 'var(--hud-text-dim)',
                    padding: '4px 7px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.7rem',
                    fontWeight: 800
                  }}
                >
                  <span>{row.label}</span>
                  {row.val ? <Eye size={12} color="#38bdf8" /> : <EyeOff size={12} />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Train-Mode Safety Confirmation Pill (NEVER shown in Combat / Nightmare!) */}
        {isTrain && trainConfirm && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="ah-hud-glass-strong anim-slide-up"
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              padding: '0.75rem 0.9rem',
              borderRadius: '14px',
              border: '2px solid #facc15',
              maxWidth: '330px',
              width: '88%',
              zIndex: 45,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#fde047', fontWeight: 900, fontSize: '0.82rem' }}>
              <AlertTriangle size={16} />
              <span>訓練模式安全提醒</span>
            </div>
            <div style={{ fontSize: '0.76rem', color: '#f8fafc', lineHeight: 1.45 }}>
              {trainConfirm.reason}。建議點擊上風安全處重新設置！
            </div>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button
                type="button"
                onClick={() => setTrainConfirm(null)}
                className="ah-btn"
                style={{ flex: 1, minHeight: '36px', backgroundColor: 'var(--accent)', color: 'var(--accent-fg)', fontSize: '0.74rem' }}
              >
                重選安全位置
              </button>
              <button
                type="button"
                onClick={() => {
                  onPlaceFacility?.(trainConfirm.facility, trainConfirm.pt);
                  setTrainConfirm(null);
                }}
                className="ah-btn"
                style={{ padding: '0 0.7rem', minHeight: '36px', backgroundColor: 'rgba(255,255,255,0.1)', color: '#cbd5e1', fontSize: '0.72rem' }}
              >
                仍設此處
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

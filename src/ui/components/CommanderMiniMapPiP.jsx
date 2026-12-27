import React from 'react';
import { Map as MapIcon, Wind } from 'lucide-react';
import {
  getCommanderSiteConfig,
  getDownwindVectorPct,
  getWindCompassLabel
} from '../../assets/data/commander_sites';

const DOT_COLORS = {
  icp: '#38bdf8',
  decon: '#fb923c',
  treatment: '#4ade80',
  staging: '#a78bfa'
};

/**
 * Plan 3 Close-Up Inspection PiP Tactical Mini-Map Radar
 * Shown at top-left during Close-Up 3D Inspection so the Commander always retains full
 * macro wind-plume & 4-station spatial awareness and can jump back to the 3D Sandtable in 1 tap!
 */
export default function CommanderMiniMapPiP({ gameStateData, onReturnToMacro, topOffset = 104 }) {
  const scenarioId = gameStateData?.currentScenario?.id || 'scenario_collapse';
  const cmd = gameStateData?.commander || {};
  const site = getCommanderSiteConfig(scenarioId);
  const preset = cmd.weatherPreset || site.presets[0];
  const windDeg = cmd.currentWindDeg ?? preset.windFromDeg;
  const placements = cmd.placements || {};
  const crisisMarkers = cmd.crisisMarkers || [];
  const interIssues = cmd.interference?.issues || [];
  const pendingCrisis = cmd.pendingCrisisDeployment;

  const { dx, dy } = getDownwindVectorPct(windDeg);
  const hx = site.hazard.x;
  const hy = site.hazard.y;
  const len = Math.min(46, (preset?.plumeLengthPct ?? 52) * 0.72);
  const halfAng = ((preset?.plumeHalfAngleDeg ?? 28) * Math.PI) / 180;
  const baseAng = Math.atan2(dy, dx);
  const x1 = hx + Math.cos(baseAng - halfAng) * len;
  const y1 = hy + Math.sin(baseAng - halfAng) * len;
  const x2 = hx + Math.cos(baseAng + halfAng) * len;
  const y2 = hy + Math.sin(baseAng + halfAng) * len;

  const hasAlert = Boolean(pendingCrisis) || interIssues.length > 0 || Boolean(cmd.windShifted);

  return (
    <div
      style={{
        position: 'absolute',
        top: `${topOffset}px`,
        left: '10px',
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        gap: '5px',
        pointerEvents: 'auto'
      }}
    >
      {/* Square Aerial Tactical Radar Card */}
      <button
        type="button"
        onClick={onReturnToMacro}
        title="點擊返回巨觀 3D 指揮沙盤"
        className="ah-hud-glass-strong"
        style={{
          position: 'relative',
          width: '112px',
          height: '84px',
          padding: 0,
          borderRadius: '12px',
          overflow: 'hidden',
          border: `1.5px solid ${hasAlert ? '#facc15' : 'rgba(56,189,248,0.68)'}`,
          boxShadow: hasAlert
            ? '0 4px 16px rgba(234,179,8,0.38)'
            : '0 4px 14px rgba(0,0,0,0.45)',
          cursor: 'pointer'
        }}
      >
        <img
          src={site.aerialImage}
          alt={site.shortSite}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.72,
            display: 'block'
          }}
        />

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        >
          {/* Downwind Plume Cone */}
          <polygon
            points={`${hx},${hy} ${x1},${y1} ${x2},${y2}`}
            fill={site.requiresDecon ? 'rgba(250, 204, 21, 0.38)' : 'rgba(248, 113, 113, 0.34)'}
          />

          {/* Logistics lines */}
          {placements.decon && (
            <line
              x1={hx}
              y1={hy}
              x2={placements.decon.x}
              y2={placements.decon.y}
              stroke="#fb923c"
              strokeWidth="1.4"
              strokeDasharray="2.5 2"
            />
          )}
          {placements.treatment && (
            <line
              x1={placements.decon ? placements.decon.x : hx}
              y1={placements.decon ? placements.decon.y : hy}
              x2={placements.treatment.x}
              y2={placements.treatment.y}
              stroke="#4ade80"
              strokeWidth="1.4"
              strokeDasharray="2.5 2"
            />
          )}
          {placements.treatment && placements.staging && (
            <line
              x1={placements.treatment.x}
              y1={placements.treatment.y}
              x2={placements.staging.x}
              y2={placements.staging.y}
              stroke={interIssues.some((i) => i.code === 'TREAT_STAGE_OVERLAP') ? '#ef4444' : '#38bdf8'}
              strokeWidth="1.6"
            />
          )}

          {/* Hazard Core */}
          <circle cx={hx} cy={hy} r="4.6" fill="#ef4444" stroke="#ffffff" strokeWidth="1.4" />

          {/* Placed Facilities */}
          {['icp', 'decon', 'treatment', 'staging'].map((k) => {
            const p = placements[k];
            if (!p) return null;
            return (
              <circle
                key={k}
                cx={p.x}
                cy={p.y}
                r="4.2"
                fill={p.danger ? '#ef4444' : DOT_COLORS[k]}
                stroke="#ffffff"
                strokeWidth="1.3"
              />
            );
          })}

          {/* Manual Crisis Markers */}
          {crisisMarkers.map((cm) => (
            <circle
              key={cm.id}
              cx={cm.x}
              cy={cm.y}
              r="3.2"
              fill={cm.safe ? '#10b981' : '#f97316'}
              stroke="#ffffff"
              strokeWidth="1"
            />
          ))}
        </svg>

        {/* Compact Wind Corner Pill */}
        <div
          style={{
            position: 'absolute',
            bottom: '3px',
            left: '4px',
            backgroundColor: 'rgba(15,23,42,0.85)',
            color: '#fde047',
            borderRadius: '6px',
            padding: '1px 4px',
            fontSize: '0.54rem',
            fontWeight: 900,
            display: 'flex',
            alignItems: 'center',
            gap: '2px'
          }}
        >
          <Wind size={9} />
          <span>{getWindCompassLabel(windDeg).split(' ')[0]}</span>
        </div>
      </button>

      {/* 1-Tap Return to Macro 3D Command Sandtable Pill */}
      <button
        type="button"
        onClick={onReturnToMacro}
        className="ah-btn"
        style={{
          padding: '5px 8px',
          borderRadius: '999px',
          fontSize: '0.67rem',
          fontWeight: 900,
          backgroundColor: hasAlert ? '#dc2626' : 'rgba(15,23,42,0.9)',
          color: '#ffffff',
          border: `1px solid ${hasAlert ? '#fde047' : '#38bdf8'}`,
          boxShadow: '0 4px 12px rgba(0,0,0,0.4)'
        }}
      >
        <MapIcon size={12} />
        <span>{pendingCrisis ? '📍回沙盤部署' : '返回巨觀沙盤'}</span>
      </button>
    </div>
  );
}

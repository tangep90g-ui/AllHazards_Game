import React, { useState } from 'react';
import { gameState } from '../../core/StateManager';
import { useSkin } from '../theme/SkinContext';
import AudioControlPill from '../components/AudioControlPill';
import { Flag, HeartPulse, Truck, CheckCircle2 } from 'lucide-react';

const TOKEN_DEFS = [
  { id: 'action_icp', icon: Flag, color: '#06b6d4', rule: { hot: 10, warm: 100, cold: 250 } },
  { id: 'action_setup_treatment', icon: HeartPulse, color: '#eab308', rule: { hot: 10, warm: 250, cold: 150 } },
  { id: 'action_setup_staging', icon: Truck, color: '#22c55e', rule: { hot: 10, warm: 60, cold: 250 } }
];

export default function SceneSizeupUI({ gameStateData }) {
  const { isPro, copy } = useSkin();
  const [activeToken, setActiveToken] = useState('action_icp');
  const [placedTokens, setPlacedTokens] = useState({});
  const [startTime] = useState(() => Date.now());

  const scenario = (gameStateData || gameState.getState()).currentScenario || {};

  const handleMapClick = (e) => {
    if (!activeToken) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(8, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));

    const dist = Math.sqrt(Math.pow(x - 50, 2) + Math.pow(y - 50, 2));
    let zone = 'cold';
    if (dist < 16) zone = 'hot';
    else if (dist < 34) zone = 'warm';

    const def = TOKEN_DEFS.find((t) => t.id === activeToken);
    const scoreEarned = def ? def.rule[zone] : 100;

    const nextPlaced = {
      ...placedTokens,
      [activeToken]: { x, y, zone, score: scoreEarned }
    };
    setPlacedTokens(nextPlaced);

    // Auto-select next unplaced facility for smooth one-thumb mobile setup
    const nextUnplaced = TOKEN_DEFS.find((t) => !nextPlaced[t.id]);
    setActiveToken(nextUnplaced ? nextUnplaced.id : null);
  };

  const allPlaced = Object.keys(placedTokens).length === TOKEN_DEFS.length;

  const handleConfirm = () => {
    const elapsed = (Date.now() - startTime) / 1000;
    const timeBonus = elapsed < 12 ? 250 : elapsed < 25 ? 120 : 40;
    const zoneScore = Object.values(placedTokens).reduce((acc, t) => acc + t.score, 0);
    const assets = Object.entries(placedTokens).map(([id, data]) => ({
      id,
      x: data.x,
      y: data.y,
      type: id
    }));
    gameState.completeSetupPhase(zoneScore + timeBonus, assets);
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        padding: '0.75rem 0.9rem calc(0.9rem + env(safe-area-inset-bottom, 0px))',
        gap: '0.65rem',
        overflow: 'hidden'
      }}
    >
      {/* Header */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexShrink: 0 }}>
        <div>
          <h1 style={{ fontSize: '1.05rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <CheckCircle2 size={18} color="var(--accent)" />
            {copy.sizeup.title}
          </h1>
          <p style={{ fontSize: '0.74rem', color: 'var(--text-dim)', marginTop: '2px' }}>{copy.sizeup.subtitle}</p>
        </div>
        <AudioControlPill compact />
      </header>

      {/* Interactive Zone Map */}
      <div
        onClick={handleMapClick}
        className="ah-card"
        style={{
          flex: 1,
          position: 'relative',
          overflow: 'hidden',
          cursor: activeToken ? 'crosshair' : 'pointer',
          minHeight: '220px',
          backgroundColor: isPro ? '#090e1a' : '#fef3c7'
        }}
      >
        {isPro && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `url(${scenario.bgImage || '/maps/site_collapse.jpg'})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              opacity: 0.28,
              pointerEvents: 'none'
            }}
          />
        )}

        {/* Cold Zone Label */}
        <div
          style={{
            position: 'absolute',
            top: '10px',
            left: '12px',
            fontSize: '0.72rem',
            fontWeight: 800,
            color: isPro ? '#38bdf8' : '#0369a1',
            backgroundColor: 'var(--bg-card)',
            padding: '2px 8px',
            borderRadius: 'var(--radius-pill)',
            border: '1px solid var(--border-subtle)'
          }}
        >
          {copy.sizeup.coldZone}
        </div>

        {/* Warm Zone Circle */}
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '66%',
            height: '66%',
            borderRadius: '50%',
            border: '2px dashed var(--color-yellow)',
            backgroundColor: 'rgba(234, 179, 8, 0.08)',
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none'
          }}
        >
          <span
            style={{
              marginTop: '8px',
              fontSize: '0.7rem',
              fontWeight: 800,
              color: isPro ? '#fde047' : '#b45309'
            }}
          >
            {copy.sizeup.warmZone}
          </span>
        </div>

        {/* Hot Zone Circle */}
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '32%',
            height: '32%',
            borderRadius: '50%',
            border: '2px dashed var(--color-red)',
            backgroundColor: 'rgba(239, 68, 68, 0.16)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '4px',
            pointerEvents: 'none'
          }}
        >
          <span style={{ fontSize: '0.7rem', fontWeight: 900, color: 'var(--color-red)' }}>
            {copy.sizeup.hotZone}
          </span>
        </div>

        {/* Placed Tokens */}
        {TOKEN_DEFS.map((def) => {
          const placed = placedTokens[def.id];
          if (!placed) return null;
          const IconComp = def.icon;
          const tCopy = copy.sizeup.tokens[def.id];
          return (
            <div
              key={def.id}
              onClick={(e) => {
                e.stopPropagation();
                setActiveToken(def.id);
              }}
              style={{
                position: 'absolute',
                top: `${placed.y}%`,
                left: `${placed.x}%`,
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
                cursor: 'pointer'
              }}
            >
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--bg-card)',
                  border: `2.5px solid ${def.color}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.35)'
                }}
              >
                <IconComp size={20} color={def.color} />
              </div>
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  backgroundColor: 'var(--bg-card)',
                  padding: '1px 6px',
                  borderRadius: '4px',
                  border: '1px solid var(--border-subtle)',
                  whiteSpace: 'nowrap'
                }}
              >
                {tCopy.name} (+{placed.score})
              </span>
            </div>
          );
        })}
      </div>

      {/* Bottom Thumb-Zone Token Selector */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', flexShrink: 0 }}>
        {TOKEN_DEFS.map((def) => {
          const IconComp = def.icon;
          const isSel = activeToken === def.id;
          const placed = placedTokens[def.id];
          const tCopy = copy.sizeup.tokens[def.id];
          return (
            <button
              key={def.id}
              type="button"
              onClick={() => setActiveToken(def.id)}
              className="ah-card ah-btn"
              style={{
                flexDirection: 'column',
                padding: '0.6rem 0.45rem',
                border: `2px solid ${isSel ? 'var(--accent)' : (placed ? 'var(--color-green)' : 'var(--border-subtle)')}`,
                backgroundColor: isSel ? 'var(--accent-soft)' : 'var(--bg-card)',
                textAlign: 'center'
              }}
            >
              <IconComp size={20} color={def.color} />
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-main)' }}>{tCopy.name}</span>
              <span style={{ fontSize: '0.64rem', color: placed ? 'var(--color-green)' : 'var(--text-dim)', fontWeight: 600 }}>
                {placed ? `✓ 已設置 (+${placed.score})` : tCopy.hint}
              </span>
            </button>
          );
        })}
      </div>

      {allPlaced && (
        <button
          type="button"
          onClick={handleConfirm}
          className="ah-btn"
          style={{
            width: '100%',
            minHeight: '50px',
            backgroundColor: 'var(--color-green)',
            color: '#ffffff',
            fontSize: '1rem',
            flexShrink: 0
          }}
        >
          ✓ {copy.sizeup.confirmBtn}
        </button>
      )}
    </div>
  );
}

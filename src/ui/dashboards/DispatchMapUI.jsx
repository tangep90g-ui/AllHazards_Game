import React from 'react';
import { gameState } from '../../core/StateManager';
import { useSkin, ART_STYLES } from '../theme/SkinContext';
import { ROLES_ORDER } from '../theme/skinCopy';
import {
  LocateFixed,
  AlertTriangle,
  ScanEye,
  HeartPulse,
  Ambulance,
  Radio,
  Award,
  RefreshCw,
  TrendingUp,
  User,
  Check,
  Palette
} from 'lucide-react';
import { HistoryService } from '../../services/historyService';

export function getCareerRank(xp = 0) {
  const tiers = [
    { min: 0, title: '實習救護員 Lv.1', next: 300 },
    { min: 300, title: '初級救護員 (EMT-1) Lv.2', next: 800 },
    { min: 800, title: '現場檢傷官 Lv.3', next: 1600 },
    { min: 1600, title: '醫療處置組長 Lv.4', next: 2800 },
    { min: 2800, title: '現場總指揮官 (IC) Lv.5', next: null }
  ];
  let current = tiers[0];
  for (const t of tiers) {
    if (xp >= t.min) current = t;
  }
  const progress = current.next
    ? Math.min(100, Math.round(((xp - current.min) / (current.next - current.min)) * 100))
    : 100;
  return {
    title: current.title,
    xp,
    nextXp: current.next,
    progress
  };
}

const ROLE_META = {
  TRIAGE: { icon: ScanEye, color: '#ef4444' },
  TREATMENT: { icon: HeartPulse, color: '#eab308' },
  TRANSPORT: { icon: Ambulance, color: '#22c55e' },
  COMMANDER: { icon: Radio, color: '#38bdf8' }
};

export default function DispatchMapUI({ gameStateData }) {
  const { style, setStyle, copy } = useSkin();
  const state = gameStateData || gameState.getState();
  const scenario = state.currentScenario || {};
  const dispatch = scenario.dispatchData || {};
  const selectedRole = state.playerRole || 'TRIAGE';
  const rank = getCareerRank(state.careerXp);
  const activeRoleCopy = copy.roles[selectedRole] || copy.roles.TRIAGE;
  const activeStyleMeta = ART_STYLES[style] || ART_STYLES.realistic;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        overflowY: 'auto',
        padding: 'max(10px, env(safe-area-inset-top, 0px)) 10px max(12px, env(safe-area-inset-bottom, 0px))'
      }}
    >
      {/* Dynamic Live Background Matching Selected Art Style */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundImage: `url(${activeStyleMeta.previewImg})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: style === 'realistic' ? 'brightness(0.32) blur(4px) scale(1.04)' : 'brightness(0.38) blur(4px) scale(1.04)',
          transition: 'background-image 0.35s ease, filter 0.35s ease',
          zIndex: 0,
          pointerEvents: 'none'
        }}
      />
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background:
            style === 'realistic'
              ? 'linear-gradient(180deg, rgba(10,16,28,0.68) 0%, rgba(10,16,28,0.88) 100%)'
              : 'linear-gradient(180deg, rgba(38,28,22,0.58) 0%, rgba(28,20,16,0.86) 100%)',
          zIndex: 0,
          pointerEvents: 'none'
        }}
      />

      <div
        style={{
          position: 'relative',
          zIndex: 10,
          width: '100%',
          maxWidth: '520px',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem'
        }}
      >
        {/* Top Compact Identity & Progress Bar */}
        <div
          className="ah-hud-glass"
          style={{
            borderRadius: 'var(--radius-card)',
            padding: '0.45rem 0.65rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.45rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
            <User size={14} color="var(--accent)" style={{ flexShrink: 0 }} />
            <input
              type="text"
              value={state.playerCallsign || HistoryService.getActivePlayer()}
              onChange={(e) => gameState.setPlayerCallsign(e.target.value)}
              placeholder="救護代號"
              style={{
                padding: '0.2rem 0.45rem',
                borderRadius: '8px',
                border: '1px solid var(--hud-border)',
                backgroundColor: 'rgba(0,0,0,0.28)',
                color: 'var(--hud-text)',
                fontWeight: 800,
                fontSize: '0.76rem',
                width: '102px'
              }}
            />
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                color: 'var(--hud-text-dim)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              <Award size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '2px' }} />
              {rank.title}
            </span>
          </div>

          <button
            type="button"
            onClick={() => gameState.openProgressReview('DISPATCH')}
            className="ah-btn"
            style={{
              padding: '0.32rem 0.62rem',
              fontSize: '0.72rem',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--border-neon)',
              whiteSpace: 'nowrap',
              flexShrink: 0
            }}
          >
            <TrendingUp size={13} />
            <span>演練紀錄</span>
          </button>
        </div>

        {/* 1. Pre-Game 3D Visual Style Selector (Scheme 1 vs Scheme 3) */}
        <div
          className="ah-hud-glass-strong"
          style={{
            borderRadius: 'var(--radius-card)',
            padding: '0.6rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.3rem', color: 'var(--accent)' }}>
              <Palette size={14} />
              選擇 3D 現場風格（進入前選擇・隨時可切換）
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
            {['realistic', 'clay'].map((key) => {
              const meta = ART_STYLES[key];
              const active = style === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStyle(key)}
                  style={{
                    position: 'relative',
                    textAlign: 'left',
                    padding: 0,
                    overflow: 'hidden',
                    borderRadius: 'var(--radius-btn)',
                    border: `2px solid ${active ? 'var(--accent)' : 'var(--hud-border)'}`,
                    backgroundColor: active ? 'rgba(56,189,248,0.12)' : 'rgba(0,0,0,0.28)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    transition: 'transform 0.14s ease, border-color 0.18s ease',
                    transform: active ? 'scale(1.01)' : 'none',
                    boxShadow: active ? '0 0 0 2px rgba(56,189,248,0.24)' : 'none'
                  }}
                >
                  <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', overflow: 'hidden' }}>
                    <img
                      src={meta.previewImg}
                      alt={meta.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                        filter: active ? 'none' : 'brightness(0.75) saturate(0.85)'
                      }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: '5px',
                        left: '5px',
                        fontSize: '0.62rem',
                        fontWeight: 900,
                        padding: '2px 6px',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(15,23,42,0.78)',
                        color: '#ffffff',
                        backdropFilter: 'blur(4px)'
                      }}
                    >
                      {meta.badge}
                    </span>
                    {active && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '5px',
                          right: '5px',
                          width: '20px',
                          height: '20px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-fg)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <Check size={13} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <div style={{ padding: '0.4rem 0.5rem' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 900, color: 'var(--hud-text)' }}>
                      {meta.icon} {meta.name}
                    </div>
                    <div style={{ fontSize: '0.65rem', color: 'var(--hud-text-dim)', lineHeight: 1.3, marginTop: '2px' }}>
                      {meta.tagline}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Compact Scenario + Difficulty Strip */}
        <div
          className="ah-hud-glass-strong"
          style={{
            borderRadius: 'var(--radius-card)',
            padding: '0.65rem 0.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                padding: '2px 7px',
                borderRadius: '999px',
                backgroundColor: 'rgba(239,68,68,0.2)',
                color: '#fca5a5',
                fontSize: '0.66rem',
                fontWeight: 800
              }}
            >
              <AlertTriangle size={11} />
              {copy.dispatch.badge}
            </span>

            <div style={{ display: 'flex', gap: '0.3rem' }}>
              <button
                type="button"
                onClick={() =>
                  gameState.setLaunchOptions({
                    seedMode: state.seedMode === 'daily' ? 'random' : 'daily'
                  })
                }
                className="ah-btn"
                style={{
                  padding: '0.2rem 0.5rem',
                  fontSize: '0.66rem',
                  backgroundColor: state.seedMode === 'daily' ? 'var(--accent)' : 'rgba(255,255,255,0.08)',
                  color: state.seedMode === 'daily' ? 'var(--accent-fg)' : 'var(--hud-text-dim)'
                }}
              >
                {copy.dispatch.dailyMode}
              </button>
              {state.seedMode !== 'daily' && (
                <button
                  type="button"
                  onClick={() => gameState.resetGame({ difficulty: state.difficulty, seedMode: 'random' })}
                  className="ah-btn"
                  style={{
                    padding: '0.2rem 0.5rem',
                    fontSize: '0.66rem',
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    color: 'var(--hud-text-dim)'
                  }}
                >
                  <RefreshCw size={10} /> 換災情
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <h1 style={{ fontSize: '1.08rem', fontWeight: 900, lineHeight: 1.2, color: 'var(--hud-text)' }}>
              {scenario.title}
            </h1>
            <div style={{ fontSize: '0.7rem', color: 'var(--accent)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <LocateFixed size={12} />
              <span>{dispatch.location}</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.35rem', marginTop: '0.15rem' }}>
            {['train', 'combat', 'nightmare'].map((dKey) => {
              const active = state.difficulty === dKey;
              const info = copy.difficulties[dKey];
              return (
                <button
                  key={dKey}
                  type="button"
                  onClick={() => gameState.setLaunchOptions({ difficulty: dKey })}
                  className="ah-btn"
                  style={{
                    padding: '0.32rem 0.25rem',
                    fontSize: '0.72rem',
                    backgroundColor: active ? 'var(--accent)' : 'rgba(255,255,255,0.06)',
                    color: active ? 'var(--accent-fg)' : 'var(--hud-text-dim)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--hud-border)'}`
                  }}
                >
                  <span>{info.label}</span>
                  <span style={{ fontSize: '0.62rem', opacity: 0.85, fontWeight: 600 }}>· {info.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Compact 2x2 Role Picker + Direct Launch Button */}
        <div
          className="ah-hud-glass-strong"
          style={{
            borderRadius: 'var(--radius-card)',
            padding: '0.6rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem'
          }}
        >
          <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--hud-text-dim)' }}>
            {copy.roles.sectionTitle}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.4rem' }}>
            {ROLES_ORDER.map((rKey) => {
              const meta = ROLE_META[rKey];
              const IconComp = meta.icon;
              const rCopy = copy.roles[rKey];
              const isSelected = selectedRole === rKey;

              return (
                <button
                  key={rKey}
                  type="button"
                  onClick={() => gameState.setLaunchOptions({ playerRole: rKey })}
                  style={{
                    textAlign: 'left',
                    padding: '0.5rem 0.58rem',
                    borderRadius: 'var(--radius-btn)',
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'rgba(255,255,255,0.05)',
                    border: `1.5px solid ${isSelected ? 'var(--accent)' : 'var(--hud-border)'}`,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.2rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span
                        style={{
                          width: '24px',
                          height: '24px',
                          borderRadius: '7px',
                          backgroundColor: `${meta.color}28`,
                          color: meta.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <IconComp size={14} />
                      </span>
                      <span style={{ fontSize: '0.84rem', fontWeight: 900, color: 'var(--hud-text)' }}>
                        {rCopy.name}
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: '0.58rem',
                        fontWeight: 800,
                        padding: '1px 5px',
                        borderRadius: '999px',
                        backgroundColor: isSelected ? 'var(--accent)' : 'rgba(255,255,255,0.1)',
                        color: isSelected ? 'var(--accent-fg)' : 'var(--hud-text-dim)'
                      }}
                    >
                      {rCopy.badge}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.67rem', lineHeight: 1.32, color: 'var(--hud-text-dim)' }}>
                    {rCopy.tagline}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => gameState.initResponsePhase()}
            className="ah-btn"
            style={{
              width: '100%',
              minHeight: '48px',
              padding: '0.7rem 1rem',
              backgroundColor: 'var(--color-red)',
              color: '#ffffff',
              fontSize: '0.96rem',
              boxShadow: '0 6px 20px rgba(220, 38, 38, 0.42)',
              marginTop: '0.15rem'
            }}
          >
            🚨 {copy.dispatch.quickStartBtn(activeRoleCopy.name)}
          </button>
        </div>
      </div>
    </div>
  );
}

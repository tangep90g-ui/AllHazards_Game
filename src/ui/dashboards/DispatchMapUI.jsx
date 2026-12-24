import React from 'react';
import { gameState } from '../../core/StateManager';
import { useSkin, SkinSwitchPill } from '../theme/SkinContext';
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
  Sparkles,
  TrendingUp,
  User
} from 'lucide-react';
import { HistoryService } from '../../services/historyService';

export function getCareerRank(xp = 0, isPro = true) {
  const tiers = [
    { min: 0, pro: '實習救護員 Lv.1', pub: '熱心見習生 Lv.1', next: 300 },
    { min: 300, pro: '初級救護員 (EMT-1) Lv.2', pub: '急救小幫手 Lv.2', next: 800 },
    { min: 800, pro: '現場檢傷官 Lv.3', pub: '急救小英雄 Lv.3', next: 1600 },
    { min: 1600, pro: '醫療處置組長 Lv.4', pub: '救援小隊長 Lv.4', next: 2800 },
    { min: 2800, pro: '現場總指揮官 (IC) Lv.5', pub: '城市守護神 Lv.5', next: null }
  ];
  let current = tiers[0];
  for (const t of tiers) {
    if (xp >= t.min) current = t;
  }
  const progress = current.next
    ? Math.min(100, Math.round(((xp - current.min) / (current.next - current.min)) * 100))
    : 100;
  return {
    title: isPro ? current.pro : current.pub,
    xp,
    nextXp: current.next,
    progress
  };
}

const ROLE_META = {
  TRIAGE: { icon: ScanEye, color: '#ef4444' },
  TREATMENT: { icon: HeartPulse, color: '#eab308' },
  TRANSPORT: { icon: Ambulance, color: '#22c55e' },
  COMMANDER: { icon: Radio, color: '#06b6d4' }
};

export default function DispatchMapUI({ gameStateData }) {
  const { isPro, copy } = useSkin();
  const state = gameStateData || gameState.getState();
  const scenario = state.currentScenario || {};
  const dispatch = scenario.dispatchData || {};
  const selectedRole = state.playerRole || 'TRIAGE';
  const rank = getCareerRank(state.careerXp, isPro);

  const activeRoleCopy = copy.roles[selectedRole] || copy.roles.TRIAGE;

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
        padding: '0.85rem 0.9rem calc(1.25rem + env(safe-area-inset-bottom, 0px))'
      }}
    >
      {/* Background Layer */}
      {isPro ? (
        <>
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundImage: `url(${scenario.bgImage || '/bg_collapse.png'})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              filter: 'brightness(0.24) blur(2px)',
              zIndex: 0,
              pointerEvents: 'none'
            }}
          />
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundImage:
                'radial-gradient(circle at 50% 20%, rgba(220,38,38,0.18), transparent 65%), linear-gradient(rgba(34,211,238,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.04) 1px, transparent 1px)',
              backgroundSize: '100% 100%, 44px 44px, 44px 44px',
              zIndex: 0,
              pointerEvents: 'none'
            }}
          />
        </>
      ) : (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'linear-gradient(160deg, #fff7ed 0%, #ffedd5 55%, #fef3c7 100%)',
            zIndex: 0,
            pointerEvents: 'none'
          }}
        />
      )}

      <div
        style={{
          position: 'relative',
          zIndex: 10,
          width: '100%',
          maxWidth: '580px',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}
      >
        {/* Top Mode Toggle + Progress Review Tab Button */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.45rem' }}>
          <SkinSwitchPill size="segmented" />

          <button
            type="button"
            onClick={() => gameState.openProgressReview('DISPATCH')}
            className="ah-card ah-btn"
            style={{
              padding: '0.44rem 0.8rem',
              fontSize: '0.78rem',
              color: 'var(--accent)',
              border: '1.5px solid var(--border-main)'
            }}
          >
            <TrendingUp size={15} />
            <span>📊 演練紀錄與成長檢討</span>
          </button>
        </div>

        {/* Active Player Callsign Bar (Records Everyone's Progress!) */}
        <div
          className="ah-card"
          style={{
            padding: '0.55rem 0.85rem',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.45rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', fontWeight: 800 }}>
            <User size={15} color="var(--accent)" />
            <span>出勤學員代號：</span>
            <input
              type="text"
              value={state.playerCallsign || HistoryService.getActivePlayer()}
              onChange={(e) => gameState.setPlayerCallsign(e.target.value)}
              placeholder="輸入姓名或分隊代號"
              style={{
                padding: '0.25rem 0.55rem',
                borderRadius: 'var(--radius-btn)',
                border: '1.5px solid var(--border-main)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-main)',
                fontWeight: 900,
                fontSize: '0.8rem',
                width: '135px'
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.73rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
            <Award size={14} color="var(--accent)" />
            <span>{rank.title}</span>
          </div>
        </div>

        {/* Compact Scenario Briefing Card */}
        <div
          className="ah-card"
          style={{
            padding: '1rem',
            border: isPro ? '1.5px solid rgba(239,68,68,0.55)' : '2px solid var(--border-main)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', marginBottom: '0.4rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '2px 8px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'rgba(239,68,68,0.15)',
                color: 'var(--color-red)',
                fontSize: '0.7rem',
                fontWeight: 800
              }}
            >
              <AlertTriangle size={13} />
              {copy.dispatch.badge}
            </span>

            <div style={{ display: 'flex', gap: '0.35rem' }}>
              <button
                type="button"
                onClick={() =>
                  gameState.setLaunchOptions({
                    seedMode: state.seedMode === 'daily' ? 'random' : 'daily'
                  })
                }
                className="ah-btn"
                style={{
                  padding: '0.25rem 0.55rem',
                  fontSize: '0.7rem',
                  backgroundColor: state.seedMode === 'daily' ? 'var(--accent)' : 'var(--bg-surface)',
                  color: state.seedMode === 'daily' ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)'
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
                    padding: '0.25rem 0.55rem',
                    fontSize: '0.7rem',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <RefreshCw size={11} /> 換情境
                </button>
              )}
            </div>
          </div>

          <h1 style={{ fontSize: '1.3rem', fontWeight: 900, lineHeight: 1.2 }}>
            {isPro ? scenario.title : (scenario.publicTitle || scenario.title)}
          </h1>
          <div style={{ fontSize: '0.76rem', color: 'var(--accent)', fontWeight: 700, marginTop: '2px', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <LocateFixed size={13} />
            <span>{dispatch.location}</span>
          </div>

          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: '0.5rem' }}>
            {isPro ? dispatch.report : (dispatch.publicReport || dispatch.report)}
          </p>

          {/* Compact Difficulty Selector */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem', marginTop: '0.7rem' }}>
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
                    flexDirection: 'column',
                    gap: '1px',
                    padding: '0.4rem 0.3rem',
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    color: active ? 'var(--text-main)' : 'var(--text-dim)',
                    border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`
                  }}
                >
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: active ? 'var(--accent)' : 'inherit' }}>
                    {info.label}
                  </span>
                  <span style={{ fontSize: '0.62rem', fontWeight: 500 }}>{info.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2x2 Role Selection Cards (Core Playability Upgrade!) */}
        <div className="ah-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 900, color: 'var(--text-main)' }}>
            {copy.roles.sectionTitle}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.55rem' }}>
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
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-card)',
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    border: `2px solid ${isSelected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.35rem',
                    transition: 'all 0.15s ease',
                    transform: isSelected ? 'scale(1.01)' : 'none'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.3rem' }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '10px',
                        backgroundColor: `${meta.color}22`,
                        color: meta.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <IconComp size={18} />
                    </div>
                    <span
                      style={{
                        fontSize: '0.64rem',
                        fontWeight: 800,
                        padding: '2px 6px',
                        borderRadius: '999px',
                        backgroundColor: isSelected ? 'var(--accent)' : 'var(--bg-card)',
                        color: isSelected ? 'var(--accent-fg)' : 'var(--text-dim)'
                      }}
                    >
                      {rCopy.badge}
                    </span>
                  </div>

                  <div>
                    <div style={{ fontSize: '0.96rem', fontWeight: 900, color: 'var(--text-main)' }}>{rCopy.name}</div>
                    <div style={{ fontSize: '0.64rem', fontWeight: 700, color: 'var(--accent)' }}>{rCopy.eng}</div>
                  </div>

                  <div style={{ fontSize: '0.73rem', lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                    {rCopy.tagline}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Role AI Collaboration Callout */}
          <div
            style={{
              padding: '0.55rem 0.75rem',
              borderRadius: 'var(--radius-btn)',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.76rem',
              color: 'var(--accent)',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
          >
            <Sparkles size={15} style={{ flexShrink: 0 }} />
            <span>{activeRoleCopy.aiNote}</span>
          </div>

          {/* Launch Button */}
          <button
            type="button"
            onClick={() => gameState.initResponsePhase()}
            className="ah-btn"
            style={{
              width: '100%',
              minHeight: '54px',
              padding: '0.85rem 1rem',
              backgroundColor: 'var(--color-red)',
              color: '#ffffff',
              fontSize: '1.05rem',
              boxShadow: '0 6px 20px rgba(220, 38, 38, 0.35)'
            }}
          >
            🚨 {copy.dispatch.quickStartBtn(activeRoleCopy.name)}
          </button>
        </div>
      </div>
    </div>
  );
}

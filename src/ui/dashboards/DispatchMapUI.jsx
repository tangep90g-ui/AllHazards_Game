import React, { useState, useEffect, useMemo } from 'react';
import { gameState } from '../../core/StateManager';
import { soundEngine } from '../../core/SoundEngine';
import { useSkin } from '../theme/SkinContext';
import { ROLES_ORDER } from '../theme/skinCopy';
import scenariosData from '../../assets/data/scenarios.json';
import { preloadScenarioAssets } from '../components/Hsinchu3DStage';
import { loadMacroMiniKit } from '../components/CommanderMacroMap';
import AudioControlPill from '../components/AudioControlPill';
import {
  LocateFixed,
  ScanEye,
  HeartPulse,
  Ambulance,
  Radio,
  Award,
  TrendingUp,
  User,
  Flame,
  Trophy,
  Star,
  Link2,
  X,
  Play,
  Calendar
} from 'lucide-react';
import { HistoryService, SCENARIO_CATALOG_IDS } from '../../services/historyService';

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
  COMMANDER: { icon: Radio, color: '#38bdf8', short: '指揮' },
  TRIAGE: { icon: ScanEye, color: '#ef4444', short: '檢傷' },
  TREATMENT: { icon: HeartPulse, color: '#eab308', short: '處置' },
  TRANSPORT: { icon: Ambulance, color: '#22c55e', short: '後送' }
};

export default function DispatchMapUI({ gameStateData }) {
  const { copy } = useSkin();
  const state = gameStateData || gameState.getState();
  const scenario = state.currentScenario || scenariosData[0] || {};
  const dispatch = scenario.dispatchData || {};
  const selectedRole = state.playerRole || 'TRIAGE';
  const rank = getCareerRank(state.careerXp);
  const activeRoleCopy = copy.roles[selectedRole] || copy.roles.TRIAGE;

  const [showMedalBook, setShowMedalBook] = useState(false);
  const [linkToast, setLinkToast] = useState(null);

  // Zero-Wait Background 3D Preloading while player is in Lobby!
  useEffect(() => {
    const scenId = scenario.id || 'scenario_collapse';
    preloadScenarioAssets(scenId);
    loadMacroMiniKit();
  }, [scenario.id]);

  const medalData = useMemo(
    () => HistoryService.getMedalBookAndBadges(state.playerCallsign || 'ALL'),
    [state.playerCallsign, state.careerXp]
  );

  const activeScenStars = medalData.starMatrix[scenario.id] || {};
  const activeScenShort = SCENARIO_CATALOG_IDS.find((s) => s.id === scenario.id)?.short || scenario.title?.slice(0, 8) || '大新竹現場';
  const bgImg = scenario.bgImage || '/maps/site_collapse.jpg';

  const handleCopyClassroomLink = () => {
    soundEngine.playTap();
    const url = `${window.location.origin}${window.location.pathname}?seed=${encodeURIComponent(state.seedString || 'DAILY')}&scen=${encodeURIComponent(scenario.id || 'scenario_collapse')}&role=${encodeURIComponent(selectedRole)}&diff=${encodeURIComponent(state.difficulty || 'combat')}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(
        () => {
          setLinkToast('✓ 已複製課堂同題網址！');
          setTimeout(() => setLinkToast(null), 2600);
        },
        () => {
          setLinkToast(`同題網址已產生 (${state.seedString})`);
          setTimeout(() => setLinkToast(null), 2600);
        }
      );
    } else {
      setLinkToast(`同題代碼：${state.seedString}`);
      setTimeout(() => setLinkToast(null), 2600);
    }
  };

  const handleStartSingle = () => {
    soundEngine.unlock();
    soundEngine.playTap();
    gameState.setLaunchOptions({
      playerRole: selectedRole,
      forcedScenarioId: scenario.id,
      gameMode: 'SINGLE'
    });
    gameState.initResponsePhase();
  };

  const handleStartChain = () => {
    soundEngine.unlock();
    soundEngine.playActFanfare();
    gameState.resetGame({
      difficulty: state.difficulty === 'surge' ? 'combat' : state.difficulty,
      seedMode: state.seedMode,
      customSeed: state.seedMode === 'daily' ? state.seedString : null,
      forcedScenarioId: scenario.id,
      gameMode: 'CHAIN'
    });
    gameState.initResponsePhase();
  };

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
        padding: 'max(8px, env(safe-area-inset-top, 0px)) 10px max(12px, env(safe-area-inset-bottom, 0px))'
      }}
    >
      {/* Full-Bleed Atmospheric Greater Hsinchu Real Aerial Backdrop */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundImage: `url(${bgImg})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: 'brightness(0.32) saturate(1.1) blur(2px) scale(1.04)',
          transition: 'background-image 0.35s ease',
          zIndex: 0,
          pointerEvents: 'none'
        }}
      />
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(8,14,26,0.68) 0%, rgba(8,14,26,0.52) 42%, rgba(8,14,26,0.92) 100%)',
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
          minHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '0.5rem'
        }}
      >
        {/* TOP SECTION: Compact Mobile Identity Bar + Steam Audio Pill + Trophy Drawer */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.48rem' }}>
          <div
            className="ah-hud-glass"
            style={{
              borderRadius: 'var(--radius-card)',
              padding: '0.4rem 0.56rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.35rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', minWidth: 0 }}>
              <User size={13} color="var(--accent)" style={{ flexShrink: 0 }} />
              <input
                id="player-callsign-input"
                name="playerCallsign"
                type="text"
                value={state.playerCallsign || HistoryService.getActivePlayer()}
                onChange={(e) => gameState.setPlayerCallsign(e.target.value)}
                placeholder="救護代號"
                style={{
                  padding: '0.18rem 0.4rem',
                  borderRadius: '7px',
                  border: '1px solid var(--hud-border)',
                  backgroundColor: 'rgba(0,0,0,0.32)',
                  color: 'var(--hud-text)',
                  fontWeight: 800,
                  fontSize: '0.74rem',
                  width: '88px'
                }}
              />
              <span
                style={{
                  fontSize: '0.64rem',
                  fontWeight: 700,
                  color: 'var(--hud-text-dim)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                <Award size={11} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '2px' }} />
                {rank.title}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.26rem', flexShrink: 0 }}>
              <AudioControlPill compact />

              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  setShowMedalBook(true);
                }}
                className="ah-btn ah-num"
                title="20 關圖鑑與 12 枚救援勳章"
                style={{
                  padding: '0.26rem 0.46rem',
                  fontSize: '0.68rem',
                  backgroundColor: 'rgba(250, 204, 21, 0.16)',
                  color: '#fde047',
                  border: '1px solid rgba(250, 204, 21, 0.42)'
                }}
              >
                <Trophy size={12} />
                <span>★{medalData.earnedStars}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playTap();
                  gameState.openProgressReview('DISPATCH');
                }}
                className="ah-btn"
                title="成長曲線與演練紀錄"
                style={{
                  padding: '0.26rem 0.46rem',
                  fontSize: '0.68rem',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  border: '1px solid var(--border-neon)'
                }}
              >
                <TrendingUp size={12} />
                <span>紀錄</span>
              </button>
            </div>
          </div>

          {/* 1. Scenario Card — 5 Authentic Greater Hsinchu Real Aerial Sites + Difficulty Strip */}
          <div
            className="ah-hud-glass-strong"
            style={{
              borderRadius: 'var(--radius-card)',
              padding: '0.62rem 0.7rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem'
            }}
          >
            {/* 5-Scenario Quick Selector Pills */}
            <div className="no-scrollbar" style={{ display: 'flex', gap: '0.28rem', overflowX: 'auto' }}>
              {SCENARIO_CATALOG_IDS.map((sc) => {
                const active = scenario.id === sc.id;
                const scStars = Object.values(medalData.starMatrix[sc.id] || {}).reduce((a, b) => a + b, 0);
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      gameState.setLaunchOptions({ forcedScenarioId: sc.id });
                    }}
                    className="ah-btn"
                    style={{
                      flexShrink: 0,
                      padding: '0.26rem 0.44rem',
                      fontSize: '0.67rem',
                      borderRadius: '999px',
                      backgroundColor: active ? 'var(--accent)' : 'rgba(255,255,255,0.08)',
                      color: active ? 'var(--accent-fg)' : 'var(--hud-text-dim)',
                      border: `1px solid ${active ? 'var(--accent)' : 'var(--hud-border)'}`
                    }}
                  >
                    <span>{sc.short}</span>
                    {scStars > 0 && <span className="ah-num" style={{ fontSize: '0.6rem', opacity: 0.9 }}>★{scStars}</span>}
                  </button>
                );
              })}
            </div>

            {/* Active Site Title + Location + Daily / Classroom Share Tools */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.4rem' }}>
              <div style={{ minWidth: 0 }}>
                <h1 style={{ fontSize: '1.1rem', fontWeight: 900, lineHeight: 1.2, color: 'var(--hud-text)' }}>
                  {scenario.title}
                </h1>
                <div style={{ fontSize: '0.7rem', color: 'var(--accent)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '2px' }}>
                  <LocateFixed size={12} />
                  <span>{dispatch.location}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.26rem', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    gameState.setLaunchOptions({
                      seedMode: state.seedMode === 'daily' ? 'random' : 'daily'
                    });
                  }}
                  className="ah-btn"
                  title="每日固定同題挑戰"
                  style={{
                    padding: '0.24rem 0.46rem',
                    fontSize: '0.64rem',
                    backgroundColor: state.seedMode === 'daily' ? '#f59e0b' : 'rgba(255,255,255,0.08)',
                    color: state.seedMode === 'daily' ? '#111827' : 'var(--hud-text-dim)',
                    border: '1px solid var(--hud-border)'
                  }}
                >
                  <Calendar size={11} />
                  <span>今日</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyClassroomLink}
                  className="ah-btn"
                  title="複製課堂同題網址給全班同時挑戰"
                  style={{
                    padding: '0.24rem 0.46rem',
                    fontSize: '0.64rem',
                    backgroundColor: 'rgba(14, 165, 233, 0.16)',
                    color: '#7dd3fc',
                    border: '1px solid rgba(56, 189, 248, 0.4)'
                  }}
                >
                  <Link2 size={11} />
                  <span>同題</span>
                </button>
              </div>
            </div>

            {linkToast && (
              <div className="anim-slide-up" style={{ fontSize: '0.68rem', fontWeight: 800, color: '#86efac' }}>
                {linkToast}
              </div>
            )}

            {/* 4-Column Mobile Difficulty Selector (Train / Combat / Nightmare / Surge Endless!) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.28rem' }}>
              {['train', 'combat', 'nightmare', 'surge'].map((dKey) => {
                const active = state.difficulty === dKey;
                const info = copy.difficulties[dKey] || { label: dKey, desc: '' };
                const isSurge = dKey === 'surge';
                return (
                  <button
                    key={dKey}
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      gameState.setLaunchOptions({ difficulty: dKey });
                    }}
                    className="ah-btn"
                    style={{
                      padding: '0.32rem 0.2rem',
                      flexDirection: 'column',
                      gap: '1px',
                      fontSize: '0.72rem',
                      backgroundColor: active
                        ? isSurge
                          ? '#ea580c'
                          : 'var(--accent)'
                        : 'rgba(255,255,255,0.06)',
                      color: active ? (isSurge ? '#ffffff' : 'var(--accent-fg)') : 'var(--hud-text-dim)',
                      border: `1px solid ${active ? (isSurge ? '#fb923c' : 'var(--accent)') : 'var(--hud-border)'}`
                    }}
                  >
                    <span style={{ fontWeight: 900 }}>{info.label}</span>
                    <span style={{ fontSize: '0.58rem', opacity: 0.85, fontWeight: 700 }}>{info.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. FLAGSHIP HERO MODE: 4-Act Command Chain Relay Campaign! */}
          <button
            type="button"
            onClick={handleStartChain}
            className="ah-btn ah-mobile-cta"
            style={{
              width: '100%',
              padding: '0.68rem 0.82rem',
              borderRadius: 'var(--radius-card)',
              background: 'linear-gradient(135deg, rgba(234,88,12,0.92) 0%, rgba(220,38,38,0.88) 100%)',
              border: '1.5px solid rgba(253, 186, 116, 0.65)',
              color: '#ffffff',
              justifyContent: 'space-between',
              textAlign: 'left',
              boxShadow: '0 8px 24px rgba(234, 88, 12, 0.36)'
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.9rem', fontWeight: 900 }}>
                <Flame size={16} color="#fef08a" />
                <span>全災害四職接力戰役（主推玩法）</span>
              </div>
              <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.9)', fontWeight: 600 }}>
                單局無縫連玩：指揮佈局 → 檢傷搶灘 → 處置穩傷 → 後送完封（決策跨幕延續！）
              </span>
            </div>
            <span
              style={{
                padding: '0.32rem 0.6rem',
                borderRadius: '999px',
                backgroundColor: 'rgba(0,0,0,0.28)',
                fontSize: '0.72rem',
                fontWeight: 900,
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
            >
              <Play size={12} fill="#ffffff" /> 出勤
            </span>
          </button>
        </div>

        {/* BOTTOM THUMB-ZONE SECTION: 2x2 Single-Role Picker + Tactile Primary Launch CTA */}
        <div
          className="ah-hud-glass-strong"
          style={{
            borderRadius: 'var(--radius-card)',
            padding: '0.62rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.48rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--hud-text-dim)' }}>
              專職實戰演練（單一職位深度訓練）
            </span>
            <span className="ah-num" style={{ fontSize: '0.64rem', color: '#4ade80', fontWeight: 800 }}>
              ✓ 3D 實景已預載就緒
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.4rem' }}>
            {ROLES_ORDER.map((rKey) => {
              const meta = ROLE_META[rKey];
              const IconComp = meta.icon;
              const rCopy = copy.roles[rKey];
              const isSelected = selectedRole === rKey;
              const roleStars = activeScenStars[rKey] || 0;

              return (
                <button
                  key={rKey}
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    gameState.setLaunchOptions({ playerRole: rKey });
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '0.52rem 0.58rem',
                    borderRadius: 'var(--radius-btn)',
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'rgba(255,255,255,0.05)',
                    border: `1.5px solid ${isSelected ? 'var(--accent)' : 'var(--hud-border)'}`,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.22rem',
                    transition: 'transform 0.12s ease, border-color 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span
                        style={{
                          width: '25px',
                          height: '25px',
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
                      <span style={{ fontSize: '0.86rem', fontWeight: 900, color: 'var(--hud-text)' }}>
                        {rCopy.name}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1px' }}>
                      {[1, 2, 3].map((st) => (
                        <Star
                          key={st}
                          size={11}
                          fill={st <= roleStars ? '#facc15' : 'transparent'}
                          color={st <= roleStars ? '#facc15' : 'rgba(148,163,184,0.35)'}
                        />
                      ))}
                    </div>
                  </div>
                  <div style={{ fontSize: '0.64rem', color: 'var(--hud-text-dim)', lineHeight: 1.32 }}>
                    {rCopy.tagline}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleStartSingle}
            className="ah-btn ah-mobile-cta"
            style={{
              width: '100%',
              minHeight: '50px',
              background: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
              color: '#ffffff',
              fontSize: '0.94rem',
              fontWeight: 900,
              boxShadow: '0 6px 20px rgba(2, 132, 199, 0.42)'
            }}
          >
            <Play size={16} fill="#ffffff" />
            <span>以【{activeRoleCopy.name}】立即出勤（{activeScenShort}）</span>
          </button>
        </div>
      </div>

      {/* 20-Stage Star Medal Book & 12 Unlockable Rescue Badges Modal */}
      {showMedalBook && (
        <div
          onClick={() => setShowMedalBook(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            backgroundColor: 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.85rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ah-card anim-slide-up"
            style={{
              width: '100%',
              maxWidth: '540px',
              maxHeight: '86vh',
              overflowY: 'auto',
              padding: '0.95rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.8rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ fontSize: '1rem', fontWeight: 900, color: '#fde047', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Trophy size={18} /> 大新竹 20 關圖鑑 ＆ 12 枚救援勳章
                </h2>
                <div className="ah-num" style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: '2px' }}>
                  總星數 ★ {medalData.earnedStars} / {medalData.maxStars} ・ 已解鎖勳章 {medalData.unlockedCount} / {medalData.badges.length}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMedalBook(false)}
                className="ah-btn"
                style={{ padding: '0.32rem', backgroundColor: 'rgba(255,255,255,0.1)', color: 'var(--text-main)' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* 5 Scenarios x 4 Roles Star Matrix */}
            <div style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.72rem' }}>
                <thead>
                  <tr style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: 'var(--text-dim)' }}>
                    <th style={{ padding: '0.45rem 0.5rem', textAlign: 'left' }}>大新竹災情場址</th>
                    {['COMMANDER', 'TRIAGE', 'TREATMENT', 'TRANSPORT'].map((rk) => (
                      <th key={rk} style={{ padding: '0.45rem 0.25rem', textAlign: 'center' }}>
                        {ROLE_META[rk].short}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SCENARIO_CATALOG_IDS.map((sc) => (
                    <tr key={sc.id} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '0.45rem 0.5rem', fontWeight: 800, color: 'var(--text-main)' }}>
                        {sc.short}
                      </td>
                      {['COMMANDER', 'TRIAGE', 'TREATMENT', 'TRANSPORT'].map((rk) => {
                        const cnt = medalData.starMatrix[sc.id]?.[rk] || 0;
                        return (
                          <td key={rk} style={{ padding: '0.45rem 0.2rem', textAlign: 'center' }}>
                            <span style={{ color: cnt > 0 ? '#facc15' : 'rgba(148,163,184,0.3)', letterSpacing: '1px' }}>
                              {'★'.repeat(cnt)}{'☆'.repeat(3 - cnt)}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 12 Unlockable Rescue Badges Grid */}
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 900, color: 'var(--accent)', marginBottom: '0.45rem' }}>
                🎖️ 救援榮譽勳章牆（完成實戰條件自動點亮）
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.4rem' }}>
                {medalData.badges.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      padding: '0.48rem 0.56rem',
                      borderRadius: '10px',
                      backgroundColor: b.unlocked ? 'rgba(250, 204, 21, 0.12)' : 'rgba(255,255,255,0.03)',
                      border: `1px solid ${b.unlocked ? 'rgba(250, 204, 21, 0.45)' : 'var(--border-subtle)'}`,
                      opacity: b.unlocked ? 1 : 0.55,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem'
                    }}
                  >
                    <span style={{ fontSize: '1.25rem', filter: b.unlocked ? 'none' : 'grayscale(1)' }}>{b.icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.74rem', fontWeight: 900, color: b.unlocked ? '#fde047' : 'var(--text-main)' }}>
                        {b.name} {b.unlocked ? '✓' : ''}
                      </div>
                      <div style={{ fontSize: '0.62rem', color: 'var(--text-dim)', lineHeight: 1.3 }}>
                        {b.desc}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

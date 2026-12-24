import React, { useState, useEffect } from 'react';
import { gameState } from '../../core/StateManager';
import { LeaderboardService } from '../../services/leaderboardService';
import { supabase } from '../../services/supabaseClient';
import { useSkin, SkinSwitchPill } from '../theme/SkinContext';
import { explainStartPath, ROLES_ORDER } from '../theme/skinCopy';
import { getCareerRank } from './DispatchMapUI';
import {
  Award,
  Play,
  AlertCircle,
  CheckCircle2,
  Trophy,
  Star,
  ScanEye,
  HeartPulse,
  Ambulance,
  Radio,
  TrendingUp
} from 'lucide-react';
import { HistoryService } from '../../services/historyService';

const ROLE_ICON = {
  TRIAGE: ScanEye,
  TREATMENT: HeartPulse,
  TRANSPORT: Ambulance,
  COMMANDER: Radio
};

const COLOR_BADGE = {
  red: { pro: '紅傷 RED', pub: '紅・馬上救', bg: 'var(--color-red)', fg: '#fff' },
  yellow: { pro: '黃傷 YEL', pub: '黃・可稍等', bg: 'var(--color-yellow)', fg: '#111' },
  green: { pro: '綠傷 GRN', pub: '綠・輕傷', bg: 'var(--color-green)', fg: '#fff' },
  black: { pro: '黑傷 BLK', pub: '黑・無跡象', bg: 'var(--color-black)', fg: '#fff' }
};

export default function AfterActionReportUI({ gameStateData }) {
  const { skin, isPro, copy } = useSkin();
  const state = gameStateData || gameState.getState();
  const {
    score = 0,
    patients = [],
    metrics = {},
    careerXp = 0,
    earnedXp = 0,
    seedString = '',
    playerRole = 'TRIAGE',
    keyMistakeInsight = null,
    dispatchHistory = [],
    lastSavedRecord = null
  } = state;

  const [nickname, setNickname] = useState(() => state.playerCallsign || HistoryService.getActivePlayer());
  const [leaderboard, setLeaderboard] = useState([]);
  const [userRank, setUserRank] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState(null);

  const triagedPatients = patients.filter((p) => p.status !== 'unknown');
  const correctlyTriaged = triagedPatients.filter((p) => p.status === p.trueTriageStatus).length;
  const accuracy = triagedPatients.length > 0 ? Math.round((correctlyTriaged / triagedPatients.length) * 100) : 100;
  const evacuatedCount = metrics.evacuatedCount || patients.filter((p) => p.transported).length;

  const mistakes = triagedPatients.filter((p) => p.status !== p.trueTriageStatus && !p.diedAvoidably);

  const firstRedStr =
    metrics.firstRedTransportSec !== null && metrics.firstRedTransportSec !== undefined
      ? `${Math.floor(metrics.firstRedTransportSec / 60)
          .toString()
          .padStart(2, '0')}:${(metrics.firstRedTransportSec % 60).toString().padStart(2, '0')}`
      : '--:--';

  const stars = score >= 1500 && (metrics.avoidableDeaths || 0) === 0 ? 3 : score >= 700 ? 2 : 1;
  const rank = getCareerRank(careerXp, isPro);
  const currentRoleCopy = copy.roles[playerRole] || copy.roles.TRIAGE;

  useEffect(() => {
    fetchLeaderboard();
    let channel = null;
    try {
      if (supabase) {
        channel = LeaderboardService.subscribeToChanges(() => fetchLeaderboard());
      }
    } catch {
      // ignore
    }
    return () => {
      try {
        if (supabase && channel) supabase.removeChannel(channel);
      } catch {
        // ignore
      }
    };
  }, []);

  const fetchLeaderboard = async () => {
    try {
      const data = await LeaderboardService.getTopScores();
      setLeaderboard(data.leaderboard || []);
    } catch {
      // ignore offline
    }
  };

  const handleSubmitScore = async (e) => {
    e.preventDefault();
    if (!nickname.trim()) return;
    gameState.setPlayerCallsign(nickname.trim());
    setIsSubmitting(true);
    setError(null);
    try {
      const result = await LeaderboardService.submitScore(nickname.trim(), score);
      if (result.success) {
        setUserRank(result.rank);
        setSubmitted(true);
        fetchLeaderboard();
      }
    } catch {
      setError('本機成績與職涯經驗值已自動儲存（雲端排行榜尚未連線）。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReplayAsRole = (nextRole) => {
    gameState.resetGame({
      difficulty: state.difficulty,
      seedMode: state.seedMode,
      customSeed: state.seedString,
      playerRole: nextRole
    });
    gameState.initResponsePhase();
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        padding: '0.9rem 1rem calc(1.5rem + env(safe-area-inset-bottom, 0px))',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      <div style={{ width: '100%', maxWidth: '680px', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {/* Header */}
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div>
            <h1 style={{ fontSize: '1.12rem', fontWeight: 900, color: 'var(--accent)' }}>
              {copy.aar.title} — {currentRoleCopy.name}
            </h1>
            <div className="ah-num" style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
              SEED: {seedString}
            </div>
          </div>
          <SkinSwitchPill />
        </header>

        {/* Hero Score + KPIs */}
        <div className="ah-card" style={{ padding: '1.1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.35rem' }}>
            {[1, 2, 3].map((idx) => (
              <Star
                key={idx}
                size={26}
                fill={idx <= stars ? '#facc15' : 'transparent'}
                color={idx <= stars ? '#facc15' : 'var(--text-dim)'}
              />
            ))}
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-dim)' }}>{copy.aar.kpis.score}</div>
            <div className="ah-num" style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--accent)', lineHeight: 1.15 }}>
              {score.toLocaleString()}
            </div>
            {lastSavedRecord && (
              <div style={{ marginTop: '4px', fontSize: '0.8rem', fontWeight: 900, color: 'var(--color-green)' }}>
                本局綜合應變指數：{lastSavedRecord.mastery} / 100（{lastSavedRecord.grade} 級）— 已存入【{lastSavedRecord.player}】演練履歷
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => gameState.openProgressReview('AFTER_ACTION_REPORT')}
            className="ah-btn"
            style={{
              width: '100%',
              minHeight: '44px',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1.5px solid var(--border-main)',
              fontSize: '0.84rem'
            }}
          >
            <TrendingUp size={16} />
            <span>📊 查看個人與全體「成長曲線 ＆ 五維能力檢討分頁」→</span>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem', textAlign: 'center' }}>
            <div style={{ padding: '0.55rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)' }}>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', fontWeight: 700 }}>{copy.aar.kpis.evacuated}</div>
              <div className="ah-num" style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--color-green)' }}>
                {evacuatedCount} 人
              </div>
            </div>

            <div style={{ padding: '0.55rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)' }}>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', fontWeight: 700 }}>{copy.aar.kpis.accuracy}</div>
              <div className="ah-num" style={{ fontSize: '1.15rem', fontWeight: 900, color: accuracy >= 80 ? 'var(--color-green)' : 'var(--color-red)' }}>
                {accuracy}%
              </div>
            </div>

            <div style={{ padding: '0.55rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)' }}>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', fontWeight: 700 }}>{copy.aar.kpis.firstRed}</div>
              <div className="ah-num" style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-main)' }}>
                {firstRedStr}
              </div>
            </div>

            <div style={{ padding: '0.55rem', borderRadius: 'var(--radius-btn)', backgroundColor: 'var(--bg-surface)' }}>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', fontWeight: 700 }}>{copy.aar.kpis.avoidableDeaths}</div>
              <div className="ah-num" style={{ fontSize: '1.15rem', fontWeight: 900, color: (metrics.avoidableDeaths || 0) === 0 ? 'var(--color-green)' : 'var(--color-red)' }}>
                {metrics.avoidableDeaths || 0}
              </div>
            </div>
          </div>

          {/* Career Progression Bar */}
          <div
            style={{
              padding: '0.65rem 0.8rem',
              borderRadius: 'var(--radius-btn)',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              textAlign: 'left'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', fontWeight: 800 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Award size={16} color="var(--accent)" />
                {rank.title}
              </span>
              <span className="ah-num" style={{ color: 'var(--color-green)' }}>
                +{earnedXp} XP（總計 {rank.xp} XP）
              </span>
            </div>
            <div style={{ height: '7px', backgroundColor: 'var(--bg-card)', borderRadius: '999px', overflow: 'hidden', marginTop: '6px' }}>
              <div style={{ width: `${rank.progress}%`, height: '100%', backgroundColor: 'var(--accent)', transition: 'width 0.4s ease' }} />
            </div>
          </div>
        </div>

        {/* Key Causal Mistake Headline (MCI-Game Style Whiteboard Insight) & Hsinchu Dispatch Log */}
        {(keyMistakeInsight || dispatchHistory.length > 0) && (
          <section className="ah-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <h2 style={{ fontSize: '0.92rem', fontWeight: 900, color: 'var(--accent)' }}>
              📋 大新竹救護調度時間軸檢討白板
            </h2>

            {keyMistakeInsight && (
              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-btn)',
                  backgroundColor: 'rgba(239, 68, 68, 0.14)',
                  borderLeft: '4px solid var(--color-red)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  lineHeight: 1.5
                }}
              >
                ⚠️ 關鍵因果失誤：{keyMistakeInsight}
              </div>
            )}

            {dispatchHistory.length > 0 && (
              <div style={{ maxHeight: '160px', overflowY: 'auto', borderRadius: 'var(--radius-btn)', border: '1px solid var(--border-subtle)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-dim)', textAlign: 'left' }}>
                      <th style={{ padding: '0.4rem 0.55rem' }}>時間</th>
                      <th style={{ padding: '0.4rem 0.55rem' }}>出勤車號</th>
                      <th style={{ padding: '0.4rem 0.55rem' }}>後送醫院</th>
                      <th style={{ padding: '0.4rem 0.55rem', textAlign: 'right' }}>派出後現場車/人</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dispatchHistory.map((d, idx) => (
                      <tr key={idx} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                        <td className="ah-num" style={{ padding: '0.38rem 0.55rem' }}>{d.time}</td>
                        <td style={{ padding: '0.38rem 0.55rem', fontWeight: 800 }}>{d.callsign} ({d.count}人)</td>
                        <td style={{ padding: '0.38rem 0.55rem' }}>{d.hospital}</td>
                        <td className="ah-num" style={{ padding: '0.38rem 0.55rem', textAlign: 'right' }}>
                          剩 {d.carsLeft} 車 / {d.emtsLeft} 人
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* 4x Replay Hook: Switch Role on the Exact Same Incident! */}
        <section className="ah-card" style={{ padding: '0.95rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 900, color: 'var(--text-main)' }}>
            🔁 {copy.aar.switchRoleTitle}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
            {ROLES_ORDER.map((rKey) => {
              const IconComp = ROLE_ICON[rKey] || ScanEye;
              const rCopy = copy.roles[rKey];
              const isCurrent = playerRole === rKey;
              return (
                <button
                  key={rKey}
                  type="button"
                  onClick={() => handleReplayAsRole(rKey)}
                  className="ah-btn"
                  style={{
                    minHeight: '46px',
                    padding: '0.55rem 0.7rem',
                    backgroundColor: isCurrent ? 'var(--bg-surface)' : 'var(--accent-soft)',
                    color: isCurrent ? 'var(--text-secondary)' : 'var(--accent)',
                    border: `1.5px solid ${isCurrent ? 'var(--border-subtle)' : 'var(--border-main)'}`,
                    fontSize: '0.8rem'
                  }}
                >
                  <IconComp size={16} />
                  <span>{isCurrent ? `再玩一次${rCopy.name}` : `改當【${rCopy.name}】`}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              gameState.resetGame({
                difficulty: state.difficulty,
                seedMode: 'random',
                playerRole: state.playerRole
              })
            }
            className="ah-btn"
            style={{
              width: '100%',
              minHeight: '48px',
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
              fontSize: '0.9rem'
            }}
          >
            <Play size={16} />
            {copy.aar.newGameBtn}
          </button>
        </section>

        {/* Per-Patient START Flowchart Mistake Review */}
        {(playerRole === 'TRIAGE' || playerRole === 'TREATMENT' || mistakes.length > 0) && (
          <section className="ah-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <h2 style={{ fontSize: '0.92rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <AlertCircle size={17} color="var(--accent)" />
              {copy.aar.mistakesTitle}
            </h2>

            {mistakes.length === 0 ? (
              <div
                style={{
                  padding: '0.85rem',
                  borderRadius: 'var(--radius-btn)',
                  backgroundColor: 'rgba(22, 163, 74, 0.12)',
                  border: '1px solid var(--color-green)',
                  color: 'var(--color-green)',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <CheckCircle2 size={18} />
                <span>{copy.aar.perfectText}</span>
              </div>
            ) : (
              mistakes.map((p) => {
                const flow = explainStartPath(p, skin);
                const decisiveStep = flow.find((s) => s.decisive) || flow[flow.length - 1];
                const userBadge = COLOR_BADGE[p.status] || COLOR_BADGE.green;
                const trueBadge = COLOR_BADGE[p.trueTriageStatus] || COLOR_BADGE.red;

                return (
                  <div
                    key={p.id}
                    style={{
                      padding: '0.8rem',
                      borderRadius: 'var(--radius-btn)',
                      backgroundColor: 'var(--bg-surface)',
                      borderLeft: '4px solid var(--color-red)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem'
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ fontWeight: 900, fontSize: '0.86rem' }}>
                        #{p.id} — {isPro ? p.vitals.injuryPro : p.vitals.injuryPublic}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', fontWeight: 800 }}>
                        <span style={{ padding: '2px 6px', borderRadius: '4px', backgroundColor: userBadge.bg, color: userBadge.fg }}>
                          {isPro ? userBadge.pro : userBadge.pub}
                        </span>
                        <span>→</span>
                        <span style={{ padding: '2px 6px', borderRadius: '4px', backgroundColor: trueBadge.bg, color: trueBadge.fg }}>
                          正解：{isPro ? trueBadge.pro : trueBadge.pub}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
                      {flow.map((node, idx) => (
                        <React.Fragment key={node.step}>
                          {idx > 0 && <span style={{ color: 'var(--text-dim)', fontSize: '0.75rem' }}>→</span>}
                          <div
                            style={{
                              padding: '0.28rem 0.55rem',
                              borderRadius: 'var(--radius-pill)',
                              backgroundColor: node.decisive ? 'rgba(239,68,68,0.18)' : 'var(--bg-card)',
                              border: `1.5px solid ${node.decisive ? 'var(--color-red)' : 'var(--border-subtle)'}`,
                              color: node.decisive ? 'var(--color-red)' : 'var(--text-secondary)',
                              fontSize: '0.72rem',
                              fontWeight: node.decisive ? 900 : 600
                            }}
                          >
                            {node.step}：{node.value}
                          </div>
                        </React.Fragment>
                      ))}
                    </div>

                    {decisiveStep?.reason && (
                      <div style={{ fontSize: '0.78rem', lineHeight: 1.5, color: 'var(--text-main)', fontWeight: 600 }}>
                        💡 {decisiveStep.reason}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </section>
        )}

        {/* Leaderboard */}
        <section className="ah-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '0.92rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Trophy size={17} color="var(--color-yellow)" />
              {isPro ? '全球英雄榜 (TOP 10)' : '救援英雄排行榜 (TOP 10)'}
            </h2>
            {submitted && userRank && (
              <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--color-green)' }}>
                ✓ 排名 #{userRank}
              </span>
            )}
          </div>

          {!submitted && (
            <form onSubmit={handleSubmitScore} style={{ display: 'flex', gap: '0.45rem' }}>
              <input
                type="text"
                placeholder={isPro ? '輸入救護代號 (最多 8 字)...' : '輸入你的暱稱 (最多 8 字)...'}
                value={nickname}
                onChange={(e) => setNickname(e.target.value.slice(0, 8))}
                required
                style={{
                  flex: 1,
                  minHeight: '42px',
                  padding: '0 0.75rem',
                  borderRadius: 'var(--radius-btn)',
                  border: '1.5px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-main)',
                  fontSize: '0.82rem'
                }}
              />
              <button
                type="submit"
                disabled={isSubmitting || !nickname.trim()}
                className="ah-btn"
                style={{
                  padding: '0 1rem',
                  backgroundColor: 'var(--color-green)',
                  color: '#ffffff',
                  fontSize: '0.82rem'
                }}
              >
                {isSubmitting ? '提交中...' : '登錄排行'}
              </button>
            </form>
          )}

          {error && <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>{error}</div>}

          {leaderboard.length > 0 && (
            <div style={{ maxHeight: '190px', overflowY: 'auto', borderRadius: 'var(--radius-btn)', border: '1px solid var(--border-subtle)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-dim)', textAlign: 'left' }}>
                    <th style={{ padding: '0.5rem 0.65rem' }}>名次</th>
                    <th style={{ padding: '0.5rem 0.65rem' }}>代號</th>
                    <th style={{ padding: '0.5rem 0.65rem', textAlign: 'right' }}>分數</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry, idx) => (
                    <tr key={idx} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                      <td className="ah-num" style={{ padding: '0.45rem 0.65rem', fontWeight: 800 }}>
                        #{entry.rank}
                      </td>
                      <td style={{ padding: '0.45rem 0.65rem', fontWeight: 700 }}>{entry.name}</td>
                      <td className="ah-num" style={{ padding: '0.45rem 0.65rem', textAlign: 'right', fontWeight: 800, color: 'var(--color-green)' }}>
                        {entry.score.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

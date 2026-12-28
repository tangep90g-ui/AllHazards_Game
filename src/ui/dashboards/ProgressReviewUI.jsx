import React, { useState, useMemo } from 'react';
import { gameState } from '../../core/StateManager';
import { HistoryService } from '../../services/historyService';
import { useSkin } from '../theme/SkinContext';
import AudioControlPill from '../components/AudioControlPill';
import { ROLES_ORDER } from '../theme/skinCopy';
import {
  ArrowLeft,
  TrendingUp,
  Target,
  Users,
  Download,
  RotateCcw,
  Sparkles,
  UserPlus,
  Award,
  ScanEye,
  HeartPulse,
  Ambulance,
  Radio
} from 'lucide-react';

const ROLE_ICON = {
  TRIAGE: ScanEye,
  TREATMENT: HeartPulse,
  TRANSPORT: Ambulance,
  COMMANDER: Radio
};

const GRADE_STYLE = {
  S: { bg: '#f59e0b', fg: '#111827' },
  A: { bg: '#16a34a', fg: '#ffffff' },
  B: { bg: '#0891b2', fg: '#ffffff' },
  C: { bg: '#dc2626', fg: '#ffffff' }
};

const DIM_META = {
  triage: {
    pro: '檢傷精準',
    pub: '貼牌準確',
    recRole: 'TRIAGE',
    proTip: '留意「無呼吸先暢通呼吸道」與「CRT > 2 秒即判紅傷」，避免低估潛伏危急傷患（不足檢傷）。',
    pubTip: '記得看到沒呼吸要先點「打開呼吸道」，按指甲回血超過 2 秒就要貼紅牌喔！'
  },
  treatment: {
    pro: '救命處置',
    pub: '急救照顧',
    recRole: 'TREATMENT',
    proTip: '大出血傷患務必第一時間施作止血帶，並善用快速輸液包與攔截休克惡化黃傷改掛紅牌。',
    pubTip: '看到大量流血要先綁止血帶！在救護帳篷裡多用急救包幫快沒血的重傷患補血。'
  },
  evacuation: {
    pro: '黃金後送',
    pub: '送醫速度',
    recRole: 'TRANSPORT',
    proTip: '優先將已穩定之紅傷送上 91 主力救護車離場，縮短「首位紅傷後送秒數」。',
    pubTip: '紅牌重傷一準備好就要馬上派車送大醫院，越早送出第一位紅牌分數越高！'
  },
  resource: {
    pro: '車院控管',
    pub: '車床調度',
    recRole: 'TRANSPORT',
    proTip: '切記「車走人也走」！勿過早將救護車全派去載綠傷導致現場缺人，並善用竹北東元／為恭分流避免市區單院爆床。',
    pubTip: '不要太早把車派光去載綠牌輕傷，不然現場會沒救護員照顧重傷！也要分散送不同醫院避免滿床。'
  },
  survival: {
    pro: '零死守護',
    pub: '生命守護',
    recRole: 'COMMANDER',
    proTip: '當現場傷患激增時，及時呼叫竹縣／苗栗跨轄支援並將人力調往處置與後送瓶頸，達成零可避免死亡。',
    pubTip: '人手不夠時記得趕快呼叫竹縣與苗栗救護車支援，不讓任何重傷患在等待中過世！'
  }
};

/**
 * Pure SVG Growth Line Chart (Last 15 Matches Chronological Mastery 0-100)
 */
function GrowthTrendSVG({ chronological }) {
  const recent = chronological.slice(-15);
  const w = 440;
  const h = 185;
  const padL = 34;
  const padR = 18;
  const padT = 22;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const yFor = (val) => padT + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;
  const xFor = (idx) =>
    recent.length <= 1 ? padL + plotW / 2 : padL + (idx / (recent.length - 1)) * plotW;

  const pointsStr = recent.map((r, i) => `${xFor(i)},${yFor(r.mastery)}`).join(' ');
  const areaStr =
    recent.length >= 2
      ? `${xFor(0)},${padT + plotH} ${pointsStr} ${xFor(recent.length - 1)},${padT + plotH}`
      : '';

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {/* Horizontal Grid Lines (100, 80 Target, 60, 40) */}
      {[100, 80, 60, 40].map((lvl) => {
        const y = yFor(lvl);
        const isTarget = lvl === 80;
        return (
          <g key={lvl}>
            <line
              x1={padL}
              y1={y}
              x2={w - padR}
              y2={y}
              stroke={isTarget ? '#22c55e' : 'rgba(148,163,184,0.22)'}
              strokeWidth={isTarget ? '1.5' : '1'}
              strokeDasharray={isTarget ? '5 4' : 'none'}
            />
            <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="12" fill="var(--text-dim)" fontWeight="700">
              {lvl}
            </text>
          </g>
        );
      })}

      {areaStr && <polygon points={areaStr} fill="rgba(34, 211, 238, 0.14)" />}

      {recent.length >= 2 && (
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={pointsStr}
        />
      )}

      {recent.map((r, i) => {
        const cx = xFor(i);
        const cy = yFor(r.mastery);
        const gs = GRADE_STYLE[r.grade] || GRADE_STYLE.B;
        return (
          <g key={r.id}>
            <circle cx={cx} cy={cy} r="5.5" fill={gs.bg} stroke="#ffffff" strokeWidth="1.8" />
            <text x={cx} y={cy - 9} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text-main)">
              {r.mastery}
            </text>
            <text x={cx} y={h - 8} textAnchor="middle" fontSize="12" fill="var(--text-dim)">
              #{chronological.length - recent.length + i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Pure SVG 5-Axis MCI Competency Radar Chart
 */
function CompetencyRadarSVG({ avgDims, isPro }) {
  const keys = ['triage', 'treatment', 'evacuation', 'resource', 'survival'];
  const cx = 140;
  const cy = 112;
  const maxR = 72;

  const angleFor = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / 5;
  const ptFor = (i, pct) => {
    const a = angleFor(i);
    const r = (Math.max(0, Math.min(100, pct)) / 100) * maxR;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };

  const dataPoly = keys.map((k, i) => ptFor(i, avgDims[k] || 0).join(',')).join(' ');

  return (
    <svg viewBox="0 0 280 224" style={{ width: '100%', maxWidth: '290px', height: 'auto', margin: '0 auto', display: 'block' }}>
      {/* Concentric pentagons */}
      {[33, 66, 100].map((lvl) => {
        const ringPoly = keys.map((_, i) => ptFor(i, lvl).join(',')).join(' ');
        return (
          <polygon
            key={lvl}
            points={ringPoly}
            fill="none"
            stroke="rgba(148,163,184,0.25)"
            strokeWidth="1"
          />
        );
      })}

      {/* Axis spokes */}
      {keys.map((k, i) => {
        const [ox, oy] = ptFor(i, 100);
        const [lx, ly] = ptFor(i, 126);
        const label = isPro ? DIM_META[k].pro : DIM_META[k].pub;
        return (
          <g key={k}>
            <line x1={cx} y1={cy} x2={ox} y2={oy} stroke="rgba(148,163,184,0.25)" strokeWidth="1" />
            <text
              x={lx}
              y={ly + 4}
              textAnchor="middle"
              fontSize="12"
              fontWeight="800"
              fill="var(--text-main)"
            >
              {label} {avgDims[k] || 0}
            </text>
          </g>
        );
      })}

      {/* Player capability polygon */}
      <polygon
        points={dataPoly}
        fill="rgba(34, 211, 238, 0.25)"
        stroke="var(--accent)"
        strokeWidth="2.5"
      />
      {keys.map((k, i) => {
        const [px, py] = ptFor(i, avgDims[k] || 0);
        return <circle key={k} cx={px} cy={py} r="4" fill="var(--accent)" />;
      })}
    </svg>
  );
}

export default function ProgressReviewUI({ gameStateData }) {
  const { isPro, copy } = useSkin();
  const [selectedPlayer, setSelectedPlayer] = useState(() => HistoryService.getActivePlayer());
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [newCallsign, setNewCallsign] = useState('');
  const [versionTick, setVersionTick] = useState(0);

  const knownPlayers = useMemo(() => HistoryService.getKnownPlayers(), [versionTick]);
  const allRecords = useMemo(() => HistoryService.getAllRecords(), [versionTick]);
  const stats = useMemo(() => HistoryService.analyzeProgress(selectedPlayer), [selectedPlayer, versionTick]);

  // Roster breakdown across ALL players so teams/classes can compare everyone's progress!
  const rosterSummary = useMemo(() => {
    const names = Array.from(new Set(allRecords.map((r) => r.player)));
    return names
      .map((name) => {
        const s = HistoryService.analyzeProgress(name);
        return {
          name,
          games: s.totalGames,
          avgMastery: s.avgMastery,
          bestMastery: s.bestMastery,
          delta: s.improvementDelta,
          weakestKey: s.weakestKey
        };
      })
      .sort((a, b) => b.avgMastery - a.avgMastery);
  }, [allRecords]);

  const handleAddOrSwitchPlayer = (e) => {
    e.preventDefault();
    if (!newCallsign.trim()) return;
    const clean = HistoryService.setActivePlayer(newCallsign.trim());
    gameState.setPlayerCallsign(clean);
    setSelectedPlayer(clean);
    setNewCallsign('');
    setVersionTick((t) => t + 1);
  };

  const handleSelectExistingPlayer = (name) => {
    setSelectedPlayer(name);
    if (name !== 'ALL') {
      gameState.setPlayerCallsign(name);
    }
  };

  const handleReplayRecord = (rec) => {
    if (rec.player) gameState.setPlayerCallsign(rec.player);
    gameState.resetGame({
      difficulty: rec.difficulty || 'combat',
      customSeed: rec.seedString || undefined,
      playerRole: rec.role || 'TRIAGE'
    });
    gameState.initResponsePhase();
  };

  const handleTrainWeakness = (roleKey) => {
    gameState.resetGame({
      difficulty: gameStateData?.difficulty || 'combat',
      seedMode: 'random',
      playerRole: roleKey
    });
    gameState.initResponsePhase();
  };

  const filteredRecords =
    roleFilter === 'ALL' ? stats.records : stats.records.filter((r) => r.role === roleFilter);

  const weakMeta = stats.weakestKey ? DIM_META[stats.weakestKey] : DIM_META.triage;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        padding: '0.85rem 1rem calc(1.5rem + env(safe-area-inset-bottom, 0px))',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        backgroundColor: 'var(--bg-app)'
      }}
    >
      <div style={{ width: '100%', maxWidth: '880px', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {/* Top Header */}
        <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <button
              type="button"
              onClick={() => gameState.closeProgressReview()}
              className="ah-btn"
              style={{
                padding: '0.42rem 0.75rem',
                backgroundColor: 'var(--bg-card)',
                color: 'var(--text-main)',
                border: '1.5px solid var(--border-main)',
                fontSize: '0.8rem'
              }}
            >
              <ArrowLeft size={16} />
              <span>返回</span>
            </button>
            <div>
              <h1 style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--accent)' }}>
                {isPro ? '災害應變演練履歷與成長檢討中心' : '救援小英雄成長紀錄與檢討本'}
              </h1>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-dim)' }}>
                {isPro
                  ? '追蹤個人與全體學員在檢傷、處置、後送與資源控管的長期進步軌跡'
                  : '看看自己和大家每一場進步了多少、哪個部分還可以更厲害！'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            {allRecords.length > 0 && (
              <button
                type="button"
                onClick={() => HistoryService.exportCsv(filteredRecords.length > 0 ? filteredRecords : allRecords)}
                className="ah-btn"
                style={{
                  padding: '0.35rem 0.7rem',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  border: '1.5px solid var(--border-subtle)',
                  fontSize: '0.75rem'
                }}
              >
                <Download size={14} />
                <span>匯出 CSV</span>
              </button>
            )}
            <AudioControlPill compact />
          </div>
        </header>

        {/* Player / Trainee Switcher Bar ("紀錄大家的遊玩紀錄") */}
        <section className="ah-card" style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Users size={16} color="var(--accent)" />
              <span>切換檢視學員／全體紀錄（目前出勤代號：{HistoryService.getActivePlayer()}）</span>
            </span>

            <form onSubmit={handleAddOrSwitchPlayer} style={{ display: 'flex', gap: '0.35rem' }}>
              <input
                type="text"
                placeholder="新增/切換學員代號 (如 竹光-小陳)"
                value={newCallsign}
                onChange={(e) => setNewCallsign(e.target.value.slice(0, 12))}
                style={{
                  padding: '0.32rem 0.6rem',
                  borderRadius: 'var(--radius-btn)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-main)',
                  fontSize: '0.76rem',
                  width: '185px'
                }}
              />
              <button
                type="submit"
                className="ah-btn"
                style={{
                  padding: '0.32rem 0.65rem',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                  fontSize: '0.74rem'
                }}
              >
                <UserPlus size={13} /> 切換
              </button>
            </form>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '2px' }}>
            <button
              type="button"
              onClick={() => handleSelectExistingPlayer('ALL')}
              className="ah-btn"
              style={{
                flexShrink: 0,
                padding: '0.35rem 0.75rem',
                fontSize: '0.75rem',
                backgroundColor: selectedPlayer === 'ALL' ? 'var(--accent)' : 'var(--bg-surface)',
                color: selectedPlayer === 'ALL' ? 'var(--accent-fg)' : 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)'
              }}
            >
              👥 全體學員總覽 ({allRecords.length})
            </button>

            {knownPlayers.map((name) => {
              const count = allRecords.filter((r) => r.player === name).length;
              const active = selectedPlayer === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => handleSelectExistingPlayer(name)}
                  className="ah-btn"
                  style={{
                    flexShrink: 0,
                    padding: '0.35rem 0.75rem',
                    fontSize: '0.75rem',
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                    color: active ? 'var(--accent-fg)' : 'var(--text-main)',
                    border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`
                  }}
                >
                  👤 {name} ({count})
                </button>
              );
            })}
          </div>
        </section>

        {stats.totalGames === 0 ? (
          <div className="ah-card" style={{ padding: '2.2rem 1.2rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
            <TrendingUp size={42} color="var(--accent)" />
            <div style={{ fontSize: '1rem', fontWeight: 900 }}>
              目前「{selectedPlayer === 'ALL' ? '全體學員' : selectedPlayer}」尚無完成的演練紀錄
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-dim)', maxWidth: '420px', lineHeight: 1.55 }}>
              完成任一局演練後，系統會自動分析五維應變能力、繪製進步趨勢折線圖，並針對失誤給予專屬訓練建議！
            </p>
            <button
              type="button"
              onClick={() => gameState.closeProgressReview()}
              className="ah-btn"
              style={{
                padding: '0.7rem 1.4rem',
                backgroundColor: 'var(--color-red)',
                color: '#ffffff',
                fontSize: '0.9rem'
              }}
            >
              🚨 立即出勤建立第一筆紀錄
            </button>
          </div>
        ) : (
          <>
            {/* 4 Top Summary KPI Tiles */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '0.6rem' }}>
              <div className="ah-card" style={{ padding: '0.8rem', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 700 }}>累積演練場次</div>
                <div className="ah-num" style={{ fontSize: '1.55rem', fontWeight: 900, color: 'var(--text-main)' }}>
                  {stats.totalGames} 場
                </div>
              </div>

              <div className="ah-card" style={{ padding: '0.8rem', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 700 }}>平均綜合應變指數</div>
                <div className="ah-num" style={{ fontSize: '1.55rem', fontWeight: 900, color: 'var(--accent)' }}>
                  {stats.avgMastery} <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>/ 100</span>
                </div>
              </div>

              <div className="ah-card" style={{ padding: '0.8rem', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 700 }}>個人最佳紀錄</div>
                <div className="ah-num" style={{ fontSize: '1.55rem', fontWeight: 900, color: 'var(--color-yellow)' }}>
                  {stats.bestMastery} 分
                </div>
              </div>

              <div className="ah-card" style={{ padding: '0.8rem', textAlign: 'center' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 700 }}>近期進步幅度</div>
                <div
                  className="ah-num"
                  style={{
                    fontSize: '1.55rem',
                    fontWeight: 900,
                    color:
                      stats.improvementDelta > 0
                        ? 'var(--color-green)'
                        : stats.improvementDelta < 0
                          ? 'var(--color-red)'
                          : 'var(--text-secondary)'
                  }}
                >
                  {stats.totalGames < 2
                    ? '基準建立'
                    : `${stats.improvementDelta >= 0 ? '+' : ''}${stats.improvementDelta} 分`}
                </div>
              </div>
            </div>

            {/* All-Trainees Comparison Table when 'ALL' is selected & multiple players exist */}
            {selectedPlayer === 'ALL' && rosterSummary.length > 0 && (
              <section className="ah-card" style={{ padding: '0.95rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <h2 style={{ fontSize: '0.9rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Award size={17} color="var(--accent)" />
                  <span>全體學員應變能力成長排行榜（點擊學員可查看個人雷達圖）</span>
                </h2>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-dim)', textAlign: 'left' }}>
                        <th style={{ padding: '0.45rem' }}>學員代號</th>
                        <th style={{ padding: '0.45rem' }}>場次</th>
                        <th style={{ padding: '0.45rem' }}>平均指數</th>
                        <th style={{ padding: '0.45rem' }}>進步趨勢</th>
                        <th style={{ padding: '0.45rem' }}>建議加強項目</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rosterSummary.map((row) => (
                        <tr
                          key={row.name}
                          onClick={() => handleSelectExistingPlayer(row.name)}
                          style={{ borderTop: '1px solid var(--border-subtle)', cursor: 'pointer' }}
                        >
                          <td style={{ padding: '0.5rem 0.45rem', fontWeight: 900, color: 'var(--accent)' }}>
                            👤 {row.name}
                          </td>
                          <td className="ah-num" style={{ padding: '0.5rem 0.45rem' }}>{row.games}</td>
                          <td className="ah-num" style={{ padding: '0.5rem 0.45rem', fontWeight: 900 }}>{row.avgMastery}</td>
                          <td
                            className="ah-num"
                            style={{
                              padding: '0.5rem 0.45rem',
                              fontWeight: 800,
                              color: row.delta > 0 ? 'var(--color-green)' : row.delta < 0 ? 'var(--color-red)' : 'var(--text-dim)'
                            }}
                          >
                            {row.games < 2 ? '--' : `${row.delta >= 0 ? '▲ +' : '▼ '}${row.delta}`}
                          </td>
                          <td style={{ padding: '0.5rem 0.45rem', color: 'var(--text-secondary)' }}>
                            {row.weakestKey ? (isPro ? DIM_META[row.weakestKey].pro : DIM_META[row.weakestKey].pub) : '--'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* 2-Column Visual Analytics: Growth Line Chart + 5-Axis Radar & AI Prescription */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '0.75rem' }}>
              {/* Left: Growth Trend SVG */}
              <div className="ah-card" style={{ padding: '0.95rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 style={{ fontSize: '0.88rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <TrendingUp size={16} color="var(--accent)" />
                    <span>綜合應變指數進步曲線（近 15 場）</span>
                  </h2>
                  <span style={{ fontSize: '0.68rem', color: 'var(--color-green)', fontWeight: 800 }}>
                    --- 80分 A級標準線
                  </span>
                </div>
                <GrowthTrendSVG chronological={stats.chronological} />
                <div style={{ fontSize: '0.73rem', color: 'var(--text-dim)' }}>
                  橫軸為演練場次序（越右越新），縱軸為綜合五大指標算出之 0–100 應變熟練度。
                </div>
              </div>

              {/* Right: 5-Axis Radar + Targeted Coaching Prescription */}
              <div className="ah-card" style={{ padding: '0.95rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <h2 style={{ fontSize: '0.88rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Target size={16} color="var(--accent)" />
                  <span>五維災害應變能力雷達 ＆ 弱點診斷</span>
                </h2>

                <CompetencyRadarSVG avgDims={stats.avgDims} isPro={isPro} />

                <div
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderRadius: 'var(--radius-btn)',
                    backgroundColor: 'var(--bg-surface)',
                    borderLeft: '4px solid var(--accent)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem'
                  }}
                >
                  <div style={{ fontSize: '0.76rem', fontWeight: 900, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Sparkles size={14} />
                    <span>
                      優先突破指標：【{isPro ? weakMeta.pro : weakMeta.pub}】（平均 {stats.avgDims[stats.weakestKey]} 分）
                    </span>
                  </div>
                  <div style={{ fontSize: '0.75rem', lineHeight: 1.48, color: 'var(--text-secondary)' }}>
                    {isPro ? weakMeta.proTip : weakMeta.pubTip}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTrainWeakness(weakMeta.recRole)}
                    className="ah-btn"
                    style={{
                      alignSelf: 'flex-start',
                      padding: '0.38rem 0.8rem',
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-fg)',
                      fontSize: '0.75rem'
                    }}
                  >
                    🎯 立即以【{copy.roles[weakMeta.recRole].name}】進行針對訓練 →
                  </button>
                </div>
              </div>
            </div>

            {/* 4-Role Proficiency Matrix */}
            <section className="ah-card" style={{ padding: '0.9rem' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 900, marginBottom: '0.55rem' }}>
                四大 ICS 職位熟練度進度（目標：四職位皆達成 A / S 級！）
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.5rem' }}>
                {ROLES_ORDER.map((rKey) => {
                  const IconComp = ROLE_ICON[rKey] || ScanEye;
                  const rCopy = copy.roles[rKey];
                  const rs = stats.roleStats[rKey];
                  const gs = rs ? GRADE_STYLE[rs.bestGrade] || GRADE_STYLE.B : null;

                  return (
                    <div
                      key={rKey}
                      style={{
                        padding: '0.65rem 0.75rem',
                        borderRadius: 'var(--radius-btn)',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.4rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <IconComp size={18} color="var(--accent)" />
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 900 }}>{rCopy.name}</div>
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>
                            {rs ? `已練 ${rs.count} 場・均 ${rs.avgMastery} 分` : '尚未挑戰'}
                          </div>
                        </div>
                      </div>

                      {rs ? (
                        <span
                          className="ah-num"
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '8px',
                            backgroundColor: gs.bg,
                            color: gs.fg,
                            fontWeight: 900,
                            fontSize: '0.88rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          {rs.bestGrade}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTrainWeakness(rKey)}
                          className="ah-btn"
                          style={{
                            padding: '0.25rem 0.5rem',
                            fontSize: '0.68rem',
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)'
                          }}
                        >
                          挑戰
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Detailed Match History Log with Role Filter & 1-Tap Replay */}
            <section className="ah-card" style={{ padding: '0.95rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.45rem' }}>
                <h2 style={{ fontSize: '0.9rem', fontWeight: 900 }}>
                  歷次演練檢討明細（共 {filteredRecords.length} 筆）
                </h2>
                <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                  {['ALL', ...ROLES_ORDER].map((rk) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => setRoleFilter(rk)}
                      className="ah-btn"
                      style={{
                        padding: '0.24rem 0.55rem',
                        fontSize: '0.71rem',
                        backgroundColor: roleFilter === rk ? 'var(--accent)' : 'var(--bg-surface)',
                        color: roleFilter === rk ? 'var(--accent-fg)' : 'var(--text-dim)'
                      }}
                    >
                      {rk === 'ALL' ? '全部職位' : copy.roles[rk].name}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {filteredRecords.slice(0, 30).map((rec) => {
                  const gs = GRADE_STYLE[rec.grade] || GRADE_STYLE.B;
                  const roleName = copy.roles[rec.role]?.name || rec.role;
                  return (
                    <div
                      key={rec.id}
                      style={{
                        padding: '0.75rem 0.85rem',
                        borderRadius: 'var(--radius-btn)',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.45rem'
                      }}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.45rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <span
                            className="ah-num"
                            style={{
                              padding: '2px 8px',
                              borderRadius: '6px',
                              backgroundColor: gs.bg,
                              color: gs.fg,
                              fontWeight: 900,
                              fontSize: '0.8rem'
                            }}
                          >
                            {rec.grade} 級 ({rec.mastery})
                          </span>
                          <span style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--accent)' }}>
                            👤 {rec.player}
                          </span>
                          <span style={{ fontSize: '0.82rem', fontWeight: 900 }}>
                            【{roleName}】{rec.scenarioTitle}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span className="ah-num" style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                            {rec.displayTime}
                          </span>
                          {rec.seedString && (
                            <button
                              type="button"
                              onClick={() => handleReplayRecord(rec)}
                              className="ah-btn"
                              style={{
                                padding: '0.25rem 0.55rem',
                                fontSize: '0.71rem',
                                backgroundColor: 'var(--bg-card)',
                                color: 'var(--accent)',
                                border: '1px solid var(--border-main)'
                              }}
                            >
                              <RotateCcw size={12} /> 重打這局
                            </button>
                          )}
                        </div>
                      </div>

                      {/* 5 Dimension Mini Pills */}
                      <div className="ah-num" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                        <span>檢傷 {rec.dimensions?.triage}</span>・
                        <span>處置 {rec.dimensions?.treatment}</span>・
                        <span>後送 {rec.dimensions?.evacuation}</span>・
                        <span>控管 {rec.dimensions?.resource}</span>・
                        <span>零死 {rec.dimensions?.survival}</span>
                        <span style={{ marginLeft: 'auto', fontWeight: 800 }}>
                          後送 {rec.evacuatedCount} 人 / 可避免死亡 {rec.avoidableDeaths} 人
                        </span>
                      </div>

                      {rec.notes && rec.notes.length > 0 && (
                        <div style={{ fontSize: '0.74rem', color: rec.avoidableDeaths > 0 || rec.undertriagedCount > 0 ? 'var(--color-red)' : 'var(--color-green)', fontWeight: 700 }}>
                          📝 {rec.notes.join(' ｜ ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import { ScanEye, ChevronRight, AlertTriangle, Megaphone, Zap } from 'lucide-react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin } from '../theme/SkinContext';

function TacticalSilhouetteSVG({ activeStep }) {
  const hi = (step) => (activeStep === step ? '#22d3ee' : 'rgba(148,163,184,0.32)');
  const fillHi = (step) => (activeStep === step ? 'rgba(34,211,238,0.22)' : 'rgba(255,255,255,0.03)');

  return (
    <svg viewBox="0 0 84 164" width="68" height="132" style={{ flexShrink: 0 }}>
      <circle cx="42" cy="18" r="13" fill={fillHi('mental')} stroke={hi('mental')} strokeWidth="2" />
      <rect x="23" y="35" width="38" height="52" rx="7" fill={fillHi('resp')} stroke={hi('resp')} strokeWidth="2" />
      <rect x="10" y="37" width="10" height="38" rx="5" fill="rgba(255,255,255,0.03)" stroke="rgba(148,163,184,0.25)" strokeWidth="1.5" />
      <rect x="64" y="37" width="10" height="38" rx="5" fill="rgba(255,255,255,0.03)" stroke="rgba(148,163,184,0.25)" strokeWidth="1.5" />
      <circle cx="15" cy="83" r="7" fill={fillHi('crt')} stroke={hi('crt')} strokeWidth="2" />
      <circle cx="69" cy="83" r="7" fill={fillHi('crt')} stroke={hi('crt')} strokeWidth="2" />
      <rect x="24" y="91" width="15" height="62" rx="6" fill={fillHi('walk')} stroke={hi('walk')} strokeWidth="2" />
      <rect x="45" y="91" width="15" height="62" rx="6" fill={fillHi('walk')} stroke={hi('walk')} strokeWidth="2" />
    </svg>
  );
}

function PublicStepIllustrationSVG({ activeStep, isAlert }) {
  const accent = isAlert ? '#ef4444' : '#f97316';
  return (
    <svg viewBox="0 0 96 96" width="76" height="76" style={{ flexShrink: 0 }}>
      <circle cx="48" cy="48" r="44" fill="#fff7ed" stroke="#fdba74" strokeWidth="2.5" />
      {activeStep === 'crt' ? (
        <g>
          <rect x="28" y="36" width="40" height="26" rx="13" fill="#fed7aa" stroke="#ea580c" strokeWidth="2" />
          <rect x="48" y="40" width="16" height="18" rx="7" fill={isAlert ? '#fca5a5' : '#fecdd3'} stroke={accent} strokeWidth="2" />
          <circle cx="56" cy="24" r="7" fill={accent} opacity="0.2" />
          <path d="M56 17 L56 33 M51 28 L56 34 L61 28" stroke={accent} strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </g>
      ) : (
        <g>
          <circle cx="48" cy="38" r="17" fill="#fed7aa" stroke="#9a3412" strokeWidth="2" />
          <path d="M31 35 Q48 18 65 35" fill="#7c2d12" />
          <circle cx="42" cy="38" r="2" fill="#431407" />
          <circle cx="54" cy="38" r="2" fill="#431407" />
          <path d={isAlert ? 'M43 46 Q48 42 53 46' : 'M43 44 Q48 48 53 44'} stroke="#9a3412" strokeWidth="2" fill="none" strokeLinecap="round" />
          <rect x="52" y="27" width="12" height="5" rx="2" transform="rotate(18 52 27)" fill="#fef3c7" stroke="#d97706" strokeWidth="1.2" />
          <path d="M28 78 Q48 58 68 78" fill={accent} />
        </g>
      )}
    </svg>
  );
}

export default function TriagePhaseUI({ selectedPatientId, setSelectedPatientId }) {
  const { isPro, copy } = useSkin();
  const [gameStateData, setGameStateData] = useState(gameState.getState());
  const [feedbackMsg, setFeedbackMsg] = useState(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [visitedSteps, setVisitedSteps] = useState({ 0: true, 1: false, 2: false, 3: false });

  const dragStartRef = useRef(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onState = (s) => setGameStateData(s);
    const onOk = (payload) => {
      const comboTxt = payload?.combo >= 2 ? ` (${copy.hud.comboPrefix} x${payload.combo}!)` : '';
      setFeedbackMsg({
        text: `✓ #${payload?.patient?.id || ''} ${isPro ? '判定正確' : '貼對顏色了！'} +${payload?.bonus ?? 200}${comboTxt}`,
        ok: true
      });
      setTimeout(() => setFeedbackMsg(null), 2000);
    };
    const onErr = (payload) => {
      setFeedbackMsg({
        text: `✗ #${payload?.patient?.id || ''} ${isPro ? '判定失誤' : '貼錯顏色囉'} ${payload?.penalty ?? -100}`,
        ok: false
      });
      setTimeout(() => setFeedbackMsg(null), 2200);
    };
    globalEvents.on('STATE_UPDATE', onState);
    globalEvents.on('TRIAGE_CORRECT', onOk);
    globalEvents.on('TRIAGE_INCORRECT', onErr);
    return () => {
      globalEvents.off('STATE_UPDATE', onState);
      globalEvents.off('TRIAGE_CORRECT', onOk);
      globalEvents.off('TRIAGE_INCORRECT', onErr);
    };
  }, [isPro, copy.hud.comboPrefix]);

  const { patients, skillsCooldown = {} } = gameStateData;
  const activeScenePatients = patients.filter((p) => !p.transported);
  const untriagedPatients = activeScenePatients.filter((p) => p.status === 'unknown');
  const sel = patients.find((p) => p.id === selectedPatientId && !p.transported) || null;

  // Auto-select first untriaged patient right away so Triage Officer plays immediately with zero idle clicks!
  useEffect(() => {
    if (!sel && untriagedPatients.length > 0) {
      setSelectedPatientId(untriagedPatients[0].id);
    }
  }, [sel?.id, untriagedPatients.length]);

  useEffect(() => {
    if (!sel) return;
    if (sel.status !== 'unknown') {
      setVisitedSteps({ 0: true, 1: true, 2: true, 3: true });
      setStepIdx(sel.hasDeteriorated ? 2 : 0);
    } else {
      setVisitedSteps({ 0: true, 1: false, 2: false, 3: false });
      setStepIdx(0);
    }
    setDragOffset({ x: 0, y: 0 });
  }, [sel?.id]);

  const goToStep = (idx) => {
    setStepIdx(idx);
    setVisitedSteps((prev) => ({ ...prev, [idx]: true }));
  };

  const commitTriage = (color) => {
    if (!sel) return;
    try {
      navigator.vibrate?.(20);
    } catch {
      // ignore
    }
    const currentId = sel.id;
    gameState.processTriage(currentId, color);
    setDragOffset({ x: 0, y: 0 });

    const nextUntriaged = gameState
      .getState()
      .patients.find((p) => !p.transported && p.status === 'unknown' && p.id !== currentId);
    setSelectedPatientId(nextUntriaged ? nextUntriaged.id : null);
  };

  const onPointerDown = (e) => {
    if (e.target.closest('button')) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerMove = (e) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setDragOffset({ x: Math.max(-110, Math.min(110, dx)), y: Math.max(-110, Math.min(110, dy)) });
  };

  const onPointerUp = () => {
    if (!dragStartRef.current) return;
    const { x: dx, y: dy } = dragOffset;
    dragStartRef.current = null;

    const threshold = 55;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) >= threshold) {
      commitTriage(dy < 0 ? 'red' : 'black');
      return;
    }
    if (Math.abs(dx) >= threshold) {
      commitTriage(dx < 0 ? 'yellow' : 'green');
      return;
    }
    setDragOffset({ x: 0, y: 0 });
  };

  let swipePreview = null;
  if (Math.abs(dragOffset.x) > 26 || Math.abs(dragOffset.y) > 26) {
    if (Math.abs(dragOffset.y) > Math.abs(dragOffset.x)) {
      swipePreview =
        dragOffset.y < 0
          ? { label: isPro ? '↑ 極危險 RED' : '↑ 紅・馬上救', bg: 'var(--color-red)', fg: '#fff' }
          : { label: isPro ? '↓ 死亡 BLACK' : '↓ 黑・無生命跡象', bg: 'var(--color-black)', fg: '#fff' };
    } else {
      swipePreview =
        dragOffset.x < 0
          ? { label: isPro ? '← 危險 YELLOW' : '← 黃・可稍等', bg: 'var(--color-yellow)', fg: '#111' }
          : { label: isPro ? '→ 輕傷 GREEN' : '→ 綠・輕傷', bg: 'var(--color-green)', fg: '#fff' };
    }
  }

  const getStepReadout = (p, idx) => {
    const v = p.vitals;
    if (idx === 0) {
      const canWalk = v.mentalRaw === 'obedient_walking';
      return {
        key: 'walk',
        value: canWalk ? (isPro ? '可自行行走' : '可以自己走！') : (isPro ? '無法行走' : '走不動'),
        isAlert: !canWalk,
        tip: canWalk ? '自己走得動 = 直接貼「綠牌・輕傷」！' : '走不動 → 請點下一步檢查呼吸'
      };
    }
    if (idx === 1) {
      const noResp = v.resp === 0;
      const fastResp = v.resp > 30;
      return {
        key: 'resp',
        value: noResp ? (isPro ? '無呼吸 (0/分)' : '沒有呼吸！') : `${v.resp} ${isPro ? '次/分' : '次 / 分鐘'}`,
        isAlert: noResp || fastResp,
        tip: noResp
          ? '先點下方「打開呼吸道」看看能不能恢復呼吸！'
          : fastResp
            ? '每分鐘超過 30 次 = 呼吸危險（貼紅牌・馬上救）'
            : '每分鐘 10~30 次正常 → 繼續檢查回血速度'
      };
    }
    if (idx === 2) {
      const badCrt = v.crt === 0 || v.crt > 2.0 || v.initialCrt > 2.0;
      return {
        key: 'crt',
        value: v.crt === 0 ? (isPro ? '無法偵測' : '測不到回血') : `${v.crt} 秒`,
        isAlert: badCrt,
        tip: badCrt ? '超過 2 秒 = 失血休克危險（貼紅牌・馬上救）' : '2 秒內回血正常 → 最後檢查聽不聽得懂指令'
      };
    }
    const badMental = v.mentalRaw === 'unconscious' || v.mentalRaw === 'confused_immobile';
    return {
      key: 'mental',
      value:
        v.mentalRaw === 'unconscious'
          ? (isPro ? '無反應 (昏迷)' : '完全沒反應（昏迷）')
          : v.mentalRaw === 'confused_immobile'
            ? (isPro ? '意識混亂／無法遵從' : '迷糊聽不懂指令')
            : (isPro ? '清醒可遵從指令' : '清醒！聽得懂指令'),
      isAlert: badMental,
      tip: badMental ? '聽不懂指令或昏迷 = 腦部危險（貼紅牌・馬上救）' : '走不動但前三項都正常 = 貼「黃牌・可稍等」'
    };
  };

  const stepMeta = copy.triage.steps[stepIdx];
  const readout = sel ? getStepReadout(sel, stepIdx) : null;
  const megaphoneCd = skillsCooldown.action_megaphone || 0;
  const searchCd = skillsCooldown.search_wave || 0;

  // Sort strip: untriaged & deteriorated-yellow patients first so urgent actions stay at thumb tip!
  const sortedStripPatients = [...activeScenePatients].sort((a, b) => {
    const aUrgent = a.status === 'unknown' || (a.hasDeteriorated && a.status === 'yellow') ? 0 : 1;
    const bUrgent = b.status === 'unknown' || (b.hasDeteriorated && b.status === 'yellow') ? 0 : 1;
    return aUrgent - bUrgent;
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        maxWidth: '640px',
        margin: '0 auto',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {feedbackMsg && (
        <div
          className="anim-slide-up"
          style={{
            position: 'absolute',
            top: '8px',
            left: '12px',
            right: '12px',
            backgroundColor: feedbackMsg.ok ? 'var(--color-green)' : 'var(--color-red)',
            color: '#ffffff',
            padding: '0.5rem 0.75rem',
            borderRadius: 'var(--radius-btn)',
            fontWeight: 900,
            fontSize: '0.82rem',
            zIndex: 80,
            textAlign: 'center',
            boxShadow: '0 6px 20px rgba(0,0,0,0.35)'
          }}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* Top Quick Tools (Megaphone + Patient Radar Strip) */}
      <div style={{ padding: '0.6rem 0.9rem', backgroundColor: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--accent)', fontWeight: 900, fontSize: '0.88rem' }}>
            <ScanEye size={17} />
            <span>{sel ? copy.triage.headerPatient(sel.id) : copy.triage.headerIdle}</span>
          </div>

          <button
            type="button"
            disabled={megaphoneCd > 0}
            onClick={() => gameState.processActionChecklist('action_megaphone')}
            className="ah-btn"
            style={{
              padding: '0.34rem 0.7rem',
              fontSize: '0.74rem',
              backgroundColor: megaphoneCd > 0 ? 'var(--bg-card)' : (isPro ? '#0891b2' : '#ea580c'),
              color: megaphoneCd > 0 ? 'var(--text-dim)' : '#ffffff'
            }}
          >
            <Megaphone size={14} />
            <span>{megaphoneCd > 0 ? `${megaphoneCd}s` : copy.hud.megaphoneBtn}</span>
          </button>
        </div>

        {/* Patient Radar Pills */}
        <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '2px' }}>
          {sortedStripPatients.map((p) => {
            const active = sel?.id === p.id;
            const needsRetriage = p.hasDeteriorated && p.status === 'yellow';
            const dotBg =
              p.status === 'red'
                ? 'var(--color-red)'
                : p.status === 'yellow'
                  ? 'var(--color-yellow)'
                  : p.status === 'green'
                    ? 'var(--color-green)'
                    : p.status === 'black'
                      ? 'var(--color-black)'
                      : 'var(--bg-card)';
            const dotFg =
              p.status === 'yellow' ? '#111' : p.status === 'unknown' ? 'var(--text-main)' : '#fff';

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPatientId(p.id)}
                className="ah-btn ah-num"
                style={{
                  flexShrink: 0,
                  padding: '0.3rem 0.65rem',
                  fontSize: '0.74rem',
                  backgroundColor: dotBg,
                  color: dotFg,
                  border: active
                    ? '2.5px solid var(--accent)'
                    : needsRetriage
                      ? '2px solid #ef4444'
                      : '1px solid var(--border-subtle)'
                }}
              >
                {p.status === 'unknown' ? '? ' : ''}#{p.id}
                {needsRetriage ? ' ⚠️惡化' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {sel ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '0.7rem 0.9rem calc(0.8rem + env(safe-area-inset-bottom, 0px))',
            gap: '0.55rem',
            overflowY: 'auto'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {sel.hasDeteriorated && sel.status === 'yellow' && (
              <div
                style={{
                  padding: '0.42rem 0.65rem',
                  borderRadius: 'var(--radius-btn)',
                  backgroundColor: 'rgba(239,68,68,0.16)',
                  border: '1.5px solid var(--color-red)',
                  color: 'var(--color-red)',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <AlertTriangle size={15} />
                <span>{copy.triage.deterioratedBadge}</span>
              </div>
            )}

            {/* 4-Step START Stepper */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.35rem' }}>
              {copy.triage.steps.map((st, idx) => {
                const isCurrent = stepIdx === idx;
                const isDone = visitedSteps[idx];
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => goToStep(idx)}
                    className="ah-btn"
                    style={{
                      padding: '0.44rem 0.25rem',
                      fontSize: '0.74rem',
                      backgroundColor: isCurrent ? 'var(--accent)' : isDone ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      color: isCurrent ? 'var(--accent-fg)' : isDone ? 'var(--accent)' : 'var(--text-dim)',
                      border: `1.5px solid ${isCurrent ? 'var(--accent)' : 'var(--border-subtle)'}`
                    }}
                  >
                    {isDone && !isCurrent ? '✓ ' : ''}
                    {st.short}
                  </button>
                );
              })}
            </div>

            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              📋 {isPro ? sel.vitals.injuryPro : sel.vitals.injuryPublic}
            </div>
          </div>

          {/* Center Swipeable Card */}
          <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="ah-card"
            style={{
              padding: '0.95rem',
              position: 'relative',
              touchAction: 'none',
              transform: `translate(${dragOffset.x * 0.35}px, ${dragOffset.y * 0.35}px) rotate(${dragOffset.x * 0.04}deg)`,
              transition: dragStartRef.current ? 'none' : 'transform 0.18s ease',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem'
            }}
          >
            {swipePreview && (
              <div
                style={{
                  position: 'absolute',
                  top: '8px',
                  right: '8px',
                  backgroundColor: swipePreview.bg,
                  color: swipePreview.fg,
                  padding: '0.25rem 0.65rem',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.76rem',
                  fontWeight: 900,
                  zIndex: 10
                }}
              >
                {swipePreview.label}
              </div>
            )}

            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 900, color: 'var(--accent)' }}>{stepMeta.title}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', marginTop: '2px' }}>{stepMeta.question}</div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
              {isPro ? (
                <TacticalSilhouetteSVG activeStep={readout.key} />
              ) : (
                <PublicStepIllustrationSVG activeStep={readout.key} isAlert={readout.isAlert} />
              )}

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <div
                  className="ah-num"
                  style={{
                    fontSize: '1.7rem',
                    fontWeight: 900,
                    lineHeight: 1.15,
                    color: readout.isAlert ? 'var(--color-red)' : 'var(--color-green)'
                  }}
                >
                  {readout.value}
                </div>

                {copy.triage.showRuleTips && (
                  <div
                    style={{
                      display: 'inline-block',
                      alignSelf: 'flex-start',
                      padding: '0.25rem 0.6rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: readout.isAlert ? 'rgba(239,68,68,0.12)' : 'var(--bg-subtle)',
                      color: readout.isAlert ? 'var(--color-red)' : 'var(--text-secondary)',
                      fontSize: '0.73rem',
                      fontWeight: 800
                    }}
                  >
                    💡 {readout.tip}
                  </div>
                )}

                {(sel.vitals.traumaSymptomPro || sel.vitals.hasMassiveBleed) && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      alignSelf: 'flex-start',
                      padding: '0.28rem 0.6rem',
                      borderRadius: 'var(--radius-pill)',
                      backgroundColor: sel.vitals.tourniquetApplied
                        ? 'rgba(22,163,74,0.16)'
                        : 'rgba(234,179,8,0.18)',
                      border: `1px solid ${sel.vitals.tourniquetApplied ? 'var(--color-green)' : 'var(--color-yellow)'}`,
                      color: sel.vitals.tourniquetApplied
                        ? 'var(--color-green)'
                        : isPro
                          ? '#fde047'
                          : '#b45309',
                      fontSize: '0.74rem',
                      fontWeight: 800
                    }}
                  >
                    {sel.vitals.tourniquetApplied
                      ? copy.triage.lsiTourniquetDone
                      : `⚠️ ${isPro ? sel.vitals.traumaSymptomPro : sel.vitals.traumaSymptomPublic}`}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {(sel.vitals.resp === 0 || sel.vitals.initialApnea) && (
                <button
                  type="button"
                  disabled={sel.vitals.airwayOpened}
                  onClick={() => gameState.performPatientLSI(sel.id, 'airway')}
                  className="ah-btn"
                  style={{
                    flex: 1,
                    minHeight: '42px',
                    padding: '0.45rem 0.7rem',
                    backgroundColor: sel.vitals.airwayOpened ? 'var(--bg-surface)' : 'var(--color-red)',
                    color: sel.vitals.airwayOpened
                      ? sel.vitals.resp > 0
                        ? 'var(--color-green)'
                        : 'var(--text-dim)'
                      : '#ffffff',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.78rem'
                  }}
                >
                  {sel.vitals.airwayOpened
                    ? sel.vitals.resp > 0
                      ? copy.triage.lsiAirwayDoneOpen
                      : copy.triage.lsiAirwayDoneApnea
                    : copy.triage.lsiAirwayBtn}
                </button>
              )}

              {sel.vitals.hasMassiveBleed && !sel.vitals.tourniquetApplied && (
                <button
                  type="button"
                  onClick={() => gameState.performPatientLSI(sel.id, 'tourniquet')}
                  className="ah-btn"
                  style={{
                    flex: 1,
                    minHeight: '42px',
                    padding: '0.45rem 0.7rem',
                    backgroundColor: isPro ? '#be123c' : '#ea580c',
                    color: '#ffffff',
                    fontSize: '0.78rem'
                  }}
                >
                  {copy.triage.lsiTourniquetBtn}
                </button>
              )}

              {stepIdx < 3 && (
                <button
                  type="button"
                  onClick={() => goToStep(stepIdx + 1)}
                  className="ah-btn"
                  style={{
                    marginLeft: 'auto',
                    minHeight: '40px',
                    padding: '0.4rem 0.85rem',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--accent)',
                    border: '1.5px solid var(--border-main)',
                    fontSize: '0.78rem'
                  }}
                >
                  <span>下一步：{copy.triage.steps[stepIdx + 1].short}</span>
                  <ChevronRight size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Bottom Thumb-Zone 2x2 Triage Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', textAlign: 'center', fontWeight: 600 }}>
              {copy.triage.swipeHint}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem' }}>
              {copy.triage.tags.map((tag) => {
                const bgMap = {
                  red: 'var(--color-red)',
                  yellow: 'var(--color-yellow)',
                  green: 'var(--color-green)',
                  black: 'var(--color-black)'
                };
                const fg = tag.color === 'yellow' ? '#111827' : '#ffffff';
                const isCurrentStatus = sel.status === tag.color;

                return (
                  <button
                    key={tag.color}
                    type="button"
                    onClick={() => commitTriage(tag.color)}
                    className="ah-btn"
                    style={{
                      minHeight: '56px',
                      padding: '0.55rem 0.8rem',
                      justifyContent: 'space-between',
                      backgroundColor: bgMap[tag.color],
                      color: fg,
                      outline: isCurrentStatus ? '3px solid var(--accent)' : 'none',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.22)'
                    }}
                  >
                    <span
                      className="ah-num"
                      style={{
                        padding: '2px 8px',
                        borderRadius: '6px',
                        backgroundColor: 'rgba(0,0,0,0.22)',
                        fontSize: '0.86rem',
                        fontWeight: 900
                      }}
                    >
                      {tag.code}
                    </span>
                    <div style={{ textAlign: 'right', lineHeight: 1.15 }}>
                      <div style={{ fontSize: '0.94rem', fontWeight: 900 }}>{tag.label}</div>
                      <div style={{ fontSize: '0.64rem', opacity: 0.85, fontWeight: 700 }}>{tag.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Fast Player Cleared Queue -> 1-Tap Search Next Wave! */
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '1rem',
            padding: '1.5rem',
            textAlign: 'center'
          }}
        >
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5, maxWidth: '380px' }}>
            {copy.triage.emptyPrompt}
          </p>
          <button
            type="button"
            disabled={searchCd > 0}
            onClick={() => gameState.requestMoreCasualties()}
            className="ah-btn"
            style={{
              minHeight: '52px',
              padding: '0.75rem 1.4rem',
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
              fontSize: '0.94rem',
              boxShadow: '0 6px 18px rgba(0,0,0,0.25)'
            }}
          >
            <Zap size={18} />
            <span>{searchCd > 0 ? `搜索中 (${searchCd}s)...` : copy.hud.searchMoreBtn}</span>
          </button>
        </div>
      )}
    </div>
  );
}

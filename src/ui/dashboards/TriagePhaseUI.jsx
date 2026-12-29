import React, { useState, useEffect, useRef } from 'react';
import { ScanEye, AlertTriangle, Zap, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin } from '../theme/SkinContext';
import { LiveVitalWaveform, InteractiveCrtPad } from '../components/SensoryVitalsWidget';
import VisualBodyTraumaDiagram from '../components/VisualBodyTraumaDiagram';

export default function TriagePhaseUI({ selectedPatientId, setSelectedPatientId }) {
  const { copy } = useSkin();
  const [gameStateData, setGameStateData] = useState(gameState.getState());
  const [feedbackMsg, setFeedbackMsg] = useState(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [assessSec, setAssessSec] = useState(0);
  // Default FULL visual-assessment mode (no reading exam-style text cards!)
  const [expandedInfo, setExpandedInfo] = useState(true);
  // Strictly track which patients have had CRT physically pressed & measured (keyed by id + crt so deterioration requires re-check!)
  const [measuredCrtMap, setMeasuredCrtMap] = useState({});
  const assessStartRef = useRef(Date.now());

  const dragStartRef = useRef(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onState = (s) => setGameStateData(s);
    const onOk = (payload) => {
      const comboTxt = payload?.combo >= 2 ? ` (${copy.hud.comboPrefix} x${payload.combo})` : '';
      const fastTxt = payload?.fastBonus ? ' ⚡10s達標' : '';
      const warnTxt = payload?.warning ? ` ｜⚠️${payload.warning}` : '';
      setFeedbackMsg({
        text: `✓ #${payload?.patient?.id || ''} 正確 +${payload?.bonus ?? 200}${fastTxt}${comboTxt}${warnTxt}`,
        ok: !payload?.warning
      });
      setTimeout(() => setFeedbackMsg(null), payload?.warning ? 3400 : 1800);
    };
    const onErr = (payload) => {
      const reasonTxt = payload?.reason ? `：${payload.reason}` : '';
      setFeedbackMsg({
        text: `✗ #${payload?.patient?.id || ''} ${payload?.isUnderTriage ? '低估' : '誤判'} ${payload?.penalty ?? -100}${reasonTxt}`,
        ok: false
      });
      setTimeout(() => setFeedbackMsg(null), 3200);
    };
    globalEvents.on('STATE_UPDATE', onState);
    globalEvents.on('TRIAGE_CORRECT', onOk);
    globalEvents.on('TRIAGE_INCORRECT', onErr);
    return () => {
      globalEvents.off('STATE_UPDATE', onState);
      globalEvents.off('TRIAGE_CORRECT', onOk);
      globalEvents.off('TRIAGE_INCORRECT', onErr);
    };
  }, [copy.hud.comboPrefix]);

  const { patients = [], skillsCooldown = {} } = gameStateData;
  const activeScenePatients = patients.filter((p) => !p.transported && !p.boardingVehicleId);
  const untriagedPatients = activeScenePatients.filter((p) => p.status === 'unknown');
  const sel = patients.find((p) => p.id === selectedPatientId && !p.transported) || null;

  // Auto-select first untriaged patient (also advances immediately if current patient walked off via Megaphone!)
  useEffect(() => {
    const walkedAway = sel && sel.evacuatedByMegaphone && sel.status === 'green' && untriagedPatients.length > 0;
    if ((!sel || walkedAway) && untriagedPatients.length > 0) {
      setSelectedPatientId(untriagedPatients[0].id);
    }
  }, [sel?.id, sel?.status, sel?.evacuatedByMegaphone, untriagedPatients.length, setSelectedPatientId]);

  useEffect(() => {
    if (!sel) return;
    setStepIdx(sel.hasDeteriorated ? 2 : 0);
    setDragOffset({ x: 0, y: 0 });
    assessStartRef.current = Date.now();
    setAssessSec(0);
    const iv = setInterval(() => {
      setAssessSec(Math.floor((Date.now() - assessStartRef.current) / 1000));
    }, 500);
    return () => clearInterval(iv);
  }, [sel?.id, sel?.hasDeteriorated]);

  const commitTriage = (color) => {
    if (!sel) return;
    try {
      navigator.vibrate?.(18);
    } catch {
      // ignore
    }
    const currentId = sel.id;
    const elapsedSec = Math.max(1, Math.round((Date.now() - assessStartRef.current) / 1000));
    gameState.processTriage(currentId, color, elapsedSec);
    setDragOffset({ x: 0, y: 0 });

    const nextUntriaged = gameState
      .getState()
      .patients.find((p) => !p.transported && p.status === 'unknown' && p.id !== currentId);
    setSelectedPatientId(nextUntriaged ? nextUntriaged.id : null);
  };

  const onPointerDown = (e) => {
    if (expandedInfo || e.target.closest('button, [data-no-swipe]')) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerMove = (e) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setDragOffset({ x: Math.max(-90, Math.min(90, dx)), y: Math.max(-70, Math.min(70, dy)) });
  };

  const onPointerUp = () => {
    if (!dragStartRef.current) return;
    const { x: dx, y: dy } = dragOffset;
    dragStartRef.current = null;

    const threshold = 52;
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

  const crtMeasureKey = sel ? `${sel.id}-${sel.vitals.crt}` : '';
  const measuredCrtVal = sel && crtMeasureKey in measuredCrtMap ? measuredCrtMap[crtMeasureKey] : null;
  const handleCrtMeasured = (secVal) => {
    if (!sel) return;
    setMeasuredCrtMap((prev) => ({ ...prev, [crtMeasureKey]: secVal }));
  };

  const getStepReadout = (p, idx) => {
    const v = p.vitals;
    if (idx === 0) {
      const canWalk = v.mentalRaw === 'obedient_walking';
      return { value: canWalk ? '可自行行走' : '無法行走' };
    }
    if (idx === 1) {
      const noResp = v.resp === 0;
      return { value: noResp ? '0 次/分（無胸廓起伏）' : `${v.resp} 次/分` };
    }
    if (idx === 2) {
      if (measuredCrtVal === null) {
        return { value: '未測（請按壓指尖）' };
      }
      return { value: measuredCrtVal === 0 ? '無回血反應' : `實測 ${measuredCrtVal.toFixed(1)} 秒` };
    }
    return {
      value:
        v.mentalRaw === 'unconscious'
          ? '叫喚無反應（昏迷）'
          : v.mentalRaw === 'confused_immobile'
            ? '眼神渙散・無法遵從指令'
            : '意識清醒・可遵從指令'
    };
  };

  const searchCd = skillsCooldown.search_wave || 0;
  const readout = sel ? getStepReadout(sel, stepIdx) : null;

  if (!sel) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
        <div style={{ fontSize: '0.76rem', color: 'var(--hud-text-dim)', lineHeight: 1.35 }}>
          ✓ 視野內傷患皆已分類（可點 3D 傷患重判）
        </div>
        <button
          type="button"
          disabled={searchCd > 0}
          onClick={() => gameState.requestMoreCasualties()}
          className="ah-btn"
          style={{
            padding: '0.42rem 0.72rem',
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
            fontSize: '0.76rem',
            flexShrink: 0
          }}
        >
          <Zap size={14} />
          <span>{searchCd > 0 ? `搜索中 ${searchCd}s` : '搜索下一波'}</span>
        </button>
      </div>
    );
  }

  const lsiButtons = [
    { key: 'airway', label: '暢通呼吸道', done: Boolean(sel.vitals.airwayOpened) },
    { key: 'tourniquet', label: '四肢止血帶', done: Boolean(sel.vitals.tourniquetApplied || sel.vitals.tourniquetAttemptedUnneeded) },
    { key: 'pressure', label: '加壓／胸封', done: Boolean(sel.vitals.pressureDressingApplied || sel.vitals.pressureAttemptedUnneeded) }
  ];

  const statusTagLabel =
    sel.status === 'unknown'
      ? '待檢傷'
      : sel.status === 'red'
        ? '已標紅區'
        : sel.status === 'yellow'
          ? '已標黃區'
          : sel.status === 'green'
            ? '已標綠區'
            : '已標黑區';

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.4rem',
        position: 'relative',
        touchAction: expandedInfo ? 'pan-y' : 'none',
        transform: `translate(${dragOffset.x * 0.25}px, ${dragOffset.y * 0.2}px)`,
        transition: dragStartRef.current ? 'none' : 'transform 0.16s ease'
      }}
    >
      {feedbackMsg && (
        <div
          className="anim-slide-up"
          style={{
            position: 'absolute',
            top: '-38px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: feedbackMsg.ok ? 'rgba(22,163,74,0.95)' : 'rgba(220,38,38,0.95)',
            color: '#ffffff',
            padding: '0.26rem 0.68rem',
            borderRadius: '12px',
            fontWeight: 900,
            fontSize: '0.7rem',
            maxWidth: '94vw',
            textAlign: 'center',
            lineHeight: 1.3,
            zIndex: 50,
            boxShadow: '0 4px 12px rgba(0,0,0,0.38)'
          }}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* Row 1: Compact Scene-Realistic Patient Header (NO exam-card injury text!) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
          <ScanEye size={15} color="var(--accent)" style={{ flexShrink: 0 }} />
          <span className="ah-num" style={{ fontWeight: 900, fontSize: '0.9rem', color: 'var(--hud-text)' }}>
            傷患 #{sel.id}
          </span>
          <span
            style={{
              padding: '1px 6px',
              borderRadius: '6px',
              backgroundColor: 'rgba(255,255,255,0.1)',
              color: 'var(--hud-text-dim)',
              fontSize: '0.64rem',
              fontWeight: 800
            }}
          >
            {statusTagLabel}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.26rem', flexShrink: 0 }}>
          {sel.status === 'unknown' && (
            <span
              className="ah-num"
              title="10s-TST 快速檢傷計時（10秒內正確判定額外加分）"
              style={{
                padding: '2px 6px',
                borderRadius: '999px',
                backgroundColor:
                  assessSec <= 10
                    ? 'rgba(22,163,74,0.28)'
                    : assessSec <= 16
                      ? 'rgba(234,179,8,0.28)'
                      : 'rgba(220,38,38,0.32)',
                color: assessSec <= 10 ? '#86efac' : assessSec <= 16 ? '#fde047' : '#fca5a5',
                fontSize: '0.66rem',
                fontWeight: 900
              }}
            >
              ⏱ {assessSec}s
            </span>
          )}

          {sel.hasDeteriorated && sel.status === 'yellow' && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
                padding: '2px 6px',
                borderRadius: '999px',
                backgroundColor: 'rgba(239,68,68,0.28)',
                color: '#fca5a5',
                fontSize: '0.64rem',
                fontWeight: 900
              }}
            >
              <AlertTriangle size={11} /> 惡化
            </span>
          )}

          <button
            type="button"
            onClick={() => setExpandedInfo((v) => !v)}
            className="ah-btn"
            title={expandedInfo ? '切換為精簡檢視' : '展開人形圖與完整實測面板'}
            style={{
              padding: '0.22rem 0.46rem',
              fontSize: '0.65rem',
              backgroundColor: expandedInfo ? 'rgba(255,255,255,0.12)' : 'rgba(56,189,248,0.18)',
              color: expandedInfo ? 'var(--hud-text-dim)' : '#7dd3fc',
              border: '1px solid var(--hud-border)'
            }}
          >
            {expandedInfo ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
            <span>{expandedInfo ? '精簡' : '完整圖'}</span>
          </button>
        </div>
      </div>

      {/* DEFAULT FULL MODE: Visual Body Trauma Inspection + Live Sensory Assessment (NO reading text cards!) */}
      {expandedInfo ? (
        <div
          data-no-swipe="true"
          className="anim-slide-up"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
            padding: '0.45rem 0.5rem',
            borderRadius: 'var(--radius-btn)',
            backgroundColor: 'rgba(2, 6, 23, 0.58)',
            border: '1px solid rgba(56, 189, 248, 0.34)',
            maxHeight: '44dvh',
            overflowY: 'auto'
          }}
        >
          {/* Left: Eye-Inspection Body Trauma Silhouette | Right: Objective Sensory Vitals */}
          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'stretch' }}>
            <VisualBodyTraumaDiagram patient={sel} />

            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.32rem' }}>
              {/* 1. Respiration (Live Waveform + Objective Rate) */}
              <div
                style={{
                  padding: '0.32rem 0.45rem',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(15, 23, 42, 0.78)',
                  border: '1px solid var(--hud-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.2rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                  <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#38bdf8' }}>🫁 呼吸觀察</span>
                  <span className="ah-num" style={{ fontSize: '0.76rem', fontWeight: 900, color: 'var(--hud-text)' }}>
                    {sel.vitals.resp === 0 ? '無起伏 (0)' : `${sel.vitals.resp} 次/分`}
                  </span>
                </div>
                <LiveVitalWaveform resp={sel.vitals.resp} crt={sel.vitals.crt} mode="resp" compact />
              </div>

              {/* 2. Perfusion / CRT (Strictly HIDDEN until physically pressed!) */}
              <div
                style={{
                  padding: '0.32rem 0.45rem',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(15, 23, 42, 0.78)',
                  border: '1px solid var(--hud-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.22rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                  <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#f472b6' }}>✋ 末梢循環 CRT</span>
                  <span className="ah-num" style={{ fontSize: '0.72rem', fontWeight: 900, color: measuredCrtVal === null ? 'var(--hud-text-dim)' : 'var(--hud-text)' }}>
                    {measuredCrtVal === null
                      ? '未測'
                      : measuredCrtVal === 0
                        ? '無回血'
                        : `${measuredCrtVal.toFixed(1)} 秒`}
                  </span>
                </div>
                <InteractiveCrtPad
                  crt={sel.vitals.crt}
                  resp={sel.vitals.resp}
                  patientId={crtMeasureKey}
                  initialMeasuredSec={measuredCrtVal}
                  onMeasured={handleCrtMeasured}
                />
              </div>

              {/* 3. Mental Status / Command Response */}
              <div
                style={{
                  padding: '0.32rem 0.45rem',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(15, 23, 42, 0.78)',
                  border: '1px solid var(--hud-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px'
                }}
              >
                <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#a78bfa' }}>🧠 呼喚與指令反應</span>
                <span style={{ fontSize: '0.74rem', fontWeight: 900, color: 'var(--hud-text)', lineHeight: 1.25 }}>
                  {sel.vitals.mentalRaw === 'unconscious'
                    ? '叫喚無反應（昏迷）'
                    : sel.vitals.mentalRaw === 'confused_immobile'
                      ? '眼神渙散・無法遵從指令'
                      : '意識清醒・可遵從指令'}
                </span>
              </div>
            </div>
          </div>

          {/* All 3 Neutral LSI Options (Officer decides visually from the body diagram & vitals!) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.28rem' }}>
            {lsiButtons.map((opt) => (
              <button
                key={opt.key}
                type="button"
                disabled={opt.done}
                onClick={() => gameState.performPatientLSI(sel.id, opt.key)}
                className="ah-btn"
                style={{
                  minHeight: '36px',
                  padding: '0.28rem 0.2rem',
                  backgroundColor: opt.done ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.12)',
                  color: opt.done ? 'var(--hud-text-dim)' : 'var(--hud-text)',
                  border: '1px solid var(--hud-border)',
                  fontSize: '0.7rem'
                }}
              >
                {opt.done ? `✓ ${opt.label}` : opt.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Compact Mode: 4 START Step Tabs + Objective Readout (CRT still hidden until pressed!) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.28rem' }}>
            {copy.triage.steps.map((st, idx) => {
              const active = stepIdx === idx;
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  className="ah-btn"
                  style={{
                    padding: '0.28rem 0.2rem',
                    fontSize: '0.7rem',
                    backgroundColor: active ? 'var(--accent)' : 'rgba(255,255,255,0.08)',
                    color: active ? 'var(--accent-fg)' : 'var(--hud-text-dim)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--hud-border)'}`
                  }}
                >
                  {st.short}
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.32rem',
              padding: '0.38rem 0.52rem',
              borderRadius: 'var(--radius-btn)',
              backgroundColor: 'rgba(0,0,0,0.28)',
              border: '1px solid var(--hud-border)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0, flexWrap: 'wrap' }}>
                <span className="ah-num" style={{ fontSize: '0.86rem', fontWeight: 900, color: 'var(--hud-text)' }}>
                  {readout.value}
                </span>
                {stepIdx === 1 && (
                  <LiveVitalWaveform resp={sel.vitals.resp} crt={sel.vitals.crt} mode="resp" compact />
                )}
                {stepIdx === 2 && (
                  <InteractiveCrtPad
                    crt={sel.vitals.crt}
                    resp={sel.vitals.resp}
                    patientId={crtMeasureKey}
                    initialMeasuredSec={measuredCrtVal}
                    onMeasured={handleCrtMeasured}
                  />
                )}
              </div>

              {stepIdx < 3 && (
                <button
                  type="button"
                  onClick={() => setStepIdx(stepIdx + 1)}
                  className="ah-btn"
                  style={{
                    padding: '0.26rem 0.46rem',
                    backgroundColor: 'rgba(255,255,255,0.1)',
                    color: 'var(--accent)',
                    border: '1px solid var(--hud-border)',
                    fontSize: '0.68rem',
                    flexShrink: 0
                  }}
                >
                  <span>下一步</span>
                  <ChevronRight size={13} />
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.26rem' }}>
              {lsiButtons.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  disabled={opt.done}
                  onClick={() => gameState.performPatientLSI(sel.id, opt.key)}
                  className="ah-btn"
                  style={{
                    padding: '0.28rem 0.2rem',
                    backgroundColor: opt.done ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.11)',
                    color: opt.done ? 'var(--hud-text-dim)' : 'var(--hud-text)',
                    border: '1px solid var(--hud-border)',
                    fontSize: '0.67rem'
                  }}
                >
                  {opt.done ? `✓ ${opt.label}` : opt.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Row 4: Single-Row 4-Color Triage Commit Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.32rem' }}>
        {copy.triage.tags.map((tag) => {
          const bgMap = {
            red: '#dc2626',
            yellow: '#eab308',
            green: '#16a34a',
            black: '#334155'
          };
          const fg = tag.color === 'yellow' ? '#111827' : '#ffffff';
          const isCurrent = sel.status === tag.color;

          return (
            <button
              key={tag.color}
              type="button"
              onClick={() => commitTriage(tag.color)}
              className="ah-btn"
              style={{
                minHeight: '46px',
                padding: '0.32rem 0.25rem',
                flexDirection: 'column',
                gap: '1px',
                backgroundColor: bgMap[tag.color],
                color: fg,
                outline: isCurrent ? '2px solid #ffffff' : 'none',
                boxShadow: '0 4px 12px rgba(0,0,0,0.32)'
              }}
            >
              <span style={{ fontSize: '0.84rem', fontWeight: 900, lineHeight: 1.1 }}>{tag.code}・{tag.label}</span>
              <span style={{ fontSize: '0.58rem', opacity: 0.88, fontWeight: 700 }}>{tag.sub}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

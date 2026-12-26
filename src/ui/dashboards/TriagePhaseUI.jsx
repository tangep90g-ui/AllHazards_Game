import React, { useState, useEffect, useRef } from 'react';
import { ScanEye, AlertTriangle, Zap, ChevronRight } from 'lucide-react';
import { gameState } from '../../core/StateManager';
import { globalEvents } from '../../core/EventSystem';
import { useSkin } from '../theme/SkinContext';

export default function TriagePhaseUI({ selectedPatientId, setSelectedPatientId }) {
  const { copy } = useSkin();
  const [gameStateData, setGameStateData] = useState(gameState.getState());
  const [feedbackMsg, setFeedbackMsg] = useState(null);
  const [stepIdx, setStepIdx] = useState(0);

  const dragStartRef = useRef(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onState = (s) => setGameStateData(s);
    const onOk = (payload) => {
      const comboTxt = payload?.combo >= 2 ? ` (${copy.hud.comboPrefix} x${payload.combo})` : '';
      setFeedbackMsg({
        text: `✓ #${payload?.patient?.id || ''} 判定正確 +${payload?.bonus ?? 200}${comboTxt}`,
        ok: true
      });
      setTimeout(() => setFeedbackMsg(null), 1600);
    };
    const onErr = (payload) => {
      setFeedbackMsg({
        text: `✗ #${payload?.patient?.id || ''} 判定失誤 ${payload?.penalty ?? -100}`,
        ok: false
      });
      setTimeout(() => setFeedbackMsg(null), 1800);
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

  // Auto-select first untriaged patient for instant zero-scroll gameplay
  useEffect(() => {
    if (!sel && untriagedPatients.length > 0) {
      setSelectedPatientId(untriagedPatients[0].id);
    }
  }, [sel?.id, untriagedPatients.length, setSelectedPatientId]);

  useEffect(() => {
    if (!sel) return;
    setStepIdx(sel.hasDeteriorated ? 2 : 0);
    setDragOffset({ x: 0, y: 0 });
  }, [sel?.id, sel?.hasDeteriorated]);

  const commitTriage = (color) => {
    if (!sel) return;
    try {
      navigator.vibrate?.(18);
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

  const getStepReadout = (p, idx) => {
    const v = p.vitals;
    if (idx === 0) {
      const canWalk = v.mentalRaw === 'obedient_walking';
      return {
        value: canWalk ? '可自行行走 → 綠區' : '無法行走',
        isAlert: !canWalk
      };
    }
    if (idx === 1) {
      const noResp = v.resp === 0;
      const fastResp = v.resp > 30;
      return {
        value: noResp ? '無呼吸 (先開呼吸道!)' : `${v.resp} 次/分${fastResp ? ' (>30 危急)' : ' (正常)'}`,
        isAlert: noResp || fastResp
      };
    }
    if (idx === 2) {
      const badCrt = v.crt === 0 || v.crt > 2.0 || v.initialCrt > 2.0;
      return {
        value: v.crt === 0 ? '無脈搏灌流' : `CRT ${v.crt} 秒${badCrt ? ' (>2s 休克)' : ' (正常)'}`,
        isAlert: badCrt
      };
    }
    const badMental = v.mentalRaw === 'unconscious' || v.mentalRaw === 'confused_immobile';
    return {
      value:
        v.mentalRaw === 'unconscious'
          ? '昏迷無反應 → 紅區'
          : v.mentalRaw === 'confused_immobile'
            ? '意識混亂 → 紅區'
            : '清醒可遵從 → 黃區',
      isAlert: badMental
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

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.42rem',
        position: 'relative',
        touchAction: 'none',
        transform: `translate(${dragOffset.x * 0.25}px, ${dragOffset.y * 0.2}px)`,
        transition: dragStartRef.current ? 'none' : 'transform 0.16s ease'
      }}
    >
      {feedbackMsg && (
        <div
          className="anim-slide-up"
          style={{
            position: 'absolute',
            top: '-34px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: feedbackMsg.ok ? 'rgba(22,163,74,0.94)' : 'rgba(220,38,38,0.94)',
            color: '#ffffff',
            padding: '0.24rem 0.7rem',
            borderRadius: '999px',
            fontWeight: 900,
            fontSize: '0.72rem',
            whiteSpace: 'nowrap',
            zIndex: 50,
            boxShadow: '0 4px 12px rgba(0,0,0,0.35)'
          }}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* Row 1: Compact Patient Header + Deterioration / Trauma Alert */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', minWidth: 0 }}>
          <ScanEye size={14} color="var(--accent)" style={{ flexShrink: 0 }} />
          <span className="ah-num" style={{ fontWeight: 900, fontSize: '0.84rem', color: 'var(--hud-text)', flexShrink: 0 }}>
            #{sel.id}
          </span>
          <span
            style={{
              fontSize: '0.72rem',
              color: 'var(--hud-text-dim)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {sel.vitals.injuryPro || sel.vitals.injuryPublic}
          </span>
        </div>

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
              fontSize: '0.66rem',
              fontWeight: 900,
              flexShrink: 0
            }}
          >
            <AlertTriangle size={11} /> 休克惡化
          </span>
        )}
      </div>

      {/* Row 2: 4 Compact START Step Tabs */}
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

      {/* Row 3: Live Vital Readout + Inline LSI / Next-Step Buttons (Zero Scroll!) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.4rem',
          padding: '0.38rem 0.55rem',
          borderRadius: 'var(--radius-btn)',
          backgroundColor: 'rgba(0,0,0,0.28)',
          border: '1px solid var(--hud-border)'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
          <span
            className="ah-num"
            style={{
              fontSize: '0.94rem',
              fontWeight: 900,
              color: readout.isAlert ? '#fca5a5' : '#86efac'
            }}
          >
            {readout.value}
          </span>
          {(sel.vitals.traumaSymptomPro || sel.vitals.hasMassiveBleed) && (
            <span style={{ fontSize: '0.66rem', fontWeight: 700, color: sel.vitals.tourniquetApplied ? '#86efac' : '#fde047' }}>
              {sel.vitals.tourniquetApplied ? copy.triage.lsiTourniquetDone : `⚠️ ${sel.vitals.traumaSymptomPro}`}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
          {(sel.vitals.resp === 0 || sel.vitals.initialApnea) && !sel.vitals.airwayOpened && (
            <button
              type="button"
              onClick={() => gameState.performPatientLSI(sel.id, 'airway')}
              className="ah-btn"
              style={{
                padding: '0.34rem 0.52rem',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontSize: '0.7rem'
              }}
            >
              {copy.triage.lsiAirwayBtn}
            </button>
          )}

          {sel.vitals.hasMassiveBleed && !sel.vitals.tourniquetApplied && (
            <button
              type="button"
              onClick={() => gameState.performPatientLSI(sel.id, 'tourniquet')}
              className="ah-btn"
              style={{
                padding: '0.34rem 0.52rem',
                backgroundColor: '#ea580c',
                color: '#ffffff',
                fontSize: '0.7rem'
              }}
            >
              {copy.triage.lsiTourniquetBtn}
            </button>
          )}

          {stepIdx < 3 && (
            <button
              type="button"
              onClick={() => setStepIdx(stepIdx + 1)}
              className="ah-btn"
              style={{
                padding: '0.32rem 0.48rem',
                backgroundColor: 'rgba(255,255,255,0.1)',
                color: 'var(--accent)',
                border: '1px solid var(--hud-border)',
                fontSize: '0.7rem'
              }}
            >
              <span>下一步</span>
              <ChevronRight size={13} />
            </button>
          )}
        </div>
      </div>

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
                minHeight: '42px',
                padding: '0.3rem 0.25rem',
                flexDirection: 'column',
                gap: '0px',
                backgroundColor: bgMap[tag.color],
                color: fg,
                outline: isCurrent ? '2px solid #ffffff' : 'none',
                boxShadow: '0 3px 10px rgba(0,0,0,0.28)'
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

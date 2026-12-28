import React, { useState } from 'react';
import { Play, CheckCircle2, RotateCcw } from 'lucide-react';
import { LiveVitalWaveform, InteractiveCrtPad } from './SensoryVitalsWidget';
import { soundEngine } from '../../core/SoundEngine';

const TAG_OPTS = [
  { key: 'red', label: '紅・危急', bg: '#dc2626', fg: '#ffffff' },
  { key: 'yellow', label: '黃・緊急', bg: '#eab308', fg: '#111827' },
  { key: 'green', label: '綠・輕傷', bg: '#16a34a', fg: '#ffffff' },
  { key: 'black', label: '黑・死亡', bg: '#334155', fg: '#ffffff' }
];

/**
 * MistakeDrillCard — 10-Second Interactive Clinical Mistake Replay right inside AAR!
 * Lets the learner immediately practice the exact patient they missed (airway/bleed LSI + START tag)
 * until they nail the clinical decision.
 */
export default function MistakeDrillCard({ patient, requireTag = true }) {
  const [open, setOpen] = useState(false);
  const [airwayDone, setAirwayDone] = useState(false);
  const [tqDone, setTqDone] = useState(false);
  const [pressureDone, setPressureDone] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [passed, setPassed] = useState(false);

  const v = patient.vitals || {};
  const needsAirway = Boolean(v.initialApnea || v.airwayObstruction);
  const needsLimbTq = Boolean(v.hasLimbBleed);
  const needsTorsoPressure = Boolean(v.hasTorsoBleed);

  // Live simulated resp during drill: starts at initialResp; opening airway restores breathing if obstructed!
  const simResp =
    needsAirway && airwayDone && v.airwayObstruction
      ? 28
      : v.initialResp ?? v.resp ?? 0;
  const simCrt = v.initialCrt ?? v.crt ?? 1.2;
  const canWalk = v.initialMentalRaw === 'obedient_walking' || v.mentalRaw === 'obedient_walking';
  const mentalTxt = canWalk
    ? '可自行行走・意識清醒'
    : v.mentalRaw === 'unconscious'
      ? '昏迷無反應・無法行走'
      : v.mentalRaw === 'confused_immobile'
        ? '意識混亂・無法遵從指令'
        : '意識清醒・無法行走';

  const resetDrill = () => {
    setAirwayDone(false);
    setTqDone(false);
    setPressureDone(false);
    setFeedback(null);
    setPassed(false);
  };

  const handleLsi = (type) => {
    soundEngine.playLsi(type);
    if (type === 'airway') {
      setAirwayDone(true);
      if (needsAirway && v.airwayObstruction) {
        setFeedback({ ok: true, text: '✓ 暢通呼吸道成功！傷患恢復自發呼吸（28 次/分），現在請判定分級。' });
      } else if (needsAirway) {
        setFeedback({ ok: true, text: '✓ 已執行暢通呼吸道確認，傷患仍無自發呼吸，現在請判定分級。' });
      } else {
        setFeedback({ ok: false, text: '💡 此案已有自發呼吸，無須額外開呼吸道。' });
      }
      return;
    }

    if (type === 'tourniquet') {
      if (needsTorsoPressure) {
        setFeedback({
          ok: false,
          text: '⛔ 禁忌！胸腹部／軀幹出血絕不可使用止血帶！請改用「加壓／胸封」處置。'
        });
        return;
      }
      setTqDone(true);
      if (needsLimbTq) {
        setFeedback({ ok: true, text: '✓ 四肢止血帶綁紮正確！成功控制四肢動脈噴血。' });
        if (!requireTag) {
          setPassed(true);
          soundEngine.playTriageTag(true, 4);
        }
      } else {
        setFeedback({ ok: false, text: '💡 此案無四肢動脈大出血，不需綁四肢止血帶。' });
      }
      return;
    }

    if (type === 'pressure') {
      setPressureDone(true);
      if (needsTorsoPressure) {
        setFeedback({ ok: true, text: '✓ 胸腹加壓／胸封處置正確！符合不可壓迫軀幹出血指引。' });
        if (!requireTag) {
          setPassed(true);
          soundEngine.playTriageTag(true, 4);
        }
      } else if (needsLimbTq) {
        setFeedback({ ok: false, text: '⚠️ 四肢動脈噴射大出血應優先施用「四肢止血帶」止血！' });
      } else {
        setFeedback({ ok: false, text: '💡 此案無胸腹穿刺大出血，不需使用加壓／胸封。' });
      }
    }
  };

  const handleTag = (color) => {
    if (needsAirway && !airwayDone) {
      soundEngine.playTriageTag(false, 0);
      setFeedback({ ok: false, text: '⚠️ 先別貼牌！無呼吸傷患依 START 原則必先點「暢通呼吸道」確認！' });
      return;
    }
    if (needsLimbTq && !tqDone) {
      soundEngine.playTriageTag(false, 0);
      setFeedback({ ok: false, text: '⚠️ 先救命再貼牌！四肢動脈大出血應先點「四肢止血帶」止血！' });
      return;
    }
    if (needsTorsoPressure && !pressureDone) {
      soundEngine.playTriageTag(false, 0);
      setFeedback({ ok: false, text: '⚠️ 胸腹大出血應先點「加壓／胸封」控制出血（不可用止血帶）！' });
      return;
    }

    const expected = patient.trueTriageStatus;
    if (color === expected) {
      setPassed(true);
      soundEngine.playTriageTag(true, 4);
      setFeedback({
        ok: true,
        text: '✓ 10 秒重演完美過關！你已掌握此案的 LSI 順序與正確 START 分級！'
      });
    } else {
      soundEngine.playTriageTag(false, 0);
      setFeedback({
        ok: false,
        text: `✗ 再檢查一下：行走(${canWalk ? '可' : '否'})、呼吸 ${simResp}/分、CRT ${simCrt}s、意識(${mentalTxt})。`
      });
    }
  };

  if (passed && !open) {
    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', fontWeight: 900, color: '#4ade80' }}>
        <CheckCircle2 size={14} />
        <span>✓ 10 秒臨床重演已過關</span>
      </div>
    );
  }

  return (
    <div style={{ marginTop: '0.25rem' }}>
      {!open ? (
        <button
          type="button"
          onClick={() => {
            soundEngine.playTap();
            setOpen(true);
          }}
          className="ah-btn"
          style={{
            padding: '0.32rem 0.65rem',
            fontSize: '0.72rem',
            backgroundColor: 'rgba(56, 189, 248, 0.16)',
            color: '#7dd3fc',
            border: '1px solid rgba(56, 189, 248, 0.45)'
          }}
        >
          <Play size={12} />
          <span>10 秒立刻重演此題</span>
        </button>
      ) : (
        <div
          className="anim-slide-up"
          style={{
            padding: '0.62rem',
            borderRadius: '10px',
            backgroundColor: 'rgba(2, 6, 23, 0.65)',
            border: `1.5px solid ${passed ? '#4ade80' : '#38bdf8'}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 900, color: passed ? '#4ade80' : '#7dd3fc' }}>
              {passed ? '✓ 重演過關！已建立正確臨床反射' : `🎯 錯題 10 秒重演 — 傷患 #${patient.id}`}
            </span>
            <div style={{ display: 'flex', gap: '0.28rem' }}>
              <button
                type="button"
                onClick={resetDrill}
                className="ah-btn"
                style={{ padding: '0.18rem 0.42rem', fontSize: '0.66rem', backgroundColor: 'rgba(255,255,255,0.08)', color: 'var(--text-secondary)' }}
              >
                <RotateCcw size={11} /> 重試
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="ah-btn"
                style={{ padding: '0.18rem 0.46rem', fontSize: '0.66rem', backgroundColor: 'rgba(255,255,255,0.08)', color: 'var(--text-secondary)' }}
              >
                收合
              </button>
            </div>
          </div>

          {/* Objective Vitals + Sensory Monitor Strip */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
            <div className="ah-num" style={{ fontSize: '0.72rem', color: 'var(--hud-text)', display: 'flex', flexWrap: 'wrap', gap: '0.45rem', fontWeight: 800 }}>
              <span>🚶 {canWalk ? '可行走' : '無法行走'}</span>
              <span>🫁 呼吸 {simResp}/分</span>
              <span>✋ CRT {simCrt}s</span>
              <span>🧠 {mentalTxt}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <LiveVitalWaveform resp={simResp} crt={simCrt} mode="resp" compact />
              <InteractiveCrtPad crt={simCrt} resp={simResp} patientId={`drill-${patient.id}`} />
            </div>
          </div>

          {/* Unfiltered 3-Option LSI Kit */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.28rem' }}>
            <button
              type="button"
              disabled={airwayDone || passed}
              onClick={() => handleLsi('airway')}
              className="ah-btn"
              style={{ minHeight: '34px', fontSize: '0.68rem', backgroundColor: airwayDone ? 'rgba(22,163,74,0.22)' : 'rgba(255,255,255,0.1)', color: airwayDone ? '#86efac' : '#f8fafc', border: '1px solid var(--hud-border)' }}
            >
              {airwayDone ? '✓ 暢通呼吸道' : '暢通呼吸道'}
            </button>
            <button
              type="button"
              disabled={tqDone || passed}
              onClick={() => handleLsi('tourniquet')}
              className="ah-btn"
              style={{ minHeight: '34px', fontSize: '0.68rem', backgroundColor: tqDone ? 'rgba(22,163,74,0.22)' : 'rgba(255,255,255,0.1)', color: tqDone ? '#86efac' : '#f8fafc', border: '1px solid var(--hud-border)' }}
            >
              {tqDone ? '✓ 四肢止血帶' : '四肢止血帶'}
            </button>
            <button
              type="button"
              disabled={pressureDone || passed}
              onClick={() => handleLsi('pressure')}
              className="ah-btn"
              style={{ minHeight: '34px', fontSize: '0.68rem', backgroundColor: pressureDone ? 'rgba(22,163,74,0.22)' : 'rgba(255,255,255,0.1)', color: pressureDone ? '#86efac' : '#f8fafc', border: '1px solid var(--hud-border)' }}
            >
              {pressureDone ? '✓ 加壓／胸封' : '加壓／胸封'}
            </button>
          </div>

          {/* 4-Color START Tag Commit Row */}
          {requireTag && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.28rem' }}>
              {TAG_OPTS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  disabled={passed}
                  onClick={() => handleTag(t.key)}
                  className="ah-btn"
                  style={{
                    minHeight: '36px',
                    fontSize: '0.72rem',
                    backgroundColor: t.bg,
                    color: t.fg
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {feedback && (
            <div
              style={{
                fontSize: '0.73rem',
                fontWeight: 800,
                lineHeight: 1.4,
                padding: '0.32rem 0.5rem',
                borderRadius: '8px',
                backgroundColor: feedback.ok ? 'rgba(22,163,74,0.2)' : 'rgba(220,38,38,0.22)',
                color: feedback.ok ? '#86efac' : '#fca5a5'
              }}
            >
              {feedback.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import { Fingerprint } from 'lucide-react';
import { soundEngine } from '../../core/SoundEngine';

/**
 * LiveVitalWaveform — Compact Real-Time Medical Monitor Strip (Zero Answer Spoilers!)
 * Visualizes objective Respiratory & ECG waveforms driven strictly by patient.vitals.resp & crt.
 */
export function LiveVitalWaveform({ resp = 18, crt = 1.2, mode = 'resp', compact = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;
    const startTs = performance.now();

    const width = canvas.width;
    const height = canvas.height;
    const isApnea = resp === 0;
    const isPulseless = resp === 0 && crt === 0;

    // Derive heart rate realistically from perfusion (strictly physiological, no color spoilers)
    const bpm = isPulseless ? 0 : crt > 2.4 ? 128 : crt > 2.0 ? 112 : resp > 30 ? 116 : 82;
    const rrPerSec = Math.max(0, resp) / 60;
    const hrPerSec = bpm / 60;

    const draw = (now) => {
      rafId = requestAnimationFrame(draw);
      if (now - lastDraw < 33) return; // Smooth ~30fps mobile battery-friendly monitor
      lastDraw = now;

      const t = (now - startTs) / 1000;
      ctx.clearRect(0, 0, width, height);

      // Subtle medical oscilloscope grid
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      for (let gx = 16; gx < width; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      const midY = height * 0.56;
      const windowSec = 4.0;

      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const sampleT = t - ((width - x) / width) * windowSec;
        let y = midY;

        if (mode === 'resp') {
          if (isApnea) {
            y = midY + Math.sin(sampleT * 18) * 0.4; // Flatline micro-noise
          } else {
            const phase = sampleT * rrPerSec * Math.PI * 2;
            const amp = resp > 30 ? height * 0.25 : height * 0.34;
            // Realistic asymmetric inhale/exhale pleth wave
            const wave = Math.sin(phase) + 0.22 * Math.sin(phase * 2 - 0.5);
            y = midY - wave * amp;
          }
        } else {
          // ECG Lead II trace
          if (isPulseless) {
            y = midY + Math.sin(sampleT * 14) * 0.45;
          } else {
            const cyc = ((sampleT * hrPerSec) % 1 + 1) % 1;
            let v = 0;
            if (cyc > 0.12 && cyc < 0.22) {
              // P wave
              v = Math.sin(((cyc - 0.12) / 0.1) * Math.PI) * 0.16;
            } else if (cyc >= 0.26 && cyc < 0.29) {
              // Q dip
              v = -0.18;
            } else if (cyc >= 0.29 && cyc < 0.33) {
              // R sharp spike
              v = 1.0 - Math.abs((cyc - 0.31) / 0.02);
            } else if (cyc >= 0.33 && cyc < 0.37) {
              // S dip
              v = -0.28;
            } else if (cyc >= 0.46 && cyc < 0.62) {
              // T wave
              v = Math.sin(((cyc - 0.46) / 0.16) * Math.PI) * 0.26;
            }
            y = midY - v * (height * 0.42);
          }
        }

        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      // Neutral clinical monitor colors (cyan for Resp, green for ECG — NEVER leaks triage color!)
      ctx.strokeStyle = mode === 'resp' ? '#38bdf8' : '#34d399';
      ctx.lineWidth = compact ? 1.5 : 1.8;
      ctx.shadowColor = mode === 'resp' ? 'rgba(56,189,248,0.55)' : 'rgba(52,211,153,0.55)';
      ctx.shadowBlur = 4;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Sweeping bright phosphor lead dot at right edge
      ctx.beginPath();
      ctx.arc(width - 2, midY, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [resp, crt, mode, compact]);

  return (
    <canvas
      ref={canvasRef}
      width={compact ? 112 : 148}
      height={compact ? 24 : 30}
      onClick={() => soundEngine.playTap()}
      title={mode === 'resp' ? '即時呼吸波形監測（純客觀生理波形）' : '即時心電波形監測'}
      style={{
        width: compact ? '104px' : '136px',
        height: compact ? '22px' : '28px',
        borderRadius: '6px',
        border: '1px solid rgba(148, 163, 184, 0.25)',
        display: 'block',
        flexShrink: 0,
        cursor: 'pointer'
      }}
    />
  );
}

/**
 * InteractiveCrtPad — Hands-On Capillary Refill Time (CRT) Nailbed Press Test!
 * Press & hold to blanch fingertip white, release to visually observe real-time refill speed.
 * Strictly zero answer spoilers: player observes real refill timing directly.
 */
export function InteractiveCrtPad({ crt = 1.2, resp = 18, patientId, onMeasured = null, initialMeasuredSec = null }) {
  const [phase, setPhase] = useState(initialMeasuredSec !== null ? 'done' : 'idle'); // 'idle' | 'pressed' | 'refilling' | 'done'
  const [fillPct, setFillPct] = useState(100);
  const [measuredSec, setMeasuredSec] = useState(initialMeasuredSec);
  const rafRef = useRef(0);

  const isNoPerfusion = crt === 0 && resp === 0;
  const targetSec = isNoPerfusion ? 0 : Math.max(0.6, Number(crt) || 1.2);

  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    setPhase(initialMeasuredSec !== null ? 'done' : 'idle');
    setFillPct(isNoPerfusion ? 0 : 100);
    setMeasuredSec(initialMeasuredSec);
    return () => cancelAnimationFrame(rafRef.current);
  }, [patientId, crt, isNoPerfusion]);

  const handlePressStart = (e) => {
    e.stopPropagation();
    cancelAnimationFrame(rafRef.current);
    soundEngine.playTap();
    setPhase('pressed');
    setFillPct(0);
    setMeasuredSec(0);
  };

  const handlePressRelease = (e) => {
    e.stopPropagation();
    if (phase !== 'pressed') return;

    if (isNoPerfusion) {
      setPhase('done');
      setFillPct(0);
      setMeasuredSec(0);
      onMeasured?.(0);
      return;
    }

    setPhase('refilling');
    const releaseTs = performance.now();
    const durationMs = targetSec * 1000;

    const animateRefill = (now) => {
      const elapsedMs = now - releaseTs;
      const ratio = Math.min(1, elapsedMs / durationMs);
      setFillPct(Math.round(ratio * 100));
      const curSec = Number(Math.min(targetSec, elapsedMs / 1000).toFixed(1));
      setMeasuredSec(curSec);

      if (ratio < 1) {
        rafRef.current = requestAnimationFrame(animateRefill);
      } else {
        setPhase('done');
        onMeasured?.(targetSec);
      }
    };
    rafRef.current = requestAnimationFrame(animateRefill);
  };

  // Interpolate nailbed hue from blanched pale white -> healthy warm pink based on fillPct
  const pinkAlpha = isNoPerfusion ? 0.08 : (fillPct / 100) * 0.88;
  const nailBg = isNoPerfusion
    ? 'linear-gradient(135deg, #cbd5e1, #94a3b8)'
    : `linear-gradient(135deg, rgba(244, 114, 182, ${pinkAlpha}), rgba(251, 146, 160, ${pinkAlpha})), #f8fafc`;

  return (
    <button
      type="button"
      onPointerDown={handlePressStart}
      onPointerUp={handlePressRelease}
      onPointerLeave={handlePressRelease}
      onPointerCancel={handlePressRelease}
      className="ah-btn"
      title="按住指尖甲床使之變白，放開後目測微血管回血速度"
      style={{
        padding: '0.22rem 0.5rem',
        borderRadius: '8px',
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        border: `1px solid ${phase === 'pressed' ? '#38bdf8' : 'var(--hud-border)'}`,
        color: 'var(--hud-text)',
        fontSize: '0.67rem',
        gap: '0.35rem',
        flexShrink: 0,
        touchAction: 'none'
      }}
    >
      {/* Visual Nailbed Pad that physically blanches & refills */}
      <span
        style={{
          width: '22px',
          height: '16px',
          borderRadius: '8px 8px 4px 4px',
          background: nailBg,
          border: '1.5px solid rgba(255,255,255,0.55)',
          boxShadow: phase === 'pressed' ? 'inset 0 2px 5px rgba(0,0,0,0.35)' : '0 0 6px rgba(244,114,182,0.35)',
          transform: phase === 'pressed' ? 'scale(0.88)' : 'scale(1)',
          transition: phase === 'pressed' ? 'transform 0.08s ease' : 'none',
          display: 'inline-block'
        }}
      />
      <Fingerprint size={12} color="#7dd3fc" />
      <span className="ah-num" style={{ fontWeight: 800 }}>
        {phase === 'pressed'
          ? '壓白中・放開計時'
          : phase === 'refilling'
            ? `回血 ${measuredSec?.toFixed(1)}s`
            : phase === 'done'
              ? isNoPerfusion
                ? '無回血反應'
                : `實測 ${measuredSec?.toFixed(1)}s`
              : '按壓測回血'}
      </span>
    </button>
  );
}

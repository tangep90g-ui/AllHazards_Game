import React, { useEffect, useState } from 'react';
import { Volume2, Volume1, VolumeX } from 'lucide-react';
import { soundEngine } from '../../core/SoundEngine';

/**
 * Compact mobile-first translucent glass pill to toggle Steam-grade Adaptive BGM + Taiwan 119 SFX.
 * Cycles cleanly: 'full' (配樂+音效) -> 'sfx' (僅音效) -> 'mute' (靜音)
 */
export default function AudioControlPill({ compact = true }) {
  const [mode, setMode] = useState(soundEngine.getMode());

  useEffect(() => soundEngine.subscribe(setMode), []);

  const meta =
    mode === 'full'
      ? { icon: Volume2, label: compact ? '配樂' : '配樂＋音效', color: '#38bdf8' }
      : mode === 'sfx'
        ? { icon: Volume1, label: compact ? '音效' : '僅音效', color: '#fde047' }
        : { icon: VolumeX, label: '靜音', color: '#94a3b8' };

  const Icon = meta.icon;

  return (
    <button
      type="button"
      onClick={() => soundEngine.cycleMode()}
      title="切換音效模式：動態配樂＋音效 / 僅音效 / 靜音"
      className="ah-btn"
      style={{
        padding: compact ? '0.26rem 0.44rem' : '0.32rem 0.62rem',
        fontSize: '0.68rem',
        borderRadius: '999px',
        backgroundColor: 'rgba(255,255,255,0.08)',
        color: meta.color,
        border: `1px solid ${mode === 'full' ? 'rgba(56,189,248,0.45)' : 'var(--hud-border)'}`,
        whiteSpace: 'nowrap',
        flexShrink: 0
      }}
    >
      <Icon size={13} />
      <span>{meta.label}</span>
    </button>
  );
}

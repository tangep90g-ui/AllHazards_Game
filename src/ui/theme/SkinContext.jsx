import React, { createContext, useContext, useState, useEffect } from 'react';
import { COPY } from './skinCopy';

const STORAGE_KEY = 'allhazards_ui_skin';

const SkinContext = createContext({
  skin: 'pro',
  isPro: true,
  isPublic: false,
  setSkin: () => {},
  toggleSkin: () => {},
  copy: COPY.pro
});

export function SkinProvider({ children }) {
  const [skin, setSkinState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'public' ? 'public' : 'pro';
    } catch {
      return 'pro';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-skin', skin);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', skin === 'pro' ? '#070b14' : '#fff8f1');
    }
    try {
      localStorage.setItem(STORAGE_KEY, skin);
    } catch {
      // ignore storage errors in restricted webviews
    }
  }, [skin]);

  const setSkin = (next) => {
    if (next === 'pro' || next === 'public') setSkinState(next);
  };

  const toggleSkin = () => {
    setSkinState((prev) => (prev === 'pro' ? 'public' : 'pro'));
  };

  const value = {
    skin,
    isPro: skin === 'pro',
    isPublic: skin === 'public',
    setSkin,
    toggleSkin,
    copy: COPY[skin]
  };

  return <SkinContext.Provider value={value}>{children}</SkinContext.Provider>;
}

export function useSkin() {
  return useContext(SkinContext);
}

/**
 * Compact pill switcher shown in headers so players can toggle
 * between 專業版 and 民眾版 anytime (even mid-game) without losing progress.
 */
export function SkinSwitchPill({ size = 'sm' }) {
  const { isPro, setSkin, toggleSkin } = useSkin();

  if (size === 'segmented') {
    return (
      <div
        style={{
          display: 'inline-flex',
          padding: '4px',
          borderRadius: 'var(--radius-pill)',
          backgroundColor: 'var(--bg-surface)',
          border: '1.5px solid var(--border-main)',
          gap: '4px'
        }}
      >
        <button
          type="button"
          onClick={() => setSkin('pro')}
          className="ah-btn"
          style={{
            padding: '0.45rem 0.9rem',
            fontSize: '0.8rem',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: isPro ? 'var(--accent)' : 'transparent',
            color: isPro ? 'var(--accent-fg)' : 'var(--text-dim)'
          }}
        >
          🛡️ 專業混搭版
        </button>
        <button
          type="button"
          onClick={() => setSkin('public')}
          className="ah-btn"
          style={{
            padding: '0.45rem 0.9rem',
            fontSize: '0.8rem',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: !isPro ? 'var(--accent)' : 'transparent',
            color: !isPro ? 'var(--accent-fg)' : 'var(--text-dim)'
          }}
        >
          🧡 民眾版
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleSkin}
      title="一鍵切換專業混搭版與民眾白話版（遊戲進度與規則完全相同）"
      className="ah-btn"
      style={{
        padding: '0.32rem 0.65rem',
        fontSize: '0.74rem',
        borderRadius: 'var(--radius-pill)',
        backgroundColor: 'var(--accent-soft)',
        color: 'var(--accent)',
        border: '1.5px solid var(--border-main)',
        whiteSpace: 'nowrap'
      }}
    >
      <span>{isPro ? '🛡️ 專業版' : '🧡 民眾版'}</span>
      <span style={{ opacity: 0.8 }}>⇄</span>
    </button>
  );
}

import React, { createContext, useContext, useState, useEffect } from 'react';
import { COPY } from './skinCopy';

const STORAGE_KEY = 'allhazards_art_style';

export const ART_STYLES = {
  realistic: {
    id: 'realistic',
    name: '台灣微縮實景',
    shortName: '微縮實景',
    badge: '方案一・寫實沙盤',
    tagline: '真實皺摺帆布、道地新竹街景騎樓與暖陽長影',
    previewImg: '/style_realistic.jpg',
    icon: '🏙️'
  },
  clay: {
    id: 'clay',
    name: '微縮公仔黏土',
    shortName: '微縮公仔',
    badge: '方案三・風格化玩具',
    tagline: '圓潤 3.5 頭身救護公仔、高辨識度動作與溫暖黏土質感',
    previewImg: '/style_clay.jpg',
    icon: '🧸'
  }
};

function normalizeStyle(raw) {
  if (raw === 'clay' || raw === 'public') return 'clay';
  return 'realistic';
}

const SkinContext = createContext({
  style: 'realistic',
  skin: 'realistic',
  isRealistic: true,
  isClay: false,
  isPro: true,
  isPublic: false,
  setStyle: () => {},
  toggleStyle: () => {},
  setSkin: () => {},
  toggleSkin: () => {},
  copy: COPY.realistic
});

export function SkinProvider({ children }) {
  const [style, setStyleState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('allhazards_ui_skin');
      return normalizeStyle(saved);
    } catch {
      return 'realistic';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-skin', style);
    document.documentElement.setAttribute('data-style', style);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', style === 'realistic' ? '#0f172a' : '#292524');
    }
    try {
      localStorage.setItem(STORAGE_KEY, style);
    } catch {
      // ignore storage errors in restricted webviews
    }
  }, [style]);

  const setStyle = (next) => {
    const normalized = normalizeStyle(next);
    setStyleState(normalized);
  };

  const toggleStyle = () => {
    setStyleState((prev) => (prev === 'realistic' ? 'clay' : 'realistic'));
  };

  const isRealistic = style === 'realistic';
  const isClay = style === 'clay';

  const value = {
    style,
    skin: style,
    isRealistic,
    isClay,
    // Keep unified readable terminology across both art styles
    isPro: true,
    isPublic: false,
    setStyle,
    toggleStyle,
    setSkin: setStyle,
    toggleSkin: toggleStyle,
    copy: COPY[style] || COPY.realistic
  };

  return <SkinContext.Provider value={value}>{children}</SkinContext.Provider>;
}

export function useSkin() {
  return useContext(SkinContext);
}

/**
 * Compact translucent pill switcher shown in HUD / modals so players can switch
 * between 台灣微縮實景 (方案一) and 微縮公仔黏土 (方案三) anytime without losing progress.
 */
export function SkinSwitchPill({ size = 'sm' }) {
  const { isRealistic, setStyle, toggleStyle } = useSkin();

  if (size === 'segmented') {
    return (
      <div
        style={{
          display: 'inline-flex',
          padding: '3px',
          borderRadius: 'var(--radius-pill)',
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-main)',
          gap: '3px'
        }}
      >
        <button
          type="button"
          onClick={() => setStyle('realistic')}
          className="ah-btn"
          style={{
            padding: '0.38rem 0.78rem',
            fontSize: '0.76rem',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: isRealistic ? 'var(--accent)' : 'transparent',
            color: isRealistic ? 'var(--accent-fg)' : 'var(--text-dim)'
          }}
        >
          🏙️ 台灣微縮實景
        </button>
        <button
          type="button"
          onClick={() => setStyle('clay')}
          className="ah-btn"
          style={{
            padding: '0.38rem 0.78rem',
            fontSize: '0.76rem',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: !isRealistic ? 'var(--accent)' : 'transparent',
            color: !isRealistic ? 'var(--accent-fg)' : 'var(--text-dim)'
          }}
        >
          🧸 微縮公仔黏土
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleStyle}
      title="切換 3D 畫面風格：台灣微縮實景 ⇄ 微縮公仔黏土"
      className="ah-btn ah-glass-pill"
      style={{
        padding: '0.28rem 0.56rem',
        fontSize: '0.7rem',
        borderRadius: 'var(--radius-pill)',
        backgroundColor: 'var(--hud-pill-bg)',
        color: 'var(--hud-text)',
        border: '1px solid var(--hud-border)',
        whiteSpace: 'nowrap'
      }}
    >
      <span>{isRealistic ? '🏙️ 實景' : '🧸 公仔'}</span>
      <span style={{ opacity: 0.7 }}>⇄</span>
    </button>
  );
}

import React, { createContext, useContext, useEffect } from 'react';
import { COPY } from './skinCopy';

export const ART_STYLES = {
  realistic: {
    id: 'realistic',
    name: '台灣微縮實景',
    shortName: '微縮實景',
    badge: '寫實 3D 沙盤',
    tagline: '真實大新竹空拍路網、Blender 3D 寫實地景與現場光影',
    previewImg: '/style_realistic.jpg',
    icon: '🏙️'
  }
};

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

/**
 * Unified Realistic Tactical Theme Provider (Clay mode removed for 100% realistic focus & speed!)
 */
export function SkinProvider({ children }) {
  useEffect(() => {
    document.documentElement.setAttribute('data-skin', 'realistic');
    document.documentElement.setAttribute('data-style', 'realistic');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', '#0b1220');
  }, []);

  const value = {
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
  };

  return <SkinContext.Provider value={value}>{children}</SkinContext.Provider>;
}

export function useSkin() {
  return useContext(SkinContext);
}

/**
 * Kept as a zero-overhead no-op export for backwards compatibility across imports.
 */
export function SkinSwitchPill() {
  return null;
}

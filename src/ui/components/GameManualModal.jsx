import React from 'react';
import { BookOpen, ShieldAlert, HeartPulse, Ambulance, X, Palette } from 'lucide-react';
import { SkinSwitchPill } from '../theme/SkinContext';

export default function GameManualModal({ onClose }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--bg-overlay)',
        backdropFilter: 'blur(8px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0.85rem'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ah-card"
        style={{
          maxWidth: '540px',
          width: '100%',
          maxHeight: '86dvh',
          overflowY: 'auto',
          padding: '1.1rem',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BookOpen size={20} color="var(--accent)" />
            <h2 style={{ fontSize: '1.05rem', fontWeight: 900 }}>大新竹 3D 災害應變操作說明</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ah-btn"
            style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--text-main)', padding: '0.32rem' }}
          >
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.45rem',
            padding: '0.55rem 0.72rem',
            borderRadius: 'var(--radius-btn)',
            backgroundColor: 'rgba(0,0,0,0.22)',
            border: '1px solid var(--border-subtle)'
          }}
        >
          <span style={{ fontSize: '0.76rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.38rem' }}>
            <Palette size={15} color="var(--accent)" />
            隨時切換 3D 畫面風格（不中斷進度）：
          </span>
          <SkinSwitchPill size="segmented" />
        </div>

        <section
          style={{
            padding: '0.75rem',
            borderRadius: 'var(--radius-btn)',
            backgroundColor: 'rgba(0,0,0,0.2)',
            borderLeft: '4px solid var(--color-red)'
          }}
        >
          <h3 style={{ fontSize: '0.88rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
            <ShieldAlert size={16} color="var(--color-red)" />
            1. 3D 現場操作與 START 檢傷
          </h3>
          <ul style={{ fontSize: '0.78rem', lineHeight: 1.55, paddingLeft: '1.1rem', color: 'var(--text-secondary)' }}>
            <li>單指拖曳旋轉視角、雙指縮放，直接點擊 3D 傷患或下方四色快捷列選取。</li>
            <li>點擊底部右側「收合」按鈕可隱藏操作卡，檢視 100% 全景 3D 現場。</li>
            <li>先按「擴音疏散」集中可行走輕傷；無呼吸先點「暢通呼吸道」，恢復呼吸判紅區，仍無呼吸判黑區。</li>
            <li>呼吸 &gt; 30 次/分、CRT &gt; 2.0 秒或意識不清皆判紅區；大出血請同步綁止血帶。</li>
          </ul>
        </section>

        <section
          style={{
            padding: '0.75rem',
            borderRadius: 'var(--radius-btn)',
            backgroundColor: 'rgba(0,0,0,0.2)',
            borderLeft: '4px solid var(--color-yellow)'
          }}
        >
          <h3 style={{ fontSize: '0.88rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
            <HeartPulse size={16} color="var(--color-yellow)" />
            2. 車走人也走與急救穩定
          </h3>
          <ul style={{ fontSize: '0.78rem', lineHeight: 1.55, paddingLeft: '1.1rem', color: 'var(--text-secondary)' }}>
            <li>每台待命救護車提供 2 名現場照護救護員；派車離場時人力同步減少，人手吃緊會加速傷患惡化。</li>
            <li>黃區潛在內出血傷患若惡化，請即時改掛紅區並優先穩定後送。</li>
          </ul>
        </section>

        <section
          style={{
            padding: '0.75rem',
            borderRadius: 'var(--radius-btn)',
            backgroundColor: 'rgba(0,0,0,0.2)',
            borderLeft: '4px solid var(--color-green)'
          }}
        >
          <h3 style={{ fontSize: '0.88rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.35rem' }}>
            <Ambulance size={16} color="var(--color-green)" />
            3. 責任醫院分流與跨轄支援
          </h3>
          <ul style={{ fontSize: '0.78rem', lineHeight: 1.55, paddingLeft: '1.1rem', color: 'var(--text-secondary)' }}>
            <li>橫向點選大新竹責任醫院後即可一鍵派車；善用「黃＋綠共乘」或「綠傷 3 人共乘」節省車力。</li>
            <li>車力吃緊時可點擊「叫支援」申請竹縣／苗栗救護車，或點「擴床」通知醫院啟動 333 動員。</li>
          </ul>
        </section>

        <button
          type="button"
          onClick={onClose}
          className="ah-btn"
          style={{
            width: '100%',
            minHeight: '44px',
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
            fontSize: '0.9rem'
          }}
        >
          返回 3D 現場指揮
        </button>
      </div>
    </div>
  );
}

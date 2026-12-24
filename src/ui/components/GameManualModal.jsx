import React from 'react';
import { BookOpen, ShieldAlert, HeartPulse, Ambulance, X, ArrowLeftRight } from 'lucide-react';
import { useSkin, SkinSwitchPill } from '../theme/SkinContext';

export default function GameManualModal({ onClose }) {
  const { isPro } = useSkin();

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
        padding: '1rem'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ah-card"
        style={{
          maxWidth: '640px',
          width: '100%',
          maxHeight: '86dvh',
          overflowY: 'auto',
          padding: '1.25rem',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <BookOpen size={22} color="var(--accent)" />
            <h2 style={{ fontSize: '1.15rem', fontWeight: 900 }}>
              {isPro ? 'START / 10s TST 戰術操作手冊' : '災害檢傷救援玩法說明'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ah-btn"
            style={{ background: 'var(--bg-surface)', color: 'var(--text-main)', padding: '0.35rem' }}
          >
            <X size={20} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            padding: '0.65rem 0.8rem',
            borderRadius: 'var(--radius-btn)',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)'
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <ArrowLeftRight size={15} color="var(--accent)" />
            可隨時切換「專業版 ⇄ 民眾版」，規則與計分 100% 相同：
          </span>
          <SkinSwitchPill />
        </div>

        <section
          style={{
            padding: '0.85rem',
            borderRadius: 'var(--radius-btn)',
            backgroundColor: 'var(--bg-surface)',
            borderLeft: '4px solid var(--color-red)'
          }}
        >
          <h3 style={{ fontSize: '0.95rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem' }}>
            <ShieldAlert size={18} color="var(--color-red)" />
            {isPro ? '1. START 檢傷與救命處置 (LSI)' : '1. 四步驟檢查傷患與緊急止血'}
          </h3>
          <ul style={{ fontSize: '0.82rem', lineHeight: 1.6, paddingLeft: '1.1rem', color: 'var(--text-secondary)' }}>
            <li>
              {isPro
                ? '先按「擴音器」將可行走輕傷患集中標記為綠傷 (MINOR)。'
                : '開局先按「大聲廣播」，能自己走過來的輕傷民眾就會自動貼上綠牌！'}
            </li>
            <li>
              {isPro
                ? '無呼吸者務必先點「暢通呼吸道」：若恢復呼吸即為紅傷，仍無呼吸才判黑傷。'
                : '看到「沒有呼吸」先別放棄！點「抬下巴打開呼吸道」，恢復呼吸就要貼紅牌馬上救。'}
            </li>
            <li>
              {isPro
                ? '呼吸 > 30 次/分、微血管充填 CRT > 2.0 秒、或無法遵從簡單指令 → 皆判紅傷；大出血請同步施作「止血帶」。'
                : '呼吸超過 30 次、按指甲回血超過 2 秒、或叫他沒反應 → 都要貼「紅牌・馬上救」；大流血記得先按「綁止血帶」！'}
            </li>
            <li>
              {isPro
                ? '手機支援「上滑紅、左滑黃、右滑綠、下滑黑」手勢快判，亦可直接點擊下方四色大按鈕。'
                : '在檢傷卡片上可以往四個方向滑動貼牌，或直接點下面四顆大按鈕！'}
            </li>
          </ul>
        </section>

        <section
          style={{
            padding: '0.85rem',
            borderRadius: 'var(--radius-btn)',
            backgroundColor: 'var(--bg-surface)',
            borderLeft: '4px solid var(--color-yellow)'
          }}
        >
          <h3 style={{ fontSize: '0.95rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem' }}>
            <HeartPulse size={18} color="var(--color-yellow)" />
            {isPro ? '2. 動態惡化與急救處置' : '2. 照顧重傷與重新貼牌'}
          </h3>
          <ul style={{ fontSize: '0.82rem', lineHeight: 1.6, paddingLeft: '1.1rem', color: 'var(--text-secondary)' }}>
            <li>
              {isPro
                ? '潛在內出血之黃傷若未及時處置，可能惡化為休克紅傷（出現惡化警示時請重行檢傷改掛紅牌）。'
                : '有些骨折或壓傷的黃牌傷患放太久會內出血惡化！看到警示記得重新幫他換成紅牌，並派救護員照顧。'}
            </li>
          </ul>
        </section>

        <section
          style={{
            padding: '0.85rem',
            borderRadius: 'var(--radius-btn)',
            backgroundColor: 'var(--bg-surface)',
            borderLeft: '4px solid var(--color-green)'
          }}
        >
          <h3 style={{ fontSize: '0.95rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem' }}>
            <Ambulance size={18} color="var(--color-green)" />
            {isPro ? '3. 責任醫院容量與分流後送' : '3. 選擇還有空床的醫院送醫'}
          </h3>
          <ul style={{ fontSize: '0.82rem', lineHeight: 1.6, paddingLeft: '1.1rem', color: 'var(--text-secondary)' }}>
            <li>
              {isPro
                ? '優先後送紅傷與黃傷，並留意各醫院收治容量；執行「通報急救責任醫院」可擴充重傷床位。'
                : '紅牌跟黃牌要先上救護車！注意每家醫院的重傷病床數量，分散送醫才不會塞爆扣分。'}
            </li>
          </ul>
        </section>

        <button
          type="button"
          onClick={onClose}
          className="ah-btn"
          style={{
            width: '100%',
            minHeight: '48px',
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
            fontSize: '0.95rem'
          }}
        >
          {isPro ? '了解，返回現場指揮' : '看懂了！繼續救人'}
        </button>
      </div>
    </div>
  );
}

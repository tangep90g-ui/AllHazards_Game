import React from 'react';
import { BookOpen, ShieldAlert, HeartPulse, Ambulance, CheckSquare, X, ScanEye } from 'lucide-react';

export default function GameManualModal({ onClose }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, 
      backgroundColor: 'rgba(0,0,0,0.85)', 
      backdropFilter: 'blur(10px)',
      zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '2rem'
    }}>
      <div className="glass-panel" style={{
        maxWidth: '800px', width: '100%', maxHeight: '90vh', overflowY: 'auto',
        backgroundColor: 'rgba(15, 15, 20, 0.95)',
        border: '1px solid var(--border-neon)', borderRadius: '12px',
        padding: '2rem', boxSizing: 'border-box', position: 'relative',
        boxShadow: '0 0 50px rgba(0,255,204,0.1)'
      }}>
        <button onClick={onClose} style={{
          position: 'absolute', top: '1rem', right: '1rem',
          background: 'none', border: 'none', color: '#fff', cursor: 'pointer',
          padding: '0.5rem'
        }}>
          <X size={24} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem', borderBottom: '1px solid #333', paddingBottom: '1rem' }}>
          <BookOpen size={32} color="var(--color-primary)" />
          <div>
            <h1 style={{ margin: 0, color: '#fff', fontSize: '1.5rem', letterSpacing: '2px' }}>系統操作手冊 (USER MANUAL)</h1>
            <p style={{ margin: 0, color: 'var(--color-primary)', fontSize: '0.9rem' }}>大量傷病患應變兵棋推演系統</p>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '1.5rem' }}>
          {/* 1. Triage */}
          <section style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '8px', borderLeft: '4px solid var(--color-red)' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.8rem 0', color: '#fff', fontSize: '1.1rem' }}>
              <ShieldAlert size={20} color="var(--color-red)" />
              第一階段：現場檢傷 (Triage)
            </h2>
            
            <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid rgba(0,255,150,0.2)' }}>
              {/* 人形圖展示 */}
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '0.75rem', color: '#00ffcc', marginBottom: '0.5rem', fontWeight: 'bold' }}>【人形圖掃描操作】</div>
                <svg viewBox="0 0 90 200" width="80" height="170" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: '8px', padding: '10px', boxShadow: 'inset 0 0 10px rgba(0,0,0,0.8)' }}>
                  <ellipse cx="45" cy="17" rx="14" ry="15" fill="rgba(0,255,150,0.35)" stroke="#00ff96" strokeWidth={1.5} />
                  <rect x="40" y="30" width="10" height="9" fill="rgba(255,255,255,0.04)" stroke="#333" strokeWidth={1} />
                  <rect x="24" y="39" width="42" height="60" rx="6" fill="rgba(0,255,150,0.35)" stroke="#00ff96" strokeWidth={1.5} />
                  <rect x="10" y="39" width="13" height="42" rx="5" fill="rgba(255,255,255,0.04)" stroke="#444" strokeWidth={1} />
                  <rect x="67" y="39" width="13" height="42" rx="5" fill="rgba(255,255,255,0.04)" stroke="#444" strokeWidth={1} />
                  <ellipse cx="16" cy="91" rx="8" ry="10" fill="rgba(0,255,150,0.35)" stroke="#00ff96" strokeWidth={1.5} />
                  <ellipse cx="74" cy="91" rx="8" ry="10" fill="rgba(0,255,150,0.35)" stroke="#00ff96" strokeWidth={1.5} />
                  <rect x="24" y="99" width="42" height="18" rx="4" fill="rgba(255,255,255,0.04)" stroke="#444" strokeWidth={1} />
                  <rect x="24" y="117" width="18" height="60" rx="6" fill="rgba(255,255,255,0.04)" stroke="#444" strokeWidth={1} />
                  <rect x="48" y="117" width="18" height="60" rx="6" fill="rgba(255,255,255,0.04)" stroke="#444" strokeWidth={1} />
                  <text x="45" y="14" textAnchor="middle" fontSize="6" fill="#00ff96">意識</text>
                  <text x="45" y="68" textAnchor="middle" fontSize="6" fill="#00ff96">呼吸</text>
                  <text x="16" y="103" textAnchor="middle" fontSize="5.5" fill="#00ff96">末梢</text>
                  <text x="74" y="103" textAnchor="middle" fontSize="5.5" fill="#00ff96">充填</text>
                </svg>
              </div>
              <ul style={{ color: 'rgba(255,255,255,0.9)', fontSize: '0.9rem', margin: 0, paddingLeft: '1.2rem', lineHeight: '1.6', flex: 1 }}>
                <li style={{ marginBottom: '0.4rem' }}>當您在地圖上點擊未評估的病患時，右側會出現「人形圖」。</li>
                <li style={{ marginBottom: '0.4rem' }}>這不是點擊按鈕！您必須<strong>將滑鼠游標「移動並停留在亮綠色部位」來回滑動</strong>，進行生命徵象掃描。</li>
                <li><strong>頭部 (意識)：</strong> 滑動以取得意識狀態 (清醒/混亂/無反應)。</li>
                <li><strong>胸部 (呼吸)：</strong> 滑動以偵測呼吸頻率。</li>
                <li><strong>雙手 (末梢)：</strong> 滑動以測量微血管充填時間 (CRT)。</li>
                <li style={{ marginTop: '0.4rem', color: 'var(--color-yellow)' }}>注意：必須成功掃描取得各項數值後，才能解鎖下方的顏色標籤按鈕進行判定！</li>
              </ul>
            </div>

            <ul style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', margin: 0, paddingLeft: '1.2rem', lineHeight: '1.5' }}>
              <li>掃描完成後，請根據病患徵象，給予正確的 <strong>START 檢傷標籤 (紅/黃/綠/黑)</strong>。</li>
              <li><strong>重大提醒：</strong> 若病患長時間未檢傷，或被給予錯誤的標籤，其生命值 (HP) 將會加速流失並導致死亡 (-200分)。</li>
              <li>使用<strong>擴音器</strong> (左側戰術面板) 可引導輕傷病患集中。</li>
            </ul>
          </section>

          {/* 2. Treatment */}
          <section style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '8px', borderLeft: '4px solid var(--color-yellow)' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.8rem 0', color: '#fff', fontSize: '1.1rem' }}>
              <HeartPulse size={20} color="var(--color-yellow)" />
              第二階段：急救處置 (Treatment)
            </h2>
            <ul style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', margin: 0, paddingLeft: '1.2rem', lineHeight: '1.5' }}>
              <li>在右側面板切換至 <strong>急救處置</strong> 頁籤。</li>
              <li>對於血量 (HP) 不斷下降的重傷(紅/黃)病患，派遣閒置的 EMT 人員為其急救。</li>
              <li><strong>ALS (高級救命術)</strong> 車輛或人員的急救速度優於 BLS。</li>
              <li>將病患生命值補滿至 100 即可達成「生命徵象穩定」，該人員即可前往處置下一位病患。</li>
            </ul>
          </section>

          {/* 3. Transport */}
          <section style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '8px', borderLeft: '4px solid var(--color-green)' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.8rem 0', color: '#fff', fontSize: '1.1rem' }}>
              <Ambulance size={20} color="var(--color-green)" />
              第三階段：後送調度 (Transport)
            </h2>
            <ul style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', margin: 0, paddingLeft: '1.2rem', lineHeight: '1.5' }}>
              <li>在右側面板切換至 <strong>後送調度</strong> 頁籤。</li>
              <li>選取抵達的救護車輛，並將已檢傷且穩定的病患指派上車。</li>
              <li>優先後送<strong>紅色 (第一優先)</strong>與<strong>黃色 (第二優先)</strong>病患。</li>
              <li>確認病患名單後，點擊「發車後送」以完成救護流程，獲得後送加分 (+150~+500)。</li>
            </ul>
          </section>

          {/* 4. Tactical */}
          <section style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '8px', borderLeft: '4px solid #00ffcc' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.8rem 0', color: '#fff', fontSize: '1.1rem' }}>
              <CheckSquare size={20} color="#00ffcc" />
              指揮官戰術動作 (Tactical Checklists)
            </h2>
            <ul style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', margin: 0, paddingLeft: '1.2rem', lineHeight: '1.5' }}>
              <li>利用左側面板的 <strong>預期戰術動作</strong> (包含：建立指揮站、劃定處置區/集結區等)。</li>
              <li>於適當的【時機】(倒數計時秒數區間) 點擊執行，以獲取最高指揮加分。</li>
              <li>部分地圖配置動作，要求點選地圖選擇合適的【安全距離】(冷/暖/熱區)，配置得當將可大幅提高指揮總分。</li>
            </ul>
          </section>
        </div>

        <div style={{ marginTop: '2rem', textAlign: 'center' }}>
          <button 
            className="button-pulse"
            onClick={onClose}
            style={{ 
              padding: '0.8rem 3rem', backgroundColor: 'var(--color-primary)', color: '#000', 
              border: 'none', borderRadius: '4px', fontSize: '1.1rem', fontWeight: 'bold', 
              cursor: 'pointer', transition: 'all 0.2s', letterSpacing: '2px'
            }}
          >
            我已了解，開始推演
          </button>
        </div>
      </div>
    </div>
  );
}

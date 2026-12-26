import React, { useState } from 'react';
import { Radio, X, CheckCircle2 } from 'lucide-react';
import { getCommanderSiteConfig, getWindCompassLabel } from '../../assets/data/commander_sites';

const HAZARD_OPTIONS = [
  { id: 'collapse', label: '建築氣爆倒塌' },
  { id: 'train', label: '軌道列車出軌' },
  { id: 'hazmat', label: '化災毒氣外洩' },
  { id: 'stampede', label: '大型群眾踩踏' },
  { id: 'pileup', label: '國道連環火燒車' }
];

const SCALE_OPTIONS = [
  { id: 'small_lt5', label: '5人以下（一般）' },
  { id: 'mci_10_20', label: '10–20人（啟動 MCI）' },
  { id: 'mci_30_plus', label: '30人以上（特大）' }
];

export default function MethaneReportModal({ gameStateData, onSubmit, onClose }) {
  const scenarioId = gameStateData?.currentScenario?.id || 'scenario_collapse';
  const difficulty = gameStateData?.difficulty || 'combat';
  const isTrain = difficulty === 'train';
  const site = getCommanderSiteConfig(scenarioId);
  const cmd = gameStateData?.commander || {};
  const existing = cmd.methaneReport || {};
  const windDeg = cmd.currentWindDeg ?? site.presets[0].windFromDeg;

  const [hazardType, setHazardType] = useState(existing.hazardType || 'collapse');
  const [casualtyScale, setCasualtyScale] = useState(existing.casualtyScale || 'mci_10_20');
  const [hospital333, setHospital333] = useState(existing.hospital333 ?? true);
  const [mutualAidPreAlert, setMutualAidPreAlert] = useState(existing.mutualAidPreAlert ?? true);
  const [reportHazmatDecon, setReportHazmatDecon] = useState(existing.reportHazmatDecon ?? false);

  const handleSend = () => {
    onSubmit({
      hazardType,
      casualtyScale,
      hospital333,
      mutualAidPreAlert,
      reportHazmatDecon
    });
    onClose();
  };

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: 'rgba(2, 6, 23, 0.72)',
        backdropFilter: 'blur(6px)',
        zIndex: 90,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0.85rem'
      }}
      onClick={onClose}
    >
      <div
        className="ah-card anim-slide-up"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '460px',
          maxHeight: '90dvh',
          overflowY: 'auto',
          padding: '0.9rem',
          border: '1.5px solid var(--accent)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.62rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', fontWeight: 900, fontSize: '0.92rem', color: 'var(--accent)' }}>
            <Radio size={16} />
            <span>119 勤務中心・METHANE 初報單</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ah-btn"
            style={{ padding: '4px', backgroundColor: 'rgba(255,255,255,0.08)', color: 'var(--text-main)' }}
          >
            <X size={15} />
          </button>
        </div>

        {/* M & E: Major Incident & Exact Location */}
        <div
          style={{
            padding: '0.5rem 0.65rem',
            borderRadius: '10px',
            backgroundColor: 'var(--bg-surface)',
            fontSize: '0.74rem',
            lineHeight: 1.45
          }}
        >
          <div>
            <strong>M/E 確切位置：</strong>
            <span style={{ color: 'var(--accent)', fontWeight: 800 }}>{site.siteName}</span>
          </div>
          <div style={{ color: 'var(--text-dim)', marginTop: '2px' }}>
            <strong>A/H 現場風向：</strong>
            {getWindCompassLabel(windDeg)} {cmd.windSpeedMs || 8} m/s
            {isTrain ? '（請依現場實際目視選擇危害類型與動員需求）' : ''}
          </div>
        </div>

        {/* T: Type of Incident */}
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dim)', marginBottom: '0.28rem' }}>
            T — 事故與主要危害類型 {isTrain ? '(Type & Hazards)' : ''}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.28rem' }}>
            {HAZARD_OPTIONS.map((opt) => {
              const active = hazardType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setHazardType(opt.id)}
                  className="ah-btn"
                  style={{
                    padding: '0.3rem 0.56rem',
                    fontSize: '0.72rem',
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                    color: active ? 'var(--accent-fg)' : 'var(--text-main)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* N: Number of Casualties */}
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dim)', marginBottom: '0.28rem' }}>
            N — 預估傷患量級 {isTrain ? '(Numbers — 判定是否宣告 MCI)' : ''}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.28rem' }}>
            {SCALE_OPTIONS.map((opt) => {
              const active = casualtyScale === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCasualtyScale(opt.id)}
                  className="ah-btn"
                  style={{
                    padding: '0.32rem 0.3rem',
                    fontSize: '0.68rem',
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                    color: active ? 'var(--accent-fg)' : 'var(--text-main)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* E: Emergency Services Required */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-dim)' }}>
            E — 緊急資源與醫療動員 {isTrain ? '(Emergency Services)' : ''}
          </div>
          {[
            {
              checked: hospital333,
              toggle: () => setHospital333((v) => !v),
              label: '🏥 通報責任醫院啟動 333 大量傷病患擴床'
            },
            {
              checked: mutualAidPreAlert,
              toggle: () => setMutualAidPreAlert((v) => !v),
              label: '🚑 預警跨轄區（竹縣／苗栗）救護車待命支援'
            },
            {
              checked: reportHazmatDecon,
              toggle: () => setReportHazmatDecon((v) => !v),
              label: '☣️ 請求化災專業技術小組與除污裝備支援'
            }
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.toggle}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.42rem 0.6rem',
                borderRadius: '10px',
                border: `1px solid ${item.checked ? 'var(--accent)' : 'var(--border-subtle)'}`,
                backgroundColor: item.checked ? 'var(--accent-soft)' : 'var(--bg-surface)',
                color: 'var(--text-main)',
                fontSize: '0.74rem',
                fontWeight: 800,
                cursor: 'pointer',
                textAlign: 'left'
              }}
            >
              <CheckCircle2 size={15} color={item.checked ? 'var(--accent)' : 'var(--text-dim)'} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSend}
          className="ah-btn"
          style={{
            width: '100%',
            minHeight: '44px',
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
            fontSize: '0.84rem',
            fontWeight: 900
          }}
        >
          <Radio size={15} />
          <span>{existing.submitted ? '更新發送 METHANE 初報' : '發送 119 METHANE 初報'}</span>
        </button>
      </div>
    </div>
  );
}

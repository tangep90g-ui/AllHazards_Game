import React from 'react';

/**
 * VisualBodyTraumaDiagram — Clinical Eye-Inspection Human Body Silhouette
 * Replaces reading exam-style "injury card text" with realistic visual scene inspection:
 * - Posture: upright walking vs collapsed/supine
 * - Skin perfusion: pale/cool tint & sweat drops in shock
 * - Chest rise: animated at real respiratory rate (0 = completely still, >30 = rapid heaving)
 * - Direct anatomical trauma markers:
 *   • Right femoral arterial jet hemorrhage -> CAT Tourniquet overlay once applied
 *   • Chest/abdomen penetrating hemorrhage -> Sterile pressure/chest seal overlay once applied
 *   • Airway obstruction / apnea -> Cyanotic lip/neck tint -> Airway flow cue once opened
 *   • Head trauma, bilateral lower-leg burns, tibial fracture, pelvic crush, lumbar spine, minor injuries
 * Strictly ZERO triage color spoilers!
 */
export default function VisualBodyTraumaDiagram({ patient, compact = false }) {
  if (!patient) return null;
  const v = patient.vitals || {};
  const tid = patient.templateId || '';

  const canWalk = v.mentalRaw === 'obedient_walking';
  const isUnconscious = v.mentalRaw === 'unconscious';
  const isConfused = v.mentalRaw === 'confused_immobile';
  const isApnea = v.resp === 0;
  const isFastResp = v.resp > 30;
  const isShock = v.crt === 0 || v.crt > 2.0 || v.initialCrt > 2.0;

  const hasLimbBleed = Boolean(v.hasLimbBleed);
  const limbControlled = Boolean(v.tourniquetApplied);
  const hasTorsoBleed = Boolean(v.hasTorsoBleed);
  const torsoControlled = Boolean(v.pressureDressingApplied);

  const isHeadTrauma = tid === 'R_TBI_CONFUSED';
  const isInhalation = tid === 'R_INHALATION_TACHYPNEA';
  const isBurnLegs = tid === 'Y_BURN_MOD';
  const isTibiaFx = tid === 'Y_TIBIA';
  const isPelvis = tid === 'Y_PELVIS_DETERIORATE';
  const isSpine = tid === 'Y_SPINE';
  const isForearmAbr = tid === 'G_ABR';
  const isFaceGlass = tid === 'G_GLASS';
  const isSmokeCough = tid === 'G_SMOKE';
  const isAnkleSprain = tid === 'G_SPRAIN';
  const isMultiBlunt = tid === 'B_APNEA';

  // Skin / body silhouette tone reflects objective perfusion visually
  const bodyFill = isApnea && v.crt === 0
    ? '#64748b'
    : isShock
      ? '#94a3b8'
      : '#cbd5e1';
  const bodyStroke = isShock ? '#e2e8f0' : '#f8fafc';

  // Breathing animation duration synced to patient's actual respiratory rate
  const breathDurSec = isApnea ? 0 : Math.max(1.1, Math.min(4.2, 60 / Math.max(10, v.resp)));

  // Concise visual observation badges (strictly what an EMT sees, zero triage spoilers)
  const visualTags = [];
  if (hasLimbBleed) visualTags.push(limbControlled ? '✓股動脈已綁止血帶' : '🩸右大腿動脈噴血');
  if (hasTorsoBleed) visualTags.push(torsoControlled ? '✓胸腹已加壓胸封' : '🩸胸腹穿刺大出血');
  if (isApnea) visualTags.push(v.airwayOpened ? '已開呼吸道・無起伏' : '⚠️無胸廓起伏');
  else if (v.airwayOpened) visualTags.push('✓暢通後恢復呼吸');
  if (isFastResp || isInhalation) visualTags.push('🫁胸廓急促起伏');
  if (isHeadTrauma) visualTags.push('🤕頭部鈍創血腫');
  if (isBurnLegs) visualTags.push('🔥雙下肢燒燙水泡');
  if (isTibiaFx) visualTags.push('🦴左小腿骨折變形');
  if (isPelvis) visualTags.push(patient.hasDeteriorated ? '⚠️骨盆壓傷・盜汗蒼白' : '🦴骨盆壓傷腫脹');
  if (isSpine) visualTags.push('🦴腰背撞擊壓痛');
  if (isMultiBlunt) visualTags.push('💥全身多重鈍創');
  if (isForearmAbr) visualTags.push('🩹前臂淺擦傷');
  if (isFaceGlass) visualTags.push('🩹臉頰淺割傷');
  if (isSmokeCough) visualTags.push('💨輕微嗆咳');
  if (isAnkleSprain) visualTags.push('🩹右踝輕微腫脹');

  const w = compact ? 78 : 102;
  const h = compact ? 124 : 158;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '0.28rem',
        padding: compact ? '0.32rem' : '0.42rem 0.38rem',
        borderRadius: '10px',
        backgroundColor: 'rgba(15, 23, 42, 0.82)',
        border: `1px solid ${
          (hasLimbBleed && !limbControlled) || (hasTorsoBleed && !torsoControlled)
            ? 'rgba(239, 68, 68, 0.72)'
            : 'rgba(148, 163, 184, 0.28)'
        }`,
        flexShrink: 0,
        width: compact ? '94px' : '118px'
      }}
    >
      {/* Posture pill */}
      <span
        style={{
          fontSize: '0.6rem',
          fontWeight: 900,
          padding: '1px 6px',
          borderRadius: '999px',
          backgroundColor: canWalk ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.09)',
          color: canWalk ? '#7dd3fc' : '#cbd5e1',
          whiteSpace: 'nowrap'
        }}
      >
        {canWalk ? '🚶 站立可行走' : '🛏️ 倒臥無法行走'}
      </span>

      {/* Anatomical Visual Inspection SVG */}
      <svg viewBox="0 0 130 194" width={w} height={h} style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <radialGradient id={`bleedGlow-${patient.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#dc2626" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#991b1b" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`burnGlow-${patient.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f97316" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#dc2626" stopOpacity="0.1" />
          </radialGradient>
        </defs>

        {/* Ground / Stretcher reference line */}
        {canWalk ? (
          <ellipse cx="65" cy="186" rx="34" ry="5" fill="rgba(56, 189, 248, 0.2)" />
        ) : (
          <rect x="20" y="6" width="90" height="182" rx="14" fill="rgba(148,163,184,0.07)" stroke="rgba(148,163,184,0.2)" strokeDasharray="4 4" />
        )}

        {/* HEAD */}
        <circle cx="65" cy="28" r="15" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.6" />
        {/* Facial Eyes reflecting consciousness visually */}
        {isUnconscious ? (
          <g stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round">
            <line x1="58" y1="26" x2="62" y2="26" />
            <line x1="68" y1="26" x2="72" y2="26" />
          </g>
        ) : isConfused ? (
          <g stroke="#0f172a" strokeWidth="1.5" fill="none">
            <circle cx="60" cy="26" r="2.2" />
            <circle cx="70" cy="26" r="1.4" />
            <path d="M 60 34 Q 65 32 70 34" strokeWidth="1.4" />
          </g>
        ) : (
          <g fill="#0f172a">
            <circle cx="60" cy="26" r="1.8" />
            <circle cx="70" cy="26" r="1.8" />
          </g>
        )}

        {/* Shock Cold Sweat Droplets on Brow */}
        {isShock && !isApnea && (
          <g fill="#7dd3fc" opacity="0.9">
            <circle cx="53" cy="21" r="1.8" />
            <circle cx="77" cy="23" r="1.6" />
          </g>
        )}

        {/* Cyanotic Lip / Airway Obstruction Cue */}
        {isApnea && !v.airwayOpened && (
          <ellipse cx="65" cy="36" rx="4.5" ry="2.2" fill="#6366f1" opacity="0.88" />
        )}
        {v.airwayOpened && v.resp > 0 && (
          <g>
            <path d="M 65 35 L 65 49" stroke="#34d399" strokeWidth="2.6" strokeLinecap="round" />
            <polygon points="65,52 61,46 69,46" fill="#34d399" />
          </g>
        )}

        {/* NECK */}
        <rect x="60" y="42" width="10" height="8" rx="3" fill={bodyFill} />

        {/* ARMS (Left = viewer right, Right = viewer left in anatomical anterior view) */}
        <path
          d={canWalk ? 'M 43 52 L 26 92 L 32 114' : 'M 43 52 L 24 88 L 28 112'}
          fill="none"
          stroke={bodyFill}
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={canWalk ? 'M 87 52 L 104 92 L 98 114' : 'M 87 52 L 106 88 L 102 112'}
          fill="none"
          stroke={bodyFill}
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* TORSO (Animated chest rise/fall synced to REAL respiratory rate!) */}
        <g
          className={!isApnea ? 'ah-body-breathe' : ''}
          style={!isApnea ? { animationDuration: `${breathDurSec}s`, transformOrigin: '65px 76px' } : undefined}
        >
          <path
            d="M 44 50 Q 65 46 86 50 L 83 106 Q 65 110 47 106 Z"
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="1.6"
          />
          {/* Subtle ribcage / lung visual contour */}
          <ellipse
            cx="57"
            cy="68"
            rx="7"
            ry="10"
            fill={isApnea ? 'rgba(30,41,59,0.32)' : isFastResp ? 'rgba(56,189,248,0.38)' : 'rgba(56,189,248,0.18)'}
          />
          <ellipse
            cx="73"
            cy="68"
            rx="7"
            ry="10"
            fill={isApnea ? 'rgba(30,41,59,0.32)' : isFastResp ? 'rgba(56,189,248,0.38)' : 'rgba(56,189,248,0.18)'}
          />
        </g>

        {/* LEGS (Anatomical Right Leg = left side x~54, Left Leg = right side x~76) */}
        <path
          d={canWalk ? 'M 54 106 L 50 148 L 48 182' : 'M 54 106 L 51 148 L 49 182'}
          fill="none"
          stroke={bodyFill}
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={isTibiaFx ? 'M 76 106 L 78 144 L 86 180' : 'M 76 106 L 79 148 L 81 182'}
          fill="none"
          stroke={bodyFill}
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* ================================================================
            DIRECT ANATOMICAL VISUAL TRAUMA OVERLAYS (一目了然！)
           ================================================================ */}

        {/* 1. RIGHT FEMORAL ARTERIAL HEMORRHAGE (四肢大出血 — 右大腿噴射出血!) */}
        {hasLimbBleed && (
          <g>
            {!limbControlled ? (
              <>
                <circle cx="52" cy="126" r="19" fill={`url(#bleedGlow-${patient.id})`} className="ah-bleed-pulse" />
                <circle cx="52" cy="126" r="6" fill="#dc2626" stroke="#fecaca" strokeWidth="1.5" />
                {/* Arterial spurt droplets */}
                <path d="M 48 124 Q 34 118 28 130" stroke="#ef4444" strokeWidth="2.8" fill="none" strokeLinecap="round" className="ah-bleed-pulse" />
                <circle cx="27" cy="133" r="3.2" fill="#ef4444" className="ah-bleed-pulse" />
                <circle cx="35" cy="138" r="2.4" fill="#dc2626" />
              </>
            ) : (
              <>
                {/* Applied Black & Amber CAT Tourniquet Band above femoral wound */}
                <rect x="43" y="113" width="19" height="6" rx="2" fill="#0f172a" stroke="#facc15" strokeWidth="1.6" />
                <line x1="48" y1="111" x2="57" y2="111" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
                <circle cx="52" cy="127" r="4" fill="#7f1d1d" opacity="0.7" />
              </>
            )}
          </g>
        )}

        {/* 2. CHEST / ABDOMEN PENETRATING HEMORRHAGE (胸腹部大出血 — 直接顯示於胸腹!) */}
        {hasTorsoBleed && (
          <g>
            {!torsoControlled ? (
              <>
                <circle cx="65" cy="82" r="22" fill={`url(#bleedGlow-${patient.id})`} className="ah-bleed-pulse" />
                <ellipse cx="65" cy="80" rx="10" ry="7" fill="#dc2626" stroke="#fecaca" strokeWidth="1.5" />
                <path d="M 60 76 L 70 84 M 70 76 L 60 84" stroke="#7f1d1d" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="56" cy="92" r="3" fill="#ef4444" className="ah-bleed-pulse" />
                <circle cx="74" cy="90" r="2.5" fill="#dc2626" />
              </>
            ) : (
              <>
                {/* Applied Sterile Pressure Dressing + Occlusive Chest Seal */}
                <rect x="52" y="69" width="26" height="22" rx="4" fill="#f8fafc" stroke="#38bdf8" strokeWidth="2" />
                <path d="M 65 74 L 65 86 M 59 80 L 71 80" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round" />
              </>
            )}
          </g>
        )}

        {/* 3. HEAD TRAUMA / TBI (頭部鈍創) */}
        {isHeadTrauma && (
          <g>
            <circle cx="73" cy="20" r="8" fill={`url(#bleedGlow-${patient.id})`} />
            <circle cx="73" cy="20" r="3.8" fill="#b91c1c" stroke="#fca5a5" strokeWidth="1.2" />
          </g>
        )}

        {/* 4. INHALATION / TACHYPNEA (吸入性嗆傷／呼吸窘迫) */}
        {isInhalation && (
          <g>
            <circle cx="65" cy="36" r="6" fill="rgba(71, 85, 105, 0.72)" />
            <path d="M 55 62 Q 65 56 75 62" stroke="#38bdf8" strokeWidth="2.2" fill="none" className="ah-bleed-pulse" />
            <path d="M 53 72 Q 65 66 77 72" stroke="#38bdf8" strokeWidth="2" fill="none" className="ah-bleed-pulse" />
          </g>
        )}

        {/* 5. BILATERAL LOWER-LEG BURNS (雙下肢二度燒燙傷) */}
        {isBurnLegs && (
          <g>
            <ellipse cx="50" cy="156" rx="8" ry="20" fill={`url(#burnGlow-${patient.id})`} />
            <ellipse cx="80" cy="156" rx="8" ry="20" fill={`url(#burnGlow-${patient.id})`} />
            <circle cx="49" cy="152" r="2.5" fill="#fde047" opacity="0.85" />
            <circle cx="81" cy="160" r="2.5" fill="#fde047" opacity="0.85" />
          </g>
        )}

        {/* 6. LEFT TIBIA FRACTURE (左小腿閉鎖性骨折變形) */}
        {isTibiaFx && (
          <g>
            <circle cx="82" cy="158" r="10" fill="rgba(245, 158, 11, 0.42)" />
            <path d="M 76 155 L 82 159 L 87 154" stroke="#facc15" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          </g>
        )}

        {/* 7. PELVIC CRUSH (骨盆擠壓傷) */}
        {isPelvis && (
          <g>
            <ellipse cx="65" cy="105" rx="22" ry="10" fill="rgba(239, 68, 68, 0.34)" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="3 2" />
          </g>
        )}

        {/* 8. LUMBAR SPINE INJURY (腰椎損傷) */}
        {isSpine && (
          <g>
            <rect x="61" y="82" width="8" height="22" rx="3" fill="rgba(250, 204, 21, 0.55)" stroke="#f59e0b" strokeWidth="1.6" />
          </g>
        )}

        {/* 9. MULTIPLE BLUNT TRAUMA (多重致命鈍創) */}
        {isMultiBlunt && (
          <g opacity="0.82">
            <circle cx="65" cy="24" r="5" fill="#7f1d1d" />
            <ellipse cx="65" cy="76" rx="14" ry="12" fill="rgba(127, 29, 29, 0.65)" />
            <ellipse cx="65" cy="104" rx="16" ry="8" fill="rgba(127, 29, 29, 0.55)" />
          </g>
        )}

        {/* 10. MINOR INJURIES (輕傷) */}
        {isForearmAbr && <circle cx="30" cy="100" r="5" fill="#f87171" opacity="0.78" />}
        {isFaceGlass && <line x1="69" y1="30" x2="75" y2="33" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />}
        {isSmokeCough && <circle cx="74" cy="36" r="5" fill="rgba(148,163,184,0.65)" />}
        {isAnkleSprain && <circle cx="48" cy="178" r="7" fill="rgba(250, 204, 21, 0.55)" stroke="#f59e0b" strokeWidth="1.4" />}
      </svg>

      {/* Crisp Visual Finding Badges (Purely what eyes see!) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', width: '100%' }}>
        {visualTags.slice(0, 2).map((tag) => (
          <div
            key={tag}
            style={{
              fontSize: '0.6rem',
              fontWeight: 900,
              textAlign: 'center',
              padding: '2px 4px',
              borderRadius: '6px',
              backgroundColor: tag.startsWith('🩸')
                ? 'rgba(220, 38, 38, 0.35)'
                : tag.startsWith('✓')
                  ? 'rgba(22, 163, 74, 0.28)'
                  : 'rgba(255, 255, 255, 0.08)',
              color: tag.startsWith('🩸') ? '#fca5a5' : tag.startsWith('✓') ? '#86efac' : '#f1f5f9',
              lineHeight: 1.2
            }}
          >
            {tag}
          </div>
        ))}
      </div>
    </div>
  );
}

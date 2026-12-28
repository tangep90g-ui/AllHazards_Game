/**
 * HistoryService — Multi-Player Local & Classroom Match History + 5-Axis MCI Growth Analytics
 * Records every completed match with player callsign, role, scenario, 5 core disaster-management
 * dimensions (0-100), key causal mistakes, and seed so players/instructors can track progress over time.
 */

const HISTORY_STORAGE_KEY = 'allhazards_match_history_v1';
const ACTIVE_PLAYER_KEY = 'allhazards_active_callsign';
const KNOWN_PLAYERS_KEY = 'allhazards_known_callsigns';

const PRIORITY_RANK = { red: 3, yellow: 2, green: 1, black: 0 };

export const SCENARIO_CATALOG_IDS = [
  { id: 'scenario_collapse', short: '光復倒塌' },
  { id: 'scenario_train', short: '千甲出軌' },
  { id: 'scenario_chemical', short: '竹科化災' },
  { id: 'scenario_stadium', short: '體育館推擠' },
  { id: 'scenario_pileup', short: '香山國3連環' }
];

export const RESCUE_BADGES = [
  { id: 'zero_death', icon: '🏥', name: '零死神醫', desc: '單局 0 可避免死亡且綜合指數 ≥ 80' },
  { id: 'fast_10s', icon: '⚡', name: '十秒快手', desc: '檢傷官平均判定 ≤ 10 秒/人' },
  { id: 'lsi_master', icon: '🩸', name: '救命止血師', desc: '單局執行 ≥ 2 次關鍵 LSI 處置' },
  { id: 'zero_mistake', icon: '🎯', name: '零誤判檢傷', desc: '檢傷官 100% 精準且 0 低估' },
  { id: 'storm_ic', icon: '💨', name: '風暴指揮官', desc: '指揮官挺過風向突變達 A 級以上' },
  { id: 'zero_interference', icon: '📐', name: '零干涉佈局', desc: '指揮官零動線干涉且零 Critical Fail' },
  { id: 'carpool_king', icon: '🚑', name: '共乘調度王', desc: '單局完成 ≥ 2 次黃綠／綠傷共乘' },
  { id: 'mutual_aid_hero', icon: '📻', name: '跨轄聯防王', desc: '啟動竹縣／苗栗跨轄支援完賽' },
  { id: 'specialty_match', icon: '🩺', name: '專科分流大師', desc: '單局達成 ≥ 3 次大新竹五院專科配對' },
  { id: 'chain_clear', icon: '🔥', name: '四職接力英雄', desc: '完成一局「全災害四職接力戰役」' },
  { id: 'surge_survivor', icon: '🌊', name: '無盡湧入戰神', desc: '「無盡湧入」模式挺過 ≥ 4 波傷患潮' },
  { id: 'hsinchu_all_clear', icon: '🏆', name: '大新竹全區制霸', desc: '大新竹 5 大實景場址皆取得 ≥ 1 星' }
];

export const ROLE_RUBRIC_AXES = {
  TRIAGE: [
    { key: 'triage', label: '分級精準', sub: '低估重罰・準確率' },
    { key: 'treatment', label: 'LSI 救命', sub: '開呼吸道・止血帶' },
    { key: 'evacuation', label: '10s 節奏', sub: '均速・擴音疏散' },
    { key: 'resource', label: '全場覆蓋', sub: '清場・惡化複檢' },
    { key: 'survival', label: '零誤判死', sub: '避免延誤與誤黑' }
  ],
  TREATMENT: [
    { key: 'triage', label: '複核攔截', sub: '揪出潛伏／惡化紅傷' },
    { key: 'treatment', label: '穩傷完成', sub: '紅黃穩定・LSI 補救' },
    { key: 'evacuation', label: 'ALS 分級', sub: '高級人力優先給紅傷' },
    { key: 'resource', label: '輸液精準', sub: '急救包給低血量重傷' },
    { key: 'survival', label: '醫療守護', sub: '醫療區零可避免死亡' }
  ],
  COMMANDER: [
    { key: 'triage', label: 'ICS 分區', sub: '冷區ICP/集結・暖區處置' },
    { key: 'treatment', label: '瓶頸調度', sub: '三組人力動態平衡' },
    { key: 'evacuation', label: '危機安全', sub: '二次災害安全優先' },
    { key: 'resource', label: '資源聯防', sub: '跨轄支援・醫院333' },
    { key: 'survival', label: '全域零死', sub: '整體存活與疏散率' }
  ],
  TRANSPORT: [
    { key: 'triage', label: '優先序', sub: '紅傷優先・不浪費車' },
    { key: 'treatment', label: '黃金時效', sub: '首位紅傷快速送出' },
    { key: 'evacuation', label: '後送完成', sub: '高覆蓋疏散・併車率' },
    { key: 'resource', label: '車院耦合', sub: '車走人走・零醫院超載' },
    { key: 'survival', label: '零死守護', sub: '避免無車缺人死亡' }
  ]
};

export const HistoryService = {
  getActivePlayer() {
    try {
      return localStorage.getItem(ACTIVE_PLAYER_KEY) || '救護學員A';
    } catch {
      return '救護學員A';
    }
  },

  setActivePlayer(callsign) {
    const clean = (callsign || '').trim().slice(0, 12) || '救護學員A';
    try {
      localStorage.setItem(ACTIVE_PLAYER_KEY, clean);
      const list = this.getKnownPlayers();
      if (!list.includes(clean)) {
        localStorage.setItem(KNOWN_PLAYERS_KEY, JSON.stringify([clean, ...list].slice(0, 30)));
      }
    } catch {
      // ignore storage restrictions
    }
    return clean;
  },

  getKnownPlayers() {
    try {
      const raw = JSON.parse(localStorage.getItem(KNOWN_PLAYERS_KEY) || '[]');
      const historyNames = this.getAllRecords().map((r) => r.player);
      const merged = Array.from(new Set([this.getActivePlayer(), ...raw, ...historyNames])).filter(Boolean);
      return merged.length > 0 ? merged : ['救護學員A'];
    } catch {
      return ['救護學員A'];
    }
  },

  getAllRecords() {
    try {
      const raw = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  },

  /**
   * Compute Role-Tailored 5-Axis Competency Scores (0-100) + Overall Mastery Index + Clinical Coaching
   */
  evaluateMatchDimensions(state) {
    const role = state.playerRole || 'TRIAGE';
    const patients = state.patients || [];
    const metrics = state.metrics || {};
    const total = Math.max(1, patients.length);
    const liveInitial = Math.max(
      1,
      patients.filter((p) => !(p.category === 'black' && !p.vitals?.airwayObstruction)).length
    );

    const triaged = patients.filter((p) => p.status !== 'unknown');
    const correctTriaged = triaged.filter((p) => p.status === p.trueTriageStatus).length;
    const undertriaged = Math.max(
      metrics.underTriageCount || 0,
      triaged.filter((p) => (PRIORITY_RANK[p.status] ?? 0) < (PRIORITY_RANK[p.trueTriageStatus] ?? 0)).length
    );
    const overtriaged = Math.max(
      metrics.overTriageCount || 0,
      triaged.filter((p) => (PRIORITY_RANK[p.status] ?? 0) > (PRIORITY_RANK[p.trueTriageStatus] ?? 0)).length
    );
    const rawAcc = triaged.length > 0 ? (correctTriaged / triaged.length) * 100 : 75;
    const evacuated = metrics.evacuatedCount || patients.filter((p) => p.transported).length;
    const deaths = metrics.avoidableDeaths || 0;
    const firstRedSec = metrics.firstRedTransportSec;
    const overloads = metrics.hospitalOverloads || 0;

    const clamp = (v, lo = 5, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v)));

    let dimTriage = 75;
    let dimTreatment = 75;
    let dimEvacuation = 75;
    let dimResource = 75;
    let dimSurvival = clamp(100 - deaths * 28, 0, 100);
    let mastery = 75;
    const coaching = [];

    if (role === 'TRIAGE') {
      // 1. 分級精準：低估紅傷重罰 (-18/人)，過度高估輕扣 (-6/人)
      dimTriage = clamp(rawAcc - undertriaged * 18 - overtriaged * 6, 5, 100);

      // 2. LSI 救命處置：檢傷前落實暢通呼吸道 + 動脈止血帶
      const lsiDone = (metrics.lsiDoneAirway || 0) + (metrics.lsiDoneBleed || 0);
      const lsiMissed = (metrics.lsiMissedAirway || 0) + (metrics.lsiMissedBleed || 0);
      const lsiTotal = lsiDone + lsiMissed;
      dimTreatment =
        lsiTotal > 0 ? clamp((lsiDone / lsiTotal) * 100 - lsiMissed * 12, 10, 100) : 88;

      // 3. 10s-TST 檢傷節奏：平均每位判定秒數 + 善用擴音疏散綠傷
      const decSecs = metrics.triageDecisionSecs || [];
      const avgSec =
        decSecs.length > 0
          ? decSecs.reduce((s, v) => s + v, 0) / decSecs.length
          : 14;
      const speedScore =
        avgSec <= 10 ? 96 : avgSec <= 15 ? 86 : avgSec <= 22 ? 72 : 55;
      const megaBonus = Math.min(12, (metrics.megaphoneEvacCount || 0) * 5);
      dimEvacuation = clamp(speedScore + megaBonus, 15, 100);

      // 4. 全場覆蓋與惡化複檢
      const covRatio = Math.min(1, triaged.length / Math.max(1, total));
      const retriageBonus = Math.min(15, (metrics.retriageUpgradeCount || 0) * 12);
      dimResource = clamp(covRatio * 90 + retriageBonus, 10, 100);

      // 5. 零誤判死亡
      dimSurvival = clamp(100 - deaths * 30 - (metrics.lsiMissedAirway || 0) * 12, 0, 100);

      mastery = Math.round(
        dimTriage * 0.30 +
          dimTreatment * 0.25 +
          dimEvacuation * 0.18 +
          dimResource * 0.12 +
          dimSurvival * 0.15
      );

      if (undertriaged > 0) {
        coaching.push(`出現 ${undertriaged} 例「不足檢傷（低估紅傷）」，在 START 流程中只要呼吸 >30、CRT >2 秒或意識異常即須立刻判紅。`);
      }
      if (lsiMissed > 0) {
        coaching.push(`有 ${lsiMissed} 次貼牌前漏做 LSI 救命處置（無呼吸未先開呼吸道，或大出血未先綁止血帶），請養成「先救命再貼牌」反射。`);
      }
      if (avgSec > 15) {
        coaching.push(`平均檢傷耗時 ${Math.round(avgSec)} 秒/人，建議套用 10 秒快速檢傷（10s-TST）並善用「擴音疏散」一次清空可行走綠傷。`);
      }
      if (coaching.length === 0) {
        coaching.push(`檢傷精準度 ${Math.round(rawAcc)}%、平均 ${Math.round(avgSec)} 秒/人且 LSI 確實執行，展現標準 START 檢傷官專業水準！`);
      }
    } else if (role === 'TREATMENT') {
      // 1. 潛伏紅傷複核攔截
      const spawnedUnder = Math.max(1, metrics.underTriageSpawned || 0);
      const caught = metrics.interceptedUpgrades || 0;
      const falseUp = metrics.falseUpgrades || 0;
      const catchRatio = Math.min(1, caught / spawnedUnder);
      dimTriage = clamp(55 + catchRatio * 45 - falseUp * 16, 10, 100);

      // 2. 紅黃傷穩傷完成率 & LSI 補救
      const criticalList = patients.filter(
        (p) => p.trueTriageStatus === 'red' || p.trueTriageStatus === 'yellow'
      );
      const stabilizedCount = criticalList.filter((p) => p.isStabilized || p.transported).length;
      const stabRatio = criticalList.length > 0 ? stabilizedCount / criticalList.length : 0.8;
      const lsiBonus = Math.min(15, (metrics.lsiPerformed || 0) * 8);
      dimTreatment = clamp(stabRatio * 88 + lsiBonus, 15, 100);

      // 3. ALS 高級救護員精準分級派員
      const alsRed = metrics.alsToRedCount || 0;
      const alsYel = metrics.alsToYellowCount || 0;
      const blsYel = metrics.blsToYellowCount || 0;
      const totalAssign = alsRed + alsYel + blsYel + (metrics.blsToRedCount || 0);
      if (totalAssign > 0) {
        const smartMatches = alsRed + blsYel;
        dimEvacuation = clamp(52 + (smartMatches / totalAssign) * 48 - alsYel * 10, 15, 100);
      } else {
        dimEvacuation = 70;
      }

      // 4. 快速輸液急救包使用時機
      const kitSmart = metrics.emergencyKitSmartCount || 0;
      const kitWaste = metrics.emergencyKitWastedCount || 0;
      dimResource =
        kitSmart + kitWaste > 0
          ? clamp(72 + kitSmart * 10 - kitWaste * 18, 20, 100)
          : 78;

      // 5. 醫療區零死亡
      dimSurvival = clamp(100 - deaths * 30, 0, 100);

      mastery = Math.round(
        dimTriage * 0.24 +
          dimTreatment * 0.28 +
          dimEvacuation * 0.18 +
          dimResource * 0.10 +
          dimSurvival * 0.20
      );

      if (caught < (metrics.underTriageSpawned || 0)) {
        coaching.push(`黃區潛伏紅傷攔截 ${caught}/${metrics.underTriageSpawned || 0} 人：進駐處置區時務必逐一複核黃傷的呼吸與 CRT，別盲信初檢標籤！`);
      }
      if (falseUp > 0) {
        coaching.push(`發生 ${falseUp} 次誤將穩定黃傷升紅，過度升級會排擠真正休克紅傷的 ALS 與救護車資源。`);
      }
      if (alsYel > 0) {
        coaching.push(`曾將 ALS 高級救護員派去照護黃傷 ${alsYel} 次，建議將 ALS 優先鎖定危急紅傷，黃傷由 BLS 穩定即可。`);
      }
      if (coaching.length === 0) {
        coaching.push('精準運用 ALS/BLS 分級照護並主動攔截黃區惡化／潛伏紅傷，醫療處置區運作極為出色！');
      }
    } else if (role === 'COMMANDER') {
      const cmd = state.commander || {};
      const placements = cmd.placements || {};
      const methane = cmd.methaneReport || {};
      const order = cmd.actionOrder || [];
      const criticalFails = cmd.criticalFails || [];
      const isHazmat = (state.currentScenario?.id || '') === 'scenario_chemical';
      const spatialInterference = cmd.interference?.issues || [];
      const spatialPen = Math.min(28, cmd.interference?.penaltyScore || 0);

      // Check CSCATTT sequence: ICP & METHANE ideally before launch_rescue
      const launchIdx = order.indexOf('launch_rescue');
      const icpBeforeLaunch = order.includes('icp') && (launchIdx === -1 || order.indexOf('icp') < launchIdx);
      const methaneBeforeLaunch = order.includes('methane') && (launchIdx === -1 || order.indexOf('methane') < launchIdx);

      // 1. Command & ICS Zoning (dimTriage)
      let cmdScore = 25;
      if (placements.icp) cmdScore += placements.icp.optimal ? 28 : placements.icp.danger ? -15 : 16;
      if (placements.treatment) cmdScore += placements.treatment.optimal ? 22 : placements.treatment.danger ? -15 : 12;
      if (placements.staging) cmdScore += placements.staging.optimal ? 15 : placements.staging.danger ? -10 : 8;
      if (icpBeforeLaunch) cmdScore += 10;
      if (isHazmat) {
        cmdScore += placements.decon && !placements.decon.danger ? 12 : -18;
      }
      cmdScore -= Math.round(spatialPen * 0.7);
      dimTriage = clamp(cmdScore, 10, 100);

      // 2. Operations & Bottleneck Balancing (dimTreatment)
      const totalSampleSec = Math.max(1, (metrics.bottleneckSec || 0) + (metrics.balancedSec || 0));
      const balanceRatio = (metrics.balancedSec || 0) / totalSampleSec;
      const adjustBonus = Math.min(12, (metrics.staffAdjustCount || 0) * 3);
      const relocBonus = Math.min(12, (cmd.relocationCount || 0) * 8);
      dimTreatment = clamp(balanceRatio * 84 + adjustBonus + relocBonus - Math.round(spatialPen * 0.45), 15, 100);

      // 3. Safety & Crisis Leadership (dimEvacuation)
      const safeC = metrics.crisesSafeChoices || 0;
      const riskyC = metrics.crisesRiskyChoices || 0;
      const totalC = safeC + riskyC;
      const safetyViolations =
        (placements.icp?.danger ? 1 : 0) +
        (placements.treatment?.danger ? 1 : 0) +
        (isHazmat && (!placements.decon || placements.decon.danger) ? 1 : 0);
      dimEvacuation = clamp(
        (totalC > 0 ? (safeC / totalC) * 95 : 92) - riskyC * 22 - safetyViolations * 22,
        10,
        100
      );

      // 4. Information, METHANE & Resource Mobilization (dimResource)
      let infoScore = 22;
      if (methane.submitted) infoScore += 28;
      if (methane.accurateHazard) infoScore += 15;
      if (methane.accurateScale) infoScore += 10;
      if (methane.hospital333 || (metrics.hospitalCommsCalled || 0) > 0) infoScore += 15;
      if (methane.mutualAidPreAlert || (metrics.mutualAidCalled || 0) > 0) infoScore += 12;
      if (methaneBeforeLaunch) infoScore += 6;
      if (!methane.submitted) infoScore = Math.min(40, infoScore);
      dimResource = clamp(infoScore - overloads * 10, 10, 100);

      // 5. Global Survival & Evacuation (dimSurvival)
      const evacRatio = Math.min(1, evacuated / liveInitial);
      dimSurvival = clamp(evacRatio * 40 + 60 - deaths * 28, 0, 100);

      const mitigatedCount = criticalFails.filter((cf) => cf.mitigated).length;
      const unmitigatedCFs = criticalFails.filter((cf) => !cf.mitigated);
      const cfPenalty = mitigatedCount * 8 + unmitigatedCFs.length * 14;

      mastery = clamp(
        dimTriage * 0.24 +
          dimTreatment * 0.20 +
          dimEvacuation * 0.22 +
          dimResource * 0.18 +
          dimSurvival * 0.16 -
          cfPenalty * 0.4,
        10,
        100
      );

      // Build CSCATTT 7-Item Checklist + CCIO 4-Pillar Mapping for AAR
      const cscatttItems = [
        {
          code: 'C',
          name: 'Command 指揮建立',
          ok: Boolean(placements.icp && !placements.icp.danger && icpBeforeLaunch),
          detail: !placements.icp
            ? '未設立前進指揮站（ICP）。'
            : placements.icp.danger
              ? `ICP 設於危險區（${placements.icp.reason}）。`
              : icpBeforeLaunch
                ? `核准搜救前完成上風 ICP 建立（${placements.icp.reason}）。`
                : '雖已設 ICP，但順序晚於放行搜救。'
        },
        {
          code: 'S',
          name: 'Safety 安全隔離與除污',
          ok: safetyViolations === 0 && riskyC === 0,
          detail:
            safetyViolations > 0
              ? `存在 ${safetyViolations} 項安全隔離／除污缺失（下風處設站或化災未設除污站）。`
              : riskyC > 0
                ? `突發危機曾選冒進決策 ${riskyC} 次。`
                : '全站點維持上風安全隔離且危機決策堅守安全第一！'
        },
        {
          code: 'C',
          name: 'Comms 通訊（METHANE）',
          ok: Boolean(methane.submitted && methane.accurateHazard && methane.hospital333),
          detail: !methane.submitted
            ? '未向 119 發送 METHANE 初報（觸發 CF-4 資訊斷鏈）。'
            : `已發送初報（危害判定${methane.accurateHazard ? '正確' : '有誤'}・333醫院動員${methane.hospital333 ? '已啟動' : '未啟動'}）。`
        },
        {
          code: 'A',
          name: 'Assessment 規模與資源評估',
          ok: Boolean(methane.accurateScale && (methane.mutualAidPreAlert || (metrics.mutualAidCalled || 0) > 0)),
          detail: `MCI 傷患規模評估${methane.accurateScale ? '正確' : '偏低/未報'}；跨轄救護支援${methane.mutualAidPreAlert || (metrics.mutualAidCalled || 0) > 0 ? '已提前啟動' : '未啟動'}。`
        },
        {
          code: 'T',
          name: 'Triage 檢傷推進',
          ok: (metrics.bottleneckSec || 0) < 20,
          detail: `檢傷與三區無瓶頸比例 ${Math.round(balanceRatio * 100)}%，動態調兵 ${metrics.staffAdjustCount || 0} 次。`
        },
        {
          code: 'T',
          name: 'Treatment 醫療處置區配置',
          ok: Boolean(placements.treatment && !placements.treatment.danger),
          detail: !placements.treatment
            ? '未設立醫療處置區。'
            : placements.treatment.reason
        },
        {
          code: 'T',
          name: 'Transport 集結與後送成效',
          ok: Boolean(placements.staging && !placements.staging.danger && deaths === 0),
          detail: `${placements.staging ? placements.staging.reason : '未設車輛集結區'}；完成後送 ${evacuated} 人、可避免死亡 ${deaths} 人。`
        }
      ];

      const ccioScores = [
        { key: 'Command', label: 'Command 指揮', val: clamp(dimTriage * 0.7 + (icpBeforeLaunch ? 30 : 10), 10, 100) },
        { key: 'Control', label: 'Control 安全管制', val: dimEvacuation },
        { key: 'Information', label: 'Information 情資通訊', val: dimResource },
        { key: 'Operations', label: 'Operations 運作調度', val: clamp((dimTreatment + dimSurvival) / 2, 10, 100) }
      ];

      // Critical Fail Grade Cap rules by difficulty
      const diff = state.difficulty || 'combat';
      const criticalFailLocked =
        (diff === 'nightmare' && criticalFails.length > 0) ||
        (diff === 'combat' && unmitigatedCFs.length > 0);

      if (criticalFails.length > 0) {
        criticalFails.forEach((cf) => {
          coaching.push(`${cf.code} ${cf.title}：${cf.desc}${cf.mitigated ? '（✓ 已於階段 2 補救）' : ''}`);
        });
      }
      if (spatialInterference.length > 0) {
        spatialInterference.slice(0, 2).forEach((iss) => {
          coaching.push(`空間干涉【${iss.title}】：${iss.detail}`);
        });
      }
      if ((metrics.bottleneckSec || 0) >= 20) {
        coaching.push(`現場出現 ${metrics.bottleneckSec} 秒單區瓶頸塞車，須隨現場積壓動態重配檢傷／處置／後送人力。`);
      }
      if (coaching.length === 0) {
        coaching.push('依 CSCATTT 順序完成巨觀安全佈局、METHANE 初報與階段 2 動態調度，零 Critical Fail，展現高水準 ICS 指揮素養！');
      }

      const rawGrade = mastery >= 90 ? 'S' : mastery >= 80 ? 'A' : mastery >= 68 ? 'B' : 'C';
      const grade = criticalFailLocked ? 'C' : rawGrade;
      const roleAxes = (ROLE_RUBRIC_AXES[role] || ROLE_RUBRIC_AXES.COMMANDER).map((ax) => ({
        ...ax,
        val:
          ax.key === 'triage'
            ? dimTriage
            : ax.key === 'treatment'
              ? dimTreatment
              : ax.key === 'evacuation'
                ? dimEvacuation
                : ax.key === 'resource'
                  ? dimResource
                  : dimSurvival
      }));

      return {
        role,
        mastery: criticalFailLocked ? Math.min(64, mastery) : mastery,
        grade,
        criticalFails,
        criticalFailLocked,
        cscatttItems,
        ccioScores,
        spatialInterference,
        accuracyPct: Math.round(rawAcc),
        undertriagedCount: undertriaged,
        overtriagedCount: overtriaged,
        evacuatedCount: evacuated,
        avoidableDeaths: deaths,
        firstRedTransportSec: firstRedSec ?? null,
        hospitalOverloads: overloads,
        coaching,
        roleAxes,
        dimensions: {
          triage: dimTriage,
          treatment: dimTreatment,
          evacuation: dimEvacuation,
          resource: dimResource,
          survival: dimSurvival
        }
      };
    } else {
      // TRANSPORT Officer (車走人走耦合、紅傷優先序、重度責任醫院分流)
      const evacRatio = Math.min(1, evacuated / liveInitial);
      const speedBonus =
        firstRedSec === null || firstRedSec === undefined
          ? 0
          : firstRedSec <= 35
            ? 25
            : firstRedSec <= 65
              ? 15
              : 5;
      const carpoolBonus = Math.min(16, (metrics.carpoolCount || 0) * 8);
      const noCarPenalty = state.keyMistakeInsight ? 16 : 0;

      dimTriage = clamp(92 - noCarPenalty * 1.4 - overloads * 10, 15, 100);
      dimTreatment = clamp(65 + speedBonus + (firstRedSec !== null && firstRedSec <= 45 ? 10 : 0), 15, 100);
      dimEvacuation = clamp(evacRatio * 84 + carpoolBonus, 15, 100);
      dimResource = clamp(92 - overloads * 22 - noCarPenalty + carpoolBonus * 0.6, 15, 100);
      dimSurvival = clamp(100 - deaths * 28, 0, 100);

      mastery = Math.round(
        dimTriage * 0.20 +
          dimTreatment * 0.18 +
          dimEvacuation * 0.22 +
          dimResource * 0.20 +
          dimSurvival * 0.20
      );

      if (state.keyMistakeInsight) coaching.push(state.keyMistakeInsight);
      if (overloads > 0) coaching.push(`發生 ${overloads} 次責任醫院滿床超載／誤送無紅床醫院，應善用新竹臺大／馬偕／竹北東元分流。`);
      if (coaching.length === 0) coaching.push('車走人走耦合控管得宜，紅傷優先後送且零責任醫院爆床！');
    }

    const grade = mastery >= 90 ? 'S' : mastery >= 80 ? 'A' : mastery >= 68 ? 'B' : 'C';
    const roleAxes = (ROLE_RUBRIC_AXES[role] || ROLE_RUBRIC_AXES.TRIAGE).map((ax) => ({
      ...ax,
      val:
        ax.key === 'triage'
          ? dimTriage
          : ax.key === 'treatment'
            ? dimTreatment
            : ax.key === 'evacuation'
              ? dimEvacuation
              : ax.key === 'resource'
                ? dimResource
                : dimSurvival
    }));

    return {
      role,
      mastery,
      grade,
      accuracyPct: Math.round(rawAcc),
      undertriagedCount: undertriaged,
      overtriagedCount: overtriaged,
      evacuatedCount: evacuated,
      avoidableDeaths: deaths,
      firstRedTransportSec: firstRedSec ?? null,
      hospitalOverloads: overloads,
      coaching,
      roleAxes,
      dimensions: {
        triage: dimTriage,
        treatment: dimTreatment,
        evacuation: dimEvacuation,
        resource: dimResource,
        survival: dimSurvival
      }
    };
  },

  /**
   * Save a completed match record into persistent history
   */
  recordMatch(state, explicitPlayer = null) {
    const player = this.setActivePlayer(explicitPlayer || state.playerCallsign || this.getActivePlayer());
    const evalResult = this.evaluateMatchDimensions(state);
    const scenario = state.currentScenario || {};

    // Collect concise tags of mistakes/highlights for review
    const notes = [];
    if (state.keyMistakeInsight) notes.push(state.keyMistakeInsight);
    if (evalResult.undertriagedCount > 0) {
      notes.push(`不足檢傷 ${evalResult.undertriagedCount} 名（低估危急傷患等級）`);
    }
    if (evalResult.hospitalOverloads > 0) {
      notes.push(`責任醫院超載／無紅床強送 ${evalResult.hospitalOverloads} 次`);
    }
    if (evalResult.avoidableDeaths === 0 && evalResult.mastery >= 80) {
      notes.push('全場零可避免死亡，檢傷與後送節奏穩健！');
    }

    const decSecs = state.metrics?.triageDecisionSecs || [];
    const avgTriageSec =
      decSecs.length > 0 ? Math.round(decSecs.reduce((s, v) => s + v, 0) / decSecs.length) : null;
    const cmd = state.commander || {};
    const zeroInterference =
      state.playerRole === 'COMMANDER' &&
      (cmd.interference?.issues?.length || 0) === 0 &&
      (cmd.criticalFails?.length || 0) === 0;

    const record = {
      id: `REC-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      displayTime: new Date().toLocaleString('zh-TW', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }),
      player,
      role: state.playerRole || 'TRIAGE',
      gameMode: state.gameMode || 'SINGLE',
      difficulty: state.difficulty || 'combat',
      surgeWave: state.surgeWave || 0,
      seedString: state.seedString || '',
      scenarioId: scenario.id || 'scenario_collapse',
      scenarioTitle: scenario.title || '重大災害事件',
      rawScore: state.score || 0,
      lsiPerformed: state.metrics?.lsiPerformed || 0,
      carpoolCount: state.metrics?.carpoolCount || 0,
      mutualAidCalled: state.metrics?.mutualAidCalled || 0,
      specialtyMatches: state.metrics?.specialtyMatches || 0,
      avgTriageSec,
      windShifted: Boolean(cmd.windShifted),
      zeroInterference,
      ...evalResult,
      notes
    };

    const existing = this.getAllRecords();
    const updated = [record, ...existing].slice(0, 150); // Keep up to 150 detailed records locally
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore quota issues
    }
    return record;
  },

  updateRecordPlayerName(recordId, newName) {
    const clean = this.setActivePlayer(newName);
    const all = this.getAllRecords().map((r) => (r.id === recordId ? { ...r, player: clean } : r));
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // ignore
    }
    return clean;
  },

  /**
   * Generate growth analytics & personalized AI Instructor Prescription for a player (or 'ALL')
   */
  analyzeProgress(playerFilter = 'ALL') {
    const all = this.getAllRecords();
    const records =
      playerFilter === 'ALL' ? all : all.filter((r) => r.player === playerFilter);

    // Chronological order (oldest -> newest) for trend calculations
    const chronological = [...records].reverse();

    if (chronological.length === 0) {
      return {
        totalGames: 0,
        records: [],
        chronological: [],
        avgMastery: 0,
        bestMastery: 0,
        improvementDelta: 0,
        avgDims: { triage: 0, treatment: 0, evacuation: 0, resource: 0, survival: 0 },
        weakestKey: null,
        roleStats: {}
      };
    }

    const sumDims = { triage: 0, treatment: 0, evacuation: 0, resource: 0, survival: 0 };
    let sumMastery = 0;
    let bestMastery = 0;
    const roleStats = {};

    chronological.forEach((r) => {
      sumMastery += r.mastery || 0;
      bestMastery = Math.max(bestMastery, r.mastery || 0);
      Object.keys(sumDims).forEach((k) => {
        sumDims[k] += r.dimensions?.[k] ?? 70;
      });

      if (!roleStats[r.role]) {
        roleStats[r.role] = { count: 0, bestMastery: 0, bestGrade: 'C', avgMastery: 0, sum: 0 };
      }
      const rs = roleStats[r.role];
      rs.count += 1;
      rs.sum += r.mastery || 0;
      rs.avgMastery = Math.round(rs.sum / rs.count);
      if ((r.mastery || 0) >= rs.bestMastery) {
        rs.bestMastery = r.mastery || 0;
        rs.bestGrade = r.grade || 'B';
      }
    });

    const n = chronological.length;
    const avgMastery = Math.round(sumMastery / n);
    const avgDims = {};
    Object.keys(sumDims).forEach((k) => {
      avgDims[k] = Math.round(sumDims[k] / n);
    });

    // Calculate growth: compare earliest half/3 matches vs latest half/3 matches
    let improvementDelta = 0;
    if (n >= 2) {
      const windowSize = Math.min(3, Math.floor(n / 2) || 1);
      const earlyAvg =
        chronological.slice(0, windowSize).reduce((s, r) => s + (r.mastery || 0), 0) / windowSize;
      const recentAvg =
        chronological.slice(-windowSize).reduce((s, r) => s + (r.mastery || 0), 0) / windowSize;
      improvementDelta = Math.round(recentAvg - earlyAvg);
    }

    // Identify weakest dimension for targeted coaching prescription
    const weakestKey = Object.entries(avgDims).sort((a, b) => a[1] - b[1])[0]?.[0] || 'triage';

    return {
      totalGames: n,
      records, // newest first
      chronological, // oldest first
      avgMastery,
      bestMastery,
      improvementDelta,
      avgDims,
      weakestKey,
      roleStats
    };
  },

  /**
   * 20-Stage Star Medal Book (5 Scenarios x 4 Roles) & 12 Unlockable Rescue Badges
   */
  getMedalBookAndBadges(playerFilter = 'ALL') {
    const all = this.getAllRecords();
    const records = playerFilter === 'ALL' ? all : all.filter((r) => r.player === playerFilter);
    const roles = ['COMMANDER', 'TRIAGE', 'TREATMENT', 'TRANSPORT'];

    const starMatrix = {};
    SCENARIO_CATALOG_IDS.forEach((sc) => {
      starMatrix[sc.id] = { COMMANDER: 0, TRIAGE: 0, TREATMENT: 0, TRANSPORT: 0 };
    });

    const calcStars = (mastery) => (mastery >= 88 ? 3 : mastery >= 75 ? 2 : mastery >= 55 ? 1 : 0);

    records.forEach((r) => {
      const s = calcStars(r.mastery || 0);
      if (!starMatrix[r.scenarioId]) return;
      if (r.gameMode === 'CHAIN') {
        // Completing a 4-Act CHAIN run credits stars across all 4 roles for that scenario!
        roles.forEach((rk) => {
          starMatrix[r.scenarioId][rk] = Math.max(starMatrix[r.scenarioId][rk], s);
        });
      } else if (starMatrix[r.scenarioId][r.role] !== undefined) {
        starMatrix[r.scenarioId][r.role] = Math.max(starMatrix[r.scenarioId][r.role], s);
      }
    });

    let earnedStars = 0;
    let clearedScenarios = 0;
    SCENARIO_CATALOG_IDS.forEach((sc) => {
      let scMax = 0;
      roles.forEach((rk) => {
        const val = starMatrix[sc.id][rk] || 0;
        earnedStars += val;
        if (val > scMax) scMax = val;
      });
      if (scMax >= 1) clearedScenarios += 1;
    });

    const unlocked = new Set();
    records.forEach((r) => {
      if ((r.avoidableDeaths || 0) === 0 && (r.mastery || 0) >= 80) unlocked.add('zero_death');
      if (r.role === 'TRIAGE' && typeof r.avgTriageSec === 'number' && r.avgTriageSec <= 10) unlocked.add('fast_10s');
      if ((r.lsiPerformed || 0) >= 2) unlocked.add('lsi_master');
      if (r.role === 'TRIAGE' && (r.accuracyPct || 0) >= 100 && (r.undertriagedCount || 0) === 0) unlocked.add('zero_mistake');
      if (r.role === 'COMMANDER' && r.windShifted && (r.mastery || 0) >= 80) unlocked.add('storm_ic');
      if (r.zeroInterference) unlocked.add('zero_interference');
      if ((r.carpoolCount || 0) >= 2) unlocked.add('carpool_king');
      if ((r.mutualAidCalled || 0) >= 1) unlocked.add('mutual_aid_hero');
      if ((r.specialtyMatches || 0) >= 3) unlocked.add('specialty_match');
      if (r.gameMode === 'CHAIN') unlocked.add('chain_clear');
      if ((r.surgeWave || 0) >= 4) unlocked.add('surge_survivor');
    });
    if (clearedScenarios >= SCENARIO_CATALOG_IDS.length) unlocked.add('hsinchu_all_clear');

    return {
      starMatrix,
      earnedStars,
      maxStars: SCENARIO_CATALOG_IDS.length * roles.length * 3,
      badges: RESCUE_BADGES.map((b) => ({ ...b, unlocked: unlocked.has(b.id) })),
      unlockedCount: unlocked.size
    };
  },

  exportCsv(records) {
    const headers = [
      '演練時間',
      '學員代號',
      '擔任職位',
      '事故情境',
      '難度',
      '等第',
      '綜合應變指數(0-100)',
      '原始總分',
      '檢傷精準度',
      '救命處置力',
      '黃金後送時效',
      '醫院與車力控管',
      '存活保護力',
      '可避免死亡數',
      '檢討備註'
    ];
    const rows = records.map((r) => [
      r.displayTime,
      r.player,
      r.role,
      r.scenarioTitle,
      r.difficulty,
      r.grade,
      r.mastery,
      r.rawScore,
      r.dimensions?.triage ?? '',
      r.dimensions?.treatment ?? '',
      r.dimensions?.evacuation ?? '',
      r.dimensions?.resource ?? '',
      r.dimensions?.survival ?? '',
      r.avoidableDeaths ?? 0,
      `"${(r.notes || []).join('；').replaceAll('"', '""')}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `AllHazards_演練檢討紀錄_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
};

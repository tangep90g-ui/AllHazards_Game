/**
 * Unified Clear Taiwanese MCI Terminology & Copy Dictionary
 * Art style ('realistic' | 'clay') controls the 3D scene & visual theme,
 * while gameplay terminology stays crisp, consistent, and instantly readable.
 */

export const ROLES_ORDER = ['TRIAGE', 'TREATMENT', 'TRANSPORT', 'COMMANDER'];

const UNIFIED_COPY = {
  appTitle: 'ALLHAZARDS 大新竹 3D 災害應變模擬',
  roles: {
    sectionTitle: '選擇出勤職位（其餘由 AI 小隊協作）',
    TRIAGE: {
      name: '檢傷官',
      eng: 'TRIAGE',
      badge: '推薦',
      tagline: 'START 四步快判分色、暢通呼吸道與止血帶',
      aiNote: 'AI 處置與救護車將依你的分色順序搶救後送'
    },
    TREATMENT: {
      name: '處置官',
      eng: 'TREATMENT',
      badge: '搶救',
      tagline: '派 EMT 與急救包穩定重傷、攔截休克惡化',
      aiNote: 'AI 檢傷組持續送入傷患；穩定後 AI 自動上車後送'
    },
    TRANSPORT: {
      name: '後送官',
      eng: 'TRANSPORT',
      badge: '分流',
      tagline: '控管車人連動、黃綠共乘與五院病床分流',
      aiNote: 'AI 持續將傷患推送至四色地墊等待派車後送'
    },
    COMMANDER: {
      name: '指揮官',
      eng: 'COMMANDER',
      badge: '控場',
      tagline: '劃設救護分區、調撥三組人力與決策突發危機',
      aiNote: '全場 AI 檢傷／處置／後送小隊依你的配比運作'
    }
  },
  sizeup: {
    title: '現場安全分區劃設',
    subtitle: '點擊地圖依冷／暖／熱區配置救護設施',
    coldZone: '冷區（安全外圍）',
    warmZone: '暖區（緩衝地帶）',
    hotZone: '熱區（事故核心）',
    confirmBtn: '確認部署，進入現場指揮',
    tokens: {
      action_icp: { name: '指揮站 ICP', hint: '建議設於冷區' },
      action_setup_treatment: { name: '急救處置區', hint: '建議設於暖區' },
      action_setup_staging: { name: '救護車集結區', hint: '建議設於冷區' }
    }
  },
  dispatch: {
    badge: '大新竹 MCI 緊急派遣',
    locationLabel: '案發位置',
    reportLabel: '現場報案摘要',
    suggestionLabel: '應變提示',
    difficultyLabel: '難度',
    modeLabel: '關卡',
    standardMode: '隨機實戰',
    dailyMode: '📅 今日挑戰',
    quickStartBtn: (roleName) => `以【${roleName}】立即進入現場`
  },
  difficulties: {
    train: { label: '訓練', desc: '節奏寬裕' },
    combat: { label: '實戰', desc: '標準壓力' },
    nightmare: { label: '惡夢', desc: '極限搶救' }
  },
  pipeline: {
    untriaged: '待檢傷',
    treating: '待穩定',
    waitingTransport: '待後送',
    evacuated: '已後送'
  },
  hud: {
    comboPrefix: '連擊',
    manualBtn: '說明',
    megaphoneBtn: '擴音疏散',
    searchMoreBtn: '推進搜索下一波 (+80)',
    placementPrompt: (title) => `請點擊 3D 地面設置【${title}】`
  },
  actions: {
    action_megaphone: {
      title: '擴音器：呼叫可行走輕傷集中',
      desc: '引導能行走傷患移往綠區並標記輕傷。'
    },
    action_icp: {
      title: '建立前進指揮所 (ICP)',
      desc: '設於冷區外圍可提升全隊協作效率 (+250)。'
    },
    action_setup_treatment: {
      title: '劃定急救處置區',
      desc: '設於暖區緩衝帶可加速紅黃傷穩定 (+250)。'
    },
    action_setup_staging: {
      title: '劃定車輛集結區',
      desc: '設於冷區出入口可加快救護車周轉 (+250)。'
    },
    action_request_als: {
      title: '呼叫竹縣／苗栗跨轄支援',
      desc: '增援救護車與現場救護員人力。'
    },
    action_hospital_comms: {
      title: '通報責任醫院啟動 333 擴床',
      desc: '大新竹責任醫院立即擴充紅黃傷收治床位。'
    }
  },
  triage: {
    headerIdle: 'START 檢傷分類',
    headerPatient: (id) => `傷患 #${id}`,
    emptyPrompt: '目前現場傷患皆已檢傷！可點擊搜索下一波受困傷患。',
    nextUntriagedBtn: '下一位待檢傷 →',
    reTriageBadge: '已掛牌（可重判）',
    deterioratedBadge: '⚠️ 休克惡化！請改掛紅區',
    steps: [
      { key: 'walk', short: '1.行走', title: '1. 行走能力', question: '能否自行行走？' },
      { key: 'resp', short: '2.呼吸', title: '2. 呼吸頻率', question: '有無呼吸／是否 >30 次/分' },
      { key: 'crt', short: '3.循環', title: '3. 循環灌流 (CRT)', question: '微血管充填是否 >2 秒' },
      { key: 'mental', short: '4.意識', title: '4. 意識反應', question: '能否遵從簡單指令？' }
    ],
    showRuleTips: true,
    lsiAirwayBtn: '🫁 暢通呼吸道',
    lsiAirwayDoneOpen: '✓ 恢復呼吸（判紅）',
    lsiAirwayDoneApnea: '✗ 仍無呼吸（判黑）',
    lsiTourniquetBtn: '🩸 綁止血帶',
    lsiTourniquetDone: '✓ 已止血',
    swipeHint: '點擊四色地墊分類，或直接點擊 3D 傷患切換',
    tags: [
      { color: 'red', code: '紅', label: '危急', sub: '第一優先' },
      { color: 'yellow', code: '黃', label: '緊急', sub: '第二優先' },
      { color: 'green', code: '綠', label: '輕傷', sub: '第三優先' },
      { color: 'black', code: '黑', label: '死亡', sub: '不後送' }
    ]
  },
  treatment: {
    title: '急救處置區',
    staffTitle: '救護人力',
    fluidSkillBtn: '💧 急救包 (+30% HP)',
    callNextWaveBtn: '⚡ 呼叫下一波傷患',
    upgradeRedBtn: '🔄 惡化改掛紅區 (+150)',
    queueTitle: (n) => `待穩定重傷 (${n})`,
    emptyQueue: '目前紅黃區皆已穩定，等待新傷患送入...',
    stabilizedBadge: '✓ 已穩定，等待救護車接手後送',
    treatingBadge: (id) => `${id} 搶救中（點擊撤回）`,
    assignBtn: (emtType) => `派 ${emtType} 救護員穩定`,
    recallBtn: '撤回'
  },
  transport: {
    title: '後送調度與醫院分流',
    hospitalTitle: '點選責任醫院後派車',
    expandBedsBtn: '📞 醫院擴床',
    reqAmbBtn: '📻 叫跨轄支援',
    stagingTitle: (n) => `待送傷患 (${n})`,
    vehiclesTitle: '救護車隊',
    departBtn: (hospName) => `送往 ${hospName}`
  },
  commander: {
    allocTitle: '動態小隊調撥',
    groups: {
      triage: { name: '🔍 檢傷組', desc: '自動分類未檢傷者' },
      treatment: { name: '💉 處置組', desc: '止血穩定紅黃傷' },
      transport: { name: '🚑 後送組', desc: '上車分流送醫' }
    },
    crisisTitle: '🚨 突發危機決策'
  },
  aar: {
    title: '戰術任務復盤報告',
    kpis: {
      score: '綜合總分',
      accuracy: '檢傷正確率',
      firstRed: '首名紅傷送出',
      evacuated: '成功後送存活',
      avoidableDeaths: '可避免死亡'
    },
    mistakesTitle: 'START 檢傷與臨床決策復盤',
    perfectText: '表現優異！本局無檢傷誤判紀錄。',
    switchRoleTitle: '同一場事故・換個職位再挑戰：',
    newGameBtn: '🚨 返回派遣中心'
  }
};

export const COPY = {
  realistic: {
    ...UNIFIED_COPY,
    editionName: '台灣微縮實景'
  },
  clay: {
    ...UNIFIED_COPY,
    editionName: '微縮公仔黏土'
  },
  // Legacy aliases just in case any external reference accesses COPY.pro / COPY.public
  pro: {
    ...UNIFIED_COPY,
    editionName: '台灣微縮實景'
  },
  public: {
    ...UNIFIED_COPY,
    editionName: '微縮公仔黏土'
  }
};

export function explainStartPath(patient) {
  const v = patient.vitals;
  const steps = [];

  const canWalk = v.mentalRaw === 'obedient_walking';
  steps.push({
    step: '1. 行走',
    value: canWalk ? '可自行行走' : '無法行走',
    decisive: canWalk,
    resultColor: canWalk ? 'green' : null,
    reason: canWalk ? 'START 第一步：能自行行走者直接歸為綠區輕傷 (MINOR)。' : null
  });
  if (canWalk) return steps;

  if (v.initialApnea || v.resp === 0) {
    const recovered = v.airwayOpened && v.resp > 0;
    const couldRecover = v.airwayObstruction && !v.airwayOpened;
    const isRed = recovered || couldRecover;
    steps.push({
      step: '2. 呼吸',
      value: recovered ? `暢通呼吸道後恢復 (${v.resp} 次/分)` : '無呼吸',
      decisive: true,
      resultColor: isRed ? 'red' : 'black',
      reason: couldRecover
        ? '初期無呼吸但屬呼吸道阻塞，應先執行「暢通呼吸道」，恢復呼吸即判紅區 (IMMEDIATE)！'
        : recovered
          ? '暢通呼吸道後恢復自發呼吸，依 START 準則直接判定紅區。'
          : '暢通呼吸道後仍無自發呼吸，依 START 準則判定黑區 (MORGUE)。'
    });
    return steps;
  }

  const fastResp = v.resp > 30;
  steps.push({
    step: '2. 呼吸',
    value: `${v.resp} 次/分`,
    decisive: fastResp,
    resultColor: fastResp ? 'red' : null,
    reason: fastResp ? `呼吸頻率 ${v.resp} 次/分 (> 30 次/分)，呼吸窘迫直接判為紅區。` : null
  });
  if (fastResp) return steps;

  const crtVal = v.initialCrt ?? v.crt;
  const badCrt = crtVal > 2.0 || crtVal === 0;
  steps.push({
    step: '3. 循環',
    value: `CRT ${crtVal} 秒`,
    decisive: badCrt,
    resultColor: badCrt ? 'red' : null,
    reason: badCrt ? `微血管充填時間 ${crtVal} 秒 (> 2.0 秒)，休克／大出血應直接判紅區。` : null
  });
  if (badCrt) return steps;

  const badMental = v.mentalRaw === 'unconscious' || v.mentalRaw === 'confused_immobile';
  steps.push({
    step: '4. 意識',
    value: badMental ? '無法遵從指令' : '清醒可遵從指令',
    decisive: true,
    resultColor: badMental ? 'red' : 'yellow',
    reason: badMental
      ? '無法遵從簡單指令（意識混亂或昏迷），依 START 第四步判紅區。'
      : '呼吸、循環、意識皆正常但無法行走，依 START 判黃區 (DELAYED)。'
  });
  return steps;
}

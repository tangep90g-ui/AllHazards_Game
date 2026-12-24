/**
 * Dual Terminology & UI Copy Dictionary (4 Playable ICS Roles Edition)
 * - pro:    專業戰術混搭版 (EMT / Paramedic / ICS Command terminology)
 * - public: 民眾白話推廣版 (Plain-language citizen education with micro-tips)
 */

export const ROLES_ORDER = ['TRIAGE', 'TREATMENT', 'TRANSPORT', 'COMMANDER'];

export const COPY = {
  pro: {
    editionName: '專業戰術混搭版',
    appTitle: 'ALLHAZARDS 大量傷病患模擬',
    roles: {
      sectionTitle: '選擇本局擔任職位（單一專精畫面・其餘由 AI 隊友協作）',
      TRIAGE: {
        name: '檢傷官',
        eng: 'TRIAGE OFFICER',
        badge: '推薦首選',
        tagline: '極速評估 START 生命徵象、暢通呼吸道與止血帶',
        aiNote: 'AI 處置組與救護車將依你掛的傷票順序自動搶救後送'
      },
      TREATMENT: {
        name: '處置官',
        eng: 'TREATMENT OFFICER',
        badge: '搶救微操',
        tagline: '分配 ALS/BLS 與急救包穩定重傷，攔截誤判與惡化休克',
        aiNote: 'AI 檢傷組持續送入傷患（小心夾帶菜鳥誤判！）；穩定後 AI 自動送醫'
      },
      TRANSPORT: {
        name: '後送官',
        eng: 'TRANSPORT OFFICER',
        badge: '分流策略',
        tagline: '配對 ALS/BLS 救護車與責任醫院專科床位，避免單院塞爆',
        aiNote: 'AI 檢傷與處置組持續將紅黃綠傷患推送至集結上車區'
      },
      COMMANDER: {
        name: '現場指揮官',
        eng: 'INCIDENT COMMANDER',
        badge: '全局控場',
        tagline: '劃設冷暖熱區、動態調撥三組救護人力並決策現場突發危機',
        aiNote: '全場 AI 檢傷／處置／後送小隊將依你的人力配比自動運作'
      }
    },
    dispatch: {
      badge: '高優先級大量傷病患派遣 (MCI DISPATCH)',
      locationLabel: '案發位置',
      reportLabel: '勤務中心報案摘要',
      suggestionLabel: '戰術重點提示',
      difficultyLabel: '推演難度',
      modeLabel: '挑戰種子',
      standardMode: '隨機實戰',
      dailyMode: '📅 今日挑戰',
      quickStartBtn: (roleName) => `以【${roleName}】身分立即出勤`
    },
    difficulties: {
      train: { label: '訓練', desc: '時間充裕・惡化較慢' },
      combat: { label: '實戰', desc: '標準 MCI 傷情與惡化' },
      nightmare: { label: '惡夢', desc: '大量重傷・快速休克' }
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
      megaphoneBtn: '📢 擴音器疏散輕傷',
      searchMoreBtn: '⚡ 推進熱區搜索受困傷患 (+80)',
      placementPrompt: (title) => `請點擊地圖安全分區設置【${title}】`
    },
    actions: {
      action_megaphone: {
        title: '擴音器：呼叫可行走輕傷集中',
        desc: '引導能行走傷患自行移往安全區並標記綠傷。'
      },
      action_icp: {
        title: '建立現場指揮站 (ICP)',
        desc: '設於冷區外圍可提升全隊協作效率 (+250)。'
      },
      action_setup_treatment: {
        title: '劃定傷患處置區 (Treatment)',
        desc: '設於暖區緩衝帶可加速紅黃傷穩定 (+250)。'
      },
      action_setup_staging: {
        title: '劃定車輛集結區 (Staging)',
        desc: '設於冷區出入口可加快救護車周轉 (+250)。'
      },
      action_request_als: {
        title: '申請 ALS 救護車與人力增援',
        desc: '新增支援救護車與現場救護小隊人力。'
      },
      action_hospital_comms: {
        title: '通報責任醫院啟動 333 動員',
        desc: '周邊急救責任醫院立即擴充紅黃傷收治床位。'
      }
    },
    triage: {
      headerIdle: '熱區 START / 10s TST 檢傷連線',
      headerPatient: (id) => `傷票評估 — 病患 #${id}`,
      emptyPrompt: '目前視野內傷患皆已掛牌！可推進搜索下一波受困者，或點擊上方惡化警示病患重行檢傷。',
      nextUntriagedBtn: '檢傷下一位待評估病患 →',
      reTriageBadge: '已掛牌（可重行檢傷修正）',
      deterioratedBadge: '⚠️ 休克惡化！請重行檢傷改掛紅牌',
      steps: [
        { key: 'walk', short: '1.行走', title: 'STEP 1 — 行動能力評估', question: '病患能否自行行走？' },
        { key: 'resp', short: '2.呼吸', title: 'STEP 2 — 呼吸道與呼吸頻率', question: '自發性呼吸與每分鐘次數' },
        { key: 'crt', short: '3.循環', title: 'STEP 3 — 微血管充填 (CRT)', question: '末梢灌流與大出血評估' },
        { key: 'mental', short: '4.意識', title: 'STEP 4 — 意識狀態', question: '能否聽從簡單指令？' }
      ],
      showRuleTips: false,
      lsiAirwayBtn: '🫁 暢通呼吸道 (壓額抬下巴)',
      lsiAirwayDoneOpen: '✓ 暢通後恢復自發呼吸！（應判紅傷）',
      lsiAirwayDoneApnea: '✗ 暢通呼吸道後仍無呼吸（應判黑傷）',
      lsiTourniquetBtn: '🩸 施作止血帶 (控制大出血)',
      lsiTourniquetDone: '✓ 已上止血帶控制致命出血',
      swipeHint: '滑動卡片快判：↑ 紅傷 ｜ ← 黃傷 ｜ → 綠傷 ｜ ↓ 黑傷，或點擊下方傷票',
      tags: [
        { color: 'red', code: 'I', label: '極危險', sub: 'IMMEDIATE' },
        { color: 'yellow', code: 'II', label: '危險', sub: 'DELAYED' },
        { color: 'green', code: 'III', label: '輕傷', sub: 'MINOR' },
        { color: 'black', code: '○', label: '死亡', sub: 'MORGUE' }
      ]
    },
    treatment: {
      title: '急救處置帳篷工作台 (TREATMENT BAY)',
      staffTitle: '待命救護人力',
      fluidSkillBtn: '💧 快速輸液／給氧急救包',
      callNextWaveBtn: '⚡ 請搜救組送入下一批傷患',
      upgradeRedBtn: '🔄 發現危急徵象！改掛紅傷 (+150)',
      queueTitle: (n) => `帳篷內待穩定傷患 (${n})`,
      emptyQueue: '帳篷內暫無待處置重傷患，AI 檢傷組正持續搜索送入...',
      stabilizedBadge: '✓ 已穩定！AI 後送組接手送醫中...',
      treatingBadge: (id) => `${id} 持續急救穩定中...`,
      assignBtn: (emtType) => `指派 ${emtType} 介入穩定`,
      recallBtn: '撤回'
    },
    transport: {
      title: '後送集結道與責任醫院看板',
      hospitalTitle: '點選目標醫院（留意重傷床位與專科加成）',
      expandBedsBtn: '📞 通報醫院擴充床位',
      reqAmbBtn: '🚑 申請支援救護車',
      stagingTitle: (n) => `待上車傷患佇列 (${n} — 優先清運紅/黃傷)`,
      vehiclesTitle: '集結區救護車（ALS 護送紅傷有加成／BLS 可載 2 名黃綠傷）',
      departBtn: (hospName) => `發車送往 ${hospName}`
    },
    commander: {
      allocTitle: '動態人力調撥（依現場瓶頸即時增減各組小隊數）',
      groups: {
        triage: { name: '🔍 檢傷搜救組', desc: '自動搜索並標記未檢傷病患' },
        treatment: { name: '💉 急救處置組', desc: '自動止血並穩定紅黃傷生命徵象' },
        transport: { name: '🚑 後送調度組', desc: '自動裝載傷患並分流送往醫院' }
      },
      crisisTitle: '🚨 現場突發危機決策（請立即下達指揮官命令）'
    },
    aar: {
      title: '任務復盤報告 (AFTER-ACTION REPORT)',
      kpis: {
        score: '職位總評分',
        accuracy: '最終檢傷正確率',
        firstRed: '首位紅傷離場',
        evacuated: '成功後送存活',
        avoidableDeaths: '可避免死亡'
      },
      mistakesTitle: 'START 流程圖與臨床決策復盤',
      perfectText: '表現優異！本局無檢傷誤判紀錄。',
      switchRoleTitle: '同一場事故・換個職位體驗截然不同的玩法：',
      newGameBtn: '🚨 返回派遣中心（新任務）'
    }
  },

  public: {
    editionName: '民眾白話推廣版',
    appTitle: '全民災害救援小英雄',
    roles: {
      sectionTitle: '選一個你想扮演的救援角色！（單一畫面超好上手・其他由電腦隊友幫忙）',
      TRIAGE: {
        name: '傷勢檢查員',
        eng: '檢查貼牌',
        badge: '新手最推薦',
        tagline: '用 4 個簡單問題幫傷患貼上紅、黃、綠、黑貼紙，幫大流血的人綁止血帶！',
        aiNote: '你貼好顏色後，電腦救護隊友就會照你的貼紙順序自動救人送醫喔！'
      },
      TREATMENT: {
        name: '急救照顧員',
        eng: '帳篷搶救',
        badge: '刺激搶救',
        tagline: '在救護帳篷裡幫重傷的人止血、戴氧氣罩、派救護員照顧，抓出狀況變差的人！',
        aiNote: '隊友會一直把傷患抬進帳篷；你把他們照顧穩定後，救護車就會自動接走！'
      },
      TRANSPORT: {
        name: '救護車調度員',
        eng: '選院送醫',
        badge: '動腦分流',
        tagline: '安排紅牌、黃牌傷患上救護車，挑選還有空病床的大醫院出發送醫！',
        aiNote: '隊友會把檢查好的傷患送到上車區等你安排救護車！'
      },
      COMMANDER: {
        name: '現場總隊長',
        eng: '全局指揮',
        badge: '策略控場',
        tagline: '擺放安全救護帳篷、調派小隊人數去解決塞車，並在餘震或濃煙來襲時下達命令！',
        aiNote: '全場三組救護小隊都會聽你的指揮在地圖上自動救人！'
      }
    },
    dispatch: {
      badge: '緊急災害救援出動！',
      locationLabel: '事故地點',
      reportLabel: '現場狀況回報',
      suggestionLabel: '過關小撇步',
      difficultyLabel: '遊戲難度',
      modeLabel: '關卡模式',
      standardMode: '隨機任務',
      dailyMode: '📅 每日挑戰',
      quickStartBtn: (roleName) => `扮演【${roleName}】出發救人！`
    },
    difficulties: {
      train: { label: '新手入門', desc: '時間充裕・輕鬆學' },
      combat: { label: '標準挑戰', desc: '真實時間壓力' },
      nightmare: { label: '極限救援', desc: '重傷多・超刺激' }
    },
    pipeline: {
      untriaged: '等你檢查',
      treating: '急救照顧中',
      waitingTransport: '等救護車',
      evacuated: '已送醫院'
    },
    hud: {
      comboPrefix: '連擊',
      manualBtn: '玩法',
      megaphoneBtn: '📣 大聲廣播集合輕傷',
      searchMoreBtn: '⚡ 去找下一批受困民眾 (+80)',
      placementPrompt: (title) => `請點地圖外圍安全區放【${title}】`
    },
    actions: {
      action_megaphone: {
        title: '📣 大聲廣播：請能走的人過來',
        desc: '能自己走過來的人會自動貼上「綠牌輕傷」！'
      },
      action_icp: {
        title: '⛺ 設立指揮帳篷',
        desc: '放在最外圍安全區，讓全隊救人更快 (+250)。'
      },
      action_setup_treatment: {
        title: '❤️‍🩹 設立急救照顧區',
        desc: '放在黃色緩衝區，加快照顧重傷速度 (+250)。'
      },
      action_setup_staging: {
        title: '🅿️ 規劃救護車上車區',
        desc: '放在外圍安全區，讓救護車進出不塞車 (+250)。'
      },
      action_request_als: {
        title: '🚑 呼叫更多救護車與幫手',
        desc: '總部馬上加派高級救護車與救護小隊！'
      },
      action_hospital_comms: {
        title: '🏥 打電話請大醫院加開病床',
        desc: '附近醫院馬上空出更多重傷病床！'
      }
    },
    triage: {
      headerIdle: '傷患檢查小幫手',
      headerPatient: (id) => `檢查傷患 #${id}`,
      emptyPrompt: '目前看到的傷患都貼好牌子囉！可以點下方按鈕去找下一批受困民眾！',
      nextUntriagedBtn: '檢查下一位傷患 →',
      reTriageBadge: '已貼牌（可重貼修正）',
      deterioratedBadge: '⚠️ 他狀況惡化了！快重貼成紅牌！',
      steps: [
        { key: 'walk', short: '走得動？', title: '第 1 步 — 他自己走得動嗎？', question: '能自己走路的人，代表暫時沒有生命危險' },
        { key: 'resp', short: '有呼吸？', title: '第 2 步 — 有在呼吸嗎？一分鐘幾次？', question: '看胸口起伏（超過 30 次代表太喘有危險！）' },
        { key: 'crt', short: '回血速度', title: '第 3 步 — 按壓指甲，顏色多久恢復？', question: '檢查血液循環（超過 2 秒代表失血休克危險！）' },
        { key: 'mental', short: '聽得懂？', title: '第 4 步 — 叫他握握手，聽得懂嗎？', question: '聽不懂或昏迷要馬上救；聽得懂但走不動就是黃牌' }
      ],
      showRuleTips: true,
      lsiAirwayBtn: '🫁 幫他抬下巴打開呼吸道！',
      lsiAirwayDoneOpen: '✓ 他恢復呼吸了！（屬於紅牌・馬上救）',
      lsiAirwayDoneApnea: '✗ 打開呼吸道還是沒呼吸（貼黑牌，先救其他人）',
      lsiTourniquetBtn: '🩹 快幫他綁止血帶止血！',
      lsiTourniquetDone: '✓ 已綁好止血帶，不再大量流血了！',
      swipeHint: '滑動卡片或點貼紙：↑ 馬上救 ｜ ← 可稍等 ｜ → 輕傷 ｜ ↓ 無生命跡象',
      tags: [
        { color: 'red', code: '紅', label: '馬上救', sub: '有生命危險' },
        { color: 'yellow', code: '黃', label: '可稍等', sub: '走不動但穩定' },
        { color: 'green', code: '綠', label: '輕傷', sub: '自己走得動' },
        { color: 'black', code: '黑', label: '無生命跡象', sub: '沒有呼吸' }
      ]
    },
    treatment: {
      title: '現場急救照顧帳篷',
      staffTitle: '可幫忙的救護員',
      fluidSkillBtn: '💧 緊急給氧／點滴急救包',
      callNextWaveBtn: '⚡ 請隊友抬下一批傷患進來',
      upgradeRedBtn: '🔄 他其實很危急！幫他換成紅牌 (+150)',
      queueTitle: (n) => `帳篷裡需要照顧的傷患 (${n})`,
      emptyQueue: '帳篷裡的人都照顧好囉！隊友正在外面找新的傷患...',
      stabilizedBadge: '✓ 穩定了！救護車隊友正在接他去醫院...',
      treatingBadge: (id) => `救護員 ${id} 正在全力照顧中...`,
      assignBtn: (emtType) => `派${emtType === 'ALS' ? '高級救護員' : '一般救護員'}照顧`,
      recallBtn: '換人'
    },
    transport: {
      title: '救護車上車道與醫院空床看板',
      hospitalTitle: '先選一家還有空病床的醫院（重傷要送大醫院喔！）',
      expandBedsBtn: '📞 打電話請醫院加床',
      reqAmbBtn: '🚑 呼叫支援救護車',
      stagingTitle: (n) => `排隊等上車的傷患 (${n} — 紅牌黃牌要先上車！)`,
      vehiclesTitle: '現場救護車（高級車適合載紅牌重傷／一般車可一次載 2 人）',
      departBtn: (hospName) => `出發送去 ${hospName}！`
    },
    commander: {
      allocTitle: '調派救護小隊人數（哪裡塞車就把人派去哪裡！）',
      groups: {
        triage: { name: '🔍 傷勢檢查組', desc: '去現場把「?」傷患檢查分色' },
        treatment: { name: '❤️‍🩹 急救照顧組', desc: '幫紅牌、黃牌傷患止血穩定' },
        transport: { name: '🚑 送醫調度組', desc: '把傷患抬上救護車送去醫院' }
      },
      crisisTitle: '🚨 現場突發狀況！請總隊長馬上做決定：'
    },
    aar: {
      title: '救援任務成績單',
      kpis: {
        score: '救援總分',
        accuracy: '貼牌正確率',
        firstRed: '第一位重傷送醫',
        evacuated: '成功送醫人數',
        avoidableDeaths: '來不及救回'
      },
      mistakesTitle: '哪裡可以做得更好？（一步步看懂原因）',
      perfectText: '太神啦！你負責的傷患全部判斷正確！',
      switchRoleTitle: '同一場事故，換個角色玩玩看完全不同的任務：',
      newGameBtn: '🚑 回到總部挑戰新任務'
    }
  }
};

export function explainStartPath(patient, skin = 'pro') {
  const isPro = skin === 'pro';
  const v = patient.vitals;
  const steps = [];

  const canWalk = v.mentalRaw === 'obedient_walking';
  steps.push({
    step: isPro ? '1. 行走' : '1. 走得動？',
    value: canWalk ? (isPro ? '可行走' : '可以自己走') : (isPro ? '無法行走' : '走不動'),
    decisive: canWalk,
    resultColor: canWalk ? 'green' : null,
    reason: canWalk
      ? (isPro ? 'START 第一步：能自行行走者直接歸為綠傷 (MINOR)。' : '他自己走得動，第一步就可以直接貼「綠牌・輕傷」囉！')
      : null
  });
  if (canWalk) return steps;

  if (v.initialApnea || v.resp === 0) {
    const recovered = v.airwayOpened && v.resp > 0;
    const couldRecover = v.airwayObstruction && !v.airwayOpened;
    const isRed = recovered || couldRecover;
    steps.push({
      step: isPro ? '2. 呼吸' : '2. 有呼吸？',
      value: recovered
        ? (isPro ? `暢通呼吸道後恢復 (${v.resp}/分)` : `抬下巴後恢復呼吸 (${v.resp}次)`)
        : (isPro ? '無呼吸' : '沒有呼吸'),
      decisive: true,
      resultColor: isRed ? 'red' : 'black',
      reason: couldRecover
        ? (isPro
            ? '病患初期無呼吸但屬呼吸道阻塞，應先執行「暢通呼吸道」，恢復呼吸即為紅傷 (IMMEDIATE)！'
            : '他原本沒呼吸是因為呼吸道塞住了！要先點「抬下巴打開呼吸道」，恢復呼吸就要貼「紅牌・馬上救」！')
        : recovered
          ? (isPro ? '暢通呼吸道後恢復自發呼吸，依 START 準則應直接判定紅傷。' : '打開呼吸道後才恢復呼吸，代表非常危急，要貼「紅牌・馬上救」！')
          : (isPro ? '暢通呼吸道後仍無自發呼吸，依 START 準則判定黑傷 (MORGUE)。' : '打開呼吸道後還是沒有呼吸，在大量傷患現場需貼黑牌，把資源先留給還活著的重傷者。')
    });
    return steps;
  }

  const fastResp = v.resp > 30;
  steps.push({
    step: isPro ? '2. 呼吸' : '2. 有呼吸？',
    value: isPro ? `${v.resp} 次/分` : `每分鐘 ${v.resp} 次`,
    decisive: fastResp,
    resultColor: fastResp ? 'red' : null,
    reason: fastResp
      ? (isPro ? `呼吸頻率 ${v.resp} 次/分 (> 30 次/分)，呼吸窘迫應直接判為紅傷。` : `每分鐘呼吸 ${v.resp} 次（超過 30 次太急促了！），要直接貼「紅牌・馬上救」！`)
      : null
  });
  if (fastResp) return steps;

  const crtVal = v.initialCrt ?? v.crt;
  const badCrt = crtVal > 2.0 || crtVal === 0;
  steps.push({
    step: isPro ? '3. 循環' : '3. 回血速度',
    value: isPro ? `CRT ${crtVal} 秒` : `回血 ${crtVal} 秒`,
    decisive: badCrt,
    resultColor: badCrt ? 'red' : null,
    reason: badCrt
      ? (isPro ? `微血管充填時間 ${crtVal} 秒 (> 2.0 秒)，顯示循環休克／大出血，應直接判為紅傷。` : `按壓指甲回血要 ${crtVal} 秒（超過 2 秒代表失血休克危險！），要貼「紅牌・馬上救」！`)
      : null
  });
  if (badCrt) return steps;

  const badMental = v.mentalRaw === 'unconscious' || v.mentalRaw === 'confused_immobile';
  steps.push({
    step: isPro ? '4. 意識' : '4. 聽得懂？',
    value: badMental ? (isPro ? '無法遵從指令' : '意識不清／聽不懂') : (isPro ? '清醒可遵從指令' : '清醒聽得懂指令'),
    decisive: true,
    resultColor: badMental ? 'red' : 'yellow',
    reason: badMental
      ? (isPro ? '無法遵從簡單指令（意識混亂或昏迷），依 START 第四步判為紅傷。' : '叫他沒反應或聽不懂指令，代表腦部有危險，要貼「紅牌・馬上救」！')
      : (isPro ? '呼吸、循環、意識皆正常但無法行走，依 START 判為黃傷 (DELAYED)。' : '雖然走不動，但呼吸、回血、意識都正常，貼「黃牌・可稍等」最正確！')
  });
  return steps;
}

/**
 * Greater Hsinchu Real-World Macro Site Definitions & Validated 15 Wind/Weather Presets
 * For Commander Mode (CSCATTT x CCIO Two-Phase Architecture)
 *
 * Coordinate space: percentage (x: 0..100 West->East, y: 0..100 North->South)
 * mapped 1:1 onto both the high-res Hsinchu aerial photography AND the Google-Maps-style
 * hidden-building vector schematic layer!
 */

export function getWindCompassLabel(deg) {
  const d = ((deg % 360) + 360) % 360;
  const dirs = ['北風 N', '東北風 NE', '東風 E', '東南風 SE', '南風 S', '西南風 SW', '西風 W', '西北風 NW'];
  return dirs[Math.round(d / 45) % 8];
}

/**
 * Downwind unit vector in map-percentage coordinates (+X = East, +Y = South)
 * windFromDeg: meteorological bearing wind blows FROM (0 = North -> blows South +Y)
 */
export function getDownwindVectorPct(windFromDeg) {
  const toDeg = (windFromDeg + 180) % 360;
  const rad = (toDeg * Math.PI) / 180;
  return {
    dx: Math.sin(rad),
    dy: -Math.cos(rad)
  };
}

export function isPointInPlume(px, py, hazard, windFromDeg, halfAngleDeg = 28, lengthPct = 56) {
  const vx = px - hazard.x;
  const vy = py - hazard.y;
  const dist = Math.hypot(vx, vy);
  if (dist < 0.5 || dist > lengthPct) return false;
  const { dx, dy } = getDownwindVectorPct(windFromDeg);
  const dot = Math.max(-1, Math.min(1, (vx / dist) * dx + (vy / dist) * dy));
  const angleDeg = (Math.acos(dot) * 180) / Math.PI;
  return angleDeg <= halfAngleDeg;
}

/**
 * Evaluate a Commander station placement on the macro aerial map against real-time
 * hot-zone radius, wind plume cone, and clinical carry distance.
 */
export function evaluateMacroPlacement(site, facilityKey, pt, windFromDeg, preset) {
  const hx = site.hazard.x;
  const hy = site.hazard.y;
  const distPct = Math.hypot(pt.x - hx, pt.y - hy);
  const inHot = distPct <= site.hotRadiusPct;
  const inPlume = isPointInPlume(
    pt.x,
    pt.y,
    site.hazard,
    windFromDeg,
    preset?.plumeHalfAngleDeg ?? 28,
    preset?.plumeLengthPct ?? 56
  );

  let zone = 'cold';
  if (inHot) zone = 'hot';
  else if (distPct <= site.warmRadiusPct) zone = 'warm';

  let optimal = false;
  let danger = false;
  let reason = '';

  if (facilityKey === 'icp') {
    if (inHot) {
      danger = true;
      reason = '誤設於高危害熱區核心內（嚴重安全違規）';
    } else if (inPlume) {
      danger = true;
      reason = '位於濃煙／毒氣下風擴散錐內（違反上風原則）';
    } else if (zone === 'cold') {
      optimal = true;
      reason = '設於上風冷區且具全場視野（最佳 ICS 位置）';
    } else {
      reason = '位於上風暖區，可用但建議退至外圍冷區更安全';
    }
  } else if (facilityKey === 'treatment') {
    if (inHot) {
      danger = true;
      reason = '醫療處置區誤入熱區，傷患與救護員面臨二次危害';
    } else if (inPlume) {
      danger = true;
      reason = '醫療處置區落入下風煙霧／毒氣區，影響處置並加速惡化';
    } else if (distPct <= site.warmRadiusPct + 12) {
      optimal = true;
      reason = '設於上風安全緩衝帶，兼顧安全與短距離搬運';
    } else {
      reason = '安全但距離熱區偏遠，會拉長傷患搬運時間';
    }
  } else if (facilityKey === 'decon') {
    if (inHot) {
      danger = true;
      reason = '除污站過近熱區，易遭二次危害';
    } else if (inPlume) {
      danger = true;
      reason = '除污站設於下風處，除污人員與傷患持續暴露';
    } else if (distPct <= site.warmRadiusPct + 6) {
      optimal = true;
      reason = '設於熱區與處置區間之上風／側風緩衝帶（標準除污動線）';
    } else {
      reason = '除污站距離熱區過遠，污染傷患長距離移動增加擴散風險';
    }
  } else if (facilityKey === 'staging') {
    if (inHot) {
      danger = true;
      reason = '救護車集結區誤入熱區，有車輛受困風險';
    } else if (inPlume) {
      danger = true;
      reason = '集結區位於下風煙霧帶，影響車輛進出視野與安全';
    } else if (zone === 'cold') {
      optimal = true;
      reason = '設於外圍冷區幹道旁，利於救護車單向進出場';
    } else {
      reason = '集結區較靠近內圈，可能與處置區動線交織';
    }
  }

  return {
    x: Math.round(pt.x * 10) / 10,
    y: Math.round(pt.y * 10) / 10,
    distPct: Math.round(distPct * 10) / 10,
    inHot,
    inPlume,
    zone,
    optimal,
    danger,
    reason
  };
}

export const COMMANDER_SITES = {
  scenario_collapse: {
    id: 'scenario_collapse',
    siteName: '新竹市東區・光復路二段 × 忠孝路口',
    shortSite: '光復路二段 × 忠孝路',
    aerialImage: '/maps/site_collapse.jpg',
    aspect: '16 / 9',
    requiresDecon: false,
    expectedHazardType: 'collapse',
    expectedScale: 'mci_10_20',
    briefing119:
      '光復路二段商住大樓低樓層瓦斯氣爆外牆崩塌，北側車道堆滿碎石並冒出濃煙；光復、三民分隊 91/92 剛抵外圍待命，目視逾 10 名民眾受困。西側緊鄰馬偕綠園道，距新竹馬偕醫院車程約 3 分鐘。',
    hazard: { x: 50, y: 44 },
    hotRadiusPct: 16,
    warmRadiusPct: 33,
    roadLabels: [
      { x: 22, y: 63, text: '← 光復路二段（西往馬偕3分・臺大4分）' },
      { x: 80, y: 63, text: '光復路二段（東往清大／竹科）→' },
      { x: 31, y: 14, text: '忠孝路（北往公道五）↑' },
      { x: 78, y: 23, text: '水源街' }
    ],
    landmarkLabels: [
      { x: 50, y: 43, text: '★ 氣爆崩塌大樓（熱區）', kind: 'hazard' },
      { x: 14, y: 31, text: '馬偕綠園道／公園腹地', kind: 'park' },
      { x: 89, y: 35, text: '東側商業停車空地', kind: 'lot' },
      { x: 30, y: 82, text: '忠孝路南側緩衝道', kind: 'lot' }
    ],
    schematic: {
      parks: [
        { x: 1, y: 2, w: 24, h: 49 }
      ],
      lots: [
        { x: 81, y: 14, w: 18, h: 35 }
      ],
      buildings: [
        { x: 35, y: 2, w: 41, h: 47 },
        { x: 1, y: 74, w: 25, h: 24 },
        { x: 35, y: 74, w: 41, h: 24 },
        { x: 82, y: 74, w: 17, h: 24 }
      ],
      roads: [
        { x: 0, y: 52, w: 100, h: 20, axis: 'h' },
        { x: 27, y: 0, w: 7, h: 100, axis: 'v' },
        { x: 77, y: 0, w: 4, h: 100, axis: 'v' }
      ]
    },
    presets: [
      {
        code: 'A',
        label: '九降風・東北強風',
        windFromDeg: 45,
        windSpeedMs: 11,
        phase2WindFromDeg: 95,
        plumeHalfAngleDeg: 26,
        plumeLengthPct: 58,
        phase1Hint: '東北強風將崩塌粉塵與濃煙吹向西南側忠孝路與光復路西段。',
        phase2ShiftBrief: '風向轉為偏東強風，煙塵改吹向西北側「馬偕綠園道」！'
      },
      {
        code: 'B',
        label: '夏季西南氣流',
        windFromDeg: 225,
        windSpeedMs: 6,
        phase2WindFromDeg: 315,
        plumeHalfAngleDeg: 31,
        plumeLengthPct: 50,
        phase1Hint: '西南風將濃煙帶往東北高空，南側與西側街區初期相對安全。',
        phase2ShiftBrief: '鋒面過境轉西北風，濃煙改向東南側「光復路東向與商業空地」飄散！'
      },
      {
        code: 'C',
        label: '西北微風・鋒面轉向',
        windFromDeg: 315,
        windSpeedMs: 4,
        phase2WindFromDeg: 135,
        plumeHalfAngleDeg: 31,
        plumeLengthPct: 48,
        phase1Hint: '西北風將煙塵帶向東南商業空地，西北馬偕綠園道位於上風。',
        phase2ShiftBrief: '風向反轉東南風，煙塵改襲西北「馬偕綠園道」！'
      }
    ]
  },

  scenario_train: {
    id: 'scenario_train',
    siteName: '新竹市東區・千甲車站南側 × 公道五路一段',
    shortSite: '千甲車站 × 公道五路',
    aerialImage: '/maps/site_train.jpg',
    aspect: '16 / 9',
    requiresDecon: false,
    expectedHazardType: 'train',
    expectedScale: 'mci_10_20',
    briefing119:
      '臺鐵六家線區間列車於千甲車站高架段出軌傾斜，第 3 車廂電線短路冒煙；埔頂、金山分隊 91/92 抵達公道五路側，站前平面停車場開闊，東接經國大橋直通竹北東元醫院。',
    hazard: { x: 50, y: 39 },
    hotRadiusPct: 16,
    warmRadiusPct: 33,
    roadLabels: [
      { x: 21, y: 65, text: '← 公道五路一段（西往馬偕／臺大）' },
      { x: 77, y: 65, text: '公道五路一段（東往竹中）→' },
      { x: 82, y: 86, text: '經國大橋匝道 ↗（往竹北東元6分）' }
    ],
    landmarkLabels: [
      { x: 50, y: 36, text: '★ 六家線出軌列車（第3車廂冒煙）', kind: 'hazard' },
      { x: 50, y: 51, text: '臺鐵千甲車站', kind: 'special' },
      { x: 42, y: 86, text: '千甲站前平面停車場', kind: 'lot' },
      { x: 16, y: 24, text: '頭前溪南岸農田／空地', kind: 'park' },
      { x: 83, y: 24, text: '高架東側農路廣場', kind: 'park' }
    ],
    schematic: {
      parks: [
        { x: 1, y: 2, w: 98, h: 31 }
      ],
      lots: [
        { x: 26, y: 76, w: 30, h: 22 }
      ],
      buildings: [
        { x: 43, y: 46, w: 14, h: 10 },
        { x: 10, y: 78, w: 12, h: 20 },
        { x: 60, y: 76, w: 26, h: 22 }
      ],
      roads: [
        { x: 0, y: 35, w: 100, h: 9, axis: 'rail' },
        { x: 0, y: 58, w: 100, h: 16, axis: 'h' },
        { x: 18, y: 58, w: 7, h: 42, axis: 'v' }
      ]
    },
    presets: [
      {
        code: 'A',
        label: '頭前溪河谷東北強風',
        windFromDeg: 48,
        windSpeedMs: 12,
        phase2WindFromDeg: 5,
        plumeHalfAngleDeg: 26,
        plumeLengthPct: 58,
        phase1Hint: '河谷東北強風將車廂濃煙斜吹往西南側公道五路西段。',
        phase2ShiftBrief: '風向轉為正北風，濃煙直線吹入南側「千甲站前停車場」！'
      },
      {
        code: 'B',
        label: '河谷西南風',
        windFromDeg: 230,
        windSpeedMs: 7,
        phase2WindFromDeg: 320,
        plumeHalfAngleDeg: 30,
        plumeLengthPct: 52,
        phase1Hint: '西南風將濃煙帶往北側頭前溪農田，南側站前與公道五路安全。',
        phase2ShiftBrief: '風向轉西北風，濃煙改飄往東南「經國大橋匝道方向」！'
      },
      {
        code: 'C',
        label: '沿路東風',
        windFromDeg: 90,
        windSpeedMs: 8,
        phase2WindFromDeg: 265,
        plumeHalfAngleDeg: 28,
        plumeLengthPct: 54,
        phase1Hint: '強東風沿鐵道向西吹拂，西側路口煙霧濃厚。',
        phase2ShiftBrief: '河谷陣風轉偏西風，濃煙改吹東側高架廣場！'
      }
    ]
  },

  scenario_chemical: {
    id: 'scenario_chemical',
    siteName: '新竹科學園區・力行一路 × 園區二路口',
    shortSite: '竹科力行一路 × 園區二路',
    aerialImage: '/maps/site_chemical.jpg',
    aspect: '4 / 3',
    requiresDecon: true,
    expectedHazardType: 'hazmat',
    expectedScale: 'mci_10_20',
    briefing119:
      '竹科廠房反應槽氣爆並發生刺激性酸性氣體外洩，明顯黃白毒氣羽流隨風擴散！金山、明湖分隊與東側園區二路 119 號環境部化災隊已出動，請務必於上風／側風緩衝區設立「除污站（Decon）」避免二次污染！',
    hazard: { x: 59, y: 38 },
    hotRadiusPct: 17,
    warmRadiusPct: 35,
    roadLabels: [
      { x: 20, y: 67, text: '← 力行一路（西往國道／市區）' },
      { x: 83, y: 67, text: '力行一路（東往寶山）→' },
      { x: 50, y: 89, text: '園區二路（南往明湖／寶山）↓' }
    ],
    landmarkLabels: [
      { x: 59, y: 37, text: '★ 化工反應槽氣爆・毒氣羽流', kind: 'hazard' },
      { x: 12, y: 41, text: '西側廠區訪客停車場', kind: 'lot' },
      { x: 85, y: 12, text: '東北廠區大型停車場', kind: 'lot' },
      { x: 80, y: 46, text: '環境部化災隊（園區二路119號）', kind: 'special' },
      { x: 13, y: 16, text: '西北綠帶緩衝廣場', kind: 'park' }
    ],
    schematic: {
      parks: [
        { x: 1, y: 2, w: 17, h: 22 }
      ],
      lots: [
        { x: 2, y: 28, w: 16, h: 33 },
        { x: 79, y: 2, w: 20, h: 24 }
      ],
      buildings: [
        { x: 25, y: 2, w: 44, h: 22 },
        { x: 25, y: 26, w: 24, h: 31 },
        { x: 84, y: 34, w: 15, h: 28 },
        { x: 1, y: 80, w: 17, h: 18 },
        { x: 22, y: 80, w: 21, h: 18 },
        { x: 60, y: 80, w: 17, h: 18 },
        { x: 83, y: 80, w: 16, h: 18 }
      ],
      roads: [
        { x: 0, y: 62, w: 100, h: 10, axis: 'h' },
        { x: 46, y: 65, w: 7, h: 35, axis: 'v' },
        { x: 18, y: 0, w: 5, h: 100, axis: 'v' },
        { x: 73, y: 0, w: 5, h: 100, axis: 'v' }
      ]
    },
    presets: [
      {
        code: 'A',
        label: '竹科九降風・東北強風',
        windFromDeg: 45,
        windSpeedMs: 12,
        phase2WindFromDeg: 315,
        plumeHalfAngleDeg: 27,
        plumeLengthPct: 60,
        phase1Hint: '東北強風將毒氣羽流吹向西南力行一路西段，東／北側位於上風。',
        phase2ShiftBrief: '緊急氣象變化！風向轉西北風，毒氣羽流改吹向「東側化災隊前與東南大道」！'
      },
      {
        code: 'B',
        label: '夏季西南氣流',
        windFromDeg: 225,
        windSpeedMs: 7,
        phase2WindFromDeg: 135,
        plumeHalfAngleDeg: 30,
        plumeLengthPct: 56,
        phase1Hint: '西南風將毒氣帶往東北廠區停車場，西側與南側位於上風。',
        phase2ShiftBrief: '風向急轉東南風，毒氣改吹向「西北綠帶與西側廠區」！'
      },
      {
        code: 'C',
        label: '西北風・海陸風反轉',
        windFromDeg: 315,
        windSpeedMs: 6,
        phase2WindFromDeg: 140,
        plumeHalfAngleDeg: 30,
        plumeLengthPct: 56,
        phase1Hint: '西北風將毒氣吹向東側園區二路 119 號方向，西側停車場位於上風。',
        phase2ShiftBrief: '午後海陸風 180° 反轉為東南風，毒氣反撲西北與西側區域！'
      }
    ]
  },

  scenario_stadium: {
    id: 'scenario_stadium',
    siteName: '新竹市東區・新竹市立體育館（公園路295號 × 食品路）',
    shortSite: '新竹市立體育館 × 公園路',
    aerialImage: '/maps/site_stadium.jpg',
    aspect: '4 / 3',
    requiresDecon: false,
    expectedHazardType: 'stampede',
    expectedScale: 'mci_10_20',
    briefing119:
      '萬人活動散場於體育館南側階梯出口引發大規模推擠踩踏，多名民眾創傷性窒息；三民、竹光、中山分隊趕抵外圍，西側有露天平面停車場、東側為新竹公園百年大道，須立即規劃單向救護車通道！',
    hazard: { x: 40, y: 60 },
    hotRadiusPct: 14,
    warmRadiusPct: 31,
    roadLabels: [
      { x: 24, y: 90, text: '← 公園路（西往東大路・臺大4分）' },
      { x: 78, y: 89, text: '食品路（南往馬偕／國泰3分）→' }
    ],
    landmarkLabels: [
      { x: 48, y: 22, text: '新竹市立體育館（公園路295號）', kind: 'special' },
      { x: 38, y: 62, text: '★ 散場階梯出口推擠區（熱區）', kind: 'hazard' },
      { x: 14, y: 36, text: '體育館前露天停車場', kind: 'lot' },
      { x: 81, y: 44, text: '新竹公園百年大道廣場', kind: 'park' },
      { x: 83, y: 18, text: '新竹公園／動物園綠帶', kind: 'park' }
    ],
    schematic: {
      parks: [
        { x: 69, y: 2, w: 30, h: 74 }
      ],
      lots: [
        { x: 6, y: 8, w: 18, h: 55 }
      ],
      buildings: [
        { x: 27, y: 0, w: 41, h: 42 }
      ],
      roads: [
        { x: 0, y: 80, w: 100, h: 15, axis: 'h' },
        { x: 0, y: 0, w: 5, h: 85, axis: 'v' }
      ]
    },
    presets: [
      {
        code: 'A',
        label: '東北微風・公園路人潮推擠',
        windFromDeg: 45,
        windSpeedMs: 5,
        phase2WindFromDeg: 315,
        plumeHalfAngleDeg: 28,
        plumeLengthPct: 46,
        phase1Hint: '散場驚慌人潮往西南側公園路外溢，東側新竹公園大道相對通暢。',
        phase2ShiftBrief: '人潮與家屬車流改湧向東南側「食品路」造成動線受阻！'
      },
      {
        code: 'B',
        label: '西南微風・東側人潮外溢',
        windFromDeg: 240,
        windSpeedMs: 5,
        phase2WindFromDeg: 55,
        plumeHalfAngleDeg: 28,
        plumeLengthPct: 46,
        phase1Hint: '東側公園入口人潮聚集，西側露天停車場空間寬敞便於佈署。',
        phase2ShiftBrief: '媒體與家屬大量湧入西側「公園路與停車場口」，需警力管制！'
      },
      {
        code: 'C',
        label: '北風陰雨・濕滑踩踏',
        windFromDeg: 5,
        windSpeedMs: 7,
        phase2WindFromDeg: 130,
        plumeHalfAngleDeg: 28,
        plumeLengthPct: 46,
        phase1Hint: '北風夾帶陣雨吹向南側階梯口與公園路，需防低溫失溫。',
        phase2ShiftBrief: '陣雨風勢轉東南，改襲西北側停車場北緣！'
      }
    ]
  },

  scenario_pileup: {
    id: 'scenario_pileup',
    siteName: '國道三號南下 109K 香山交流道 × 台1線中華路六段',
    shortSite: '國道3號 109K 香山交流道',
    aerialImage: '/maps/site_pileup.jpg',
    aspect: '4 / 3',
    requiresDecon: false,
    expectedHazardType: 'pileup',
    expectedScale: 'mci_10_20',
    briefing119:
      '沿海濃霧釀成國道三號南下 109K 香山交流道客運與多車連環追撞起火，黑煙竄升且南下全線回堵！香山、朝山分隊趕抵現場，西側台 1 線聯絡大廣場空間開闊，苗栗竹南／頭份分隊與頭份為恭醫院為關鍵跨轄支援！',
    hazard: { x: 46, y: 41 },
    hotRadiusPct: 16,
    warmRadiusPct: 34,
    roadLabels: [
      { x: 46, y: 10, text: '國道三號南下 109K（上游）↓' },
      { x: 58, y: 28, text: '國道三號北上車道 ↑' },
      { x: 15, y: 31, text: '台1線中華路六段' },
      { x: 80, y: 78, text: '香山交流道聯絡道 →' },
      { x: 46, y: 92, text: '南下往竹南／頭份為恭 5分 ↓' }
    ],
    landmarkLabels: [
      { x: 46, y: 41, text: '★ 109K 客運連環追撞起火（熱區）', kind: 'hazard' },
      { x: 25, y: 49, text: '台1線西側聯絡大廣場', kind: 'lot' },
      { x: 74, y: 56, text: '東側匝道槽化腹地', kind: 'lot' },
      { x: 80, y: 17, text: '香山農地（無遮蔽強海風）', kind: 'park' }
    ],
    schematic: {
      parks: [
        { x: 64, y: 2, w: 35, h: 66 }
      ],
      lots: [
        { x: 15, y: 36, w: 22, h: 24 }
      ],
      buildings: [
        { x: 88, y: 62, w: 10, h: 12 },
        { x: 1, y: 66, w: 12, h: 10 }
      ],
      roads: [
        { x: 42, y: 0, w: 16, h: 100, axis: 'v' },
        { x: 4, y: 0, w: 8, h: 100, axis: 'v' },
        { x: 0, y: 78, w: 100, h: 10, axis: 'h' }
      ]
    },
    presets: [
      {
        code: 'A',
        label: '香山沿海東北強風',
        windFromDeg: 40,
        windSpeedMs: 13,
        phase2WindFromDeg: 0,
        plumeHalfAngleDeg: 26,
        plumeLengthPct: 58,
        phase1Hint: '沿海東北強風將火燒車濃煙吹向西南側台 1 線聯絡大廣場。',
        phase2ShiftBrief: '海風轉正北強風，濃煙沿南下主線直射「南側交流道出口」！'
      },
      {
        code: 'B',
        label: '西濱海風濃霧',
        windFromDeg: 295,
        windSpeedMs: 9,
        phase2WindFromDeg: 40,
        plumeHalfAngleDeg: 28,
        plumeLengthPct: 54,
        phase1Hint: '西北偏西海風將濃煙吹往東側北上車道與匝道槽化腹地。',
        phase2ShiftBrief: '風向急轉東北強風，濃煙改掃向「台 1 線西側聯絡大廣場」！'
      },
      {
        code: 'C',
        label: '南風濃煙北捲',
        windFromDeg: 190,
        windSpeedMs: 7,
        phase2WindFromDeg: 80,
        plumeHalfAngleDeg: 28,
        plumeLengthPct: 54,
        phase1Hint: '偏南風將黑煙捲往上游北側主線，西側廣場與南側出口視野清晰。',
        phase2ShiftBrief: '風向轉正東風，黑煙橫掃「台 1 線西側聯絡大廣場」！'
      }
    ]
  }
};

export function getCommanderSiteConfig(scenarioId) {
  return COMMANDER_SITES[scenarioId] || COMMANDER_SITES.scenario_collapse;
}

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Compute real ICS spatial interference between Commander's Stage-1/Stage-2 facility placements.
 * Poor relative placement causes tangible Stage-2 operational penalties & 3D visual warnings.
 */
export function computeCommanderInterference(site, placements = {}, windFromDeg = 45, preset = null) {
  const issues = [];
  let treatRateMult = 1.0;
  let carryRateMult = 1.0;
  let transportRateMult = 1.0;
  let boardExtraSec = 0;
  let deconReverseFlow = false;
  let treatStageOverlap = false;
  let icpTreatOverlap = false;

  const { icp, decon, treatment, staging } = placements || {};
  const hx = site?.hazard?.x ?? 50;
  const hy = site?.hazard?.y ?? 44;

  const distBetween = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const distToHazard = (a) => Math.hypot(a.x - hx, a.y - hy);

  // 1. Treatment <-> Staging Overlap (< 11% on macro map): ambulance exhaust & traffic invade medical mats
  if (treatment && staging) {
    const dTS = distBetween(treatment, staging);
    if (dTS < 11.5) {
      treatStageOverlap = true;
      boardExtraSec += 2;
      transportRateMult *= 0.80;
      issues.push({
        code: 'TREAT_STAGE_OVERLAP',
        severity: 'high',
        from: 'treatment',
        to: 'staging',
        title: '處置區與集結區過近干涉',
        detail: `兩區間距僅 ${Math.round(dTS)}%（建議 ≥12%），救護車進出排氣與倒車動線直接干擾醫療地墊，上車交接 +2 秒、後送效率 -20%。`
      });
    } else if (dTS > 44) {
      boardExtraSec += 2;
      transportRateMult *= 0.78;
      issues.push({
        code: 'LONG_STAGE_WALK',
        severity: 'medium',
        from: 'treatment',
        to: 'staging',
        title: '集結區距處置區過遠',
        detail: `處置區與集結區相距 ${Math.round(dTS)}%，推床轉送上車距離過長，登車耗時 +2 秒、後送流轉 -22%。`
      });
    }
  }

  // 2. ICP <-> Treatment Overlap (< 10%): radio command crowd & medical care collide
  if (icp && treatment) {
    const dIT = distBetween(icp, treatment);
    if (dIT < 10.5) {
      icpTreatOverlap = true;
      treatRateMult *= 0.85;
      carryRateMult *= 0.88;
      issues.push({
        code: 'ICP_TREAT_OVERLAP',
        severity: 'high',
        from: 'icp',
        to: 'treatment',
        title: 'ICP 指揮車與處置區動線混雜',
        detail: `指揮車與處置區間距僅 ${Math.round(dIT)}%，指揮協調人車與傷患救治區重疊，處置效率 -15%、轉運協調 -12%。`
      });
    }
  }

  // 3. Long Stretcher Carry from Hot Zone to Treatment (> 40%)
  if (treatment) {
    const dHT = distToHazard(treatment);
    if (dHT > 40) {
      carryRateMult *= 0.70;
      issues.push({
        code: 'LONG_CARRY',
        severity: 'medium',
        from: 'hazard',
        to: 'treatment',
        title: '處置區距熱區過遠（長距離搬運）',
        detail: `處置區距災害核心達 ${Math.round(dHT)}%（黃金搬運半徑 ≤40%），特搜與救護員擔架往返拉長，檢傷轉入速度 -30%。`
      });
    }
  }

  // 4. Hazmat Decon Reverse Flow (Decon placed farther from Hot Zone than Treatment!)
  if (site?.requiresDecon && decon && treatment) {
    const dHD = distToHazard(decon);
    const dHT = distToHazard(treatment);
    if (dHD > dHT + 3.5) {
      deconReverseFlow = true;
      treatRateMult *= 0.62;
      issues.push({
        code: 'DECON_REVERSE_FLOW',
        severity: 'high',
        from: 'decon',
        to: 'treatment',
        title: '化災除污動線逆流（先入處置後除污）',
        detail: `除污站（距熱區 ${Math.round(dHD)}%）設得比處置區（${Math.round(dHT)}%）更遠，傷患未經除污即穿越醫療區，造成二次污染與處置效率 -38%！`
      });
    }
  }

  // 5. Decon <-> Staging Overlap (< 10%): runoff & mist interfere with ambulance bays
  if (decon && staging) {
    const dDS = distBetween(decon, staging);
    if (dDS < 10.5) {
      boardExtraSec += 2;
      transportRateMult *= 0.85;
      issues.push({
        code: 'DECON_STAGE_CONFLICT',
        severity: 'medium',
        from: 'decon',
        to: 'staging',
        title: '除污站廢水干擾救護車集結區',
        detail: `除污站與集結區僅距 ${Math.round(dDS)}%，除污廢水與水霧影響車輛進出視線，登車 +2 秒。`
      });
    }
  }

  // 6. Downwind / Hot-Zone direct exposure check
  if (icp?.danger || treatment?.danger) {
    const targetName = icp?.danger && treatment?.danger ? 'ICP 與處置區' : icp?.danger ? 'ICP 指揮車' : '處置區';
    issues.push({
      code: 'DOWNWIND_EXPOSURE',
      severity: 'high',
      from: 'hazard',
      to: treatment?.danger ? 'treatment' : 'icp',
      title: `${targetName}落入熱區／下風濃煙區`,
      detail: `目前風向（${getWindCompassLabel(windFromDeg)}）將濃煙／毒氣直吹該站點，醫療效率 -50% 且傷患加速惡化，請立刻切回巨觀圖遷站！`
    });
  }

  return {
    issues,
    treatRateMult: Math.round(treatRateMult * 100) / 100,
    carryRateMult: Math.round(carryRateMult * 100) / 100,
    transportRateMult: Math.round(transportRateMult * 100) / 100,
    boardExtraSec,
    deconReverseFlow,
    treatStageOverlap,
    icpTreatOverlap,
    penaltyScore: issues.reduce((acc, it) => acc + (it.severity === 'high' ? 12 : 6), 0)
  };
}

/**
 * Map Commander's Stage-1/Stage-2 macro-map (x%, y%) placements into real Stage-2 3D coordinates
 * so ICP Fire Command SUV, 4-Mat Treatment Cluster, Yellow Decon Tent, and Ambulance Staging Bays
 * physically reflect the Commander's spatial decisions!
 */
export function computeCommander3DStageLayout(site, placements = {}, interference = null) {
  const hx = site?.hazard?.x ?? 50;
  const hy = site?.hazard?.y ?? 44;
  const { icp, decon, treatment, staging } = placements || {};

  // 1. Treatment 4-Mat Cluster offset (default { x: 0, z: 0 }, centered around x=0, z=1.2)
  let matsOffset = { x: 0, z: 0 };
  if (treatment) {
    const dx = clampNum((treatment.x - hx) / 42, -1, 1);
    const dist = Math.hypot(treatment.x - hx, treatment.y - hy);
    const distNorm = clampNum(dist / 50, 0.12, 1.0);
    matsOffset = {
      x: Math.round(clampNum(dx * 5.2, -5.2, 5.2) * 10) / 10,
      // Closer to hazard -> moves North (-Z toward debris/smoke); farther -> moves South (+Z)
      z: Math.round(clampNum((distNorm - 0.52) * 5.0, -2.8, 2.2) * 10) / 10
    };
  }

  // 2. Ambulance Staging Bays X-shift & Z-depth (crowds toward mats if treatStageOverlap!)
  let stagingShiftX = 0;
  let stagingBayZ = 10.4;
  if (staging) {
    const dxS = clampNum((staging.x - hx) / 42, -1, 1);
    stagingShiftX = Math.round(clampNum(dxS * 3.8, -3.8, 3.8) * 10) / 10;
    if (interference?.treatStageOverlap) {
      stagingBayZ = Math.round(clampNum(8.2 + matsOffset.z * 0.45, 7.6, 9.2) * 10) / 10;
    }
  }

  // 3. ICP Fire Command SUV position
  let icpPos = { x: -12.6, z: -2.0, rotY: 0.22 };
  const icpVisible = Boolean(icp);
  if (icp) {
    const dxI = clampNum((icp.x - hx) / 42, -1, 1);
    const distI = Math.hypot(icp.x - hx, icp.y - hy);
    const distNormI = clampNum(distI / 50, 0.14, 1.0);
    let ix = clampNum(dxI * 14.2, -15.2, 15.2);
    let iz = clampNum(-6.2 + distNormI * 11.8, -6.4, 6.8);

    if (interference?.icpTreatOverlap) {
      // Visually show ICP crowding the edge of the treatment mats!
      ix = clampNum(matsOffset.x + (ix >= matsOffset.x ? 5.2 : -5.2), -14.8, 14.8);
      iz = clampNum(matsOffset.z + 0.6, -5.0, 6.2);
    } else {
      // Keep clean clearance from the 4-mat rectangle (approx matsOffset.x ± 7.6, matsOffset.z - 4.4 .. +6.8)
      if (Math.abs(ix - matsOffset.x) < 8.4 && iz > matsOffset.z - 4.8 && iz < matsOffset.z + 6.8) {
        ix = ix >= matsOffset.x ? Math.min(15.2, matsOffset.x + 9.2) : Math.max(-15.2, matsOffset.x - 9.2);
      }
    }
    const rotY = ix < 0 ? 0.28 : -0.28;
    icpPos = { x: Math.round(ix * 10) / 10, z: Math.round(iz * 10) / 10, rotY };
  }

  // 4. Yellow Inflatable Decon Tent position (visible whenever placed!)
  let deconPos = { x: 8.8, z: -5.2, rotY: 0 };
  const deconVisible = Boolean(decon);
  if (decon) {
    const dxD = clampNum((decon.x - hx) / 42, -1, 1);
    const distD = Math.hypot(decon.x - hx, decon.y - hy);
    const distNormD = clampNum(distD / 50, 0.14, 1.0);
    let dcx = clampNum(dxD * 12.2, -13.2, 13.2);
    let dcz = clampNum(-7.4 + distNormD * 11.2, -7.2, 6.2);
    if (interference?.deconReverseFlow) {
      // Visually sit BEHIND (South of) the treatment mats to show reverse flow!
      dcz = clampNum(matsOffset.z + 6.0, 4.0, 7.6);
    } else if (Math.abs(dcx - matsOffset.x) < 7.8 && dcz > matsOffset.z - 4.2 && dcz < matsOffset.z + 6.2) {
      // Sit cleanly in front (North) of mats as proper Hot->Decon->Treatment corridor!
      dcz = clampNum(matsOffset.z - 5.2, -7.2, -3.5);
    }
    deconPos = {
      x: Math.round(dcx * 10) / 10,
      z: Math.round(dcz * 10) / 10,
      rotY: dcx < 0 ? 0.16 : -0.16
    };
  }

  return {
    matsOffset,
    stagingShiftX,
    stagingBayZ,
    icpPos,
    icpVisible,
    deconPos,
    deconVisible
  };
}

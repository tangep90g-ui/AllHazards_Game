import { globalEvents } from './EventSystem';
import { soundEngine } from './SoundEngine';
import Patient from '../entities/Patient';
import { HistoryService } from '../services/historyService';
import patientTemplates from '../assets/data/patient_templates.json';
import incidentEvents from '../assets/data/incident_events.json';
import expectedActions from '../assets/data/expected_actions.json';
import scenarios from '../assets/data/scenarios.json';
import {
  getCommanderSiteConfig,
  evaluateMacroPlacement,
  getWindCompassLabel,
  computeCommanderInterference,
  computeCommander3DStageLayout
} from '../assets/data/commander_sites';

function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function getTodaySeedString() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `DAILY-${yyyy}${mm}${dd}`;
}

const DIFFICULTY_CONFIG = {
  train: {
    duration: 210,
    initialCount: 8,
    initialCars: 4, // 2 Hsinchu branches x (91 + 92)
    decayMult: 0.62,
    weights: { green: 0.44, yellow: 0.28, red: 0.22, black: 0.06 }
  },
  combat: {
    duration: 185,
    initialCount: 10,
    initialCars: 3, // 1st branch (91 + 92) + 2nd branch (91)
    decayMult: 0.9,
    weights: { green: 0.36, yellow: 0.30, red: 0.26, black: 0.08 }
  },
  nightmare: {
    duration: 165,
    initialCount: 12,
    initialCars: 2, // Only 1st branch (91 + 92) at t=0! Must ration & call mutual aid!
    decayMult: 1.2,
    weights: { green: 0.25, yellow: 0.31, red: 0.34, black: 0.10 }
  },
  surge: {
    duration: 240,
    initialCount: 9,
    initialCars: 3,
    decayMult: 1.0,
    isSurge: true,
    weights: { green: 0.30, yellow: 0.31, red: 0.31, black: 0.08 }
  }
};

// All 10 Hsinchu City Fire Bureau Branches (新竹市消防局十大分隊)
const HSINCHU_CITY_BRANCHES = [
  '三民', '光復', '埔頂', '金山', '明湖',
  '竹光', '中山', '南寮', '香山', '朝山'
];

// Authentic Greater Hsinchu Emergency Responsibility Hospital Network
function createHsinchuHospitals(district) {
  const isSouth = district === 'south';
  return [
    {
      id: 'hosp_ntuh_hc',
      name: '新竹臺大分院(新竹醫院)',
      shortName: '新竹臺大',
      publicName: '新竹臺大大醫院',
      level: '重度級急救責任醫院',
      publicLevel: '重傷專門（紅牌首選）',
      etaMin: isSouth ? 6 : 4,
      specialty: '重度外傷・神經外科・急重症',
      specialtyShort: '重外傷・神外',
      specialtyTags: ['trauma', 'neuro', 'torso', 'airway'],
      redCap: 3,
      redUsed: 0,
      yellowCap: 4,
      yellowUsed: 0,
      acceptsRed: true,
      diverting: false
    },
    {
      id: 'hosp_mmh_hc',
      name: '新竹馬偕紀念醫院',
      shortName: '新竹馬偕',
      publicName: '新竹馬偕大醫院',
      level: '重度級急救責任醫院',
      publicLevel: '重傷與燒燙傷／婦兒急重症',
      etaMin: isSouth ? 6 : 4,
      specialty: '重度外傷・燒燙傷・婦兒中心',
      specialtyShort: '燒燙・嗆傷・兒',
      specialtyTags: ['trauma', 'burn', 'inhalation', 'peds', 'torso'],
      redCap: 3,
      redUsed: 0,
      yellowCap: 4,
      yellowUsed: 0,
      acceptsRed: true,
      diverting: false
    },
    {
      id: 'hosp_cgh_hc',
      name: '新竹國泰綜合醫院',
      shortName: '新竹國泰',
      publicName: '新竹國泰醫院',
      level: '中度級急救責任醫院',
      publicLevel: '可收部分重傷與中度骨折',
      etaMin: isSouth ? 5 : 4,
      specialty: '中度級急診・胸腹骨外綜合',
      specialtyShort: '胸腹・骨外綜合',
      specialtyTags: ['torso', 'ortho', 'general'],
      redCap: 2,
      redUsed: 0,
      yellowCap: 4,
      yellowUsed: 0,
      acceptsRed: true,
      diverting: false
    },
    {
      id: 'hosp_nanmen',
      name: '南門綜合醫院',
      shortName: '南門醫院',
      publicName: '市區南門醫院',
      level: '一般級急救責任醫院',
      publicLevel: '適合黃牌骨折與綠牌輕傷（無重傷床！）',
      etaMin: isSouth ? 5 : 3,
      specialty: '輕中度外傷分流減壓',
      specialtyShort: '輕中度分流減壓',
      specialtyTags: ['minor', 'ortho'],
      redCap: 0,
      redUsed: 0,
      yellowCap: 5,
      yellowUsed: 0,
      acceptsRed: false,
      diverting: false
    },
    {
      id: 'hosp_tonyen',
      name: isSouth ? '頭份為恭紀念醫院(苗栗)' : '竹北東元綜合醫院(竹縣)',
      shortName: isSouth ? '頭份為恭' : '竹北東元',
      publicName: isSouth ? '苗栗頭份為恭醫院' : '竹北東元大醫院',
      level: isSouth ? '跨縣市中度級責任醫院' : '跨縣市重度級責任醫院',
      publicLevel: '市區滿床時的跨縣市重傷分流點！',
      etaMin: isSouth ? 5 : 6,
      specialty: isSouth ? '苗栗頭份跨轄中度聯防' : '竹北跨轄重度外傷聯防',
      specialtyShort: isSouth ? '苗栗跨轄聯防' : '竹北重度外傷',
      specialtyTags: ['trauma', 'torso', 'north'],
      redCap: isSouth ? 2 : 3,
      redUsed: 0,
      yellowCap: 4,
      yellowUsed: 0,
      acceptsRed: true,
      diverting: false
    }
  ];
}

class StateManager {
  constructor() {
    this.timerId = null;
    this.vehicleCounter = 1;
    this.rng = Math.random;
    this.aiCounters = { triage: 0, treatment: 0, transport: 0, bedTurnover: 0, noCarWarnCd: 0 };
    this.cityRosterQueue = [];
    this.mutualRosterQueue = [];
    this.resetGame({ difficulty: 'combat', seedMode: 'random', playerRole: 'TRANSPORT' });
  }

  getCareerXp() {
    try {
      return parseInt(localStorage.getItem('allhazards_career_xp') || '0', 10) || 0;
    } catch {
      return 0;
    }
  }

  addCareerXp(delta) {
    if (delta <= 0) return this.getCareerXp();
    const next = this.getCareerXp() + delta;
    try {
      localStorage.setItem('allhazards_career_xp', String(next));
    } catch {
      // ignore
    }
    return next;
  }

  _buildHsinchuFleetQueues(scenario) {
    // 1. Primary local Hsinchu City branches (each has 91 ALS + 92 BLS/Dual)
    const primary = scenario.primaryBranches || ['三民', '光復', '竹光'];
    const remainingCity = HSINCHU_CITY_BRANCHES.filter((b) => !primary.includes(b));
    const orderedCity = [...primary, ...remainingCity];

    this.cityRosterQueue = [];
    orderedCity.forEach((branch) => {
      this.cityRosterQueue.push({
        callsign: `${branch} 91`,
        branch,
        jurisdiction: '新竹市',
        isMutualAid: false,
        level: 'ALS',
        capacity: 1
      });
      this.cityRosterQueue.push({
        callsign: `${branch} 92`,
        branch,
        jurisdiction: '新竹市',
        isMutualAid: false,
        level: 'BLS',
        capacity: 2
      });
    });

    // 2. Cross-County Mutual Aid (新竹縣 & 苗栗縣 91/92)
    const mutualDefs = scenario.mutualBranches || [
      { name: '竹北', county: '竹縣', eta: 12 },
      { name: '竹南', county: '苗栗', eta: 14 }
    ];
    this.mutualRosterQueue = [];
    mutualDefs.forEach((m) => {
      this.mutualRosterQueue.push({
        callsign: `${m.name} 91`,
        branch: m.name,
        jurisdiction: m.county,
        isMutualAid: true,
        etaArrive: m.eta || 12,
        level: 'ALS',
        capacity: 1
      });
      this.mutualRosterQueue.push({
        callsign: `${m.name} 92`,
        branch: m.name,
        jurisdiction: m.county,
        isMutualAid: true,
        etaArrive: (m.eta || 12) + 3,
        level: 'BLS',
        capacity: 2
      });
    });
  }

  resetGame({
    difficulty = 'combat',
    seedMode = 'random',
    customSeed = null,
    playerRole = null,
    forcedScenarioId = null,
    gameMode = 'SINGLE'
  } = {}) {
    if (this.timerId) clearInterval(this.timerId);
    this.vehicleCounter = 1;
    this.aiCounters = { triage: 0, treatment: 0, transport: 0, bedTurnover: 0, noCarWarnCd: 0 };

    const isChain = gameMode === 'CHAIN';
    const chosenRole = isChain ? 'COMMANDER' : (playerRole || this.state?.playerRole || 'TRIAGE');

    const seedString =
      customSeed ||
      (seedMode === 'daily'
        ? getTodaySeedString()
        : `HC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`);

    this.rng = hashSeed(seedString);
    const diffCfg = DIFFICULTY_CONFIG[difficulty] || DIFFICULTY_CONFIG.combat;
    const scenario =
      (forcedScenarioId && scenarios.find((s) => s.id === forcedScenarioId)) ||
      scenarios[Math.floor(this.rng() * scenarios.length)];
    this._buildHsinchuFleetQueues(scenario);

    this.scheduledEvents = incidentEvents
      .filter((e) => e.scenarios.includes('all') || e.scenarios.includes(scenario.id))
      .map((e) => {
        const [hi, lo] = e.triggerWindow || [115, 100];
        const triggerAt = Math.floor(this.rng() * (hi - lo + 1)) + lo;
        return { ...e, triggerAt, warningFired: false, fired: false };
      });

    const siteCfg = getCommanderSiteConfig(scenario.id);
    const chosenPreset =
      siteCfg.presets[Math.floor(this.rng() * siteCfg.presets.length)] || siteCfg.presets[0];
    const setupLimitSec = isChain ? 40 : difficulty === 'train' ? null : difficulty === 'nightmare' ? 35 : 50;
    const totalDur = isChain ? 180 : diffCfg.duration;

    this.state = {
      phase: 'DISPATCH',
      gameMode: isChain ? 'CHAIN' : 'SINGLE',
      playerRole: chosenRole,
      difficulty,
      seedMode,
      seedString,
      totalDuration: totalDur,
      timeLeft: totalDur,
      surgeWave: diffCfg.isSurge ? 1 : 0,
      butterfly: {
        erDiversionFired: false,
        divertedHospitalName: null,
        corridorSpeedupActive: false
      },
      chainMode: {
        active: isChain,
        act: 1,
        actTimeLeft: 40,
        actDurations: [40, 45, 45, 50],
        actRoles: ['COMMANDER', 'TRIAGE', 'TREATMENT', 'TRANSPORT'],
        actTitles: [
          '第 1 幕｜指揮官偵查佈局',
          '第 2 幕｜檢傷官黃金搶灘',
          '第 3 幕｜處置官重傷穩傷',
          '第 4 幕｜後送官五院完封'
        ],
        actSubtitles: [
          '依大新竹實景空拍與風向劃設 ICP／除污／處置／集結與 METHANE 初報',
          '特搜帶出傷患！以 10s-TST＋LSI 精準分級（第 1 幕佈局效果持續生效）',
          '你分色的重傷進入處置區！派 ALS/BLS 與正確 LSI 穩住休克惡化',
          '全員就位！控管車人連動、黃綠共乘與五院專科配對完封災情'
        ],
        banner: null
      },
      commander: {
        phase: 'SETUP', // 'SETUP' (Macro 0-patient recon/build) -> 'OPS' (Meso 3D live ops)
        macroMapOpen: true,
        siteId: siteCfg.id,
        weatherPreset: chosenPreset,
        currentWindDeg: chosenPreset.windFromDeg,
        windSpeedMs: chosenPreset.windSpeedMs,
        windShifted: false,
        setupTimeLimit: setupLimitSec,
        setupTimeLeft: setupLimitSec,
        setupElapsedSec: 0,
        relocateCooldownSec: 0,
        deconContaminationSec: 0,
        placements: {
          icp: null,
          decon: null,
          treatment: null,
          staging: null
        },
        methaneReport: {
          submitted: false,
          hazardType: null,
          casualtyScale: null,
          hospital333: false,
          mutualAidPreAlert: false,
          reportHazmatDecon: false,
          accurateHazard: false,
          accurateScale: false,
          submittedPhase: null
        },
        actionOrder: [],
        relocationCount: 0,
        pendingCrisisDeployment: null, // { crisisId, crisisName, icon, label, sub, radiusPct, rule, hint, time }
        crisisMarkers: [], // [{ id, crisisId, label, sub, icon, safe, x, y, radiusPct, time, reason }]
        criticalFails: [], // [{ code, title, desc, time, mitigated }]
        interference: computeCommanderInterference(siteCfg, {}, chosenPreset.windFromDeg, chosenPreset),
        stage3DLayout: computeCommander3DStageLayout(siteCfg, {}, null)
      },
      score: 0,
      combo: 0,
      maxCombo: 0,
      patients: [],
      vehicles: [],
      incomingMutualAid: [], // [{ unit, arriveInSec }]
      hospitals: createHsinchuHospitals(scenario.district),
      selectedHospitalId: 'hosp_ntuh_hc',
      tacticalAssets: [],
      actionChecklist: {},
      skillsCooldown: {},
      staffAllocation: {
        triage: 2,
        treatment: 2,
        transport: 2,
        totalPool: 6
      },
      // Coupled Fleet-Manpower stats (2 base EMTs + 2 per parked ambulance!)
      manpower: {
        parkedCars: 0,
        onSceneEmts: 2,
        neededEmts: 0,
        isShortage: false
      },
      dispatchHistory: [], // Logged for causal blame & AAR debrief!
      fleetTimeline: [], // [{ sec, parkedCars, shortage }] sampled for AAR timeline chart
      bottleneckTimeline: [], // [{ sec, triageQ, treatQ, transportQ, bottleneck }] for Commander AAR
      keyMistakeInsight: null,
      triagePauseSec: 0,
      activeCrisis: null,
      emts: [
        { id: 'ALS-1', type: 'ALS', status: 'idle', patientId: null },
        { id: 'ALS-2', type: 'ALS', status: 'idle', patientId: null },
        { id: 'BLS-1', type: 'BLS', status: 'idle', patientId: null },
        { id: 'BLS-2', type: 'BLS', status: 'idle', patientId: null }
      ],
      metrics: {
        firstRedTransportSec: null,
        avoidableDeaths: 0,
        lsiPerformed: 0,
        hospitalOverloads: 0,
        evacuatedCount: 0,
        carpoolCount: 0,
        mutualAidCalled: 0,
        hospitalCommsCalled: 0,
        interceptedUpgrades: 0,
        falseUpgrades: 0,
        underTriageSpawned: 0,
        crisesResolved: 0,
        crisesSafeChoices: 0,
        crisesRiskyChoices: 0,
        // Triage Officer deep clinical metrics
        triageCorrectCount: 0,
        triageTotalCount: 0,
        underTriageCount: 0,
        overTriageCount: 0,
        lsiMissedAirway: 0,
        lsiMissedBleed: 0,
        lsiDoneAirway: 0,
        lsiDoneBleed: 0,
        triageDecisionSecs: [],
        megaphoneEvacCount: 0,
        retriageUpgradeCount: 0,
        // Treatment Officer deep clinical metrics
        alsToRedCount: 0,
        alsToYellowCount: 0,
        blsToRedCount: 0,
        blsToYellowCount: 0,
        stabilizedRedCount: 0,
        stabilizedYellowCount: 0,
        emergencyKitSmartCount: 0,
        emergencyKitWastedCount: 0,
        // Commander ICS deep metrics
        zonePlacements: {}, // { action_icp: { zone, optimal }, ... }
        bottleneckSec: 0,
        balancedSec: 0,
        staffAdjustCount: 0,
        // Greater Hsinchu 5-Hospital Clinical Specialty Matching
        specialtyMatches: 0,
        specialtyTotal: 0
      },
      careerXp: this.getCareerXp(),
      playerCallsign: HistoryService.getActivePlayer(),
      lastSavedRecord: null,
      currentScenario: scenario
    };

    this.emitUpdate();
  }

  setLaunchOptions({ difficulty, seedMode, playerRole, forcedScenarioId, gameMode } = {}) {
    if (playerRole && !difficulty && !seedMode && !forcedScenarioId && !gameMode) {
      this.state.playerRole = playerRole;
      this.state.gameMode = 'SINGLE';
      if (this.state.chainMode) this.state.chainMode.active = false;
      this.emitUpdate();
      return;
    }
    this.resetGame({
      difficulty: difficulty || this.state.difficulty,
      seedMode: seedMode || this.state.seedMode,
      playerRole: playerRole || this.state.playerRole,
      forcedScenarioId: forcedScenarioId || (difficulty || gameMode ? this.state.currentScenario?.id : null),
      gameMode: gameMode || this.state.gameMode || 'SINGLE'
    });
  }

  _evaluateHospitalSpecialtyMatch(patient, hosp) {
    const tid = patient.templateId || '';
    const trueColor = patient.trueTriageStatus;
    if (trueColor === 'black') return { bonus: 0, label: null };

    if ((tid === 'Y_BURN_MOD' || tid === 'R_INHALATION_TACHYPNEA') && hosp.id === 'hosp_mmh_hc') {
      return { bonus: 90, label: '馬偕燒燙／嗆傷專科配對 +90' };
    }
    if (tid === 'R_TBI_CONFUSED' && hosp.id === 'hosp_ntuh_hc') {
      return { bonus: 90, label: '臺大神經外科專科配對 +90' };
    }
    if (
      (tid === 'R_FEMORAL_BLEED' || tid === 'R_TORSO_SHOCK' || tid === 'R_AIRWAY_OBSTRUCTED') &&
      (hosp.id === 'hosp_ntuh_hc' || hosp.id === 'hosp_mmh_hc' || hosp.id === 'hosp_tonyen')
    ) {
      return { bonus: 65, label: `${hosp.shortName}重度創傷中心配對 +65` };
    }
    if ((trueColor === 'green' || tid === 'Y_TIBIA' || tid === 'Y_SPINE') && hosp.id === 'hosp_nanmen') {
      return { bonus: 65, label: '南門輕中度分流減壓配對 +65' };
    }
    return { bonus: 0, label: null };
  }

  advanceChainAct(manual = false) {
    const cm = this.state.chainMode;
    if (!cm || !cm.active) return;

    if (cm.act >= 4) {
      this.finishMatch();
      return;
    }

    const nextAct = cm.act + 1;
    const nextRole = cm.actRoles[nextAct - 1];
    cm.act = nextAct;
    cm.actTimeLeft = cm.actDurations[nextAct - 1] || 45;
    this.state.playerRole = nextRole;
    this.state.commander.macroMapOpen = false;

    // Ensure rich, engaging handoff patients at each Act transition!
    if (nextAct === 3) {
      // Entering TREATMENT: ensure remaining untriaged get tagged quickly & at least 2 active Red/Yellow exist
      this.state.patients.forEach((p) => {
        if (!p.transported && p.status === 'unknown') {
          p.status = p.trueTriageStatus;
          p.lastExpectedStatus = p.trueTriageStatus;
        }
      });
      const needTreat = this.state.patients.filter(
        (p) => !p.transported && !p.isStabilized && p.hp > 0 && (p.status === 'red' || p.status === 'yellow')
      );
      if (needTreat.length < 2) {
        this.spawnPatients(2);
        this.state.patients.slice(-2).forEach((p) => {
          p.status = p.trueTriageStatus;
          p.lastExpectedStatus = p.trueTriageStatus;
        });
      }
    } else if (nextAct === 4) {
      // Entering TRANSPORT: make sure patients are ready on mats + ensure at least 2 parked ambulances!
      const parked = this.state.vehicles.filter((v) => !v.departed && !v.boarding && !v.arriving);
      if (parked.length < 2) {
        this._spawnNextCityUnit(true);
      }
      const readyEvac = this.state.patients.filter(
        (p) => !p.transported && !p.boardingVehicleId && p.status !== 'black' && p.status !== 'unknown'
      );
      if (readyEvac.length < 3) {
        this.spawnPatients(2);
        this.state.patients.slice(-2).forEach((p) => {
          p.status = p.trueTriageStatus;
          p.lastExpectedStatus = p.trueTriageStatus;
          p.isStabilized = true;
        });
      }
    }

    cm.banner = {
      act: nextAct,
      role: nextRole,
      title: cm.actTitles[nextAct - 1],
      subtitle: cm.actSubtitles[nextAct - 1],
      ts: Date.now()
    };
    this.state.score += manual ? 120 : 80;
    soundEngine.playActFanfare();
    this._recalcCoupledManpower();
    this.emitUpdate();

    setTimeout(() => {
      if (this.state.chainMode?.banner && Date.now() - this.state.chainMode.banner.ts >= 2800) {
        this.state.chainMode.banner = null;
        this.emitUpdate();
      }
    }, 3000);
  }

  _recalcCoupledManpower() {
    const parkedCars = this.state.vehicles.filter((v) => !v.departed && !v.arriving && !v.boarding).length;
    const onSceneEmts = 2 + parkedCars * 2; // 2 base command EMTs + 2 EMTs per parked ambulance!

    // Calculate care demand on mats: 1 EMT covers 1 Red, or 3 Yellows, or 5 Greens
    const onMat = this.state.patients.filter((p) => !p.transported && p.hp > 0 && p.status !== 'black' && p.status !== 'unknown');
    const reds = onMat.filter((p) => p.status === 'red').length;
    const yellows = onMat.filter((p) => p.status === 'yellow').length;
    const greens = onMat.filter((p) => p.status === 'green').length;
    const neededEmts = reds + Math.ceil(yellows / 3) + Math.ceil(greens / 5);

    // Mark which patients on mats actually get EMT care vs uncared ('!缺人')
    let budget = onSceneEmts;
    // Care priority: Red -> Yellow -> Green
    const sorted = [...onMat].sort((a, b) => {
      const r = { red: 0, yellow: 1, green: 2 };
      return (r[a.status] ?? 9) - (r[b.status] ?? 9);
    });
    let yellowSlots = 0;
    let greenSlots = 0;
    sorted.forEach((p) => {
      if (p.status === 'red') {
        if (budget >= 1) {
          budget -= 1;
          p.hasMatCare = true;
        } else {
          p.hasMatCare = false;
        }
      } else if (p.status === 'yellow') {
        if (yellowSlots > 0) {
          yellowSlots -= 1;
          p.hasMatCare = true;
        } else if (budget >= 1) {
          budget -= 1;
          yellowSlots = 2;
          p.hasMatCare = true;
        } else {
          p.hasMatCare = false;
        }
      } else {
        if (greenSlots > 0) {
          greenSlots -= 1;
          p.hasMatCare = true;
        } else if (budget >= 1) {
          budget -= 1;
          greenSlots = 4;
          p.hasMatCare = true;
        } else {
          p.hasMatCare = false;
        }
      }
    });

    this.state.manpower = {
      parkedCars,
      onSceneEmts,
      neededEmts,
      isShortage: neededEmts > onSceneEmts
    };
  }

  _spawnNextCityUnit(withArrivalAnim = false) {
    if (this.cityRosterQueue.length === 0) return null;
    const spec = this.cityRosterQueue.shift();
    return this.addVehicle(spec, withArrivalAnim ? 3 : 0);
  }

  /**
   * Request Hsinchu City 2nd-alarm or Cross-County Mutual Aid (新竹縣 / 苗栗縣)
   */
  requestMutualAidFleet() {
    if (this.state.skillsCooldown.req_als > 0) return;
    this.state.skillsCooldown.req_als = 26;

    const dispatchedNames = [];
    // Dispatch 1 local backup unit (fast 5s) + 1 cross-county mutual aid unit (竹縣 or 苗栗, 11-14s ETA!)
    if (this.cityRosterQueue.length > 0) {
      const citySpec = this.cityRosterQueue.shift();
      this.state.incomingMutualAid.push({ spec: citySpec, arriveInSec: 5 });
      dispatchedNames.push(`竹市【${citySpec.callsign}】(5秒)`);
    }
    if (this.mutualRosterQueue.length > 0) {
      const mutSpec = this.mutualRosterQueue.shift();
      const eta = mutSpec.etaArrive || 12;
      this.state.incomingMutualAid.push({ spec: mutSpec, arriveInSec: eta });
      dispatchedNames.push(`${mutSpec.jurisdiction}【${mutSpec.callsign}】(${eta}秒)`);
      this.state.metrics.mutualAidCalled += 1;
    }

    // Also add 1 ALS EMT for Treatment Officer mode & +2 commander pool
    this.state.emts.push({
      id: `ALS-${this.state.emts.filter((e) => e.type === 'ALS').length + 1}`,
      type: 'ALS',
      status: 'idle',
      patientId: null
    });
    this.state.staffAllocation.totalPool += 2;
    this.state.staffAllocation.treatment += 1;
    this.state.staffAllocation.transport += 1;
    this.state.actionChecklist.action_request_als = 'success';

    if (dispatchedNames.length > 0) {
      globalEvents.emit('INCIDENT_EVENT', {
        name: '119 跨分隊／跨縣市救護車出動',
        publicName: '支援救護車正在趕來！',
        description: `已調派 ${dispatchedNames.join('、')} 馳援現場集結區！`,
        publicDescription: `總部已派出 ${dispatchedNames.join('、')} 閃燈趕往現場！`,
        type: 'BONUS',
        value: 0
      });
    }
    this.emitUpdate();
  }

  _pickWeightedTemplate(forceCategory = null) {
    const templates = Array.isArray(patientTemplates) ? patientTemplates : (patientTemplates.default || []);
    const diffCfg = DIFFICULTY_CONFIG[this.state.difficulty] || DIFFICULTY_CONFIG.combat;
    const hazard = this.state.currentScenario?.hazardTag || 'all';

    let targetCat = forceCategory;
    if (!targetCat) {
      const roll = this.rng();
      const w = diffCfg.weights;
      if (roll < w.green) targetCat = 'green';
      else if (roll < w.green + w.yellow) targetCat = 'yellow';
      else if (roll < w.green + w.yellow + w.red) targetCat = 'red';
      else targetCat = 'black';
    }

    let pool = templates.filter(
      (t) => t.category === targetCat && (t.tags.includes('all') || t.tags.includes(hazard))
    );
    if (pool.length === 0) pool = templates.filter((t) => t.category === targetCat);
    if (pool.length === 0) pool = templates;

    return pool[Math.floor(this.rng() * pool.length)];
  }

  initResponsePhase() {
    this.state.phase = 'COMMAND_CENTER';
    const role = this.state.playerRole;
    const diffCfg = DIFFICULTY_CONFIG[this.state.difficulty] || DIFFICULTY_CONFIG.combat;

    // COMMANDER MODE starts in Stage 1 (SETUP): 0 patients, 0 parked vehicles, blank macro aerial site!
    if (role === 'COMMANDER') {
      this.state.commander.phase = 'SETUP';
      this.state.commander.macroMapOpen = true;
      this.state.patients = [];
      this.state.vehicles = [];
      this._recalcCoupledManpower();
      if (this.timerId) clearInterval(this.timerId);
      this.timerId = setInterval(() => this._tickSecond(), 1000);
      this.emitUpdate();
      return;
    }

    // Spawn authentic Hsinchu City 1st-alarm 91 & 92 units!
    if (this.state.vehicles.length === 0) {
      const initialCarCount = role === 'TRANSPORT' ? diffCfg.initialCars + 1 : diffCfg.initialCars;
      for (let c = 0; c < initialCarCount; c++) {
        this._spawnNextCityUnit(false);
      }
    }

    const newPatients = [];
    const count = diffCfg.initialCount;
    const guaranteedCats =
      role === 'TREATMENT'
        ? ['red', 'red', 'yellow', 'yellow', 'red', 'yellow', 'green']
        : role === 'TRANSPORT'
          ? ['red', 'yellow', 'yellow', 'green', 'green', 'green', 'red', 'black']
          : role === 'TRIAGE'
            ? ['red', 'yellow', 'green', 'green', 'red', 'black', 'red', 'yellow']
            : ['red', 'yellow', 'green', 'green', 'red', 'black'];

    const templatesList = Array.isArray(patientTemplates) ? patientTemplates : (patientTemplates.default || []);
    const airwayObstructTpl = templatesList.find((t) => t.airwayObstruction);
    const massiveBleedTpl = templatesList.find((t) => t.hasMassiveBleed && !t.airwayObstruction);
    const trueBlackTpl = templatesList.find((t) => t.category === 'black' && !t.airwayObstruction);

    for (let i = 0; i < count; i++) {
      let tpl =
        i < guaranteedCats.length
          ? this._pickWeightedTemplate(guaranteedCats[i])
          : this._pickWeightedTemplate();

      if (role === 'TRIAGE') {
        if (i === 0 && massiveBleedTpl) tpl = massiveBleedTpl;
        else if (i === 4 && airwayObstructTpl) tpl = airwayObstructTpl;
        else if (i === 5 && trueBlackTpl) tpl = trueBlackTpl;
      } else if (role === 'TREATMENT') {
        if (i === 0 && massiveBleedTpl) tpl = massiveBleedTpl;
        else if (i === 1 && airwayObstructTpl) tpl = airwayObstructTpl;
      }

      const p = new Patient(
        i + 1,
        Math.floor(this.rng() * 64) + 18,
        Math.floor(this.rng() * 56) + 18,
        tpl,
        this.rng
      );

      if (role === 'TREATMENT' && i < 6) {
        if (p.trueTriageStatus === 'red' && (i === 1 || i === 4)) {
          p.status = 'yellow';
          p.aiUnderTriaged = true;
          p.lastExpectedStatus = 'red';
          this.state.metrics.underTriageSpawned += 1;
        } else {
          p.status = p.trueTriageStatus;
          p.lastExpectedStatus = p.trueTriageStatus;
        }
      } else if (role === 'TRANSPORT' && i < 7) {
        p.status = p.trueTriageStatus;
        p.lastExpectedStatus = p.trueTriageStatus;
        if (i === 0 || i === 1) p.isStabilized = true;
      }

      newPatients.push(p);
    }
    this.state.patients = newPatients;
    this._recalcCoupledManpower();

    if (this.timerId) clearInterval(this.timerId);
    this.timerId = setInterval(() => this._tickSecond(), 1000);
    this.emitUpdate();
  }

  _recordCriticalFail(code, title, desc) {
    const cmd = this.state.commander;
    if (!cmd) return;
    const existing = cmd.criticalFails.find((cf) => cf.code === code);
    if (existing) {
      existing.mitigated = false;
      existing.desc = desc;
      return;
    }
    cmd.criticalFails.push({
      code,
      title,
      desc,
      time: cmd.phase === 'SETUP' ? `建置 ${cmd.setupElapsedSec}s` : this._formatElapsedTimestamp(),
      mitigated: false
    });
  }

  _mitigateCriticalFail(code) {
    const cmd = this.state.commander;
    if (!cmd || this.state.difficulty === 'nightmare') return;
    const existing = cmd.criticalFails.find((cf) => cf.code === code);
    if (existing) existing.mitigated = true;
  }

  _recalcCommanderSpatialState() {
    const cmd = this.state.commander;
    if (!cmd) return;
    const site = getCommanderSiteConfig(this.state.currentScenario?.id);
    const inter = computeCommanderInterference(site, cmd.placements, cmd.currentWindDeg, cmd.weatherPreset);
    cmd.interference = inter;
    cmd.stage3DLayout = computeCommander3DStageLayout(site, cmd.placements, inter);
  }

  toggleCommanderMacroMap(forceOpen = null) {
    if (!this.state.commander) return;
    if (this.state.commander.phase === 'SETUP') {
      this.state.commander.macroMapOpen = true;
    } else {
      this.state.commander.macroMapOpen =
        forceOpen === null ? !this.state.commander.macroMapOpen : Boolean(forceOpen);
    }
    this.emitUpdate();
  }

  placeCommanderFacility(facilityKey, pt) {
    const cmd = this.state.commander;
    if (!cmd) return;
    if (cmd.phase === 'OPS' && cmd.relocateCooldownSec > 0) return;

    const site = getCommanderSiteConfig(this.state.currentScenario?.id);
    const evalRec = evaluateMacroPlacement(site, facilityKey, pt, cmd.currentWindDeg, cmd.weatherPreset);
    const wasPlaced = Boolean(cmd.placements[facilityKey]);

    cmd.placements = {
      ...cmd.placements,
      [facilityKey]: {
        ...evalRec,
        placedPhase: cmd.phase,
        relocated: wasPlaced && cmd.phase === 'OPS'
      }
    };

    if (!cmd.actionOrder.includes(facilityKey)) {
      cmd.actionOrder.push(facilityKey);
    }

    // Mirror into legacy tacticalAssets + zonePlacements so 3D view & legacy metrics stay synced
    const legacyIdMap = {
      icp: 'action_icp',
      treatment: 'action_setup_treatment',
      staging: 'action_setup_staging',
      decon: 'action_setup_decon'
    };
    const legacyId = legacyIdMap[facilityKey] || facilityKey;
    const worldX = ((evalRec.x / 100) - 0.5) * 34;
    const worldZ = ((evalRec.y / 100) - 0.5) * 28;
    this.state.tacticalAssets = [
      ...this.state.tacticalAssets.filter((a) => a.id !== legacyId),
      {
        id: legacyId,
        x: evalRec.x,
        y: evalRec.y,
        worldX,
        worldZ,
        zone: evalRec.zone,
        optimal: evalRec.optimal,
        dangerHot: evalRec.danger,
        type: legacyId
      }
    ];
    this.state.metrics.zonePlacements[legacyId] = {
      zone: evalRec.zone,
      optimal: evalRec.optimal,
      dangerHot: evalRec.danger,
      inPlume: evalRec.inPlume,
      reason: evalRec.reason
    };
    this.state.actionChecklist[legacyId] = evalRec.optimal ? 'success' : 'suboptimal';

    if (cmd.phase === 'OPS') {
      cmd.relocationCount += 1;
      if (this.state.difficulty === 'nightmare') {
        cmd.relocateCooldownSec = 12;
      }
      // Check if relocation successfully mitigated CF-1 or CF-2!
      const icpSafe = !cmd.placements.icp || !cmd.placements.icp.danger;
      const treatSafe = !cmd.placements.treatment || !cmd.placements.treatment.danger;
      if (icpSafe && treatSafe) {
        this._mitigateCriticalFail('CF-1');
      }
      if (site.requiresDecon && cmd.placements.decon && !cmd.placements.decon.danger) {
        this._mitigateCriticalFail('CF-2');
      }
      this.state.score += evalRec.optimal ? 100 : 0;
    } else {
      this.state.score += evalRec.optimal ? 160 : evalRec.danger ? -40 : 80;
    }

    this._recalcCommanderSpatialState();
    soundEngine.playPlaceFacility();
    this.emitUpdate();
  }

  submitMethaneReport({ hazardType, casualtyScale, hospital333, mutualAidPreAlert, reportHazmatDecon }) {
    const cmd = this.state.commander;
    if (!cmd) return;
    const site = getCommanderSiteConfig(this.state.currentScenario?.id);
    const accurateHazard = hazardType === site.expectedHazardType;
    const accurateScale = casualtyScale === 'mci_10_20' || casualtyScale === 'mci_30_plus';
    const firstSubmit = !cmd.methaneReport.submitted;

    cmd.methaneReport = {
      submitted: true,
      hazardType,
      casualtyScale,
      hospital333: Boolean(hospital333),
      mutualAidPreAlert: Boolean(mutualAidPreAlert),
      reportHazmatDecon: Boolean(reportHazmatDecon),
      accurateHazard,
      accurateScale,
      submittedPhase: cmd.phase
    };
    if (!cmd.actionOrder.includes('methane')) {
      cmd.actionOrder.push('methane');
    }

    if (hospital333 && this.state.metrics.hospitalCommsCalled === 0) {
      this.state.metrics.hospitalCommsCalled += 1;
      this.state.hospitals.forEach((h) => {
        h.diverting = false;
        if (h.acceptsRed) h.redCap += 2;
        h.yellowCap += 2;
      });
    }
    if (mutualAidPreAlert && firstSubmit) {
      this.state.metrics.mutualAidCalled += 1;
    }
    if (firstSubmit) {
      let pts = 140;
      if (accurateHazard) pts += 80;
      if (accurateScale) pts += 60;
      if (hospital333) pts += 60;
      this.state.score += pts;
    }
    this._mitigateCriticalFail('CF-4');
    this.emitUpdate();
  }

  launchCommanderRescue(autoTimedOut = false) {
    const cmd = this.state.commander;
    if (!cmd || cmd.phase !== 'SETUP') return;

    const site = getCommanderSiteConfig(this.state.currentScenario?.id);
    const diffCfg = DIFFICULTY_CONFIG[this.state.difficulty] || DIFFICULTY_CONFIG.combat;

    // Plan 3 Seamless Transition: Stay directly on the 3D Macro District Sandtable & zoom smoothly into live ops!
    // Commander can tap "👁️ 近景 3D 巡檢" (or any 3D station) anytime to inspect the close-up diorama!
    cmd.phase = 'OPS';
    cmd.macroMapOpen = true;
    cmd.actionOrder.push('launch_rescue');

    // Audit Stage-1 Critical Fails cleanly on launch (real consequences, zero lecturing popups!)
    const { icp, decon, treatment } = cmd.placements;
    if (!icp && !treatment) {
      this._recordCriticalFail(
        'CF-3',
        '未先控場即放行搜救',
        '尚未建立前進指揮站（ICP）與醫療處置區即核准搜救進場，造成三組運作混亂（初期效率 -35%）。'
      );
    }
    if ((icp && icp.danger) || (treatment && treatment.danger)) {
      const badName = icp?.danger && treatment?.danger ? 'ICP 與處置區' : icp?.danger ? 'ICP 指揮站' : '醫療處置區';
      this._recordCriticalFail(
        'CF-1',
        '安全隔離違規（熱區／下風處設站）',
        `${badName}設於熱區或濃煙／毒氣下風處，人員暴露於危害中（處置效率 -50%、傷患加速惡化）。`
      );
    }
    if (site.requiresDecon && (!decon || decon.danger)) {
      cmd.deconContaminationSec = 20;
      this._recordCriticalFail(
        'CF-2',
        '化災未設除污站即動員',
        '竹科化災未於安全區設立除污站（Decon）即帶出傷患，導致處置區與先遣救護車二次化學污染停擺 20 秒！'
      );
    }

    this._recalcCommanderSpatialState();
    if (site.requiresDecon && cmd.interference?.deconReverseFlow && cmd.deconContaminationSec < 15) {
      cmd.deconContaminationSec = 15;
    }

    // If hospital 333 was NOT activated in METHANE, hospitals start with tighter baseline red capacity!
    if (!cmd.methaneReport.hospital333) {
      this.state.hospitals.forEach((h) => {
        if (h.acceptsRed && h.redCap > 1) h.redCap -= 1;
      });
    }

    // Spawn 1st-alarm Hsinchu ambulances & initial wave of casualties coming out of Hot Zone!
    if (this.state.vehicles.length === 0) {
      for (let c = 0; c < diffCfg.initialCars; c++) {
        this._spawnNextCityUnit(false);
      }
      // If Commander pre-alerted mutual aid in METHANE, 1 backup arrives fast!
      if (cmd.methaneReport.mutualAidPreAlert && this.mutualRosterQueue.length > 0) {
        const mutSpec = this.mutualRosterQueue.shift();
        this.state.incomingMutualAid.push({ spec: mutSpec, arriveInSec: 12 });
      }
    }

    const initialCount = diffCfg.initialCount + 1;
    const guaranteedCats = ['red', 'yellow', 'green', 'green', 'red', 'black'];
    const newPatients = [];
    for (let i = 0; i < initialCount; i++) {
      const tpl =
        i < guaranteedCats.length
          ? this._pickWeightedTemplate(guaranteedCats[i])
          : this._pickWeightedTemplate();
      const p = new Patient(
        i + 1,
        Math.floor(this.rng() * 64) + 18,
        Math.floor(this.rng() * 56) + 18,
        tpl,
        this.rng
      );
      newPatients.push(p);
    }
    this.state.patients = newPatients;
    this._recalcCoupledManpower();

    // In CHAIN mode Act 1 -> immediately advance into Act 2 (TRIAGE) on the same live disaster!
    if (this.state.chainMode?.active && this.state.chainMode.act === 1) {
      this.advanceChainAct(!autoTimedOut);
      return;
    }

    globalEvents.emit('INCIDENT_EVENT', {
      name: autoTimedOut ? '⏱️ 建置時限屆滿・先遣隊進入熱區' : '🚀 搜救動員開始（進入階段 2 實戰）',
      publicName: '搜救組進入現場救出傷患！',
      description:
        cmd.deconContaminationSec > 0
          ? '⚠️ 未設除污站造成二次化學污染！現場救護運作受阻 20 秒，請立刻切回巨觀圖補設除污站！'
          : '特搜與檢傷組已依你架設的配置進場運作；可隨時點擊右上「巨觀圖」監控風向變化與遷站。',
      publicDescription: '搜救組開始帶出傷患！請注意三區人力平衡並留意風向變化！',
      type: cmd.deconContaminationSec > 0 ? 'PENALTY' : 'BONUS',
      value: 0
    });

    this.emitUpdate();
  }

  _formatElapsedTimestamp() {
    const elapsed = Math.max(0, this.state.totalDuration - this.state.timeLeft);
    const m = Math.floor(elapsed / 60);
    const s = String(elapsed % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  _tickSecond() {
    const diffCfg = DIFFICULTY_CONFIG[this.state.difficulty] || DIFFICULTY_CONFIG.combat;
    const role = this.state.playerRole;

    // Stage 1 (COMMANDER SETUP): 0 casualties yet, only setup timer runs!
    if (role === 'COMMANDER' && this.state.commander?.phase === 'SETUP') {
      this.state.commander.setupElapsedSec += 1;
      if (this.state.commander.setupTimeLeft !== null) {
        this.state.commander.setupTimeLeft -= 1;
        if (this.state.chainMode?.active) {
          this.state.chainMode.actTimeLeft = Math.max(0, this.state.commander.setupTimeLeft);
        }
        if (this.state.commander.setupTimeLeft <= 0) {
          this.launchCommanderRescue(true);
          return;
        }
      }
      this.emitUpdate();
      return;
    }

    // CHAIN Mode Act 2 / 3 / 4 Countdown & Seamless Relay Handoff!
    if (this.state.chainMode?.active && this.state.chainMode.act >= 2) {
      this.state.chainMode.actTimeLeft -= 1;
      if (this.state.chainMode.actTimeLeft <= 0) {
        this.advanceChainAct(false);
        return;
      }
    }

    // Commander Stage 2 (OPS): relocation cooldown, contamination halt & dynamic Phase-2 Wind Shift!
    if (role === 'COMMANDER' && this.state.commander?.phase === 'OPS') {
      const cmd = this.state.commander;
      if (cmd.relocateCooldownSec > 0) cmd.relocateCooldownSec -= 1;
      if (cmd.deconContaminationSec > 0) cmd.deconContaminationSec -= 1;

      const shiftTriggerSec = Math.round(this.state.totalDuration * 0.56);
      if (
        this.state.difficulty !== 'train' &&
        !cmd.windShifted &&
        this.state.timeLeft <= shiftTriggerSec &&
        cmd.weatherPreset
      ) {
        cmd.windShifted = true;
        cmd.currentWindDeg = cmd.weatherPreset.phase2WindFromDeg;
        const site = getCommanderSiteConfig(this.state.currentScenario?.id);
        // Re-evaluate all existing station placements immutably against the NEW wind direction!
        const nextPlacements = { ...cmd.placements };
        ['icp', 'decon', 'treatment', 'staging'].forEach((fk) => {
          const prev = nextPlacements[fk];
          if (prev) {
            const nextEval = evaluateMacroPlacement(site, fk, prev, cmd.currentWindDeg, cmd.weatherPreset);
            nextPlacements[fk] = { ...prev, ...nextEval };
          }
        });
        cmd.placements = nextPlacements;
        this._recalcCommanderSpatialState();
        const threatened =
          (cmd.placements.icp && cmd.placements.icp.danger) ||
          (cmd.placements.treatment && cmd.placements.treatment.danger);
        if (threatened) {
          this._recordCriticalFail(
            'CF-1',
            '風向突變・站點落入下風區',
            `階段 2 風向轉為 ${getWindCompassLabel(cmd.currentWindDeg)}，原設指揮站／處置區落入下風處！`
          );
        }
        globalEvents.emit('INCIDENT_EVENT', {
          name: `💨 氣象突變：轉${getWindCompassLabel(cmd.currentWindDeg)}`,
          publicName: `風向改變了（轉${getWindCompassLabel(cmd.currentWindDeg)}）！`,
          description: `${cmd.weatherPreset.phase2ShiftBrief} 請切回「巨觀圖」確認站點是否須緊急遷站！`,
          publicDescription: `${cmd.weatherPreset.phase2ShiftBrief} 快看巨觀地圖確認站點安全！`,
          type: threatened ? 'PENALTY' : 'WARNING',
          value: 0
        });
      }
    }

    if (this.state.timeLeft > 0) {
      this.state.timeLeft -= 1;

      if (this.state.triagePauseSec > 0) this.state.triagePauseSec -= 1;
      if (this.aiCounters.noCarWarnCd > 0) this.aiCounters.noCarWarnCd -= 1;

      // Incoming mutual-aid ambulances arrival countdown
      const stillIncoming = [];
      this.state.incomingMutualAid.forEach((item) => {
        item.arriveInSec -= 1;
        if (item.arriveInSec <= 0) {
          const v = this.addVehicle(item.spec, 3);
          globalEvents.emit('INCIDENT_EVENT', {
            name: `${item.spec.jurisdiction}【${item.spec.callsign}】抵達集結區`,
            publicName: `${item.spec.jurisdiction}【${item.spec.callsign}】開進現場了！`,
            description: `救護車已倒車停入集結格，現場增加 2 名救護人力！`,
            publicDescription: `支援救護車停好囉！車上 2 位救護員加入現場照顧傷患！`,
            type: 'BONUS',
            value: 0,
            vehicleId: v?.id
          });
        } else {
          stillIncoming.push(item);
        }
      });
      this.state.incomingMutualAid = stillIncoming;

      // Returning, boarding & arriving ambulances state machine for realistic 3D kinematics!
      this.state.vehicles.forEach((v) => {
        if (v.boarding && v.boardingSec > 0) {
          v.boardingSec -= 1;
          if (v.boardingSec <= 0) {
            v.boarding = false;
            v.departed = true;
            // Patients have physically reached & boarded the ambulance -> now mark transported!
            const boardIds = v.boardingPatients || v.loadedPatients || [];
            boardIds.forEach((pid) => {
              const pt = this.state.patients.find((x) => x.id === pid);
              if (pt) {
                pt.transported = true;
                pt.boardingVehicleId = null;
              }
            });
            v.boardingPatients = [];
          }
        }
        if (v.arriving && v.arriveAnimSec > 0) {
          v.arriveAnimSec -= 1;
          if (v.arriveAnimSec <= 0) v.arriving = false;
        }
        if (v.departed && v.returnInSec > 0) {
          v.returnInSec -= 1;
          if (v.returnInSec <= 0) {
            v.departed = false;
            v.arriving = true;
            v.arriveAnimSec = 4;
            v.loadedPatients = [];
            v.boardingPatients = [];
            v.carryingMinorOnly = false;
            v.destHospitalShort = null;
          }
        }
      });

      // Hospital natural ER bed turnover every 25s
      this.aiCounters.bedTurnover += 1;
      if (this.aiCounters.bedTurnover >= 25) {
        this.aiCounters.bedTurnover = 0;
        this.state.hospitals.forEach((h) => {
          if (h.yellowUsed > 0) h.yellowUsed -= 1;
          if (h.redUsed > 0 && this.rng() < 0.65) h.redUsed -= 1;
        });
      }

      // 15-second Advance Radio Warning BEFORE scheduled events hit (Feed-forward strategy!)
      this.scheduledEvents.forEach((evt) => {
        if (!evt.warningFired && !evt.fired && this.state.timeLeft === evt.triggerAt + 14) {
          evt.warningFired = true;
          globalEvents.emit('INCIDENT_EVENT', {
            name: '無線電提前預警 (14秒後)',
            publicName: '無線電預告（14 秒後）！',
            description: `特搜組回報：預計 14 秒後將有新一波重傷患救出（${evt.name}），請預留救護車與人力！`,
            publicDescription: `搜救隊預告：14 秒後還會救出新傷患，記得留救護車不要全部派光喔！`,
            type: 'WARNING',
            value: 0
          });
        }

        if (!evt.fired && this.state.timeLeft <= evt.triggerAt) {
          evt.fired = true;
          if (evt.type === 'SPAWN_PATIENTS') {
            this.spawnPatients(evt.value);
          }
          if (role === 'COMMANDER' && evt.choices) {
            this.state.activeCrisis = evt;
            soundEngine.playCrisisAlert();
          } else {
            globalEvents.emit('INCIDENT_EVENT', evt);
          }
        }
      });

      // Butterfly Effect #1: Skipping Hospital 333 causes real mid-match ER Red-Bed Diversion!
      const elapsedForButterfly = Math.max(0, this.state.totalDuration - this.state.timeLeft);
      if (
        !this.state.butterfly?.erDiversionFired &&
        this.state.metrics.hospitalCommsCalled === 0 &&
        elapsedForButterfly >= Math.round(this.state.totalDuration * 0.42) &&
        (role === 'TRANSPORT' || role === 'COMMANDER' || this.state.chainMode?.active)
      ) {
        this.state.butterfly.erDiversionFired = true;
        const targetHosp = this.state.hospitals.find((h) => h.id === 'hosp_mmh_hc' || h.id === 'hosp_cgh_hc');
        if (targetHosp && targetHosp.redCap > 1) {
          targetHosp.redCap -= 1;
          targetHosp.diverting = true;
          this.state.butterfly.divertedHospitalName = targetHosp.shortName;
          soundEngine.playCrisisAlert();
          globalEvents.emit('INCIDENT_EVENT', {
            name: `🦋 蝴蝶效應：${targetHosp.shortName} 急診滿載減床`,
            publicName: `${targetHosp.shortName} 急診滿載暫減紅床！`,
            description: `因尚未通報醫院 333 啟動大量傷病患動員，${targetHosp.shortName} 紅床暫減 1 床！立即點擊「擴床／醫院 333」即可解除並擴充床位！`,
            publicDescription: `還沒通知醫院開 333 動員，${targetHosp.shortName} 紅床變少了！快按「擴床」解除！`,
            type: 'WARNING',
            value: 0
          });
        }
      }

      // Endless Surge Mode: Escalating Casualty Waves every 26 seconds!
      if (diffCfg.isSurge && this.state.timeLeft > 15 && elapsedForButterfly > 0 && elapsedForButterfly % 26 === 0) {
        this.state.surgeWave = (this.state.surgeWave || 1) + 1;
        const waveSize = Math.min(4, 2 + Math.floor(this.state.surgeWave / 2));
        this.spawnPatients(waveSize);
        const waveBonus = 120 * this.state.surgeWave;
        this.state.score += waveBonus;
        soundEngine.playRadioSquelch();
        globalEvents.emit('INCIDENT_EVENT', {
          name: `⚡ 無盡湧入・第 ${this.state.surgeWave} 波（+${waveSize} 名傷患）`,
          publicName: `第 ${this.state.surgeWave} 波傷患湧入現場！`,
          description: `挺過前一波救援獲得 +${waveBonus} 分！第 ${this.state.surgeWave} 波共 ${waveSize} 名傷患陸續送達！`,
          publicDescription: `進入第 ${this.state.surgeWave} 波挑戰（+${waveBonus}），新傷患抵達！`,
          type: 'WARNING',
          value: waveBonus
        });
      } else {
        const streamInterval = role === 'TREATMENT' || role === 'TRANSPORT' ? 24 : 34;
        if (this.state.timeLeft > 18 && this.state.timeLeft % streamInterval === 0) {
          this.spawnPatients(role === 'COMMANDER' ? 2 : 1);
        }
      }

      Object.keys(this.state.skillsCooldown).forEach((key) => {
        if (this.state.skillsCooldown[key] > 0) {
          this.state.skillsCooldown[key] -= 1;
        }
      });
    }

    this._tickAiTeammates();
    this._recalcCoupledManpower();

    // Sample fleet, shortage & Commander 3-stage bottleneck timeline every 2 seconds
    const elapsedNow = Math.max(0, this.state.totalDuration - this.state.timeLeft);
    if (elapsedNow % 2 === 0) {
      const waitingUrgent = this.state.patients.some(
        (p) => !p.transported && !p.assignedVehicleId && p.status === 'red' && p.hp > 0
      );
      this.state.fleetTimeline.push({
        sec: elapsedNow,
        parkedCars: this.state.manpower.parkedCars,
        noCarDanger: this.state.manpower.parkedCars === 0 && waitingUrgent,
        shortage: this.state.manpower.isShortage
      });

      const triageQ = this.state.patients.filter((p) => !p.transported && p.status === 'unknown').length;
      const treatQ = this.state.patients.filter(
        (p) => !p.transported && !p.isStabilized && p.hp > 0 && (p.status === 'red' || p.status === 'yellow')
      ).length;
      const transportQ = this.state.patients.filter(
        (p) => !p.transported && !p.assignedVehicleId && (p.isStabilized || p.status === 'green') && p.status !== 'black' && p.status !== 'unknown'
      ).length;
      const alloc = this.state.staffAllocation;
      const triageStarved = triageQ >= 4 && alloc.triage <= 1;
      const treatStarved = treatQ >= 3 && alloc.treatment <= 1;
      const transportStarved = transportQ >= 4 && alloc.transport <= 1;
      const hasBottleneck = triageStarved || treatStarved || transportStarved;
      if (role === 'COMMANDER') {
        if (hasBottleneck) this.state.metrics.bottleneckSec += 2;
        else this.state.metrics.balancedSec += 2;
      }
      this.state.bottleneckTimeline.push({
        sec: elapsedNow,
        triageQ,
        treatQ,
        transportQ,
        bottleneck: triageStarved ? 'triage' : treatStarved ? 'treatment' : transportStarved ? 'transport' : null
      });
    }

    // Named Causal Blame Check (`noCar` when Red patient is waiting and a car is away carrying only Green!)
    const waitingRed = this.state.patients.find(
      (p) => !p.transported && !p.assignedVehicleId && p.status === 'red' && p.hp > 0
    );
    if (waitingRed && this.state.manpower.parkedCars === 0 && this.aiCounters.noCarWarnCd <= 0) {
      const greenCar = this.state.vehicles.find((v) => v.departed && v.carryingMinorOnly);
      if (greenCar) {
        this.aiCounters.noCarWarnCd = 16;
        const msg = `紅傷 #${waitingRed.id} 急需送醫卻沒車！【${greenCar.callsign}】正載著輕傷往${greenCar.destHospitalShort}，約 ${greenCar.returnInSec} 秒後才返回！`;
        if (!this.state.keyMistakeInsight) {
          this.state.keyMistakeInsight = `${greenCar.departTimestamp} 派【${greenCar.callsign}】載走輕傷；${this._formatElapsedTimestamp()} 紅傷 #${waitingRed.id} 急需後送時現場卻無車可用（距離該車返回尚需 ${greenCar.returnInSec} 秒）。`;
        }
        globalEvents.emit('INCIDENT_EVENT', {
          name: '無車可派（輕傷占車）',
          publicName: '糟糕！紅牌重傷沒車可坐！',
          description: msg,
          publicDescription: msg,
          type: 'PENALTY',
          value: 0
        });
      }
    }

    // Patient physiology, coupled mat-care & treatment loop (CHAIN mode inherits Act-1 Commander spatial layout!)
    const cmdOps = (role === 'COMMANDER' || this.state.chainMode?.active) && this.state.commander?.phase === 'OPS' ? this.state.commander : null;
    const hasOptimalTreatment = cmdOps
      ? Boolean(cmdOps.placements.treatment && !cmdOps.placements.treatment.danger)
      : this.state.tacticalAssets.some((a) => a.type === 'action_setup_treatment');
    const treatmentInHazard = Boolean(cmdOps?.placements?.treatment?.danger);
    const deconHalted = Boolean(cmdOps && cmdOps.deconContaminationSec > 0);
    const spatialTreatMult = cmdOps?.interference?.treatRateMult ?? 1.0;
    const treatmentZoneBonus =
      (deconHalted ? 0.25 : treatmentInHazard ? 0.5 : hasOptimalTreatment ? 1.25 : 1.0) * spatialTreatMult;

    this.state.patients.forEach((p) => {
      if (p.transported || p.hp <= 0) return;

      const worsened = p.tickDeterioration(diffCfg.decayMult);
      if (worsened) {
        p.treatmentLog = p.treatmentLog || [];
        p.treatmentLog.push({
          action: 'deteriorated',
          time: this._formatElapsedTimestamp(),
          resp: p.vitals.resp,
          crt: p.vitals.crt
        });
        // In TREATMENT mode, do NOT hint mid-game — let the officer read vitals & review case-by-case in AAR!
        if (role !== 'TREATMENT') {
          globalEvents.emit('INCIDENT_EVENT', {
            name: `病患 #${p.id} 休克惡化`,
            publicName: `傷患 #${p.id} 狀況惡化轉危急！`,
            description: `病患 #${p.id} 出現休克徵象（CRT > 2s），請改掛紅傷並優先後送！`,
            publicDescription: `傷患 #${p.id} 內出血惡化了，請換成紅牌並優先派車送醫！`,
            type: 'WARNING',
            value: 0
          });
        }
      }

      const treatingEmt = this.state.emts.find((e) => e.patientId === p.id);
      if (treatingEmt) {
        const baseHeal = treatingEmt.type === 'ALS' ? 19 : 10;
        p.hp = Math.min(100, p.hp + baseHeal * treatmentZoneBonus);
        if (p.hp >= 100) {
          p.hp = 100;
          p.isStabilized = true;
          treatingEmt.status = 'idle';
          treatingEmt.patientId = null;
          if (p.trueTriageStatus === 'red') this.state.metrics.stabilizedRedCount += 1;
          else if (p.trueTriageStatus === 'yellow') this.state.metrics.stabilizedYellowCount += 1;
          if (role === 'TREATMENT') this.state.score += p.trueTriageStatus === 'red' ? 160 : 100;
          globalEvents.emit('PATIENT_STABILIZED', { patient: p });
        }
        return;
      }

      if (p.isStabilized || p.trueTriageStatus === 'green') return;

      const unaddressedLimbBleed = p.vitals.hasLimbBleed && !p.vitals.tourniquetApplied;
      const unaddressedTorsoBleed = p.vitals.hasTorsoBleed && !p.vitals.pressureDressingApplied;
      const bleedFactor = unaddressedLimbBleed || unaddressedTorsoBleed ? 1.4 : 0.72;
      const misTriagedFactor = p.status !== 'unknown' && p.status !== p.trueTriageStatus ? 1.35 : 1.0;
      const hazardExposureFactor = treatmentInHazard && p.status !== 'unknown' ? 1.45 : 1.0;
      // Coupled "車走人也走" penalty: uncared patients on mats decay 2.1x faster!
      const uncaredPenalty = p.status !== 'unknown' && p.hasMatCare === false ? 2.1 : 0.85;
      const roleFairness = role === 'TRIAGE' && p.status === p.trueTriageStatus ? 0.55 : 0.85;

      if (p.status === 'unknown') {
        const rawDecay = p.trueTriageStatus === 'red' ? 1.3 : 0.45;
        p.hp -= rawDecay * bleedFactor * diffCfg.decayMult * roleFairness;
      } else if (p.status !== 'black') {
        const baseDecay = p.trueTriageStatus === 'red' ? 1.85 : 0.75;
        p.hp -= baseDecay * bleedFactor * misTriagedFactor * hazardExposureFactor * uncaredPenalty * diffCfg.decayMult * roleFairness;
      }

      if (p.hp <= 0) {
        p.hp = 0;
        p.diedAvoidably = true;
        p.status = 'black';
        p.trueTriageStatus = 'black';
        this.state.metrics.avoidableDeaths += 1;
        this.state.score -= 200;
        if (!this.state.keyMistakeInsight) {
          this.state.keyMistakeInsight = `${this._formatElapsedTimestamp()} 病患 #${p.id} 在現場等待期間因${p.hasMatCare === false ? '救護車派空導致現場人手不足無人照護' : '延誤穩定與後送'}而失去生命徵象。`;
        }
        globalEvents.emit('INCIDENT_EVENT', {
          name: '傷患搶救不及病故',
          publicName: '有傷患在等待中過世了...',
          description: `病患 #${p.id} 因${p.hasMatCare === false ? '現場救護員不足' : '延誤後送'}失去生命徵象 (-200)`,
          publicDescription: `傷患 #${p.id} 因為${p.hasMatCare === false ? '車開走太多導致現場沒人照顧' : '來不及送醫'}而過世 (-200)`,
          type: 'PENALTY',
          value: -200
        });
      }
    });

    const allDone =
      !diffCfg.isSurge &&
      !this.state.chainMode?.active &&
      this.state.patients.length > 0 &&
      this.state.incomingMutualAid.length === 0 &&
      this.scheduledEvents.every((e) => e.fired) &&
      this.state.patients.every((p) => p.transported || p.coveredBlack || (p.status === 'black' && p.trueTriageStatus === 'black'));

    if ((this.state.timeLeft <= 0 || allDone) && this.state.phase === 'COMMAND_CENTER') {
      this.finishMatch();
      return;
    }

    this.emitUpdate();
  }

  _tickAiTeammates() {
    const role = this.state.playerRole;
    const alloc = this.state.staffAllocation;
    const cmdOps = (role === 'COMMANDER' || this.state.chainMode?.active) && this.state.commander?.phase === 'OPS' ? this.state.commander : null;
    const hasIcp = cmdOps
      ? Boolean(cmdOps.placements.icp && !cmdOps.placements.icp.danger)
      : this.state.tacticalAssets.some((a) => a.type === 'action_icp');
    const noCommandPenalty = cmdOps && !cmdOps.placements.icp && !cmdOps.placements.treatment ? 0.65 : 1.0;
    const deconPenalty = cmdOps && cmdOps.deconContaminationSec > 0 ? 0.35 : 1.0;
    const carryMult = cmdOps?.interference?.carryRateMult ?? 1.0;
    const transportInterMult = cmdOps?.interference?.transportRateMult ?? 1.0;
    const icpBoost = (hasIcp ? 1.25 : 1.0) * noCommandPenalty * deconPenalty;

    if (role !== 'TRIAGE' && this.state.triagePauseSec <= 0) {
      const teams = role === 'COMMANDER' ? alloc.triage : 2;
      if (teams > 0) {
        this.aiCounters.triage += teams * icpBoost * carryMult;
        if (this.aiCounters.triage >= 8) {
          this.aiCounters.triage = 0;
          const target = this.state.patients.find((p) => !p.transported && p.status === 'unknown');
          if (target) {
            if (target.vitals.resp === 0 && target.vitals.airwayObstruction && role !== 'TREATMENT') {
              target.openAirway();
            }
            if (role === 'TREATMENT' && target.trueTriageStatus === 'red' && this.rng() < 0.35) {
              target.status = 'yellow';
              target.aiUnderTriaged = true;
              target.lastExpectedStatus = 'red';
              this.state.metrics.underTriageSpawned += 1;
            } else {
              target.status = target.trueTriageStatus;
              target.lastExpectedStatus = target.trueTriageStatus;
            }
            if (role === 'COMMANDER') this.state.score += 100;
          }
        }
      }
    }

    if (role !== 'TREATMENT') {
      const teams = role === 'COMMANDER' ? alloc.treatment : 2;
      if (teams > 0) {
        this.aiCounters.treatment += teams * icpBoost;
        if (this.aiCounters.treatment >= 6) {
          this.aiCounters.treatment = 0;
          const candidates = this.state.patients
            .filter(
              (p) =>
                !p.transported &&
                !p.isStabilized &&
                p.hp > 0 &&
                (p.status === 'red' || p.status === 'yellow') &&
                !this.state.emts.some((e) => e.patientId === p.id)
            )
            .sort((a, b) => (a.status === 'red' ? -1 : 1));

          if (candidates.length > 0) {
            const target = candidates[0];
            if (target.vitals.hasLimbBleed && !target.vitals.tourniquetApplied && role !== 'TRIAGE') {
              target.applyTourniquet();
            } else if (target.vitals.hasTorsoBleed && !target.vitals.pressureDressingApplied && role !== 'TRIAGE') {
              target.applyPressureDressing();
            }
            this.assignBestAvailableEmt(target.id);
          }
        }
      }
    }

    if (role !== 'TRANSPORT') {
      const teams = role === 'COMMANDER' ? alloc.transport : 2;
      if (teams > 0) {
        const threshold = role === 'TREATMENT' ? 5 : 9;
        this.aiCounters.transport += teams * icpBoost * transportInterMult;
        if (this.aiCounters.transport >= threshold) {
          this.aiCounters.transport = 0;
          // Smart AI Transport won't waste the LAST ambulance on a Green patient if Red/Yellow remain!
          const parkedCars = this.state.vehicles.filter((v) => !v.departed && !v.boarding && !v.arriving);
          const hasUrgentOnScene = this.state.patients.some(
            (p) => !p.transported && (p.status === 'red' || p.status === 'yellow' || p.status === 'unknown')
          );

          const readyList = this.state.patients
            .filter((p) => {
              if (p.transported || p.assignedVehicleId) return false;
              if (p.isStabilized && (p.status === 'red' || p.status === 'yellow')) return true;
              if (p.status === 'green' && (parkedCars.length >= 2 || !hasUrgentOnScene)) return true;
              return false;
            })
            .sort((a, b) => {
              const rank = { red: 0, yellow: 1, green: 2 };
              return (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
            });

          if (readyList.length > 0 && parkedCars.length > 0) {
            const p = readyList[0];
            const freeVeh =
              p.status === 'red'
                ? parkedCars.find((v) => v.level === 'ALS') || parkedCars[0]
                : parkedCars.find((v) => v.level === 'BLS') || parkedCars[0];

            let bestHosp = this.state.hospitals[0];
            if (p.status === 'red') {
              bestHosp =
                this.state.hospitals.find((h) => h.acceptsRed && h.redUsed < h.redCap) || this.state.hospitals[0];
            } else {
              bestHosp =
                this.state.hospitals.find((h) => !h.acceptsRed && h.yellowUsed < h.yellowCap) ||
                this.state.hospitals.find((h) => h.yellowUsed < h.yellowCap) ||
                this.state.hospitals[2];
            }

            freeVeh.loadedPatients = [p.id];
            p.assignedVehicleId = freeVeh.id;
            this.dispatchVehicle(freeVeh.id, bestHosp.id, true);
          }
        }
      }
    }
  }

  setPlayerCallsign(name) {
    const clean = HistoryService.setActivePlayer(name);
    this.state.playerCallsign = clean;
    if (this.state.lastSavedRecord) {
      HistoryService.updateRecordPlayerName(this.state.lastSavedRecord.id, clean);
      this.state.lastSavedRecord.player = clean;
    }
    this.emitUpdate();
  }

  openProgressReview(returnPhase = null) {
    this.state.previousPhase = returnPhase || (this.state.phase !== 'PROGRESS_REVIEW' ? this.state.phase : 'DISPATCH');
    this.state.phase = 'PROGRESS_REVIEW';
    this.emitUpdate();
  }

  closeProgressReview() {
    this.state.phase = this.state.previousPhase || 'DISPATCH';
    this.emitUpdate();
  }

  finishMatch() {
    if (this.timerId) clearInterval(this.timerId);
    // Final Commander Critical Fail Audit (CF-4 METHANE & CF-6 Avoidable Deaths)
    if (this.state.playerRole === 'COMMANDER' && this.state.commander) {
      const cmd = this.state.commander;
      if (!cmd.methaneReport.submitted) {
        this._recordCriticalFail(
          'CF-4',
          '未發送 119 METHANE 初報',
          '全場未向 119 勤務中心發送 METHANE 初報與責任醫院動員預警，造成資訊斷鏈。'
        );
      }
      const deathLimit = this.state.difficulty === 'train' ? 3 : 2;
      if ((this.state.metrics.avoidableDeaths || 0) >= deathLimit) {
        this._recordCriticalFail(
          'CF-6',
          '現場大量可避免死亡',
          `演練期間累積 ${this.state.metrics.avoidableDeaths} 名可避免死亡，達重大失職門檻（≥ ${deathLimit} 人）。`
        );
      }
    }
    if (this.state.activeCrisis) {
      soundEngine.playCrisisAlert();
    }
    this.state.phase = 'AFTER_ACTION_REPORT';
    soundEngine.setMusicState((this.state.metrics.avoidableDeaths || 0) === 0 ? 'AAR_WIN' : 'AAR_SOLEMN', 0);
    const earnedXp = Math.max(50, Math.round(Math.max(0, this.state.score) / 12));
    this.state.earnedXp = earnedXp;
    this.state.careerXp = this.addCareerXp(earnedXp);
    this.state.lastSavedRecord = HistoryService.recordMatch(this.state);
    this.emitUpdate();
  }

  spawnPatients(count) {
    const role = this.state.playerRole;
    for (let i = 0; i < count; i++) {
      const forcedCat =
        role === 'TREATMENT' ? (this.rng() < 0.55 ? 'red' : 'yellow') : null;
      const tpl = this._pickWeightedTemplate(forcedCat);
      const newId =
        this.state.patients.length > 0 ? Math.max(...this.state.patients.map((p) => p.id)) + 1 : 1;
      const p = new Patient(
        newId,
        Math.floor(this.rng() * 68) + 16,
        Math.floor(this.rng() * 58) + 16,
        tpl,
        this.rng
      );
      if (role === 'TRANSPORT') {
        p.status = p.trueTriageStatus;
        p.lastExpectedStatus = p.trueTriageStatus;
      }
      this.state.patients.push(p);
    }
    this._recalcCoupledManpower();
  }

  requestMoreCasualties() {
    if (this.state.skillsCooldown.search_wave > 0) return;
    this.state.skillsCooldown.search_wave = 6;
    this.spawnPatients(3);

    if (this.state.playerRole === 'TREATMENT') {
      const untriaged = this.state.patients.filter((p) => p.status === 'unknown').slice(0, 2);
      untriaged.forEach((p) => {
        if (p.trueTriageStatus === 'red' && this.rng() < 0.38) {
          p.status = 'yellow';
          p.aiUnderTriaged = true;
          this.state.metrics.underTriageSpawned += 1;
        } else {
          p.status = p.trueTriageStatus;
        }
        p.lastExpectedStatus = p.trueTriageStatus;
      });
    }

    this.state.score += 80;
    this._recalcCoupledManpower();
    this.emitUpdate();
  }

  applyEmergencyKit(patientId) {
    if (this.state.skillsCooldown.emergency_kit > 0) return false;
    const p = this.state.patients.find((x) => x.id === patientId);
    if (!p || p.isStabilized || p.hp <= 0) return false;

    this.state.skillsCooldown.emergency_kit = 5;
    const hpBefore = Math.round(p.hp);
    const isSmart = p.status === 'red' || p.trueTriageStatus === 'red' || p.hp <= 68;
    if (isSmart) {
      this.state.metrics.emergencyKitSmartCount += 1;
    } else {
      this.state.metrics.emergencyKitWastedCount += 1;
    }

    p.treatmentLog = p.treatmentLog || [];
    p.treatmentLog.push({
      action: 'kit',
      time: this._formatElapsedTimestamp(),
      hpBefore,
      patientStatus: p.status,
      trueStatus: p.trueTriageStatus,
      isSmart
    });

    p.hp = Math.min(100, p.hp + 30);
    soundEngine.playLsi('kit');
    this.state.score += isSmart ? 70 : 15;
    if (p.hp >= 100) {
      p.hp = 100;
      p.isStabilized = true;
      if (p.trueTriageStatus === 'red') this.state.metrics.stabilizedRedCount += 1;
      else if (p.trueTriageStatus === 'yellow') this.state.metrics.stabilizedYellowCount += 1;
      const emt = this.state.emts.find((e) => e.patientId === p.id);
      if (emt) {
        emt.status = 'idle';
        emt.patientId = null;
      }
      this.state.score += 100;
    }
    // No mid-game coaching hint in TREATMENT mode — audited case-by-case in AAR!
    this.emitUpdate();
    return true;
  }

  upgradePatientToRed(patientId) {
    const p = this.state.patients.find((x) => x.id === patientId);
    if (!p || p.status === 'red') return;

    const isTrulyRed = p.trueTriageStatus === 'red' || p.hasDeteriorated || p.aiUnderTriaged;
    p.status = 'red';
    p.treatmentLog = p.treatmentLog || [];
    p.treatmentLog.push({
      action: 'upgrade_red',
      time: this._formatElapsedTimestamp(),
      wasTrulyRed: isTrulyRed,
      resp: p.vitals.resp,
      crt: p.vitals.crt,
      mentalRaw: p.vitals.mentalRaw
    });

    if (isTrulyRed) {
      p.aiUnderTriaged = false;
      this.state.metrics.interceptedUpgrades += 1;
      this.state.score += 180;
    } else {
      this.state.metrics.falseUpgrades += 1;
      this.state.score -= 70;
    }

    // In TREATMENT mode, keep execution neutral with NO mid-game spoiler; explain case-by-case in AAR!
    if (this.state.playerRole !== 'TREATMENT') {
      globalEvents.emit('INCIDENT_EVENT', {
        name: isTrulyRed ? '✓ 攔截潛伏紅傷' : '改列紅傷處置',
        publicName: isTrulyRed ? '成功發現危急傷患！' : '已將傷患改列紅區',
        description: `已將病患 #${p.id} 改掛紅傷。`,
        publicDescription: `已將 #${p.id} 換成紅牌。`,
        type: isTrulyRed ? 'BONUS' : 'WARNING',
        value: isTrulyRed ? 180 : -70
      });
    }
    this._recalcCoupledManpower();
    this.emitUpdate();
  }

  /**
   * Cover Black deceased patient on mat (hand over to police, 0 ambulances wasted, +60 management score)
   */
  coverBlackPatient(patientId) {
    const p = this.state.patients.find((x) => x.id === patientId);
    if (!p || p.status !== 'black' || p.coveredBlack) return;
    p.coveredBlack = true;
    this.state.score += 60;
    this.emitUpdate();
  }

  adjustStaffAllocation(group, delta) {
    const alloc = this.state.staffAllocation;
    if (!alloc || alloc[group] === undefined) return;

    if (delta > 0) {
      const used = alloc.triage + alloc.treatment + alloc.transport;
      if (used < alloc.totalPool) {
        alloc[group] += 1;
      } else {
        const others = ['triage', 'treatment', 'transport']
          .filter((g) => g !== group && alloc[g] > 0)
          .sort((a, b) => alloc[b] - alloc[a]);
        if (others.length > 0) {
          alloc[others[0]] -= 1;
          alloc[group] += 1;
        }
      }
    } else if (delta < 0 && alloc[group] > 0) {
      alloc[group] -= 1;
    }
    this.state.metrics.staffAdjustCount += 1;
    this.emitUpdate();
  }

  resolveCrisis(choiceIndex) {
    const crisis = this.state.activeCrisis;
    if (!crisis || !crisis.choices) return;
    const choice = crisis.choices[choiceIndex] || crisis.choices[0];
    const isSafe = choice.effect === 'SAFE_PAUSE';

    this.state.score += choice.scoreDelta;
    this.state.metrics.crisesResolved += 1;

    // Safe crisis countermeasures MUST be deployed manually by the Commander on the Macro Map (ZERO auto-placement!)
    if (this.state.commander && isSafe) {
      const site = getCommanderSiteConfig(this.state.currentScenario?.id);
      const deployCatalog = {
        evt_collapse_aftershock: {
          icon: '🚧',
          label: '餘震警戒封鎖線',
          sub: '外圍封鎖撤離線',
          radiusPct: site.hotRadiusPct + 4,
          rule: 'perimeter',
          hint: '請點選熱區外緣上風處劃設餘震封鎖線'
        },
        evt_train_smoke: {
          icon: '💨',
          label: '消防排煙與上風防線',
          sub: '上風排煙壓制陣地',
          radiusPct: 12,
          rule: 'upwind',
          hint: '請點選上風安全處部署消防排煙防線'
        },
        evt_chem_wind: {
          icon: '🚿',
          label: '緊急簡易除污走廊',
          sub: '上風／側風沖水除污',
          radiusPct: 13,
          rule: 'upwind',
          hint: '請點選上風／側風緩衝帶設立緊急除污走廊'
        },
        evt_stadium_surge: {
          icon: '👮',
          label: '警力單向救護專道',
          sub: '外圍人車分流專道',
          radiusPct: 13,
          rule: 'cold',
          hint: '請點選外圍冷區幹道指定警力單向救護專道'
        },
        evt_pileup_fire: {
          icon: '🚒',
          label: '消防水線擴大警戒圈',
          sub: '水線掩護警戒防線',
          radiusPct: site.hotRadiusPct + 5,
          rule: 'perimeter',
          hint: '請點選事故外緣上風處部署消防水線警戒圈'
        },
        evt_family_media: {
          icon: '⛺',
          label: '冷區家屬與媒體窗口',
          sub: '外圍統一接待・保護急救線',
          radiusPct: 10,
          rule: 'cold',
          hint: '請點選外圍冷區指定家屬與媒體統一窗口'
        }
      };
      const spec = deployCatalog[crisis.id] || {
        icon: '🛡️',
        label: `${crisis.name}・安全防線`,
        sub: choice.proLabel || '安全處置位置',
        radiusPct: 11,
        rule: 'upwind',
        hint: '請在巨觀地圖點選安全部署位置'
      };
      this.state.commander.pendingCrisisDeployment = {
        crisisId: crisis.id,
        crisisName: crisis.name,
        time: this._formatElapsedTimestamp(),
        ...spec
      };
      // Automatically open Macro Map so Commander personally designates the deployment coordinates!
      this.state.commander.macroMapOpen = true;
    }

    if (isSafe) {
      this.state.metrics.crisesSafeChoices += 1;
      this.state.triagePauseSec = 4;
      const pend = this.state.commander?.pendingCrisisDeployment;
      globalEvents.emit('INCIDENT_EVENT', {
        name: `📍 請指定【${pend?.label || crisis.name}】部署位置`,
        publicName: `請在地圖上點選【${pend?.label || '安全防線'}】位置！`,
        description: `${pend?.hint || '請指揮官直接在巨觀地圖上點擊部署位置'}（系統不自動放置，確認位置後可切回 3D 實戰）。`,
        publicDescription: `${pend?.hint || '請在地圖點擊要架設的位置！'}`,
        type: 'WARNING',
        value: choice.scoreDelta
      });
    } else if (choice.effect === 'RISKY_RUSH') {
      this.state.metrics.crisesRiskyChoices += 1;
      this._recordCriticalFail(
        'CF-5',
        '二次災害冒進指揮（安全失職）',
        `面對【${crisis.name}】未先撤離或管制安全而強行冒進，造成現場二次傷害風險。`
      );
      if (!this.state.keyMistakeInsight) {
        this.state.keyMistakeInsight = `${this._formatElapsedTimestamp()} 面對【${crisis.name}】未優先確保現場安全而強行冒進，造成二次風險與額外傷患。`;
      }
      this.spawnPatients(1);
      globalEvents.emit('INCIDENT_EVENT', {
        name: '⚠️ 冒進指揮風險警示（已標示於巨觀圖）',
        publicName: '太冒險了！造成額外危險！',
        description: `未執行安全管制強行推進，現場新增 1 名受波及傷患 (${choice.scoreDelta})！`,
        publicDescription: `沒有先避開危險導致現場多出 1 位受傷者 (${choice.scoreDelta})！`,
        type: 'PENALTY',
        value: choice.scoreDelta
      });
    }
    this.state.activeCrisis = null;
    this.emitUpdate();
  }

  /**
   * Commander manually designates coordinates on the 3D Macro Map for a pending sudden-crisis countermeasure!
   */
  placeCrisisMarker(pt) {
    const cmd = this.state.commander;
    const pending = cmd?.pendingCrisisDeployment;
    if (!cmd || !pending || !pt) return;

    const site = getCommanderSiteConfig(this.state.currentScenario?.id);
    const evalBase = evaluateMacroPlacement(
      site,
      pending.rule === 'cold' ? 'staging' : pending.rule === 'upwind' ? 'decon' : 'treatment',
      pt,
      cmd.currentWindDeg,
      cmd.weatherPreset
    );

    let safe = !evalBase.inHot && !evalBase.inPlume;
    let reason = '設於上風安全位置，有效發揮突發處置效能';

    if (pending.rule === 'cold') {
      if (evalBase.inHot || evalBase.inPlume) {
        safe = false;
        reason = '誤設於熱區或下風煙霧帶，家屬／車流面臨二次風險！';
      } else if (evalBase.zone !== 'cold') {
        safe = false;
        reason = '過於靠近暖區急救核心，建議改設於外圍冷區！';
      } else {
        safe = true;
        reason = '設於外圍冷區，有效分流且不干擾急救動線！';
      }
    } else if (pending.rule === 'perimeter') {
      if (evalBase.inPlume) {
        safe = false;
        reason = '封鎖／水線陣地落入下風濃煙區，威脅執行人員安全！';
      } else if (evalBase.distPct < site.hotRadiusPct - 4) {
        safe = false;
        reason = '過深進入災害熱區核心，容易遭受二次落石／高熱傷害！';
      } else if (evalBase.distPct > site.warmRadiusPct + 18) {
        safe = false;
        reason = '距離事故核心過遠，封鎖／水線無法有效掩護熱區外緣！';
      } else {
        safe = true;
        reason = '精準部署於熱區上風外緣警戒帶，有效隔離二次災害！';
      }
    } else {
      // upwind
      if (evalBase.inHot) {
        safe = false;
        reason = '誤入高危害熱區核心！';
      } else if (evalBase.inPlume) {
        safe = false;
        reason = '位於濃煙／毒氣下風處，違反上風部署原則！';
      }
    }

    cmd.crisisMarkers = [
      ...(cmd.crisisMarkers || []).filter((m) => m.crisisId !== pending.crisisId),
      {
        id: `CM-${pending.crisisId}-${Date.now()}`,
        crisisId: pending.crisisId,
        crisisName: pending.crisisName,
        icon: pending.icon,
        label: pending.label,
        sub: safe ? pending.sub : '⚠️ 部署位置欠佳',
        x: Math.round(pt.x * 10) / 10,
        y: Math.round(pt.y * 10) / 10,
        radiusPct: pending.radiusPct,
        safe,
        reason,
        time: this._formatElapsedTimestamp()
      }
    ];
    cmd.pendingCrisisDeployment = null;
    if (pending.crisisId === 'evt_stadium_surge' && safe && this.state.butterfly) {
      this.state.butterfly.corridorSpeedupActive = true;
    }

    const delta = safe ? 100 : -60;
    this.state.score += delta;
    soundEngine.playPlaceFacility();

    globalEvents.emit('INCIDENT_EVENT', {
      name: safe ? `✓ 已部署【${pending.label}】` : `⚠️ 【${pending.label}】位置警示`,
      publicName: safe ? `成功部署【${pending.label}】！` : `【${pending.label}】位置有風險！`,
      description: `${reason}（${delta >= 0 ? `+${delta}` : delta}），可隨時點右上「返回 3D 實戰」。`,
      publicDescription: `${reason}（${delta >= 0 ? `+${delta}` : delta}）`,
      type: safe ? 'BONUS' : 'WARNING',
      value: delta
    });

    this.emitUpdate();
  }

  performPatientLSI(patientId, lsiType) {
    const p = this.state.patients.find((x) => x.id === patientId);
    if (!p) return null;

    p.treatmentLog = p.treatmentLog || [];

    if (lsiType === 'airway') {
      soundEngine.playLsi('airway');
      const needed = p.vitals.resp === 0 || p.vitals.initialApnea;
      const wasUnopened = !p.vitals.airwayOpened;
      const resumed = p.openAirway();
      if (wasUnopened) {
        if (needed) {
          this.state.metrics.lsiPerformed += 1;
          this.state.metrics.lsiDoneAirway += 1;
          p.treatmentLog.push({ action: 'lsi_airway', time: this._formatElapsedTimestamp(), resumed, needed: true });
          if (resumed) this.state.score += 100;
        } else {
          p.treatmentLog.push({ action: 'lsi_airway', time: this._formatElapsedTimestamp(), resumed: false, needed: false });
        }
      }
      this.emitUpdate();
      return { type: 'airway', resumed };
    }

    if (lsiType === 'tourniquet') {
      soundEngine.playLsi('tourniquet');
      const needed = Boolean(p.vitals.hasLimbBleed);
      const wrongSiteTorso = Boolean(p.vitals.hasTorsoBleed);
      if (needed) {
        const applied = p.applyTourniquet();
        if (applied) {
          this.state.metrics.lsiPerformed += 1;
          this.state.metrics.lsiDoneBleed += 1;
          p.treatmentLog.push({ action: 'lsi_tourniquet', time: this._formatElapsedTimestamp(), needed: true, wrongSite: false });
          this.state.score += 80;
          this.emitUpdate();
        }
        return { type: 'tourniquet', applied };
      } else if (!p.vitals.tourniquetAttemptedUnneeded) {
        p.vitals.tourniquetAttemptedUnneeded = true;
        if (wrongSiteTorso) {
          p.vitals.tourniquetWrongSite = true;
          this.state.metrics.lsiMissedBleed += 1;
          this.state.score -= 50;
        }
        p.treatmentLog.push({
          action: 'lsi_tourniquet',
          time: this._formatElapsedTimestamp(),
          needed: false,
          wrongSite: wrongSiteTorso
        });
        this.emitUpdate();
      }
      return { type: 'tourniquet', applied: false, wrongSite: wrongSiteTorso };
    }

    if (lsiType === 'pressure') {
      soundEngine.playLsi('pressure');
      const needed = Boolean(p.vitals.hasTorsoBleed);
      if (needed) {
        const applied = p.applyPressureDressing();
        if (applied) {
          this.state.metrics.lsiPerformed += 1;
          this.state.metrics.lsiDoneBleed += 1;
          p.treatmentLog.push({ action: 'lsi_pressure', time: this._formatElapsedTimestamp(), needed: true });
          this.state.score += 80;
          this.emitUpdate();
        }
        return { type: 'pressure', applied };
      } else if (!p.vitals.pressureAttemptedUnneeded) {
        p.vitals.pressureAttemptedUnneeded = true;
        p.treatmentLog.push({ action: 'lsi_pressure', time: this._formatElapsedTimestamp(), needed: false });
        this.emitUpdate();
      }
      return { type: 'pressure', applied: false };
    }
    return null;
  }

  processTriage(patientId, selectedColor, assessDurationSec = null) {
    const p = this.state.patients.find((x) => x.id === patientId);
    if (!p) return;

    const PRIORITY_ORDER = { red: 3, yellow: 2, green: 1, black: 0 };
    const oldStatus = p.status;
    const expectedNow = p.trueTriageStatus;
    const oldIsCorrect = oldStatus === 'unknown' ? null : p.lastExpectedStatus === oldStatus;

    // Check clinical LSI omissions BEFORE committing tag!
    let lsiOmissionReason = null;
    if (oldStatus === 'unknown') {
      if ((p.vitals.resp === 0 || p.vitals.initialApnea) && !p.vitals.airwayOpened) {
        this.state.metrics.lsiMissedAirway += 1;
        lsiOmissionReason = p.vitals.airwayObstruction
          ? '無呼吸未先「暢通呼吸道」，險將可救活的舌根阻塞紅傷誤判黑牌！'
          : '無呼吸傷患依 START 原則須先執行「暢通呼吸道」確認無自發呼吸才可判黑！';
      } else if (p.vitals.hasLimbBleed && !p.vitals.tourniquetApplied) {
        this.state.metrics.lsiMissedBleed += 1;
        lsiOmissionReason = '四肢動脈大出血未先「四肢止血帶」即貼牌，傷患將持續失血惡化！';
      } else if (p.vitals.hasTorsoBleed && !p.vitals.pressureDressingApplied) {
        this.state.metrics.lsiMissedBleed += 1;
        lsiOmissionReason = p.vitals.tourniquetWrongSite
          ? '胸腹部出血不可使用止血帶，應採「加壓止血／胸封」處置！'
          : '胸腹部出血未先執行「加壓止血／胸封」即貼牌，傷患持續出血休克！';
      }
    }

    p.status = selectedColor;
    p.lastExpectedStatus = expectedNow;
    p.triageHistory.push({
      selected: selectedColor,
      expected: expectedNow,
      timeLeft: this.state.timeLeft
    });

    if (oldStatus === 'unknown') {
      this.state.metrics.triageTotalCount += 1;
      if (typeof assessDurationSec === 'number' && assessDurationSec > 0 && assessDurationSec < 120) {
        this.state.metrics.triageDecisionSecs.push(Math.round(assessDurationSec));
      }
    }

    const newIsCorrect = expectedNow === selectedColor;
    const isUnderTriage = (PRIORITY_ORDER[selectedColor] ?? 0) < (PRIORITY_ORDER[expectedNow] ?? 0);
    const isOverTriage = (PRIORITY_ORDER[selectedColor] ?? 0) > (PRIORITY_ORDER[expectedNow] ?? 0);

    // Clinical coaching message explaining WHY
    let clinicalReason = '';
    if (!newIsCorrect) {
      if (isUnderTriage) {
        if (oldStatus === 'unknown') this.state.metrics.underTriageCount += 1;
        clinicalReason =
          expectedNow === 'red'
            ? `嚴重低估！呼吸 ${p.vitals.resp}/分、CRT ${p.vitals.crt}s 屬危急紅傷（低估致命）`
            : `低估傷勢！無法行走且生命徵象穩定應判黃傷`;
        if (!this.state.keyMistakeInsight && this.state.playerRole === 'TRIAGE') {
          this.state.keyMistakeInsight = `${this._formatElapsedTimestamp()} 檢傷低估 #${p.id}（實為${expectedNow === 'red' ? '紅傷' : '黃傷'}卻判為${selectedColor}），危急傷患恐延誤處置！`;
        }
      } else if (isOverTriage) {
        if (oldStatus === 'unknown') this.state.metrics.overTriageCount += 1;
        clinicalReason =
          expectedNow === 'green'
            ? `過度檢傷！可自行行走直接判綠傷，避免佔用重傷資源`
            : expectedNow === 'yellow'
              ? `過度檢傷！呼吸≤30、CRT≤2s 且意識清醒應判黃傷`
              : `過度檢傷！開呼吸道後仍無呼吸應判黑傷`;
      }
    } else {
      if (oldStatus === 'unknown') this.state.metrics.triageCorrectCount += 1;
      if (oldStatus === 'yellow' && selectedColor === 'red' && p.hasDeteriorated) {
        this.state.metrics.retriageUpgradeCount += 1;
      }
    }

    if (newIsCorrect) {
      this.state.combo += 1;
      this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
    } else {
      this.state.combo = 0;
    }
    soundEngine.playTriageTag(newIsCorrect, this.state.combo);

    const comboBonus = newIsCorrect && this.state.combo >= 3 ? Math.min(120, (this.state.combo - 2) * 30) : 0;
    const lsiPenalty = lsiOmissionReason ? -60 : 0;
    const speedBonus = newIsCorrect && typeof assessDurationSec === 'number' && assessDurationSec <= 10 ? 40 : 0;

    if (oldIsCorrect === null) {
      if (newIsCorrect) {
        const gained = 200 + comboBonus + speedBonus + lsiPenalty;
        this.state.score += gained;
        globalEvents.emit('TRIAGE_CORRECT', {
          patient: p,
          bonus: gained,
          combo: this.state.combo,
          warning: lsiOmissionReason,
          fastBonus: speedBonus > 0
        });
      } else {
        // Under-triage hurts more clinically (-160) than Over-triage (-70)!
        const pen = (isUnderTriage ? -160 : -70) + lsiPenalty;
        this.state.score += pen;
        globalEvents.emit('TRIAGE_INCORRECT', {
          patient: p,
          penalty: pen,
          reason: lsiOmissionReason || clinicalReason,
          isUnderTriage
        });
      }
    } else if (oldIsCorrect && !newIsCorrect) {
      this.state.score -= 220;
      globalEvents.emit('TRIAGE_INCORRECT', { patient: p, penalty: -220, reason: clinicalReason, isUnderTriage });
    } else if (!oldIsCorrect && newIsCorrect) {
      this.state.score += 260 + comboBonus;
      globalEvents.emit('TRIAGE_CORRECT', { patient: p, bonus: 260 + comboBonus, combo: this.state.combo });
    } else {
      if (newIsCorrect) globalEvents.emit('TRIAGE_CORRECT', { patient: p, bonus: 0, combo: this.state.combo });
      else globalEvents.emit('TRIAGE_INCORRECT', { patient: p, penalty: 0, reason: clinicalReason, isUnderTriage });
    }

    this._recalcCoupledManpower();
    this.emitUpdate();
  }

  processActionChecklist(actionId, placementBonus = 0, coords = null, placedZone = null) {
    if (actionId === 'action_request_als') {
      this.requestMutualAidFleet();
      return;
    }

    const action = expectedActions.find((a) => a.id === actionId);
    if (!action) return;

    if (coords) {
      const optimalZone =
        actionId === 'action_setup_treatment' ? 'warm' : 'cold';
      const actualZone = placedZone || 'cold';
      const isOptimal = actualZone === optimalZone;
      const isDangerHot = actualZone === 'hot';

      this.state.tacticalAssets = [
        ...this.state.tacticalAssets.filter((a) => a.id !== actionId),
        {
          id: actionId,
          x: coords.x,
          y: coords.y,
          worldX: coords.worldX,
          worldZ: coords.worldZ,
          zone: actualZone,
          optimal: isOptimal,
          type: actionId
        }
      ];
      this.state.metrics.zonePlacements[actionId] = {
        zone: actualZone,
        optimalZone,
        optimal: isOptimal,
        dangerHot: isDangerHot
      };

      const zoneNames = { hot: '紅區（熱區）', warm: '黃區（暖區）', cold: '藍區（冷區）' };
      const optName = zoneNames[optimalZone];
      const actName = zoneNames[actualZone];

      const alreadyAwarded = Boolean(this.state.actionChecklist[actionId]);
      this.state.actionChecklist[actionId] = isOptimal ? 'success' : 'suboptimal';

      if (isDangerHot) {
        const pen = alreadyAwarded ? -40 : -80;
        this.state.score += pen;
        if (!this.state.keyMistakeInsight) {
          this.state.keyMistakeInsight = `${this._formatElapsedTimestamp()} 將【${action.title}】誤設於高危害熱區，違反 ICS 安全分區原則（應設於${optName}）！`;
        }
        globalEvents.emit('INCIDENT_EVENT', {
          name: '⚠️ 設站安全違規（誤入熱區）',
          publicName: '太靠近危險熱區了！',
          description: `【${action.title}】設於${actName}易遭二次危害，請重新點擊${optName}設置！(${pen})`,
          publicDescription: `把【${action.title}】放在危險區太危險了，請改點${optName}重新設置！(${pen})`,
          type: 'PENALTY',
          value: pen
        });
      } else {
        const earned = alreadyAwarded
          ? isOptimal
            ? 80
            : 0
          : (action.bonus || 100) + placementBonus;
        this.state.score += earned;
        globalEvents.emit('INCIDENT_EVENT', {
          name: isOptimal ? '✓ ICS 分區設站精準' : '⚠️ 分區尚可優化',
          publicName: isOptimal ? '設站位置完美！' : '位置可用但還能更好',
          description: isOptimal
            ? `【${action.title}】精準設於${actName}！(+${earned})`
            : `【${action.title}】設於${actName}（最佳建議：${optName}，可隨時重設）(+${earned})`,
          publicDescription: isOptimal
            ? `【${action.title}】放在最安全的${actName}！(+${earned})`
            : `【${action.title}】放在${actName}，移到${optName}效率更高！(+${earned})`,
          type: isOptimal ? 'BONUS' : 'WARNING',
          value: earned
        });
      }
      this.emitUpdate();
      return;
    }

    if (action.isCooldownAction) {
      if (this.state.skillsCooldown[actionId] > 0) return;
      this.state.skillsCooldown[actionId] = action.cooldownTime;

      if (actionId === 'action_megaphone') {
        let collected = 0;
        this.state.patients.forEach((p) => {
          if (
            !p.transported &&
            p.status === 'unknown' &&
            (p.trueTriageStatus === 'green' || p.vitals?.mentalRaw === 'obedient_walking')
          ) {
            p.status = 'green';
            p.lastExpectedStatus = 'green';
            p.evacuatedByMegaphone = true;
            collected++;
          }
        });
        this.state.metrics.megaphoneEvacCount += collected;
        this.state.lastMegaphoneTs = Date.now();
        soundEngine.playMegaphone();
        const bonus = collected * 60;
        this.state.score += bonus;
        this._recalcCoupledManpower();
        globalEvents.emit('INCIDENT_EVENT', {
          name: '擴音器輕傷疏散',
          publicName: '廣播疏散啟動！',
          description:
            collected > 0
              ? `${collected} 名可行走輕傷患聽從廣播，正自行步行移往綠區安全地墊！(+${bonus})`
              : '目前現場無尚未標記之可行走輕傷患。',
          publicDescription:
            collected > 0
              ? `有 ${collected} 位走得動的輕傷民眾正自己走到綠色安全區！(+${bonus})`
              : '目前現場沒有還沒檢查且走得動的人囉！',
          type: 'BONUS',
          value: bonus
        });
        this.emitUpdate();
        return;
      }

      if (actionId === 'action_hospital_comms') {
        this.state.metrics.hospitalCommsCalled += 1;
        this.state.skillsCooldown.hosp_comms = 26;
        this.state.hospitals.forEach((h) => {
          h.diverting = false;
          if (h.acceptsRed) h.redCap += 2;
          h.yellowCap += 2;
        });
        const earned = 180;
        this.state.score += earned;
        this.state.actionChecklist[actionId] = 'success';
        globalEvents.emit('INCIDENT_EVENT', {
          name: '✓ 責任醫院 333 動員擴床',
          publicName: '大醫院啟動緊急擴床！',
          description: `已通報大新竹責任醫院啟動大量傷病患 333 機制，各院重傷／黃傷床位各 +2！(+${earned})`,
          publicDescription: `通知大醫院多開緊急床位成功，各院收治能量大幅提升！(+${earned})`,
          type: 'BONUS',
          value: earned
        });
        this.emitUpdate();
        return;
      }
      return;
    }

    const alreadyAwarded = Boolean(this.state.actionChecklist[actionId]);
    this.state.actionChecklist[actionId] = 'success';

    if (!alreadyAwarded) {
      const earned = (action.bonus || 100) + placementBonus;
      this.state.score += earned;
      globalEvents.emit('INCIDENT_EVENT', {
        name: '戰術決策完成',
        publicName: '完成救援部署！',
        description: `執行【${action.title}】(+${earned})`,
        publicDescription: `完成【${action.title}】獲得 +${earned} 分！`,
        type: 'BONUS',
        value: earned
      });
    }
    this.emitUpdate();
  }

  addVehicle(specOrName, arriveAnimSec = 0) {
    const spec =
      typeof specOrName === 'string'
        ? { callsign: specOrName, branch: '三民', jurisdiction: '新竹市', isMutualAid: false, level: 'ALS', capacity: 1 }
        : specOrName;

    const bayIndex = this.state.vehicles.length;
    const veh = {
      id: this.vehicleCounter++,
      callsign: spec.callsign,
      name: `${spec.callsign} (${spec.jurisdiction}${spec.level === 'ALS' ? '主力' : '雙載'})`,
      branch: spec.branch,
      jurisdiction: spec.jurisdiction,
      isMutualAid: Boolean(spec.isMutualAid),
      level: spec.level || 'ALS',
      capacity: 3, // Supports solo Red (1), Yellow+Green carpool (2), or Green x3 carpool (3)!
      bayIndex,
      loadedPatients: [],
      arriving: arriveAnimSec > 0,
      arriveAnimSec,
      boarding: false,
      boardingSec: 0,
      boardingPatients: [],
      departed: false,
      returnInSec: 0,
      carryingMinorOnly: false,
      destHospitalShort: null,
      departTimestamp: null
    };
    this.state.vehicles.push(veh);
    this._recalcCoupledManpower();
    return veh;
  }

  selectHospital(hospitalId) {
    this.state.selectedHospitalId = hospitalId;
    this.emitUpdate();
  }

  /**
   * 1-Click Smart Dispatch (Solo OR Carpool: Yellow + 1 Green, or up to 3 Greens!)
   * Just like MCI-Game's frictionless dispatch + hospital routing!
   */
  quickDispatchPatient(primaryPatientId, mode = 'solo', explicitHospitalId = null) {
    const primary = this.state.patients.find((p) => p.id === primaryPatientId && !p.transported && !p.boardingVehicleId);
    if (!primary) return;

    const parked = this.state.vehicles.filter((v) => !v.departed && !v.boarding && !v.arriving);
    if (parked.length === 0) return;

    // Pick best parked vehicle: ALS (91) preferred for Red, BLS (92) preferred for Yellow/Green/Carpool
    const chosenVeh =
      primary.status === 'red'
        ? parked.find((v) => v.level === 'ALS') || parked[0]
        : parked.find((v) => v.level === 'BLS') || parked[0];

    const passengers = [primary.id];

    if (mode === 'carpool') {
      const readyGreens = this.state.patients.filter(
        (p) => !p.transported && !p.boardingVehicleId && !p.assignedVehicleId && p.id !== primary.id && p.status === 'green'
      );
      if (primary.status === 'yellow' && readyGreens.length > 0) {
        passengers.push(readyGreens[0].id);
      } else if (primary.status === 'green') {
        readyGreens.slice(0, 2).forEach((g) => passengers.push(g.id));
      }
    }

    // Clear from any other vehicle first
    this.state.vehicles.forEach((veh) => {
      veh.loadedPatients = veh.loadedPatients.filter((id) => !passengers.includes(id));
    });

    chosenVeh.loadedPatients = passengers;
    passengers.forEach((pid) => {
      const pt = this.state.patients.find((x) => x.id === pid);
      if (pt) {
        pt.assignedVehicleId = chosenVeh.id;
        const emt = this.state.emts.find((e) => e.patientId === pt.id);
        if (emt) {
          emt.status = 'idle';
          emt.patientId = null;
        }
      }
    });

    this.dispatchVehicle(chosenVeh.id, explicitHospitalId, false);
  }

  assignPatientToVehicle(patientId, vehicleId) {
    const v = this.state.vehicles.find((veh) => veh.id === vehicleId);
    if (!v || v.departed || v.loadedPatients.length >= v.capacity) return;

    this.state.vehicles.forEach((veh) => {
      veh.loadedPatients = veh.loadedPatients.filter((id) => id !== patientId);
    });

    const p = this.state.patients.find((x) => x.id === patientId);
    if (p) {
      const emt = this.state.emts.find((e) => e.patientId === p.id);
      if (emt) {
        emt.status = 'idle';
        emt.patientId = null;
      }
      v.loadedPatients.push(patientId);
      p.assignedVehicleId = vehicleId;
    }
    this.emitUpdate();
  }

  unassignPatientFromVehicle(patientId) {
    this.state.vehicles.forEach((veh) => {
      veh.loadedPatients = veh.loadedPatients.filter((id) => id !== patientId);
    });
    const p = this.state.patients.find((x) => x.id === patientId);
    if (p) p.assignedVehicleId = null;
    this.emitUpdate();
  }

  assignEmt(emtId, patientId, byPlayer = false) {
    const emt = this.state.emts.find((e) => e.id === emtId);
    const patient = this.state.patients.find((p) => p.id === patientId);
    if (!emt || !patient || patient.isStabilized || patient.hp <= 0 || patient.status === 'black') return;
    emt.status = 'busy';
    emt.patientId = patientId;

    if (byPlayer && this.state.playerRole === 'TREATMENT') {
      const isRed = patient.status === 'red' || patient.trueTriageStatus === 'red';
      const hasRedWaiting = this.state.patients.some(
        (x) => !x.transported && !x.isStabilized && x.hp > 0 && x.status === 'red' && x.id !== patient.id && !this.state.emts.some((e) => e.patientId === x.id)
      );
      patient.treatmentLog = patient.treatmentLog || [];
      patient.treatmentLog.push({
        action: 'assign_emt',
        time: this._formatElapsedTimestamp(),
        emtId: emt.id,
        emtType: emt.type,
        patientStatus: patient.status,
        trueStatus: patient.trueTriageStatus,
        hadRedWaiting: hasRedWaiting
      });
      if (emt.type === 'ALS') {
        if (isRed) {
          this.state.metrics.alsToRedCount += 1;
          this.state.score += 40;
        } else {
          this.state.metrics.alsToYellowCount += 1;
          if (hasRedWaiting) {
            this.state.score -= 30;
          }
        }
      } else {
        if (isRed) this.state.metrics.blsToRedCount += 1;
        else {
          this.state.metrics.blsToYellowCount += 1;
          this.state.score += 25;
        }
      }
    }
    this.emitUpdate();
  }

  assignEmtByType(patientId, preferredType = 'ALS') {
    const chosen = this.state.emts.find((e) => e.status === 'idle' && e.type === preferredType);
    if (chosen) {
      this.assignEmt(chosen.id, patientId, true);
      return chosen;
    }
    return null;
  }

  assignBestAvailableEmt(patientId, byPlayer = false) {
    const patient = this.state.patients.find((p) => p.id === patientId);
    const idleAls = this.state.emts.find((e) => e.status === 'idle' && e.type === 'ALS');
    const idleBls = this.state.emts.find((e) => e.status === 'idle' && e.type === 'BLS');
    const preferBls = patient && patient.status === 'yellow' && idleBls;
    const chosen = preferBls ? idleBls : idleAls || idleBls;
    if (chosen) {
      this.assignEmt(chosen.id, patientId, byPlayer);
      return chosen;
    }
    return null;
  }

  unassignEmt(emtId) {
    const emt = this.state.emts.find((e) => e.id === emtId);
    if (emt && emt.status === 'busy') {
      emt.status = 'idle';
      emt.patientId = null;
      this.emitUpdate();
    }
  }

  dispatchVehicle(vehicleId, explicitHospitalId = null, byAi = false) {
    const v = this.state.vehicles.find((veh) => veh.id === vehicleId);
    if (!v || v.departed || v.boarding || v.arriving || v.loadedPatients.length === 0) return;

    const hospId = explicitHospitalId || this.state.selectedHospitalId;
    const hosp = this.state.hospitals.find((h) => h.id === hospId) || this.state.hospitals[0];
    const hasStaging = this.state.tacticalAssets.some((a) => a.type === 'action_setup_staging');

    let vehicleScore = 0;
    let overloadPenalty = 0;
    let orderPenalty = 0;
    const passengerObjs = v.loadedPatients.map((pid) => this.state.patients.find((x) => x.id === pid)).filter(Boolean);
    const allMinor = passengerObjs.every((p) => p.status === 'green');
    const hasRedWaitingOnMat = this.state.patients.some(
      (p) => !p.transported && !v.loadedPatients.includes(p.id) && p.status === 'red' && p.hp > 0
    );
    const remainingParkedAfter = this.state.vehicles.filter((veh) => !veh.departed && !veh.boarding && !veh.arriving && veh.id !== v.id).length;

    // Warn & penalize if player sends away the LAST ambulance with only Green/Yellow while Red is waiting!
    if (!byAi && hasRedWaitingOnMat && !passengerObjs.some((p) => p.status === 'red') && remainingParkedAfter === 0) {
      orderPenalty = -150;
    }

    if (passengerObjs.length > 1) {
      this.state.metrics.carpoolCount += 1;
      vehicleScore += (passengerObjs.length - 1) * 70; // Carpool efficiency bonus!
    }

    let specialtyBonusTotal = 0;
    const specialtyLabels = [];

    passengerObjs.forEach((p) => {
      const trueColor = p.trueTriageStatus;
      const specMatch = this._evaluateHospitalSpecialtyMatch(p, hosp);
      if (trueColor !== 'black') {
        this.state.metrics.specialtyTotal += 1;
        if (specMatch.bonus > 0) {
          this.state.metrics.specialtyMatches += 1;
          specialtyBonusTotal += specMatch.bonus;
          if (specMatch.label) specialtyLabels.push(specMatch.label);
        }
      }

      if (trueColor === 'red') {
        vehicleScore += p.isStabilized ? 460 : 340;
        if (v.level === 'ALS') vehicleScore += 90; // 91 ALS escort bonus
        if (hosp.id === 'hosp_ntuh_hc' || hosp.id === 'hosp_mmh_hc' || hosp.id === 'hosp_tonyen') {
          vehicleScore += 80;
        }
        if (this.state.metrics.firstRedTransportSec === null) {
          this.state.metrics.firstRedTransportSec = this.state.totalDuration - this.state.timeLeft;
        }
        if (!hosp.acceptsRed || hosp.redUsed >= hosp.redCap) {
          overloadPenalty -= 220;
          this.state.metrics.hospitalOverloads += 1;
        } else {
          hosp.redUsed += 1;
        }
      } else if (trueColor === 'yellow') {
        vehicleScore += p.isStabilized ? 280 : 210;
        if (hosp.yellowUsed >= hosp.yellowCap) {
          overloadPenalty -= 100;
          this.state.metrics.hospitalOverloads += 1;
        } else {
          hosp.yellowUsed += 1;
        }
      } else if (trueColor === 'green') {
        vehicleScore += hasRedWaitingOnMat && remainingParkedAfter <= 1 ? 30 : 120;
      } else if (p.status === 'black') {
        vehicleScore -= 350;
      }

      // Keep patient visible walking/wheeling to ambulance rear doors until boarding completes!
      p.boardingVehicleId = v.id;
      p.transportedTo = hosp.shortName || hosp.name;
      this.state.metrics.evacuatedCount += 1;
    });

    const totalDelta = vehicleScore + specialtyBonusTotal + overloadPenalty + orderPenalty;
    const netScore = byAi ? Math.round(totalDelta * 0.55) : totalDelta;
    this.state.score += netScore;

    // Realistic boarding phase (3s + spatial interference penalty) BEFORE ambulance closes doors and pulls out!
    const extraPassengers = Math.max(0, passengerObjs.length - 1);
    const boardExtra = (this.state.playerRole === 'COMMANDER' || this.state.chainMode?.active) ? (this.state.commander?.interference?.boardExtraSec || 0) : 0;
    const corridorBoost = this.state.butterfly?.corridorSpeedupActive ? 0.75 : 1.0;
    const baseTurnaround = Math.round(((hosp.etaMin || 4) * 3.8 * (1 + extraPassengers * 0.15) + extraPassengers * 2 + boardExtra) * corridorBoost);
    v.boarding = true;
    v.boardingSec = 3 + boardExtra;
    v.boardingPatients = passengerObjs.map((p) => p.id);
    v.departed = false;
    v.arriving = false;
    v.returnInSec = hasStaging ? Math.max(8, baseTurnaround - 4) : Math.max(8, baseTurnaround);
    v.carryingMinorOnly = allMinor;
    v.destHospitalShort = hosp.shortName || hosp.name;
    v.departTimestamp = this._formatElapsedTimestamp();

    this._recalcCoupledManpower();
    soundEngine.playSirenPass();

    this.state.dispatchHistory.push({
      time: v.departTimestamp,
      elapsedSec: Math.max(0, this.state.totalDuration - this.state.timeLeft),
      callsign: v.callsign,
      hospital: v.destHospitalShort,
      count: passengerObjs.length,
      colors: passengerObjs.map((p) => p.status),
      carsLeft: this.state.manpower.parkedCars,
      emtsLeft: this.state.manpower.onSceneEmts,
      specialtyNote: specialtyLabels[0] || null
    });

    if (!byAi) {
      let coachingTitle = specialtyLabels.length > 0 ? `✓ 專科分流精準（${v.destHospitalShort}）` : '救護車分流發車';
      let coachingDesc = `【${v.callsign}】載送 ${passengerObjs.length} 名傷患往${v.destHospitalShort}${specialtyLabels.length > 0 ? `｜${specialtyLabels[0]}` : ''}（現場剩 ${this.state.manpower.parkedCars} 車 / ${this.state.manpower.onSceneEmts} 名救護員）`;

      if (orderPenalty < 0) {
        coachingTitle = '⚠️ 優先序失當（紅傷仍在等車）';
        coachingDesc = `紅區仍有危急傷患待送，卻將最後一台【${v.callsign}】先給了較輕傷患！(${netScore})`;
      } else if (overloadPenalty < 0) {
        coachingTitle = `⚠️ ${v.destHospitalShort} 重傷滿床超載`;
        coachingDesc = `${v.destHospitalShort}${!hosp.acceptsRed ? '無重度外傷床' : '紅傷床已滿'}，強行送入導致轉院延誤！(${netScore})`;
      } else if (this.state.manpower.isShortage) {
        coachingTitle = '⚠️ 車走人走・現場人力吃緊';
        coachingDesc = `【${v.callsign}】出發往${v.destHospitalShort}，注意現場僅剩 ${this.state.manpower.onSceneEmts} 名救護員（需求 ${this.state.manpower.neededEmts} 名）！`;
      }

      globalEvents.emit('INCIDENT_EVENT', {
        name: coachingTitle,
        publicName: coachingTitle,
        description: coachingDesc,
        publicDescription: coachingDesc,
        type: netScore < 0 || orderPenalty < 0 ? 'PENALTY' : this.state.manpower.isShortage ? 'WARNING' : 'BONUS',
        value: netScore
      });
    }

    this.emitUpdate();
  }

  getState() {
    return {
      ...this.state,
      chainMode: this.state.chainMode ? { ...this.state.chainMode } : null,
      butterfly: this.state.butterfly ? { ...this.state.butterfly } : null,
      commander: this.state.commander
        ? {
            ...this.state.commander,
            placements: { ...(this.state.commander.placements || {}) },
            crisisMarkers: [...(this.state.commander.crisisMarkers || [])]
          }
        : null
    };
  }

  emitUpdate() {
    globalEvents.emit('STATE_UPDATE', this.getState());
  }
}

export const gameState = new StateManager();

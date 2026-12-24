/**
 * HistoryService — Multi-Player Local & Classroom Match History + 5-Axis MCI Growth Analytics
 * Records every completed match with player callsign, role, scenario, 5 core disaster-management
 * dimensions (0-100), key causal mistakes, and seed so players/instructors can track progress over time.
 */

const HISTORY_STORAGE_KEY = 'allhazards_match_history_v1';
const ACTIVE_PLAYER_KEY = 'allhazards_active_callsign';
const KNOWN_PLAYERS_KEY = 'allhazards_known_callsigns';

const PRIORITY_RANK = { red: 3, yellow: 2, green: 1, black: 0 };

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
   * Compute 5 standardized 0-100 MCI Management Competency Scores + Overall Mastery Index (0-100)
   */
  evaluateMatchDimensions(state) {
    const patients = state.patients || [];
    const metrics = state.metrics || {};
    const total = Math.max(1, patients.length);
    const liveInitial = Math.max(
      1,
      patients.filter((p) => !(p.category === 'black' && !p.vitals?.airwayObstruction)).length
    );

    const triaged = patients.filter((p) => p.status !== 'unknown');
    const correctTriaged = triaged.filter((p) => p.status === p.trueTriageStatus).length;
    const undertriaged = triaged.filter(
      (p) => (PRIORITY_RANK[p.status] ?? 0) < (PRIORITY_RANK[p.trueTriageStatus] ?? 0)
    ).length;

    // 1. 檢傷精準度 (Triage Accuracy: accuracy weighted by coverage & heavy undertriage deduction)
    const rawAcc = triaged.length > 0 ? (correctTriaged / triaged.length) * 100 : 75;
    const coverageRatio = Math.min(1, triaged.length / Math.max(1, total * 0.75));
    const dimTriage = Math.max(
      10,
      Math.min(100, Math.round(rawAcc * (0.7 + 0.3 * coverageRatio) - undertriaged * 8))
    );

    // 2. 救命處置力 (LSI & Stabilization)
    const criticalList = patients.filter((p) => p.trueTriageStatus === 'red' || p.trueTriageStatus === 'yellow');
    const stabilizedOrSaved = criticalList.filter((p) => p.isStabilized || p.transported).length;
    const lsiBonus = Math.min(25, (metrics.lsiPerformed || 0) * 10 + (metrics.interceptedUpgrades || 0) * 12);
    const dimTreatment = Math.max(
      15,
      Math.min(
        100,
        Math.round(
          (criticalList.length > 0 ? (stabilizedOrSaved / criticalList.length) * 80 : 78) + lsiBonus
        )
      )
    );

    // 3. 黃金後送時效 (Golden-Hour Evacuation)
    const evacuated = metrics.evacuatedCount || patients.filter((p) => p.transported).length;
    const evacRatio = Math.min(1, evacuated / liveInitial);
    const firstRedSec = metrics.firstRedTransportSec;
    const speedBonus =
      firstRedSec === null || firstRedSec === undefined
        ? 0
        : firstRedSec <= 35
          ? 25
          : firstRedSec <= 65
            ? 15
            : 5;
    const dimEvacuation = Math.max(15, Math.min(100, Math.round(evacRatio * 78 + speedBonus)));

    // 4. 醫院與車力資源控管 (Hospital & Coupled Fleet Balance)
    const overloads = metrics.hospitalOverloads || 0;
    const carpoolBonus = Math.min(16, (metrics.carpoolCount || 0) * 8);
    const noCarPenalty = state.keyMistakeInsight ? 14 : 0;
    const dimResource = Math.max(
      15,
      Math.min(100, Math.round(88 - overloads * 22 - noCarPenalty + carpoolBonus))
    );

    // 5. 傷患存活保護力 (Zero Avoidable Deaths)
    const deaths = metrics.avoidableDeaths || 0;
    const dimSurvival = Math.max(0, Math.min(100, 100 - deaths * 28));

    // Overall 0-100 Mastery Index & Letter Grade
    const mastery = Math.round(
      dimTriage * 0.24 +
        dimTreatment * 0.20 +
        dimEvacuation * 0.20 +
        dimResource * 0.16 +
        dimSurvival * 0.20
    );

    const grade = mastery >= 90 ? 'S' : mastery >= 80 ? 'A' : mastery >= 68 ? 'B' : 'C';

    return {
      mastery,
      grade,
      accuracyPct: Math.round(rawAcc),
      undertriagedCount: undertriaged,
      evacuatedCount: evacuated,
      avoidableDeaths: deaths,
      firstRedTransportSec: firstRedSec ?? null,
      hospitalOverloads: overloads,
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
      difficulty: state.difficulty || 'combat',
      seedString: state.seedString || '',
      scenarioId: scenario.id || 'scenario_collapse',
      scenarioTitle: scenario.title || '重大災害事件',
      rawScore: state.score || 0,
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
      `"${(r.notes || []).join('；').replace(/"/g, '""')}"`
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

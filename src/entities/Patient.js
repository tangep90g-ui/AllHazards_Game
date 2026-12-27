export default class Patient {
  constructor(id, x, y, template, rng = Math.random) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.templateId = template.id || template.name;
    this.category = template.category || 'green';

    const crtRange = template.vitals.crt || [0.8, 1.6];
    const respRange = template.vitals.respiration || [14, 20];
    const mentalList = template.vitals.mental || ['obedient_walking'];

    const resp = this._randomRange(respRange[0], respRange[1], rng);
    const crt = this._randomDecimal(crtRange[0], crtRange[1], rng);
    const mentalRaw = mentalList[Math.floor(rng() * mentalList.length)];

    const bleedType =
      template.bleedType ||
      (template.hasTorsoBleed ? 'torso' : template.hasMassiveBleed ? 'limb' : null);
    const hasLimbBleed = bleedType === 'limb';
    const hasTorsoBleed = bleedType === 'torso';

    this.vitals = {
      resp,
      initialResp: resp,
      initialApnea: resp === 0,
      airwayObstruction: Boolean(template.airwayObstruction),
      airwayOpened: false,

      crt,
      initialCrt: crt,
      bleedType,
      hasLimbBleed,
      hasTorsoBleed,
      // Strictly TRUE only for compressible extremity arterial hemorrhage (NEVER for chest/abdomen torso wounds!)
      hasMassiveBleed: hasLimbBleed,
      tourniquetApplied: false,
      tourniquetAttemptedUnneeded: false,
      tourniquetWrongSite: false,
      pressureDressingApplied: false,
      pressureAttemptedUnneeded: false,

      mentalRaw,
      initialMentalRaw: mentalRaw,
      traumaSymptomPro: template.traumaSymptomPro || null,
      traumaSymptomPublic: template.traumaSymptomPublic || null,
      injuryPro: template.injuryPro || '外傷待評估',
      injuryPublic: template.injuryPublic || '受傷等待檢查'
    };

    this.canDeteriorateToRed = Boolean(template.canDeteriorateToRed);
    this.hasDeteriorated = false;
    this.secondsUntreated = 0;

    this.hp = this.category === 'black' && !this.vitals.airwayObstruction ? 0 : (this.category === 'red' ? 78 : 95);
    this.isStabilized = false;
    this.transported = false;
    this.assignedVehicleId = null;
    this.diedAvoidably = false;

    this.status = 'unknown';
    this.triageHistory = []; // [{ color, expectedAtTime, timestamp }]
    this.treatmentLog = []; // Case-by-case clinical audit log for Treatment Officer AAR debrief
    this.trueTriageStatus = this._calculateTrueStatus();
  }

  _randomRange(min, max, rng) {
    if (min === max) return min;
    return Math.floor(rng() * (max - min + 1)) + min;
  }

  _randomDecimal(min, max, rng) {
    if (min === max) return min;
    return parseFloat((rng() * (max - min) + min).toFixed(1));
  }

  /**
   * Perform START Airway Repositioning (Head-tilt / Chin-lift or Jaw-thrust)
   * Returns true if breathing resumed.
   */
  openAirway() {
    if (this.vitals.airwayOpened) return this.vitals.resp > 0;
    this.vitals.airwayOpened = true;
    if (this.vitals.airwayObstruction && this.hp > 0) {
      this.vitals.resp = 28;
      this.trueTriageStatus = 'red';
      return true;
    }
    this.trueTriageStatus = this._calculateTrueStatus();
    return false;
  }

  /**
   * Apply Tourniquet strictly for compressible extremity (limb) massive hemorrhage (NEVER for chest/abdomen!)
   */
  applyTourniquet() {
    if (!this.vitals.hasLimbBleed || this.vitals.tourniquetApplied) return false;
    this.vitals.tourniquetApplied = true;
    // Tourniquet controls further shock progression, though initial START tag remains RED
    this.vitals.crt = Math.max(1.8, parseFloat((this.vitals.crt - 0.8).toFixed(1)));
    return true;
  }

  /**
   * Apply Direct Pressure / Occlusive Chest Seal for non-compressible torso/chest/abdomen bleeding
   */
  applyPressureDressing() {
    if (!this.vitals.hasTorsoBleed || this.vitals.pressureDressingApplied) return false;
    this.vitals.pressureDressingApplied = true;
    this.vitals.crt = Math.max(2.1, parseFloat((this.vitals.crt - 0.4).toFixed(1)));
    return true;
  }

  /**
   * Dynamic physiology tick called every second for unstabilized patients
   */
  tickDeterioration(difficultyMultiplier = 1) {
    if (this.transported || this.isStabilized || this.hp <= 0) return false;
    this.secondsUntreated += 1;

    // Latent internal-bleeding / burn shock patient transitioning from Yellow -> Red
    const thresholdSec = Math.round(42 / difficultyMultiplier);
    if (this.canDeteriorateToRed && !this.hasDeteriorated && this.secondsUntreated >= thresholdSec) {
      this.hasDeteriorated = true;
      this.vitals.crt = 2.8;
      this.vitals.initialCrt = 2.8;
      this.vitals.resp = Math.max(this.vitals.resp, 32);
      this.vitals.traumaSymptomPro = '休克惡化：末梢冰冷、微血管充填延長';
      this.vitals.traumaSymptomPublic = '狀況惡化！臉色發白、回血變超慢！';
      this.trueTriageStatus = 'red';
      return true; // Notify UI that patient deteriorated
    }
    return false;
  }

  _calculateTrueStatus() {
    const { resp, initialCrt, crt, mentalRaw, airwayObstruction, airwayOpened } = this.vitals;

    // 1. Walking -> Green
    if (mentalRaw === 'obedient_walking') return 'green';

    // 2. Respiration & Airway
    if (resp === 0) {
      // Under START, an obstructed airway patient who recovers breathing upon airway opening is RED
      if (airwayObstruction && !airwayOpened) return 'red';
      return 'black';
    }
    if (resp > 30) return 'red';

    // 3. Perfusion (CRT) — use initialCrt so applying a tourniquet doesn't penalize tagging RED
    const effectiveCrt = Math.max(initialCrt || 0, crt || 0);
    if (effectiveCrt > 2.0 || (crt === 0 && resp === 0)) return 'red';

    // 4. Mental status
    if (mentalRaw === 'unconscious' || mentalRaw === 'confused_immobile') return 'red';
    if (mentalRaw === 'obedient_immobile') return 'yellow';

    return 'red';
  }
}

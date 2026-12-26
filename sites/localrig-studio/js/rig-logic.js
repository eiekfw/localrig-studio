/**
 * Pure deterministic rig evaluator, Pareto frontier solver, Rig A vs Rig B comparator,
 * browser-local private vault (sly_data boundary), read-only dossier pre-check,
 * and Web Crypto SHA-256 + ECDSA P-256 receipt engine.
 */
import { HARDWARE_CATALOG, STUDIO_MODELS, findHardwareById, findStudioModelById } from "./hardware-catalog.js";
import {
  QUANT_PROFILES,
  KV_QUANT_PROFILES,
  VALID_CONTEXT_LENGTHS,
  evaluateRigFit,
  calculateTcoBreakEven,
  signCanonicalDossier,
  verifyCanonicalDossier,
} from "./vram-physics.js";

export class RigStudioStore {
  constructor() {
    this.version = 1;
    // Public rig configuration (visible to local page and agents)
    this.config = {
      hardwareId: "rtx-5090",
      gpuCount: 1,
      includeHostSystem: true,
      psuWatts: 1000,
      modelId: "qwen3-32b",
      quant: "Q4_K_M",
      kvQuant: "FP16",
      contextLength: 32768,
      concurrency: 1,
      monthlyTokensMillions: 80,
      cloudPriceOverrideUsd: null,
    };

    // Secondary comparison rig B (for side-by-side Rig A vs Rig B bench panel)
    this.compareConfig = {
      hardwareId: "rtx-3090",
      gpuCount: 2,
      includeHostSystem: true,
      psuWatts: 1200,
    };

    // Browser-local private vault (kept strictly local / sly_data — NEVER sent to peer origins)
    this.privateVault = {
      budgetCapUsd: 4000,
      electricityRatePerKwh: 0.16,
      maxSustainedWatts: 850,
      projectCodename: "Internal-Local-Lab",
    };

    this.sealedDossiers = [];
    this.nextDossierId = 1;
  }

  getPublicHardwareCatalog() {
    return HARDWARE_CATALOG.map((h) => ({ ...h }));
  }

  getPublicModels() {
    return STUDIO_MODELS.map((m) => ({ ...m }));
  }

  evaluateConfiguration(args = {}) {
    const hardwareId = args.hardwareId ?? this.config.hardwareId;
    const hardware = findHardwareById(hardwareId);
    if (!hardware) {
      return { ok: false, field: "hardwareId", reason: `Unknown hardware ID "${hardwareId}".` };
    }
    const modelId = args.modelId ?? this.config.modelId;
    const model = findStudioModelById(modelId);
    if (!model) {
      return { ok: false, field: "modelId", reason: `Unknown model ID "${modelId}".` };
    }
    const gpuCount = hardware.isUnified ? 1 : Number(args.gpuCount ?? this.config.gpuCount);
    if (!Number.isInteger(gpuCount) || gpuCount < 1 || gpuCount > hardware.maxCount) {
      return { ok: false, field: "gpuCount", reason: `${hardware.name} supports 1 to ${hardware.maxCount} unit(s).` };
    }
    const quant = args.quant ?? this.config.quant;
    if (!QUANT_PROFILES[quant]) {
      return { ok: false, field: "quant", reason: `Unsupported quantization "${quant}".` };
    }
    const kvQuant = args.kvQuant ?? this.config.kvQuant;
    if (!KV_QUANT_PROFILES[kvQuant]) {
      return { ok: false, field: "kvQuant", reason: `Unsupported KV cache quantization "${kvQuant}".` };
    }
    const contextLength = Number(args.contextLength ?? this.config.contextLength);
    if (!Number.isInteger(contextLength) || contextLength < 1024 || contextLength > 131072) {
      return { ok: false, field: "contextLength", reason: "contextLength must be an integer between 1024 and 131072." };
    }
    const concurrency = Number(args.concurrency ?? this.config.concurrency);
    if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16) {
      return { ok: false, field: "concurrency", reason: "concurrency must be an integer between 1 and 16." };
    }
    const includeHostSystem = args.includeHostSystem !== undefined ? Boolean(args.includeHostSystem) : this.config.includeHostSystem;
    const psuWatts = args.psuWatts !== undefined ? Number(args.psuWatts) : this.config.psuWatts;
    if (!hardware.isUnified && (!Number.isInteger(psuWatts) || psuWatts < 450 || psuWatts > 3000)) {
      return { ok: false, field: "psuWatts", reason: "PSU wattage must be between 450W and 3000W." };
    }

    const fit = evaluateRigFit(hardware, model, {
      quant,
      kvQuant,
      contextLength,
      concurrency,
      gpuCount,
      psuWatts,
      includeHostSystem,
    });
    return {
      ok: true,
      hardware,
      model,
      fit,
    };
  }

  configureRig(args = {}) {
    const evaluated = this.evaluateConfiguration(args);
    if (!evaluated.ok) {
      return evaluated;
    }
    const monthlyTokensMillions = args.monthlyTokensMillions !== undefined
      ? Number(args.monthlyTokensMillions)
      : this.config.monthlyTokensMillions;
    if (!Number.isFinite(monthlyTokensMillions) || monthlyTokensMillions < 1 || monthlyTokensMillions > 2000) {
      return { ok: false, field: "monthlyTokensMillions", reason: "Monthly token volume must be between 1 and 2000 million tokens." };
    }

    this.config = {
      hardwareId: evaluated.hardware.id,
      gpuCount: evaluated.fit.gpuCount,
      includeHostSystem: args.includeHostSystem !== undefined ? Boolean(args.includeHostSystem) : this.config.includeHostSystem,
      psuWatts: evaluated.fit.selectedPsuW,
      modelId: evaluated.model.id,
      quant: evaluated.fit.vram.quant,
      kvQuant: evaluated.fit.vram.kvQuant,
      contextLength: evaluated.fit.vram.contextLength,
      concurrency: evaluated.fit.vram.concurrency,
      monthlyTokensMillions,
      cloudPriceOverrideUsd: args.cloudPriceOverrideUsd !== undefined ? args.cloudPriceOverrideUsd : this.config.cloudPriceOverrideUsd,
    };
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      fit: evaluated.fit,
    };
  }

  setCompareRig(args = {}) {
    const hardwareId = args.hardwareId ?? this.compareConfig.hardwareId;
    const hardware = findHardwareById(hardwareId);
    if (!hardware) {
      return { ok: false, field: "hardwareId", reason: `Unknown comparison hardware ID "${hardwareId}".` };
    }
    const gpuCount = hardware.isUnified ? 1 : Math.min(hardware.maxCount, Math.max(1, Number(args.gpuCount ?? this.compareConfig.gpuCount)));
    const psuWatts = hardware.isUnified ? 0 : Math.max(650, Math.min(3000, Number(args.psuWatts ?? Math.ceil((hardware.tdpW * gpuCount + 250) / 100) * 100)));
    this.compareConfig = {
      hardwareId: hardware.id,
      gpuCount,
      includeHostSystem: args.includeHostSystem !== undefined ? Boolean(args.includeHostSystem) : this.compareConfig.includeHostSystem,
      psuWatts,
    };
    return { ok: true, compareConfig: { ...this.compareConfig } };
  }

  /**
   * Deterministic Side-by-Side Rig A vs Rig B comparator for the same model workload.
   */
  compareRigs(args = {}) {
    const workload = {
      modelId: args.modelId ?? this.config.modelId,
      quant: args.quant ?? this.config.quant,
      kvQuant: args.kvQuant ?? this.config.kvQuant,
      contextLength: args.contextLength ?? this.config.contextLength,
      concurrency: args.concurrency ?? this.config.concurrency,
      monthlyTokensMillions: args.monthlyTokensMillions ?? this.config.monthlyTokensMillions,
    };

    const rigAArgs = {
      ...workload,
      hardwareId: args.hardwareIdA ?? this.config.hardwareId,
      gpuCount: args.gpuCountA ?? this.config.gpuCount,
      includeHostSystem: args.includeHostSystemA ?? this.config.includeHostSystem,
      psuWatts: args.psuWattsA ?? this.config.psuWatts,
    };
    const rigBArgs = {
      ...workload,
      hardwareId: args.hardwareIdB ?? this.compareConfig.hardwareId,
      gpuCount: args.gpuCountB ?? this.compareConfig.gpuCount,
      includeHostSystem: args.includeHostSystemB ?? this.compareConfig.includeHostSystem,
      psuWatts: args.psuWattsB ?? this.compareConfig.psuWatts,
    };

    const evalA = this.evaluateConfiguration(rigAArgs);
    if (!evalA.ok) return evalA;
    const evalB = this.evaluateConfiguration(rigBArgs);
    if (!evalB.ok) return evalB;

    const tcoA = this.evaluateTcoWithVault(rigAArgs);
    const tcoB = this.evaluateTcoWithVault(rigBArgs);
    const fitA = evalA.fit;
    const fitB = evalB.fit;

    const capexDeltaUsd = fitB.totalCapexUsd - fitA.totalCapexUsd;
    const usableVramDeltaGb = Math.round((fitB.usableVramGb - fitA.usableVramGb) * 100) / 100;
    const decodeDeltaTokS = Math.round((fitB.estDecodeTokPerSec - fitA.estDecodeTokPerSec) * 10) / 10;
    const decodeRatioBtoA = fitA.estDecodeTokPerSec > 0
      ? Math.round((fitB.estDecodeTokPerSec / fitA.estDecodeTokPerSec) * 100) / 100
      : null;
    const sustainedWattsDeltaW = fitB.sustainedLoadW - fitA.sustainedLoadW;
    const savings36MoDeltaUsd = Math.round((tcoB.tco.savingsAtHorizonUsd - tcoA.tco.savingsAtHorizonUsd) * 100) / 100;

    const aFits = fitA.fitStatus === "fits_comfortably" || fitA.fitStatus === "tight_fit";
    const bFits = fitB.fitStatus === "fits_comfortably" || fitB.fitStatus === "tight_fit";
    let verdict;
    if (aFits && !bFits) {
      verdict = `${fitA.gpuCount > 1 ? `${fitA.gpuCount}× ` : ""}${fitA.hardwareName} fits in VRAM (${fitA.estDecodeTokPerSec} tok/s), while Rig B overflows usable VRAM.`;
    } else if (!aFits && bFits) {
      verdict = `${fitB.gpuCount > 1 ? `${fitB.gpuCount}× ` : ""}${fitB.hardwareName} fits in VRAM (${fitB.estDecodeTokPerSec} tok/s), avoiding Rig A's memory spill.`;
    } else if (!aFits && !bFits) {
      verdict = `Both rigs overflow ${fitA.vram.totalRequiredGb} GB VRAM for ${evalA.model.name} (${fitA.vram.quant}); lower quantization or increase GPU count.`;
    } else if (savings36MoDeltaUsd > 0 && decodeDeltaTokS >= 0) {
      verdict = `Rig B dominates on both speed (+${decodeDeltaTokS} tok/s) and 36-month net savings (+$${savings36MoDeltaUsd.toLocaleString("en-US")}).`;
    } else if (savings36MoDeltaUsd < 0 && decodeDeltaTokS <= 0) {
      verdict = `Rig A dominates on both speed (${fitA.estDecodeTokPerSec} vs ${fitB.estDecodeTokPerSec} tok/s) and 36-month net savings (+$${Math.abs(savings36MoDeltaUsd).toLocaleString("en-US")}).`;
    } else {
      const faster = decodeDeltaTokS > 0 ? "Rig B" : "Rig A";
      const higherNet = savings36MoDeltaUsd > 0 ? "Rig B" : "Rig A";
      verdict = `Trade-off: ${faster} is faster (${Math.abs(decodeDeltaTokS)} tok/s diff), while ${higherNet} delivers $${Math.abs(savings36MoDeltaUsd).toLocaleString("en-US")} higher 36-month net savings.`;
    }

    const summarize = (fit, tco) => ({
      hardwareId: fit.hardwareId,
      hardwareName: fit.hardwareName,
      label: `${fit.gpuCount > 1 ? `${fit.gpuCount}× ` : ""}${fit.hardwareName}`,
      gpuCount: fit.gpuCount,
      totalCapexUsd: fit.totalCapexUsd,
      usableVramGb: fit.usableVramGb,
      totalRequiredGb: fit.vram.totalRequiredGb,
      fitStatus: fit.fitStatus,
      fitLabel: fit.fitLabel,
      estDecodeTokPerSec: fit.estDecodeTokPerSec,
      sustainedLoadW: fit.sustainedLoadW,
      transientPeakW: fit.transientPeakW,
      recommendedPsuW: fit.recommendedPsuW,
      breakEvenMonth: tco.tco.breakEvenMonth,
      savings36MoUsd: tco.tco.savingsAtHorizonUsd,
      monthlyElectricityUsd: tco.tco.monthlyElectricityUsd,
      withinPrivateBudget: tco.withinPrivateBudget,
    });

    return {
      ok: true,
      workload: {
        modelId: evalA.model.id,
        modelName: evalA.model.name,
        quant: fitA.vram.quant,
        kvQuant: fitA.vram.kvQuant,
        contextLength: fitA.vram.contextLength,
        monthlyTokensMillions: workload.monthlyTokensMillions,
      },
      rigA: summarize(fitA, tcoA),
      rigB: summarize(fitB, tcoB),
      deltas: {
        capexDeltaUsd,
        usableVramDeltaGb,
        decodeDeltaTokS,
        decodeRatioBtoA,
        sustainedWattsDeltaW,
        savings36MoDeltaUsd,
      },
      verdict,
    };
  }

  /**
   * Computes the 2D Cost-vs-Speed Pareto frontier across all 8 catalog silicon profiles
   * (plus the active multi-GPU configuration if gpuCount > 1) for the active workload.
   */
  computeParetoFrontier(args = {}) {
    const modelId = args.modelId ?? this.config.modelId;
    const model = findStudioModelById(modelId);
    if (!model) {
      return { ok: false, reason: `Unknown model ID "${modelId}".` };
    }
    const quant = args.quant ?? this.config.quant;
    const kvQuant = args.kvQuant ?? this.config.kvQuant;
    const contextLength = Number(args.contextLength ?? this.config.contextLength);
    const concurrency = Number(args.concurrency ?? this.config.concurrency);
    const includeHostSystem = args.includeHostSystem !== undefined ? Boolean(args.includeHostSystem) : this.config.includeHostSystem;

    const candidates = HARDWARE_CATALOG.map((hw) => ({
      hardwareId: hw.id,
      gpuCount: 1,
      psuWatts: hw.isUnified ? 0 : Math.max(850, Math.ceil((hw.tdpW + 250) / 100) * 100),
    }));

    // Always include 2x RTX 3090 reference and active multi-GPU setup if distinct
    const extras = [
      { hardwareId: "rtx-3090", gpuCount: 2, psuWatts: 1200 },
    ];
    if (this.config.gpuCount > 1) {
      extras.push({
        hardwareId: this.config.hardwareId,
        gpuCount: this.config.gpuCount,
        psuWatts: this.config.psuWatts,
      });
    }
    for (const ex of extras) {
      if (!candidates.some((c) => c.hardwareId === ex.hardwareId && c.gpuCount === ex.gpuCount)) {
        candidates.push(ex);
      }
    }

    const points = [];
    for (const c of candidates) {
      const ev = this.evaluateConfiguration({
        hardwareId: c.hardwareId,
        gpuCount: c.gpuCount,
        psuWatts: c.psuWatts,
        includeHostSystem,
        modelId,
        quant,
        kvQuant,
        contextLength,
        concurrency,
      });
      if (!ev.ok) continue;
      const fit = ev.fit;
      const fitsInVram = fit.fitStatus === "fits_comfortably" || fit.fitStatus === "tight_fit";
      points.push({
        hardwareId: fit.hardwareId,
        hardwareName: fit.hardwareName,
        shortLabel: RigStudioStore.shortHardwareLabel(fit.hardwareId, fit.gpuCount),
        gpuCount: fit.gpuCount,
        totalCapexUsd: fit.totalCapexUsd,
        estDecodeTokPerSec: fit.estDecodeTokPerSec,
        usableVramGb: fit.usableVramGb,
        totalRequiredGb: fit.vram.totalRequiredGb,
        fitStatus: fit.fitStatus,
        fitLabel: fit.fitLabel,
        fitsInVram,
        withinBudget: fit.totalCapexUsd <= this.privateVault.budgetCapUsd,
        isParetoOptimal: false,
      });
    }

    const fitting = points.filter((p) => p.fitsInVram);
    for (const p of fitting) {
      const dominated = fitting.some((other) =>
        other !== p &&
        other.totalCapexUsd <= p.totalCapexUsd &&
        other.estDecodeTokPerSec >= p.estDecodeTokPerSec &&
        (other.totalCapexUsd < p.totalCapexUsd || other.estDecodeTokPerSec > p.estDecodeTokPerSec),
      );
      p.isParetoOptimal = !dominated;
    }

    return {
      ok: true,
      modelName: model.name,
      quant,
      kvQuant,
      contextLength,
      budgetCapUsd: this.privateVault.budgetCapUsd,
      points,
    };
  }

  static shortHardwareLabel(hardwareId, gpuCount = 1) {
    const names = {
      "rtx-5090": "RTX 5090",
      "rtx-4090": "RTX 4090",
      "rtx-3090": "RTX 3090",
      "rtx-5080": "RTX 5080",
      "rtx-5070-ti": "RTX 5070 Ti",
      "rtx-pro-6000": "PRO 6000",
      "rtx-pro-6000-blackwell": "RTX PRO 6000",
      "mac-studio-m4-max-128": "M4 Max 128G",
      "mac-studio-m3-ultra-256": "M3 Ultra 256G",
      "dgx-spark-gb10": "DGX Spark",
    };
    const base = names[hardwareId] || hardwareId;
    return gpuCount > 1 ? `${gpuCount}× ${base}` : base;
  }

  updatePrivateVault(patch = {}) {
    const budgetCapUsd = patch.budgetCapUsd !== undefined ? Number(patch.budgetCapUsd) : this.privateVault.budgetCapUsd;
    if (!Number.isFinite(budgetCapUsd) || budgetCapUsd < 500 || budgetCapUsd > 100000) {
      return { ok: false, field: "budgetCapUsd", reason: "Private budget cap must be between $500 and $100,000." };
    }
    const electricityRatePerKwh = patch.electricityRatePerKwh !== undefined
      ? Number(patch.electricityRatePerKwh)
      : this.privateVault.electricityRatePerKwh;
    if (!Number.isFinite(electricityRatePerKwh) || electricityRatePerKwh < 0.01 || electricityRatePerKwh > 2.0) {
      return { ok: false, field: "electricityRatePerKwh", reason: "Electricity rate must be between $0.01 and $2.00 per kWh." };
    }
    const maxSustainedWatts = patch.maxSustainedWatts !== undefined
      ? Number(patch.maxSustainedWatts)
      : this.privateVault.maxSustainedWatts;
    if (!Number.isFinite(maxSustainedWatts) || maxSustainedWatts < 100 || maxSustainedWatts > 4000) {
      return { ok: false, field: "maxSustainedWatts", reason: "Power ceiling must be between 100W and 4000W." };
    }
    const projectCodename = patch.projectCodename !== undefined
      ? String(patch.projectCodename).trim().slice(0, 60)
      : this.privateVault.projectCodename;

    this.privateVault = {
      budgetCapUsd: Math.round(budgetCapUsd),
      electricityRatePerKwh: Math.round(electricityRatePerKwh * 1000) / 1000,
      maxSustainedWatts: Math.round(maxSustainedWatts),
      projectCodename: projectCodename || "Internal-Local-Lab",
    };
    this.version += 1;
    return { ok: true, version: this.version };
  }

  /**
   * Computes 36-month TCO and private budget/power compliance strictly in-browser.
   * Accepts optional slyData overrides from runtime private context without leaking private strings.
   */
  evaluateTcoWithVault(args = {}, slyData = {}) {
    const evaluated = this.evaluateConfiguration(args);
    if (!evaluated.ok) return evaluated;
    const { fit, model } = evaluated;

    const electricityRate = Number(slyData.electricity_rate_kwh ?? this.privateVault.electricityRatePerKwh);
    const budgetCapUsd = Number(slyData.private_budget_cap_usd ?? this.privateVault.budgetCapUsd);
    const maxWatts = Number(slyData.max_sustained_watts ?? this.privateVault.maxSustainedWatts);
    const monthlyTokensMillions = Number(args.monthlyTokensMillions ?? this.config.monthlyTokensMillions);
    const cloudPricePer1M = Number(args.cloudBlendedPricePer1MUsd ?? this.config.cloudPriceOverrideUsd ?? model.cloudRefPer1MUsd);

    const tco = calculateTcoBreakEven({
      rigCapexUsd: fit.totalCapexUsd,
      sustainedLoadW: fit.sustainedLoadW,
      idleDrawW: fit.idleDrawW,
      electricityRatePerKwh: electricityRate,
      monthlyTokensMillions,
      cloudBlendedPricePer1MUsd: cloudPricePer1M,
      estDecodeTokPerSec: fit.estDecodeTokPerSec || 1,
      estPrefillTokPerSec: fit.estPrefillTokPerSec || 12,
    });

    const withinBudget = fit.totalCapexUsd <= budgetCapUsd;
    const budgetDeltaUsd = budgetCapUsd - fit.totalCapexUsd;
    const withinPowerCeiling = fit.sustainedLoadW <= maxWatts;
    const powerDeltaW = maxWatts - fit.sustainedLoadW;

    return {
      ok: true,
      hardwareName: fit.hardwareName,
      gpuCount: fit.gpuCount,
      modelName: model.name,
      totalCapexUsd: fit.totalCapexUsd,
      monthlyTokensMillions,
      cloudBlendedPricePer1MUsd: cloudPricePer1M,
      withinPrivateBudget: withinBudget,
      budgetHeadroomStatus: withinBudget ? `Within private cap (+$${budgetDeltaUsd.toLocaleString("en-US")} spare)` : `Over private cap by $${Math.abs(budgetDeltaUsd).toLocaleString("en-US")}`,
      withinPrivatePowerCeiling: withinPowerCeiling,
      powerHeadroomStatus: withinPowerCeiling ? `Within power limit (${powerDeltaW}W spare)` : `Exceeds power limit by ${Math.abs(powerDeltaW)}W`,
      tco,
    };
  }

  /**
   * Read-only pre-check for sealing an irreversible hardware build dossier.
   */
  checkSealDossier(args = {}) {
    const dossierTitle = typeof args.dossierTitle === "string" ? args.dossierTitle.trim() : "";
    if (dossierTitle.length < 2 || dossierTitle.length > 80) {
      return { ok: false, field: "dossierTitle", reason: "Provide a dossier title between 2 and 80 characters." };
    }
    if (args.expectedVersion !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `The rig configuration changed (current version is ${this.version}, received ${args.expectedVersion}). Read get_studio_state again before sealing.`,
      };
    }
    const evaluated = this.evaluateConfiguration({});
    const { fit, model } = evaluated;
    if (args.expectedTotalUsd !== undefined && args.expectedTotalUsd !== null) {
      const expectedTotalUsd = Number(args.expectedTotalUsd);
      if (!Number.isFinite(expectedTotalUsd) || Math.round(expectedTotalUsd) !== fit.totalCapexUsd) {
        return {
          ok: false,
          field: "expectedTotalUsd",
          reason: `Current rig capex is $${fit.totalCapexUsd.toLocaleString("en-US")}, which differs from expectedTotalUsd ($${args.expectedTotalUsd}).`,
        };
      }
    }
    const tcoEval = this.evaluateTcoWithVault({});
    return {
      ok: true,
      dossierTitle,
      version: this.version,
      hardwareName: fit.hardwareName,
      gpuCount: fit.gpuCount,
      modelName: model.name,
      quant: fit.vram.quant,
      kvQuant: fit.vram.kvQuant,
      contextLength: fit.vram.contextLength,
      totalRequiredGb: fit.vram.totalRequiredGb,
      usableVramGb: fit.usableVramGb,
      fitLabel: fit.fitLabel,
      estDecodeTokPerSec: fit.estDecodeTokPerSec,
      psuSummary: fit.isUnified ? "Integrated SoC PSU" : `${fit.selectedPsuW}W PSU (${fit.recommendedPsuW}W rec.)`,
      totalCapexUsd: fit.totalCapexUsd,
      totalFormatted: `$${fit.totalCapexUsd.toLocaleString("en-US")}`,
      breakEvenText: tcoEval.tco.breakEvenMonth ? `Month ${tcoEval.tco.breakEvenMonth}` : "> 36 months",
      savings36MoText: `$${tcoEval.tco.savingsAtHorizonUsd.toLocaleString("en-US")}`,
      withinPrivateBudget: tcoEval.withinPrivateBudget,
    };
  }

  async sealBuildDossier(args = {}) {
    const check = this.checkSealDossier(args);
    if (!check.ok) return check;
    const dossierId = `LRG-${String(this.nextDossierId).padStart(4, "0")}`;
    this.nextDossierId += 1;
    const payload = {
      dossierId,
      issuer: "LocalRig Studio",
      dossierTitle: check.dossierTitle,
      hardwareName: check.hardwareName,
      gpuCount: check.gpuCount,
      modelName: check.modelName,
      quant: check.quant,
      kvQuant: check.kvQuant,
      contextLength: check.contextLength,
      totalRequiredGb: check.totalRequiredGb,
      usableVramGb: check.usableVramGb,
      fitLabel: check.fitLabel,
      estDecodeTokPerSec: check.estDecodeTokPerSec,
      totalCapexUsd: check.totalCapexUsd,
      breakEvenText: check.breakEvenText,
      sealedAtUtc: new Date().toISOString(),
    };
    const seal = await signCanonicalDossier(payload);
    const record = {
      payload,
      seal,
      privateCodenameHashPrefix: seal.sha256.slice(0, 12),
    };
    this.sealedDossiers.unshift(record);
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      dossierId,
      dossierTitle: check.dossierTitle,
      hardwareName: check.hardwareName,
      gpuCount: check.gpuCount,
      modelName: check.modelName,
      totalCapexUsd: check.totalCapexUsd,
      fitLabel: check.fitLabel,
      sha256: seal.sha256,
      algorithm: seal.algorithm,
      sly_data: {
        last_sealed_dossier_id: dossierId,
        vault_budget_status: check.withinPrivateBudget ? "within_cap" : "over_cap",
      },
    };
  }

  async verifyLatestDossier(tamper = false) {
    const latest = this.sealedDossiers[0];
    if (!latest) return { ok: false, reason: "No build dossier has been sealed yet." };
    const candidate = tamper
      ? { ...latest.payload, totalCapexUsd: latest.payload.totalCapexUsd - 1 }
      : latest.payload;
    const verified = await verifyCanonicalDossier(candidate, latest.seal);
    return {
      dossierId: latest.payload.dossierId,
      tamperSimulated: tamper,
      ...verified,
    };
  }
}

export { QUANT_PROFILES, KV_QUANT_PROFILES, VALID_CONTEXT_LENGTHS };

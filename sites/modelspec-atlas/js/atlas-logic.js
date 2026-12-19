/**
 * Pure deterministic logic for ModelSpec Atlas.
 * Zero DOM dependencies so it runs identically in the page, action bridge, and Node tests.
 */
import { MODEL_CATALOG, findModelById } from "./model-catalog.js";
import {
  QUANT_PROFILES,
  KV_QUANT_PROFILES,
  VALID_CONTEXT_LENGTHS,
  calculateModelVram,
  compareQuantizations,
  signCanonicalDossier,
  verifyCanonicalDossier,
} from "./vram-physics.js";

export class AtlasStore {
  constructor() {
    this.version = 1;
    this.selectedModelId = "qwen3-32b";
    this.quant = "Q4_K_M";
    this.kvQuant = "FP16";
    this.contextLength = 16384;
    this.concurrency = 1;
    this.targetVramGb = 24;
    this.sealedSheets = [];
    this.nextSealId = 1;
  }

  getCatalogSummary(filters = {}) {
    let items = MODEL_CATALOG.slice();
    if (filters.architecture && filters.architecture !== "all") {
      items = items.filter((m) => m.architecture.toLowerCase() === String(filters.architecture).toLowerCase());
    }
    if (filters.license && filters.license !== "all") {
      items = items.filter((m) => m.license.toLowerCase().includes(String(filters.license).toLowerCase()));
    }
    if (typeof filters.toolCallingOnly === "boolean" && filters.toolCallingOnly) {
      items = items.filter((m) => m.toolCalling);
    }
    if (typeof filters.maxVramGb === "number" && filters.maxVramGb > 0) {
      const quant = filters.quant || "Q4_K_M";
      const contextLength = Number(filters.contextLength || 8192);
      items = items.filter((m) => {
        const calc = calculateModelVram(m, { quant, contextLength, kvQuant: "FP16", concurrency: 1 });
        return calc.totalRequiredGb <= filters.maxVramGb;
      });
    }
    return items.map((m) => ({
      id: m.id,
      name: m.name,
      family: m.family,
      architecture: m.architecture,
      totalParamsB: m.totalParamsB,
      activeParamsB: m.activeParamsB,
      layers: m.layers,
      kvHeads: m.kvHeads,
      headDim: m.headDim,
      mlaKvDim: m.mlaKvDim || null,
      maxContext: m.maxContext,
      license: m.license,
      toolCalling: m.toolCalling,
      cloudRefPer1MUsd: m.cloudRefPer1MUsd,
      strengths: m.strengths,
    }));
  }

  computeVram(args) {
    const model = findModelById(args.modelId);
    if (!model) {
      return { ok: false, field: "modelId", reason: `Unknown model ID "${args.modelId}". Choose a model from the atlas catalog.` };
    }
    const quant = args.quant || "Q4_K_M";
    if (!QUANT_PROFILES[quant]) {
      return { ok: false, field: "quant", reason: `Unsupported quantization "${quant}".` };
    }
    const kvQuant = args.kvQuant || "FP16";
    if (!KV_QUANT_PROFILES[kvQuant]) {
      return { ok: false, field: "kvQuant", reason: `Unsupported KV cache quantization "${kvQuant}".` };
    }
    const contextLength = Number(args.contextLength ?? 8192);
    if (!Number.isInteger(contextLength) || contextLength < 1024 || contextLength > model.maxContext) {
      return { ok: false, field: "contextLength", reason: `Context length must be between 1024 and ${model.maxContext} tokens for ${model.name}.` };
    }
    const concurrency = Number(args.concurrency ?? 1);
    if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16) {
      return { ok: false, field: "concurrency", reason: "Concurrency must be an integer between 1 and 16." };
    }
    const result = calculateModelVram(model, { quant, kvQuant, contextLength, concurrency });
    return {
      ok: true,
      license: model.license,
      toolCalling: model.toolCalling,
      cloudRefPer1MUsd: model.cloudRefPer1MUsd,
      ...result,
    };
  }

  compareModelQuants(args) {
    const model = findModelById(args.modelId);
    if (!model) {
      return { ok: false, field: "modelId", reason: `Unknown model ID "${args.modelId}".` };
    }
    const kvQuant = args.kvQuant || "FP16";
    if (!KV_QUANT_PROFILES[kvQuant]) {
      return { ok: false, field: "kvQuant", reason: `Unsupported KV cache quantization "${kvQuant}".` };
    }
    const contextLength = Number(args.contextLength ?? 8192);
    if (!Number.isInteger(contextLength) || contextLength < 1024 || contextLength > model.maxContext) {
      return { ok: false, field: "contextLength", reason: `Context length must be between 1024 and ${model.maxContext} tokens.` };
    }
    const targetVramGb = args.targetVramGb !== undefined && args.targetVramGb !== null ? Number(args.targetVramGb) : null;
    if (targetVramGb !== null && (!Number.isFinite(targetVramGb) || targetVramGb < 4 || targetVramGb > 1024)) {
      return { ok: false, field: "targetVramGb", reason: "targetVramGb must be between 4 and 1024 GB." };
    }
    const rows = compareQuantizations(model, { kvQuant, contextLength, concurrency: 1, targetVramGb });
    const bestFit = targetVramGb === null
      ? rows.find((r) => r.quant === "Q4_K_M")
      : rows.find((r) => r.fitsTargetVram) || null;
    return {
      ok: true,
      modelId: model.id,
      modelName: model.name,
      architecture: model.architecture,
      license: model.license,
      contextLength,
      kvQuant,
      targetVramGb,
      highestQualityFit: bestFit ? bestFit.quant : null,
      comparisons: rows,
    };
  }

  selectView(args) {
    const check = this.computeVram({
      modelId: args.modelId ?? this.selectedModelId,
      quant: args.quant ?? this.quant,
      kvQuant: args.kvQuant ?? this.kvQuant,
      contextLength: args.contextLength ?? this.contextLength,
      concurrency: args.concurrency ?? this.concurrency,
    });
    if (!check.ok) {
      return check;
    }
    const targetVramGb = args.targetVramGb !== undefined ? Number(args.targetVramGb) : this.targetVramGb;
    if (!Number.isFinite(targetVramGb) || targetVramGb < 8 || targetVramGb > 512) {
      return { ok: false, field: "targetVramGb", reason: "Target VRAM budget must be between 8 and 512 GB." };
    }
    this.selectedModelId = check.modelId;
    this.quant = check.quant;
    this.kvQuant = check.kvQuant;
    this.contextLength = check.contextLength;
    this.concurrency = check.concurrency;
    this.targetVramGb = targetVramGb;
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      selection: this.getSelectionSnapshot(),
    };
  }

  getSelectionSnapshot() {
    const calc = this.computeVram({
      modelId: this.selectedModelId,
      quant: this.quant,
      kvQuant: this.kvQuant,
      contextLength: this.contextLength,
      concurrency: this.concurrency,
    });
    const comp = this.compareModelQuants({
      modelId: this.selectedModelId,
      kvQuant: this.kvQuant,
      contextLength: this.contextLength,
      targetVramGb: this.targetVramGb,
    });
    return {
      version: this.version,
      selectedModelId: this.selectedModelId,
      quant: this.quant,
      kvQuant: this.kvQuant,
      contextLength: this.contextLength,
      concurrency: this.concurrency,
      targetVramGb: this.targetVramGb,
      vram: calc,
      comparisons: comp.comparisons,
      highestQualityFit: comp.highestQualityFit,
    };
  }

  /**
   * Read-only pre-check for sealing a cryptographic model spec sheet.
   * Called both by AssistantMount.reviewDetails() before opening the dialog and by sealSpecSheet().
   */
  checkSealSpecSheet(args) {
    const label = typeof args.label === "string" ? args.label.trim() : "";
    if (label.length < 2 || label.length > 80) {
      return { ok: false, field: "label", reason: "Provide a spec sheet label between 2 and 80 characters." };
    }
    if (args.expectedVersion !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `The datasheet changed (current version is ${this.version}, received ${args.expectedVersion}). Read the latest state before sealing.`,
      };
    }
    const snap = this.getSelectionSnapshot();
    if (args.expectedTotalGb !== undefined && args.expectedTotalGb !== null) {
      const expectedTotalGb = Number(args.expectedTotalGb);
      if (!Number.isFinite(expectedTotalGb) || Math.abs(expectedTotalGb - snap.vram.totalRequiredGb) > 0.02) {
        return {
          ok: false,
          field: "expectedTotalGb",
          reason: `Computed VRAM is ${snap.vram.totalRequiredGb} GB, which differs from expectedTotalGb (${args.expectedTotalGb} GB).`,
        };
      }
    }
    return {
      ok: true,
      label,
      version: this.version,
      modelId: snap.selectedModelId,
      modelName: snap.vram.modelName,
      quant: snap.quant,
      kvQuant: snap.kvQuant,
      contextLength: snap.contextLength,
      concurrency: snap.concurrency,
      totalRequiredGb: snap.vram.totalRequiredGb,
      weightsGb: snap.vram.weightsGb,
      kvCacheGb: snap.vram.kvCacheGb,
      recommendedTier: snap.vram.recommendedTier,
    };
  }

  async sealSpecSheet(args) {
    const check = this.checkSealSpecSheet(args);
    if (!check.ok) {
      return check;
    }
    const receiptId = `MSA-${String(this.nextSealId).padStart(4, "0")}`;
    this.nextSealId += 1;
    const payload = {
      receiptId,
      issuer: "ModelSpec Atlas",
      label: check.label,
      modelId: check.modelId,
      modelName: check.modelName,
      quant: check.quant,
      kvQuant: check.kvQuant,
      contextLength: check.contextLength,
      concurrency: check.concurrency,
      weightsGb: check.weightsGb,
      kvCacheGb: check.kvCacheGb,
      totalRequiredGb: check.totalRequiredGb,
      recommendedTier: check.recommendedTier,
      sealedAtUtc: new Date().toISOString(),
    };
    const seal = await signCanonicalDossier(payload);
    const record = { payload, seal };
    this.sealedSheets.unshift(record);
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      receiptId,
      label: check.label,
      modelName: check.modelName,
      quant: check.quant,
      contextLength: check.contextLength,
      totalRequiredGb: check.totalRequiredGb,
      sha256: seal.sha256,
      algorithm: seal.algorithm,
    };
  }

  async verifyLatestSeal(tamper = false) {
    const latest = this.sealedSheets[0];
    if (!latest) return { ok: false, reason: "No spec sheet has been sealed yet." };
    const candidate = tamper
      ? { ...latest.payload, totalRequiredGb: Number((latest.payload.totalRequiredGb + 0.01).toFixed(2)) }
      : latest.payload;
    const verified = await verifyCanonicalDossier(candidate, latest.seal);
    return {
      receiptId: latest.payload.receiptId,
      tamperSimulated: tamper,
      ...verified,
    };
  }
}

export { QUANT_PROFILES, KV_QUANT_PROFILES, VALID_CONTEXT_LENGTHS };

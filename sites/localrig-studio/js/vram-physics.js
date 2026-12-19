/**
 * @localrig/vram-physics
 * Zero-dependency deterministic LLM VRAM, KV-cache, roofline decode throughput,
 * PSU thermal headroom, 36-month local-vs-cloud TCO, and Web Crypto receipt engine.
 *
 * Works identically in browsers and Node.js 22+ (MIT License).
 */

export const QUANT_PROFILES = Object.freeze({
  FP16: Object.freeze({ id: "FP16", label: "FP16 / BF16", bpw: 16.0, qualityRetention: 1.0, notes: "Reference full precision weights." }),
  FP8: Object.freeze({ id: "FP8", label: "FP8 (E4M3)", bpw: 8.0, qualityRetention: 0.995, notes: "Near-lossless native FP8 on Hopper/Blackwell." }),
  Q8_0: Object.freeze({ id: "Q8_0", label: "Q8_0 (GGUF)", bpw: 8.5, qualityRetention: 0.992, notes: "8-bit block quantization, virtually lossless." }),
  Q6_K: Object.freeze({ id: "Q6_K", label: "Q6_K (GGUF)", bpw: 6.56, qualityRetention: 0.985, notes: "High-fidelity 6-bit K-quant for coding & reasoning." }),
  Q5_K_M: Object.freeze({ id: "Q5_K_M", label: "Q5_K_M (GGUF)", bpw: 5.67, qualityRetention: 0.972, notes: "Strong balance of quality and memory savings." }),
  Q4_K_M: Object.freeze({ id: "Q4_K_M", label: "Q4_K_M (GGUF)", bpw: 4.85, qualityRetention: 0.955, notes: "Default community 4-bit sweet spot." }),
  IQ4_XS: Object.freeze({ id: "IQ4_XS", label: "IQ4_XS (GGUF)", bpw: 4.25, qualityRetention: 0.938, notes: "Importance-matrix 4-bit for tight VRAM envelopes." }),
});

export const KV_QUANT_PROFILES = Object.freeze({
  FP16: Object.freeze({ id: "FP16", label: "FP16 KV", bytesPerElement: 2.0 }),
  Q8_0: Object.freeze({ id: "Q8_0", label: "Q8_0 KV", bytesPerElement: 1.05 }),
  Q4_0: Object.freeze({ id: "Q4_0", label: "Q4_0 KV", bytesPerElement: 0.55 }),
});

export const VALID_CONTEXT_LENGTHS = Object.freeze([4096, 8192, 16384, 32768, 65536, 131072]);

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round1(n) {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

/**
 * Compute exact deterministic VRAM requirements for a given model & inference configuration.
 *
 * @param {object} model
 * @param {object} [options]
 * @returns {object}
 */
export function calculateModelVram(model, options = {}) {
  if (!model || typeof model.totalParamsB !== "number" || model.totalParamsB <= 0) {
    throw new Error("Model must include a positive numeric totalParamsB.");
  }
  const quantId = options.quant || "Q4_K_M";
  const quant = QUANT_PROFILES[quantId];
  if (!quant) {
    throw new Error(`Unsupported quantization: ${quantId}`);
  }
  const kvQuantId = options.kvQuant || "FP16";
  const kvQuant = KV_QUANT_PROFILES[kvQuantId];
  if (!kvQuant) {
    throw new Error(`Unsupported KV cache quantization: ${kvQuantId}`);
  }
  const contextLength = Number(options.contextLength ?? 8192);
  if (!Number.isFinite(contextLength) || contextLength < 512 || contextLength > 1048576) {
    throw new Error("contextLength must be between 512 and 1048576 tokens.");
  }
  const concurrency = Number(options.concurrency ?? 1);
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 64) {
    throw new Error("concurrency must be an integer between 1 and 64.");
  }
  const gpuCount = Number(options.gpuCount ?? 1);
  if (!Number.isInteger(gpuCount) || gpuCount < 1 || gpuCount > 8) {
    throw new Error("gpuCount must be an integer between 1 and 8.");
  }

  const activeParamsB = typeof model.activeParamsB === "number" && model.activeParamsB > 0
    ? model.activeParamsB
    : model.totalParamsB;

  const weightsGb = model.totalParamsB * (quant.bpw / 8);
  const activeWeightsGb = activeParamsB * (quant.bpw / 8);

  let kvBytesPerToken;
  if (typeof model.mlaKvDim === "number" && model.mlaKvDim > 0) {
    kvBytesPerToken = model.layers * model.mlaKvDim * kvQuant.bytesPerElement;
  } else {
    kvBytesPerToken = 2 * model.layers * model.kvHeads * model.headDim * kvQuant.bytesPerElement;
  }
  const kvCacheGb = (kvBytesPerToken * contextLength * concurrency) / 1e9;
  const runtimeOverheadGb = 0.65 + (activeParamsB * 0.015) + (concurrency * 0.18) + (gpuCount > 1 ? 0.45 * (gpuCount - 1) : 0);
  const totalRequiredGb = weightsGb + kvCacheGb + runtimeOverheadGb;

  let recommendedTier = "24 GB GPU (e.g. RTX 3090 / 4090)";
  if (totalRequiredGb <= 11.5) recommendedTier = "12–16 GB GPU (e.g. RTX 5070 Ti)";
  else if (totalRequiredGb <= 22.5) recommendedTier = "24 GB GPU (e.g. RTX 3090 / 4090)";
  else if (totalRequiredGb <= 30.5) recommendedTier = "32 GB GPU (e.g. RTX 5090)";
  else if (totalRequiredGb <= 45.5) recommendedTier = "48 GB VRAM (Dual 24 GB or 64 GB Unified)";
  else if (totalRequiredGb <= 92) recommendedTier = "96 GB VRAM (RTX PRO 6000 or 128 GB Unified)";
  else if (totalRequiredGb <= 195) recommendedTier = "192–256 GB Unified Memory (Mac Studio M3 Ultra)";
  else recommendedTier = "Multi-node / 4x 96 GB Workstation Cluster";

  return {
    modelId: model.id || "custom",
    modelName: model.name || "Custom Model",
    architecture: model.architecture || (activeParamsB < model.totalParamsB ? "MoE" : "Dense"),
    totalParamsB: model.totalParamsB,
    activeParamsB,
    quant: quant.id,
    quantLabel: quant.label,
    bpw: quant.bpw,
    qualityRetention: quant.qualityRetention,
    kvQuant: kvQuant.id,
    contextLength,
    concurrency,
    gpuCount,
    kvBytesPerToken: Math.round(kvBytesPerToken),
    weightsGb: round2(weightsGb),
    activeWeightsGb: round2(activeWeightsGb),
    kvCacheGb: round2(kvCacheGb),
    runtimeOverheadGb: round2(runtimeOverheadGb),
    totalRequiredGb: round2(totalRequiredGb),
    recommendedTier,
  };
}

/**
 * Evaluate hardware + model fit, memory-bandwidth roofline decode speed, and PSU thermal safety.
 *
 * @param {object} hardware
 * @param {object} model
 * @param {object} [options]
 * @returns {object}
 */
export function evaluateRigFit(hardware, model, options = {}) {
  if (!hardware || typeof hardware.vramGb !== "number" || hardware.vramGb <= 0) {
    throw new Error("Hardware profile must include positive numeric vramGb.");
  }
  const gpuCount = hardware.isUnified ? 1 : Number(options.gpuCount ?? 1);
  if (!Number.isInteger(gpuCount) || gpuCount < 1 || gpuCount > (hardware.maxCount || 4)) {
    throw new Error(`gpuCount must be between 1 and ${hardware.maxCount || 4} for ${hardware.name}.`);
  }

  const vram = calculateModelVram(model, { ...options, gpuCount });
  const rawVramGb = hardware.vramGb * gpuCount;
  const usableRatio = typeof hardware.usableMemoryRatio === "number"
    ? hardware.usableMemoryRatio
    : (hardware.isUnified ? 0.78 : 0.95);
  const usableVramGb = rawVramGb * usableRatio;
  const utilizationPct = round1((vram.totalRequiredGb / usableVramGb) * 100);
  const headroomGb = round2(usableVramGb - vram.totalRequiredGb);

  let fitStatus = "fits_comfortably";
  let fitLabel = "Fits cleanly in VRAM";
  if (vram.totalRequiredGb > usableVramGb * 1.35) {
    fitStatus = "out_of_memory";
    fitLabel = "Exceeds usable memory (>135%)";
  } else if (vram.totalRequiredGb > usableVramGb) {
    fitStatus = "partial_offload";
    fitLabel = "Spills to system RAM (slow offload)";
  } else if (utilizationPct >= 88) {
    fitStatus = "tight_fit";
    fitLabel = "Tight fit (88–100% usable VRAM)";
  }

  // Memory-bandwidth roofline decode speed
  const baseEfficiency = hardware.efficiency ?? (hardware.isUnified ? 0.76 : 0.74);
  const multiGpuScaling = gpuCount === 1 ? 1.0 : (1.0 - 0.12 * Math.log2(gpuCount));
  const effectiveBandwidthGbS = hardware.bandwidthGbS * gpuCount * baseEfficiency * multiGpuScaling;
  const activeBytesPerTokenGb = Math.max(0.4, vram.activeWeightsGb + (vram.kvCacheGb * 0.5));
  let rawTokPerSec = effectiveBandwidthGbS / activeBytesPerTokenGb;

  // Apply realistic interconnect/offload penalties
  if (fitStatus === "partial_offload") {
    const spillFraction = Math.min(1, (vram.totalRequiredGb - usableVramGb) / vram.totalRequiredGb);
    // System DDR5/PCIe bandwidth penalty (~60 GB/s effective bottleneck on spilled layers)
    rawTokPerSec = rawTokPerSec * Math.max(0.14, 1 - spillFraction * 2.1);
  } else if (fitStatus === "out_of_memory") {
    rawTokPerSec = 0;
  }

  const maxComputeTokS = (hardware.maxDecodeTokS || 280) * (gpuCount > 1 ? 1.35 : 1);
  const estDecodeTokPerSec = round1(Math.min(maxComputeTokS, rawTokPerSec));
  const estPrefillTokPerSec = fitStatus === "out_of_memory"
    ? 0
    : round1((hardware.fp16Tflops || 80) * gpuCount * (fitStatus === "partial_offload" ? 4.5 : 14.5) / Math.max(1, vram.activeParamsB * 0.18));

  // Power & PSU transient spike analysis
  const gpuTdpW = hardware.tdpW * gpuCount;
  const systemBaseW = hardware.isUnified ? 40 : 165;
  const sustainedLoadW = Math.round(gpuTdpW + systemBaseW);
  const idleDrawW = hardware.isUnified ? 18 : Math.round(55 + 22 * gpuCount);
  const transientPeakW = Math.round(gpuTdpW * (hardware.isUnified ? 1.15 : 1.35) + systemBaseW);
  const recommendedPsuW = hardware.isUnified
    ? Math.ceil(transientPeakW / 50) * 50
    : Math.ceil((transientPeakW * 1.15) / 100) * 100;

  const selectedPsuW = hardware.isUnified
    ? recommendedPsuW
    : Number(options.psuWatts ?? recommendedPsuW);
  const psuHeadroomPct = round1(((selectedPsuW - sustainedLoadW) / selectedPsuW) * 100);
  const psuStatus = hardware.isUnified
    ? "integrated_psu"
    : (selectedPsuW < transientPeakW ? "insufficient_psu" : (selectedPsuW < recommendedPsuW ? "marginal_psu" : "safe_psu"));

  const unitHardwareUsd = hardware.streetPriceUsd;
  const hostSystemUsd = hardware.isUnified ? 0 : (options.includeHostSystem === false ? 0 : (hardware.hostSystemUsd ?? 1150));
  const totalCapexUsd = Math.round(unitHardwareUsd * gpuCount + hostSystemUsd);

  return {
    hardwareId: hardware.id,
    hardwareName: hardware.name,
    gpuCount,
    isUnified: Boolean(hardware.isUnified),
    rawVramGb: round2(rawVramGb),
    usableVramGb: round2(usableVramGb),
    utilizationPct,
    headroomGb,
    fitStatus,
    fitLabel,
    effectiveBandwidthGbS: round1(effectiveBandwidthGbS),
    estDecodeTokPerSec,
    estPrefillTokPerSec,
    sustainedLoadW,
    idleDrawW,
    transientPeakW,
    recommendedPsuW,
    selectedPsuW,
    psuHeadroomPct,
    psuStatus,
    unitHardwareUsd,
    hostSystemUsd,
    totalCapexUsd,
    vram,
  };
}

/**
 * Compare all supported quantization formats for a model against an optional VRAM budget.
 *
 * @param {object} model
 * @param {object} [options]
 * @returns {Array<object>}
 */
export function compareQuantizations(model, options = {}) {
  const targetVramGb = typeof options.targetVramGb === "number" && options.targetVramGb > 0
    ? options.targetVramGb
    : null;
  return Object.keys(QUANT_PROFILES).map((quantId) => {
    const calc = calculateModelVram(model, { ...options, quant: quantId });
    return {
      quant: calc.quant,
      label: calc.quantLabel,
      bpw: calc.bpw,
      qualityRetentionPct: round1(calc.qualityRetention * 100),
      weightsGb: calc.weightsGb,
      kvCacheGb: calc.kvCacheGb,
      runtimeOverheadGb: calc.runtimeOverheadGb,
      totalRequiredGb: calc.totalRequiredGb,
      fitsTargetVram: targetVramGb === null ? null : calc.totalRequiredGb <= targetVramGb,
      headroomGb: targetVramGb === null ? null : round2(targetVramGb - calc.totalRequiredGb),
      recommendedTier: calc.recommendedTier,
    };
  });
}

/**
 * Deterministic 36-month local hardware vs cloud API TCO break-even projection.
 *
 * @param {object} params
 * @returns {object}
 */
export function calculateTcoBreakEven(params) {
  const rigCapexUsd = Number(params.rigCapexUsd ?? 0);
  const sustainedLoadW = Number(params.sustainedLoadW ?? 350);
  const idleDrawW = Number(params.idleDrawW ?? 65);
  const electricityRatePerKwh = Number(params.electricityRatePerKwh ?? 0.16);
  const monthlyTokensMillions = Number(params.monthlyTokensMillions ?? 40);
  const cloudBlendedPricePer1MUsd = Number(params.cloudBlendedPricePer1MUsd ?? 2.4);
  const estDecodeTokPerSec = Math.max(1, Number(params.estDecodeTokPerSec ?? 35));
  const estPrefillTokPerSec = Math.max(estDecodeTokPerSec, Number(params.estPrefillTokPerSec ?? estDecodeTokPerSec * 12));
  const outputShare = Math.min(1, Math.max(0.05, Number(params.outputTokenShare ?? 0.25)));
  const horizonMonths = Number(params.horizonMonths ?? 36);

  if (rigCapexUsd < 0 || electricityRatePerKwh < 0 || monthlyTokensMillions < 0 || cloudBlendedPricePer1MUsd < 0) {
    throw new Error("TCO numeric inputs must be non-negative.");
  }

  // Split monthly workload into prompt prefill tokens + output decode tokens
  const outputTokens = monthlyTokensMillions * 1e6 * outputShare;
  const inputTokens = monthlyTokensMillions * 1e6 * (1 - outputShare);
  const activeSecondsPerMonth = (outputTokens / estDecodeTokPerSec) + (inputTokens / estPrefillTokPerSec);
  const activeHoursPerMonth = Math.min(720, activeSecondsPerMonth / 3600);
  const idleHoursPerMonth = Math.max(0, 240 - activeHoursPerMonth); // assume ~8h/day powered-on workstation duty cycle
  const monthlyKwh = ((activeHoursPerMonth * sustainedLoadW) + (idleHoursPerMonth * idleDrawW)) / 1000;
  const monthlyElectricityUsd = round2(monthlyKwh * electricityRatePerKwh);
  const monthlyCloudUsd = round2(monthlyTokensMillions * cloudBlendedPricePer1MUsd);
  const monthlyNetSavingsUsd = round2(monthlyCloudUsd - monthlyElectricityUsd);

  const series = [];
  let breakEvenMonth = null;
  for (let month = 0; month <= horizonMonths; month += 1) {
    const localCumulativeUsd = round2(rigCapexUsd + month * monthlyElectricityUsd);
    const cloudCumulativeUsd = round2(month * monthlyCloudUsd);
    if (breakEvenMonth === null && month > 0 && localCumulativeUsd <= cloudCumulativeUsd) {
      breakEvenMonth = month;
    }
    series.push({
      month,
      localCumulativeUsd,
      cloudCumulativeUsd,
      netAdvantageUsd: round2(cloudCumulativeUsd - localCumulativeUsd),
    });
  }

  const finalPoint = series[series.length - 1];
  return {
    horizonMonths,
    rigCapexUsd: round2(rigCapexUsd),
    activeHoursPerMonth: round1(activeHoursPerMonth),
    monthlyKwh: round1(monthlyKwh),
    monthlyElectricityUsd,
    monthlyCloudUsd,
    monthlyNetSavingsUsd,
    breakEvenMonth,
    savingsAtHorizonUsd: finalPoint.netAdvantageUsd,
    localTotalAtHorizonUsd: finalPoint.localCumulativeUsd,
    cloudTotalAtHorizonUsd: finalPoint.cloudCumulativeUsd,
    series,
  };
}

/**
 * Canonical deterministic JSON serialization with recursively sorted object keys.
 * Used for SHA-256 and ECDSA P-256 receipt signing so 1-byte tampering is always detected.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function canonicalJson(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
}

/**
 * Compute hex SHA-256 digest of a canonical JSON payload using Web Crypto API.
 *
 * @param {unknown} payload
 * @returns {Promise<string>}
 */
export async function sha256Canonical(payload) {
  const text = typeof payload === "string" ? payload : canonicalJson(payload);
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Sign a canonical dossier payload with an ephemeral browser-local ECDSA P-256 keypair.
 * Returns the SHA-256 digest, JWK public key, and base64url signature for independent verification.
 *
 * @param {object} payload
 * @returns {Promise<object>}
 */
export async function signCanonicalDossier(payload) {
  const canonical = canonicalJson(payload);
  const sha256 = await sha256Canonical(canonical);
  const keyPair = await globalThis.crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const signatureBuf = await globalThis.crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    keyPair.privateKey,
    new TextEncoder().encode(canonical),
  );
  const publicJwk = await globalThis.crypto.subtle.exportKey("jwk", keyPair.publicKey);
  const signatureHex = Array.from(new Uint8Array(signatureBuf), (b) => b.toString(16).padStart(2, "0")).join("");
  return {
    algorithm: "ECDSA-P256-SHA256",
    sha256,
    signatureHex,
    publicJwk,
  };
}

/**
 * Verify a signed canonical dossier payload (returns false on even a 1-byte mutation).
 *
 * @param {object} payload
 * @param {object} seal
 * @returns {Promise<{ok: boolean, sha256Match: boolean, signatureValid: boolean, actualSha256: string}>}
 */
export async function verifyCanonicalDossier(payload, seal) {
  const canonical = canonicalJson(payload);
  const actualSha256 = await sha256Canonical(canonical);
  const sha256Match = actualSha256 === seal.sha256;
  let signatureValid = false;
  try {
    const publicKey = await globalThis.crypto.subtle.importKey(
      "jwk",
      seal.publicJwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const sigBytes = new Uint8Array(seal.signatureHex.match(/.{1,2}/g).map((byte) => parseInt(byte, 16)));
    signatureValid = await globalThis.crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      publicKey,
      sigBytes,
      new TextEncoder().encode(canonical),
    );
  } catch {
    signatureValid = false;
  }
  return {
    ok: sha256Match && signatureValid,
    sha256Match,
    signatureValid,
    actualSha256,
  };
}

import assert from "node:assert/strict";
import test from "node:test";
import {
  QUANT_PROFILES,
  calculateModelVram,
  evaluateRigFit,
  compareQuantizations,
  calculateTcoBreakEven,
  canonicalJson,
  sha256Canonical,
  signCanonicalDossier,
  verifyCanonicalDossier,
} from "../index.js";

const QWEN3_32B = {
  id: "qwen3-32b",
  name: "Qwen3-32B",
  architecture: "Dense",
  totalParamsB: 32.8,
  activeParamsB: 32.8,
  layers: 64,
  kvHeads: 8,
  headDim: 128,
};

const QWEN3_235B_MOE = {
  id: "qwen3-235b-a22b",
  name: "Qwen3-235B-A22B",
  architecture: "MoE",
  totalParamsB: 235.0,
  activeParamsB: 22.0,
  layers: 94,
  kvHeads: 4,
  headDim: 128,
};

const RTX_4090 = {
  id: "rtx-4090",
  name: "NVIDIA RTX 4090",
  vramGb: 24,
  bandwidthGbS: 1008,
  fp16Tflops: 165,
  tdpW: 450,
  streetPriceUsd: 1799,
  hostSystemUsd: 1150,
  isUnified: false,
  maxCount: 4,
};

const MAC_STUDIO_256 = {
  id: "mac-studio-m3-ultra-256",
  name: "Mac Studio M3 Ultra 256GB",
  vramGb: 256,
  bandwidthGbS: 800,
  fp16Tflops: 54,
  tdpW: 195,
  streetPriceUsd: 5599,
  hostSystemUsd: 0,
  isUnified: true,
  usableMemoryRatio: 0.78,
  maxCount: 1,
};

test("calculateModelVram computes exact weights, GQA KV cache, and overhead", () => {
  const res = calculateModelVram(QWEN3_32B, { quant: "Q4_K_M", kvQuant: "FP16", contextLength: 8192, concurrency: 1 });
  // Weights: 32.8 * (4.85 / 8) = 19.885 -> 19.89 GB
  assert.equal(res.weightsGb, 19.88);
  // KV bytes/tok: 2 * 64 * 8 * 128 * 2 = 262144 bytes/tok -> * 8192 / 1e9 = 2.14748 -> 2.15 GB
  assert.equal(res.kvBytesPerToken, 262144);
  assert.equal(res.kvCacheGb, 2.15);
  // Overhead: 0.65 + 32.8 * 0.015 + 0.18 = 1.322 -> 1.32 GB
  assert.equal(res.runtimeOverheadGb, 1.32);
  assert.equal(res.totalRequiredGb, 23.35);
});

test("calculateModelVram scales KV cache cleanly with Q8_0 KV quant and concurrency", () => {
  const fp16 = calculateModelVram(QWEN3_32B, { quant: "Q4_K_M", kvQuant: "FP16", contextLength: 32768, concurrency: 1 });
  const q8 = calculateModelVram(QWEN3_32B, { quant: "Q4_K_M", kvQuant: "Q8_0", contextLength: 32768, concurrency: 1 });
  const batch2 = calculateModelVram(QWEN3_32B, { quant: "Q4_K_M", kvQuant: "FP16", contextLength: 32768, concurrency: 2 });
  assert.ok(q8.kvCacheGb < fp16.kvCacheGb * 0.55);
  assert.equal(batch2.kvCacheGb, Math.round(fp16.kvCacheGb * 2 * 100) / 100);
});

test("MoE active parameters drive decode bandwidth roofline while total params drive VRAM", () => {
  const fit = evaluateRigFit(MAC_STUDIO_256, QWEN3_235B_MOE, { quant: "Q4_K_M", contextLength: 16384 });
  assert.equal(fit.fitStatus, "fits_comfortably");
  assert.ok(fit.vram.weightsGb > 140, "Full 235B weights must occupy VRAM");
  assert.ok(fit.vram.activeWeightsGb < 15, "Only 22B active weights are read per token");
  assert.ok(fit.estDecodeTokPerSec > 30, `MoE decode should be fast on 800 GB/s unified memory, got ${fit.estDecodeTokPerSec}`);
});

test("evaluateRigFit flags partial offload and out_of_memory accurately", () => {
  const spill = evaluateRigFit(RTX_4090, QWEN3_32B, { quant: "Q4_K_M", contextLength: 16384 });
  assert.equal(spill.fitStatus, "partial_offload");
  assert.ok(spill.headroomGb < 0);

  const oom = evaluateRigFit(RTX_4090, QWEN3_235B_MOE, { quant: "Q4_K_M", contextLength: 8192 });
  assert.equal(oom.fitStatus, "out_of_memory");
  assert.equal(oom.estDecodeTokPerSec, 0);
});

test("evaluateRigFit detects insufficient PSU wattage against ATX 3.1 transient peak", () => {
  const badPsu = evaluateRigFit(RTX_4090, QWEN3_32B, { quant: "IQ4_XS", contextLength: 4096, gpuCount: 2, psuWatts: 1000 });
  assert.equal(badPsu.psuStatus, "insufficient_psu");
  assert.ok(badPsu.transientPeakW > 1000);

  const goodPsu = evaluateRigFit(RTX_4090, QWEN3_32B, { quant: "IQ4_XS", contextLength: 4096, gpuCount: 2, psuWatts: 1600 });
  assert.equal(goodPsu.psuStatus, "safe_psu");
});

test("compareQuantizations returns every supported format with target VRAM fit flags", () => {
  const rows = compareQuantizations(QWEN3_32B, { contextLength: 8192, targetVramGb: 22.8 });
  assert.equal(rows.length, Object.keys(QUANT_PROFILES).length);
  const fp16 = rows.find((r) => r.quant === "FP16");
  const iq4 = rows.find((r) => r.quant === "IQ4_XS");
  assert.equal(fp16.fitsTargetVram, false);
  assert.equal(iq4.fitsTargetVram, true);
});

test("calculateTcoBreakEven computes exact break-even month and 36-month savings", () => {
  const tco = calculateTcoBreakEven({
    rigCapexUsd: 2949,
    sustainedLoadW: 615,
    idleDrawW: 77,
    electricityRatePerKwh: 0.16,
    monthlyTokensMillions: 80,
    cloudBlendedPricePer1MUsd: 3.0,
    estDecodeTokPerSec: 40,
  });
  assert.equal(tco.monthlyCloudUsd, 240);
  assert.ok(tco.monthlyElectricityUsd > 0 && tco.monthlyElectricityUsd < 50);
  assert.ok(tco.breakEvenMonth >= 12 && tco.breakEvenMonth <= 15);
  assert.equal(tco.series.length, 37);
  assert.ok(tco.savingsAtHorizonUsd > 4000);
});

test("Web Crypto SHA-256 + ECDSA P-256 dossier seal verifies and detects 1-byte tampering", async () => {
  const payload = { rig: "RTX 4090", model: "Qwen3-32B", totalUsd: 2949, version: 3 };
  assert.equal(canonicalJson({ b: 2, a: 1 }), '{"a":1,"b":2}');
  const hash1 = await sha256Canonical(payload);
  const seal = await signCanonicalDossier(payload);
  assert.equal(seal.sha256, hash1);

  const valid = await verifyCanonicalDossier(payload, seal);
  assert.equal(valid.ok, true);
  assert.equal(valid.sha256Match, true);
  assert.equal(valid.signatureValid, true);

  const tampered = await verifyCanonicalDossier({ ...payload, totalUsd: 2948 }, seal);
  assert.equal(tampered.ok, false);
  assert.equal(tampered.sha256Match, false);
  assert.equal(tampered.signatureValid, false);
});

#!/usr/bin/env node
/**
 * CLI for @localrig/vram-physics
 * Example:
 *   node packages/vram-physics/cli.mjs --params 32.8 --layers 64 --kv-heads 8 --head-dim 128 --quant Q4_K_M --context 16384 --vram 24 --bw 1008 --price 1799
 */
import { calculateModelVram, evaluateRigFit, calculateTcoBreakEven } from "./index.js";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        out[key] = true;
      } else {
        out[key] = next;
        i += 1;
      }
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
if (args.help || Object.keys(args).length === 0) {
  console.log(`Usage: node packages/vram-physics/cli.mjs --params <B> --layers <n> --kv-heads <n> --head-dim <n> [--active-params <B>] [--quant Q4_K_M] [--kv-quant FP16] [--context 8192] [--vram 24] [--bw 1008] [--gpus 1] [--tdp 450] [--price 1799] [--rate 0.16] [--monthly-tokens 40] [--cloud-price 2.4] [--json]`);
  process.exit(0);
}

const model = {
  id: args.name || "cli-model",
  name: args.name || `${args.params}B Model`,
  totalParamsB: Number(args.params),
  activeParamsB: Number(args["active-params"] || args.params),
  layers: Number(args.layers || 64),
  kvHeads: Number(args["kv-heads"] || 8),
  headDim: Number(args["head-dim"] || 128),
};

const quant = args.quant || "Q4_K_M";
const kvQuant = args["kv-quant"] || "FP16";
const contextLength = Number(args.context || 8192);
const gpuCount = Number(args.gpus || 1);

let report;
if (args.vram) {
  const hardware = {
    id: "cli-gpu",
    name: args["gpu-name"] || `${args.vram}GB GPU`,
    vramGb: Number(args.vram),
    bandwidthGbS: Number(args.bw || 1008),
    tdpW: Number(args.tdp || 450),
    streetPriceUsd: Number(args.price || 1799),
    isUnified: Boolean(args.unified),
    maxCount: 8,
  };
  const fit = evaluateRigFit(hardware, model, { quant, kvQuant, contextLength, gpuCount });
  const tco = calculateTcoBreakEven({
    rigCapexUsd: fit.totalCapexUsd,
    sustainedLoadW: fit.sustainedLoadW,
    idleDrawW: fit.idleDrawW,
    electricityRatePerKwh: Number(args.rate || 0.16),
    monthlyTokensMillions: Number(args["monthly-tokens"] || 40),
    cloudBlendedPricePer1MUsd: Number(args["cloud-price"] || 2.4),
    estDecodeTokPerSec: fit.estDecodeTokPerSec || 1,
  });
  report = { fit, tco };
} else {
  report = { vram: calculateModelVram(model, { quant, kvQuant, contextLength, gpuCount }) };
}

if (args.json) {
  console.log(JSON.stringify(report, null, 2));
} else if (report.fit) {
  const { fit, tco } = report;
  console.log(`${fit.vram.modelName} (${fit.vram.quant}, ${fit.vram.contextLength} ctx) on ${fit.gpuCount}x ${fit.hardwareName}`);
  console.log(`VRAM: ${fit.vram.totalRequiredGb} GB / ${fit.usableVramGb} GB usable (${fit.utilizationPct}%) — ${fit.fitLabel}`);
  console.log(`  Weights: ${fit.vram.weightsGb} GB | KV cache: ${fit.vram.kvCacheGb} GB | Overhead: ${fit.vram.runtimeOverheadGb} GB`);
  console.log(`Speed: ~${fit.estDecodeTokPerSec} tok/s decode | PSU recommended: ${fit.recommendedPsuW}W (transient peak ${fit.transientPeakW}W)`);
  console.log(`36-mo TCO: Capex $${tco.rigCapexUsd} + $${tco.monthlyElectricityUsd}/mo power vs $${tco.monthlyCloudUsd}/mo cloud | Break-even: ${tco.breakEvenMonth ? `Month ${tco.breakEvenMonth}` : ">36 months"}`);
} else {
  const { vram } = report;
  console.log(`${vram.modelName} (${vram.quant}, ${vram.contextLength} ctx): ${vram.totalRequiredGb} GB total (${vram.weightsGb} GB weights + ${vram.kvCacheGb} GB KV + ${vram.runtimeOverheadGb} GB overhead)`);
  console.log(`Recommended tier: ${vram.recommendedTier}`);
}

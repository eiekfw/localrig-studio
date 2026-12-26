// Public Streamable HTTP JSON-RPC 2.0 MCP Server for ModelSpec Atlas (/mcp -> /api/mcp).
// Uses the exact deterministic formulas from @localrig/vram-physics so MCP responses
// match ModelSpec Atlas's browser UI and peer bridge bit-for-bit.

const PROTOCOL_VERSION = "2025-03-26";
const SERVER_INFO = {
  name: "modelspec-atlas-mcp",
  version: "2.0.0",
};

const QUANT_PROFILES = {
  FP16: { id: "FP16", label: "FP16 / BF16", bpw: 16.0, qualityRetention: 1.0 },
  FP8: { id: "FP8", label: "FP8 (E4M3)", bpw: 8.0, qualityRetention: 0.995 },
  Q8_0: { id: "Q8_0", label: "Q8_0 (GGUF)", bpw: 8.5, qualityRetention: 0.992 },
  Q6_K: { id: "Q6_K", label: "Q6_K (GGUF)", bpw: 6.56, qualityRetention: 0.985 },
  Q5_K_M: { id: "Q5_K_M", label: "Q5_K_M (GGUF)", bpw: 5.67, qualityRetention: 0.972 },
  Q4_K_M: { id: "Q4_K_M", label: "Q4_K_M (GGUF)", bpw: 4.85, qualityRetention: 0.955 },
  IQ4_XS: { id: "IQ4_XS", label: "IQ4_XS (GGUF)", bpw: 4.25, qualityRetention: 0.938 },
};

const KV_QUANT_PROFILES = {
  FP16: { id: "FP16", bytesPerElement: 2.0 },
  Q8_0: { id: "Q8_0", bytesPerElement: 1.05 },
  Q4_0: { id: "Q4_0", bytesPerElement: 0.55 },
};

const MODEL_CATALOG = [
  { id: "qwen3-8b", name: "Qwen3-8B", architecture: "Dense", totalParamsB: 8.2, activeParamsB: 8.2, layers: 36, kvHeads: 8, headDim: 128, maxContext: 131072, license: "Apache-2.0", toolCalling: true, cloudRefPer1MUsd: 0.35 },
  { id: "qwen3-14b", name: "Qwen3-14B", architecture: "Dense", totalParamsB: 14.8, activeParamsB: 14.8, layers: 40, kvHeads: 8, headDim: 128, maxContext: 131072, license: "Apache-2.0", toolCalling: true, cloudRefPer1MUsd: 0.65 },
  { id: "qwen3-32b", name: "Qwen3-32B", architecture: "Dense", totalParamsB: 32.8, activeParamsB: 32.8, layers: 64, kvHeads: 8, headDim: 128, maxContext: 131072, license: "Apache-2.0", toolCalling: true, cloudRefPer1MUsd: 1.40 },
  { id: "qwen3-30b-a3b", name: "Qwen3-30B-A3B", architecture: "MoE", totalParamsB: 30.5, activeParamsB: 3.3, layers: 48, kvHeads: 4, headDim: 128, maxContext: 131072, license: "Apache-2.0", toolCalling: true, cloudRefPer1MUsd: 0.75 },
  { id: "qwen3-235b-a22b", name: "Qwen3-235B-A22B", architecture: "MoE", totalParamsB: 235.0, activeParamsB: 22.0, layers: 94, kvHeads: 4, headDim: 128, maxContext: 131072, license: "Apache-2.0", toolCalling: true, cloudRefPer1MUsd: 2.80 },
  { id: "gemma-3-12b", name: "Gemma-3-12B-IT", architecture: "Dense", totalParamsB: 12.2, activeParamsB: 12.2, layers: 48, kvHeads: 8, headDim: 256, maxContext: 131072, license: "Gemma Terms", toolCalling: true, cloudRefPer1MUsd: 0.50 },
  { id: "gemma-3-27b", name: "Gemma-3-27B-IT", architecture: "Dense", totalParamsB: 27.4, activeParamsB: 27.4, layers: 62, kvHeads: 16, headDim: 128, maxContext: 131072, license: "Gemma Terms", toolCalling: true, cloudRefPer1MUsd: 1.15 },
  { id: "mistral-small-3.1-24b", name: "Mistral-Small-3.1-24B", architecture: "Dense", totalParamsB: 24.0, activeParamsB: 24.0, layers: 40, kvHeads: 8, headDim: 128, maxContext: 131072, license: "Apache-2.0", toolCalling: true, cloudRefPer1MUsd: 1.00 },
  { id: "llama-3.3-70b", name: "Llama-3.3-70B-Instruct", architecture: "Dense", totalParamsB: 70.6, activeParamsB: 70.6, layers: 80, kvHeads: 8, headDim: 128, maxContext: 131072, license: "Llama 3.3 Community", toolCalling: true, cloudRefPer1MUsd: 1.95 },
  { id: "llama-4-scout-109b", name: "Llama-4-Scout-17B-16E", architecture: "MoE", totalParamsB: 109.0, activeParamsB: 17.0, layers: 48, kvHeads: 8, headDim: 128, maxContext: 131072, license: "Llama 4 Community", toolCalling: true, cloudRefPer1MUsd: 1.80 },
  { id: "deepseek-r1-distill-32b", name: "DeepSeek-R1-Distill-Qwen-32B", architecture: "Dense", totalParamsB: 32.8, activeParamsB: 32.8, layers: 64, kvHeads: 8, headDim: 128, maxContext: 131072, license: "MIT", toolCalling: false, cloudRefPer1MUsd: 1.45 },
  { id: "deepseek-v3-671b", name: "DeepSeek-V3 / R1 (671B MLA)", architecture: "MoE", totalParamsB: 671.0, activeParamsB: 37.0, layers: 61, kvHeads: 128, headDim: 128, mlaKvDim: 576, maxContext: 131072, license: "MIT", toolCalling: true, cloudRefPer1MUsd: 3.20 },
];

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function recommendVramTier(totalRequiredGb) {
  if (totalRequiredGb <= 11.5) return "12–16 GB GPU (e.g. RTX 5070 Ti)";
  if (totalRequiredGb <= 22.5) return "24 GB GPU (e.g. RTX 3090 / 4090)";
  if (totalRequiredGb <= 30.5) return "32 GB GPU (e.g. RTX 5090)";
  if (totalRequiredGb <= 45.5) return "48 GB VRAM (Dual 24 GB or 64 GB Unified)";
  if (totalRequiredGb <= 92) return "96 GB VRAM (RTX PRO 6000 or 128 GB Unified)";
  if (totalRequiredGb <= 195) return "192–256 GB Unified Memory (Mac Studio M3 Ultra)";
  return "Multi-node / 4x 96 GB Workstation Cluster";
}

function calculateModelVram(model, opts = {}) {
  const quant = opts.quant || "Q4_K_M";
  const kvQuant = opts.kvQuant || "FP16";
  const contextLength = Number(opts.contextLength ?? 8192);
  const concurrency = Number(opts.concurrency ?? 1);
  const qProfile = QUANT_PROFILES[quant];
  const kvProfile = KV_QUANT_PROFILES[kvQuant];
  if (!qProfile) return { ok: false, reason: `Unsupported quantization "${quant}".` };
  if (!kvProfile) return { ok: false, reason: `Unsupported KV cache quantization "${kvQuant}".` };
  if (!Number.isInteger(contextLength) || contextLength < 1024 || contextLength > model.maxContext) {
    return { ok: false, reason: `contextLength must be an integer between 1024 and ${model.maxContext}.` };
  }
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16) {
    return { ok: false, reason: "concurrency must be an integer between 1 and 16." };
  }

  const activeParamsB = model.activeParamsB > 0 ? model.activeParamsB : model.totalParamsB;
  const weightsGb = model.totalParamsB * (qProfile.bpw / 8);
  const kvBytesPerToken = model.mlaKvDim
    ? model.layers * model.mlaKvDim * kvProfile.bytesPerElement
    : 2 * model.layers * model.kvHeads * model.headDim * kvProfile.bytesPerElement;
  const kvCacheGb = (kvBytesPerToken * contextLength * concurrency) / 1e9;
  const runtimeOverheadGb = 0.65 + (activeParamsB * 0.015) + (concurrency * 0.18);
  const totalRequiredGb = weightsGb + kvCacheGb + runtimeOverheadGb;

  return {
    ok: true,
    modelId: model.id,
    modelName: model.name,
    architecture: model.architecture,
    license: model.license,
    quant,
    kvQuant,
    contextLength,
    concurrency,
    weightsGb: round2(weightsGb),
    kvCacheGb: round2(kvCacheGb),
    runtimeOverheadGb: round2(runtimeOverheadGb),
    totalRequiredGb: round2(totalRequiredGb),
    recommendedTier: recommendVramTier(totalRequiredGb),
  };
}

const TOOLS = [
  {
    name: "get_atlas_catalog",
    description: "List all 12 published open-weight LLM architectures in ModelSpec Atlas with parameter counts, layers, KV heads, licenses, and reference cloud pricing.",
    inputSchema: {
      type: "object",
      properties: {
        architecture: { type: "string", enum: ["all", "Dense", "MoE"], description: "Optional architecture filter." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "calculate_model_vram",
    description: "Calculate exact deterministic model weights GB, GQA/MLA KV-cache GB, runtime overhead GB, total VRAM required, and recommended hardware tier.",
    inputSchema: {
      type: "object",
      required: ["modelId"],
      properties: {
        modelId: { type: "string", enum: MODEL_CATALOG.map((m) => m.id) },
        quant: { type: "string", enum: Object.keys(QUANT_PROFILES) },
        kvQuant: { type: "string", enum: Object.keys(KV_QUANT_PROFILES) },
        contextLength: { type: "integer", minimum: 1024, maximum: 131072 },
        concurrency: { type: "integer", minimum: 1, maximum: 16 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "compare_quantizations",
    description: "Compare all 7 quantization formats for a model at a given context length and optional target VRAM cap in GB.",
    inputSchema: {
      type: "object",
      required: ["modelId"],
      properties: {
        modelId: { type: "string", enum: MODEL_CATALOG.map((m) => m.id) },
        contextLength: { type: "integer", minimum: 1024, maximum: 131072 },
        kvQuant: { type: "string", enum: Object.keys(KV_QUANT_PROFILES) },
        targetVramGb: { type: "number", minimum: 4, maximum: 1024 },
      },
      additionalProperties: false,
    },
  },
];

function executeTool(name, args = {}) {
  if (name === "get_atlas_catalog") {
    const arch = args.architecture && args.architecture !== "all" ? String(args.architecture).toLowerCase() : null;
    const list = arch ? MODEL_CATALOG.filter((m) => m.architecture.toLowerCase() === arch) : MODEL_CATALOG;
    return { ok: true, catalogCount: list.length, catalog: list };
  }
  if (name === "calculate_model_vram") {
    const model = MODEL_CATALOG.find((m) => m.id === args.modelId);
    if (!model) return { ok: false, reason: `Unknown modelId "${args.modelId}".` };
    return calculateModelVram(model, args);
  }
  if (name === "compare_quantizations") {
    const model = MODEL_CATALOG.find((m) => m.id === args.modelId);
    if (!model) return { ok: false, reason: `Unknown modelId "${args.modelId}".` };
    const targetVramGb = args.targetVramGb !== undefined && args.targetVramGb !== null ? Number(args.targetVramGb) : null;
    const comparisons = Object.keys(QUANT_PROFILES).map((q) => {
      const calc = calculateModelVram(model, {
        quant: q,
        kvQuant: args.kvQuant || "FP16",
        contextLength: args.contextLength ?? 8192,
        concurrency: 1,
      });
      return {
        quant: q,
        bpw: QUANT_PROFILES[q].bpw,
        qualityRetention: QUANT_PROFILES[q].qualityRetention,
        weightsGb: calc.weightsGb,
        kvCacheGb: calc.kvCacheGb,
        totalRequiredGb: calc.totalRequiredGb,
        fitsTargetVram: targetVramGb === null ? null : calc.totalRequiredGb <= targetVramGb,
      };
    });
    const best = targetVramGb === null
      ? comparisons.find((c) => c.quant === "Q4_K_M")
      : comparisons.find((c) => c.fitsTargetVram) || null;
    return {
      ok: true,
      modelId: model.id,
      modelName: model.name,
      contextLength: Number(args.contextLength ?? 8192),
      kvQuant: args.kvQuant || "FP16",
      targetVramGb,
      highestQualityFit: best ? best.quant : null,
      comparisons,
    };
  }
  return null;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function sendJson(res, status, obj) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(obj));
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Mcp-Session-Id");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method === "GET") {
    sendJson(res, 200, {
      protocol: "mcp-streamable-http",
      protocolVersion: PROTOCOL_VERSION,
      serverInfo: SERVER_INFO,
      endpoint: "https://modelspec-atlas.vercel.app/mcp",
      tools: TOOLS.map((t) => ({ name: t.name, description: t.description })),
    });
    return;
  }

  if (req.method !== "POST") {
    sendJson(res, 405, { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Use POST for MCP JSON-RPC 2.0." } });
    return;
  }

  let msg;
  try {
    msg = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    return;
  }

  const id = msg?.id ?? null;
  const method = msg?.method;

  if (method === "initialize") {
    sendJson(res, 200, {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    });
    return;
  }

  if (method === "notifications/initialized") {
    res.statusCode = 202;
    res.end();
    return;
  }

  if (method === "ping") {
    sendJson(res, 200, { jsonrpc: "2.0", id, result: {} });
    return;
  }

  if (method === "tools/list") {
    sendJson(res, 200, { jsonrpc: "2.0", id, result: { tools: TOOLS } });
    return;
  }

  if (method === "tools/call") {
    const toolName = msg?.params?.name;
    const args = msg?.params?.arguments || {};
    const out = executeTool(toolName, args);
    if (out === null) {
      sendJson(res, 200, {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: `Unknown tool: ${toolName}` },
      });
      return;
    }
    sendJson(res, 200, {
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: JSON.stringify(out, null, 2) }],
        structuredContent: out,
        isError: out.ok === false,
      },
    });
    return;
  }

  sendJson(res, 200, {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  });
}

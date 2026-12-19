/**
 * Local-only site actions registered for ModelSpec Atlas.
 * Each action listed in agent-manifest.json -> actions.agentTools becomes a website_<name> tool.
 */
import { AtlasApp } from "./js/atlas-app.js";
import { MODEL_IDS } from "./js/model-catalog.js";
import { QUANT_PROFILES, KV_QUANT_PROFILES } from "./js/atlas-logic.js";

const QUANT_IDS = Object.keys(QUANT_PROFILES);
const KV_QUANT_IDS = Object.keys(KV_QUANT_PROFILES);

export function registerActions(actions) {
  actions.register({
    name: "get_atlas_catalog",
    description: "Read the complete ModelSpec Atlas open-weight model catalog, current datasheet selection, datasheet version, latest sealed spec sheet, and page facts/links. Changes nothing. Call before answering about available models, licenses, or current page state.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => AtlasApp.page.getState(),
  });

  actions.register({
    name: "calculate_model_vram",
    description: "Calculate deterministic weights GB, KV-cache GB, runtime overhead GB, total VRAM required, and recommended hardware tier for a specific catalog model, quantization, KV precision, context length, and concurrency. Changes nothing on the page.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        modelId: {
          type: "string",
          enum: [...MODEL_IDS],
          description: "Catalog model ID from get_atlas_catalog.",
        },
        quant: {
          type: "string",
          enum: QUANT_IDS,
          description: "Weight quantization format, e.g. Q4_K_M, Q6_K, FP8, FP16.",
        },
        kvQuant: {
          type: "string",
          enum: KV_QUANT_IDS,
          description: "KV cache precision (FP16, Q8_0, or Q4_0). Defaults to FP16.",
        },
        contextLength: {
          type: "integer",
          minimum: 1024,
          maximum: 131072,
          description: "Context length in tokens (1024 to 131072).",
        },
        concurrency: {
          type: "integer",
          minimum: 1,
          maximum: 16,
          description: "Number of concurrent inference sequences (1 to 16). Defaults to 1.",
        },
      },
      required: ["modelId"],
      additionalProperties: false,
    },
    execute: (args) => AtlasApp.page.calculateModelVram(args),
  });

  actions.register({
    name: "compare_quantizations",
    description: "Compare all 7 quantization formats (FP16 through IQ4_XS) for a catalog model at a given context length and optional target VRAM budget in GB. Returns exact memory breakdown and the highest-quality quantization that fits. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        modelId: {
          type: "string",
          enum: [...MODEL_IDS],
          description: "Catalog model ID from get_atlas_catalog.",
        },
        contextLength: {
          type: "integer",
          minimum: 1024,
          maximum: 131072,
          description: "Context length in tokens. Defaults to 8192.",
        },
        kvQuant: {
          type: "string",
          enum: KV_QUANT_IDS,
          description: "KV cache precision (FP16, Q8_0, or Q4_0). Defaults to FP16.",
        },
        targetVramGb: {
          type: "number",
          minimum: 4,
          maximum: 1024,
          description: "Optional usable VRAM budget in GB to test which quantizations fit.",
        },
      },
      required: ["modelId"],
      additionalProperties: false,
    },
    execute: (args) => AtlasApp.page.compareQuantizations(args),
  });

  actions.register({
    name: "select_model_view",
    description: "Update the interactive datasheet workbench on the page to display a chosen model, quantization, KV precision, context length, concurrency, or reference VRAM budget. Call this write action only when the visitor asks to change or inspect a configuration on the page.",
    effect: "write",
    inputSchema: {
      type: "object",
      properties: {
        modelId: {
          type: "string",
          enum: [...MODEL_IDS],
          description: "Catalog model ID to select.",
        },
        quant: {
          type: "string",
          enum: QUANT_IDS,
          description: "Weight quantization format.",
        },
        kvQuant: {
          type: "string",
          enum: KV_QUANT_IDS,
          description: "KV cache precision.",
        },
        contextLength: {
          type: "integer",
          minimum: 1024,
          maximum: 131072,
          description: "Context length in tokens.",
        },
        concurrency: {
          type: "integer",
          minimum: 1,
          maximum: 16,
          description: "Concurrent sequences (1 to 16).",
        },
        targetVramGb: {
          type: "number",
          minimum: 8,
          maximum: 512,
          description: "Reference VRAM budget line in GB (8 to 512).",
        },
      },
      additionalProperties: false,
    },
    execute: (args) => AtlasApp.page.selectModelView(args),
  });

  actions.register({
    name: "seal_model_spec_sheet",
    description: "Permanently seal the current datasheet configuration into a signed Web Crypto SHA-256 and ECDSA P-256 spec sheet receipt. Always call get_atlas_catalog again in the same turn first to pass the latest expectedVersion and expectedTotalGb. Opens a confirmation dialog for the visitor.",
    effect: "irreversible",
    inputSchema: {
      type: "object",
      properties: {
        label: {
          type: "string",
          maxLength: 80,
          description: "Short human label for this sealed spec sheet (2 to 80 characters).",
        },
        expectedVersion: {
          type: "integer",
          minimum: 1,
          description: "Latest datasheet version from get_atlas_catalog or select_model_view in this turn.",
        },
        expectedTotalGb: {
          type: "number",
          minimum: 0.1,
          maximum: 4096,
          description: "Latest totalRequiredGb from get_atlas_catalog in this turn.",
        },
      },
      required: ["label", "expectedVersion"],
      additionalProperties: false,
    },
    execute: (args) => AtlasApp.page.sealSpecSheet(args),
  });
}

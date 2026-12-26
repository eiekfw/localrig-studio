/**
 * Local-only site actions registered for LocalRig Studio.
 * Private budget/electricity vault fields use runtime slyData isolation.
 */
import { StudioApp } from "./js/studio-app.js";
import { HARDWARE_IDS, STUDIO_MODEL_IDS } from "./js/hardware-catalog.js";
import { QUANT_PROFILES, KV_QUANT_PROFILES } from "./js/rig-logic.js";

const QUANT_IDS = Object.keys(QUANT_PROFILES);
const KV_QUANT_IDS = Object.keys(KV_QUANT_PROFILES);

export function registerActions(actions) {
  actions.register({
    name: "get_studio_state",
    description: "Read the public hardware catalog, preset open-weight models, active rig configuration, VRAM fit status, build version, TCO summary flags, latest sealed dossier, and page facts/links (including ModelSpec Atlas, Pricing Beacon, and CarbonPulse Oracle URLs). Private vault raw numbers stay hidden from the model. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => StudioApp.page.getState(),
  });

  actions.register({
    name: "evaluate_rig",
    description: "Run deterministic VRAM fit, KV-cache footprint, roofline decode/prefill tok/s, ATX 3.1 PSU transient peak, and total capex calculations for any hardware and model combination without changing the page workbench.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        hardwareId: { type: "string", enum: [...HARDWARE_IDS], description: "Hardware ID from get_studio_state." },
        gpuCount: { type: "integer", minimum: 1, maximum: 4, description: "Number of GPUs (1 for unified systems)." },
        modelId: { type: "string", enum: [...STUDIO_MODEL_IDS], description: "Model ID from get_studio_state." },
        quant: { type: "string", enum: QUANT_IDS, description: "Weight quantization format." },
        kvQuant: { type: "string", enum: KV_QUANT_IDS, description: "KV cache precision (FP16, Q8_0, Q4_0)." },
        contextLength: { type: "integer", minimum: 1024, maximum: 131072, description: "Context window in tokens." },
        concurrency: { type: "integer", minimum: 1, maximum: 16, description: "Concurrent sequences." },
        psuWatts: { type: "integer", minimum: 450, maximum: 3000, description: "Power supply wattage for discrete rigs." },
        includeHostSystem: { type: "boolean", description: "Include host PC chassis cost for discrete GPUs." },
      },
      additionalProperties: false,
    },
    execute: (args) => StudioApp.page.evaluateRig(args),
  });

  actions.register({
    name: "compare_rigs",
    description: "Run a side-by-side deterministic comparison between Rig A and Rig B for the same open-weight model workload, returning capex delta, usable VRAM delta, roofline decode speed ratio, power draw delta, 36-month net TCO savings delta, and a fit verdict. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {
        hardwareIdA: { type: "string", enum: [...HARDWARE_IDS], description: "Rig A hardware ID (defaults to active rig)." },
        gpuCountA: { type: "integer", minimum: 1, maximum: 4, description: "Rig A GPU count." },
        hardwareIdB: { type: "string", enum: [...HARDWARE_IDS], description: "Rig B hardware ID." },
        gpuCountB: { type: "integer", minimum: 1, maximum: 4, description: "Rig B GPU count." },
        modelId: { type: "string", enum: [...STUDIO_MODEL_IDS], description: "Model ID to compare both rigs on." },
        quant: { type: "string", enum: QUANT_IDS, description: "Weight quantization format." },
        kvQuant: { type: "string", enum: KV_QUANT_IDS, description: "KV cache precision." },
        contextLength: { type: "integer", minimum: 1024, maximum: 131072, description: "Context window in tokens." },
        monthlyTokensMillions: { type: "number", minimum: 1, maximum: 2000, description: "Monthly token volume in millions." },
      },
      required: ["hardwareIdB"],
      additionalProperties: false,
    },
    execute: (args) => StudioApp.page.compareRigs(args),
  });

  actions.register({
    name: "configure_rig",
    description: "Update the interactive hardware blueprint, Pareto frontier, and 36-month TCO workbench on the page with a chosen hardware, GPU count, model, quantization, KV precision, context length, PSU wattage, or monthly token volume. Call this write action only when the visitor asks to update or load a rig configuration on the page.",
    effect: "write",
    inputSchema: {
      type: "object",
      properties: {
        hardwareId: { type: "string", enum: [...HARDWARE_IDS], description: "Hardware ID from get_studio_state." },
        gpuCount: { type: "integer", minimum: 1, maximum: 4, description: "Number of GPUs." },
        modelId: { type: "string", enum: [...STUDIO_MODEL_IDS], description: "Model ID from get_studio_state." },
        quant: { type: "string", enum: QUANT_IDS, description: "Weight quantization format." },
        kvQuant: { type: "string", enum: KV_QUANT_IDS, description: "KV cache precision." },
        contextLength: { type: "integer", minimum: 1024, maximum: 131072, description: "Context window in tokens." },
        psuWatts: { type: "integer", minimum: 450, maximum: 3000, description: "PSU wattage." },
        monthlyTokensMillions: { type: "number", minimum: 1, maximum: 2000, description: "Monthly workload in millions of tokens." },
        includeHostSystem: { type: "boolean", description: "Include host PC cost for discrete GPUs." },
      },
      additionalProperties: false,
    },
    execute: (args) => StudioApp.page.configureRig(args),
  });

  actions.register({
    name: "evaluate_tco_with_vault",
    description: "Compute 36-month local-vs-cloud TCO break-even and check whether a rig fits the visitor's browser-local private budget cap and power ceiling. Private electricity rate and budget cap are read privately via browser-local vault/sly_data — never ask the visitor to repeat private vault secrets in chat. Changes nothing.",
    effect: "read",
    slyData: {
      reads: ["private_budget_cap_usd", "electricity_rate_kwh", "max_sustained_watts"],
      writes: ["vault_budget_status"],
    },
    inputSchema: {
      type: "object",
      properties: {
        hardwareId: { type: "string", enum: [...HARDWARE_IDS], description: "Optional hardware ID override." },
        gpuCount: { type: "integer", minimum: 1, maximum: 4, description: "Optional GPU count override." },
        modelId: { type: "string", enum: [...STUDIO_MODEL_IDS], description: "Optional model ID override." },
        quant: { type: "string", enum: QUANT_IDS, description: "Optional quantization override." },
        contextLength: { type: "integer", minimum: 1024, maximum: 131072, description: "Optional context length override." },
        monthlyTokensMillions: { type: "number", minimum: 1, maximum: 2000, description: "Monthly token volume in millions." },
        cloudBlendedPricePer1MUsd: { type: "number", minimum: 0.05, maximum: 100, description: "Optional blended cloud price per 1M tokens in USD." },
      },
      additionalProperties: false,
    },
    execute: (args, context) => {
      const res = StudioApp.page.evaluateTcoWithVault(args, context?.slyData || {});
      if (!res.ok) return res;
      return {
        ...res,
        sly_data: {
          vault_budget_status: res.withinPrivateBudget ? "within_cap" : "over_cap",
        },
      };
    },
  });

  actions.register({
    name: "seal_build_dossier",
    description: "Permanently seal the current rig build into a browser-signed Web Crypto SHA-256 and ECDSA P-256 build dossier receipt. Always call get_studio_state again in the same turn first to obtain the latest expectedVersion and expectedTotalUsd. Opens a confirmation dialog for the visitor; private vault fields stay in sly_data.",
    effect: "irreversible",
    slyData: {
      reads: ["private_budget_cap_usd"],
      writes: ["last_sealed_dossier_id", "vault_budget_status"],
    },
    inputSchema: {
      type: "object",
      properties: {
        dossierTitle: {
          type: "string",
          maxLength: 80,
          description: "Human-readable title for this sealed build dossier (2 to 80 characters).",
        },
        expectedVersion: {
          type: "integer",
          minimum: 1,
          description: "Latest build version from get_studio_state or configure_rig in this turn.",
        },
        expectedTotalUsd: {
          type: "number",
          minimum: 100,
          maximum: 250000,
          description: "Latest totalCapexUsd from get_studio_state in this turn.",
        },
      },
      required: ["dossierTitle", "expectedVersion"],
      additionalProperties: false,
    },
    execute: (args) => StudioApp.page.sealBuildDossier(args),
  });
}

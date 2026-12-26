/**
 * Bridge actions shared by ModelSpec Atlas with other Open Agentic Websites:
 * - 3 public read-only model spec actions (callerOrigins: ["*"])
 * - 1 cross-origin write window action seal_peer_spec_sheet (callerOrigins: exact allowlist only)
 */
import { AtlasStore, QUANT_PROFILES, KV_QUANT_PROFILES } from "../js/atlas-logic.js";
import { MODEL_IDS } from "../js/model-catalog.js";
import { trustedHtml } from "../runtime/trusted-types.js";
import { PeerSpecWriteWindow } from "./write-window.js";

const QUANT_IDS = Object.keys(QUANT_PROFILES);
const KV_QUANT_IDS = Object.keys(KV_QUANT_PROFILES);

class ModelSpecBridge {
  /**
   * Public read-only actions return strictly public architectural model facts and deterministic
   * math that the public page already displays, so EVERY_SITE ("*") is safe and intended.
   * Cross-origin writes NEVER use EVERY_SITE (see PeerSpecWriteWindow.CALLERS).
   */
  static EVERY_SITE = ["*"];

  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register({
      name: "get_atlas_catalog",
      description: "Read the public ModelSpec Atlas open-weight model catalog, architecture parameters, licenses, and public page scope note. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: ModelSpecBridge.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: ModelSpecBridge.readCatalog,
    });

    actions.register({
      name: "calculate_model_vram",
      description: "Calculate deterministic weights GB, KV-cache GB, runtime overhead GB, total VRAM required, and recommended hardware tier for a catalog model. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: ModelSpecBridge.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {
          modelId: { type: "string", enum: [...MODEL_IDS], description: "Catalog model ID." },
          quant: { type: "string", enum: QUANT_IDS, description: "Quantization format (e.g. Q4_K_M, Q6_K, FP8)." },
          kvQuant: { type: "string", enum: KV_QUANT_IDS, description: "KV cache precision (FP16, Q8_0, Q4_0)." },
          contextLength: { type: "integer", minimum: 1024, maximum: 131072, description: "Context window in tokens." },
          concurrency: { type: "integer", minimum: 1, maximum: 16, description: "Concurrent sequences." },
        },
        required: ["modelId"],
        additionalProperties: false,
      },
      execute: (args) => new AtlasStore().computeVram(args),
    });

    actions.register({
      name: "compare_quantizations",
      description: "Compare all 7 quantization formats for a catalog model at a given context length and optional VRAM budget in GB. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: ModelSpecBridge.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {
          modelId: { type: "string", enum: [...MODEL_IDS], description: "Catalog model ID." },
          contextLength: { type: "integer", minimum: 1024, maximum: 131072, description: "Context window in tokens." },
          kvQuant: { type: "string", enum: KV_QUANT_IDS, description: "KV cache precision." },
          targetVramGb: { type: "number", minimum: 4, maximum: 1024, description: "Optional usable VRAM budget in GB." },
        },
        required: ["modelId"],
        additionalProperties: false,
      },
      execute: (args) => new AtlasStore().compareModelQuants(args),
    });

    actions.register(PeerSpecWriteWindow.definition());
  }

  static async readCatalog() {
    const store = new AtlasStore();
    let scopeNote = "ModelSpec Atlas publishes verified open-weight architectural specs only.";
    if (typeof DOMParser !== "undefined") {
      try {
        const res = await fetch(ModelSpecBridge.PAGE);
        if (res.ok) {
          const doc = new DOMParser().parseFromString(trustedHtml(await res.text()), "text/html");
          scopeNote = doc.querySelector("#atlas-scope-note")?.textContent.trim() || scopeNote;
        }
      } catch {
        // Keep fallback public scope note if offline in unit context.
      }
    }
    return {
      siteTitle: "ModelSpec Atlas",
      pageUrl: ModelSpecBridge.PAGE,
      catalogCount: store.getCatalogSummary().length,
      catalog: store.getCatalogSummary(),
      scopeNote,
    };
  }
}

export const registerActions = ModelSpecBridge.registerActions;

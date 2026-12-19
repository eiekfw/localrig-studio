/**
 * Public read-only bridge actions shared by LocalRig Studio with any Open Agentic Website.
 * Exposes ONLY public hardware specs and stateless physics evaluation — NEVER reads or
 * exposes the visitor's browser-local private vault or sealed dossiers.
 */
import { RigStudioStore, QUANT_PROFILES, KV_QUANT_PROFILES } from "../js/rig-logic.js";
import { HARDWARE_IDS, STUDIO_MODEL_IDS } from "../js/hardware-catalog.js";
import { trustedHtml } from "../runtime/trusted-types.js";

const QUANT_IDS = Object.keys(QUANT_PROFILES);
const KV_QUANT_IDS = Object.keys(KV_QUANT_PROFILES);

class LocalRigBridge {
  static EVERY_SITE = ["*"];
  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register({
      name: "get_studio_state",
      description: "Read LocalRig Studio's public hardware catalog, preset open-weight models, and public scope note. Returns no private visitor vault data. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: LocalRigBridge.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: LocalRigBridge.readPublicCatalog,
    });

    actions.register({
      name: "evaluate_rig",
      description: "Run deterministic VRAM fit, KV-cache, roofline tok/s, and PSU transient peak evaluation for a public hardware and model configuration. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: LocalRigBridge.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {
          hardwareId: { type: "string", enum: [...HARDWARE_IDS], description: "Hardware ID." },
          gpuCount: { type: "integer", minimum: 1, maximum: 4, description: "GPU count." },
          modelId: { type: "string", enum: [...STUDIO_MODEL_IDS], description: "Model ID." },
          quant: { type: "string", enum: QUANT_IDS, description: "Quantization format." },
          kvQuant: { type: "string", enum: KV_QUANT_IDS, description: "KV cache precision." },
          contextLength: { type: "integer", minimum: 1024, maximum: 131072, description: "Context window in tokens." },
          psuWatts: { type: "integer", minimum: 450, maximum: 3000, description: "PSU wattage." },
        },
        additionalProperties: false,
      },
      execute: (args) => {
        const res = new RigStudioStore().evaluateConfiguration(args);
        if (!res.ok) return res;
        return { ok: true, fit: res.fit };
      },
    });
  }

  static async readPublicCatalog() {
    const store = new RigStudioStore();
    let scopeNote = "LocalRig Studio computes deterministic VRAM, roofline decode speed, PSU headroom, and 36-month TCO in your browser.";
    if (typeof DOMParser !== "undefined") {
      try {
        const res = await fetch(LocalRigBridge.PAGE);
        if (res.ok) {
          const doc = new DOMParser().parseFromString(trustedHtml(await res.text()), "text/html");
          scopeNote = doc.querySelector("#studio-scope-note")?.textContent.trim() || scopeNote;
        }
      } catch {
        // Fallback scope note when running headless tests.
      }
    }
    return {
      siteTitle: "LocalRig Studio",
      pageUrl: LocalRigBridge.PAGE,
      hardwareCatalog: store.getPublicHardwareCatalog(),
      models: store.getPublicModels(),
      scopeNote,
    };
  }
}

export const registerActions = LocalRigBridge.registerActions;

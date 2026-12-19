/**
 * <rig-fit-badge> — Drop-in zero-dependency Shadow DOM Web Component
 * Embeds a live deterministic VRAM fit & decode speed pill on any website or model card.
 *
 * Usage:
 *   <script type="module" src="./rig-fit-badge.js"></script>
 *   <rig-fit-badge model-name="Qwen3-32B" params-b="32.8" layers="64" kv-heads="8" head-dim="128"
 *                  quant="Q4_K_M" context="16384" vram-gb="24" bandwidth-gbs="1008" gpu-name="RTX 4090"></rig-fit-badge>
 */
import { evaluateRigFit } from "./vram-physics.js";

const STYLES = `
:host {
  display: inline-block;
  font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
  color: #11161c;
}
.badge {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  font-size: 13px;
  line-height: 1.3;
  box-shadow: 0 1px 2px rgba(17, 22, 28, 0.05);
}
.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
}
.fits_comfortably .dot { background: #157347; }
.tight_fit .dot { background: #b45309; }
.partial_offload .dot { background: #c2410c; }
.out_of_memory .dot { background: #b91c1c; }
.title { font-weight: 600; color: #11161c; }
.metrics {
  font-family: ui-monospace, "Cascadia Code", Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: #334155;
}
.pill {
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}
.fits_comfortably .pill { background: #dcfce7; color: #166534; }
.tight_fit .pill { background: #fef3c7; color: #92400e; }
.partial_offload .pill { background: #ffedd5; color: #9a3412; }
.out_of_memory .pill { background: #fee2e2; color: #991b1b; }
`;

export class RigFitBadge extends HTMLElement {
  static observedAttributes = [
    "model-name",
    "params-b",
    "active-params-b",
    "layers",
    "kv-heads",
    "head-dim",
    "quant",
    "kv-quant",
    "context",
    "vram-gb",
    "bandwidth-gbs",
    "gpu-name",
    "gpu-count",
    "is-unified",
    "usable-ratio",
  ];

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  connectedCallback() {
    this.render();
  }

  attributeChangedCallback() {
    this.render();
  }

  render() {
    const model = {
      id: "embedded",
      name: this.getAttribute("model-name") || "Qwen3-32B",
      totalParamsB: Number(this.getAttribute("params-b") || 32.8),
      activeParamsB: Number(this.getAttribute("active-params-b") || this.getAttribute("params-b") || 32.8),
      layers: Number(this.getAttribute("layers") || 64),
      kvHeads: Number(this.getAttribute("kv-heads") || 8),
      headDim: Number(this.getAttribute("head-dim") || 128),
    };
    const isUnified = this.getAttribute("is-unified") === "true";
    const usableAttr = this.getAttribute("usable-ratio");
    const hardware = {
      id: "embedded-gpu",
      name: this.getAttribute("gpu-name") || "RTX 4090",
      vramGb: Number(this.getAttribute("vram-gb") || 24),
      bandwidthGbS: Number(this.getAttribute("bandwidth-gbs") || 1008),
      tdpW: isUnified ? 195 : 450,
      streetPriceUsd: 1799,
      isUnified,
      usableMemoryRatio: usableAttr ? Number(usableAttr) : (isUnified ? 0.78 : 0.95),
      maxCount: isUnified ? 1 : 4,
    };
    const gpuCount = isUnified ? 1 : Number(this.getAttribute("gpu-count") || 1);
    const quant = this.getAttribute("quant") || "Q4_K_M";
    const kvQuant = this.getAttribute("kv-quant") || "FP16";
    const contextLength = Number(this.getAttribute("context") || 8192);

    const root = this.shadowRoot;
    root.textContent = "";
    const style = document.createElement("style");
    style.textContent = STYLES;
    root.append(style);

    try {
      const fit = evaluateRigFit(hardware, model, { quant, kvQuant, contextLength, gpuCount });
      const wrap = document.createElement("div");
      wrap.className = `badge ${fit.fitStatus}`;
      wrap.setAttribute("role", "status");

      const dot = document.createElement("span");
      dot.className = "dot";
      dot.setAttribute("aria-hidden", "true");

      const title = document.createElement("span");
      title.className = "title";
      title.textContent = `${model.name} (${quant}) on ${gpuCount > 1 ? `${gpuCount}x ` : ""}${hardware.name}`;

      const metrics = document.createElement("span");
      metrics.className = "metrics";
      metrics.textContent = `${fit.vram.totalRequiredGb} / ${fit.usableVramGb} GB · ${fit.estDecodeTokPerSec} tok/s`;

      const pill = document.createElement("span");
      pill.className = "pill";
      pill.textContent = fit.fitLabel;

      wrap.append(dot, title, metrics, pill);
      root.append(wrap);
    } catch (error) {
      const err = document.createElement("div");
      err.className = "badge out_of_memory";
      err.textContent = `Invalid rig-fit-badge parameters: ${error.message}`;
      root.append(err);
    }
  }
}

if (typeof customElements !== "undefined" && !customElements.get("rig-fit-badge")) {
  customElements.define("rig-fit-badge", RigFitBadge);
}

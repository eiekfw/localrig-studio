/**
 * Page controller for ModelSpec Atlas.
 * Exports AtlasApp.page so index.html controls, site-actions.js, and site.js share one state.
 */
import { AtlasStore, QUANT_PROFILES, KV_QUANT_PROFILES, VALID_CONTEXT_LENGTHS } from "./atlas-logic.js";
import { MODEL_CATALOG } from "./model-catalog.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

class AtlasPage {
  constructor() {
    this.store = new AtlasStore();
    this.filterArch = "all";
    this.bindControls();
    this.render();
  }

  readPageFacts() {
    const companionLink = document.getElementById("companion-studio-link");
    const specNote = document.getElementById("atlas-scope-note");
    return {
      siteTitle: "ModelSpec Atlas",
      companionStudioName: companionLink ? companionLink.textContent.trim() : "LocalRig Studio",
      companionStudioUrl: companionLink ? companionLink.href || companionLink.getAttribute("href") || "" : "",
      scopeNote: specNote ? specNote.textContent.trim() : "",
    };
  }

  getState() {
    const snap = this.store.getSelectionSnapshot();
    return {
      version: snap.version,
      catalogCount: MODEL_CATALOG.length,
      catalog: this.store.getCatalogSummary(),
      currentSelection: {
        modelId: snap.selectedModelId,
        modelName: snap.vram.modelName,
        quant: snap.quant,
        kvQuant: snap.kvQuant,
        contextLength: snap.contextLength,
        concurrency: snap.concurrency,
        targetVramGb: snap.targetVramGb,
        weightsGb: snap.vram.weightsGb,
        kvCacheGb: snap.vram.kvCacheGb,
        runtimeOverheadGb: snap.vram.runtimeOverheadGb,
        totalRequiredGb: snap.vram.totalRequiredGb,
        recommendedTier: snap.vram.recommendedTier,
        highestQualityFit: snap.highestQualityFit,
      },
      sealedCount: this.store.sealedSheets.length,
      latestSeal: this.store.sealedSheets[0]
        ? {
            receiptId: this.store.sealedSheets[0].payload.receiptId,
            label: this.store.sealedSheets[0].payload.label,
            modelName: this.store.sealedSheets[0].payload.modelName,
            totalRequiredGb: this.store.sealedSheets[0].payload.totalRequiredGb,
            sha256: this.store.sealedSheets[0].seal.sha256,
          }
        : null,
      pageFacts: this.readPageFacts(),
    };
  }

  calculateModelVram(args) {
    return this.store.computeVram(args);
  }

  compareQuantizations(args) {
    return this.store.compareModelQuants(args);
  }

  selectModelView(args) {
    this.clearFormError("seal-error");
    const res = this.store.selectView(args);
    if (res.ok) {
      this.render();
    }
    return res;
  }

  checkSealSpecSheet(args) {
    return this.store.checkSealSpecSheet(args);
  }

  async sealSpecSheet(args) {
    this.clearFormError("seal-error");
    const res = await this.store.sealSpecSheet(args);
    if (res.ok) {
      this.render();
    }
    return res;
  }

  clearFormError(id) {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = "";
      el.hidden = true;
    }
  }

  showFormError(id, msg) {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = msg;
      el.hidden = false;
    }
  }

  bindControls() {
    const modelSelect = document.getElementById("atlas-model");
    if (modelSelect && modelSelect.options && modelSelect.options.length === 0) {
      for (const m of MODEL_CATALOG) {
        modelSelect.append(new Option(`${m.name} (${m.architecture}, ${m.totalParamsB}B)`, m.id));
      }
    }
    const quantSelect = document.getElementById("atlas-quant");
    if (quantSelect && quantSelect.options && quantSelect.options.length === 0) {
      for (const q of Object.values(QUANT_PROFILES)) {
        quantSelect.append(new Option(`${q.id} — ${q.bpw} bpw`, q.id));
      }
    }
    const kvSelect = document.getElementById("atlas-kv-quant");
    if (kvSelect && kvSelect.options && kvSelect.options.length === 0) {
      for (const k of Object.values(KV_QUANT_PROFILES)) {
        kvSelect.append(new Option(k.label, k.id));
      }
    }
    const ctxSelect = document.getElementById("atlas-context");
    if (ctxSelect && ctxSelect.options && ctxSelect.options.length === 0) {
      for (const ctx of VALID_CONTEXT_LENGTHS) {
        ctxSelect.append(new Option(`${ctx.toLocaleString("en-US")} tokens`, String(ctx)));
      }
    }

    const onConfigChange = () => {
      this.selectModelView({
        modelId: modelSelect?.value || this.store.selectedModelId,
        quant: quantSelect?.value || this.store.quant,
        kvQuant: kvSelect?.value || this.store.kvQuant,
        contextLength: Number(ctxSelect?.value || this.store.contextLength),
        concurrency: Number(document.getElementById("atlas-concurrency")?.value || 1),
        targetVramGb: Number(document.getElementById("atlas-vram-budget")?.value || 24),
      });
    };

    for (const id of ["atlas-model", "atlas-quant", "atlas-kv-quant", "atlas-context", "atlas-concurrency", "atlas-vram-budget"]) {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("change", onConfigChange);
      }
    }

    const filterSelect = document.getElementById("atlas-arch-filter");
    if (filterSelect) {
      filterSelect.addEventListener("change", () => {
        this.filterArch = filterSelect.value || "all";
        this.renderCatalogTable();
      });
    }

    const sealForm = document.getElementById("seal-spec-form");
    if (sealForm) {
      sealForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const labelInput = document.getElementById("seal-label");
        const snap = this.store.getSelectionSnapshot();
        const result = await this.sealSpecSheet({
          label: labelInput ? labelInput.value : "",
          expectedVersion: snap.version,
          expectedTotalGb: snap.vram.totalRequiredGb,
        });
        if (!result.ok) {
          this.showFormError("seal-error", result.reason);
          if (labelInput && result.field === "label") {
            labelInput.focus();
          }
        } else if (labelInput) {
          labelInput.value = "";
        }
      });
    }

    const verifyOkBtn = document.getElementById("verify-seal-intact");
    if (verifyOkBtn) {
      verifyOkBtn.addEventListener("click", async () => {
        const out = await this.store.verifyLatestSeal(false);
        this.renderVerifyStatus(out);
      });
    }
    const verifyTamperBtn = document.getElementById("verify-seal-tamper");
    if (verifyTamperBtn) {
      verifyTamperBtn.addEventListener("click", async () => {
        const out = await this.store.verifyLatestSeal(true);
        this.renderVerifyStatus(out);
      });
    }

    if (typeof document.querySelectorAll === "function") {
      try {
        for (const btn of document.querySelectorAll("button[data-jump-model]")) {
          btn.addEventListener("click", () => {
            const id = btn.getAttribute("data-jump-model");
            if (id) this.selectModelView({ modelId: id });
          });
        }
      } catch {
        // Node DOM stand-in does not support attribute selectors.
      }
    }
  }

  renderVerifyStatus(out) {
    const el = document.getElementById("seal-verify-output");
    if (!el) return;
    el.hidden = false;
    if (out.ok) {
      el.className = "verify-banner verify-pass";
      el.textContent = `Verified ${out.receiptId}: SHA-256 and ECDSA P-256 signature match canonical payload.`;
    } else if (out.tamperSimulated) {
      el.className = "verify-banner verify-fail";
      el.textContent = `Tamper detected on ${out.receiptId}: +0.01 GB mutation broke SHA-256 & ECDSA signature verification (fail-closed).`;
    } else {
      el.className = "verify-banner verify-fail";
      el.textContent = out.reason || "Verification failed.";
    }
  }

  setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(text);
  }

  render() {
    const snap = this.store.getSelectionSnapshot();
    const { vram } = snap;

    const modelSelect = document.getElementById("atlas-model");
    if (modelSelect) modelSelect.value = snap.selectedModelId;
    const quantSelect = document.getElementById("atlas-quant");
    if (quantSelect) quantSelect.value = snap.quant;
    const kvSelect = document.getElementById("atlas-kv-quant");
    if (kvSelect) kvSelect.value = snap.kvQuant;
    const ctxSelect = document.getElementById("atlas-context");
    if (ctxSelect) ctxSelect.value = String(snap.contextLength);
    const concInput = document.getElementById("atlas-concurrency");
    if (concInput) concInput.value = String(snap.concurrency);
    const vramInput = document.getElementById("atlas-vram-budget");
    if (vramInput) vramInput.value = String(snap.targetVramGb);

    this.setText("metric-total-vram", `${vram.totalRequiredGb} GB`);
    this.setText("metric-weights-gb", `${vram.weightsGb} GB`);
    this.setText("metric-kv-gb", `${vram.kvCacheGb} GB`);
    this.setText("metric-overhead-gb", `${vram.runtimeOverheadGb} GB`);
    this.setText("metric-recommended-tier", vram.recommendedTier);
    this.setText("metric-best-quant", snap.highestQualityFit ? `${snap.highestQualityFit} fits ${snap.targetVramGb} GB` : `No quant fits ${snap.targetVramGb} GB`);
    this.setText("atlas-version-tag", `Datasheet v${snap.version}`);
    this.setText("spotlight-model-name", vram.modelName);
    this.setText(
      "spotlight-model-meta",
      `${vram.architecture} · ${vram.totalParamsB}B total (${vram.activeParamsB}B active) · ${vram.kvBytesPerToken.toLocaleString("en-US")} B/tok KV · ${vram.license}`,
    );

    this.renderMemoryChart(snap);
    this.renderQuantTable(snap);
    this.renderCatalogTable();
    this.renderSealPanel();
  }

  renderMemoryChart(snap) {
    const host = document.getElementById("quant-bar-chart");
    if (!host || typeof document.createElementNS !== "function") return;
    host.textContent = "";
    const rows = snap.comparisons;
    const maxGb = Math.max(snap.targetVramGb * 1.15, ...rows.map((r) => r.totalRequiredGb), 10);
    const width = 620;
    const rowH = 34;
    const padLeft = 74;
    const padRight = 96;
    const chartW = width - padLeft - padRight;
    const height = rows.length * rowH + 44;

    const svg = createSvgEl("svg", {
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": `Quantization VRAM comparison for ${snap.vram.modelName}`,
      class: "atlas-svg",
    });

    // Target VRAM vertical budget line
    const budgetX = padLeft + Math.min(1, snap.targetVramGb / maxGb) * chartW;
    svg.append(createSvgEl("line", {
      x1: budgetX,
      y1: 12,
      x2: budgetX,
      y2: height - 24,
      stroke: "#1d4ed8",
      "stroke-width": 1.5,
      "stroke-dasharray": "4 3",
    }));
    const budgetLbl = createSvgEl("text", {
      x: Math.min(width - 4, budgetX + 4),
      y: 11,
      fill: "#1d4ed8",
      "font-size": 11,
      "font-weight": 600,
    });
    budgetLbl.textContent = `Target ${snap.targetVramGb} GB`;
    svg.append(budgetLbl);

    rows.forEach((row, idx) => {
      const y = 22 + idx * rowH;
      const isSelected = row.quant === snap.quant;
      const wWeights = (row.weightsGb / maxGb) * chartW;
      const wKv = (row.kvCacheGb / maxGb) * chartW;
      const wOver = (row.runtimeOverheadGb / maxGb) * chartW;

      const label = createSvgEl("text", {
        x: 6,
        y: y + 16,
        fill: isSelected ? "#1d4ed8" : "#121826",
        "font-size": 12,
        "font-weight": isSelected ? 700 : 500,
      });
      label.textContent = row.quant;
      svg.append(label);

      svg.append(createSvgEl("rect", {
        x: padLeft,
        y: y + 4,
        width: Math.max(2, wWeights),
        height: 16,
        rx: 2,
        fill: row.fitsTargetVram ? "#1e40af" : "#64748b",
      }));
      svg.append(createSvgEl("rect", {
        x: padLeft + wWeights,
        y: y + 4,
        width: Math.max(1, wKv),
        height: 16,
        fill: "#0ea5e9",
      }));
      svg.append(createSvgEl("rect", {
        x: padLeft + wWeights + wKv,
        y: y + 4,
        width: Math.max(1, wOver),
        height: 16,
        fill: "#cbd5e1",
      }));

      const val = createSvgEl("text", {
        x: padLeft + wWeights + wKv + wOver + 8,
        y: y + 16,
        fill: row.fitsTargetVram ? "#166534" : "#991b1b",
        "font-size": 11.5,
        "font-weight": 600,
      });
      val.textContent = `${row.totalRequiredGb} GB`;
      svg.append(val);
    });

    host.append(svg);
  }

  renderQuantTable(snap) {
    const tbody = document.getElementById("quant-table-body");
    if (!tbody) return;
    tbody.textContent = "";
    for (const row of snap.comparisons) {
      const tr = document.createElement("tr");
      if (row.quant === snap.quant) tr.className = "active-row";
      const cells = [
        row.quant,
        `${row.bpw} bpw`,
        `${row.qualityRetentionPct}%`,
        `${row.weightsGb} GB`,
        `${row.kvCacheGb} GB`,
        `${row.totalRequiredGb} GB`,
        row.fitsTargetVram ? `Fits (+${row.headroomGb} GB)` : `Over (${row.headroomGb} GB)`,
      ];
      for (const text of cells) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.append(td);
      }
      tbody.append(tr);
    }
  }

  renderCatalogTable() {
    const tbody = document.getElementById("catalog-table-body");
    if (!tbody) return;
    tbody.textContent = "";
    const models = this.store.getCatalogSummary({ architecture: this.filterArch });
    for (const m of models) {
      const tr = document.createElement("tr");
      if (m.id === this.store.selectedModelId) tr.className = "active-row";
      const q4 = this.store.computeVram({ modelId: m.id, quant: "Q4_K_M", contextLength: 8192 });

      const nameTd = document.createElement("td");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "model-pick-btn";
      btn.textContent = m.name;
      btn.addEventListener("click", () => {
        this.selectModelView({ modelId: m.id });
      });
      nameTd.append(btn);
      tr.append(nameTd);

      const vals = [
        m.architecture,
        m.architecture === "MoE" ? `${m.totalParamsB}B (${m.activeParamsB}B active)` : `${m.totalParamsB}B`,
        `${q4.totalRequiredGb} GB`,
        m.license,
        m.toolCalling ? "Yes" : "No",
      ];
      for (const v of vals) {
        const td = document.createElement("td");
        td.textContent = v;
        tr.append(td);
      }
      tbody.append(tr);
    }
  }

  renderSealPanel() {
    const panel = document.getElementById("latest-seal-card");
    if (!panel) return;
    const latest = this.store.sealedSheets[0];
    if (!latest) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    this.setText("seal-receipt-id", latest.payload.receiptId);
    this.setText("seal-receipt-summary", `${latest.payload.label} — ${latest.payload.modelName} (${latest.payload.quant}, ${latest.payload.contextLength.toLocaleString("en-US")} ctx, ${latest.payload.totalRequiredGb} GB)`);
    this.setText("seal-receipt-hash", latest.seal.sha256);
  }
}

export const AtlasApp = {
  page: new AtlasPage(),
};

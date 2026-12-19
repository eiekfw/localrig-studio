/**
 * Main page controller for LocalRig Studio.
 * Exports StudioApp.page so the interactive workbench, site-actions.js, and site.js share one state.
 */
import { HARDWARE_CATALOG, STUDIO_MODELS } from "./hardware-catalog.js";
import { RigStudioStore, QUANT_PROFILES, KV_QUANT_PROFILES, VALID_CONTEXT_LENGTHS } from "./rig-logic.js";
import { renderRigBlueprintSvg, renderTcoCurveSvg } from "./svg-views.js";

class StudioPage {
  constructor() {
    this.store = new RigStudioStore();
    this.bindControls();
    this.render();
  }

  readPageFacts() {
    const peerLink = document.getElementById("peer-atlas-link");
    const scopeNote = document.getElementById("studio-scope-note");
    return {
      siteTitle: "LocalRig Studio",
      peerAtlasName: peerLink ? peerLink.textContent.trim() : "ModelSpec Atlas",
      peerAtlasUrl: peerLink ? peerLink.href || peerLink.getAttribute("href") || "" : "",
      scopeNote: scopeNote ? scopeNote.textContent.trim() : "",
    };
  }

  /**
   * Public studio state returned to website_get_studio_state.
   * Deliberately omits raw private vault fields (projectCodename, exact budgetCapUsd) so
   * browser-local privacy boundaries stay clean; TCO compliance uses evaluate_tco_with_vault.
   */
  getState() {
    const evalRes = this.store.evaluateConfiguration({});
    const { fit, hardware, model } = evalRes;
    const tcoRes = this.store.evaluateTcoWithVault({});
    return {
      version: this.store.version,
      hardwareCatalog: this.store.getPublicHardwareCatalog().map((h) => ({
        id: h.id,
        name: h.name,
        vramGb: h.vramGb,
        bandwidthGbS: h.bandwidthGbS,
        tdpW: h.tdpW,
        streetPriceUsd: h.streetPriceUsd,
        hostSystemUsd: h.hostSystemUsd,
        isUnified: h.isUnified,
        maxCount: h.maxCount,
      })),
      models: this.store.getPublicModels().map((m) => ({
        id: m.id,
        name: m.name,
        architecture: m.architecture,
        totalParamsB: m.totalParamsB,
        activeParamsB: m.activeParamsB,
        cloudRefPer1MUsd: m.cloudRefPer1MUsd,
      })),
      activeRig: {
        hardwareId: hardware.id,
        hardwareName: hardware.name,
        gpuCount: fit.gpuCount,
        includeHostSystem: this.store.config.includeHostSystem,
        selectedPsuW: fit.selectedPsuW,
        recommendedPsuW: fit.recommendedPsuW,
        psuStatus: fit.psuStatus,
        modelId: model.id,
        modelName: model.name,
        quant: fit.vram.quant,
        kvQuant: fit.vram.kvQuant,
        contextLength: fit.vram.contextLength,
        concurrency: fit.vram.concurrency,
        monthlyTokensMillions: this.store.config.monthlyTokensMillions,
        totalRequiredGb: fit.vram.totalRequiredGb,
        usableVramGb: fit.usableVramGb,
        utilizationPct: fit.utilizationPct,
        fitStatus: fit.fitStatus,
        fitLabel: fit.fitLabel,
        estDecodeTokPerSec: fit.estDecodeTokPerSec,
        sustainedLoadW: fit.sustainedLoadW,
        transientPeakW: fit.transientPeakW,
        totalCapexUsd: fit.totalCapexUsd,
      },
      tcoSummary: {
        breakEvenMonth: tcoRes.tco.breakEvenMonth,
        monthlyElectricityUsd: tcoRes.tco.monthlyElectricityUsd,
        monthlyCloudUsd: tcoRes.tco.monthlyCloudUsd,
        savings36MoUsd: tcoRes.tco.savingsAtHorizonUsd,
        withinPrivateBudget: tcoRes.withinPrivateBudget,
        withinPrivatePowerCeiling: tcoRes.withinPrivatePowerCeiling,
      },
      sealedCount: this.store.sealedDossiers.length,
      latestDossier: this.store.sealedDossiers[0]
        ? {
            dossierId: this.store.sealedDossiers[0].payload.dossierId,
            dossierTitle: this.store.sealedDossiers[0].payload.dossierTitle,
            totalCapexUsd: this.store.sealedDossiers[0].payload.totalCapexUsd,
            sha256: this.store.sealedDossiers[0].seal.sha256,
          }
        : null,
      pageFacts: this.readPageFacts(),
    };
  }

  evaluateRig(args) {
    const res = this.store.evaluateConfiguration(args);
    if (!res.ok) return res;
    return {
      ok: true,
      fit: res.fit,
    };
  }

  configureRig(args) {
    this.clearError("seal-error");
    const res = this.store.configureRig(args);
    if (res.ok) {
      this.render();
    }
    return res;
  }

  evaluateTcoWithVault(args, slyData) {
    return this.store.evaluateTcoWithVault(args, slyData);
  }

  checkSealDossier(args) {
    return this.store.checkSealDossier(args);
  }

  async sealBuildDossier(args) {
    this.clearError("seal-error");
    const res = await this.store.sealBuildDossier(args);
    if (res.ok) {
      this.render();
    }
    return res;
  }

  clearError(id) {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = "";
      el.hidden = true;
    }
  }

  showError(id, msg) {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = msg;
      el.hidden = false;
    }
  }

  setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(text);
  }

  bindControls() {
    const hwSel = document.getElementById("rig-hardware");
    if (hwSel && hwSel.options && hwSel.options.length === 0) {
      for (const h of HARDWARE_CATALOG) {
        hwSel.append(new Option(`${h.name} — ${h.vramGb} GB ($${h.streetPriceUsd.toLocaleString("en-US")})`, h.id));
      }
    }
    const modelSel = document.getElementById("rig-model");
    if (modelSel && modelSel.options && modelSel.options.length === 0) {
      for (const m of STUDIO_MODELS) {
        modelSel.append(new Option(`${m.name} (${m.architecture}, ${m.totalParamsB}B)`, m.id));
      }
    }
    const quantSel = document.getElementById("rig-quant");
    if (quantSel && quantSel.options && quantSel.options.length === 0) {
      for (const q of Object.values(QUANT_PROFILES)) {
        quantSel.append(new Option(`${q.id} (${q.bpw} bpw)`, q.id));
      }
    }
    const kvSel = document.getElementById("rig-kv-quant");
    if (kvSel && kvSel.options && kvSel.options.length === 0) {
      for (const k of Object.values(KV_QUANT_PROFILES)) {
        kvSel.append(new Option(k.label, k.id));
      }
    }
    const ctxSel = document.getElementById("rig-context");
    if (ctxSel && ctxSel.options && ctxSel.options.length === 0) {
      for (const c of VALID_CONTEXT_LENGTHS) {
        ctxSel.append(new Option(`${c.toLocaleString("en-US")} tokens`, String(c)));
      }
    }

    const onRigChange = () => {
      const hardwareId = hwSel?.value || this.store.config.hardwareId;
      const hw = HARDWARE_CATALOG.find((h) => h.id === hardwareId);
      const countInput = document.getElementById("rig-gpu-count");
      let gpuCount = Number(countInput?.value || 1);
      if (hw && gpuCount > hw.maxCount) gpuCount = hw.maxCount;
      this.configureRig({
        hardwareId,
        gpuCount,
        modelId: modelSel?.value || this.store.config.modelId,
        quant: quantSel?.value || this.store.config.quant,
        kvQuant: kvSel?.value || this.store.config.kvQuant,
        contextLength: Number(ctxSel?.value || this.store.config.contextLength),
        psuWatts: Number(document.getElementById("rig-psu")?.value || 1000),
        monthlyTokensMillions: Number(document.getElementById("rig-monthly-tokens")?.value || 80),
        includeHostSystem: Boolean(document.getElementById("rig-include-host")?.checked ?? true),
      });
    };

    for (const id of ["rig-hardware", "rig-gpu-count", "rig-model", "rig-quant", "rig-kv-quant", "rig-context", "rig-psu", "rig-monthly-tokens", "rig-include-host"]) {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", onRigChange);
    }

    // Private browser-local vault form
    const vaultForm = document.getElementById("private-vault-form");
    if (vaultForm) {
      vaultForm.addEventListener("submit", (event) => {
        event.preventDefault();
        this.clearError("vault-error");
        const res = this.store.updatePrivateVault({
          budgetCapUsd: Number(document.getElementById("vault-budget")?.value),
          electricityRatePerKwh: Number(document.getElementById("vault-rate")?.value),
          maxSustainedWatts: Number(document.getElementById("vault-watts")?.value),
          projectCodename: document.getElementById("vault-codename")?.value,
        });
        if (!res.ok) {
          this.showError("vault-error", res.reason);
          return;
        }
        this.setText("vault-saved-note", `Private vault updated locally (v${res.version}). Never transmitted to peer origins.`);
        this.render();
      });
    }

    // Seal irreversible dossier form
    const sealForm = document.getElementById("seal-dossier-form");
    if (sealForm) {
      sealForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const titleInput = document.getElementById("dossier-title");
        const evalRes = this.store.evaluateConfiguration({});
        const res = await this.sealBuildDossier({
          dossierTitle: titleInput ? titleInput.value : "",
          expectedVersion: this.store.version,
          expectedTotalUsd: evalRes.fit.totalCapexUsd,
        });
        if (!res.ok) {
          this.showError("seal-error", res.reason);
          if (titleInput && res.field === "dossierTitle") titleInput.focus();
        } else if (titleInput) {
          titleInput.value = "";
        }
      });
    }

    const verifyOk = document.getElementById("verify-dossier-intact");
    if (verifyOk) {
      verifyOk.addEventListener("click", async () => {
        const out = await this.store.verifyLatestDossier(false);
        this.renderVerifyResult(out);
      });
    }

    const verifyTamper = document.getElementById("verify-dossier-tamper");
    if (verifyTamper) {
      verifyTamper.addEventListener("click", async () => {
        const out = await this.store.verifyLatestDossier(true);
        this.renderVerifyResult(out);
      });
    }

    const exportBtn = document.getElementById("export-dossier-json");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        const latest = this.store.sealedDossiers[0];
        if (!latest || typeof Blob === "undefined") return;
        const blob = new Blob([JSON.stringify(latest, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${latest.payload.dossierId.toLowerCase()}-build-dossier.json`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    // Zero-key live cross-origin peer manifest probe
    const probeBtn = document.getElementById("probe-peer-btn");
    if (probeBtn) {
      probeBtn.addEventListener("click", () => this.probePeerManifest());
    }

    // 1-click hardware benchmark presets (safe in DOM stand-ins via optional chaining)
    const PRESETS = {
      "solo-5090": { hardwareId: "rtx-5090", gpuCount: 1, modelId: "qwen3-32b", quant: "Q4_K_M", kvQuant: "FP16", contextLength: 32768, psuWatts: 1000, monthlyTokensMillions: 80 },
      "dual-3090": { hardwareId: "rtx-3090", gpuCount: 2, modelId: "llama-3.3-70b", quant: "Q4_K_M", kvQuant: "Q8_0", contextLength: 16384, psuWatts: 1200, monthlyTokensMillions: 120 },
      "studio-256": { hardwareId: "mac-studio-m3-ultra-256", gpuCount: 1, modelId: "qwen3-235b-a22b", quant: "Q4_K_M", kvQuant: "Q8_0", contextLength: 32768, monthlyTokensMillions: 100 },
      "oom-stress": { hardwareId: "rtx-4090", gpuCount: 1, modelId: "llama-3.3-70b", quant: "Q4_K_M", kvQuant: "FP16", contextLength: 16384, psuWatts: 850, monthlyTokensMillions: 60 },
    };
    if (typeof document.querySelectorAll === "function") {
      try {
        for (const btn of document.querySelectorAll("button[data-preset]")) {
          btn.addEventListener("click", () => {
            const preset = PRESETS[btn.getAttribute("data-preset")];
            if (preset) this.configureRig(preset);
          });
        }
      } catch {
        // Node DOM stand-in intentionally does not support arbitrary attribute selectors.
      }
    }
  }

  async probePeerManifest() {
    const out = document.getElementById("peer-probe-output");
    const peerLink = document.getElementById("peer-atlas-link");
    if (!out || !peerLink) return;
    const baseUrl = new URL("./", peerLink.href).href;
    const manifestUrl = new URL("agent-manifest.json", baseUrl).href;
    out.hidden = false;
    out.textContent = `Fetching ${manifestUrl} across CORS (credentials: omit)…`;
    try {
      const resp = await fetch(manifestUrl, { credentials: "omit" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const manifest = await resp.json();
      const net = manifest.networks?.[0];
      const tools = manifest.actions?.agentTools || [];
      out.textContent = `Live peer verified: ${manifest.brand} | network "${net?.name}" (front agent: ${net?.front_man}) | ${tools.length} actions declared | bridge: ${manifest.actions?.bridge}. Zero private vault bytes sent.`;
    } catch (err) {
      out.textContent = `Could not reach ${manifestUrl}: ${err.message}. Serve ModelSpec Atlas or deploy both origins to test cross-origin CORS.`;
    }
  }

  renderVerifyResult(out) {
    const el = document.getElementById("dossier-verify-output");
    if (!el) return;
    el.hidden = false;
    if (out.ok) {
      el.className = "verify-banner verify-pass";
      el.textContent = `Verified ${out.dossierId}: SHA-256 digest and ECDSA P-256 signature match canonical BOM.`;
    } else if (out.tamperSimulated) {
      el.className = "verify-banner verify-fail";
      el.textContent = `1-byte tamper detected on ${out.dossierId}: -$1 capex edit invalidated SHA-256 & ECDSA signature.`;
    } else {
      el.className = "verify-banner verify-fail";
      el.textContent = out.reason || "Verification failed.";
    }
  }

  render() {
    const evaluated = this.store.evaluateConfiguration({});
    const { fit, hardware, model } = evaluated;
    const tcoRes = this.store.evaluateTcoWithVault({});

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = String(val);
    };
    setVal("rig-hardware", hardware.id);
    setVal("rig-gpu-count", fit.gpuCount);
    setVal("rig-model", model.id);
    setVal("rig-quant", fit.vram.quant);
    setVal("rig-kv-quant", fit.vram.kvQuant);
    setVal("rig-context", fit.vram.contextLength);
    setVal("rig-psu", fit.selectedPsuW);
    setVal("rig-monthly-tokens", this.store.config.monthlyTokensMillions);

    const hostChk = document.getElementById("rig-include-host");
    if (hostChk) {
      hostChk.checked = this.store.config.includeHostSystem;
      hostChk.disabled = hardware.isUnified;
    }
    const gpuCountInput = document.getElementById("rig-gpu-count");
    if (gpuCountInput) {
      gpuCountInput.max = String(hardware.maxCount);
      gpuCountInput.disabled = hardware.isUnified;
    }
    const psuInput = document.getElementById("rig-psu");
    if (psuInput) {
      psuInput.disabled = hardware.isUnified;
    }

    // Sync private vault inputs
    setVal("vault-budget", this.store.privateVault.budgetCapUsd);
    setVal("vault-rate", this.store.privateVault.electricityRatePerKwh);
    setVal("vault-watts", this.store.privateVault.maxSustainedWatts);
    setVal("vault-codename", this.store.privateVault.projectCodename);

    // Top telemetry KPIs
    this.setText("studio-version-tag", `Build v${this.store.version}`);
    this.setText("kpi-capex", `$${fit.totalCapexUsd.toLocaleString("en-US")}`);
    this.setText("kpi-tok-s", fit.estDecodeTokPerSec > 0 ? `${fit.estDecodeTokPerSec} tok/s` : "OOM");
    this.setText("kpi-breakeven", tcoRes.tco.breakEvenMonth ? `Month ${tcoRes.tco.breakEvenMonth}` : "> 36 mo");
    this.setText("kpi-savings", `$${tcoRes.tco.savingsAtHorizonUsd.toLocaleString("en-US")}`);
    this.setText("vault-budget-status", tcoRes.budgetHeadroomStatus);
    this.setText("vault-power-status", tcoRes.powerHeadroomStatus);
    this.setText("tco-monthly-line", `Local power: $${tcoRes.tco.monthlyElectricityUsd}/mo (${tcoRes.tco.monthlyKwh} kWh @ $${this.store.privateVault.electricityRatePerKwh}/kWh) vs Cloud API: $${tcoRes.tco.monthlyCloudUsd}/mo (${this.store.config.monthlyTokensMillions}M tok @ $${tcoRes.cloudBlendedPricePer1MUsd}/1M).`);

    // Render SVG Blueprint & 36-Month TCO Curve
    renderRigBlueprintSvg(document.getElementById("rig-blueprint-host"), fit);
    renderTcoCurveSvg(document.getElementById("tco-curve-host"), tcoRes.tco);

    // Sync live <rig-fit-badge> Web Component preview
    const badge = document.getElementById("live-rig-badge");
    if (badge && typeof badge.setAttribute === "function") {
      badge.setAttribute("model-name", model.name);
      badge.setAttribute("params-b", String(model.totalParamsB));
      badge.setAttribute("active-params-b", String(model.activeParamsB));
      badge.setAttribute("layers", String(model.layers));
      badge.setAttribute("kv-heads", String(model.kvHeads));
      badge.setAttribute("head-dim", String(model.headDim));
      badge.setAttribute("quant", fit.vram.quant);
      badge.setAttribute("kv-quant", fit.vram.kvQuant);
      badge.setAttribute("context", String(fit.vram.contextLength));
      badge.setAttribute("vram-gb", String(hardware.vramGb));
      badge.setAttribute("bandwidth-gbs", String(hardware.bandwidthGbS));
      badge.setAttribute("gpu-name", hardware.name);
      badge.setAttribute("gpu-count", String(fit.gpuCount));
      badge.setAttribute("is-unified", String(Boolean(hardware.isUnified)));
      badge.setAttribute("usable-ratio", String(hardware.usableMemoryRatio ?? (hardware.isUnified ? 0.78 : 0.95)));
    }

    // Sealed dossier card
    const sealCard = document.getElementById("latest-dossier-card");
    if (sealCard) {
      const latest = this.store.sealedDossiers[0];
      if (!latest) {
        sealCard.hidden = true;
      } else {
        sealCard.hidden = false;
        this.setText("dossier-receipt-id", latest.payload.dossierId);
        this.setText("dossier-receipt-summary", `${latest.payload.dossierTitle} — ${latest.payload.gpuCount}× ${latest.payload.hardwareName} + ${latest.payload.modelName} (${latest.payload.quant}) · $${latest.payload.totalCapexUsd.toLocaleString("en-US")}`);
        this.setText("dossier-receipt-hash", latest.seal.sha256);
      }
    }
  }
}

export const StudioApp = {
  page: new StudioPage(),
};

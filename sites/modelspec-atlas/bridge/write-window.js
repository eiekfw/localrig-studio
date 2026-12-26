// Cross-origin write window shared by ModelSpec Atlas with LocalRig Studio.
// Runs in a visible window on https://modelspec-atlas.vercel.app so the visitor inspects
// the computed VRAM specification and types their own label/note directly on this origin.
// The calling assistant receives only the receipt ID, SHA-256 digest, and public summary.
import { AtlasStore, QUANT_PROFILES, KV_QUANT_PROFILES } from "../js/atlas-logic.js";
import { MODEL_IDS } from "../js/model-catalog.js";

const QUANT_IDS = Object.keys(QUANT_PROFILES);
const KV_QUANT_IDS = Object.keys(KV_QUANT_PROFILES);

export class PeerSpecWriteWindow {
  /**
   * Exact caller origin allowlist for cross-origin writes. NEVER "*".
   */
  static CALLERS = [
    "https://localrig-studio.vercel.app",
  ];

  static FIELDS = [
    {
      name: "label",
      label: "Spec sheet label (2–80 chars)",
      type: "text",
      autocomplete: "off",
      maxLength: 80,
      required: true,
    },
    {
      name: "reviewerNote",
      label: "Private reviewer note (optional — stays inside ModelSpec Atlas)",
      type: "text",
      autocomplete: "off",
      maxLength: 120,
      required: false,
    },
  ];

  static SITE_NAME = "ModelSpec Atlas";
  static CONFIRM_LABEL = "Seal spec sheet in ModelSpec Atlas";

  static definition() {
    return {
      name: "seal_peer_spec_sheet",
      description: "Seal a cryptographically signed SHA-256 and ECDSA P-256 model spec sheet inside ModelSpec Atlas's own window. Call calculate_model_vram or get_atlas_catalog first and use valid modelId values. A window opens on ModelSpec Atlas where the visitor reviews the VRAM breakdown and enters their own label and optional private note, so never ask for personal details in chat. Returns ok true with receiptId, sha256, and summary once sealed, or ok false if cancelled.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: PeerSpecWriteWindow.CALLERS,
      confirmsInWindow: true,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["modelId"],
        properties: {
          modelId: {
            type: "string",
            enum: [...MODEL_IDS],
            description: "Catalog model ID from get_atlas_catalog.",
          },
          quant: {
            type: "string",
            enum: QUANT_IDS,
            description: "Quantization format (defaults to Q4_K_M).",
          },
          kvQuant: {
            type: "string",
            enum: KV_QUANT_IDS,
            description: "KV cache precision (defaults to FP16).",
          },
          contextLength: {
            type: "integer",
            minimum: 1024,
            maximum: 131072,
            description: "Context window in tokens (defaults to 16384).",
          },
          concurrency: {
            type: "integer",
            minimum: 1,
            maximum: 16,
            description: "Concurrent sequences (defaults to 1).",
          },
        },
      },
      execute: PeerSpecWriteWindow.start,
    };
  }

  static start(args, context) {
    const store = new AtlasStore();
    const request = {
      modelId: args.modelId,
      quant: args.quant || "Q4_K_M",
      kvQuant: args.kvQuant || "FP16",
      contextLength: Number(args.contextLength ?? 16384),
      concurrency: Number(args.concurrency ?? 1),
    };
    const vram = store.computeVram(request);
    if (!vram.ok) {
      return { ok: false, reason: vram.reason };
    }
    const sel = store.selectView(request);
    if (!sel.ok) {
      return { ok: false, reason: sel.reason };
    }
    const state = {
      store,
      request,
      vram,
      caller: PeerSpecWriteWindow.hostOf(context?.callerOrigin),
      done: false,
    };
    return new Promise(PeerSpecWriteWindow.showForm.bind(null, state));
  }

  static showForm(state, resolve) {
    state.resolve = resolve;
    document.title = `${PeerSpecWriteWindow.SITE_NAME} — Confirm Cross-Origin Spec Seal`;
    PeerSpecWriteWindow.addStyles();
    const box = PeerSpecWriteWindow.element("main", "", "atlas-shell");
    box.append(
      PeerSpecWriteWindow.intro(state),
      PeerSpecWriteWindow.summaryCard(state),
      PeerSpecWriteWindow.form(state, box),
    );
    document.body.append(PeerSpecWriteWindow.header(), box);
    state.form.elements.label.focus();
  }

  static addStyles() {
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../styles.css", import.meta.url).href;
    document.head.append(sheet);
  }

  static header() {
    const header = PeerSpecWriteWindow.element("header", "", "atlas-masthead");
    const inner = PeerSpecWriteWindow.element("div", "", "atlas-masthead-inner");
    inner.append(PeerSpecWriteWindow.element("h1", PeerSpecWriteWindow.SITE_NAME));
    header.append(inner);
    return header;
  }

  static intro(state) {
    const intro = PeerSpecWriteWindow.element("section", "", "panel");
    intro.append(
      PeerSpecWriteWindow.element("h2", "Confirm cross-origin model spec seal"),
      PeerSpecWriteWindow.element(
        "p",
        `The assistant on ${state.caller} asked ModelSpec Atlas to seal the memory specification below. Enter your label directly here on ModelSpec Atlas. Only the receipt ID, SHA-256 digest, and public VRAM summary return to ${state.caller}; your private reviewer note never leaves this window.`,
      ),
    );
    return intro;
  }

  static summaryCard(state) {
    const card = PeerSpecWriteWindow.element("section", "", "panel");
    card.setAttribute("aria-label", "Specification to seal");
    const v = state.vram;
    const lines = [
      `Model: ${v.modelName} (${v.architecture}, ${v.license})`,
      `Precision: ${v.quant} weights · ${v.kvQuant} KV cache · ${v.contextLength.toLocaleString("en-US")} ctx · batch ${v.concurrency}`,
      `Total VRAM required: ${v.totalRequiredGb} GB (Weights ${v.weightsGb} GB + KV ${v.kvCacheGb} GB + Overhead ${v.runtimeOverheadGb} GB)`,
      `Recommended hardware tier: ${v.recommendedTier}`,
      "Cryptographic receipt: Browser-local Web Crypto SHA-256 + ECDSA P-256 (irreversible once sealed).",
    ];
    for (const line of lines) {
      card.append(PeerSpecWriteWindow.element("p", line));
    }
    return card;
  }

  static form(state, box) {
    const form = PeerSpecWriteWindow.element("form", "", "panel");
    form.noValidate = true;
    state.form = form;
    state.messages = {};
    state.messages.request = PeerSpecWriteWindow.message("request");
    state.messages.request.setAttribute("role", "alert");

    const fieldset = document.createElement("fieldset");
    fieldset.append(PeerSpecWriteWindow.element("legend", "Seal metadata"));
    for (const field of PeerSpecWriteWindow.FIELDS) {
      fieldset.append(PeerSpecWriteWindow.field(state, field));
    }
    const confirmBtn = PeerSpecWriteWindow.element("button", PeerSpecWriteWindow.CONFIRM_LABEL, "btn-primary");
    confirmBtn.type = "submit";
    const cancelBtn = PeerSpecWriteWindow.element("button", "Cancel", "btn-secondary");
    cancelBtn.type = "button";
    const actions = PeerSpecWriteWindow.element("div", "", "verify-actions");
    actions.append(confirmBtn, cancelBtn);

    form.append(state.messages.request, fieldset, actions);
    form.addEventListener("submit", PeerSpecWriteWindow.submit.bind(null, state, box));
    cancelBtn.addEventListener("click", PeerSpecWriteWindow.cancel.bind(null, state, box));
    return form;
  }

  static field(state, field) {
    const id = `write-${field.name}`;
    const wrap = PeerSpecWriteWindow.element("div", "", "field");
    const label = PeerSpecWriteWindow.element("label", field.label);
    label.htmlFor = id;
    const input = document.createElement("input");
    input.id = id;
    input.name = field.name;
    input.type = field.type;
    input.autocomplete = field.autocomplete;
    input.maxLength = field.maxLength;
    input.required = field.required;
    if (field.name === "label") {
      input.placeholder = `${state.vram.modelName} ${state.vram.quant} Baseline`;
    }
    state.messages[field.name] = PeerSpecWriteWindow.message(field.name);
    input.setAttribute("aria-describedby", state.messages[field.name].id);
    wrap.append(label, input, state.messages[field.name]);
    return wrap;
  }

  static async submit(state, box, event) {
    event.preventDefault();
    if (state.done) return;
    const label = String(state.form.elements.label.value || "").trim();
    const errors = {};
    if (label.length < 2 || label.length > 80) {
      errors.label = "Provide a spec sheet label between 2 and 80 characters.";
    }
    PeerSpecWriteWindow.showErrors(state, errors);
    if (Object.keys(errors).length > 0) return;

    const sealed = await state.store.sealSpecSheet({
      label,
      expectedVersion: state.store.version,
      expectedTotalGb: state.vram.totalRequiredGb,
    });
    if (!sealed.ok) {
      PeerSpecWriteWindow.showErrors(state, { request: sealed.reason });
      return;
    }

    state.done = true;
    box.replaceChildren(PeerSpecWriteWindow.confirmation(state, sealed));
    state.resolve(PeerSpecWriteWindow.result(sealed));
  }

  static showErrors(state, errors) {
    let first = null;
    for (const name of Object.keys(state.messages)) {
      const text = errors[name] || "";
      state.messages[name].textContent = text;
      state.messages[name].hidden = !text;
      const input = state.form.elements[name];
      if (input) {
        input.setAttribute("aria-invalid", text ? "true" : "false");
        if (text && !first) first = input;
      }
    }
    first?.focus();
  }

  static confirmation(state, sealed) {
    const box = PeerSpecWriteWindow.element("section", "", "panel seal-card");
    box.append(
      PeerSpecWriteWindow.element("h2", "Spec sheet sealed"),
      PeerSpecWriteWindow.element("p", `Receipt ${sealed.receiptId}: ${sealed.label} — ${sealed.modelName} (${sealed.quant}, ${sealed.totalRequiredGb} GB total VRAM).`),
      PeerSpecWriteWindow.element("code", sealed.sha256, "hash-code"),
      PeerSpecWriteWindow.element("p", `This window will close and return only the receipt reference and public VRAM summary to ${state.caller}.`),
    );
    return box;
  }

  static cancel(state, box) {
    if (state.done) return;
    state.done = true;
    const notice = PeerSpecWriteWindow.element("section", "", "panel");
    notice.append(
      PeerSpecWriteWindow.element("h2", "Cancelled"),
      PeerSpecWriteWindow.element("p", `Nothing was sealed. You can return to ${state.caller}.`),
    );
    box.replaceChildren(notice);
    state.resolve({
      ok: false,
      reason: "The visitor cancelled in ModelSpec Atlas's window. Nothing was sealed.",
    });
  }

  static result(sealed) {
    return {
      ok: true,
      reference: sealed.receiptId,
      sha256: sealed.sha256,
      algorithm: sealed.algorithm,
      summary: `${sealed.modelName} (${sealed.quant}, ${sealed.contextLength} ctx) requires ${sealed.totalRequiredGb} GB VRAM.`,
      note: "Sealed in ModelSpec Atlas's own window. Private notes stayed on ModelSpec Atlas.",
    };
  }

  static hostOf(origin) {
    try {
      return new URL(origin).host;
    } catch {
      return "another site";
    }
  }

  static element(tag, text, className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  static message(name) {
    const line = PeerSpecWriteWindow.element("p", "", "form-error");
    line.id = `write-${name}-error`;
    line.hidden = true;
    return line;
  }
}

# LocalRig Studio + ModelSpec Atlas

> **Privacy-First Federated Local AI Hardware, Open-Weight VRAM Physics & 36-Month Cloud TCO Workbench for the Open Agentic Web (MVP Profile 0.3).**

Built for **The Open Agentic Web Challenge**, this repository ships **two independently hosted, cross-origin Open Agentic Websites** plus a reusable zero-dependency open-source physics & Web Component toolkit (`@localrig/vram-physics`):

1. **LocalRig Studio** (`sites/localrig-studio/`) — Primary 3-agent workstation workbench (`rig_architect`, `hardware_engineer`, `tco_analyst`):
   - Live interactive **SVG Architectural Rig Chassis & VRAM Allocation Blueprint** + **36-Month Local-vs-Cloud TCO Break-Even Curve** (100% functional with **zero API key**).
   - **Browser-local private vault (`sly_data`)**: Keeps your hard budget cap, local electricity tariff (`$/kWh`), max wattage ceiling, and private project codename strictly inside browser memory. Explicit named `allow.to_upstream` rules prevent private context from leaking to peers or prompts.
   - **Consent-gated cross-origin federation**: Calls **ModelSpec Atlas** on a second HTTPS origin only after an explicit visitor **Consent Card** (`<140` chars, zero private vault bytes).
   - **Irreversible action safeguards**: `seal_build_dossier` enforces optimistic `expectedVersion` + `expectedTotalUsd` drift checks, shows a human-readable confirmation dialog, and signs a verifiable **Web Crypto SHA-256 + ECDSA P-256** receipt with 1-byte tamper detection.
   - **Callable by peers**: Shares 2 public read-only hardware actions (`get_studio_state`, `evaluate_rig`, `callerOrigins: ["*"]`) via `bridge/action-bridge.html` — never exposing visitor private vault fields.

2. **ModelSpec Atlas** (`sites/modelspec-atlas/`) — Independent 2-agent Open-Weight Model & Quantization Spec Oracle (`modelspec_oracle`, `quant_analyst`):
   - Verified 12-model open-weight architectural catalog (Qwen3 Dense & MoE, Gemma 3, Mistral Small 3.1, Llama 3.3 & Llama 4 Scout, DeepSeek-R1-Distill & DeepSeek-V3 671B MLA).
   - Interactive quantization comparator (`FP16`, `FP8`, `Q8_0`, `Q6_K`, `Q5_K_M`, `Q4_K_M`, `IQ4_XS`) with live SVG stacked memory bars and KV-cache precision modeling (`FP16`, `Q8_0`, `Q4_0`).
   - **Open public peer bridge (`callerOrigins: ["*"]`)**: Any Open Agentic Website on the web can call `get_atlas_catalog`, `calculate_model_vram`, and `compare_quantizations` in the visitor's browser.
   - **Cryptographic spec sealing**: Irreversible `seal_model_spec_sheet` with custom confirmation dialog, version lock, and Web Crypto SHA-256 + ECDSA P-256 verification.

3. **`@localrig/vram-physics`** (`packages/vram-physics/`) — MIT-licensed reusable community toolkit:
   - Zero-dependency ESM library (`calculateModelVram`, `evaluateRigFit`, `compareQuantizations`, `calculateTcoBreakEven`, `signCanonicalDossier`, `verifyCanonicalDossier`).
   - Drop-in Shadow DOM Web Component: `<rig-fit-badge>` (`packages/vram-physics/rig-fit-badge.js`).
   - Standalone CLI: `node packages/vram-physics/cli.mjs --name "Qwen3-32B" --params 32.8 --layers 64 --kv-heads 8 --head-dim 128 --vram 24 --bw 1008`.

## Architecture & Trust Boundaries

```text
Visitor Browser (Zero-Key Workbench + Optional BYOK: Otari / OpenRouter / OpenAI / Gemini)
│
├── Origin A: LocalRig Studio (https://localrig-studio.vercel.app/)
│   ├── 3-Agent Network: rig_architect -> hardware_engineer, tco_analyst
│   ├── Browser-Local Private Vault (sly_data: budget cap, $/kWh, max watts, codename)
│   ├── Irreversible Confirmation Gate: seal_build_dossier (version + capex lock -> ECDSA P-256)
│   └── Public Read-Only Bridge: get_studio_state, evaluate_rig (callerOrigins: ["*"])
│
│   ─── Per-Call Consent Card (<140 chars, zero private vault data, zero API key sent) ───▶
│
└── Origin B: ModelSpec Atlas (https://modelspec-atlas.vercel.app/)
    ├── 2-Agent Network: modelspec_oracle -> quant_analyst
    ├── Executed locally inside Visitor's Browser on Visitor's Router & Key
    ├── Public Read-Only Bridge (hidden iframe): get_atlas_catalog, calculate_model_vram, compare_quantizations
    └── Irreversible Confirmation Gate: seal_model_spec_sheet (version lock -> ECDSA P-256)
```

## Local Development & Verification

Requires **Node.js 22+**.

```bash
# 1. Run all 21 unit & agentified runtime integration tests
npm test

# 2. Try the open-source CLI
node packages/vram-physics/cli.mjs --name "Qwen3-32B" --params 32.8 --layers 64 --kv-heads 8 --head-dim 128 --quant Q4_K_M --context 16384 --vram 32 --bw 1792 --price 2199

# 3. Serve both linked sites locally on two distinct loopback hosts (keeps key cookies isolated)
node <agentic-web>/skills/agentify-website/scripts/serve_site.mjs sites/localrig-studio --port 8080 --open-as 127.0.0.1
node <agentic-web>/skills/agentify-website/scripts/serve_site.mjs sites/modelspec-atlas --port 8081 --open-as localhost

# 4. Run the official Stage 1 conformance checker
node <agentic-web>/conformance/check_site.mjs https://localrig-studio.vercel.app/
node <agentic-web>/conformance/check_site.mjs https://modelspec-atlas.vercel.app/
```

## Privacy & Key Handling

- The interactive workbench, SVG rig blueprint, 36-month TCO curve, and cryptographic receipt sealing work **100% locally in the browser with no AI key**.
- When using the chat assistant, your messages and the non-private rig configuration go directly from your browser to the LLM provider you configure in **⚙ AI model settings** (Mozilla Otari, OpenRouter, OpenAI, Google AI Studio, Anthropic, or custom OpenAI-compatible router).
- Your API key is never sent to peer origins. If testing on `localhost` or `127.0.0.1`, use a low-spend key and delete the saved setup + close the tab afterwards.

## License

- Project code & `@localrig/vram-physics`: **MIT License**
- Official `runtime/` copy from `cognizant-ai-labs/agentic-web`: **Apache License 2.0**

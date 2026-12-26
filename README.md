# LocalRig Studio + ModelSpec Atlas

> **Privacy-First 4-Origin Federated Local AI Hardware, Open-Weight VRAM Physics & 36-Month Cloud TCO Workbench for the Open Agentic Web (MVP Profile 0.3).**

Built for **The Open Agentic Web Challenge**, this repository ships **two independently hosted, publisher-funded Open Agentic Websites** connected in a **4-origin cross-ecosystem mesh** (with live third-party community peers **Pricing Beacon** and **CarbonPulse Oracle**), a **public Streamable HTTP `/mcp` server**, **A2A Agent Cards**, and a reusable zero-dependency MIT toolkit (`@localrig/vram-physics`):

- **Primary Site (3-Agent Workbench)**: [https://localrig-studio.vercel.app/](https://localrig-studio.vercel.app/) (`https://localrig-studio.vercel.app/localrig_studio`)
- **Peer Oracle + Public `/mcp` Server (2-Agent Datasheet)**: [https://modelspec-atlas.vercel.app/](https://modelspec-atlas.vercel.app/) (`https://modelspec-atlas.vercel.app/modelspec_atlas` · MCP: `https://modelspec-atlas.vercel.app/mcp`)

## What Ships in v2

1. **LocalRig Studio** (`sites/localrig-studio/`) — 3-agent workstation workbench (`rig_architect`, `hardware_engineer`, `tco_analyst`):
   - **Publisher-Funded Zero-Key Default Inference (Spec §4)**: Rate-limited Vercel serverless proxy (`POST /api/v1/chat/completions`) lets visitors and judges chat with the real multi-agent network immediately with **no API key**, while seamlessly switching to `byok_router` (`https://api.otari.ai/api/v1` or any visitor provider) if they add a key — visitor keys are never sent to the site proxy.
   - **Interactive Hardware Telemetry Bench**:
     - Calibrated **SVG Rig Chassis & VRAM Allocation Blueprint** (weights, GQA/MLA KV-cache, runtime overhead, ATX 3.1 PSU transient headroom).
     - **Interactive 2D Cost-vs-Speed Pareto Frontier SVG** plotting all 8 silicon profiles + active multi-GPU rig against the browser-local Private Vault Cap; click any node to load it.
     - **1-Click WebGPU Local GPU Auto-Detector** (`navigator.gpu` + WebGL fallback, 100% browser-local).
     - **Side-by-Side Rig A vs Rig B Telemetry Diff** (UI panel + deterministic `compare_rigs` agent tool) and **36-Month Local-vs-Cloud TCO Curve**.
   - **Browser-Local Private Vault (`sly_data`)**: Keeps your hard budget cap, electricity rate (`$/kWh`), max wattage ceiling, and private project codename strictly inside browser memory. Explicit named `allow.to_upstream` rules prevent private context from crossing origins or leaking into prompts.
   - **4-Origin Cross-Ecosystem Federation (`peer_policy.mode: "closed"`)**: Calls three live HTTPS peer networks after an explicit `<140`-char **Consent Card**:
     - **ModelSpec Atlas** (`https://modelspec-atlas.vercel.app/modelspec_atlas`) — 12-model datasheet, 7-quant solver, and cross-origin write window.
     - **Pricing Beacon** (`https://pricing-beacon-hub.github.io/pricing_beacon`) — community peer indexing 470+ live cloud AI API & cloud GPU prices.
     - **CarbonPulse Oracle** (`https://carbonpulse-oracle-262249810904.us-central1.run.app/carbon_oracle`) — community peer forecasting 48h grid carbon intensity (`gCO2eq/kWh`).
   - **Irreversible Action Safeguards**: `seal_build_dossier` enforces optimistic `expectedVersion` + `expectedTotalUsd` checks, displays a human-readable confirmation dialog, and signs a verifiable **Web Crypto SHA-256 + ECDSA P-256** receipt with 1-byte tamper detection.

2. **ModelSpec Atlas** (`sites/modelspec-atlas/`) — Independent 2-agent Open-Weight Model & Quantization Oracle (`modelspec_oracle`, `quant_analyst`):
   - Verified 12-model open-weight catalog (Qwen3 Dense & MoE, Gemma 3, Mistral Small 3.1, Llama 3.3 & Llama 4 Scout, DeepSeek-R1-Distill & DeepSeek-V3 671B MLA).
   - **Public Read Bridge (`callerOrigins: ["*"]`)**: `get_atlas_catalog`, `calculate_model_vram`, `compare_quantizations`.
   - **Cross-Origin Write Window (`bridge/write-window.js`)**: `seal_peer_spec_sheet` (`effect: "irreversible"`, `confirmsInWindow: true`, exact allowlist `["https://localrig-studio.vercel.app"]`, never `"*"`) opens directly on ModelSpec Atlas's own origin so visitors enter labels/notes without sending them through a calling agent.
   - **Public Streamable HTTP `/mcp` Server**: `https://modelspec-atlas.vercel.app/mcp` (CORS `*`, JSON-RPC 2.0 `initialize`, `tools/list`, `tools/call`) with bit-for-bit parity with `AtlasStore`.
   - **A2A Agent Cards**: `/.well-known/agent-card.json` published on both sites.

3. **`@localrig/vram-physics`** (`packages/vram-physics/`) — MIT-licensed reusable community toolkit:
   - Zero-dependency ESM math & Web Crypto library (`index.js`).
   - Drop-in Shadow DOM Web Component: `<rig-fit-badge>` (`rig-fit-badge.js`).
   - Standalone CLI: `node packages/vram-physics/cli.mjs --name "Qwen3-32B" --params 32.8 --layers 64 --kv-heads 8 --head-dim 128 --vram 24 --bw 1008`.

## Architecture & Trust Boundaries

```text
Visitor Browser (Zero-Key Workbench + Publisher-Funded Proxy OR Visitor BYOK)
│
├── Origin 1: LocalRig Studio (https://localrig-studio.vercel.app/)
│   ├── 3-Agent Network: rig_architect -> hardware_engineer, tco_analyst
│   ├── Publisher-Funded Router: POST /api/v1/chat/completions (rate-limited, never forwards BYOK)
│   ├── Browser-Local Private Vault (sly_data: budget cap, $/kWh, max watts, codename)
│   ├── Irreversible Gate: seal_build_dossier -> Web Crypto SHA-256 + ECDSA P-256
│   └── Public Read Bridge (*): get_studio_state, evaluate_rig
│
│   ─── Explicit Consent Card (<140 chars, 0 private vault bytes) ───▶
│
├── Origin 2: ModelSpec Atlas (https://modelspec-atlas.vercel.app/)
│   ├── 2-Agent Network: modelspec_oracle -> quant_analyst
│   ├── Public Read Bridge (*): get_atlas_catalog, calculate_model_vram, compare_quantizations
│   ├── Exact-Origin Write Window: seal_peer_spec_sheet (https://localrig-studio.vercel.app only)
│   └── Public Streamable HTTP MCP Server: https://modelspec-atlas.vercel.app/mcp (CORS *)
│
├── Origin 3 (Community Peer): Pricing Beacon (https://pricing-beacon-hub.github.io/pricing_beacon)
└── Origin 4 (Community Peer): CarbonPulse Oracle (https://carbonpulse-oracle-262249810904.us-central1.run.app/carbon_oracle)
```

## Local Development & Verification

Requires **Node.js 22+**.

```bash
# 1. Run all 24 unit, runtime, MCP parity, and proxy guardrail tests
npm test

# 2. Try the open-source CLI
node packages/vram-physics/cli.mjs --name "Qwen3-32B" --params 32.8 --layers 64 --kv-heads 8 --head-dim 128 --quant Q4_K_M --context 16384 --vram 32 --bw 1792 --price 2199

# 3. Serve both linked sites locally on two distinct loopback hosts (keeps key cookies isolated)
node <agentic-web>/skills/agentify-website/scripts/serve_site.mjs sites/localrig-studio --port 8080 --open-as 127.0.0.1
node <agentic-web>/skills/agentify-website/scripts/serve_site.mjs sites/modelspec-atlas --port 8081 --open-as localhost

# 4. Run the official Stage 1 conformance checker (including live P2 page.model)
node <agentic-web>/conformance/check_site.mjs https://localrig-studio.vercel.app/
node <agentic-web>/conformance/check_site.mjs https://modelspec-atlas.vercel.app/
```

## Privacy & Key Handling

- Both sites work **100% locally with no AI key** for all deterministic calculations, Pareto plots, WebGPU checks, and ECDSA dossier sealing, AND include a **publisher-funded rate-limited proxy** so visitors can chat immediately with zero setup.
- Messages and non-private rig settings go to the active inference router (the site's free router by default, or the visitor's chosen BYOK provider in **⚙ AI model settings**). A visitor's own API key is never sent to the site proxy or to peer origins.
- If testing BYOK on `localhost` or `127.0.0.1`, use a low-spend key and delete the saved setup under **Advanced settings (optional)** and close the tab afterwards.

## Project Documentation

- [docs/01_project_proposal.md](docs/01_project_proposal.md) — 5-candidate comparison matrix, architecture & demo plan
- [docs/02_design_and_development.md](docs/02_design_and_development.md) — Visual design system, v2 engineering & bugfix log

## License

- Project code & `@localrig/vram-physics`: **MIT License**
- Official `runtime/` copy from `cognizant-ai-labs/agentic-web`: **Apache License 2.0**

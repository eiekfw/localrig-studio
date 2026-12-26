# Project Proposal — LocalRig Studio + ModelSpec Atlas

## 1. Hackathon Context & Judging Alignment

**Event**: The Open Agentic Web Challenge (Track G, Devpost — Cognizant AI Labs & Mozilla Otari)
**Target Profile**: Open Agentic Web Specification MVP Profile 0.3 (`nsdeploy` browser runtime)
**Judging Rubric** (25% each):
1. **Technological Implementation**: Full Stage 1 conformance (`S1–S2`, `M1–M5`, `L1`, `N1–N12`, `F1`, `R1`, `P1–P6` including live `P2 page.model`), browser-native multi-agent execution, strict `sly_data` privacy boundaries, and cross-origin federation.
2. **Design**: Coherent, distinctive product aesthetic (not a generic chatbot wrapper), zero-key instant usability, interactive data visualizations, and accessible human-in-the-loop confirmation flows.
3. **Potential Impact**: Solves a real, high-stakes technical problem AND publishes reusable MIT open-source libraries, Web Components, public `/mcp` tools, and open peer bridges for the wider ecosystem.
4. **Quality of the Idea**: Demonstrates *why* an open, browser-local, federated multi-agent web beats centralized SaaS calculators.

---

## 2. Candidate Evaluation Matrix (5 Candidates Compared)

| Candidate Concept | Tech Implementation (25%) | Design & UX Depth (25%) | Potential Impact & Reuse (25%) | Idea Quality & OAW Fit (25%) | Weighted Total | Verdict |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| **1. LocalRig Studio + ModelSpec Atlas** *(Federated Local AI Hardware, VRAM Physics & Private-Vault TCO Mesh)* | **9.8** | **9.6** | **9.8** | **9.7** | **9.73** | **SELECTED** |
| **2. Harbor & Ferry Trip Planner** *(Multi-site travel booking mesh)* | 8.5 | 8.2 | 6.8 | 6.5 | 7.50 | Rejected — already exists as the official starter example domain |
| **3. Personal Finance / Tax Estimator** *(Browser-local tax calculator)* | 8.4 | 7.8 | 7.5 | 8.0 | 7.93 | Rejected — jurisdiction-specific tax rules limit global judge verification |
| **4. Open-Source Dependency Security Auditor** *(SBOM & CVE checker)* | 8.8 | 7.4 | 8.5 | 7.9 | 8.15 | Rejected — heavy dependence on external rate-limited CVE registries |
| **5. Academic Paper Literature Triager** *(Citation & reading list agent)* | 8.0 | 7.6 | 7.8 | 7.5 | 7.73 | Rejected — weak motivation for irreversible confirmation & cross-origin write window |

### Why **LocalRig Studio + ModelSpec Atlas** Wins Every Criterion

1. **Natural Privacy Boundary (`sly_data`)**: Developers sizing a $3,000–$10,000 local LLM workstation want to check their real budget cap, local electricity rate (`$/kWh`), max room power ceiling, and internal project codename *without* uploading financial constraints to third-party servers. Browser-local `sly_data` solves this authentically.
2. **Authentic 4-Origin Cross-Ecosystem Federation**: Hardware sizing cleanly separates into four independent domains across four HTTPS origins:
   - **LocalRig Studio** (`https://localrig-studio.vercel.app`) — GPU/unified-memory physics, Pareto frontier, Rig A vs B comparator, private-vault TCO, and ECDSA build dossiers.
   - **ModelSpec Atlas** (`https://modelspec-atlas.vercel.app`) — Independent open-weight LLM architectural catalog, 7-quantization solver, cross-origin write window (`seal_peer_spec_sheet`), and public Streamable HTTP `/mcp` server.
   - **Pricing Beacon** (`https://pricing-beacon-hub.github.io`) — Live third-party community OAW peer indexing 470+ cloud AI API and cloud GPU prices.
   - **CarbonPulse Oracle** (`https://carbonpulse-oracle-262249810904.us-central1.run.app`) — Live third-party community OAW peer providing real-time 48h grid carbon intensity (`gCO2eq/kWh`) for local workstation wattage emissions.
3. **Zero-Key Instant Utility + Publisher-Funded Free AI**: Both sites work instantaneously as deterministic physics workbenches with zero API keys AND run real live multi-agent chat out of the box via a rate-limited, server-secret publisher-funded proxy (`Spec §4`) with seamless BYOK switching (Mozilla Otari, OpenRouter, OpenAI, Google AI Studio, Anthropic).
4. **High Reusable Community Impact**: Ships `@localrig/vram-physics` (MIT zero-dependency ESM math engine, `<rig-fit-badge>` Shadow DOM Web Component, standalone CLI), open `"*"` read bridges on both sites, a public CORS-enabled `/mcp` endpoint, and A2A `/.well-known/agent-card.json` discovery cards.

---

## 3. Core Architecture & Trust Boundaries

```text
Visitor Browser (Zero-Key Workbench + Publisher-Funded Default Router OR Visitor BYOK)
│
├── Origin 1: LocalRig Studio (https://localrig-studio.vercel.app/)
│   ├── Publisher-Funded Proxy: POST /api/v1/chat/completions (rate-limited, never forwards visitor key)
│   ├── 3-Agent Neuro SAN Network: rig_architect -> hardware_engineer, tco_analyst
│   ├── Interactive Bench: SVG Rig Blueprint, Interactive 2D Cost-vs-Speed Pareto Frontier,
│   │   WebGPU Local GPU Auto-Detector, Side-by-Side Rig A vs Rig B Diff, 36-Mo TCO Curve
│   ├── Browser-Local Private Vault (sly_data): budget cap, $/kWh, max W, private codename
│   ├── Irreversible Action Gate: seal_build_dossier (version+capex lock -> Web Crypto ECDSA P-256)
│   ├── Public Read Bridge: get_studio_state, evaluate_rig (callerOrigins: ["*"])
│   └── Discovery: agent-manifest.json, .well-known/nsdeploy.json, .well-known/agent-card.json
│
│   ─── Explicit Consent Card (<140 chars, 0 private vault bytes) ───▶
│
├── Origin 2: ModelSpec Atlas (https://modelspec-atlas.vercel.app/)
│   ├── 2-Agent Neuro SAN Network: modelspec_oracle -> quant_analyst
│   ├── Public Read Bridge (*): get_atlas_catalog, calculate_model_vram, compare_quantizations
│   ├── Exact-Origin Write Window (https://localrig-studio.vercel.app only): seal_peer_spec_sheet
│   └── Public Streamable HTTP MCP Server: https://modelspec-atlas.vercel.app/mcp (CORS *)
│
├── Origin 3 (Community Peer): Pricing Beacon (https://pricing-beacon-hub.github.io/pricing_beacon)
│   └── Live 470+ OpenRouter & cloud GPU rate cards for real-time local-vs-cloud TCO calibration
│
└── Origin 4 (Community Peer): CarbonPulse Oracle (https://carbonpulse-oracle-262249810904.us-central1.run.app/carbon_oracle)
    └── Live 48h grid carbon intensity (gCO2eq/kWh) for local workstation power footprint
```

---

## 4. Target `<2 Minute` Live Demo Flow

1. **0:00–0:03** — Crisp 1080p Title Cover Card.
2. **0:03–0:20** — LocalRig Studio live hero: Telemetry KPI strip, calibrated SVG VRAM blueprint, 1-click **WebGPU GPU Detector**, and clicking nodes directly on the **2D Cost-vs-Speed Pareto Frontier** + **Rig A vs Rig B** diff table.
3. **0:20–0:36** — **Browser-Local Private Vault (`sly_data`)** boundary: live budget cap & electricity tariff update -> instant 36-month TCO break-even recalculation while private codename stays strictly in browser memory.
4. **0:36–1:04** — **Real Zero-Key Publisher-Funded Live Multi-Agent Chat**: real prompt sent with NO visitor API key -> live 3-agent delegation (`rig_architect` -> `hardware_engineer` / `tco_analyst`) -> live **Consent Card** -> cross-origin answer from **ModelSpec Atlas** (and live 3-peer CORS manifest check across Atlas, Pricing Beacon, and CarbonPulse Oracle).
5. **1:04–1:24** — **Irreversible Action Confirmation & Cryptographic Tamper Proof**: sealing a workstation dossier via custom human-readable review dialog -> Web Crypto SHA-256 + ECDSA P-256 receipt -> **Verify Intact (PASS)** vs **Simulate 1-Byte Tamper (DETECTED)**.
6. **1:24–1:42** — **ModelSpec Atlas + Ecosystem Interoperability**: live datasheet on Origin 2 (`DeepSeek-V3 671B MLA`), public `/mcp` + A2A Agent Card + MIT `<rig-fit-badge>` Web Component -> closing CTA.

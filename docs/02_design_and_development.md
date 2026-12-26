# Design & Development Log — LocalRig Studio + ModelSpec Atlas

## 1. Visual Design System & Brand Identity

Rather than shipping a generic dark-mode chatbot wrapper, each site carries an intentional, domain-authentic visual identity built with zero external CSS frameworks and zero third-party script trackers (required by Open Agentic Web Spec §4):

### Origin 1: LocalRig Studio — *Precision Hardware Telemetry Bench*
- **Aesthetic Inspiration**: Industrial oscilloscope / workstation CAD blueprint sheet paired with an anodized instrument masthead.
- **Color Palette**:
  - Anodized Masthead: `#0d131a` -> `#15212c` -> `#0c2633` with `#38bdf8` cyan telemetry highlights and `#4ade80` vault LED indicators.
  - Drafting Canvas: `#ecf1f5` subtle dot-grid paper, crisp `#ffffff` instrument plates bordered by `#cbd5e1`.
  - Brand Primary: `#0b5d75` (deep industrial teal) / `#073f50` (pressed).
  - Semantic Status: Emerald `#15803d` (fits / Pareto optimal / verified), Amber `#d97706` (tight fit / consent gate), Crimson `#b91c1c` (VRAM overflow / tamper alert).
- **Typography**: `Bahnschrift` / `DIN Alternate` display headers, `Segoe UI` clean body copy, `Cascadia Code` / `JetBrains Mono` with `font-variant-numeric: tabular-nums` for aligned VRAM, wattage, and dollar telemetry.
- **Layout**: Asymmetric `1.58fr / 0.92fr` desktop bench grid (`min-width: 0` enforced on every column and panel to prevent overflow) collapsing cleanly to single-column below `980px`.

### Origin 2: ModelSpec Atlas — *Editorial Silicon Datasheet*
- **Aesthetic Inspiration**: Technical semiconductor datasheet / IEEE architecture reference sheet.
- **Color Palette**: Clean `#f8fafc` archival surface, `#1e3a8a` / `#1d4ed8` cobalt technical accent, high-contrast `#0f172a` ink, crisp 1px rule tables and stacked SVG quantization memory bars.
- **Distinct Visual Separation**: Visitors immediately recognize when they cross from LocalRig Studio (industrial teal bench) into ModelSpec Atlas (cobalt silicon datasheet), reinforcing origin clarity during cross-origin write windows.

---

## 2. Implementation Architecture & v2 Upgrade Highlights

| Layer | File(s) | Responsibility |
| --- | --- | --- |
| **Shared Open-Source Physics** | `packages/vram-physics/index.js`, `rig-fit-badge.js`, `cli.mjs` | Zero-dependency ESM deterministic VRAM, GQA/MLA KV-cache, roofline tok/s, ATX 3.1 PSU transient peak, 36-month TCO, canonical JSON SHA-256 + ECDSA P-256 signing, Shadow DOM `<rig-fit-badge>`, and CLI. Synced into both sites via `scripts/sync_physics.mjs`. |
| **Publisher-Funded Proxy (Spec §4)** | `sites/*/api/v1/chat/completions.mjs`, `models.mjs` | Rate-limited Vercel serverless OpenAI-compatible SSE proxy (`30 req/min`, `180 req/day` per IP, `128 KB` payload cap, `max_tokens` clamp, strict model allowlist, origin check, zero forwarding of browser `Authorization` headers, friendly `429 text/plain` BYOK guidance). |
| **4-Origin Federated Mesh** | `sites/localrig-studio/localrig_studio.hocon`, `agent-manifest.json` | Closed peer policy (`peer_policy.mode: "closed"`) allowing `modelspec-atlas.vercel.app`, `pricing-beacon-hub.github.io`, and `carbonpulse-oracle-262249810904.us-central1.run.app`, each gated behind explicit `<140`-char Consent Cards. |
| **Pareto, WebGPU & Rig Diff** | `sites/localrig-studio/js/rig-logic.js`, `svg-views.js`, `studio-app.js` | Non-dominated Pareto frontier solver (`computeParetoFrontier`), clickable SVG scatter plot with private Vault Cap overlay, 100% local `navigator.gpu` / WebGL hardware auto-detector, and side-by-side Rig A vs Rig B comparator (`compare_rigs`). |
| **Cross-Origin Write Window** | `sites/modelspec-atlas/bridge/write-window.js`, `bridge-actions.js` | `seal_peer_spec_sheet` (`effect: "irreversible"`, `confirmsInWindow: true`, exact `callerOrigins: ["https://localrig-studio.vercel.app"]`, NEVER `"*"`). Opens a styled ModelSpec Atlas confirmation form so private notes never cross origins. |
| **Public `/mcp` & A2A Discovery** | `sites/modelspec-atlas/api/mcp.mjs`, `vercel.json`, `sites/*/.well-known/agent-card.json` | Streamable HTTP JSON-RPC 2.0 MCP server (`initialize`, `tools/list`, `tools/call`) with CORS `*` and bit-for-bit parity with `AtlasStore`, plus A2A Agent Cards on both origins. |

---

## 3. Testing, Conformance Verification & Bugfix Log

### Automated Verification
- **Unit & Runtime Integration Suite (`npm test`)**: **24 / 24 PASS** across `packages/vram-physics`, `sites/localrig-studio`, and `sites/modelspec-atlas`.
- **Network Compiler (`build_network.mjs --check`)**: **0 errors, 0 warnings** on both sites (`rig_architect`: 4,909 chars < 5,000 budget; `modelspec_oracle`: 3,818 chars).
- **Live Cross-Origin Peer Probes (`check_partner.mjs`)**: Verified `OK` from `https://localrig-studio.vercel.app` to `modelspec-atlas.vercel.app`, `pricing-beacon-hub.github.io`, and `carbonpulse-oracle-262249810904.us-central1.run.app`.
- **Official Stage 1 Conformance Checker (`conformance/check_site.mjs`)**: Verified on live HTTPS Vercel production URLs (including live `P2 page.model` against the publisher-funded router with zero judge API keys!).

### Real-World Bugs Caught & Fixed During Development
1. **Floating-point rounding drift & TCO duty-cycle realism**: Fixed `round2` with `Number.EPSILON` and modeled realistic 75% prefill / 25% decode compute hours instead of decode-only power hours.
2. **Schema `minLength` masking domain refusal messages**: Removed `minLength: 2` from JSON Schema on title/label inputs so site logic returns clear human-readable refusal reasons per `site_actions.md`.
3. **Stage 1 `P4 page.asks` confirmation dialog trigger**: Made `expectedTotalUsd` / `expectedTotalGb` optional in JSON Schema while preserving strict mismatch checks when provided and keeping `expectedVersion` required — turning `P4` from `INFO` to `PASS` on both sites.
4. **CSS Grid horizontal overflow on LocalRig Studio**: Fixed `<pre>` snippet pushing `.stack-col` behind the right sidebar by adding `min-width: 0` on grid containers and `white-space: pre-wrap; max-width: 100%` on `.snippet-pre`.
5. **`<rig-fit-badge>` unified-memory ratio parity**: Added `is-unified`, `usable-ratio`, and `kv-quant` attributes to the Shadow DOM component so Apple Silicon unified-memory limits match the main SVG blueprint 1:1.
6. **ESM vs CJS serverless module resolution**: Converted Vercel serverless functions under `api/` to `.mjs` (`export default async function handler`) so both local ESM Node tests (`"type": "module"`) and Vercel Node serverless deploys resolve cleanly with zero ambiguity.
7. **`/mcp` VRAM formula parity**: Parity unit test caught a decimal-GB vs GiB mismatch (`389` vs `410.48 GB` on DeepSeek-V3 671B); unified `api/mcp.mjs` with `@localrig/vram-physics` (`1e9` scaling, exact `IQ4_XS` 4.25 bpw & overhead) for bit-for-bit parity.
8. **Demo video crispness, audio sync & subtitle stability**: Replaced blurry Playwright VP8 capture with Chrome CDP `Page.startScreencast(quality=98)` at `1920×1080`, enforced strict `30 FPS CFR` + `AAC 48 kHz stereo` `-16 LUFS` loudness, and generated word-boundary-aligned single-line non-overlapping SRT subtitles with `>= 30ms` inter-cue gaps.

# `@localrig/vram-physics`

Zero-dependency, browser- and Node-compatible deterministic physics engine for local LLM inference capacity, memory-bandwidth roofline throughput, ATX 3.1 PSU transient spike headroom, 36-month local-vs-cloud TCO break-even analysis, and Web Crypto ECDSA P-256 / SHA-256 receipt verification.

## Exports

- `calculateModelVram(model, options)` — Deterministic weights + GQA/MLA KV-cache + runtime activation overhead.
- `evaluateRigFit(hardware, model, options)` — VRAM fit classification, memory-bandwidth roofline decode tok/s, prefill tok/s, and PSU transient peak margin.
- `compareQuantizations(model, options)` — Side-by-side matrix across `FP16`, `FP8`, `Q8_0`, `Q6_K`, `Q5_K_M`, `Q4_K_M`, and `IQ4_XS`.
- `calculateTcoBreakEven(params)` — Month-by-month 36-month local capex + electricity vs cloud token spend curve.
- `signCanonicalDossier(payload)` & `verifyCanonicalDossier(payload, seal)` — Canonical sorted-key SHA-256 + ECDSA P-256 signing with 1-byte tamper detection.
- `<rig-fit-badge>` (`./rig-fit-badge.js`) — Drop-in 1-line Shadow DOM Web Component for model cards and hardware pages.

## CLI

```bash
node packages/vram-physics/cli.mjs --name "Qwen3-32B" --params 32.8 --layers 64 --kv-heads 8 --head-dim 128 --quant Q4_K_M --context 8192 --vram 24 --bw 1008 --price 1799
```

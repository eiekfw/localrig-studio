/**
 * Pure SVG generators for LocalRig Studio:
 * 1. Architectural Rig Chassis & Calibrated VRAM Memory-Slice Blueprint
 * 2. 36-Month Local Hardware vs Cloud API TCO Break-Even Curve
 * 3. Interactive 2D Cost-vs-Speed Pareto Frontier Scatter Plot
 */

const SVG_NS = "http://www.w3.org/2000/svg";

function el(tag, attrs = {}, text = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text !== null) node.textContent = String(text);
  return node;
}

/**
 * Renders the live Hardware Chassis + Calibrated VRAM Memory Allocation SVG.
 */
export function renderRigBlueprintSvg(host, fit) {
  if (!host || typeof document.createElementNS !== "function") return;
  host.textContent = "";

  const width = 640;
  const height = 278;
  const svg = el("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "blueprint-svg",
    role: "img",
    "aria-label": `Rig blueprint for ${fit.gpuCount}x ${fit.hardwareName} running ${fit.vram.modelName}`,
  });

  const defs = el("defs");
  const pat = el("pattern", { id: "draft-grid", width: 20, height: 20, patternUnits: "userSpaceOnUse" });
  pat.append(el("path", { d: "M 20 0 L 0 0 0 20", fill: "none", stroke: "#dde5ec", "stroke-width": 0.7 }));
  defs.append(pat);
  svg.append(defs);
  svg.append(el("rect", { x: 0, y: 0, width, height, rx: 6, fill: "#f7f9fb", stroke: "#cbd5e1" }));
  svg.append(el("rect", { x: 1, y: 1, width: width - 2, height: height - 2, rx: 5, fill: "url(#draft-grid)" }));

  const rigTitle = `${fit.gpuCount > 1 ? `${fit.gpuCount}× ` : ""}${fit.hardwareName.replace(" (256GB Unified)", " 256GB").replace(" (128GB Unified)", " 128GB")}  |  ${fit.vram.modelName} (${fit.vram.quant})`;
  svg.append(el("text", { x: 18, y: 26, fill: "#11161c", "font-size": 11.5, "font-weight": 700 }, rigTitle));

  const statusColors = {
    fits_comfortably: { bg: "#dcfce7", fg: "#166534", stroke: "#86efac" },
    tight_fit: { bg: "#fef3c7", fg: "#92400e", stroke: "#fcd34d" },
    partial_offload: { bg: "#ffedd5", fg: "#9a3412", stroke: "#fdba74" },
    out_of_memory: { bg: "#fee2e2", fg: "#991b1b", stroke: "#fca5a5" },
  };
  const st = statusColors[fit.fitStatus] || statusColors.fits_comfortably;
  svg.append(el("rect", { x: 428, y: 10, width: 196, height: 24, rx: 4, fill: st.bg, stroke: st.stroke }));
  svg.append(el("text", { x: 526, y: 26, "text-anchor": "middle", fill: st.fg, "font-size": 11, "font-weight": 700 }, fit.fitLabel));

  svg.append(el("rect", { x: 18, y: 44, width: 292, height: 130, rx: 5, fill: "#ffffff", stroke: "#94a3b8", "stroke-width": 1.2 }));
  svg.append(el("text", { x: 30, y: 62, fill: "#475569", "font-size": 10.5, "font-weight": 600 },
    fit.isUnified ? "UNIFIED MEMORY SOC PACKAGE" : `PCIe ACCELERATOR BAY (${fit.gpuCount} SLOT${fit.gpuCount > 1 ? "S" : ""})`));

  if (fit.isUnified) {
    svg.append(el("rect", { x: 34, y: 74, width: 140, height: 84, rx: 6, fill: "#0d5c75", stroke: "#083344" }));
    svg.append(el("text", { x: 104, y: 110, "text-anchor": "middle", fill: "#ffffff", "font-size": 12.5, "font-weight": 700 }, `${fit.rawVramGb} GB`));
    svg.append(el("text", { x: 104, y: 128, "text-anchor": "middle", fill: "#bae6fd", "font-size": 10 }, "Unified Pool"));
    svg.append(el("text", { x: 104, y: 144, "text-anchor": "middle", fill: "#e0f2fe", "font-size": 9.5 }, `${fit.effectiveBandwidthGbS} GB/s eff.`));

    svg.append(el("rect", { x: 188, y: 74, width: 108, height: 84, rx: 5, fill: "#f1f5f9", stroke: "#cbd5e1" }));
    svg.append(el("text", { x: 198, y: 95, fill: "#334155", "font-size": 10, "font-weight": 700 }, "Integrated PSU"));
    svg.append(el("text", { x: 198, y: 115, fill: "#0f172a", "font-size": 13, "font-weight": 700 }, `${fit.sustainedLoadW} W load`));
    svg.append(el("text", { x: 198, y: 133, fill: "#475569", "font-size": 10 }, `Idle: ${fit.idleDrawW} W`));
    svg.append(el("text", { x: 198, y: 149, fill: "#166534", "font-size": 10, "font-weight": 600 }, "Low acoustic"));
  } else {
    const slotW = Math.min(62, Math.floor(240 / Math.max(fit.gpuCount, 2)));
    for (let i = 0; i < fit.gpuCount; i += 1) {
      const gx = 32 + i * (slotW + 8);
      svg.append(el("rect", { x: gx, y: 74, width: slotW, height: 86, rx: 4, fill: "#11161c", stroke: "#0d5c75", "stroke-width": 1.3 }));
      svg.append(el("rect", { x: gx + 6, y: 82, width: slotW - 12, height: 18, rx: 2, fill: "#0d5c75" }));
      svg.append(el("text", { x: gx + slotW / 2, y: 94, "text-anchor": "middle", fill: "#ffffff", "font-size": 9.5, "font-weight": 700 }, `GPU ${i + 1}`));
      svg.append(el("text", { x: gx + slotW / 2, y: 122, "text-anchor": "middle", fill: "#e2e8f0", "font-size": 10.5, "font-weight": 700 }, `${Math.round(fit.rawVramGb / fit.gpuCount)}G`));
      svg.append(el("text", { x: gx + slotW / 2, y: 140, "text-anchor": "middle", fill: "#94a3b8", "font-size": 8.5 }, `${Math.round((fit.sustainedLoadW - 165) / fit.gpuCount)}W`));
    }
  }

  svg.append(el("rect", { x: 324, y: 44, width: 300, height: 130, rx: 5, fill: "#ffffff", stroke: "#94a3b8", "stroke-width": 1.2 }));
  svg.append(el("text", { x: 338, y: 62, fill: "#475569", "font-size": 10.5, "font-weight": 600 }, "ROOFLINE THROUGHPUT & POWER ENVELOPE"));

  const rows = [
    ["Decode speed (roofline)", fit.estDecodeTokPerSec > 0 ? `${fit.estDecodeTokPerSec} tok/s` : "0 tok/s (OOM)", fit.estDecodeTokPerSec >= 25 ? "#166534" : "#b45309"],
    ["Prefill compute est.", `${fit.estPrefillTokPerSec} tok/s`, "#0f172a"],
    ["Effective mem bandwidth", `${fit.effectiveBandwidthGbS} GB/s`, "#0d5c75"],
    ["Sustained / ATX 3.1 peak", `${fit.sustainedLoadW} W / ${fit.transientPeakW} W`, "#0f172a"],
    ["PSU status", fit.isUnified ? "Integrated Apple/SoC PSU" : `${fit.selectedPsuW}W (${fit.recommendedPsuW}W rec. · ${fit.psuStatus.replace("_", " ")})`, fit.psuStatus === "insufficient_psu" ? "#b91c1c" : "#166534"],
  ];
  rows.forEach(([label, val, color], idx) => {
    const ry = 83 + idx * 19;
    svg.append(el("text", { x: 338, y: ry, fill: "#475569", "font-size": 10.5 }, label));
    svg.append(el("text", { x: 612, y: ry, "text-anchor": "end", fill: color, "font-size": 11, "font-weight": 700 }, val));
  });

  const barX = 18;
  const barY = 204;
  const barW = 606;
  const barH = 28;
  const scaleMax = Math.max(fit.usableVramGb, fit.vram.totalRequiredGb) * 1.06;

  svg.append(el("text", { x: barX, y: 196, fill: "#11161c", "font-size": 11, "font-weight": 700 },
    `VRAM ALLOCATION: ${fit.vram.totalRequiredGb} GB required vs ${fit.usableVramGb} GB usable (${fit.utilizationPct}%)`));

  svg.append(el("rect", { x: barX, y: barY, width: barW, height: barH, rx: 4, fill: "#e2e8f0", stroke: "#94a3b8" }));

  const wWeights = (fit.vram.weightsGb / scaleMax) * barW;
  const wKv = (fit.vram.kvCacheGb / scaleMax) * barW;
  const wOver = (fit.vram.runtimeOverheadGb / scaleMax) * barW;
  const usableX = barX + (fit.usableVramGb / scaleMax) * barW;

  svg.append(el("rect", { x: barX, y: barY, width: Math.min(barW, wWeights), height: barH, rx: 3, fill: "#0d5c75" }));
  svg.append(el("rect", { x: barX + wWeights, y: barY, width: Math.min(barW - wWeights, wKv), height: barH, fill: "#0284c7" }));
  svg.append(el("rect", { x: barX + wWeights + wKv, y: barY, width: Math.min(barW - wWeights - wKv, wOver), height: barH, fill: "#64748b" }));

  svg.append(el("line", {
    x1: usableX, y1: barY - 6, x2: usableX, y2: barY + barH + 6,
    stroke: "#b91c1c", "stroke-width": 2, "stroke-dasharray": "4 2",
  }));

  const legY = 256;
  const legends = [
    ["#0d5c75", `Weights ${fit.vram.weightsGb} GB`],
    ["#0284c7", `KV Cache ${fit.vram.kvCacheGb} GB (${fit.vram.kvQuant})`],
    ["#64748b", `Runtime ${fit.vram.runtimeOverheadGb} GB`],
    ["#b91c1c", `Usable Limit ${fit.usableVramGb} GB`],
  ];
  legends.forEach(([color, label], idx) => {
    const lx = 18 + idx * 152;
    svg.append(el("rect", { x: lx, y: legY - 9, width: 10, height: 10, rx: 2, fill: color }));
    svg.append(el("text", { x: lx + 15, y: legY, fill: "#334155", "font-size": 10.5 }, label));
  });

  host.append(svg);
}

/**
 * Renders the deterministic 36-Month Local Hardware vs Cloud API Cumulative Cost Curve.
 */
export function renderTcoCurveSvg(host, tco) {
  if (!host || typeof document.createElementNS !== "function") return;
  host.textContent = "";

  const width = 640;
  const height = 228;
  const pad = { top: 24, right: 24, bottom: 36, left: 66 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxCost = Math.max(tco.localTotalAtHorizonUsd, tco.cloudTotalAtHorizonUsd, 1000) * 1.1;
  const xOf = (m) => pad.left + (m / tco.horizonMonths) * plotW;
  const yOf = (usd) => pad.top + plotH - (usd / maxCost) * plotH;

  const svg = el("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "blueprint-svg",
    role: "img",
    "aria-label": "36-month local hardware vs cloud API cumulative cost curve",
  });

  svg.append(el("rect", { x: 0, y: 0, width, height, rx: 6, fill: "#ffffff", stroke: "#cbd5e1" }));

  for (let i = 0; i <= 4; i += 1) {
    const usd = (maxCost / 4) * i;
    const y = yOf(usd);
    svg.append(el("line", { x1: pad.left, y1: y, x2: width - pad.right, y2: y, stroke: "#e2e8f0" }));
    svg.append(el("text", { x: pad.left - 8, y: y + 4, "text-anchor": "end", fill: "#64748b", "font-size": 10 },
      `$${Math.round(usd).toLocaleString("en-US")}`));
  }

  for (let m = 0; m <= tco.horizonMonths; m += 6) {
    const x = xOf(m);
    svg.append(el("line", { x1: x, y1: pad.top + plotH, x2: x, y2: pad.top + plotH + 5, stroke: "#94a3b8" }));
    svg.append(el("text", { x, y: height - 12, "text-anchor": "middle", fill: "#475569", "font-size": 10 }, `M${m}`));
  }

  const localPts = tco.series.map((p) => `${xOf(p.month).toFixed(1)},${yOf(p.localCumulativeUsd).toFixed(1)}`).join(" ");
  const cloudPts = tco.series.map((p) => `${xOf(p.month).toFixed(1)},${yOf(p.cloudCumulativeUsd).toFixed(1)}`).join(" ");

  svg.append(el("polyline", { points: cloudPts, fill: "none", stroke: "#c2410c", "stroke-width": 2.4, "stroke-dasharray": "6 3" }));
  svg.append(el("polyline", { points: localPts, fill: "none", stroke: "#0d5c75", "stroke-width": 2.8 }));

  if (tco.breakEvenMonth !== null) {
    const pt = tco.series[tco.breakEvenMonth];
    const bx = xOf(pt.month);
    const by = yOf(pt.localCumulativeUsd);
    svg.append(el("circle", { cx: bx, cy: by, r: 5, fill: "#157347", stroke: "#ffffff", "stroke-width": 2 }));
    const labelX = Math.min(width - 142, bx + 8);
    const labelY = Math.min(pad.top + plotH - 8, by + 20);
    svg.append(el("rect", { x: labelX - 4, y: labelY - 11, width: 118, height: 15, rx: 3, fill: "#ffffff", opacity: 0.92 }));
    svg.append(el("text", {
      x: labelX,
      y: labelY,
      fill: "#157347",
      "font-size": 11,
      "font-weight": 700,
    }, `Break-even: Month ${tco.breakEvenMonth}`));
  }

  svg.append(el("line", { x1: pad.left + 8, y1: 14, x2: pad.left + 26, y2: 14, stroke: "#0d5c75", "stroke-width": 2.8 }));
  svg.append(el("text", { x: pad.left + 32, y: 18, fill: "#11161c", "font-size": 10.5, "font-weight": 600 },
    `Local Rig ($${tco.localTotalAtHorizonUsd.toLocaleString("en-US")} at 36m)`));

  svg.append(el("line", { x1: pad.left + 260, y1: 14, x2: pad.left + 278, y2: 14, stroke: "#c2410c", "stroke-width": 2.4, "stroke-dasharray": "5 3" }));
  svg.append(el("text", { x: pad.left + 284, y: 18, fill: "#11161c", "font-size": 10.5, "font-weight": 600 },
    `Cloud API ($${tco.cloudTotalAtHorizonUsd.toLocaleString("en-US")} at 36m)`));

  host.append(svg);
}

/**
 * Renders the interactive 2D Hardware Capex vs Decode tok/s Pareto Frontier Scatter Plot.
 * Clicking any node switches the active workbench rig immediately.
 */
export function renderParetoFrontierSvg(host, pareto, activeHardwareId, activeGpuCount, onSelectRig) {
  if (!host || !pareto?.ok || typeof document.createElementNS !== "function") return;
  host.textContent = "";

  const width = 640;
  const height = 248;
  const pad = { top: 28, right: 26, bottom: 40, left: 60 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxCapex = Math.max(...pareto.points.map((p) => p.totalCapexUsd), pareto.budgetCapUsd, 4000) * 1.08;
  const maxSpeed = Math.max(...pareto.points.map((p) => p.estDecodeTokPerSec), 40) * 1.18;

  const xOf = (usd) => pad.left + (usd / maxCapex) * plotW;
  const yOf = (tokS) => pad.top + plotH - (tokS / maxSpeed) * plotH;

  const svg = el("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "blueprint-svg pareto-svg",
    role: "img",
    "aria-label": `Cost versus decode speed Pareto frontier for ${pareto.modelName} (${pareto.quant})`,
  });

  svg.append(el("rect", { x: 0, y: 0, width, height, rx: 6, fill: "#ffffff", stroke: "#cbd5e1" }));

  // Y gridlines (tok/s)
  for (let i = 0; i <= 4; i += 1) {
    const val = (maxSpeed / 4) * i;
    const y = yOf(val);
    svg.append(el("line", { x1: pad.left, y1: y, x2: width - pad.right, y2: y, stroke: "#e2e8f0" }));
    svg.append(el("text", { x: pad.left - 8, y: y + 4, "text-anchor": "end", fill: "#64748b", "font-size": 9.5 },
      `${Math.round(val)} t/s`));
  }

  // X gridlines (USD)
  for (let i = 0; i <= 4; i += 1) {
    const val = (maxCapex / 4) * i;
    const x = xOf(val);
    svg.append(el("line", { x1: x, y1: pad.top, x2: x, y2: pad.top + plotH, stroke: "#f1f5f9" }));
    svg.append(el("text", { x, y: height - 18, "text-anchor": "middle", fill: "#475569", "font-size": 9.5 },
      `$${(val / 1000).toFixed(1)}k`));
  }

  // Axis captions
  svg.append(el("text", { x: pad.left + plotW / 2, y: height - 4, "text-anchor": "middle", fill: "#475569", "font-size": 9.5, "font-weight": 600 },
    "Total Workstation Capex (USD) — Click any rig node to load"));

  // Private budget cap vertical zone
  if (pareto.budgetCapUsd <= maxCapex) {
    const bx = xOf(pareto.budgetCapUsd);
    svg.append(el("rect", { x: pad.left, y: pad.top, width: Math.max(0, bx - pad.left), height: plotH, fill: "#f0fdf4", opacity: 0.55 }));
    svg.append(el("line", {
      x1: bx, y1: pad.top, x2: bx, y2: pad.top + plotH,
      stroke: "#15803d", "stroke-width": 1.6, "stroke-dasharray": "5 3",
    }));
    const capLabelX = Math.min(width - 134, Math.max(pad.left + 4, bx + 6));
    svg.append(el("rect", { x: capLabelX - 3, y: pad.top + 3, width: 122, height: 15, rx: 3, fill: "#dcfce7", stroke: "#86efac" }));
    svg.append(el("text", { x: capLabelX + 2, y: pad.top + 13.5, fill: "#166534", "font-size": 9, "font-weight": 700 },
      `Vault Cap: $${pareto.budgetCapUsd.toLocaleString("en-US")}`));
  }

  // Pareto frontier polyline connecting non-dominated fitting rigs
  const frontierPts = pareto.points
    .filter((p) => p.isParetoOptimal)
    .sort((a, b) => a.totalCapexUsd - b.totalCapexUsd);
  if (frontierPts.length >= 2) {
    const poly = frontierPts.map((p) => `${xOf(p.totalCapexUsd).toFixed(1)},${yOf(p.estDecodeTokPerSec).toFixed(1)}`).join(" ");
    svg.append(el("polyline", { points: poly, fill: "none", stroke: "#0b5d75", "stroke-width": 2, "stroke-dasharray": "4 2" }));
  }

  // Legend row along top
  const legItems = [
    ["#15803d", "Pareto optimal (fits)"],
    ["#0284c7", "Fits VRAM"],
    ["#dc2626", "Spill / OOM"],
  ];
  legItems.forEach(([color, text], idx) => {
    const lx = pad.left + idx * 145;
    svg.append(el("circle", { cx: lx + 5, cy: 13, r: 4.5, fill: color }));
    svg.append(el("text", { x: lx + 14, y: 16.5, fill: "#334155", "font-size": 10, "font-weight": 600 }, text));
  });

  // Render clickable rig nodes with simple vertical collision avoidance for labels
  const placedLabels = [];
  const sortedNodes = pareto.points.slice().sort((a, b) => b.estDecodeTokPerSec - a.estDecodeTokPerSec);
  for (const pt of sortedNodes) {
    const cx = xOf(pt.totalCapexUsd);
    const cy = yOf(pt.estDecodeTokPerSec);
    const isActive = pt.hardwareId === activeHardwareId && pt.gpuCount === activeGpuCount;

    const fill = !pt.fitsInVram
      ? "#dc2626"
      : pt.isParetoOptimal
        ? "#15803d"
        : "#0284c7";

    const g = el("g", {
      class: "pareto-node",
      tabindex: "0",
      role: "button",
      "aria-label": `Load ${pt.shortLabel}: $${pt.totalCapexUsd.toLocaleString("en-US")}, ${pt.estDecodeTokPerSec} tok/s, ${pt.fitLabel}`,
      style: "cursor:pointer;",
    });
    const titleNode = el("title", {}, `${pt.shortLabel} — $${pt.totalCapexUsd.toLocaleString("en-US")} | ${pt.estDecodeTokPerSec} tok/s | ${pt.usableVramGb} GB usable (${pt.fitLabel})`);
    g.append(titleNode);

    if (isActive) {
      g.append(el("circle", { cx, cy, r: 10, fill: "none", stroke: "#0b5d75", "stroke-width": 2.2 }));
    }
    g.append(el("circle", {
      cx,
      cy,
      r: isActive ? 6.2 : 5.2,
      fill,
      stroke: "#ffffff",
      "stroke-width": 1.6,
    }));

    // Label positioning with basic collision avoidance
    let anchor = cx > width - 115 ? "end" : "start";
    let lx = anchor === "end" ? cx - 9 : cx + 9;
    let ly = cy + 3.5;
    for (const prev of placedLabels) {
      if (Math.abs(prev.x - lx) < 76 && Math.abs(prev.y - ly) < 13) {
        ly = prev.y + 13;
      }
    }
    ly = Math.max(pad.top + 12, Math.min(pad.top + plotH - 4, ly));
    placedLabels.push({ x: lx, y: ly });

    g.append(el("text", {
      x: lx,
      y: ly,
      "text-anchor": anchor,
      fill: isActive ? "#0b5d75" : "#1e293b",
      "font-size": isActive ? 10 : 9.2,
      "font-weight": isActive || pt.isParetoOptimal ? 700 : 500,
    }, pt.shortLabel));

    if (typeof onSelectRig === "function") {
      g.addEventListener("click", () => onSelectRig(pt.hardwareId, pt.gpuCount));
      g.addEventListener("keydown", (evt) => {
        if (evt.key === "Enter" || evt.key === " ") {
          evt.preventDefault();
          onSelectRig(pt.hardwareId, pt.gpuCount);
        }
      });
    }
    svg.append(g);
  }

  host.append(svg);
}

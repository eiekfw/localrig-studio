// Publisher-funded, rate-limited OpenAI-compatible chat completions proxy for LocalRig Studio.
// Implements Open Agentic Web Spec §4 ("Default inference"):
// - Accepts POST /api/v1/chat/completions with NO Authorization header from visitors.
// - Never forwards any browser Authorization header; injects server secret NEBIUS_API_KEY.
// - Enforces origin check, strict model allowlist, payload cap, max_tokens clamp, and per-IP rate limits.
// - Streams SSE chunks unchanged and returns friendly 429 text/plain BYOK guidance when capped.

const UPSTREAM_URL = process.env.UPSTREAM_CHAT_URL || "https://api.tokenfactory.nebius.com/v1/chat/completions";
const UPSTREAM_MODEL = process.env.UPSTREAM_MODEL || "Qwen/Qwen3-30B-A3B-Instruct-2507";

const ALLOWED_MODELS = new Set([
  "alibaba/qwen3.8-flash",
  "Qwen/Qwen3-30B-A3B-Instruct-2507",
]);

const MAX_BODY_BYTES = 131072; // 128 KB
const MAX_MESSAGES = 48;
const MAX_OUTPUT_TOKENS = 1536;
const PER_IP_PER_MINUTE = 30;
const PER_IP_PER_DAY = 180;
const GLOBAL_PER_DAY = 2000;

const ipMinuteBuckets = new Map();
const ipDayBuckets = new Map();
let globalDayBucket = { day: "", count: 0 };

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (
    origin === "https://localrig-studio.vercel.app" ||
    origin === "https://modelspec-atlas.vercel.app"
  ) {
    return true;
  }
  if (/^https:\/\/(localrig-studio|modelspec-atlas)-[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
    return true;
  }
  if (/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin)) {
    return true;
  }
  return false;
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  const allowOrigin = origin && isAllowedOrigin(origin)
    ? origin
    : "https://localrig-studio.vercel.app";
  res.setHeader("Access-Control-Allow-Origin", allowOrigin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Vary", "Origin");
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(ip) {
  const now = Date.now();
  const minuteKey = Math.floor(now / 60000);
  const dayKey = new Date(now).toISOString().slice(0, 10);

  if (globalDayBucket.day !== dayKey) {
    globalDayBucket = { day: dayKey, count: 0 };
    ipDayBuckets.clear();
  }
  if (globalDayBucket.count >= GLOBAL_PER_DAY) {
    return { ok: false, scope: "site-daily" };
  }

  const mEntry = ipMinuteBuckets.get(ip);
  if (!mEntry || mEntry.minute !== minuteKey) {
    if (ipMinuteBuckets.size > 1000) ipMinuteBuckets.clear();
    ipMinuteBuckets.set(ip, { minute: minuteKey, count: 1 });
  } else if (mEntry.count >= PER_IP_PER_MINUTE) {
    return { ok: false, scope: "ip-minute" };
  } else {
    mEntry.count += 1;
  }

  const dEntry = ipDayBuckets.get(ip);
  if (!dEntry || dEntry.day !== dayKey) {
    ipDayBuckets.set(ip, { day: dayKey, count: 1 });
  } else if (dEntry.count >= PER_IP_PER_DAY) {
    return { ok: false, scope: "ip-daily" };
  } else {
    dEntry.count += 1;
  }

  globalDayBucket.count += 1;
  return { ok: true };
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    const approxSize = Buffer.byteLength(JSON.stringify(req.body), "utf8");
    if (approxSize > MAX_BODY_BYTES) {
      return { error: "payload_too_large" };
    }
    return { body: req.body };
  }
  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body, "utf8") > MAX_BODY_BYTES) {
      return { error: "payload_too_large" };
    }
    try {
      return { body: JSON.parse(req.body) };
    } catch {
      return { error: "invalid_json" };
    }
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      return { error: "payload_too_large" };
    }
    chunks.push(chunk);
  }
  try {
    return { body: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
  } catch {
    return { error: "invalid_json" };
  }
}

function sendPlain(res, status, text) {
  res.statusCode = status;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.end(text);
}

export default async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== "POST") {
    sendPlain(res, 405, "Method not allowed. Use POST /api/v1/chat/completions.");
    return;
  }

  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    sendPlain(res, 403, "This publisher-funded proxy serves LocalRig Studio visitors only. Use your own API key in AI model settings.");
    return;
  }

  const apiKey = process.env.NEBIUS_API_KEY;
  if (!apiKey) {
    sendPlain(res, 503, "Free site inference is temporarily unconfigured. Add your own API key in ⚙ AI model settings to keep chatting.");
    return;
  }

  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.ok) {
    sendPlain(
      res,
      429,
      "Today's free allowance on this site is temporarily reached. To keep going, add your own API key in ⚙ AI model settings.",
    );
    return;
  }

  const parsed = await readJsonBody(req);
  if (parsed.error === "payload_too_large") {
    sendPlain(res, 413, "Request payload exceeds the 128 KB publisher-funded limit. Start a new chat or add your own key in ⚙ AI model settings.");
    return;
  }
  if (parsed.error || !parsed.body || typeof parsed.body !== "object") {
    sendPlain(res, 400, "Invalid JSON request body.");
    return;
  }

  const body = parsed.body;
  const requestedModel = typeof body.model === "string" ? body.model.trim() : "";
  if (!ALLOWED_MODELS.has(requestedModel)) {
    sendPlain(
      res,
      400,
      `Model "${requestedModel || "(missing)"}" is not enabled on this site's free router. To use other models, add your own key in ⚙ AI model settings.`,
    );
    return;
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > MAX_MESSAGES) {
    sendPlain(res, 400, `messages must be an array with 1 to ${MAX_MESSAGES} entries.`);
    return;
  }

  const requestedMax = Number(body.max_tokens ?? body.max_completion_tokens);
  const clampedMaxTokens = Number.isFinite(requestedMax) && requestedMax > 0
    ? Math.min(Math.floor(requestedMax), MAX_OUTPUT_TOKENS)
    : 1024;

  const forwardPayload = {
    model: UPSTREAM_MODEL,
    messages: body.messages,
    stream: Boolean(body.stream),
    max_tokens: clampedMaxTokens,
  };
  if (typeof body.temperature === "number" && Number.isFinite(body.temperature)) {
    forwardPayload.temperature = Math.min(Math.max(body.temperature, 0), 1.5);
  }
  if (Array.isArray(body.tools) && body.tools.length > 0) {
    forwardPayload.tools = body.tools;
    if (body.tool_choice !== undefined) {
      forwardPayload.tool_choice = body.tool_choice;
    }
  }

  let upstream;
  try {
    // Deliberately NEVER forward browser Authorization headers.
    upstream = await fetch(UPSTREAM_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(forwardPayload),
    });
  } catch {
    sendPlain(res, 502, "Could not reach the site's upstream inference provider. Please retry or add your own API key in ⚙ AI model settings.");
    return;
  }

  if (upstream.status === 429 || upstream.status === 402) {
    sendPlain(
      res,
      429,
      "Today's free allowance on this site is temporarily reached. To keep going, add your own API key in ⚙ AI model settings.",
    );
    return;
  }

  if (!upstream.ok) {
    sendPlain(
      res,
      502,
      `The site's free inference router returned HTTP ${upstream.status}. Retry in a moment or add your own key in ⚙ AI model settings.`,
    );
    return;
  }

  res.statusCode = 200;
  if (forwardPayload.stream) {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    if (upstream.body && typeof upstream.body.getReader === "function") {
      const reader = upstream.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
      }
      res.end();
      return;
    }
  }

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const text = await upstream.text();
  res.end(text);
};

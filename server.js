const http = require("http");
const fs = require("fs/promises");
const path = require("path");

const ROOT = __dirname;
const START_PORT = Number(process.env.PORT || process.argv[2] || 8765);
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg"
};

function send(response, status, body, headers = {}) {
  response.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    ...headers
  });
  response.end(body);
}

function readRequestBody(request, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > limit) {
        reject(new Error("Request body too large"));
        request.destroy();
      }
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function sanitizeFilePart(value, fallback = "snapshot") {
  const clean = String(value || "")
    .replace(/[^A-Za-z0-9_.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return clean || fallback;
}

function base64Lines(value) {
  return Buffer.from(String(value || ""), "utf8")
    .toString("base64")
    .replace(/.{1,76}/g, "$&\n")
    .trim();
}

function buildMhtmlSnapshot({ html, sourceUrl, subject }) {
  const boundary = `----=_GeneCopoeiaPortal_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  return [
    "From: <Saved by Disease-Gene Product Intelligence Portal>",
    `Snapshot-Content-Location: ${sourceUrl}`,
    `Subject: ${subject}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/related; type="text/html"; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    `Content-Location: ${sourceUrl}`,
    "",
    base64Lines(html),
    `--${boundary}--`,
    ""
  ].join("\r\n");
}

async function handleGeneCopoeiaProxy(request, response) {
  if (request.method === "OPTIONS") return send(response, 204, "");
  if (request.method !== "POST") return send(response, 405, "Use POST");

  const payload = JSON.parse((await readRequestBody(request)) || "{}");
  const target = new URL(payload.url || "");
  if (!["www.genecopoeia.com", "genecopoeia.com"].includes(target.hostname)) {
    return send(response, 400, "Only genecopoeia.com URLs are allowed");
  }
  if (!["GET", "POST"].includes(payload.method)) {
    return send(response, 400, "Only GET and POST are supported");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const upstream = await fetch(target.toString(), {
      method: payload.method,
      redirect: "follow",
      signal: controller.signal,
      headers: {
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "Disease-Gene-Product-Intelligence-Portal/1.0 local catalog crawler"
      },
      body: payload.method === "POST" ? String(payload.body || "") : undefined
    });
    const text = await upstream.text();
    send(response, upstream.ok ? 200 : upstream.status, text, {
      "Content-Type": upstream.headers.get("content-type") || "text/html; charset=utf-8",
      "X-GeneCopoeia-URL": target.toString()
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function handleSaveGeneCopoeiaMhtml(request, response) {
  if (request.method === "OPTIONS") return send(response, 204, "");
  if (request.method !== "POST") return send(response, 405, "Use POST");

  const payload = JSON.parse((await readRequestBody(request, 25_000_000)) || "{}");
  const sourceUrl = String(payload.sourceUrl || "https://www.genecopoeia.com/product/search3/");
  const target = new URL(sourceUrl);
  if (!["www.genecopoeia.com", "genecopoeia.com"].includes(target.hostname)) {
    return send(response, 400, "Only genecopoeia.com URLs are allowed");
  }
  const html = String(payload.html || "");
  if (!html.trim()) return send(response, 400, "Missing HTML snapshot");

  const symbol = sanitizeFilePart(payload.symbol, "gene");
  const tab = sanitizeFilePart(payload.tab, "tab");
  const page = sanitizeFilePart(payload.page || "1", "1");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const fileName = `${stamp}-${symbol}-${tab}-page-${page}.mhtml`;
  const captureDir = path.join(ROOT, "genecopoeia-mhtml-captures");
  const filePath = path.join(captureDir, fileName);
  await fs.mkdir(captureDir, { recursive: true });
  await fs.writeFile(
    filePath,
    buildMhtmlSnapshot({
      html,
      sourceUrl: target.toString(),
      subject: `GeneCopoeia ${symbol} ${tab} page ${page}`
    }),
    "utf8"
  );

  send(
    response,
    200,
    JSON.stringify({ ok: true, fileName, path: filePath, sourceUrl: target.toString() }),
    { "Content-Type": "application/json; charset=utf-8" }
  );
}

async function handleGeneCopoeiaMhtmlCaptures(request, response) {
  if (request.method === "OPTIONS") return send(response, 204, "");
  if (request.method !== "GET") return send(response, 405, "Use GET");

  const requestUrl = new URL(request.url, "http://localhost");
  const symbol = String(requestUrl.searchParams.get("symbol") || "")
    .replace(/[^A-Za-z0-9_.-]+/g, "")
    .toUpperCase()
    .slice(0, 80);
  const includeContent = requestUrl.searchParams.get("content") !== "0";
  const captureDir = path.join(ROOT, "genecopoeia-mhtml-captures");

  let entries = [];
  try {
    entries = await fs.readdir(captureDir, { withFileTypes: true });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const files = [];
  for (const entry of entries) {
    if (!entry.isFile() || !/\.(?:mht|mhtml|html?)$/i.test(entry.name)) continue;
    if (symbol && !entry.name.toUpperCase().includes(symbol)) continue;
    const filePath = path.join(captureDir, entry.name);
    const stats = await fs.stat(filePath);
    files.push({
      fileName: entry.name,
      path: filePath,
      size: stats.size,
      modifiedAt: stats.mtime.toISOString(),
      content: includeContent ? await fs.readFile(filePath, "utf8") : undefined
    });
  }

  files.sort((a, b) => a.fileName.localeCompare(b.fileName));
  send(
    response,
    200,
    JSON.stringify({ ok: true, symbol, captureDir, count: files.length, files }),
    { "Content-Type": "application/json; charset=utf-8" }
  );
}

async function handleStatic(request, response) {
  const requestUrl = new URL(request.url, "http://localhost");
  const requestedPath = decodeURIComponent(requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname);
  const filePath = path.resolve(ROOT, `.${requestedPath}`);
  if (!filePath.startsWith(ROOT)) return send(response, 403, "Forbidden");
  try {
    const file = await fs.readFile(filePath);
    send(response, 200, file, { "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream" });
  } catch {
    send(response, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
  }
}

const server = http.createServer(async (request, response) => {
  try {
    if (request.url.startsWith("/api/genecopoeia-page")) return await handleGeneCopoeiaProxy(request, response);
    if (request.url.startsWith("/api/save-genecopoeia-mhtml")) return await handleSaveGeneCopoeiaMhtml(request, response);
    if (request.url.startsWith("/api/genecopoeia-mhtml-captures")) return await handleGeneCopoeiaMhtmlCaptures(request, response);
    if (request.url.startsWith("/api/health")) return send(response, 200, JSON.stringify({ ok: true }), { "Content-Type": "application/json; charset=utf-8" });
    return await handleStatic(request, response);
  } catch (error) {
    send(response, 500, error.message || "Server error", { "Content-Type": "text/plain; charset=utf-8" });
  }
});

function listen(port) {
  server
    .listen(port, "127.0.0.1", () => {
      console.log(`Disease-Gene Product Intelligence Portal running at http://127.0.0.1:${port}/`);
      console.log("GeneCopoeia crawler proxy is available at /api/genecopoeia-page");
      console.log("GeneCopoeia MHTML capture saving is available at /api/save-genecopoeia-mhtml");
      console.log("GeneCopoeia saved MHTML captures are available at /api/genecopoeia-mhtml-captures");
    })
    .once("error", (error) => {
      if (error.code === "EADDRINUSE") return listen(port + 1);
      throw error;
    });
}

listen(START_PORT);

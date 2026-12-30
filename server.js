// SOUTHCOM Conflict Monitor: a small web server for running this at home.
// It collects new data every 30 minutes (see collect.js) and serves the public folder.
const http = require("http"), fs = require("fs"), path = require("path"), { update, log } = require("./collect.js");
const PORT = +process.env.PORT || 8080, HOST = process.env.HOST || "127.0.0.1", EVERY = 30 * 60e3, PUB = path.join(__dirname, "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json" };
// Read-only: only the page's own files and the latest data can be fetched.
const FILES = new Set([...fs.readdirSync(PUB).filter(f => TYPES[path.extname(f)]), "data/latest.json"]);
http.createServer((q, r) => {
  const send = (c, t, b) => { r.writeHead(c, { "content-type": t, "cache-control": "no-cache", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" }); r.end(q.method === "HEAD" ? undefined : b); };
  if (q.method !== "GET" && q.method !== "HEAD") return send(405, "text/plain", "Read only");
  const p = q.url.split("?")[0], f = p === "/" ? "index.html" : p.slice(1);
  if (!FILES.has(f)) return send(404, "text/plain", "Not found");
  fs.readFile(path.join(PUB, f), (e, b) => e ? send(404, "text/plain", "Not ready yet") : send(200, TYPES[path.extname(f)], b));
}).on("error", e => { console.error(e.code === "EADDRINUSE" ? `Port ${PORT} is in use. The monitor may already be running.` : e.message); process.exit(1); })
  .listen(PORT, HOST, () => { log(`Open http://localhost:${PORT} on this computer. Leave this window open.`); (async function loop() { try { await update(); } catch (e) { log("update failed:", e.message); } setTimeout(loop, EVERY); })(); });

// SOUTHCOM Conflict Monitor: a small web server with its own news updater.
// Needs Node 18 or newer. No other packages, accounts or keys.
const http = require("http"), fs = require("fs"), path = require("path");
const PORT = +process.env.PORT || 8080, HOST = process.env.HOST || "127.0.0.1";
const NEWS_EVERY = 10 * 60e3, AIR_EVERY = 20e3, KEEP_DAYS = 30, DAY = 864e5;
const PUB = path.join(__dirname, "public"), STORE = path.join(__dirname, "events.json");
const log = (...a) => console.log(new Date().toISOString().slice(0, 19) + "Z", ...a);

// ---- what to search for ----
const QUERIES = ["Cuba US military strike when:2d", "Cuba Havana when:1d", "Guantanamo Bay when:3d", "SOUTHCOM OR \"Southern Command\" when:7d", "\"boat strike\" OR \"drug boat\" Caribbean OR Pacific when:7d", "Venezuela military OR Rodríguez OR oil when:3d", "Haiti gangs OR police OR displaced when:3d", "Colombia ELN OR FARC OR drone when:5d", "Ecuador gangs OR military when:5d", "Panama OR Honduras US troops when:7d", "Cuba blackout OR fuel OR humanitarian when:3d"];
// Only these outlets are used. Add a domain to include another.
const OUTLETS = new Set("apnews.com reuters.com afp.com bbc.com bbc.co.uk theguardian.com nytimes.com washingtonpost.com wsj.com npr.org pbs.org cnn.com cbsnews.com abcnews.com abcnews.go.com nbcnews.com politico.com axios.com thehill.com usatoday.com bloomberg.com cnbc.com ft.com aljazeera.com france24.com dw.com rfi.fr voanews.com upi.com time.com newsweek.com theintercept.com cfr.org csis.org wola.org usni.org news.usni.org defensescoop.com stripes.com militarytimes.com marinecorpstimes.com navytimes.com airforcetimes.com armytimes.com defensenews.com defenseone.com breakingdefense.com twz.com theaviationist.com military.com taskandpurpose.com southcom.mil war.gov navy.mil state.gov un.org news.un.org reliefweb.int miamiherald.com local10.com nbcmiami.com wsvn.com wlrn.org sun-sentinel.com insightcrime.org colombiareports.com colombiaone.com thecitypaperbogota.com haitiantimes.com jamaicaobserver.com jamaica-gleaner.com caymancompass.com mercopress.com ticotimes.net riotimesonline.com latintimes.com buenosairesherald.com havanatimes.org translatingcuba.com 14ymedio.com eltoque.com cibercuba.com caracaschronicles.com venezuelanalysis.com".split(" "));

// ---- place, category and severity rules, applied to the headline ----
const PLACES = [
  [/little havana|miami|south florida/i, "Miami, Florida", 25.77, -80.19, "site"],
  [/guant[aá]namo/i, "Guantánamo Bay", 19.91, -75.13, "site"], [/havana/i, "Havana, Cuba", 23.13, -82.34, "site"],
  [/port-au-prince/i, "Port-au-Prince, Haiti", 18.54, -72.34, "site"], [/carrefour/i, "Carrefour, Haiti", 18.54, -72.4, "site"],
  [/caracas/i, "Caracas, Venezuela", 10.48, -66.9, "site"], [/bogot[aá]/i, "Bogotá, Colombia", 4.71, -74.07, "site"],
  [/catatumbo/i, "Catatumbo, Colombia", 8.4, -73.1, "area"], [/guayaquil/i, "Guayaquil, Ecuador", -2.19, -79.89, "site"],
  [/(boat|vessel).*(eastern )?pacific|pacific.*(boat|vessel)/i, "Eastern Pacific", 9.5, -91, "area"],
  [/drug[- ]boat|boat strike|go-fast|drug.*(boat|vessel)|(boat|vessel).*(drug|traffick|narco)/i, "Caribbean Sea", 14.6, -73.5, "area"],
  [/(strikes?|attacks?|bomb\w*|raid)( \w+)? (on|against|in|of) cuba|strikes? cuba/i, "Cuba", 21.9, -79.2, "area"],
  [/haiti/i, "Haiti", 18.9, -72.3, "area"], [/venezuela|maduro|delcy/i, "Venezuela", 7.5, -66.2, "area"],
  [/colombia|\bELN\b|\bFARC\b/i, "Colombia", 4.6, -74.1, "area"], [/ecuador/i, "Ecuador", -1.8, -79.5, "area"],
  [/panama/i, "Panama", 8.6, -80, "area"], [/hondura/i, "Honduras", 14.8, -86.6, "area"], [/el salvador|salvadoran/i, "El Salvador", 13.7, -89, "area"],
  [/guatemala/i, "Guatemala", 15.5, -90.3, "area"], [/nicaragua/i, "Nicaragua", 12.9, -85, "area"], [/trinidad/i, "Trinidad and Tobago", 10.5, -61.3, "area"],
  [/puerto rico/i, "Puerto Rico", 18.2, -66.4, "area"], [/dominican republic/i, "Dominican Republic", 18.9, -70.3, "area"], [/jamaica/i, "Jamaica", 18.1, -77.3, "area"],
  [/guyana/i, "Guyana", 5, -59, "area"], [/\bperu/i, "Peru", -9.5, -75, "area"], [/bolivia/i, "Bolivia", -16.7, -64.7, "area"],
  [/cuba/i, "Cuba", 21.9, -79.2, "area"], [/southcom|southern command/i, "SOUTHCOM HQ, Doral", 25.8, -80.37, "site"], [/caribbean/i, "Caribbean Sea", 14.6, -73.5, "area"]];
const SKIP = /sport|baseball|football|soccer|world cup|recipe|travel guide|horoscope|box office|concert|festival|music video|lottery|newsletter|crossword|obituar/i;
const SOFT = /opinion|editorial|key moments|seen and heard|inside |discusses|what comes next|analysis|explain|what to know|what we know|timeline|history|photos|watch:|why |how |could |fact check|podcast|\?/i;
const KILL = /kill|dead|death|massacre|died/i;
const RULES = [
  ["boat", /drug[- ]boat|boat strike|go-fast|(strike|struck|kill).*(boat|vessel)|(boat|vessel).*(strike|struck|kill)/i, 6],
  ["humanitarian", /humanitarian|blackout|fuel shortage|hunger|famine|displac|refugee|migra|deport|hospital|health|aid\b|flood|earthquake|quake|hurricane|landslide|evacuat|flights? cancel/i, 5],
  ["armed", /\bgangs?\b|cartel|\bELN\b|\bFARC\b|guerrilla|rebel|narco|traffick|kidnap|hostage|dissident/i, 5],
  ["posture", /deploy|troops|marines|warship|destroyer|carrier|navy|naval|exercise|drills|\bbase\b|build-?up|airspace|\bFAA\b|bomber|tanker aircraft|reinforc|coast guard|southcom|southern command|special forces/i, 5],
  ["strike", /air ?strike|strikes? (on|against|in|hit|cuba|venezuela)|\battack|\bbomb|missile|explosion|raid|drone/i, 7],
  ["diplomatic", /diploma|sanction|embass|\bU\.?N\b|security council|congress|senate|talks|negotiat|condemn|minister|president|treaty|election|blockade|embargo|tariff|court|trump|rubio|hegseth|lawmaker|protest|\boil\b/i, 4]];
function classify(title) {
  if (SKIP.test(title)) return null;
  const pl = PLACES.find(p => p[0].test(title)); if (!pl) return null;
  let r = RULES.find(r => r[1].test(title)); if (!r) return null;
  // Reaction to an attack is diplomacy, not another attack.
  if (/^(strike|posture)$/.test(r[0]) && /condemn|react|respon[ds]|applaud|celebrat|concern|rally|critici|cheer|illegal|warn|urge|law|congress|senate|lawmaker|calls? for|says|stocks|oil price|market/i.test(title) && !KILL.test(title)) r = ["diplomatic", 0, 5];
  let s = r[2]; if (KILL.test(title)) s += 2; if (/\b(dozens|hundreds|[2-9]\d|\d{3,})\b[^.]*\b(kill|dead|die)|(kill|dead|die)\w*[^.]*\b(dozens|hundreds)\b/i.test(title)) s += 1;
  if (r[0] === "strike" && /\b(U\.?S\.?|american|trump|cuban?)\b/i.test(title)) s += 1;
  if (/severs?|expel|ultimatum|imminent|state of emergency/i.test(title)) s += 2;
  if (SOFT.test(title)) s = Math.min(s - 2, 5);
  return { cat: r[0], sev: Math.max(1, Math.min(9, s)), place: pl[1], lat: pl[2], lon: pl[3], acc: pl[4] };
}

// ---- news ----
let events = [], status = { checked: 0, ok: 0, total: QUERIES.length };
try { events = JSON.parse(fs.readFileSync(STORE, "utf8")); } catch { }
const ents = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ents[n] ?? m).trim();
const words = t => new Set(t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(w => w.length > 3));
const same = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n / Math.max(1, Math.min(a.size, b.size)) > .8; };
const get = (u, ms = 20e3) => fetch(u, { signal: AbortSignal.timeout(ms), headers: { "user-agent": "southcom-monitor/1.0" } }).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r; });
async function news() {
  const now = Date.now(); let ok = 0, added = 0; const seen = events.map(e => ({ e, w: words(e.title) })), urls = new Set(events.map(e => e.url));
  for (const q of QUERIES) {
    try {
      const x = await (await get("https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=" + encodeURIComponent(q))).text();
      if (!x.includes("<rss")) throw new Error("not a feed"); ok++;
      for (const [, it] of x.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
        const tag = t => dec((it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [, ""])[1]);
        let host = ""; try { host = new URL((it.match(/<source url="([^"]+)"/) || [])[1]).hostname.replace(/^(www|edition|amp)\./, ""); } catch { }
        const t = Date.parse(tag("pubDate")), url = tag("link"), src = tag("source"); let title = tag("title");
        if (title.endsWith(" - " + src)) title = title.slice(0, -src.length - 3);
        if (!OUTLETS.has(host) || !(t <= now + 6e5) || t < now - KEEP_DAYS * DAY || !url.startsWith("https://") || urls.has(url)) continue;
        const c = classify(title); if (!c) continue;
        const w = words(title); if (seen.some(s => Math.abs(Date.parse(s.e.d) - t) < 2 * DAY && same(w, s.w))) continue;
        const e = { d: new Date(t).toISOString().slice(0, 16) + "Z", ...c, src: src.split(" - ")[0], title, sum: "", url, host };
        events.push(e); urls.add(url); seen.push({ e, w }); added++;
      }
    } catch (e) { log("news query failed:", q, "-", e.message); }
    await new Promise(r => setTimeout(r, 1500));
  }
  events = events.filter(e => Date.parse(e.d) > now - KEEP_DAYS * DAY).sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 1500);
  status = { checked: ok ? Date.now() : status.checked, ok, total: QUERIES.length };
  try { fs.writeFileSync(STORE + ".tmp", JSON.stringify(events)); fs.renameSync(STORE + ".tmp", STORE); } catch (e) { log("could not save:", e.message); }
  log(`news: ${added} new, ${events.length} kept, ${ok}/${QUERIES.length} searches worked`);
}

// ---- aircraft: fetched only while someone is looking ----
let air = { at: 0, list: [], error: null }, airJob = null;
function aircraft() {
  if (Date.now() - air.at < (air.error ? 3 * 60e3 : AIR_EVERY)) return Promise.resolve(air);
  return airJob ||= (async () => {
    try {
      const j = await (await get("https://api.adsb.lol/v2/lat/22.6/lon/-80.5/dist/250", 10e3)).json();
      air = { at: Date.now(), error: null, list: (j.ac || []).filter(a => Number.isFinite(a.lat) && Number.isFinite(a.lon)).map(a => ({ id: a.hex, call: (a.flight || a.r || a.hex || "").trim(), type: a.t || "", lat: a.lat, lon: a.lon, alt: a.alt_baro, kt: a.gs, dir: a.track, mil: !!((a.dbFlags | 0) & 1) })) };
    } catch (e) { air = { ...air, at: Date.now(), list: [], error: e.message === "HTTP 429" ? "The aircraft feed is limiting requests. Trying again in a few minutes." : "The aircraft feed isn't responding. Trying again in a few minutes." }; log("aircraft:", e.message); }
    airJob = null; return air;
  })();
}

// ---- web server: read-only, serves the listed files and two data addresses ----
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json" };
const FILES = new Set(fs.readdirSync(PUB));
http.createServer(async (q, r) => {
  const send = (c, t, b, cache = "no-store") => { r.writeHead(c, { "content-type": t, "cache-control": cache, "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" }); r.end(q.method === "HEAD" ? undefined : b); };
  try {
    if (q.method !== "GET" && q.method !== "HEAD") return send(405, "text/plain", "Read only");
    const p = q.url.split("?")[0];
    if (p === "/api/data") return send(200, TYPES[".json"], JSON.stringify({ events, ...status }));
    if (p === "/api/aircraft") return send(200, TYPES[".json"], JSON.stringify(await aircraft()));
    const f = p === "/" ? "index.html" : p.slice(1);
    if (!FILES.has(f)) return send(404, "text/plain", "Not found");
    send(200, TYPES[path.extname(f)] || "application/octet-stream", fs.readFileSync(path.join(PUB, f)), "no-cache");
  } catch { send(500, "text/plain", "Error"); }
}).on("error", e => { console.error(e.code === "EADDRINUSE" ? `Port ${PORT} is in use. The monitor may already be running.` : e.message); process.exit(1); })
  .listen(PORT, HOST, () => { log(`Open http://localhost:${PORT} on this computer. Leave this window open.`); (async function loop() { try { await news(); } catch (e) { log("news:", e.message); } setTimeout(loop, NEWS_EVERY); })(); });

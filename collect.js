// Collects news, aircraft and shipping, works out the analysis, and writes public/data/.
// Run once with "node collect.js" (GitHub does this) or repeatedly from server.js.
// Needs Node 18 or newer. No other packages.
const fs = require("fs"), path = require("path");
const KEEP_DAYS = 30, DAY = 864e5, HOUR = 36e5;
const PUB = path.join(__dirname, "public"), OUT = path.join(PUB, "data");
const log = (...a) => console.log(new Date().toISOString().slice(0, 19) + "Z", ...a);
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8")); } catch { return d; } };
const write = (f, x) => { const p = path.join(OUT, f); fs.writeFileSync(p + ".tmp", JSON.stringify(x)); fs.renameSync(p + ".tmp", p); };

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
const ents = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ents[n] ?? m).trim();
const words = t => new Set(t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(w => w.length > 3));
const same = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n / Math.max(1, Math.min(a.size, b.size)) > .8; };
const get = (u, ms = 20e3, agent = "southcom-monitor/1.0") => fetch(u, { signal: AbortSignal.timeout(ms), headers: { "user-agent": agent } }).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r; });
async function news(events) {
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
  log(`news: ${added} new, ${events.length} kept, ${ok}/${QUERIES.length} searches worked`);
  return { events, ok, total: QUERIES.length };
}

// ---- comparing with what is usual ----
// "Usual" is the median of earlier samples within 2 hours of the same time of day, from at least 5 other days.
const median = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
function usual(hist, key, now) {
  const near = hist.filter(h => now - h.t > 12 * HOUR && typeof h[key] === "number" && Math.abs(((h.t - now) % DAY + DAY * 1.5) % DAY - DAY / 2) <= 2 * HOUR);
  const days = new Set(near.map(h => Math.round((now - h.t) / DAY))).size;
  return days < 5 ? { days } : { days, v: median(near.map(h => h[key])) };
}
function compare(name, n, u) {
  if (u.v === undefined) return { level: "learning", text: `${name}: ${n}. No usual level yet (${u.days} of 5 days collected).` };
  const up = n >= u.v * 1.5 && n - u.v >= 3, down = n <= u.v * .5 && u.v - n >= 3;
  return { level: up || down ? "watch" : "normal", text: `${name}: ${n}, ${up ? "well above" : down ? "well below" : "close to"} the usual ${Math.round(u.v)} for this time of day.` };
}
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// ---- aircraft ----
// Each request covers at most 250 NM around a point. adsb.lol allows 500 requests a day,
// so one update makes 8: these seven areas and the military list.
const AREAS = [["Cuba and Florida Straits", 22.6, -80.5], ["Dominican Republic and Puerto Rico", 18.6, -68.8], ["Eastern Caribbean", 14.2, -61.2], ["Venezuela", 9.8, -66.5], ["Colombia and Panama", 7.5, -76], ["Yucatán and Central America", 17, -89], ["Central Mexico", 19.8, -99.5]];
const AIR_FEEDS = [
  { name: "adsb.lol", near: (a, o) => `https://api.adsb.lol/v2/lat/${a}/lon/${o}/dist/250`, mil: "https://api.adsb.lol/v2/mil" },
  { name: "airplanes.live", near: (a, o) => `https://api.airplanes.live/v2/point/${a}/${o}/250`, mil: "https://api.airplanes.live/v2/mil" },
  { name: "adsb.fi", near: (a, o) => `https://opendata.adsb.fi/api/v3/lat/${a}/lon/${o}/dist/250`, mil: "https://opendata.adsb.fi/api/v2/mil" }];
const ROLES = [["tanker", /^(K35|KC|K46|A332M|KDC)/], ["surveillance", /^(P8|P3|R135|E3|E6|E8|E2|Q4|Q9|U2|RC|C12|B350|DHC?8)/], ["transport", /^(C17|C5|C30J|C130|A400|C27|C40)/], ["helicopter or tiltrotor", /^(H60|H47|H53|V22|S70|UH|MH|B06|EC)/], ["fighter or attack", /^(F\d|A10|AV8)/]];
const US_AIRLINE = /^(AAL|DAL|UAL|SWA|JBU|NKS|FFT|ASA|ENY|SKW|JIA|FDX|UPS|GTI)\d/;
const nmFromCuba = a => { const r = Math.PI / 180, x = Math.sin((a.lat - 22.6) * r / 2) ** 2 + Math.cos(22.6 * r) * Math.cos(a.lat * r) * Math.sin((a.lon + 80.5) * r / 2) ** 2; return 6880.13 * Math.asin(Math.sqrt(x)); };
let cubaRings = null;
function overCuba(lon, lat) {
  cubaRings ||= JSON.parse(fs.readFileSync(path.join(PUB, "geo.json"), "utf8")).features.find(f => f.properties.name === "Cuba").geometry.coordinates.map(p => p[0]);
  return cubaRings.some(r => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > lat) !== (r[j][1] > lat) && lon < (r[j][0] - r[i][0]) * (lat - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; });
}
async function aircraft(hist, now) {
  const tidy = a => ({ id: String(a.hex || ""), call: String(a.flight || a.r || a.hex || "").trim().slice(0, 12), type: String(a.t || "").slice(0, 8), lat: +a.lat.toFixed(3), lon: +a.lon.toFixed(3), alt: a.alt_baro === "ground" ? "ground" : Number.isFinite(a.alt_baro) ? a.alt_baro : null, kt: Math.round(+a.gs || 0), dir: Math.round(+a.track || 0), mil: !!((a.dbFlags | 0) & 1), reg: String(a.r || "").slice(0, 12), desc: String(a.desc || "").slice(0, 48), sq: /^\d{4}$/.test(a.squawk) ? a.squawk : "", vr: Number.isFinite(a.baro_rate) ? a.baro_rate : null, age: Math.round(+a.seen_pos || 0) });
  const ok = a => Number.isFinite(a.lat) && Number.isFinite(a.lon) && !(a.seen_pos > 300);
  const errors = [];
  for (const f of AIR_FEEDS) {
    try {
      const load = async u => { const j = await (await get(u)).json(), l = j.ac || j.aircraft; if (!Array.isArray(l)) throw new Error("unexpected answer"); return l.filter(ok).map(tidy); };
      const pause = () => new Promise(r => setTimeout(r, 1500)), near = await load(f.near(AREAS[0][1], AREAS[0][2])); await pause();
      let mil = null; try { mil = (await load(f.mil)).map(a => ({ ...a, mil: true })).filter(a => a.lat > -56 && a.lat < 28 && a.lon > -92 && a.lon < -34); } catch (e) { errors.push(`${f.name} military list: ${e.message}`); }
      const got = [near]; let halt = false;
      for (const [name, lat, lon] of AREAS.slice(1)) {
        if (halt) { got.push(null); continue; }
        await pause();
        try { got.push(await load(f.near(lat, lon))); } catch (e) { got.push(null); halt = /429/.test(e.message); errors.push(`${name}: ${e.message}`); }
      }
      const all = [...new Map([...got.flatMap(l => l || []), ...(mil || [])].map(a => [a.id, a])).values()], nearMil = all.filter(a => a.mil && near.some(n => n.id === a.id));
      const over = near.filter(a => a.alt !== "ground" && overCuba(a.lon, a.lat)), us = over.filter(a => !a.mil && US_AIRLINE.test(a.call));
      const s = { t: now, near: near.length, nearMil: nearMil.length, overCuba: over.length, usOver: us.length, ...(mil ? { mil: mil.length } : {}) };
      const milIds = new Set(all.filter(a => a.mil).map(a => a.id));
      const areas = AREAS.map(([name], i) => { const l = got[i], k = "area" + i; if (!l) return { name, n: null }; s[k] = l.length; return { name, n: l.length, mil: l.filter(a => milIds.has(a.id)).length, usual: usual(hist, k, now).v ?? null }; });
      const role = {}; for (const a of (mil || nearMil)) { const r = (ROLES.find(r => r[1].test(a.type)) || ["other or unknown type"])[0]; (role[r] ||= []).push(a); }
      const notes = [compare("All aircraft within 250 NM of central Cuba", s.near, usual(hist, "near", now)), compare("Military aircraft in that circle", s.nearMil, usual(hist, "nearMil", now))];
      areas.slice(1).forEach((a, i) => { if (a.n === null) return; const c = compare(a.name, a.n, usual(hist, "area" + (i + 1), now)); if (c.level === "watch") notes.push(c); });
      if (mil) notes.push(compare("Military aircraft seen across the SOUTHCOM region", s.mil, usual(hist, "mil", now)));
      const parts = Object.entries(role).sort((a, b) => b[1].length - a[1].length).map(([r, l]) => `${l.length} ${r}`);
      if (parts.length) notes.push({ level: "info", text: `Military types visible: ${parts.join(", ")}.` });
      const isr = [...(role.tanker || []), ...(role.surveillance || [])].filter(a => nmFromCuba(a) <= 400);
      if (isr.length) notes.push({ level: "watch", text: `${plural(isr.length, "tanker or surveillance aircraft").replace(/crafts$/, "craft")} within 400 NM of central Cuba: ${isr.slice(0, 6).map(a => `${a.call || "no callsign"} (${a.type})`).join(", ")}.` });
      notes.push({ level: us.length ? "watch" : "info", text: `Aircraft over Cuban soil: ${over.length}${us.length ? `, including ${us.length} with U.S. airline callsigns` : ", none with a U.S. airline callsign"}.` });
      log(`aircraft: ${all.length} from ${f.name} (${areas.map(a => a.n ?? "failed").join(", ")})`); if (errors.length) log("aircraft problems:", errors.join("; "));
      return { sample: s, out: { at: now, source: f.name, list: all, areas, notes } };
    } catch (e) { errors.push(`${f.name}: ${e.message}`); }
  }
  log("aircraft failed:", errors.join("; "));
  return { out: null };
}

// ---- ships: Open Waters AIS (free for non-commercial use; no key or station) ----
// Some of its sources forbid passing on ship positions, so only counts are ever saved or published.
const LANES = [["Florida Straits", 23.2, 25.2, -83, -79.3], ["Yucatán Channel", 21, 22.6, -87, -84.9], ["Windward Passage", 19.5, 20.6, -74.6, -73.2], ["Mona Passage", 17.8, 18.8, -68.3, -67.2], ["Havana and Mariel approaches", 22.95, 23.6, -83.2, -81.9], ["Panama Canal, Caribbean side", 9.2, 10.2, -80.4, -79.4], ["Off Venezuela and Trinidad", 10, 12.5, -72, -61.5]];
const inLane = (s, l) => s.lat >= l[1] && s.lat <= l[2] && s.lon >= l[3] && s.lon <= l[4];
// Requests without a token are limited to 100 square degrees, so the region is read in tiles.
const TILES = [7, 14, 21].flatMap(a => [-90, -79, -68].map(o => [a, o, a + 7, Math.min(o + 11, -58)]));
// Open Waters requires a contact link. It is sent only to them.
const OW_AGENT = "southcom-monitor/1.0 (https://github.com/alawton1230/southcom-live-conflict-dashboard)";
async function shipping(hist, now) {
  const seen = new Map(), credits = new Set();
  try {
    for (const t of TILES) {
      const j = await (await get(`https://ais.openwaters.io/v1/vessels?bbox=${t}&kind=vessel&type=70-89&max_age=30m`, 30e3, OW_AGENT)).json();
      if (!Array.isArray(j.features)) throw new Error("unexpected answer");
      for (const c of Object.values(j.attribution || {})) credits.add(String(c).slice(0, 400));
      for (const f of j.features) { const [lon, lat] = f.geometry.coordinates, p = f.properties; if (Number.isFinite(lat) && Number.isFinite(lon)) seen.set(p.mmsi, { lat, lon, tanker: p.type >= 80, stopped: p.sog < 1 }); }
      await new Promise(r => setTimeout(r, 1000));
    }
  } catch (e) { log("ships failed:", e.message); return { out: null, message: `Live ship counts aren't available: ${e.message}.` }; }
  const all = [...seen.values()], tankers = all.filter(x => x.tanker), stopped = all.filter(x => x.stopped).length;
  log(`ships: ${all.length} cargo ships and tankers`);
  if (!all.length) return { out: null, message: "No cargo ships or tankers were heard at the last check." };
  const s = { t: now, sea: all.length, tankers: tankers.length };
  const notes = [compare("Cargo ships and tankers heard", s.sea, usual(hist, "sea", now)), compare("Of those, tankers", s.tankers, usual(hist, "tankers", now))];
  const lanes = LANES.map((l, i) => { const x = all.filter(a => inLane(a, l)), k = "lane" + i; s[k] = x.length; const u = usual(hist, k, now), c = compare(l[0], x.length, u); if (c.level === "watch") notes.push(c); return { name: l[0], n: x.length, tankers: x.filter(a => a.tanker).length, stopped: x.filter(a => a.stopped).length, usual: u.v ?? null }; });
  notes.push({ level: "info", text: `${stopped} of ${all.length} are stopped or barely moving, and ${all.length - stopped} are under way.` });
  const busy = [...lanes].sort((a, b) => b.n - a.n)[0]; if (busy.n) notes.push({ level: "info", text: `Busiest watched area: ${busy.name}, with ${plural(busy.n, "ship")}, ${plural(busy.tankers, "tanker")} among them.` });
  const cells = {}; for (const a of all) { const c = [Math.floor(a.lat) + .5, Math.floor(a.lon) + .5], x = cells[c] ||= { lat: c[0], lon: c[1], n: 0, tankers: 0 }; x.n++; if (a.tanker) x.tankers++; }
  return { sample: s, out: { state: "ok", at: now, total: all.length, cells: Object.values(cells), lanes, notes, credits: [...credits] } };
}

// ---- ships: IMF PortWatch daily counts (no key; runs several days behind) ----
const PW = "https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/";
async function portwatch(old, now) {
  // Each part is kept separately for 12 hours, because the service is often over its request limit.
  const since = new Date(now - 130 * DAY).toISOString().slice(0, 10);
  const ask = async (layer, where, fields) => { const j = await (await get(`${PW}${layer}/FeatureServer/0/query?f=json&returnGeometry=false&outFields=${fields}&orderByFields=date+DESC&resultRecordCount=1000&where=${encodeURIComponent(`(${where}) AND date >= DATE '${since}'`)}`, 40e3)).json(); if (j.error) throw new Error([j.error.message, ...(j.error.details || [])].join(" ")); return j.features.map(f => f.attributes); };
  const day = v => typeof v === "number" ? new Date(v).toISOString().slice(0, 10) : String(v).slice(0, 10).replace(/\//g, "-");
  const sum = (rows, name, all, tank) => {
    const by = {}; for (const r of rows) { const d = day(r.date), x = by[d] ||= [0, 0]; x[0] += +r[all] || 0; x[1] += +r[tank] || 0; }
    const ds = Object.keys(by).sort().reverse(); if (ds.length < 35) return null;
    const avg = (l, i) => l.reduce((a, d) => a + by[d][i], 0) / l.length, wk = ds.slice(0, 7), base = ds.slice(7, 91);
    return { name, latest: ds[0], week: avg(wk, 0), base: avg(base, 0), tWeek: avg(wk, 1), tBase: avg(base, 1) };
  };
  const jobs = [["passages", async () => { const c = await ask("Daily_Chokepoints_Data", "portname LIKE '%Panama%' OR portname LIKE '%Windward%' OR portname LIKE '%Mona%' OR portname LIKE '%Yucatan%'", "date,portname,n_total,n_tanker"); return [...new Set(c.map(r => r.portname))].sort().map(n => sum(c.filter(r => r.portname === n), n, "n_total", "n_tanker")); }],
    ...["Cuba", "Venezuela", "Haiti"].map(k => [k, async () => [sum(await ask("Daily_Ports_Data", `country='${k}'`, "date,portcalls,portcalls_tanker"), `${k}, port calls`, "portcalls", "portcalls_tanker")]])];
  const parts = { ...(old?.parts || {}) }; let message = "";
  // One quota is shared by everyone who uses PortWatch, and it asks for 60 seconds between tries.
  let waits = 1;
  for (const [k, run] of jobs) {
    if (parts[k] && now - parts[k].fetched < 12 * HOUR) continue;
    for (;;) {
      try { const l = (await run()).filter(Boolean); if (!l.length) throw new Error("no usable rows"); parts[k] = { fetched: now, list: l }; log(`portwatch ${k}: ${l.length} series to ${l[0].latest}`); break; }
      catch (e) { message = e.message; if (/too many/i.test(message) && waits-- > 0) { await new Promise(r => setTimeout(r, 61e3 + Math.random() * 8e3)); continue; } log(`portwatch ${k} failed:`, message.slice(0, 160)); break; }
    }
  }
  const list = jobs.flatMap(([k]) => parts[k]?.list || []); if (!list.length) return { state: "error", message, parts };
  const notes = list.map(r => { const ch = r.base ? r.week / r.base - 1 : 0, big = Math.abs(ch) >= .25 && Math.abs(r.week - r.base) >= 1; return { level: big ? "watch" : "normal", text: `${r.name}: ${r.week.toFixed(1)} ships a day in the week to ${r.latest}, ${Math.abs(ch) < .05 ? "in line with" : `${Math.round(Math.abs(ch) * 100)}% ${ch > 0 ? "above" : "below"}`} the earlier average of ${r.base.toFixed(1)}.` }; });
  return { state: "ok", list, notes, parts };
}

// ---- one full update ----
async function update() {
  fs.mkdirSync(OUT, { recursive: true }); const now = Date.now(), prev = read("latest.json", {}), hist = read("history.json", { air: [], sea: [] });
  const safe = (p, name) => p.catch(e => { log(name, "failed:", e.message); return null; });
  const [n, a, p, w] = await Promise.all([safe(news(read("events.json", [])), "news"), safe(aircraft(hist.air, now), "aircraft"), safe(shipping(hist.sea, now), "ships"), safe(portwatch(prev.portwatch, now), "portwatch")]);
  for (const [k, r] of [["air", a], ["sea", p]]) { if (r?.sample) hist[k].push(r.sample); hist[k] = hist[k].filter(h => now - h.t < KEEP_DAYS * DAY); }
  if (n) write("events.json", n.events); write("history.json", hist); fs.rmSync(path.join(OUT, "ships.json"), { force: true });
  const short = l => l.filter(h => now - h.t < 7 * DAY);
  write("latest.json", { events: n ? n.events : prev.events || [], checked: n?.ok ? Date.now() : prev.checked || 0, ok: n?.ok || 0, total: QUERIES.length, air: a?.out || (prev.air ? { ...prev.air, stale: true } : null), ships: p?.out || (prev.ships?.state === "ok" ? { ...prev.ships, stale: true } : { state: "error", message: p?.message || "The ship check failed." }), portwatch: w || prev.portwatch || null, history: { air: short(hist.air), sea: short(hist.sea) } });
  return !!(n?.ok || a?.out);
}
module.exports = { update, log, classify, usual, compare };
if (require.main === module) update().then(ok => { if (!ok) { log("Nothing could be collected."); process.exitCode = 1; } });

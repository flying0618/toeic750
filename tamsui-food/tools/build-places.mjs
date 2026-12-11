// 用和網頁一樣的查詢，從 OpenStreetMap（Overpass）下載淡水區店家，存成 places.json
// 資料授權：© OpenStreetMap 貢獻者，ODbL
import fs from "fs";
const src = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
const pick = n => eval(src.match(new RegExp("const " + n + " = (`[^`]*`|\\[[^\\]]*\\]);"))[1]);
const SEL = pick("SEL"), KEEP = pick("KEEP"), OVERPASS = pick("OVERPASS");
const Q = `[out:json][timeout:120];area["boundary"="administrative"]["name"="淡水區"]->.a;(${SEL.replaceAll("X", "area.a")});out center tags qt;`;
let j = null;
for (const u of OVERPASS) {
  try {
    const r = await fetch(u, { method: "POST", body: "data=" + encodeURIComponent(Q), headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "tamsui-food-places-builder" }, signal: AbortSignal.timeout(180000) });
    console.log(u, "HTTP", r.status);
    if (!r.ok) continue;
    const x = await r.json();
    if ((x.elements || []).length >= 50) { j = x; break; }
    console.log(u, "too few elements", (x.elements || []).length);
  } catch (e) { console.log(u, "failed", e.message); }
}
if (!j) { console.error("all Overpass servers failed"); process.exit(1); }
const items = j.elements.map(e => {
  const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, t = e.tags || {};
  if (lat == null || !t.name) return null;
  const tags = {}; for (const k of KEEP) if (t[k]) tags[k] = t[k];
  return { type: e.type, id: e.id, lat: +(+lat).toFixed(6), lon: +(+lon).toFixed(6), tags };
}).filter(Boolean);
const out = { t: j.osm3s?.timestamp_osm_base || new Date().toISOString(), license: "© OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)", items };
fs.writeFileSync(new URL("../places.json", import.meta.url), JSON.stringify(out));
console.log("saved", items.length, "places, OSM data as of", out.t);

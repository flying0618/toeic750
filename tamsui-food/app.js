// 淡水今天吃什麼
// 店家：OpenStreetMap（免費，整個淡水區）｜地圖：Leaflet + OSM 圖磚
// 評分價錢評論照片：Google 地圖（點開或抽到才讀，每日上限在免費額度內）＋本站使用者（Firebase 免費方案）
const CFG = window.TSF_CONFIG || {};
const FB_VER = "12.18.0";

// ---------- 小工具 ----------
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isImg = s => typeof s === "string" && s.startsWith("data:image/");
const isHttps = u => typeof u === "string" && u.startsWith("https://");
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const money = n => "$" + Math.round(n || 0).toLocaleString("zh-TW");
const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2600); };
const setSync = t => $("#sync").textContent = t;
const clean = o => { const r = {}; for (const k in o) if (o[k] !== undefined && k !== "id") r[k] = o[k]; return r; };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function weekStart(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
function distM(a, b) { const R = 6371000, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lon - a.lon) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
const fmtDist = m => m < 1000 ? Math.round(m / 10) * 10 + " 公尺" : (m / 1000).toFixed(1) + " 公里";
const gSearch = s => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s.n + " 淡水");
const gDir = s => s.lat ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}` : gSearch(s);
const starStr = n => "★".repeat(Math.max(0, Math.min(5, Math.round(n || 0)))) + "☆".repeat(5 - Math.max(0, Math.min(5, Math.round(n || 0))));

// ---------- 分類（依 OSM 標籤與店名推估，可能分錯） ----------
// 名稱, 圖示, 顏色, 一般人均價格範圍（我依台灣常見行情估的，不是店家資料）, 是否屬於點心飲料
const CATS = [
  ["小吃", "🍢", "#ffb703", "#fb8500", 40, 120], ["麵食", "🍜", "#e9a23b", "#b0651c", 80, 180], ["便當飯類", "🍱", "#f4a261", "#c4622d", 80, 150],
  ["台菜熱炒", "🥘", "#e63946", "#a4161a", 200, 500], ["海鮮", "🦐", "#219ebc", "#126782", 300, 800], ["中式料理", "🥟", "#d62828", "#7a1010", 120, 300],
  ["日式", "🍣", "#457b9d", "#1d3557", 150, 450], ["韓式", "🌶️", "#ef476f", "#a4133c", 180, 400], ["南洋料理", "🍛", "#06a77d", "#05668d", 150, 300],
  ["美式速食", "🍔", "#f77f00", "#c1121f", 100, 250], ["西式義式", "🍝", "#2a9d8f", "#196c62", 250, 600], ["早餐早午餐", "🥪", "#e0a526", "#b5731a", 60, 250],
  ["火鍋", "🍲", "#c1121f", "#5c0a0a", 250, 600], ["燒烤", "🔥", "#9d0208", "#370617", 300, 700], ["素食", "🥬", "#52b788", "#2d6a4f", 80, 200],
  ["宵夜炸物", "🌙", "#5b6fb6", "#2b2d6e", 60, 150], ["咖啡廳", "☕", "#9c6644", "#583101", 120, 300, 1], ["甜點麵包", "🍰", "#f15bb5", "#9b5de5", 60, 200, 1],
  ["冰品豆花", "🍧", "#4cc9f0", "#4361ee", 40, 100, 1], ["飲料手搖", "🧋", "#bc8a5f", "#6f4518", 40, 80, 1], ["其他", "🍽️", "#8d99ae", "#4a4e69", 100, 300]
].map(([n, e, c1, c2, lo, hi, sn]) => ({ n, e, c1, c2, lo, hi, sn: !!sn }));
const CAT = Object.fromEntries(CATS.map(c => [c.n, c]));
const LEGACY = { "中式台菜": "中式料理", "西式早午餐": "西式義式", "火鍋燒烤": "火鍋", "甜點冰品": "甜點麵包", "宵夜": "宵夜炸物" };
const catOf = c => CAT[c] || CAT[LEGACY[c]] || CAT["其他"];
function guessCat(t) {
  const n = [t.name, t["name:zh"], t["name:en"]].filter(Boolean).join(" "), cu = (t.cuisine || "").toLowerCase(), am = t.amenity || "", sh = t.shop || "";
  const has = re => re.test(n), cuh = re => re.test(cu);
  if (t["diet:vegan"] === "only" || t["diet:vegetarian"] === "only" || cuh(/vegetarian|vegan/) || has(/素食|蔬食|素齋|素菜|蔬菜料理/)) return "素食";
  if (sh === "beverages" || cuh(/bubble_tea|juice|smoothie/) || has(/手搖|珍珠|奶茶|茶飲|紅茶|50嵐|清心|可不可|迷客夏|CoCo|大苑子|萬波|五桐號|得正|麻古|鮮茶道|一沐日|果汁|飲料|茶坊|茶飲|COMEBUY|老虎堂|貢茶/i)) return "飲料手搖";
  if (am === "ice_cream" || cuh(/ice_cream|frozen_yogurt|shaved_ice/) || has(/冰店|冰品|豆花|雪花冰|剉冰|仙草|愛玉|冰淇淋|霜淇淋|杜鵑窩/)) return "冰品豆花";
  if (sh === "bakery" || sh === "pastry" || sh === "confectionery" || cuh(/dessert|cake|donut|crepe|waffle|pastry|bakery|chocolate/) || has(/蛋糕|麵包|烘焙|甜點|鬆餅|布丁|麻糬|餅舖|餅店|可麗|泡芙|手工餅|甜甜圈|Bakery|Cake/i)) return "甜點麵包";
  if (am === "cafe" || sh === "coffee" || cuh(/coffee|cafe/) || has(/咖啡|cafe|café|coffee|珈琲|starbucks|路易莎|85度C/i)) return "咖啡廳";
  if (cuh(/hot_pot|shabu|steamboat/) || has(/火鍋|麻辣鍋|涮涮|小火鍋|鍋物|羊肉爐|薑母鴨|石頭火鍋|臭臭鍋|酸菜白肉|shabu|鴛鴦鍋/i)) return "火鍋";
  if (am === "bbq" || cuh(/barbecue|bbq|grill|yakiniku|yakitori/) || has(/燒肉|燒烤|烤肉|串燒|燒鳥|碳烤|炭烤|居酒屋/)) return "燒烤";
  if (cuh(/korean/) || has(/韓式|韓國|韓食|部隊鍋|拌飯|首爾|辣炒年糕|韓\b/)) return "韓式";
  if (cuh(/thai|vietnamese|indian|malaysian|indonesian|singaporean|burmese|nepalese|asian/) || has(/泰式|泰國|泰味|越南|越式|河粉|印度|南洋|馬來|星馬|印尼|緬甸|打拋|海南雞|咖哩屋/)) return "南洋料理";
  if (cuh(/japanese|sushi|ramen|udon|izakaya|donburi|tonkatsu|soba|takoyaki/) || has(/拉麵|壽司|丼|日式|和食|定食|豬排|日本|章魚燒|鯛魚燒|烏龍麵|蕎麥|咖哩|爭鮮|藏壽司|すし|ラーメン/)) return "日式";
  if (cuh(/burger|fried_chicken|american|hot_dog|pizza/) || has(/漢堡|堡|炸雞|美式|麥當勞|肯德基|摩斯|漢堡王|頂呱呱|丹丹|Subway|拿坡里|達美樂|必勝客|McDonald|KFC|MOS/i)) return "美式速食";
  if (cuh(/breakfast|brunch|sandwich/) || has(/早餐|早午餐|蛋餅|三明治|吐司|美而美|弘爺|麥味登|拉亞|早安|晨間|Brunch/i)) return "早餐早午餐";
  if (cuh(/italian|pasta|steak|french|western|spanish|mexican|european|mediterranean|german|international/) || has(/義大利|義式|披薩|pizza|牛排|排餐|西餐|法式|bistro|餐酒|pasta|燉飯|墨西哥|西班牙|Trattoria/i)) return "西式義式";
  if (has(/雞排|鹹酥雞|鹽酥雞|滷味|炸物|關東煮|宵夜|鴨頭|串串|炸串|地瓜球/)) return "宵夜炸物";
  if (has(/阿給|魚丸|小吃|臭豆腐|腸|粽|肉圓|蚵仔|米糕|碗粿|鐵蛋|魚酥|肉羹|魷魚羹|蝦捲|胡椒餅|蔥油餅|割包|刈包|潤餅|豬血糕|甜不辣|生煎包|水煎包|鹹粥|肉粽|大餅包小餅/)) return "小吃";
  if (cuh(/seafood|fish/) || has(/海鮮|海產|活海|漁港|蟹|蝦|海味|生魚片/)) return "海鮮";
  if (cuh(/noodle|ramen|beef_noodle/) || has(/麵|米粉|粄條|餛飩|抄手|冬粉/)) return "麵食";
  if (cuh(/rice|bento/) || has(/便當|飯|自助餐|快餐|燴|池上|悟饕/)) return "便當飯類";
  if (cuh(/taiwanese/) || has(/熱炒|快炒|台菜|小館|家常|客家|古早味|海產店|食堂/)) return "台菜熱炒";
  if (cuh(/chinese|cantonese|sichuan|dim_sum|dumpling|hunan|shanghai|hong_kong|chongqing/) || has(/港式|燒臘|點心|川味|湘|上海|餃|包子|小籠|鍋貼|眷村|飲茶|川菜|粵菜/)) return "中式料理";
  if (am === "fast_food") return "小吃";
  return "其他";
}
const AREAS = [["老街/捷運站", 25.1695, 121.4410], ["淡江/英專路", 25.1745, 121.4515], ["新市鎮/沙崙", 25.1880, 121.4250], ["紅樹林/竹圍", 25.1420, 121.4620]]; // 我依地圖估的大約中心
function areaOf(lat, lon) { let best = 4, bd = 2000; AREAS.forEach(([, a, b], i) => { const d = distM({ lat, lon }, { lat: a, lon: b }); if (d < bd) { bd = d; best = i; } }); return best; }
const AREA_NAMES = [...AREAS.map(a => a[0]), "其他"];
const CHEERS = ["加油！好運來！", "轉起來～", "今天一定好吃！", "肚子餓了嗎？", "命運之輪啟動！", "衝啊！", "大獎就是你！", "好料的來囉！"];

// ---------- 營業時間（OSM opening_hours 的常見寫法；看不懂的就不判斷） ----------
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], ohCache = new Map();
function parseOH(oh) {
  if (ohCache.has(oh)) return ohCache.get(oh);
  let res = null;
  try {
    if (oh.trim() === "24/7") res = Array(7).fill([[0, 1440]]);
    else {
      const sched = Array(7).fill(null).map(() => []);
      for (let rule of oh.split(";")) {
        rule = rule.trim(); if (!rule || /^PH\b/.test(rule)) continue;
        const m = rule.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?)+)?\s*(.*)$/);
        let days = [0, 1, 2, 3, 4, 5, 6];
        if (m[1]) {
          days = [];
          for (const part of m[1].split(",").filter(Boolean)) { const [a, b] = part.split("-"), ia = DAYS.indexOf(a), ib = b ? DAYS.indexOf(b) : ia; for (let i = ia, k = 0; k < 8; i = (i + 1) % 7, k++) { days.push(i); if (i === ib) break; } }
        }
        const rest = m[2].replace(/,\s*PH.*$/, "").trim();
        if (/^(off|closed)$/i.test(rest)) { days.forEach(i => sched[i] = []); continue; }
        const spans = rest.split(",").map(t => { const x = t.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\+?$/); if (!x) throw 0; return [+x[1] * 60 + +x[2], +x[3] * 60 + +x[4]]; });
        days.forEach(i => sched[i] = spans);
      }
      res = sched;
    }
  } catch (e) { res = null; }
  ohCache.set(oh, res); return res;
}
function openInfo(s, d = new Date()) {
  if (!s.hours) return null;
  const sc = parseOH(s.hours); if (!sc) return null;
  const wd = (d.getDay() + 6) % 7, t = d.getHours() * 60 + d.getMinutes();
  const today = sc[wd], yest = sc[(wd + 6) % 7];
  const open = today.some(([a, b]) => b > a ? t >= a && t < b : t >= a) || yest.some(([a, b]) => b <= a && t < b);
  const fm = x => pad(Math.floor(x / 60) % 24) + ":" + pad(x % 60);
  return { open, today: today.length ? today.map(([a, b]) => fm(a) + "–" + fm(b)).join("、") : "今天公休" };
}

// ---------- 店家資料：OpenStreetMap ----------
const OSM_KEY = "tsfood.osm.v2", OSM_TTL = 3 * 864e5;
try { localStorage.removeItem("tsfood.osm.v1"); } catch (e) { }
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const SEL = `nwr(X)["amenity"~"^(restaurant|fast_food|cafe|food_court|ice_cream|bbq)$"]["name"];nwr(X)["shop"~"^(bakery|pastry|confectionery|deli|tea|coffee|beverages)$"]["name"];`;
const Q_AREA = `[out:json][timeout:90];area["boundary"="administrative"]["name"="淡水區"]->.a;(${SEL.replaceAll("X", "area.a")});out center tags qt;`;
const Q_BBOX = `[out:json][timeout:90];(${SEL.replaceAll("X", "25.13,121.395,25.27,121.53")});out center tags qt;`;
async function overpass(q) {
  let err;
  for (const u of OVERPASS) {
    try {
      const r = await fetch(u, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return (await r.json()).elements || [];
    } catch (e) { err = e; }
  }
  throw err;
}
function toPlace(e) {
  const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
  if (!t.name || lat == null) return null;
  const addr = [t["addr:city"], t["addr:district"], t["addr:street"], t["addr:housenumber"] && t["addr:housenumber"] + "號"].filter(Boolean).join("");
  return { id: e.type[0] + e.id, n: t["name:zh"] || t.name, c: guessCat(t), lat: +lat.toFixed(6), lon: +lon.toFixed(6), a: areaOf(lat, lon), addr, hours: t.opening_hours || "", phone: t.phone || t["contact:phone"] || "", web: t.website || t["contact:website"] || "", cu: t.cuisine || "" };
}
async function loadPlaces() {
  const c = lsGet(OSM_KEY, null);
  if (c && Date.now() - c.t < OSM_TTL && c.items?.length) return { items: c.items, src: "cache" };
  $("#poolinfo").textContent = "下載淡水店家資料中…（第一次要等幾秒）";
  try {
    let els = await overpass(Q_AREA);
    if (els.length < 30) els = await overpass(Q_BBOX);
    const seen = new Set(), items = [];
    for (const e of els) { const p = toPlace(e); if (p && !seen.has(p.n + p.a)) { seen.add(p.n + p.a); items.push(p); } }
    if (!lsSet(OSM_KEY, { t: Date.now(), items })) console.warn("cache full");
    return { items, src: "live" };
  } catch (e) {
    console.error(e);
    if (c?.items?.length) return { items: c.items, src: "stale" };
    return { items: [], src: "fail" };
  }
}
// 下載失敗時的備用清單（淡水美食文章出現過的店，沒有座標）
const BASE = ["老店淡水魚丸|小吃", "福又又|小吃", "淡水老牌阿給|小吃", "好好食廣東腸粉|小吃", "萃年華滷味|宵夜炸物", "半坪屋手工糯米腸|小吃", "淡暮拉麵|日式", "藏室 Hidden Burger|美式速食", "胖達關東煮|宵夜炸物", "圓圓古早味蛋糕|甜點麵包", "朝日夫婦|甜點麵包", "淡水文森食堂|西式義式", "大吉祥香豆富|小吃", "無名手工蒸餃|中式料理", "高記東山鴨頭|宵夜炸物", "淡水滬尾豆花店|冰品豆花", "杜鵑窩冰店|冰品豆花", "海宴新台菜會館|台菜熱炒", "芎經園|台菜熱炒", "磚腳麻辣鍋|火鍋"]
  .map((x, i) => { const [n, c] = x.split("|"); return { id: "b" + i, n, c, a: 4, lat: null, lon: null, addr: "", hours: "" }; });

// ---------- 狀態 ----------
const S = { mode: "local", meals: [], shops: [], hidden: [], groups: [], gid: null, user: null, fb: null, places: [], sum: {} };
{ const x = lsGet("tsfood.v2", {}); S.meals = Array.isArray(x) ? x : x.meals || []; S.shops = x.shops || []; S.hidden = x.hidden || []; }
const saveLocal = () => { if (!lsSet("tsfood.v2", { meals: S.meals, shops: S.shops, hidden: S.hidden })) toast("這台裝置空間不足，照片可能太多"); };
let nick = ""; try { nick = localStorage.getItem("tsfood.nick") || ""; } catch (e) { }
let me = null;   // {lat, lon}
let favs = new Set(lsGet("tsfood.fav", []));
const toggleFav = id => { favs.has(id) ? favs.delete(id) : favs.add(id); lsSet("tsfood.fav", [...favs]); toast(favs.has(id) ? "已加入收藏 ❤️" : "已取消收藏"); renderAll(); };

// ---------- 群組紀錄（Firebase，不用登入） ----------
const api = {
  async putMeal(m, full) {
    if (S.mode === "cloud") {
      const { fs, db } = S.fb;
      if (full) await fs.setDoc(fs.doc(db, "groups", S.gid, "photos", m.id), { data: full, by: m.by });
      if (full === "") await fs.deleteDoc(fs.doc(db, "groups", S.gid, "photos", m.id)).catch(() => { });
      await fs.setDoc(fs.doc(db, "groups", S.gid, "meals", m.id), clean(m));
    } else {
      if (full !== undefined) m.full = full;
      const i = S.meals.findIndex(x => x.id === m.id); if (i >= 0) S.meals[i] = { ...S.meals[i], ...m }; else S.meals.push(m);
      saveLocal(); renderAll();
    }
  },
  async getPhoto(m) {
    if (m.photo) return m.photo;
    if (S.mode !== "cloud") return m.full || m.thumb;
    const { fs, db } = S.fb; const d = await fs.getDoc(fs.doc(db, "groups", S.gid, "photos", m.id));
    return d.exists() ? d.data().data : m.thumb;
  },
  async delMeal(id) {
    if (S.mode === "cloud") { const { fs, db } = S.fb; await fs.deleteDoc(fs.doc(db, "groups", S.gid, "photos", id)).catch(() => { }); await fs.deleteDoc(fs.doc(db, "groups", S.gid, "meals", id)); }
    else { S.meals = S.meals.filter(x => x.id !== id); saveLocal(); renderAll(); }
  },
  async addShop(s) {
    if (S.mode === "cloud") { const { fs, db } = S.fb; await fs.setDoc(fs.doc(db, "groups", S.gid, "shops", s.id), clean(s)); }
    else { S.shops.push(s); saveLocal(); renderAll(); }
  },
  async hide(id) {
    if (S.mode === "cloud") { const { fs, db } = S.fb; await fs.updateDoc(fs.doc(db, "groups", S.gid), { hidden: fs.arrayUnion(id) }); }
    else { S.hidden.push(id); saveLocal(); renderAll(); }
  },
  async unhideAll() {
    if (S.mode === "cloud") { const { fs, db } = S.fb; await fs.updateDoc(fs.doc(db, "groups", S.gid), { hidden: [] }); }
    else { S.hidden = []; saveLocal(); renderAll(); }
  }
};
function localId() {
  let id = ""; try { id = localStorage.getItem("tsfood.uid") || ""; } catch (e) { }
  if (!id) id = "d" + Array.from(crypto.getRandomValues(new Uint8Array(9)), x => x.toString(36).padStart(2, "0")).join("");
  try { localStorage.setItem("tsfood.uid", id); } catch (e) { }
  return id;
}
const knownGids = () => { const a = lsGet("tsfood.gids", []); return Array.isArray(a) ? a : []; };
const saveGids = a => lsSet("tsfood.gids", [...new Set(a)]);
async function initFirebase() {
  if (!CFG.firebase || !CFG.firebase.apiKey) { setSync("本機模式：紀錄只存在這台裝置"); renderGroup(); return; }
  setSync("連線雲端中…");
  try {
    const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
    const [app, fs] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-firestore.js")]);
    S.fb = { db: fs.getFirestore(app.initializeApp(CFG.firebase)), fs };
    S.user = { uid: localId() };
    loadSummaries();
    await startGroups();
  } catch (e) { console.error(e); setSync("雲端載入失敗，暫存本機"); }
}
const gSubs = new Map();
let mUnsub = null, sUnsub = null;
async function startGroups() {
  const { fs, db } = S.fb, uid = S.user.uid;
  const join = new URLSearchParams(location.search).get("g");
  let gids = knownGids();
  if (join && /^[A-Za-z0-9]{10,40}$/.test(join)) {
    const d = await fs.getDoc(fs.doc(db, "groups", join)).catch(() => null);
    if (d && d.exists()) {
      if (!gids.includes(join)) { gids.unshift(join); toast("已加入群組！"); }
      fs.updateDoc(fs.doc(db, "groups", join), { ["memberNames." + uid]: nick || (d.data().memberNames || {})[uid] || "新朋友" }).catch(() => { });
      try { localStorage.setItem("tsfood.gid", join); } catch (e) { }
    } else toast("找不到這個群組，連結可能錯了");
  }
  if (!gids.length) {
    const r = await fs.addDoc(fs.collection(db, "groups"), { name: "我們的吃飯團", owner: uid, memberNames: { [uid]: nick || "我" }, hidden: [], created: Date.now() });
    gids = [r.id]; try { localStorage.setItem("tsfood.gid", r.id); } catch (e) { }
  }
  saveGids(gids); gids.forEach(watchGroup);
  let want = null; try { want = localStorage.getItem("tsfood.gid"); } catch (e) { }
  selectGroup(gids.includes(want) ? want : gids[0]);
}
function watchGroup(gid) {
  if (gSubs.has(gid)) return;
  const { fs, db } = S.fb;
  gSubs.set(gid, fs.onSnapshot(fs.doc(db, "groups", gid), d => {
    S.groups = S.groups.filter(g => g.id !== gid);
    if (d.exists()) S.groups.push({ id: gid, ...d.data() });
    S.groups.sort((a, b) => knownGids().indexOf(a.id) - knownGids().indexOf(b.id));
    if (gid === S.gid) { S.hidden = [...((d.exists() && d.data().hidden) || [])]; setSyncName(); renderAll(); }
    renderGroup();
  }, e => console.error(e)));
}
function setSyncName() { const g = S.groups.find(x => x.id === S.gid); setSync("☁️ 已雲端備份・目前群組：" + (g ? g.name : "")); }
function selectGroup(gid) {
  const { fs, db } = S.fb;
  if (mUnsub) mUnsub(); if (sUnsub) sUnsub();
  S.gid = gid; S.mode = "cloud"; S.meals = []; S.shops = [];
  const g = S.groups.find(x => x.id === gid); S.hidden = [...((g && g.hidden) || [])];
  try { localStorage.setItem("tsfood.gid", gid); } catch (e) { }
  history.replaceState(null, "", location.pathname + "?g=" + gid + location.hash);
  mUnsub = fs.onSnapshot(fs.collection(db, "groups", gid, "meals"), snap => { S.meals = snap.docs.map(d => ({ ...d.data(), id: d.id })); setSyncName(); renderAll(); }, e => { console.error(e); setSync("讀取紀錄失敗"); });
  sUnsub = fs.onSnapshot(fs.collection(db, "groups", gid, "shops"), snap => { S.shops = snap.docs.map(d => ({ ...d.data(), id: d.id })); renderAll(); }, e => console.error(e));
  renderGroup(); renderAll();
}
function offerUpload() {
  const x = lsGet("tsfood.v2", {}), local = Array.isArray(x) ? x : x.meals || [];
  const el = $("#uploadlocal"); if (!el || S.mode !== "cloud") return;
  el.innerHTML = local.length ? `<button class="btn sm">把這台裝置的 ${local.length} 筆舊紀錄上傳到群組</button>` : "";
  el.onclick = async () => {
    el.textContent = "上傳中…";
    for (const m of local) { try { const { full, ...rest } = m; await api.putMeal({ ...rest, by: S.user.uid, byName: m.byName || nick }, full || undefined); } catch (e) { } }
    lsSet("tsfood.v2", { meals: [], shops: [], hidden: [] }); el.textContent = ""; toast("上傳完成");
  };
}
function renderGroup() {
  const p = $("#grouppanel");
  const nickHTML = `<label class="lab">你的暱稱<input id="nick" value="${esc(nick)}" maxlength="20" placeholder="例如：小明" style="max-width:280px"></label>`;
  const hid = S.hidden.length ? `<div class="panel"><b>已隱藏 ${S.hidden.length} 家店</b><span class="note">（按過「不想再抽」或回報歇業的）</span> <button class="btn ghost sm" id="unhide">全部恢復</button></div>` : "";
  const favHTML = `<div class="panel"><b>❤️ 我的收藏 ${favs.size} 家</b><p class="note" style="margin:4px 0 0">收藏只存在這台裝置。轉盤上方選「❤️ 收藏」就只轉收藏的店。</p></div>`;
  if (!S.fb || !S.user) { p.innerHTML = `<p class="note">${S.fb ? "連線中…" : "雲端功能沒有設定，紀錄只存在這台裝置。"}</p>` + nickHTML + favHTML + hid; bindNick(); return; }
  const link = g => location.origin + location.pathname + "?g=" + g.id;
  p.innerHTML = nickHTML + `<p class="note">不用註冊。把群組連結傳到 LINE，大家點開就記在同一本帳；換手機點同一個連結就回來了。<b>請把連結存好。</b></p><div id="uploadlocal"></div>` +
    S.groups.map(g => `<div class="grp"><div><b>${esc(g.name)}</b>${g.id === S.gid ? ' <span class="tag g">目前</span>' : ""}<div class="note">${Object.keys(g.memberNames || {}).length} 人：${Object.values(g.memberNames || {}).map(esc).join("、")}</div><div class="note" style="overflow-wrap:anywhere">${esc(link(g))}</div></div>
    <div class="row"><button class="btn sm" data-inv="${esc(g.id)}">複製群組連結</button>${g.id !== S.gid ? `<button class="btn ghost sm" data-sel="${esc(g.id)}">切換</button>` : ""}<button class="btn ghost sm" data-ren="${esc(g.id)}">改名</button></div></div>`).join("") +
    `<div class="row" style="margin-top:14px"><input id="gname" placeholder="群組名稱，例如：公司午餐團" maxlength="40" style="max-width:280px"><button class="btn red" id="gnew">建立新群組</button></div>
    <p class="note">只有拿到連結的人看得到群組紀錄和照片，所以只傳給自己人。</p>` + favHTML + hid;
  bindNick(); offerUpload();
}
function bindNick() { const i = $("#nick"); if (i) i.onchange = () => { setNick(i.value.trim()); toast("暱稱已更新"); }; }
function setNick(v) {
  if (!v || v === nick) return; nick = v; try { localStorage.setItem("tsfood.nick", nick); } catch (e) { }
  if (S.mode === "cloud") { const { fs, db } = S.fb; fs.updateDoc(fs.doc(db, "groups", S.gid), { ["memberNames." + S.user.uid]: nick }).catch(() => { }); }
}
$("#grouppanel").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "unhide") { try { await api.unhideAll(); toast("已全部恢復"); } catch (err) { toast("恢復失敗"); } return; }
  if (!S.fb) return;
  const { fs, db } = S.fb, u = S.user;
  try {
    if (b.id === "gnew") {
      const n = $("#gname").value.trim(); if (!n) { toast("先取個群組名稱"); return; }
      const r = await fs.addDoc(fs.collection(db, "groups"), { name: n, owner: u.uid, memberNames: { [u.uid]: nick || "我" }, hidden: [], created: Date.now() });
      saveGids([r.id, ...knownGids()]); watchGroup(r.id); selectGroup(r.id); toast("建立好了，複製連結給大家吧");
    }
    if (b.dataset.inv) { try { await navigator.clipboard.writeText(location.origin + location.pathname + "?g=" + b.dataset.inv); toast("已複製群組連結"); } catch (err) { toast("請長按上面的連結手動複製"); } }
    if (b.dataset.sel) selectGroup(b.dataset.sel);
    if (b.dataset.ren) { const n = $("#gname").value.trim(); if (!n) { toast("先在下方輸入新名稱，再按改名"); return; } await fs.updateDoc(fs.doc(db, "groups", b.dataset.ren), { name: n }); toast("已改名"); }
  } catch (err) { console.error(err); toast("操作失敗：" + (err.code || err.message)); }
});

// ---------- 站內公開評分：所有使用者一起累積 ----------
const SUM_KEY = "tsfood.sum.v1";
async function loadSummaries(force) {
  const c = lsGet(SUM_KEY, null);
  if (!force && c && Date.now() - c.t < 10 * 60e3) { S.sum = c.d; renderAll(); return; }
  try {
    const { fs, db } = S.fb; const snap = await fs.getDocs(fs.collection(db, "places"));
    const d = {}; snap.docs.forEach(x => { d[x.id] = x.data(); });
    S.sum = d; lsSet(SUM_KEY, { t: Date.now(), d }); renderAll();
  } catch (e) { console.error(e); if (c) { S.sum = c.d; renderAll(); } }
}
const stat = s => {
  const x = S.sum[s.id] || {}, n = x.n || 0;
  return { n, avg: n ? x.sum / n : 0, price: x.pn ? x.psum / x.pn : 0, pn: x.pn || 0, cover: isImg(x.cover) ? x.cover : "", closed: x.closed || 0 };
};
async function publishReview(s, m, thumb, full) {
  if (S.mode !== "cloud" || !m.star) return;
  const { fs, db } = S.fb, rid = "r" + Date.now() + (Math.random() * 1e4 | 0);
  const b = fs.writeBatch(db);
  b.set(fs.doc(db, "places", s.id, "reviews", rid), { star: m.star, cost: m.cost, text: m.note.slice(0, 300), thumb: thumb || "", name: (nick || "匿名").slice(0, 20), type: m.type, at: Date.now() });
  if (full) b.set(fs.doc(db, "places", s.id, "photos", rid), { data: full });
  const up = { name: s.n.slice(0, 80), n: fs.increment(1), sum: fs.increment(m.star) };
  if (m.cost > 0) { up.pn = fs.increment(1); up.psum = fs.increment(Math.min(20000, m.cost)); }
  if (thumb) up.cover = await shrinkData(thumb, 240, 12000);
  b.set(fs.doc(db, "places", s.id), up, { merge: true });
  await b.commit();
  loadSummaries(true);
}
async function reportClosed(s) {
  if (!S.fb) return;
  const { fs, db } = S.fb;
  await fs.setDoc(fs.doc(db, "places", s.id), { closed: fs.increment(1), name: s.n.slice(0, 80) }, { merge: true });
  loadSummaries(true);
}

// ---------- Google 地圖即時資料（有金鑰才用；每日用量上限設在免費額度內） ----------
// 依 Google 條款，評分、評論、照片不能存起來，只放在這次開啟頁面的記憶體裡。
let gLib = null, gLoading = null, gOut = false;
const gMem = new Map(), gImgs = new Map();
function loadGoogle() {
  if (!CFG.mapsKey) return Promise.resolve(null);
  if (gLoading) return gLoading;
  gLoading = new Promise(res => {
    window.__tsfMaps = async () => { try { gLib = await google.maps.importLibrary("places"); res(gLib); } catch (e) { res(null); } };
    window.gm_authFailure = () => { gLib = null; res(null); };
    const sc = document.createElement("script");
    sc.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(CFG.mapsKey)}&v=weekly&language=zh-TW&region=TW&loading=async&callback=__tsfMaps`;
    sc.async = true; sc.onerror = () => res(null); document.head.appendChild(sc);
  });
  return gLoading;
}
// 這些欄位都在同一個計費等級裡，多要不會多收費
const G_BASE = ["id", "displayName", "rating", "userRatingCount", "priceLevel", "businessStatus", "googleMapsURI", "formattedAddress", "location", "reviews", "photos"];
const G_FULL = [...G_BASE, "priceRange", "googleMapsLinks", "nationalPhoneNumber", "regularOpeningHours", "websiteURI"];
const isQuota = e => /RESOURCE_EXHAUSTED|quota|429/i.test(String(e && (e.message || e)));
async function googleInfo(s) {
  if (gMem.has(s.id)) return gMem.get(s.id);
  if (gOut) return { err: "quota" };
  const lib = await loadGoogle(); if (!lib) return { err: "off" };
  const req = { textQuery: s.n + (s.lat ? "" : " 淡水"), language: "zh-TW", region: "tw", maxResultCount: 1 };
  if (s.lat) req.locationBias = { center: { lat: s.lat, lng: s.lon }, radius: 300 };
  let places;
  try { ({ places } = await lib.Place.searchByText({ ...req, fields: G_FULL })); }
  catch (e) {
    if (isQuota(e)) { gOut = true; return { err: "quota" }; }
    try { ({ places } = await lib.Place.searchByText({ ...req, fields: G_BASE })); }
    catch (e2) { console.error(e2); if (isQuota(e2)) { gOut = true; return { err: "quota" }; } return { err: "fail" }; }
  }
  const p = places && places[0];
  if (!p) { const r = { err: "none" }; gMem.set(s.id, r); return r; }
  const loc = p.location, far = s.lat && loc ? distM({ lat: s.lat, lon: s.lon }, { lat: loc.lat(), lon: loc.lng() }) > 400 : false;
  const links = p.googleMapsLinks || {};
  const r = {
    p, far, photos: p.photos || [], reviews: p.reviews || [],
    url: isHttps(p.googleMapsURI) ? p.googleMapsURI : gSearch(s),
    reviewsUrl: [links.reviewsURI, links.reviewsUri].find(isHttps) || (isHttps(p.googleMapsURI) ? p.googleMapsURI : gSearch(s)),
    photosUrl: [links.photosURI, links.photosUri].find(isHttps) || (isHttps(p.googleMapsURI) ? p.googleMapsURI : gSearch(s))
  };
  const ph = r.photos[0];
  if (ph) { r.img = gPhotoURI(ph); r.imgBy = ((ph.authorAttributions || [])[0]) || null; }
  gMem.set(s.id, r); return r;
}
function gPhotoURI(ph) { try { return ph.__u || (ph.__u = ph.getURI({ maxWidth: 800, maxHeight: 600 })); } catch (e) { return ""; } }
// 同一張 Google 照片只建立一個 <img>，避免重新整理畫面時重複下載（每張照片都算用量）
function gImgEl(id) {
  let el = gImgs.get(id); if (el) return el;
  const g = gMem.get(id); if (!g || !g.img) return null;
  el = new Image(); el.alt = "Google 地圖上的照片"; el.decoding = "async"; el.src = g.img; gImgs.set(id, el); return el;
}
function hydrate(root) { root.querySelectorAll("[data-gimg]").forEach(ph => { const el = gImgEl(ph.dataset.gimg); if (el) ph.replaceWith(el.isConnected ? el.cloneNode() : el); else ph.remove(); }); }
function gPrice(p) {
  const pr = p.priceRange, num = x => x && (x.units != null ? Number(x.units) : null);
  if (pr && (pr.startPrice || pr.endPrice)) { const a = num(pr.startPrice), b = num(pr.endPrice); if (a != null || b != null) return { lo: a ?? b, hi: b ?? a, txt: `$${a ?? ""}${b != null ? "–" + b : "+"}` }; }
  const lv = String(p.priceLevel || ""), m = /VERY_EXPENSIVE/.test(lv) ? [800, 1500, "$$$$"] : /INEXPENSIVE/.test(lv) ? [50, 200, "$"] : /MODERATE/.test(lv) ? [200, 400, "$$"] : /EXPENSIVE/.test(lv) ? [400, 800, "$$$"] : null;
  return m ? { lo: m[0], hi: m[1], txt: m[2] } : null;
}
const gOk = s => { const g = gMem.get(s.id); return g && g.p ? g : null; };

// ---------- 評分、價錢、營業 ----------
function ratingOf(s) {
  const g = gOk(s), st = stat(s);
  if (g && g.p.rating) return { v: g.p.rating, n: g.p.userRatingCount || 0, src: "Google" };
  if (st.n) return { v: st.avg, n: st.n, src: "站內" };
  return null;
}
function priceOf(s) {
  const st = stat(s), g = gOk(s), gp = g && gPrice(g.p);
  if (st.pn) return { v: st.price, txt: `人均約 ${money(st.price)}`, src: "站內" };
  if (gp) return { v: (gp.lo + gp.hi) / 2, txt: gp.txt, src: "Google" };
  const c = catOf(s.c); return { v: (c.lo + c.hi) / 2, txt: `$${c.lo}–${c.hi}`, src: "估" };
}
const priceLv = v => v < 150 ? 1 : v <= 300 ? 2 : 3;
const ratingHTML = s => {
  const r = ratingOf(s);
  if (r) return `<span><span class="stars">★</span> <b>${r.v.toFixed(1)}</b> <span class="mute">(${r.n.toLocaleString("zh-TW")}) ${r.src}</span></span>`;
  return `<span class="mute">${CFG.mapsKey ? "點開看 Google 評分" : "還沒有評分"}</span>`;
};
const priceHTML = s => { const p = priceOf(s); return `<span>${esc(p.txt)}${p.src === "估" ? '<span class="mute">（估）</span>' : ""}</span>`; };
const isClosedG = s => { const g = gOk(s); return g && String(g.p.businessStatus) === "CLOSED_PERMANENTLY"; };

// ---------- 定位 ----------
function locate() {
  return new Promise(res => {
    const info = t => { $("#locinfo").textContent = t; };
    if (!navigator.geolocation) { toast("這個瀏覽器不支援定位"); return res(null); }
    info("定位中…");
    navigator.geolocation.getCurrentPosition(p => {
      me = { lat: p.coords.latitude, lon: p.coords.longitude };
      const far = distM(me, { lat: 25.17, lon: 121.44 }) > 15000;
      info(far ? "不在淡水附近" : "已定位・附近");
      if (far) toast("你目前不在淡水附近，距離會很遠喔");
      else if (!F.near && F.a === null) { F.near = 1000; toast("已定位！先幫你篩 1 公里內的店"); }
      $("#sort").value = "near"; filtersChanged(); showMe(); res(me);
    }, e => { info("開啟定位"); toast(e.code === 1 ? "你拒絕了定位權限，可以到瀏覽器設定打開" : "定位失敗，請到戶外或稍後再試"); res(null); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
}
$("#locbtn").onclick = locate;

// ---------- 篩選 ----------
const F = { meal: "main", c: new Set(), a: null, near: 0, r: 0, p: 0, n: 20, open: false, norep: false, ...lsGet("tsfood.pref", {}) };
F.c = new Set(); if (![10, 20, 30, 40].includes(F.n)) F.n = 20;
const savePref = () => lsSet("tsfood.pref", { meal: F.meal === "fav" ? "main" : F.meal, n: F.n });
function allShops() {
  const base = S.places.length ? S.places : BASE;
  return [...base, ...S.shops.map(s => ({ ...s, u: 1 }))].filter(s => !S.hidden.includes(s.id));
}
const shopById = id => allShops().find(x => x.id === id) || S.places.find(x => x.id === id);
const distOf = s => me && s.lat ? distM(me, s) : 1e9;
function myRating(name) { const r = S.meals.filter(m => m.shop === name && m.star > 0); return r.length ? r.reduce((a, m) => a + m.star, 0) / r.length : 0; }
function passes(s, skipCat) {
  const c = catOf(s.c);
  if (F.meal === "main" && c.sn) return false;
  if (F.meal === "snack" && !c.sn) return false;
  if (F.meal === "fav" && !favs.has(s.id)) return false;
  if (!skipCat && F.c.size && !F.c.has(c.n)) return false;
  if (F.a !== null && s.a !== F.a) return false;
  if (F.near && distOf(s) > F.near) return false;
  if (F.r) { const r = ratingOf(s); if (!r || r.v < F.r) return false; }
  if (F.p && priceLv(priceOf(s).v) !== F.p) return false;
  if (F.open) { const o = openInfo(s); if (!o || !o.open) return false; }
  const st = stat(s); if (st.closed >= 2 && st.closed > st.n) return false;
  if (isClosedG(s)) return false;
  return true;
}
function pool() {
  const ws = ymd(weekStart(new Date())), eaten = F.norep ? new Set(S.meals.filter(m => m.date >= ws).map(m => m.shop)) : null;
  return allShops().filter(s => passes(s) && !(eaten && eaten.has(s.n)));
}
function chipsHTML(items, isOn) { return items.map(([v, l, n], i) => `<button class="chip ${isOn(v) ? "on" : ""}" data-i="${i}">${l}${n != null ? `<span class="n">${n}</span>` : ""}</button>`).join(""); }
function bindChips(el, items, onPick) { el.onclick = e => { const b = e.target.closest("button[data-i]"); if (!b) return; onPick(items[+b.dataset.i][0]); filtersChanged(); }; }
function renderFilters() {
  const meals = [["main", "🍽️ 正餐"], ["snack", "🧋 點心飲料"], ["all", "全部"], ["fav", `❤️ 收藏（${favs.size}）`]];
  $$('[data-f="meal"]').forEach(el => { el.innerHTML = chipsHTML(meals, v => F.meal === v); bindChips(el, meals, v => { F.meal = v; F.c.clear(); savePref(); }); });
  const base = allShops().filter(s => passes(s, true)), cnt = {};
  base.forEach(s => { const c = catOf(s.c).n; cnt[c] = (cnt[c] || 0) + 1; });
  const cats = [["*", "全部類型", base.length], ...CATS.filter(c => (F.meal === "main" ? !c.sn : F.meal === "snack" ? c.sn : true) && (cnt[c.n] || F.c.has(c.n))).map(c => [c.n, c.e + " " + c.n, cnt[c.n] || 0])];
  $$('[data-f="cat"]').forEach(el => { el.innerHTML = chipsHTML(cats, v => v === "*" ? !F.c.size : F.c.has(v)); bindChips(el, cats, v => { if (v === "*") F.c.clear(); else F.c.has(v) ? F.c.delete(v) : F.c.add(v); }); });
  const dist = [["all", "全淡水"], ["n500", "📍 500 公尺內"], ["n1000", "📍 1 公里內"], ["n3000", "📍 3 公里內"], ...AREA_NAMES.map((a, i) => [i, a])];
  const price = [[0, "不限"], [1, "💰 $150 以下"], [2, "💰💰 $150–300"], [3, "💰💰💰 $300 以上"]];
  const rate = [[0, "不限"], [4, "★ 4 以上"], [4.5, "★ 4.5 以上"]];
  const nn = [[10, "10 格"], [20, "20 格"], [30, "30 格"], [40, "40 格"]];
  $$('[data-f="more"]').forEach(el => {
    el.innerHTML = `<div class="lab">距離・區域</div><div class="chips wrap" data-k="d">${chipsHTML(dist, v => v === "all" ? F.a === null && !F.near : typeof v === "string" ? F.near === +v.slice(1) : F.a === v)}</div>
      <div class="lab">價位 <span class="note">（沒有實際價錢的店用類型估計）</span></div><div class="chips wrap" data-k="p">${chipsHTML(price, v => F.p === v)}</div>
      <div class="lab">評分 <span class="note">（有讀過 Google 的用 Google 分數，其他用站內評分；沒評分的店會被濾掉）</span></div><div class="chips wrap" data-k="r">${chipsHTML(rate, v => F.r === v)}</div>
      <div class="lab">轉盤要放幾家</div><div class="chips wrap" data-k="n">${chipsHTML(nn, v => F.n === v)}</div>
      <label class="note" style="display:flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" data-k="open" ${F.open ? "checked" : ""}> 只看現在確定營業中的（只有部分店家有營業時間資料）</label>
      <label class="note" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" data-k="norep" ${F.norep ? "checked" : ""}> 排除這週已經吃過的</label>
      <div class="row" style="margin-top:10px"><button class="btn ghost sm" data-k="reset">清除所有篩選</button></div>`;
    el.onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      const k = b.closest("[data-k]")?.dataset.k;
      if (k === "reset") { Object.assign(F, { a: null, near: 0, r: 0, p: 0, open: false, norep: false }); F.c.clear(); filtersChanged(); return; }
      if (!b.dataset.i) return; const i = +b.dataset.i;
      if (k === "d") { const v = dist[i][0]; if (v === "all") { F.a = null; F.near = 0; } else if (typeof v === "string") { F.near = +v.slice(1); F.a = null; if (!me) locate(); } else { F.a = v; F.near = 0; } }
      if (k === "p") F.p = price[i][0];
      if (k === "r") F.r = rate[i][0];
      if (k === "n") { F.n = nn[i][0]; savePref(); }
      filtersChanged();
    };
    el.onchange = e => { const k = e.target.dataset.k; if (k === "open" || k === "norep") { F[k] = e.target.checked; filtersChanged(); } };
  });
  const n = (F.a !== null || F.near ? 1 : 0) + (F.p ? 1 : 0) + (F.r ? 1 : 0) + (F.open ? 1 : 0) + (F.norep ? 1 : 0);
  $$("[data-fsum]").forEach(el => el.textContent = n ? `（已套用 ${n} 個條件）` : "");
}
function filtersChanged() { renderFilters(); pickSlices(); drawWheel(); shown = PAGE; renderShops(); }

// ---------- 音效：全部用程式即時合成（原創旋律，沒有用到任何現成音樂） ----------
let AC = null, master = null, noiseBuf = null, muted = !!lsGet("tsfood.mute", false);
const setMuteIcon = () => { $("#mutebtn").textContent = muted ? "🔇" : "🔊"; $("#mutebtn").setAttribute("aria-label", muted ? "音效已關閉，按一下打開" : "音效已打開，按一下關閉"); };
setMuteIcon();
$("#mutebtn").onclick = () => { muted = !muted; lsSet("tsfood.mute", muted); setMuteIcon(); if (muted) { stopBGM(); try { speechSynthesis.cancel(); } catch (e) { } } else toast("音效打開了 🔊"); };
function ac() {
  try {
    if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .9; master.connect(AC.destination); }
    if (AC.state === "suspended") AC.resume();
  } catch (e) { AC = null; }
}
function noise() { if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; }
function note(f, t, d, type = "square", v = .06) {
  if (!AC || muted) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(master); o.start(t); o.stop(t + d + .03);
}
function hiss(t, d, v, type = "highpass", f = 7000, q = .7) {
  if (!AC || muted) return;
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noise(); s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(fl).connect(g).connect(master); s.start(t, Math.random() * .5); s.stop(t + d + .03);
}
function kick(t) {
  if (!AC || muted) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(45, t + .12);
  g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.0001, t + .16);
  o.connect(g).connect(master); o.start(t); o.stop(t + .2);
}
const tick = () => { if (AC && !muted) note(1600, AC.currentTime, .035, "square", .035); };
// 抽獎背景音樂：C–Am–F–G 和弦琶音 + 低音 + 鼓
let bgmTimer = null;
function startBGM() {
  stopBGM(); if (!AC || muted) return;
  const step = 60 / 168 / 2, CH = [[261.63, 329.63, 392], [220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66]], PAT = [0, 1, 2, 3, 2, 1, 3, 2];
  let i = 0, next = AC.currentTime + .05;
  bgmTimer = setInterval(() => {
    while (next < AC.currentTime + .2) {
      const ch = CH[Math.floor(i / 8) % 4], k = i % 8, mel = [ch[0] * 2, ch[1] * 2, ch[2] * 2, ch[0] * 4][PAT[k]];
      note(mel, next, step * .85, "square", .028);
      if (k % 4 === 0) { note(ch[0] / 2, next, step * 3.6, "triangle", .14); kick(next); }
      if (k % 2 === 1) hiss(next, .035, .05);
      if (k === 4) hiss(next, .09, .07, "bandpass", 1800, 1.2);
      i++; next += step;
    }
  }, 50);
}
function stopBGM() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; } }
// 中獎：上行號角 + 大和弦 + 銅鈸 + 掌聲
function winSound() {
  if (!AC || muted) return;
  const t = AC.currentTime + .04;
  [392, 523.25, 659.25, 783.99].forEach((f, i) => note(f, t + i * .085, .14, "square", .05));
  [523.25, 659.25, 783.99, 1046.5].forEach(f => { note(f, t + .36, 1.4, "triangle", .08); note(f * 1.003, t + .36, 1.1, "square", .018); });
  note(130.81, t + .36, 1.4, "triangle", .2); kick(t + .36);
  [659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => note(f, t + 1.0 + i * .07, .22, "square", .035));
  hiss(t + .36, 1.6, .16, "highpass", 5000);
  for (let k = 0; k < 90; k++) { const s = t + .5 + Math.random() * 2.2; hiss(s, .03 + Math.random() * .04, .1 * (1 - (s - t - .5) / 2.6) + .02, "bandpass", 1200 + Math.random() * 1600, 1.4); }
}
function speak(t, delay = 0) {
  if (muted) return;
  setTimeout(() => { try { const u = new SpeechSynthesisUtterance(t); u.lang = "zh-TW"; u.rate = 1.08; u.pitch = 1.15; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { } }, delay);
}

// ---------- 彩帶 ----------
function confetti() {
  if (reduced()) return;
  const c = $("#confetti"), x = c.getContext("2d"), dpr = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cols = ["#ffc83d", "#d8342a", "#2a9d8f", "#f15bb5", "#4cc9f0", "#ffffff", "#fb8500"];
  const P = Array.from({ length: 200 }, (_, i) => { const side = i % 2 ? 1 : -1; return { x: W / 2 + side * W * .35, y: H * .7, vx: -side * (2 + Math.random() * 7), vy: -(9 + Math.random() * 9), w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length] }; });
  const t0 = performance.now();
  (function f(now) {
    x.clearRect(0, 0, W, H);
    for (const p of P) { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r))); x.restore(); }
    if (now - t0 < 4200) requestAnimationFrame(f); else x.clearRect(0, 0, W, H);
  })(t0);
}

// ---------- 封面：Google 照片 > 大家上傳的照片 > 分類插畫 ----------
function cvHTML(s, o = {}) {
  const c = catOf(s.c), st = stat(s), g = gOk(s);
  let inner;
  if (g && g.img) {
    const by = g.imgBy && g.imgBy.displayName;
    inner = `<span data-gimg="${esc(s.id)}"></span><span class="src">📷 ${o.link && by && isHttps(g.imgBy.uri) ? `<a href="${esc(g.imgBy.uri)}" target="_blank" rel="noopener">${esc(by)}</a>` : esc(by || "")}／Google 地圖</span>`;
  } else if (st.cover) inner = `<img src="${st.cover}" alt="${esc(s.n)} 的照片" loading="lazy"><span class="src">📷 站內使用者</span>`;
  else inner = `<span class="ch">${esc([...s.n][0] || "")}</span><span class="emo">${c.e}</span>`;
  const d = distOf(s), oi = o.open ? openInfo(s) : null;
  return `<div class="cv ${o.cls || ""}" style="background:linear-gradient(135deg,${c.c1},${c.c2})">${inner}` +
    (o.dist && d < 1e9 ? `<span class="dist">${fmtDist(d)}</span>` : "") +
    (oi ? `<span class="open ${oi.open ? "y" : "n"}">${oi.open ? "營業中" : "休息中"}</span>` : "") +
    (o.fav ? `<button type="button" class="fav" data-fav="${esc(s.id)}" aria-label="${favs.has(s.id) ? "取消收藏" : "收藏"}">${favs.has(s.id) ? "❤️" : "🤍"}</button>` : "") + `</div>`;
}

// ---------- 轉盤 ----------
const cv = $("#wheel"), ctx = cv.getContext("2d");
let slices = [], rot = 0, spinning = false;
const SLICE_COL = ["#ffc83d", "#d8342a", "#fff3d6", "#0f6b75", "#ff8a3d", "#f7a8c4", "#6a4c93", "#2a9d8f"];
function pickSlices() {
  const p = pool().slice();
  for (let i = p.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  slices = p.slice(0, F.n);
  $("#poolinfo").textContent = p.length ? `符合條件的有 ${p.length} 家店` : (F.meal === "fav" ? "還沒有收藏的店，到「探索」按 🤍 收藏" : F.near && !me ? "先按上方「📍開啟定位」" : "沒有符合的店，放寬一下條件吧");
  $("#slicecount").textContent = slices.length ? `轉盤上 ${slices.length} 家${p.length > slices.length ? "，按「換一批」換別家" : ""}` : "";
  $("#go").disabled = !slices.length;
}
function drawWheel() {
  const W = cv.clientWidth; if (!W) return;
  const dpr = devicePixelRatio || 1; if (cv.width !== Math.round(W * dpr)) { cv.width = cv.height = Math.round(W * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const r = W / 2, n = slices.length; ctx.clearRect(0, 0, W, W);
  if (!n) { ctx.fillStyle = "#ddd"; ctx.beginPath(); ctx.arc(r, r, r, 0, 7); ctx.fill(); ctx.fillStyle = "#777"; ctx.font = `700 16px "Noto Sans TC"`; ctx.textAlign = "center"; ctx.fillText("沒有店家", r, r - r * .4); return; }
  const seg = 2 * Math.PI / n, fsz = n <= 10 ? Math.min(19, W / 22) : n <= 20 ? Math.min(15, W / 28) : n <= 30 ? Math.min(13, W / 33) : Math.min(11.5, W / 38);
  const ncol = n % SLICE_COL.length === 1 ? SLICE_COL.length - 1 : SLICE_COL.length;
  for (let i = 0; i < n; i++) {
    const a0 = rot + i * seg - Math.PI / 2, col = SLICE_COL[i % ncol];
    ctx.beginPath(); ctx.moveTo(r, r); ctx.arc(r, r, r, a0, a0 + seg); ctx.closePath();
    const gr = ctx.createRadialGradient(r, r, r * .2, r, r, r); gr.addColorStop(0, col); gr.addColorStop(1, shade(col));
    ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = "rgba(120,20,10,.55)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.save(); ctx.translate(r, r); ctx.rotate(a0 + seg / 2); ctx.textAlign = "right"; ctx.textBaseline = "middle";
    ctx.fillStyle = ["#d8342a", "#0f6b75", "#6a4c93", "#2a9d8f"].includes(col) ? "#fff" : "#2b1a12";
    const c = catOf(slices[i].c), max = Math.max(3, Math.floor((r * .66) / fsz) - 1);
    let name = slices[i].n; if ([...name].length > max) name = [...name].slice(0, max - 1).join("") + "…";
    ctx.font = `900 ${fsz}px "Noto Sans TC",sans-serif`; ctx.fillText(name, r - 12, 0);
    const tw = ctx.measureText(name).width;
    if (n <= 20 && r - 12 - tw - 6 > r * .36) { ctx.font = `${fsz}px sans-serif`; ctx.fillText(c.e, r - 12 - tw - 4, 0); }
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(r, r, r - 1, 0, 7); ctx.strokeStyle = "rgba(0,0,0,.15)"; ctx.lineWidth = 2; ctx.stroke();
}
function shade(hex) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.round(v * .82)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
new ResizeObserver(() => drawWheel()).observe(cv);
$("#bulbs").innerHTML = Array.from({ length: 28 }, (_, i) => `<i style="transform:rotate(${i / 28 * 360}deg) translateY(calc(-1 * (min(86vw,440px)/2 + 13px)))"></i>`).join("");
let tkFlip = false;
function ptrTick() { const p = $("#ptr"); p.classList.remove("tk1", "tk2"); tkFlip = !tkFlip; p.classList.add(tkFlip ? "tk1" : "tk2"); }
$("#go").onclick = () => {
  if (spinning || !slices.length) return;
  ac(); spinning = true; $("#go").disabled = true; $("#wbox").classList.remove("won"); $("#wbox").classList.add("spinning");
  const ch = CHEERS[Math.random() * CHEERS.length | 0]; $("#cheer").textContent = "🎶 " + ch; speak(ch);
  startBGM();
  const n = slices.length, seg = 2 * Math.PI / n, win = Math.random() * n | 0, TAU = 2 * Math.PI;
  const base = ((-(win * seg + seg / 2)) % TAU + TAU) % TAU, cur = ((rot % TAU) + TAU) % TAU;
  const target = rot + (base - cur + TAU) % TAU + TAU * (6 + (Math.random() * 3 | 0)) + (Math.random() - .5) * seg * .6;
  const start = rot, dur = reduced() ? 900 : 6200, t0 = performance.now();
  let last = Math.floor(start / seg);
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
    rot = start + (target - start) * e;
    const cs = Math.floor(rot / seg); if (cs !== last) { last = cs; tick(); ptrTick(); }
    drawWheel();
    if (k < 1) requestAnimationFrame(step);
    else { spinning = false; $("#go").disabled = false; $("#wbox").classList.remove("spinning"); done(slices[win]); }
  };
  requestAnimationFrame(step);
};
$("#reshuffle").onclick = () => { if (spinning) return; pickSlices(); drawWheel(); };

// ---------- 中獎 ----------
let winShop = null;
function done(s) {
  stopBGM(); winSound(); speak("恭喜！今天吃，" + s.n + "！", 700);
  $("#wbox").classList.add("won"); setTimeout(() => $("#wbox").classList.remove("won"), 3000);
  $("#cheer").textContent = "🎉 就決定是你了！";
  pushRecent(s); renderLastWin(); showWin(s);
}
function winHTML(s) {
  const c = catOf(s.c), d = distOf(s), g = gMem.get(s.id);
  let gl = "";
  if (CFG.mapsKey) gl = !g ? "讀取 Google 評分中…" : g.p ? `Google ★ ${g.p.rating ? g.p.rating.toFixed(1) : "–"}（${(g.p.userRatingCount || 0).toLocaleString("zh-TW")} 則評論）${String(g.p.businessStatus) === "CLOSED_PERMANENTLY" ? "・⚠️ Google 顯示已歇業" : ""}` : g.err === "quota" ? "今天的 Google 免費額度用完了" : "";
  return cvHTML(s, { link: 1 }) + `<div class="winb"><div class="k">今天就吃</div><div class="nm">${esc(s.n)}</div>
    <div class="tags"><span class="tag">${c.e} ${esc(c.n)}</span>${d < 1e9 ? `<span class="tag">📍 ${fmtDist(d)}</span>` : ""}<span class="tag">${esc(priceOf(s).txt)}${priceOf(s).src === "估" ? "（估）" : ""}</span>${stat(s).n ? `<span class="tag">站內 ★ ${stat(s).avg.toFixed(1)}</span>` : ""}</div>
    <p class="note" id="wg" style="margin:8px 0 0">${esc(gl)}</p>
    <div class="acts"><a href="${esc(gDir(s))}" target="_blank" rel="noopener"><i>🧭</i>導航</a><button type="button" data-w="see"><i>📖</i>看詳情</button><button type="button" data-w="fav"><i>${favs.has(s.id) ? "❤️" : "🤍"}</i>收藏</button><button type="button" data-w="share"><i>📤</i>分享</button><button type="button" data-w="again"><i>🔄</i>再轉</button></div></div>`;
}
function showWin(s) {
  winShop = s;
  const b = $("#winbody"); b.innerHTML = winHTML(s); hydrate(b);
  const d = $("#dlgwin"); if (!d.open) d.showModal();
  confetti();
  if (CFG.mapsKey && !gMem.has(s.id)) googleInfo(s).then(() => { if (winShop === s && d.open) { b.innerHTML = winHTML(s); hydrate(b); } renderLastWin(); renderSoon(); });
}
$("#winbody").onclick = e => {
  const b = e.target.closest("[data-w]"); if (!b || !winShop) return;
  const s = winShop, w = b.dataset.w;
  if (w === "see") { $("#dlgwin").close(); openPlace(s); }
  if (w === "fav") { toggleFav(s.id); b.querySelector("i").textContent = favs.has(s.id) ? "❤️" : "🤍"; }
  if (w === "share") share(s);
  if (w === "again") { $("#dlgwin").close(); setTimeout(() => $("#go").click(), 150); }
};
async function share(s) {
  const url = location.origin + location.pathname, text = `今天吃「${s.n}」！🎡 淡水今天吃什麼 轉盤抽的` + (s.lat ? `\n導航：${gDir(s)}` : "");
  if (navigator.share) { try { await navigator.share({ title: "淡水今天吃什麼", text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text + "\n" + url); toast("已複製，貼到 LINE 吧"); } catch (e) { toast("瀏覽器不允許複製"); }
}
// 最近抽到（只存在這台裝置）
const recentList = () => lsGet("tsfood.recent", []).filter(r => r && r.id);
function pushRecent(s) { lsSet("tsfood.recent", [{ id: s.id, n: s.n, at: Date.now() }, ...recentList().filter(r => r.id !== s.id)].slice(0, 15)); renderRecent(); }
function renderLastWin() {
  const r = recentList()[0], s = r && shopById(r.id), el = $("#lastwin");
  if (!s) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="lastwin" data-open="${esc(s.id)}" role="button" tabindex="0">${cvHTML(s)}<div style="flex:1"><span class="note">剛剛抽到</span><b>${esc(s.n)}</b><div class="line">${ratingHTML(s)}${priceHTML(s)}</div></div><span class="note">詳情 ›</span></div>`;
  hydrate(el);
}
function renderRecent() {
  const L = recentList().map(r => shopById(r.id)).filter(Boolean);
  $("#recentbox").hidden = L.length < 2;
  $("#recent").innerHTML = L.map(s => `<button type="button" data-open="${esc(s.id)}">${cvHTML(s)}<span>${esc(s.n)}</span></button>`).join("");
  hydrate($("#recent"));
}
for (const id of ["#lastwin", "#recent"]) {
  $(id).onclick = e => { const c = e.target.closest("[data-open]"); if (c) { const s = shopById(c.dataset.open); if (s) openPlace(s); } };
  $(id).onkeydown = e => { if (e.key === "Enter") $(id).onclick(e); };
}

// ---------- 探索：清單與地圖 ----------
const PAGE = 30; let shown = PAGE, lmap = null, layer = null, meMarker = null, view = "list";
function initMap() {
  if (lmap || !window.L) return;
  lmap = L.map("lmap", { preferCanvas: true, scrollWheelZoom: false }).setView([25.172, 121.445], 14);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(lmap);
  layer = L.layerGroup().addTo(lmap);
  lmap.on("popupopen", e => { const b = e.popup.getElement().querySelector("[data-open]"); if (b) b.onclick = () => { const s = shopById(b.dataset.open); if (s) openPlace(s); }; });
  renderMarkers(); showMe();
}
function showMe() {
  if (!lmap || !me) return;
  if (!meMarker) meMarker = L.marker([me.lat, me.lon], { icon: L.divIcon({ className: "", html: '<div class="me-dot"></div>', iconSize: [16, 16] }), title: "你在這裡" }).addTo(lmap);
  else meMarker.setLatLng([me.lat, me.lon]);
  lmap.setView([me.lat, me.lon], 16);
}
function renderMarkers() {
  if (!layer) return;
  layer.clearLayers();
  for (const s of sortedList()) {
    if (!s.lat) continue;
    const c = catOf(s.c), r = ratingOf(s);
    L.circleMarker([s.lat, s.lon], { radius: favs.has(s.id) ? 9 : r ? 8 : 6, color: favs.has(s.id) ? "#d8342a" : "#fff", weight: favs.has(s.id) ? 3 : 1.5, fillColor: c.c1, fillOpacity: .95 })
      .bindPopup(`<b>${esc(s.n)}</b><br>${c.e} ${esc(c.n)}${r ? `・★ ${r.v.toFixed(1)}（${r.src}）` : ""}<br>${esc(priceOf(s).txt)}<br><button class="btn sm" style="margin-top:6px" data-open="${esc(s.id)}">看店家</button>`)
      .addTo(layer);
  }
}
function sortedList() {
  const q = $("#q").value.trim().toLowerCase(), so = $("#sort").value;
  const L0 = pool().filter(s => !q || (s.n + " " + (s.addr || "") + " " + catOf(s.c).n + " " + (s.cu || "")).toLowerCase().includes(q));
  const rv = s => (ratingOf(s) || { v: 0 }).v, rn = s => (ratingOf(s) || { n: 0 }).n;
  const by = { near: (a, b) => distOf(a) - distOf(b) || a.n.localeCompare(b.n, "zh-Hant"), rate: (a, b) => rv(b) - rv(a) || rn(b) - rn(a), cnt: (a, b) => rn(b) - rn(a), cheap: (a, b) => priceOf(a).v - priceOf(b).v, name: (a, b) => a.n.localeCompare(b.n, "zh-Hant") };
  return L0.sort(so === "near" && !me ? by.rate : by[so]);
}
function cardHTML(s) {
  const c = catOf(s.c), st = stat(s), mr = myRating(s.n);
  return `<article class="shop" data-open="${esc(s.id)}" tabindex="0" role="button" aria-label="${esc(s.n)}">${cvHTML(s, { dist: 1, open: 1, fav: 1 })}<div class="bd"><h3>${esc(s.n)}</h3>
    <div class="line">${ratingHTML(s)}${priceHTML(s)}</div>
    <div class="line mute">${c.e} ${esc(c.n)}・${esc(AREA_NAMES[s.a] || "")}${mr ? `・我們評 ${mr.toFixed(1)}★` : ""}${s.u ? "・我們加的" : ""}</div>
    ${st.closed ? `<div class="tags"><span class="tag warn">${st.closed} 人回報歇業</span></div>` : ""}</div></article>`;
}
function renderShops() {
  const L1 = sortedList();
  $("#listinfo").textContent = `共 ${L1.length} 家${me ? "" : "・按上方「📍開啟定位」可以依距離排序"}`;
  $("#shops").innerHTML = L1.length ? L1.slice(0, shown).map(cardHTML).join("") : '<p class="empty">沒有符合的店家，換個關鍵字或放寬篩選。</p>';
  hydrate($("#shops"));
  $("#moreshops").hidden = L1.length <= shown;
  if (view === "map") renderMarkers();
}
$("#moreshops").onclick = () => { shown += PAGE; renderShops(); };
$("#shops").onclick = e => {
  const f = e.target.closest("[data-fav]"); if (f) { e.stopPropagation(); toggleFav(f.dataset.fav); return; }
  const c = e.target.closest("[data-open]"); if (c) { const s = shopById(c.dataset.open); if (s) openPlace(s); }
};
$("#shops").onkeydown = e => { if (e.key === "Enter" && e.target.matches("[data-open]")) $("#shops").onclick(e); };
let qT = 0; $("#q").oninput = () => { clearTimeout(qT); qT = setTimeout(() => { shown = PAGE; renderShops(); }, 200); };
$("#sort").onchange = () => { if ($("#sort").value === "near" && !me) locate(); renderShops(); };
$("#view").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; view = b.dataset.v;
  $$("#view button").forEach(x => x.classList.toggle("on", x === b));
  $("#lmap").hidden = view !== "map";
  if (view === "map") { initMap(); renderMarkers(); setTimeout(() => lmap && lmap.invalidateSize(), 60); }
};

// ---------- 店家頁 ----------
const P = { s: null, g: null, rv: null, tab: "info", gf: "all", cf: "all", gph: 1 };
const bucket = r => r >= 4 ? "good" : r >= 3 ? "mid" : "bad";
const BK = [["all", "全部"], ["good", "👍 好評 4–5★"], ["mid", "😐 普通 3★"], ["bad", "👎 負評 1–2★"]];
async function openPlace(s, tab = "info") {
  Object.assign(P, { s, g: gMem.get(s.id) || null, rv: null, tab, gf: "all", cf: "all", gph: 1 });
  renderPlace();
  const d = $("#dlgp"); if (!d.open) d.showModal(); d.scrollTop = 0;
  if (CFG.mapsKey && !P.g) {
    const r = await googleInfo(s); if (P.s !== s) return;
    P.g = r; renderPlace(); renderSoon();
  }
  loadReviews(s);
}
async function loadReviews(s) {
  if (!S.fb) { P.rv = []; if (P.s === s) renderPlace(); return; }
  try {
    const { fs, db } = S.fb;
    const snap = await fs.getDocs(fs.query(fs.collection(db, "places", s.id, "reviews"), fs.orderBy("at", "desc"), fs.limit(100)));
    if (P.s !== s) return;
    P.rv = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { console.error(e); P.rv = "err"; }
  if (P.s === s) renderPlace();
}
function renderPlace() {
  const s = P.s, c = catOf(s.c), st = stat(s), g = P.g && P.g.p ? P.g : null, d = distOf(s), dlg = $("#dlgp"), keep = dlg.scrollTop;
  const phone = (g && g.p.nationalPhoneNumber) || s.phone || "";
  const nG = g ? g.reviews.length : 0, nC = Array.isArray(P.rv) ? P.rv.length : st.n;
  const gBox = !CFG.mapsKey ? `<span class="note">Google 評分</span><a href="${esc(gSearch(s))}" target="_blank" rel="noopener">到 Google 地圖看 ↗</a>`
    : !P.g ? `<span class="note">Google 評分</span><b style="font-size:16px">讀取中…</b>`
      : g ? `<span class="note">Google 評分</span><b>★ ${g.p.rating ? g.p.rating.toFixed(1) : "–"}</b><span class="note">${(g.p.userRatingCount || 0).toLocaleString("zh-TW")} 則評論</span>`
        : `<span class="note">Google 評分</span><span class="note">${gErrText(P.g.err)}</span>`;
  $("#pbody").innerHTML = `<div class="phero">${cvHTML(s, { cls: "", link: 1, fav: 1 })}</div><div class="pbd">
    <h2>${esc(s.n)}</h2>
    <div class="line mute">${c.e} ${esc(c.n)}・${esc(AREA_NAMES[s.a] || "")}${d < 1e9 ? "・📍 " + fmtDist(d) : ""}</div>
    ${g && String(g.p.businessStatus) === "CLOSED_PERMANENTLY" ? '<div class="callout" style="color:var(--bad)">⚠️ Google 顯示這家店已永久歇業，之後轉盤不會再抽到。</div>' : ""}
    ${g && String(g.p.businessStatus) === "CLOSED_TEMPORARILY" ? '<div class="callout" style="color:var(--bad)">⚠️ Google 顯示暫停營業中</div>' : ""}
    <div class="scorebox"><div class="sc">${gBox}</div><div class="sc"><span class="note">站內評分</span>${st.n ? `<b>★ ${st.avg.toFixed(1)}</b><span class="note">${st.n} 則・${st.pn ? "人均 " + money(st.price) : "還沒人記價錢"}</span>` : `<b style="font-size:16px">還沒有人評</b><span class="note">吃完來寫第一則</span>`}</div></div>
    <div class="acts"><a href="${esc(gDir(s))}" target="_blank" rel="noopener"><i>🧭</i>導航</a>${phone ? `<a href="tel:${esc(phone.replace(/[^\d+]/g, ""))}"><i>📞</i>電話</a>` : ""}<button type="button" data-a="fav"><i>${favs.has(s.id) ? "❤️" : "🤍"}</i>${favs.has(s.id) ? "已收藏" : "收藏"}</button><button type="button" data-a="eat"><i>📝</i>記一餐</button><button type="button" data-a="share"><i>📤</i>分享</button><button type="button" data-a="hide"><i>🙈</i>不想再抽</button></div>
    <div class="ptabs" role="tablist">${[["info", "總覽"], ["g", `Google 評論${g ? `（${nG}）` : ""}`], ["c", `大家評論${nC ? `（${nC}）` : ""}`], ["ph", "照片"]].map(([k, l]) => `<button type="button" role="tab" data-t="${k}" class="${P.tab === k ? "on" : ""}">${l}</button>`).join("")}</div>
    <div id="ptab">${tabHTML()}</div>
    <p class="attr">${g ? `Google 資料來源：<a href="${esc(g.url)}" target="_blank" rel="noopener">Google 地圖</a>・` : ""}店家位置 © OpenStreetMap 貢獻者</p></div>`;
  hydrate($("#pbody"));
  dlg.scrollTop = keep;
}
const gErrText = e => e === "quota" ? "今天全站的 Google 免費查詢額度用完了，明天會恢復" : e === "none" ? "Google 地圖上找不到這家店" : "Google 資料暫時讀不到";
function filterChips(list, cur, key) {
  const cnt = { all: list.length, good: 0, mid: 0, bad: 0 }; list.forEach(r => cnt[bucket(r)]++);
  return `<div class="chips wrap" data-fk="${key}">${BK.map(([k, l]) => `<button type="button" class="chip ${cur === k ? "on" : ""}" data-fv="${k}">${l}<span class="n">${cnt[k]}</span></button>`).join("")}</div>`;
}
function tabHTML() {
  const s = P.s, g = P.g && P.g.p ? P.g : null;
  if (P.tab === "info") {
    const oi = openInfo(s), gp = g && gPrice(g.p), hrs = g && g.p.regularOpeningHours && g.p.regularOpeningHours.weekdayDescriptions;
    const web = (g && isHttps(g.p.websiteURI) && g.p.websiteURI) || (isHttps(s.web) && s.web) || "";
    const row = (k, v) => v ? `<div><span>${k}</span><span>${v}</span></div>` : "";
    return `<div class="info">
      ${row("價位", esc(priceOf(s).txt) + (priceOf(s).src === "估" ? `（依「${esc(catOf(s.c).n)}」類型估計）` : `（${priceOf(s).src}）`) + (gp && priceOf(s).src !== "Google" ? `<br><span class="note">Google 價位：${esc(gp.txt)}</span>` : ""))}
      ${row("營業時間", hrs && hrs.length ? hrs.map(esc).join("<br>") : s.hours ? (oi ? `<b style="color:${oi.open ? "var(--good)" : "var(--bad)"}">${oi.open ? "現在營業中" : "現在休息中"}</b>・今天 ${esc(oi.today)}<br>` : "") + `<span class="note">${esc(s.hours)}（OpenStreetMap）</span>` : `<span class="note">沒有資料</span>`)}
      ${row("地址", esc((g && g.p.formattedAddress) || s.addr || ""))}
      ${row("電話", esc((g && g.p.nationalPhoneNumber) || s.phone || ""))}
      ${row("網站", web ? `<a href="${esc(web)}" target="_blank" rel="noopener">${esc(web.replace(/^https:\/\//, "").slice(0, 40))}</a>` : "")}
    </div>
    ${g && (P.g.far || (g.p.displayName && g.p.displayName !== s.n)) ? `<div class="callout">Google 上對到的是「${esc(g.p.displayName || "")}」，請確認是不是同一家。</div>` : ""}
    ${g && g.reviews.length ? `<h3 style="margin-top:14px">Google 評論精選</h3>${gRevHTML(g.reviews.slice(0, 2))}<button type="button" class="btn ghost sm" data-t="g">看 Google 評論（好評／負評）›</button>` : ""}
    <div class="row" style="margin-top:14px"><a class="btn ghost sm" href="${esc(g ? g.url : gSearch(s))}" target="_blank" rel="noopener">在 Google 地圖開啟 ↗</a><button type="button" class="btn ghost sm" data-a="closed">回報已歇業</button></div>`;
  }
  if (P.tab === "g") {
    if (!CFG.mapsKey) return `<p class="note">沒有設定 Google 金鑰。</p><a class="btn wide" href="${esc(gSearch(s))}" target="_blank" rel="noopener">到 Google 地圖看評論 ↗</a>`;
    if (!P.g) return `<p class="note">讀取 Google 評論中…</p>`;
    if (!g) return `<p class="note">${gErrText(P.g.err)}</p><a class="btn wide" href="${esc(gSearch(s))}" target="_blank" rel="noopener">直接到 Google 地圖看 ↗</a>`;
    const L = g.reviews.filter(r => P.gf === "all" || bucket(r.rating || 0) === P.gf);
    return `<div class="sc" style="margin-bottom:8px"><b>★ ${g.p.rating ? g.p.rating.toFixed(1) : "–"} <span class="stars" style="font-size:18px">${starStr(g.p.rating)}</span></b><span class="note">${(g.p.userRatingCount || 0).toLocaleString("zh-TW")} 則 Google 評論</span></div>
      ${filterChips(g.reviews.map(r => r.rating || 0), P.gf, "g")}
      ${L.length ? gRevHTML(L) : `<div class="callout">Google 給的這幾則裡沒有${P.gf === "bad" ? "負評" : P.gf === "mid" ? "3 星評論" : "好評"}。想看更多，按下面的按鈕到 Google 地圖，把排序改成「${P.gf === "good" ? "最高評分" : "最低評分"}」。</div>`}
      <a class="btn red wide" style="margin-top:10px" href="${esc(P.g.reviewsUrl)}" target="_blank" rel="noopener">看全部 ${(g.p.userRatingCount || 0).toLocaleString("zh-TW")} 則 Google 評論 ↗</a>
      <p class="note">Google 每家店只提供 ${g.reviews.length || 5} 則「最相關」的評論，完整評論和排序（最新、最低評分）要到 Google 地圖看。</p>`;
  }
  if (P.tab === "c") {
    const st = stat(s);
    if (!S.fb) return `<p class="note">雲端沒有設定，看不到大家的評論。</p>`;
    if (P.rv === null) return `<p class="note">載入中…</p>`;
    if (P.rv === "err") return `<p class="note">評論載入失敗，請稍後再試。</p>`;
    const rv = P.rv, cnt = [5, 4, 3, 2, 1].map(k => rv.filter(r => (r.star | 0) === k).length), mx = Math.max(1, ...cnt);
    const L = rv.filter(r => P.cf === "all" || bucket(r.star | 0) === P.cf);
    return (rv.length ? `<div class="sc"><b>★ ${(st.n ? st.avg : rv.reduce((a, r) => a + (r.star | 0), 0) / rv.length).toFixed(1)}</b><span class="note">共 ${Math.max(st.n, rv.length)} 則站內評論${st.pn ? `・平均每人 ${money(st.price)}` : ""}</span>
      <div class="dist5">${cnt.map((n, i) => `<div><span>${5 - i} ★</span><span><i style="width:${n / mx * 100}%"></i></span><span>${n}</span></div>`).join("")}</div></div>
      ${filterChips(rv.map(r => r.star | 0), P.cf, "c")}` : "") +
      (L.length ? L.map(r => `<div class="rv ${(r.star | 0) <= 2 ? "bad" : ""}"><div class="who"><span class="stars">${starStr(r.star)}</span><b>${esc(r.name)}</b><span class="note">${esc(new Date(r.at).toLocaleDateString("zh-TW"))}・${esc(r.type || "")}${r.cost > 0 ? `・${money(r.cost)}` : ""}</span></div>${r.text ? `<p>${esc(r.text)}</p>` : ""}${isImg(r.thumb) ? `<img class="thumb" style="margin-top:6px" src="${r.thumb}" alt="評論照片" data-rid="${esc(r.id)}">` : ""}</div>`).join("")
        : `<p class="note">${rv.length ? "這個分類沒有評論。" : "還沒有人評論。吃完記一餐，勾「公開成評論」就會出現在這裡。"}</p>`) +
      `<button type="button" class="btn red wide" style="margin-top:10px" data-a="eat">📝 寫評論 / 記一餐</button>`;
  }
  if (P.tab === "ph") {
    let h = "";
    if (g && g.photos.length) {
      const L = g.photos.slice(0, P.gph);
      h += `<h3>Google 地圖照片</h3><div class="grid3">${L.map((ph, i) => i === 0 && g.img ? `<span data-gimg="${esc(s.id)}" data-gp="0"></span>` : `<img src="${esc(gPhotoURI(ph))}" alt="Google 照片 ${i + 1}" data-gp="${i}" loading="lazy">`).join("")}</div>
        <div class="row" style="margin-top:8px">${g.photos.length > P.gph ? `<button type="button" class="btn ghost sm" data-a="morephoto">再看 ${Math.min(3, g.photos.length - P.gph)} 張</button>` : ""}<a class="btn ghost sm" href="${esc(P.g.photosUrl)}" target="_blank" rel="noopener">在 Google 地圖看全部照片 ↗</a></div>
        <p class="note">Google 照片每天全站有免費額度，所以一次載入幾張。</p>`;
    } else if (CFG.mapsKey && !P.g) h += `<p class="note">讀取 Google 照片中…</p>`;
    else h += `<a class="btn ghost sm" href="${esc(gSearch(s))}" target="_blank" rel="noopener">到 Google 地圖看照片 ↗</a>`;
    const pics = Array.isArray(P.rv) ? P.rv.filter(r => isImg(r.thumb)) : [];
    h += `<h3 style="margin-top:16px">大家拍的</h3>` + (pics.length ? `<div class="grid3">${pics.map(r => `<img src="${r.thumb}" alt="${esc(r.name)} 拍的照片" data-rid="${esc(r.id)}">`).join("")}</div>` : `<p class="note">還沒有人上傳照片。記一餐時附照片並公開，就會出現在這裡。</p>`);
    return h;
  }
  return "";
}
function gRevHTML(list) {
  return list.map(x => {
    const a = x.authorAttribution || {}, u = isHttps(a.uri) ? a.uri : "", r = x.rating || 0;
    return `<div class="rv ${r <= 2 ? "bad" : ""}"><div class="who"><span class="stars">${starStr(r)}</span>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener"><b>${esc(a.displayName || "Google 使用者")}</b></a>` : `<b>${esc(a.displayName || "Google 使用者")}</b>`}<span class="note">${esc(x.relativePublishTimeDescription || "")}</span></div>${x.text ? `<p>${esc(x.text)}</p>` : ""}</div>`;
  }).join("");
}
$("#pbody").onclick = async e => {
  const s = P.s; if (!s) return;
  const t = e.target.closest("[data-t]"); if (t) { P.tab = t.dataset.t; renderPlace(); $(".ptabs").scrollIntoView({ block: "nearest" }); return; }
  const fv = e.target.closest("[data-fv]"); if (fv) { const k = fv.closest("[data-fk]").dataset.fk; P[k === "g" ? "gf" : "cf"] = fv.dataset.fv; renderPlace(); return; }
  const fav = e.target.closest("[data-fav]"); if (fav) { e.preventDefault(); toggleFav(s.id); renderPlace(); return; }
  const gp = e.target.closest("[data-gp]"); if (gp) { e.preventDefault(); viewGooglePhoto(+gp.dataset.gp); return; }
  const im = e.target.closest("[data-rid]"); if (im) { e.preventDefault(); viewReviewPhoto(s, im); return; }
  const b = e.target.closest("[data-a]"); if (!b) return;
  e.preventDefault();
  const a = b.dataset.a;
  if (a === "eat") { $("#dlgp").close(); openMeal(s.n, null, s); }
  if (a === "share") share(s);
  if (a === "morephoto") { P.gph += 3; renderPlace(); }
  if (a === "hide") {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.lastChild.textContent = "確定？"; return; }
    try { await api.hide(s.id); toast("好，之後不會再抽到這家（可到「群組」恢復）"); $("#dlgp").close(); } catch (err) { toast("操作失敗"); }
  }
  if (a === "closed") {
    if (b.textContent !== "確定這家關了？") { b.textContent = "確定這家關了？"; return; }
    try { await api.hide(s.id).catch(() => { }); await reportClosed(s); toast("謝謝回報！你的群組不會再抽到這家"); $("#dlgp").close(); } catch (err) { toast("回報失敗"); }
  }
};
function viewGooglePhoto(i) {
  const g = P.g; if (!g || !g.photos[i]) return;
  const ph = g.photos[i], au = (ph.authorAttributions || [])[0];
  $("#vbody").innerHTML = `<img class="photo" src="${esc(gPhotoURI(ph))}" alt="Google 地圖照片"><p class="note" style="text-align:center">📷 ${au ? (isHttps(au.uri) ? `<a href="${esc(au.uri)}" target="_blank" rel="noopener">${esc(au.displayName || "")}</a>` : esc(au.displayName || "")) : ""}／Google 地圖</p>`;
  $("#dlgv").showModal();
}
async function viewReviewPhoto(s, im) {
  $("#vbody").innerHTML = '<p class="note">載入照片中…</p>'; $("#dlgv").showModal();
  let src = im.src;
  try { const { fs, db } = S.fb; const d = await fs.getDoc(fs.doc(db, "places", s.id, "photos", im.dataset.rid)); if (d.exists() && isImg(d.data().data)) src = d.data().data; } catch (e) { }
  $("#vbody").innerHTML = `<img class="photo" src="${src}" alt="">`;
}

// ---------- 新增店家 ----------
$("#scat").innerHTML = CATS.map(c => `<option value="${c.n}">${c.e} ${c.n}</option>`).join("");
$("#addshop").onclick = () => { $("#shopform").reset(); $("#dlg2").returnValue = ""; $("#dlg2").showModal(); };
$("#dlg2").onclose = async () => {
  if ($("#dlg2").returnValue !== "ok") return;
  const n = $("#sname").value.trim(); if (!n) return;
  if (allShops().some(s => s.n === n)) { toast("已經有這家了"); return; }
  const c = me || (lmap ? { lat: lmap.getCenter().lat, lon: lmap.getCenter().lng } : null);
  const s = { id: "u" + Date.now(), n, c: $("#scat").value, a: c ? areaOf(c.lat, c.lon) : 4, lat: c ? +c.lat.toFixed(6) : null, lon: c ? +c.lon.toFixed(6) : null, t: $("#stag").value.trim(), addr: "", hours: "", v: 1, by: S.user ? S.user.uid : "local" };
  try { await api.addShop(s); toast("已加入"); } catch (e) { toast("加入失敗：" + (e.code || e.message)); }
};

// ---------- 記一餐（含照片、公開評論） ----------
let star = 0, editId = null, photoData = null, photoFull, shopCtx = null;
function starUI() { $("#mstar").innerHTML = [1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= star ? "on" : ""}" data-s="${i}" aria-label="${i} 顆星">★</button>`).join(""); }
$("#mstar").onclick = e => { const b = e.target.closest("button"); if (b) { star = +b.dataset.s === star ? 0 : +b.dataset.s; starUI(); } };
function openMeal(shop, m, s) {
  editId = m ? m.id : null; shopCtx = s || null; photoData = m ? m.thumb || m.photo || null : null; photoFull = undefined;
  $("#mealform").reset(); $("#dlgtitle").textContent = m ? "修改紀錄" : "記一餐";
  $("#mshop").value = shop || ""; $("#mby").value = m ? m.byName || "" : nick; $("#mdate").value = m ? m.date : ymd(new Date());
  const h = new Date().getHours(); $("#mtype").value = m ? m.type : h < 10 ? "早餐" : h < 15 ? "午餐" : h < 21 ? "晚餐" : "宵夜";
  $("#mcost").value = m ? m.cost : ""; $("#mwho").value = m ? m.who || "" : ""; $("#mnote").value = m ? m.note || "" : "";
  star = m ? m.star || 0 : 0; starUI(); previewPhoto();
  $("#mpubwrap").hidden = !!m || S.mode !== "cloud"; $("#mpub").checked = true;
  $("#mwarn").textContent = S.mode === "cloud" ? "" : "目前只存在這台裝置。";
  $("#shoplist").innerHTML = [...new Set([...allShops().map(x => x.n), ...S.meals.map(x => x.shop)])].slice(0, 2000).map(n => `<option value="${esc(n)}">`).join("");
  $("#dlg").returnValue = ""; $("#dlg").showModal();
}
function previewPhoto() {
  $("#mpv").innerHTML = photoData ? `<img class="pv" src="${photoData}" alt="照片預覽"> <button type="button" class="btn ghost sm" id="rmphoto">移除照片</button>` : "";
  const r = $("#rmphoto"); if (r) r.onclick = () => { photoData = null; photoFull = ""; $("#mphoto").value = ""; previewPhoto(); };
}
async function drawShrink(src, max, limit) {
  let q = 0.78, out = "";
  for (let k = 0; k < 7; k++) {
    const sc = Math.min(1, max / Math.max(src.width, src.height));
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(src.width * sc)); c.height = Math.max(1, Math.round(src.height * sc));
    c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
    out = c.toDataURL("image/jpeg", q);
    if (out.length < limit) break;
    max = Math.round(max * 0.8); q = Math.max(0.45, q - 0.08);
  }
  return out;
}
const shrink = async (file, max, limit) => drawShrink(await createImageBitmap(file), max, limit);
async function shrinkData(url, max, limit) { const im = new Image(); im.src = url; await im.decode(); return drawShrink(im, max, limit); }
$("#mphoto").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  $("#mpv").textContent = "處理照片中…";
  try { photoFull = await shrink(f, 1280, 300000); photoData = await shrink(f, 480, 38000); previewPhoto(); }
  catch (err) { photoData = null; photoFull = undefined; $("#mpv").textContent = "這張照片讀不了，換一張試試"; }
};
$("#dlg").onclose = async () => {
  if ($("#dlg").returnValue !== "ok") return;
  const shop = $("#mshop").value.trim(); if (!shop || !$("#mdate").value) return;
  setNick($("#mby").value.trim());
  const old = editId && S.meals.find(x => x.id === editId);
  const s = shopCtx && shopCtx.n === shop ? shopCtx : allShops().find(x => x.n === shop);
  const m = {
    id: editId || "m" + Date.now() + (Math.random() * 1e3 | 0), shop, placeId: s ? s.id : (old && old.placeId) || "", cat: s ? catOf(s.c).n : (old && old.cat) || "其他",
    date: $("#mdate").value, type: $("#mtype").value, cost: Math.max(0, Math.min(20000, Number($("#mcost").value) || 0)),
    who: $("#mwho").value.trim(), note: $("#mnote").value.trim().slice(0, 300), star, thumb: photoData || "", photo: photoFull === undefined && old ? old.photo || "" : "",
    by: old ? old.by : (S.user ? S.user.uid : "local"), byName: $("#mby").value.trim() || nick, at: old ? old.at : Date.now()
  };
  try { await api.putMeal(m, photoFull); toast(editId ? "已更新" : "記好了！"); }
  catch (e) { console.error(e); toast("儲存失敗：" + (e.code || e.message)); return; }
  if (!editId && $("#mpub").checked && S.mode === "cloud" && s && !s.u) {
    if (!m.star) { toast("要公開評論的話請給星星，這次只記在群組裡"); return; }
    try { await publishReview(s, m, photoData, photoFull || ""); toast("已公開評論，謝謝分享！"); } catch (e) { console.error(e); toast("評論公開失敗：" + (e.code || e.message)); }
  }
};
$("#addmeal").onclick = () => openMeal("");
function renderMeals() {
  const L2 = [...S.meals].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at), mine = S.user ? S.user.uid : "local";
  $("#meals").innerHTML = L2.length ? `<table class="stack"><thead><tr><th>日期</th><th>照片</th><th>店家</th><th>吃了什麼</th><th>誰</th><th>評分</th><th class="num">金額</th><th></th></tr></thead><tbody>${L2.map(m => {
    const im = [m.thumb, m.photo].find(isImg);
    return `<tr><td style="white-space:nowrap">${esc(m.date.slice(5))} ${esc(m.type)}</td><td>${im ? `<img class="thumb" src="${im}" alt="${esc(m.shop)} 的照片" data-ph="${esc(m.id)}">` : ""}</td>
    <td><b>${esc(m.shop)}</b></td><td>${esc(m.note)}</td><td>${esc([m.byName, m.who].filter(Boolean).join("、"))}</td><td class="stars">${m.star ? "★".repeat(m.star) : ""}</td><td class="num">${money(m.cost)}</td>
    <td style="white-space:nowrap">${m.by === mine || S.mode === "local" ? `<button class="btn ghost sm" data-ed="${esc(m.id)}">改</button> <button class="btn ghost sm" data-del="${esc(m.id)}">刪</button>` : ""}</td></tr>`;
  }).join("")}</tbody></table>` : '<p class="empty">還沒有紀錄。去轉盤抽一家，吃完回來記一筆！</p>';
}
let pendingDel = null;
$("#meals").onclick = async e => {
  const img = e.target.closest("[data-ph]");
  if (img) {
    const m = S.meals.find(x => x.id === img.dataset.ph); if (!m) return;
    $("#vbody").innerHTML = '<p class="note">載入照片中…</p>'; $("#dlgv").showModal();
    try { const src = await api.getPhoto(m); $("#vbody").innerHTML = isImg(src) ? `<img class="photo" src="${src}" alt=""><p>${esc(m.date)} ${esc(m.shop)} ${esc(m.note)}</p>` : "<p>找不到照片</p>"; }
    catch (err) { $("#vbody").innerHTML = "<p>照片載入失敗</p>"; }
    return;
  }
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.ed) { const m = S.meals.find(x => x.id === b.dataset.ed); if (m) openMeal(m.shop, m); }
  if (b.dataset.del) {
    if (pendingDel !== b.dataset.del) { pendingDel = b.dataset.del; b.textContent = "確定刪？"; return; }
    pendingDel = null;
    try { await api.delMeal(b.dataset.del); toast("已刪除"); } catch (err) { toast("刪除失敗"); }
  }
};

// ---------- 統計 ----------
let wOff = 0;
function weekRange() { const s = weekStart(new Date()); s.setDate(s.getDate() + 7 * wOff); const e = new Date(s); e.setDate(e.getDate() + 6); return [s, e]; }
const bars = (rows, max) => rows.map(([l, v, t]) => `<div class="bar"><span>${esc(l)}</span><div><i style="width:${max ? v / max * 100 : 0}%"></i></div><span>${t}</span></div>`).join("");
function renderStats() {
  const [s, e] = weekRange(), S0 = ymd(s), E0 = ymd(e), W = S.meals.filter(m => m.date >= S0 && m.date <= E0);
  $("#weektitle").textContent = "📊 " + (wOff === 0 ? "本週" : wOff === -1 ? "上週" : "那一週") + "統計（" + S0.slice(5).replace("-", "/") + "–" + E0.slice(5).replace("-", "/") + "）";
  const tot = W.reduce((a, m) => a + m.cost, 0), now = new Date(), mon = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
  const mt = S.meals.filter(m => m.date >= mon).reduce((a, m) => a + m.cost, 0);
  const fav = [...new Set(W.map(m => m.shop))].map(n => [n, W.filter(m => m.shop === n).length]).sort((a, b) => b[1] - a[1])[0];
  $("#kpis").innerHTML = `<div class="kpi"><span class="note">這週花了</span><b>${money(tot)}</b></div><div class="kpi"><span class="note">吃了幾餐</span><b>${W.length} 餐</b></div><div class="kpi"><span class="note">平均一餐</span><b>${W.length ? money(tot / W.length) : "–"}</b></div><div class="kpi"><span class="note">本月累計</span><b>${money(mt)}</b></div><div class="kpi"><span class="note">最常去</span><b style="font-size:20px;white-space:normal">${fav ? esc(fav[0]) + "（" + fav[1] + " 次）" : "–"}</b></div>`;
  const days = [...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(d.getDate() + i); const k = ymd(d), v = W.filter(m => m.date === k).reduce((a, m) => a + m.cost, 0); return ["週" + "一二三四五六日"[i] + " " + (d.getMonth() + 1) + "/" + d.getDate(), v, money(v)]; });
  $("#daybars").innerHTML = bars(days, Math.max(...days.map(d => d[1])));
  const whos = [...new Set(W.map(m => m.byName || "未署名"))].map(n => { const v = W.filter(m => (m.byName || "未署名") === n).reduce((a, m) => a + m.cost, 0); return [n, v, money(v)]; }).sort((a, b) => b[1] - a[1]);
  $("#whobars").innerHTML = whos.length ? bars(whos, whos[0][1]) : '<p class="empty">這週還沒有紀錄</p>';
  const cats = [...new Set(W.map(m => catOf(m.cat).n))].map(c => { const n = W.filter(m => catOf(m.cat).n === c).length; return [catOf(c).e + " " + c, n, n + " 餐"]; }).sort((a, b) => b[1] - a[1]);
  $("#catbars").innerHTML = cats.length ? bars(cats, cats[0][1]) : '<p class="empty">這週還沒有紀錄</p>';
  $("#weeklist").innerHTML = W.length ? W.sort((a, b) => a.date.localeCompare(b.date)).map(m => `<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(m.date.slice(5))} ${esc(m.type)}・<b>${esc(m.shop)}</b> ${esc(m.note)}</span><span style="white-space:nowrap">${money(m.cost)}</span></div>`).join("") : '<p class="empty">這週還沒有紀錄</p>';
}
$("#prevw").onclick = () => { wOff--; renderStats(); }; $("#nextw").onclick = () => { wOff++; renderStats(); }; $("#thisw").onclick = () => { wOff = 0; renderStats(); };
$("#copyweek").onclick = async () => {
  const [s, e] = weekRange(), S0 = ymd(s), E0 = ymd(e), W = S.meals.filter(m => m.date >= S0 && m.date <= E0).sort((a, b) => a.date.localeCompare(b.date));
  const txt = `【淡水吃什麼】${S0}～${E0}\n` + W.map(m => `${m.date.slice(5)} ${m.type} ${m.shop}${m.note ? "：" + m.note : ""} ${money(m.cost)}${m.byName ? "（" + m.byName + "）" : ""}`).join("\n") + `\n合計 ${money(W.reduce((a, m) => a + m.cost, 0))}（${W.length} 餐）`;
  try { await navigator.clipboard.writeText(txt); toast("已複製，貼到 LINE 吧"); } catch (err) { toast("瀏覽器不允許複製"); }
};

// ---------- 分頁與啟動 ----------
const TABS = ["spin", "map", "log", "stats", "group"];
function route() {
  const h = location.hash.slice(1), t = TABS.includes(h) ? h : "spin";
  TABS.forEach(x => $("#p-" + x).classList.toggle("on", x === t));
  $$("#nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + t));
  if (t === "spin") drawWheel();
  if (t === "map" && view === "map") { initMap(); if (lmap) setTimeout(() => lmap.invalidateSize(), 50); }
  scrollTo(0, 0);
}
addEventListener("hashchange", route);
let rq = 0;
function renderAll() { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { renderMeals(); renderStats(); renderFilters(); renderShops(); renderLastWin(); renderRecent(); if (!spinning) { pickSlices(); drawWheel(); } }); }
// Google 資料回來後只更新卡片，不要重抽轉盤
let sq = 0;
function renderSoon() { clearTimeout(sq); sq = setTimeout(() => { renderShops(); renderLastWin(); renderRecent(); }, 50); }
// 對話框點背景就關閉
for (const d of $$("#dlgwin,#dlgp,#dlgv")) d.addEventListener("click", e => { if (e.target === d) d.close(); });

renderFilters(); route(); renderAll(); renderGroup();
initFirebase();
loadPlaces().then(({ items, src }) => {
  S.places = items;
  $("#dataSrc").textContent = src === "fail" ? "店家資料下載失敗，先用備用清單" : `淡水店家資料 ${items.length} 家（OpenStreetMap${src === "stale" ? "，舊資料" : ""}）`;
  if (src === "fail") toast("店家資料下載失敗，先用備用清單");
  renderAll();
});

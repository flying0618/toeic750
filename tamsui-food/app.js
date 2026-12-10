// 淡水今天吃什麼
// 店家：OpenStreetMap（免費，整個淡水區）｜地圖：Leaflet + OSM 圖磚｜評分價錢評論照片：本站使用者（Firebase 免費方案）
const CFG = window.TSF_CONFIG || {};
const FB_VER = "12.18.0";

// ---------- 小工具 ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isImg = s => typeof s === "string" && s.startsWith("data:image/");
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const money = n => "$" + Math.round(n || 0).toLocaleString("zh-TW");
const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2600); };
const setSync = t => $("#sync").textContent = t;
const clean = o => { const r = {}; for (const k in o) if (o[k] !== undefined && k !== "id") r[k] = o[k]; return r; };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
function weekStart(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
function distM(a, b) { const R = 6371000, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lon - a.lon) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
const fmtDist = m => m < 1000 ? Math.round(m / 10) * 10 + " 公尺" : (m / 1000).toFixed(1) + " 公里";
const gSearch = s => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s.n + " 淡水");
const gDir = s => s.lat ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}` : gSearch(s);
const gEmbed = s => "https://www.google.com/maps?q=" + encodeURIComponent(s.n + " 淡水") + (s.lat ? `&ll=${s.lat},${s.lon}` : "") + "&z=17&hl=zh-TW&output=embed";

// ---------- 分類 ----------
const CATS = ["小吃", "中式台菜", "日式", "西式早午餐", "火鍋燒烤", "甜點冰品", "宵夜"];
const CAT_COL = { "小吃": ["#ffb703", "#fb8500"], "中式台菜": ["#e63946", "#a4161a"], "日式": ["#457b9d", "#1d3557"], "西式早午餐": ["#2a9d8f", "#196c62"], "火鍋燒烤": ["#d62828", "#6a040f"], "甜點冰品": ["#f15bb5", "#9b5de5"], "宵夜": ["#5b6fb6", "#2b2d6e"] };
// 類型參考價：我依台灣一般行情估的範圍，不是店家資料
const CAT_PRICE = { "小吃": "$50–150", "中式台菜": "$100–300", "日式": "$150–400", "西式早午餐": "$150–350", "火鍋燒烤": "$300–700", "甜點冰品": "$50–150", "宵夜": "$50–200" };
function guessCat(t) {
  const n = (t.name || "") + " " + (t["name:zh"] || ""), cu = (t.cuisine || "").toLowerCase(), am = t.amenity || "", sh = t.shop || "";
  const has = re => re.test(n);
  if (am === "cafe" || am === "ice_cream" || /bakery|pastry|confectionery|tea|coffee|beverages/.test(sh) || /coffee|bubble_tea|tea|dessert|ice_cream|cake|juice|donut/.test(cu) || has(/咖啡|茶|冰|豆花|甜|蛋糕|麵包|烘焙|奶|飲|果汁|甜點|鬆餅|布丁|麻糬|餅/)) return "甜點冰品";
  if (am === "bbq" || /hot_pot|barbecue|bbq|grill|korean_bbq/.test(cu) || has(/鍋|燒肉|燒烤|烤肉|涮/)) return "火鍋燒烤";
  if (/japanese|sushi|ramen|udon|izakaya/.test(cu) || has(/拉麵|壽司|丼|日式|居酒屋|定食|烏龍|和食|燒鳥/)) return "日式";
  if (/italian|american|burger|pizza|steak|french|breakfast|brunch|western|sandwich|mexican|spanish|chicken/.test(cu) || has(/早午餐|漢堡|義大利|披薩|牛排|早餐|堡|麥當勞|肯德基|摩斯|bistro|cafe/i)) return "西式早午餐";
  if (has(/雞排|鹹酥雞|滷味|炸|關東煮|宵夜|鴨頭|串/)) return "宵夜";
  if (am === "fast_food" || has(/阿給|魚丸|小吃|臭豆腐|腸|粽|肉圓|蚵仔|米糕|碗粿|蛋餅|飯糰|鐵蛋|魚酥/)) return "小吃";
  return "中式台菜";
}
// 區域中心點（我依地圖估的大約位置）
const AREAS = [["老街/捷運站", 25.1695, 121.4410], ["淡江/英專路", 25.1745, 121.4515], ["新市鎮/沙崙", 25.1880, 121.4250], ["紅樹林/竹圍", 25.1420, 121.4620]];
function areaOf(lat, lon) {
  let best = 4, bd = 2000;
  AREAS.forEach(([, a, b], i) => { const d = distM({ lat, lon }, { lat: a, lon: b }); if (d < bd) { bd = d; best = i; } });
  return best;
}
const AREA_NAMES = [...AREAS.map(a => a[0]), "其他"];
const CHEERS = ["加油！好運來！", "轉起來～", "今天一定好吃！", "肚子餓了嗎？", "命運之輪啟動！", "衝啊！"];

// ---------- 店家資料：OpenStreetMap ----------
const OSM_KEY = "tsfood.osm.v1", OSM_TTL = 3 * 864e5;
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
  $("#dataSrc").textContent = "下載淡水店家資料中…";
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
// 下載失敗時的備用清單（2026 年淡水美食文章出現過的店，沒有座標）
const BASE = ["老店淡水魚丸|小吃", "福又又|小吃", "淡水老牌阿給|小吃", "好好食廣東腸粉|小吃", "萃年華滷味|小吃", "半坪屋手工糯米腸|小吃", "淡暮拉麵|日式", "藏室 Hidden Burger|西式早午餐", "胖達關東煮|宵夜", "圓圓古早味蛋糕|甜點冰品", "朝日夫婦|甜點冰品", "淡水文森食堂|西式早午餐", "大吉祥香豆富|小吃", "無名手工蒸餃|中式台菜", "高記東山鴨頭|宵夜", "淡水滬尾豆花店|甜點冰品", "杜鵑窩冰店|甜點冰品", "海宴新台菜會館|中式台菜", "芎經園|中式台菜", "磚腳麻辣鍋|火鍋燒烤"]
  .map((x, i) => { const [n, c] = x.split("|"); return { id: "b" + i, n, c, a: 4, lat: null, lon: null, addr: "", hours: "" }; });

// ---------- 狀態 ----------
const S = { mode: "local", meals: [], shops: [], hidden: [], groups: [], gid: null, user: null, fb: null, places: [], sum: {} };
{ const x = lsGet("tsfood.v2", {}); S.meals = Array.isArray(x) ? x : x.meals || []; S.shops = x.shops || []; S.hidden = x.hidden || []; }
const saveLocal = () => { if (!lsSet("tsfood.v2", { meals: S.meals, shops: S.shops, hidden: S.hidden })) toast("這台裝置空間不足，照片可能太多"); };
let nick = ""; try { nick = localStorage.getItem("tsfood.nick") || ""; } catch (e) { }
let me = null;   // {lat, lon}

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
function setSyncName() { const g = S.groups.find(x => x.id === S.gid); setSync("已雲端備份・" + (g ? g.name : "")); }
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
  if (!S.fb || !S.user) { p.innerHTML = `<p class="note">${S.fb ? "連線中…" : "雲端功能沒有設定，紀錄只存在這台裝置。"}</p>` + nickHTML; bindNick(); return; }
  const link = g => location.origin + location.pathname + "?g=" + g.id;
  p.innerHTML = nickHTML + `<p class="note">不用註冊。把群組連結傳到 LINE，大家點開就記在同一本帳；換手機點同一個連結就回來了。<b>請把連結存好。</b></p><div id="uploadlocal"></div>` +
    S.groups.map(g => `<div class="grp"><div><b>${esc(g.name)}</b>${g.id === S.gid ? ' <span class="tag">目前</span>' : ""}<div class="note">${Object.keys(g.memberNames || {}).length} 人：${Object.values(g.memberNames || {}).map(esc).join("、")}</div><div class="note" style="overflow-wrap:anywhere">${esc(link(g))}</div></div>
    <div class="row" style="margin:0"><button class="btn sm" data-inv="${esc(g.id)}">複製群組連結</button>${g.id !== S.gid ? `<button class="btn ghost sm" data-sel="${esc(g.id)}">切換</button>` : ""}<button class="btn ghost sm" data-ren="${esc(g.id)}">改名</button></div></div>`).join("") +
    `<div class="row" style="justify-content:flex-start;margin-top:14px"><input id="gname" placeholder="群組名稱，例如：公司午餐團" maxlength="40" style="max-width:280px"><button class="btn red" id="gnew">建立新群組</button></div>
    <p class="note">只有拿到連結的人看得到群組紀錄和照片，所以只傳給自己人。</p>`;
  bindNick(); offerUpload();
}
function bindNick() {
  const i = $("#nick"); if (!i) return;
  i.onchange = () => { setNick(i.value.trim()); toast("暱稱已更新"); };
}
function setNick(v) {
  if (!v || v === nick) return; nick = v; try { localStorage.setItem("tsfood.nick", nick); } catch (e) { }
  if (S.mode === "cloud") { const { fs, db } = S.fb; fs.updateDoc(fs.doc(db, "groups", S.gid), { ["memberNames." + S.user.uid]: nick }).catch(() => { }); }
}
$("#grouppanel").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b || !S.fb) return;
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

// ---------- 公開評分：所有使用者一起累積 ----------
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

// ---------- 定位 ----------
function locate() {
  return new Promise(res => {
    const info = t => { $("#locinfo1").textContent = t; $("#locinfo2").textContent = t; };
    if (!navigator.geolocation) { info("這個瀏覽器不支援定位"); return res(null); }
    info("定位中…");
    navigator.geolocation.getCurrentPosition(p => {
      me = { lat: p.coords.latitude, lon: p.coords.longitude };
      const far = distM(me, { lat: 25.17, lon: 121.44 }) > 15000;
      info(far ? "你目前不在淡水附近，距離會很遠喔" : `已定位（誤差約 ${Math.round(p.coords.accuracy)} 公尺）`);
      if (!F.near && !far) F.near = 1000;
      $("#sort").value = "near"; renderFilters(); renderAll(); showMe(); res(me);
    }, e => { info(e.code === 1 ? "你拒絕了定位權限，可以到瀏覽器設定打開" : "定位失敗，請到戶外或稍後再試"); res(null); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
}
$("#locate1").onclick = locate; $("#locate2").onclick = locate;

// ---------- 篩選 ----------
const F = { c: new Set(), a: null, near: 0, r: 0 };
function allShops() {
  const base = S.places.length ? S.places : BASE;
  return [...base, ...S.shops.map(s => ({ ...s, u: 1 }))].filter(s => !S.hidden.includes(s.id));
}
const distOf = s => me && s.lat ? distM(me, s) : 1e9;
function myRating(name) { const r = S.meals.filter(m => m.shop === name && m.star > 0); return r.length ? r.reduce((a, m) => a + m.star, 0) / r.length : 0; }
function pool() {
  const ws = ymd(weekStart(new Date())), eaten = new Set(S.meals.filter(m => m.date >= ws).map(m => m.shop));
  return allShops().filter(s => {
    if (F.c.size && !F.c.has(s.c)) return false;
    if (F.a !== null && s.a !== F.a) return false;
    if (F.near && distOf(s) > F.near) return false;
    const st = stat(s);
    if (F.r && st.avg < F.r) return false;
    if (st.closed >= 2 && st.closed > st.n) return false;
    if ($("#norepeat").checked && eaten.has(s.n)) return false;
    return true;
  });
}
function chipRow(el, items, isOn, onPick) {
  el.innerHTML = items.map(([v, l], i) => `<button class="chip ${isOn(v) ? "on" : ""}" data-i="${i}">${esc(l)}</button>`).join("");
  el.onclick = e => { const b = e.target.closest("button"); if (!b) return; onPick(items[+b.dataset.i][0]); renderFilters(); filtersChanged(); };
}
function renderFilters() {
  chipRow($("#fcat"), [["*", "全部"], ...CATS.map(c => [c, c])], v => v === "*" ? !F.c.size : F.c.has(v), v => { if (v === "*") F.c.clear(); else F.c.has(v) ? F.c.delete(v) : F.c.add(v); });
  chipRow($("#farea"), [["all", "全淡水"], ["n500", "我附近 500 公尺"], ["n1000", "1 公里"], ["n3000", "3 公里"], ...AREA_NAMES.map((a, i) => [i, a])],
    v => v === "all" ? F.a === null && !F.near : typeof v === "string" && v[0] === "n" ? F.near === +v.slice(1) : F.a === v,
    v => {
      if (v === "all") { F.a = null; F.near = 0; }
      else if (typeof v === "string" && v[0] === "n") { F.near = +v.slice(1); F.a = null; if (!me) locate(); }
      else { F.a = v; F.near = 0; }
    });
  chipRow($("#frate"), [[0, "不限"], [4, "大家評 4 星以上"], [4.5, "4.5 星以上"]], v => F.r === v, v => { F.r = v; });
}
function filtersChanged() { pickSlices(); drawWheel(); shown = PAGE; renderShops(); }

// ---------- 轉盤 ----------
const cv = $("#wheel"), ctx = cv.getContext("2d");
let slices = [], rot = 0, spinning = false;
function pickSlices() {
  const p = pool().slice();
  for (let i = p.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  slices = p.slice(0, 12);
  $("#poolinfo").textContent = p.length ? `符合條件的有 ${p.length} 家，轉盤上放 ${slices.length} 家${p.length > 12 ? "（按「換一批」換別家）" : ""}。` : (F.near && !me ? "先按「找我附近的店」開啟定位。" : "沒有符合的店，放寬一下條件吧。");
  $("#go").disabled = !slices.length;
}
function drawWheel() {
  const W = cv.clientWidth; if (!W) return;
  const dpr = devicePixelRatio || 1; cv.width = cv.height = W * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const r = W / 2, n = slices.length; ctx.clearRect(0, 0, W, W);
  if (!n) { ctx.fillStyle = "#ccc"; ctx.beginPath(); ctx.arc(r, r, r, 0, 7); ctx.fill(); return; }
  const seg = 2 * Math.PI / n, alt = ["#ffc83d", "#d8342a", "#fff3d6", "#136f7a", "#ff8a3d", "#f7a8c4"], fsz = Math.max(12, Math.min(18, W / 26));
  for (let i = 0; i < n; i++) {
    const a0 = rot + i * seg - Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(r, r); ctx.arc(r, r, r, a0, a0 + seg); ctx.closePath();
    const col = alt[i % (n % 6 === 1 && n > 1 ? 5 : 6)]; ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = "#8f1d16"; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.translate(r, r); ctx.rotate(a0 + seg / 2); ctx.textAlign = "right"; ctx.textBaseline = "middle";
    ctx.fillStyle = ["#d8342a", "#136f7a"].includes(col) ? "#fff" : "#2b1a12";
    let name = slices[i].n; const max = Math.floor((r * 0.62) / fsz); if (name.length > max) name = name.slice(0, max - 1) + "…";
    ctx.font = `900 ${fsz}px "Noto Sans TC",sans-serif`; ctx.fillText(name, r - 14, 0); ctx.restore();
  }
}
const wheelRO = new ResizeObserver(() => drawWheel()); wheelRO.observe(cv);
$("#bulbs").innerHTML = Array.from({ length: 24 }, (_, i) => `<i style="transform:translate(-50%,-50%) rotate(${i / 24 * 2 * Math.PI}rad) translateY(calc(-1 * (min(92vw,460px)/2 + 5px)))"></i>`).join("");
let AC = null;
const ac = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch (e) { AC = null; } };
function tone(f, d, type = "square", v = .08, t0 = 0) {
  if (!AC || $("#mute").checked) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + t0;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + .02);
}
const tick = () => tone(1400, .03, "square", .05);
const fanfare = () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, .18, "triangle", .12, i * .11)); tone(1319, .5, "triangle", .1, .45); };
function speak(t) { if ($("#mute").checked) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = "zh-TW"; u.rate = 1.1; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { } }
$("#go").onclick = () => {
  if (spinning || !slices.length) return;
  ac(); spinning = true; $("#go").disabled = true; $("#wbox").classList.add("spinning"); $("#result").classList.remove("on");
  const ch = CHEERS[Math.random() * CHEERS.length | 0]; $("#cheer").textContent = ch; speak(ch);
  const n = slices.length, seg = 2 * Math.PI / n, win = Math.random() * n | 0, TAU = 2 * Math.PI;
  const base = ((-(win * seg + seg / 2)) % TAU + TAU) % TAU, cur = ((rot % TAU) + TAU) % TAU;
  const target = rot + (base - cur + TAU) % TAU + TAU * (5 + (Math.random() * 2 | 0)) + (Math.random() - .5) * seg * .6;
  const start = rot, dur = matchMedia("(prefers-reduced-motion: reduce)").matches ? 800 : 4600, t0 = performance.now();
  let last = Math.floor(start / seg);
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
    rot = start + (target - start) * e;
    const cs = Math.floor(rot / seg); if (cs !== last) { last = cs; tick(); }
    drawWheel();
    if (k < 1) requestAnimationFrame(step);
    else { spinning = false; $("#go").disabled = false; $("#wbox").classList.remove("spinning"); done(slices[win]); }
  };
  requestAnimationFrame(step);
};
function done(s) {
  fanfare(); speak("今天吃" + s.n); $("#cheer").textContent = "就決定是你了！";
  $("#result").innerHTML = `<div class="note">今天就吃</div>` + placeHead(s, true) +
    `<div id="rg" style="margin-top:8px"></div><div class="row"><button class="btn red" id="seeit">看評論、照片</button><a class="btn" href="${esc(gDir(s))}" target="_blank" rel="noopener">導航過去</a><button class="btn ghost" id="again">再轉一次</button></div>`;
  $("#result").classList.add("on");
  if (CFG.mapsKey) renderGoogle(s, $("#rg"), false);
  $("#seeit").onclick = () => openPlace(s);
  $("#again").onclick = () => $("#go").click();
}
$("#reshuffle").onclick = () => { pickSlices(); drawWheel(); };
$("#norepeat").onchange = filtersChanged;

// ---------- 店家卡片（封面：大家上傳的真實照片，沒有就用插畫） ----------
function coverHTML(s, st) {
  const [c1, c2] = CAT_COL[s.c] || ["#999", "#555"], d = distOf(s);
  const dist = d < 1e9 ? `<span class="dist">${fmtDist(d)}</span>` : "";
  if (st.cover) return `<div class="cover"><img src="${st.cover}" alt="${esc(s.n)} 的照片" loading="lazy">${dist}</div>`;
  return `<div class="cover" style="background:linear-gradient(135deg,${c1},${c2})"><span class="ill">${esc([...s.n][0] || "吃")}</span>${dist}</div>`;
}
function scoreHTML(s, st) {
  const mr = myRating(s.n);
  return `<div class="tags">${st.n ? `<span class="tag stars">★ ${st.avg.toFixed(1)}（${st.n} 則）</span>` : `<span class="tag">還沒有評分</span>`}
    <span class="tag">${st.pn ? `人均約 ${money(st.price)}` : `${CAT_PRICE[s.c] || ""}（類型估計）`}</span><span class="tag">${esc(s.c)}</span><span class="tag">${esc(AREA_NAMES[s.a] || "")}</span>
    ${mr ? `<span class="tag">我們評 ${mr.toFixed(1)} ★</span>` : ""}${st.closed ? `<span class="tag warn">${st.closed} 人回報歇業</span>` : ""}${s.u ? '<span class="tag">我們加的</span>' : ""}</div>`;
}
function placeHead(s, big) {
  const st = stat(s);
  return `<div class="${big ? "big" : ""}">${coverHTML(s, st)}</div><b style="margin-top:8px">${esc(s.n)}</b>${scoreHTML(s, st)}
    ${s.addr ? `<div class="note">${esc(s.addr)}</div>` : ""}${s.hours ? `<div class="note">營業時間（OSM 資料）：${esc(s.hours)}</div>` : ""}`;
}

// ---------- 地圖與清單 ----------
const PAGE = 40; let shown = PAGE, lmap = null, layer = null, meMarker = null;
function initMap() {
  if (lmap || !window.L) return;
  lmap = L.map("lmap", { preferCanvas: true, scrollWheelZoom: false }).setView([25.172, 121.445], 14);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(lmap);
  layer = L.layerGroup().addTo(lmap);
  lmap.on("popupopen", e => { const b = e.popup.getElement().querySelector("[data-open]"); if (b) b.onclick = () => { const s = allShops().find(x => x.id === b.dataset.open); if (s) openPlace(s); }; });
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
  for (const s of pool()) {
    if (!s.lat) continue;
    const st = stat(s), col = (CAT_COL[s.c] || ["#d8342a"])[0];
    L.circleMarker([s.lat, s.lon], { radius: st.n ? 8 : 6, color: "#fff", weight: 1.5, fillColor: col, fillOpacity: .95 })
      .bindPopup(`<b>${esc(s.n)}</b><br>${esc(s.c)}${st.n ? `・★ ${st.avg.toFixed(1)}（${st.n}）` : ""}${st.pn ? `・人均約 ${money(st.price)}` : ""}<br><button class="btn sm" style="margin-top:6px" data-open="${esc(s.id)}">看店家</button>`)
      .addTo(layer);
  }
}
function sortedList() {
  const q = $("#q").value.trim().toLowerCase(), so = $("#sort").value;
  const L0 = pool().filter(s => !q || (s.n + (s.addr || "") + s.c).toLowerCase().includes(q));
  const by = { near: (a, b) => distOf(a) - distOf(b) || a.n.localeCompare(b.n, "zh-Hant"), rate: (a, b) => stat(b).avg - stat(a).avg || stat(b).n - stat(a).n, cnt: (a, b) => stat(b).n - stat(a).n, name: (a, b) => a.n.localeCompare(b.n, "zh-Hant") };
  return L0.sort(so === "near" && !me ? by.rate : by[so]);
}
function renderShops() {
  const L1 = sortedList();
  $("#listinfo").textContent = `共 ${L1.length} 家${me ? "" : "（按「找我附近的店」可以依距離排序）"}`;
  $("#shops").innerHTML = L1.length ? L1.slice(0, shown).map(s => { const st = stat(s); return `<div class="shop" data-open="${esc(s.id)}" tabindex="0" role="button" aria-label="${esc(s.n)}">${coverHTML(s, st)}<div class="bd"><h3>${esc(s.n)}</h3>${scoreHTML(s, st)}</div></div>`; }).join("") : '<p class="empty">沒有符合的店家。</p>';
  $("#moreshops").hidden = L1.length <= shown;
  renderMarkers();
}
$("#moreshops").onclick = () => { shown += PAGE; renderShops(); };
$("#shops").onclick = e => { const c = e.target.closest("[data-open]"); if (c) { const s = allShops().find(x => x.id === c.dataset.open); if (s) openPlace(s); } };
$("#shops").onkeydown = e => { if (e.key === "Enter") $("#shops").onclick(e); };
$("#q").oninput = () => { shown = PAGE; renderShops(); }; $("#sort").onchange = () => { if ($("#sort").value === "near" && !me) locate(); renderShops(); };


// ---------- Google 地圖即時資料（有設定金鑰才會用；每日用量上限設在免費額度內） ----------
// 依 Google 條款，評分、評論、照片不能存起來，只放在這次開啟頁面的記憶體裡。
let gLib = null, gLoading = null, gOut = false;
const gMem = new Map();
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
const G_FIELDS = ["id", "displayName", "rating", "userRatingCount", "priceLevel", "priceRange", "businessStatus", "googleMapsURI", "formattedAddress", "reviews", "photos"];
async function googleInfo(s) {
  if (gMem.has(s.id)) return gMem.get(s.id);
  if (gOut) return { err: "quota" };
  const lib = await loadGoogle(); if (!lib) return { err: "off" };
  const req = { textQuery: s.n + (s.lat ? "" : " 淡水"), language: "zh-TW", region: "tw", maxResultCount: 1 };
  if (s.lat) req.locationBias = { center: { lat: s.lat, lng: s.lon }, radius: 300 };
  let places;
  try { ({ places } = await lib.Place.searchByText({ ...req, fields: G_FIELDS })); }
  catch (e) {
    const m = String(e && (e.message || e));
    if (/RESOURCE_EXHAUSTED|quota|429/i.test(m)) { gOut = true; return { err: "quota" }; }
    try { ({ places } = await lib.Place.searchByText({ ...req, fields: G_FIELDS.filter(f => f !== "priceRange") })); }
    catch (e2) { console.error(e2); if (/RESOURCE_EXHAUSTED|quota|429/i.test(String(e2.message))) { gOut = true; return { err: "quota" }; } return { err: "fail" }; }
  }
  const p = places && places[0];
  const r = p ? { p, far: s.lat && p.location ? distM({ lat: s.lat, lon: s.lon }, { lat: p.location.lat(), lon: p.location.lng() }) > 400 : false } : { err: "none" };
  gMem.set(s.id, r); return r;
}
function gPrice(p) {
  const pr = p.priceRange, num = x => x && (x.units != null ? Number(x.units) : null);
  if (pr && (pr.startPrice || pr.endPrice)) { const a = num(pr.startPrice), b = num(pr.endPrice); if (a != null || b != null) return `$${a ?? ""}${b != null ? "–" + b : "+"}`; }
  const lv = String(p.priceLevel || "");
  return /VERY_EXPENSIVE/.test(lv) ? "$$$$" : /INEXPENSIVE/.test(lv) ? "$" : /MODERATE/.test(lv) ? "$$" : /EXPENSIVE/.test(lv) ? "$$$" : "";
}
async function renderGoogle(s, el, full) {
  if (!CFG.mapsKey) { el.innerHTML = `<iframe class="embed" src="${esc(gEmbed(s))}" title="${esc(s.n)} 的 Google 地圖" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`; return; }
  el.innerHTML = `<p class="note">讀取 Google 評分中…</p>`;
  const r = await googleInfo(s);
  if (r.err) {
    el.innerHTML = `<p class="note">${r.err === "quota" ? "今天的 Google 免費查詢次數用完了，明天會恢復。" : r.err === "none" ? "Google 地圖上找不到這家店。" : "Google 資料暫時讀不到。"}<a href="${esc(gSearch(s))}" target="_blank" rel="noopener">直接到 Google 地圖看</a></p>`;
    return;
  }
  const p = r.p, bs = String(p.businessStatus || "OPERATIONAL"), price = gPrice(p), url = (p.googleMapsURI || "").startsWith("https://") ? p.googleMapsURI : gSearch(s);
  let html = `<div class="score"><b>★ ${p.rating ? p.rating.toFixed(1) : "–"}</b><span>${(p.userRatingCount || 0).toLocaleString("zh-TW")} 則 Google 評論</span>${price ? `<span class="tag">Google 價位 ${esc(price)}</span>` : ""}
    ${bs === "CLOSED_PERMANENTLY" ? '<span class="tag warn">Google 顯示：永久歇業</span>' : bs === "CLOSED_TEMPORARILY" ? '<span class="tag warn">Google 顯示：暫停營業</span>' : ""}</div>
    ${r.far || (p.displayName && p.displayName !== s.n) ? `<p class="note">Google 上對到的是「${esc(p.displayName || "")}」${p.formattedAddress ? "（" + esc(p.formattedAddress) + "）" : ""}，請確認是不是同一家。</p>` : ""}`;
  if (full) {
    const ph = (p.photos || [])[0];
    if (ph) {
      try {
        const au = (ph.authorAttributions || [])[0];
        html += `<img class="photo" style="margin-top:8px;max-height:280px;object-fit:cover" src="${esc(ph.getURI({ maxWidth: 800, maxHeight: 600 }))}" alt="${esc(s.n)} 的 Google 照片" loading="lazy">` +
          (au ? `<div class="attr">照片：${(au.uri || "").startsWith("https://") ? `<a href="${esc(au.uri)}" target="_blank" rel="noopener">${esc(au.displayName || "Google 使用者")}</a>` : esc(au.displayName || "")}</div>` : "");
      } catch (e) { }
    }
    const rv = p.reviews || [];
    html += rv.length ? rv.map(x => {
      const a = x.authorAttribution || {}, u = (a.uri || "").startsWith("https://") ? a.uri : "";
      return `<div class="rv"><div><span class="stars">${"★".repeat(Math.round(x.rating || 0))}</span> <span class="note">${esc(x.relativePublishTimeDescription || "")}</span></div><div>${esc(x.text || "")}</div><div class="note">— ${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(a.displayName || "Google 使用者")}</a>` : esc(a.displayName || "Google 使用者")}</div></div>`;
    }).join("") : "";
    html += `<p class="attr">資料來源：Google 地圖・Google 最多提供 5 則評論，<a href="${esc(url)}" target="_blank" rel="noopener">到 Google 地圖看全部</a></p>`;
  }
  el.innerHTML = html;
}

// ---------- 店家頁 ----------
async function openPlace(s) {
  const st = stat(s), body = $("#pbody");
  body.innerHTML = placeHead(s, true) + `
   <div class="row" style="justify-content:flex-start"><a class="btn" href="${esc(gDir(s))}" target="_blank" rel="noopener">導航過去</a><button class="btn red" id="peat">記一餐 / 寫評論</button><a class="btn ghost" href="${esc(gSearch(s))}" target="_blank" rel="noopener">Google 評論</a></div>
   <h3 style="margin:16px 0 4px">Google 評分與評論</h3><div id="pg"></div>
   <h3 style="margin:16px 0 4px">大家的評論與照片</h3><div id="prv"><p class="note">${S.fb ? "載入中…" : "雲端沒有設定，看不到評論。"}</p></div>
   <div class="row" style="justify-content:flex-start;margin-top:12px">${s.phone ? `<span class="note">電話：${esc(s.phone)}</span>` : ""}<button class="btn ghost sm" id="pclosed">回報已歇業</button></div>`;
  $("#dlgp").showModal();
  renderGoogle(s, $("#pg"), true);
  $("#peat").onclick = () => { $("#dlgp").close(); openMeal(s.n, null, s); };
  $("#pclosed").onclick = async () => {
    const b = $("#pclosed"); if (b.textContent !== "確定這家關了？") { b.textContent = "確定這家關了？"; return; }
    try { if (S.mode === "cloud") await api.hide(s.id); await reportClosed(s); toast("謝謝回報！你的群組不會再抽到這家"); $("#dlgp").close(); } catch (e) { toast("回報失敗"); }
  };
  if (!S.fb) return;
  try {
    const { fs, db } = S.fb;
    const snap = await fs.getDocs(fs.query(fs.collection(db, "places", s.id, "reviews"), fs.orderBy("at", "desc"), fs.limit(20)));
    const rv = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const pics = rv.filter(r => isImg(r.thumb));
    $("#prv").innerHTML = (pics.length ? `<div class="gal">${pics.map(r => `<img src="${r.thumb}" alt="${esc(s.n)} 的照片" data-rid="${esc(r.id)}">`).join("")}</div>` : "") +
      (rv.length ? rv.map(r => `<div class="rv"><div><span class="stars">${"★".repeat(Math.max(0, Math.min(5, r.star | 0)))}</span> <b>${esc(r.name)}</b> <span class="note">${esc(new Date(r.at).toLocaleDateString("zh-TW"))}${r.cost > 0 ? `・${money(r.cost)}` : ""}</span></div><div>${esc(r.text)}</div></div>`).join("")
        : `<p class="note">還沒有人評論。吃完記一餐，勾「公開成評論」就會出現在這裡。</p>`);
    $("#prv").onclick = async e => {
      const im = e.target.closest("[data-rid]"); if (!im) return;
      $("#vbody").innerHTML = '<p class="note">載入照片中…</p>'; $("#dlgv").showModal();
      const d = await fs.getDoc(fs.doc(db, "places", s.id, "photos", im.dataset.rid)).catch(() => null);
      const src = d && d.exists() && isImg(d.data().data) ? d.data().data : im.src;
      $("#vbody").innerHTML = `<img class="photo" src="${src}" alt="">`;
    };
  } catch (e) { console.error(e); $("#prv").innerHTML = '<p class="note">評論載入失敗</p>'; }
}

// ---------- 新增店家 ----------
$("#scat").innerHTML = CATS.map(c => `<option>${c}</option>`).join("");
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
    id: editId || "m" + Date.now() + (Math.random() * 1e3 | 0), shop, placeId: s ? s.id : (old && old.placeId) || "", cat: s ? s.c : (old && old.cat) || "其他",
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
  $("#weektitle").textContent = (wOff === 0 ? "本週" : wOff === -1 ? "上週" : "那一週") + "統計（" + S0.slice(5).replace("-", "/") + "–" + E0.slice(5).replace("-", "/") + "）";
  const tot = W.reduce((a, m) => a + m.cost, 0), now = new Date(), mon = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
  const mt = S.meals.filter(m => m.date >= mon).reduce((a, m) => a + m.cost, 0);
  const fav = [...new Set(W.map(m => m.shop))].map(n => [n, W.filter(m => m.shop === n).length]).sort((a, b) => b[1] - a[1])[0];
  $("#kpis").innerHTML = `<div class="kpi"><span class="note">這週花了</span><b>${money(tot)}</b></div><div class="kpi"><span class="note">吃了幾餐</span><b>${W.length} 餐</b></div><div class="kpi"><span class="note">平均一餐</span><b>${W.length ? money(tot / W.length) : "–"}</b></div><div class="kpi"><span class="note">本月累計</span><b>${money(mt)}</b></div><div class="kpi"><span class="note">最常去</span><b style="font-size:20px;white-space:normal">${fav ? esc(fav[0]) + "（" + fav[1] + " 次）" : "–"}</b></div>`;
  const days = [...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(d.getDate() + i); const k = ymd(d), v = W.filter(m => m.date === k).reduce((a, m) => a + m.cost, 0); return ["週" + "一二三四五六日"[i] + " " + (d.getMonth() + 1) + "/" + d.getDate(), v, money(v)]; });
  $("#daybars").innerHTML = bars(days, Math.max(...days.map(d => d[1])));
  const whos = [...new Set(W.map(m => m.byName || "未署名"))].map(n => { const v = W.filter(m => (m.byName || "未署名") === n).reduce((a, m) => a + m.cost, 0); return [n, v, money(v)]; }).sort((a, b) => b[1] - a[1]);
  $("#whobars").innerHTML = whos.length ? bars(whos, whos[0][1]) : '<p class="empty">這週還沒有紀錄</p>';
  const cats = [...new Set(W.map(m => m.cat))].map(c => { const n = W.filter(m => m.cat === c).length; return [c, n, n + " 餐"]; }).sort((a, b) => b[1] - a[1]);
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
  TABS.forEach(x => $("#" + x).classList.toggle("on", x === t));
  document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + t));
  if (t === "spin") drawWheel();
  if (t === "map") { initMap(); if (lmap) setTimeout(() => lmap.invalidateSize(), 50); }
}
addEventListener("hashchange", route);
let rq = 0;
function renderAll() { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { renderMeals(); renderStats(); renderShops(); if (!spinning) { pickSlices(); drawWheel(); } }); }

renderFilters(); route(); renderAll(); renderGroup();
initFirebase();
loadPlaces().then(({ items, src }) => {
  S.places = items;
  $("#dataSrc").textContent = src === "fail" ? "店家資料下載失敗，先用備用清單" : `淡水店家 ${items.length} 家${src === "stale" ? "（舊資料）" : ""}`;
  renderAll();
});

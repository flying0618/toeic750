// 淡水今天吃什麼：轉盤、Google 地圖即時店家、Firebase 雲端紀錄
const CFG = window.TSF_CONFIG || {};
const FB_VER = "12.18.0";

// ---------- 小工具 ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = u => (typeof u === "string" && u.startsWith("https://")) ? u : "";
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const money = n => "$" + Math.round(n || 0).toLocaleString("zh-TW");
const gsearch = n => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(n + " 淡水");
const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2400); };
const setSync = t => $("#sync").textContent = t;
function weekStart(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }

// ---------- 分類與地區 ----------
const CATS = [
  ["小吃", "小吃"], ["中式台菜", "台菜 中式餐廳 熱炒"], ["日式", "日式料理 拉麵 壽司 丼飯"],
  ["西式早午餐", "早午餐 義大利麵 漢堡 西餐"], ["火鍋燒烤", "火鍋 燒肉 燒烤"],
  ["甜點冰品", "甜點 冰品 豆花 咖啡廳"], ["宵夜", "宵夜 滷味 鹹酥雞 炸物"]
];
// 範圍是依地圖目測的大約矩形，不是行政區界
const AREAS = [
  ["老街/捷運站", { south: 25.162, north: 25.178, west: 121.430, east: 121.449 }],
  ["淡江/英專路", { south: 25.166, north: 25.184, west: 121.443, east: 121.460 }],
  ["新市鎮", { south: 25.176, north: 25.205, west: 121.400, east: 121.440 }],
  ["紅樹林/竹圍", { south: 25.128, north: 25.162, west: 121.448, east: 121.476 }],
];
const ALL_TAMSUI = { south: 25.125, north: 25.210, west: 121.395, east: 121.480 };
const CHEERS = ["加油！好運來！", "轉起來～", "今天一定好吃！", "肚子餓了嗎？", "命運之輪啟動！", "衝啊！"];

// 沒有 Google 金鑰時用的內建清單（2026 年淡水美食文章出現過的店）
const BASE = [
  ["老店淡水魚丸", 0, 0], ["福又又", 0, 0], ["淡水老牌阿給", 0, 0], ["好好食廣東腸粉", 0, 0], ["萃年華滷味", 0, 0],
  ["半坪屋手工糯米腸", 0, 0], ["阿香魩仔魚烤鳥蛋", 0, 0], ["福哥石頭餅", 0, 0], ["淡暮拉麵", 2, 0], ["藏室 Hidden Burger", 3, 0],
  ["胖達關東煮", 6, 0], ["圓圓古早味蛋糕", 5, 0], ["朝日夫婦", 5, 0], ["麻吉奶奶鮮奶麻糬", 5, 0], ["淡水文森食堂", 3, 0],
  ["貳樓 淡水店", 3, 0], ["大吉祥香豆富", 0, 1], ["無名手工蒸餃", 1, 1], ["嗜甜", 5, 1], ["高記東山鴨頭", 6, 1],
  ["瞇瞇眼自家烘焙咖啡館", 3, 1], ["淡水滬尾豆花店", 5, 1], ["杜鵑窩冰店", 5, 1], ["海宴新台菜會館", 1, 2],
  ["義山路黑店排骨飯", 1, 2], ["蔦燒日式居酒屋 淡水新市店", 2, 2], ["Dave & Jess 大衛潔希", 3, 3], ["閑恬 Mydeli 手作美味坊", 5, 3],
  ["芎經園", 1, 3], ["穗波和食", 2, 3], ["磚腳麻辣鍋", 4, 3], ["餓店蒸氣吐司", 3, 3]
].map(([n, c, a], i) => ({ id: "b" + i, n, c: CATS[c][0], a: AREAS[a][0], rating: 0, cnt: 0, url: gsearch(n) }));

// ---------- 狀態 ----------
const F = { c: null, a: null, r: 0 };   // 分類、地區、最低評分
let results = [];                       // 目前條件的店家
let slices = [], rot = 0, spinning = false;
let useGoogle = false, PlacesLib = null;
const cache = new Map();                // 只存在這次開啟頁面的記憶體裡

// ---------- 資料層：本機 or Firebase ----------
const LK = "tsfood.v2";
const store = {
  mode: "local", meals: [], user: null, groups: [], gid: null,
  fb: null, unsub: null,
  load() { try { this.meals = JSON.parse(localStorage.getItem(LK) || "[]"); } catch (e) { this.meals = []; } },
  saveLocal() { try { localStorage.setItem(LK, JSON.stringify(this.meals)); } catch (e) { toast("這台裝置的儲存空間不足，照片可能太多"); } },
  async upsert(m) {
    if (this.mode === "cloud") {
      const { doc, setDoc } = this.fb.fs;
      await setDoc(doc(this.fb.db, "groups", this.gid, "meals", m.id), clean(m));
    } else {
      const i = this.meals.findIndex(x => x.id === m.id);
      if (i >= 0) this.meals[i] = m; else this.meals.push(m);
      this.saveLocal(); renderData();
    }
  },
  async remove(id) {
    if (this.mode === "cloud") {
      const { doc, deleteDoc } = this.fb.fs;
      await deleteDoc(doc(this.fb.db, "groups", this.gid, "meals", id));
    } else { this.meals = this.meals.filter(x => x.id !== id); this.saveLocal(); renderData(); }
  }
};
const clean = o => { const r = {}; for (const k in o) if (o[k] !== undefined) r[k] = o[k]; return r; };
store.load();

// ---------- Firebase ----------
async function initFirebase() {
  if (!CFG.firebase || !CFG.firebase.apiKey) { setSync("本機模式：紀錄只存在這台裝置"); renderWho(); return; }
  try {
    const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
    const [app, auth, fs] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]);
    const a = app.initializeApp(CFG.firebase);
    store.fb = { auth: auth.getAuth(a), db: fs.getFirestore(a), A: auth, fs };
    auth.onAuthStateChanged(store.fb.auth, u => onUser(u));
  } catch (e) { console.error(e); setSync("雲端載入失敗，暫存本機"); renderWho(); }
}
async function login() {
  const { A, auth } = store.fb;
  try { await A.signInWithPopup(auth, new A.GoogleAuthProvider()); }
  catch (e) { if (e.code !== "auth/popup-closed-by-user") toast("登入失敗：" + (e.code || e.message)); }
}
async function onUser(u) {
  store.user = u;
  if (store.unsub) { store.unsub(); store.unsub = null; }
  if (store.gunsub) { store.gunsub(); store.gunsub = null; }
  renderWho();
  if (!u) { store.mode = "local"; store.load(); setSync("未登入：紀錄只存在這台裝置"); renderData(); renderGroup(); return; }
  const { fs, db } = store.fb;
  const name = u.displayName || "我";
  // 有邀請碼就先加入
  const join = new URLSearchParams(location.search).get("join");
  if (join) {
    try {
      await fs.updateDoc(fs.doc(db, "groups", join), { members: fs.arrayUnion(u.uid), ["memberNames." + u.uid]: name });
      localStorage.setItem("tsfood.gid", join); toast("已加入群組！");
    } catch (e) { if (!String(e.code).includes("permission")) toast("加入群組失敗"); }
    history.replaceState(null, "", location.pathname + location.hash);
  }
  const q = fs.query(fs.collection(db, "groups"), fs.where("members", "array-contains", u.uid));
  let first = true;
  store.gunsub = fs.onSnapshot(q, async snap => {
    store.groups = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!store.groups.length && first && !snap.metadata.fromCache) {
      first = false;
      await fs.addDoc(fs.collection(db, "groups"), { name: name + " 的紀錄", owner: u.uid, members: [u.uid], memberNames: { [u.uid]: name }, created: Date.now() });
      return;
    }
    if (!snap.metadata.fromCache) first = false;
    if (!store.groups.length) return;
    const want = localStorage.getItem("tsfood.gid");
    const gid = store.groups.some(g => g.id === want) ? want : store.groups[0]?.id;
    if (gid && gid !== store.gid) selectGroup(gid); else { renderWho(); renderGroup(); }
  }, e => { console.error(e); setSync("讀取群組失敗：請檢查 Firestore 規則"); });
}
function selectGroup(gid) {
  const { fs, db } = store.fb;
  if (store.unsub) store.unsub();
  store.gid = gid; store.mode = "cloud"; store.meals = [];
  localStorage.setItem("tsfood.gid", gid);
  const g = store.groups.find(x => x.id === gid);
  setSync("雲端同步中：" + (g ? g.name : ""));
  store.unsub = fs.onSnapshot(fs.collection(db, "groups", gid, "meals"), snap => {
    store.meals = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    setSync("已雲端備份：" + (g ? g.name : ""));
    renderData();
  }, e => { console.error(e); setSync("讀取紀錄失敗"); });
  renderWho(); renderGroup(); renderData();
}
function renderWho() {
  const w = $("#who");
  if (!store.fb) { w.innerHTML = ""; return; }
  if (!store.user) { w.innerHTML = `<button class="btn" id="login">用 Google 登入，雲端保存</button>`; $("#login").onclick = login; return; }
  const opts = store.groups.map(g => `<option value="${esc(g.id)}" ${g.id === store.gid ? "selected" : ""}>${esc(g.name)}</option>`).join("");
  w.innerHTML = `<select id="gsel" aria-label="目前群組" style="width:auto;min-height:36px;padding:4px 8px;font-size:14px">${opts}</select><button class="btn ghost" id="logout" style="color:#fff;border-color:rgba(255,255,255,.5)">登出</button>`;
  $("#gsel").onchange = e => selectGroup(e.target.value);
  $("#logout").onclick = () => store.fb.A.signOut(store.fb.auth);
}
function renderGroup() {
  const p = $("#grouppanel");
  if (!store.fb) { p.innerHTML = `<p class="note">雲端功能還沒設定（config.js 的 firebase 是空的），目前紀錄只存在這台裝置。</p>`; return; }
  if (!store.user) { p.innerHTML = `<p>登入後就能建立群組，把邀請連結貼到 LINE，大家的紀錄會記在同一本帳。</p><button class="btn red" id="login2">用 Google 登入</button>`; $("#login2").onclick = login; return; }
  const me = store.user.uid;
  p.innerHTML = store.groups.map(g => {
    const names = Object.values(g.memberNames || {}).map(esc).join("、");
    return `<div class="grp"><div><b>${esc(g.name)}</b>${g.id === store.gid ? ' <span class="tag">目前</span>' : ""}<div class="note">${g.members.length} 人：${names}</div></div>
    <div class="row" style="margin:0"><button class="btn sm" data-inv="${esc(g.id)}">複製邀請連結</button>${g.id !== store.gid ? `<button class="btn ghost sm" data-sel="${esc(g.id)}">切換</button>` : ""}${g.owner === me ? `<button class="btn ghost sm" data-ren="${esc(g.id)}">改名</button>` : `<button class="btn ghost sm" data-leave="${esc(g.id)}">退出</button>`}</div></div>`;
  }).join("") + `<div class="row" style="justify-content:flex-start;margin-top:14px"><input id="gname" placeholder="新群組名稱，例如：公司午餐團" style="max-width:280px"><button class="btn red" id="gnew">建立群組</button></div>
  <p class="note">群組的人才看得到群組裡的紀錄和照片。每個人只能修改、刪除自己記的那幾筆。</p>`;
}
$("#grouppanel").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return;
  const { fs, db } = store.fb || {}; const u = store.user;
  if (b.id === "gnew") {
    const n = $("#gname").value.trim(); if (!n) { toast("先取個群組名稱"); return; }
    const r = await fs.addDoc(fs.collection(db, "groups"), { name: n, owner: u.uid, members: [u.uid], memberNames: { [u.uid]: u.displayName || "我" }, created: Date.now() });
    localStorage.setItem("tsfood.gid", r.id); toast("建立好了，複製邀請連結給大家吧");
  }
  if (b.dataset.inv) {
    const url = location.origin + location.pathname + "?join=" + b.dataset.inv;
    try { await navigator.clipboard.writeText(url); toast("已複製邀請連結"); } catch (err) { $("#gname").value = url; toast("請手動複製輸入框裡的連結"); }
  }
  if (b.dataset.sel) selectGroup(b.dataset.sel);
  if (b.dataset.ren) { const n = $("#gname").value.trim(); if (!n) { toast("先在下方輸入新名稱，再按改名"); return; } await fs.updateDoc(fs.doc(db, "groups", b.dataset.ren), { name: n }); toast("已改名"); }
  if (b.dataset.leave) {
    if (b.textContent !== "確定退出？") { b.textContent = "確定退出？"; return; }
    await fs.updateDoc(fs.doc(db, "groups", b.dataset.leave), { members: fs.arrayRemove(u.uid), ["memberNames." + u.uid]: fs.deleteField() });
    if (store.gid === b.dataset.leave) { store.gid = null; localStorage.removeItem("tsfood.gid"); }
  }
});

// ---------- Google Places ----------
function loadMaps() {
  return new Promise((ok, bad) => {
    if (!CFG.mapsKey) return bad(new Error("no key"));
    window.__tsfMaps = () => ok();
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(CFG.mapsKey)}&v=weekly&language=zh-TW&region=TW&loading=async&callback=__tsfMaps`;
    s.async = true; s.onerror = () => bad(new Error("load fail"));
    window.gm_authFailure = () => { useGoogle = false; showSrc("Google 金鑰被拒絕（可能沒開 Places API、沒綁帳單或網址限制不符），先改用內建清單。"); refresh(); };
    document.head.appendChild(s);
  });
}
const FIELDS = ["id", "displayName", "rating", "userRatingCount", "businessStatus", "formattedAddress", "location", "priceLevel", "googleMapsURI", "primaryTypeDisplayName"];
async function searchGoogle(cat, area) {
  const key = (cat || "全部") + "|" + (area || "全淡水");
  if (cache.has(key)) return cache.get(key);
  const words = cat ? CATS.find(c => c[0] === cat)[1] : "餐廳 小吃 美食";
  const bounds = area ? AREAS.find(a => a[0] === area)[1] : ALL_TAMSUI;
  const { places } = await PlacesLib.Place.searchByText({
    textQuery: "淡水 " + words, fields: FIELDS, language: "zh-TW", region: "tw",
    maxResultCount: 20, locationRestriction: bounds
  });
  const list = (places || []).filter(p => String(p.businessStatus || "OPERATIONAL") === "OPERATIONAL").map(p => ({
    id: p.id, n: p.displayName || "", c: cat || (p.primaryTypeDisplayName || "美食"), a: area || "淡水",
    rating: p.rating || 0, cnt: p.userRatingCount || 0, addr: p.formattedAddress || "", price: priceOf(p.priceLevel),
    url: safeUrl(p.googleMapsURI) || gsearch(p.displayName || ""), loc: p.location, place: p
  }));
  cache.set(key, list);
  return list;
}
function priceOf(v) { const s = String(v || ""); return s.includes("VERY") ? "$$$$" : s.includes("EXPENSIVE") && !s.includes("IN") ? "$$$" : s.includes("MODERATE") ? "$$" : s.includes("INEXPENSIVE") ? "$" : ""; }

function showSrc(t) { const b = $("#srcinfo"); b.hidden = !t; b.textContent = t || ""; }
async function refresh() {
  $("#poolinfo").textContent = "搜尋中…";
  if (useGoogle) {
    try {
      results = await searchGoogle(F.c, F.a);
      showSrc("");
    } catch (e) {
      console.error(e); results = []; $("#poolinfo").textContent = "Google 搜尋失敗：" + (e.message || e);
    }
  } else {
    results = BASE.filter(s => (!F.c || s.c === F.c) && (!F.a || s.a === F.a));
  }
  pickSlices(); drawWheel(); renderShops(); renderMarkers();
}
function pool() {
  const ws = ymd(weekStart(new Date()));
  const eaten = new Set(store.meals.filter(m => m.date >= ws).map(m => m.shop));
  return results.filter(s => (!F.r || s.rating >= F.r) && !($("#norepeat").checked && eaten.has(s.n)));
}

// ---------- 篩選按鈕 ----------
function chips(el, items, key) {
  el.innerHTML = items.map(([v, l]) => `<button class="chip ${F[key] === v ? "on" : ""}" data-v="${esc(String(v))}">${esc(l)}</button>`).join("");
  el.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    const it = items.find(x => String(x[0]) === b.dataset.v); F[key] = it[0];
    chips(el, items, key); if (key === "r") { pickSlices(); drawWheel(); renderShops(); } else refresh();
  };
}
function renderFilters() {
  chips($("#fcat"), [[null, "全部"], ...CATS.map(c => [c[0], c[0]])], "c");
  chips($("#farea"), [[null, "全淡水"], ...AREAS.map(a => [a[0], a[0]])], "a");
  if (useGoogle) chips($("#frate"), [[0, "不限"], [4, "4.0 以上"], [4.5, "4.5 以上"]], "r");
  $("#frate").hidden = $("#lrate").hidden = !useGoogle;
}

// ---------- 轉盤 ----------
const cv = $("#wheel"), ctx = cv.getContext("2d");
function pickSlices() {
  const p = pool().slice();
  for (let i = p.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  slices = p.slice(0, 12);
  $("#poolinfo").textContent = p.length ? `符合條件的有 ${p.length} 家${useGoogle ? "（Google 地圖營業中）" : ""}，轉盤上放 ${slices.length} 家${p.length > 12 ? "，按「換一批」換別家" : ""}。` : "沒有符合的店，放寬一下條件吧。";
  $("#go").disabled = !slices.length;
}
function drawWheel() {
  const W = cv.clientWidth; if (!W) return;
  const dpr = devicePixelRatio || 1; cv.width = cv.height = W * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const r = W / 2, n = slices.length; ctx.clearRect(0, 0, W, W);
  if (!n) { ctx.fillStyle = "#ccc"; ctx.beginPath(); ctx.arc(r, r, r, 0, 7); ctx.fill(); return; }
  const seg = 2 * Math.PI / n, alt = ["#ffc83d", "#d8342a", "#fff3d6", "#136f7a", "#ff8a3d", "#f7a8c4"];
  const fs = Math.max(12, Math.min(18, W / 26));
  for (let i = 0; i < n; i++) {
    const a0 = rot + i * seg - Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(r, r); ctx.arc(r, r, r, a0, a0 + seg); ctx.closePath();
    const col = alt[i % (n % 6 === 1 && n > 1 ? 5 : 6)]; ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = "#8f1d16"; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.translate(r, r); ctx.rotate(a0 + seg / 2); ctx.textAlign = "right"; ctx.textBaseline = "middle";
    ctx.fillStyle = ["#d8342a", "#136f7a"].includes(col) ? "#fff" : "#2b1a12";
    let name = slices[i].n; const max = Math.floor((r * 0.62) / fs); if (name.length > max) name = name.slice(0, max - 1) + "…";
    ctx.font = `900 ${fs}px "Noto Sans TC",sans-serif`; ctx.fillText(name, r - 14, 0); ctx.restore();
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
function myRating(name) { const r = store.meals.filter(m => m.shop === name && m.star > 0); return r.length ? r.reduce((a, m) => a + m.star, 0) / r.length : 0; }
function ratingHTML(s) { return s.rating ? `<span class="stars">★ ${s.rating.toFixed(1)}</span> <span class="note">(${s.cnt.toLocaleString("zh-TW")} 則)</span>` : ""; }
function done(s) {
  fanfare(); speak("今天吃" + s.n); $("#cheer").textContent = "就決定是你了！";
  const mr = myRating(s.n);
  $("#result").innerHTML = `<div class="note">今天就吃</div><b>${esc(s.n)}</b>
  <div class="tags" style="justify-content:center;margin:8px 0">${ratingHTML(s)}<span class="tag">${esc(s.c)}</span>${s.price ? `<span class="tag">${s.price}</span>` : ""}${mr ? `<span class="tag stars">我們給 ${mr.toFixed(1)} ★</span>` : ""}<span class="tag" id="opennow" hidden></span></div>
  ${s.addr ? `<div class="note">${esc(s.addr)}</div>` : ""}
  <div class="row"><a class="btn" href="${esc(s.url)}" target="_blank" rel="noopener">在 Google 地圖開啟</a>${s.place ? `<button class="btn ghost" id="rvbtn">看最新評論</button>` : ""}<button class="btn red" id="eatit">就吃這家，記一筆</button><button class="btn ghost" id="again">再轉一次</button></div>
  ${s.place ? `<p class="attr">評分與評論來自 Google 地圖</p>` : ""}`;
  $("#result").classList.add("on");
  $("#eatit").onclick = () => openMeal(s.n, null, s);
  $("#again").onclick = () => $("#go").click();
  if (s.place) { $("#rvbtn").onclick = () => showReviews(s); checkOpen(s); }
}
async function checkOpen(s) {
  try {
    await s.place.fetchFields({ fields: ["regularOpeningHours", "utcOffsetMinutes"] });
    const o = await s.place.isOpen(); const t = $("#opennow"); if (!t || o === undefined) return;
    t.hidden = false; t.textContent = o ? "現在營業中" : "現在沒開"; if (!o) t.classList.add("warn");
  } catch (e) { }
}
async function showReviews(s) {
  const v = $("#vbody"); v.innerHTML = `<h2 style="margin:0 0 6px">${esc(s.n)}</h2><p class="note">載入 Google 最新評論中…</p>`; $("#dlgv").showModal();
  try {
    await s.place.fetchFields({ fields: ["reviews", "rating", "userRatingCount"] });
    const rv = s.place.reviews || [];
    v.innerHTML = `<h2 style="margin:0 0 6px">${esc(s.n)}</h2><div>${s.place.rating ? `<span class="stars">★ ${s.place.rating.toFixed(1)}</span> · ${(s.place.userRatingCount || 0).toLocaleString("zh-TW")} 則評論` : ""}</div>` +
      (rv.length ? rv.map(r => {
        const a = r.authorAttribution || {}; const u = safeUrl(a.uri);
        return `<div class="rv"><div><span class="stars">${"★".repeat(Math.round(r.rating || 0))}</span> <span class="note">${esc(r.relativePublishTimeDescription || "")}</span></div><div>${esc(r.text || "")}</div><div class="note">— ${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(a.displayName || "Google 使用者")}</a>` : esc(a.displayName || "Google 使用者")}</div></div>`;
      }).join("") : `<p class="note">Google 沒有回傳評論。</p>`) +
      `<p class="attr">Google 最多提供 5 則評論。<a href="${esc(s.url)}" target="_blank" rel="noopener">到 Google 地圖看全部</a></p>`;
  } catch (e) { v.innerHTML += `<p class="note">讀取失敗：${esc(e.message || e)}</p>`; }
}
$("#reshuffle").onclick = () => { pickSlices(); drawWheel(); };
$("#norepeat").onchange = () => { pickSlices(); drawWheel(); };

// ---------- 地圖與清單 ----------
let gmap = null, markers = [];
async function initMap() {
  if (!useGoogle || gmap) return;
  try {
    const { Map } = await google.maps.importLibrary("maps");
    await google.maps.importLibrary("marker");
    $("#gmap").hidden = false;
    gmap = new Map($("#gmap"), { center: { lat: 25.17, lng: 121.443 }, zoom: 14, mapId: CFG.mapId || "DEMO_MAP_ID", gestureHandling: "cooperative" });
    renderMarkers();
  } catch (e) { console.error(e); }
}
function renderMarkers() {
  if (!gmap) return;
  markers.forEach(m => m.map = null); markers = [];
  const L = shownShops(); const b = new google.maps.LatLngBounds();
  for (const s of L) {
    if (!s.loc) continue;
    const pin = new google.maps.marker.PinElement({ background: "#d8342a", borderColor: "#8f1d16", glyphColor: "#ffc83d" });
    const m = new google.maps.marker.AdvancedMarkerElement({ map: gmap, position: s.loc, title: s.n + (s.rating ? " ★" + s.rating : ""), content: pin.element, gmpClickable: true });
    m.addListener("click", () => { const el = document.getElementById("shop-" + s.id); if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.style.borderColor = "var(--red)"; setTimeout(() => el.style.borderColor = "", 1600); } });
    markers.push(m); b.extend(s.loc);
  }
  if (markers.length) gmap.fitBounds(b, 40);
}
function shownShops() {
  const q = $("#q").value.trim().toLowerCase(), so = $("#sort").value;
  const L = pool().filter(s => !q || (s.n + (s.addr || "")).toLowerCase().includes(q));
  return L.sort(so === "cnt" ? (a, b) => b.cnt - a.cnt : so === "mine" ? (a, b) => myRating(b.n) - myRating(a.n) : (a, b) => b.rating - a.rating);
}
function renderShops() {
  $("#mapnote").textContent = useGoogle
    ? `目前條件：${F.c || "全部類型"}・${F.a || "全淡水"}。上方轉盤頁的篩選會同步到這裡；Google 一次最多回傳 20 家，換分類或地區可以看到更多店。`
    : "目前用內建清單（沒有設定 Google 金鑰）。按「Google 地圖」可以看最新評分與評論。";
  $("#gattr").hidden = !useGoogle;
  const L = shownShops();
  $("#shops").innerHTML = L.length ? L.map(s => {
    const mr = myRating(s.n), cnt = store.meals.filter(m => m.shop === s.n).length;
    return `<div class="shop" id="shop-${esc(s.id)}"><h3>${esc(s.n)}</h3>
    <div class="tags">${ratingHTML(s)}<span class="tag">${esc(s.c)}</span>${s.price ? `<span class="tag">${s.price}</span>` : ""}</div>
    ${s.addr ? `<div class="note">${esc(s.addr)}</div>` : ""}
    <div class="note">${mr ? `我們評 ${mr.toFixed(1)} ★・` : ""}${cnt ? `吃過 ${cnt} 次` : "還沒吃過"}</div>
    <div class="row" style="justify-content:flex-start;margin-top:4px"><a class="btn sm" href="${esc(s.url)}" target="_blank" rel="noopener">Google 地圖</a>${s.place ? `<button class="btn ghost sm" data-rv="${esc(s.id)}">最新評論</button>` : ""}<button class="btn ghost sm" data-eat="${esc(s.id)}">記一餐</button></div></div>`;
  }).join("") : '<p class="empty">沒有符合的店家。</p>';
  renderMarkers();
}
$("#shops").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  const s = results.find(x => x.id === (b.dataset.rv || b.dataset.eat)); if (!s) return;
  if (b.dataset.rv) showReviews(s); else openMeal(s.n, null, s);
};
$("#q").oninput = renderShops; $("#sort").onchange = renderShops;

// ---------- 記一餐（含照片） ----------
let star = 0, editId = null, photoData = null, shopCtx = null;
function starUI() { $("#mstar").innerHTML = [1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= star ? "on" : ""}" data-s="${i}" aria-label="${i} 顆星">★</button>`).join(""); }
$("#mstar").onclick = e => { const b = e.target.closest("button"); if (b) { star = +b.dataset.s === star ? 0 : +b.dataset.s; starUI(); } };
function openMeal(shop, m, s) {
  editId = m ? m.id : null; shopCtx = s || null; photoData = m ? m.photo || null : null;
  $("#mealform").reset(); $("#dlgtitle").textContent = m ? "修改紀錄" : "記一餐";
  $("#mshop").value = shop || ""; $("#mdate").value = m ? m.date : ymd(new Date());
  const h = new Date().getHours(); $("#mtype").value = m ? m.type : h < 10 ? "早餐" : h < 15 ? "午餐" : h < 21 ? "晚餐" : "宵夜";
  $("#mcost").value = m ? m.cost : ""; $("#mwho").value = m ? m.who || "" : ""; $("#mnote").value = m ? m.note || "" : "";
  star = m ? m.star || 0 : 0; starUI(); previewPhoto();
  $("#mwarn").textContent = store.mode === "cloud" ? "" : (store.fb ? "還沒登入：這筆只會存在這台裝置。" : "");
  $("#shoplist").innerHTML = [...new Set([...results.map(x => x.n), ...store.meals.map(x => x.shop)])].map(n => `<option value="${esc(n)}">`).join("");
  $("#dlg").returnValue = ""; $("#dlg").showModal();
}
function previewPhoto() { $("#mpv").innerHTML = photoData ? `<img class="pv" src="${photoData}" alt="照片預覽"> <button type="button" class="btn ghost sm" id="rmphoto">移除照片</button>` : ""; const r = $("#rmphoto"); if (r) r.onclick = () => { photoData = null; $("#mphoto").value = ""; previewPhoto(); }; }
// 照片縮小成 JPEG 存在紀錄裡（Firestore 單筆上限 1 MiB，所以壓到約 300 KB 以內）
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  let max = 1024, q = 0.75, out = "";
  for (let k = 0; k < 6; k++) {
    const sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    out = c.toDataURL("image/jpeg", q);
    if (out.length < 300000) break;
    max = Math.round(max * 0.8); q = Math.max(0.5, q - 0.08);
  }
  return out;
}
$("#mphoto").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  $("#mpv").textContent = "處理照片中…";
  try { photoData = await shrink(f); previewPhoto(); } catch (err) { photoData = null; $("#mpv").textContent = "這張照片讀不了，換一張試試（iPhone 的 HEIC 可先轉成 JPG）"; }
};
$("#dlg").onclose = async () => {
  if ($("#dlg").returnValue !== "ok") return;
  const shop = $("#mshop").value.trim(); if (!shop || !$("#mdate").value) return;
  const old = editId && store.meals.find(x => x.id === editId);
  const s = shopCtx && shopCtx.n === shop ? shopCtx : results.find(x => x.n === shop);
  const u = store.user;
  const m = {
    id: editId || "m" + Date.now() + (Math.random() * 1e3 | 0), shop, placeId: s && s.place ? s.id : (old && old.placeId) || "",
    cat: s ? s.c : (old && old.cat) || "其他", date: $("#mdate").value, type: $("#mtype").value,
    cost: Math.max(0, Number($("#mcost").value) || 0), who: $("#mwho").value.trim(), note: $("#mnote").value.trim(), star,
    photo: photoData || "", by: old ? old.by : (u ? u.uid : "local"), byName: old ? old.byName : (u ? u.displayName || "" : ""), at: old ? old.at : Date.now()
  };
  try { await store.upsert(m); toast(editId ? "已更新" : "記好了！"); }
  catch (e) { console.error(e); toast("儲存失敗：" + (e.code || e.message)); }
};
$("#addmeal").onclick = () => openMeal("");
function renderMeals() {
  const L = [...store.meals].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  const me = store.user ? store.user.uid : "local";
  $("#meals").innerHTML = L.length ? `<table class="stack"><thead><tr><th>日期</th><th>照片</th><th>店家</th><th>吃了什麼</th><th>誰</th><th>評分</th><th class="num">金額</th><th></th></tr></thead><tbody>${L.map(m => `<tr>
    <td style="white-space:nowrap">${esc(m.date.slice(5))} ${esc(m.type)}</td>
    <td>${m.photo && m.photo.startsWith("data:image/") ? `<img class="thumb" src="${m.photo}" alt="${esc(m.shop)} 的照片" data-ph="${esc(m.id)}">` : ""}</td>
    <td><b>${esc(m.shop)}</b></td><td>${esc(m.note)}</td><td>${esc([m.byName, m.who].filter(Boolean).join("、"))}</td>
    <td class="stars">${m.star ? "★".repeat(m.star) : ""}</td><td class="num">${money(m.cost)}</td>
    <td style="white-space:nowrap">${m.by === me || store.mode === "local" ? `<button class="btn ghost sm" data-ed="${esc(m.id)}">改</button> <button class="btn ghost sm" data-del="${esc(m.id)}">刪</button>` : ""}</td></tr>`).join("")}</tbody></table>`
    : '<p class="empty">還沒有紀錄。去轉盤抽一家，吃完回來記一筆！</p>';
}
let pendingDel = null;
$("#meals").onclick = async e => {
  const img = e.target.closest("[data-ph]");
  if (img) { const m = store.meals.find(x => x.id === img.dataset.ph); $("#vbody").innerHTML = `<img class="photo" src="${m.photo}" alt=""><p>${esc(m.date)} ${esc(m.shop)} ${esc(m.note)}</p>`; $("#dlgv").showModal(); return; }
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.ed) { const m = store.meals.find(x => x.id === b.dataset.ed); if (m) openMeal(m.shop, m); }
  if (b.dataset.del) {
    if (pendingDel !== b.dataset.del) { pendingDel = b.dataset.del; b.textContent = "確定刪？"; return; }
    pendingDel = null;
    try { await store.remove(b.dataset.del); toast("已刪除"); } catch (err) { toast("刪除失敗"); }
  }
};

// ---------- 統計 ----------
let wOff = 0;
function weekRange() { const s = weekStart(new Date()); s.setDate(s.getDate() + 7 * wOff); const e = new Date(s); e.setDate(e.getDate() + 6); return [s, e]; }
const bars = (rows, max) => rows.map(([l, v, t]) => `<div class="bar"><span>${esc(l)}</span><div><i style="width:${max ? v / max * 100 : 0}%"></i></div><span>${t}</span></div>`).join("");
function renderStats() {
  const [s, e] = weekRange(), S0 = ymd(s), E0 = ymd(e);
  const W = store.meals.filter(m => m.date >= S0 && m.date <= E0);
  $("#weektitle").textContent = (wOff === 0 ? "本週" : wOff === -1 ? "上週" : "那一週") + "統計（" + S0.slice(5).replace("-", "/") + "–" + E0.slice(5).replace("-", "/") + "）";
  const tot = W.reduce((a, m) => a + m.cost, 0), now = new Date(), mon = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
  const mt = store.meals.filter(m => m.date >= mon).reduce((a, m) => a + m.cost, 0);
  const fav = [...new Set(W.map(m => m.shop))].map(n => [n, W.filter(m => m.shop === n).length]).sort((a, b) => b[1] - a[1])[0];
  $("#kpis").innerHTML = `<div class="kpi"><span class="note">這週花了</span><b>${money(tot)}</b></div><div class="kpi"><span class="note">吃了幾餐</span><b>${W.length} 餐</b></div><div class="kpi"><span class="note">平均一餐</span><b>${W.length ? money(tot / W.length) : "–"}</b></div><div class="kpi"><span class="note">本月累計</span><b>${money(mt)}</b></div><div class="kpi"><span class="note">最常去</span><b style="font-size:20px;white-space:normal">${fav ? esc(fav[0]) + "（" + fav[1] + " 次）" : "–"}</b></div>`;
  const days = [...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(d.getDate() + i); const k = ymd(d); const v = W.filter(m => m.date === k).reduce((a, m) => a + m.cost, 0); return ["週" + "一二三四五六日"[i] + " " + (d.getMonth() + 1) + "/" + d.getDate(), v, money(v)]; });
  $("#daybars").innerHTML = bars(days, Math.max(...days.map(d => d[1])));
  const whos = [...new Set(W.map(m => m.byName || "我"))].map(n => { const v = W.filter(m => (m.byName || "我") === n).reduce((a, m) => a + m.cost, 0); return [n, v, money(v)]; }).sort((a, b) => b[1] - a[1]);
  $("#whobars").innerHTML = whos.length ? bars(whos, whos[0][1]) : '<p class="empty">這週還沒有紀錄</p>';
  const cats = [...new Set(W.map(m => m.cat))].map(c => { const n = W.filter(m => m.cat === c).length; return [c, n, n + " 餐"]; }).sort((a, b) => b[1] - a[1]);
  $("#catbars").innerHTML = cats.length ? bars(cats, cats[0][1]) : '<p class="empty">這週還沒有紀錄</p>';
  $("#weeklist").innerHTML = W.length ? W.sort((a, b) => a.date.localeCompare(b.date)).map(m => `<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(m.date.slice(5))} ${esc(m.type)}・<b>${esc(m.shop)}</b> ${esc(m.note)}</span><span style="white-space:nowrap">${money(m.cost)}</span></div>`).join("") : '<p class="empty">這週還沒有紀錄</p>';
}
$("#prevw").onclick = () => { wOff--; renderStats(); }; $("#nextw").onclick = () => { wOff++; renderStats(); }; $("#thisw").onclick = () => { wOff = 0; renderStats(); };
$("#copyweek").onclick = async () => {
  const [s, e] = weekRange(), S0 = ymd(s), E0 = ymd(e);
  const W = store.meals.filter(m => m.date >= S0 && m.date <= E0).sort((a, b) => a.date.localeCompare(b.date));
  const txt = `【淡水吃什麼】${S0}～${E0}\n` + W.map(m => `${m.date.slice(5)} ${m.type} ${m.shop}${m.note ? "：" + m.note : ""} ${money(m.cost)}`).join("\n") + `\n合計 ${money(W.reduce((a, m) => a + m.cost, 0))}（${W.length} 餐）`;
  try { await navigator.clipboard.writeText(txt); toast("已複製，貼到 LINE 吧"); } catch (err) { toast("瀏覽器不允許複製"); }
};

// ---------- 分頁 ----------
const TABS = ["spin", "map", "log", "stats", "group"];
function route() {
  const h = location.hash.slice(1), t = TABS.includes(h) ? h : "spin";
  TABS.forEach(x => $("#" + x).classList.toggle("on", x === t));
  document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + t));
  if (t === "spin") drawWheel();
  if (t === "map") initMap();
}
addEventListener("hashchange", route);
function renderData() { renderMeals(); renderStats(); renderShops(); if (!spinning) { pickSlices(); drawWheel(); } }

// ---------- 啟動 ----------
renderFilters(); route(); renderData(); renderGroup();
initFirebase();
(async () => {
  if (!CFG.mapsKey) { showSrc("目前用內建店家清單（還沒設定 Google 地圖金鑰），評分請按店家的「Google 地圖」看。"); refresh(); return; }
  try {
    await loadMaps(); PlacesLib = await google.maps.importLibrary("places"); useGoogle = true;
  } catch (e) { console.error(e); showSrc("Google 地圖載入失敗，先改用內建清單。"); }
  renderFilters(); refresh(); if (location.hash === "#map") initMap();
})();

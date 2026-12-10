// 淡水今天吃什麼：轉盤、Google 地圖嵌入（免費、免金鑰）、Firebase 免費方案雲端紀錄
const CFG = window.TSF_CONFIG || {};
const FB_VER = "12.18.0";

// ---------- 小工具 ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const money = n => "$" + Math.round(n || 0).toLocaleString("zh-TW");
const gmapLink = n => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(n + " 淡水");
const gmapEmbed = q => "https://www.google.com/maps?q=" + encodeURIComponent(q) + "&hl=zh-TW&z=16&output=embed";
const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2400); };
const setSync = t => $("#sync").textContent = t;
const clean = o => { const r = {}; for (const k in o) if (o[k] !== undefined && k !== "id") r[k] = o[k]; return r; };
function weekStart(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }

// ---------- 店家資料 ----------
const CATS = ["小吃", "中式台菜", "日式", "西式早午餐", "火鍋燒烤", "甜點冰品", "宵夜"];
const AREAS = ["老街/捷運站", "淡江/英專路", "新市鎮", "紅樹林/竹圍", "其他/連鎖"];
const PR = ["", "$", "$$", "$$$"];
const CHEERS = ["加油！好運來！", "轉起來～", "今天一定好吃！", "肚子餓了嗎？", "命運之輪啟動！", "衝啊！"];
// v:1 = 在 2026 年淡水美食文章或媒體看過；v:0 = 依一般印象列入、沒找到近期報導
const BASE = [
  ["老店淡水魚丸", "小吃", 0, 1, "近半世紀老店，魚丸湯", 1], ["福又又", "小吃", 0, 1, "魚丸湯、海蝦捲", 1], ["淡水老牌阿給", "小吃", 0, 1, "真理街，在地人從小吃到大", 1],
  ["好好食廣東腸粉", "小吃", 0, 1, "薄透米皮淋醬油油蔥", 1], ["萃年華滷味", "小吃", 0, 1, "中藥香冷滷味", 1], ["半坪屋手工糯米腸", "小吃", 0, 1, "渡船頭旁 60 年糯米腸", 1],
  ["阿香魩仔魚烤鳥蛋", "小吃", 0, 1, "排隊烤鳥蛋", 1], ["福哥石頭餅", "小吃", 0, 1, "老街排隊小吃", 1], ["淡暮拉麵", "日式", 0, 2, "老街尾端拉麵", 1],
  ["藏室 Hidden Burger", "西式早午餐", 0, 2, "老宅巷弄手作漢堡", 1], ["胖達關東煮", "宵夜", 0, 1, "宵夜關東煮", 1], ["圓圓古早味蛋糕", "甜點冰品", 0, 1, "現烤古早味蛋糕", 1],
  ["朝日夫婦", "甜點冰品", 0, 2, "河景日式刨冰", 1], ["浪花丸", "甜點冰品", 0, 1, "老街人氣點心", 1], ["麻吉奶奶鮮奶麻糬", "甜點冰品", 0, 1, "冰涼花生麻糬", 1],
  ["淡水文森食堂", "西式早午餐", 0, 3, "真理街，藍帶主廚義大利麵", 1], ["貳樓 淡水店", "西式早午餐", 0, 3, "大都會廣場 6 樓河景早午餐", 1],
  ["大吉祥香豆富", "小吃", 1, 1, "麻辣鴨血臭豆腐", 1], ["無名手工蒸餃", "中式台菜", 1, 1, "學府路巷弄，用餐時間排隊", 1], ["嗜甜", "甜點冰品", 1, 1, "平價甜點", 1],
  ["高記東山鴨頭", "宵夜", 1, 1, "英專路傍晚開賣滷味", 1], ["瞇瞇眼自家烘焙咖啡館", "西式早午餐", 1, 2, "自家烘焙吐司、番茄烤蛋", 1],
  ["淡水滬尾豆花店", "甜點冰品", 1, 1, "英專路巷內手工豆花", 1], ["杜鵑窩冰店", "甜點冰品", 1, 1, "桂花愛玉冰", 1], ["古今中外咖啡", "西式早午餐", 1, 2, "淡大圖書館 B1 簡餐", 1],
  ["海宴新台菜會館", "中式台菜", 2, 3, "聚餐台菜，有停車場", 1], ["義山路黑店排骨飯", "中式台菜", 2, 1, "古早味排骨飯", 1], ["蔦燒日式居酒屋 淡水新市店", "日式", 2, 3, "居酒屋串燒，晚餐宵夜", 1],
  ["Dave & Jess 大衛潔希", "西式早午餐", 3, 2, "竿蓁林站，早午餐與義大利麵", 1], ["閑恬 Mydeli 手作美味坊", "甜點冰品", 3, 2, "老屋甜點、下午茶", 1],
  ["芎經園", "中式台菜", 3, 3, "河景中菜、香酥烤雞", 1], ["穗波和食", "日式", 3, 2, "日式料理", 1], ["磚腳麻辣鍋", "火鍋燒烤", 3, 3, "麻辣鍋", 1],
  ["餓店蒸氣吐司", "西式早午餐", 3, 1, "蒸氣吐司早餐", 1], ["五國真湯", "日式", 0, 2, "新春街陶板燒、壽喜飯", 0],
  ["阿婆鐵蛋", "小吃", 0, 1, "老街鐵蛋", 0], ["許義魚酥", "小吃", 0, 1, "魚酥老店", 0], ["新建成餅舖", "甜點冰品", 0, 1, "傳統餅舖", 1],
  ["麥當勞 淡水", "西式早午餐", 4, 1, "連鎖，淡水多家分店", 0], ["摩斯漢堡 淡水", "西式早午餐", 4, 1, "連鎖，淡水有分店", 0], ["八方雲集 淡水", "中式台菜", 4, 1, "連鎖鍋貼水餃", 0]
].map((r, i) => ({ id: "b" + i, n: r[0], c: r[1], a: r[2], p: r[3], t: r[4], v: r[5] }));

// ---------- 資料層：Firebase（群組共用）或本機 ----------
const LK = "tsfood.v2";
const S = { mode: "local", meals: [], shops: [], hidden: [], groups: [], gid: null, user: null, fb: null };
function loadLocal() { try { const x = JSON.parse(localStorage.getItem(LK) || "{}"); S.meals = Array.isArray(x) ? x : x.meals || []; S.shops = x.shops || []; S.hidden = x.hidden || []; } catch (e) { } }
function saveLocal() { try { localStorage.setItem(LK, JSON.stringify({ meals: S.meals, shops: S.shops, hidden: S.hidden })); } catch (e) { toast("這台裝置空間不足，照片可能太多"); } }
loadLocal();
let nick = ""; try { nick = localStorage.getItem("tsfood.nick") || ""; } catch (e) { }

const api = {
  async putMeal(m, full) {
    if (S.mode === "cloud") {
      const { fs, db } = S.fb;
      if (full) await fs.setDoc(fs.doc(db, "groups", S.gid, "photos", m.id), { data: full, by: m.by });
      if (full === "") { try { await fs.deleteDoc(fs.doc(db, "groups", S.gid, "photos", m.id)); } catch (e) { } }
      await fs.setDoc(fs.doc(db, "groups", S.gid, "meals", m.id), clean(m));
    }
    else { if (full !== undefined) m.full = full; const i = S.meals.findIndex(x => x.id === m.id); if (i >= 0) S.meals[i] = { ...S.meals[i], ...m }; else S.meals.push(m); saveLocal(); renderAll(); }
  },
  async getPhoto(m) {
    if (m.photo) return m.photo;            // 舊版直接存在紀錄裡
    if (S.mode !== "cloud") return m.full || m.thumb;
    const { fs, db } = S.fb; const d = await fs.getDoc(fs.doc(db, "groups", S.gid, "photos", m.id));
    return d.exists() ? d.data().data : m.thumb;
  },
  async delMeal(id) {
    if (S.mode === "cloud") { const { fs, db } = S.fb; const m = S.meals.find(x => x.id === id); if (m && m.thumb) { try { await fs.deleteDoc(fs.doc(db, "groups", S.gid, "photos", id)); } catch (e) { } } await fs.deleteDoc(fs.doc(db, "groups", S.gid, "meals", id)); }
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
  async unhide(id) {
    if (S.mode === "cloud") { const { fs, db } = S.fb; await fs.updateDoc(fs.doc(db, "groups", S.gid), { hidden: fs.arrayRemove(id) }); }
    else { S.hidden = S.hidden.filter(x => x !== id); saveLocal(); renderAll(); }
  }
};

// 不需要登入：每台裝置有一組隨機 id，群組靠「群組網址」分享（拿到網址的人才進得去）
function localId() {
  let id = ""; try { id = localStorage.getItem("tsfood.uid") || ""; } catch (e) { }
  if (!id) { id = "d" + Array.from(crypto.getRandomValues(new Uint8Array(9)), x => x.toString(36).padStart(2, "0")).join(""); try { localStorage.setItem("tsfood.uid", id); } catch (e) { } }
  return id;
}
const knownGids = () => { try { return JSON.parse(localStorage.getItem("tsfood.gids") || "[]"); } catch (e) { return []; } };
const saveGids = a => { try { localStorage.setItem("tsfood.gids", JSON.stringify([...new Set(a)])); } catch (e) { } };
async function initFirebase() {
  if (!CFG.firebase || !CFG.firebase.apiKey) { setSync("本機模式：紀錄只存在這台裝置"); renderGroup(); return; }
  setSync("連線雲端中…");
  try {
    const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
    const [app, fs] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-firestore.js")]);
    const a = app.initializeApp(CFG.firebase);
    S.fb = { db: fs.getFirestore(a), fs };
    S.user = { uid: localId() };
    await startGroups();
  } catch (e) { console.error(e); setSync("雲端載入失敗，暫存本機"); }
}
const gSubs = new Map();
async function startGroups() {
  const { fs, db } = S.fb, uid = S.user.uid;
  const join = new URLSearchParams(location.search).get("g");
  let gids = knownGids();
  if (join && /^[A-Za-z0-9]{10,40}$/.test(join)) {
    const d = await fs.getDoc(fs.doc(db, "groups", join)).catch(() => null);
    if (d && d.exists()) {
      if (!gids.includes(join)) { gids.unshift(join); toast("已加入群組！"); }
      try { await fs.updateDoc(fs.doc(db, "groups", join), { ["memberNames." + uid]: nick || (d.data().memberNames || {})[uid] || "新朋友" }); } catch (e) { }
      try { localStorage.setItem("tsfood.gid", join); } catch (e) { }
    } else toast("找不到這個群組，連結可能錯了");
  }
  if (!gids.length) {
    const r = await fs.addDoc(fs.collection(db, "groups"), { name: "我們的吃飯團", owner: uid, memberNames: { [uid]: nick || "我" }, hidden: [], created: Date.now() });
    gids = [r.id]; try { localStorage.setItem("tsfood.gid", r.id); } catch (e) { }
  }
  saveGids(gids);
  gids.forEach(watchGroup);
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
let mUnsub = null, sUnsub = null;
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
  renderGroup(); renderAll(); offerUpload();
}
// 本機有舊紀錄 → 提供上傳到雲端
function offerUpload() {
  let local = []; try { const x = JSON.parse(localStorage.getItem(LK) || "{}"); local = Array.isArray(x) ? x : x.meals || []; } catch (e) { }
  const el = $("#uploadlocal"); if (!el) return;
  el.innerHTML = local.length ? `<button class="btn sm">把這台裝置的 ${local.length} 筆舊紀錄上傳到群組</button>` : "";
  el.onclick = async () => {
    el.textContent = "上傳中…";
    for (const m of local) { try { const { full, ...rest } = m; await api.putMeal({ ...rest, by: S.user.uid, byName: m.byName || nick }, full || undefined); } catch (e) { } }
    try { localStorage.setItem(LK, JSON.stringify({ meals: [], shops: [], hidden: [] })); } catch (e) { }
    el.textContent = ""; toast("上傳完成");
  };
}
function renderGroup() {
  const p = $("#grouppanel");
  if (!S.fb) { p.innerHTML = `<p class="note">雲端功能還沒設定，目前紀錄只存在這台裝置。</p><label class="lab">你的暱稱<input id="nick" value="${esc(nick)}" maxlength="20" style="max-width:280px"></label>`; bindNick(); return; }
  if (!S.user) { p.innerHTML = `<p class="note">連線中…</p>`; return; }
  const link = g => location.origin + location.pathname + "?g=" + g.id;
  p.innerHTML = `<label class="lab">你的暱稱<input id="nick" value="${esc(nick)}" maxlength="20" placeholder="例如：小明" style="max-width:280px"></label>
  <p class="note">不用註冊帳號。把群組連結傳到 LINE，大家點開就記在同一本帳；換手機也是點同一個連結就回來了。<b>請把連結存好</b>，清除瀏覽器資料後要靠它找回群組。</p>
  <div id="uploadlocal"></div>` +
    S.groups.map(g => `<div class="grp"><div><b>${esc(g.name)}</b>${g.id === S.gid ? ' <span class="tag">目前</span>' : ""}<div class="note">${Object.keys(g.memberNames || {}).length} 人：${Object.values(g.memberNames || {}).map(esc).join("、")}</div><div class="note" style="overflow-wrap:anywhere">${esc(link(g))}</div></div>
    <div class="row" style="margin:0"><button class="btn sm" data-inv="${esc(g.id)}">複製群組連結</button>${g.id !== S.gid ? `<button class="btn ghost sm" data-sel="${esc(g.id)}">切換</button>` : ""}<button class="btn ghost sm" data-ren="${esc(g.id)}">改名</button></div></div>`).join("") +
    `<div class="row" style="justify-content:flex-start;margin-top:14px"><input id="gname" placeholder="群組名稱，例如：公司午餐團" style="max-width:280px"><button class="btn red" id="gnew">建立新群組</button></div>
    <p class="note">只有拿到連結的人看得到群組紀錄和照片，所以連結只傳給自己人。畫面上只會顯示你自己那幾筆的「改／刪」按鈕。</p>`;
  bindNick(); offerUpload();
}
function bindNick() {
  const i = $("#nick"); if (!i) return;
  i.onchange = async () => {
    nick = i.value.trim(); try { localStorage.setItem("tsfood.nick", nick); } catch (e) { }
    if (S.mode === "cloud" && nick) { const { fs, db } = S.fb; try { await fs.updateDoc(fs.doc(db, "groups", S.gid), { ["memberNames." + S.user.uid]: nick }); } catch (e) { } }
    toast("暱稱已更新");
  };
}
$("#grouppanel").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b || !S.fb) return;
  const { fs, db } = S.fb, u = S.user;
  try {
    if (b.id === "gnew") {
      const n = $("#gname").value.trim(); if (!n) { toast("先取個群組名稱"); return; }
      const r = await fs.addDoc(fs.collection(db, "groups"), { name: n, owner: u.uid, memberNames: { [u.uid]: nick || "我" }, hidden: [], created: Date.now() });
      saveGids([r.id, ...knownGids()]); watchGroup(r.id); selectGroup(r.id); $("#gname").value = ""; toast("建立好了，複製連結給大家吧");
    }
    if (b.dataset.inv) {
      const url = location.origin + location.pathname + "?g=" + b.dataset.inv;
      try { await navigator.clipboard.writeText(url); toast("已複製群組連結"); } catch (err) { toast("請長按上面的連結手動複製"); }
    }
    if (b.dataset.sel) selectGroup(b.dataset.sel);
    if (b.dataset.ren) { const n = $("#gname").value.trim(); if (!n) { toast("先在下方輸入新名稱，再按改名"); return; } await fs.updateDoc(fs.doc(db, "groups", b.dataset.ren), { name: n }); toast("已改名"); }
  } catch (err) { console.error(err); toast("操作失敗：" + (err.code || err.message)); }
});

// ---------- 篩選 ----------
const F = { c: new Set(), a: new Set(), p: new Set() };
const allShops = () => [...BASE, ...S.shops.map(s => ({ ...s, u: 1 }))].filter(s => !S.hidden.includes(s.id));
function myRating(name) { const r = S.meals.filter(m => m.shop === name && m.star > 0); return r.length ? r.reduce((a, m) => a + m.star, 0) / r.length : 0; }
function pool() {
  const ws = ymd(weekStart(new Date())), eaten = new Set(S.meals.filter(m => m.date >= ws).map(m => m.shop));
  return allShops().filter(s => (!F.c.size || F.c.has(s.c)) && (!F.a.size || F.a.has(s.a)) && (!F.p.size || F.p.has(s.p)) && !($("#norepeat").checked && eaten.has(s.n)));
}
function chips(el, items, set, after) {
  el.innerHTML = `<button class="chip ${set.size ? "" : "on"}" data-v="*">全部</button>` + items.map(([v, l]) => `<button class="chip ${set.has(v) ? "on" : ""}" data-v="${esc(String(v))}">${esc(l)}</button>`).join("");
  el.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.v === "*") set.clear(); else { const it = items.find(x => String(x[0]) === b.dataset.v)[0]; set.has(it) ? set.delete(it) : set.add(it); }
    chips(el, items, set, after); after();
  };
}
function renderFilters() {
  const re = () => { pickSlices(); drawWheel(); };
  chips($("#fcat"), CATS.map(c => [c, c]), F.c, re);
  chips($("#farea"), AREAS.map((a, i) => [i, a]), F.a, re);
  chips($("#fprice"), [[1, "$ 百元內"], [2, "$$ 100–300"], [3, "$$$ 300+"]], F.p, re);
}

// ---------- 轉盤 ----------
const cv = $("#wheel"), ctx = cv.getContext("2d");
let slices = [], rot = 0, spinning = false;
function pickSlices() {
  const p = pool().slice();
  for (let i = p.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  slices = p.slice(0, 12);
  $("#poolinfo").textContent = p.length ? `符合條件的有 ${p.length} 家，轉盤上放 ${slices.length} 家${p.length > 12 ? "（按「換一批」換別家）" : ""}。` : "沒有符合的店，放寬一下條件吧。";
  $("#go").disabled = !slices.length;
}
function drawWheel() {
  const W = cv.clientWidth; if (!W) return;
  const dpr = devicePixelRatio || 1; cv.width = cv.height = W * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const r = W / 2, n = slices.length; ctx.clearRect(0, 0, W, W);
  if (!n) { ctx.fillStyle = "#ccc"; ctx.beginPath(); ctx.arc(r, r, r, 0, 7); ctx.fill(); return; }
  const seg = 2 * Math.PI / n, alt = ["#ffc83d", "#d8342a", "#fff3d6", "#136f7a", "#ff8a3d", "#f7a8c4"], fs = Math.max(12, Math.min(18, W / 26));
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
function tagsHTML(s) {
  return `<span class="tag">${esc(s.c)}</span><span class="tag">${esc(AREAS[s.a] || "")}</span><span class="tag">${PR[s.p] || ""}</span>` +
    (s.u ? '<span class="tag">我們加的</span>' : s.v ? '<span class="tag">媒體推薦</span>' : '<span class="tag warn">待確認</span>');
}
function done(s) {
  fanfare(); speak("今天吃" + s.n); $("#cheer").textContent = "就決定是你了！";
  const mr = myRating(s.n);
  $("#result").innerHTML = `<div class="note">今天就吃</div><b>${esc(s.n)}</b>
  <div class="tags" style="justify-content:center;margin:8px 0">${tagsHTML(s)}${mr ? `<span class="tag stars">我們給 ${mr.toFixed(1)} ★</span>` : ""}</div><div>${esc(s.t || "")}</div>
  <iframe class="embed" src="${esc(gmapEmbed(s.n + " 淡水"))}" title="${esc(s.n)} 的 Google 地圖" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
  <p class="attr">地圖左上角的卡片是 Google 的最新評分</p>
  <div class="row"><a class="btn" href="${esc(gmapLink(s.n))}" target="_blank" rel="noopener">開 Google 地圖看評論</a><button class="btn red" id="eatit">就吃這家，記一筆</button><button class="btn ghost" id="again">再轉一次</button></div>`;
  $("#result").classList.add("on");
  $("#eatit").onclick = () => openMeal(s.n, null, s);
  $("#again").onclick = () => $("#go").click();
}
$("#reshuffle").onclick = () => { pickSlices(); drawWheel(); };
$("#norepeat").onchange = () => { pickSlices(); drawWheel(); };

// ---------- 地圖與店家清單 ----------
let mapArea = null, framed = "";
function setFrame(q) { if (framed === q) return; framed = q; $("#gframe").src = gmapEmbed(q); }
function renderMapArea() {
  $("#marea").innerHTML = `<button class="chip ${mapArea === null ? "on" : ""}" data-v="*">全淡水</button>` + AREAS.map((a, i) => `<button class="chip ${mapArea === i ? "on" : ""}" data-v="${i}">${esc(a)}</button>`).join("");
}
$("#marea").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  mapArea = b.dataset.v === "*" ? null : +b.dataset.v; renderMapArea(); renderShops();
  const q = mapArea === null ? "淡水 美食" : { 0: "淡水老街 美食", 1: "淡水 英專路 美食", 2: "淡海新市鎮 美食", 3: "淡水 紅樹林 美食", 4: "淡水 美食" }[mapArea];
  setFrame(q);
};
function renderShops() {
  const q = $("#q").value.trim().toLowerCase(), so = $("#sort").value;
  const L = allShops().filter(s => (mapArea === null || s.a === mapArea) && (!q || (s.n + (s.t || "") + s.c).toLowerCase().includes(q)));
  L.sort(so === "name" ? (a, b) => a.n.localeCompare(b.n, "zh-Hant") : so === "mine" ? (a, b) => myRating(b.n) - myRating(a.n) : (a, b) => (b.v - a.v) || (myRating(b.n) - myRating(a.n)));
  $("#shops").innerHTML = L.length ? L.map(s => {
    const mr = myRating(s.n), cnt = S.meals.filter(m => m.shop === s.n).length;
    return `<div class="shop"><h3>${esc(s.n)}</h3><div class="tags">${tagsHTML(s)}</div><div>${esc(s.t || "")}</div>
    <div class="note">${mr ? `<span class="stars">${"★".repeat(Math.round(mr))}</span> 我們評 ${mr.toFixed(1)}・` : ""}${cnt ? `吃過 ${cnt} 次` : "還沒吃過"}</div>
    <div class="row" style="justify-content:flex-start;margin-top:4px"><button class="btn sm" data-see="${esc(s.id)}">看評分</button><a class="btn ghost sm" href="${esc(gmapLink(s.n))}" target="_blank" rel="noopener">開 Google 地圖</a><button class="btn ghost sm" data-eat="${esc(s.id)}">記一餐</button><button class="btn ghost sm" data-hide="${esc(s.id)}">已歇業</button></div></div>`;
  }).join("") : '<p class="empty">沒有找到，換個關鍵字或新增店家吧。</p>';
}
$("#shops").onclick = async e => {
  const b = e.target.closest("button"); if (!b) return;
  const s = allShops().find(x => x.id === (b.dataset.see || b.dataset.eat || b.dataset.hide)); if (!s) return;
  if (b.dataset.see) { setFrame(s.n + " 淡水"); $("#gframe").scrollIntoView({ behavior: "smooth", block: "center" }); }
  if (b.dataset.eat) openMeal(s.n, null, s);
  if (b.dataset.hide) {
    if (b.textContent !== "確定關了？") { b.textContent = "確定關了？"; return; }
    try { await api.hide(s.id); toast("已隱藏，轉盤不會再出現"); } catch (err) { toast("操作失敗"); }
  }
};
$("#q").oninput = renderShops; $("#sort").onchange = renderShops;
$("#scat").innerHTML = CATS.map(c => `<option>${c}</option>`).join("");
$("#sarea").innerHTML = AREAS.map((a, i) => `<option value="${i}">${a}</option>`).join("");
$("#addshop").onclick = () => { $("#shopform").reset(); $("#dlg2").returnValue = ""; $("#dlg2").showModal(); };
$("#dlg2").onclose = async () => {
  if ($("#dlg2").returnValue !== "ok") return;
  const n = $("#sname").value.trim(); if (!n) return;
  if (allShops().some(s => s.n === n)) { toast("已經有這家了"); return; }
  const s = { id: "u" + Date.now(), n, c: $("#scat").value, a: +$("#sarea").value, p: +$("#sprice").value, t: $("#stag").value.trim(), v: 1, by: S.user ? S.user.uid : "local" };
  try { await api.addShop(s); toast("已加入"); } catch (e) { toast("加入失敗：" + (e.code || e.message)); }
};

// ---------- 記一餐（含照片） ----------
let star = 0, editId = null, photoData = null, photoFull, shopCtx = null;  // photoFull: undefined=沒改、""=移除、字串=新照片
function starUI() { $("#mstar").innerHTML = [1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= star ? "on" : ""}" data-s="${i}" aria-label="${i} 顆星">★</button>`).join(""); }
$("#mstar").onclick = e => { const b = e.target.closest("button"); if (b) { star = +b.dataset.s === star ? 0 : +b.dataset.s; starUI(); } };
function openMeal(shop, m, s) {
  editId = m ? m.id : null; shopCtx = s || null; photoData = m ? m.thumb || m.photo || null : null; photoFull = undefined;
  $("#mealform").reset(); $("#dlgtitle").textContent = m ? "修改紀錄" : "記一餐";
  $("#mshop").value = shop || ""; $("#mby").value = m ? m.byName || "" : nick; $("#mdate").value = m ? m.date : ymd(new Date());
  const h = new Date().getHours(); $("#mtype").value = m ? m.type : h < 10 ? "早餐" : h < 15 ? "午餐" : h < 21 ? "晚餐" : "宵夜";
  $("#mcost").value = m ? m.cost : ""; $("#mwho").value = m ? m.who || "" : ""; $("#mnote").value = m ? m.note || "" : "";
  star = m ? m.star || 0 : 0; starUI(); previewPhoto();
  $("#mwarn").textContent = S.mode === "cloud" ? "" : "目前只存在這台裝置。";
  $("#shoplist").innerHTML = [...new Set([...allShops().map(x => x.n), ...S.meals.map(x => x.shop)])].map(n => `<option value="${esc(n)}">`).join("");
  $("#dlg").returnValue = ""; $("#dlg").showModal();
}
function previewPhoto() {
  $("#mpv").innerHTML = photoData ? `<img class="pv" src="${photoData}" alt="照片預覽"> <button type="button" class="btn ghost sm" id="rmphoto">移除照片</button>` : "";
  const r = $("#rmphoto"); if (r) r.onclick = () => { photoData = null; photoFull = ""; $("#mphoto").value = ""; previewPhoto(); };
}
// 照片在手機上縮成約 300 KB 以內的 JPEG，直接存在紀錄裡（不需要付費的 Cloud Storage）
async function shrink(file, max = 1024, limit = 300000) {
  const bmp = await createImageBitmap(file);
  let q = 0.75, out = "";
  for (let k = 0; k < 6; k++) {
    const sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    out = c.toDataURL("image/jpeg", q);
    if (out.length < limit) break;
    max = Math.round(max * 0.8); q = Math.max(0.5, q - 0.08);
  }
  return out;
}
$("#mphoto").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  $("#mpv").textContent = "處理照片中…";
  try { photoFull = await shrink(f); photoData = await shrink(f, 200, 20000); previewPhoto(); } catch (err) { photoData = null; photoFull = undefined; $("#mpv").textContent = "這張照片讀不了，換一張試試"; }
};
$("#dlg").onclose = async () => {
  if ($("#dlg").returnValue !== "ok") return;
  const shop = $("#mshop").value.trim(); if (!shop || !$("#mdate").value) return;
  const by = $("#mby").value.trim();
  if (by && by !== nick) {
    nick = by; try { localStorage.setItem("tsfood.nick", nick); } catch (e) { }
    if (S.mode === "cloud") { const { fs, db } = S.fb; fs.updateDoc(fs.doc(db, "groups", S.gid), { ["memberNames." + S.user.uid]: nick }).catch(() => { }); }
  }
  const old = editId && S.meals.find(x => x.id === editId);
  const s = shopCtx && shopCtx.n === shop ? shopCtx : allShops().find(x => x.n === shop);
  const m = {
    id: editId || "m" + Date.now() + (Math.random() * 1e3 | 0), shop, cat: s ? s.c : (old && old.cat) || "其他",
    date: $("#mdate").value, type: $("#mtype").value, cost: Math.max(0, Number($("#mcost").value) || 0),
    who: $("#mwho").value.trim(), note: $("#mnote").value.trim(), star, thumb: photoData || "", photo: photoFull === undefined && old ? old.photo || "" : "",
    by: old ? old.by : (S.user ? S.user.uid : "local"), byName: by, at: old ? old.at : Date.now()
  };
  try { await api.putMeal(m, photoFull); toast(editId ? "已更新" : "記好了！"); }
  catch (e) { console.error(e); toast("儲存失敗：" + (e.code || e.message)); }
};
$("#addmeal").onclick = () => openMeal("");
function renderMeals() {
  const L = [...S.meals].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  const me = S.user ? S.user.uid : "local";
  $("#meals").innerHTML = L.length ? `<table class="stack"><thead><tr><th>日期</th><th>照片</th><th>店家</th><th>吃了什麼</th><th>誰</th><th>評分</th><th class="num">金額</th><th></th></tr></thead><tbody>${L.map(m => `<tr>
    <td style="white-space:nowrap">${esc(m.date.slice(5))} ${esc(m.type)}</td>
    <td>${[m.thumb, m.photo].find(x => typeof x === "string" && x.startsWith("data:image/")) ? `<img class="thumb" src="${[m.thumb, m.photo].find(x => typeof x === "string" && x.startsWith("data:image/"))}" alt="${esc(m.shop)} 的照片" data-ph="${esc(m.id)}">` : ""}</td>
    <td><b>${esc(m.shop)}</b></td><td>${esc(m.note)}</td><td>${esc([m.byName, m.who].filter(Boolean).join("、"))}</td>
    <td class="stars">${m.star ? "★".repeat(m.star) : ""}</td><td class="num">${money(m.cost)}</td>
    <td style="white-space:nowrap">${m.by === me || S.mode === "local" ? `<button class="btn ghost sm" data-ed="${esc(m.id)}">改</button> <button class="btn ghost sm" data-del="${esc(m.id)}">刪</button>` : ""}</td></tr>`).join("")}</tbody></table>`
    : '<p class="empty">還沒有紀錄。去轉盤抽一家，吃完回來記一筆！</p>';
}
let pendingDel = null;
$("#meals").onclick = async e => {
  const img = e.target.closest("[data-ph]");
  if (img) {
    const m = S.meals.find(x => x.id === img.dataset.ph); if (!m) return;
    $("#vbody").innerHTML = `<p class="note">載入照片中…</p>`; $("#dlgv").showModal();
    try { const src = await api.getPhoto(m); $("#vbody").innerHTML = String(src).startsWith("data:image/") ? `<img class="photo" src="${src}" alt=""><p>${esc(m.date)} ${esc(m.shop)} ${esc(m.note)}</p>` : "<p>找不到照片</p>"; }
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
  const [s, e] = weekRange(), S0 = ymd(s), E0 = ymd(e);
  const W = S.meals.filter(m => m.date >= S0 && m.date <= E0);
  $("#weektitle").textContent = (wOff === 0 ? "本週" : wOff === -1 ? "上週" : "那一週") + "統計（" + S0.slice(5).replace("-", "/") + "–" + E0.slice(5).replace("-", "/") + "）";
  const tot = W.reduce((a, m) => a + m.cost, 0), now = new Date(), mon = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
  const mt = S.meals.filter(m => m.date >= mon).reduce((a, m) => a + m.cost, 0);
  const fav = [...new Set(W.map(m => m.shop))].map(n => [n, W.filter(m => m.shop === n).length]).sort((a, b) => b[1] - a[1])[0];
  $("#kpis").innerHTML = `<div class="kpi"><span class="note">這週花了</span><b>${money(tot)}</b></div><div class="kpi"><span class="note">吃了幾餐</span><b>${W.length} 餐</b></div><div class="kpi"><span class="note">平均一餐</span><b>${W.length ? money(tot / W.length) : "–"}</b></div><div class="kpi"><span class="note">本月累計</span><b>${money(mt)}</b></div><div class="kpi"><span class="note">最常去</span><b style="font-size:20px;white-space:normal">${fav ? esc(fav[0]) + "（" + fav[1] + " 次）" : "–"}</b></div>`;
  const days = [...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(d.getDate() + i); const k = ymd(d); const v = W.filter(m => m.date === k).reduce((a, m) => a + m.cost, 0); return ["週" + "一二三四五六日"[i] + " " + (d.getMonth() + 1) + "/" + d.getDate(), v, money(v)]; });
  $("#daybars").innerHTML = bars(days, Math.max(...days.map(d => d[1])));
  const whos = [...new Set(W.map(m => m.byName || "未署名"))].map(n => { const v = W.filter(m => (m.byName || "未署名") === n).reduce((a, m) => a + m.cost, 0); return [n, v, money(v)]; }).sort((a, b) => b[1] - a[1]);
  $("#whobars").innerHTML = whos.length ? bars(whos, whos[0][1]) : '<p class="empty">這週還沒有紀錄</p>';
  const cats = [...new Set(W.map(m => m.cat))].map(c => { const n = W.filter(m => m.cat === c).length; return [c, n, n + " 餐"]; }).sort((a, b) => b[1] - a[1]);
  $("#catbars").innerHTML = cats.length ? bars(cats, cats[0][1]) : '<p class="empty">這週還沒有紀錄</p>';
  $("#weeklist").innerHTML = W.length ? W.sort((a, b) => a.date.localeCompare(b.date)).map(m => `<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(m.date.slice(5))} ${esc(m.type)}・<b>${esc(m.shop)}</b> ${esc(m.note)}</span><span style="white-space:nowrap">${money(m.cost)}</span></div>`).join("") : '<p class="empty">這週還沒有紀錄</p>';
}
$("#prevw").onclick = () => { wOff--; renderStats(); }; $("#nextw").onclick = () => { wOff++; renderStats(); }; $("#thisw").onclick = () => { wOff = 0; renderStats(); };
$("#copyweek").onclick = async () => {
  const [s, e] = weekRange(), S0 = ymd(s), E0 = ymd(e);
  const W = S.meals.filter(m => m.date >= S0 && m.date <= E0).sort((a, b) => a.date.localeCompare(b.date));
  const txt = `【淡水吃什麼】${S0}～${E0}\n` + W.map(m => `${m.date.slice(5)} ${m.type} ${m.shop}${m.note ? "：" + m.note : ""} ${money(m.cost)}${m.byName ? "（" + m.byName + "）" : ""}`).join("\n") + `\n合計 ${money(W.reduce((a, m) => a + m.cost, 0))}（${W.length} 餐）`;
  try { await navigator.clipboard.writeText(txt); toast("已複製，貼到 LINE 吧"); } catch (err) { toast("瀏覽器不允許複製"); }
};

// ---------- 分頁 ----------
const TABS = ["spin", "map", "log", "stats", "group"];
function route() {
  const h = location.hash.slice(1), t = TABS.includes(h) ? h : "spin";
  TABS.forEach(x => $("#" + x).classList.toggle("on", x === t));
  document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + t));
  if (t === "spin") drawWheel();
  if (t === "map" && !framed) setFrame("淡水 美食");
}
addEventListener("hashchange", route);
function renderAll() { renderMeals(); renderStats(); renderShops(); if (!spinning) { pickSlices(); drawWheel(); } }

renderFilters(); renderMapArea(); renderAll(); route(); renderGroup();
initFirebase();

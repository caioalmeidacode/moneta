"use strict";

const qs = new URLSearchParams(location.search);
const TOKEN = qs.get("t") || sessionStorage.getItem("moneta_t") || "";
sessionStorage.setItem("moneta_t", TOKEN);
if (qs.has("t")) history.replaceState(null, "", "/");

async function api(method, path, body) {
  const opt = { method, headers: { "X-Moneta": TOKEN } };
  if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; }
  const r = await fetch(path, opt);
  let data = null;
  try { data = await r.json(); } catch { }
  if (!r.ok) throw new Error((data && data.error) || `Error ${r.status}`);
  return data;
}

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, "0")).join("");
const clone = v => JSON.parse(JSON.stringify(v));

const ICON = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  dots: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  copy: '<rect width="14" height="14" x="8" y="8"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  trash: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  calendar: '<rect width="18" height="18" x="3" y="4"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  eraser: '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21M22 21H7M5 11l9 9"/>',
  layers: '<path d="m12.83 2.18 8.58 3.9a1 1 0 0 1 0 1.83l-8.58 3.9a2 2 0 0 1-1.66 0L2.6 7.91a1 1 0 0 1 0-1.83l8.58-3.9a2 2 0 0 1 1.66 0Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65M22 12.65l-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;
const LOGO = '<svg viewBox="0 0 18 18"><g class="coin"><g transform="translate(8.1 9) rotate(-16)"><path d="M0 -6.4 L1.7 -6.4 A3.7 6.4 0 0 1 1.7 6.4 L0 6.4 Z" fill="#8c8c8c"/><path d="M0 -5.77H3.31M0 -3.99H4.59M0 -1.42H5.31M0 1.42H5.31M0 3.99H4.59M0 5.77H3.31" stroke="#000" stroke-opacity=".45" stroke-width=".35"/><ellipse rx="3.7" ry="6.4" fill="#fff"/><ellipse rx="2.96" ry="5.12" fill="none" stroke="#000" stroke-opacity=".3" stroke-width=".5"/></g></g></svg>';

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const keyOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const splitKey = k => { const [y, m] = k.split("-").map(Number); return { y, m }; };
const shiftKey = (k, n) => { const { y, m } = splitKey(k); return keyOf(new Date(y, m - 1 + n, 1)); };
const monthName = k => MONTHS[splitKey(k).m - 1];
const TODAY = keyOf(new Date());

const NUM = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = c => NUM.format((c || 0) / 100);
const fmtSigned = c => (c < 0 ? "−" : "") + fmt(Math.abs(c));

function parseMoney(raw) {
  let s = String(raw ?? "").replace(/R\$|\s/gi, "");
  if (!s) return 0;
  const last = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  if (last >= 0) {
    const mark = s[last], decimals = s.length - last - 1;
    const mixed = s.includes(",") && s.includes(".");
    const isDecimal = s.split(mark).length === 2 && (mixed || decimals !== 3);
    const digits = t => t.replace(/[.,]/g, "");
    s = isDecimal ? digits(s.slice(0, last)) + "." + s.slice(last + 1) : digits(s);
  }
  if (!/^\d*\.?\d*$/.test(s) || s === ".") return null;
  const v = Math.round(parseFloat(s) * 100);
  return Number.isFinite(v) && v >= 0 && v <= 100000000000 ? v : null;
}

const S = { months: {}, key: TODAY, dataDir: "", pending: new Set(), saveTimer: 0, shownBalance: null, drag: null };

const cur = () => S.months[S.key];
const findBlock = id => cur().blocks.find(b => b.id === id);
const sum = list => list.reduce((a, e) => a + (e.value || 0), 0);

function blockMath(b) {
  const itemized = sum(b.items);
  const total = Math.max(b.total || 0, itemized);
  return { itemized, total, rest: (b.total || 0) - itemized, auto: !b.total };
}

function monthMath(m) {
  if (!m) return { income: 0, out: 0, paid: 0, pending: 0, balance: 0 };
  const income = sum(m.incomes);
  let out = 0, paid = 0;
  for (const b of m.blocks) {
    const t = blockMath(b).total;
    out += t;
    if (b.paid) paid += t;
  }
  return { income, out, paid, pending: out - paid, balance: income - out };
}

function markDirty() {
  S.pending.add(S.key);
  $(".saving")?.classList.add("on");
  clearTimeout(S.saveTimer);
  S.saveTimer = setTimeout(flush, 350);
}

async function flush() {
  const keys = [...S.pending];
  S.pending.clear();
  try {
    await Promise.all(keys.map(k => api("PUT", `/api/months/${k}`, S.months[k] || { incomes: [], blocks: [] })));
  } catch (e) {
    keys.forEach(k => S.pending.add(k));
    toast("Could not save: " + e.message, "error");
  }
  if (!S.pending.size) $(".saving")?.classList.remove("on");
}

window.addEventListener("beforeunload", () => {
  for (const k of S.pending) {
    fetch(`/api/months/${k}`, { method: "PUT", keepalive: true, headers: { "X-Moneta": TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(S.months[k] || { incomes: [], blocks: [] }) });
  }
});

function renderTop() {
  $("#bar").innerHTML = `
    <div class="mark"><div class="logo">${LOGO}</div><b>Moneta</b></div>
    <div class="month-nav">
      <button class="btn ghost icon" data-act="prev" title="Previous month (Ctrl+←)">${icon("left")}</button>
      <div class="label" data-act="picker" title="Choose a month"><div class="m"></div><div class="y"></div></div>
      <button class="btn ghost icon" data-act="next" title="Next month (Ctrl+→)">${icon("right")}</button>
    </div>
    <div class="bar-end">
      <span class="saving" title="Saving"></span>
      <button class="btn" data-act="today">Today</button>
      <button class="btn ghost icon" data-act="menu">${icon("dots")}</button>
    </div>`;
  $("#hints").innerHTML = `<span></span><div><kbd>Ctrl</kbd><kbd>←</kbd><kbd>→</kbd>Month</div><div><kbd>Ctrl</kbd><kbd>N</kbd>New block</div><div><kbd>Enter</kbd>Next field</div>`;
  renderMonthLabel(0);
}

function renderMonthLabel(dir) {
  const lab = $(".month-nav .label");
  const { y } = splitKey(S.key);
  $(".m", lab).textContent = monthName(S.key);
  $(".y", lab).textContent = y + (S.key === TODAY ? ", current" : "");
  $("[data-act=today]").classList.toggle("hidden", S.key === TODAY);
  if (dir) { lab.style.setProperty("--dir", dir); lab.classList.remove("swap"); void lab.offsetWidth; lab.classList.add("swap"); }
}

function previousWithData(key) {
  return Object.keys(S.months).filter(k => k < key && S.months[k] && (S.months[k].blocks.length || S.months[k].incomes.length)).sort().pop();
}

function renderMain(animate = true) {
  const main = $("#main");
  const m = cur();
  main.classList.remove("enter");
  if (!m) {
    $("#hints > span").textContent = "";
    const prev = previousWithData(S.key);
    main.innerHTML = `<div class="empty">
      <div class="logo big-logo">${LOGO}</div>
      <h3>${monthName(S.key)} is still empty</h3>
      <p>${prev ? `Copy the blocks of ${monthName(prev)} ${splitKey(prev).y} to start with the same structure, or start from scratch.` : "Create the first expense block of this month."}</p>
      <div class="row">
        ${prev ? `<button class="btn primary" data-act="copy-full" data-from="${prev}">${icon("copy")}Copy from ${monthName(prev)}</button>
        <button class="btn" data-act="copy-names" data-from="${prev}">${icon("layers")}Names only</button>` : ""}
        <button class="btn ${prev ? "ghost" : "primary"}" data-act="start-empty">${icon("plus")}Start empty</button>
      </div>
    </div>`;
  } else {
    main.innerHTML = `
      <div class="page-head">
        <div><h1>Expenses</h1><div class="sub" id="head-sub"></div></div>
        <button class="btn primary" data-act="new-block">${icon("plus")}New block</button>
      </div>
      <div class="blocks" id="blocks">
        ${m.blocks.map((b, i) => blockHTML(b, i)).join("")}
        <button class="new-block" data-act="new-block" style="--i:${m.blocks.length}"><div><div class="plus">${icon("plus")}</div>New block</div></button>
      </div>`;
    if (!animate) $("#blocks").classList.add("noanim");
    $$(".block", main).forEach(refreshBlock);
    renderHeadSub();
  }
  if (animate) { void main.offsetWidth; main.classList.add("enter"); }
}

function renderHeadSub() {
  const el = $("#head-sub");
  if (!el) return;
  const m = cur(), mm = monthMath(m), n = m.blocks.length;
  $("#hints > span").textContent = `${n} ${n === 1 ? "block" : "blocks"} in ${monthName(S.key)}`;
  el.innerHTML = `${n} ${n === 1 ? "block" : "blocks"}, <b class="mono">R$ ${fmt(mm.out)}</b>${mm.pending ? `, <span class="mono">R$ ${fmt(mm.pending)}</span> pending` : ""}`;
}

function blockHTML(b, i) {
  return `<section class="block panel${b.paid ? " paid" : ""}" data-bid="${b.id}" style="--i:${i}">
    <div class="b-head">
      <span class="grip" title="Drag">${icon("grip")}</span>
      <input class="bare b-name" data-f="name" value="${esc(b.name)}" placeholder="BLOCK NAME" spellcheck="false" maxlength="80">
      <button class="paid-chip${b.paid ? " on" : ""}" data-act="paid"><i></i>${b.paid ? "PAID" : "PENDING"}</button>
      <button class="btn ghost sm icon" data-act="block-menu">${icon("dots")}</button>
    </div>
    <input class="bare b-note" data-f="note" value="${esc(b.note)}" placeholder="note" spellcheck="false" maxlength="400">
    <div class="b-total-row"><span class="cur">R$</span><input class="bare b-total" data-f="total" data-money inputmode="decimal" value="${b.total ? fmt(b.total) : ""}" placeholder="0.00"></div>
    <div class="items">
      ${b.items.map(itemHTML).join("")}
      <div class="item rest" data-rest></div>
      <div class="item add">
        <input class="bare iv" data-add="value" data-money inputmode="decimal" placeholder="+ amount">
        <input class="bare il" data-add="label" placeholder="what was it?" spellcheck="false" maxlength="80">
        <span class="plus">${icon("plus")}</span>
      </div>
    </div>
    <div class="b-foot"><span class="pct"></span><div class="bar"><i></i></div></div>
  </section>`;
}

function itemHTML(e) {
  return `<div class="item" data-iid="${e.id}">
    <input class="bare iv" data-f="ivalue" data-money inputmode="decimal" value="${fmt(e.value)}">
    <input class="bare il" data-f="ilabel" value="${esc(e.label)}" placeholder="no description" spellcheck="false" maxlength="80">
    <button class="x" data-act="del-item" title="Remove">${icon("x")}</button>
  </div>`;
}

function refreshBlock(card) {
  const b = findBlock(card.dataset.bid);
  if (!b) return;
  const bm = blockMath(b);
  const rest = $("[data-rest]", card);
  const totalInput = $("[data-f=total]", card);
  totalInput.placeholder = bm.auto && bm.itemized ? fmt(bm.itemized) : "0.00";
  if (bm.rest > 0 && b.items.length) {
    rest.className = "item rest";
    rest.innerHTML = `<span class="iv mono">${fmt(bm.rest)}</span><span class="il">other</span><span></span>`;
  } else if (bm.rest < 0 && !bm.auto) {
    rest.className = "item rest over";
    rest.innerHTML = `<span class="iv mono">+${fmt(-bm.rest)}</span><span class="il">over the total</span><span></span>`;
  } else {
    rest.className = "item rest hidden";
    rest.innerHTML = "";
  }
  const ratio = bm.total ? Math.min(1, bm.itemized / bm.total) : 0;
  $(".b-foot .bar i", card).style.setProperty("--v", ratio);
  $(".b-foot .pct", card).textContent = !b.items.length ? "no items" : bm.auto ? "total = sum of items" : `${Math.round(ratio * 100)}% itemized`;
}

function renderSide() {
  $("#side").innerHTML = `
    <div id="sum"></div>
    <div>
      <div class="sec-label">Income <span class="mono" id="inc-total"></span></div>
      <div class="items incomes" id="incomes"></div>
    </div>
    <div>
      <div class="sec-label">Last months</div>
      <div class="history" id="history"></div>
      <div class="hlegend"><span><i class="in"></i>Income</span><span><i class="out"></i>Expenses</span></div>
    </div>`;
  renderIncomes();
  renderSummary(true);
  renderHistory();
}

function renderIncomes() {
  const m = cur();
  const box = $("#incomes");
  box.innerHTML = (m ? m.incomes : []).map(e => `<div class="item" data-inc="${e.id}">
      <input class="bare il" data-f="inc-label" value="${esc(e.label)}" placeholder="no description" spellcheck="false" maxlength="80">
      <input class="bare iv" data-f="inc-value" data-money inputmode="decimal" value="${fmt(e.value)}">
      <button class="x" data-act="del-inc" title="Remove">${icon("x")}</button>
    </div>`).join("") + `<div class="item add">
      <input class="bare il" data-add="inc-label" placeholder="+ income" spellcheck="false" maxlength="80">
      <input class="bare iv" data-add="inc-value" data-money inputmode="decimal" placeholder="0.00">
      <span class="plus">${icon("plus")}</span>
    </div>`;
}

function renderSummary(instant) {
  const mm = monthMath(cur());
  const pct = mm.income ? Math.min(1, mm.out / mm.income) : (mm.out ? 1 : 0);
  let sum = $("#sum");
  if (!$(".balance", sum)) {
    sum.innerHTML = `<div class="balance cut">
        <div class="k">Left this month</div>
        <div class="v"><small>R$</small><span data-bal></span></div>
        <div class="bar"><i></i></div>
        <div class="meta"><span data-pct></span><span data-of></span></div>
      </div>
      <div class="kv" style="margin-top:14px">
        <div class="r"><span>Income</span><span data-k="income"></span></div>
        <div class="r"><span>Expenses</span><span data-k="out"></span></div>
        <div class="r"><span>Already paid</span><span data-k="paid"></span></div>
        <div class="r strong"><span>Pending</span><span data-k="pending"></span></div>
      </div>`;
  }
  $(".balance", sum).classList.toggle("neg", mm.balance < 0);
  $(".balance .bar i", sum).style.setProperty("--v", pct);
  $("[data-pct]", sum).textContent = mm.income ? `${Math.round((mm.out / mm.income) * 100)}% committed` : "no income";
  $("[data-of]", sum).textContent = `of ${fmt(mm.income)}`;
  for (const k of ["income", "out", "paid", "pending"]) $(`[data-k=${k}]`, sum).textContent = fmt(mm[k]);
  $("#inc-total").textContent = fmt(mm.income);
  tweenBalance(mm.balance, instant);
  renderHeadSub();
}

let tweenRaf = 0;
function tweenBalance(to, instant) {
  const el = $("[data-bal]");
  const from = S.shownBalance ?? to;
  cancelAnimationFrame(tweenRaf);
  if (instant || from === to) { S.shownBalance = to; el.textContent = fmtSigned(to); return; }
  const t0 = performance.now(), dur = 420;
  const step = now => {
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    S.shownBalance = Math.round(from + (to - from) * e);
    el.textContent = fmtSigned(S.shownBalance);
    if (p < 1) tweenRaf = requestAnimationFrame(step);
  };
  tweenRaf = requestAnimationFrame(step);
}

function renderHistory() {
  const keys = [];
  for (let i = 5; i >= 0; i--) keys.push(shiftKey(S.key, -i));
  const data = keys.map(k => ({ k, ...monthMath(S.months[k]) }));
  const max = Math.max(1, ...data.map(d => Math.max(d.income, d.out)));
  $("#history").innerHTML = data.map((d, i) => `<button class="hcol${d.k === S.key ? " cur" : ""}${!d.income && !d.out ? " none" : ""}" data-act="goto" data-key="${d.k}" title="${monthName(d.k)} ${splitKey(d.k).y}\nIncome: R$ ${fmt(d.income)}\nExpenses: R$ ${fmt(d.out)}\nLeft: R$ ${fmtSigned(d.balance)}">
      <div class="bars"><i class="in" style="height:${(d.income / max) * 100}%;--i:${i}"></i><i class="out" style="height:${(d.out / max) * 100}%;--i:${i}"></i></div>
      <div class="ml">${MONTHS_SHORT[splitKey(d.k).m - 1]}</div>
    </button>`).join("");
}

function refreshTotals() {
  renderSummary();
  renderHistory();
}

function goMonth(key) {
  if (key === S.key) return;
  const dir = key > S.key ? 1 : -1;
  S.key = key;
  S.shownBalance = null;
  renderMonthLabel(dir);
  renderMain();
  renderSide();
}

function ensureMonth() {
  if (!S.months[S.key]) S.months[S.key] = { incomes: [], blocks: [] };
  return S.months[S.key];
}

function copyMonth(from, withValues) {
  const src = S.months[from];
  const m = {
    incomes: src.incomes.map(e => ({ id: uid(), label: e.label, value: withValues ? e.value : 0 })),
    blocks: src.blocks.map(b => ({
      id: uid(), name: b.name, note: b.note, paid: false,
      total: withValues ? b.total : 0,
      items: withValues ? b.items.map(e => ({ id: uid(), label: e.label, value: e.value })) : [],
    })),
  };
  S.months[S.key] = m;
  markDirty();
  renderMain();
  renderSide();
  toast(`${m.blocks.length} ${m.blocks.length === 1 ? "block" : "blocks"} copied from ${monthName(from)}`);
}

function newBlock() {
  const m = ensureMonth();
  const b = { id: uid(), name: "", note: "", total: 0, paid: false, items: [] };
  m.blocks.push(b);
  markDirty();
  if (!$("#blocks")) { renderMain(); renderSide(); }
  else {
    $$("#blocks .block").forEach(el => el.classList.add("noanim"));
    const tmp = document.createElement("div");
    tmp.innerHTML = blockHTML(b, 0);
    const card = tmp.firstElementChild;
    $("#blocks .new-block").before(card);
    refreshBlock(card);
    renderHeadSub();
  }
  const card = $(`.block[data-bid="${b.id}"]`);
  card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  $("[data-f=name]", card).focus();
}

function removeBlock(id) {
  const m = cur();
  const idx = m.blocks.findIndex(b => b.id === id);
  if (idx < 0) return;
  const [b] = m.blocks.splice(idx, 1);
  const key = S.key;
  markDirty();
  const card = $(`.block[data-bid="${id}"]`);
  card.classList.add("removing");
  setTimeout(() => { card.remove(); renderHeadSub(); }, 260);
  refreshTotals();
  toast(`Block "${b.name || "unnamed"}" removed`, "", {
    label: "Undo", run: () => {
      if (!S.months[key]) S.months[key] = { incomes: [], blocks: [] };
      S.months[key].blocks.splice(Math.min(idx, S.months[key].blocks.length), 0, b);
      S.pending.add(key); markDirty();
      if (S.key === key) { renderMain(false); refreshTotals(); }
    },
  });
}

function duplicateBlock(id) {
  const m = cur();
  const idx = m.blocks.findIndex(b => b.id === id);
  const b = clone(m.blocks[idx]);
  b.id = uid(); b.paid = false; b.name = b.name ? `${b.name} (copy)` : "";
  b.items.forEach(e => e.id = uid());
  m.blocks.splice(idx + 1, 0, b);
  markDirty();
  renderMain(false);
  refreshTotals();
}

function addEntry(row) {
  const isIncome = !!row.closest("#incomes");
  const vIn = $(isIncome ? "[data-add=inc-value]" : "[data-add=value]", row);
  const lIn = $(isIncome ? "[data-add=inc-label]" : "[data-add=label]", row);
  const value = parseMoney(vIn.value);
  if (value === null || value === 0) { vIn.focus(); shake(vIn); return; }
  const entry = { id: uid(), label: lIn.value.trim(), value };
  if (isIncome) {
    ensureMonth().incomes.push(entry);
    markDirty();
    renderIncomes();
    if (!$("#blocks")) renderMain(false);
    refreshTotals();
    $("#incomes [data-add=inc-label]").focus();
    return;
  }
  const card = row.closest(".block");
  const b = findBlock(card.dataset.bid);
  b.items.push(entry);
  markDirty();
  const tmp = document.createElement("div");
  tmp.innerHTML = itemHTML(entry);
  $("[data-rest]", card).before(tmp.firstElementChild);
  vIn.value = ""; lIn.value = "";
  refreshBlock(card);
  refreshTotals();
  vIn.focus();
}

function shake(el) {
  el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0)" }], { duration: 220 });
}

document.addEventListener("input", e => {
  const t = e.target, f = t.dataset.f;
  if (!f) return;
  const card = t.closest(".block");
  if (card) {
    const b = findBlock(card.dataset.bid);
    if (f === "name") b.name = t.value;
    else if (f === "note") b.note = t.value;
    else if (f === "total") { const v = parseMoney(t.value); if (v === null) return; b.total = v; }
    else {
      const it = b.items.find(x => x.id === t.closest(".item").dataset.iid);
      if (f === "ilabel") it.label = t.value;
      else { const v = parseMoney(t.value); if (v === null) return; it.value = v; }
    }
    markDirty();
    if (f !== "name" && f !== "note" && f !== "ilabel") { refreshBlock(card); refreshTotals(); }
    return;
  }
  const row = t.closest("[data-inc]");
  if (row) {
    const it = cur().incomes.find(x => x.id === row.dataset.inc);
    if (f === "inc-label") it.label = t.value;
    else { const v = parseMoney(t.value); if (v === null) return; it.value = v; refreshTotals(); }
    markDirty();
  }
});

document.addEventListener("focusout", e => {
  const t = e.target;
  if (t.dataset.money === undefined || t.dataset.add) return;
  const v = parseMoney(t.value);
  if (t.dataset.f === "total") { t.value = v ? fmt(v) : ""; return; }
  const row = t.closest(".item");
  if (!row) return;
  const card = t.closest(".block");
  const list = card ? findBlock(card.dataset.bid).items : cur().incomes;
  const entry = list.find(x => x.id === (row.dataset.iid || row.dataset.inc));
  if (entry) t.value = fmt(entry.value);
});

document.addEventListener("keydown", e => {
  const t = e.target;
  if (e.key === "Escape") {
    if (openMenuEl) { closeMenu(); return; }
    if ($(".overlay")) { closeModal(); return; }
    if (t.matches("input")) t.blur();
    return;
  }
  if (t.matches("input")) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const add = t.dataset.add;
    if (add) {
      const row = t.closest(".item.add");
      const val = parseMoney($("[data-add$=value]", row).value);
      const label = $("[data-add$=label]", row).value.trim();
      if (add === "value" && !label && val) { $("[data-add=label]", row).focus(); return; }
      if (add === "inc-label" && !val) { $("[data-add=inc-value]", row).focus(); return; }
      addEntry(row);
      return;
    }
    t.blur();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === "ArrowLeft") { e.preventDefault(); goMonth(shiftKey(S.key, -1)); }
  if ((e.ctrlKey || e.metaKey) && e.key === "ArrowRight") { e.preventDefault(); goMonth(shiftKey(S.key, 1)); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") { e.preventDefault(); newBlock(); }
  if (e.key === "F5" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "r")) e.preventDefault();
});

document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]");
  if (!a) return;
  const act = a.dataset.act;
  const card = a.closest(".block");
  switch (act) {
    case "prev": goMonth(shiftKey(S.key, -1)); break;
    case "next": goMonth(shiftKey(S.key, 1)); break;
    case "today": goMonth(TODAY); break;
    case "goto": goMonth(a.dataset.key); break;
    case "picker": openPicker(); break;
    case "menu": openMenu(a, topMenuItems()); break;
    case "new-block": newBlock(); break;
    case "start-empty": ensureMonth(); renderMain(); renderSide(); newBlock(); break;
    case "copy-full": copyMonth(a.dataset.from, true); break;
    case "copy-names": copyMonth(a.dataset.from, false); break;
    case "paid": {
      const b = findBlock(card.dataset.bid);
      b.paid = !b.paid;
      a.classList.toggle("on", b.paid);
      a.innerHTML = `<i></i>${b.paid ? "PAID" : "PENDING"}`;
      a.classList.remove("pop"); void a.offsetWidth; a.classList.add("pop");
      card.classList.toggle("paid", b.paid);
      markDirty(); refreshTotals();
      break;
    }
    case "block-menu": {
      const id = card.dataset.bid;
      openMenu(a, [
        { icon: "copy", label: "Duplicate", run: () => duplicateBlock(id) },
        { icon: "eraser", label: "Clear items", run: () => { const b = findBlock(id); b.items = []; markDirty(); renderMain(false); refreshTotals(); } },
        "-",
        { icon: "trash", label: "Remove block", danger: true, run: () => removeBlock(id) },
      ]);
      break;
    }
    case "del-item": {
      const row = a.closest(".item");
      const b = findBlock(card.dataset.bid);
      b.items = b.items.filter(x => x.id !== row.dataset.iid);
      row.remove();
      markDirty(); refreshBlock(card); refreshTotals();
      break;
    }
    case "del-inc": {
      const row = a.closest(".item");
      cur().incomes = cur().incomes.filter(x => x.id !== row.dataset.inc);
      row.remove();
      markDirty(); refreshTotals();
      break;
    }
  }
});

function topMenuItems() {
  const items = [{ icon: "plus", label: "New block", kbd: "Ctrl+N", run: newBlock }];
  const prev = previousWithData(S.key);
  if (cur() && prev) items.push({ icon: "copy", label: `Copy again from ${monthName(prev)}`, run: () => confirmModal("Replace this month?", `The blocks and income of ${monthName(S.key)} will be replaced by those of ${monthName(prev)}.`, "Replace", () => copyMonth(prev, true)) });
  items.push({ icon: "calendar", label: "Choose a month", run: openPicker });
  items.push({ icon: "folder", label: "Open data folder", run: () => api("POST", "/api/open-data").catch(e => toast(e.message, "error")) });
  if (cur()) items.push("-", { icon: "trash", label: "Delete this month", danger: true, run: () => confirmModal(`Delete ${monthName(S.key)}?`, "Every block and income of this month will be removed.", "Delete", () => { delete S.months[S.key]; markDirty(); renderMain(); renderSide(); }) });
  return items;
}

let openMenuEl = null;
function openMenu(anchor, items) {
  closeMenu();
  const el = document.createElement("div");
  el.className = "menu";
  el.innerHTML = items.map((it, i) => it === "-" ? "<hr>" : `<button data-i="${i}" class="${it.danger ? "danger" : ""}">${icon(it.icon)}${esc(it.label)}${it.kbd ? `<kbd>${it.kbd}</kbd>` : ""}</button>`).join("");
  document.body.appendChild(el);
  const r = anchor.getBoundingClientRect();
  const left = Math.min(window.innerWidth - el.offsetWidth - 10, Math.max(10, r.right - el.offsetWidth));
  const top = r.bottom + 6 + el.offsetHeight > window.innerHeight ? r.top - el.offsetHeight - 6 : r.bottom + 6;
  el.style.left = left + "px"; el.style.top = top + "px";
  el.addEventListener("click", e => {
    const b = e.target.closest("button[data-i]");
    if (!b) return;
    closeMenu();
    items[+b.dataset.i].run();
  });
  openMenuEl = el;
  setTimeout(() => document.addEventListener("mousedown", outsideMenu), 0);
}
function outsideMenu(e) { if (openMenuEl && !openMenuEl.contains(e.target)) closeMenu(); }
function closeMenu() {
  if (!openMenuEl) return;
  openMenuEl.remove(); openMenuEl = null;
  document.removeEventListener("mousedown", outsideMenu);
}

function showModal(inner, cls = "modal") {
  closeModal(true);
  const ov = document.createElement("div");
  ov.className = "overlay";
  ov.innerHTML = `<div class="${cls}">${inner}</div>`;
  ov.addEventListener("mousedown", e => { if (e.target === ov) closeModal(); });
  document.body.appendChild(ov);
  return ov;
}
function closeModal(instant) {
  const ov = $(".overlay");
  if (!ov) return;
  if (instant) { ov.remove(); return; }
  ov.classList.add("out");
  setTimeout(() => ov.remove(), 200);
}

function confirmModal(title, text, okLabel, run) {
  const ov = showModal(`<div class="modal-head"><h2>${esc(title)}</h2><p>${esc(text)}</p></div>
    <div class="modal-foot"><button class="btn ghost" data-m="no">Cancel</button><button class="btn primary" data-m="ok">${esc(okLabel)}</button></div>`);
  $("[data-m=no]", ov).onclick = () => closeModal();
  $("[data-m=ok]", ov).onclick = () => { closeModal(); run(); };
  $("[data-m=ok]", ov).focus();
}

function openPicker() {
  let year = splitKey(S.key).y;
  const ov = showModal("", "modal picker");
  const box = $(".picker", ov);
  const draw = () => {
    box.innerHTML = `<div class="yr"><button class="btn ghost sm icon" data-y="-1">${icon("left")}</button><b>${year}</b><button class="btn ghost sm icon" data-y="1">${icon("right")}</button></div>
      <div class="grid">${MONTHS_SHORT.map((n, i) => {
        const k = `${year}-${String(i + 1).padStart(2, "0")}`;
        const m = S.months[k];
        const cls = [k === S.key && "on", k === TODAY && "now", m && (m.blocks.length || m.incomes.length) && "has"].filter(Boolean).join(" ");
        return `<button class="${cls}" data-k="${k}">${n}</button>`;
      }).join("")}</div>`;
  };
  box.addEventListener("click", e => {
    const y = e.target.closest("[data-y]"), k = e.target.closest("[data-k]");
    if (y) { year += +y.dataset.y; draw(); }
    if (k) { closeModal(); goMonth(k.dataset.k); }
  });
  draw();
}

function toast(msg, type = "", action) {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="btn sm">${esc(action.label)}</button>` : ""}`;
  $("#toasts").appendChild(el);
  const kill = () => { el.classList.add("out"); setTimeout(() => el.remove(), 250); };
  if (action) $(".btn", el).onclick = () => { action.run(); kill(); };
  setTimeout(kill, action ? 6000 : type === "error" ? 6000 : 3000);
}

document.addEventListener("mousemove", e => {
  const card = e.target.closest?.(".block");
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${e.clientX - r.left}px`);
  card.style.setProperty("--my", `${e.clientY - r.top}px`);
});

document.addEventListener("mousedown", e => {
  const g = e.target.closest(".grip");
  if (g) g.closest(".block").draggable = true;
});
document.addEventListener("mouseup", () => $$(".block[draggable=true]").forEach(c => { if (!S.drag) c.draggable = false; }));
document.addEventListener("dragstart", e => {
  const card = e.target.closest?.(".block");
  if (!card) return;
  S.drag = card.dataset.bid;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", S.drag);
  requestAnimationFrame(() => card.classList.add("dragging"));
});
document.addEventListener("dragover", e => {
  if (!S.drag) return;
  const card = e.target.closest(".block");
  $$(".drop-before, .drop-after").forEach(c => c !== card && c.classList.remove("drop-before", "drop-after"));
  if (!card || card.dataset.bid === S.drag) return;
  e.preventDefault();
  const r = card.getBoundingClientRect();
  const after = e.clientX > r.left + r.width / 2;
  card.classList.toggle("drop-after", after);
  card.classList.toggle("drop-before", !after);
});
document.addEventListener("drop", e => {
  if (!S.drag) return;
  e.preventDefault();
  const card = e.target.closest(".block");
  if (card && card.dataset.bid !== S.drag) {
    const after = card.classList.contains("drop-after");
    const list = cur().blocks;
    const from = list.findIndex(b => b.id === S.drag);
    const [moved] = list.splice(from, 1);
    let to = list.findIndex(b => b.id === card.dataset.bid);
    if (after) to++;
    list.splice(to, 0, moved);
    markDirty();
  }
  endDrag(true);
});
document.addEventListener("dragend", () => endDrag(false));
function endDrag(dropped) {
  if (!S.drag) return;
  S.drag = null;
  $$(".block").forEach(c => { c.draggable = false; c.classList.remove("dragging", "drop-before", "drop-after"); });
  if (dropped) renderMain(false);
}

function connectEvents() {
  const es = new EventSource("/api/events?t=" + encodeURIComponent(TOKEN));
  es.onerror = () => { };
}

async function boot() {
  try {
    const st = await api("GET", "/api/state");
    S.months = st.months || {};
    S.dataDir = st.dataDir;
  } catch (e) {
    document.body.innerHTML = `<div class="empty"><h3>Could not connect</h3><p>${esc(e.message)}</p></div>`;
    return;
  }
  renderTop();
  renderMain();
  renderSide();
  connectEvents();
}

boot();

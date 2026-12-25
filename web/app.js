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
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  check: '<path d="m4 12.5 5.5 5.5L20 5"/>',
  dots: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;
const LOGO = '<svg viewBox="0 0 18 18"><g class="coin"><g transform="translate(8.1 9) rotate(-16)"><path d="M0 -6.4 L1.7 -6.4 A3.7 6.4 0 0 1 1.7 6.4 L0 6.4 Z" fill="#8c8c8c"/><path d="M0 -5.77H3.31M0 -3.99H4.59M0 -1.42H5.31M0 1.42H5.31M0 3.99H4.59M0 5.77H3.31" stroke="#000" stroke-opacity=".45" stroke-width=".35"/><ellipse rx="3.7" ry="6.4" fill="#fff"/><ellipse rx="2.96" ry="5.12" fill="none" stroke="#000" stroke-opacity=".3" stroke-width=".5"/></g></g></svg>';

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = MONTHS.map(n => n.slice(0, 3));
const keyOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const splitKey = k => { const [y, m] = k.split("-").map(Number); return { y, m }; };
const shiftKey = (k, n) => { const { y, m } = splitKey(k); return keyOf(new Date(y, m - 1 + n, 1)); };
const monthName = k => MONTHS[splitKey(k).m - 1];
const TODAY = keyOf(new Date());

const NUM = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = c => NUM.format((c || 0) / 100);
const fmtSigned = c => (c < 0 ? "−" : "") + fmt(Math.abs(c));
const fmtShort = c => {
  const v = Math.abs(c) / 100, sign = c < 0 ? "−" : "";
  return sign + (v >= 10000 ? (v / 1000).toFixed(1) + "k" : Math.round(v).toLocaleString("en-US"));
};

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

const S = { months: {}, key: TODAY, dataDir: "", pending: new Set(), saveTimer: 0, shownBalance: null, drag: null, toggled: new Map() };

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

const isOpen = b => S.toggled.get(b.id) ?? b.items.length > 0;

function renderTop() {
  $("#top").innerHTML = `
    <div class="mark">${LOGO}<span>Moneta</span></div>
    <div class="year">
      <button data-act="year" data-n="-1" title="Previous year">${icon("left")}</button>
      <b></b>
      <button data-act="year" data-n="1" title="Next year">${icon("right")}</button>
    </div>
    <nav class="tabs" id="tabs"></nav>
    <div class="top-right">
      <span class="saving" title="Saving"></span>
      <button class="tool" data-act="today" title="Go to the current month">Today</button>
      <button class="tool" data-act="menu" title="More">${icon("dots")}</button>
    </div>`;
  renderTabs();
}

function renderTabs() {
  const { y } = splitKey(S.key);
  $(".year b").textContent = y;
  $("[data-act=today]").classList.toggle("hidden", S.key === TODAY);
  $("#tabs").innerHTML = MONTHS_SHORT.map((n, i) => {
    const k = `${y}-${String(i + 1).padStart(2, "0")}`;
    const m = S.months[k], mm = monthMath(m);
    const used = m && (m.blocks.length || m.incomes.length);
    const cls = ["tab", k === S.key && "on", k === TODAY && "now", !used && "blank", mm.balance < 0 && "short"].filter(Boolean).join(" ");
    const title = used ? `${MONTHS[i]} ${y}\nIn: R$ ${fmt(mm.income)}\nOut: R$ ${fmt(mm.out)}\nLeft: R$ ${fmtSigned(mm.balance)}` : `${MONTHS[i]} ${y}: nothing written`;
    return `<button class="${cls}" data-act="goto" data-key="${k}" title="${title}"><span>${n}</span><small>${used ? fmtShort(mm.balance) : "·"}</small></button>`;
  }).join("");
}

function previousWithData(key) {
  return Object.keys(S.months).filter(k => k < key && S.months[k] && (S.months[k].blocks.length || S.months[k].incomes.length)).sort().pop();
}

function renderSheet() {
  const box = $("#sheet"), m = cur(), top = box.scrollTop;
  if (!m) {
    const prev = previousWithData(S.key);
    box.innerHTML = `<div class="blank-page">
      <h2>${monthName(S.key)} is still blank</h2>
      <p>${prev ? `Carry over the accounts of ${monthName(prev)} ${splitKey(prev).y}, or start with an empty page.` : "Write the first account of this month."}</p>
      <div class="row">
        ${prev ? `<button class="btn primary" data-act="copy-full" data-from="${prev}">Carry over ${monthName(prev)}</button>
        <button class="btn" data-act="copy-names" data-from="${prev}">Names only</button>` : ""}
        <button class="btn ${prev ? "" : "primary"}" data-act="start-empty">Empty page</button>
      </div>
    </div>`;
    return;
  }
  box.innerHTML = `
    <div class="line head"><span></span><span>Paid</span><span>Account</span><span>Note</span><span class="n">Detail</span><span class="n">In</span><span class="n">Out</span><span class="n">Left</span><span></span></div>
    <div id="incomes">${m.incomes.map(incomeHTML).join("")}
      <div class="line add" data-kind="income"><span></span><span class="plus">+</span><input class="cell name" data-add="inc-label" placeholder="Income" spellcheck="false" maxlength="80"><span></span><span></span><input class="cell n" data-add="inc-value" data-money inputmode="decimal" placeholder="0.00"><span></span><span></span><span></span></div>
    </div>
    <div class="fold"></div>
    <div id="blocks">${m.blocks.map(blockHTML).join("")}</div>
    <div class="line add" data-kind="block"><span></span><span class="plus">+</span><input class="cell name" data-add="block" placeholder="New account" spellcheck="false" maxlength="80"><span></span><span></span><span></span><span></span><span></span><span></span></div>
    <div class="rest-of-page"></div>`;
  $$(".block", box).forEach(refreshBlock);
  box.scrollTop = top;
  refreshRunning();
}

function incomeHTML(e) {
  return `<div class="line income" data-inc="${e.id}"><span></span><span></span>
    <input class="cell name" data-f="inc-label" value="${esc(e.label)}" placeholder="no description" spellcheck="false" maxlength="80"><span></span><span></span>
    <input class="cell n" data-f="inc-value" data-money inputmode="decimal" value="${fmt(e.value)}"><span></span><span class="n run"></span>
    <button class="x" data-act="del-inc" title="Remove">${icon("x")}</button></div>`;
}

function blockHTML(b) {
  return `<section class="block${b.paid ? " paid" : ""}${isOpen(b) ? " open" : ""}" data-bid="${b.id}">
    <div class="line account">
      <span class="grip" title="Drag to reorder">${icon("grip")}</span>
      <button class="check" data-act="paid" role="checkbox" aria-checked="${b.paid}" title="Paid">${icon("check")}</button>
      <span class="name-cell"><input class="cell name" data-f="name" value="${esc(b.name)}" placeholder="account" spellcheck="false" maxlength="80"><button class="unfold" data-act="unfold" title="Show or hide the detail">${icon("right")}</button></span>
      <input class="cell note" data-f="note" value="${esc(b.note)}" spellcheck="false" maxlength="400">
      <button class="n detail" data-act="unfold" title="Show or hide the detail"></button><span></span>
      <input class="cell n" data-f="total" data-money inputmode="decimal" value="${b.total ? fmt(b.total) : ""}" placeholder="0.00">
      <span class="n run"></span>
      <button class="x more" data-act="block-menu" title="More">${icon("dots")}</button>
    </div>
    <div class="items">
      ${b.items.map(itemHTML).join("")}
      <div class="line item rest" data-rest></div>
      <div class="line item add" data-kind="item"><span></span><span class="plus">+</span><input class="cell name" data-add="label" placeholder="what it was" spellcheck="false" maxlength="80"><span></span><input class="cell n" data-add="value" data-money inputmode="decimal" placeholder="0.00"><span></span><span></span><span></span><span></span></div>
    </div>
  </section>`;
}

function itemHTML(e) {
  return `<div class="line item" data-iid="${e.id}"><span></span><span></span>
    <input class="cell name" data-f="ilabel" value="${esc(e.label)}" placeholder="no description" spellcheck="false" maxlength="80"><span></span>
    <input class="cell n" data-f="ivalue" data-money inputmode="decimal" value="${fmt(e.value)}"><span></span><span></span><span></span>
    <button class="x" data-act="del-item" title="Remove">${icon("x")}</button></div>`;
}

function refreshBlock(card) {
  const b = findBlock(card.dataset.bid);
  if (!b) return;
  const bm = blockMath(b);
  const rest = $("[data-rest]", card);
  $("[data-f=total]", card).placeholder = bm.auto && bm.itemized ? fmt(bm.itemized) : "0.00";
  $(".detail", card).textContent = b.items.length ? fmt(bm.itemized) : "";
  const over = bm.rest < 0 && !bm.auto;
  const show = b.items.length && (bm.rest > 0 || over);
  rest.className = `line item rest${over ? " over" : ""}${show ? "" : " hidden"}`;
  rest.innerHTML = show ? `<span></span><span></span><span class="name">${over ? "above the amount" : "not detailed"}</span><span></span><span class="n">${over ? "+" : ""}${fmt(Math.abs(bm.rest))}</span><span></span><span></span><span></span><span></span>` : "";
}

function refreshRunning() {
  const m = cur();
  if (!m) return;
  let left = 0;
  for (const e of m.incomes) {
    left += e.value;
    const el = $(`[data-inc="${e.id}"] .run`);
    if (el) el.textContent = fmtSigned(left);
  }
  for (const b of m.blocks) {
    left -= blockMath(b).total;
    const el = $(`.block[data-bid="${b.id}"] .run`);
    if (!el) continue;
    el.innerHTML = `<i>${fmtSigned(left)}</i>`;
    el.classList.toggle("below", left < 0);
  }
}

function renderFoot() {
  const mm = monthMath(cur());
  const foot = $("#foot");
  if (!foot.firstElementChild) {
    foot.innerHTML = `<div class="line total"><span></span><span></span>
      <span class="sums"><span>Paid <b data-k="paid"></b></span><span>Still to pay <b data-k="pending"></b></span><span data-pct></span><span>in R$</span></span>
      <span class="n" data-k="income"></span><span class="n" data-k="out"></span><span class="n left"><span data-bal></span></span><span></span></div>`;
  }
  for (const k of ["income", "out", "paid", "pending"]) $(`[data-k=${k}]`, foot).textContent = fmt(mm[k]);
  $("[data-pct]", foot).innerHTML = mm.income ? `Committed <b>${Math.round((mm.out / mm.income) * 100)}%</b>` : "";
  foot.classList.toggle("below", mm.balance < 0);
  tweenBalance(mm.balance);
}

let tweenRaf = 0;
function tweenBalance(to) {
  const el = $("[data-bal]");
  const from = S.shownBalance ?? to;
  cancelAnimationFrame(tweenRaf);
  if (from === to) { S.shownBalance = to; el.textContent = fmtSigned(to); return; }
  const t0 = performance.now(), dur = 320;
  const step = now => {
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    S.shownBalance = Math.round(from + (to - from) * e);
    el.textContent = fmtSigned(S.shownBalance);
    if (p < 1) tweenRaf = requestAnimationFrame(step);
  };
  tweenRaf = requestAnimationFrame(step);
}

function renderAll() {
  renderTabs();
  renderSheet();
  renderFoot();
}

function refreshTotals() {
  refreshRunning();
  renderFoot();
  renderTabs();
}

function goMonth(key) {
  if (key === S.key) return;
  S.key = key;
  S.shownBalance = null;
  $("#sheet").scrollTop = 0;
  renderAll();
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
  renderAll();
  toast(`${m.blocks.length} accounts carried over from ${monthName(from)}`);
}

function newBlock(name) {
  if (!cur()) { ensureMonth(); renderAll(); }
  if (!name) { const add = $("[data-add=block]"); add.scrollIntoView({ block: "nearest" }); add.focus(); return; }
  const b = { id: uid(), name, note: "", total: 0, paid: false, items: [] };
  cur().blocks.push(b);
  markDirty();
  renderAll();
  const line = $(`.block[data-bid="${b.id}"]`);
  $("[data-add=block]").scrollIntoView({ block: "nearest" });
  $("[data-f=total]", line).focus();
}

function removeBlock(id) {
  const m = cur();
  const idx = m.blocks.findIndex(b => b.id === id);
  if (idx < 0) return;
  const [b] = m.blocks.splice(idx, 1);
  const key = S.key;
  markDirty();
  renderAll();
  toast(`"${b.name || "Unnamed account"}" removed`, "", {
    label: "Undo", run: () => {
      if (!S.months[key]) S.months[key] = { incomes: [], blocks: [] };
      S.months[key].blocks.splice(Math.min(idx, S.months[key].blocks.length), 0, b);
      markDirty(); S.pending.add(key);
      if (S.key === key) renderAll(); else renderTabs();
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
  renderAll();
}

function addEntry(row) {
  const isIncome = row.dataset.kind === "income";
  const vIn = $(isIncome ? "[data-add=inc-value]" : "[data-add=value]", row);
  const lIn = $(isIncome ? "[data-add=inc-label]" : "[data-add=label]", row);
  const value = parseMoney(vIn.value);
  if (value === null || value === 0) { vIn.focus(); shake(vIn); return; }
  const entry = { id: uid(), label: lIn.value.trim(), value };
  if (isIncome) {
    cur().incomes.push(entry);
    row.insertAdjacentHTML("beforebegin", incomeHTML(entry));
  } else {
    const card = row.closest(".block"), b = findBlock(card.dataset.bid);
    b.items.push(entry);
    S.toggled.set(b.id, true);
    $("[data-rest]", card).insertAdjacentHTML("beforebegin", itemHTML(entry));
    refreshBlock(card);
  }
  markDirty();
  vIn.value = ""; lIn.value = "";
  refreshTotals();
  lIn.focus();
}

function toggleBlock(card, on) {
  const b = findBlock(card.dataset.bid);
  const open = on ?? !card.classList.contains("open");
  S.toggled.set(b.id, open);
  card.classList.toggle("open", open);
  if (open && !b.items.length) $("[data-add=label]", card).focus();
}

function moveDown(input) {
  const same = $$(`#sheet [data-f="${input.dataset.f}"]`);
  const next = same[same.indexOf(input) + 1];
  if (next) { next.focus(); next.select(); } else input.blur();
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
  if (t.dataset.f === "total") { const v = parseMoney(t.value); t.value = v ? fmt(v) : ""; return; }
  const row = t.closest(".line");
  if (!row) return;
  const card = t.closest(".block");
  const list = card ? findBlock(card.dataset.bid)?.items : cur()?.incomes;
  const entry = list?.find(x => x.id === (row.dataset.iid || row.dataset.inc));
  if (entry) t.value = fmt(entry.value);
});

document.addEventListener("keydown", e => {
  const t = e.target, mod = e.ctrlKey || e.metaKey;
  if (e.key === "Escape") {
    if (openMenuEl) { closeMenu(); return; }
    if ($(".overlay")) { closeModal(); return; }
    if (t.matches("input")) t.blur();
    return;
  }
  if (e.key === "F5" || (mod && e.key.toLowerCase() === "r")) { e.preventDefault(); return; }
  if (mod && e.key.toLowerCase() === "n") { e.preventDefault(); newBlock(); return; }
  if (t.matches("input")) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const add = t.dataset.add;
    if (!add) { moveDown(t); return; }
    if (add === "block") { const name = t.value.trim(); if (name) newBlock(name); return; }
    const row = t.closest(".line.add");
    const value = $("[data-add$=value]", row);
    if (add.endsWith("label") && !parseMoney(value.value)) { value.focus(); return; }
    addEntry(row);
    return;
  }
  if (mod && e.key === "ArrowLeft") { e.preventDefault(); goMonth(shiftKey(S.key, -1)); }
  if (mod && e.key === "ArrowRight") { e.preventDefault(); goMonth(shiftKey(S.key, 1)); }
});

document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]");
  if (!a) return;
  const act = a.dataset.act;
  const card = a.closest(".block");
  switch (act) {
    case "today": goMonth(TODAY); break;
    case "goto": goMonth(a.dataset.key); break;
    case "year": goMonth(shiftKey(S.key, 12 * a.dataset.n)); break;
    case "menu": openMenu(a, topMenuItems()); break;
    case "start-empty": newBlock(); break;
    case "copy-full": copyMonth(a.dataset.from, true); break;
    case "copy-names": copyMonth(a.dataset.from, false); break;
    case "unfold": toggleBlock(card); break;
    case "paid": {
      const b = findBlock(card.dataset.bid);
      b.paid = !b.paid;
      a.setAttribute("aria-checked", b.paid);
      card.classList.toggle("paid", b.paid);
      markDirty(); renderFoot();
      break;
    }
    case "block-menu": {
      const id = card.dataset.bid;
      openMenu(a, [
        { label: "Add detail", run: () => { toggleBlock(card, true); $("[data-add=label]", card).focus(); } },
        { label: "Duplicate", run: () => duplicateBlock(id) },
        { label: "Clear detail", run: () => { findBlock(id).items = []; markDirty(); renderAll(); } },
        "-",
        { label: "Remove account", danger: true, run: () => removeBlock(id) },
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
      const row = a.closest(".income");
      cur().incomes = cur().incomes.filter(x => x.id !== row.dataset.inc);
      row.remove();
      markDirty(); refreshTotals();
      break;
    }
  }
});

function topMenuItems() {
  const items = [{ label: "New account", kbd: "Ctrl+N", run: () => newBlock() }];
  const prev = previousWithData(S.key);
  if (cur() && prev) items.push({ label: `Carry over ${monthName(prev)} again`, run: () => confirmModal("Replace this month?", `The accounts and income of ${monthName(S.key)} will be replaced with those of ${monthName(prev)}.`, "Replace", () => copyMonth(prev, true)) });
  items.push({ label: "Open data folder", run: () => api("POST", "/api/open-data").catch(e => toast(e.message, "error")) });
  if (cur()) items.push("-", { label: `Erase ${monthName(S.key)}`, danger: true, run: () => confirmModal(`Erase ${monthName(S.key)}?`, "Every account and income of this month will be removed.", "Erase", () => { delete S.months[S.key]; markDirty(); S.shownBalance = null; renderAll(); }) });
  return items;
}

let openMenuEl = null;
function openMenu(anchor, items) {
  closeMenu();
  const el = document.createElement("div");
  el.className = "menu";
  el.innerHTML = items.map((it, i) => it === "-" ? "<hr>" : `<button data-i="${i}" class="${it.danger ? "danger" : ""}">${esc(it.label)}${it.kbd ? `<kbd>${it.kbd}</kbd>` : ""}</button>`).join("");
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

function toast(msg, type = "", action) {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="btn sm">${esc(action.label)}</button>` : ""}`;
  $("#toasts").appendChild(el);
  const kill = () => { el.classList.add("out"); setTimeout(() => el.remove(), 250); };
  if (action) $(".btn", el).onclick = () => { action.run(); kill(); };
  setTimeout(kill, action ? 6000 : type === "error" ? 6000 : 3000);
}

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
  const after = e.clientY > r.top + r.height / 2;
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
  if (dropped) renderAll();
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
    document.body.innerHTML = `<div class="blank-page"><h2>Could not connect</h2><p>${esc(e.message)}</p></div>`;
    return;
  }
  renderTop();
  renderAll();
  connectEvents();
}

boot();

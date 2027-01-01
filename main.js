"use strict";
/* জালালাবাদ ইউনিয়ন তালিকা
   ডেটা ওয়ার্ড অনুযায়ী আলাদা JSON ফাইলে থাকে (data/ward-1.json … ward-9.json)।
   যে ওয়ার্ড সিলেক্ট করা হয়, শুধু সেই ফাইলটাই লোড হয় — তাই পুরো ইউনিয়নের
   ডেটা হলেও পেজ দ্রুত খোলে। একবার লোড হলে ক্যাশে থাকে। */

const bn = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
const norm = s => String(s || "")
  .replace(/[০-৯]/g, d => "0123456789"["০১২৩৪৫৬৭৮৯".indexOf(d)])
  .replace(/[ঃ:।,.\-•]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
const esc = s => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const clean = s => esc(String(s || "").replace(/\?$/, ""));

const q = document.getElementById("q");
const x = document.getElementById("x");
const nav = document.getElementById("nav");
const mchips = document.getElementById("mchips");

let manifest = null;          // data/index.json
let ward = 0;                 // 0 = সব ওয়ার্ড
const cache = new Map();      // ward -> rows[]
let currentRows = [];
let appliedQuery = "";   // বাটনে চাপ দিলেই সার্চ কার্যকর হয়

async function loadWard(w) {
  if (cache.has(w)) return cache.get(w);
  const res = await fetch(`data/ward-${w}.json`);
  if (!res.ok) throw new Error("ward-" + w);
  const rows = await res.json();
  cache.set(w, rows);
  return rows;
}

async function loadCurrent() {
  const list = document.getElementById("cards");
  const tbody = document.getElementById("tbody");
  document.getElementById("count").textContent = "লোড হচ্ছে…";
  try {
    if (ward === 0) {
      const parts = await Promise.all(
        manifest.wards.filter(w => w.count > 0).map(w => loadWard(w.ward))
      );
      currentRows = parts.flat();
    } else {
      currentRows = await loadWard(ward);
    }
  } catch (e) {
    currentRows = [];
    document.getElementById("count").textContent =
      "ডেটা লোড হয়নি। ফাইল সরাসরি খুললে JSON লোড হয় না — সার্ভার/GitHub Pages থেকে খুলুন।";
    tbody.innerHTML = ""; list.innerHTML = "";
    return;
  }
  render();
}

function buildNav() {
  const total = manifest.wards.reduce((a, w) => a + w.count, 0);
  const items = [{ ward: 0, count: total }, ...manifest.wards];
  nav.innerHTML = ""; mchips.innerHTML = "";
  items.forEach(it => {
    const label = it.ward === 0 ? "সব ওয়ার্ড" : "ওয়ার্ড " + bn(it.ward);
    const b = document.createElement("button");
    b.innerHTML = `<span>${label}</span><span class="n">${bn(it.count)}</span>`;
    if (it.ward === ward) b.classList.add("on");
    b.onclick = () => setWard(it.ward);
    nav.appendChild(b);
    const c = document.createElement("button");
    c.textContent = label + " (" + bn(it.count) + ")";
    if (it.ward === ward) c.classList.add("on");
    c.onclick = () => setWard(it.ward);
    mchips.appendChild(c);
  });
  const withData = manifest.wards.filter(w => w.count > 0);
  const stats = [[total, "মোট তথ্য"],
    ...withData.slice(0, 3).map(w => [w.count, "ওয়ার্ড " + bn(w.ward)])];
  document.getElementById("stats").innerHTML = stats.map(([v, l]) =>
    `<div class="stat"><div class="v">${bn(v)}</div><div class="l"><span class="dot"></span>${l}</div></div>`
  ).join("");
}

function setWard(w) {
  ward = w;
  buildNav();
  loadCurrent();
}

function actions(r) {
  return `<a class="call" href="tel:${esc(r.mobile)}">কল</a>` +
    `<button onclick="copyText('${esc(r.mobile)}')">মোবাইল কপি</button>` +
    `<button onclick="copyText('${clean(r.nid)}')">NID কপি</button>`;
}

function render() {
  x.style.display = q.value ? "block" : "none";
  const terms = norm(appliedQuery).split(" ").filter(Boolean);
  let rows = currentRows.filter(r => {
    if (!terms.length) return true;
    const hay = norm([r.serial, r.nid, r.name, r.father, r.spouse, r.mobile,
      "ওয়ার্ড " + r.ward].join(" "));
    return terms.every(t => hay.includes(t));
  });
  const s = document.getElementById("sort").value;
  rows = [...rows].sort((a, b) =>
    s === "name" ? a.name.localeCompare(b.name, "bn")
    : s === "ward" ? (a.ward - b.ward || a.serial - b.serial)
    : a.serial - b.serial);

  document.getElementById("count").textContent =
    bn(rows.length) + " জনের তথ্য দেখাচ্ছে" +
    (terms.length ? " — সার্চ: " + appliedQuery : "") +
    (ward ? " — ওয়ার্ড " + bn(ward) : " — সব ওয়ার্ড");
  document.getElementById("empty").hidden = rows.length > 0;

  const warn = r => (r.remarks || "").includes("যাচাই");
  document.getElementById("tbody").innerHTML = rows.map(r => `<tr>
    <td class="num">${bn(r.serial)}</td>
    <td class="name">${clean(r.name)}${warn(r) ? ' <span class="pill warn">যাচাই দরকার</span>' : ""}</td>
    <td>${clean(r.father) || "—"}</td><td>${clean(r.spouse) || "—"}</td>
    <td><span class="pill">${bn(r.ward)}</span></td>
    <td class="num">${clean(r.nid)}</td><td class="num">${esc(r.mobile)}</td><td>${esc(r.remarks)||"—"}</td>
    <td><div class="act">${actions(r)}</div></td></tr>`).join("");

  document.getElementById("cards").innerHTML = rows.map(r => `<article class="card">
    <div class="nm"><span>${clean(r.name)}</span><span class="pill${warn(r) ? " warn" : ""}">${warn(r) ? "যাচাই দরকার" : "ক্রমিক " + bn(r.serial)}</span></div>
    <div class="meta"><div><b>পিতার নাম:</b> ${clean(r.father) || "—"}</div>
    ${r.spouse ? `<div><b>স্বামী/স্ত্রীর নাম:</b> ${clean(r.spouse)}</div>` : ""}
    <div><b>ওয়ার্ড:</b> ${bn(r.ward)} · <b>NID:</b> <span class="num">${clean(r.nid)}</span></div>
    <div><b>মোবাইল:</b> <span class="num">${esc(r.mobile)}</span></div>
    ${r.remarks ? `<div><b>মন্তব্য:</b> ${esc(r.remarks)}</div>` : ""}</div>
    <div class="act">${actions(r)}</div></article>`).join("");
}

function copyText(t) {
  if (navigator.clipboard) navigator.clipboard.writeText(t);
  const el = document.getElementById("toast");
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 1400);
}
window.copyText = copyText;

q.addEventListener("input", () => { x.style.display = q.value ? "block" : "none"; });
function doSearch() { appliedQuery = q.value; q.blur(); render(); }
document.getElementById("searchBtn").onclick = doSearch;
q.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); doSearch(); } });
x.onclick = () => { q.value = ""; appliedQuery = ""; x.style.display = "none"; render(); };
document.getElementById("sort").onchange = render;
document.getElementById("foot").innerHTML =
  "তথ্য ছবি থেকে তোলা হয়েছে। “যাচাই দরকার” চিহ্ন থাকলে মূল তালিকার সঙ্গে মিলিয়ে নিন।<br>Syntax Studio BD";

(async function init() {
  try {
    const res = await fetch("data/index.json");
    manifest = await res.json();
  } catch (e) {
    document.getElementById("count").textContent =
      "ডেটা লোড হয়নি। ফাইল সরাসরি খুললে JSON লোড হয় না — সার্ভার/GitHub Pages থেকে খুলুন।";
    return;
  }
  buildNav();
  loadCurrent();
})();

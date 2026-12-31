const VIP_EMAILS = new Set(["oop280712@gmail.com", "sawat2823@gmail.com"]);
const PLANS = [
  { id: "starter", name: "Starter", screens: 2, price: 199 },
  { id: "pro", name: "Pro Multi", screens: 4, price: 499 },
  { id: "ultra", name: "Ultra Cluster", screens: 8, price: 999 },
  { id: "vip", name: "VIP Unlimited Pass", screens: 99, price: 0, vipOnly: true }
];

const STORAGE_KEY = "cloud_phone_studio_state_v1";
let pendingTopup = 100;
let singleView = false;

const defaultState = () => ({
  email: "",
  isVip: false,
  balance: 0,
  planId: "starter",
  history: [],
  apiUrl: "",
  instances: [
    { id: "slot-1", name: "บัญชีที่ 1", status: "stopped", streamUrl: "" },
    { id: "slot-2", name: "บัญชีที่ 2", status: "stopped", streamUrl: "" }
  ]
});

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultState(), ...JSON.parse(raw) } : defaultState();
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function currentPlan() {
  return PLANS.find((p) => p.id === state.planId) || PLANS[0];
}

function login(email) {
  const clean = email.trim().toLowerCase();
  if (!clean) return;
  const isVip = VIP_EMAILS.has(clean);
  state.email = clean;
  state.isVip = isVip;
  if (isVip) state.planId = "vip";
  saveState();
  render();
}

function render() {
  const loggedIn = Boolean(state.email);
  document.getElementById("login-view").classList.toggle("hidden", loggedIn);
  document.getElementById("app-view").classList.toggle("hidden", !loggedIn);
  if (!loggedIn) return;

  const plan = currentPlan();
  document.getElementById("user-email").textContent = state.email;
  document.getElementById("vip-badge").classList.toggle("hidden", !state.isVip);
  document.getElementById("balance-text").textContent = state.isVip ? "UNLIMITED" : state.balance.toLocaleString();
  document.getElementById("plan-text").textContent = plan.name;
  document.getElementById("quota-text").textContent = `(${state.instances.length}/${state.isVip ? "∞" : plan.screens} จอ)`;
  document.getElementById("wallet-vip-note").classList.toggle("hidden", !state.isVip);
  document.getElementById("apk-api-url").value = state.apiUrl || "";

  const histEl = document.getElementById("topup-history");
  histEl.innerHTML = state.history.map((h) => `<li>${h.time} — +${h.amount}</li>`).join("");

  const plansEl = document.getElementById("plans-list");
  plansEl.innerHTML = PLANS.map((p) => {
    const locked = p.vipOnly && !state.isVip;
    return `<button class="plan-item" data-plan="${p.id}" ${locked ? "disabled" : ""}>
      <strong>${p.name}</strong><br/>
      <small>${p.screens === 99 ? "ไม่จำกัดจอ" : `${p.screens} จอ`} • ${p.price === 0 ? "VIP" : `${p.price} เครดิต`}</small>
    </button>`;
  }).join("");

  const grid = document.getElementById("screens-grid");
  grid.classList.toggle("single", singleView);
  grid.innerHTML = state.instances.map((inst, idx) => `
    <article class="phone-card" data-id="${inst.id}">
      <div class="phone-head">
        <input class="slot-name" value="${inst.name}" />
        <span class="muted">${inst.status}</span>
      </div>
      <input class="stream-input" type="url" placeholder="วางลิงก์สตรีม (WebRTC/noVNC)" value="${inst.streamUrl}" />
      <div class="phone-screen">
        ${inst.status === "running" && inst.streamUrl
          ? `<iframe src="${inst.streamUrl}" sandbox="allow-scripts allow-same-origin allow-forms"></iframe>`
          : `<span class="muted">${inst.status === "running" ? "กำลังรัน (ยังไม่มีลิงก์สตรีม)" : "เครื่องปิดอยู่"}</span>`}
      </div>
      <div class="phone-actions">
        <button class="btn primary act-start">Start</button>
        <button class="btn act-stop">Stop</button>
        <button class="btn act-restart">Restart</button>
        <button class="btn act-clone">Clone</button>
        ${idx > 0 ? `<button class="btn danger act-remove">ลบ</button>` : ""}
      </div>
    </article>
  `).join("");

  const targetSel = document.getElementById("apk-target");
  targetSel.innerHTML = state.instances.map((i) => `<option value="${i.id}">${i.name}</option>`).join("");
}

document.getElementById("login-btn").addEventListener("click", () => login(document.getElementById("email-input").value));
document.getElementById("email-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") login(e.target.value);
});

document.getElementById("menu-btn").addEventListener("click", () => {
  document.getElementById("drawer").classList.toggle("hidden");
});

document.querySelectorAll(".drawer button[data-modal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.getElementById("drawer").classList.add("hidden");
    document.getElementById(btn.dataset.modal).classList.remove("hidden");
  });
});

document.querySelectorAll(".close-modal").forEach((btn) => {
  btn.addEventListener("click", () => btn.closest(".modal").classList.add("hidden"));
});

document.querySelectorAll(".amt-btn").forEach((btn) => {
  btn.addEventListener("click", () => { pendingTopup = Number(btn.dataset.amt); });
});

document.getElementById("confirm-topup-btn").addEventListener("click", () => {
  if (!state.isVip) state.balance += pendingTopup;
  state.history.unshift({ amount: state.isVip ? 0 : pendingTopup, time: new Date().toLocaleString("th-TH") });
  saveState();
  render();
});

document.getElementById("plans-list").addEventListener("click", (e) => {
  const btn = e.target.closest(".plan-item");
  if (!btn || btn.disabled) return;
  const plan = PLANS.find((p) => p.id === btn.dataset.plan);
  if (!plan) return;
  if (!state.isVip && state.balance < plan.price) {
    alert("ยอดเงินไม่พอ กรุณาเติมเงินก่อน");
    return;
  }
  if (!state.isVip) state.balance -= plan.price;
  state.planId = plan.id;
  saveState();
  render();
  document.getElementById("plans-modal").classList.add("hidden");
});

document.getElementById("add-screen-btn").addEventListener("click", () => {
  const plan = currentPlan();
  if (!state.isVip && state.instances.length >= plan.screens) {
    alert("ถึงโควตาจอของแพ็กเกจแล้ว");
    return;
  }
  const n = state.instances.length + 1;
  state.instances.push({ id: `slot-${Date.now()}`, name: `บัญชีที่ ${n}`, status: "stopped", streamUrl: "" });
  saveState();
  render();
});

document.getElementById("view-toggle-btn").addEventListener("click", (e) => {
  singleView = !singleView;
  e.target.textContent = singleView ? "โหมด: จอเดียว" : "โหมด: กริด";
  render();
});

document.getElementById("screens-grid").addEventListener("change", (e) => {
  const card = e.target.closest(".phone-card");
  if (!card) return;
  const inst = state.instances.find((x) => x.id === card.dataset.id);
  if (!inst) return;
  if (e.target.classList.contains("slot-name")) inst.name = e.target.value;
  if (e.target.classList.contains("stream-input")) inst.streamUrl = e.target.value.trim();
  saveState();
});

document.getElementById("screens-grid").addEventListener("click", (e) => {
  const card = e.target.closest(".phone-card");
  if (!card) return;
  const idx = state.instances.findIndex((x) => x.id === card.dataset.id);
  const inst = state.instances[idx];
  if (!inst) return;

  if (e.target.classList.contains("act-start")) inst.status = "running";
  if (e.target.classList.contains("act-stop")) inst.status = "stopped";
  if (e.target.classList.contains("act-restart")) {
    inst.status = "restarting";
    saveState();
    render();
    setTimeout(() => { inst.status = "running"; saveState(); render(); }, 600);
    return;
  }
  if (e.target.classList.contains("act-clone")) {
    const plan = currentPlan();
    if (!state.isVip && state.instances.length >= plan.screens) return alert("ถึงโควตาจอแล้ว");
    state.instances.push({ ...inst, id: `slot-${Date.now()}`, name: `${inst.name} (Copy)` });
  }
  if (e.target.classList.contains("act-remove")) state.instances.splice(idx, 1);
  saveState();
  render();
});

document.getElementById("upload-apk-btn").addEventListener("click", async () => {
  const apiUrl = document.getElementById("apk-api-url").value.trim();
  const file = document.getElementById("apk-file").files[0];
  const target = document.getElementById("apk-target").value;
  const log = document.getElementById("apk-log");
  state.apiUrl = apiUrl;
  saveState();

  if (!apiUrl || !file) {
    log.textContent = "กรุณาระบุ Backend Upload URL และเลือกไฟล์ .apk";
    return;
  }
  const fd = new FormData();
  fd.append("slotId", target);
  fd.append("apk", file);
  log.textContent = `กำลังส่ง ${file.name} ไปที่ ${apiUrl}...`;
  try {
    const res = await fetch(apiUrl, { method: "POST", body: fd });
    log.textContent = await res.text();
  } catch (err) {
    log.textContent = `ส่งไม่สำเร็จ: ${err.message}`;
  }
});

document.getElementById("logout-btn").addEventListener("click", () => {
  state.email = "";
  state.isVip = false;
  saveState();
  render();
});

render();

/* Mortgage Suite — vanilla JS, no build step */

const CHART = {
  income: "#2dd4bf",
  debts: "#a78bfa",
  housing: "#38bdf8",
  pi: "#14b8a6",
  ti: "#818cf8",
  hoa: "#fbbf24",
  donutHole: "#121820",
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const money = (n) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
    Number.isFinite(n) ? n : 0
  );

const pct = (n, d = 1) => `${(Number.isFinite(n) ? n : 0).toFixed(d)}%`;

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

/* ----- Tabs ----- */
const tabs = $$('[role="tab"]');
const panels = $$('[role="tabpanel"]');

function activateTab(tab) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", on ? "true" : "false");
    t.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(t.getAttribute("aria-controls"));
    if (panel) {
      panel.hidden = !on;
      panel.classList.toggle("active", on);
    }
  });
  tab.focus();
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", (e) => {
    const i = tabs.indexOf(tab);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      activateTab(tabs[(i + 1) % tabs.length]);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      activateTab(tabs[(i - 1 + tabs.length) % tabs.length]);
    } else if (e.key === "Home") {
      e.preventDefault();
      activateTab(tabs[0]);
    } else if (e.key === "End") {
      e.preventDefault();
      activateTab(tabs[tabs.length - 1]);
    }
  });
});

/* ----- DTI ----- */
const debtTypes = [
  { value: "car_payment", label: "Auto loan payment" },
  { value: "car_lease", label: "Auto lease" },
  { value: "card", label: "Credit card (min)" },
  { value: "student", label: "Student loan" },
  { value: "installment", label: "Other installment" },
  { value: "child", label: "Child support / alimony" },
  { value: "other", label: "Other monthly debt" },
];

const defaultDebts = [
  { type: "car_payment", label: "Auto loan payment", amount: 425 },
  { type: "card", label: "Credit card (min)", amount: 85 },
  { type: "student", label: "Student loan", amount: 210 },
];

const debtRowsEl = $("#debt-rows");
const incomePeriodEls = $$('input[name="income-period"]');
const incomePeriodLabel = $("#income-period-label");
const grossIncomeEl = $("#gross-income");
const incomeTypeEl = $("#income-type");
const proposedPitiEl = $("#proposed-piti");
const dtiMaxEl = $("#dti-max");
const dtiMaxLabel = $("#dti-max-label");
const dtiBackEl = $("#dti-back");
const dtiFrontEl = $("#dti-front");
const dtiVerdictEl = $("#dti-verdict");
const dtiGaugeFill = $("#dti-gauge-fill");
const debtBarsEl = $("#debt-bars");

function renderDebtRow(row, index) {
  const wrap = document.createElement("div");
  wrap.className = "debt-line";
  wrap.dataset.index = String(index);

  const colType = document.createElement("div");
  colType.className = "debt-field";
  const typeLab = document.createElement("label");
  typeLab.htmlFor = `debt-type-${index}`;
  typeLab.textContent = "Debt type";
  const typeSel = document.createElement("select");
  typeSel.id = `debt-type-${index}`;
  typeSel.className = "debt-type";
  debtTypes.forEach((d) => {
    const o = document.createElement("option");
    o.value = d.value;
    o.textContent = d.label;
    typeSel.appendChild(o);
  });
  typeSel.value = row.type;
  colType.appendChild(typeLab);
  colType.appendChild(typeSel);

  const colAmt = document.createElement("div");
  colAmt.className = "debt-field";
  const amtLab = document.createElement("label");
  amtLab.htmlFor = `debt-amt-${index}`;
  amtLab.textContent = "Monthly payment";
  const amt = document.createElement("input");
  amt.type = "number";
  amt.min = "0";
  amt.step = "5";
  amt.id = `debt-amt-${index}`;
  amt.className = "debt-amt";
  amt.value = row.amount;
  colAmt.appendChild(amtLab);
  colAmt.appendChild(amt);

  const rm = document.createElement("button");
  rm.type = "button";
  rm.className = "btn danger remove";
  rm.textContent = "Remove";
  rm.setAttribute("aria-label", "Remove this debt line");

  wrap.appendChild(colType);
  wrap.appendChild(colAmt);
  wrap.appendChild(rm);

  return wrap;
}

let debts = defaultDebts.map((d) => ({ ...d }));

function syncDebtRows() {
  debtRowsEl.innerHTML = "";
  debts.forEach((row, i) => {
    const el = renderDebtRow(row, i);
    debtRowsEl.appendChild(el);
  });
}

debtRowsEl.addEventListener("change", (e) => {
  const line = e.target.closest(".debt-line");
  if (!line) return;
  const idx = Number(line.dataset.index);
  if (e.target.classList.contains("debt-type")) {
    debts[idx].type = e.target.value;
    const meta = debtTypes.find((d) => d.value === e.target.value);
    if (meta) debts[idx].label = meta.label;
  }
  if (e.target.classList.contains("debt-amt")) {
    debts[idx].amount = Math.max(0, Number(e.target.value) || 0);
  }
  recalcDti();
});

debtRowsEl.addEventListener("click", (e) => {
  if (!e.target.classList.contains("remove")) return;
  const line = e.target.closest(".debt-line");
  const idx = Number(line.dataset.index);
  debts.splice(idx, 1);
  if (!debts.length) debts.push({ type: "other", label: "Other monthly debt", amount: 0 });
  syncDebtRows();
  recalcDti();
});

$("#add-debt").addEventListener("click", () => {
  debts.push({ type: "other", label: "Other monthly debt", amount: 0 });
  syncDebtRows();
  recalcDti();
});

incomePeriodEls.forEach((r) =>
  r.addEventListener("change", () => {
    incomePeriodLabel.textContent = r.value === "annual" ? "per year" : "per month";
    recalcDti();
  })
);

[grossIncomeEl, incomeTypeEl, proposedPitiEl, dtiMaxEl].forEach((el) =>
  el.addEventListener("input", recalcDti)
);

dtiMaxEl.addEventListener("input", () => {
  dtiMaxLabel.textContent = `${dtiMaxEl.value}%`;
});

function monthlyIncome() {
  const raw = Math.max(0, Number(grossIncomeEl.value) || 0);
  const period = [...incomePeriodEls].find((r) => r.checked)?.value || "monthly";
  return period === "annual" ? raw / 12 : raw;
}

/** Rough stability factor for non-W2 — planning model */
function incomeFactor() {
  const t = incomeTypeEl.value;
  if (t === "1099") return 0.85;
  if (t === "rsu") return 0.9;
  if (t === "self") return 0.8;
  if (t === "other") return 0.9;
  return 1;
}

function recalcDti() {
  const mi = monthlyIncome() * incomeFactor();
  const housing = Math.max(0, Number(proposedPitiEl.value) || 0);
  const otherDebts = debts.reduce((s, d) => s + Math.max(0, Number(d.amount) || 0), 0);
  const back = mi > 0 ? ((otherDebts + housing) / mi) * 100 : 0;
  const front = mi > 0 ? (housing / mi) * 100 : 0;
  const cap = Number(dtiMaxEl.value) || 43;

  dtiBackEl.textContent = pct(back);
  dtiFrontEl.textContent = pct(front);

  const ok = back <= cap;
  dtiVerdictEl.textContent = ok
    ? `Within your ${cap}% back-end target for this model. Actual qualification depends on the full file and investor overlays.`
    : `Above the ${cap}% back-end target in this model. Consider a lower housing payment, higher qualifying income, or paying down recurring debts.`;
  dtiVerdictEl.style.color = ok ? "var(--ok)" : "var(--bad)";

  const fillPct = clamp((back / Math.max(cap, 1)) * 100, 0, 100);
  dtiGaugeFill.style.width = `${fillPct}%`;
  dtiGaugeFill.classList.toggle("warn", back > cap);

  const maxBar = Math.max(mi, otherDebts + housing, 1);
  const segments = [
    { key: "income", label: "Qualifying income", amount: mi, color: CHART.income },
    { key: "debts", label: "Non-housing debts", amount: otherDebts, color: CHART.debts },
    { key: "house", label: "Housing payment", amount: housing, color: CHART.housing },
  ];
  debtBarsEl.innerHTML = "";
  segments.forEach((s) => {
    const row = document.createElement("div");
    row.className = "bar-row";
    const lab = document.createElement("span");
    lab.textContent = s.label;
    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${clamp((s.amount / maxBar) * 100, 0, 100)}%`;
    fill.style.background = s.color;
    track.appendChild(fill);
    const amt = document.createElement("span");
    amt.className = "mono";
    amt.textContent = money(s.amount);
    row.appendChild(lab);
    row.appendChild(track);
    row.appendChild(amt);
    debtBarsEl.appendChild(row);
  });
}

/* ----- Compare ----- */
const compareInputs = [
  ["a-amount", "a-rate", "a-term", "a-points", "a-fees"],
  ["b-amount", "b-rate", "b-term", "b-points", "b-fees"],
];

compareInputs.flat().forEach((id) => $(`#${id}`).addEventListener("input", recalcCompare));

function monthlyPI(principal, annualRate, years) {
  const n = Math.round(years * 12);
  const r = annualRate / 100 / 12;
  if (n <= 0 || principal <= 0) return 0;
  if (r === 0) return principal / n;
  const factor = (1 + r) ** n;
  return (principal * r * factor) / (factor - 1);
}

function amortSchedule(principal, annualRate, years) {
  const n = Math.round(years * 12);
  const r = annualRate / 100 / 12;
  let bal = principal;
  const rows = [];
  let totalInt = 0;
  if (n <= 0 || principal <= 0) return { rows, totalInt: 0, piTotal: 0 };

  const pay =
    r === 0
      ? principal / n
      : (principal * r * (1 + r) ** n) / ((1 + r) ** n - 1);

  for (let i = 1; i <= n; i++) {
    const interest = r === 0 ? 0 : bal * r;
    const principalPmt = pay - interest;
    bal = Math.max(0, bal - principalPmt);
    totalInt += interest;
    rows.push({ i, pay, principalPmt, interest, balance: bal });
  }
  return { rows, totalInt, piTotal: pay * n };
}

function approxApr(ratePct, principal, pointsPct, fees, years) {
  const ptsCost = principal * (pointsPct / 100);
  const financeCharge = amortSchedule(principal, ratePct, years).totalInt + ptsCost + fees;
  const amountFinanced = principal - ptsCost;
  if (amountFinanced <= 0) return ratePct;
  /** Simplified actuarial APR-ish: not regulatory LE APR */
  const total = amountFinanced + financeCharge;
  const n = years * 12;
  let lo = 0;
  let hi = 30;
  let mid = ratePct / 100;
  for (let k = 0; k < 40; k++) {
    mid = (lo + hi) / 2;
    const r = mid / 12;
    if (r === 0) break;
    const factor = (1 + r) ** n;
    const pmt = (amountFinanced * r * factor) / (factor - 1);
    const implied = pmt * n;
    if (implied > total) hi = mid;
    else lo = mid;
  }
  return mid * 100;
}

function recalcCompare() {
  const read = (prefix) => ({
    amount: Math.max(0, Number($(`#${prefix}-amount`).value) || 0),
    rate: Math.max(0, Number($(`#${prefix}-rate`).value) || 0),
    term: Math.max(1, Number($(`#${prefix}-term`).value) || 30),
    points: Math.max(0, Number($(`#${prefix}-points`).value) || 0),
    fees: Math.max(0, Number($(`#${prefix}-fees`).value) || 0),
  });

  const A = read("a");
  const B = read("b");
  const piA = monthlyPI(A.amount, A.rate, A.term);
  const piB = monthlyPI(B.amount, B.rate, B.term);
  const schA = amortSchedule(A.amount, A.rate, A.term);
  const schB = amortSchedule(B.amount, B.rate, B.term);
  const upfrontA = A.amount * (A.points / 100) + A.fees;
  const upfrontB = B.amount * (B.points / 100) + B.fees;
  const lifeA = schA.piTotal + upfrontA;
  const lifeB = schB.piTotal + upfrontB;
  const aprA = approxApr(A.rate, A.amount, A.points, A.fees, A.term);
  const aprB = approxApr(B.rate, B.amount, B.points, B.fees, B.term);

  const rows = [
    ["Monthly P&amp;I", money(piA), money(piB), money(piB - piA)],
    ["Upfront costs (pts + fees)", money(upfrontA), money(upfrontB), money(upfrontB - upfrontA)],
    ["Total P&amp;I over term", money(schA.piTotal), money(schB.piTotal), money(schB.piTotal - schA.piTotal)],
    ["Total cost (P&amp;I + upfront)", money(lifeA), money(lifeB), money(lifeB - lifeA)],
    ["Total interest", money(schA.totalInt), money(schB.totalInt), money(schB.totalInt - schA.totalInt)],
    ["APR (approx.)", pct(aprA, 3), pct(aprB, 3), pct(aprB - aprA, 3)],
  ];

  const tbody = $("#compare-tbody");
  tbody.innerHTML = rows
    .map(
      ([label, a, b, d]) =>
        `<tr><th scope="row">${label}</th><td class="mono">${a}</td><td class="mono">${b}</td><td class="mono">${d}</td></tr>`
    )
    .join("");
}

/* ----- Payment + schedule ----- */
const payIds = ["p-amount", "p-rate", "p-term", "p-tax", "p-ins", "p-hoa", "sched-months"];
payIds.forEach((id) => $(`#${id}`).addEventListener("input", recalcPayment));
payIds.forEach((id) => $(`#${id}`).addEventListener("change", recalcPayment));

const payDonut = $("#pay-donut");
const payLegend = $("#pay-legend");

function drawDonut(parts) {
  const ctx = payDonut.getContext("2d");
  const w = payDonut.width;
  const h = payDonut.height;
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2 - 12;
  const inner = r * 0.58;
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  let ang = -Math.PI / 2;
  parts.forEach((p) => {
    const slice = (p.value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.fillStyle = p.color;
    ctx.arc(cx, cy, r, ang, ang + slice);
    ctx.arc(cx, cy, inner, ang + slice, ang, true);
    ctx.closePath();
    ctx.fill();
    ang += slice;
  });
  ctx.beginPath();
  ctx.fillStyle = CHART.donutHole;
  ctx.arc(cx, cy, inner - 1, 0, Math.PI * 2);
  ctx.fill();
}

function recalcPayment() {
  const principal = Math.max(0, Number($("#p-amount").value) || 0);
  const rate = Math.max(0, Number($("#p-rate").value) || 0);
  const years = Math.max(1, Number($("#p-term").value) || 30);
  const taxY = Math.max(0, Number($("#p-tax").value) || 0);
  const insY = Math.max(0, Number($("#p-ins").value) || 0);
  const hoa = Math.max(0, Number($("#p-hoa").value) || 0);
  const pi = monthlyPI(principal, rate, years);
  const ti = (taxY + insY) / 12;
  const total = pi + ti + hoa;

  $("#out-pi").textContent = money(pi);
  $("#out-ti").textContent = money(ti);
  $("#out-hoa").textContent = money(hoa);
  $("#out-total").textContent = money(total);

  const parts = [
    { label: "Principal & interest", value: pi, color: CHART.pi },
    { label: "Taxes & insurance", value: ti, color: CHART.ti },
    { label: "HOA", value: hoa, color: CHART.hoa },
  ];
  drawDonut(parts);
  payLegend.innerHTML = parts
    .map(
      (p) =>
        `<li><span class="swatch" style="background:${p.color}"></span>${p.label}: <span class="mono">${money(p.value)}</span></li>`
    )
    .join("");

  const sched = amortSchedule(principal, rate, years);
  $("#sum-n").textContent = String(sched.rows.length);
  $("#sum-interest").textContent = money(sched.totalInt);
  $("#sum-paid").textContent = money(sched.piTotal);

  const limit = Number($("#sched-months").value) || 36;
  const tbody = $("#sched-tbody");
  tbody.innerHTML = sched.rows
    .slice(0, limit)
    .map(
      (r) =>
        `<tr><td>${r.i}</td><td class="mono">${money(r.pay)}</td><td class="mono">${money(r.principalPmt)}</td><td class="mono">${money(r.interest)}</td><td class="mono">${money(r.balance)}</td></tr>`
    )
    .join("");

  window.__lastSchedule = { principal, rate, years, rows: sched.rows };
}

$("#export-csv").addEventListener("click", () => {
  const data = window.__lastSchedule;
  if (!data?.rows?.length) return;
  const header = ["Month", "Payment", "Principal", "Interest", "Balance"];
  const lines = [header.join(",")].concat(
    data.rows.map((r) =>
      [r.i, r.pay.toFixed(2), r.principalPmt.toFixed(2), r.interest.toFixed(2), r.balance.toFixed(2)].join(",")
    )
  );
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "amortization-export.csv";
  a.click();
  URL.revokeObjectURL(url);
});

/* ----- Closing ----- */
["c-price", "c-loan", "c-region", "c-override"].forEach((id) => $(`#${id}`).addEventListener("input", recalcClosing));
$("#c-region").addEventListener("change", recalcClosing);

function recalcClosing() {
  const price = Math.max(0, Number($("#c-price").value) || 0);
  const loan = Math.max(0, Number($("#c-loan").value) || 0);
  const region = $("#c-region").value;
  const manual = $("#c-override").value;

  const origination = loan * 0.0075;
  const appraisal = 550;
  const credit = 75;
  const title = price * 0.004;
  const recordingAuto =
    region === "low" ? 0.0015 : region === "high" ? 0.0045 : 0.0025;
  const recording = price * (manual === "" ? recordingAuto : Number(manual) / 100 || recordingAuto);
  const prepaidDays = 15;
  const dailyInt = (loan * 0.065) / 365;
  const prepaidInterest = dailyInt * prepaidDays;
  const insuranceAnnual = price * 0.0035;
  const escrow3 = (insuranceAnnual / 12) * 3 + ((price * 0.012) / 12) * 3;

  const items = [
    { label: "Lender origination (illustrative % of loan)", amount: origination },
    { label: "Appraisal", amount: appraisal },
    { label: "Credit report", amount: credit },
    { label: "Title & settlement (illustrative)", amount: title },
    { label: "Recording / transfer (band or manual)", amount: recording },
    { label: "Prepaid interest (15 days est.)", amount: prepaidInterest },
    { label: "Initial escrow / reserves (est.)", amount: escrow3 },
  ];

  const total = items.reduce((s, x) => s + Math.max(0, x.amount), 0);
  $("#c-total").textContent = money(total);
  $("#c-breakdown").innerHTML = items
    .map((x) => `<li><span>${x.label}</span><span class="mono">${money(x.amount)}</span></li>`)
    .join("");
}

/* init */
syncDebtRows();
dtiMaxLabel.textContent = `${dtiMaxEl.value}%`;
recalcDti();
recalcCompare();
recalcPayment();
recalcClosing();

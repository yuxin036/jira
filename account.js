const profilePage = document.querySelector("#profile");
const profileForm = document.querySelector("#profile-form");
const accountNumber = new Intl.NumberFormat("zh-TW");
const tokenQuota = 100000;

function profileKey(address) {
  return accountKey(address) + ":profile";
}

function readProfile(address) {
  try {
    return JSON.parse(localStorage.getItem(profileKey(address))) || {};
  } catch {
    return {};
  }
}

function canStoreChatDraft(address) {
  return readProfile(address).storeDraft !== false;
}

function updateAccountIdentity(account) {
  const name = readProfile(account.email).name || account.name;
  document.querySelector("#account-name").textContent = name;
  document.querySelector("#account-initial").textContent = Array.from(name)[0];
}

function fillProfile() {
  const data = readProfile(activeAccount.email);
  profileForm.elements.displayName.value = data.name || activeAccount.name;
  profileForm.elements.loginEmail.value = activeAccount.email;
  profileForm.elements.phone.value = data.phone || "";
  profileForm.elements.school.value = data.school || "";
  profileForm.elements.storeDetails.checked = data.storeDetails !== false;
  profileForm.elements.storeDraft.checked = data.storeDraft !== false;
  profilePage.querySelector(".profile-avatar").textContent =
    Array.from(profileForm.elements.displayName.value)[0];
  updateProfileFields();
}

function updateProfileFields() {
  const enabled = profileForm.elements.storeDetails.checked;
  profileForm.elements.phone.disabled = !enabled;
  profileForm.elements.school.disabled = !enabled;
}

profileForm.elements.storeDetails.onchange = updateProfileFields;
profileForm.onsubmit = event => {
  event.preventDefault();
  const fields = profileForm.elements;
  const status = document.querySelector("#profile-status");
  const name = fields.displayName.value.trim();
  if (!name) {
    status.textContent = "請輸入姓名。";
    fields.displayName.focus();
    return;
  }
  const data = {
    name,
    storeDetails: fields.storeDetails.checked,
    storeDraft: fields.storeDraft.checked,
    phone: fields.storeDetails.checked ? fields.phone.value.trim() : "",
    school: fields.storeDetails.checked ? fields.school.value.trim() : ""
  };
  try {
    localStorage.setItem(profileKey(activeAccount.email), JSON.stringify(data));
    updateAccountIdentity(activeAccount);
    fillProfile();
    status.textContent = "變更已儲存。";
  } catch {
    status.textContent = "目前無法儲存，請確認瀏覽器允許網站儲存資料。";
  }
};

profileForm.querySelector("[data-profile-reset]").onclick = () => {
  fillProfile();
  document.querySelector("#profile-status").textContent = "";
};

function openAccountPage() {
  fillProfile();
  document.querySelector("#profile-status").textContent = "";
  renderUsage();
  showWorkspacePage("profile");
  document.querySelector("#profile-title").focus();
}

function focusAccountSection(selector) {
  const heading = document.querySelector(selector);
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: "start" });
}

function openAccountUsage() {
  if (profilePage.hidden) openAccountPage();
  focusAccountSection("#usage-title");
}

function usageKey(address) {
  return accountKey(address) + ":token-usage";
}

function usageDate(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")].join("-");
}

function readUsage(address) {
  try {
    return JSON.parse(localStorage.getItem(usageKey(address))) || {};
  } catch {
    return {};
  }
}

function estimateTextTokens(text) {
  const compact = text.trim();
  if (!compact) return 0;
  const wide = (compact.match(/[^\x00-\x7f]/gu) || []).length;
  return wide + Math.ceil((Array.from(compact).length - wide) / 4);
}

function recordPrototypeUsage(address, inputText, outputText) {
  const usage = readUsage(address);
  const day = usageDate();
  const previous = usage[day] || { input: 0, output: 0, requests: 0 };
  usage[day] = {
    ...previous,
    chatTokens: (previous.chatTokens ?? previous.input + previous.output) + estimateTextTokens(inputText) + estimateTextTokens(outputText),
    input: previous.input + estimateTextTokens(inputText),
    output: previous.output + estimateTextTokens(outputText),
    requests: previous.requests + 1
  };
  try {
    localStorage.setItem(usageKey(address), JSON.stringify(usage));
  } catch {
    return;
  }
  if (address === activeAccount.email) renderUsage();
}

function monthlyUsage(address, date) {
  const month = usageDate(date).slice(0, 7);
  const days = Object.entries(readUsage(address))
    .filter(([day]) => day.startsWith(month + "-"))
    .map(([day, value]) => ({ day, ...value }));
  if (address === demoAccount.email) {
    days.push({ day: month + "-01", input: 18240, output: 8220, requests: 0 });
  }
  return days.reduce((result, row) => {
    result.input += row.input;
    result.output += row.output;
    result.requests += row.requests;
    result.chatTokens += row.chatTokens ?? 0;
    return result;
  }, { input: 0, output: 0, requests: 0, chatTokens: 0 });
}

function renderUsage() {
  const date = new Date();
  const { input, output } = monthlyUsage(activeAccount.email, date);
  const used = input + output;
  const remaining = Math.max(0, tokenQuota - used);
  const reset = new Date(date.getFullYear(), date.getMonth() + 1, 1);
  const resetText = reset.toLocaleDateString("zh-TW", { month: "long", day: "numeric" });
  for (const [field, value] of Object.entries({ used, remaining, input, output, quota: tokenQuota })) {
    for (const element of document.querySelectorAll('[data-use="' + field + '"]')) {
      element.textContent = accountNumber.format(value);
    }
  }
  for (const element of document.querySelectorAll("[data-usage-reset]")) element.textContent = resetText;
  for (const progress of document.querySelectorAll("[data-usage-progress]")) progress.value = used;
  renderGenerationUsage();
}

document.querySelector("#account-nav").onclick = openAccountPage;
document.querySelector(".sidebar .account").onclick = openAccountPage;
function estimateGeneration(template, source) {
  return 240 + 45 * template.labels.length + estimateTextTokens(source);
}

function recordGeneratedUsage(address, template, source, draft) {
  const usage = readUsage(address);
  const day = usageDate();
  const previous = usage[day] || { input: 0, output: 0, requests: 0 };
  const completed = draft !== null;
  const input = completed ? estimateTextTokens(source) : 0;
  const output = completed ? estimateTextTokens(draft) : 0;
  const generations = previous.generations || [];
  usage[day] = {
    ...previous,
    chatTokens: previous.chatTokens ?? previous.input + previous.output,
    input: previous.input + input,
    output: previous.output + output,
    generations: [...generations, {
      type: template.type,
      template: template.title,
      estimate: estimateGeneration(template, source),
      used: completed ? input + output : null,
      status: completed ? "完成" : "失敗"
    }]
  };
  try {
    localStorage.setItem(usageKey(address), JSON.stringify(usage));
  } catch {
    return;
  }
  if (activeAccount.email === address) renderUsage();
}

const usageRange = document.querySelector("#usage-range");
const usageStart = document.querySelector("#usage-start");
const usageEnd = document.querySelector("#usage-end");

function generationRows() {
  const rows = Object.entries(readUsage(activeAccount.email)).flatMap(([day, value]) =>
    (value.generations || []).slice().reverse().map(row => ({ day, status: "完成", ...row }))
  );
  if (activeAccount.email === demoAccount.email) {
    const examples = [
      { ago: 1, type: "履歷", template: "經典單欄", estimate: 1200, used: 1086, status: "完成" },
      { ago: 3, type: "自傳", template: "段落式", estimate: 1600, used: 1401, status: "完成" },
      { ago: 8, type: "自傳", template: "經歷導向", estimate: 1780, used: null, status: "失敗" }
    ];
    for (const example of examples) {
      const date = new Date();
      date.setDate(date.getDate() - example.ago);
      rows.push({ ...example, day: usageDate(date), example: true });
    }
  }
  return rows.sort((a, b) => b.day.localeCompare(a.day));
}

function chartElement(name, attributes = {}, content = "") {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [attribute, value] of Object.entries(attributes)) element.setAttribute(attribute, value);
  if (content) element.textContent = content;
  return element;
}

function renderGenerationCharts(rows, first, last) {
  const completed = rows.filter(row => row.status === "完成");
  document.querySelector("#usage-outcomes").textContent =
    accountNumber.format(completed.length) + " 次完成 · " + accountNumber.format(rows.length - completed.length) + " 次失敗";
  const resumes = completed.filter(row => row.type === "履歷").length;
  const share = completed.length ? Math.round(100 * resumes / completed.length) : 0;
  const donut = document.querySelector("#generation-donut");
  donut.classList.toggle("is-empty", !completed.length);
  donut.style.setProperty("--resume-share", share + "%");
  document.querySelector("#generation-doc-count").textContent = accountNumber.format(completed.length);
  document.querySelector("#generation-resume-percent").textContent = share + "%";
  document.querySelector("#generation-bio-percent").textContent = (completed.length ? 100 - share : 0) + "%";
  document.querySelector("#generation-donut-empty").hidden = Boolean(completed.length);

  const range = document.querySelector("#generation-trend-range");
  range.textContent = first <= last ? first + " 至 " + last + " · 模擬實際用量" : "";
  const chart = document.querySelector("#generation-trend");
  chart.replaceChildren();
  chart.toggleAttribute("hidden", !completed.length);
  document.querySelector("#generation-trend-empty").hidden = Boolean(completed.length);
  if (!completed.length) return;

  const totals = new Map();
  for (const row of completed) totals.set(row.day, (totals.get(row.day) || 0) + (row.used ?? 0));
  const dayLength = 86400000;
  const start = Date.parse(first);
  const span = Math.round((Date.parse(last) - start) / dayLength);
  // Include adjacent zero days to show gaps even for extended custom ranges.
  const indices = new Set([0, span]);
  for (const day of totals.keys()) {
    const index = Math.round((Date.parse(day) - start) / dayLength);
    indices.add(Math.max(0, index - 1));
    indices.add(index);
    indices.add(Math.min(span, index + 1));
  }
  const dayAt = index => new Date(start + index * dayLength).toISOString().slice(0, 10);
  const max = Math.max(1, ...totals.values());
  const magnitude = 10 ** Math.floor(Math.log10(max / 4));
  const step = Math.max(1, Math.ceil(max / (4 * magnitude)) * magnitude);
  const ceiling = 4 * step;
  const left = 57, right = 653, top = 14, bottom = 182;
  const x = index => span ? left + (right - left) * index / span : (left + right) / 2;
  const y = value => bottom - (bottom - top) * value / ceiling;
  chart.append(chartElement("title", { id: "generation-trend-label" },
    "每日模擬實際 Token 用量，最高 " + accountNumber.format(Math.max(...totals.values())) + " Tokens"));
  for (let i = 0; i <= 4; i++) {
    const value = i * step;
    chart.append(chartElement("line", { x1: left, x2: right, y1: y(value), y2: y(value), stroke: "#dfe8e6" }));
    chart.append(chartElement("text", { x: left - 8, y: y(value) + 4, "text-anchor": "end" }, accountNumber.format(value)));
  }
  const ticks = new Set(Array.from({ length: 7 }, (_, i) => Math.round(span * i / 6)));
  for (const tick of ticks) {
    chart.append(chartElement("text", { x: x(tick), y: 206, "text-anchor": "middle" }, dayAt(tick).slice(5).replace("-", "/")));
  }
  const points = [...indices].sort((a, b) => a - b).map(index => {
    const day = dayAt(index);
    const value = totals.get(day) || 0;
    return { day, value, x: x(index), y: y(value) };
  });
  const line = points.map(point => point.x + "," + point.y).join(" ");
  chart.append(chartElement("polygon", { points: points[0].x + "," + bottom + " " + line + " " + points.at(-1).x + "," + bottom, fill: "#e5f2e9" }));
  chart.append(chartElement("polyline", { points: line, fill: "none", stroke: "#326447", "stroke-width": 2.5, "stroke-linejoin": "round" }));
  for (const point of points) {
    const dot = chartElement("circle", { cx: point.x, cy: point.y, r: 3, fill: "#326447" });
    dot.append(chartElement("title", {}, point.day + " · " + accountNumber.format(point.value) + " Tokens"));
    chart.append(dot);
  }
}

function renderGenerationUsage() {
  const custom = usageRange.value === "custom";
  document.querySelector("#usage-custom-dates").hidden = !custom;
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - (custom ? 30 : Number(usageRange.value)) + 1);
  if (custom) {
    usageStart.value ||= usageDate(start);
    usageEnd.value ||= usageDate(today);
  }
  const first = custom ? usageStart.value : usageDate(start);
  const last = custom ? usageEnd.value : usageDate(today);
  const selectedType = document.querySelector("#usage-type").value;
  const rows = generationRows().filter(row =>
    row.day >= first && row.day <= last && (!selectedType || row.type === selectedType));
  document.querySelector("#usage-total-used").textContent = accountNumber.format(
    rows.reduce((total, row) => total + (row.used ?? 0), 0));
  document.querySelector("#usage-generation-count").textContent = accountNumber.format(rows.length);

  renderGenerationCharts(rows, first, last);
  const target = document.querySelector("#usage-generation-rows");
  target.replaceChildren();
  document.querySelector("#usage-generation-summary").textContent = first > last
    ? "開始日期須早於或等於結束日期。"
    : rows.length ? `共 ${rows.length} 筆操作${rows.some(row => row.example) ? "，含展示範例" : ""}。`
      : "這個範圍內尚無生成紀錄。";
  for (const item of rows) {
    const row = target.insertRow();
    for (const value of [item.day.replaceAll("-", "/"), item.type,
      item.template + (item.example ? "（範例）" : ""), accountNumber.format(item.estimate),
      item.used === null ? "—" : accountNumber.format(item.used), item.status]) {
      row.insertCell().textContent = value;
    }
  }
}

for (const filter of [usageRange, usageStart, usageEnd, document.querySelector("#usage-type")]) {
  filter.onchange = renderGenerationUsage;
}

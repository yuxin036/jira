const resumeFields = {
  履歷: ["個人簡介", "應徵職缺", "專業技能", "相關經歷（校內外）", "姓名", "學歷", "聯絡資訊", "作品集"],
  自傳: ["申請校系", "本科校系", "姓名", "專題經驗與個人貢獻", "申請動機", "讀書計劃", "特殊經驗與表現"],
};

const resumeTemplates = [
  { id: "business", title: "簡約商務履歷", type: "履歷", style: "簡約商務", category: "產品管理", labels: resumeFields.履歷 },
  { id: "tech", title: "科技現代履歷", type: "履歷", style: "科技現代", category: "軟體科技", labels: resumeFields.履歷 },
  { id: "creative", title: "創意設計履歷", type: "履歷", style: "創意設計", category: "設計創意", labels: resumeFields.履歷 },
  { id: "story", title: "簡約商務自傳", type: "自傳", style: "簡約商務", category: "其他職類", labels: resumeFields.自傳 },
  { id: "marketing", title: "創意設計自傳", type: "自傳", style: "創意設計", category: "行銷企劃", labels: resumeFields.自傳 },
];

const resumeTemplateDesigns = {
  "簡約商務": { layout: "classic", font: "sans", generationBase: 240 },
  "科技現代": { layout: "compact", font: "sans", generationBase: 300 },
  "創意設計": { layout: "centered", font: "serif", generationBase: 370 },
};

const resumeStyles = [...new Set(resumeTemplates.map(item => item.style))];
const resumeCategories = ["設計創意", "軟體科技", "行銷企劃", "產品管理", "其他職類"];
let resumeDatabase;

function openResumeDatabase() {
  if (!resumeDatabase) {
    resumeDatabase = new Promise((resolve, reject) => {
      const request = indexedDB.open("careerCraft.resumes", 2);
      request.onupgradeneeded = event => {
        const database = request.result;
        if (event.oldVersion < 1) {
          const records = database.createObjectStore("documents", { keyPath: ["account", "id"] });
          records.createIndex("account", "account");
        }
        if (event.oldVersion < 2) database.createObjectStore("settings");
      };
      request.onsuccess = () => {
        const connection = request.result;
        connection.onversionchange = () => {
          connection.close();
          resumeDatabase = undefined;
        };
        resolve(connection);
      };
      request.onerror = () => reject(request.error);
    }).catch(error => {
      resumeDatabase = undefined;
      throw error;
    });
  }
  return resumeDatabase;
}

async function resumeTransaction(mode, operation) {
  const connection = await openResumeDatabase();
  return new Promise((resolve, reject) => {
    const transaction = connection.transaction("documents", mode);
    const outcome = operation(transaction.objectStore("documents"));
    transaction.oncomplete = () => resolve(outcome.result);
    transaction.onabort = () => reject(outcome.error ?? transaction.error ?? new Error("儲存作業未完成。"));
  });
}

async function changeResume(account, id, revision, replacement) {
  const connection = await openResumeDatabase();
  return new Promise((resolve, reject) => {
    const transaction = connection.transaction("documents", "readwrite");
    const records = transaction.objectStore("documents");
    const lookup = records.get([account, id]);
    let conflict = false;
    lookup.onsuccess = () => {
      if (lookup.result?.revision !== revision) {
        conflict = true;
        transaction.abort();
      } else if (replacement) {
        records.put(replacement);
      } else {
        records.delete([account, id]);
      }
    };
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(new Error(conflict
      ? "這份文件已在其他視窗更新，請關閉後重新開啟。"
      : "無法寫入文件，請確認瀏覽器的可用儲存空間。"));
  });
}

const demoResumes = [
  {
    id: "demo-frontend", title: "陳以安｜前端工程師履歷（範例）",
    purpose: "求職", type: "履歷", style: "科技現代", category: "軟體科技", state: "complete",
    content: {
      應徵職缺: "前端工程師",
      專業技能: "HTML、CSS、JavaScript、Git、Figma；具響應式網頁開發與介面測試經驗。",
      "相關經歷（校內外）": "校內｜開發校園活動查詢平台，負責手機版活動列表與搜尋。\n校外｜協助社區讀書會整理活動頁面，改善手機上的報名流程。",
      姓名: "陳以安", 學歷: "晨光大學｜資訊管理學系", 聯絡資訊: "yi-an@example.com",
      作品集: "校園活動查詢平台、社區讀書會活動頁（虛構作品）",
    },
    previousFields: { 職涯摘要: "相關經歷（校內外）", 專案經驗: "相關經歷（校內外）", 技術能力: "專業技能" },
  },
  {
    id: "demo-marketing", title: "林予晴｜行銷企劃履歷（草稿範例）",
    purpose: "求職", type: "履歷", style: "簡約商務", category: "行銷企劃", state: "draft",
    content: {
      應徵職缺: "社群行銷企劃助理",
      專業技能: "社群內容企劃、試算表資料整理、簡報製作",
      "相關經歷（校內外）": "校內｜擔任校園市集宣傳組組長，規劃兩週宣傳排程並追蹤報名來源。\n校外｜協助地方市集整理攤商介紹與活動貼文。",
      姓名: "林予晴", 學歷: "晨光大學｜企業管理學系", 聯絡資訊: "yu-qing@example.com",
      作品集: "",
    },
    previousFields: { 個人簡介: "相關經歷（校內外）", 專案經歷: "相關經歷（校內外）", 技能: "專業技能", 求職目標: "應徵職缺" },
  },
  {
    id: "demo-story", title: "許書言｜資管研究所申請自傳（草稿範例）",
    previousTitle: "許書言｜產品助理求職自傳（草稿範例）",
    purpose: "升學", type: "自傳", style: "創意設計", category: "產品管理", state: "draft",
    content: {
      申請校系: "青禾大學｜資訊管理研究所", 本科校系: "晨光大學｜資訊管理學系", 姓名: "許書言",
      專題經驗與個人貢獻: "在校內器材借用系統專題中，我訪談學生與管理人員，整理操作流程，並規劃預約與取消功能的測試情境。",
      申請動機: "我想研究服務流程如何影響使用者完成任務的效率，將專題中的訪談經驗延伸到更完整的研究設計。",
      讀書計劃: "",
      特殊經驗與表現: "曾在校內專題成果展代表小組示範系統，並根據評審回饋補充異常情境測試。",
    },
    previousFields: { 自我介紹: "申請動機", 相關經驗: "專題經驗與個人貢獻" },
  },
];

function updatedDemoResume(sample, existing, account) {
  const { content, previousFields, previousTitle, ...metadata } = sample;
  const sectionText = new Map(Object.entries(content).map(([label, text]) => [label, new Set(text ? [text] : [])]));
  for (const { label, text } of existing?.sections ?? []) {
    if (!text.trim()) continue;
    const target = previousFields[label] ?? label;
    if (!sectionText.has(target)) sectionText.set(target, new Set());
    sectionText.get(target).add(text);
  }
  const now = new Date().toISOString();
  const revision = crypto.randomUUID();
  const record = {
    ...metadata, ...existing, account, revision, updatedAt: now,
    title: existing && existing.title !== previousTitle ? existing.title : metadata.title,
    createdAt: existing?.createdAt ?? now,
    sections: [...sectionText].map(([label, values]) => ({ label, text: [...values].join("\n\n") })),
  };
  if (record.state === "complete") {
    record.archive = { revision, pdf: resumePdf(record), docx: resumeWord(record) };
  }
  return record;
}

async function initializeDemoResumes(account) {
  const connection = await openResumeDatabase();
  return new Promise((resolve, reject) => {
    const transaction = connection.transaction(["documents", "settings"], "readwrite");
    const settings = transaction.objectStore("settings");
    const documents = transaction.objectStore("documents");
    const key = "demo-resumes:" + account;
    const marker = settings.get(key);
    let failure;
    function saveSample(sample, existing) {
      try {
        documents.put(updatedDemoResume(sample, existing, account));
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    }
    marker.onsuccess = () => {
      if (marker.result === 2) return;
      for (const sample of demoResumes) {
        if (marker.result) {
          const request = documents.get([account, sample.id]);
          request.onsuccess = () => {
            if (request.result) saveSample(sample, request.result);
          };
        } else {
          saveSample(sample);
          if (failure) return;
        }
      }
      settings.put(2, key);
    };
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(failure ?? transaction.error);
  });
}

function resumeDraftSections(template, imported) {
  const aliases = template.type === "履歷"
    ? { 目標職缺: "應徵職缺", 經歷: "相關經歷（校內外）", 個人貢獻: "相關經歷（校內外）" }
    : { 經歷: "專題經驗與個人貢獻", 個人貢獻: "專題經驗與個人貢獻", 應徵動機: "申請動機", 讀書計畫: "讀書計劃" };
  const sections = new Map(template.labels.map(label => [label, new Set()]));
  for (const { label, text } of imported) {
    const target = sections.has(label) ? label : Object.hasOwn(aliases, label) ? aliases[label] : label;
    if (!sections.has(target)) sections.set(target, new Set());
    if (text.trim()) sections.get(target).add(text);
  }
  return [...sections].map(([label, values]) => ({ label, text: [...values].join("\n\n") }));
}

const resumeApi = {
  async history(account) {
    const records = await resumeTransaction("readonly", store => store.index("account").getAll(account));
    return records.sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
      .map(({ archive, ...record }) => record);
  },
  async generate(account, template, title, purpose, imported = []) {
    const now = new Date().toISOString();
    const record = {
      account, id: crypto.randomUUID(), revision: crypto.randomUUID(),
      title, purpose, type: template.type, style: template.style, category: template.category,
      sections: resumeDraftSections(template, imported),
      format: resumeFormatting(template),
      createdAt: now, updatedAt: now, state: "draft",
    };
    await resumeTransaction("readwrite", store => store.add(record));
    return record;
  },
  async save(account, record, title, sections, format, complete) {
    const revision = crypto.randomUUID();
    const updated = {
      ...record, title, sections, format, revision, updatedAt: new Date().toISOString(),
      state: complete ? "complete" : "draft",
    };
    if (complete) {
      updated.archive = { revision, pdf: resumePdf(updated), docx: resumeWord(updated) };
    } else {
      delete updated.archive;
    }
    await changeResume(account, record.id, record.revision, updated);
    const { archive, ...metadata } = updated;
    return metadata;
  },
  async duplicate(account, record, title) {
    const now = new Date().toISOString();
    const { archive, ...metadata } = record;
    const copy = {
      ...metadata, account, id: crypto.randomUUID(), revision: crypto.randomUUID(),
      title, createdAt: now, updatedAt: now, state: "draft",
    };
    await resumeTransaction("readwrite", store => store.add(copy));
    return copy;
  },
  remove(account, record) {
    return changeResume(account, record.id, record.revision);
  },
  async download(account, record, format) {
    const saved = await resumeTransaction("readonly", store => store.get([account, record.id]));
    if (saved?.revision !== record.revision || saved.archive?.revision !== saved.revision) {
      throw new Error("找不到目前版本的檔案，請重新整理清單。");
    }
    return saved.archive[format];
  },
};

const resumePage = document.querySelector("#resumes");
const resumeEditor = document.querySelector("#resume-editor");
const resumeEditorBody = document.querySelector("#resume-editor-body");
const resumeDialog = document.querySelector("#resume-dialog");
const resumeDialogBody = document.querySelector("#resume-dialog-body");
const resumeList = document.querySelector("#resume-list");
const resumeStatus = document.querySelector("#resume-status");
const resumeSearch = document.querySelector("#resume-search");
const resumeType = document.querySelector("#resume-type");
const resumeStyle = document.querySelector("#resume-style");
const resumeCategory = document.querySelector("#resume-category");
const resumeState = document.querySelector("#resume-state");
const resumeTabs = [...resumePage.querySelectorAll("[data-resume-view]")];
const resumeDates = new Intl.DateTimeFormat("zh-TW", { dateStyle: "medium", timeStyle: "short" });
let resumeView = "history";
let resumeOwner;
let resumeRecords = [];
let resumeSeed = [];

function resumeElement(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

function addResumeNumber(element, number) {
  const marker = resumeElement("small", "[N04-" + number + "]");
  marker.className = "note resume-number";
  marker.setAttribute("aria-hidden", "true");
  element.append(marker);
}

function resumeButton(text, action, className = "secondary", number) {
  const button = resumeElement("button", text);
  button.className = className;
  button.type = "button";
  button.onclick = action;
  if (number) addResumeNumber(button, number);
  return button;
}

function resumeGroup(...children) {
  const group = resumeElement("div");
  group.className = "resume-actions";
  group.append(...children);
  return group;
}

function resumeField(label, input) {
  const field = resumeElement("label", label);
  field.append(input);
  return field;
}

function resumeMessage(text) {
  resumeStatus.textContent = text;
}

function resumeSampleCards() {
  const styles = {
    "ux-design": "創意設計", "digital-marketing": "創意設計",
    frontend: "科技現代", "data-analysis": "簡約商務",
  };
  return samples.map(sample => ({
    ...sample, source: "sample", style: styles[sample.id], category: categoriesByRole[sample.role],
  }));
}

function localTemplateFavorites() {
  try {
    const values = JSON.parse(localStorage.getItem(favoritesKey + ":templates"));
    return new Set(Array.isArray(values) ? values : []);
  } catch {
    return new Set();
  }
}

function toggleResumeFavorite(item) {
  const isSample = item.source === "sample";
  const saved = isSample ? favorites : localTemplateFavorites();
  const alreadySaved = saved.has(item.id);
  if (alreadySaved) saved.delete(item.id);
  else saved.add(item.id);
  try {
    if (isSample) {
      saveSampleFavorites();
      renderExamples();
    } else {
      localStorage.setItem(favoritesKey + ":templates", JSON.stringify([...saved]));
    }
    resumeMessage(alreadySaved ? "已移除收藏。" : "已加入收藏。");
    renderResumes();
    const replacement = [...resumeList.querySelectorAll("[data-resume-favorite]")]
      .find(button => button.dataset.resumeFavorite === item.id);
    if (!resumeDialog.open) (replacement ?? resumeTabs.find(tab => tab.dataset.resumeView === resumeView)).focus();
  } catch {
    if (isSample) favorites = readFavorites();
    resumeMessage("無法更新收藏，請確認瀏覽器允許儲存資料。");
  }
}

function resumeCard(item) {
  const card = resumeElement("article");
  card.className = "resume-card";
  const meta = resumeElement("p", [item.type, item.style, item.category].join(" · "));
  meta.className = "resume-meta";
  card.append(meta, resumeElement("h2", item.title));
  if (resumeView === "history") {
    card.dataset.style = item.style;
    card.classList.add("resume-history-card");
    const thumbnail = resumeElement("div");
    thumbnail.className = "example-preview";
    thumbnail.setAttribute("aria-hidden", "true");
    const paper = resumeElement("span");
    paper.className = "paper";
    paper.append(resumeElement("strong", item.type), resumeElement("i"), resumeElement("i"));
    thumbnail.append(paper);
    const quickActions = resumeGroup(
      resumeButton("繼續編輯", () => editResume(item), "primary", 6),
      resumeButton("預覽", () => showResumePreview(item), "secondary", 5),
      resumeButton("匯出 PDF", () => downloadResume(item, "pdf"), "secondary", 9),
      resumeButton("匯出 Word", () => downloadResume(item, "docx"), "secondary", 9),
      resumeButton("複製", () => duplicateResume(item), "secondary", 7),
      resumeButton("刪除", () => deleteResume(item), "secondary resume-delete-action", 8)
    );
    quickActions.classList.add("resume-quick-actions");
    const cover = resumeElement("div");
    cover.className = "example resume-card-cover";
    cover.dataset.type = item.type;
    cover.append(thumbnail, quickActions);
    const info = resumeElement("div");
    info.className = "resume-card-info";
    const heading = card.querySelector("h2");
    heading.title = item.title;
    info.append(meta, heading, resumeElement("p", item.state === "draft" ? "草稿" : "已完成"));
    card.append(cover, info);
    const dates = resumeElement("dl");
    dates.className = "resume-dates";
    for (const [label, value] of [["建立時間", item.createdAt], ["最後修改", item.updatedAt]]) {
      const time = resumeElement("time", resumeDates.format(new Date(value)));
      time.dateTime = value;
      const valueCell = resumeElement("dd");
      valueCell.append(time);
      dates.append(resumeElement("dt", label), valueCell);
    }
    info.append(dates);
    return card;
  }
  const isSample = item.source === "sample";
  const saved = (isSample ? favorites : localTemplateFavorites()).has(item.id);
  const favorite = resumeButton(saved ? "取消收藏" : "收藏", () => toggleResumeFavorite(item));
  favorite.setAttribute("aria-pressed", String(saved));
  favorite.dataset.resumeFavorite = item.id;
  card.append(resumeElement("p", isSample ? item.role + " · 範例" : item.labels.join("、")));
  card.append(resumeGroup(
    resumeButton(isSample ? "查看範例" : "套用模板", () => confirmResumeTemplate(item), "primary"),
    favorite
  ));
  return card;
}

function setResumeFilter(group, value) {
  for (const button of group.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.value === value));
  }
}

function renderResumes() {
  const type = resumeType.querySelector('[aria-pressed="true"]').dataset.value;
  const category = resumeCategory.querySelector('[aria-pressed="true"]').dataset.value;
  const searching = resumeSearch.value.trim().toLowerCase();
  const catalog = [...resumeTemplates, ...resumeSampleCards()];
  const templateFavorites = localTemplateFavorites();
  const items = resumeView === "history" ? resumeRecords : catalog.filter(item =>
    (item.source === "sample" ? favorites : templateFavorites).has(item.id)
  );
  const filtered = items.filter(item =>
    [item.title, item.role, item.category].join(" ").toLowerCase().includes(searching) &&
    (!type || item.type === type) &&
    (!resumeStyle.value || item.style === resumeStyle.value) &&
    (!category || item.category === category) &&
    (resumeView !== "history" || !resumeState.value || item.state === resumeState.value)
  );
  resumeList.replaceChildren(...filtered.map(resumeCard));
  if (!filtered.length) {
    const emptyText = items.length ? "沒有符合篩選條件的項目。" : {
      history: "目前沒有履歷或自傳。選擇「從模板建立」開始。",
      favorites: "目前沒有收藏。可在「探索靈感」收藏範例，或在「從模板建立」收藏模板。",
    }[resumeView];
    const empty = resumeElement("p", emptyText);
    empty.className = "resume-empty";
    resumeList.append(empty);
  }
}

function setResumeView(view, resetFilters = false) {
  resumeView = view;
  resumeList.classList.toggle("resume-history-list", view === "history");
  for (const tab of resumeTabs) tab.setAttribute("aria-pressed", String(tab.dataset.resumeView === view));
  document.querySelector("#resume-state-label").hidden = view !== "history";
  if (resetFilters) {
    for (const field of [resumeSearch, resumeStyle, resumeState]) field.value = "";
    setResumeFilter(resumeType, "");
    setResumeFilter(resumeCategory, "");
  }
  renderResumes();
}

async function refreshResumeHistory() {
  const owner = resumeOwner;
  if (owner === demoAccount.email) await initializeDemoResumes(owner);
  const records = await resumeApi.history(owner);
  if (owner !== resumeOwner || owner !== activeAccount.email) return;
  resumeRecords = records;
  renderResumes();
}

function openResumes(seed = []) {
  resumeOwner = activeAccount.email;
  resumeRecords = [];
  resumeSeed = seed;
  showWorkspacePage("resumes");
  resumeMessage(seed.length ? "選擇模板後，即可帶入 AI 對談整理的資料。" : "");
  setResumeView("history", true);
  window.scrollTo(0, 0);
  document.querySelector("#resumes-title").focus();
  refreshResumeHistory().catch(() => {
    if (!resumePage.hidden) resumeMessage("無法讀取歷史紀錄，請確認瀏覽器允許儲存資料。");
  });
}

function openResumesWithSections(sections, choices) {
  openResumes(sections);
  confirmResumeTemplate(undefined, choices);
}

function resumeModal(title, content, number) {
  const heading = document.querySelector("#resume-dialog-title");
  heading.textContent = title;
  addResumeNumber(heading, number);
  resumeDialogBody.replaceChildren(content);
  if (!resumeDialog.open) resumeDialog.showModal();
  else content.querySelector("input, button")?.focus();
}

function resumeTitleInput(value) {
  const input = resumeElement("input");
  input.defaultValue = value;
  input.value = value;
  input.required = true;
  input.maxLength = 120;
  return input;
}

function resumeForm(onSubmit) {
  const form = resumeElement("form");
  const error = resumeElement("p");
  error.className = "resume-error";
  error.setAttribute("role", "alert");
  form.append(error);
  form.onsubmit = async event => {
    event.preventDefault();
    const container = form.closest("dialog, #resume-editor");
    if (container.dataset.saving) return;
    container.dataset.saving = "true";
    const buttons = [...form.querySelectorAll('button[type="submit"]')];
    buttons.forEach(button => { button.disabled = true; });
    error.textContent = "";
    try {
      await onSubmit(event.submitter?.value);
    } catch (failure) {
      error.textContent = failure.message || "無法儲存，請稍後再試。";
    } finally {
      delete container.dataset.saving;
      buttons.forEach(button => { button.disabled = false; });
    }
  };
  return form;
}

function resumeSubmit(text, value = "", className = "primary") {
  const button = resumeElement("button", text);
  button.type = "submit";
  button.value = value;
  button.className = className;
  return button;
}

function resumeChoices(label, values, initial, onChange) {
  const group = resumeElement("fieldset");
  group.className = "resume-choices";
  group.append(resumeElement("legend", label));
  for (const value of values) {
    const button = resumeButton(value, () => {
      for (const option of group.querySelectorAll("button")) option.setAttribute("aria-pressed", String(option === button));
      onChange(value);
    });
    button.setAttribute("aria-pressed", String(value === initial));
    group.append(button);
  }
  return group;
}

function confirmResumeTemplate(item, choices = {}) {
  const isSample = item?.source === "sample";
  const initialTemplate = isSample ? resumeTemplates.find(candidate =>
    candidate.type === item.type && candidate.style === item.style
  ) ?? resumeTemplates.find(candidate => candidate.type === item.type) : item ?? resumeTemplates[0];
  let purpose = choices.purpose ?? "求職";
  let type = choices.type ?? initialTemplate.type;
  const selection = resumeElement("fieldset");
  selection.className = "resume-template-picker";
  selection.append(resumeElement("legend", "選擇模板"));
  const cards = resumeElement("div");
  cards.className = "resume-template-grid";
  selection.append(cards);
  let selectedTemplate;
  const title = resumeTitleInput(isSample ? item.title : "我的" + type);
  function templateForDocument(template = selectedTemplate) {
    const style = template.id === initialTemplate.id ? item?.style ?? template.style : template.style;
    const { generationBase, ...format } = resumeTemplateDesigns[style];
    return { ...template, style, format, generationBase,
      labels: choices.sectionLabels ?? template.labels,
      category: template.id === initialTemplate.id ? item?.category ?? template.category : template.category,
    };
  }
  const account = resumeOwner;
  const imported = [...resumeSeed, ...(isSample ? [{ label: "範例參考", text: item.text }] : [])];
  const source = imported.map(section => section.text).join("\n");
  const form = resumeForm(async () => {
    const name = title.value.trim();
    if (!name) throw new Error("請輸入文件名稱。");
    const template = templateForDocument();
    let record;
    try {
      record = await resumeApi.generate(account, template, name, purpose, imported);
    } catch (error) {
      recordGeneratedUsage(account, template, source, null);
      throw error;
    }
    const draft = record.sections.map(section => section.text).join("\n");
    recordGeneratedUsage(account, template, source, draft);
    resumeSeed = [];
    setResumeView("history", true);
    refreshResumeHistory().catch(() => resumeMessage("已建立草稿，重新開啟頁面即可更新清單。"));
    resumeMessage("已建立草稿。");
    editResume(record);
  });
  const summary = resumeElement("p");
  const sections = resumeElement("p");
  const estimate = resumeElement("p");
  const favorite = resumeButton("收藏模板", () => {
    toggleResumeFavorite(selectedTemplate);
    updateTemplateDetails();
  });
  function updateTemplateDetails() {
    const template = templateForDocument();
    summary.textContent = [template.title, template.style, template.category].join(" · ");
    estimate.textContent = "本次生成預估 " + accountNumber.format(estimateGeneration(template, source)) + " Tokens";
    sections.textContent = "文件段落：" + resumeDraftSections(template, imported).map(section => section.label).join("、");
    const saved = localTemplateFavorites().has(template.id);
    favorite.textContent = saved ? "取消收藏模板" : "收藏模板";
    favorite.setAttribute("aria-pressed", String(saved));
  }
  function filterTemplates(preferredId) {
    const matching = resumeTemplates.filter(template => template.type === type);
    selectedTemplate = matching.find(template => template.id === preferredId) ?? matching[0];
    cards.replaceChildren(...matching.map(template => {
      const styled = templateForDocument(template);
      const format = resumeFormatting(styled);
      const radio = resumeElement("input");
      radio.type = "radio";
      radio.name = "resume-template";
      radio.value = template.id;
      radio.checked = template === selectedTemplate;
      radio.setAttribute("aria-label", template.title);
      radio.onchange = () => {
        selectedTemplate = template;
        updateTemplateDetails();
      };
      const face = resumeElement("span");
      face.className = "resume-template-face";
      const preview = resumeElement("span");
      preview.className = "resume-template-thumbnail";
      preview.dataset.layout = format.layout;
      preview.setAttribute("aria-hidden", "true");
      preview.style.setProperty("--template-accent", format.accent);
      const paper = resumeElement("span");
      paper.append(resumeElement("strong", template.type), resumeElement("i"), resumeElement("i"), resumeElement("i"));
      preview.append(paper);
      face.append(preview, resumeElement("strong", template.title), resumeElement("small", resumeLayouts[format.layout]));
      const card = resumeElement("label");
      card.append(radio, face);
      return card;
    }));
  }
  filterTemplates(initialTemplate.id);
  const purposeChoices = resumeChoices("用途", ["求職", "升學"], purpose, value => {
    purpose = value;
    updateTemplateDetails();
  });
  const typeChoices = resumeChoices("文件類型", ["履歷", "自傳"], type, value => {
    if (type === value) return;
    type = value;
    filterTemplates();
    if (title.value === title.defaultValue) {
      title.defaultValue = "我的" + type;
      title.value = title.defaultValue;
    }
    updateTemplateDetails();
  });
  const choicesRow = resumeElement("div");
  choicesRow.className = "resume-choice-row";
  if (choices.sectionLabels) choicesRow.textContent = purpose + " · " + type;
  else choicesRow.append(purposeChoices, typeChoices);
  updateTemplateDetails();
  form.prepend(selection, favorite, summary,
    ...(isSample ? [resumeElement("blockquote", item.text)] : []), sections, estimate, choicesRow, resumeField("文件名稱", title));
  form.append(resumeGroup(resumeSubmit("確認模板並生成草稿")));
  resumeModal(isSample ? item.title : "確認模板", form, 4);
}

function resumePreviewContent(record) {
  const preview = resumeElement("article");
  preview.className = "resume-preview";
  const format = resumeFormatting(record);
  preview.dataset.layout = format.layout;
  preview.style.setProperty("--document-accent", format.accent);
  preview.style.setProperty("--resume-font", resumeFonts[format.font].css);
  preview.style.setProperty("--resume-size", format.size + "pt");
  preview.append(resumeElement("h3", record.title || "未命名文件"));
  for (const section of record.sections) {
    if (section.text.trim()) preview.append(resumeElement("h4", section.label), resumeElement("p", section.text));
  }
  if (preview.childElementCount === 1) preview.append(resumeElement("p", "這份草稿還沒有內容。"));
  return preview;
}

function showResumePreview(record) {
  const layout = resumeElement("div");
  layout.append(resumePreviewContent(record), resumeGroup(resumeButton("編輯文件", () => editResume(record))));
  resumeModal("文件預覽", layout, 5);
}

function returnToResumes() {
  showWorkspacePage("resumes");
  window.scrollTo(0, 0);
  document.querySelector("#resumes-title").focus();
}

document.querySelector("#resume-editor-back").onclick = () => {
  if (!resumeEditor.dataset.saving) returnToResumes();
};

function resumeSelect(entries, current) {
  const select = resumeElement("select");
  for (const [value, label] of entries) select.add(new Option(label, value));
  select.value = current;
  return select;
}

function editResume(record) {
  const current = resumeFormatting(record);
  const font = resumeSelect(Object.entries(resumeFonts).map(([key, item]) => [key, item.label]), current.font);
  const layout = resumeSelect(Object.entries(resumeLayouts), current.layout);
  const size = resumeSelect(Array.from({ length: 7 }, (_, index) => [String(index + 10), (index + 10) + " pt"]), String(current.size));
  const accent = resumeElement("input");
  accent.type = "color";
  accent.value = current.accent;
  const readFormat = () => ({ font: font.value, layout: layout.value, accent: accent.value, size: Number(size.value) });
  const title = resumeTitleInput(record.title);
  const sectionInputs = record.sections.map(section => {
    const textarea = resumeElement("textarea");
    textarea.rows = 4;
    textarea.maxLength = 12000;
    textarea.value = section.text;
    const field = resumeField(section.label, textarea);
    if (record.type !== "履歷" || section.label !== "作品集") return { field, textarea, label: section.label };

    const portfolio = resumeElement("div");
    portfolio.className = "resume-portfolio";
    const caption = resumeElement("span");
    const hint = resumeElement("small", "選填");
    hint.setAttribute("aria-hidden", "true");
    caption.append(field.firstChild, hint);
    field.prepend(caption);
    textarea.id = "resume-portfolio-content";
    textarea.setAttribute("aria-label", section.label);
    const toggle = resumeButton("刪除", () => {
      textarea.hidden = !textarea.hidden;
      updatePortfolioButton();
      updatePreview();
      if (!textarea.hidden) textarea.focus();
    });
    toggle.classList.add("resume-portfolio-toggle");
    toggle.setAttribute("aria-controls", textarea.id);
    function updatePortfolioButton() {
      toggle.textContent = textarea.hidden ? "新增作品集" : "刪除";
      toggle.setAttribute("aria-label", textarea.hidden ? "新增作品集" : "刪除作品集");
      toggle.setAttribute("aria-expanded", String(!textarea.hidden));
    }
    textarea.hidden = !textarea.value.trim();
    updatePortfolioButton();
    portfolio.append(field, toggle);
    return { field: portfolio, textarea, label: section.label };
  });
  const readSections = () => sectionInputs.map(({ label, textarea }) => ({
    label, text: textarea.hidden ? "" : textarea.value,
  }));
  const account = resumeOwner;
  const form = resumeForm(async mode => {
    const name = title.value.trim();
    const sections = readSections();
    if (!name) throw new Error("請輸入文件名稱。");
    if (mode === "complete" && !sections.some(section => section.text.trim())) {
      throw new Error("請至少填寫一個段落再完成文件。");
    }
    await resumeApi.save(account, record, name, sections, readFormat(), mode === "complete");
    const refreshed = await refreshResumeHistory().then(() => true, () => false);
    if (resumeEditor.hidden || !resumeEditorBody.contains(form)) return;
    returnToResumes();
    if (!refreshed) {
      resumeMessage("文件已儲存，請重新開啟我的履歷以更新清單。");
      return;
    }
    resumeMessage(mode === "complete" ? "已完成文件，PDF 與 Word 已可下載。" : "已儲存草稿。");
  });
  const design = resumeElement("fieldset");
  design.className = "resume-design";
  design.append(resumeElement("legend", "樣式與版型"), resumeField("版型", layout), resumeField("字體", font),
    resumeField("內文字級", size), resumeField("標題顏色", accent));

  const preview = resumeElement("section");
  preview.className = "resume-editor-preview";
  preview.setAttribute("aria-labelledby", "resume-live-heading");
  const previewHeading = resumeElement("h2", "即時預覽");
  previewHeading.id = "resume-live-heading";
  const paper = resumeElement("div");
  preview.append(previewHeading, paper);
  const updatePreview = () => paper.replaceChildren(resumePreviewContent({
    ...record, title: title.value.trim(), sections: readSections(), format: readFormat(),
  }));
  form.addEventListener("input", updatePreview);
  updatePreview();
  form.prepend(design, resumeField("文件名稱", title), ...sectionInputs.map(({ field }) => field));
  const saveButtons = record.state === "complete"
    ? [resumeSubmit("儲存更新並重新匯出", "complete")]
    : [resumeSubmit("儲存草稿", "draft", "secondary"), resumeSubmit("完成並產生檔案", "complete")];
  form.append(resumeGroup(...saveButtons));
  if (resumeDialog.open) resumeDialog.close();
  document.querySelector("#resume-editor-name").textContent = [record.title, record.purpose].filter(Boolean).join(" · ");
  resumeEditorBody.replaceChildren(form, preview);
  showWorkspacePage("resume-editor");
  window.scrollTo(0, 0);
  document.querySelector("#resume-editor-title").focus();
}

function duplicateResume(record) {
  const title = resumeTitleInput((record.title.slice(0, 114) + "（副本）"));
  const account = resumeOwner;
  const form = resumeForm(async () => {
    const name = title.value.trim();
    if (!name) throw new Error("請輸入版本名稱。");
    await resumeApi.duplicate(account, record, name);
    resumeDialog.close();
    setResumeView("history", true);
    resumeMessage("已建立獨立版本。");
    await refreshResumeHistory();
    document.querySelector("#resumes-title").focus();
  });
  form.prepend(resumeField("新版本名稱", title));
  form.append(resumeGroup(resumeSubmit("複製為新草稿")));
  resumeModal("複製文件", form, 7);
}

function deleteResume(record) {
  const account = resumeOwner;
  const form = resumeForm(async () => {
    await resumeApi.remove(account, record);
    resumeDialog.close();
    resumeMessage("已刪除文件。");
    await refreshResumeHistory();
    document.querySelector("#resumes-title").focus();
  });
  form.prepend(resumeElement("p", "確定刪除「" + record.title + "」及其下載檔案？"));
  form.append(resumeGroup(resumeButton("取消", () => resumeDialog.close()), resumeSubmit("確認刪除", "", "resume-danger")));
  resumeModal("刪除文件", form, 8);
}

async function downloadResume(record, format) {
  try {
    const file = record.state === "draft"
      ? (format === "pdf" ? resumePdf(record) : resumeWord(record))
      : await resumeApi.download(resumeOwner, record, format);
    const url = URL.createObjectURL(file);
    const link = resumeElement("a");
    const filename = record.title.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_");
    link.href = url;
    link.download = filename + "." + format;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (error) {
    resumeMessage(error.message || "無法下載檔案。");
  }
}

for (const value of resumeStyles) resumeStyle.add(new Option(value));
for (const value of resumeCategories) {
  const button = resumeElement("button", value);
  button.type = "button";
  button.dataset.value = value;
  button.setAttribute("aria-pressed", "false");
  resumeCategory.append(button);
}
for (const group of [resumeType, resumeCategory]) {
  for (const button of group.querySelectorAll("button")) {
    button.onclick = () => {
      setResumeFilter(group, button.dataset.value);
      renderResumes();
    };
  }
}
for (const tab of resumeTabs) tab.onclick = () => setResumeView(tab.dataset.resumeView);
for (const field of [resumeStyle, resumeState]) field.onchange = renderResumes;
resumeSearch.oninput = renderResumes;
document.querySelector("#resumes-new").onclick = () => confirmResumeTemplate();
document.querySelector("#resume-close").onclick = () => {
  if (!resumeDialog.dataset.saving) resumeDialog.close();
};
resumeDialog.addEventListener("cancel", event => {
  if (resumeDialog.dataset.saving) event.preventDefault();
});
resumeDialog.addEventListener("close", () => {
  if (!resumeDialog.open) {
    resumeDialogBody.replaceChildren();
    resumeSeed = [];
  }
});
window.addEventListener("storage", event => {
  if (resumePage.hidden || resumeView === "history") return;
  if (event.key === favoritesKey || event.key === favoritesKey + ":templates" || event.key === null) {
    if (event.key === favoritesKey || event.key === null) favorites = readFavorites();
    renderResumes();
  }
});

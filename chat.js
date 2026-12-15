const chat = document.querySelector("#chat");
const chatLog = chat.querySelector("#chat-log");
const choices = chat.querySelector("#chat-options");
const statusLine = chat.querySelector("#chat-status");
let draftKey;
let currentUser;
let answers = {};
let currentKey;

const compose = chat.querySelector("#chat-compose");
const input = chat.querySelector("#chat-input");
const selectionSteps = new Set(["purpose", "document", "format", "advice", "review", "confirm", "template"]);

function contributionText(data) {
  const original = data.contribution || data.background || "";
  const sample = experienceSample(data);
  return original === sample.detail ? sample.polished : original.replace(/^我(?=負責|使用|用|整理|製作)/, "");
}

function needsFollowUp(data) {
  const answer = data.background || "";
  return answer.length < 16 || !/負責|整理|設計|完成|分析了|交付|建立|製作|訪談|撰寫|實作/.test(answer);
}

let currentOptions = null;

function sendAnswer(value) {
  if (!value.trim()) return;
  if (currentOptions && !currentOptions.includes(value.trim())) {
    input.setCustomValidity("請輸入其中一個選項：" + currentOptions.join("、"));
    input.reportValidity();
    return;
  }
  input.setCustomValidity("");
  answers[currentKey] = value.trim();
  input.value = "";
  statusLine.textContent = "";
  renderChat();
  const reply = chatLog.querySelector("p:not(.student):last-of-type");
  recordPrototypeUsage(currentUser, value, reply?.lastChild?.textContent || "");
  if (!compose.hidden) input.focus();
  else choices.querySelector("button")?.focus();
}

input.oninput = () => input.setCustomValidity("");
compose.onsubmit = event => {
  event.preventDefault();
  sendAnswer(input.value);
};

function experienceSample(data) {
  if (/系統分析/.test(data.target)) return {
    question: "你有把使用者需求轉成系統規格的經驗嗎？",
    brief: "我做過選課系統專題。",
    detail: "我訪談同學的選課需求，整理出需求規格表。",
    followUp: "你訪談了誰？哪些規格是由你整理的？",
    polished: "訪談同學的選課需求，將訪談結果整理為需求規格表。",
    revision: "請改成我整理訪談紀錄，訪談由組員主持。",
    corrected: "整理選課訪談紀錄；訪談由組員主持。",
    motivation: "我想把訪談經驗用在釐清使用者需求。"
  };
  return {
    question: data.purpose === "升學" ? "你想用哪段專題經驗說明研究準備？" : "你分析過哪些資料，又怎麼呈現結果？",
    brief: "我和同學做過訂單分析專題。",
    detail: "我用 SQL 整理訂單，並製作每月銷售報表。",
    followUp: "你在團隊裡用什麼工具？最後交付了什麼？",
    polished: "以 SQL 整理訂單資料，製作每月銷售報表。",
    revision: "我負責用 SQL 清理訂單資料，銷售報表由組員製作。",
    corrected: "負責用 SQL 清理訂單資料，銷售報表由組員製作。",
    motivation: "我希望把整理訂單和製作報表的經驗用在營運分析。"
  };
}

function chatSteps(data, legacy = false) {
  const study = data.purpose === "升學";
  const bio = data.document === "撰寫自傳";
  const targetLabel = study ? "申請校系" : "目標職缺";
  const steps = [
    ["purpose", 1, "這次想為什麼用途準備文件？", ["求職", "升學"], "用途"],
    ["document", 2, study ? "請確認要準備升學自傳。" : "請確認要準備求職履歷。", [study ? "撰寫自傳" : "製作履歷"], "文件"],
  ];
  if (!legacy) {
    steps.push(["name", 4, "請輸入文件上要顯示的姓名。", [], "姓名"]);
    if (study) steps.push(["school", 3, "你原本就讀哪所學校、哪個科系？", [], "本科校系"]);
  }
  steps.push(["target", 3, study ? "你想申請哪所學校、哪個系所？" : "你想應徵什麼職缺？", [], targetLabel]);
  if (!legacy && !study) steps.push(
    ["intro", 4, "請用兩三句介紹你的背景與求職方向。", [], "個人簡介"],
    ["skills", 4, "你想列出哪些專業技能？", [], "專業技能"],
    ["education", 4, "請填學校、科系、學位及就讀狀態。", [], "學歷"],
    ["contact", 4, "希望如何聯絡你？展示時請使用虛構信箱。", [], "聯絡資訊"],
    ["portfolio", 4, "有作品集連結嗎？若無可輸入「略過」。", [], "作品集"]
  );
  if (study && bio) steps.push(["format", 8, "校系有指定自傳段落嗎？", ["指定申請動機、專題經驗與讀書計畫", "未指定格式", "自行輸入指定段落"], "校系要求"]);
  if (data.format === "自行輸入指定段落") {
    steps.push(["headings", 8, "請依校系要求，每行輸入一個段落標題。", [], "指定段落"]);
  }
  const sample = experienceSample(data);
  steps.push(["background", 4, sample.question, [sample.brief, sample.detail], "經歷"]);
  if (needsFollowUp(data)) {
    steps.push(["contribution", 5, sample.followUp, [sample.detail], "個人貢獻"]);
  }
  steps.push(["advice", 6, "建議先交代工作，再寫交付成果：「" + contributionText(data) + "」", ["採用建議", "保留原文"]]);
  if (data.format === "自行輸入指定段落") {
    for (const heading of requiredHeadings(data)) {
      if (heading === projectHeading(data)) continue;
      steps.push(["section:" + heading, 4, "「" + heading + "」這段要寫什麼？", [], heading]);
    }
  } else if (study && bio) {
    steps.push(["motive", 4, "這段專題經歷如何影響你的申請動機？", ["我想深入研究資料品質如何影響分析結果。"], "申請動機"]);
    if (data.format === "未指定格式") {
      steps.push(["reflection", 4, "系所未指定格式。你想用哪個學習收穫收尾？", ["我學會先檢查原始資料，再解讀分析結果。"], "學習收穫"]);
    } else {
      steps.push(["plan", 4, "指定的讀書計畫段落中，你想如何延伸專題？", ["我計畫先修資料管理課程，再比較不同資料清理方法。"], "讀書計畫"]);
    }
  }
  steps.push(["review", 9, "請核對已整理資料。你可以修正個人貢獻，再確認內容。", ["確認資料", "修改個人貢獻"]]);
  if (data.review === "修改個人貢獻") steps.push(
    ["revision", 9, "請貼上修正後的個人貢獻。", [sample.revision]],
    ["confirm", 9, "摘要已更新，請再次確認。", ["確認修正資料"]]
  );
  if (study && bio) steps.push(["template", 10, "請選擇升學自傳模板。", ["分段敘事", "條列重點"], "自傳模板"]);
  return steps;
}

function requiredHeadings(data) {
  return [...new Set((data.headings || "").split(/\r?\n/).map(value => value.trim()).filter(Boolean))];
}

function projectHeading(data) {
  return requiredHeadings(data).find(label => /專題|個人貢獻|專案經驗/.test(label));
}

function documentSections(data) {
  const contribution = data.revision || (data.advice === "採用建議" ? contributionText(data) : data.contribution || data.background);
  const experience = [needsFollowUp(data) ? data.background : "", contribution].filter(Boolean).join("\n");
  const rows = data.purpose === "求職" ? [
    ["姓名", data.name], ["應徵職缺", data.target], ["個人簡介", data.intro],
    ["專業技能", data.skills], ["相關經歷（校內外）", experience], ["學歷", data.education],
    ["聯絡資訊", data.contact], ["作品集", data.portfolio === "略過" ? "" : data.portfolio]
  ] : [["姓名", data.name], ["本科校系", data.school], ["申請校系", data.target]];
  if (data.purpose === "升學") {
    if (data.headings) {
      rows.push(...requiredHeadings(data).map(label => [label, label === projectHeading(data) ? experience : data["section:" + label]]));
    } else {
      rows.push(["申請動機", data.motive], ["專題經驗", experience],
        data.plan ? ["讀書計畫", data.plan] : ["學習收穫", data.reflection]);
    }
  }
  return rows.map(([label, text]) => ({ label, text }));
}

function bubble(speaker, message, student = false) {
  const item = document.createElement("p");
  const label = document.createElement("small");
  label.textContent = speaker;
  if (student) item.className = "student";
  item.append(label, message);
  chatLog.append(item);
}

function savedChat() {
  if (!canStoreChatDraft(currentUser)) return null;
  try {
    const value = JSON.parse(localStorage.getItem(draftKey));
    if (value?.version === 2) return value.answers;
    if (!Array.isArray(value) || !value.length) return null;
    const previous = {};
    for (const [index, answer] of value.entries()) {
      const step = chatSteps(previous, true)[index];
      if (!step) break;
      previous[step[0]] = answer;
    }
    return previous;
  } catch { return null; }
}

function renderChat() {
  const data = {};
  const facts = new Map();
  chatLog.replaceChildren();
  choices.replaceChildren();
  currentOptions = null;
  input.setCustomValidity("");
  let index = 0;
  let steps = chatSteps(data);
  while (index < steps.length) {
    const [key, number, question, options, field] = steps[index];
    bubble("草履蟲  [N03-" + number + "]", question);
    const answer = answers[key];
    const selection = selectionSteps.has(key);
    if (typeof answer !== "string" || !answer.trim() || (selection && !options.includes(answer))) {
      currentKey = key;
      currentOptions = selection ? options : null;
      input.placeholder = selection ? "輸入選項，例如「" + options[0] + "」" : "輸入或貼上你的回答";
      if (selection) {
        for (const option of options) {
          const button = document.createElement("button");
          button.className = "secondary";
          button.textContent = option;
          button.onclick = () => sendAnswer(option);
          choices.append(button);
        }
      }
      break;
    }
    bubble("你", answer, true);
    data[key] = answer;
    if (field) facts.set(field, answer);
    const sample = experienceSample(data);
    if (key === "background" && !needsFollowUp(data)) facts.set("個人貢獻", answer);
    if (key === "advice" && answer === "採用建議") facts.set("個人貢獻", contributionText(data));
    if (key === "revision") {
      if (data.background === sample.detail) facts.set("經歷", sample.brief);
      else if (!needsFollowUp(data)) facts.delete("經歷");
      facts.set("個人貢獻", answer === sample.revision ? sample.corrected : answer);
    }
    steps = chatSteps(data);
    index++;
  }
  const done = index === steps.length;
  compose.hidden = done;
  if (done) {
    if (data.template) {
      const bullet = data.template === "條列重點";
      const preview = documentSections(data).map(({label, text}) => bullet ? "• " + label + "｜" + text : label + "\n" + text);
      bubble(data.target + " · " + data.template + "自傳預覽  [N03-10]", preview.join(bullet ? "\n" : "\n\n"));
    } else bubble("草履蟲", "資料已確認，可交給後續文件製作模組。");
    const bioType = data.purpose === "升學" ? "自傳" : "履歷";
    const makeDocument = document.createElement("button");
    makeDocument.className = "secondary";
    makeDocument.textContent = "帶入我的履歷";
    makeDocument.onclick = () => openResumesWithSections(
      documentSections(data),
      { purpose: data.purpose, type: bioType, sectionLabels: documentSections(data).map(section => section.label) }
    );
    choices.append(makeDocument);
    const restart = document.createElement("button");
    restart.className = "primary";
    restart.textContent = "建立新對話";
    restart.onclick = () => { answers = {}; statusLine.textContent = ""; renderChat(); };
    choices.append(restart);
  }
  const list = chat.querySelector("#chat-facts");
  list.replaceChildren();
  for (const [label, value] of facts) {
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value;
    list.append(term, description);
  }
  chat.querySelector("#chat-stage").textContent = done ? "已完成資料確認" : "已回答 " + index + " 題";
  chat.querySelector("#chat-progress").value = 100 * index / steps.length;
  chat.querySelector("#chat-save").disabled = !index || !canStoreChatDraft(currentUser);
  chat.querySelector("#chat-save").title = canStoreChatDraft(currentUser) ? "" : "請在個人帳戶開啟對談草稿儲存";
  chat.querySelector("#chat-resume").hidden = !savedChat();
  chatLog.append(choices);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function openChat(emailAddress) {
  if (currentUser !== emailAddress) answers = {};
  currentUser = emailAddress;
  draftKey = "careerCraft.chat.draft:" + currentUser;
  statusLine.textContent = "";
  chat.querySelector("#chat-input").value = "";
  showWorkspacePage("chat");
  document.querySelector("#chat-title").focus();
  renderChat();
}
function showWorkspacePage(page = "home") {
  chat.hidden = page !== "chat";
  profilePage.hidden = page !== "profile";
  document.querySelector("#resumes").hidden = page !== "resumes";
  document.querySelector("#resume-editor").hidden = page !== "resume-editor";
  if (page !== "resume-editor") document.querySelector("#resume-editor-body").replaceChildren();
  document.querySelector(".content > .inner").hidden = page !== "home";
  const homeNav = document.querySelector("#home-nav");
  const chatNav = document.querySelector('nav [data-module="AI 對談"]');
  const resumesNav = document.querySelector("#resumes-nav");
  const accountNav = document.querySelector("#account-nav");
  const activeNav = { home: homeNav, chat: chatNav, resumes: resumesNav, "resume-editor": resumesNav, profile: accountNav }[page];
  for (const item of [homeNav, chatNav, resumesNav, accountNav]) {
    const selected = item === activeNav;
    item.classList.toggle("active", selected);
    if (selected) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  }
  document.querySelector(".breadcrumb strong").textContent = { home: "探索靈感", chat: "AI 對談", resumes: "我的履歷", "resume-editor": "我的履歷 / 編輯文件", profile: "個人帳戶" }[page];
}

function returnHome() {
  showWorkspacePage();
  document.querySelector("#home-title").focus();
}
chat.querySelector("#chat-close").onclick = returnHome;
document.querySelector("#home-nav").onclick = returnHome;
chat.querySelector("#chat-save").onclick = () => {
  if (!canStoreChatDraft(currentUser)) return;
  try {
    localStorage.setItem(draftKey, JSON.stringify({ version: 2, answers }));
    chat.querySelector("#chat-resume").hidden = false;
    statusLine.textContent = "已儲存，可在此瀏覽器繼續。";
  } catch { statusLine.textContent = "此瀏覽器無法儲存進度。"; }
};
chat.querySelector("#chat-resume").onclick = () => {
  answers = savedChat() || {};
  chat.querySelector("#chat-input").value = "";
  renderChat();
  statusLine.textContent = "已載入上次儲存的對話。";
};

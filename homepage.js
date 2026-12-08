const login = document.querySelector("#login");
const workspace = document.querySelector("#workspace");
const form = document.querySelector("#login-form");
const email = document.querySelector("#email");
const password = document.querySelector("#password");
const loginError = document.querySelector("#login-error");
const details = document.querySelector("#details");
const examples = document.querySelector("#examples");
const filters = document.querySelectorAll("[data-filter], [data-category]");
const emptyState = document.querySelector("#examples-empty");
const tokens = document.querySelector("#tokens");
const tokenSummary = tokens.querySelector("summary");
let selectedType = "all";
let selectedCategory = "all";
const sessionKey = "careerCraft.homepage.demo";
const demoFavoritesKey = "careerCraft.homepage.demo.favorites";
const demoAccount = { email: "demo@example.com", name: "展示學生" };
let activeAccount = demoAccount;
let favoritesKey = demoFavoritesKey;
const favoritesTab = document.querySelector('[data-filter="favorites"]');
const registerForm = document.querySelector("#register-form");
const registerError = document.querySelector("#register-error");
const registrationSuccess = document.querySelector("#registration-success");
const accountKey = address => "careerCraft.homepage.account:" + address;
const passwordRequirements = "密碼至少需要 8 個字元，且須包含至少一個英文字母和一個數字。";

function meetsPasswordRequirements(value) {
  return value.length >= 8 && /[A-Za-z]/.test(value) && /[0-9]/.test(value);
}

function readAccount(address) {
  return JSON.parse(localStorage.getItem(accountKey(address)));
}

async function passwordVerifier(value, salt) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(value), "PBKDF2", false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: Uint8Array.from(salt) },
    key, 256
  );
  return toHex(new Uint8Array(bits));
}

function toHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}


const samples = [
  { id: "ux-design", type: "履歷", role: "UI／UX 設計師", title: "用設計連結人與生活", text: "校園活動報名平台｜根據訪談整理使用者需求，設計報名流程，並透過易用性測試修正介面。" },
  { id: "digital-marketing", type: "自傳", role: "數位行銷企劃", title: "把挑戰變成成長", text: "籌備社團活動時，我先整理過去貼文的互動，再調整宣傳內容。這段經歷讓我學會用回饋修正企劃。" },
  { id: "frontend", type: "履歷", role: "前端工程師", title: "把需求做成可使用的介面", text: "校園資訊站｜以 HTML、CSS 和 JavaScript 製作響應式頁面，提供活動分類與關鍵字搜尋。" },
  { id: "data-analysis", type: "自傳", role: "資料分析師", title: "讓資料說出清楚的故事", text: "在校園專案中，我負責整理用電紀錄和製作視覺化圖表，協助團隊比較不同時段的用電變化。" },
];

function showDetails(title, text) {
  document.querySelector("#detail-title").textContent = title;
  document.querySelector("#detail-text").textContent = text;
  details.showModal();
}

const categoriesByRole = {
  "UI／UX 設計師": "設計創意",
  "數位行銷企劃": "行銷企劃",
  "前端工程師": "軟體科技",
  "資料分析師": "軟體科技",
};

function readFavorites() {
  try {
    const ids = JSON.parse(localStorage.getItem(favoritesKey));
    if (Array.isArray(ids)) return new Set(ids);
  } catch {
    // The gallery remains usable if local storage is unavailable.
  }
  return new Set();
}

let favorites = readFavorites();

function saveSampleFavorites() {
  localStorage.setItem(favoritesKey, JSON.stringify([...favorites]));
}

function updateEmptyState() {
  emptyState.hidden = examples.childElementCount > 0;
  emptyState.textContent = selectedType === "favorites" && favorites.size === 0
    ? "目前沒有收藏。點選作品卡片上的星號即可收藏。"
    : "目前沒有符合此篩選條件的作品。";
}

function renderExamples() {
  examples.replaceChildren();
  for (const sample of samples) {
    const category = categoriesByRole[sample.role] ?? "其他職類";
    if (selectedType === "favorites") {
      if (!favorites.has(sample.id)) continue;
    } else if (selectedType !== "all" && selectedType !== sample.type) continue;
    if (selectedCategory !== "all" && selectedCategory !== category) continue;
    const card = document.createElement("button");
    card.type = "button";
    card.className = "example";
    card.dataset.type = sample.type;
    card.innerHTML = '<span class="example-preview" aria-hidden="true"><span class="paper"><strong></strong><i></i><i></i></span></span><span class="example-label"><small></small><strong></strong></span>';
    card.querySelector(".paper strong").textContent = sample.type;
    card.querySelector(".example-label small").textContent = sample.type + " · " + sample.role;
    card.querySelector(".example-label strong").textContent = sample.title;
    card.addEventListener("click", () => showDetails(sample.title, sample.text));
    const item = document.createElement("div");
    item.className = "example-item";
    const favorite = document.createElement("button");
    favorite.type = "button";
    favorite.className = "favorite";
    favorite.setAttribute("aria-label", "收藏「" + sample.title + "」");
    favorite.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9L12 3Z"/></svg>';
    const updateStar = () => {
      const saved = favorites.has(sample.id);
      favorite.setAttribute("aria-pressed", String(saved));
    };
    updateStar();
    favorite.addEventListener("click", () => {
      if (favorites.has(sample.id)) favorites.delete(sample.id);
      else favorites.add(sample.id);
      try {
        saveSampleFavorites();
      } catch {
        // Keep the selection available for the current page.
      }
      if (selectedType === "favorites" && !favorites.has(sample.id)) {
        const next = item.nextElementSibling ?? item.previousElementSibling;
        item.remove();
        (next?.querySelector(".favorite") ?? favoritesTab).focus();
        updateEmptyState();
      } else {
        updateStar();
      }
    });
    item.append(card, favorite);
    examples.append(item);
  }
  updateEmptyState();
}

function setScreen(signedIn, moveFocus = false) {
  login.hidden = signedIn;
  workspace.hidden = !signedIn;
  showWorkspacePage();
  if (moveFocus) {
    window.scrollTo(0, 0);
    document.querySelector(signedIn ? "#home-title" : "#login-title").focus();
  }
}

function showAccount(account) {
  activeAccount = account;
  favoritesKey = account.email === demoAccount.email ? demoFavoritesKey : accountKey(account.email) + ":favorites";
  favorites = readFavorites();
  document.querySelector("#account-name").textContent = account.name;
  document.querySelector("#account-initial").textContent = Array.from(account.name)[0];
  renderExamples();
}

function updateSession(account) {
  try {
    if (account) sessionStorage.setItem(sessionKey, account === demoAccount ? "1" : account.email);
    else sessionStorage.removeItem(sessionKey);
  } catch {
    // The current page remains usable when browser storage is unavailable.
  }
  form.reset();
  hidePasswords(form);
  loginError.hidden = true;
  registrationSuccess.hidden = true;
  if (account) showAccount(account);
  setScreen(Boolean(account), true);
}

function showRegistration(open) {
  form.hidden = open;
  registerForm.hidden = !open;
  loginError.hidden = true;
  registerError.hidden = true;
  registrationSuccess.hidden = true;
  password.value = "";
  hidePasswords(form);
  document.querySelector(open ? "#register-title" : "#login-title").focus();
}

document.querySelector("#open-registration").addEventListener("click", () => showRegistration(true));
function setPasswordVisibility(toggle, visible) {
  document.getElementById(toggle.dataset.password).type = visible ? "text" : "password";
  toggle.setAttribute("aria-pressed", String(visible));
}
function hidePasswords(authForm) {
  for (const toggle of authForm.querySelectorAll("[data-password]")) setPasswordVisibility(toggle, false);
}
for (const toggle of document.querySelectorAll("[data-password]")) {
  toggle.addEventListener("click", () => {
    setPasswordVisibility(toggle, toggle.getAttribute("aria-pressed") !== "true");
  });
}
function resetRegistration() {
  registerForm.reset();
  hidePasswords(registerForm);
}
document.querySelector("#back-to-login").addEventListener("click", () => {
  resetRegistration();
  showRegistration(false);
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = registerForm.querySelector('[type="submit"]');
  if (submit.disabled) return;
  const name = document.querySelector("#register-name").value.trim();
  const address = document.querySelector("#register-email").value.trim().toLowerCase();
  const value = document.querySelector("#register-password").value;
  const confirmation = document.querySelector("#register-confirm").value;
  let error = "";
  if (!name) error = "請輸入姓名。";
  else if (!meetsPasswordRequirements(value)) error = passwordRequirements;
  else if (value !== confirmation) error = "兩次輸入的密碼不一致。";
  registerError.hidden = true;
  submit.disabled = true;
  try {
    if (!error) {
      if (address === demoAccount.email || readAccount(address)) error = "此電子郵件已註冊，請返回登入。";
      else {
        const salt = [...crypto.getRandomValues(new Uint8Array(16))];
        const verifier = await passwordVerifier(value, salt);
        if (registerForm.hidden) return;
        if (readAccount(address)) error = "此電子郵件已註冊，請返回登入。";
        else localStorage.setItem(accountKey(address), JSON.stringify({ name, email: address, salt, verifier }));
      }
    }
  } catch {
    error = "目前無法儲存本機帳號，請確認瀏覽器允許網站儲存資料。";
  } finally {
    submit.disabled = false;
  }
  if (error) {
    registerError.textContent = error;
    registerError.hidden = false;
    return;
  }
  resetRegistration();
  showRegistration(false);
  email.value = address;
  registrationSuccess.textContent = "註冊完成，請輸入密碼登入。";
  registrationSuccess.hidden = false;
  password.focus();
});

const resetDialog = document.querySelector("#reset-password");
const resetForm = document.querySelector("#reset-form");
const resetError = document.querySelector("#reset-error");
document.querySelector("#forgot-password").addEventListener("click", () => {
  document.querySelector("#reset-email").value = email.value;
  resetDialog.showModal();
});
document.querySelector("#cancel-reset").addEventListener("click", () => resetDialog.close());
resetDialog.addEventListener("close", () => {
  resetForm.reset();
  hidePasswords(resetForm);
  resetError.hidden = true;
});
resetForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = resetForm.querySelector('[type="submit"]');
  if (submit.disabled) return;
  const address = document.querySelector("#reset-email").value.trim().toLowerCase();
  const value = document.querySelector("#reset-new-password").value;
  const confirmation = document.querySelector("#reset-confirm-password").value;
  resetError.hidden = true;
  submit.disabled = true;
  try {
    if (!meetsPasswordRequirements(value)) {
      resetError.textContent = passwordRequirements;
    } else if (value !== confirmation) {
      resetError.textContent = "兩次輸入的新密碼不一致。";
    } else if (address === demoAccount.email) {
      resetError.textContent = "展示帳號的密碼固定為 demo1234。";
    } else {
      const account = readAccount(address);
      if (!account) {
        resetError.textContent = "找不到此本機帳號，請確認電子郵件。";
        resetError.hidden = false;
        return;
      }
      const salt = [...crypto.getRandomValues(new Uint8Array(16))];
      const verifier = await passwordVerifier(value, salt);
      if (!resetDialog.open) return;
      localStorage.setItem(accountKey(address), JSON.stringify({ name: account.name, email: account.email, salt, verifier }));
      resetDialog.close();
      email.value = address;
      password.value = "";
      hidePasswords(form);
      loginError.hidden = true;
      registrationSuccess.textContent = "密碼已重設，請使用新密碼登入。";
      registrationSuccess.hidden = false;
      password.focus();
      return;
    }
  } catch {
    resetError.textContent = "目前無法重設密碼，請確認瀏覽器允許網站儲存資料。";
  } finally {
    submit.disabled = false;
  }
  resetError.hidden = false;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = form.querySelector('[type="submit"]');
  if (submit.disabled) return;
  const address = email.value.trim().toLowerCase();
  const value = password.value;
  if (address === demoAccount.email && value === "demo1234") {
    updateSession(demoAccount);
    return;
  }
  submit.disabled = true;
  try {
    const account = address === demoAccount.email ? null : readAccount(address);
    if (account && await passwordVerifier(value, account.salt) === account.verifier) {
      if (!form.hidden && !login.hidden) updateSession(account);
      return;
    }
    loginError.textContent = "電子郵件或密碼有誤，請確認後再試一次。";
  } catch {
    loginError.textContent = "目前無法驗證本機帳號，請確認瀏覽器允許網站儲存資料。";
  } finally {
    submit.disabled = false;
  }
  loginError.hidden = false;
});
document.querySelector("#demo").addEventListener("click", () => updateSession(demoAccount));
document.querySelector("#logout").addEventListener("click", () => {
  tokens.open = false;
  updateSession(null);
});
document.addEventListener("click", (event) => {
  if (tokens.open && !tokens.contains(event.target)) tokens.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !tokens.open) return;
  tokens.open = false;
  tokenSummary.focus();
});
document.querySelector("#token-full-usage").addEventListener("click", () => {
  tokens.open = false;
  tokenSummary.focus();
  showDetails("Token 用量與額度", "本月累計 26,460 / 100,000 Tokens\n輸入 18,240 · 輸出 8,220\n剩餘額度 73,540 Tokens\n\n以上為示範資料。");
});
document.querySelector("#resumes-nav").onclick = () => openResumes();
for (const button of document.querySelectorAll("[data-module]")) {
  button.addEventListener("click", () => {
    const module = button.dataset.module;
    if (module === "AI 對談") {
      openChat(activeAccount.email);
      return;
    }
    const text = activeAccount.name + "\n" + activeAccount.email + "\n本機體驗帳戶";
    showDetails(module, text);
  });
}
for (const button of filters) {
  button.addEventListener("click", () => {
    if (button.dataset.filter !== undefined) selectedType = button.dataset.filter;
    else selectedCategory = button.dataset.category;
    for (const filter of filters) {
      const pressed = filter.dataset.filter === selectedType || filter.dataset.category === selectedCategory;
      filter.setAttribute("aria-pressed", String(pressed));
    }
    renderExamples();
  });
}

window.addEventListener("storage", (event) => {
  if (event.key !== favoritesKey && event.key !== null) return;
  favorites = readFavorites();
  renderExamples();
});
document.querySelector("#login-illustration").append(document.querySelector(".hero .hero-art").cloneNode(true));
renderExamples();
try {
  const address = sessionStorage.getItem(sessionKey);
  const account = address === "1" ? demoAccount : address && readAccount(address);
  if (account) showAccount(account);
  setScreen(Boolean(account));
} catch {
  setScreen(false);
}

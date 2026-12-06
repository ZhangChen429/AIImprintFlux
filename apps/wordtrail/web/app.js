"use strict";

const byId = id => document.getElementById(id);
let state = {user: "", stories: [], ai: false};
let active;
let recalling = false;
let showingTranslation = false;
let register = false;
let authIntent;
let busy = false;

async function api(path, body) {
  const response = await fetch("/api/" + path, body === undefined ? {} : {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "请求失败，请重试。");
  return data;
}

function view(section) {
  for (const key of ["studio", "library"]) {
    byId(key).hidden = key !== section;
    byId(key + "-tab").setAttribute("aria-pressed", String(key === section));
  }
  if (section === "library") renderLibrary();
}

function renderLibrary() {
  const list = byId("library-items");
  list.replaceChildren();
  if (!state.user) {
    const button = document.createElement("button");
    button.className = "outline";
    button.textContent = "登录查看你的故事";
    button.onclick = () => openAuth();
    list.append(button);
    return;
  }
  for (const story of state.stories) {
    const button = document.createElement("button");
    button.className = "library-row";
    const title = document.createElement("strong");
    title.lang = "en";
    title.textContent = story.title;
    const details = document.createElement("span");
    details.textContent = story.level + " · " + story.reviews + " 次复习";
    button.append(title, details);
    button.onclick = () => {
      showStory(story);
      view("studio");
      byId("story-title").scrollIntoView({block: "nearest"});
    };
    list.append(button);
  }
}

function paragraphs(container, text, targets = []) {
  const nodes = text.trim().split(/\n\s*\n/).map(line => {
    const p = document.createElement("p");
    for (const segment of line.split(/([a-zA-Z][a-zA-Z'’-]*)/g)) {
      if (targets.includes(segment.toLowerCase())) {
        const mark = document.createElement("mark");
        mark.textContent = segment;
        p.append(mark);
      } else {
        p.append(segment);
      }
    }
    return p;
  });
  container.replaceChildren(...nodes);
}

function renderClues(story) {
  const clues = document.createElement("div");
  clues.className = "clues";
  clues.setAttribute("aria-hidden", "true");
  for (const clue of story.clues) {
    const tile = document.createElement("span");
    tile.textContent = clue;
    clues.append(tile);
  }
  return clues;
}

function showStory(story) {
  active = story;
  recalling = false;
  showingTranslation = false;
  byId("story-title").textContent = story.title;
  byId("story-level").textContent = story.level + " · " + (story.id === "harbor" ? "示例故事" : "AI 短文");
  const cover = byId("cover");
  const caption = document.createElement("p");
  caption.className = "caption";
  caption.textContent = story.caption;
  if (story.id === "harbor") {
    const image = document.createElement("img");
    image.alt = "";
    image.onerror = () => image.replaceWith(renderClues(story));
    image.src = "/harbor.webp";
    cover.replaceChildren(image, caption);
  } else {
    cover.replaceChildren(renderClues(story), caption);
  }
  paragraphs(byId("passage"), story.passage, story.vocabulary.map(item => item.word));
  paragraphs(byId("translated"), story.translation);
  byId("vocabulary").replaceChildren(...story.vocabulary.map(item => {
    const li = document.createElement("li");
    const word = document.createElement("strong");
    word.lang = "en";
    word.textContent = item.word;
    li.append(word, item.meaning);
    return li;
  }));
  byId("review-status").textContent = "";
  updateStory();
}

function updateStory() {
  byId("review-count").textContent = "已复习 " + active.reviews + " 次";
  byId("passage").hidden = recalling;
  byId("translated").hidden = recalling || !showingTranslation;
  byId("translation").hidden = recalling;
  byId("translation").textContent = showingTranslation ? "收起译文" : "查看译文";
  byId("translation").setAttribute("aria-pressed", String(showingTranslation));
  byId("recall").textContent = recalling ? "核对原文" : "开始背诵";
  byId("recall").setAttribute("aria-pressed", String(recalling));
  byId("recall-note").hidden = !recalling;
  byId("review").hidden = !recalling;
}

async function loadState() {
  state = await api("state");
  byId("account-name").textContent = state.user;
  byId("account-button").textContent = state.user ? "退出" : "登录";
  byId("model-status").textContent = state.ai ? "" : "Ollama 尚未配置 · 可先练习示例故事";
  showStory(state.stories.find(story => story.id === active?.id) || state.stories[0]);
  if (!byId("library").hidden) renderLibrary();
}

function openAuth(intent) {
  authIntent = intent;
  register = false;
  byId("auth-form").reset();
  updateAuth();
  byId("auth-dialog").showModal();
}

function updateAuth() {
  byId("auth-title").textContent = register ? "注册 Wordtrail" : "登录 Wordtrail";
  byId("auth-submit").textContent = register ? "注册" : "登录";
  byId("switch-auth").textContent = register ? "已有账号？登录" : "还没有账号？注册";
  byId("password").autocomplete = register ? "new-password" : "current-password";
  byId("auth-error").textContent = "";
}

function countWords() {
  const words = byId("words").value.toLowerCase().split(/[ ,，\r\n\t、;；]+/).filter(Boolean);
  byId("word-count").textContent = new Set(words).size + " / 12";
}

byId("words").oninput = countWords;
byId("example").onclick = () => {
  byId("words").value = "harbor, wander, reminder, calm";
  countWords();
  byId("words").focus();
};
byId("studio-tab").onclick = () => view("studio");
byId("library-tab").onclick = () => view("library");
byId("translation").onclick = () => {
  if (!active) return;
  showingTranslation = !showingTranslation;
  updateStory();
};
byId("recall").onclick = () => {
  if (!active) return;
  recalling = !recalling;
  if (recalling) showingTranslation = false;
  byId("review-status").textContent = "";
  updateStory();
};

byId("review").onclick = async () => {
  if (!active) return;
  if (!state.user) {
    openAuth(story => {
      showStory(story);
      recalling = true;
      updateStory();
    });
    return;
  }
  const id = active.id;
  byId("review").disabled = true;
  byId("account-button").disabled = true;
  try {
    const reviewed = await api("stories/" + id + "/review", {});
    state.stories = state.stories.map(story => story.id === id ? reviewed : story);
    if (active.id === id) {
      active = reviewed;
      recalling = false;
      updateStory();
      byId("review-status").textContent = "复习进度已保存。";
    }
    if (!byId("library").hidden) renderLibrary();
  } catch (error) {
    byId("review-status").textContent = error.message;
  } finally {
    byId("review").disabled = false;
    byId("account-button").disabled = busy;
  }
};

byId("account-button").onclick = async () => {
  if (!state.user) {
    openAuth();
    return;
  }
  byId("account-button").disabled = true;
  try {
    await api("logout", {});
    await loadState();
  } catch (error) {
    byId("app-error").textContent = error.message;
  } finally {
    byId("account-button").disabled = false;
  }
};

byId("close-auth").onclick = () => byId("auth-dialog").close();
byId("switch-auth").onclick = () => {
  register = !register;
  updateAuth();
};
byId("auth-form").onsubmit = async event => {
  event.preventDefault();
  byId("auth-submit").disabled = true;
  byId("switch-auth").disabled = true;
  try {
    await api(register ? "register" : "login", Object.fromEntries(new FormData(event.currentTarget)));
    await loadState();
    if (byId("auth-dialog").open) {
      byId("auth-dialog").close();
      authIntent?.(active);
    }
  } catch (error) {
    byId("auth-error").textContent = error.message;
  } finally {
    byId("auth-submit").disabled = false;
    byId("switch-auth").disabled = false;
  }
};

byId("generate-form").onsubmit = async event => {
  event.preventDefault();
  if (busy) return;
  if (!state.user) {
    openAuth();
    return;
  }
  const values = Object.fromEntries(new FormData(event.currentTarget));
  byId("generation-error").textContent = "";
  busy = true;
  byId("generate-button").disabled = true;
  byId("account-button").disabled = true;
  byId("generate-button").textContent = "正在生成故事…";
  try {
    const story = await api("stories", values);
    state.stories.unshift(story);
    showStory(story);
    view("studio");
    byId("cover").scrollIntoView({block: "nearest"});
  } catch (error) {
    byId("generation-error").textContent = error.message;
  } finally {
    busy = false;
    byId("generate-button").disabled = false;
    byId("account-button").disabled = byId("review").disabled;
    byId("generate-button").textContent = "✦ 生成我的故事";
  }
};

loadState().catch(error => { byId("app-error").textContent = error.message; });

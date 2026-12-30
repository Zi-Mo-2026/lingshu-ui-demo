"use strict";
/* 灵枢 UI demo v0.2：简易 / 极客双模式。
   规则沿 livingmemory-mcp：首次先选模式；简易只露必须项；极客全量分组；
   危险参数标 ⚠、说清后果、二次确认；模式可随时切换且不丢数据。
   v0.2 按 ui-ux-pro-max 重构：深色模式、hash 路由（返回键可用）、
   移动端底栏 ≤5 项（极客其余进「更多」）、表单错误摘要+内联错误、
   异步按钮忙碌态、触控目标 ≥44px。详见 source/DESIGN.md。
   数据是合成演示数据，经 /api/* 存到容器 /data，接真实灵枢时换接口即可。 */

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const ICONS = {
  home: "M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  pen: "M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17zM13.5 6.5l3 3",
  search: "M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm4.5 10.5L21 21",
  check: "M4 12.5 9.5 18 20 6.5",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm8 3a8 8 0 0 1-.1 1.2l2 1.6-2 3.4-2.4-1a8 8 0 0 1-2 1.2L15 21h-4l-.5-2.6a8 8 0 0 1-2-1.2l-2.4 1-2-3.4 2-1.6A8 8 0 0 1 4 12c0-.4 0-.8.1-1.2l-2-1.6 2-3.4 2.4 1a8 8 0 0 1 2-1.2L9 3h4l.5 2.6a8 8 0 0 1 2 1.2l2.4-1 2 3.4-2 1.6c.1.4.1.8.1 1.2z",
  layers: "M12 3 3 8l9 5 9-5zM3 13l9 5 9-5",
  clock: "M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-13v5l3.5 2",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm-6 9c.6-3.2 3-5 6-5s5.4 1.8 6 5M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 15.4c1.6.7 2.7 2.2 3 4.6",
  book: "M5 4h13a1 1 0 0 1 1 1v15H6a2 2 0 0 1-2-2zm0 14a2 2 0 0 1 2-2h12",
  flame: "M12 3s5 4.6 5 9.5A5 5 0 0 1 7 12.5C7 9 9 7 10 5c.3 1.6 1 2.6 2 3.5C12.2 6.4 12 4.6 12 3z",
  calendar: "M5 6h14a1 1 0 0 1 1 1v13H4V7a1 1 0 0 1 1-1zm-1 5h16M8 3v4M16 3v4",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zm0 0v14M15 6v14",
  sprout: "M12 21v-8m0 0c0-4 3-7 8-7 0 5-3 8-8 7zm0-3c0-3.4-2.6-6-7-6 0 4.4 2.6 7 7 6z",
  wrench: "M14.5 6.5a4 4 0 0 1 5.6-3.9L17 5.7l1.3 2.6 3.1-.4a4 4 0 0 1-5.2 4.6L7 21.6a2 2 0 0 1-2.8-2.8l9.1-9.2a4 4 0 0 1 1.2-3.1z",
  list: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
  pulse: "M3 12h4l2.5-6 4 12L16 12h5",
  shield: "M12 3l7 3v6c0 4.4-3 7.4-7 9-4-1.6-7-4.6-7-9V6zM9 12l2 2 4-4",
  warn: "M12 4 2.8 20h18.4zM12 10v4.5M12 17.6h.01",
  spark: "M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0-14v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4",
  moon: "M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z",
  x: "M5 5l14 14M19 5 5 19",
  more: "M4 7h16M4 12h16M4 17h16",
};
const icon = (name, size = 19) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name] || ICONS.spark}"/></svg>`;
const brandMark = `<span class="brand-mark"><svg width="26" height="26" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M16 5v22M8 10.5c5 3.4 11 3.4 16 0M8 21.5c5-3.4 11-3.4 16 0"/></svg></span>`;

const SIMPLE_NAV = [
  { group: "常用", items: [
    ["today", "今天", "home"],
    ["write", "记一句", "pen"],
    ["search", "找记忆", "search"],
    ["pending", "待我确认", "check", "pending"],
  ]},
  { group: "我的", items: [["settings", "设置", "gear"]] },
];

const GEEK_NAV = [
  { group: "记忆", items: [
    ["today", "记忆全景", "layers"],
    ["working", "工作记忆", "clock"],
    ["episodes", "经历核对", "check"],
    ["events", "事件关系", "map"],
    ["people", "人物", "users"],
    ["notebook", "笔记", "book"],
  ]},
  { group: "检索与分析", items: [
    ["search", "查证搜索", "search"],
    ["heat", "常用与最近", "flame"],
    ["experience", "经验复盘", "sprout"],
    ["write", "写入记忆", "pen"],
    ["pending", "待确认队列", "list", "pending"],
  ]},
  { group: "系统", items: [
    ["planner", "计划日历", "calendar"],
    ["handover", "交接清单", "list"],
    ["skills", "技能与部件", "wrench"],
    ["diagnostics", "诊断", "pulse"],
    ["audit", "审计日志", "shield"],
    ["settings", "全部设置", "gear"],
  ]},
];

const TITLES = {
  today: ["今天", "先看要紧的，细节往下翻"],
  write: ["记一句", "写下来，灵枢会带着来源保存"],
  search: ["找记忆", "按原话、人物或标签找"],
  pending: ["待我确认", "拿不准的先放这儿，你点头才记"],
  settings: ["设置", "改完保存，危险项会先提醒"],
  working: ["工作记忆", "当前任务上下文"],
  episodes: ["经历核对", "原话与结论分开看"],
  events: ["事件关系", "事情之间怎么连"],
  people: ["人物", "提到谁，能查到什么"],
  notebook: ["笔记", "长文与原件"],
  heat: ["常用与最近", "热度只改顺序，不改真假"],
  experience: ["经验复盘", "哪些做法被验证过"],
  planner: ["计划日历", "到期前先核对再提醒"],
  handover: ["交接清单", "换宿主时带走什么"],
  skills: ["技能与部件", "启用状态一览"],
  diagnostics: ["诊断", "服务与资料库健康度"],
  audit: ["审计日志", "谁在什么时候改了什么"],
};

let state = null;      // {config, memories, pending, audit}
let view = "today";
let query = "";

async function api(path, options = {}) {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `请求失败（${res.status}）`), { data, status: res.status });
  return data;
}

function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2600);
}

const mode = () => state.config.mode;
const isGeek = () => mode() === "geek";

/* 主题：默认跟随系统，用户切换后记在 localStorage（纯界面偏好，不进后端） */
const SKINS = [["songjian", "松笺档案", "#f6f1e3"], ["moye", "墨夜", "#16130f"], ["terminal", "终端", "#0c1210"], ["clay", "陶土纸面", "#f5f0e8"]];
const skin = () => document.documentElement.dataset.skin || "songjian";
function setSkin(next) {
  document.documentElement.dataset.skin = next;
  localStorage.setItem("lingshu-demo-skin", next);
  render();
  toast(`已换上${SKINS.find(([k]) => k === next)[1]}皮肤`);
}
function initTheme() {
  document.documentElement.dataset.skin = localStorage.getItem("lingshu-demo-skin") || "songjian";
  const saved = localStorage.getItem("lingshu-demo-theme");
  const theme = saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.dataset.theme = theme;
}
function toggleTheme() {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("lingshu-demo-theme", next);
  render();
}
const isDark = () => document.documentElement.dataset.theme === "dark";

/* hash 路由：#/today 这类地址可分享、浏览器返回键可用 */
const ALL_VIEWS = Object.keys(TITLES);
function viewFromHash() {
  const m = location.hash.match(/^#\/([a-z]+)/);
  return m && ALL_VIEWS.includes(m[1]) ? m[1] : null;
}
function go(next, { focus = true } = {}) {
  view = next;
  if (location.hash !== `#/${next}`) history.pushState(null, "", `#/${next}`);
  render();
  if (focus) { $("#main")?.focus({ preventScroll: true }); window.scrollTo(0, 0); }
}
window.addEventListener("hashchange", () => {
  const v = viewFromHash();
  if (v && v !== view && state?.config?.mode) { view = v; render(); }
});

/* 异步忙碌态：禁用按钮 + aria-busy + 文案变化，避免重复提交和无反馈 */
async function withBusy(btn, busyText, fn) {
  if (!btn) return fn();
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.setAttribute("aria-busy", "true");
  if (busyText) btn.textContent = busyText;
  try { return await fn(); }
  finally {
    if (btn.isConnected) {
      btn.disabled = false;
      btn.removeAttribute("aria-busy");
      btn.innerHTML = original;
    }
  }
}

/* ---------------- 首次选模式 ---------------- */
function renderWizard() {
  document.body.dataset.mode = "";
  $("#app").innerHTML = `
  <div class="wizard"><div class="wizard-card">
    <div class="brand">${brandMark}<span><b>灵枢</b><small>记忆工作台 · UI demo</small></span></div>
    <h1>先选一种打开方式</h1>
    <p class="lead">两种模式看的是同一份记忆，区别只是露多少。选错没关系，之后随时能切换，记下的东西一条都不会丢。</p>
    <div class="mode-grid">
      <button class="mode-card recommended" data-choose="simple">
        <span class="badge">推荐新手</span>
        <h2>简易模式</h2>
        <p>只留每天真用得上的五件事，其余先藏起来。</p>
        <ul>
          <li>今天、记一句、找记忆、待我确认、设置</li>
          <li>设置只露必须项，推荐值直接能用</li>
          <li>危险参数根本不出现，不怕误改</li>
        </ul>
      </button>
      <button class="mode-card" data-choose="geek">
        <span class="badge amber">全量</span>
        <h2>极客模式</h2>
        <p>全部页面和全部参数，适合想看清机制的人。</p>
        <ul>
          <li>工作记忆、经历核对、事件关系、诊断、审计</li>
          <li>召回预算、热度、证据级别全可调</li>
          <li>危险参数标 ⚠，改前说清后果并二次确认</li>
        </ul>
      </button>
    </div>
    <p class="wizard-foot">演示数据是合成的，不接你的真实资料库。模式选择会存到容器数据卷，重启不丢。</p>
  </div></div>`;
  document.querySelectorAll("[data-choose]").forEach((b) =>
    b.addEventListener("click", () => withBusy(b, "正在进入…", async () => {
      try {
        const r = await api("/api/config", { method: "POST", body: JSON.stringify({ config: { mode: b.dataset.choose } }) });
        state.config = r.config;
        go("today", { focus: false });
        toast(b.dataset.choose === "simple" ? "已进入简易模式，之后可随时切换" : "已进入极客模式，危险参数都有提醒");
      } catch (e) { toast(e.message); }
    })));
}

/* ---------------- 框架 ---------------- */
function navItem([key, label, ic, badge]) {
  return `<button class="nav-item ${view === key ? "active" : ""}" data-view="${key}" ${view === key ? 'aria-current="page"' : ""}>
      ${icon(ic)}<span>${esc(label)}</span>
      ${badge === "pending" && state.pending.length ? `<span class="count" aria-label="${state.pending.length} 条待确认">${state.pending.length}</span>` : ""}
    </button>`;
}
function navHtml() {
  const groups = isGeek() ? GEEK_NAV : SIMPLE_NAV;
  return `<div class="nav-full">${groups.map((g) => `
    <p class="nav-label">${esc(g.group)}</p>
    <nav aria-label="${esc(g.group)}">${g.items.map(navItem).join("")}</nav>`).join("")}</div>`;
}
/* 移动端底栏 ≤5 项（ui-ux-pro-max 导航规则）：极客其余页面进「更多」抽屉 */
function mobileNavHtml() {
  const items = isGeek()
    ? [["today", "全景", "layers"], ["search", "查证", "search"], ["pending", "待确认", "list", "pending"], ["settings", "设置", "gear"]]
    : [["today", "今天", "home"], ["write", "记一句", "pen"], ["search", "找记忆", "search"], ["pending", "待确认", "check", "pending"], ["settings", "设置", "gear"]];
  const moreActive = isGeek() && !items.some(([k]) => k === view);
  return `<nav class="nav-mobile" aria-label="主导航">${items.map(navItem).join("")}
    ${isGeek() ? `<button class="nav-item ${moreActive ? "active" : ""}" id="nav-more" aria-haspopup="dialog">${icon("more")}<span>更多</span></button>` : ""}
  </nav>`;
}
function openMoreNav() {
  const d = showDialog(`
    <h2 id="dialog-title">全部页面</h2>
    <div class="more-nav">${GEEK_NAV.map((g) => `
      <p class="nav-label">${esc(g.group)}</p>
      <nav aria-label="${esc(g.group)}">${g.items.map(navItem).join("")}</nav>`).join("")}
      <p class="nav-label">外观与模式</p>
      <div class="actions" style="margin-top:4px">
        <button class="btn" id="more-theme">${icon(isDark() ? "sun" : "moon", 17)} ${isDark() ? "浅色" : "深色"}模式</button>
        <button class="btn" id="more-simple">切到简易模式</button>
      </div>
    </div>`);
  d.querySelectorAll("[data-view]").forEach((b) =>
    b.addEventListener("click", () => { d.close(); go(b.dataset.view); }));
  $("#more-theme").addEventListener("click", () => { d.close(); toggleTheme(); });
  $("#more-simple").addEventListener("click", () => { d.close(); switchMode("simple"); });
}

function render() {
  if (!state.config.mode) return renderWizard();
  document.body.dataset.mode = mode();
  document.title = `${(TITLES[view] || TITLES.today)[0]} · 灵枢记忆工作台（UI demo）`;
  const [title, sub] = TITLES[view] || TITLES.today;
  const geekTitle = isGeek() && view === "today" ? "记忆全景" : title;
  const bannerHidden = sessionStorage.getItem("lingshu-demo-banner") === "hidden";
  $("#app").innerHTML = `
  <div class="shell">
    <aside class="rail">
      <div class="brand">${brandMark}<span><b>灵枢</b><small>${isGeek() ? "极客模式" : "简易模式"} · 本地演示</small></span></div>
      ${navHtml()}
      ${mobileNavHtml()}
      <div class="rail-foot">
        <div class="mode-switch" role="group" aria-label="切换模式">
          <button data-mode="simple" class="${!isGeek() ? "active" : ""}" aria-pressed="${!isGeek()}">简易</button>
          <button data-mode="geek" class="${isGeek() ? "active" : ""}" aria-pressed="${isGeek()}">极客</button>
        </div>
        <div class="theme-row"><span>皮肤</span>
          <button class="theme-btn" id="skin-cycle" aria-label="切换皮肤，当前${SKINS.find(([k]) => k === skin())[1]}">${SKINS.find(([k]) => k === skin())[1]}</button>
        </div>
        <div class="theme-row"><span>外观</span>
          <button class="theme-btn" id="theme-toggle" aria-label="切换到${isDark() ? "浅色" : "深色"}模式">${icon(isDark() ? "sun" : "moon", 17)} ${isDark() ? "浅色" : "深色"}</button>
        </div>
        <p class="rail-note">切换不丢数据。简易模式藏起的参数，极客模式里都还在。</p>
      </div>
    </aside>
    <div class="main-wrap">
      <header class="topbar">
        <div><h1>${esc(geekTitle)}</h1><div class="sub">${esc(sub)}</div></div>
        <label class="searchbox">${icon("search", 17)}
          <input id="global-search" type="text" enterkeyhint="search" placeholder="搜索原话、人物或标签" value="${esc(query)}" maxlength="256" aria-label="搜索记忆">
          <kbd>/</kbd>
        </label>
      </header>
      <main id="main" tabindex="-1">
        ${bannerHidden ? "" : `<div class="demo-banner">${icon("warn", 18)}<span><b>UI demo。</b>合成演示数据，未接真实灵枢资料库；演示内容只存这台机器的 Docker 数据卷。</span>
          <button id="banner-close" aria-label="关闭演示提示">${icon("x", 16)}</button></div>`}
        <div id="page"></div>
      </main>
    </div>
  </div>`;

  document.querySelectorAll("[data-view]").forEach((b) =>
    b.addEventListener("click", () => go(b.dataset.view)));
  document.querySelectorAll("[data-mode]").forEach((b) =>
    b.addEventListener("click", () => switchMode(b.dataset.mode, b)));
  $("#nav-more")?.addEventListener("click", openMoreNav);
  $("#theme-toggle")?.addEventListener("click", toggleTheme);
  $("#skin-cycle")?.addEventListener("click", () => {
    const i = SKINS.findIndex(([k]) => k === skin());
    setSkin(SKINS[(i + 1) % SKINS.length][0]);
  });
  $("#banner-close")?.addEventListener("click", () => {
    sessionStorage.setItem("lingshu-demo-banner", "hidden");
    render();
  });
  const gs = $("#global-search");
  gs.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { query = gs.value.trim(); go("search", { focus: false }); }
  });
  PAGES[view] ? PAGES[view]() : PAGES.today();
}

async function switchMode(next, btn) {
  if (next === mode()) return;
  return withBusy(btn, null, async () => {
    try {
      const r = await api("/api/config", { method: "POST", body: JSON.stringify({ config: { mode: next } }) });
      state.config = r.config;
      if (next === "simple" && !SIMPLE_NAV.flatMap((g) => g.items.map((i) => i[0])).includes(view)) {
        view = "today";
        history.replaceState(null, "", "#/today");
      }
      render();
      toast(next === "simple" ? "已切到简易模式，参数都还在" : "已切到极客模式，全部页面已展开");
    } catch (e) { toast(e.message); }
  });
}

document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
    e.preventDefault();
    $("#global-search")?.focus();
  }
});

/* ---------------- 记忆卡片 ---------------- */
function memoryCard(m) {
  return `<article class="memory">
    <h3><button class="memory-title" data-memory="${esc(m.id)}" aria-label="查看记忆：${esc(m.title)}">${esc(m.title)}</button></h3>
    <p>${esc(m.body)}</p>
    <div class="meta">
      <span>${esc(m.when)}</span>
      <span class="${m.trust === "已核对" ? "trust-ok" : "trust-wait"}">${esc(m.trust)}</span>
      <span>来源：${esc(m.source)}</span>
      ${(m.people || []).map((p) => `<span class="tag">${esc(p)}</span>`).join("")}
      ${(m.tags || []).map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}
    </div>
  </article>`;
}
function bindMemoryCards() {
  document.querySelectorAll("[data-memory]").forEach((el) =>
    el.addEventListener("click", () => {
      const m = state.memories.find((x) => x.id === el.dataset.memory);
      if (!m) return;
      showDialog(`
        <h2 id="dialog-title">${esc(m.title)}</h2>
        <p>${esc(m.body)}</p>
        <dl class="kv">
          <dt>时间</dt><dd>${esc(m.when)}</dd>
          <dt>可信状态</dt><dd class="${m.trust === "已核对" ? "trust-ok" : "trust-wait"}">${esc(m.trust)}</dd>
          <dt>来源</dt><dd>${esc(m.source)}</dd>
          <dt>人物</dt><dd>${esc((m.people || []).join("、") || "—")}</dd>
          <dt>标签</dt><dd>${esc((m.tags || []).join("、") || "—")}</dd>
        </dl>
        <p class="small muted">极客模式里这里还会展开证据链、版本历史和调阅记录；简易模式只给结论和来源。</p>
        <div class="actions"><button class="btn primary" data-close>知道了</button></div>`);
    }));
}

function showDialog(html) {
  const d = $("#dialog");
  d.innerHTML = `<button class="dialog-close" data-close aria-label="关闭对话框">${icon("x", 18)}</button>` + html;
  d.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => d.close()));
  if (!d.open) d.showModal();
  return d;
}

/* ---------------- 页面 ---------------- */
const PAGES = {
  today() {
    const el = $("#page");
    const stats = isGeek()
      ? `<div class="grid cols-3">
           <div class="card"><div class="stat-num">${state.memories.length}</div><div class="muted">条记忆（演示）</div><p class="small muted">含待复核 ${state.memories.filter((m) => m.trust !== "已核对").length} 条</p></div>
           <div class="card"><div class="stat-num">${state.pending.length}</div><div class="muted">条待确认</div><p class="small muted">确认前不进长期记忆</p></div>
           <div class="card"><div class="stat-num">${state.config.recall_budget}</div><div class="muted">召回预算（字）</div><p class="small muted">证据级别：${{ loose: "宽松", standard: "标准", strict: "严格" }[state.config.evidence_level]}</p></div>
         </div>`
      : `<div class="grid cols-3">
           <div class="card"><div class="stat-num">正常</div><div class="muted">记忆状态</div><p class="small muted">保存在这台机器上，没有上传</p></div>
           <div class="card"><div class="stat-num ${state.pending.length ? "accent" : ""}">${state.pending.length}</div><div class="muted">件事等你确认</div><p class="small muted">你点头之后才会记住</p></div>
           <div class="card"><div class="stat-num">${state.memories.length}</div><div class="muted">条已记住</div><p class="small muted">点任意一条能看来源</p></div>
         </div>`;
    const pendingFirst = state.pending.length > 0;
    el.innerHTML = `
      <section class="card status-strip" aria-label="当前状态">
        <div class="grow">
          <h2>${pendingFirst ? `有 ${state.pending.length} 件事等你确认` : "记忆状态正常"}</h2>
          <p>${pendingFirst ? "拿不准的先放着，你点头之后才会记进长期记忆。" : "保存在这台机器上，没有上传。想记点什么，随手写一句就行。"}</p>
        </div>
        <button class="btn primary" data-go="${pendingFirst ? "pending" : "write"}">${icon(pendingFirst ? "check" : "pen", 18)} ${pendingFirst ? "去确认" : "记一句"}</button>
        ${pendingFirst ? `<button class="btn" data-go="write">${icon("pen", 18)} 记一句</button>` : ""}
      </section>
      <div style="margin-top:16px">${stats}</div>
      <h2 class="section-title">最近记住的 <span class="muted">新的在上面，点标题看来源</span></h2>
      ${state.memories.length ? state.memories.map(memoryCard).join("") : `<div class="empty"><b>还没有记忆</b>写下第一条，之后这里会按时间摆出来。<br><button class="btn primary" data-go="write">记一句</button></div>`}`;
    el.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
    bindMemoryCards();
  },

  write() {
    $("#page").innerHTML = `
      <form id="write-form" class="card" novalidate>
        <h2>记一句</h2>
        <p class="muted small">像跟人说话一样写就行。人物和标签可不填，之后能补。</p>
        <div id="write-error"></div>
        <div class="field"><label class="flabel" for="w-title">一句话标题</label>
          <input id="w-title" type="text" enterkeyhint="next" maxlength="80" placeholder="例：周五和阿青对活动海报" required aria-describedby="w-title-error">
          <p class="field-error" id="w-title-error" hidden>标题要写，一句话就行。</p></div>
        <div class="field"><label class="flabel" for="w-body">内容<span class="hint">把原话或事实写清，灵枢会带着来源保存，不会自己改写成结论。</span></label>
          <textarea id="w-body" maxlength="2000" placeholder="例：阿青说海报初稿好了，下一步只看配色和字号。" required aria-describedby="w-body-error"></textarea>
          <p class="field-error" id="w-body-error" hidden>内容要写，把原话或事实写清。</p></div>
        <div class="grid cols-2">
          <div class="field"><label class="flabel" for="w-people">提到的人（可选）</label>
            <input id="w-people" type="text" enterkeyhint="next" placeholder="多人用逗号分开"></div>
          <div class="field"><label class="flabel" for="w-tags">标签（可选）</label>
            <input id="w-tags" type="text" enterkeyhint="done" placeholder="例：活动，设计"></div>
        </div>
        <div class="actions"><button class="btn primary" type="submit" id="w-submit">${icon("pen", 17)} 记住</button></div>
      </form>`;
    $("#write-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fields = [["w-title", "标题"], ["w-body", "内容"]];
      const missing = fields.filter(([id]) => !$("#" + id).value.trim());
      fields.forEach(([id]) => {
        const bad = missing.some(([m]) => m === id);
        $("#" + id).setAttribute("aria-invalid", bad ? "true" : "false");
        $("#" + id + "-error").hidden = !bad;
      });
      if (missing.length) {
        $("#write-error").innerHTML = `<div class="error-box" role="alert" tabindex="-1" id="write-error-box">
          <b>还差 ${missing.length} 项没写，输入都保留着。</b>
          <ul>${missing.map(([id, label]) => `<li><a href="#${id}" data-focus-field="${id}">${label}要写</a></li>`).join("")}</ul></div>`;
        document.querySelectorAll("[data-focus-field]").forEach((a) =>
          a.addEventListener("click", (ev) => { ev.preventDefault(); $("#" + a.dataset.focusField).focus(); }));
        $("#write-error-box").focus();
        return;
      }
      $("#write-error").innerHTML = "";
      const split = (v) => v.split(/[,，、]/).map((s) => s.trim()).filter(Boolean);
      await withBusy($("#w-submit"), "正在记住…", async () => {
        try {
          const r = await api("/api/memories", { method: "POST", body: JSON.stringify({
            title: $("#w-title").value, body: $("#w-body").value,
            people: split($("#w-people").value), tags: split($("#w-tags").value),
          })});
          state.memories = [r.memory, ...state.memories];
          go("today", { focus: false }); toast("记住了，来源标为本人记录");
        } catch (err) {
          $("#write-error").innerHTML = `<div class="error-box" role="alert" tabindex="-1" id="write-error-box"><b>没记住，输入都保留着。</b> ${esc(err.message)}</div>`;
          $("#write-error-box").focus();
        }
      });
    });
  },

  search() {
    const q = query.toLowerCase();
    const hits = state.memories.filter((m) =>
      !q || [m.title, m.body, m.source, ...(m.people || []), ...(m.tags || [])].join(" ").toLowerCase().includes(q));
    $("#page").innerHTML = `
      <form id="search-form" class="card">
        <label class="flabel" for="s-q">搜原话、人物或标签</label>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><input id="s-q" type="text" enterkeyhint="search" value="${esc(query)}" placeholder="例：阿青 / 番茄 / 读书会" maxlength="256" style="flex:1;min-width:200px">
        <button class="btn primary" type="submit" style="flex:none">${icon("search", 17)} 搜索</button>
        ${query ? `<button class="btn" type="button" id="s-clear" style="flex:none">清除</button>` : ""}</div>
        ${isGeek() ? `<p class="small muted" style="margin:10px 0 0">极客口径：召回预算 ${state.config.recall_budget} 字 · 证据级别 ${esc(state.config.evidence_level)} · 联想 ${state.config.association_hops} 跳。结果带来源与可信状态，不把待复核说成事实。</p>` : ""}
      </form>
      <h2 class="section-title" aria-live="polite">${q ? `「${esc(query)}」找到 ${hits.length} 条` : "全部记忆"}</h2>
      ${hits.length ? hits.map(memoryCard).join("") : `<div class="empty"><b>没找到</b>换个词试试，或把这件事记下来。<br><button class="btn" data-go="write">记一句</button></div>`}`;
    $("#search-form").addEventListener("submit", (e) => { e.preventDefault(); query = $("#s-q").value.trim(); render(); });
    $("#s-q").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.isComposing || e.keyCode === 229)) e.preventDefault(); });
    document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
    $("#s-clear")?.addEventListener("click", () => { query = ""; render(); $("#s-q")?.focus(); });
    bindMemoryCards();
  },

  pending() {
    $("#page").innerHTML = state.pending.length
      ? state.pending.map((p) => `
        <article class="card" style="margin-bottom:14px">
          <div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap">
            <h2 style="flex:1">${esc(p.title)}</h2>
            <span class="badge ${p.risk === "中" ? "amber" : ""}">风险 ${esc(p.risk)}</span>
          </div>
          <p>${esc(p.body)}</p>
          <p class="small muted">依据：${esc(p.evidence)}</p>
          <div class="actions">
            <button class="btn" data-decide="approve" data-id="${esc(p.id)}">${icon("check", 17)} 是的，记住</button>
            <button class="btn" data-decide="reject" data-id="${esc(p.id)}">不是，别记</button>
          </div>
        </article>`).join("")
      : `<div class="empty"><b>都处理完了</b>新的拿不准事项会出现在这里，不会偷偷记下。<br><button class="btn" data-go="today">回今天看看</button></div>`;
    document.querySelectorAll("[data-decide]").forEach((b) =>
      b.addEventListener("click", () => withBusy(b, "处理中…", async () => {
        try {
          const r = await api("/api/pending/decide", { method: "POST", body: JSON.stringify({ id: b.dataset.id, decision: b.dataset.decide }) });
          state.pending = r.pending; state.memories = r.memories;
          render(); toast(b.dataset.decide === "approve" ? "已记住" : "已丢弃，不会再提");
        } catch (e) { toast(e.message); }
      })));
    document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
  },

  settings() { isGeek() ? geekSettings() : simpleSettings(); },
};

/* 极客专属页：同一套卡片骨架，内容为演示数据 */
const GEEK_PAGES = {
  working: () => tableCard("当前工作记忆", ["事项", "状态", "来源"], [
    ["活动海报配色", "进行中", "对话原话"], ["读书会场地确认", "等确认", "对话原话"], ["旅行清单整理", "待核", "生成记录"],
  ], "工作记忆只影响当前任务，不自动升格为长期事实。"),
  episodes: () => tableCard("经历核对", ["结论", "原话依据", "状态"], [
    ["海报初稿已完成", "「初稿好了」", "已核对"], ["场地已订好", "无预订回执", "待复核"], ["番茄已浇水", "本人记录", "已核对"],
  ], "结论和原话分开摆，缺证据就标待复核，不装确定。"),
  events: () => tableCard("事件关系", ["事件", "关联", "关系"], [
    ["海报初稿", "活动报名", "前置"], ["读书会选书", "场地确认", "后续"], ["阳台番茄", "浇水提醒", "相关"],
  ], "关联只是线索，不等于因果，也不等于双方互认。"),
  people: () => tableCard("人物", ["人物", "已知背景", "可见范围"], [
    ["阿青", "活动海报搭档（示例人物）", "共同计划"], ["小舟", "读书会成员（示例人物）", "活动范围"], ["陈老师", "读书会嘉宾（示例人物）", "待确认"],
  ], "人物背景按授权范围展示，简易模式不露这一页。"),
  notebook: () => tableCard("笔记与原件", ["标题", "类型", "大小"], [
    ["读书会选书笔记", "文档", "演示"], ["活动海报源文件", "链接", "演示"], ["旅行清单", "Markdown", "演示"],
  ], "原件保留出处，摘要不替代原文。"),
  heat: () => `<div class="card"><h2>常用与最近</h2><p class="muted small">热度只决定排序，不决定真假。半衰期当前 ${state.config.heat_half_life_days} 天。</p>
    ${state.memories.map((m, i) => `<div style="display:grid;grid-template-columns:1fr 140px 44px;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--color-border-soft)">
      <span>${esc(m.title)}</span><span class="bar ${i ? "amber" : ""}"><i style="width:${Math.max(18, 92 - i * 22)}%"></i></span><span class="muted">${Math.max(18, 92 - i * 22)}</span></div>`).join("")}</div>`,
  experience: () => tableCard("经验复盘", ["做法", "验证", "结论"], [
    ["危险参数二次确认", "双模式向导实测", "保留"], ["合成数据标演示", "本 demo", "保留"], ["无证据标待复核", "经历核对", "保留"],
  ], "经验要带验证记录，口号不算经验。"),
  planner: () => tableCard("计划日历", ["事项", "时间", "提醒前核对"], [
    ["读书会", "下周三晚", "先查最新说法"], ["给番茄施肥", "周六上午", "看天气再提醒"],
  ], "提醒发出前会再核对有没有取消或改期。"),
  handover: () => tableCard("交接清单", ["带走", "不带走", "说明"], [
    ["记忆与来源", "演示数据", "换宿主先备份"], ["配置", "密钥明文", "密钥走安全保管"],
  ], "交接是复制加核对，不是搬空原库。"),
  skills: () => tableCard("技能与部件", ["部件", "状态", "模式可见"], [
    ["日记", "启用（演示）", "简易+极客"], ["联系人", "启用（演示）", "极客"], ["主动联想", `${state.config.association_hops} 跳`, "极客"],
  ], "部件开关在全部设置里，简易模式只露自动记录与提醒。"),
  diagnostics: () => `<div class="card"><h2>诊断</h2>
    <dl class="kv">
      <dt>服务</dt><dd>lingshu-ui-demo 0.2.3（演示服务，非灵枢本体）</dd>
      <dt>资料库路径</dt><dd><code>${esc(state.config.library_path)}</code></dd>
      <dt>监听</dt><dd><code>${esc(state.config.listen_host)}:${state.config.listen_port}</code>（容器内；对外由 Docker 映射决定）</dd>
      <dt>授权范围</dt><dd>${esc({ local: "仅本机", lan: "局域网", readonly: "只读分享" }[state.config.access_scope])}</dd>
      <dt>健康检查</dt><dd><code>GET /healthz</code></dd>
    </dl>
    <div class="actions"><button class="btn" id="diag-check">${icon("pulse", 17)} 现在检查</button></div>
    <div id="diag-out"></div></div>`,
  audit: () => tableCard("审计日志", ["时间", "动作", "详情"],
    (state.audit || []).slice().reverse().map((a) => [a.at, a.action, a.detail]),
    "配置变更、确认与写入都留痕。演示日志存在数据卷里。"),
};
function tableCard(title, heads, rows, note) {
  return `<div class="card"><h2>${esc(title)}</h2>
    ${rows.length ? `<div class="table-wrap"><table><thead><tr>${heads.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
      : `<div class="empty"><b>暂无记录</b></div>`}
    <p class="small muted" style="margin:12px 0 0">${esc(note)}</p></div>`;
}
for (const [key, fn] of Object.entries(GEEK_PAGES)) {
  PAGES[key] = () => {
    $("#page").innerHTML = fn();
    if (key === "diagnostics") {
      $("#diag-check")?.addEventListener("click", (e) => withBusy(e.currentTarget, "检查中…", async () => {
        try {
          const r = await api("/healthz");
          $("#diag-out").innerHTML = `<div class="ok-box" role="status">服务正常：${esc(r.service)} ${esc(r.version)}</div>`;
        } catch (err) {
          $("#diag-out").innerHTML = `<div class="error-box" role="alert">检查失败：${esc(err.message)}</div>`;
        }
      }));
    }
  };
}

/* ---------------- 设置：简易 ---------------- */
/* Switch 拨即生效，不进保存表单（kd-ui EP25） */
function bindInstantSwitches(pairs, msgSel) {
  pairs.forEach(([id, key, label]) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("change", async () => {
      const want = el.checked;
      el.disabled = true;
      try {
        const r = await api("/api/config", { method: "POST", body: JSON.stringify({ config: { [key]: want } }) });
        state.config = r.config;
        toast(`${label}已${want ? "打开" : "关闭"}`);
      } catch (e) {
        el.checked = !want;
        toast(e.message);
      } finally { el.disabled = false; }
    });
  });
}

function switchRow(id, label, hint, checked) {
  return `<div class="switch-row"><div class="grow"><b>${esc(label)}</b><div class="small muted">${esc(hint)}</div></div>
    <label class="switch"><input type="checkbox" id="${id}" ${checked ? "checked" : ""} aria-label="${esc(label)}"><span class="track"></span></label></div>`;
}

/* 外观与模式：移动端底栏放不下切换入口，设置页里补齐 */
function appearanceCard() {
  return `<div class="card" style="margin-top:16px">
    <h2>外观与模式</h2>
    <div class="switch-row"><div class="grow"><b>深色模式</b><div class="small muted">默认跟随系统，手动切换后记住你的选择</div></div>
      <button class="btn" id="appearance-theme">${icon(isDark() ? "sun" : "moon", 17)} 切到${isDark() ? "浅色" : "深色"}</button></div>
    <div class="switch-row"><div class="grow"><b>皮肤</b><div class="small muted">松笺档案 / 墨夜 / 终端 / 陶土纸面，换皮不丢数据</div>
      <div class="skin-row" role="group" aria-label="选择皮肤">${SKINS.map(([k, label, dot]) =>
        `<button class="skin-btn" data-skin-pick="${k}" aria-pressed="${skin() === k}"><span class="skin-dot" style="background:${dot}"></span>${label}</button>`).join("")}</div></div></div>
    <div class="switch-row"><div class="grow"><b>当前模式</b><div class="small muted">${isGeek() ? "极客模式：全部页面与参数" : "简易模式：只露必须项"}，切换不丢数据</div></div>
      <button class="btn" id="appearance-mode">切到${isGeek() ? "简易" : "极客"}模式</button></div>
  </div>`;
}
function bindAppearanceCard() {
  $("#appearance-theme")?.addEventListener("click", toggleTheme);
  document.querySelectorAll("[data-skin-pick]").forEach((b) =>
    b.addEventListener("click", () => { if (b.dataset.skinPick !== skin()) setSkin(b.dataset.skinPick); }));
  $("#appearance-mode")?.addEventListener("click", (e) => switchMode(isGeek() ? "simple" : "geek", e.currentTarget));
}

function simpleSettings() {
  const c = state.config;
  $("#page").innerHTML = `
    <div class="card">
      <h2>常用设置</h2>
      <p class="muted small">只露必须项，推荐值直接能用。路径、端口、授权这类改错会打不开页面的参数，简易模式里不出现。</p>
      ${switchRow("s-auto", "自动记录", "对话里的重要事项先放待确认，你点头才记", c.auto_record)}
      ${switchRow("s-remind", "到期提醒", "提醒前会再核对有没有取消或改期", c.reminders)}
      <div id="settings-msg"></div>
      <div class="actions">
        <button class="btn" id="s-export">导出配置备份</button>
        <button class="btn ghost" id="s-geek">需要全部参数？切到极客模式</button>
      </div>
    </div>
    ${appearanceCard()}
    <div class="card" style="margin-top:16px">
      <h2>数据在哪</h2>
      <p class="muted">演示数据存在这台机器的 Docker 数据卷里，不上传。删容器不会删数据卷；想彻底清掉，部署说明里有命令。</p>
    </div>`;
  bindInstantSwitches([["s-auto", "auto_record", "自动记录"], ["s-remind", "reminders", "到期提醒"]], "#settings-msg");
  $("#s-export").addEventListener("click", exportConfig);
  $("#s-geek").addEventListener("click", (e) => switchMode("geek", e.currentTarget));
  bindAppearanceCard();
}

/* ---------------- 设置：极客 ---------------- */
function dangerField(id, label, consequence, control) {
  return `<div class="danger-field">
    <div class="warn">${icon("warn", 18)} 危险参数：${esc(label)}</div>
    <p>${esc(consequence)}</p>
    ${control}
  </div>`;
}

function geekSettings() {
  const c = state.config;
  $("#page").innerHTML = `
  <form id="geek-form">
    <div class="card">
      <h2>存储与访问</h2>
      <p class="muted small">带 ⚠ 的改错会读到空库、打不开页面或扩大可见范围。保存时要二次确认，服务端也会再校验，坏配置写不进去；旧配置自动留备份。</p>
      ${dangerField("g-path", "资料库路径", "改错会打开一个空库，看起来像记忆全丢了。确认新路径里真有资料库再改。",
        `<input id="g-path" type="text" value="${esc(c.library_path)}">`)}
      ${dangerField("g-host", "监听地址", "0.0.0.0 表示局域网里的人也能打开这个页面。只自己用就保持 127.0.0.1，并靠 Docker 端口映射控制对外范围。",
        `<select id="g-host"><option value="127.0.0.1" ${c.listen_host === "127.0.0.1" ? "selected" : ""}>127.0.0.1（只本机，推荐）</option>
         <option value="0.0.0.0" ${c.listen_host === "0.0.0.0" ? "selected" : ""}>0.0.0.0（局域网可达）</option></select>`)}
      ${dangerField("g-port", "监听端口", "改完必须同步改 docker-compose 的端口映射，不然页面打不开。演示服务实际端口由容器环境变量决定，这里改的是配置记录。",
        `<input id="g-port" type="text" inputmode="numeric" pattern="[0-9]*" enterkeyhint="next" value="${c.listen_port}">`)}
      ${dangerField("g-scope", "授权范围", "扩大范围等于让更多人或程序能读记忆。只读分享也不能撤回已经看过的内容。",
        `<select id="g-scope">
           <option value="local" ${c.access_scope === "local" ? "selected" : ""}>仅本机</option>
           <option value="lan" ${c.access_scope === "lan" ? "selected" : ""}>局域网</option>
           <option value="readonly" ${c.access_scope === "readonly" ? "selected" : ""}>只读分享</option>
         </select>`)}
    </div>

    <div class="card" style="margin-top:16px">
      <h2>召回与证据</h2>
      <div class="grid cols-2">
        <div class="field"><label class="flabel" for="g-budget">召回预算（字）<span class="hint">500–32000。太小漏召回，太大每轮烧上下文。</span></label>
          <input id="g-budget" type="text" inputmode="numeric" pattern="[0-9]*" enterkeyhint="next" value="${c.recall_budget}"></div>
        <div class="field"><label class="flabel" for="g-half">热度半衰期（天）<span class="hint">1–365。只影响排序，不影响真假。</span></label>
          <input id="g-half" type="text" inputmode="numeric" pattern="[0-9]*" enterkeyhint="next" value="${c.heat_half_life_days}"></div>
        <div class="field"><label class="flabel" for="g-evidence">证据核验级别</label>
          <select id="g-evidence">
            <option value="loose" ${c.evidence_level === "loose" ? "selected" : ""}>宽松</option>
            <option value="standard" ${c.evidence_level === "standard" ? "selected" : ""}>标准（推荐）</option>
            <option value="strict" ${c.evidence_level === "strict" ? "selected" : ""}>严格</option>
          </select></div>
        <div class="field"><label class="flabel" for="g-hops">主动联想跳数<span class="hint">0 = 关。跳数越大越容易想起相关的，也越容易带偏。</span></label>
          <select id="g-hops">${[0, 1, 2, 3].map((n) => `<option value="${n}" ${c.association_hops === n ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      </div>
      ${switchRow("g-auto", "自动记录", "重要事项先入待确认队列", c.auto_record)}
      ${switchRow("g-remind", "到期提醒", "提醒前复核取消与改期", c.reminders)}
      <div id="settings-msg"></div>
      <div class="actions">
        <button class="btn primary" type="submit" id="g-save">保存全部设置</button>
        <button class="btn" type="button" id="g-export">导出配置备份</button>
      </div>
    </div>

    ${appearanceCard()}
    <div class="card danger-zone" style="margin-top:16px">
      <h2>危险区</h2>
      <p class="muted">清空演示数据会回到首次打开状态（重新选模式、恢复合成数据）。真实资料库不在这个 demo 里，不受影响。</p>
      <div class="actions"><button class="btn danger" type="button" id="g-reset">清空演示数据…</button></div>
    </div>
  </form>`;

  bindInstantSwitches([["g-auto", "auto_record", "自动记录"], ["g-remind", "reminders", "到期提醒"]], "#settings-msg");
  $("#geek-form").addEventListener("submit", (e) => {
    e.preventDefault();
    withBusy($("#g-save"), "保存中…", () => saveConfig({
      library_path: $("#g-path").value.trim(),
      listen_host: $("#g-host").value,
      listen_port: Number($("#g-port").value),
      access_scope: $("#g-scope").value,
      recall_budget: Number($("#g-budget").value),
      heat_half_life_days: Number($("#g-half").value),
      evidence_level: $("#g-evidence").value,
      association_hops: Number($("#g-hops").value),
    }, "#settings-msg"));
  });
  bindAppearanceCard();
  $("#g-export").addEventListener("click", exportConfig);
  $("#g-reset").addEventListener("click", () => {
    const d = showDialog(`
      <h2 id="dialog-title">清空演示数据？</h2>
      <p>会删掉你在这个 demo 里记的内容和模式选择，回到首次打开。输入 <code>RESET</code> 确认。</p>
      <input id="reset-word" type="text" autocomplete="off" placeholder="RESET" enterkeyhint="done">
      <p class="small muted" id="reset-hint">输入 RESET 后，「确认清空」按钮才会可用。</p>
      <div class="actions">
        <button class="btn danger" id="reset-yes" disabled aria-describedby="reset-hint">确认清空</button>
        <button class="btn" data-close>取消</button>
      </div>`);
    $("#reset-word").addEventListener("input", (e) => { $("#reset-yes").disabled = e.target.value !== "RESET"; });
    $("#reset-yes").addEventListener("click", (e) => withBusy(e.currentTarget, "清空中…", async () => {
      try {
        state = await api("/api/reset", { method: "POST", body: JSON.stringify({ confirm: "RESET" }) });
        d.close(); history.replaceState(null, "", "#/today"); view = "today"; render(); toast("演示数据已清空");
      } catch (err) { toast(err.message); }
    }));
  });
}

const DANGER_LABELS = { library_path: "资料库路径", listen_host: "监听地址", listen_port: "监听端口", access_scope: "授权范围" };

async function saveConfig(patch, msgSel, confirmDanger = false) {
  const msg = $(msgSel);
  try {
    const r = await api("/api/config", { method: "POST", body: JSON.stringify({ config: patch, confirm_danger: confirmDanger }) });
    state.config = r.config;
    if (msg) msg.innerHTML = `<div class="ok-box" role="status">已保存。旧配置留了备份，改错能回退。</div>`;
    toast("设置已保存");
    return true;
  } catch (e) {
    if (e.status === 409 && e.data.danger_fields) {
      const fields = e.data.danger_fields.map((f) => DANGER_LABELS[f] || f).join("、");
      const d = showDialog(`
        <h2 id="dialog-title">确认修改危险参数？</h2>
        <p>这次会改：<b>${esc(fields)}</b>。</p>
        <p class="muted">改错的典型后果：打开空库像记忆全丢、页面打不开、或让局域网里的人也能看。确认你知道自己在改什么。</p>
        <label style="display:flex;gap:9px;align-items:flex-start"><input type="checkbox" id="danger-ack" style="margin-top:4px">
          <span>我知道后果，资料库路径和端口映射都对得上</span></label>
        <div class="actions">
          <button class="btn danger" id="danger-yes" disabled>确认保存</button>
          <button class="btn" data-close>先不改</button>
        </div>`);
      $("#danger-ack").addEventListener("change", (ev) => { $("#danger-yes").disabled = !ev.target.checked; });
      $("#danger-yes").addEventListener("click", async () => {
        d.close();
        await saveConfig(patch, msgSel, true);
      });
      return false;
    }
    const details = (e.data && e.data.details) || [e.message];
    if (msg) {
      msg.innerHTML = `<div class="error-box" role="alert" tabindex="-1" id="settings-error-box"><b>没保存，配置保持原样，输入都保留着。</b><ul>${details.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
      $("#settings-error-box")?.focus();
    }
    return false;
  }
}

function exportConfig() {
  const blob = new Blob([JSON.stringify(state.config, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "lingshu-ui-demo-config.json";
  a.click();
  URL.revokeObjectURL(a.href);
  toast("配置备份已导出");
}

/* ---------------- 启动 ---------------- */
(async function boot() {
  initTheme();
  try {
    state = await api("/api/state");
    $("#app").setAttribute("aria-busy", "false");
    const fromHash = viewFromHash();
    if (fromHash) view = fromHash;
    render();
  } catch (e) {
    $("#app").innerHTML = `<div class="wizard"><div class="card" style="max-width:560px">
      <h2>打不开工作台</h2><p class="muted">服务没响应：${esc(e.message)}。在服务器上先看 <code>docker compose logs</code>，或刷新重试。</p>
      <div class="actions"><button class="btn primary" id="boot-reload">刷新</button></div></div></div>`;
    $("#boot-reload")?.addEventListener("click", () => location.reload());
  }
})();

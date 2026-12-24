/* Khung Hub: thanh bên, thanh trên, định tuyến, ngôn ngữ và sáng/tối. */
(function (H) {
  "use strict";
  const main = document.getElementById("main"), root = document.documentElement;
  if (!H.ok) {
    main.innerHTML = '<h1>Chưa có dữ liệu bài học</h1><p class="empty" style="margin-top:20px">Chạy <kbd>python hub_tool.py build</kbd> trong thư mục hub để tạo dữ liệu, rồi tải lại trang.</p>';
    return;
  }
  const { $, $$, esc, icon, tr, label, STORE, CFG, DATA, views } = H;
  const sidebar = $("#sidebar"), topbar = $("#topbar"), foot = $("#foot"), scrim = $("#scrim"), tip = $("#tip"), page = $("#page");

  /* ---------- Định tuyến ---------- */
  const parts = () => location.hash.replace(/^#\/?/, "").split("/").map(part => { try { return decodeURIComponent(part); } catch (error) { return part; } });
  // Đường dẫn của bản cũ vẫn dùng được.
  function oldRoute([name, id, anchor]) {
    if (name === "bai") return `#/lessons/${id || ""}${anchor ? "/" + anchor : ""}`;
    return { "lo-trinh": "#/path", "phim-tat": "#/shortcuts" }[name] || null;
  }
  const allNav = [...CFG.nav.main, ...CFG.nav.support];
  const current = () => { const name = parts()[0] || "overview"; return (allNav.find(item => item.id === name || (item.match || []).includes(name)) || {}).id || name; };

  /* ---------- Khung ---------- */
  H.drawSide = function () {
    const items = H.trackLessons(), value = H.percent(items), here = current(), collapsed = STORE.collapsed();
    const track = (DATA.tracks || []).find(item => item.id === STORE.track());
    const item = nav => `<li><a href="${nav.to}" data-tip="${esc(label(nav))}" ${nav.id === here ? 'aria-current="page"' : ""}>${icon(nav.icon)}<span>${esc(label(nav))}</span></a></li>`;
    const top = $(".nav", sidebar)?.scrollTop || 0;
    sidebar.innerHTML = `<div class="brand"><a href="#/" style="display:flex;gap:12px;align-items:center" aria-label="${CFG.name}"><img src="assets/icon.svg" alt=""><span><b>${CFG.name}</b><small>${tr("Tự học DaVinci Resolve", "Learn DaVinci Resolve")} ${CFG.version}</small></span></a><button class="tool plain side-close" type="button" aria-label="${tr("Đóng menu", "Close menu")}">${icon("x")}</button></div>
      <nav class="nav" aria-label="${tr("Menu chính", "Main menu")}"><ul>${CFG.nav.main.map(item).join("")}</ul><p class="nav-title">${tr("Hỗ trợ", "Support")}</p><ul>${CFG.nav.support.map(item).join("")}</ul></nav>
      <div class="side-foot"><a class="side-card" href="#/path" data-tip="${esc(tr("Tiến độ", "Progress"))} ${value}%"><div><span>${tr("Lộ trình", "Path")}: <b>${esc(track ? H.pick(track) : tr("Tất cả", "Everything"))}</b></span><span class="num">${value}%</span></div>${H.bar(value, tr("Tiến độ", "Progress"))}</a>
      <button class="collapse" type="button" id="collapse" aria-expanded="${!collapsed}" data-tip="${tr("Mở rộng", "Expand")}">${icon(collapsed ? "panel-left-open" : "panel-left-close")}<span>${collapsed ? tr("Mở rộng", "Expand") : tr("Thu gọn", "Collapse")}</span></button></div>`;
    $(".nav", sidebar).scrollTop = top;
    root.classList.toggle("nav-collapsed", collapsed);
  };
  function drawTop() {
    const light = STORE.theme() === "light", mac = STORE.os() === "mac";
    topbar.innerHTML = `<div><button class="tool plain" type="button" id="menu-btn" aria-controls="sidebar" aria-expanded="false" aria-label="${tr("Mở menu", "Open menu")}">${icon("menu")}</button>
      <button class="search-btn" type="button" id="search-btn">${icon("search")}<span>${tr("Tìm bài, công cụ, phím tắt", "Search lessons, tools, shortcuts")}</span><kbd>${mac ? "⌘ K" : "Ctrl K"}</kbd></button>
      <button class="tool" type="button" id="lang-btn" aria-label="${tr("Switch to English", "Chuyển sang tiếng Việt")}" lang="${tr("en", "vi")}">${tr("EN", "VI")}</button>
      <button class="tool" type="button" id="theme-btn" aria-label="${light ? tr("Chuyển sang giao diện tối", "Switch to dark theme") : tr("Chuyển sang giao diện sáng", "Switch to light theme")}">${icon(light ? "moon" : "sun")}</button>
      <a class="tool" href="#/settings" aria-label="${tr("Cài đặt", "Settings")}" ${parts()[0] === "settings" ? 'aria-current="page"' : ""}>${icon("settings")}</a></div>`;
    foot.innerHTML = `<p>${tr("Bài học và phần tóm tắt do Resolve Hub biên soạn. Tên mục và số trang lấy từ DaVinci Resolve 21.1 Reference Manual và New Features Guide; nội dung đầy đủ thuộc về Blackmagic Design và được đọc trong tài liệu của hãng.", "Lessons and summaries are written by Resolve Hub. Entry names and page numbers come from the DaVinci Resolve 21.1 Reference Manual and New Features Guide; the full text belongs to Blackmagic Design and is read in their documents.")}</p>
      <p>${tr("Đây là dự án học tập độc lập, không liên kết với Blackmagic Design.", "This is an independent learning project, not affiliated with Blackmagic Design.")}</p>`;
    $("#skip").textContent = tr("Tới nội dung chính", "Skip to content");
  }

  function menu(open) {
    document.body.classList.toggle("nav-open", open);
    scrim.hidden = !open; page.inert = open;
    $("#menu-btn")?.setAttribute("aria-expanded", open);
    if (open) $(".side-close", sidebar).focus();
  }

  let shown = null;
  H.render = function () {
    const route = parts(), moved = oldRoute(route);
    if (moved) { location.replace(moved); return; }
    const [name = "", id, anchor] = route, lesson = name === "lessons" ? DATA.lessons[id] : null;
    // Chỉ đổi vị trí trong cùng một bài thì không dựng lại trang, để giữ trạng thái kiểm tra và mô phỏng.
    if (lesson && lesson.id === shown && anchor && H.jump(anchor)) return;
    H.leaveLesson(); H.onOs = null; H.onKey = null;
    shown = lesson ? lesson.id : null;
    window.scrollTo({ top: 0, behavior: "instant" });
    if (lesson) views.lesson(lesson, anchor);
    else if (name === "lessons" && !id) views.path();
    else if (name === "") views.overview();
    else if (name !== "lesson" && name !== "missing" && views[name]) views[name](id);
    else views.missing();
    document.title = `${$("h1", main)?.textContent || CFG.name} | ${CFG.name}`;
    H.drawSide(); drawTop();
  };
  function look() { root.dataset.theme = STORE.theme(); root.lang = STORE.lang(); $('meta[name="theme-color"]').content = STORE.theme() === "light" ? "#f5f3ee" : "#151517"; }
  // Đổi tùy chọn rồi vẽ lại tại chỗ, trả con trỏ về đúng nút vừa bấm.
  H.setPref = function (name, value, focus) {
    STORE.set(name, value); look(); H.readerLabels?.();
    if (name === "theme") { drawTop(); $$('[data-set="theme"]').forEach(node => node.setAttribute("aria-pressed", node.dataset.value === value)); }
    else { const at = scrollY; shown = null; H.render(); window.scrollTo({ top: at, behavior: "instant" }); }
    if (focus) $(focus)?.focus({ preventScroll: true });
  };

  /* ---------- Sự kiện chung ---------- */
  window.addEventListener("hashchange", () => {
    if (location.hash && !location.hash.startsWith("#/")) return;
    H.closeLayers(); menu(false); H.render();
    if (!parts()[2]) $("h1", main)?.focus({ preventScroll: true });
  });
  document.addEventListener("click", event => {
    const os = event.target.closest("[data-os]");
    if (os) {
      STORE.set("os", os.dataset.os);
      $$("[data-os]").forEach(node => node.setAttribute("aria-pressed", node.dataset.os === os.dataset.os));
      drawTop(); H.onOs?.(); return;
    }
    if (event.target.closest("#skip")) { event.preventDefault(); main.focus(); return; }
    const button = event.target.closest("button");
    if (!button) return;
    if (button.id === "menu-btn") menu(true);
    else if (button.matches(".side-close")) { menu(false); $("#menu-btn").focus(); }
    else if (button.id === "search-btn") H.openSearch();
    else if (button.id === "lang-btn") H.setPref("lang", STORE.lang() === "en" ? "vi" : "en", "#lang-btn");
    else if (button.id === "theme-btn") H.setPref("theme", STORE.theme() === "light" ? "dark" : "light", "#theme-btn");
    else if (button.id === "collapse") { STORE.set("collapsed", !STORE.collapsed()); tip.hidden = true; H.drawSide(); $("#collapse").focus(); }
  });
  scrim.addEventListener("click", () => menu(false));
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "k") { event.preventDefault(); menu(false); H.closeDrawer?.(); H.openSearch(); return; }
    if (event.key === "Escape") { tip.hidden = true; if (document.body.classList.contains("nav-open")) { menu(false); $("#menu-btn").focus(); } }
    H.onKey?.(event);
  });

  /* Tên mục khi thanh bên đang thu gọn */
  function showTip(event) {
    const node = event.target.closest?.("[data-tip]");
    if (!node || !STORE.collapsed() || innerWidth < 1024) { tip.hidden = true; return; }
    const box = node.getBoundingClientRect();
    tip.textContent = node.dataset.tip; tip.hidden = false;
    tip.style.left = `${box.right + 10}px`; tip.style.top = `${box.top + box.height / 2}px`;
  }
  sidebar.addEventListener("mouseover", showTip); sidebar.addEventListener("focusin", showTip);
  sidebar.addEventListener("mouseleave", () => { tip.hidden = true; }); sidebar.addEventListener("focusout", () => { tip.hidden = true; });

  matchMedia("(min-width: 1024px)").addEventListener("change", () => menu(false));
  // Đồng bộ khi mở trang ở nhiều tab.
  window.addEventListener("storage", event => { if (event.key === CFG.storageKey) { STORE.reload(); look(); H.drawSide(); drawTop(); } });

  look();
  H.render();
})(window.Hub);

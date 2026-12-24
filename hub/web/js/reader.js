/* Khung đọc manual ngay trong Hub. Chỉ bật khi mở Hub bằng Mo-Resolve-Hub.bat (hub/serve.py);
   các cách mở khác vẫn dẫn link về PDF trên trang của Blackmagic Design. */
(function (H) {
  "use strict";
  if (!H.ok) return;
  const { $, $$, esc, icon, tr, CFG } = H;
  const root = document.documentElement, base = new URL("vendor/pdfjs/", document.baseURI).href;
  const NAMES = { manual: "Reference Manual 21.1", new_features: "New Features Guide 21" };
  const STEPS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  let panel = null, lib = null, viewer = null, links = null, bus = null, task = null;
  let source = "", target = 1, ready = false, query = "", before = null, turn = 0;
  const lastPage = {};
  const isOpen = () => Boolean(panel) && !panel.classList.contains("shut");

  /* ---------- Khung ---------- */
  function build() {
    panel = document.createElement("aside");
    panel.className = "reader shut"; panel.id = "reader";
    panel.innerHTML = `<header><h2></h2><button class="tool plain" type="button" data-r="wide"></button><button class="tool plain" type="button" data-r="close">${icon("x")}</button></header>
      <div class="r-bar"><div class="r-group"><button class="tool plain" type="button" data-r="prev">${icon("chevron-left")}</button><input id="r-page" type="text" inputmode="numeric" autocomplete="off"><span id="r-total"></span><button class="tool plain" type="button" data-r="next">${icon("chevron-right")}</button></div>
      <div class="r-group"><button class="tool plain" type="button" data-r="out">${icon("minus")}</button><button class="tool plain" type="button" data-r="fit" id="r-zoom">100%</button><button class="tool plain" type="button" data-r="in">${icon("plus")}</button></div>
      <form class="field" role="search">${icon("search")}<input id="r-q" type="search" autocomplete="off" spellcheck="false"></form></div>
      <div class="r-hits" id="r-hits" hidden></div>
      <div class="r-body"><div class="r-view" tabindex="0"><div class="pdfViewer"></div></div><p class="r-note" role="status" hidden></p></div>`;
    document.body.append(panel);
    panel.addEventListener("click", event => { const button = event.target.closest("[data-r]"); if (button) act(button.dataset.r); });
    const pageBox = $("#r-page", panel), search = $("#r-q", panel);
    const jump = () => { const page = parseInt(pageBox.value, 10); if (page) go(page); else showPage(); };
    pageBox.addEventListener("change", jump);
    pageBox.addEventListener("focus", () => pageBox.select());
    pageBox.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); jump(); $(".r-view", panel).focus(); } });
    let wait = 0;
    search.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(find, 250); });
    $("form", panel).addEventListener("submit", event => { event.preventDefault(); clearTimeout(wait); find().then(() => $(".r-hit", panel)?.focus()); });
    $("#r-hits", panel).addEventListener("click", event => {
      const hit = event.target.closest(".r-hit");
      if (!hit) return;
      hits(false); go(Number(hit.dataset.page)); mark(); $(".r-view", panel).focus();
    });
    panel.addEventListener("keydown", event => {
      const ctrl = event.ctrlKey || event.metaKey;
      if (ctrl && event.key.toLowerCase() === "k") return;
      event.stopPropagation();   // phím bấm ở đây không được tính vào phần luyện phím tắt của trang
      if (ctrl && event.key.toLowerCase() === "f") { event.preventDefault(); search.focus(); search.select(); }
      else if (event.key === "Escape") { event.preventDefault(); if (!$("#r-hits", panel).hidden) { hits(false); search.focus(); } else close(); }
      else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && event.target.closest("#r-hits, #r-q")) {
        const all = $$(".r-hit", panel), at = all.indexOf(document.activeElement);
        if (all.length && !$("#r-hits", panel).hidden) { event.preventDefault(); const next = at + (event.key === "ArrowDown" ? 1 : -1); (next < 0 ? search : all[Math.min(next, all.length - 1)]).focus(); }
      }
    });
    let size = 0;
    new ResizeObserver(() => { cancelAnimationFrame(size); size = requestAnimationFrame(() => { cover(); if (ready && viewer.currentScaleValue === "page-width") { const page = viewer.currentPageNumber; viewer.currentScaleValue = "page-width"; viewer.currentPageNumber = page; } }); }).observe($(".r-body", panel));
    labels();
  }
  function labels() {
    if (!panel) return;
    const name = NAMES[source] || "", wide = panel.classList.contains("wide");
    panel.setAttribute("aria-label", tr("Khung đọc tài liệu gốc", "Manual reader"));
    $("h2", panel).textContent = name;
    const words = { prev: tr("Trang trước", "Previous page"), next: tr("Trang sau", "Next page"), out: tr("Thu nhỏ", "Zoom out"), in: tr("Phóng to", "Zoom in"), fit: tr("Vừa chiều ngang", "Fit width"),
      wide: wide ? tr("Thu về cạnh bài", "Back to the side") : tr("Mở rộng toàn cửa sổ", "Fill the window"), close: tr("Đóng khung đọc", "Close the reader") };
    $$("[data-r]", panel).forEach(node => { node.title = words[node.dataset.r]; if (node.id !== "r-zoom") node.setAttribute("aria-label", words[node.dataset.r]); });
    $("[data-r=wide]", panel).innerHTML = icon(wide ? "minimize" : "maximize");
    $("#r-page", panel).setAttribute("aria-label", tr("Số trang", "Page number"));
    const hint = tr("Tìm chữ trong tài liệu", "Search the text"); $("#r-q", panel).placeholder = hint; $("#r-q", panel).setAttribute("aria-label", hint);
    $(".r-view", panel).setAttribute("aria-label", `${name}, ${tr("nội dung trang", "page content")}`);
  }
  // Khi khung đọc che hết trang thì phần phía sau không nhận phím Tab.
  function cover() {
    const open = isOpen(), over = open && (panel.classList.contains("wide") || innerWidth < 1280);
    root.classList.toggle("reading", Boolean(open && !over));
    if (!document.body.classList.contains("nav-open")) $("#page").inert = Boolean(over);
    $("#sidebar").inert = Boolean(over);
  }
  function note(text, link) {
    const node = $(".r-note", panel);
    node.hidden = !text;
    node.innerHTML = text ? esc(text) + (link ? ` <a class="more" href="${esc(H.pdf(source, target))}" data-direct target="_blank" rel="noopener">${tr("Mở trên trang của hãng", "Open on their site")}${icon("external-link")}</a>` : "") : "";
  }
  function showPage() {
    if (!ready) return;
    const page = viewer.currentPageNumber, total = viewer.pagesCount;
    lastPage[source] = page;
    if (document.activeElement !== $("#r-page", panel)) $("#r-page", panel).value = page;
    $("#r-total", panel).textContent = `/ ${total}`;
    $("[data-r=prev]", panel).disabled = page <= 1; $("[data-r=next]", panel).disabled = page >= total;
  }
  function go(page) {
    target = page;
    if (!ready) return;
    viewer.scrollPageIntoView({ pageNumber: Math.min(Math.max(1, page), viewer.pagesCount) });
    $("#r-page", panel).value = viewer.currentPageNumber; showPage();
  }
  function act(name) {
    if (name === "close") return close();
    if (name === "wide") { panel.classList.toggle("wide"); labels(); cover(); return; }
    if (!ready) return;
    if (name === "prev") go(viewer.currentPageNumber - 1);
    else if (name === "next") go(viewer.currentPageNumber + 1);
    else if (name === "fit") viewer.currentScaleValue = "page-width";
    else {
      const now = viewer.currentScale;
      viewer.currentScale = name === "in" ? STEPS.find(step => step > now + 0.01) || 3 : [...STEPS].reverse().find(step => step < now - 0.01) || 0.5;
    }
  }

  /* ---------- PDF.js, chỉ tải khi mở lần đầu ---------- */
  async function engine() {
    if (viewer) return;
    lib = await import(`${base}pdf.min.mjs`);
    globalThis.pdfjsLib = lib;
    lib.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`;
    const ui = await import(`${base}pdf_viewer.mjs`);
    if (viewer) return;
    bus = new ui.EventBus();
    links = new ui.PDFLinkService({ eventBus: bus, externalLinkTarget: ui.LinkTarget.BLANK, ignoreDestinationZoom: true });
    viewer = new ui.PDFViewer({ container: $(".r-view", panel), viewer: $(".pdfViewer", panel), eventBus: bus, linkService: links, annotationMode: lib.AnnotationMode.ENABLE, annotationEditorMode: lib.AnnotationEditorType.DISABLE, removePageBorders: true });
    links.setViewer(viewer);
    bus.on("pagesinit", () => { ready = true; viewer.currentScaleValue = "page-width"; note(""); go(target); });
    bus.on("pagechanging", showPage);
    bus.on("scalechanging", event => { $("#r-zoom", panel).textContent = `${Math.round(event.scale * 100)}%`; });
    bus.on("textlayerrendered", mark);
  }
  async function load(name) {
    const mine = ++turn;
    source = name; ready = false; query = ""; $("#r-q", panel).value = ""; hits(false); labels();
    $("#r-total", panel).textContent = ""; $("#r-page", panel).value = target;
    note(tr("Đang mở tài liệu...", "Opening the document..."));
    try {
      await engine();
      if (mine !== turn) return;
      viewer.setDocument(null); links.setDocument(null);
      const old = task; task = null; await old?.destroy();
      if (mine !== turn) return;
      // Chỉ đọc phần file của trang đang xem, không nạp cả 183 MB.
      const own = task = lib.getDocument({ url: `_local/${name}.pdf`, disableAutoFetch: true, disableStream: true, rangeChunkSize: 262144,
        cMapUrl: `${base}cmaps/`, cMapPacked: true, standardFontDataUrl: `${base}standard_fonts/`, wasmUrl: `${base}wasm/`, iccUrl: `${base}iccs/` });
      const doc = await own.promise;
      if (mine !== turn) { if (task === own) task = null; own.destroy(); return; }
      links.setDocument(doc); viewer.setDocument(doc);
    } catch (error) {
      if (mine !== turn) return;
      console.warn("Khung đọc:", error); source = "";
      note(tr("Không mở được tài liệu trên máy này. Kiểm tra cửa sổ Resolve Hub còn mở không.", "The local document could not be opened. Check that the Resolve Hub window is still open."));
    }
  }

  /* ---------- Tìm chữ ---------- */
  function hits(open) { const box = $("#r-hits", panel); box.hidden = !open; if (!open) box.innerHTML = ""; }
  const bold = text => { const at = text.toLowerCase().indexOf(query.toLowerCase()); return at < 0 ? esc(text) : `${esc(text.slice(0, at))}<mark>${esc(text.slice(at, at + query.length))}</mark>${esc(text.slice(at + query.length))}`; };
  async function find() {
    const asked = $("#r-q", panel).value.trim().replace(/\s+/g, " "), from = source;
    query = asked; mark();
    if (asked.length < 2) return hits(false);
    const box = $("#r-hits", panel);
    try {
      const reply = await fetch(`_local/search?source=${from}&q=${encodeURIComponent(asked)}`);
      if (!reply.ok) throw new Error(reply.status);
      const data = await reply.json();
      if (asked !== query || from !== source) return;
      const total = data.total > data.hits.length ? tr(`${data.total} trang có cụm này, hiện ${data.hits.length} trang đầu`, `${data.total} pages match, showing the first ${data.hits.length}`) : tr(`${data.total} trang`, `${data.total} ${data.total === 1 ? "page" : "pages"}`);
      box.innerHTML = data.hits.length ? `<p role="status">${total}${data.exact ? "" : tr(" có đủ các từ, không liền nhau", " with all the words, not as a phrase")}</p>${data.hits.map(hit => `<button class="r-hit" type="button" data-page="${hit.page}"><b>${tr("tr.", "p.")} ${hit.page}</b><span lang="en">${bold(hit.text)}</span></button>`).join("")}`
        : `<p role="status">${data.ready ? tr("Không tìm thấy. Tài liệu viết bằng tiếng Anh, hãy thử từ tiếng Anh.", "Nothing found.") : tr("Chưa có dữ liệu tìm chữ. Chạy python extract_manual.py để tạo.", "No text index yet. Run python extract_manual.py to create it.")}</p>`;
    } catch (error) {
      if (asked !== query) return;
      box.innerHTML = `<p role="status">${tr("Không tìm được. Kiểm tra cửa sổ Resolve Hub còn mở không.", "Search failed. Check that the Resolve Hub window is still open.")}</p>`;
    }
    box.scrollTop = 0; box.hidden = false;
  }
  // Tô chữ đang tìm trên các trang đã hiện. Lớp chữ chia theo dòng nên ghép lại rồi mới tìm.
  function mark() {
    if (!window.Highlight || !CSS.highlights) return;
    const ranges = [], words = query.toLowerCase();
    if (words.length > 1) $$(".textLayer", panel).forEach(layer => {
      const walk = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT), at = [];
      let text = "", node, line = null;
      while ((node = walk.nextNode())) {
        if (line && node.parentNode !== line && !/\s$/.test(text)) { text += " "; at.push(null); }
        line = node.parentNode;
        for (let i = 0; i < node.data.length; i++) {
          const space = /\s/.test(node.data[i]);
          if (space && /\s$/.test(text)) continue;
          text += space ? " " : node.data[i]; at.push([node, i]);
        }
      }
      const low = text.toLowerCase();
      if (low.length !== at.length) return;
      for (let i = low.indexOf(words); i >= 0; i = low.indexOf(words, i + words.length)) {
        const first = at[i], last = at[i + words.length - 1];
        if (first && last) { const range = new Range(); range.setStart(...first); range.setEnd(last[0], last[1] + 1); ranges.push(range); }
      }
    });
    CSS.highlights.set("reader-find", new Highlight(...ranges));
  }

  /* ---------- Mở và đóng ---------- */
  function close() {
    if (!isOpen()) return;
    panel.classList.add("shut"); hits(false); cover();
    if (before?.isConnected) before.focus({ preventScroll: true }); else $("#main").focus({ preventScroll: true });
  }
  H.openReader = function (name, page) {
    if (!H.canRead(name)) return false;
    if (!panel) build();
    if (!panel.contains(document.activeElement)) before = document.activeElement;
    if (!isOpen()) { panel.classList.remove("shut"); cover(); }
    hits(false);
    target = page || lastPage[name] || 1;
    if (source === name) go(target); else load(name);
    $(".r-view", panel).focus({ preventScroll: true });
    return true;
  };
  // Tìm kiếm toàn app có thể đổi trang phía sau; nếu khung đọc đang che hết thì đóng lại để thấy trang đó.
  window.addEventListener("hashchange", () => { if (isOpen() && $("#page").inert) close(); });
  H.readerLabels = labels;
  // Mọi link tới hai PDF, ở bất cứ trang nào, đều mở trong khung đọc. Ctrl hoặc chuột giữa vẫn mở tab mới như thường.
  document.addEventListener("click", event => {
    const link = event.target.closest?.("a[href]");
    if (!link || link.dataset.direct !== undefined || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const name = Object.keys(CFG.pdfUrls).find(key => link.href.split("#")[0] === CFG.pdfUrls[key]);
    if (!name || !H.canRead(name)) return;
    event.preventDefault();
    H.closeLayers();
    H.openReader(name, Number((link.hash.match(/page=(\d+)/) || [])[1]) || 0);
  });
})(window.Hub);

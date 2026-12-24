/* Khung đọc manual ngay trong Hub. Mở bằng Mo-Resolve-Hub.bat thì đọc PDF trong thư mục dự án (hub/serve.py);
   trên bản web thì đọc file người đọc tự chọn, giữ trong trình duyệt của họ (js/library.js).
   Mở thẳng index.html từ ổ đĩa thì vẫn dẫn link về PDF trên trang của Blackmagic Design. */
(function (H) {
  "use strict";
  if (!H.ok) return;
  const { $, $$, esc, icon, tr, CFG, STORE } = H;
  const root = document.documentElement, LIB = H.library, base = LIB.base;
  const NAMES = { manual: "Reference Manual 21.1", new_features: "New Features Guide 21" };
  const STEPS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  let panel = null, lib = null, viewer = null, links = null, bus = null, task = null;
  let source = "", target = 1, ready = false, query = "", before = null, turn = 0;
  // Màn hình chọn file: tên tài liệu đang hỏi, và việc chép đang chạy.
  let asking = "", copying = null;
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
      <p class="r-status" id="r-status" role="status" hidden></p><div class="r-hits" id="r-hits" hidden></div>
      <div class="r-body"><div class="r-view" tabindex="0"><div class="pdfViewer"></div></div><p class="r-note" role="status" hidden></p><div class="r-setup" hidden></div></div><input type="file" id="r-file" accept=".pdf,application/pdf" tabindex="-1" aria-hidden="true" hidden>`;
    document.body.append(panel);
    panel.addEventListener("click", event => { const button = event.target.closest("[data-r]"); if (button) act(button.dataset.r); });
    $("#r-file", panel).addEventListener("change", event => { const picked = event.target.files[0]; event.target.value = ""; if (picked) take(picked); });
    for (const type of ["dragover", "dragleave", "drop"]) panel.addEventListener(type, event => {
      if (!asking || copying) return;
      event.preventDefault(); panel.classList.toggle("drop", type === "dragover");
      if (type === "drop" && event.dataTransfer.files[0]) take(event.dataTransfer.files[0]);
    });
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
    const name = NAMES[asking || source] || "", wide = panel.classList.contains("wide");
    panel.setAttribute("aria-label", tr("Khung đọc tài liệu gốc", "Manual reader"));
    $("h2", panel).textContent = name;
    const words = { prev: tr("Trang trước", "Previous page"), next: tr("Trang sau", "Next page"), out: tr("Thu nhỏ", "Zoom out"), in: tr("Phóng to", "Zoom in"), fit: tr("Vừa chiều ngang", "Fit width"),
      wide: wide ? tr("Thu về cạnh bài", "Back to the side") : tr("Mở rộng toàn cửa sổ", "Fill the window"), close: tr("Đóng khung đọc", "Close the reader") };
    $$("[data-r]", panel).forEach(node => { node.title = words[node.dataset.r]; if (node.id !== "r-zoom") node.setAttribute("aria-label", words[node.dataset.r]); });
    $("[data-r=wide]", panel).innerHTML = icon(wide ? "minimize" : "maximize");
    $("#r-page", panel).setAttribute("aria-label", tr("Số trang", "Page number"));
    const hint = tr("Tìm chữ trong tài liệu", "Search the text"); $("#r-q", panel).placeholder = hint; $("#r-q", panel).setAttribute("aria-label", hint);
    $(".r-view", panel).setAttribute("aria-label", `${name}, ${tr("nội dung trang", "page content")}`);
    if (asking && !copying) setup(asking, false);
    status();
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
    if (name === "pick") return $("#r-file", panel).click();
    if (name === "stop") return copying?.abort();
    if (name === "back") { const back = asking; leave(); load(back); return; }
    if (name === "site") { close(); H.setPref("manual", "site"); return; }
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
    lib = await LIB.pdfjs();
    const ui = await import(`${base}pdf_viewer.mjs`);
    if (viewer) return;
    bus = new ui.EventBus();
    links = new ui.PDFLinkService({ eventBus: bus, externalLinkTarget: ui.LinkTarget.BLANK, ignoreDestinationZoom: true });
    viewer = new ui.PDFViewer({ container: $(".r-view", panel), viewer: $(".pdfViewer", panel), eventBus: bus, linkService: links, annotationMode: lib.AnnotationMode.ENABLE, annotationEditorMode: lib.AnnotationEditorType.DISABLE, removePageBorders: true });
    links.setViewer(viewer);
    bus.on("pagesinit", () => { ready = true; viewer.currentScaleValue = "page-width"; note(""); go(target); if (!H.isLocal(source)) LIB.prepare(source); });
    bus.on("pagechanging", showPage);
    bus.on("scalechanging", event => { $("#r-zoom", panel).textContent = `${Math.round(event.scale * 100)}%`; });
    bus.on("textlayerrendered", mark);
  }
  async function load(name) {
    const mine = ++turn;
    source = name; ready = false; query = ""; $("#r-q", panel).value = ""; hits(false); leave(); labels();
    $("#r-total", panel).textContent = ""; $("#r-page", panel).value = target;
    note(tr("Đang mở tài liệu...", "Opening the document..."));
    try {
      const from = H.isLocal(name) ? `_local/${name}.pdf` : await LIB.file(name);
      if (mine !== turn) return;
      if (!from) { note(""); source = ""; return setup(name); }
      await engine();
      if (mine !== turn) return;
      viewer.setDocument(null); links.setDocument(null);
      const old = task; task = null; await old?.destroy();
      if (mine !== turn) return;
      const own = task = await LIB.openPdf(from);
      const doc = await own.promise;
      if (mine !== turn) { if (task === own) task = null; own.destroy(); return; }
      links.setDocument(doc); viewer.setDocument(doc);
    } catch (error) {
      if (mine !== turn) return;
      console.warn("Khung đọc:", error); source = "";
      note(H.isLocal(name) ? tr("Không mở được tài liệu trên máy này. Kiểm tra cửa sổ Resolve Hub còn mở không.", "The local document could not be opened. Check that the Resolve Hub window is still open.")
        : tr("Không mở được file đã lưu. Tải lại trang, hoặc vào Cài đặt để chọn lại file.", "The saved file could not be opened. Reload the page, or choose the file again in Settings."));
    }
  }

  /* ---------- Chọn file, chỉ có trên bản web ---------- */
  const siteLink = (name, text) => `<a class="more" href="${esc(H.pdf(name, target || 1))}" data-direct target="_blank" rel="noopener">${text}${icon("external-link")}</a>`;
  function leave() { if (!asking) return; asking = ""; panel.classList.remove("asking", "drop"); $(".r-setup", panel).hidden = true; }
  function setup(name, focus = true, alert = "") {
    asking = name; panel.classList.add("asking");
    const box = $(".r-setup", panel), had = LIB.info(name);
    $("h2", panel).textContent = NAMES[name];
    box.hidden = false;
    box.innerHTML = `<h3>${had ? tr("Thay file đang dùng", "Replace the saved file") : tr("Chọn file PDF một lần, sau đó đọc ngay tại đây", "Choose the PDF once, then read it right here")}</h3>
      ${had ? "" : `<p>${tr("Hub không được phép kèm sẵn tài liệu của Blackmagic Design, nên cần file PDF của chính bạn.", "The Hub may not include Blackmagic Design's documents, so it needs your own copy of the PDF.")}</p>`}
      ${alert}
      <ol><li><b>${tr("Lấy file.", "Get the file.")}</b> ${tr("Đã có thì bỏ qua bước này. Nếu PDF mở ra trong tab mới, bấm nút tải xuống ở góc trên.", "Skip this if you have it. If the PDF opens in a new tab, use the download button at the top.")}<br>${siteLink(name, `${tr("Tải từ trang của hãng", "Get it from their site")} (${CFG.pdfSizes[name]})`)}</li>
      <li><b>${tr("Chọn file.", "Choose the file.")}</b> ${tr("Tên file thường là", "It is usually named")} <code>${esc(CFG.pdfUrls[name].split("/").pop())}</code>. ${tr("Bạn cũng có thể kéo file thả vào khung này.", "You can also drop it on this panel.")}</li></ol>
      <div class="r-acts"><button class="btn primary" type="button" data-r="pick">${icon("folder-open")}${tr("Chọn file PDF", "Choose the PDF")}</button>${had ? `<button class="btn" type="button" data-r="back">${tr("Giữ file cũ", "Keep the current file")}</button>` : ""}</div>
      <h4>${tr("File của bạn được xử lý thế nào", "What happens to your file")}</h4>${H.fileFacts()}
      ${had ? "" : `<p class="r-skip">${siteLink(name, target ? tr(`Chỉ mở trang ${target} trên trang của hãng`, `Just open page ${target} on their site`) : tr("Chỉ mở trên trang của hãng", "Just open it on their site"))}<button class="more" type="button" data-r="site">${tr("Luôn mở trên trang của hãng, không hỏi nữa", "Always open their site, don't ask again")}</button></p>`}`;
    if (focus) $("[data-r=pick]", box).focus({ preventScroll: true });
  }
  H.fileFacts = () => `<ul class="facts">${[
    tr("Hub chép một bản vào bộ nhớ của trình duyệt này, ngay trên máy bạn. File không được gửi lên mạng, và file gốc vẫn còn nguyên.", "The Hub copies it into this browser's storage, on your own device. It is not uploaded, and your original file is left as it is."),
    tr("Bản lưu chiếm khoảng 183 MB với Reference Manual, 9 MB với New Features Guide, cộng thêm vài MB cho phần tìm chữ. Bạn xóa được bất cứ lúc nào trong Cài đặt.", "The copy takes about 183 MB for the Reference Manual or 9 MB for the New Features Guide, plus a few MB for text search. You can delete it at any time in Settings."),
    tr("Mỗi trình duyệt và mỗi máy phải chọn file riêng. Nếu bạn xóa dữ liệu duyệt web hoặc dùng cửa sổ ẩn danh thì phải chọn lại.", "Each browser and device needs its own copy. Clearing browsing data or using a private window means choosing the file again."),
    tr("Trên máy dùng chung, người dùng cùng trình duyệt cũng mở được bản lưu này.", "On a shared computer, anyone using the same browser profile can open this copy.")
  ].map(text => `<li>${text}</li>`).join("")}</ul>`;
  const warn = (text, extra = "") => `<div class="note warn" role="alert">${icon("triangle-alert")}<div><p>${text}</p>${extra}</div></div>`;
  async function take(picked, sure = false) {
    const name = asking;
    if (!name || copying) return;
    const own = copying = new AbortController(), box = $(".r-setup", panel);
    panel.classList.remove("drop");
    const fail = (text, extra) => { copying = null; setup(name, true, warn(text, extra)); };
    box.innerHTML = `<h3>${tr("Đang kiểm tra file...", "Checking the file...")}</h3>`;
    try {
      const result = sure ? { ok: true } : await LIB.check(name, picked);
      if (result.reason === "not-pdf") return fail(tr("File này không phải PDF hoặc đã bị hỏng. Nếu bạn vừa tải về, hãy đợi tải xong rồi chọn lại.", "This is not a PDF, or it is damaged. If you just downloaded it, wait for the download to finish and try again."));
      if (result.reason === "other") return fail(tr(`Đây là ${NAMES[result.other]}. Mục này cần ${NAMES[name]}.`, `This is the ${NAMES[result.other]}. This entry needs the ${NAMES[name]}.`));
      if (result.reason === "pages") {
        fail(tr(`File này có ${result.pages} trang, còn bản Hub dùng có ${CFG.pdfPages[name]} trang. Có thể đây là phiên bản khác, nên số trang trong bài sẽ lệch.`, `This file has ${result.pages} pages; the edition the Hub uses has ${CFG.pdfPages[name]}. It may be another version, so page numbers in the lessons would not match.`), `<button class="btn small" type="button">${tr("Vẫn dùng file này", "Use it anyway")}</button>`);
        $(".note .btn", box).addEventListener("click", () => take(picked, true));
        return;
      }
      box.innerHTML = `<h3>${tr("Đang lưu vào trình duyệt này", "Saving to this browser")}</h3><p>${esc(picked.name)}</p>${H.bar(0, tr("Đang lưu", "Saving"))}<div class="r-acts"><button class="btn" type="button" data-r="stop">${tr("Hủy", "Cancel")}</button></div>`;
      $("[data-r=stop]", box).focus({ preventScroll: true });
      const bar = $(".bar", box);
      await LIB.save(name, picked, part => { const now = Math.round(part * 100); bar.setAttribute("aria-valuenow", now); bar.firstChild.style.width = `${now}%`; }, own.signal);
      copying = null;
      if (STORE.manual() === "site") H.setPref("manual", "hub");
      if (isOpen()) { load(name); $(".r-view", panel).focus({ preventScroll: true }); } else leave();
    } catch (error) {
      if (error.name === "AbortError") { copying = null; setup(name); return; }
      console.warn("Lưu file:", error);
      fail(error.name === "QuotaExceededError" ? tr(`Trình duyệt không còn đủ chỗ để lưu file này. Hãy giải phóng ổ đĩa rồi thử lại, và đừng dùng cửa sổ ẩn danh.`, "This browser has no room for the file. Free some disk space and try again, and avoid private windows.")
        : tr("Trình duyệt không cho lưu file. Hãy thử cửa sổ thường thay vì ẩn danh, hoặc cập nhật trình duyệt.", "The browser refused to save the file. Try a normal window instead of a private one, or update the browser."));
    }
  }
  // Dòng nhỏ báo đang đọc chữ của tài liệu để tìm kiếm.
  function status() {
    const node = $("#r-status", panel), saved = source && !asking && !H.isLocal(source) && LIB.info(source), part = saved ? LIB.progress(source) : 1;
    node.hidden = !saved || part >= 1 || !part;
    if (!node.hidden) node.textContent = tr(`Đang chuẩn bị phần tìm chữ, ${Math.round(part * 100)}%. Bạn cứ đọc bình thường, việc này chỉ làm một lần.`, `Preparing text search, ${Math.round(part * 100)}%. Keep reading; this only happens once.`);
  }
  document.addEventListener("hub-library", event => {
    if (!panel || event.detail !== source) return;
    status();
    if (!LIB.info(source) && !H.isLocal(source) && ready) {   // file vừa bị xóa trong Cài đặt hoặc ở tab khác
      turn++; ready = false; viewer.setDocument(null); links.setDocument(null); task?.destroy(); task = null;
      const gone = source; source = ""; delete lastPage[gone]; if (isOpen()) setup(gone, false);
    } else if (LIB.progress(source) === 1 && query.length > 1 && !$("#r-hits", panel).hidden) find();
  });

  /* ---------- Tìm chữ ---------- */
  function hits(open) { const box = $("#r-hits", panel); box.hidden = !open; if (!open) box.innerHTML = ""; }
  const bold = text => { const at = text.toLowerCase().indexOf(query.toLowerCase()); return at < 0 ? esc(text) : `${esc(text.slice(0, at))}<mark>${esc(text.slice(at, at + query.length))}</mark>${esc(text.slice(at + query.length))}`; };
  async function find() {
    const asked = $("#r-q", panel).value.trim().replace(/\s+/g, " "), from = source;
    query = asked; mark();
    if (asked.length < 2) return hits(false);
    const box = $("#r-hits", panel);
    try {
      let data;
      if (H.isLocal(from)) {
        const reply = await fetch(`_local/search?source=${from}&q=${encodeURIComponent(asked)}`);
        if (!reply.ok) throw new Error(reply.status);
        data = await reply.json();
      } else data = await LIB.search(from, asked);
      if (asked !== query || from !== source) return;
      const total = data.total > data.hits.length ? tr(`${data.total} trang có cụm này, hiện ${data.hits.length} trang đầu`, `${data.total} pages match, showing the first ${data.hits.length}`) : tr(`${data.total} trang`, `${data.total} ${data.total === 1 ? "page" : "pages"}`);
      const partly = data.upTo !== undefined && data.upTo ? `<p>${tr(`Mới tìm trong ${data.upTo} trang đầu, phần còn lại đang được chuẩn bị.`, `Only the first ${data.upTo} pages so far; the rest is being prepared.`)}</p>` : "";
      box.innerHTML = partly + (data.hits.length ? `<p role="status">${total}${data.exact ? "" : tr(" có đủ các từ, không liền nhau", " with all the words, not as a phrase")}</p>${data.hits.map(hit => `<button class="r-hit" type="button" data-page="${hit.page}"><b>${tr("tr.", "p.")} ${hit.page}</b><span lang="en">${bold(hit.text)}</span></button>`).join("")}`
        : `<p role="status">${data.ready ? tr("Không tìm thấy. Tài liệu viết bằng tiếng Anh, hãy thử từ tiếng Anh.", "Nothing found.") : tr("Chưa có dữ liệu tìm chữ. Chạy python extract_manual.py để tạo.", "No text index yet. Run python extract_manual.py to create it.")}</p>`);
    } catch (error) {
      if (asked !== query) return;
      box.innerHTML = `<p role="status">${H.isLocal(from) ? tr("Không tìm được. Kiểm tra cửa sổ Resolve Hub còn mở không.", "Search failed. Check that the Resolve Hub window is still open.") : tr("Không tìm được. Hãy tải lại trang rồi thử lại.", "Search failed. Reload the page and try again.")}</p>`;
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
  // "choose" là mở thẳng màn hình chọn file, dùng cho nút trong Cài đặt.
  H.openReader = function (name, page, choose = false) {
    if (!H.canRead(name) && !(choose && LIB.supported)) return false;
    if (!panel) build();
    if (!panel.contains(document.activeElement)) before = document.activeElement;
    if (!isOpen()) { panel.classList.remove("shut"); cover(); }
    if (copying) return true;   // đang chép file, giữ nguyên màn hình tiến độ
    hits(false);
    target = page || lastPage[name] || (choose ? 0 : 1);
    if (choose) { turn++; ready = false; source = ""; note(""); setup(name); return true; }
    if (source === name && !asking) go(target); else load(name);
    if (asking) return true;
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

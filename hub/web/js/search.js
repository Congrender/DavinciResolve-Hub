/* Tìm kiếm toàn app (Ctrl K): bài học, kiến thức, phím tắt, thuật ngữ, gỡ rối, điểm mới, rồi danh mục và mục lục tài liệu. */
(function (H) {
  "use strict";
  if (!H.ok) return;
  const { $, $$, list, esc, fold, icon, tr, label, pick, DATA, STORE, to } = H;
  const layer = document.getElementById("layer");
  const TYPES = () => [
    ["lesson", "book-open", tr("Bài học", "Lessons"), 5], ["topic", "graduation-cap", tr("Kiến thức", "Topics"), 6], ["key", "keyboard", tr("Phím tắt", "Shortcuts"), 5],
    ["term", "languages", tr("Thuật ngữ", "Glossary"), 3], ["fix", "life-buoy", tr("Gỡ rối", "Fix it"), 4], ["news", "sparkles", tr("Mới trong 21", "New in 21"), 4],
    ["catalog", "boxes", tr("Danh mục", "Catalog"), 7], ["manual", "library", H.canRead("manual") ? tr("Tài liệu gốc", "Manual") : tr("Tài liệu gốc, mở tab mới", "Manual, opens a new tab"), 6]
  ];

  function baseIndex() {
    const add = (type, title, sub, href, ...words) => ({ type, title, sub, href, name: fold(title), text: fold([title, sub, ...words].join(" ")) });
    return [
      ...H.lessons.map(lesson => add("lesson", pick(lesson), pick(H.moduleOf[lesson.module_id]), to.lesson(lesson), lesson.title_vi, lesson.title_en, lesson.summary)),
      ...H.topics.map(topic => add("topic", topic.title, topic.term, to.topic(topic), H.firstSentence(topic.concept.explanation))),
      ...list(DATA.shortcuts).flatMap(context => context.keys.map(item => ({ ...add("key", label(item), `${(STORE.os() === "mac" ? item.mac : item.windows)} · ${pick(context)}`, `#/shortcuts/${context.id}`, item.vi, item.en, item.mac, item.windows) }))),
      ...H.topics.filter(topic => topic.term).map(topic => add("term", topic.term, H.firstSentence(topic.concept.explanation), `#/glossary/${encodeURIComponent(topic.term)}`)),
      ...H.pitfalls.map(pit => add("fix", pit.mistake, pick(pit.lesson), `#/help/${pit.id}`, pit.fix)),
      ...list(DATA.news).map(item => add("news", label(item), tr(item.d_vi, item.d_en), `#/whats-new/${item.area}`, item.vi, item.en))
    ];
  }
  // Kèm tên chương, vì nhiều tiêu đề trong manual trùng nhau.
  const withChapter = rows => { let chapter = ""; return rows.map(row => { if (row[0] === 1) chapter = row[2]; return [...row, row[0] === 1 ? "" : chapter]; }); };
  const refIndex = data => [
    ...data.catalog.map(row => ({ type: "catalog", title: row[1], sub: [H.kindName(row[0]), row[3], `${tr("tr.", "p.")} ${row[4]}`].filter(Boolean).join(" · "), href: H.pdf("manual", row[4]), external: "manual", page: row[4], name: fold(row[1]), text: fold(`${row[1]} ${row[2]} ${row[3]}`) })),
    ...withChapter(data.manual).map(row => ({ type: "manual", title: row[2], sub: ["Reference Manual", row[3], `${tr("tr.", "p.")} ${row[1]}`].filter(Boolean).join(" · "), href: H.pdf("manual", row[1]), external: "manual", page: row[1], name: fold(row[2]), text: fold(row[2]) })),
    ...data.guide.map(row => ({ type: "manual", title: row[2], sub: `New Features Guide · ${tr("tr.", "p.")} ${row[1]}`, href: H.pdf("new_features", row[1]), external: "new_features", page: row[1], name: fold(row[2]), text: fold(row[2]) }))
  ];
  function find(index, query) {
    const folded = fold(query.trim()), words = folded.split(/\s+/).filter(Boolean);
    if (!words.length) return H.nextLessons().slice(0, 3).map(lesson => ({ type: "lesson", title: pick(lesson), sub: pick(H.moduleOf[lesson.module_id]), href: to.lesson(lesson) }))
      .concat([["Danh mục", "Catalog", "catalog"], ["Phím tắt", "Shortcuts", "shortcuts"]].map(row => ({ type: "page", title: tr(row[0], row[1]), sub: tr("Mở trang", "Open page"), href: `#/${row[2]}` })));
    const rank = item => (item.name === folded ? 0 : item.name.startsWith(folded) ? 1 : item.name.includes(folded) ? 2 : words.every(word => item.name.includes(word)) ? 3 : 4);
    return TYPES().flatMap(([type, , , limit]) => index.filter(item => item.type === type && words.every(word => item.text.includes(word)))
      .map(item => [rank(item), item]).sort((a, b) => a[0] - b[0] || a[1].title.length - b[1].title.length).slice(0, limit).map(row => row[1]));
  }

  let close = null;
  H.openSearch = function () {
    if (close) return;
    const before = document.activeElement;
    let index = baseIndex(), results = [], at = 0;
    layer.innerHTML = `<div class="over-bg"><div class="palette" role="dialog" aria-modal="true" aria-label="${tr("Tìm kiếm", "Search")}">
      <div class="pal-in">${icon("search")}<input type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" aria-label="${tr("Tìm trong Hub", "Search the Hub")}" placeholder="${tr("Tìm bài, công cụ, phím tắt, trang tài liệu", "Search lessons, tools, shortcuts, manual pages")}" autocomplete="off" spellcheck="false"><button class="tool plain" type="button" aria-label="${tr("Đóng", "Close")}">${icon("x")}</button></div>
      <div class="pal-list" id="pal-list" role="listbox" aria-label="${tr("Kết quả", "Results")}"></div>
      <div class="pal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> ${tr("chọn", "select")}</span><span><kbd>Enter</kbd> ${tr("mở", "open")}</span><span><kbd>Esc</kbd> ${tr("đóng", "close")}</span></div></div></div>`;
    const input = $("input", layer), box = $("#pal-list");
    document.body.style.overflow = "hidden";
    const draw = () => {
      results = find(index, input.value); at = Math.min(at, Math.max(0, results.length - 1));
      const types = Object.fromEntries([...TYPES(), ["page", "compass", tr("Trang", "Pages")]].map(row => [row[0], row]));
      let last = "";
      box.innerHTML = results.map((item, i) => {
        const type = types[item.type], header = item.type !== last ? `<div class="pal-head" role="presentation">${icon(type[1])}${esc(type[2])}</div>` : "";
        last = item.type;
        return `${header}<div class="pal-item" role="option" id="pal-${i}" data-i="${i}" aria-selected="${i === at}"><span><b>${esc(item.title)}</b><small>${esc(item.sub)}</small></span>${item.external ? H.pageIcon(item.external) : icon("corner-down-left")}</div>`;
      }).join("") || `<p class="empty" style="border:0">${tr("Không tìm thấy. Thử từ ngắn hơn hoặc tên tiếng Anh trong Resolve.", "Nothing found. Try a shorter word or the name used in Resolve.")}</p>`;
      mark(false);
    };
    const mark = scroll => {
      $$(".pal-item", box).forEach((node, i) => node.setAttribute("aria-selected", i === at));
      if (results.length) input.setAttribute("aria-activedescendant", `pal-${at}`); else input.removeAttribute("aria-activedescendant");
      if (scroll) $(`#pal-${at}`, box)?.scrollIntoView({ block: "nearest" });
    };
    const open = item => { if (!item) return; close(!item.external); if (item.external && H.openReader(item.external, item.page)) return; if (item.external) window.open(item.href, "_blank", "noopener"); else if (location.hash === item.href) H.render(); else location.hash = item.href; };
    close = leaving => { layer.innerHTML = ""; document.body.style.overflow = ""; close = null; if (!leaving) before?.focus?.({ preventScroll: true }); };
    input.addEventListener("input", () => { at = 0; draw(); box.scrollTop = 0; });
    box.addEventListener("mousemove", event => { const node = event.target.closest(".pal-item"); if (node && Number(node.dataset.i) !== at) { at = Number(node.dataset.i); mark(false); } });
    box.addEventListener("click", event => { const node = event.target.closest(".pal-item"); if (node) open(results[node.dataset.i]); });
    $("button", layer).addEventListener("click", () => close());
    $(".over-bg", layer).addEventListener("mousedown", event => { if (event.target === event.currentTarget) close(); });
    $(".palette", layer).addEventListener("keydown", event => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); if (results.length) at = (at + (event.key === "ArrowDown" ? 1 : results.length - 1)) % results.length; mark(true); }
      else if (event.key === "Enter" && event.target === input) { event.preventDefault(); open(results[at]); }
      else if (event.key === "Escape") { event.preventDefault(); close(); }
      else if (event.key === "Tab") { event.preventDefault(); (document.activeElement === input ? $("button", layer) : input).focus(); }
    });
    draw(); input.focus();
    // Danh mục và mục lục tài liệu được tải khi mở ô tìm lần đầu.
    H.loadRef().then(data => { if (close) { index = index.concat(refIndex(data)); draw(); } }, () => {});
  };

  /* Ngăn bên phải, dùng cho Tra manual. */
  H.drawer = function (title, body) {
    const before = document.activeElement;
    layer.innerHTML = `<div class="over-bg" style="padding:0"></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="tool plain" type="button" aria-label="${tr("Đóng", "Close")}">${icon("x")}</button></header><div>${body}</div></aside>`;
    document.body.style.overflow = "hidden";
    const node = $(".drawer", layer);
    const shut = () => { layer.innerHTML = ""; document.body.style.overflow = ""; H.closeDrawer = null; before?.focus?.({ preventScroll: true }); };
    H.closeDrawer = shut;
    $("header button", node).addEventListener("click", shut);
    $(".over-bg", layer).addEventListener("click", shut);
    node.addEventListener("keydown", event => {
      if (event.key === "Escape") return shut();
      if (event.key !== "Tab") return;
      const stops = $$("a[href], button", node), first = stops[0], final = stops[stops.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); final.focus(); }
      else if (!event.shiftKey && document.activeElement === final) { event.preventDefault(); first.focus(); }
    });
    $("header button", node).focus();
  };
  H.closeLayers = () => { close?.(true); H.closeDrawer?.(); };
})(window.Hub);

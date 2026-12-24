/* Các trang: Tổng quan, Lộ trình, Kiến thức, Danh mục, Tài liệu gốc, Mới trong 21, Thuật ngữ, Gỡ rối, Cài đặt. */
(function (H) {
  "use strict";
  if (!H.ok) return;
  const { $, $$, list, esc, rich, fold, icon, tr, pick, label, refs, head, blockHead, more, field, STORE, DATA, CFG, to, views } = H;
  const main = document.getElementById("main");
  const number = value => Number(value || 0).toLocaleString(H.isEn() ? "en-US" : "vi-VN");
  const counts = DATA.counts || {};
  const soon = () => `<span class="tag">${tr("Sắp có bài", "Lessons coming")}</span>`;
  const matcher = query => { const words = fold(query).split(/\s+/).filter(Boolean); return text => { const folded = fold(text); return words.every(word => folded.includes(word)); }; };

  const KINDS = [
    ["node", "workflow", "Node Fusion", "Fusion nodes"], ["modifier", "link", "Modifier Fusion", "Fusion modifiers"],
    ["resolvefx", "wand-sparkles", "Resolve FX", "Resolve FX"], ["fairlightfx", "audio-lines", "Fairlight FX", "Fairlight FX"],
    ["palette", "palette", "Bảng công cụ Color", "Color tools"], ["menu", "menu", "Menu", "Menus"]
  ];
  H.kindName = kind => { const row = KINDS.find(item => item[0] === kind); return row ? tr(row[2], row[3]) : kind; };

  /* ---------- Tổng quan ---------- */
  function ring(value) {
    const length = 2 * Math.PI * 40;
    return `<svg class="ring" viewBox="0 0 100 100" role="img" aria-label="${value}%"><circle class="bg" cx="50" cy="50" r="40"/><circle class="fg" cx="50" cy="50" r="40" transform="rotate(-90 50 50)" stroke-dasharray="${length * value / 100} ${length}" ${value ? "" : 'visibility="hidden"'}/><text x="50" y="58">${value}%</text></svg>`;
  }
  function recentItem(key) {
    const at = key.indexOf(":"), kind = key.slice(0, at), id = key.slice(at + 1);
    if (kind === "lesson" && DATA.lessons[id]) return { href: to.lesson(id), title: pick(DATA.lessons[id]), sub: tr("Bài học", "Lesson"), icon: "book-open" };
    if (kind === "topic" && H.topicById[id]) return { href: `#/topics/${id}`, title: H.topicById[id].title, sub: H.topicById[id].term, icon: "graduation-cap" };
    return null;
  }
  const linkRow = item => `<a class="row" href="${item.href}"><span class="dot">${icon(item.icon)}</span><span class="t"><b>${esc(item.title)}</b><small>${esc(item.sub)}</small></span>${icon("chevron-right")}</a>`;

  views.overview = function () {
    const items = H.trackLessons(), left = H.nextLessons(), done = H.doneCount(items), value = H.percent(items);
    // Ưu tiên bài đang học dở, sau đó là bài chưa học đầu tiên.
    const open = STORE.recent().filter(key => key.startsWith("lesson:")).map(key => DATA.lessons[key.slice(7)]).find(lesson => lesson && left.includes(lesson));
    const next = open || left[0], upcoming = left.filter(lesson => lesson !== next).slice(0, 3);
    const recent = STORE.recent().map(recentItem).filter(Boolean).slice(0, 5);
    const tips = list(DATA.tips), tip = tips.length ? tips[Math.floor(Date.now() / 864e5) % tips.length] : null;
    const track = list(DATA.tracks).find(item => item.id === STORE.track());
    main.innerHTML = `<section class="hero">
      <div class="box hero-main"><h1 tabindex="-1">${done ? tr("Chào bạn quay lại, học tiếp nhé", "Welcome back, pick up where you left off") : tr("Tự học DaVinci Resolve 21.1", "Learn DaVinci Resolve 21.1")}</h1>
        <p>${tr("Bài ngắn có mô phỏng để thử, bước làm trong Resolve và câu hỏi kiểm tra. Mỗi ý đều kèm số trang trong tài liệu gốc.", "Short lessons with demos to try, steps to follow in Resolve, and a quick check. Every point comes with its page in the official manual.")}</p>
        ${next ? `<a class="resume" href="${to.lesson(next)}"><span class="go">${icon("play")}</span><span class="t"><small>${open || done ? tr("Học tiếp", "Continue") : tr("Bắt đầu từ đây", "Start here")} · ${H.minutes(next)} ${tr("phút", "min")}</small><b>${esc(pick(next))}</b><small>${esc(pick(H.moduleOf[next.module_id]))}</small></span>${icon("arrow-right")}</a>`
          : `<a class="resume" href="#/path"><span class="go">${icon("route")}</span><span class="t"><b>${tr("Bạn đã học hết các bài hiện có", "You have finished every available lesson")}</b><small>${tr("Xem lộ trình để biết bài nào đang được soạn", "See the path for what is coming")}</small></span>${icon("arrow-right")}</a>`}</div>
      <div class="box"><div class="ringbox">${ring(value)}<div><small>${track ? esc(pick(track)) : tr("Toàn bộ lộ trình", "Whole path")}</small><b>${done}/${items.length} ${tr("bài", "lessons")}</b><small>${tr("trên các bài đã có", "of the lessons available now")}</small></div></div>
        <div class="meters">${H.trackModules().filter(module => module.ready.length).slice(0, 5).map(module => `<div><span><span>${esc(pick(module))}</span><span class="num">${H.doneCount(module.ready)}/${module.ready.length}</span></span>${H.bar(H.percent(module.ready), pick(module))}</div>`).join("")}</div></div></section>

      <section class="block split"><div>${blockHead("target", tr("Tiếp theo trong lộ trình", "Next on your path"), more("#/path", tr("Xem lộ trình", "See the path")))}
        ${upcoming.length ? `<div class="rows">${upcoming.map(H.lessonRow).join("")}</div>` : `<p class="empty">${tr("Không còn bài nào đang chờ trong lộ trình này.", "Nothing else is waiting on this path.")}</p>`}</div>
        ${tip ? `<div class="box tipcard"><h3>${icon("lightbulb")}${tr("Mẹo hôm nay", "Tip of the day")}</h3><p>${esc(label(tip))}</p>${refs([tip])}<p>${more("#/shortcuts", tr("Luyện phím tắt", "Practice shortcuts"))}</p></div>` : ""}</section>

      <section class="block">${blockHead("compass", tr("Khám phá", "Explore"))}<div class="grid4">${[
        ["#/path", "route", tr("Lộ trình", "Learning path"), tr(`${H.lessons.length} bài học được, ${H.plannedCount} bài theo kế hoạch`, `${H.lessons.length} lessons ready of ${H.plannedCount} planned`)],
        ["#/topics", "graduation-cap", tr("Kiến thức", "Topics"), tr(`${H.topics.length} khái niệm giải thích bằng tiếng Việt`, `${H.topics.length} concepts explained`)],
        ["#/catalog", "boxes", tr("Danh mục", "Catalog"), tr(`${number(counts.catalog)} node, hiệu ứng, công cụ và menu`, `${number(counts.catalog)} nodes, effects, tools, and menus`)],
        ["#/shortcuts", "keyboard", tr("Phím tắt", "Shortcuts"), tr("Bàn phím ảo và luyện phản xạ", "Virtual keyboard and reflex drill")]
      ].map(([href, ic, title, text]) => `<a class="box tile lift" href="${href}">${icon(ic)}<b>${title}</b><small>${text}</small></a>`).join("")}</div></section>

      <section class="block">${blockHead("search", tr("Tra nhanh theo công việc", "Look up by task"))}<div class="grid3">${H.groups.map(groupTile).join("")}</div></section>

      <section class="block">${blockHead("boxes", tr("Mở danh mục", "Browse the catalog"))}<div class="chips">${KINDS.map(([id, ic]) => `<a class="chip" href="#/catalog/${id}">${icon(ic)}${esc(H.kindName(id))}<small>${number(counts[id])}</small></a>`).join("")}</div></section>

      <section class="block split"><div>${recent.length ? blockHead("history", tr("Xem gần đây", "Recently viewed")) + `<div class="rows">${recent.map(linkRow).join("")}</div>` : blockHead("history", tr("Xem gần đây", "Recently viewed")) + `<p class="empty">${tr("Bài và kiến thức bạn mở sẽ hiện ở đây.", "Lessons and topics you open will show up here.")}</p>`}</div>
        <div>${blockHead("sparkles", tr("Mới trong 21", "New in 21"), more("#/whats-new", tr("Xem tất cả", "See all")))}<div class="rows">${list(DATA.news).filter(item => item.hot).slice(0, 5).map(item => `<a class="row" href="#/whats-new"><span class="t"><b>${esc(label(item))}</b><small>${esc(tr(item.d_vi, item.d_en))}</small></span></a>`).join("")}</div></div></section>

      <section class="block">${blockHead("layers", tr("Nội dung đã có", "What is covered so far"))}<div class="box" style="padding:20px 24px"><div class="meters grid2" style="margin:0;gap:18px 32px">${H.modules.map(module => { const share = Math.round(module.ready.length / (module.planned.length || 1) * 100); return `<div><span><span>${esc(pick(module))}</span><span class="num">${module.ready.length}/${module.planned.length}</span></span>${H.bar(share, pick(module))}</div>`; }).join("")}</div></div></section>`;
  };
  function groupTile(group) {
    const topics = H.topics.filter(topic => topic.group === group.id).length;
    return `<a class="box tile side lift" href="#/topics/${group.id}">${icon(group.icon)}<span><b>${esc(pick(group))}</b><small>${esc(pick(group, "desc"))}</small>${topics ? "" : soon()}</span></a>`;
  }

  /* ---------- Lộ trình ---------- */
  views.path = function () {
    const tracks = [{ id: "", title_vi: "Tất cả", title_en: "Everything" }, ...list(DATA.tracks)];
    const shown = H.trackModules(), next = H.nextLessons()[0];
    const ready = shown.reduce((sum, module) => sum + module.ready.length, 0), planned = shown.reduce((sum, module) => sum + module.planned.length, 0);
    main.innerHTML = head(tr("Lộ trình", "Learning path"), tr(`${planned} bài trong ${shown.length} module, từ nền tảng đến chuyên sâu. ${ready} bài đã học được, các bài còn lại đang soạn.`, `${planned} lessons in ${shown.length} modules, from the basics to advanced work. ${ready} are ready and the rest are being written.`)) +
      `<div class="chips" role="group" aria-label="${tr("Chọn hướng học", "Choose a track")}">${tracks.map(track => `<button class="chip" type="button" data-track="${esc(track.id)}" aria-pressed="${STORE.track() === track.id}">${esc(pick(track))}</button>`).join("")}</div>` +
      list(DATA.stages).map(stage => {
        const group = shown.filter(module => module.stage === stage.id);
        return group.length ? `<section class="stage"><h2><span class="n">${stage.id}</span>${esc(tr(stage.title_vi, (DATA.stages_en || {})[stage.id] || stage.title_vi))}</h2>${group.map(module => {
          const open = module.ready.length && (!next || next.module_id === module.id || H.doneCount(module.ready) < module.ready.length);
          return `<details class="box module" style="--mod:${module.color}" ${open ? "open" : ""}><summary><span class="dot num">${Number(module.id.slice(1))}</span><span class="t"><h3>${esc(pick(module))}</h3><p>${esc(pick(module, "summary"))}</p></span><span class="count">${module.ready.length ? `${H.doneCount(module.ready)}/${module.ready.length} ${tr("đã học", "done")}` : tr("sắp có", "coming")}</span>${icon("chevron-right")}</summary>
            <div class="rows">${module.planned.map(item => DATA.lessons[item.id] ? H.lessonRow(DATA.lessons[item.id]) : `<div class="row soon"><span class="dot">${Number(item.id.split("-")[1])}</span><span class="t"><b>${esc(pick(item))}</b></span><span class="tag">${tr("Sắp có", "Coming")}</span></div>`).join("")}</div></details>`;
        }).join("")}</section>` : "";
      }).join("");
    $$("[data-track]", main).forEach(node => node.addEventListener("click", () => { STORE.set("track", node.dataset.track); H.drawSide(); views.path(); $(`[data-track="${STORE.track()}"]`, main).focus(); }));
  };

  /* ---------- Kiến thức ---------- */
  views.topics = function (id) {
    const topic = H.topicById[id], group = H.groups.find(item => item.id === id);
    if (topic) return topicPage(topic);
    const chips = `<div class="chips" style="margin-bottom:20px"><a class="chip" href="#/topics" ${group ? "" : 'aria-current="page"'}>${tr("Tất cả", "All")}<small>${H.topics.length}</small></a>${H.groups.map(item => { const n = H.topics.filter(entry => entry.group === item.id).length; return `<a class="chip" href="#/topics/${item.id}" ${item === group ? 'aria-current="page"' : ""}>${icon(item.icon)}${esc(pick(item))}<small>${n}</small></a>`; }).join("")}</div>`;
    const pool = group ? H.topics.filter(item => item.group === group.id) : H.topics;
    main.innerHTML = head(group ? pick(group) : tr("Kiến thức", "Topics"), group ? esc(pick(group, "desc")) : tr("Từng khái niệm tách khỏi bài học để tra nhanh, kèm bài liên quan và trang tài liệu.", "Single concepts pulled out of the lessons for quick lookup, with related lessons and manual pages.")) + chips +
      H.viNotice("Topic pages are written in Vietnamese for now. The original English terms are shown next to each title.") +
      (pool.length ? `<div class="tools">${field("topic-q", tr("Lọc theo tên hoặc thuật ngữ", "Filter by name or term"))}</div><div id="topic-list"></div>`
        : `<div class="empty">${tr("Nhóm này chưa có bài. Trong lúc chờ, bạn có thể mở thẳng các chương bên dưới.", "No lessons in this group yet. Until then, the chapters below open the manual directly.")}</div>`) +
      (group ? `<section class="block">${blockHead("library", tr("Chương trong tài liệu gốc", "Chapters in the manual"))}<div class="box">${group.pages.map(item => `<a class="mlink flat" lang="en" href="${H.pdf("manual", item.page)}" target="_blank" rel="noopener"><span>${esc(item.title)}</span><span>${tr("tr.", "p.")} ${item.page}</span></a>`).join("")}</div></section>` : "");
    if (!pool.length) return;
    const draw = () => {
      const ok = matcher($("#topic-q").value), found = pool.filter(item => ok(`${item.title} ${item.term}`));
      const byLesson = H.lessons.map(lesson => [lesson, found.filter(item => item.lesson === lesson)]).filter(row => row[1].length);
      $("#topic-list").innerHTML = byLesson.length ? byLesson.map(([lesson, items]) => `<section class="block" style="margin-top:28px"><div class="block-head"><h3>${esc(pick(lesson))}</h3>${more(to.lesson(lesson), tr("Mở bài học", "Open lesson"))}</div><div class="grid3">${items.map(H.topicCard).join("")}</div></section>`).join("") : `<p class="empty">${tr("Không có khái niệm nào khớp. Thử tên tiếng Anh trong Resolve.", "No topic matches. Try the name used in Resolve.")}</p>`;
    };
    $("#topic-q").addEventListener("input", draw);
    draw();
  };
  function topicPage(topic) {
    const { concept, lesson } = topic, group = H.groups.find(item => item.id === topic.group);
    const siblings = H.topics.filter(item => item.lesson === lesson && item !== topic).slice(0, 6);
    const related = [lesson, ...list(lesson.related_lesson_ids).map(id => DATA.lessons[id]).filter(Boolean)];
    STORE.visit("topic", topic.id);
    main.innerHTML = `<div class="lesson" style="--mod:${H.color(lesson)}"><article><nav class="crumb" aria-label="${tr("Vị trí", "Breadcrumb")}"><a href="#/topics">${tr("Kiến thức", "Topics")}</a>${group ? `${icon("chevron-right")}<a href="#/topics/${group.id}">${esc(pick(group))}</a>` : ""}</nav>
      <h1 tabindex="-1"${H.viOnly()}>${esc(topic.title)}</h1><p class="term" lang="en" style="font-size:16px;margin-top:8px">${esc(topic.term)}</p>${concept.studio_only ? `<p style="margin-top:12px"><span class="tag studio">${tr("Chỉ có ở bản Studio", "Studio only")}</span></p>` : ""}
      ${H.isEn() ? `<div style="margin-top:20px">${H.viNotice("This topic is written in Vietnamese. An English version is not available yet.")}</div>` : ""}
      <div${H.viOnly()}><p class="lede">${rich(concept.explanation)}</p>
      ${concept.analogy ? `<p class="aside" style="margin-top:20px"><b>${tr("Dễ hình dung:", "Think of it as:")}</b> ${rich(concept.analogy)}</p>` : ""}${concept.example ? `<p class="aside" style="margin-top:16px"><b>${tr("Ví dụ:", "Example:")}</b> ${rich(concept.example)}</p>` : ""}</div>
      <section class="sec"><h2>${icon("book-open-text")}${tr("Trang tài liệu", "Manual pages")}</h2>${refs(concept.manual_page_ref) || `<p class="refs">${tr("Chưa gắn trang.", "No page linked yet.")}</p>`}</section>
      <section class="sec"><h2>${icon("book-open")}${tr("Bài học liên quan", "Related lessons")}</h2><div class="rows" style="margin-top:16px">${related.map(H.lessonRow).join("")}</div></section>
      <div class="finish"><a class="btn primary" href="${to.lesson(lesson, concept.id)}">${tr("Xem trong bài học", "See it in the lesson")}${icon("arrow-right")}</a></div></article>
      <aside><h2 style="font-size:16px;margin-bottom:12px">${tr("Cùng bài này", "From the same lesson")}</h2><div class="rows">${siblings.map(H.topicCard).join("")}</div></aside></div>`;
  }

  /* ---------- Danh mục ---------- */
  const waiting = () => `<p class="empty" role="status">${tr("Đang tải danh sách", "Loading the list")}</p>`;
  const failed = () => `<p class="empty">${tr("Không tải được dữ liệu tra cứu. Chạy lệnh python hub_tool.py build trong thư mục hub, rồi tải lại trang.", "The reference data did not load. Run python hub_tool.py build in the hub folder, then reload.")}</p>`;
  // Trang nào cần dữ liệu nặng thì chờ tải; người dùng rời trang trước khi xong thì bỏ qua.
  function withRef(box, draw) {
    box.innerHTML = waiting();
    H.loadRef().then(data => { if (box.isConnected) draw(data); }, () => { if (box.isConnected) box.innerHTML = failed(); });
  }
  views.catalog = function (kind) {
    const active = KINDS.some(item => item[0] === kind) ? kind : "";
    main.innerHTML = head(tr("Danh mục", "Catalog"), tr("Mọi node, hiệu ứng, bảng công cụ và menu, giữ tên tiếng Anh đúng như trong Resolve. Bấm số trang để đọc phần mô tả trong tài liệu gốc.", "Every node, effect, tool, and menu under the name used in Resolve. Select a page number to read its entry in the manual.")) +
      `<div class="chips" style="margin-bottom:16px"><a class="chip" href="#/catalog" ${active ? "" : 'aria-current="page"'}>${tr("Tất cả", "All")}<small>${number(counts.catalog)}</small></a>${KINDS.map(([id, ic]) => `<a class="chip" href="#/catalog/${id}" ${id === active ? 'aria-current="page"' : ""}>${icon(ic)}${esc(H.kindName(id))}<small>${number(counts[id])}</small></a>`).join("")}</div>
      <div class="tools">${field("cat-q", tr("Tìm theo tên, viết tắt hoặc nhóm", "Search by name, abbreviation, or group"))}<label class="check"><input type="checkbox" id="cat-studio">${tr("Chỉ mục của bản Studio", "Studio only")}</label><span class="count" id="cat-n" role="status"></span></div><div id="cat-list"></div>`;
    const box = $("#cat-list");
    withRef(box, data => {
      const rows = data.catalog.filter(row => !active || row[0] === active);
      const draw = () => {
        const ok = matcher($("#cat-q").value), studio = $("#cat-studio").checked;
        const found = rows.filter(row => ok(`${row[1]} ${row[2]} ${row[3]}`) && (!studio || row[5]));
        const sections = new Map();
        found.forEach(row => { const name = (active ? "" : H.kindName(row[0]) + (row[3] ? ": " : "")) + row[3] || H.kindName(row[0]); sections.set(name, [...(sections.get(name) || []), row]); });
        $("#cat-n").textContent = tr(`${number(found.length)} mục`, `${number(found.length)} items`);
        box.innerHTML = found.length ? [...sections].map(([name, items]) => `<section class="block" style="margin-top:24px"><div class="block-head"><h3>${esc(name)}</h3><span class="count">${items.length}</span></div><ul class="box cat">${items.map(row =>
          `<li><span lang="en"><b>${esc(row[1])}</b>${row[2] ? `<code>${esc(row[2])}</code>` : ""}${row[5] ? '<span class="tag studio">Studio</span>' : ""}</span>${H.pageLink("manual", row[4], row[1])}</li>`).join("")}</ul></section>`).join("")
          : `<p class="empty">${tr("Không có mục nào khớp. Thử tên tiếng Anh ngắn hơn.", "Nothing matches. Try a shorter name.")}</p>`;
      };
      $("#cat-q").addEventListener("input", draw); $("#cat-studio").addEventListener("change", draw);
      draw();
    });
  };

  /* ---------- Tài liệu gốc ---------- */
  views.manual = function (which) {
    const source = which === "new-features" ? "new_features" : "manual";
    main.innerHTML = head(tr("Tài liệu gốc", "Manual"), tr("Mục lục hai tài liệu chính thức của Blackmagic Design. ", "The table of contents of Blackmagic Design's two official documents. ") + (H.canRead(source) ? tr("Bấm một mục để đọc ngay trong Hub.", "Select an entry to read it here.") : tr("Hub chỉ dẫn tới đúng trang, nội dung đầy đủ nằm trong PDF trên trang của hãng. Muốn đọc ngay trong Hub, xem mục Tài liệu gốc trong Cài đặt.", "The Hub only points to the right page; the full text stays in the PDFs on their site. To read it here, see Manual files in Settings."))) +
      `<div class="chips" style="margin-bottom:16px"><a class="chip" href="#/manual" ${source === "manual" ? 'aria-current="page"' : ""}>${icon("library")}Reference Manual 21.1</a><a class="chip" href="#/manual/new-features" ${source === "manual" ? "" : 'aria-current="page"'}>${icon("sparkles")}New Features Guide 21</a></div>
      <div class="tools">${field("man-q", tr("Tìm tiêu đề, bằng tiếng Anh", "Search headings"))}<a class="btn" href="${esc(CFG.pdfUrls[source])}" target="_blank" rel="noopener">${H.canRead(source) ? `${icon("book-open")}${tr("Mở khung đọc", "Open the reader")}` : `${icon("external-link")}${tr("Mở PDF", "Open the PDF")} (${CFG.pdfSizes[source]})`}</a></div><div id="man-list"></div>`;
    const box = $("#man-list");
    const line = (row, cls = "", path = "") => `<a class="mlink ${cls}" href="${esc(H.pdf(source, row[1]))}" target="_blank" rel="noopener"><span>${esc(row[2])}${path ? `<small>${esc(path)}</small>` : ""}</span><span>${tr("tr.", "p.")} ${row[1]}</span></a>`;
    withRef(box, data => {
      const rows = source === "manual" ? data.manual : data.guide;
      const nest = (items, depth) => {
        const out = [];
        items.forEach(row => { if (row[0] === depth || !out.length) out.push({ row, kids: [] }); else out[out.length - 1].kids.push(row); });
        return out;
      };
      const branch = ({ row, kids }) => kids.length ? `<details><summary>${icon("chevron-right")}<span>${esc(row[2])}</span><span class="count">${tr("tr.", "p.")} ${row[1]}</span></summary>${line([row[0], row[1], tr("Mở đầu chương", "Start of this chapter")])}${nest(kids, row[0] + 1).map(item => item.kids.length ? branch(item) : line(item.row)).join("")}</details>` : line(row, "flat");
      const paths = []; let one = "", two = "";
      rows.forEach(row => { if (row[0] === 1) { one = row[2]; two = ""; paths.push(""); } else if (row[0] === 2) { two = row[2]; paths.push(one); } else paths.push([one, two].filter(Boolean).join(" / ")); });
      const tree = `<div class="box mtree" lang="en">${nest(rows, 1).map(branch).join("")}</div>`;
      const draw = () => {
        const query = $("#man-q").value.trim();
        if (!query) { box.innerHTML = tree; return; }
        const ok = matcher(query), found = rows.map((row, i) => [row, paths[i]]).filter(([row]) => ok(row[2]));
        box.innerHTML = found.length ? `<p class="count" role="status" style="margin-bottom:10px">${tr(`${number(found.length)} tiêu đề`, `${number(found.length)} headings`)}${found.length > 150 ? tr(", hiện 150 mục đầu", ", first 150 shown") : ""}</p><div class="box" lang="en">${found.slice(0, 150).map(([row, path]) => line(row, "flat", path)).join("")}</div>`
          : `<p class="empty">${tr("Không có tiêu đề nào khớp. Mục lục dùng tiếng Anh, ví dụ proxy, tracking, loudness.", "No heading matches. Try another word, such as proxy, tracking, or loudness.")}</p>`;
      };
      $("#man-q").addEventListener("input", draw);
      draw();
    });
  };

  /* ---------- Mới trong 21 ---------- */
  views["whats-new"] = function (area) {
    const areas = DATA.news_areas || {}, active = areas[area] ? area : "";
    const items = list(DATA.news).filter(item => !active || item.area === active);
    main.innerHTML = head(tr("Mới trong DaVinci Resolve 21", "New in DaVinci Resolve 21"), tr("Tóm tắt tự viết từ New Features Guide tháng 4/2026. Tài liệu này ra cùng bản beta, nên vài chi tiết có thể khác ở bản bạn đang dùng.", "Our own summaries of the April 2026 New Features Guide. It was written for the beta, so some details may differ in your version."), `<a class="btn" href="#/manual/new-features">${icon("library")}${tr("Xem mục lục đầy đủ", "See the full contents")}</a>`) +
      `<div class="chips" style="margin-bottom:20px"><a class="chip" href="#/whats-new" ${active ? "" : 'aria-current="page"'}>${tr("Tất cả", "All")}<small>${list(DATA.news).length}</small></a>${Object.entries(areas).map(([id, names]) => `<a class="chip" href="#/whats-new/${id}" ${id === active ? 'aria-current="page"' : ""}>${esc(tr(...names))}<small>${list(DATA.news).filter(item => item.area === id).length}</small></a>`).join("")}</div>
      <div class="grid3">${items.map(item => `<article class="box news"><span class="tag new">${esc(tr(...(areas[item.area] || ["", ""])))}</span><h3>${esc(label(item))}</h3><p>${esc(tr(item.d_vi, item.d_en))}</p>${refs([{ source: "new_features", page: item.page }])}</article>`).join("")}</div>`;
  };

  /* ---------- Thuật ngữ ---------- */
  views.glossary = function (term) {
    const seen = new Set();
    const items = H.topics.filter(item => item.term && !seen.has(fold(item.term)) && seen.add(fold(item.term))).sort((a, b) => a.term.localeCompare(b.term, "en"));
    main.innerHTML = head(tr("Thuật ngữ", "Glossary"), tr(`${items.length} thuật ngữ giữ nguyên tiếng Anh như trong Resolve, kèm nghĩa ngắn. Danh sách dài thêm khi có bài mới.`, `${items.length} terms as they appear in Resolve, each with a short meaning. The list grows with every new lesson.`)) + H.viNotice("Meanings are written in Vietnamese for now.") +
      `<div class="tools">${field("gl-q", tr("Tìm thuật ngữ hoặc nghĩa", "Search terms or meanings"))}</div><div id="gl-list"></div>`;
    const input = $("#gl-q");
    const draw = () => {
      const ok = matcher(input.value), found = items.filter(item => ok(`${item.term} ${item.title} ${H.firstSentence(item.concept.explanation)}`));
      $("#gl-list").innerHTML = found.length ? `<dl class="box">${found.map(item => `<div class="gloss"><dt lang="en">${esc(item.term)}</dt><dd${H.viOnly()}>${esc(H.firstSentence(item.concept.explanation))} <a class="link" href="${to.topic(item)}">${tr("Xem thêm", "More")}</a></dd></div>`).join("")}</dl>` : `<p class="empty">${tr("Chưa có thuật ngữ này.", "This term is not here yet.")}</p>`;
    };
    if (term) input.value = term;
    input.addEventListener("input", draw);
    draw();
  };

  /* ---------- Gỡ rối ---------- */
  views.help = function (open) {
    main.innerHTML = head(tr("Gỡ rối", "Fix it"), tr("Lỗi hay gặp, nguyên nhân và cách sửa, gom từ các bài học.", "Common problems, their causes, and fixes, gathered from the lessons.")) + H.viNotice("These entries are written in Vietnamese for now.") +
      `<div class="tools">${field("fix-q", tr("Mô tả vấn đề, ví dụ mất media", "Describe the problem"))}</div><div id="fix-list"${H.viOnly()}></div>`;
    const draw = () => {
      const query = $("#fix-q").value, ok = matcher(query), found = H.pitfalls.filter(pit => ok(`${pit.mistake} ${pit.why} ${pit.fix}`));
      $("#fix-list").innerHTML = H.modules.map(module => [module, found.filter(pit => pit.lesson.module_id === module.id)]).filter(row => row[1].length).map(([module, pits]) => `<section class="block" style="margin-top:28px"><div class="block-head"><h2>${esc(pick(module))}</h2></div>${pits.map(pit =>
        `<details class="box fix" id="fix-${pit.id}" ${pit.id === open ? "open" : ""}><summary>${icon("chevron-right")}<span>${esc(pit.mistake)}</span></summary><div>${pit.why ? `<p><b>${tr("Vì sao:", "Why:")}</b> ${rich(pit.why)}</p>` : ""}<p><b>${tr("Cách sửa:", "Fix:")}</b> ${rich(pit.fix)}</p>${pit.basis === "practice" ? `<div class="refs"><span class="basis">${tr("Kinh nghiệm chung, không trích từ manual", "General practice, not from the manual")}</span></div>` : refs(pit.manual_page_ref)}${more(to.lesson(pit.lesson, "loi"), tr("Mở bài học", "Open lesson"))}</div></details>`).join("")}</section>`).join("") || `<p class="empty">${tr("Chưa có mục nào khớp. Thử từ khác hoặc tìm trong Tài liệu gốc.", "Nothing matches. Try another word or search the Manual.")}</p>`;
    };
    $("#fix-q").addEventListener("input", draw);
    draw();
    if (open) document.getElementById(`fix-${open}`)?.scrollIntoView({ block: "center" });
  };

  /* ---------- Cài đặt ---------- */
  views.settings = function () {
    const seg = (name, options, value) => `<div class="seg" role="group">${options.map(([id, text]) => `<button type="button" data-set="${name}" data-value="${id}" aria-pressed="${id === value}">${esc(text)}</button>`).join("")}</div>`;
    const row = (title, text, control) => `<div class="setting"><div><b>${title}</b><p>${text}</p></div>${control}</div>`;
    main.innerHTML = head(tr("Cài đặt", "Settings")) + `<div class="box">
      ${row(tr("Ngôn ngữ", "Language"), tr("Phần nào chưa dịch sẽ hiện bản còn lại.", "Anything not translated yet shows in the other language."), seg("lang", [["vi", "Tiếng Việt"], ["en", "English"]], STORE.lang()))}
      ${row(tr("Giao diện", "Theme"), tr("Tối là mặc định, giống Resolve.", "Dark is the default, like Resolve."), seg("theme", [["dark", tr("Tối", "Dark")], ["light", tr("Sáng", "Light")]], STORE.theme()))}
      ${row(tr("Phím tắt theo máy", "Shortcut style"), tr("Phím Windows được đổi từ phím macOS theo quy tắc trong manual.", "Windows keys are converted from the macOS keys using the manual's rule."), H.osSwitch())}
      ${row(tr("Hướng học", "Track"), tr("Lọc lộ trình và gợi ý ở Tổng quan.", "Filters the path and the suggestions on Overview."), seg("track", [["", tr("Tất cả", "Everything")], ...list(DATA.tracks).map(track => [track.id, pick(track)])], STORE.track()))}
      ${row(tr("Tiến độ học", "Progress"), STORE.isPersistent() ? tr("Được lưu trên trình duyệt này.", "Saved in this browser.") : tr("Trình duyệt đang chặn lưu trữ, tiến độ sẽ mất khi đóng trang.", "Your browser blocks storage, so progress is lost when you close the page."), `<button class="btn danger" type="button" id="reset">${tr("Xóa tiến độ", "Clear progress")}</button>`)}</div><section id="files" style="margin-top:36px"></section>`;
    files(row, seg);
    $$("[data-set]", main).forEach(node => node.addEventListener("click", () => H.setPref(node.dataset.set, node.dataset.value, `[data-set="${node.dataset.set}"][data-value="${node.dataset.value}"]`)));
    const button = $("#reset");
    button.addEventListener("click", () => {
      if (!button.dataset.armed) {
        button.dataset.armed = "1";
        button.textContent = tr("Bấm lần nữa để xóa hết tiến độ và điểm", "Select again to clear all progress and scores");
        setTimeout(() => { if (button.isConnected && button.dataset.armed) { delete button.dataset.armed; button.textContent = tr("Xóa tiến độ", "Clear progress"); } }, 5000);
        return;
      }
      STORE.reset(); delete button.dataset.armed; button.textContent = tr("Đã xóa tiến độ", "Progress cleared"); H.drawSide();
    });
  };

  // Tài liệu gốc: file đang lưu trong trình duyệt này, và cách mở khi bấm số trang.
  function files(row, seg) {
    const box = $("#files"), LIB = H.library, sources = Object.keys(CFG.pdfUrls), local = sources.filter(H.isLocal);
    const title = source => (source === "manual" ? "Reference Manual 21.1" : "New Features Guide 21");
    const size = bytes => `${number(Math.max(1, Math.round(bytes / 1e6)))} MB`;
    const state = source => {
      if (H.isLocal(source)) return tr("Đọc thẳng từ thư mục dự án trên máy này, không chép vào trình duyệt.", "Read straight from the project folder on this computer; nothing is copied into the browser.");
      const saved = LIB.info(source), part = LIB.progress(source);
      if (!saved) return tr("Chưa có file.", "No file yet.");
      const day = new Date(saved.savedAt).toLocaleDateString(H.isEn() ? "en-GB" : "vi-VN");
      return `${esc(saved.name)}, ${size(saved.size)}, ${tr("lưu ngày", "saved")} ${day}. ${part === 1 ? tr("Đã tìm chữ được trong toàn tài liệu.", "Text search covers the whole document.") : part ? tr(`Đang chuẩn bị tìm chữ, ${Math.round(part * 100)}%.`, `Preparing text search, ${Math.round(part * 100)}%.`) : tr("Phần tìm chữ sẽ được chuẩn bị tiếp khi bạn mở khung đọc.", "Text search is prepared while the reader is open.")}`;
    };
    const buttons = source => (H.isLocal(source) || !LIB.supported ? "" : LIB.info(source)
      ? `<div class="r-acts" style="margin:0"><button class="btn small" type="button" data-choose="${source}">${tr("Thay file", "Replace")}</button><button class="btn small danger" type="button" data-drop="${source}">${tr("Xóa khỏi trình duyệt", "Delete from browser")}</button></div>`
      : `<button class="btn small" type="button" data-choose="${source}">${tr("Chọn file PDF", "Choose the PDF")}</button>`);
    box.innerHTML = H.blockHead("library", tr("Tài liệu gốc", "Manual files")) + (!LIB.supported && !local.length
      ? `<div class="note">${icon("info")}<p>${tr("Cách mở này không có khung đọc, nên số trang mở trên trang của hãng. Để đọc ngay trong Hub, hãy dùng bản web, hoặc chạy Mo-Resolve-Hub.bat trên máy có sẵn PDF.", "The reader is not available when the Hub is opened this way, so page numbers open their site. To read here, use the web version, or run Mo-Resolve-Hub.bat on a computer that has the PDFs.")}</p></div>`
      : `<div class="box">${local.length === sources.length ? "" : row(tr("Khi bấm số trang", "When you select a page number"), tr("Đọc trong Hub cần file PDF của bạn, chọn một lần ở dưới.", "Reading in the Hub needs your own PDF, chosen once below."), seg("manual", [["hub", tr("Đọc trong Hub", "Read in the Hub")], ["site", tr("Mở trang của hãng", "Open their site")]], STORE.manual()))}
        ${sources.map(source => `<div class="setting" data-file="${source}"><div><b>${title(source)}</b><p>${state(source)}</p></div>${buttons(source)}</div>`).join("")}</div>
        ${local.length === sources.length ? "" : `<h3 style="margin:24px 0 10px;font-size:16px">${tr("File của bạn được xử lý thế nào", "What happens to your file")}</h3>${H.fileFacts()}`}`);
    if (!box.dataset.wired) {
      box.dataset.wired = "1";
      box.addEventListener("click", event => {
        const choose = event.target.closest("[data-choose]"), drop = event.target.closest("[data-drop]");
        if (choose) H.openReader(choose.dataset.choose, 0, true);
        if (!drop) return;
        if (drop.dataset.armed) { LIB.remove(drop.dataset.drop).then(() => $(`[data-choose="${drop.dataset.drop}"]`, box)?.focus()); return; }
        drop.dataset.armed = "1"; drop.textContent = tr("Bấm lần nữa để xóa", "Select again to delete");
        setTimeout(() => { if (drop.isConnected) { delete drop.dataset.armed; drop.textContent = tr("Xóa khỏi trình duyệt", "Delete from browser"); } }, 5000);
      });
    }
    const update = event => {
      if (!box.isConnected) { document.removeEventListener("hub-library", update); return; }
      const line = $(`[data-file="${event.detail}"]`, box);
      if (!line) return;
      $("p", line).innerHTML = state(event.detail);
      const has = Boolean($("[data-drop]", line)), now = Boolean(LIB.info(event.detail));
      if (has !== now) { line.lastElementChild.remove(); line.insertAdjacentHTML("beforeend", buttons(event.detail)); }
    };
    document.addEventListener("hub-library", update);
  }

  views.missing = function () {
    main.innerHTML = head(tr("Không tìm thấy trang này", "This page does not exist"), tr("Bài có thể chưa được soạn.", "The lesson may not be written yet.")) + `<a class="btn" href="#/path">${tr("Xem lộ trình", "See the path")}</a>`;
  };
})(window.Hub);

/* Dữ liệu đã chuẩn bị và các mảnh giao diện dùng chung. Mọi trang lấy từ window.Hub. */
window.Hub = (function () {
  "use strict";
  const CFG = window.HUB_CONFIG, STORE = window.HubStore, DATA = window.HUB_DATA;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const list = value => (Array.isArray(value) ? value : []);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Câu có "Cần kiểm lại" được tô nền để người đọc biết thông tin chưa chắc chắn.
  const rich = value => esc(value).replace(/Cần kiểm lại[^.]*\./g, '<span class="verify">$&</span>');
  const fold = value => String(value ?? "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const icon = (name, extra = "") => `<svg class="i ${extra}" viewBox="0 0 24 24" aria-hidden="true">${window.HUB_ICONS[name] || ""}</svg>`;

  /* ---------- Ngôn ngữ ---------- */
  const isEn = () => STORE.lang() === "en";
  const tr = (vi, en) => (isEn() ? en : vi);
  // Lấy trường theo ngôn ngữ đang chọn; thiếu bản này thì hiện bản kia.
  const pick = (item, field = "title") => (isEn() ? item[`${field}_en`] || item[`${field}_vi`] : item[`${field}_vi`] || item[`${field}_en`]) || "";
  const label = item => tr(item.vi, item.en) || item.vi || item.en;
  // Đánh dấu phần chỉ có tiếng Việt để trình đọc màn hình đọc đúng.
  const viOnly = () => (isEn() ? ' lang="vi"' : "");
  const viNotice = text => (isEn() ? `<div class="note">${icon("info")}<p>${text}</p></div>` : "");

  if (!DATA || !Array.isArray(DATA.modules) || !DATA.lessons) return { ok: false, $, icon, CFG, STORE };

  /* ---------- Dữ liệu ---------- */
  const modules = DATA.modules.map(module => ({
    ...module,
    summary_vi: module.summary, summary_en: (DATA.module_summaries_en || {})[module.id],
    color: CFG.moduleColors[module.id] || CFG.defaultColor,
    planned: list(module.lessons),
    ready: list(module.lessons).map(item => DATA.lessons[item.id]).filter(Boolean)
  }));
  const moduleOf = Object.fromEntries(modules.map(module => [module.id, module]));
  const lessons = modules.flatMap(module => module.ready);
  const plannedCount = modules.reduce((sum, module) => sum + module.planned.length, 0);
  const groups = list(DATA.groups);
  const groupOf = moduleId => groups.find(group => group.modules.includes(moduleId));
  const topics = lessons.flatMap(lesson => list(lesson.concepts).map(concept => ({
    id: `${lesson.id}-${concept.id}`, lesson, concept, title: concept.title, term: concept.term_en || "",
    group: (groupOf(lesson.module_id) || {}).id
  })));
  const topicById = Object.fromEntries(topics.map(topic => [topic.id, topic]));
  const pitfalls = lessons.flatMap(lesson => list(lesson.common_pitfalls).map((pit, i) => ({ ...pit, id: `${lesson.id}-${i + 1}`, lesson })));

  const minutes = lesson => Number(lesson.estimated_minutes) || 0;
  const doneCount = items => items.filter(lesson => STORE.isDone(lesson.id)).length;
  // Lộ trình đang chọn: chỉ giữ module thuộc hướng học đó.
  const trackModules = () => modules.filter(module => !STORE.track() || module.tracks.includes(STORE.track()));
  const trackLessons = () => trackModules().flatMap(module => module.ready);
  const nextLessons = () => trackLessons().filter(lesson => !STORE.isDone(lesson.id));
  const color = lesson => (moduleOf[lesson.module_id] || {}).color || CFG.defaultColor;
  const level = lesson => (CFG.levelNames[lesson.level] || ["", ""])[isEn() ? 1 : 0];
  const percent = items => (items.length ? Math.round(doneCount(items) / items.length * 100) : 0);
  const pageRanges = lesson => list(lesson.sources).map(source =>
    `${CFG.sourceNames[source.source] || source.source} ${tr("tr.", "p.")} ${source.start}-${source.end}`).join(", ");
  const firstSentence = text => (String(text || "").match(/^.+?[.!?](?=\s|$)/) || [text])[0];

  const to = {
    lesson: (lesson, anchor) => `#/lessons/${encodeURIComponent(lesson.id || lesson)}${anchor ? "/" + anchor : ""}`,
    topic: topic => `#/topics/${topic.id}`
  };
  const pdf = (source, page) => (CFG.pdfUrls[source] ? `${CFG.pdfUrls[source]}#page=${page}` : "");

  // PDF nào đọc được ngay trong Hub. hub/serve.py ghi danh sách này vào thẻ html.
  const localPdf = (document.documentElement.dataset.localPdf || "").split(" ").filter(Boolean);
  const isLocal = source => localPdf.includes(source);
  // Bản web thì đọc từ file người đọc tự chọn, xem js/library.js.
  const canRead = source => isLocal(source) || Boolean(window.Hub.library?.opens(source));
  const pageIcon = source => icon(canRead(source) ? "book-open" : "external-link");

  /* ---------- Dữ liệu nặng, chỉ tải khi cần ---------- */
  // Dùng thẻ script thay cho fetch để trang vẫn chạy khi mở trực tiếp từ ổ đĩa.
  let refPromise = null;
  function loadRef() {
    if (window.HUB_REF) return Promise.resolve(window.HUB_REF);
    refPromise = refPromise || new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "data/hub-ref.js";
      script.onload = () => (window.HUB_REF ? resolve(window.HUB_REF) : reject(new Error("hub-ref.js")));
      script.onerror = () => { refPromise = null; script.remove(); reject(new Error("hub-ref.js")); };
      document.head.append(script);
    });
    return refPromise;
  }

  /* ---------- Mảnh giao diện ---------- */
  function pageLink(source, page, title) {
    const name = CFG.sourceNames[source] || tr("Nguồn", "Source"), url = pdf(source, page);
    const text = `${tr("tr.", "p.")} ${esc(page)}`;
    const about = `${name}, ${tr("trang", "page")} ${page}${title ? `: ${title}` : ""}${canRead(source) ? tr(" (mở trong khung đọc)", " (opens in the reader)") : tr(" (mở tab mới)", " (opens a new tab)")}`;
    return url ? `<a class="pg" href="${esc(url)}" target="_blank" rel="noopener" aria-label="${esc(about)}" title="${esc(title || name)}">${text}${pageIcon(source)}</a>` : `<span class="pg">${text}</span>`;
  }
  function refs(items) {
    const seen = new Set(), bySource = {};
    for (const ref of list(items)) {
      const key = `${ref.source}:${ref.page}`;
      if (!ref.page || seen.has(key)) continue;
      seen.add(key);
      (bySource[ref.source] = bySource[ref.source] || []).push(pageLink(ref.source, ref.page, ref.section));
    }
    return Object.entries(bySource).map(([source, links]) =>
      `<div class="refs"><span>${esc(CFG.sourceNames[source] || source)}</span>${links.join("")}</div>`).join("");
  }
  function lessonRow(lesson) {
    const quiz = STORE.quiz(lesson.id), done = STORE.isDone(lesson.id);
    const facts = [level(lesson), minutes(lesson) && `${minutes(lesson)} ${tr("phút", "min")}`, quiz && `${tr("kiểm tra", "quiz")} ${quiz.score}/${quiz.total}`, done && tr("đã học", "done")].filter(Boolean);
    return `<a class="row ${done ? "is-done" : ""}" style="--mod:${color(lesson)}" href="${to.lesson(lesson)}"><span class="dot">${done ? icon("circle-check") : Number(lesson.id.split("-")[1])}</span>
      <span class="t"><b>${esc(pick(lesson))}</b><small>${facts.map(esc).join(" · ")}</small></span>${icon("chevron-right")}</a>`;
  }
  function topicCard(topic) {
    return `<a class="box topic lift" style="--mod:${color(topic.lesson)}" href="${to.topic(topic)}"${viOnly()}><b>${esc(topic.title)}</b><code lang="en">${esc(topic.term)}</code><p>${esc(firstSentence(topic.concept.explanation))}</p></a>`;
  }
  // "Ctrl-Shift-X" thành các phím rời. Dòng mô tả bằng lời, như "Giữ C và rê chuột", được giữ nguyên.
  function keyParts(keys) {
    if (/\s(và|and|đến|to)\s|,\s|click/i.test(keys)) return null;
    return keys === "-" ? ["-"] : keys.split(/-(?=.)/).filter(Boolean);
  }
  const KEY_NAMES = { Left: "←", Right: "→", Up: "↑", Down: "↓", "Left Arrow": "←", "Right Arrow": "→", "Up Arrow": "↑", "Down Arrow": "↓" };
  const MAC_NAMES = { Command: "⌘", Option: "⌥", Shift: "⇧" };
  function combo(item) {
    const mac = STORE.os() === "mac", keys = (mac ? item.mac : item.windows) || item.windows || item.mac || "";
    const parts = keyParts(keys);
    return parts ? `<span class="combo">${parts.map(part => `<kbd>${esc((mac && MAC_NAMES[part]) || KEY_NAMES[part] || part)}</kbd>`).join("")}</span>` : `<kbd>${esc(keys)}</kbd>`;
  }
  function keyTable(items) {
    return `<table class="keys"><tbody>${items.map(item => {
      const ref = item.page ? item : list(item.manual_page_ref)[0];
      return `<tr><td${item.action ? viOnly() : ""}>${esc(item.action || label(item))}</td><td${item.action ? viOnly() : ""}>${combo(item)}</td><td class="r">${ref ? pageLink(ref.source, ref.page) : ""}</td></tr>`;
    }).join("")}</tbody></table>`;
  }
  function osSwitch() {
    return `<div class="seg" role="group" aria-label="${tr("Hệ điều hành", "Operating system")}">${[["windows", "Windows"], ["mac", "macOS"]].map(([id, name]) =>
      `<button type="button" data-os="${id}" aria-pressed="${STORE.os() === id}">${name}</button>`).join("")}</div>`;
  }
  const field = (id, hint) => `<div class="field">${icon("search")}<input id="${id}" type="search" placeholder="${esc(hint)}" aria-label="${esc(hint)}" autocomplete="off" spellcheck="false"></div>`;
  const head = (title, text = "", side = "") => `<div class="page-head"><div><h1 tabindex="-1">${esc(title)}</h1>${text ? `<p>${text}</p>` : ""}</div>${side}</div>`;
  const blockHead = (iconName, title, more = "") => `<div class="block-head">${icon(iconName)}<h2>${esc(title)}</h2>${more}</div>`;
  const more = (href, text) => `<a class="more" href="${href}">${esc(text)}${icon("arrow-right")}</a>`;
  const bar = (value, name) => `<div class="bar" role="progressbar" aria-label="${esc(name)}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100"><i style="width:${value}%"></i></div>`;
  const pdfNote = source => `${CFG.sourceNames[source] === "Manual" ? "Reference Manual" : CFG.sourceNames[source]} (PDF, ${CFG.pdfSizes[source]})`;

  return {
    ok: true, CFG, STORE, DATA, $, $$, list, esc, rich, fold, icon, isEn, tr, pick, label, viOnly, viNotice,
    modules, moduleOf, lessons, plannedCount, groups, groupOf, topics, topicById, pitfalls, minutes, doneCount,
    trackModules, trackLessons, nextLessons, color, level, percent, pageRanges, firstSentence, to, pdf, isLocal, canRead, pageIcon, loadRef,
    pageLink, refs, lessonRow, topicCard, keyParts, combo, keyTable, osSwitch, field, head, blockHead, more, bar, pdfNote,
    views: {}
  };
})();

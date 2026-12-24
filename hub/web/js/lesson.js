/* Trang bài học: Mục tiêu, Xem, Hiểu, Làm thử, Kiểm tra, Tra sâu. */
(function (H) {
  "use strict";
  if (!H.ok) return;
  const { $, $$, list, esc, rich, icon, tr, pick, refs, STORE, DATA, lessons, moduleOf, to } = H;
  const DEMOS = window.HubDemos || {};
  const main = document.getElementById("main");

  // Neo của bản cũ vẫn mở đúng chỗ.
  const OLD_ANCHORS = { "khai-niem": "hieu", "thuc-hanh": "lam-thu", quiz: "kiem-tra", "lien-quan": "tra-sau", "phim-tat": "tra-sau" };

  function illustration(lesson, item) {
    const kinds = { interactive_demo: tr("Mô phỏng", "Interactive"), svg_diagram: tr("Sơ đồ", "Diagram"), ui_screenshot: tr("Ảnh giao diện", "Screenshot"), pdf_page_render: tr("Trang tài liệu", "Manual page") };
    const key = `${lesson.id}/${item.id}`;
    let body;
    if (item.asset) body = `<a class="shot" href="${esc(item.asset)}" target="_blank" rel="noopener" title="${tr("Mở ảnh cỡ gốc", "Open full size")}"><img src="${esc(item.asset)}" alt="${esc(item.alt)}" loading="lazy"></a>${list(item.callouts).length ? `<ol class="callouts">${item.callouts.map(text => `<li><span>${rich(text)}</span></li>`).join("")}</ol>` : ""}`;
    else if (typeof DEMOS[key] === "function") body = `<div class="demo" data-demo="${esc(key)}"></div>`;
    else body = `<div class="todo-shot"><b>${tr("Hình đang được soạn", "Figure in progress")}</b><p>${esc(item.brief)}</p></div>`;
    return `<figure class="fig"><figcaption><b>${esc(item.title)}</b><span>${esc(kinds[item.type] || tr("Minh họa", "Figure"))}</span></figcaption>${body}${refs(item.manual_page_ref)}</figure>`;
  }

  function parts(lesson) {
    const figures = Object.fromEntries(list(lesson.illustrations).map(item => [item.id, item]));
    const checks = STORE.checks(lesson.id), placed = new Set();
    const works = item => item.asset || typeof DEMOS[`${lesson.id}/${item.id}`] === "function";

    // Phần Xem lấy mô phỏng chạy được đầu tiên; các hình khác nằm ngay sau khái niệm cuối cùng nhắc tới nó.
    const star = list(lesson.illustrations).find(item => item.type === "interactive_demo" && works(item)) || list(lesson.illustrations).find(works);
    if (star) placed.add(star.id);
    const lastUse = {};
    list(lesson.concepts).forEach(concept => list(concept.illustration_ids).forEach(id => { lastUse[id] = concept.id; }));

    const goals = list(lesson.objectives).length ? `<ul class="goals">${lesson.objectives.map(text => `<li>${icon("target")}<span>${esc(text)}</span></li>`).join("")}</ul>` : "";
    const watch = (lesson.summary ? `<p class="lede">${rich(lesson.summary)}</p>` : "") + (star ? illustration(lesson, star) : "");

    const concepts = list(lesson.concepts).map(concept => {
      const figs = list(concept.illustration_ids).filter(id => figures[id] && lastUse[id] === concept.id && !placed.has(id));
      figs.forEach(id => placed.add(id));
      return `<article class="concept" id="${esc(concept.id)}"><h3>${esc(concept.title)}${concept.studio_only ? `<span class="tag studio">${tr("Chỉ có ở bản Studio", "Studio only")}</span>` : ""}</h3>
        ${concept.term_en ? `<p class="term" lang="en">${esc(concept.term_en)}</p>` : ""}<p>${rich(concept.explanation)}</p>
        ${concept.analogy ? `<p class="aside"><b>${tr("Dễ hình dung:", "Think of it as:")}</b> ${rich(concept.analogy)}</p>` : ""}
        ${concept.example ? `<p class="aside"><b>${tr("Ví dụ:", "Example:")}</b> ${rich(concept.example)}</p>` : ""}
        ${refs(concept.manual_page_ref)}${figs.map(id => illustration(lesson, figures[id])).join("")}</article>`;
    }).join("") + list(lesson.illustrations).filter(item => !placed.has(item.id)).map(item => illustration(lesson, item)).join("");
    const source = item => (item.basis === "practice" ? `<div class="refs"><span class="basis">${tr("Kinh nghiệm chung, không trích từ manual", "General practice, not from the manual")}</span></div>` : refs(item.manual_page_ref));
    const tips = list(lesson.pro_tips).length ? `<h3 class="sub-h" id="meo">${icon("lightbulb")}${tr("Mẹo thực tế", "Practical tips")}</h3><ul class="tips">${lesson.pro_tips.map(tip => `<li><p>${rich(tip.text)}</p>${source(tip)}</li>`).join("")}</ul>` : "";
    const pits = list(lesson.common_pitfalls).length ? `<h3 class="sub-h" id="loi">${icon("triangle-alert")}${tr("Lỗi thường gặp", "Common problems")}</h3>` + lesson.common_pitfalls.map(pit =>
      `<div class="box pit"><h3>${esc(pit.mistake)}</h3>${pit.why ? `<p><b>${tr("Vì sao:", "Why:")}</b> ${rich(pit.why)}</p>` : ""}<p><b>${tr("Cách sửa:", "Fix:")}</b> ${rich(pit.fix)}</p>${source(pit)}</div>`).join("") : "";

    const steps = list(lesson.steps).map(step => `<div class="step"><input type="checkbox" id="st-${esc(step.id)}" data-check="${esc(step.id)}" ${checks[step.id] ? "checked" : ""}><div><label for="st-${esc(step.id)}">${esc(step.title)}</label><p>${rich(step.action)}</p>${refs(step.manual_page_ref)}</div></div>`).join("");
    const work = lesson.exercise && lesson.exercise.task ? `<h3 class="sub-h" id="bai-tap">${icon("dumbbell")}${tr("Bài tập", "Exercise")}</h3><div class="box exercise"><p>${rich(lesson.exercise.task)}</p>${lesson.exercise.hint ? `<details><summary>${tr("Xem gợi ý", "Show a hint")}</summary><p>${rich(lesson.exercise.hint)}</p></details>` : ""}
      ${list(lesson.exercise.self_check).length ? `<h4>${tr("Tự kiểm tra", "Check yourself")}</h4>${lesson.exercise.self_check.map((text, i) => `<label class="check"><input type="checkbox" data-check="x${i}" ${checks["x" + i] ? "checked" : ""}><span>${esc(text)}</span></label>`).join("")}` : ""}</div>` : "";

    const related = list(lesson.related_lesson_ids).map(id => DATA.lessons[id]).filter(Boolean);
    const keys = list(lesson.shortcuts).length ? `<h3 class="sub-h" id="phim-tat">${icon("keyboard")}${tr("Phím tắt trong bài", "Shortcuts in this lesson")}</h3><div style="margin-top:14px">${H.osSwitch()}</div><div data-keys>${H.keyTable(lesson.shortcuts)}</div>` : "";
    const deep = list(lesson.sources).map(item => `<li class="row" style="margin-top:12px"><span class="dot">${icon("file-text")}</span><span class="t"><b lang="en">${esc(pick({ title_en: lesson.title_en }))}</b><small>${esc(H.CFG.sourceNames[item.source] || item.source)}, ${tr("trang", "pages")} ${esc(item.start)}-${esc(item.end)}</small></span>${H.pageLink(item.source, item.start)}</li>`).join("");
    return [
      ["muc-tieu", tr("Mục tiêu", "Goals"), "target", goals],
      ["xem", tr("Xem", "Watch"), "eye", watch],
      ["hieu", tr("Hiểu", "Understand"), "lightbulb", concepts + tips + pits],
      ["lam-thu", tr("Làm thử", "Try it"), "mouse-pointer-click", steps + work],
      ["kiem-tra", tr("Kiểm tra", "Check"), "list-checks", list(lesson.quiz).length ? '<div id="quiz-box"></div>' : ""],
      ["tra-sau", tr("Tra sâu", "Go deeper"), "book-open-text", `<ul>${deep}</ul>${keys}${related.length ? `<h3 class="sub-h">${icon("link")}${tr("Bài liên quan", "Related lessons")}</h3><div class="rows" style="margin-top:14px">${related.map(H.lessonRow).join("")}</div>` : ""}`]
    ].filter(part => part[3]);
  }

  function manualDrawer(lesson) {
    const rows = [...list(lesson.concepts), ...list(lesson.steps)].filter(item => list(item.manual_page_ref).length);
    H.drawer(tr("Tra tài liệu gốc", "Look it up"), `<p>${H.canRead("manual") ? tr("Bấm số trang để đọc ngay trong Hub, cạnh bài học.", "Select a page number to read it here, next to the lesson.") : tr("Mỗi số trang mở đúng chỗ trong PDF chính thức của Blackmagic Design ở tab mới. File lớn nên lần đầu có thể tải lâu.", "Each page number opens the right place in Blackmagic Design's official PDF in a new tab. The file is large, so the first load can be slow.")}</p>
      <div><h3>${tr("Phần tài liệu của bài", "Pages behind this lesson")}</h3>${list(lesson.sources).map(item => refs([{ source: item.source, page: item.start }]).replace("</div>", `<span>${tr("đến", "to")} ${esc(item.end)}</span></div>`)).join("")}</div>
      <div${H.viOnly()}><h3>${tr("Theo từng ý", "By topic")}</h3><ul>${rows.map(item => `<li>${esc(item.title)}${refs(item.manual_page_ref)}</li>`).join("")}</ul></div>`);
  }

  function quizBox(lesson, box) {
    const answers = {};
    const draw = () => {
      const total = lesson.quiz.length, answered = Object.keys(answers).length;
      const score = lesson.quiz.filter(question => answers[question.id] === question.correct_option_id).length;
      box.innerHTML = lesson.quiz.map((question, index) => {
        const picked = answers[question.id];
        return `<div class="q"><h3>${index + 1}. ${esc(question.question)}</h3>${list(question.options).map(option => {
          const right = picked && option.id === question.correct_option_id, wrong = picked === option.id && !right;
          return `<button type="button" class="opt ${right ? "right" : wrong ? "wrong" : ""}" data-q="${esc(question.id)}" data-o="${esc(option.id)}" ${picked ? "disabled" : ""}><i>${esc(option.id)}</i><span>${esc(option.text)}</span>${right ? `<em>${tr("Đúng", "Correct")}</em>` : wrong ? `<em>${tr("Chưa đúng", "Not quite")}</em>` : ""}</button>`;
        }).join("")}<div aria-live="polite">${picked ? `<p class="why">${rich(question.explanation)}</p>${refs(question.manual_page_ref)}` : ""}</div></div>`;
      }).join("") + (answered === total ? `<div class="box score"><span>${tr(`Bạn trả lời đúng ${score}/${total} câu.`, `You got ${score} of ${total} right.`)}</span><button class="btn small" type="button" id="again">${icon("rotate-ccw")}${tr("Làm lại", "Try again")}</button></div>` : "");
      if (answered === total) {
        STORE.saveQuiz(lesson.id, score, total);
        $("#again", box).addEventListener("click", () => { Object.keys(answers).forEach(key => delete answers[key]); draw(); $(".opt", box).focus(); });
      }
    };
    box.addEventListener("click", event => {
      const option = event.target.closest(".opt");
      if (!option || option.disabled) return;
      answers[option.dataset.q] = option.dataset.o;
      draw();
      const next = lesson.quiz.find(question => !answers[question.id]);
      (next ? $(`.opt[data-q="${CSS.escape(next.id)}"]`, box) : $("#again", box))?.focus({ preventScroll: true });
    });
    draw();
  }

  let observer = null;
  function spy() {
    const links = $$(".toc a", main);
    observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) links.forEach(node => node.classList.toggle("on", node.dataset.to === entry.target.id));
    }), { rootMargin: "-15% 0px -75% 0px" });
    $$(".sec", main).forEach(node => observer.observe(node));
  }

  H.jump = (id, behavior = "auto") => { const target = document.getElementById(OLD_ANCHORS[id] || id); if (target) target.scrollIntoView({ behavior }); return Boolean(target); };
  H.leaveLesson = () => observer?.disconnect();

  H.views.lesson = function (lesson, anchor) {
    const module = moduleOf[lesson.module_id];
    const at = lessons.indexOf(lesson), previous = lessons[at - 1], next = lessons[at + 1];
    const all = parts(lesson), topics = H.topics.filter(topic => topic.lesson === lesson);
    const stage = list(DATA.stages).find(item => item.id === module.stage);
    STORE.visit("lesson", lesson.id);
    const lookup = `<button class="btn" type="button" data-lookup>${icon("book-open-text")}${tr("Tra manual", "Look it up")}</button>`;
    main.innerHTML = `<div class="lesson" style="--mod:${module.color}"><article>
      <nav class="crumb" aria-label="${tr("Vị trí", "Breadcrumb")}"><a href="#/path">${tr("Lộ trình", "Learning path")}</a>${icon("chevron-right")}<span>${esc(tr(stage?.title_vi || "", (DATA.stages_en || {})[module.stage] || ""))}</span>${icon("chevron-right")}<i></i><span>${esc(pick(module))}</span></nav>
      <h1 tabindex="-1">${esc(pick(lesson))}</h1><p class="sub"${H.isEn() ? H.viOnly() : ' lang="en"'}>${esc(tr(lesson.title_en, lesson.title_vi))}</p>
      <div class="facts"><span>${icon("layers")}${esc(H.level(lesson))}</span><span>${icon("clock")}${H.minutes(lesson)} ${tr("phút", "min")}</span><span>${icon("file-text")}${esc(H.pageRanges(lesson))}</span>${lesson.review_status === "draft" ? `<span class="basis">${icon("info")}${tr("Bản nháp, chưa được người kiểm lại", "Draft, not yet reviewed by a person")}</span>` : ""}</div>
      <div class="only-narrow">${lookup}</div>
      ${H.isEn() ? `<div style="margin-top:22px">${H.viNotice("This lesson is written in Vietnamese. An English version is not available yet.")}</div>` : ""}
      <div${H.viOnly()}>${all.map(([id, title, ic, body]) => `<section class="sec" id="${id}"><h2 lang="${tr("vi", "en")}">${icon(ic)}${title}</h2>${body}</section>`).join("")}</div>
      <div class="finish"><button class="btn" id="done-btn" type="button"></button>${next ? `<a class="btn" href="${to.lesson(next)}">${tr("Học bài tiếp theo", "Go to the next lesson")}${icon("arrow-right")}</a>` : ""}</div>
      <nav class="pager" aria-label="${tr("Chuyển bài", "Lesson navigation")}">${previous ? `<a class="box" href="${to.lesson(previous)}"><small>${tr("Bài trước", "Previous")}</small>${esc(pick(previous))}</a>` : ""}${next ? `<a class="box nx" href="${to.lesson(next)}"><small>${tr("Bài sau", "Next")}</small>${esc(pick(next))}</a>` : ""}</nav>
      </article><aside class="rail" aria-label="${tr("Công cụ của bài", "Lesson tools")}">
        <nav class="box toc" aria-label="${tr("Trong bài này", "In this lesson")}" style="padding:12px 20px">${all.map(([id, title, ic]) => `<a href="${to.lesson(lesson, id)}" data-to="${id}">${icon(ic)}${title}</a>`).join("")}</nav>
        <div class="box"><h2>${tr("Tra tài liệu gốc", "Official manual")}</h2><p>${esc(H.pageRanges(lesson))}</p>${lookup}</div>
        ${topics.length ? `<div class="box"><h2>${tr("Kiến thức trong bài", "Topics in this lesson")}</h2><div class="toc"${H.viOnly()}>${topics.slice(0, 6).map(topic => `<a href="${to.topic(topic)}">${esc(topic.title)}</a>`).join("")}</div></div>` : ""}
        ${list(lesson.shortcuts).length ? `<div class="box"><h2>${tr("Phím tắt trong bài", "Shortcuts")}</h2><div data-keys>${H.keyTable(lesson.shortcuts)}</div></div>` : ""}
      </aside></div>`;

    $$("[data-demo]", main).forEach(node => {
      try { DEMOS[node.dataset.demo](node); }
      catch (error) { console.error(error); node.textContent = tr("Mô phỏng này không chạy được trên trình duyệt của bạn.", "This demo cannot run in your browser."); }
    });
    $$("[data-check]", main).forEach(node => node.addEventListener("change", () => STORE.setCheck(lesson.id, node.dataset.check, node.checked)));
    $$("[data-lookup]", main).forEach(node => node.addEventListener("click", () => manualDrawer(lesson)));
    H.onOs = () => $$("[data-keys]", main).forEach(node => { node.innerHTML = H.keyTable(lesson.shortcuts); });
    if (list(lesson.quiz).length) quizBox(lesson, $("#quiz-box"));

    const button = $("#done-btn");
    const drawButton = () => {
      const done = STORE.isDone(lesson.id);
      button.className = `btn ${done ? "done" : "primary"}`;
      button.innerHTML = done ? icon("circle-check") + tr("Đã học xong, bấm để bỏ đánh dấu", "Done, select to undo") : icon("circle-check") + tr("Đánh dấu đã học", "Mark as done");
      button.setAttribute("aria-pressed", done);
    };
    button.addEventListener("click", () => { STORE.setDone(lesson.id, !STORE.isDone(lesson.id)); drawButton(); H.drawSide(); });
    drawButton();
    spy();
    if (anchor) H.jump(anchor, "instant");
  };
})(window.Hub);

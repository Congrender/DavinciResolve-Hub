/* Trang Phím tắt: bàn phím ảo, luyện phản xạ và bảng theo ngữ cảnh. */
(function (H) {
  "use strict";
  if (!H.ok) return;
  const { $, $$, list, esc, fold, icon, tr, label, STORE, DATA, combo } = H;
  const main = document.getElementById("main");
  const CLUB = "https://davinciresolveclub.com/davinci-resolve-keyboard-shortcuts-guide/";
  const MODS = ["Shift", "Ctrl", "Alt", "Command", "Option"];
  const ROWS = [
    [["Escape", 1.2], "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", ["Delete", 1.2]],
    ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", ["Backspace", 1.5]],
    [["Tab", 1.5], "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", ["\\", 1]],
    [["Caps", 1.8], "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", ["Enter", 1.7]],
    [["Shift", 2.2], "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", ["End", 1.3]],
    [["Ctrl", 1.6], ["Alt", 1.6], ["Space", 5], ["Home", 1.4], ["Left", 1.1], ["Up", 1.1], ["Down", 1.1], ["Right", 1.1]]
  ];
  const CODES = { Backquote: "`", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Slash: "/", Comma: ",", Period: ".", Semicolon: ";", Quote: "'", ArrowLeft: "Left", ArrowRight: "Right", ArrowUp: "Up", ArrowDown: "Down", Equal: "=", Minus: "-", Escape: "Escape", Delete: "Delete", Backspace: "Backspace", Space: "Space", Home: "Home", End: "End" };
  // Tổ hợp mà trình duyệt giữ riêng, trang web không nhận được.
  const RESERVED = /^(Ctrl|Command)(-Shift)?-[WTNQ]$|^Shift-(Ctrl|Command)-[WTN]$|^F1[12]$/;
  // Bàn phím Mac ghi Delete ở phím Backspace; phím Delete của Windows là Forward Delete.
  const MAC_KEYS = { Backspace: "Delete", Delete: "Forward Delete" };
  // Dòng gộp như "1 … 8" hoặc "F1 … F8" sáng lên ở mọi phím trong khoảng.
  const covers = (range, key) => { const [, f, from, to] = /^(F?)(\d) … F?(\d)$/.exec(range) || [], hit = /^(F?)(\d)$/.exec(key); return Boolean(from && hit && hit[1] === f && hit[2] >= from && hit[2] <= to); };

  const keysOf = item => (STORE.os() === "mac" ? item.mac : item.windows);
  const parse = keys => { const parts = H.keyParts(keys) || []; return { mods: parts.filter(part => MODS.includes(part)).sort().join("+"), key: parts.find(part => !MODS.includes(part)) || "" }; };
  const same = (a, b) => a.mods === b.mods && a.key.toLowerCase() === b.key.toLowerCase();
  function fromEvent(event) {
    const mac = STORE.os() === "mac";
    const key = CODES[event.code] || (/^Key[A-Z]$/.test(event.code) ? event.code.slice(3) : /^Digit\d$/.test(event.code) ? event.code.slice(5) : /^F\d+$/.test(event.key) ? event.key : "");
    const name = (mac && MAC_KEYS[key]) || key;
    const mods = [event.shiftKey && "Shift", event.ctrlKey && "Ctrl", event.altKey && (mac ? "Option" : "Alt"), event.metaKey && "Command"].filter(Boolean).sort().join("+");
    return { mods, key: name };
  }

  H.views.shortcuts = function (contextId) {
    const contexts = list(DATA.shortcuts);
    let context = contexts.find(item => item.id === contextId) || contexts[0], held = [], question = null, last = null, streak = 0;
    const total = contexts.reduce((sum, item) => sum + item.keys.length, 0);
    main.innerHTML = H.head(tr("Phím tắt", "Shortcuts"), tr(`${total} phím tắt chọn lọc, mỗi phím kèm trang tài liệu. Phím Windows được đổi từ phím macOS theo quy tắc trong manual (Command thành Ctrl, Option thành Alt); các nhóm Edit và Color đã đối chiếu với DaVinci Resolve Studio 21.2.2. Một phần danh sách lấy từ <a class="link" href="${CLUB}" target="_blank" rel="noopener">DaVinci Resolve Club</a>.`, `${total} selected shortcuts, each with its manual page. Windows keys are converted from the macOS keys using the manual's rule (Command to Ctrl, Option to Alt); the Edit and Color groups are checked against DaVinci Resolve Studio 21.2.2. Part of the list comes from <a class="link" href="${CLUB}" target="_blank" rel="noopener">DaVinci Resolve Club</a>.`), H.osSwitch()) +
      `<div class="chips" style="margin-bottom:20px">${contexts.map(item => `<a class="chip" href="#/shortcuts/${item.id}" ${item === context ? 'aria-current="page"' : ""}>${esc(H.pick(item))}<small>${item.keys.length}</small></a>`).join("")}</div>
      <div class="split"><section>${H.blockHead("keyboard", tr("Bàn phím ảo", "Virtual keyboard"))}<div class="box board"><div id="board"></div><div class="board-out" id="board-out" aria-live="polite"></div></div></section>
      <section>${H.blockHead("zap", tr("Luyện phản xạ", "Reflex drill"))}<div class="box drill" id="drill"></div></section></div>
      <section class="block">${H.blockHead("list-checks", tr("Bảng phím tắt", "All shortcuts"))}<div class="tools">${H.field("key-q", tr("Lọc theo thao tác hoặc phím", "Filter by action or key"))}</div><div id="key-list"></div></section>`;

    const board = $("#board"), out = $("#board-out"), drill = $("#drill");
    const hits = key => context.keys.filter(item => { const it = parse(keysOf(item)); return (it.key.toLowerCase() === key.toLowerCase() || covers(it.key, key)) && it.mods === held.slice().sort().join("+"); });
    const modName = name => (STORE.os() === "mac" ? { Ctrl: "Command", Alt: "Option" }[name] || name : name);
    // Mở sẵn lớp có nhiều phím nhất, để bàn phím không trống ở nhóm chỉ có tổ hợp phím.
    function firstLayer() {
      const tally = {};
      context.keys.forEach(item => { const { mods } = parse(keysOf(item)); tally[mods] = (tally[mods] || 0) + 1; });
      held = "" in tally ? [] : Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0].split("+");
    }
    function drawBoard(message = "") {
      board.innerHTML = ROWS.map(row => `<div class="board-row">${row.map(cell => {
        const [name, width] = Array.isArray(cell) ? cell : [cell, 1], isMod = ["Shift", "Ctrl", "Alt"].includes(name), real = isMod ? modName(name) : (STORE.os() === "mac" && MAC_KEYS[name]) || name;
        const found = isMod ? [] : hits(real), text = { Left: "←", Right: "→", Up: "↑", Down: "↓", Escape: "Esc", Backspace: "⌫", Delete: STORE.os() === "mac" ? "⌫" : "Del", "Forward Delete": "⌦", Command: "⌘", Option: "⌥" }[real] || real;
        return `<button type="button" class="vk ${isMod ? "mod" : ""} ${found.length ? "has" : ""}" style="--w:${width}" data-key="${esc(real)}" ${isMod ? `aria-pressed="${held.includes(real)}"` : found.length ? "" : "disabled"} aria-label="${esc(real)}${found.length ? `: ${esc(label(found[0]))}` : ""}">${esc(text)}</button>`;
      }).join("")}</div>`).join("");
      out.innerHTML = message || `<span>${tr("Phím sáng là phím có lệnh. Bấm Shift, Ctrl hoặc Alt để xem lớp khác.", "Lit keys have a command. Select Shift, Ctrl, or Alt to see another layer.")}</span>`;
    }
    const describe = items => items.map(item => `<b>${esc(label(item))}</b>${combo(item)}${H.pageLink(item.source, item.page)}`).join("");
    board.addEventListener("click", event => {
      const node = event.target.closest(".vk");
      if (!node) return;
      const key = node.dataset.key;
      if (MODS.includes(key)) { held = held.includes(key) ? held.filter(item => item !== key) : [...held, key]; drawBoard(); $(`.vk[data-key="${key}"]`, board).focus(); }
      else out.innerHTML = describe(hits(key));
    });

    /* Luyện phản xạ: bấm phím thật hoặc chọn một trong bốn đáp án. */
    const pool = () => context.keys.filter(item => !RESERVED.test(keysOf(item)) && !/…| \+ /.test(keysOf(item)));
    function ask(focus) {
      const items = pool(), choices = items.filter(item => item !== last);
      last = choices[Math.floor(Math.random() * choices.length)];
      const others = items.filter(item => !same(parse(keysOf(item)), parse(keysOf(last)))).sort(() => Math.random() - .5).slice(0, 3);
      question = { item: last, options: [last, ...others].sort(() => Math.random() - .5), picked: null };
      drawDrill();
      if (focus) $(".opts button", drill)?.focus();
    }
    function drawDrill() {
      const { item, options, picked } = question, right = picked === item;
      drill.innerHTML = `<span class="count">${esc(H.pick(context))} · ${tr("đúng liên tiếp", "streak")} ${streak}</span><p class="ask-q">${esc(label(item))}</p><div class="opts">${options.map((option, i) =>
        `<button type="button" data-i="${i}" ${picked ? "disabled" : ""} class="${picked && option === item ? "right" : picked === option ? "wrong" : ""}">${combo(option)}</button>`).join("")}</div>
        <div class="drill-foot"><span aria-live="polite">${picked ? (right ? `<span class="good">${tr("Đúng", "Correct")}</span>` : `<span class="badt">${tr("Chưa đúng, đáp án là", "Not quite, the answer is")}</span> ${combo(item)}`) : tr("Bấm phím trên bàn phím của bạn, hoặc chọn đáp án.", "Press the keys on your keyboard, or pick an answer.")}</span>${picked ? `<button class="btn small" type="button" id="drill-next">${tr("Sang câu khác", "Next question")}</button>` : ""}</div>`;
      $("#drill-next", drill)?.addEventListener("click", () => ask(true));
    }
    function answer(option) { question.picked = option; streak = option === question.item ? streak + 1 : 0; drawDrill(); $("#drill-next", drill)?.focus({ preventScroll: true }); }
    drill.addEventListener("click", event => { const node = event.target.closest("[data-i]"); if (node && !question.picked) answer(question.options[node.dataset.i]); });
    H.onKey = event => {
      // Không cướp phím khi người dùng đang gõ, đang dùng nút khác hoặc đã trả lời xong.
      if (!question || question.picked || event.repeat || event.target.closest("input, select, .over-bg, .drawer")) return;
      const typed = fromEvent(event);
      if (!typed.key || (typed.key === "Space" && event.target.closest("button, a, summary"))) return;
      const it = parse(keysOf(question.item));
      if (same(typed, it)) { event.preventDefault(); answer(question.item); }
      else {
        const other = context.keys.find(item => same(typed, parse(keysOf(item))));
        if (other && drill.contains(document.activeElement)) { event.preventDefault(); answer(other); }
      }
    };

    function drawList() {
      const words = fold($("#key-q").value).split(/\s+/).filter(Boolean);
      const ok = item => { const text = fold(`${item.vi || ""} ${item.en || ""} ${item.action || ""} ${item.windows} ${item.mac}`); return words.every(word => text.includes(word)); };
      const groups = (words.length ? contexts : [context]).map(item => [H.pick(item), item.keys.filter(ok), ""]);
      const fromLessons = H.lessons.map(lesson => [H.pick(lesson), list(lesson.shortcuts).filter(ok), H.to.lesson(lesson)]).filter(row => row[1].length);
      const table = ([title, items, href]) => `<section class="box" style="padding:16px 20px;margin-bottom:12px"><h3>${href ? `<a class="link" href="${href}">${esc(title)}</a>` : esc(title)}</h3>${H.keyTable(items)}</section>`;
      const found = groups.filter(row => row[1].length);
      $("#key-list").innerHTML = found.map(table).join("") + (fromLessons.length ? `<details class="box fix" ${words.length ? "open" : ""}><summary>${icon("chevron-right")}<span>${tr("Phím tắt theo từng bài học", "Shortcuts by lesson")}</span></summary><div style="padding-left:0">${fromLessons.map(table).join("")}</div></details>` : "") ||
        `<p class="empty">${tr("Không có phím tắt nào khớp. Thử tên thao tác tiếng Anh, ví dụ Undo.", "No shortcut matches. Try another action name, such as Undo.")}</p>`;
    }
    $("#key-q").addEventListener("input", drawList);
    H.onOs = () => { firstLayer(); drawBoard(); ask(false); drawList(); };
    firstLayer(); drawBoard(); ask(false); drawList();
  };
})(window.Hub);

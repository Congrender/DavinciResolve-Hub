/* Sơ đồ và mô phỏng. Khóa là "<id bài>/<id hình>", trùng với illustrations trong dữ liệu.
   Hình nào không có ở đây thì trang tự hiện phần mô tả thay thế. */
window.HubDemos = (function () {
  "use strict";
  const C = { sand: "#d9a441", teal: "#55b8a6", blue: "#6aa5e0", violet: "#b495e0", coral: "#e58a6f", green: "#7fbf6a", rose: "#dd7298", gray: "#9fb0c3" };

  /* Tạo phần tử: h("div", {class: "x", onclick: fn, style: {"--c": "red"}}, con, "chữ") */
  function h(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value === false || value == null) continue;
      if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v);
      else if (key === "html") node.innerHTML = value;
      else node.setAttribute(key, value === true ? "" : value);
    }
    node.append(...children.flat().filter(child => child != null && child !== false));
    return node;
  }
  // Nhóm nút chọn một. draw() được gọi sau mỗi lần đổi.
  function choice(label, options, value, onpick) {
    const buttons = options.map(([id, name]) => h("button", { type: "button", "aria-pressed": String(id === value), onclick() {
      buttons.forEach(button => button.setAttribute("aria-pressed", String(button === this)));
      onpick(id);
    } }, name));
    return h("div", { class: "seg", role: "group", "aria-label": label }, buttons);
  }
  const btn = (text, onclick, extra) => h("button", { type: "button", class: "btn small", onclick, ...extra }, text);
  const out = () => h("div", { class: "d-out", "aria-live": "polite" });
  const columns = items => h("div", { class: "d-cols" }, items.map(item =>
    h("div", { class: "d-col", style: { "--c": item.color } }, h("h4", null, item.title),
      h("ul", null, item.rows.map(row => (Array.isArray(row) ? h("li", { class: "off" }, row[0]) : h("li", null, row)))),
      item.note && h("p", null, item.note))));
  // Một dải timeline: tracks = [{name, clips: [{id, start, dur, color, label, onclick}]}], tính theo giây.
  function strip(title, tracks, length, marks = {}) {
    const x = value => `${value / length * 100}%`;
    return h("div", { class: "sim" }, title && h("h4", null, title), tracks.map((track, index) =>
      h("div", { class: "sim-t", "data-t": track.name },
        track.clips.map(clip => h(clip.onclick ? "button" : "div", { class: `c ${clip.cls || ""}`, type: clip.onclick && "button", onclick: clip.onclick, "aria-label": clip.aria, "data-id": clip.id, style: { left: x(clip.start), width: x(clip.dur), "--c": clip.color } }, clip.label ?? clip.id)),
        marks.range && h("i", { class: "over", style: { left: x(marks.range[0]), width: x(marks.range[1] - marks.range[0]) } }),
        marks.playhead != null && h("i", { class: "ph", style: { left: x(marks.playhead) } }),
        marks.indicator != null && index === tracks.length - 1 && h("i", { class: "ind", style: { left: x(marks.indicator) } }))));
  }

  /* ===== Cảnh vẽ sẵn cho các bài Color: tính màu thật trên từng điểm ảnh ===== */
  const SW = 240, SH = 135, FACE = { x: 118, y: 62, rx: 15, ry: 19 };
  const clamp01 = value => Math.min(1, Math.max(0, value)), luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  let sceneCache = null;
  // Vẽ hai lần: một lần với màu thật, một lần với mã vùng để biết điểm nào thuộc trời, da, áo.
  function scene() {
    if (sceneCache) return sceneCache;
    const draw = flat => {
      const canvas = document.createElement("canvas"); canvas.width = SW; canvas.height = SH;
      const g = canvas.getContext("2d", { willReadFrequently: true }), pick = (real, id) => (flat ? id : real);
      const sky = g.createLinearGradient(0, 0, 0, 80); sky.addColorStop(0, "#4b86c6"); sky.addColorStop(1, "#a9cbe6");
      g.fillStyle = pick(sky, "#0000ff"); g.fillRect(0, 0, SW, SH);
      g.fillStyle = pick("#f6f7f8", "#000000"); for (const [x, y, r] of [[42, 24, 9], [54, 20, 12], [67, 25, 9]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.fillStyle = pick("#3f5561", "#000000"); g.beginPath(); g.moveTo(0, 82); g.lineTo(40, 54); g.lineTo(76, 76); g.lineTo(150, 58); g.lineTo(196, 74); g.lineTo(240, 60); g.lineTo(240, 100); g.lineTo(0, 100); g.fill();
      const sand = g.createLinearGradient(0, 82, 0, SH); sand.addColorStop(0, "#d9b78a"); sand.addColorStop(1, "#b98f62");
      g.fillStyle = pick(sand, "#000000"); g.fillRect(0, 84, SW, SH - 84);
      g.fillStyle = pick("#4b4f52", "#000000"); g.fillRect(203, 74, 4, 38); g.fillStyle = pick("#c5281f", "#000000"); g.fillRect(186, 48, 38, 28);
      g.fillStyle = pick("#e9e9e9", "#ffffff"); g.fillRect(14, 92, 34, 24);
      g.fillStyle = pick("#2f7d6b", "#00ff00"); g.beginPath(); g.moveTo(84, SH); g.quadraticCurveTo(86, 90, 118, 88); g.quadraticCurveTo(150, 90, 152, SH); g.fill();
      g.fillStyle = pick("#cf9874", "#ff0000"); g.fillRect(111, 76, 14, 16);
      g.fillStyle = pick("#1d1613", "#000000"); g.beginPath(); g.ellipse(118, 55, 19, 21, 0, 0, 7); g.fill();
      const skin = g.createLinearGradient(103, 0, 133, 0); skin.addColorStop(0, "#edbb97"); skin.addColorStop(1, "#c98f6c");
      g.fillStyle = pick(skin, "#ff0000"); g.beginPath(); g.ellipse(FACE.x, FACE.y, FACE.rx, FACE.ry, 0, 0, 7); g.fill();
      return g.getImageData(0, 0, SW, SH).data;
    };
    const rgb = Float32Array.from(draw(false), value => value / 255);
    // Hạt nhẹ, cố định, để scope trông giống footage thật.
    let seed = 11;
    for (let i = 0; i < rgb.length; i += 4) { seed = seed * 16807 % 2147483647; const grain = 1 + (seed / 2147483647 - 0.5) * 0.1; for (let c = 0; c < 3; c++) rgb[i + c] = Math.min(1, rgb[i + c] * grain * 0.97); }
    return (sceneCache = { rgb, id: draw(true) });
  }
  const pictureCanvas = label => h("canvas", { width: String(SW), height: String(SH), class: "pic", role: "img", "aria-label": label });
  // Áp fn(r, g, b, x, y, i) lên cảnh gốc; trả về mảng chưa cắt để scope và cảnh báo dùng tiếp.
  function paint(canvas, fn) {
    const { rgb } = scene(), g = canvas.getContext("2d"), image = g.createImageData(SW, SH), result = new Float32Array(SW * SH * 3);
    for (let i = 0, p = 0; p < SW * SH; p++, i += 4) {
      const color = fn(rgb[i], rgb[i + 1], rgb[i + 2], p % SW, (p / SW) | 0, i);
      for (let c = 0; c < 3; c++) { result[p * 3 + c] = color[c]; image.data[i + c] = clamp01(color[c]) * 255; }
      image.data[i + 3] = 255;
    }
    g.putImageData(image, 0, 0);
    return result;
  }
  const saturate = (color, amount) => { const y = luma(...color); return color.map(value => y + (value - y) * amount); };
  const edge = (value, low, high) => { const t = clamp01((value - low) / (high - low || 1e-6)); return t * t * (3 - 2 * t); };
  const oval = (x, y, grow = 1) => Math.hypot((x - FACE.x) / (FACE.rx * grow), (y - FACE.y) / (FACE.ry * grow));
  function hsl(r, g, b) {
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
    if (d < 1e-5) return [0, 0, l];
    const hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [hue * 60, d / (1 - Math.abs(2 * l - 1) + 1e-6), l];
  }
  const scopeCanvas = () => h("canvas", { width: "240", height: "135", class: "pic", role: "img", "aria-label": "Video scope" });
  function drawScope(canvas, data, kind) {
    const W = 240, H = 135, g = canvas.getContext("2d"), image = g.createImageData(W, H), top = 6, tall = H - 12;
    for (let i = 0; i < W * H * 4; i += 4) { image.data[i] = 17; image.data[i + 1] = 19; image.data[i + 2] = 22; image.data[i + 3] = 255; }
    const add = (x, y, r, gg, b) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const at = ((y | 0) * W + (x | 0)) * 4; image.data[at] += r; image.data[at + 1] += gg; image.data[at + 2] += b; };
    const level = value => top + (1 - clamp01(value)) * tall;
    const bins = [0, 1, 2].map(() => new Float32Array(120));
    for (let p = 0; p < SW * SH; p++) {
      const r = clamp01(data[p * 3]), gg = clamp01(data[p * 3 + 1]), b = clamp01(data[p * 3 + 2]), x = p % SW;
      if (kind === "wave") add(x, level(luma(r, gg, b)), 30, 36, 36);
      else if (kind === "parade") { add(1 + x / 3.1, level(r), 34, 8, 8); add(81 + x / 3.1, level(gg), 6, 30, 10); add(161 + x / 3.1, level(b), 10, 18, 40); }
      else if (kind === "vector") { const y = luma(r, gg, b); add(W / 2 + (b - y) / 1.8556 * 190, H / 2 - (r - y) / 1.5748 * 190, 12 + r * 46, 12 + gg * 46, 12 + b * 46); }
      else [r, gg, b].forEach((value, c) => { bins[c][Math.min(119, (value * 120) | 0)]++; });
    }
    g.putImageData(image, 0, 0);
    g.strokeStyle = "rgba(255,255,255,.22)"; g.fillStyle = "rgba(255,255,255,.6)"; g.lineWidth = 1; g.font = "9px sans-serif";
    if (kind === "wave" || kind === "parade") {
      for (const value of [0, 0.25, 0.5, 0.75, 1]) { g.beginPath(); g.moveTo(0, level(value) + 0.5); g.lineTo(W, level(value) + 0.5); g.stroke(); }
      g.fillText("1023", 2, level(1) + 9); g.fillText("0", 2, level(0) - 2);
    } else if (kind === "vector") {
      g.beginPath(); g.arc(W / 2, H / 2, 60, 0, 7); g.moveTo(W / 2 - 60, H / 2); g.lineTo(W / 2 + 60, H / 2); g.moveTo(W / 2, H / 2 - 60); g.lineTo(W / 2, H / 2 + 60); g.stroke();
      for (const [name, r, gg, b] of [["Đỏ", 1, 0, 0], ["Vàng", 1, 1, 0], ["Lục", 0, 1, 0], ["Lơ", 0, 1, 1], ["Lam", 0, 0, 1], ["Tím hồng", 1, 0, 1]]) {
        const y = luma(r, gg, b), dx = (b - y) / 1.8556, dy = (r - y) / 1.5748, size = Math.hypot(dx, dy); g.textAlign = dx > 0 ? "left" : "right"; g.fillText(name, W / 2 + dx / size * 62, Math.min(H - 3, Math.max(9, H / 2 - dy / size * 62 + 3)));
      }
      g.textAlign = "left"; g.strokeStyle = "rgba(240,190,150,.75)"; g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(W / 2 + 60 * Math.cos(123 * Math.PI / 180), H / 2 - 60 * Math.sin(123 * Math.PI / 180)); g.stroke();
    } else {
      const max = Math.max(...bins.flatMap(bin => [...bin].sort((a, b) => b - a).slice(4, 5)), 1);
      g.globalCompositeOperation = "lighter";
      ["#8a2b2b", "#2b7a34", "#2b478a"].forEach((color, c) => { g.fillStyle = color; bins[c].forEach((count, i) => { const tallness = Math.min(1, count / max) * (H - 16); g.fillRect(i * 2, H - 4 - tallness, 2, tallness); }); });
      g.globalCompositeOperation = "source-over";
    }
  }
  const slide = (name, min, max, step, value, set) => h("label", { class: "srow" }, h("span", { class: "lab" }, name), h("input", { type: "range", class: "d-range", min: String(min), max: String(max), step: String(step), value: String(value), oninput() { set(+this.value); } }));
  const areaMap = (areas, first, extra) => root => {
    const note = out();
    const map = h("div", { class: `emap ${extra}`, role: "group", "aria-label": "Các vùng của giao diện" }, areas.map(([id, name, color], index) => h("button", { type: "button", style: { "grid-area": id, "--c": color }, onclick: () => show(index) }, name)));
    const show = index => { map.childNodes.forEach((node, i) => node.setAttribute("aria-pressed", String(i === index))); note.replaceChildren(h("b", null, areas[index][1] + ". "), areas[index][3]); };
    root.append(map, note); show(first);
  };

  const demos = {};

  /* ===== m01-01 ===== */
  demos["m01-01/i1"] = root => {
    const pages = [
      ["Media", C.sand, "Tìm, xem thử, nhập và sắp xếp footage.", ["Media Storage", "Viewer", "Media Pool"], "Bạn vừa có footage mới và cần chọn những clip dùng được."],
      ["Photo", C.gray, "Sắp xếp và chỉnh ảnh tĩnh bằng công cụ màu của Resolve.", ["Media Pool", "Photo Album", "Effects Library"], "Bạn cần chỉnh một loạt ảnh hậu trường cho khớp màu với phim."],
      ["Cut", C.teal, "Dựng nhanh với một Viewer và Timeline hai tầng.", ["Media Pool", "Viewer", "Upper và Lower Timeline"], "Bạn cần ráp bản tin hoặc video ngắn trong thời gian gấp."],
      ["Edit", C.blue, "Dựng chi tiết, video và audio nằm trên track riêng.", ["Source và Timeline Viewer", "Inspector", "Timeline"], "Bạn cần điều khiển từng track, hiệu ứng và điểm cắt chính xác."],
      ["Fusion", C.violet, "Ghép hình, chữ động, key, mask và 3D bằng node.", ["Node Editor", "Viewers", "Inspector"], "Bạn cần thay nội dung màn hình điện thoại trong một shot."],
      ["Color", C.coral, "Chỉnh màu từng clip bằng node và palette.", ["Node Editor", "Gallery", "Các palette"], "Hai shot cùng cảnh nhưng lệch tông màu."],
      ["Fairlight", C.green, "Dựng, thu và mix âm thanh.", ["Audio Timeline", "Mixer", "Monitoring Panel"], "Lời nói bị nhạc nền át, hoặc cần ghép nhiều take lời bình."],
      ["Deliver", C.rose, "Xuất file giao khách hoặc xuất ra băng.", ["Render Settings", "Timeline", "Render Queue"], "Bạn cần xuất nhiều phiên bản trong một lượt."]
    ];
    const card = h("div", { class: "pagecard", "aria-live": "polite" });
    const show = index => {
      const [name, color, job, panels, when] = pages[index];
      bar.childNodes.forEach((node, i) => node.setAttribute("aria-pressed", String(i === index)));
      clips.childNodes.forEach(node => node.tagName === "I" && node.style.setProperty("background", color));
      card.replaceChildren(h("h4", null, `${name} Page`), h("p", null, job), h("div", { class: "chips" }, panels.map(text => h("span", { class: "d-chip" }, text))), h("p", null, h("b", null, "Dùng khi: "), when));
    };
    const bar = h("div", { class: "pagebar", role: "group", "aria-label": "Chọn page" }, pages.map(([name, color], index) => h("button", { type: "button", style: { "--c": color }, onclick: () => show(index) }, name)));
    const clips = h("div", { class: "shared" }, [5, 3, 6, 2, 4].map(size => h("i", { style: { flex: String(size) } })), h("span", null, "Cùng một project"));
    root.append(bar, card, clips);
    show(0);
  };

  demos["m01-01/i2"] = root => {
    const bars = (sizes, cls) => h("div", { class: "bar1" }, sizes.map(size => h("i", { class: cls, style: { flex: String(size) } })));
    root.append(h("div", { class: "wires" },
      h("div", null, h("div", { class: "wire", style: { "grid-template": "1.1fr 1fr / 1fr 1.3fr" } },
        h("div", { class: "pool" }, "Media Pool"), h("div", { class: "view" }, "Viewer"),
        h("div", { class: "time cut" }, "Upper Timeline: toàn bộ", bars([3, 5, 2, 4, 3, 6, 2]), "Lower Timeline: phóng to", bars([4, 9]))),
        h("p", null, h("b", null, "Cut Page. "), "Một Viewer, Timeline hai tầng, video và audio nằm chung một item.")),
      h("div", null, h("div", { class: "wire", style: { "grid-template": "1.1fr 1fr / 1fr 1fr 1fr" } },
        h("div", { class: "pool" }, "Media Pool"), h("div", { class: "view" }, "Source Viewer"), h("div", { class: "view" }, "Timeline Viewer"),
        h("div", { class: "time cut" }, "V1", bars([4, 6, 3]), "A1", bars([4, 6, 3], "a"))),
        h("p", null, h("b", null, "Edit Page. "), "Hai Viewer, video và audio nằm trên track riêng."))));
  };

  demos["m01-01/i3"] = root => root.append(columns([
    { title: "Preferences > System", color: C.blue, rows: ["Memory and GPU", "Media Storage", "Video and Audio I/O"], note: "Phần cứng của máy." },
    { title: "Preferences > User", color: C.violet, rows: ["Ngôn ngữ giao diện", "Tự động lưu", "Editing"], note: "Cách bạn làm việc." },
    { title: "Project Settings", color: C.coral, rows: ["Timeline resolution", "Timeline frame rate", "Color Management"], note: "Chỉ áp dụng cho project đang mở." }
  ]));

  /* ===== m01-02 ===== */
  demos["m01-02/i2"] = root => {
    let value = 1;
    const used = new Set();
    const clamp = number => Math.min(3, Math.max(0.5, number));
    const picture = h("div", { class: "param-pic", html: '<svg viewBox="0 0 160 90" aria-hidden="true"><rect width="160" height="90" fill="#46627c"/><circle cx="118" cy="26" r="10" fill="#f1cd83"/><path d="M0 70 40 34l26 24 22-16 72 42v6H0z" fill="#26384a"/><circle cx="80" cy="52" r="9" fill="#e9bd9c"/><path d="M62 90c0-18 8-27 18-27s18 9 18 27z" fill="#d1684f"/></svg>' });
    const slider = h("input", { type: "range", class: "d-range", min: "0.5", max: "3", step: "0.01", "aria-label": "Slider Zoom", oninput() { set(+this.value, "slider"); } });
    const number = h("input", { class: "num", type: "text", inputmode: "decimal", "aria-label": "Ô số Zoom" });
    const name = h("button", { type: "button", class: "name", title: "Double-click để đặt lại", ondblclick: () => set(1, "reset"), onkeydown: event => { if (event.key === "Enter") set(1, "reset"); } }, "Zoom");
    const goals = [["slider", "Kéo slider để chỉnh thô"], ["drag", "Kéo ngang trên ô số để chỉnh tinh"], ["type", "Double-click vào ô số, gõ giá trị rồi bấm Enter"], ["arrow", "Trong ô số, đặt con trỏ sau một chữ số rồi bấm mũi tên lên hoặc xuống"], ["reset", "Double-click vào chữ Zoom để về mặc định"]];
    const items = Object.fromEntries(goals.map(([key, text]) => [key, h("li", null, text)]));
    function set(next, how) {
      if (Number.isFinite(next)) value = clamp(next);
      slider.value = value; number.value = value.toFixed(3);
      picture.firstChild.style.transform = `scale(${value})`;
      if (how && !used.has(how)) { used.add(how); items[how].classList.add("ok"); }
    }
    let drag = null;
    number.addEventListener("pointerdown", event => {
      if (document.activeElement === number) return;
      event.preventDefault();
      drag = { x: event.clientX, from: value }; number.setPointerCapture(event.pointerId);
    });
    number.addEventListener("pointermove", event => { if (drag && Math.abs(event.clientX - drag.x) > 2) set(drag.from + (event.clientX - drag.x) * 0.005, "drag"); });
    number.addEventListener("pointerup", () => { drag = null; });
    number.addEventListener("pointercancel", () => { drag = null; });
    number.addEventListener("dblclick", () => { number.focus(); number.select(); });
    number.addEventListener("blur", () => set(parseFloat(number.value.replace(",", "."))));
    number.addEventListener("keydown", event => {
      if (event.key === "Enter") { set(parseFloat(number.value.replace(",", ".")), "type"); number.blur(); }
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      // Con trỏ đứng sau chữ số nào thì đổi đúng hàng đó.
      const caret = number.selectionStart, all = number.selectionStart !== number.selectionEnd;
      const dot = number.value.indexOf("."), digits = number.value.length - dot - 1;
      const power = all ? -digits : caret <= dot ? 0 : -Math.max(1, caret - dot - 1);
      set(parseFloat(number.value) + (event.key === "ArrowUp" ? 1 : -1) * 10 ** power, "arrow");
      if (all) number.select(); else number.setSelectionRange(caret, caret);
    });
    root.append(h("div", { class: "param" }, picture, h("div", null, h("div", { class: "param-row" }, name, slider, number), h("ul", { class: "tasks" }, goals.map(([key]) => items[key])))));
    set(1);
  };

  demos["m01-02/i3"] = root => root.append(columns([
    { title: "Media, Cut, Edit, Fairlight", color: C.blue, rows: ["Dùng chung một ngăn Undo"], note: "Undo lùi thao tác gần nhất, dù làm ở page nào trong bốn page này." },
    { title: "Fusion", color: C.violet, rows: ["Clip 1", "Clip 2", "Clip 3"], note: "Mỗi clip một ngăn riêng." },
    { title: "Color", color: C.coral, rows: ["Clip 1", "Clip 2", "Clip 3"], note: "Chọn đúng clip rồi mới Undo." }
  ]));

  /* ===== m01-03 ===== */
  demos["m01-03/i1"] = root => root.append(h("div", { class: "trees" },
    h("div", { class: "tree" }, h("h4", null, "Trong project library"), h("ul", null, h("li", null, h("span", { class: "dir" }, "Library: Khách A (Local)"), h("ul", null,
      h("li", null, h("span", { class: "dir" }, "Folder: 2026"), h("ul", null, h("li", null, "Project: Phim giới thiệu"), h("li", null, "Project: Video ngắn"))),
      h("li", null, "Project: Bản mẫu"))))),
    h("div", { class: "tree" }, h("h4", null, "Trên ổ đĩa, ngoài library"), h("ul", null, h("li", null, "phong-van.mov"), h("li", null, "san-pham.mov"), h("li", null, "nhac-nen.wav")), h("p", { style: { "margin-top": "10px" } }, "Project chỉ nhớ đường dẫn tới các file này, không chứa chúng."))));

  demos["m01-03/i2"] = root => {
    const from = 9, to = 17, x = hour => `${(hour - from) / (to - from) * 100}%`;
    const lanes = {
      live: h("div", { class: "lane", style: { "--c": C.green } }),
      project: h("div", { class: "lane", style: { "--c": C.blue } }),
      timeline: h("div", { class: "lane", style: { "--c": C.sand } })
    };
    const cases = {
      power: { name: "Mất điện lúc 14:20", at: 14.33, lane: "live", text: ["Live Save. ", "Thay đổi được ghi liên tục nên khi mở lại, gần như mọi thao tác vẫn còn."] },
      lost: { name: "Xóa nhầm timeline lúc 11:20", at: 11.33, lane: "project", pick: 11, text: ["Project Backups. ", "Live Save đã lưu luôn thao tác xóa. Mở bản backup 11:00, bản này thành project riêng, rồi lấy lại timeline."] },
      bad: { name: "Dựng lại đoạn mở đầu bị hỏng", at: 15.5, lane: "timeline", pick: 14.6, text: ["Timeline Backups. ", "Khôi phục mốc bạn tự tạo trước khi sửa. Nó thành timeline mới, bản hiện tại vẫn còn."] }
    };
    const result = out();
    const show = key => {
      const item = cases[key];
      const now = item.at;
      lanes.live.replaceChildren(h("i", { class: "long", style: { left: "0", width: x(now) } }));
      const hours = [10, 11, 12, 13, 14, 15, 16].filter(hour => hour <= now - 0.9 || hour === item.pick), recent = [5, 4, 3, 2, 1].map(step => now - step / 6);
      lanes.project.replaceChildren(...[...hours, ...recent].map(hour => h("i", { class: hour === item.pick && item.lane === "project" && "pick", style: { left: x(hour) } })));
      lanes.timeline.replaceChildren(...[10.4, 12.2, 13.5, 14.6].filter(hour => hour < now).map(hour => h("i", { class: hour === item.pick && "pick", style: { left: x(hour) } })));
      for (const [name, lane] of Object.entries(lanes)) { lane.classList.toggle("on", name === item.lane); lane.append(h("b", { class: "boom", style: { left: x(now) } })); }
      result.replaceChildren(h("b", null, item.text[0]), item.text[1]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Chọn sự cố", Object.entries(cases).map(([key, item]) => [key, item.name]), "power", show)),
      h("div", { class: "day" }, h("span", null), h("div", { class: "hours", "aria-hidden": "true" }, [10, 12, 14, 16].map(hour => h("b", { style: { left: x(hour) } }, `${hour}:00`))),
        h("span", null, "Live Save"), lanes.live, h("span", null, "Project Backups"), lanes.project, h("span", null, "Timeline Backups"), lanes.timeline), result);
    show("power");
  };

  demos["m01-03/i3"] = root => root.append(columns([
    { title: "File .drp", color: C.blue, rows: ["Project và timeline", ["Tùy chọn: still, LUT"], ["Không có video, âm thanh gốc"]], note: "Dùng khi người nhận đã có sẵn media." },
    { title: "Thư mục .dra", color: C.sand, rows: ["Project và timeline", "Media gốc", ["Tùy chọn: proxy, render cache, LUT, still"]], note: "Dùng để lưu trữ hoặc bàn giao trọn bộ." }
  ]));

  /* ===== m01-04 ===== */
  demos["m01-04/i1"] = root => {
    const rows = [["Timeline frame rate", 1], ["Use Timelines Bin", 1], ["Mixed frame rate format", 1], ["Audio Sample Rate", 2], ["Thu 32-bit float", 2], ["Timeline resolution", 3], ["Working Folders", 3], ["Image Scaling", 3]];
    root.append(h("table", { class: "gate" },
      h("thead", null, h("tr", null, h("th", null, "Thiết lập"), ["Project còn trống", "Đã nhập media", "Đã có timeline"].map(text => h("th", { scope: "col" }, text)))),
      h("tbody", null, rows.map(([name, open]) => h("tr", null, h("th", { scope: "row" }, name), [0, 1, 2].map(step => h("td", { class: step < open ? "open" : "lock" }, step < open ? "Đổi được" : "Khóa")))))));
  };

  demos["m01-04/i2"] = root => {
    const frames = { v: [1080, 1920], h: [1920, 1080] }, clips = { hd: [1920, 1080], sd: [1440, 1080], uhd: [3840, 2160] };
    const modes = {
      fit: ["Scale entire image to fit", "Thấy trọn hình, phần thiếu là viền đen. Đây là lựa chọn mặc định."],
      fill: ["Scale full frame with crop", "Lấp đầy khung, phần rìa thừa bị cắt."],
      none: ["Center crop with no resizing", "Giữ nguyên số pixel. Clip nhỏ hơn thì có viền, lớn hơn thì bị cắt."],
      stretch: ["Stretch frame to all corners", "Kéo giãn cho vừa khung. Hình tròn thành elip; chỉ nên dùng với footage anamorphic."]
    };
    const state = { frame: "v", clip: "hd", mode: "fit" };
    const frame = h("div", { class: "frame" }), note = out();
    const art = '<svg viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true"><rect width="160" height="90" fill="#46627c"/><path d="M0 74 34 40l24 22 26-20 76 36v12H0z" fill="#26384a"/><circle cx="80" cy="45" r="22" fill="none" stroke="#ff6a45" stroke-width="4"/><rect x="2" y="2" width="156" height="86" fill="none" stroke="#f1cd83" stroke-width="2.5"/></svg>';
    const draw = () => {
      const [fw, fh] = frames[state.frame], [cw, ch] = clips[state.clip], unit = 240 / Math.max(fh, fw * 0.62);
      const scale = { fit: Math.min(fw / cw, fh / ch), fill: Math.max(fw / cw, fh / ch), none: 1 }[state.mode];
      const w = (state.mode === "stretch" ? fw : cw * scale) * unit, t = (state.mode === "stretch" ? fh : ch * scale) * unit;
      frame.style.width = `${fw * unit}px`; frame.style.height = `${fh * unit}px`;
      frame.innerHTML = art;
      Object.assign(frame.firstChild.style, { width: `${w}px`, height: `${t}px`, left: `${(fw * unit - w) / 2}px`, top: `${(fh * unit - t) / 2}px` });
      note.replaceChildren(h("b", null, modes[state.mode][0] + ". "), modes[state.mode][1]);
    };
    const pick = key => value => { state[key] = value; draw(); };
    root.append(h("div", { class: "d-ctl" },
      h("div", null, h("span", { class: "lab" }, "Timeline"), choice("Khung timeline", [["v", "Dọc 9:16"], ["h", "Ngang 16:9"]], "v", pick("frame"))),
      h("div", null, h("span", { class: "lab" }, "Clip"), choice("Clip", [["hd", "HD 16:9"], ["sd", "4:3"], ["uhd", "4K 16:9"]], "hd", pick("clip"))),
      choice("Mismatched resolution files", [["fit", "To fit"], ["fill", "With crop"], ["none", "No resizing"], ["stretch", "Stretch"]], "fit", pick("mode"))),
      h("div", { class: "framewrap" }, frame), note);
    draw();
  };

  /* ===== m02-01 ===== */
  demos["m02-01/i2"] = root => {
    const start = () => [{ name: "canh-01.mov", moved: false, inPool: true }, { name: "canh-02.mov", moved: false, inPool: true }, { name: "nhac.wav", moved: false, inPool: true }];
    let files = start(), unplugged = false;
    const grid = h("div", { class: "linkgrid" }), note = out();
    const say = text => { note.textContent = text; };
    const draw = () => {
      grid.replaceChildren(...files.map(file => {
        const online = !unplugged && !file.moved;
        return h("div", { class: "linkrow" },
          h("div", { class: `linkbox ${unplugged ? "gone" : ""}` }, h("code", null, `${file.moved ? "Kho cũ" : "Dự án"}/${file.name}`), h("small", null, unplugged ? "Ổ đã rút" : "File gốc trên ổ đĩa"),
            !unplugged && !file.moved && btn("Dời file", () => { file.moved = true; say(file.inPool ? `${file.name} đã sang thư mục khác. Clip vẫn nhớ đường dẫn cũ nên bị offline.` : `${file.name} đã sang thư mục khác.`); draw(); })),
          h("div", { class: `wirex ${!file.inPool ? "none" : online ? "" : "cut"}` }),
          file.inPool ? h("div", { class: `linkbox ${online ? "" : "off"}` }, h("code", null, file.name), h("small", null, online ? "Clip trong Media Pool" : "Media Offline"),
            file.moved && !unplugged ? btn("Relink", () => { file.moved = false; say("Relink chỉ clip tới vị trí mới của file, clip dùng lại được."); draw(); }) : btn("Gỡ khỏi Media Pool", () => { file.inPool = false; say(`Đã gỡ clip. ${file.name} vẫn còn nguyên trên ổ đĩa.`); draw(); }))
            : h("div", { class: "linkbox gone" }, "Đã gỡ khỏi project"));
      }));
      plug.textContent = unplugged ? "Cắm lại ổ đĩa" : "Rút ổ đĩa";
    };
    const plug = btn("", () => { unplugged = !unplugged; say(unplugged ? "Mọi clip chuyển sang offline vì Resolve không còn thấy file." : "Ổ đĩa trở lại đúng đường dẫn, clip tự có hình."); draw(); });
    root.append(h("div", { class: "d-ctl" }, plug, btn("Đặt lại", () => { files = start(); unplugged = false; say("Thử dời một file, rút ổ, hoặc gỡ một clip."); draw(); })),
      h("div", { class: "linkhead" }, h("span", null, "Ổ đĩa"), h("span", null), h("span", null, "Media Pool")), grid, note);
    say("Thử dời một file, rút ổ, hoặc gỡ một clip."); draw();
  };

  demos["m02-01/i3"] = root => {
    const li = (name, kids, cls) => h("li", null, h("span", { class: cls || (kids ? "dir" : "") }, name), kids && h("ul", null, kids));
    const disk = h("div", { class: "tree" }, h("h4", null, "Thư mục trên ổ đĩa"), h("ul", null, li("Ngày 1", [li("toan-canh.mov"), li("Cam A", [li("A-01.mov"), li("A-02.mov")]), li("Cam B", [li("B-01.mov")])])));
    const pool = h("div", { class: "tree", "aria-live": "polite" });
    const results = {
      one: () => [li("Master", [li("toan-canh.mov"), li("A-01.mov", null, "miss"), li("A-02.mov", null, "miss"), li("B-01.mov", null, "miss")])],
      flat: () => [li("Master", [li("toan-canh.mov"), li("A-01.mov"), li("A-02.mov"), li("B-01.mov")])],
      bins: () => [li("Master", [li("Ngày 1", [li("toan-canh.mov"), li("Cam A", [li("A-01.mov"), li("A-02.mov")]), li("Cam B", [li("B-01.mov")])])])]
    };
    const show = key => pool.replaceChildren(h("h4", null, "Kết quả trong Media Pool"), h("ul", null, results[key]()));
    root.append(h("div", { class: "d-ctl" }, choice("Lệnh nhập", [["one", "Add Folder"], ["flat", "Add Folder and SubFolders"], ["bins", "SubFolders (Create Bins)"]], "bins", show)), h("div", { class: "trees" }, disk, pool));
    show("bins");
  };

  /* ===== m02-02 ===== */
  demos["m02-02/i1"] = root => root.append(columns([
    { title: "Bin", color: C.gray, rows: ["Phỏng vấn", "Cảnh minh họa"], note: "Bạn tự kéo clip vào. Chỉ có trong project này." },
    { title: "Smart Bin", color: C.sand, rows: ["Mọi clip 120 fps", "Keyword: hoàng hôn"], note: "Clip khớp điều kiện tự xuất hiện." },
    { title: "Power Bin", color: C.teal, rows: ["Logo", "Nhạc hiệu", "Intro 5 giây"], note: "Có mặt ở mọi project trong library." }
  ]));

  demos["m02-02/i2"] = root => {
    const T = { out: "ngoài trời", sun: "hoàng hôn", close: "cận cảnh" };
    const clips = ["out sun", "out", "close", "out sun close", "sun", "", "out close", "out sun", "close sun", "out", "", "close"].map((tags, i) => ({ name: `C${String(i + 1).padStart(3, "0")}`, tags: tags.split(" ").filter(Boolean) }));
    const active = new Set(["out", "sun"]);
    let mode = "all";
    const grid = h("div", { class: "cards" }), note = out();
    const draw = () => {
      const wanted = [...active];
      let count = 0;
      grid.replaceChildren(...clips.map(clip => {
        const hit = wanted.length > 0 && wanted[mode === "all" ? "every" : "some"](tag => clip.tags.includes(tag));
        count += hit;
        return h("div", { class: `card ${hit ? "hit" : "miss"}` }, h("b", null, clip.name), clip.tags.map(tag => h("div", null, T[tag])));
      }));
      note.replaceChildren(...(wanted.length ? [h("b", null, `${count} clip khớp. `), mode === "all" ? "All: clip phải có đủ mọi điều kiện đang bật." : "Any: clip chỉ cần một trong các điều kiện đang bật."] : ["Bật ít nhất một điều kiện để lọc."]));
    };
    root.append(h("div", { class: "d-ctl" }, choice("Match", [["all", "All"], ["any", "Any"]], "all", value => { mode = value; draw(); }),
      Object.entries(T).map(([tag, name]) => h("label", { class: "check" }, h("input", { type: "checkbox", checked: active.has(tag), onchange() { this.checked ? active.add(tag) : active.delete(tag); draw(); } }), h("span", null, name)))), grid, note);
    draw();
  };

  demos["m02-02/i3"] = root => root.append(h("div", { class: "ask" }, "Cấu trúc bên trong thư mục có còn nguyên không?"),
    h("div", { class: "branches" },
      h("div", { class: "branch", "data-if": "Còn nguyên, chỉ đổi ổ hoặc vị trí" }, h("div", { style: { "--c": C.green } }, h("b", null, "Change Source Folder"), h("p", null, "Dựa vào đường dẫn cũ nên rất nhanh."))),
      h("div", { class: "branch", "data-if": "Đã sắp xếp lại" }, h("div", { style: { "--c": C.sand } }, h("b", null, "Relink Selected Clips"), h("p", null, "Tìm theo tên file và timecode. Không thấy thì chọn deep search, lâu hơn.")))));

  /* ===== m03-01 ===== */
  demos["m03-01/i2"] = root => {
    const base = () => ({ v1: [["A", 4, C.blue], ["B", 3, C.blue], ["C", 5, C.blue], ["D", 4, C.blue]], v2: [["X", "C", 1, 2, C.sand], ["Y", "D", 1, 2, C.sand]] });
    let state = base();
    const stage = h("div"), note = out();
    const draw = () => {
      let at = 0;
      const starts = {};
      const main = state.v1.map(([id, dur, color]) => {
        starts[id] = at; at += dur;
        const free = id === "A" || id === "B";
        return { id, start: starts[id], dur, color, label: free ? `${id} ×` : id, aria: free && `Xóa clip ${id} ở Track 1`, onclick: free && (() => remove(1, id)) };
      });
      const top = state.v2.map(([id, over, offset, dur, color]) => ({ id, start: starts[over] + offset, dur, color, label: `${id} ×`, aria: `Xóa clip ${id} ở Track 2`, onclick: () => remove(2, id) }));
      const fresh = strip(null, [{ name: "2", clips: top }, { name: "1", clips: main }], 16), old = stage.firstChild;
      // Giữ vị trí cũ trong một khung hình để clip trượt tới chỗ mới.
      const before = old && Object.fromEntries([...old.querySelectorAll(".c")].map(node => [node.dataset.id, node.style.left]));
      stage.replaceChildren(fresh);
      if (before) for (const node of fresh.querySelectorAll(".c")) {
        const goal = node.style.left;
        if (before[node.dataset.id] && before[node.dataset.id] !== goal) { node.style.left = before[node.dataset.id]; node.getBoundingClientRect(); node.style.left = goal; }
      }
    };
    const remove = (track, id) => {
      if (track === 1) { state.v1 = state.v1.filter(clip => clip[0] !== id); note.replaceChildren(h("b", null, "Track 1 dồn lại. "), `Bỏ ${id}, các clip sau trượt lên và clip nằm phía trên đi theo để giữ khớp.`); }
      else { state.v2 = state.v2.filter(clip => clip[0] !== id); note.replaceChildren(h("b", null, "Track 2 đứng yên. "), `Bỏ ${id} chỉ để lại khoảng trống, không clip nào khác bị dời.`); }
      draw();
    };
    const intro = () => { note.textContent = "Bấm một clip có dấu × để xóa và xem Timeline phản ứng."; };
    root.append(stage, h("div", { class: "d-ctl", style: { "margin": "14px 0 0" } }, btn("Đặt lại", () => { state = base(); intro(); draw(); })), note);
    intro(); draw();
  };

  /* ===== m03-02 ===== */
  demos["m03-02/i1"] = root => root.append(h("ol", { class: "loop" }, [
    ["Tìm clip", "Tua Source Tape hoặc lướt thumbnail.", ["C"]], ["Đánh dấu", "Đặt điểm vào và điểm ra.", ["I", "O"]],
    ["Bấm lệnh dựng", "Append, Smart Insert, Place On Top.", ["F10"]], ["Xem lại", "Chuyển Viewer sang Timeline rồi quay về.", ["Q"]]
  ].map(([title, text, keys]) => h("li", null, h("b", null, title), text, h("div", { class: "ks" }, keys.map(key => h("kbd", null, key)))))), h("p", { class: "loopback" }, "Lặp lại từ bước đầu cho đến hết. F10 là Overwrite, lệnh duy nhất không có nút."));

  demos["m03-02/i2"] = root => {
    const base = [["AA", 0, 6, C.blue], ["BB", 6, 4, C.teal], ["CC", 10, 5, C.violet]], NEW = 3, LENGTH = 19;
    const clip = ([id, start, dur, color]) => ({ id, start, dur, color });
    const dd = start => ({ id: "DD", start, dur: NEW, color: C.sand });
    const end = list => Math.max(...list.map(item => item.start + item.dur));
    const edges = [0, 6, 10, 15], nearest = at => edges.reduce((best, edge) => (Math.abs(edge - at) < Math.abs(best - at) ? edge : best));
    const commands = {
      insert: { name: "Smart Insert", run(at) { const cut = nearest(at); return { v1: [...base.map(clip).map(item => (item.start >= cut ? { ...item, start: item.start + NEW } : item)), dd(cut)], v2: [], text: "DD vào điểm cắt gần playhead nhất (mũi tên xanh), phần sau bị đẩy ra." }; } },
      append: { name: "Append", run() { return { v1: [...base.map(clip), dd(15)], v2: [], text: "DD luôn vào cuối Timeline, playhead ở đâu cũng vậy." }; } },
      ripple: { name: "Ripple Overwrite", run(at) {
        const hit = base.map(clip).find(item => at >= item.start && at < item.start + item.dur) || clip(base[2]), shift = NEW - hit.dur;
        return { v1: base.map(clip).map(item => (item.id === hit.id ? dd(item.start) : item.start > hit.start ? { ...item, start: item.start + shift } : item)), v2: [], text: `DD thay cả clip ${hit.id}. DD ngắn hơn nên phần sau dồn lên, không để hở.` };
      } },
      over: { name: "Overwrite", run(at) {
        const stop = at + NEW, rest = [];
        base.map(clip).forEach(item => {
          const last = item.start + item.dur;
          if (item.start < at) rest.push({ ...item, dur: Math.min(last, at) - item.start });
          if (last > stop) rest.push({ ...item, start: Math.max(item.start, stop), dur: last - Math.max(item.start, stop) });
        });
        return { v1: [...rest.filter(item => item.dur > 0), dd(at)], v2: [], text: "DD ghi đè đúng 3 giây từ playhead. Các clip khác không bị dời." };
      } },
      top: { name: "Place On Top", run(at) { return { v1: base.map(clip), v2: [dd(at)], text: "DD nằm ở track phía trên, tại playhead. Track dưới giữ nguyên." }; } }
    };
    let command = "insert", at = 7;
    const stage = h("div", null), note = out();
    const draw = () => {
      const result = commands[command].run(at), before = base.map(clip);
      stage.replaceChildren(
        strip("Trước: dài 15 giây", [{ name: "1", clips: before }], LENGTH, { playhead: at, indicator: command === "insert" ? nearest(at) : null }),
        strip(`Sau: dài ${+end([...result.v1, ...result.v2]).toFixed(1)} giây`, [{ name: "2", clips: result.v2 }, { name: "1", clips: result.v1 }], LENGTH));
      note.replaceChildren(h("b", null, commands[command].name + ". "), result.text);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Lệnh dựng", Object.entries(commands).map(([key, item]) => [key, item.name]), command, value => { command = value; draw(); }),
      h("label", { style: { flex: "1 1 100%" } }, h("span", { class: "lab" }, "Playhead"), h("input", { type: "range", class: "d-range", min: "0", max: "14.5", step: "0.5", value: String(at), oninput() { at = +this.value; draw(); } }))),
      stage, note);
    draw();
  };

  /* ===== m03-05 ===== */
  demos["m03-05/i2"] = root => {
    const clips = [["", 0, 6, C.blue], ["", 6, 4, C.teal], ["", 10, 5, C.violet]].map(([id, start, dur, color]) => ({ id, start, dur, color }));
    root.append(strip("Không có In, Out: xuất cả 15 giây", [{ name: "1", clips }], 15, { range: [0, 15] }), strip("In ở giây 4, Out ở giây 9: chỉ xuất 5 giây", [{ name: "1", clips }], 15, { range: [4, 9] }));
  };

  /* ===== m04-01 ===== */
  demos["m04-01/i1"] = root => {
    const areas = [
      ["bar", "Thanh nút trên cùng", "#59616d", "Bật tắt từng panel: Media Pool, Effects Library, Index, Mixer, Inspector.", ""],
      ["pool", "Media Pool", C.sand, "Chứa clip và timeline. Effects Library và Index cũng mở ra ở vùng này.", "Command-1, Command-2"],
      ["src", "Source Viewer", C.blue, "Xem clip gốc và đặt In, Out trước khi dựng.", "Command-3, hoặc Q"],
      ["rec", "Timeline Viewer", C.violet, "Xem chương trình tại playhead, kèm cả grade và hiệu ứng.", "Command-5, hoặc Q"],
      ["insp", "Inspector", C.rose, "Chỉnh thông số của clip hoặc hiệu ứng đang chọn.", "Command-9"],
      ["tool", "Thanh công cụ", C.gray, "Chế độ chuột, lệnh dựng, Snapping, Linked Selection và zoom.", "A là Selection, T là Trim"],
      ["time", "Timeline", C.teal, "Track hình ở trên, track tiếng ở dưới. Nút điều khiển từng track nằm bên trái.", "Command-4"]
    ];
    const note = out();
    const map = h("div", { class: "emap", role: "group", "aria-label": "Các vùng của Edit Page" }, areas.map(([id, name, color], index) =>
      h("button", { type: "button", style: { "grid-area": id, "--c": color }, onclick: () => show(index) }, name)));
    const show = index => {
      const [, name, , job, keys] = areas[index];
      map.childNodes.forEach((node, i) => node.setAttribute("aria-pressed", String(i === index)));
      note.replaceChildren(h("b", null, name + ". "), job, keys && h("span", { class: "dim" }, ` Phím trên Mac: ${keys}.`));
    };
    root.append(map, note);
    show(2);
  };

  demos["m04-01/i2"] = root => {
    const tracks = [
      { name: "V2", what: "Cảnh minh họa", color: C.sand, keys: ["lock", "off"] }, { name: "V1", what: "Người nói", color: C.blue, keys: ["lock", "off"] },
      { name: "A1", what: "Lời nói", color: C.green, keys: ["lock", "solo", "mute"] }, { name: "A2", what: "Nhạc nền", color: C.teal, keys: ["lock", "solo", "mute"] }
    ];
    const labels = { lock: ["Khóa", "Lock"], off: ["Tắt hình", "Tắt hiển thị"], solo: ["S", "Solo"], mute: ["M", "Mute"] };
    const note = out();
    const rows = tracks.map(track => {
      const lane = h("div", { class: "tlane", style: { "--c": track.color } }, track.what);
      const buttons = track.keys.map(key => h("button", { type: "button", "aria-pressed": "false", "aria-label": `${labels[key][1]} track ${track.name}`, onclick() { track[key] = !track[key]; this.setAttribute("aria-pressed", String(track[key])); draw(); } }, labels[key][0]));
      return Object.assign(h("div", { class: "trow" }, h("b", null, track.name), h("div", { class: "tbtns" }, buttons), lane), { lane });
    });
    const draw = () => {
      const audio = tracks.slice(2), soloed = audio.some(track => track.solo);
      const heard = audio.filter(track => !track.mute && (!soloed || track.solo)), seen = tracks.slice(0, 2).find(track => !track.off), locked = tracks.filter(track => track.lock);
      rows.forEach((row, i) => {
        row.lane.classList.toggle("dimmed", i < 2 ? !!tracks[i].off : !heard.includes(tracks[i]));
        row.lane.classList.toggle("locked", !!tracks[i].lock);
      });
      note.replaceChildren(h("p", null, h("b", null, "Viewer thấy: "), seen ? `${seen.what} (${seen.name})` : "màn hình đen"),
        h("p", null, h("b", null, "Bạn nghe: "), heard.length ? heard.map(track => track.what).join(" và ") : "không có tiếng"),
        h("p", null, h("b", null, "Không sửa được: "), locked.length ? locked.map(track => track.name).join(", ") : "không có track nào bị khóa"));
    };
    root.append(h("div", { class: "trows" }, rows), note);
    draw();
  };

  /* ===== m04-02 ===== */
  demos["m04-02/i1"] = root => root.append(columns([
    { title: "Timeline trống", color: C.blue, rows: ["File > New Timeline", "Đặt tên, số track, timecode"], note: "Dùng khi dựng từ đầu." },
    { title: "Từ cả bin", color: C.teal, rows: ["Right-click vào bin", "Create Timeline Using Bin"], note: "Mọi clip trong bin, xếp theo cách sort của bin." },
    { title: "Từ clip đã chọn", color: C.sand, rows: ["Chọn clip rồi right-click", "Create Timeline Using Selected Clips"], note: "Chỉ những clip bạn chọn. Có thể chỉ lấy đoạn giữa In và Out." }
  ]));

  demos["m04-02/i2"] = root => {
    const TOTAL = 600, palette = [C.blue, C.teal, C.violet, C.sand, C.coral], clips = [];
    for (let at = 0, i = 0; at < TOTAL; i++) { const dur = Math.min(TOTAL - at, 9 + (i * 7) % 17); clips.push({ id: String(i + 1), start: at, dur, color: palette[i % 5] }); at += dur; }
    let span = 60, saved = 60, playhead = 120, from = 90;
    const clock = value => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
    const center = () => { from = Math.min(TOTAL - span, Math.max(0, playhead - span / 2)); };
    const stage = h("div", { class: "zoomer", onclick(event) {
      const box = stage.querySelector(".sim-t").getBoundingClientRect();
      playhead = Math.min(TOTAL, Math.max(0, from + (event.clientX - box.left) / box.width * span)); draw();
    } });
    const ends = h("div", { class: "ends" }), note = out();
    const slider = h("input", { type: "range", class: "d-range", min: "0", max: String(TOTAL), step: "1", oninput() { playhead = +this.value; if (playhead < from || playhead > from + span) center(); draw(); } });
    const draw = () => {
      const shown = clips.filter(clip => clip.start < from + span && clip.start + clip.dur > from).map(clip => {
        const start = Math.max(clip.start, from), stop = Math.min(clip.start + clip.dur, from + span);
        return { ...clip, start: start - from, dur: stop - start, label: (stop - start) / span > 0.06 ? clip.id : "" };
      });
      stage.replaceChildren(strip(null, [{ name: "V1", clips: shown }], span, { playhead: playhead - from }));
      ends.replaceChildren(h("span", null, clock(from)), h("span", null, clock(from + span)));
      slider.value = playhead;
      note.replaceChildren(h("b", null, span >= TOTAL ? "Thấy cả Timeline. " : `Đang thấy ${clock(span)} trong 10:00. `), span >= TOTAL ? "Đặt playhead ở chỗ khác rồi bấm Shift-Z lần nữa." : `Playhead ở ${clock(playhead)}.`);
    };
    const zoom = next => { span = Math.min(TOTAL, Math.max(15, next)); if (span < TOTAL) saved = span; center(); draw(); };
    root.append(h("div", { class: "d-ctl" }, h("div", null, btn("Thu nhỏ", () => zoom(span * 2)), btn("Phóng to", () => zoom(span / 2)), btn("Shift-Z", () => { span = span >= TOTAL ? saved : TOTAL; center(); draw(); })),
      h("label", { style: { flex: "1 1 220px" } }, h("span", { class: "lab" }, "Playhead"), slider)), stage, ends, note);
    draw();
  };

  /* ===== m04-04 ===== */
  demos["m04-04/i1"] = root => {
    const base = () => [["A", 0, 4, C.blue], ["B", 4, 3, C.teal], ["C", 7, 5, C.violet], ["D", 12, 4, C.sand]].map(([id, start, dur, color]) => ({ id, start, dur, color }));
    let clips = base(), picked = "B";
    const stage = h("div"), note = out(), length = () => Math.max(0, ...clips.map(clip => clip.start + clip.dur));
    const draw = () => {
      const track = sound => clips.map(clip => ({ ...clip, label: sound ? `${clip.id} tiếng` : clip.id, cls: clip.id === picked ? "sel" : "", aria: `Chọn clip ${clip.id}`, onclick() { picked = clip.id; hint(); draw(); } }));
      const old = Object.fromEntries([...stage.querySelectorAll(".c")].map(node => [node.dataset.id, node.style.left]));
      stage.replaceChildren(strip(`Tổng độ dài: ${length()} giây`, [{ name: "V1", clips: track(false) }, { name: "A1", clips: track(true) }], 16));
      // Giữ vị trí cũ trong một khung hình để clip trượt tới chỗ mới.
      for (const node of stage.querySelectorAll(".c")) {
        const goal = node.style.left, was = old[node.dataset.id];
        if (was && was !== goal) { node.style.left = was; node.getBoundingClientRect(); node.style.left = goal; }
      }
      buttons.forEach(button => { button.disabled = !picked; });
    };
    const hint = () => { note.textContent = picked ? `Đang chọn clip ${picked}. Thử một trong hai kiểu xóa.` : "Bấm vào một clip để chọn."; };
    const remove = ripple => {
      const gone = clips.find(clip => clip.id === picked), last = !clips.some(clip => clip.start > gone.start);
      clips = clips.filter(clip => clip !== gone).map(clip => (ripple && clip.start > gone.start ? { ...clip, start: clip.start - gone.dur } : clip));
      picked = null;
      note.replaceChildren(h("b", null, ripple ? "Ripple Delete. " : "Delete. "), last ? `Bỏ ${gone.id} ở cuối nên hai kiểu xóa cho kết quả giống nhau.` : ripple ? `Bỏ ${gone.id}, phần sau dồn lên ${gone.dur} giây.` : `Bỏ ${gone.id}, để lại ${gone.dur} giây trống. Phần sau đứng yên.`);
      draw();
    };
    const buttons = [btn("Delete", () => remove(false)), btn("Ripple Delete", () => remove(true))];
    root.append(stage, h("div", { class: "d-ctl", style: { margin: "14px 0 0" } }, h("div", null, buttons, btn("Đặt lại", () => { clips = base(); picked = "B"; hint(); draw(); }))), note);
    hint(); draw();
  };

  demos["m04-04/i2"] = root => {
    let linked = false, video = 0, audio = 0;
    const stage = h("div"), note = out();
    const slider = h("input", { type: "range", class: "d-range", min: "-12", max: "12", step: "1", value: "0", oninput() { const next = +this.value; if (linked) audio += next - video; video = next; draw(); } });
    const draw = () => {
      const gap = Math.abs(video - audio), label = text => [gap > 0 && h("span", { class: "sync" }, `${gap}`), ` ${text}`];
      stage.replaceChildren(strip(null, [{ name: "V1", clips: [{ id: "v", start: 30 + video, dur: 40, color: C.blue, label: label("Hình") }] }, { name: "A1", clips: [{ id: "a", start: 30 + audio, dur: 40, color: C.green, label: label("Tiếng") }] }], 100));
      slider.value = video; fix.disabled = !gap;
      note.replaceChildren(h("b", null, gap ? `Lệch ${gap} khung. ` : "Hình và tiếng khớp nhau. "), gap ? (linked ? "Linked Selection giữ nguyên độ lệch đang có, không tự sửa." : "Ô đỏ hiện trên cả hai phần của clip.") : linked ? "Dời hình thì tiếng đi theo." : "Dời hình lúc này thì tiếng đứng yên.");
    };
    const fix = btn("Move into place", () => { video = audio = Math.max(-12, Math.min(12, audio)); draw(); });
    root.append(h("div", { class: "d-ctl" }, choice("Linked Selection", [["on", "Linked Selection bật"], ["off", "Tắt"]], "off", value => { linked = value === "on"; draw(); }),
      h("label", { style: { flex: "1 1 240px" } }, h("span", { class: "lab" }, "Dời hình"), slider), fix), stage, note);
    draw();
  };

  /* ===== m04-06 ===== */
  demos["m04-06/i1"] = root => {
    const SOURCE = 12, LENGTH = 22, HEAD = 4, at = { si: 2, so: 8, ti: 9, to: 13 }, on = { si: true, so: true, ti: false, to: false };
    const base = [["A", 0, 7, C.blue], ["B", 7, 8, C.teal], ["C", 15, 7, C.violet]];
    const names = { si: "Source In", so: "Source Out", ti: "Timeline In", to: "Timeline Out" };
    const stage = h("div"), note = out();
    const solve = () => {
      const first = on.si ? at.si : 0, last = on.so ? at.so : SOURCE;
      if (on.ti && on.to) {
        const dur = at.to - at.ti;
        if (!on.si && on.so) return { from: last - dur, dur, start: at.ti, rule: "Canh ngược. ", why: "Timeline quyết định độ dài, khung cuối của nguồn trùng với Timeline Out." };
        if (on.si && on.so) return { from: first, dur, start: at.ti, rule: "Đủ bốn điểm. ", why: "Timeline quyết định độ dài, In canh với In. Source Out bị bỏ qua." };
        return { from: first, dur, start: at.ti, rule: on.si ? "Ba điểm. " : "Nguồn chưa có điểm nào. ", why: on.si ? "Timeline quyết định độ dài, lấy từ Source In trở đi." : "Lấy từ khung đầu tiên của clip, dài bằng vùng trên Timeline." };
      }
      if (on.to) return { from: first, dur: last - first, start: at.to - (last - first), rule: "Canh ngược. ", why: "Khung cuối của đoạn nguồn trùng với Timeline Out, phần còn lại tính lùi về trước." };
      return { from: first, dur: last - first, start: on.ti ? at.ti : HEAD, rule: on.ti ? "Đặt từ Timeline In. " : "Playhead làm In. ", why: "Đoạn nguồn quyết định độ dài." + (on.si && on.so ? "" : " Thiếu điểm nào ở nguồn thì lấy tới đầu hoặc cuối clip.") };
    };
    const draw = () => {
      const cut = solve(), stop = cut.start + cut.dur, rest = [];
      base.forEach(([id, start, dur, color]) => {
        const end = start + dur;
        if (start < cut.start) rest.push({ id, start, dur: Math.min(end, cut.start) - start, color });
        if (end > stop) rest.push({ id, start: Math.max(start, stop), dur: end - Math.max(start, stop), color });
      });
      stage.replaceChildren(strip(`Clip nguồn: lấy giây ${cut.from} đến ${cut.from + cut.dur}`, [{ name: "", clips: [{ id: "Nguồn", start: 0, dur: SOURCE, color: C.sand }] }], LENGTH, { range: [cut.from, cut.from + cut.dur] }),
        strip(`Timeline sau khi Overwrite: từ giây ${cut.start} đến ${stop}`, [{ name: "V1", clips: [...rest, { id: "Mới", start: cut.start, dur: cut.dur, color: C.sand }] }], LENGTH, { playhead: HEAD }));
      note.replaceChildren(h("b", null, cut.rule), cut.why);
    };
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, Object.keys(names).map(key => h("button", { type: "button", class: "btn small", "aria-pressed": String(on[key]), onclick() { on[key] = !on[key]; this.setAttribute("aria-pressed", String(on[key])); draw(); } }, `${names[key]}: giây ${at[key]}`)))), stage, note);
    draw();
  };

  demos["m04-06/i2"] = root => root.append(columns([
    { title: "Phần phía sau đứng yên", color: C.blue, rows: ["Overwrite, F10: đè lên nội dung cũ", "Replace, F11: canh theo hai playhead", "Fit to Fill, Shift-F11: đổi tốc độ cho vừa", "Place on Top, F12: đặt lên track trống phía trên"], note: "An toàn khi nhạc và lời đã khớp." },
    { title: "Timeline dài ra hoặc ngắn lại", color: C.coral, rows: ["Insert, F9: chèn vào, đẩy phần sau ra", "Ripple Overwrite, Shift-F10: thay clip, dồn phần sau", "Append to End, Shift-F12: nối vào cuối"], note: "Với Insert và Ripple Overwrite, kiểm tra Sync Lock trước khi bấm." }
  ]));

  /* ===== m04-07 ===== */
  demos["m04-07/i1"] = root => {
    const base = () => [{ id: "A", start: 0, dur: 40, from: 20, color: C.blue }, { id: "B", start: 40, dur: 30, from: 15, color: C.sand }, { id: "C", start: 70, dur: 40, from: 12, color: C.violet }];
    const kinds = {
      resize: { name: "Resize", hint: "Kéo đuôi clip B ở Selection mode.", run(a, b, c, d) { b.dur += d; if (d > 0) { c.start += d; c.from += d; c.dur -= d; } }, text: d => d < 0 ? "B ngắn lại và để hở. A và C đứng yên." : "B dài ra và đè lên phần đầu của C." },
      ripple: { name: "Ripple", hint: "Kéo đuôi clip B ở Trim mode.", run(a, b, c, d) { b.dur += d; c.start += d; }, text: () => "B đổi độ dài, C đi theo mà không mất khung nào." },
      roll: { name: "Roll", hint: "Kéo điểm cắt giữa B và C.", run(a, b, c, d) { b.dur += d; c.start += d; c.from += d; c.dur -= d; }, text: () => "Chỉ điểm cắt B và C dời chỗ. Bên này dài ra thì bên kia ngắn lại." },
      slip: { name: "Slip", hint: "Kéo phần trên của clip B.", run(a, b, c, d) { b.from -= d; }, text: d => `B đứng yên tại chỗ, bên trong hiện đoạn ${d > 0 ? "sớm" : "muộn"} hơn của footage.` },
      slide: { name: "Slide", hint: "Kéo thanh tên của clip B.", run(a, b, c, d) { a.dur += d; b.start += d; c.start += d; c.from += d; c.dur -= d; }, text: () => "B giữ nguyên nội dung và dời chỗ. Đuôi A và đầu C bù vào." }
    };
    let kind = "ripple", delta = -8;
    const stage = h("div"), note = out(), value = h("span", { class: "lab" });
    const show = list => list.map(clip => ({ ...clip, label: `${clip.id} ${clip.from}–${clip.from + clip.dur}` }));
    const draw = () => {
      const clips = base(); kinds[kind].run(...clips, delta);
      const total = Math.max(...clips.map(clip => clip.start + clip.dur));
      value.textContent = `${delta > 0 ? "+" : ""}${delta} khung`;
      stage.replaceChildren(strip("Trước: 110 khung", [{ name: "V1", clips: show(base()) }], 122), strip(`Sau: ${total} khung`, [{ name: "V1", clips: show(clips) }], 122));
      note.replaceChildren(h("b", null, kinds[kind].name + ". "), delta ? kinds[kind].text(delta) : kinds[kind].hint, h("br"), h("span", { class: "dim" }, "Hai số trên mỗi clip là đoạn footage đang dùng. ", total === 110 ? "Tổng độ dài không đổi." : `Tổng độ dài ${total > 110 ? "tăng" : "giảm"} ${Math.abs(total - 110)} khung.`));
    };
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu trim", Object.entries(kinds).map(([key, item]) => [key, item.name]), kind, next => { kind = next; draw(); }),
      h("label", { style: { flex: "1 1 100%" } }, h("span", { class: "lab" }, "Kéo"), h("input", { type: "range", class: "d-range", min: "-12", max: "12", step: "1", value: String(delta), oninput() { delta = +this.value; draw(); } }), value)), stage, note);
    draw();
  };

  demos["m04-07/i2"] = root => {
    const clip = (id, start, dur, color, label) => ({ id, start, dur, color, label: label || id }), music = C.green;
    root.append(
      strip("Trước khi bỏ clip B", [{ name: "V1", clips: [clip("A", 0, 6, C.blue), clip("B", 6, 4, C.sand), clip("C", 10, 6, C.violet)] }, { name: "A2", clips: [clip("n", 0, 16, music, "Nhạc, giây 0 đến 16")] }], 16),
      strip("Sync Lock của track nhạc bật: nhạc bị cắt cùng chỗ", [{ name: "V1", clips: [clip("A", 0, 6, C.blue), clip("C", 6, 6, C.violet)] }, { name: "A2", clips: [clip("n1", 0, 5.94, music, "0 đến 6"), clip("n2", 6.06, 5.94, music, "10 đến 16")] }], 16),
      strip("Sync Lock của track nhạc tắt: nhạc còn nguyên", [{ name: "V1", clips: [clip("A", 0, 6, C.blue), clip("C", 6, 6, C.violet)] }, { name: "A2", clips: [clip("n", 0, 16, music, "Nhạc, giây 0 đến 16")] }], 16),
      h("p", { style: { "margin-top": "12px" } }, h("b", null, "Bật "), "thì C vẫn đi với đúng đoạn nhạc cũ, nhưng nhạc nhảy một đoạn ở giây 6. ", h("b", null, "Tắt "), "thì nhạc liền mạch, nhưng C không còn rơi vào đoạn nhạc cũ và nhạc dài hơn hình."));
  };

  /* ===== m05-01 ===== */
  demos["m05-01/i1"] = root => {
    const EDIT = 60;
    let handle = 18, length = 24, place = "center";
    const stage = h("div"), note = out(), tags = {};
    const draw = () => {
      const needA = place === "start" ? length : place === "end" ? 0 : length / 2, needB = length - needA;
      const lackA = Math.max(0, needA - handle), lackB = Math.max(0, needB - handle);
      stage.replaceChildren(strip("Phần sọc là footage dư, không hiện trên Timeline", [
        { name: "A", clips: [{ id: "a", start: 0, dur: EDIT, color: C.blue, label: "Clip A" }, handle && { id: "ah", start: EDIT, dur: handle, color: C.blue, cls: "spare", label: "" }].filter(Boolean) },
        { name: "", clips: [{ id: "t", start: EDIT - needB, dur: length, color: lackA || lackB ? C.coral : C.sand, label: length >= 16 ? "Transition" : "" }] },
        { name: "B", clips: [handle && { id: "bh", start: EDIT - handle, dur: handle, color: C.violet, cls: "spare", label: "" }, { id: "b", start: EDIT, dur: 120 - EDIT, color: C.violet, label: "Clip B" }].filter(Boolean) }
      ], 120, { playhead: EDIT }));
      tags.handle.textContent = `${handle} khung`; tags.length.textContent = `${length} khung`;
      const lacks = [lackA && `đuôi clip A thiếu ${lackA} khung`, lackB && `đầu clip B thiếu ${lackB} khung`].filter(Boolean);
      note.replaceChildren(h("b", null, lacks.length ? "Không vừa: " : "Vừa. "), lacks.length ? `${lacks.join(", ")}.` : `Cần ${needA} khung dư ở đuôi clip A và ${needB} khung dư ở đầu clip B.`);
    };
    const row = (key, name, min, max, step, value, set) => h("label", { style: { flex: "1 1 240px" } }, h("span", { class: "lab" }, name), h("input", { type: "range", class: "d-range", min, max, step, value: String(value), oninput() { set(+this.value); draw(); } }), tags[key] = h("span", { class: "lab" }));
    root.append(h("div", { class: "d-ctl" }, choice("Vị trí", [["end", "Trước điểm cắt"], ["center", "Giữa"], ["start", "Sau điểm cắt"]], place, value => { place = value; draw(); }),
      row("handle", "Footage dư mỗi bên", "0", "40", "2", handle, value => { handle = value; }), row("length", "Độ dài transition", "4", "48", "4", length, value => { length = value; })), stage, note);
    draw();
  };

  demos["m05-01/i2"] = root => root.append(columns([
    { title: "Cắt thẳng", color: C.blue, rows: ["Thời gian liền mạch", "Đổi góc máy trong một cảnh"], note: "Lựa chọn mặc định. Không cần handle." },
    { title: "Cross Dissolve", color: C.teal, rows: ["Thời gian trôi qua", "Sang nơi khác"], note: "Khoảng nửa giây tới 1 giây." },
    { title: "Dip to Color", color: C.violet, rows: ["Kết một phần", "Mở đầu hoặc kết phim"], note: "Khoảng 1 giây, thường qua màu đen." },
    { title: "Smooth Cut", color: C.sand, rows: ["Bỏ tiếng ừm trong phỏng vấn", "Nền tĩnh, tư thế gần giống"], note: "2 đến 6 khung." }
  ]));

  /* ===== m05-02 ===== */
  demos["m05-02/i1"] = root => root.append(columns([
    { title: "Text", color: C.blue, rows: ["Trích dẫn có từ nhấn màu", "Chú thích địa điểm"], note: "Ít tùy chọn chuyển động." },
    { title: "Text+", color: C.violet, rows: ["Tiêu đề hiện dần từng chữ", "Chữ chạy theo đường cong"], note: "Nhiều thông số, cần thời gian làm quen." },
    { title: "MultiText", color: C.teal, rows: ["Bảng giá nhiều cột", "Nhiều khối chữ trong một clip"], note: "Dựa trên Text+, nhập được CSV." },
    { title: "Fusion Titles", color: C.sand, rows: ["Bảng tên có chuyển động", "Tiêu đề động làm nhanh"], note: "Chỉ chỉnh được những gì mẫu cho phép." }
  ]));

  demos["m05-02/i2"] = root => {
    const W = 320, H = 180, TEXT = 96;
    const ratios = { wide: ["16:9", 16 / 9], four: ["4:5", 4 / 5], one: ["1:1", 1], tall: ["9:16", 9 / 16] };
    let ratio = "wide", spot = "left";
    const stage = h("div", { class: "safe" }), note = out();
    const draw = () => {
      const width = Math.min(W, H * ratios[ratio][1]), x0 = (W - width) / 2, x1 = x0 + width, pad = width * 0.05, text = spot === "left" ? 22 : (W - TEXT) / 2;
      const cut = text < x0 || text + TEXT > x1, near = !cut && (text < x0 + pad || text + TEXT > x1 - pad);
      stage.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Khung ${ratios[ratio][0]}">
        <rect width="${W}" height="${H}" fill="#46627c"/><path d="M0 128 66 74l44 38 40-26 60 40 48-30 62 42v52H0z" fill="#2b4056"/><circle cx="160" cy="74" r="19" fill="#e9bd9c"/><path d="M124 180c0-52 14-80 36-80s36 28 36 80z" fill="#a5563f"/>
        <rect x="${text}" y="134" width="${TEXT}" height="24" rx="4" fill="#101214"/><text x="${text + TEXT / 2}" y="151" text-anchor="middle" font-size="11.5" font-weight="600" fill="#fff">Nguyễn Thu An</text>
        <rect width="${x0}" height="${H}" fill="#0b0c0e" fill-opacity=".78"/><rect x="${x1}" width="${W - x1}" height="${H}" fill="#0b0c0e" fill-opacity=".78"/>
        <rect x="${x0 + 1}" y="1" width="${width - 2}" height="${H - 2}" fill="none" class="pl" stroke-width="2"/><rect x="${x0 + pad}" y="${H * 0.05}" width="${width - pad * 2}" height="${H * 0.9}" fill="none" class="wl" stroke-opacity=".75" stroke-dasharray="4 4"/></svg>`;
      note.replaceChildren(h("b", null, cut ? "Chữ bị cắt. " : near ? "Chữ sát mép. " : "Chữ an toàn. "), cut ? "Một phần tên nằm ngoài khung xuất." : near ? "Chữ còn đủ nhưng vượt ra ngoài vùng Title (nét đứt). Giảm cỡ chữ hoặc xuống dòng." : "Chữ nằm trọn trong vùng Title (nét đứt).");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Khung xuất", Object.entries(ratios).map(([key, item]) => [key, item[0]]), ratio, value => { ratio = value; draw(); }),
      choice("Chỗ đặt chữ", [["left", "Góc trái"], ["middle", "Giữa"]], spot, value => { spot = value; draw(); })), stage, note);
    draw();
  };

  /* ===== m05-05 ===== */
  demos["m05-05/i1"] = root => {
    const kinds = {
      linear: ["Linear", t => t, "Đi đều, bắt đầu và dừng đột ngột."],
      in: ["Ease In", t => 1 - (1 - t) ** 2.4, "Vào nhanh rồi chậm dần khi tiến tới keyframe sau."],
      out: ["Ease Out", t => t ** 2.4, "Rời keyframe đầu từ từ rồi nhanh dần."],
      both: ["Ease In and Out", t => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2), "Chậm ở hai đầu, nhanh ở giữa."],
      stepin: ["Step In", t => (t < 1 ? 0 : 1), "Giữ giá trị cũ, tới keyframe sau mới nhảy."],
      stepout: ["Step Out", t => (t > 0 ? 1 : 0), "Nhảy ngay ở keyframe đầu rồi giữ nguyên."]
    };
    let kind = "both", time = 0.35, frame = 0;
    const stage = h("div", { class: "ease" }), note = out(), DOTS = 16;
    const slider = h("input", { type: "range", class: "d-range", min: "0", max: "1", step: "0.01", oninput() { stop(); time = +this.value; draw(); } });
    const draw = () => {
      const f = kinds[kind][1], gx = t => 24 + t * 272, gy = v => 118 - v * 96, bx = v => 34 + v * 252;
      const points = Array.from({ length: 101 }, (_, i) => `${gx(i / 100).toFixed(1)} ${gy(f(i / 100)).toFixed(1)}`);
      // Bước nhảy cần cạnh đứng, không phải đường chéo ngắn.
      if (kind === "stepin") points.splice(100, 0, `${gx(1)} ${gy(0)}`);
      const ghosts = Array.from({ length: DOTS + 1 }, (_, i) => `<circle cx="${bx(f(i / DOTS)).toFixed(1)}" cy="152" r="4" fill="#d9a441" fill-opacity=".34"/>`).join("");
      stage.innerHTML = `<svg viewBox="0 0 320 176" role="img" aria-label="Đồ thị ${kinds[kind][0]}"><rect x="24" y="14" width="272" height="112" rx="4" fill="#17191c"/><path d="M${points.join("L")}" fill="none" stroke="#d9a441" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M${gx(time)} 14V126" class="pl" stroke-width="1.5"/><circle cx="${gx(time)}" cy="${gy(f(time))}" r="4.5" class="plf"/>
        ${[0, 1].map(v => `<rect x="-5" y="-5" width="10" height="10" transform="translate(${gx(v)} ${gy(v)}) rotate(45)" fill="#fff"/>`).join("")}
        <path d="M34 152H286" stroke="#3b4048" stroke-width="2"/>${ghosts}<circle cx="${bx(f(time))}" cy="152" r="10" fill="#d9a441"/></svg>`;
      slider.value = time;
      note.replaceChildren(h("b", null, kinds[kind][0] + ". "), kinds[kind][2], h("br"), h("span", { class: "dim" }, "Các chấm mờ cách đều nhau về thời gian: chấm sát nhau là chậm, thưa là nhanh."));
    };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    const play = () => {
      stop(); const began = performance.now();
      const tick = now => { if (!root.isConnected) return; time = Math.min(1, Math.max(0, (now - began) / 1600)); draw(); if (time < 1) frame = requestAnimationFrame(tick); };
      frame = requestAnimationFrame(tick);
    };
    slider.setAttribute("aria-label", "Thời gian");
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu nội suy", Object.entries(kinds).map(([key, item]) => [key, item[0]]), kind, value => { kind = value; draw(); }),
      h("label", { style: { flex: "1 1 100%" } }, btn("Phát", play), h("span", { class: "lab" }, "Thời gian"), slider)), stage, note);
    draw();
  };

  demos["m05-05/i2"] = root => {
    const graph = (title, path, text) => h("div", { class: "ease-s" }, h("h4", null, title), h("div", { html: `<svg viewBox="0 0 200 80" role="img" aria-label="${title}"><rect width="200" height="80" rx="4" fill="#17191c"/><rect width="50" height="80" rx="4" fill="#d9a441" fill-opacity=".14"/><path d="${path}" fill="none" stroke="#d9a441" stroke-width="2.5" stroke-linejoin="round"/>${[[2, 68], [50, 12]].map(([x, y]) => `<rect x="-4.5" y="-4.5" width="9" height="9" transform="translate(${x + 4} ${y}) rotate(45)" fill="#fff"/>`).join("")}</svg>` }), h("p", null, text));
    root.append(h("div", { class: "eases" },
      graph("Không lặp", "M6 68 54 12H198", "Đi lên một lần rồi giữ nguyên tới hết clip."),
      graph("Loop", "M6 68 54 12V68L102 12V68L150 12V68L198 12", "Xong một nhịp thì nhảy về đầu và làm lại."),
      graph("Ping Pong", "M6 68 54 12 102 68 150 12 198 68", "Đi tới rồi đi ngược lại, liên tục, không có bước nhảy.")), h("p", { class: "dim", style: { "margin-top": "10px" } }, "Vùng sáng là hai keyframe bạn tự đặt. Phần còn lại do Resolve tạo ra."));
  };

  /* ===== m06-01 ===== */
  demos["m06-01/i1"] = root => {
    const flat = (r, g, b) => saturate([r, g, b], 0.45).map((value, c) => 0.27 + value * 0.42 + [-0.05, 0, 0.07][c]);
    const focus = (r, g, b, x, y, i) => {
      const near = 1 - edge(oval(x, y, 2.2), 0.7, 2.6), light = 0.62 + near * 0.46, red = hsl(r, g, b);
      const calm = red[1] > 0.6 && (red[0] < 12 || red[0] > 348) ? 0.35 : 1;
      return saturate([r, g, b], calm).map(value => value * light);
    };
    const look = (...args) => { const [r, g, b] = focus(...args), y = clamp01(luma(r, g, b)), dark = 1 - y; return [r + (y * 0.1 - dark * 0.07), g + dark * 0.015, b + dark * 0.06 - y * 0.1]; };
    const stages = { raw: ["Gốc", flat, "Hình xám, ám xanh, giống footage log. Dữ liệu vẫn còn, chỉ chưa dùng được."], base: ["Cân bằng", (r, g, b) => [r, g, b], "Có đen, có trắng, tấm bảng bên trái trông đúng màu trắng. Da, trời, cát đúng màu quen thuộc."],
      focus: ["Nhấn chủ thể", focus, "Khuôn mặt sáng nhất khung hình. Biển đỏ bớt đậm nên không còn hút mắt."], look: ["Phong cách", look, "Vùng tối ngả xanh, vùng sáng ngả ấm. Làm sau cùng nên áp lên shot nào cũng ra cùng một cảm giác."] };
    const canvas = pictureCanvas("Cảnh ở từng giai đoạn chỉnh màu"), note = out();
    const show = key => { paint(canvas, stages[key][1]); note.replaceChildren(h("b", null, stages[key][0] + ". "), stages[key][2]); };
    root.append(h("div", { class: "d-ctl" }, choice("Giai đoạn", Object.entries(stages).map(([key, item]) => [key, item[0]]), "raw", show)), canvas, note);
    show("raw");
  };

  demos["m06-01/i2"] = root => root.append(h("ol", { class: "loop" }, [
    ["Cân bằng", "Shot này đã đủ sáng, hết ám màu chưa?"], ["Khớp shot", "Cắt qua lại có thấy giật màu không?"], ["Nhấn và làm dịu", "Mắt có tới đúng chỗ không?"], ["Phong cách", "Cảm giác có hợp câu chuyện không?"]
  ].map(([title, text]) => h("li", null, h("b", null, title), text))), h("p", { class: "loopback" }, "Trả lời được câu hỏi ở một ô rồi mới sang ô kế. Cuối cùng kiểm tra lại bằng scopes."));

  /* ===== m06-02 ===== */
  demos["m06-02/i1"] = areaMap([
    ["bar", "Thanh nút trên cùng", "#59616d", "Bật tắt từng vùng. Lỡ mất vùng nào thì bấm lại nút của nó ở đây."],
    ["gal", "Gallery", C.sand, "Lưu still để so sánh và chép grade. LUTs và Media Pool cũng mở ra ở chỗ này."],
    ["view", "Viewer", C.blue, "Hình sau khi chỉnh. Lấy mẫu màu, vẽ Window và so hai shot ngay tại đây."],
    ["node", "Node Editor", C.violet, "Các bước chỉnh của clip đang chọn, đi từ trái sang phải."],
    ["thumb", "Dãy thumbnail", C.teal, "Mỗi clip một ô bằng nhau. Bấm để chọn clip cần chỉnh."],
    ["mini", "Mini-Timeline", "#4f8f83", "Clip theo đúng độ dài và track. Bấm số track để tắt, Option-click để bỏ qua."],
    ["left", "Palette trái", C.coral, "Màu và tương phản chung: Primaries, HDR, RGB Mixer, Camera Raw."],
    ["mid", "Palette giữa", C.rose, "Chỉnh cụ thể: Curves, Qualifier, Window, Tracker, Magic Mask, Blur."],
    ["scope", "Scopes", C.green, "Mức sáng và màu chính xác. Cũng là chỗ của Keyframe Editor và Info."]
  ], 2, "cmap");

  demos["m06-02/i2"] = root => root.append(columns([
    { title: "Chỉnh cả khung hình", color: C.coral, rows: ["Primaries: cân bằng sáng và màu", "HDR: chia nhiều vùng sáng tối", "Curves: uốn tương phản, đổi một sắc"] },
    { title: "Chọn một vùng", color: C.blue, rows: ["Qualifier: chọn theo màu", "Window: chọn theo hình vẽ", "Tracker: cho Window đi theo", "Magic Mask: tách người bằng AI"] },
    { title: "Sửa hình ảnh", color: C.teal, rows: ["Motion Effects: giảm nhiễu", "Blur: làm mờ, làm nét", "Sizing: phóng, dời, xoay"] }
  ]));

  /* ===== m06-03 ===== */
  demos["m06-03/i1"] = root => {
    const state = { light: 1, temp: 0, sat: 1 }; let kind = "parade";
    const canvas = pictureCanvas("Cảnh đang chỉnh"), scope = scopeCanvas(), note = out();
    const names = { wave: "Waveform", parade: "Parade", vector: "Vectorscope", histo: "Histogram" };
    const draw = () => {
      const data = paint(canvas, (r, g, b) => { const color = saturate([r, g, b], state.sat); return [color[0] * state.light * (1 + state.temp * 0.28), color[1] * state.light, color[2] * state.light * (1 - state.temp * 0.28)]; });
      drawScope(scope, data, kind);
      let hot = 0; for (let p = 0; p < SW * SH; p++) if (Math.max(data[p * 3], data[p * 3 + 1], data[p * 3 + 2]) >= 0.999) hot++;
      const white = [0, 0, 0];
      for (let y = 98; y < 110; y++) for (let x = 20; x < 42; x++) for (let c = 0; c < 3; c++) white[c] += data[(y * SW + x) * 3 + c] / 264;
      const tilt = white[0] - white[2], percent = Math.round(hot / (SW * SH) * 100);
      const cast = Math.abs(tilt) < 0.03 ? "trung tính" : tilt > 0 ? "ám ấm" : "ám lạnh";
      const text = {
        wave: percent > 1 ? `Khoảng ${percent}% hình đã dính mép trên ở ít nhất một kênh. Chỗ đó mất chi tiết.` : "Mây và tấm bảng trắng nằm cao nhất, tóc nằm thấp nhất. Chưa có gì dính mép trên.",
        parade: `Nhìn mảng phẳng ở mép trái mỗi kênh, đó là tấm bảng trắng. ${cast === "trung tính" ? "Ba mảng cao bằng nhau: không ám màu." : `Kênh ${tilt > 0 ? "đỏ cao hơn xanh dương" : "xanh dương cao hơn đỏ"}: hình đang ${cast}.`}`,
        vector: state.sat < 0.05 ? "Mọi điểm co về tâm: không còn màu." : `Nhánh dài về phía đỏ là biển hiệu, nhánh về phía lam và lơ là bầu trời.${cast === "trung tính" ? "" : ` Cả đám đang lệch, hình ${cast}.`}`,
        histo: `Trái là tối, phải là sáng. ${state.light < 0.8 ? "Đồ thị dồn về trái." : state.light > 1.15 ? "Đồ thị dồn về phải." : "Đồ thị trải khá đều."} Nó không cho biết vùng đó nằm ở đâu trong hình.`
      }[kind];
      note.replaceChildren(h("b", null, names[kind] + ". "), text);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Loại scope", Object.entries(names), kind, value => { kind = value; draw(); })), h("div", { class: "duo" }, canvas, scope),
      h("div", { class: "srows" }, slide("Độ sáng", 0.4, 1.6, 0.01, 1, value => { state.light = value; draw(); }), slide("Lạnh, ấm", -1, 1, 0.02, 0, value => { state.temp = value; draw(); }), slide("Độ đậm", 0, 1.8, 0.02, 1, value => { state.sat = value; draw(); })), note);
    draw();
  };

  demos["m06-03/i2"] = root => root.append(columns([
    { title: "Có mất chi tiết không?", color: C.gray, rows: ["Waveform"], note: "Tìm mảng dính bẹp ở mép trên hoặc mép dưới." },
    { title: "Có ám màu không?", color: C.coral, rows: ["Parade"], note: "Ở vật trắng hoặc xám, ba kênh phải cao bằng nhau." },
    { title: "Màu có quá đậm, da có đúng?", color: C.violet, rows: ["Vectorscope"], note: "Xa tâm là đậm. Da nằm gần đường skin tone." },
    { title: "Hình nghiêng tối hay sáng?", color: C.blue, rows: ["Histogram"], note: "Xem đồ thị dồn về bên nào." }
  ]));

  /* ===== m06-04 ===== */
  demos["m06-04/i1"] = root => {
    const ops = { gray: { name: "Khử màu", run: color => saturate(color, 0), on: true }, warm: { name: "Nhuộm ấm", run: ([r, g, b]) => [r * 1.14 + 0.03, g * 0.98, b * 0.66], on: true } };
    let order = ["gray", "warm"];
    const canvas = pictureCanvas("Kết quả sau hai node"), chain = h("div", { class: "nodes" }), note = out();
    const draw = () => {
      chain.replaceChildren(h("div", { class: "node end" }, "Source"), ...order.flatMap((key, index) => [h("u"), h("button", { type: "button", class: `node ${ops[key].on ? "hot" : "offn"}`, "aria-pressed": String(ops[key].on), onclick() { ops[key].on = !ops[key].on; draw(); } }, h("small", null, `0${index + 1}`), ops[key].name, h("small", null, ops[key].on ? "đang bật" : "đã tắt"))]), h("u"), h("div", { class: "node end" }, "Output"));
      paint(canvas, (r, g, b) => order.reduce((color, key) => (ops[key].on ? ops[key].run(color) : color), [r, g, b]));
      const both = ops.gray.on && ops.warm.on;
      note.replaceChildren(h("b", null, both ? (order[0] === "gray" ? "Ảnh nâu cổ điển. " : "Đen trắng. ") : "Chỉ một phần grade đang chạy. "), both ? (order[0] === "gray" ? "Node 1 bỏ hết màu, node 2 nhuộm ấm lên hình xám đó." : "Node 1 nhuộm ấm, nhưng node 2 xóa hết màu vừa thêm.") : "Bấm vào node đã tắt để bật lại và so sánh.");
    };
    root.append(chain, h("div", { class: "d-ctl", style: { margin: "10px 0 14px" } }, btn("Đổi chỗ hai node", () => { order.reverse(); draw(); }), h("span", { class: "lab" }, "Bấm vào từng node để tắt hoặc bật")), canvas, note);
    draw();
  };

  demos["m06-04/i2"] = root => root.append(h("div", { class: "flat wide", html: `<svg viewBox="0 0 640 250" role="img" aria-label="Các phần của node" font-size="14" fill="#c9ced6">
    <path d="M52 104H150M290 104H390M530 104H588" stroke="#7fbf6a" stroke-width="3"/><path d="M290 152H390" stroke="#6aa5e0" stroke-width="3" stroke-dasharray="6 5"/>
    <rect x="22" y="92" width="24" height="24" rx="4" fill="#7fbf6a"/><circle cx="604" cy="104" r="12" fill="#7fbf6a"/>
    ${[[150, "01", "Cân bằng", "#ff6a3d"], [390, "02", "Da", "#59616d"]].map(([x, num, name, color]) => `<rect x="${x + 6}" y="76" width="128" height="104" rx="8" fill="#2a2d32" stroke="${color}" stroke-width="2.5"/><rect x="${x + 18}" y="90" width="104" height="54" rx="4" fill="#46627c"/><path d="M${x + 18} 144l26-26 22 16 18-12 38 22z" fill="#26384a"/><text x="${x + 18}" y="170" font-weight="600" fill="#fff">${num}</text><circle cx="${x + 108}" cy="165" r="6" fill="#d9a441"/><text x="${x + 70}" y="66" text-anchor="middle" font-weight="600" fill="#fff">${name}</text><path d="M${x} 96l14 8-14 8zM${x} 144l14 8-14 8z" fill="#7fbf6a"/><path d="M${x} 144l14 8-14 8z" fill="#6aa5e0"/><rect x="${x + 128}" y="98" width="12" height="12" fill="#7fbf6a"/><rect x="${x + 128}" y="146" width="12" height="12" fill="#6aa5e0"/>`).join("")}
    <text x="34" y="136" text-anchor="middle">Source</text><text x="604" y="136" text-anchor="middle">Output</text><text x="220" y="40" text-anchor="middle">Tên do bạn đặt</text><path d="M220 45v7" stroke="#8b929c"/><text x="340" y="94" text-anchor="middle" fill="#7fbf6a">hình ảnh</text><text x="340" y="172" text-anchor="middle" fill="#6aa5e0">key</text>
    <text x="168" y="208">Số thứ tự</text><path d="M178 194v-14" stroke="#8b929c"/><text x="246" y="228">Palette đã dùng</text><path d="M258 214v-40" stroke="#8b929c"/><text x="460" y="208" text-anchor="middle">Node đang chọn có viền sáng</text></svg>` }),
    h("p", { style: { "margin-top": "8px" } }, "Đường xanh lá bắt buộc phải liền từ Source tới Output. Đường xanh dương chỉ cần khi bạn muốn truyền vùng chọn sang node khác."));

  /* ===== m06-05 ===== */
  demos["m06-05/i1"] = root => {
    const base = { lift: 0, gamma: 0, gain: 0, offset: 0 }; let state = { ...base };
    const canvas = pictureCanvas("Cảnh đang chỉnh"), scope = scopeCanvas(), curve = h("div", { class: "flat curve" }), note = out(), rows = h("div", { class: "srows" });
    const apply = x => Math.max(0, x * (1 + state.gain - state.lift) + state.lift) ** (1 / 2 ** state.gamma) + state.offset;
    const draw = () => {
      const table = Array.from({ length: 256 }, (_, i) => apply(i / 255)), map = value => table[Math.round(value * 255)];
      const data = paint(canvas, (r, g, b) => [map(r), map(g), map(b)]);
      drawScope(scope, data, "wave");
      const points = table.filter((_, i) => i % 5 === 0).map((value, i) => `${(8 + i / 51 * 104).toFixed(1)} ${(112 - clamp01(value) * 104).toFixed(1)}`);
      curve.innerHTML = `<svg viewBox="0 0 120 120" role="img" aria-label="Đường vào ra"><rect x="8" y="8" width="104" height="104" fill="#17191c"/><path d="M8 112 112 8" stroke="#4a5059" stroke-dasharray="3 3"/><path d="M${points.join("L")}" fill="none" class="pl" stroke-width="2.4"/></svg>`;
      let hot = 0, dead = 0; for (let p = 0; p < SW * SH; p++) { const y = luma(data[p * 3], data[p * 3 + 1], data[p * 3 + 2]); if (y >= 0.995) hot++; else if (y <= 0.004) dead++; }
      const share = count => Math.round(count / (SW * SH) * 100), alerts = [share(hot) > 1 && `${share(hot)}% hình thành trắng trơn`, share(dead) > 1 && `${share(dead)}% hình thành đen đặc`].filter(Boolean);
      const biggest = Object.entries(state).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
      const tips = { lift: "Lift dời điểm đen, điểm trắng gần như đứng yên.", gamma: "Gamma uốn phần giữa, hai đầu đường cong đứng yên.", gain: "Gain dời điểm trắng, điểm đen đứng yên.", offset: "Offset dời cả đường, mọi mức sáng tăng giảm như nhau." };
      note.replaceChildren(h("b", null, alerts.length ? "Mất chi tiết: " : ""), alerts.length ? alerts.join(", ") + ". " : "", biggest[1] ? tips[biggest[0]] : "Kéo từng thanh và xem phần nào của đường cong dời đi.");
    };
    const build = () => rows.replaceChildren(...[["lift", "Lift", -0.3, 0.3], ["gamma", "Gamma", -1, 1], ["gain", "Gain", -0.5, 0.6], ["offset", "Offset", -0.3, 0.3]].map(([key, name, min, max]) => slide(name, min, max, 0.01, state[key], value => { state[key] = value; draw(); })));
    root.append(h("div", { class: "trio" }, canvas, scope, curve), rows, h("div", { class: "d-ctl", style: { margin: "8px 0 0" } }, btn("Đặt lại", () => { state = { ...base }; build(); draw(); })), note);
    build(); draw();
  };

  demos["m06-05/i2"] = root => {
    const N = 80, plot = (title, waves, extra, text) => {
      const path = fn => Array.from({ length: N + 1 }, (_, i) => `${(6 + i / N * 288).toFixed(1)} ${(104 - fn(i / N) * 86).toFixed(1)}`).join("L");
      return h("div", { class: "ease-s" }, h("h4", null, title), h("div", { class: "flat", html: `<svg viewBox="0 0 300 126" role="img" aria-label="${title}" font-size="12"><defs><linearGradient id="g${title.length}"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><rect x="6" y="10" width="288" height="94" fill="#17191c"/>${extra}${waves.map(([name, color, fn, x]) => `<path d="M6 104L${path(fn)}L294 104z" fill="${color}" fill-opacity=".28" stroke="${color}" stroke-width="2"/><text x="${x}" y="98" text-anchor="middle" font-weight="600" fill="#fff">${name}</text>`).join("")}<rect x="6" y="108" width="288" height="12" fill="url(#g${title.length})"/></svg>` }), h("p", null, text));
    };
    root.append(h("div", { class: "eases" },
      plot("Wheels", [["Lift", C.blue, x => (1 - x) ** 1.3, 34], ["Gamma", C.sand, x => Math.sin(Math.PI * x) ** 1.1, 150], ["Gain", C.coral, x => x ** 1.3, 268]], "", "Ba vùng chồng nhau rộng. Chỉnh mềm, nhưng vùng này kéo theo vùng kia."),
      plot("Log Wheels", [["Shadow", C.blue, x => 1 - edge(x, 0.24, 0.42), 42], ["Midtone", C.sand, x => edge(x, 0.24, 0.42) * (1 - edge(x, 0.58, 0.76)), 150], ["Highlight", C.coral, x => edge(x, 0.58, 0.76), 258]], `<path d="M101 10V104M199 10V104" stroke="#8b929c" stroke-dasharray="3 3"/>`, "Chia gần thành ba phần. Hai vạch là Low Range và High Range, kéo được.")));
  };

  /* ===== m06-07 ===== */
  demos["m06-07/i1"] = root => {
    const targets = { sky: { name: "Trời", at: [40, 40], id: 2 }, skin: { name: "Da", at: [112, 62], id: 0 }, shirt: { name: "Áo", at: [118, 118], id: 1 } };
    const state = { target: "skin", width: 14, soft: 8, hue: true, sat: true, lum: true, window: false, view: "gray" };
    const canvas = pictureCanvas("Vùng được chọn"), note = out();
    const draw = () => {
      const { rgb, id } = scene(), pick = targets[state.target], at = (pick.at[1] * SW + pick.at[0]) * 4, center = hsl(rgb[at], rgb[at + 1], rgb[at + 2]);
      // Độ đậm và độ sáng dùng dải cố định, chỉ sắc và độ mềm là người học kéo.
      const fall = (distance, range, soft) => 1 - edge(distance, range, range + soft + 1e-4);
      const keyOf = (r, g, b, x, y) => {
        const [hue, sat, lum] = hsl(r, g, b), turn = Math.abs((hue - center[0] + 540) % 360 - 180);
        let key = 1;
        if (state.hue) key *= sat < 0.04 ? 0 : fall(turn, state.width, state.soft);
        if (state.sat) key *= fall(Math.abs(sat - center[1]), 0.2, state.soft / 90);
        if (state.lum) key *= fall(Math.abs(lum - center[2]), 0.17, state.soft / 90);
        return state.window ? key * (1 - edge(Math.hypot((x - 118) / 24, (y - 68) / 31), 0.9, 1.15)) : key;
      };
      let inside = 0, total = 0, stray = 0;
      paint(canvas, (r, g, b, x, y, i) => {
        const key = keyOf(r, g, b, x, y), mine = id[i + pick.id] > 128 && id[i + (pick.id + 1) % 3] < 128;
        if (mine) { total++; inside += key; } else stray += key;
        if (state.view === "bw") return [key, key, key];
        if (state.view === "gray") return [r, g, b].map(value => value * key + 0.42 * (1 - key));
        const changed = [r * 0.62 + b * 0.5, g * 0.62, b * 0.8 + r * 0.42];
        return [r, g, b].map((value, c) => value + (changed[c] - value) * key);
      });
      const cover = Math.round(inside / total * 100), leak = Math.round(stray / (inside + stray + 1e-6) * 100);
      const verdict = !(state.hue || state.sat || state.lum) ? "Tắt cả ba thành phần thì key lấy hết hình." : cover < 70 ? "Còn thiếu. Nới Độ rộng hoặc tăng Độ mềm." : leak > 12 ? (state.target === "skin" && !state.window ? "Dính nền: cát gần cùng màu với da. Thử bật Window." : "Còn dính nền. Thu hẹp Độ rộng.") : "Key dùng được.";
      note.replaceChildren(h("b", null, verdict + " "), `Lấy được ${cover}% vật cần chọn, ${leak}% phần đã chọn là nền.${state.view === "result" ? " Màu tím chỉ để dễ thấy vùng bị tác động." : ""}`);
    };
    const toggle = (key, name) => h("button", { type: "button", class: "btn small", "aria-pressed": String(state[key]), onclick() { state[key] = !state[key]; this.setAttribute("aria-pressed", String(state[key])); draw(); } }, name);
    root.append(h("div", { class: "d-ctl" }, choice("Lấy mẫu", Object.entries(targets).map(([key, item]) => [key, item.name]), state.target, value => { state.target = value; draw(); }), choice("Kiểu xem", [["gray", "Highlight"], ["bw", "Đen trắng"], ["result", "Kết quả"]], state.view, value => { state.view = value; draw(); })),
      canvas, h("div", { class: "srows" }, slide("Độ rộng Hue", 2, 60, 1, state.width, value => { state.width = value; draw(); }), slide("Độ mềm", 0, 40, 1, state.soft, value => { state.soft = value; draw(); })),
      h("div", { class: "marks", style: { "margin-top": "10px" } }, toggle("hue", "Hue"), toggle("sat", "Sat"), toggle("lum", "Lum"), toggle("window", "Window quanh mặt")), note);
    draw();
  };

  demos["m06-07/i2"] = root => root.append(columns([
    { title: "3D", color: C.blue, rows: ["Áo, trời, lá, da", "Phông xanh"], note: "Nhanh nhất. Ít chỗ tinh chỉnh." },
    { title: "HSL", color: C.violet, rows: ["Cần chỉnh từng dải", "Chỉ chọn theo độ đậm"], note: "Linh hoạt nhất, hay dính rộng hơn 3D." },
    { title: "LUM", color: C.gray, rows: ["Mọi vùng tối", "Mọi vùng sáng"], note: "Viền sạch cả khi video nén nhiều. Không phân biệt màu." },
    { title: "RGB", color: C.coral, rows: ["Ca khó mà ba kiểu kia bó tay"], note: "Khó đoán kết quả khi kéo tay." }
  ]));

  /* ===== m06-08 ===== */
  demos["m06-08/i1"] = root => {
    let mode = "off", soft = 0.35, view = "result";
    const canvas = pictureCanvas("Kết hợp Window"), note = out();
    const text = { off: "Gradient làm đậm bầu trời nhưng đè lên khuôn mặt.", add: "Hình tròn cộng vào: khuôn mặt và bầu trời cùng bị chỉnh.", sub: "Mask của hình tròn đã tắt nên nó khoét ra: khuôn mặt giữ nguyên màu gốc." };
    const draw = () => {
      paint(canvas, (r, g, b, x, y) => {
        const sky = 1 - edge(y, 78 - soft * 62, 78 + soft * 30), round = 1 - edge(oval(x, y, 1.32), 1 - soft * 0.55, 1 + soft * 0.75);
        const key = mode === "add" ? Math.max(sky, round) : mode === "sub" ? sky * (1 - round) : sky;
        if (view === "bw") return [key, key, key];
        const sunset = [r * 0.92 + 0.2, g * 0.6 + 0.05, b * 0.55];
        return [r, g, b].map((value, c) => value + (sunset[c] - value) * key);
      });
      note.replaceChildren(h("b", null, view === "bw" ? "Trắng là vùng được chỉnh. " : ""), text[mode], soft < 0.12 ? " Viền đang cứng nên lộ rõ hình." : "");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Hình tròn quanh mặt", [["off", "Không có"], ["add", "Cộng (Mask bật)"], ["sub", "Trừ (Mask tắt)"]], mode, value => { mode = value; draw(); }), choice("Kiểu xem", [["result", "Kết quả"], ["bw", "Key"]], view, value => { view = value; draw(); })),
      canvas, h("div", { class: "srows" }, slide("Độ mềm viền", 0.02, 1, 0.02, soft, value => { soft = value; draw(); })), note);
    draw();
  };

  demos["m06-08/i2"] = root => {
    let mode = "none", frame = 20;
    const stage = h("div", { class: "flat" }), note = out(), walk = t => 40 + t * 2.4, POLE = 150, hit = t => Math.abs(walk(t) - POLE) < 17;
    const first = Array.from({ length: 101 }, (_, t) => t).find(hit);
    const slider = h("input", { type: "range", class: "d-range", min: "0", max: "100", step: "1", "aria-label": "Khung hình", oninput() { frame = +this.value; draw(); } });
    const draw = () => {
      const x = walk(frame), win = mode === "none" ? walk(0) : mode === "stuck" ? walk(Math.min(frame, first)) : x, off = Math.abs(win - x) > 8;
      stage.innerHTML = `<svg viewBox="0 0 320 150" role="img" aria-label="Khung ${frame}"><rect width="320" height="150" rx="6" fill="#46627c"/><rect y="112" width="320" height="38" fill="#6d7b5b"/><circle cx="${x}" cy="56" r="13" fill="#e9bd9c"/><path d="M${x - 18} 118c0-32 7-46 18-46s18 14 18 46z" fill="#a5563f"/><rect x="${POLE - 11}" y="8" width="22" height="118" fill="#2b323a"/>
        <circle cx="${win}" cy="56" r="21" fill="#fff" fill-opacity=".2" stroke="#fff" stroke-width="2"/><circle cx="${win}" cy="56" r="28" fill="none" stroke="#dd7298" stroke-width="1.5" stroke-dasharray="4 4"/></svg>`;
      slider.value = frame;
      note.replaceChildren(h("b", null, off ? "Window đã lệch. " : hit(frame) ? "Khuôn mặt đang bị cột che. " : "Window nằm trên mặt. "), mode === "none" ? "Chưa track nên Window đứng yên từ khung đầu." : mode === "stuck" ? (frame > first ? "Tracker bám nhầm vào cây cột và ở lại đó." : "Kéo tới lúc người đi qua sau cột.") : "Đoạn hỏng đã xóa, Resolve nối thẳng hai đoạn tốt nên Window trượt qua cột.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Trạng thái track", [["none", "Chưa track"], ["stuck", "Track bị vướng cột"], ["fixed", "Đã xóa đoạn hỏng"]], mode, value => { mode = value; draw(); }), h("label", { style: { flex: "1 1 100%" } }, h("span", { class: "lab" }, "Khung hình"), slider)), stage, note);
    draw();
  };

  /* ===== m06-09 ===== */
  demos["m06-09/i1"] = root => {
    // Matte minh họa: vùng trời trắng, phần còn lại đen; matte xấu có nhiễu cố định.
    const matte = clean => {
      const canvas = h("canvas", { width: "96", height: "54", role: "img", "aria-label": clean ? "Matte sạch" : "Matte nhiễu" }), g = canvas.getContext("2d");
      g.fillStyle = "#000"; g.fillRect(0, 0, 96, 54); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, 0); g.lineTo(96, 0); g.lineTo(96, 30); g.lineTo(70, 24); g.lineTo(48, 34); g.lineTo(26, 22); g.lineTo(0, 32); g.fill();
      if (!clean) { let seed = 7; const next = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 260; i++) { g.fillStyle = next() > .55 ? "#fff" : "#000"; g.fillRect(next() * 96, next() * (g.fillStyle === "#ffffff" ? 54 : 34), 2 + next() * 3, 2); } }
      return canvas;
    };
    const row = (names, clean) => h("div", { class: "nodes" }, names.flatMap((name, index) => [index > 0 && h("u"), h("div", { class: `node ${name === "Tách trời" ? "hot" : ""}` }, h("small", null, `0${index + 1}`), name, name === "Tách trời" && matte(clean))]));
    root.append(row(["Contrast", "Tách trời", "Giảm bão hòa"], true), h("p", null, h("b", null, "Matte sạch. "), "Qualifier lấy mẫu khi màu còn đầy đủ."),
      row(["Contrast", "Giảm bão hòa", "Tách trời"], false), h("p", { style: { "margin-bottom": "0" } }, h("b", null, "Matte nhiễu. "), "Màu đã nhạt nên Qualifier có ít thông tin để phân biệt trời với phần khác."));
  };

  demos["m06-09/i2"] = root => {
    const inputs = [{ name: "Cam", rgb: [226, 128, 62], css: "rgb(226,128,62)", x: .39, y: .39 }, { name: "Xanh lá", rgb: [96, 178, 92], css: "rgb(96,178,92)", x: .61, y: .39 }, { name: "Xanh dương", rgb: [72, 124, 214], css: "rgb(72,124,214)", x: .5, y: .63 }];
    let mode = "parallel";
    const W = 360, H = 240, canvas = h("canvas", { width: String(W), height: String(H), role: "img", "aria-label": "Ba vùng màu chồng nhau" }), g = canvas.getContext("2d");
    const order = h("ol"), note = out();
    const paint = () => {
      const image = g.createImageData(W, H), data = image.data, r = H * .3;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const cover = inputs.map(input => Math.min(1, Math.max(0, r - Math.hypot(x - input.x * W, y - input.y * H) + .5)));
        const gray = 58 + 40 * (1 - y / H), at = (y * W + x) * 4, total = cover[0] + cover[1] + cover[2];
        for (let c = 0; c < 3; c++) {
          let value = gray;
          if (mode === "layer") inputs.forEach((input, i) => { value += (input.rgb[c] - value) * cover[i]; });
          else if (total > 0) value += (inputs.reduce((sum, input, i) => sum + input.rgb[c] * cover[i], 0) / total - value) * Math.min(1, total);
          data[at + c] = value;
        }
        data[at + 3] = 255;
      }
      g.putImageData(image, 0, 0);
      note.replaceChildren(h("b", null, mode === "layer" ? "Layer Mixer. " : "Parallel Mixer. "), mode === "layer" ? `${inputs[2].name} ở input thấp nhất nên che hai màu kia ở chỗ chồng nhau.` : "Chỗ chồng nhau là màu pha đều. Đổi thứ tự input không làm hình thay đổi.");
    };
    const move = (from, to) => { [inputs[from], inputs[to]] = [inputs[to], inputs[from]]; drawOrder(); paint(); order.children[to].querySelector("button:not(:disabled)")?.focus(); };
    const drawOrder = () => order.replaceChildren(...inputs.map((input, i) => h("li", { style: { "--c": input.css } }, h("i"), h("span", null, input.name),
      h("button", { type: "button", disabled: i === 0, "aria-label": `Đưa ${input.name} lên trên`, onclick: () => move(i, i - 1) }, "↑"), h("button", { type: "button", disabled: i === 2, "aria-label": `Đưa ${input.name} xuống dưới`, onclick: () => move(i, i + 1) }, "↓"))));
    root.append(h("div", { class: "d-ctl" }, choice("Loại Mixer", [["parallel", "Parallel Mixer"], ["layer", "Layer Mixer"]], mode, value => { mode = value; paint(); })),
      h("div", { class: "mix" }, canvas, h("div", null, h("p", { style: { "margin-bottom": "8px" } }, "Thứ tự input, từ trên xuống dưới"), order, note)));
    drawOrder(); paint();
  };

  /* ===== m07-01 ===== */
  // Đường cong log theo công thức S-Log3; phần giảm màu mô phỏng gamut rộng của máy quay.
  const LOG_SAT = 0.62;
  const toLog = color => saturate(color, LOG_SAT).map(value => {
    const x = Math.max(0, value) ** 2.4 * 0.9;
    return (x >= 0.01125 ? 420 + Math.log10((x + 0.01) / 0.19) * 261.5 : x * 76.2102946929 / 0.01125 + 95) / 1023;
  });
  const fromLog = color => saturate(color.map(value => {
    const code = value * 1023, x = code >= 171.2102946929 ? 10 ** ((code - 420) / 261.5) * 0.19 - 0.01 : (code - 95) * 0.01125 / 76.2102946929;
    return Math.max(0, x / 0.9) ** (1 / 2.4);
  }), 1 / LOG_SAT);

  demos["m07-01/i1"] = root => {
    const state = { rcm: false, a: false, b: false, lut: false }, note = out(), canA = pictureCanvas("Máy A, quay log"), canB = pictureCanvas("Máy B, quay Rec.709");
    const draw = () => {
      const passes = (state.rcm && state.a ? 1 : 0) + (state.lut ? 1 : 0), wrongB = state.rcm && state.b;
      paint(canA, (r, g, b) => { let color = toLog([r, g, b]); for (let i = 0; i < passes; i++) color = fromLog(color); return color; });
      paint(canB, (r, g, b) => { const color = [Math.min(1, r * 1.02), g, b * 0.97]; return wrongB ? fromLog(color) : color; });
      const sayA = passes === 0 ? (state.rcm ? "Máy A vẫn xám vì chưa có nhãn, Resolve coi nó là Rec.709." : "Máy A xám vì log đang được chiếu thẳng.") : passes === 1 ? (state.lut ? "Máy A đúng nhờ LUT." : "Máy A được RCM chuyển đúng.") : "Máy A bị chuyển hai lần: RCM một lần, LUT một lần nữa.";
      const sayB = wrongB ? " Máy B gắt vì bị gắn nhầm nhãn log." : "";
      note.replaceChildren(h("b", null, passes === 1 && !wrongB ? "Hai máy đã khớp. " : "Chưa khớp. "), sayA + sayB);
      tags.forEach(button => { button.disabled = !state.rcm; });
    };
    const toggle = (key, name) => h("button", { type: "button", class: "btn small", "aria-pressed": "false", onclick() { state[key] = !state[key]; this.setAttribute("aria-pressed", String(state[key])); draw(); } }, name);
    const tags = [toggle("a", "Gắn A là S-Log3"), toggle("b", "Gắn B là S-Log3")];
    root.append(h("div", { class: "d-ctl" }, choice("Color science", [["yrgb", "DaVinci YRGB"], ["rcm", "RCM"]], "yrgb", value => { state.rcm = value === "rcm"; draw(); }), h("div", { class: "marks" }, tags, toggle("lut", "Thêm LUT cho A"))),
      h("div", { class: "duo" }, h("div", null, canA, h("p", { style: { "margin-top": "6px" } }, "Máy A, quay log")), h("div", null, canB, h("p", { style: { "margin-top": "6px" } }, "Máy B, quay Rec.709"))), note);
    draw();
  };

  demos["m07-01/i2"] = root => {
    const state = { stops: 2, drt: "none" }, canvas = pictureCanvas("Cảnh có bầu trời rất sáng"), scope = scopeCanvas(), note = out(), KNEE = 0.18;
    const draw = () => {
      const { id } = scene(), top = 2 ** state.stops;
      // Đường ép dạng log: dưới KNEE giữ nguyên, phía trên cong dần để mức top rơi đúng vào 1.
      let bend = 1e-3; for (let i = 0; i < 60; i++) bend = Math.log(1 + bend * (top - KNEE)) / (1 - KNEE);
      const roll = v => (v <= KNEE || bend < .02 ? v : KNEE + (1 - KNEE) * Math.log(1 + bend * (v - KNEE)) / Math.log(1 + bend * (top - KNEE)));
      let lost = 0, sky = 0;
      const data = paint(canvas, (r, g, b, x, y, i) => {
        // Trời theo mã vùng; mây nằm gọn trong góc trên bên trái.
        const inSky = (id[i + 2] > 128 && id[i] < 128) || (y < 37 && x < 90);
        let light = [r, g, b].map(value => value ** 2.4 * (inSky ? top : 1));
        const peak = Math.max(...light);
        if (state.drt === "davinci" && peak > KNEE) { const target = roll(peak); light = saturate(light.map(value => value * target / peak), 1 - .4 * clamp01((target - .8) / .2)); }
        if (inSky) { sky++; if (light[1] >= .995) lost++; }
        return light.map(value => Math.max(0, value) ** (1 / 2.4));
      });
      drawScope(scope, data, "wave");
      const share = Math.round(lost / sky * 100);
      note.replaceChildren(h("b", null, state.drt === "none" ? "Output DRT: None. " : "Output DRT: DaVinci. "), state.drt === "none" ? (share > 15 ? `${share}% bầu trời đã cháy, Waveform dính phẳng ở mép trên.` : state.stops > .4 ? "Bầu trời bắt đầu bị cắt, màu xanh lệch dần." : "Chưa có gì vượt màn hình nên không cần ép.") : state.stops > .4 ? "Vùng sáng được ép vào khung. Mây vẫn tách khỏi trời, đổi lại vùng sáng bớt tương phản và cả khung tối đi một chút." : "Vùng sáng chưa vượt nên hầu như không đổi.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Output DRT", [["none", "None"], ["davinci", "DaVinci"]], state.drt, value => { state.drt = value; draw(); })), h("div", { class: "duo" }, canvas, scope), h("div", { class: "srows" }, slide("Độ sáng trời", 0, 4, .25, state.stops, value => { state.stops = value; draw(); })), note,
      h("p", { class: "dim", style: { "margin-top": "8px" } }, "Thanh kéo tính bằng stop. Đường ép là mô phỏng, không phải công thức của Blackmagic."));
    draw();
  };

  demos["m07-01/i3"] = root => {
    const state = { file: "full", read: "video" }, canvas = pictureCanvas("Hình sau khi Resolve đọc file"), scope = scopeCanvas(), note = out();
    const draw = () => {
      const data = paint(canvas, (r, g, b) => [r, g, b].map(value => { const code = state.file === "video" ? 64 + 876 * value : 4 + 1019 * value; return state.read === "video" ? (code - 64) / 876 : (code - 4) / 1019; }));
      drawScope(scope, data, "wave");
      note.replaceChildren(h("b", null, state.file === state.read ? "Đọc đúng. " : state.read === "video" ? "Bết đen và cháy. " : "Bạc màu. "), state.file === state.read ? "Đen ở đáy, trắng ở đỉnh." : state.read === "video" ? "File Full bị đọc như Video nên hai đầu bị đẩy ra ngoài. Đổi Levels của clip thành Full." : "File Video bị đọc như Full nên đen không chạm đáy, trắng không chạm đỉnh. Đổi Levels thành Video.");
    };
    root.append(h("div", { class: "d-ctl" }, h("div", null, h("span", { class: "lab" }, "File ghi kiểu"), choice("File ghi kiểu", [["video", "Video"], ["full", "Full"]], state.file, value => { state.file = value; draw(); })), h("div", null, h("span", { class: "lab" }, "Resolve đọc kiểu"), choice("Resolve đọc kiểu", [["video", "Video"], ["full", "Full"]], state.read, value => { state.read = value; draw(); }))),
      h("div", { class: "duo" }, canvas, scope), note);
    draw();
  };

  /* ===== m07-02 đến m07-12 ===== */
  // Tên vùng của từng điểm trong cảnh mẫu.
  function region(x, y, i) {
    const { id } = scene();
    if (id[i] > 128 && id[i + 2] < 128) return "skin";
    if (id[i + 1] > 128 && id[i] < 128) return "shirt";
    if (id[i] > 128) return "card";
    if (id[i + 2] > 128) return "sky";
    if (y < 37 && x < 90) return "cloud";
    if (x >= 186 && x < 224 && y >= 48 && y < 76) return "sign";
    return y > 86 ? "sand" : "far";
  }
  // Trung bình một đại lượng trên một vùng; lấy mẫu thưa cho nhanh.
  function average(data, names, measure) {
    let sum = 0, count = 0;
    for (let y = 0; y < SH; y += 2) for (let x = 0; x < SW; x += 2) { const p = y * SW + x; if (names.includes(region(x, y, p * 4))) { sum += measure(data[p * 3], data[p * 3 + 1], data[p * 3 + 2]); count++; } }
    return sum / (count || 1);
  }
  const ALL_AREAS = ["skin", "shirt", "card", "sky", "cloud", "sign", "sand", "far"];
  const titled = (title, ...rest) => h("div", { style: { "min-width": "0" } }, h("p", { class: "dim", style: { "margin-bottom": "6px" } }, title), rest);
  const toggles = (items, state, draw) => h("div", { class: "marks" }, items.map(([key, name]) => btn(name, function () { state[key] = !state[key]; this.setAttribute("aria-pressed", String(state[key])); draw(); }, { "aria-pressed": String(state[key]) })));
  // Đồ thị đường: series = [{f, color, dash}], f nhận x từ 0 tới 1 và trả về 0 tới 1.
  function lines(label, series, { W = 420, H = 130, marks = [], text = "" } = {}) {
    const px = v => 10 + v * (W - 20), py = v => H - 10 - clamp01(v) * (H - 20);
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}"><rect width="${W}" height="${H}" rx="6" fill="#16181b"/>${marks.map(([x, name, color]) => `<path d="M${px(x)} 8V${H - 8}" stroke="${color || "#4a5059"}" stroke-dasharray="3 4"/><text x="${px(x) + (x > .85 ? -4 : 4)}" y="18" font-size="11" text-anchor="${x > .85 ? "end" : "start"}" fill="#a4abb5">${name}</text>`).join("")}${series.map(({ f, color, dash }) => `<path fill="none" stroke="${color}" stroke-width="2.5" ${dash ? 'stroke-dasharray="5 5"' : ""} d="M${Array.from({ length: 121 }, (_, i) => `${px(i / 120).toFixed(1)} ${py(f(i / 120)).toFixed(1)}`).join("L")}"/>`).join("")}${text}</svg>`;
  }
  const seeded = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

  demos["m07-02/i1"] = root => {
    let stops = 0; const raw = pictureCanvas("Bản raw"), video = pictureCanvas("Bản video đã nén"), a = out(), b = out();
    const draw = () => {
      const run = (canvas, clipped) => paint(canvas, (r, g, bl, x, y, i) => {
        const area = region(x, y, i), lift = area === "sky" ? 5 : area === "cloud" ? 4 : 1.5;
        return [r, g, bl].map(v => { let light = v ** 2.4 * lift; if (clipped) light = Math.min(1, light); return (light * 2 ** stops) ** (1 / 2.4); });
      });
      const spread = data => average(data, ["cloud"], (r, g, bl) => clamp01(r)) - average(data, ["sky"], (r, g, bl) => clamp01(r));
      const gotRaw = spread(run(raw, false)), gotVideo = spread(run(video, true));
      a.replaceChildren(h("b", null, "Raw. "), stops > -1 ? "Trời đang cháy, nhưng dữ liệu vẫn còn." : gotRaw > .1 ? "Trời xanh và mây hiện lại." : "Đang lấy lại dần.");
      b.replaceChildren(h("b", null, "Video đã nén. "), stops > -1 ? "Trời cháy y như bên raw." : gotVideo < gotRaw * .75 ? "Trời chỉ xám đi. Phần vượt trần đã bị bỏ lúc ghi file." : "Tối đi cả khung.");
    };
    root.append(h("div", { class: "duo" }, h("div", null, raw, a), h("div", null, video, b)), h("div", { class: "srows" }, slide("Exposure", -3, 1, .25, stops, value => { stops = value; draw(); })), h("p", { class: "dim" }, "Đơn vị là stop. Kéo sang trái để hạ sáng."));
    draw();
  };

  demos["m07-02/i2"] = root => root.append(columns([
    { title: "Camera Metadata", color: C.gray, rows: ["Mặc định", "Thông số máy quay ghi lúc quay", "Không phải chỉnh gì"], note: "Dùng khi người quay đặt đúng." },
    { title: "Project", color: C.sand, rows: ["Project Settings > Camera Raw", "Áp cho mọi clip cùng loại raw", "Thắng Camera Metadata"], note: "Dùng khi cả buổi quay sai giống nhau." },
    { title: "Clip", color: C.teal, rows: ["Palette Camera Raw ở Color Page", "Chỉ áp cho clip đang chọn", "Thắng cả hai cái trên"], note: "Dùng khi một vài cảnh cần khác đi." }
  ]));

  // Vùng của HDR Palette: [khóa, tên, mốc giữa theo stop, độ rộng chuyển tiếp, hướng].
  const HDR_ZONES = [["dark", "Dark", -2.5, 3, -1], ["shadow", "Shadow", 0, 3, -1], ["light", "Light", 0, 3, 1], ["high", "Highlight", 1.5, 2, 1]];
  demos["m07-03/i1"] = root => {
    const state = { dark: 0, shadow: 0, light: 0, high: 0 }, canvas = pictureCanvas("Cảnh sau khi chỉnh vùng"), ramp = h("canvas", { width: "240", height: "34", class: "pic", role: "img", "aria-label": "Dải xám" }), graph = h("div", { class: "flat" }), note = out(), LOW = -6, HIGH = 2.5;
    const move = s => HDR_ZONES.reduce((sum, [key, , at, soft, way]) => { const w = edge(s, at - soft / 2, at + soft / 2); return sum + state[key] * (way > 0 ? w : 1 - w); }, 0);
    const lift = (r, g, b) => { const y = Math.max(1e-4, luma(r, g, b) ** 2.4), k = 2 ** (move(Math.log2(y / .18)) / 2.4); return [r * k, g * k, b * k]; };
    const draw = () => {
      paint(canvas, lift);
      const g = ramp.getContext("2d");
      for (let x = 0; x < 240; x++) { const v = (.18 * 2 ** (LOW + (HIGH - LOW) * x / 239)) ** (1 / 2.4), c = Math.round(clamp01(lift(v, v, v)[0]) * 255); g.fillStyle = `rgb(${c},${c},${c})`; g.fillRect(x, 0, 1, 34); }
      const to = v => (v - LOW) / (HIGH + 1 - LOW);
      graph.innerHTML = lines("Đường cong của các vùng", [{ f: x => to(LOW + (HIGH - LOW) * x), color: "#5a616c", dash: true }, { f: x => { const s = LOW + (HIGH - LOW) * x; return to(s + move(s)); }, color: "#f2b84b" }], { marks: [[to(0) * (HIGH + 1 - LOW) / (HIGH - LOW), "0 stop, xám 18%"]] });
      const active = HDR_ZONES.filter(([key]) => state[key]).map(([, name]) => name);
      note.replaceChildren(h("b", null, active.length ? `Đang chỉnh ${active.join(", ")}. ` : "Chưa chỉnh gì. "), !active.length ? "Kéo một thanh và nhìn đoạn nào của dải xám đổi." : state.light && state.high ? "Highlight nằm trong Light nên phần sáng nhất nhận cả hai lần chỉnh." : state.shadow && state.dark ? "Dark nằm trong Shadow nên phần tối sâu nhận cả hai lần chỉnh." : "Phần còn lại của dải xám đứng yên.");
    };
    root.append(h("div", { class: "duo" }, h("div", null, canvas, h("div", { style: { "margin-top": "8px" } }, ramp)), graph), h("div", { class: "srows" }, HDR_ZONES.map(([key, name]) => slide(name, -1.2, 1.2, .1, 0, value => { state[key] = value; draw(); }))), note, h("p", { class: "dim" }, "Mốc các vùng ở đây được rút gọn để dễ thấy. Mốc thật xem trong Zone Graph."));
    draw();
  };

  demos["m07-03/i2"] = root => {
    let gain = 1.35; const left = pictureCanvas("Tăng bằng Gain"), right = pictureCanvas("Tăng bằng HDR Palette"), a = out(), b = out();
    const chroma = (r, g, bl) => Math.max(r, g, bl) - Math.min(r, g, bl);
    const draw = () => {
      const base = average(plate(), ["skin", "sign", "shirt"], chroma);
      const one = paint(left, (r, g, bl) => [r, g, bl].map(v => v * gain)), two = paint(right, (r, g, bl) => { const y = luma(r, g, bl); return [r, g, bl].map(v => y * gain + (v - y)); });
      const tell = (node, title, data, text) => node.replaceChildren(h("b", null, `${title}: độ đậm ${Math.round(average(data, ["skin", "sign", "shirt"], chroma) / base * 100)}%. `), text);
      tell(a, "Gain", one, gain > 1.05 ? "Sáng lên và da, biển đỏ cũng gắt theo." : gain < .95 ? "Tối đi và màu nhạt theo." : "Chưa đổi.");
      tell(b, "HDR Palette", two, gain > 1.05 ? "Sáng bằng bên kia, màu giữ nguyên." : gain < .95 ? "Tối bằng bên kia, màu giữ nguyên." : "Chưa đổi.");
    };
    root.append(h("div", { class: "duo" }, h("div", null, left, a), h("div", null, right, b)), h("div", { class: "srows" }, slide("Tăng sáng", .7, 1.6, .05, gain, value => { gain = value; draw(); })));
    draw();
  };

  demos["m07-04/i1"] = root => {
    const presets = { std: ["Chuẩn", [.21, .72, .07]], red: ["Kính lọc đỏ", [.9, .1, 0]], green: ["Kính lọc lục", [.15, .85, 0]], blue: ["Chỉ xanh dương", [0, .1, .9]] };
    let mix = [...presets.std[1]]; const canvas = pictureCanvas("Hình đen trắng"), color = pictureCanvas("Hình màu gốc"), rows = h("div", { class: "srows" }), note = out();
    const names = { skin: "Da", sky: "Trời", sign: "Biển đỏ", shirt: "Áo" };
    const draw = () => {
      const data = paint(canvas, (r, g, b) => { const v = r * mix[0] + g * mix[1] + b * mix[2]; return [v, v, v]; });
      const levels = Object.keys(names).map(key => [names[key], average(data, [key], r => r)]).sort((p, q) => q[1] - p[1]);
      note.replaceChildren(h("b", null, "Sáng tới tối: "), levels.map(([name, v]) => `${name} ${Math.round(clamp01(v) * 100)}`).join(", ") + ".", mix[0] + mix[1] + mix[2] > 1.15 ? " Tổng ba thanh vượt 1 nên cả hình sáng lên." : "");
    };
    const sliders = () => rows.replaceChildren(...["Red", "Green", "Blue"].map((name, c) => slide(name, -.5, 1.5, .01, mix[c], value => { mix[c] = value; draw(); })));
    paint(color, (r, g, b) => [r, g, b]);
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu trộn", Object.entries(presets).map(([key, [name]]) => [key, name]), "std", key => { mix = [...presets[key][1]]; sliders(); draw(); })), h("div", { class: "duo" }, color, canvas), rows, note);
    sliders(); draw();
  };

  demos["m07-04/i2"] = root => {
    let amount = .6; const left = pictureCanvas("Saturation thường"), right = pictureCanvas("ColorSlice"), a = out(), b = out();
    const draw = () => {
      const one = paint(left, (r, g, bl) => saturate([r, g, bl], 1 + amount * 1.1));
      const two = paint(right, (r, g, bl) => { const c = saturate([r, g, bl], 1 + amount * 1.1), depth = Math.max(...c) - Math.min(...c), k = 1 - amount * .5 * clamp01(depth); return c.map(v => v * k); });
      const peak = data => Math.round(clamp01(average(data, ["sign"], (r, g, bl) => Math.max(r, g, bl))) * 100);
      a.replaceChildren(h("b", null, `Saturation thường. Đỉnh của biển đỏ: ${peak(one)}. `), amount > .3 ? "Đậm lên và chói lên cùng lúc." : "Còn nhẹ."); b.replaceChildren(h("b", null, `Kiểu trừ. Đỉnh của biển đỏ: ${peak(two)}. `), amount > .3 ? "Đậm mà sâu xuống, giống mực in và phim nhựa." : "Còn nhẹ.");
    };
    root.append(h("div", { class: "duo" }, h("div", null, left, a), h("div", null, right, b)), h("div", { class: "srows" }, slide("Độ đậm", 0, 1, .05, amount, value => { amount = value; draw(); })));
    draw();
  };

  const fromHsl = (hue, s, l) => { const f = n => { const k = (n + hue / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
  const hueGap = (a, b) => Math.abs((a - b + 540) % 360 - 180);
  demos["m07-04/i3"] = root => {
    const targets = { sign: ["Biển đỏ", 4], shirt: ["Áo", 166], sky: ["Trời", 208] }, SKIN = 23, state = { who: "sign", turn: -45, sat: 1, lock: false };
    const canvas = pictureCanvas("Hình sau khi kéo màu"), grid = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const center = targets[state.who][1];
      const data = paint(canvas, (r, g, b) => {
        const [hue, s, l] = hsl(r, g, b); let w = 1 - edge(hueGap(hue, center), 22, 58);
        if (state.lock) w *= edge(hueGap(hue, SKIN), 11, 18); if (w < .01) return [r, g, b];
        return fromHsl((hue + state.turn * w + 360) % 360, clamp01(s * (1 + (state.sat - 1) * w)), l);
      });
      const moved = Math.hypot(...[0, 1, 2].map(c => average(data, ["skin"], (...v) => v[c]) - average(plate(), ["skin"], (...v) => v[c]))) > .02;
      const spot = (hue, radius) => [90 + Math.cos(hue * Math.PI / 180) * radius, 90 - Math.sin(hue * Math.PI / 180) * radius];
      const [x1, y1] = spot(center, 52), [x2, y2] = spot(center + state.turn, Math.min(80, 52 * state.sat)), [sx, sy] = spot(SKIN, 34);
      grid.innerHTML = `<svg viewBox="0 0 180 180" role="img" aria-label="Lưới màu"><circle cx="90" cy="90" r="86" fill="#16181b"/>${Array.from({ length: 24 }, (_, i) => { const [ax, ay] = spot(i * 15, 82), [bx, by] = spot(i * 15 + 15.5, 82); return `<path d="M${ax} ${ay}A82 82 0 0 0 ${bx} ${by}" fill="none" stroke="hsl(${i * 15 + 7} 70% 55%)" stroke-width="7"/>`; }).join("")}${[26, 52].map(r => `<circle cx="90" cy="90" r="${r}" fill="none" stroke="#3b4048"/>`).join("")}${Array.from({ length: 12 }, (_, i) => { const [ax, ay] = spot(i * 30, 78); return `<path d="M90 90L${ax} ${ay}" stroke="#3b4048"/>`; }).join("")}<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fff" stroke-width="2"/><circle cx="${x1}" cy="${y1}" r="5" fill="none" stroke="#fff" stroke-width="2"/><circle cx="${x2}" cy="${y2}" r="6" fill="#f2a03d"/><circle cx="${sx}" cy="${sy}" r="5" fill="#e0ab88" stroke="${state.lock ? "#000" : "none"}" stroke-width="3"/><text x="${sx - 9}" y="${sy - 7}" font-size="11" text-anchor="end" fill="#dfe3e8">da${state.lock ? ", đã khóa" : ""}</text></svg>`;
      note.replaceChildren(h("b", null, `Kéo màu của ${targets[state.who][0].toLowerCase()}. `), moved ? "Da nằm gần màu này nên bị kéo theo. Khóa da lại." : state.who === "sign" && state.lock ? "Da và cát đứng yên, chỉ biển đổi màu." : "Da ở xa màu này nên không bị ảnh hưởng.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Màu cần kéo", Object.entries(targets).map(([key, [name]]) => [key, name]), state.who, value => { state.who = value; draw(); }), toggles([["lock", "Khóa da"]], state, draw)), h("div", { class: "mix" }, canvas, grid), h("div", { class: "srows" }, slide("Đổi sắc", -120, 120, 5, state.turn, value => { state.turn = value; draw(); }), slide("Độ đậm", 0, 1.5, .05, state.sat, value => { state.sat = value; draw(); })), note);
    draw();
  };

  demos["m07-05/i1"] = root => {
    const parts = { wall: ["Tường", "#c9b697", '<path d="M0 0H480V230H0z"/>'], plant: ["Chậu cây", "#4f7d4a", '<path d="M62 200q-34-60-26-104 24 20 30 62 4-52 30-74 10 44-10 116z"/><path d="M50 196h44l-6 42H56z" fill="#8a5a42"/>'], head: ["Đầu", "#d9a07c", '<path d="M214 70q0-40 34-40t34 40q0 14-6 22h-56q-6-8-6-22z" fill="#2a201c"/><ellipse cx="248" cy="78" rx="23" ry="29"/><path d="M239 100h18v22h-18z"/>'], shirt: ["Áo", "#c4b08f", '<path d="M178 262q0-134 46-142l24 10 24-10q46 8 46 142z" stroke="#a8946f" stroke-width="1.5"/>'], bag: ["Túi", "#7a4b35", '<path d="M306 176h62v66h-62z"/><path d="M318 176q19-40 38 0" fill="none" stroke="#7a4b35" stroke-width="6"/>'] };
    const state = { mode: "add", picked: new Set(), clicks: [] }, stage = h("div", { class: "flat" }), note = out(), GROUP = ["head", "shirt", "bag"];
    const press = (key, x, y) => {
      if (state.mode === "color") return;
      if (state.mode === "add") (GROUP.includes(key) && key !== "bag" ? GROUP : [key]).forEach(name => { if (!state.clicks.some(([, how, who]) => how === "sub" && who === name)) state.picked.add(name); }); else state.picked.delete(key);
      state.clicks.push([[x, y], state.mode, key]); draw(key);
    };
    const draw = last => {
      const on = state.mode === "color" ? new Set(["wall", "shirt"]) : state.picked;
      stage.innerHTML = `<svg viewBox="0 0 480 262" role="group" aria-label="Người mặc áo cùng màu tường" style="cursor:pointer"><rect width="480" height="262" fill="#7d6b55"/>${Object.entries(parts).map(([key, [name, color, shape]]) => `<g data-k="${key}" tabindex="0" role="button" aria-label="${name}" fill="${color}">${shape}${on.has(key) ? `<g style="opacity:.55">${shape.replace(/fill="#[^"]+"/g, 'fill="#ff2d2d"').replace(/stroke="#[^"]+"/g, 'stroke="#ff2d2d"').replace(/<(path|ellipse) (?![^>]*fill=)/g, '<$1 fill="#ff2d2d" ')}</g>` : ""}</g>`).join("")}${state.mode === "color" ? "" : state.clicks.map(([[x, y], how]) => `<circle cx="${x}" cy="${y}" r="7" fill="${how === "add" ? "#3f8cff" : "#ff3b3b"}" stroke="#fff" stroke-width="2" pointer-events="none"/>`).join("")}</svg>`;
      stage.querySelectorAll("g[data-k]").forEach(node => { const at = event => { const box = stage.firstChild.getBoundingClientRect(); return [(event.clientX - box.left) / box.width * 480, (event.clientY - box.top) / box.height * 262]; };
        node.addEventListener("click", event => press(node.dataset.k, ...at(event))); node.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); const box = node.getBBox(); press(node.dataset.k, box.x + box.width / 2, box.y + box.height / 2); } }); });
      const person = on.has("shirt") && on.has("head");
      note.replaceChildren(h("b", null, state.mode === "color" ? "Chọn theo màu áo. " : person && on.has("bag") ? "Lấy được người, dính luôn túi. " : person && !on.has("wall") ? "Sạch rồi. " : on.size ? "Vùng đỏ là phần được chọn. " : "Chưa chọn gì. "),
        state.mode === "color" ? "Tường cùng màu nên bị chọn theo, còn đầu thì không. Đây là chỗ Qualifier chịu thua." : person && on.has("bag") ? "Chuyển sang click trừ rồi bấm vào túi." : person && !on.has("wall") ? "Hai click là đủ. Giờ chỉ còn việc track." : last && state.mode === "sub" ? "Click đỏ bỏ vật đó ra khỏi mask." : "Bấm vào áo để chọn cả người.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Công cụ", [["add", "Click cộng"], ["sub", "Click trừ"], ["color", "So với Qualifier"]], "add", value => { state.mode = value; draw(); }), btn("Làm lại", () => { state.picked.clear(); state.clicks = []; draw(); })), stage, note);
    draw();
  };

  demos["m07-05/i2"] = root => root.append(columns([
    { title: "Người trước nền trùng màu", color: C.teal, rows: ["Magic Mask"], note: "Dựa vào hình dáng, không cần màu khác nhau." },
    { title: "Trời xanh đều, cỏ, tường sơn", color: C.blue, rows: ["Qualifier"], note: "Màu riêng biệt thì chọn theo màu nhanh nhất, viền mịn." },
    { title: "Biển số, màn hình, cửa sổ", color: C.sand, rows: ["Power Window và Tracker"], note: "Hình đơn giản thì khoanh tay, nhẹ máy." },
    { title: "Tóc bay ngược sáng, voan", color: C.coral, rows: ["Magic Mask nới rộng", "Qualifier trong cùng node"], note: "Một cái làm hàng rào, một cái lấy viền." }
  ]));

  demos["m07-06/i1"] = root => {
    const spots = { card: ["Tờ giấy trắng", 30, 104], skin: ["Da", 118, 64], shirt: ["Áo xanh", 118, 120], cloud: ["Mây cháy sáng", 54, 20] }, canvas = pictureCanvas("Bấm vào hình để cân bằng trắng"), note = out();
    let gains = [1, 1, 1], spot = null;
    const cast = (color, x, y, i) => { const hot = region(x, y, i) === "cloud" ? 1.7 : 1; return color.map((v, c) => Math.min(1, v * hot * [1.12, .92, .66][c])); };
    const sample = (x, y) => { const { rgb } = scene(), sum = [0, 0, 0]; let n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const px = Math.min(SW - 1, Math.max(0, x + dx)), py = Math.min(SH - 1, Math.max(0, y + dy)), i = (py * SW + px) * 4; cast([rgb[i], rgb[i + 1], rgb[i + 2]], px, py, i).forEach((v, c) => { sum[c] += v; }); n++; } return sum.map(v => v / n); };
    const draw = () => {
      paint(canvas, (r, g, b, x, y, i) => cast([r, g, b], x, y, i).map((v, c) => v * gains[c]));
      if (!spot) { note.replaceChildren(h("b", null, "Hình đang ám vàng. "), "Bấm vào thứ mà bạn nghĩ là trắng."); return; }
      const g = canvas.getContext("2d"); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.arc(spot.x, spot.y, 5, 0, 7); g.stroke();
      const area = region(spot.x, spot.y, (spot.y * SW + spot.x) * 4), rgb = spot.rgb.map(v => Math.round(v * 255)).join(", ");
      note.replaceChildren(h("b", null, `RGB tại đó: ${rgb}. `), Math.min(...spot.rgb) > .97 ? "Cả ba kênh kịch trần nên máy tưởng đã trắng, hình không đổi." : area === "card" ? "Trắng thật và chưa cháy. Cả hình về trung tính." : area === "cloud" ? "Chỗ này gần cháy, số đo không còn đúng nên màu chỉ sửa được một phần." : area === "skin" ? "Da vốn ấm, ép về xám thì cả hình ngả xanh." : area === "sky" || area === "shirt" ? "Vật này vốn xanh, ép về xám thì cả hình ngả đỏ." : "Vật này không trắng nên hình lệch theo.");
    };
    const pick = (x, y) => { const rgb = sample(x, y), mid = luma(...rgb); gains = rgb.map(v => mid / Math.max(.02, v)); spot = { x, y, rgb }; draw(); };
    canvas.style.cursor = "crosshair"; canvas.addEventListener("click", event => { const box = canvas.getBoundingClientRect(); pick(Math.min(SW - 1, Math.floor((event.clientX - box.left) / box.width * SW)), Math.min(SH - 1, Math.floor((event.clientY - box.top) / box.height * SH))); });
    root.append(canvas, h("div", { class: "marks", style: { "margin-top": "12px" } }, Object.values(spots).map(([name, x, y]) => btn(name, () => pick(x, y))), btn("Làm lại", () => { gains = [1, 1, 1]; spot = null; draw(); })), note);
    draw();
  };

  demos["m07-06/i2"] = root => {
    const state = { gain: 1, gamma: 1, temp: 0, sat: 1 }, shotA = pictureCanvas("Shot A, shot mẫu"), shotB = pictureCanvas("Shot B, đang khớp"), waveA = scopeCanvas(), waveB = scopeCanvas(), note = out();
    shotB.style.transform = "scaleX(-1)";
    const dataA = paint(shotA, (r, g, b) => [r, g, b]); drawScope(waveA, dataA, "parade");
    const measure = data => ({ light: average(data, ALL_AREAS, luma), warm: average(data, ALL_AREAS, (r, g, b) => (r - b) / (luma(r, g, b) + .05)), deep: average(data, ALL_AREAS, (r, g, b) => (Math.max(r, g, b) - Math.min(r, g, b)) / (luma(r, g, b) + .05)) }), goal = measure(dataA);
    const draw = () => {
      const data = paint(shotB, (r, g, b) => { const bad = saturate([r * .66, g * .74, b * .84], .72), t = state.temp / 100; return saturate(bad.map((v, c) => (Math.max(0, v * state.gain) ** (1 / state.gamma)) * [1 + t * .3, 1, 1 - t * .3][c]), state.sat); });
      drawScope(waveB, data, "parade");
      const now = measure(data), light = (now.light - goal.light) / goal.light, warm = now.warm - goal.warm, deep = now.deep - goal.deep, okay = [Math.abs(light) < .05, Math.abs(warm) < .06, Math.abs(deep) < .07];
      note.replaceChildren(h("b", null, okay.every(Boolean) ? "Khớp rồi. " : !okay[0] ? "Bước 1, độ sáng. " : !okay[1] ? "Bước 2, cân bằng màu. " : "Bước 3, độ đậm. "),
        okay.every(Boolean) ? "Cắt qua lại hai shot sẽ không thấy giật." : !okay[0] ? `Shot B ${light < 0 ? "tối hơn" : "sáng hơn"} ${Math.round(Math.abs(light) * 100)}%. Chỉnh Gain trước, Gamma sau.` : !okay[1] ? `Shot B ${warm < 0 ? "lạnh hơn, tăng" : "ấm hơn, giảm"} Temp.` : `Shot B ${deep < 0 ? "nhạt hơn, tăng" : "đậm hơn, giảm"} Saturation.`);
    };
    root.append(h("div", { class: "duo" }, titled("Shot A, mẫu", shotA), titled("Shot B, đang khớp", shotB), waveA, waveB), h("div", { class: "srows" }, slide("Gain", .7, 1.7, .01, 1, value => { state.gain = value; draw(); }), slide("Gamma", .7, 1.4, .01, 1, value => { state.gamma = value; draw(); }), slide("Temp", -60, 100, 1, 0, value => { state.temp = value; draw(); }), slide("Saturation", .5, 2, .02, 1, value => { state.sat = value; draw(); })), note);
    draw();
  };

  const contrastLut = v => clamp01((v - .5) * 1.55 + .56);
  demos["m07-07/i1"] = root => {
    const state = { before: 1, after: 1 }, canvas = pictureCanvas("Hình sau LUT"), scope = scopeCanvas(), note = out();
    const draw = () => {
      let hot = 0, all = 0;
      const data = paint(canvas, (r, g, b, x, y, i) => {
        const area = region(x, y, i), bright = area === "sky" || area === "cloud", inside = [r, g, b].map(v => contrastLut(v * (bright ? 1.2 : 1) * state.before));
        if (bright) { all++; hot += inside.filter(v => v >= .999).length / 3; }
        return inside.map(v => v * state.after);
      });
      drawScope(scope, data, "wave"); const share = Math.round(hot / all * 100);
      note.replaceChildren(h("b", null, `${share}% bầu trời bị LUT cắt. `), share > 40 && state.after < .95 ? "Hạ sáng sau LUT chỉ làm vùng cháy thành xám, Waveform vẫn phẳng ở mép trên." : share < 15 ? "Hạ sáng trước LUT nên trời lọt vào bảng, mây tách ra khỏi trời." : "Thử hạ thanh Trước LUT, rồi so với thanh Sau LUT.");
    };
    root.append(h("div", { class: "duo" }, canvas, scope), h("div", { class: "srows" }, slide("Trước LUT", .5, 1.1, .02, 1, value => { state.before = value; draw(); }), slide("Sau LUT", .5, 1.1, .02, 1, value => { state.after = value; draw(); })), note);
    draw();
  };

  const tealOrange = color => { const c = color.map(v => clamp01((v - .45) * 1.35 + .44)), y = luma(...c), t = edge(y, .15, .8); return saturate(c, 1.15).map((v, i) => v + [[-.05, .02, .06], [.07, .02, -.07]][0][i] * (1 - t) + [.07, .02, -.07][i] * t); };
  demos["m07-07/i2"] = root => {
    const state = { lut: "none", blend: 1 }, inputs = [["log", "Clip log", toLog], ["rec", "Clip Rec.709", c => c], ["dark", "Clip thiếu sáng", c => c.map(v => v * .42)]].map(([key, title, make]) => ({ key, title, make, canvas: pictureCanvas(title), text: h("p") }));
    const says = { none: { log: "Xám, chưa đổi chuẩn.", rec: "Bình thường.", dark: "Tối." }, tech: { log: "Đúng: LUT này làm cho clip log.", rec: "Sai: hình bị kéo tương phản hai lần.", dark: "Sai: bết đen." }, look: { log: "Sai: vẫn xám đục, chưa đổi chuẩn.", rec: "Đúng: LUT look làm cho Rec.709.", dark: "Phải nâng sáng trước, không thì mất mặt người." } };
    const apply = { none: c => c, tech: fromLog, look: tealOrange };
    const draw = () => inputs.forEach(({ key, make, canvas, text }) => { paint(canvas, (r, g, b) => { const c = make([r, g, b]), d = apply[state.lut](c); return c.map((v, i) => v + (d[i] - v) * state.blend); }); text.textContent = says[state.lut][key]; });
    root.append(h("div", { class: "d-ctl" }, choice("LUT", [["none", "Không LUT"], ["tech", "Log sang Rec.709"], ["look", "Look teal orange"]], "none", value => { state.lut = value; draw(); })), h("div", { class: "d-cols" }, inputs.map(({ title, canvas, text }) => titled(title, canvas, h("div", { style: { "margin-top": "6px" } }, text)))), h("div", { class: "srows" }, slide("Key Output", 0, 1, .05, 1, value => { state.blend = value; draw(); })));
    draw();
  };

  demos["m07-08/i1"] = root => {
    const state = { how: "add", inv: false }, one = pictureCanvas("Key 1"), two = pictureCanvas("Key 2"), mixed = pictureCanvas("Key ra"), result = pictureCanvas("Hình"), note = out();
    const key1 = (r, g, b) => { const y = luma(r, g, b); return edge(y, .22, .4) * (1 - edge(y, .74, .86)); }, key2 = (x, y, i) => (region(x, y, i) === "skin" ? 1 : 0);
    const ops = { add: [(a, b) => Math.min(1, a + b), "Cộng. ", "Mặc định: không bật nút nào."], both: [(a, b) => a * b, "Giao. ", "Bật Matte cho một đường vào."], minus2: [(a, b) => a * (1 - b), "Key 1 trừ key 2. ", "Bật Matte và Invert cho Input Link 2. Vùng trung tính ngả xanh, da không bị."], minus1: [(a, b) => b * (1 - a), "Key 2 trừ key 1. ", "Bật Matte và Invert cho Input Link 1."] };
    const gray = v => [v, v, v];
    paint(one, (r, g, b) => gray(key1(r, g, b))); paint(two, (r, g, b, x, y, i) => gray(key2(x, y, i)));
    const draw = () => {
      const [fn, title, text] = ops[state.how], key = (r, g, b, x, y, i) => { const v = fn(key1(r, g, b), key2(x, y, i)); return state.inv ? 1 - v : v; };
      paint(mixed, (...p) => gray(key(...p))); paint(result, (r, g, b, ...rest) => { const k = key(r, g, b, ...rest) * .75, y = luma(r, g, b); return [r + (y * .55 - r) * k, g + (y * .85 - g) * k, b + (Math.min(1, y * 1.45) - b) * k]; });
      note.replaceChildren(h("b", null, title), text, state.inv ? " Thêm Invert ở đầu ra nên trắng thành đen." : "");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Cách trộn", [["add", "Cộng"], ["both", "Giao"], ["minus2", "Trừ key 2"], ["minus1", "Trừ key 1"]], "add", value => { state.how = value; draw(); }), toggles([["inv", "Đảo đầu ra"]], state, draw)), h("div", { class: "duo" }, titled("Key 1: vùng sáng vừa", one), titled("Key 2: da", two), titled("Key Mixer cho ra", mixed), titled("Node nhuộm xanh theo key", result)), note);
    draw();
  };

  demos["m07-08/i2"] = root => {
    const RGB = "#7fbf6a", KEY = "#6aa5e0", box = (x, y, name, hot) => `<rect x="${x}" y="${y}" width="66" height="34" rx="5" fill="#2b2f35" stroke="${hot ? "#f2b84b" : "#4a5059"}"/><text x="${x + 33}" y="${y + 21}" text-anchor="middle" font-size="11" fill="#dfe3e8">${name}</text>`;
    const wire = (d, color) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" ${color === KEY ? 'stroke-dasharray="5 4"' : ""}/>`;
    const card = (title, art, text) => h("div", { class: "ease-s" }, h("h4", null, title), h("div", { class: "flat", html: `<svg viewBox="0 0 300 120" role="img" aria-label="${title}"><rect width="300" height="120" rx="6" fill="#16181b"/>${art}</svg>` }), h("p", null, text));
    root.append(h("div", { class: "eases", style: { "grid-template-columns": "repeat(auto-fit, minmax(240px, 1fr))" } },
      card("Outside node", wire("M12 42H30M96 42H200M266 42H290", RGB) + wire("M96 54H140V54H200", KEY) + box(30, 28, "Mặt") + box(200, 28, "Còn lại", 1) + '<text x="233" y="84" text-anchor="middle" font-size="11" fill="#a4abb5">Invert bật sẵn</text>', "Chỉnh mọi thứ trừ vùng vừa khoanh."),
      card("Key từ node đầu", wire("M10 34H20M86 34H112M178 34H214M280 34H292M86 40C100 40 90 88 112 88", RGB) + wire("M178 88C205 88 190 46 214 46", KEY) + box(20, 18, "Cân bằng") + box(112, 18, "Look") + box(214, 18, "Sửa da", 1) + box(112, 72, "Chọn da"), "Lấy key lúc màu còn nguyên, dùng ở cuối."),
      card("Matte từ file ngoài", wire("M12 34H200M266 34H290", RGB) + wire("M126 88C170 88 160 46 200 46", KEY) + box(200, 18, "Chỉnh áo", 1) + box(60, 72, "EXT MATTE"), "Bên kỹ xảo gửi matte, bạn chỉ việc nối."),
      card("Alpha Output", wire("M12 34H60M126 34H262", RGB) + wire("M126 46C190 46 190 90 262 90", KEY) + box(60, 18, "Tách phông", 1) + '<circle cx="270" cy="34" r="7" fill="#7fbf6a"/><path d="M262 83l14 7-14 7z" fill="#6aa5e0"/><text x="250" y="112" text-anchor="middle" font-size="11" fill="#a4abb5">Alpha Output</text>', "Phần đen của key trong suốt, lộ track dưới.")),
      h("p", { class: "dim", style: { "margin-top": "12px" } }, "Nét liền xanh lá là hình. Nét đứt xanh dương là key."));
  };

  demos["m07-09/i1"] = root => {
    const state = { how: "none", t: .5 }, canvas = pictureCanvas("Cảnh khi mây che nắng"), graph = h("div", { class: "flat" }), note = out(), A = .35, B = .65, LOW = .6;
    const light = t => 1 + (LOW - 1) * edge(t, A, B), fixes = { none: () => 1, still: t => (t < .5 ? 1 : 1 / LOW), move: t => 1 / (1 + (LOW - 1) * clamp01((t - A) / (B - A))) };
    const draw = () => {
      const fix = fixes[state.how], k = light(state.t) * fix(state.t); paint(canvas, (r, g, b) => [r * k, g * k, b * k]);
      const scale = v => v * .55, dots = state.how === "none" ? [] : state.how === "still" ? [[.5, "Static"]] : [[A, "Dynamic"], [B, "Dynamic"]];
      graph.innerHTML = lines("Độ sáng theo thời gian", [{ f: t => scale(light(t)), color: "#5a86b8", dash: true }, { f: t => scale(light(t) * fix(t)), color: "#f2b84b" }], { marks: [...dots.map(([x, name]) => [x, name, "#dd7298"]), [state.t, "", "#e0524a"]] });
      note.replaceChildren(h("b", null, { none: "Không keyframe. ", still: "Một keyframe Static. ", move: "Hai keyframe Dynamic. " }[state.how]), { none: "Mây tới là hình tối đi.", still: "Độ bù nhảy một phát ở giữa, người xem thấy hình chớp sáng.", move: "Độ bù chạy theo mây, đường vàng gần như phẳng." }[state.how]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Cách bù", [["none", "Không keyframe"], ["still", "Static"], ["move", "Dynamic"]], "none", value => { state.how = value; draw(); })), h("div", { class: "duo" }, canvas, graph), h("div", { class: "srows" }, slide("Thời gian", 0, 1, .01, state.t, value => { state.t = value; draw(); })), note, h("p", { class: "dim" }, "Nét đứt là sáng gốc, nét vàng là sau khi bù."));
    draw();
  };

  demos["m07-09/i2"] = root => {
    let keys, head = .5, hot = null; const state = { auto: false }, graph = h("div", { class: "flat" }), note = out();
    const at = t => { if (t <= keys[0].t) return keys[0].v; for (let i = 1; i < keys.length; i++) if (t <= keys[i].t) { const a = keys[i - 1], b = keys[i]; return a.v + (b.v - a.v) * (t - a.t) / (b.t - a.t); } return keys[keys.length - 1].v; };
    const draw = text => {
      const W = 420, H = 130, px = v => 10 + v * (W - 20), py = v => H - 10 - clamp01(v) * (H - 20);
      graph.innerHTML = lines("Giá trị Gain theo thời gian", [{ f: at, color: "#f2b84b" }], { W, H, marks: [[head, "playhead", "#e0524a"]], text: keys.map(key => `<path d="M${px(key.t)} ${py(key.v) - 9}l9 9-9 9-9-9z" fill="${key === hot ? "#dd7298" : "#dfe3e8"}"/>`).join("") });
      note.replaceChildren(...(text || [h("b", null, "Kéo playhead rồi bấm tăng sáng. "), "Xem hình thoi nào đổi màu."]));
    };
    const change = step => {
      const near = keys.find(key => Math.abs(key.t - head) < .015), before = [...keys].reverse().find(key => key.t < head); let text;
      if (near) { hot = near; text = "Playhead đứng đúng trên keyframe nên keyframe đó đổi."; }
      else if (state.auto) { hot = { t: head, v: at(head) }; keys.push(hot); keys.sort((a, b) => a.t - b.t); text = "Auto Keyframe bật nên có keyframe mới tại playhead."; }
      else if (!before) { hot = keys[0]; text = "Đứng trước keyframe đầu nên keyframe đầu đổi."; }
      else { hot = before; text = before === keys[keys.length - 1] ? "Đứng sau keyframe cuối nên keyframe cuối đổi." : "Keyframe bên trái đổi. Chỗ đang đứng chỉ nhích một phần, vì nó nằm giữa hai điểm."; }
      hot.v = clamp01(hot.v + step); draw([h("b", null, near || !state.auto ? "Sửa keyframe có sẵn. " : "Tạo keyframe mới. "), text]);
    };
    const reset = () => { keys = [{ t: .25, v: .35 }, { t: .75, v: .6 }]; hot = null; draw(); };
    root.append(graph, h("div", { class: "srows" }, slide("Playhead", 0, 1, .01, head, value => { head = value; draw(); })), h("div", { class: "marks", style: { "margin-top": "10px" } }, btn("Tăng sáng", () => change(.12)), btn("Giảm sáng", () => change(-.12)), toggles([["auto", "Auto Keyframe"]], state, () => draw()), btn("Làm lại", reset)), note);
    reset();
  };

  demos["m07-10/i1"] = root => root.append(h("ol", { class: "loop" }, [["Input Sizing", "Chạy đầu tiên, cho một clip. Phóng to, xoay cho thẳng, chỉnh khung khi đổi tỷ lệ."], ["Node Sizing", "Nằm trong từng node. Dịch riêng phần được khoanh hoặc riêng một kênh màu."], ["Output Sizing", "Sau mọi node, cho cả Timeline. Đổi khung cho cả phim."], ["Blanking", "Sau cùng, thuộc Output Sizing. Thêm viền đen, màu và sáng không chạm tới nó."]].map(([name, text]) => h("li", null, h("b", null, name), text))),
    h("p", { class: "dim", style: { "margin-top": "12px" } }, "Edit Sizing là Inspector của Edit Page. Reference Sizing chỉ dời still khi so bằng wipe, không đổi hình của bạn."));

  demos["m07-10/i2"] = root => {
    const N = 150, random = seeded(7), state = { power: .8, smooth: .5, zoom: true }, stage = h("div", { class: "flat" }), graph = h("div", { class: "flat" }), note = out(); let frame = 40, playing = false, fix = [], scale = 1, last = 0;
    const waves = Array.from({ length: 5 }, () => [4 + random() * 22, random() * 6.3, 1.5 + random() * 3.5]);
    const shake = Array.from({ length: N }, (_, f) => [0, 1].map(axis => waves.reduce((sum, [speed, phase, size], i) => sum + Math.sin(f / N * speed * 6.28 + phase + axis * (i + 1)) * size, 0) + (axis ? 0 : f / N * 60 - 30)));
    const solve = () => {
      const reach = Math.round(state.smooth * 34), smooth = shake.map((_, f) => [0, 1].map(axis => { let sum = 0, n = 0; for (let k = -reach; k <= reach; k++) { sum += shake[Math.min(N - 1, Math.max(0, f + k))][axis]; n++; } return sum / n; }));
      fix = shake.map((at, f) => at.map((v, axis) => (smooth[f][axis] - v) * state.power));
      const need = Math.max(...fix.map(([x, y]) => Math.max(1 / (1 - 2 * Math.abs(x) / 320), 1 / (1 - 2 * Math.abs(y) / 180)))); scale = state.zoom ? need : 1;
      const view = v => (v + 48) / 96;
      graph.innerHTML = lines("Đường đi ngang của máy quay", [{ f: x => view(shake[Math.round(x * (N - 1))][0]), color: "#dd7298", dash: true }, { f: x => { const f = Math.round(x * (N - 1)); return view(shake[f][0] + fix[f][0]); }, color: "#f2b84b" }]);
      note.replaceChildren(h("b", null, `Cần phóng ${Math.round((need - 1) * 100)}% để che viền. `), !state.zoom ? "Zoom đang tắt nên mép hình lộ viền đen." : need > 1.15 ? "Mất khá nhiều hình. Hạ Strength hoặc Smooth." : need < 1.02 ? "Hầu như chưa chống rung." : "Mức này thường chấp nhận được.");
    };
    const show = () => {
      const [x, y] = shake[frame], [dx, dy] = fix[frame];
      stage.innerHTML = `<svg viewBox="0 0 320 180" role="img" aria-label="Khung hình đang chống rung"><defs><clipPath id="stabframe"><rect width="320" height="180"/></clipPath></defs><rect width="320" height="180" fill="#000"/><g clip-path="url(#stabframe)"><g transform="translate(160 90) scale(${scale}) translate(${-160 + dx} ${-90 + dy})"><g clip-path="url(#stabframe)"><g transform="translate(${x} ${y})"><path d="M-80-60H400V260H-80z" fill="#7fa6c9"/><path d="M-80 120L20 60l60 40 70-60 80 70 60-30 120 60v120H-80z" fill="#46606f"/><path d="M-80 130H400V260H-80z" fill="#c6a273"/><path d="M196 62h44v74h-44zM206 74h9v12h-9zM222 74h9v12h-9z" fill="#8a4a3b" fill-rule="evenodd"/><path d="M70 92h6v52h-6z" fill="#4c3a2c"/><circle cx="73" cy="82" r="22" fill="#4f7d4a"/></g></g></g></g></svg>`;
    };
    const tick = now => { if (!playing || !root.isConnected) { playing = false; return; } if (now - last > 40) { last = now; frame = (frame + 1) % N; show(); } requestAnimationFrame(tick); };
    const play = btn("Phát", function () { playing = !playing; this.textContent = playing ? "Dừng" : "Phát"; if (playing) requestAnimationFrame(tick); });
    const update = () => { solve(); show(); };
    root.append(h("div", { class: "d-ctl" }, play, toggles([["zoom", "Zoom"]], state, update)), h("div", { class: "duo" }, stage, graph), h("div", { class: "srows" }, slide("Strength", 0, 1, .05, state.power, value => { state.power = value; update(); }), slide("Smooth", 0, 1, .05, state.smooth, value => { state.smooth = value; update(); })), note, h("p", { class: "dim" }, "Nét đứt hồng là máy quay thật, nét vàng là sau khi chống rung."));
    update();
  };

  demos["m07-10/i3"] = root => {
    const state = { frames: 0, spatial: 0 }, canvas = pictureCanvas("Hình sau khi giảm nhiễu"), note = out(), NOW = 5;
    // Tờ giấy có sọc mảnh để đo chi tiết; quả bóng chạy ngang để thấy vệt mờ.
    const clean = f => mapPlate(plate(), (r, g, b, x, y) => { if (x > 15 && x < 47 && y > 93 && y < 115 && y % 4 < 2) return [.25, .25, .28]; if (Math.hypot(x - (150 + f * 11), y - 112) < 8) return [.95, .75, .15]; return [r * .7, g * .7, b * .72]; });
    let shots = null, full = 1;
    const prepare = () => { shots = Array.from({ length: NOW + 1 }, (_, f) => { const random = seeded(91 + f * 37), base = clean(f); if (f === NOW) { const row = y => { let sum = 0; for (let x = 18; x < 44; x++) sum += base[(y * SW + x) * 3 + 1]; return sum; }; full = row(98) + row(99) - row(100) - row(101); } return base.map(v => v + (random() + random() - 1) * .26); }); };
    const draw = () => {
      if (!shots) prepare();
      let data = new Float32Array(SW * SH * 3); for (let f = NOW - state.frames; f <= NOW; f++) for (let i = 0; i < data.length; i++) data[i] += shots[f][i] / (state.frames + 1);
      if (state.spatial) { const soft = blurPlate(data, state.spatial > 6 ? 2 : 1), k = Math.min(1, state.spatial / 7); data = data.map((v, i) => v + (soft[i] - v) * k); }
      showPlate(canvas, data);
      const spread = (x0, x1, y0, y1) => { let s = 0, q = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = data[(y * SW + x) * 3 + 1], w = data[(y * SW + x + 1) * 3 + 1]; s += v - w; q += (v - w) ** 2; n++; } return Math.sqrt(q / n - (s / n) ** 2); };
      const stripes = image => { const row = y => { let sum = 0; for (let x = 18; x < 44; x++) sum += image[(y * SW + x) * 3 + 1]; return sum; }; return row(98) + row(99) - row(100) - row(101); }, noise = Math.round(spread(100, 180, 4, 34) / .15 * 100), detail = Math.min(100, Math.round(stripes(data) / full * 100));
      note.replaceChildren(h("b", null, `Nhiễu còn ${Math.min(100, noise)}%, chi tiết còn ${detail}%. `), state.frames > 2 && state.spatial < 3 ? "Sọc trên giấy vẫn nét, nhưng quả bóng đang chạy để lại vệt." : state.spatial > 5 ? "Bóng không có vệt, nhưng sọc trên giấy và tóc mềm đi." : state.frames && state.spatial ? "Mỗi thứ một ít: cách nên dùng." : state.frames ? "Vùng đứng yên sạch dần mà không mềm." : state.spatial ? "Sạch cả hình nhưng bắt đầu mềm." : "Chưa giảm nhiễu.");
    };
    root.append(canvas, h("div", { class: "srows" }, slide("Temporal", 0, 5, 1, 0, value => { state.frames = value; draw(); }), slide("Spatial", 0, 10, 1, 0, value => { state.spatial = value; draw(); })), note);
    draw();
  };

  // Ánh sáng lan quanh nguồn: dùng chung cho hai hình của bài m07-11.
  const brightPart = (data, floor) => mapPlate(data, (r, g, b) => { const k = edge(Math.max(r, g, b), floor, floor + .25); return [r * k, g * k, b * k]; });
  const spreadLight = (data, kind, power) => {
    if (kind === "halation") { const glow = blurPlate(brightPart(data, .85), 5); return mapPlate(data, (r, g, b, x, y, p) => { const k = glow[p * 3] * power * 1.7, hold = 1 - clamp01(luma(r, g, b)); return [r + k * .95 * hold, g + k * .3 * hold, b + k * .06 * hold]; }); }
    if (kind === "bloom") { const glow = blurPlate(brightPart(data, .85), 13); return mapPlate(data, (r, g, b, x, y, p) => [r + glow[p * 3] * power, g + glow[p * 3 + 1] * power, b + glow[p * 3 + 2] * power]); }
    const soft = blurPlate(blurPlate(data, 16), 16); return mapPlate(data, (r, g, b, x, y, p) => [r, g, b].map((v, c) => { const mist = v + (soft[p * 3 + c] * 1.25 - v) * .45 * power; return mist + .05 * power; }));
  };
  demos["m07-11/i1"] = root => {
    const state = { curve: true, split: false, halo: false, bloom: false, grain: false, edges: false }, canvas = pictureCanvas("Cảnh đêm với look phim"), note = out(); let blend = 1;
    const night = mapPlate(plate(), (r, g, b, x, y, p) => { if (Math.hypot(x - 66, y - 30) < 5) return [2.2, 1.8, 1.2]; if (x > 64 && x < 68 && y > 34 && y < 90) return [.05, .05, .06]; if (x > 188 && x < 222 && y > 50 && y < 74) return [1.1, .14, .09]; const lit = .34 + .5 * Math.exp(-Math.hypot(x - 66, y - 60) / 60); return [r * lit * .95, g * lit * .92, b * lit * 1.05]; });
    const draw = () => {
      let data = night;
      if (state.halo) data = spreadLight(data, "halation", .8 * blend); if (state.bloom) data = spreadLight(data, "bloom", .5 * blend);
      const random = seeded(5);
      data = mapPlate(data, (r, g, b, x, y) => {
        let c = [r, g, b];
        if (state.curve) c = saturate(c.map(v => .045 + .93 * (1 - Math.exp(-(Math.max(0, v) ** 1.12) * 2.1))), .92);
        if (state.split) { const t = edge(luma(...c), .1, .65); c = c.map((v, i) => v + [-.035, .012, .045][i] * (1 - t) + [.05, .012, -.05][i] * t); }
        if (state.grain) { const n = (random() + random() - 1) * .13 * blend, mid = 1 - Math.abs(luma(...c) - .4); c = c.map(v => v + n * mid); }
        if (state.edges) { const k = 1 - .6 * blend * edge(Math.hypot((x - 120) / 120, (y - 67) / 67), .6, 1.35); c = c.map(v => v * k); }
        return c;
      });
      showPlate(canvas, data);
      const all = { curve: "Đường cong phim", split: "Split Tone", halo: "Halation", bloom: "Bloom", grain: "Grain", edges: "Vignette" }, on = Object.keys(all).filter(key => state[key]), lut = on.filter(key => key === "curve" || key === "split").map(key => all[key]), stay = on.filter(key => key !== "curve" && key !== "split").map(key => all[key]);
      note.replaceChildren(h("b", null, on.length ? `Đang bật ${on.length} mảnh. ` : "Hình gốc. "), lut.length ? `Mang được vào LUT: ${lut.join(", ")}. ` : "", stay.length ? `Không mang được: ${stay.join(", ")}. ` : "", state.halo && state.bloom && blend > .6 ? "Halation và Bloom cùng mạnh thì đèn bị nhòe." : "");
    };
    root.append(canvas, h("div", { style: { "margin-top": "12px" } }, toggles([["curve", "Đường cong phim"], ["split", "Split Tone"], ["halo", "Halation"], ["bloom", "Bloom"], ["grain", "Grain"], ["edges", "Vignette"]], state, draw)), h("div", { class: "srows" }, slide("Effects Blend", 0, 1, .05, 1, value => { blend = value; draw(); })), note);
    draw();
  };

  demos["m07-11/i2"] = root => {
    let power = .6; const base = new Float32Array(SW * SH * 3);
    for (let p = 0; p < SW * SH; p++) { const x = p % SW, y = (p / SW) | 0, lamp = Math.hypot(x - 64, y - 64) < 13, pane = x > 146 && x < 206 && y > 32 && y < 98 && Math.abs(x - 176) > 2 && Math.abs(y - 65) > 2, wall = y > 112 ? .1 : .055; (lamp ? [1, .96, .86] : pane ? [.93, .97, 1] : [wall, wall * 1.05, wall * 1.2]).forEach((v, c) => { base[p * 3 + c] = v; }); }
    const kinds = [["halation", "Halation", "Quầng đỏ cam, mảnh, bám sát viền. Do ánh sáng dội ngược trong lớp phim."], ["bloom", "Bloom", "Vầng rộng, cùng màu với nguồn sáng. Do ống kính và cảm biến."], ["mist", "Kính lọc sương", "Cả khung mờ nhẹ, vùng tối cũng sáng lên. Do kính lọc trước ống kính."]].map(([key, title, text]) => ({ key, title, text, canvas: pictureCanvas(title), graph: h("div", { class: "flat", style: { "margin": "6px 0" } }) }));
    const draw = () => kinds.forEach(({ key, canvas, graph, title }) => { const data = spreadLight(base, key, power); showPlate(canvas, data); const at = (x, c) => data[(64 * SW + Math.min(SW - 1, Math.round(x * 130))) * 3 + c]; graph.innerHTML = lines(`Độ sáng quanh đèn, ${title}`, [{ f: x => at(x, 0) * .9, color: "#e0635a" }, { f: x => at(x, 2) * .9, color: "#6aa5e0" }], { W: 240, H: 80 }); });
    root.append(h("div", { class: "d-cols" }, kinds.map(({ title, text, canvas, graph }) => titled(title, canvas, graph, h("p", null, text)))), h("div", { class: "srows" }, slide("Cường độ", 0, 1, .05, power, value => { power = value; draw(); })), h("p", { class: "dim" }, "Đồ thị cắt ngang bóng đèn: đường đỏ là kênh đỏ, đường xanh là kênh xanh dương."));
    draw();
  };

  // Mã PQ 10-bit theo SMPTE ST.2084.
  const pqLevel = nits => { const y = (Math.max(0, nits) / 10000) ** .1593017578125; return ((.8359375 + 18.8515625 * y) / (1 + 18.6875 * y)) ** 78.84375; }, pqCode = nits => Math.round(4 + 1015 * pqLevel(nits));
  demos["m07-12/i1"] = root => {
    const things = { skin: ["Da người", 60, "#e0ab88"], wall: ["Tường trắng", 120, "#dfe3e8"], glass: ["Cửa sổ", 400, "#8fc4ee"], lamp: ["Bóng đèn", 900, "#f2b84b"] }, state = { max: 1000 }; for (const key in things) state[key] = things[key][1];
    const stage = h("div", { class: "flat wide" }), note = out();
    const draw = () => {
      const px = n => 20 + pqLevel(n) / pqLevel(10000) * 600, tint = (color, n) => { const k = Math.min(1, pqLevel(Math.min(n, state.max)) / pqLevel(1000)); return `color-mix(in srgb, ${color} ${Math.round(k ** 1.1 * 100)}%, #050505)`; };
      stage.innerHTML = `<svg viewBox="0 0 640 232" role="img" aria-label="Thang PQ"><rect width="640" height="110" rx="6" style="fill:${tint("#dfe3e8", state.wall)}"/><path d="M60 14h110v72H60z" style="fill:${tint("#cfe6fb", state.glass)}"/><path d="M113 14h4v72h-4z" fill="#333"/><path d="M478 0h4v24h-4z" fill="#222"/><circle cx="480" cy="36" r="14" style="fill:${tint("#fff3d6", state.lamp)}"/><path d="M280 110q0-30 40-30t40 30z" fill="#2f5d55"/><ellipse cx="320" cy="56" rx="19" ry="25" style="fill:${tint("#e9b795", state.skin)}"/>
        <rect x="20" y="150" width="600" height="16" rx="3" fill="#2b2f35"/><rect x="20" y="150" width="${px(100) - 20}" height="16" rx="3" fill="#4a5a6c"/><path d="M${px(state.max)} 140V176" stroke="#e0524a" stroke-width="3"/>${[1, 10, 100, 1000, 4000].map(n => `<path d="M${px(n)} 166v6" stroke="#8b929c"/><text x="${px(n)}" y="186" font-size="12" text-anchor="middle">${n} nit</text><text x="${px(n)}" y="201" font-size="11" text-anchor="middle" fill="#8b929c">${pqCode(n)}</text>`).join("")}${Object.entries(things).map(([key, [, , color]]) => `<circle cx="${px(state[key])}" cy="158" r="8" fill="${color}" stroke="#16181b" stroke-width="2"/>`).join("")}<text x="20" y="222" font-size="12" fill="#a4abb5">Vạch đỏ là trần màn hình. Phần thang sáng màu là vùng SDR, dưới 100 nit.</text></svg>`;
      const over = Object.keys(things).filter(key => state[key] > state.max).map(key => things[key][0]);
      note.replaceChildren(h("b", null, Object.keys(things).map(key => `${things[key][0]} ${Math.round(state[key])} nit, mã ${pqCode(state[key])}`).join(" · ") + ". "), over.length ? `${over.join(" và ")} vượt trần màn hình nên bị cắt.` : state.skin > 150 ? "Da sáng hơn mức SDR, xem lâu sẽ chói. Hạ xuống dưới 100." : state.wall > 260 ? "Tường sáng quá, mắt không còn thấy bóng đèn chói nữa." : state.lamp < 200 ? "Đèn còn yếu, chưa khác bản SDR bao nhiêu." : "Hợp lý: người và tường gần như SDR, chỉ nguồn sáng vọt lên.");
    };
    root.append(h("div", { class: "d-ctl" }, h("div", null, h("span", { class: "lab" }, "Trần màn hình"), choice("Trần màn hình", [[600, "600 nit"], [1000, "1000 nit"], [4000, "4000 nit"]], 1000, value => { state.max = value; draw(); }))), stage, h("div", { class: "srows" }, Object.entries(things).map(([key, [name, start]]) => slide(name, 0, 3.7, .02, Math.log10(start), value => { state[key] = 10 ** value; draw(); }))), note);
    draw();
  };

  demos["m07-12/i2"] = root => {
    const state = { tv: 600, how: "hdr10" }, canvas = pictureCanvas("Mây sáng trên TV"), graph = h("div", { class: "flat" }), note = out(), TOP = 1000;
    const show = {
      hdr10: n => Math.min(n, state.tv),
      dolby: n => { if (state.tv >= TOP) return n; const knee = state.tv * .4; if (n <= knee) return n; const x = (n - knee) / (TOP - knee), room = state.tv - knee, slope = (TOP - knee) / room; return knee + room * (1 + slope - 1) * x / (1 + (slope - 1) * x) ; },
      hlg: n => state.tv * (n / TOP) ** ((1.2 + .42 * Math.log10(state.tv / 1000)) / 1.2)
    };
    const cloud = (x, y) => clamp01(.5 + .28 * Math.sin(x / 23 + Math.sin(y / 17) * 1.6) + .22 * Math.sin(y / 11 + x / 41) + .12 * Math.sin(x / 7 - y / 9));
    const draw = () => {
      const f = show[state.how]; let lost = 0;
      paint(canvas, (r, g, b, x, y) => { const hill = y > 104 + 8 * Math.sin(x / 30), n = hill ? 14 : 330 + 670 * cloud(x, y); if (state.how === "hdr10" && n > state.tv) lost++; const v = (f(n) / state.tv) ** (1 / 2.2); const puff = edge(cloud(x, y), .25, .8); return hill ? [v * .8, v, v * .7] : [v * (.7 + .3 * puff), v * (.85 + .15 * puff), v]; });
      const share = Math.round(lost / (SW * 104) * 100);
      graph.innerHTML = lines("Sáng vào và sáng ra", [{ f: x => x, color: "#5a616c", dash: true }, { f: x => f(x * TOP) / TOP, color: "#f2b84b" }], { marks: [[state.tv / TOP, `TV ${state.tv} nit`, "#e0524a"]] });
      note.replaceChildren(h("b", null, { hdr10: "HDR10. ", dolby: "Dolby Vision, HDR10+. ", hlg: "HLG. " }[state.how]), state.tv >= TOP ? "TV đủ sáng nên cả ba cho hình như nhau." : { hdr10: `Phần trên ${state.tv} nit bị cắt. Khoảng ${Math.min(100, share)}% mây thành mảng trắng phẳng.`, dolby: "TV đọc chỉ dẫn của từng cảnh rồi ép vùng sáng cong lại. Mây còn khối, vùng tối giữ nguyên.", hlg: "Cả thang được co theo sức TV. Mây còn khối, nhưng vùng giữa cũng tối đi và bạn không điều khiển được." }[state.how]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Chuẩn", [["hdr10", "HDR10"], ["dolby", "Dolby Vision"], ["hlg", "HLG"]], "hdr10", value => { state.how = value; draw(); }), choice("Sức sáng của TV", [[300, "300 nit"], [600, "600 nit"], [1000, "1000 nit"]], 600, value => { state.tv = value; draw(); })), h("div", { class: "duo" }, canvas, graph), note, h("p", { class: "dim" }, "Phim được chỉnh với đỉnh 1000 nit. Đường ép của Dolby Vision ở đây là mô phỏng."));
    draw();
  };

  /* ===== m08: khung hình dạng mảng RGB để nối nhiều bước xử lý ===== */
  const plate = () => { const { rgb } = scene(), data = new Float32Array(SW * SH * 3); for (let p = 0; p < SW * SH; p++) for (let c = 0; c < 3; c++) data[p * 3 + c] = rgb[p * 4 + c]; return data; };
  const mapPlate = (data, fn) => { const result = new Float32Array(data.length); for (let p = 0; p < SW * SH; p++) { const color = fn(data[p * 3], data[p * 3 + 1], data[p * 3 + 2], p % SW, (p / SW) | 0, p); for (let c = 0; c < 3; c++) result[p * 3 + c] = color[c]; } return result; };
  const showPlate = (canvas, data) => { const g = canvas.getContext("2d"), image = g.createImageData(SW, SH); for (let p = 0; p < SW * SH; p++) { for (let c = 0; c < 3; c++) image.data[p * 4 + c] = clamp01(data[p * 3 + c]) * 255; image.data[p * 4 + 3] = 255; } g.putImageData(image, 0, 0); };
  // Làm mờ hai lượt ngang dọc, lặp hai lần cho mềm.
  function blurPlate(data, radius) {
    if (radius < 1) return data;
    let source = data;
    for (const [step, count, line, lines] of [[1, SW, SW, SH], [SW, SH, 1, SW], [1, SW, SW, SH], [SW, SH, 1, SW]]) {
      const result = new Float32Array(data.length);
      for (let l = 0; l < lines; l++) for (let c = 0; c < 3; c++) {
        const at = i => (l * line + Math.min(count - 1, Math.max(0, i)) * step) * 3 + c;
        let sum = 0; for (let i = -radius; i <= radius; i++) sum += source[at(i)];
        for (let i = 0; i < count; i++) { result[at(i)] = sum / (radius * 2 + 1); sum += source[at(i + radius + 1)] - source[at(i - radius)]; }
      }
      source = result;
    }
    return source;
  }
  const tvLines = data => mapPlate(data, (r, g, b, x, y) => { const k = y % 5 < 2 ? .42 : 1.12; return [r * k, g * k, b * k]; });
  const titleOn = canvas => { const g = canvas.getContext("2d"); g.font = "700 30px sans-serif"; g.textAlign = "center"; g.fillStyle = "#fff"; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 5; g.fillText("BÃI BIỂN", 120, 122); g.shadowBlur = 0; };
  const checker = canvas => { const g = canvas.getContext("2d"); for (let y = 0; y < SH; y += 9) for (let x = 0; x < SW; x += 9) { g.fillStyle = (x + y) / 9 % 2 ? "#33373d" : "#24272b"; g.fillRect(x, y, 9, 9); } };

  /* ===== m08-01 ===== */
  demos["m08-01/i1"] = areaMap([
    ["bar", "Thanh nút trên cùng", "#59616d", "Bật tắt từng vùng. Rối quá thì vào Workspace > Layout Presets > Fusion Presets > Default."],
    ["lib", "Effects Library và Media Pool", C.sand, "Kho node và kho clip, dùng chung một chỗ. Mục Templates có mẫu dựng sẵn."],
    ["va", "Viewer trái", C.blue, "Hiện node bạn đưa vào bằng phím 1. Hay dùng để xem node đang chỉnh."],
    ["vb", "Viewer phải", C.blue, "Hiện node bạn đưa vào bằng phím 2. Lúc mới mở, nó hiện MediaOut1."],
    ["insp", "Inspector", C.rose, "Thông số của node đang chọn. Có hai panel Tools và Modifiers."],
    ["time", "Time Ruler và nút phát", C.green, "Vạch vàng là đoạn được dùng. Vạch xanh lá là khung đã tính xong, phát mượt."],
    ["tool", "Thanh công cụ", "#4f8f83", "Các node hay dùng. Bấm một nút thì node mới nằm sau node đang chọn."],
    ["node", "Node Editor", C.violet, "Nơi nối các node. Spline và Keyframes cũng mở ra ở vùng này."]
  ], 7, "fumap");

  demos["m08-01/i2"] = root => {
    const canvas = pictureCanvas("Hình tại node đang xem"), note = out();
    const base = plate(), bright = mapPlate(base, (r, g, b) => [r, g, b].map(v => (v - .45) * 1.35 + .5)), soft = blurPlate(bright, 3);
    const nodes = [
      ["MediaIn1", () => showPlate(canvas, base), "Clip gốc. Chưa node nào tác động."],
      ["Brightness1", () => showPlate(canvas, bright), "Đã tăng tương phản. Chưa mờ, chưa có chữ."],
      ["Blur1", () => showPlate(canvas, soft), "Đã tương phản và mờ. Chữ vẫn chưa có vì Merge nằm phía sau."],
      ["Merge1", () => { showPlate(canvas, soft); titleOn(canvas); }, "Chữ đã chồng lên. Chữ sắc nét vì nó vào sau Blur."],
      ["MediaOut1", () => { showPlate(canvas, soft); titleOn(canvas); }, "Kết quả cuối, đúng thứ sẽ hiện trên Timeline."],
      ["Text1", () => { checker(canvas); titleOn(canvas); }, "Chỉ có chữ trên nền trong suốt. Ô caro là chỗ không có gì."]
    ];
    const make = index => h("button", { type: "button", class: "node", onclick: () => show(index) }, nodes[index][0]);
    const buttons = nodes.map((_, index) => make(index));
    const show = index => { buttons.forEach((button, i) => { button.classList.toggle("hot", i === index); button.setAttribute("aria-pressed", String(i === index)); }); nodes[index][1](); note.replaceChildren(h("b", null, `Viewer đang xem ${nodes[index][0]}. `), nodes[index][2]); };
    root.append(h("div", { class: "nodes" }, buttons.slice(0, 5).flatMap((button, i) => [i > 0 && h("u"), button])), h("div", { class: "undernode" }, buttons[5], h("span", { class: "dim" }, "nối vào Foreground của Merge1")), canvas, note);
    show(4);
  };

  /* ===== m08-02 ===== */
  demos["m08-02/i1"] = root => {
    let first = "blur", radius = 3; const canvas = pictureCanvas("Kết quả"), row = h("div", { class: "nodes" }), note = out(), base = plate();
    const draw = () => {
      showPlate(canvas, first === "blur" ? tvLines(blurPlate(base, radius)) : blurPlate(tvLines(base), radius));
      const names = ["MediaIn1", ...(first === "blur" ? ["Blur1", "TV1"] : ["TV1", "Blur1"]), "MediaOut1"];
      row.replaceChildren(...names.flatMap((name, i) => [i > 0 && h("u"), h("div", { class: `node ${i === 1 || i === 2 ? "hot" : ""}` }, name)]).filter(Boolean));
      note.replaceChildren(h("b", null, first === "blur" ? "Mờ trước, vẽ vạch sau. " : "Vẽ vạch trước, mờ sau. "), radius < 1 ? "Độ mờ bằng 0 nên hai thứ tự cho cùng một hình." : first === "blur" ? "Nền mềm nhưng vạch vẫn sắc." : "Vạch cũng bị mờ, gần như tan mất.");
    };
    root.append(h("div", { class: "d-ctl" }, btn("Đổi chỗ Blur1 và TV1", () => { first = first === "blur" ? "tv" : "blur"; draw(); })), row, canvas, h("div", { class: "srows" }, slide("Độ mờ", 0, 6, 1, radius, v => { radius = v; draw(); })), note);
    draw();
  };

  demos["m08-02/i2"] = root => {
    const state = { swap: false, alpha: true }, note = out(), stage = h("div", { class: "mergeout" }), wide = pictureCanvas("Cảnh"), LOGO = 50;
    showPlate(wide, plate());
    const logo = h("canvas", { width: "50", height: "50" }), g = logo.getContext("2d");
    const paintLogo = () => { g.clearRect(0, 0, 50, 50); if (!state.alpha) { g.fillStyle = "#000"; g.fillRect(0, 0, 50, 50); } g.fillStyle = "#f2c230"; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 10 : 23; g.lineTo(25 + Math.cos(a) * r, 27 + Math.sin(a) * r); } g.fill(); };
    const draw = () => {
      paintLogo();
      const W = state.swap ? LOGO : SW, H = state.swap ? LOGO : SH, canvas = h("canvas", { width: String(W), height: String(H), role: "img", "aria-label": "Khung hình ra của Merge" }), c = canvas.getContext("2d");
      const layers = state.swap ? [logo, wide] : [wide, logo];
      layers.forEach(image => c.drawImage(image, (W - image.width) / 2, (H - image.height) / 2));
      canvas.style.width = `${W / SW * 100}%`; stage.replaceChildren(canvas);
      const tag = (color, name, text) => h("div", { class: "pin", style: { "--c": color } }, h("b", null, name), text);
      inputs.replaceChildren(tag("#e5943c", "Background", state.swap ? "Logo, 400x400" : "Cảnh, 1920x1080"), tag("#6fbf5a", "Foreground", state.swap ? "Cảnh, 1920x1080" : `Logo, 400x400${state.alpha ? "" : ", không có alpha"}`));
      note.replaceChildren(h("b", null, state.swap ? "Khung ra 400x400. " : "Khung ra 1920x1080. "), state.swap ? "Background là logo nên cả khung co lại. Cảnh nằm trên và che hết logo." : state.alpha ? "Logo nằm trên, chỗ trong suốt để lộ cảnh." : "Logo không có vùng trong suốt nên kéo theo cả ô đen.");
    };
    const inputs = h("div", { class: "pins" });
    root.append(h("div", { class: "d-ctl" }, btn("Đổi chỗ hai lớp", () => { state.swap = !state.swap; draw(); }), h("div", { class: "marks" }, h("button", { type: "button", class: "btn small", "aria-pressed": "true", onclick() { state.alpha = !state.alpha; this.setAttribute("aria-pressed", String(state.alpha)); draw(); } }, "Logo có alpha"))), inputs, stage, note);
    draw();
  };

  /* ===== m08-05: nền và người dẫn vẽ riêng để ghép thật ===== */
  function drawSunset(g) {
    const sky = g.createLinearGradient(0, 0, 0, 100); sky.addColorStop(0, "#3c3566"); sky.addColorStop(.6, "#d9785a"); sky.addColorStop(1, "#f6c27a");
    g.fillStyle = sky; g.fillRect(0, 0, SW, SH); g.fillStyle = "#ffe6b0"; g.beginPath(); g.arc(62, 78, 13, 0, 7); g.fill();
    g.fillStyle = "#5a3f5c"; g.beginPath(); g.moveTo(0, 96); g.lineTo(48, 62); g.lineTo(92, 92); g.lineTo(150, 56); g.lineTo(206, 90); g.lineTo(240, 74); g.lineTo(240, 135); g.lineTo(0, 135); g.fill();
    g.fillStyle = "#2f2438"; g.fillRect(0, 108, SW, 27);
  }
  function drawHost(g) {
    // Tóc con mảnh, dài ngắn khác nhau, để viền matte có chỗ khó.
    let seed = 3; const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    g.strokeStyle = "#2a1c17"; g.lineWidth = .7;
    for (let i = 0; i < 46; i++) { const a = Math.PI * (.93 + i / 45 * 1.14), long = 1 + next() * 5, bend = (next() - .5) * .35; g.beginPath(); g.moveTo(120 + Math.cos(a) * 19, 50 + Math.sin(a) * 22); g.lineTo(120 + Math.cos(a + bend) * (20 + long), 50 + Math.sin(a + bend) * (23 + long)); g.stroke(); }
    g.fillStyle = "#8d3b46"; g.beginPath(); g.moveTo(74, SH); g.quadraticCurveTo(76, 90, 120, 86); g.quadraticCurveTo(164, 90, 166, SH); g.fill();
    g.fillStyle = "#7f9c86"; g.beginPath(); g.moveTo(113, 88); g.lineTo(127, 88); g.lineTo(130, SH); g.lineTo(110, SH); g.fill();
    g.fillStyle = "#cf9874"; g.fillRect(112, 72, 16, 18); g.fillStyle = "#2a1c17"; g.beginPath(); g.ellipse(120, 50, 20, 23, 0, 0, 7); g.fill();
    g.fillStyle = "#e3ae8a"; g.beginPath(); g.ellipse(120, 57, 15, 19, 0, 0, 7); g.fill();
  }
  const layerPixels = draw => { const canvas = document.createElement("canvas"); canvas.width = SW; canvas.height = SH; const g = canvas.getContext("2d", { willReadFrequently: true }); draw(g); return g.getImageData(0, 0, SW, SH).data; };

  demos["m08-05/i1"] = root => {
    const layers = [["Nền", C.teal, true], ["Người dẫn", C.coral, true], ["Logo", C.sand, true]], canvas = pictureCanvas("Kết quả"), tree = h("div", { class: "flat wide" }), stack = h("div"), note = out();
    const draw = () => {
      const g = canvas.getContext("2d"), on = layers.map(layer => layer[2]); checker(canvas);
      if (on[0]) drawSunset(g); if (on[1]) drawHost(g);
      if (on[2]) { g.fillStyle = "#1b2a4a"; g.beginPath(); g.roundRect(14, 12, 56, 34, 5); g.fill(); g.fillStyle = "#fff"; g.font = "700 14px sans-serif"; g.textAlign = "center"; g.fillText("TIN 24H", 42, 34); }
      stack.replaceChildren(strip("Timeline ở Edit", [2, 1, 0].map(i => ({ name: `V${i + 1}`, clips: [{ id: layers[i][0], start: 0, dur: 10, color: on[i] ? layers[i][1] : "#3a3e45", cls: on[i] ? "" : "offc" }] })), 10));
      const box = (x, y, name, color, live) => `<rect x="${x}" y="${y}" width="96" height="32" rx="5" fill="${live ? color : "#30343a"}"/><text x="${x + 48}" y="${y + 21}" text-anchor="middle" font-size="13" font-weight="600" fill="${live ? "#17181a" : "#8a919b"}">${name}</text>`;
      const wire = (path, color, live) => `<path d="${path}" fill="none" stroke="${live ? color : "#454a52"}" stroke-width="3"/>`;
      tree.innerHTML = `<svg viewBox="0 0 470 170" role="img" aria-label="Cây node">${wire("M106 116H158", "#e5943c", on[0])}${wire("M206 42V100", "#6fbf5a", on[1])}${wire("M254 116H282", "#e5943c", on[0] || on[1])}${wire("M330 42V100", "#6fbf5a", on[2])}${wire("M378 116H398", "#cfd4dc", true)}
        ${box(10, 100, "MediaIn1", layers[0][1], on[0])}${box(158, 10, "MediaIn2", layers[1][1], on[1])}${box(158, 100, "Merge1", "#cfd4dc", on[1])}${box(282, 10, "MediaIn3", layers[2][1], on[2])}${box(282, 100, "Merge2", "#cfd4dc", on[2])}<rect x="398" y="100" width="66" height="32" rx="5" fill="#cfd4dc"/><text x="431" y="121" text-anchor="middle" font-size="13" font-weight="600" fill="#17181a">Out</text>
        <text x="10" y="158" font-size="12" fill="#e5943c">Cam: Background</text><text x="130" y="158" font-size="12" fill="#6fbf5a">Xanh lá: Foreground</text></svg>`;
      const off = on.filter(value => !value).length;
      note.replaceChildren(h("b", null, off ? "Đã tắt lớp. " : "Ba track, hai Merge. "), !on[0] ? "Không có nền thì chỗ trống là trong suốt, hiện thành ô caro." : off ? "Merge của lớp đó không còn gì để ghép nên hình đi thẳng qua." : "Kết quả của Merge1 thành Background của Merge2.");
    };
    root.append(h("div", { class: "marks", style: { "margin-bottom": "12px" } }, layers.map((layer, i) => h("button", { type: "button", class: "btn small", "aria-pressed": "true", onclick() { layer[2] = !layer[2]; this.setAttribute("aria-pressed", String(layer[2])); draw(); } }, `V${i + 1} ${layer[0]}`))), h("div", { class: "keyrow" }, stack, canvas), tree, note);
    draw();
  };

  demos["m08-05/i2"] = root => {
    const host = layerPixels(drawHost), back = layerPixels(drawSunset), state = { low: 0, high: 1, view: "result", spill: false }, canvas = pictureCanvas("Kết quả key"), note = out();
    // Phông sáng không đều; ánh xanh hắt lên phần rìa của người.
    let seed = 5; const shot = new Float32Array(SW * SH * 3), truth = new Float32Array(SW * SH);
    for (let p = 0; p < SW * SH; p++) {
      const x = p % SW, y = (p / SW) | 0, a = host[p * 4 + 3] / 255; truth[p] = a; seed = seed * 16807 % 2147483647;
      const light = 1 - .36 * clamp01(1 - Math.hypot(x / 100, y / 85)) - .14 * clamp01((x - 190) / 50) + (seed / 2147483647 - .5) * .05, screen = [.13 * light, .72 * light, .2 * light];
      const right = host[(p + 5) * 4 + 3] ?? 255, left = host[(p - 5) * 4 + 3] ?? 255, rim = a > .5 && (right < 128 || left < 128) ? .2 : 0;
      for (let c = 0; c < 3; c++) shot[p * 3 + c] = screen[c] * (1 - a) + (host[p * 4 + c] / 255 + (c === 1 ? rim : 0)) * a;
    }
    const draw = () => {
      let hole = 0, inside = 0, dirt = 0, outside = 0, rough = 0, edgeCount = 0;
      const data = new Float32Array(SW * SH * 3);
      for (let p = 0; p < SW * SH; p++) {
        let [r, g, b] = [shot[p * 3], shot[p * 3 + 1], shot[p * 3 + 2]];
        const raw = 1 - clamp01((g - Math.max(r, b)) / .52), a = clamp01((raw - state.low) / Math.max(.02, state.high - state.low));
        if (truth[p] > .98) { inside++; hole += 1 - a; } else if (truth[p] < .02) { outside++; dirt += a; } else { edgeCount++; if (a < .03 || a > .97) rough++; }
        if (state.view === "alpha") { data[p * 3] = data[p * 3 + 1] = data[p * 3 + 2] = a; continue; }
        if (state.view === "source") { data[p * 3] = r; data[p * 3 + 1] = g; data[p * 3 + 2] = b; continue; }
        // Trừ màu phông khỏi vùng nửa trong rồi mới ghép.
        const screen = [.13, .72, .2]; [r, g, b] = [r, g, b].map((v, c) => Math.max(0, v - screen[c] * (1 - a)));
        if (state.spill) g = Math.min(g, (r + b) / 2 * 1.02);
        [r, g, b].forEach((v, c) => { data[p * 3 + c] = v + back[p * 4 + c] / 255 * (1 - a); });
      }
      showPlate(canvas, data);
      const h1 = hole / inside * 100, d1 = dirt / outside * 100, r1 = rough / edgeCount;
      const text = d1 > 1.2 && h1 > 1.2 ? "Phông còn sót và người bị thủng. Kéo cả hai thanh lại gần nhau." : d1 > 1.2 ? "Phông còn sót màu xám. Nâng ngưỡng thấp." : h1 > 1.2 ? "Người còn chỗ nửa trong, rõ nhất ở áo giữa ngực. Hạ ngưỡng cao." : r1 > .62 ? "Đen trắng sạch, nhưng tóc và viền đã cứng. Nới hai thanh ra một chút." : "Matte dùng được: sạch mà viền còn mềm.";
      note.replaceChildren(h("b", null, text + " "), `Phông sót ${d1.toFixed(1)}%, người thủng ${h1.toFixed(1)}%.`, state.view === "result" && !state.spill ? " Viền áo còn ánh xanh, thử Khử spill." : "");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu xem", [["source", "Ảnh gốc"], ["alpha", "Alpha"], ["result", "Kết quả"]], state.view, v => { state.view = v; draw(); }), h("div", { class: "marks" }, h("button", { type: "button", class: "btn small", "aria-pressed": "false", onclick() { state.spill = !state.spill; this.setAttribute("aria-pressed", String(state.spill)); draw(); } }, "Khử spill"))), canvas,
      h("div", { class: "srows" }, slide("Ngưỡng thấp", 0, .6, .01, 0, v => { state.low = v; draw(); }), slide("Ngưỡng cao", .4, 1, .01, 1, v => { state.high = v; draw(); })), note);
    draw();
  };

  /* ===== m08-07 ===== */
  demos["m08-07/i1"] = root => {
    const state = { a: 10, b: 50, v: 1, ease: 0 }, LEN = 100, W = 620, stage = h("div", { class: "flat wide" }), note = out();
    const at = frame => {
      const { a, b, v, ease } = state, d = b - a; if (frame <= a) return 0; if (frame >= b) return v;
      const reach = .333 + .3 * ease, tilt = .333 * (1 - ease), bez = (t, p1, p2, p3) => 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3;
      let low = 0, high = 1; for (let i = 0; i < 24; i++) { const mid = (low + high) / 2; if (a + d * bez(mid, reach, 1 - reach, 1) < frame) low = mid; else high = mid; }
      return v * bez(low, tilt, 1 - tilt, 1);
    };
    const draw = () => {
      const { a, b, v, ease } = state, x = f => 20 + f / LEN * (W - 40), y = value => 222 - value * 100, d = b - a, reach = .333 + .3 * ease, tilt = .333 * (1 - ease);
      let line = ""; for (let f = 0; f <= LEN; f++) line += `${f ? "L" : "M"}${x(f).toFixed(1)} ${y(at(f)).toFixed(1)}`;
      const key = f => `<rect x="${x(f) - 3}" y="24" width="6" height="26" rx="2" class="plf"/>`, dot = (f, value) => `<rect x="${x(f) - 5}" y="${y(value) - 5}" width="10" height="10" class="plf"/>`, arm = (f1, v1, f2, v2) => `<path d="M${x(f1)} ${y(v1)}L${x(f2)} ${y(v2)}" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/><circle cx="${x(f2)}" cy="${y(v2)}" r="4" fill="#fff"/>`;
      const trail = Array.from({ length: 21 }, (_, i) => `<circle cx="${20 + at(a + d * i / 20) * (W - 60) / 1.3 + 8}" cy="262" r="8" fill="#e58a6f" fill-opacity="${i === 20 ? 1 : .32}"/>`).join("");
      stage.innerHTML = `<svg viewBox="0 0 ${W} 280" role="img" aria-label="Keyframes và Spline"><text x="20" y="15" font-size="12" fill="#a4abb5">Keyframes Editor: khi nào</text><rect x="20" y="22" width="${W - 40}" height="30" rx="4" fill="#2c4a46"/>${key(a)}${key(b)}<text x="20" y="74" font-size="12" fill="#a4abb5">Spline Editor: đi thế nào</text><rect x="20" y="82" width="${W - 40}" height="150" rx="4" fill="#16181b"/><path d="${line}" fill="none" class="pl" stroke-width="3"/>${arm(a, 0, a + d * reach, v * tilt)}${arm(b, v, b - d * reach, v * (1 - tilt))}${dot(a, 0)}${dot(b, v)}${trail}</svg>`;
      note.replaceChildren(h("b", null, `${d} khung, tới ${v.toFixed(2)}. `), ease < .1 ? "Dấu vết cách đều nhau: chuyển động đều, dừng khựng." : ease < .6 ? "Dấu vết sít lại ở hai đầu: khởi động và dừng đã mềm." : "Hai đầu rất chậm, giữa rất nhanh.", " Track phía trên chỉ cho thấy thời điểm, không thấy được độ mềm này.");
    };
    const sync = () => { if (state.b < state.a + 5) state.b = state.a + 5; draw(); };
    root.append(stage, h("div", { class: "srows" }, slide("Khung đầu", 0, 45, 1, state.a, v => { state.a = v; sync(); }), slide("Khung cuối", 50, 100, 1, state.b, v => { state.b = v; sync(); }), slide("Giá trị cuối", .2, 1.3, .05, state.v, v => { state.v = v; draw(); }), slide("Tay nắm", 0, 1, .05, 0, v => { state.ease = v; draw(); })), note);
    draw();
  };

  demos["m08-07/i2"] = root => {
    const KEY = 2, LEN = 8, W = 620; let mode = "loop", time = 3; const stage = h("div", { class: "flat wide" }), note = out();
    const smooth = t => t * t * (3 - 2 * t);
    const at = t => { if (t <= KEY) return smooth(t / KEY); const turn = Math.floor(t / KEY), rest = t / KEY - turn; return mode === "loop" ? smooth(rest) : mode === "ping" ? (turn % 2 ? 1 - smooth(rest) : smooth(rest)) : mode === "relative" ? turn + smooth(rest) : t / KEY; };
    const text = { loop: "Hết vòng thì nhảy về 0. Hợp với đèn nháy, mưa rơi, sóng radar.", ping: "Tới rồi lùi. Hợp với con lắc, nhịp thở, mũi tên nhún.", relative: "Mỗi vòng cộng tiếp vào vòng trước. Hợp với kim giây nhích từng nấc.", gradient: "Đi thẳng mãi theo độ dốc giữa hai keyframe cuối. Hợp với bánh xe quay đều." };
    const names = { loop: "Loop", ping: "Ping-Pong", relative: "Relative", gradient: "Gradient Extrapolation" };
    const draw = () => {
      const x = t => 20 + t / LEN * 430, y = v => 168 - v * 36; let first = "", rest = "", last = 0;
      for (let i = 0; i <= 400; i++) { const t = i / 400 * LEN, v = at(t); if (t <= KEY) first += `${i ? "L" : "M"}${x(t).toFixed(1)} ${y(v).toFixed(1)}`; if (t >= KEY) rest += `${rest && Math.abs(v - last) < .5 ? "L" : "M"}${x(t).toFixed(1)} ${y(v).toFixed(1)}`; last = v; }
      const angle = at(time) * 90;
      stage.innerHTML = `<svg viewBox="0 0 ${W} 190" role="img" aria-label="${names[mode]}"><rect x="20" y="10" width="430" height="168" rx="4" fill="#16181b"/><rect x="20" y="10" width="${430 * KEY / LEN}" height="168" fill="#fff" fill-opacity=".06"/><path d="${rest}" fill="none" class="pl" stroke-width="2.5" stroke-dasharray="6 4"/><path d="${first}" fill="none" class="pl" stroke-width="3.5"/><path d="M${x(time)} 10V178" stroke="#e0605a" stroke-width="2"/><circle cx="${x(time)}" cy="${y(at(time))}" r="6" fill="#fff"/><text x="28" y="26" font-size="12" fill="#a4abb5">đoạn gốc</text>
        <g transform="translate(540 94)"><circle r="58" fill="none" stroke="#9fb0c3" stroke-width="7"/><g transform="rotate(${angle})"><path d="M0 -54V54M-54 0H54" stroke="#9fb0c3" stroke-width="4"/><circle cx="0" cy="-54" r="9" fill="#e58a6f"/></g></g></svg>`;
      note.replaceChildren(h("b", null, `${names[mode]}, đang ở ${Math.round(angle)} độ. `), text[mode]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu kéo dài", [["loop", "Loop"], ["ping", "Ping-Pong"], ["relative", "Relative"], ["gradient", "Gradient"]], mode, v => { mode = v; draw(); })), stage, h("div", { class: "srows" }, slide("Thời gian", 0, 7.95, .05, time, v => { time = v; draw(); })), note);
    draw();
  };

  /* ===== m08-03, 04, 06, 08 ===== */
  // Nút phát dùng chung: step() chạy khoảng 25 lần mỗi giây, tự dừng khi rời trang.
  function player(root, step) {
    let on = false, last = 0; const tick = now => { if (!on || !root.isConnected) { on = false; return; } if (now - last > 38) { last = now; step(); } requestAnimationFrame(tick); };
    return btn("Phát", function () { on = !on; this.textContent = on ? "Dừng" : "Phát"; if (on) requestAnimationFrame(tick); });
  }

  demos["m08-03/i1"] = root => {
    const state = { src: 3840, time: 1920, way: "open" }, canvas = h("canvas", { width: "480", height: "270", class: "pic", role: "img", "aria-label": "Hình phóng to 200% trong Fusion" }), note = out(), names = { open: "Mở thẳng clip", pack: "Fusion Clip", ref: "Referenced Composition", pool: "Kéo từ Media Pool" };
    const size = w => `${w}x${w * 9 / 16}`;
    const draw = () => {
      const got = state.way === "pack" ? state.time : state.src, detail = Math.min(got, state.src) / 3840, small = document.createElement("canvas"); small.width = Math.round(480 * detail / 2); small.height = Math.round(270 * detail / 2);
      const g = small.getContext("2d"); g.scale(small.width / 480, small.height / 270); g.fillStyle = "#8fa9bd"; g.fillRect(0, 0, 480, 270); g.fillStyle = "#b9543f"; g.fillRect(60, 40, 360, 190); g.fillStyle = "#f4efe6"; g.font = "700 62px sans-serif"; g.textAlign = "center"; g.fillText("CÀ PHÊ", 240, 122); g.font = "600 25px sans-serif"; g.fillText("mở cửa 7:00 đến 22:00", 240, 172); g.font = "500 14px sans-serif"; g.fillText("Vui lòng gửi xe ở tầng hầm bên trái", 240, 205);
      const view = canvas.getContext("2d"); view.imageSmoothingQuality = "high"; view.drawImage(small, 0, 0, 480, 270);
      note.replaceChildren(h("b", null, `${names[state.way]}: trong Fusion là ${size(got)}. `), state.way !== "pack" ? "Giữ cỡ của file gốc, không phụ thuộc Timeline." : got < state.src ? "Mọi lớp bị đưa về cỡ Timeline. Chữ nhỏ đã nhòe và không lấy lại được." : got > state.src ? "Hình bị phóng lên cỡ Timeline nhưng không nét thêm." : "Timeline bằng cỡ clip nên không mất gì.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Đường vào Fusion", Object.entries(names), state.way, value => { state.way = value; draw(); })), h("div", { class: "d-ctl" }, h("div", null, h("span", { class: "lab" }, "Clip gốc"), choice("Clip gốc", [[3840, "4K"], [1920, "HD"]], state.src, value => { state.src = value; draw(); })), h("div", null, h("span", { class: "lab" }, "Timeline"), choice("Timeline", [[1920, "HD"], [3840, "4K"]], state.time, value => { state.time = value; draw(); }))), canvas, note, h("p", { class: "dim" }, "Hình là một góc nhỏ của khung, phóng to để thấy độ nét."));
    draw();
  };

  demos["m08-03/i2"] = root => {
    const state = { start: 20, trim: 0, head: 40, hold: false, loop: false, back: false }, LEN = 40, COMP = 100, HOLD = 20, lane = h("div", { class: "flat" }), view = h("div", { class: "flat" }), note = out();
    const at = f => { const len = LEN - state.trim, whole = len + (state.hold ? HOLD : 0); let t = f - state.start; if (t < 0) return null; if (state.loop) t %= whole; if (t >= whole) return null; const held = t >= len; t = Math.min(t, len - 1); return { n: state.back ? LEN - 1 - t : state.trim + t, held }; };
    const draw = () => {
      const px = f => 10 + f / COMP * 600, cells = Array.from({ length: COMP }, (_, f) => { const now = at(f); return now ? `<rect x="${px(f)}" y="28" width="6.2" height="34" style="fill:${now.held ? "#9a7bd0" : `color-mix(in srgb, #55b8a6 ${35 + now.n / LEN * 65}%, #1b1e22)`}"/>` : ""; }).join("");
      lane.innerHTML = `<svg viewBox="0 0 620 92" role="img" aria-label="Clip trên thời gian của comp"><rect x="10" y="28" width="600" height="34" rx="4" fill="#16181b"/>${cells}${[0, 20, 40, 60, 80, 100].map(f => `<text x="${px(f)}" y="82" font-size="12" text-anchor="middle" fill="#a4abb5">${f}</text>`).join("")}<path d="M${px(state.head)} 16V68" stroke="#e0524a" stroke-width="2"/></svg>`;
      const now = at(state.head), t = now ? now.n / (LEN - 1) : 0;
      view.innerHTML = `<svg viewBox="0 0 320 120" role="img" aria-label="Khung đang thấy">${now ? `<rect width="320" height="120" rx="6" fill="#33475a"/><circle cx="${40 + t * 240}" cy="${84 - Math.sin(t * Math.PI) * 50}" r="14" fill="#f2b84b"/><text x="308" y="22" font-size="14" text-anchor="end">khung ${now.n} của clip</text>` : '<rect width="320" height="120" rx="6" fill="#0b0c0e"/><text x="160" y="64" font-size="14" text-anchor="middle" fill="#8b929c">Chưa có clip ở frame này</text>'}</svg>`;
      note.replaceChildren(h("b", null, `Frame ${state.head} của comp. `), !now ? "Dời Global In hoặc bật Hold, Loop để clip phủ tới đây." : now.held ? "Clip đã hết, khung cuối đang được giữ." : state.trim ? `Trim In bỏ ${state.trim} khung đầu, nhưng clip vẫn bắt đầu ở frame ${state.start}.` : `Clip bắt đầu ở frame ${state.start} vì Global In là ${state.start}.`);
    };
    root.append(h("div", { class: "d-ctl" }, toggles([["hold", "Hold Last Frame"], ["loop", "Loop"], ["back", "Reverse"]], state, draw)), view, lane, h("div", { class: "srows" }, slide("Playhead", 0, 99, 1, state.head, value => { state.head = value; draw(); }), slide("Global In", 0, 70, 1, state.start, value => { state.start = value; draw(); }), slide("Trim In", 0, 25, 1, 0, value => { state.trim = value; draw(); })), note);
    draw();
  };

  // Người trong cảnh mẫu: da, áo và tóc.
  const personAt = (x, y, i) => ["skin", "shirt"].includes(region(x, y, i)) || (Math.hypot((x - 118) / 19, (y - 55) / 21) < 1);
  demos["m08-04/i1"] = root => {
    const state = { ch: "c", fixed: false }, canvas = pictureCanvas("Viewer"), note = out(), specks = [[30, 22, 7], [205, 30, 5], [186, 96, 8], [52, 100, 5], [228, 66, 4]];
    const alphaAt = (x, y, i) => { if (personAt(x, y, i)) return !state.fixed && Math.hypot((x - 122) / 15, (y - 116) / 9) < 1 ? .55 : 1; return !state.fixed && specks.some(([sx, sy, r]) => Math.hypot(x - sx, y - sy) < r) ? .16 : 0; };
    const draw = () => {
      paint(canvas, (r, g, b, x, y, i) => {
        const a = alphaAt(x, y, i), c = [r, g, b].map(v => v * a);
        if (state.ch === "a") return [a, a, a]; if (state.ch !== "c") { const v = c["rgb".indexOf(state.ch)]; return [v, v, v]; }
        const back = (Math.floor(x / 9) + Math.floor(y / 9)) % 2 ? .2 : .15; return c.map(v => v + back * (1 - a));
      });
      note.replaceChildren(h("b", null, { c: "Màu. ", r: "Kênh đỏ. ", g: "Kênh xanh lá. ", b: "Kênh xanh dương. ", a: "Alpha. " }[state.ch]), { c: state.fixed ? "Người đứng trên nền trong suốt." : "Nhìn qua thì ổn. Có hai lỗi đang trốn, thử bấm A.", r: "Da sáng ở kênh này vì da nhiều đỏ.", g: "Áo sáng nhất ở kênh này.", b: "Da tối ở kênh này. Với footage thật, kênh này thường nhiễu nhất.", a: state.fixed ? "Người trắng đều, nền đen hẳn. Dùng được." : "Mảng xám trên áo là lỗ, nền mới sẽ lọt qua. Đốm xám bên ngoài sẽ thành vết bẩn." }[state.ch]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Kênh", [["c", "C"], ["r", "R"], ["g", "G"], ["b", "B"], ["a", "A"]], "c", value => { state.ch = value; draw(); }), toggles([["fixed", "Sửa hai lỗi"]], state, draw)), canvas, note);
    draw();
  };

  demos["m08-04/i2"] = root => {
    const fresh = () => ({ size: 1 }), state = { on: true, pin: false, lock: false, show: false, slot: 0, away: false, slots: Array.from({ length: 6 }, fresh) }, canvas = pictureCanvas("Kết quả của node Blur"), panel = h("div", { class: "d-col", style: { "--c": C.sand } }), note = out(), base = plate();
    state.slots[1].size = 5; state.slots[2].size = 10;
    const say = (title, text) => note.replaceChildren(h("b", null, title + " "), text);
    const picture = () => showPlate(canvas, state.on ? blurPlate(base, state.slots[state.slot].size) : base);
    const press = (name, on, text, act) => btn(name, () => { act(); draw(); say(name + ".", typeof text === "function" ? text() : text); }, { "aria-pressed": String(on) });
    const draw = () => {
      const closed = state.away && !state.pin, now = state.slots[state.slot];
      panel.replaceChildren(h("h4", null, "Blur1", state.away ? h("span", { class: "dim" }, closed ? " (đã đóng)" : " (đang ghim)") : ""), ...(closed ? [h("p", null, "Bạn đang chọn Merge1 nên Inspector hiện Merge1.")] : [
        h("div", { class: "marks", style: { margin: "10px 0" } }, press(state.on ? "Đang bật" : "Đang tắt", state.on, () => state.on ? "Node chạy lại." : "Hình đi thẳng qua, thông số vẫn giữ.", () => { state.on = !state.on; }), press("Versions", state.show, "Có sáu ngăn, mỗi ngăn giữ một bộ thông số.", () => { state.show = !state.show; }), press("Pin", state.pin, () => state.pin ? "Giờ thử bấm Chọn node khác." : "Bảng sẽ đóng khi bạn chọn node khác.", () => { state.pin = !state.pin; }), press("Lock", state.lock, () => state.lock ? "Không kéo được nữa." : "Chỉnh lại được.", () => { state.lock = !state.lock; }), press("Reset", false, "Mọi thông số của ngăn này về mặc định.", () => { if (!state.lock) state.slots[state.slot] = fresh(); })),
        state.show && h("div", { class: "marks", style: { "margin-bottom": "10px" } }, state.slots.map((_, i) => btn(String(i + 1), () => { state.slot = i; draw(); say(`Version ${i + 1}.`, `Blur Size là ${state.slots[i].size}.`); }, { "aria-pressed": String(i === state.slot), "aria-label": `Version ${i + 1}` }))),
        h("label", { class: "srow" }, h("span", { class: "lab" }, "Blur Size"), h("input", { type: "range", class: "d-range", min: "0", max: "14", step: "1", value: String(now.size), disabled: state.lock, oninput() { now.size = +this.value; picture(); } }))].filter(Boolean)));
      picture();
    };
    const other = btn("Chọn node khác", function () { state.away = !state.away; this.textContent = state.away ? "Chọn lại Blur1" : "Chọn node khác"; draw(); say(state.away ? "Chọn Merge1." : "Chọn Blur1.", state.away ? (state.pin ? "Bảng của Blur1 vẫn mở vì đã ghim." : "Bảng của Blur1 đóng lại.") : "Bảng mở ra như cũ."); });
    root.append(h("div", { class: "mix" }, canvas, h("div", null, panel, h("div", { style: { "margin-top": "10px" } }, other))), note);
    draw(); say("Bấm từng nút.", "Bật Versions rồi đổi qua ngăn 2 và 3.");
  };

  demos["m08-06/i1"] = root => {
    let how = "effect"; const canvas = pictureCanvas("Kết quả"), graph = h("div", { class: "flat" }), note = out(), base = plate(), soft = blurPlate(base, 7);
    const ways = { effect: ["Effect Mask", "Blur chạy xong rồi chỉ giữ lại trong mask. Mặt mờ, phần còn lại nét."], invert: ["Effect Mask, đảo", "Tích Apply Mask Inverted. Mặt nét, xung quanh mờ."], garbage: ["Garbage Matte", "Mask thành alpha. Phần ngoài trong suốt, sẵn sàng đặt lên nền khác."] };
    const draw = () => {
      paint(canvas, (r, g, b, x, y, i) => { const m = 1 - edge(oval(x, y, 1.55), .9, 1.05), p = (y * SW + x) * 3, k = how === "invert" ? 1 - m : m; if (how === "garbage") { const back = (Math.floor(x / 9) + Math.floor(y / 9)) % 2 ? .2 : .15; return [r, g, b].map(v => v * m + back * (1 - m)); } return [r, g, b].map((v, c) => v + (soft[p + c] - v) * k); });
      const cut = how === "garbage", node = (x, y, name, hot) => `<rect x="${x}" y="${y}" width="92" height="34" rx="5" fill="#2b2f35" stroke="${hot ? "#f2b84b" : "#4a5059"}"/><text x="${x + 46}" y="${y + 21}" text-anchor="middle" font-size="12">${name}</text>`;
      graph.innerHTML = `<svg viewBox="0 0 400 140" role="img" aria-label="Sơ đồ node"><rect width="400" height="140" rx="6" fill="#16181b"/><path d="M102 47H154M246 47H298" stroke="#d9a441" stroke-width="2.5"/><path d="M200 100V70" stroke="${cut ? "#9fb0c3" : "#6aa5e0"}" stroke-width="2.5"/>${node(10, 30, "MediaIn1")}${node(154, 30, cut ? "MatteControl1" : "Blur1", 1)}${node(298, 30, "MediaOut1")}${node(154, 98, "Polygon1")}<text x="212" y="88" font-size="11" fill="${cut ? "#b8c4d0" : "#8dbbe8"}">${cut ? "cổng xám" : "cổng xanh dương"}</text></svg>`;
      note.replaceChildren(h("b", null, ways[how][0] + ". "), ways[how][1]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Cổng nối", Object.entries(ways).map(([key, [name]]) => [key, name]), how, value => { how = value; draw(); })), h("div", { class: "duo" }, canvas, graph), note);
    draw();
  };

  demos["m08-06/i2"] = root => {
    const sets = { two: ["2 đầu", [0, 60]], even: ["4 chia đều", [0, 20, 40, 60]], good: ["4 đúng chỗ", [0, 24, 36, 60]], many: ["Cứ 5 khung", Array.from({ length: 13 }, (_, i) => i * 5)] }; let pick = "two", head = 12; const stage = h("div", { class: "flat" }), graph = h("div", { class: "flat", style: { "margin-top": "10px" } }), note = out(), random = seeded(17), shaky = Array.from({ length: 61 }, () => (random() - .5) * 7);
    const real = t => 60 + 210 * edge(t, 0, 24) + 230 * edge(t, 36, 60);
    const guess = t => { const keys = sets[pick][1], val = f => real(f) + (pick === "many" && f % 60 ? shaky[f] : 0); let i = 0; while (i < keys.length - 2 && t > keys[i + 1]) i++; const slope = n => { if (n <= 0 || n >= keys.length - 1) return 0; const a = (val(keys[n]) - val(keys[n - 1])) / (keys[n] - keys[n - 1]), b = (val(keys[n + 1]) - val(keys[n])) / (keys[n + 1] - keys[n]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }, span = keys[i + 1] - keys[i], u = (t - keys[i]) / span, u2 = u * u, u3 = u2 * u; return val(keys[i]) * (2 * u3 - 3 * u2 + 1) + slope(i) * span * (u3 - 2 * u2 + u) + val(keys[i + 1]) * (3 * u2 - 2 * u3) + slope(i + 1) * span * (u3 - u2); };
    const draw = () => {
      const x = real(head), m = guess(head), worst = Math.max(...Array.from({ length: 61 }, (_, t) => Math.abs(real(t) - guess(t)))), keys = sets[pick][1];
      stage.innerHTML = `<svg viewBox="0 0 620 130" role="img" aria-label="Xe và mask"><rect width="620" height="130" rx="6" fill="#33475a"/><rect y="96" width="620" height="34" fill="#474d52"/><g transform="translate(${x} 0)"><path d="M0 88V66h16l12-18h38l12 18h16v22z" fill="#c9573f"/><path d="M31 52h14v13H23zM49 52h14l9 13H49z" fill="#cfe2ee"/><circle cx="20" cy="90" r="9" fill="#17191c"/><circle cx="74" cy="90" r="9" fill="#17191c"/></g><path transform="translate(${m} 0)" d="M-4 103V62h18L26 43h42l13 19h17v41z" fill="#f2b84b" fill-opacity=".18" stroke="#f2b84b" stroke-width="2.5"/></svg>`;
      graph.innerHTML = lines("Độ lệch của mask", [{ f: v => Math.abs(real(v * 60) - guess(v * 60)) / 105, color: "#f2b84b" }], { W: 620, H: 90, marks: [[head / 60, "", "#e0524a"]], text: keys.map(k => `<circle cx="${10 + k / 60 * 600}" cy="80" r="4" fill="#dfe3e8"/>`).join("") });
      note.replaceChildren(h("b", null, `${keys.length} keyframe, lệch nhiều nhất ${worst.toFixed(0)} px. `), { two: "Xe dừng đèn đỏ ở giữa nhưng mask vẫn trôi đều. Nhìn chỗ đường vàng cao nhất để biết phải thêm keyframe ở đâu.", even: "Khá hơn, nhưng keyframe rơi vào chỗ không có gì xảy ra.", good: "Cùng số keyframe, đặt đúng lúc xe dừng và lúc chạy lại. Khít cả đoạn.", many: "Nhiều keyframe đặt bằng tay thì mỗi cái lệch một chút. Mask rung khi phát." }[pick]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Keyframe", Object.entries(sets).map(([key, [name]]) => [key, name]), pick, value => { pick = value; draw(); }), player(root, () => { head = (head + 1) % 61; draw(); })), stage, graph, h("div", { class: "srows" }, slide("Frame", 0, 60, 1, head, value => { head = value; draw(); })), note, h("p", { class: "dim" }, "Đồ thị là độ lệch theo thời gian, chấm trắng là keyframe."));
    draw();
  };

  demos["m08-06/i3"] = root => {
    const state = { how: "sub", inv: false }, canvas = pictureCanvas("Mask ra"), note = out();
    const says = { merge: ["Merge. ", "Cộng hai vùng lại. Dùng khi ghép đầu, thân, tay thành một người."], sub: ["Subtract. ", "Mask sau khoét lỗ vào mask trước. Dùng cho khoảng hở giữa tay và hông."], mul: ["Multiply. ", "Chỉ giữ phần hai mask chồng lên nhau."] };
    const draw = () => {
      paint(canvas, (r, g, b, x, y) => { const one = 1 - edge(Math.hypot((x - 104) / 58, (y - 67) / 50), .96, 1.04), two = 1 - edge(Math.hypot((x - 150) / 36, (y - 74) / 32), .95, 1.05); let v = state.how === "merge" ? Math.max(one, two) : state.how === "sub" ? one * (1 - two) : one * two; if (state.inv) v = 1 - v; return [v, v, v]; });
      const g = canvas.getContext("2d"); g.lineWidth = 1.2; g.setLineDash([4, 3]); g.strokeStyle = "#f2b84b"; g.beginPath(); g.ellipse(104, 67, 58, 50, 0, 0, 7); g.stroke(); g.strokeStyle = "#6aa5e0"; g.beginPath(); g.ellipse(150, 74, 36, 32, 0, 0, 7); g.stroke(); g.setLineDash([]);
      note.replaceChildren(h("b", null, says[state.how][0]), says[state.how][1], state.inv ? " Invert đảo trắng thành đen." : "");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Paint Mode", [["merge", "Merge"], ["sub", "Subtract"], ["mul", "Multiply"]], state.how, value => { state.how = value; draw(); }), toggles([["inv", "Invert"]], state, draw)), canvas, note, h("p", { class: "dim" }, "Viền vàng là mask nối trước, viền xanh là mask nối sau. Trắng là phần được chọn."));
    draw();
  };

  demos["m08-08/i1"] = root => {
    const paces = { even: ["Đều", t => t], ease: ["Hãm cuối", t => 1 - (1 - t) ** 2.6], stop: ["Dừng giữa đường", t => t < .38 ? .5 * edge(t, 0, .38) : t < .62 ? .5 : .5 + .5 * edge(t, .62, 1)] }, state = { pace: "even", head: true }, FRAMES = 75; let f = 30;
    const stage = h("div", { class: "flat" }), graph = h("div", { class: "flat", style: { "margin-top": "10px" } }), note = out(), legs = [[[40, 170], [110, 10], [190, 20], [240, 100]], [[240, 100], [290, 180], [370, 190], [420, 110]], [[420, 110], [460, 40], [530, 30], [585, 60]]], dots = [];
    legs.forEach(([a, b, c, d]) => { for (let i = 0; i < 80; i++) { const u = i / 80, v = 1 - u; dots.push([0, 1].map(k => v ** 3 * a[k] + 3 * v * v * u * b[k] + 3 * v * u * u * c[k] + u ** 3 * d[k])); } }); dots.push([585, 60]);
    const far = [0]; for (let i = 1; i < dots.length; i++) far.push(far[i - 1] + Math.hypot(dots[i][0] - dots[i - 1][0], dots[i][1] - dots[i - 1][1]));
    const spot = where => { const goal = clamp01(where) * far[far.length - 1]; let i = 1; while (i < far.length - 1 && far[i] < goal) i++; const u = (goal - far[i - 1]) / (far[i] - far[i - 1]), a = dots[i - 1], b = dots[i]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI]; };
    const draw = () => {
      const pace = paces[state.pace][1], [x, y, angle] = spot(pace(f / FRAMES));
      stage.innerHTML = `<svg viewBox="0 0 620 200" role="img" aria-label="Máy bay giấy trên đường bay"><rect width="620" height="200" rx="6" fill="#2a3a48"/><path d="M${dots.map(p => p.map(v => v.toFixed(1)).join(" ")).join("L")}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>${Array.from({ length: 16 }, (_, i) => { const [dx, dy] = spot(pace(i / 15)); return `<circle cx="${dx}" cy="${dy}" r="3.5" fill="#f2b84b"/>`; }).join("")}<g transform="translate(${x} ${y}) rotate(${state.head ? angle : 0})"><path d="M24 0-18-14-9 0-18 14z" fill="#f4f6f8"/><path d="M24 0-9 0-18 14z" fill="#b9c4ce"/></g></svg>`;
      graph.innerHTML = lines("Đường Displacement", [{ f: pace, color: "#55b8a6" }], { W: 620, H: 100, marks: [[f / FRAMES, "", "#e0524a"]] });
      note.replaceChildren(h("b", null, paces[state.pace][0] + ". "), { even: "Các chấm vàng cách đều: mỗi khoảng thời gian đi một đoạn bằng nhau.", ease: "Chấm vàng dày dần về cuối: máy bay chậm lại trước khi dừng.", stop: "Đoạn nằm ngang trên đồ thị là lúc dừng. Hình đường bay không đổi." }[state.pace], state.head ? "" : " Heading đang tắt nên máy bay trượt ngang.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Nhịp", Object.entries(paces).map(([key, [name]]) => [key, name]), state.pace, value => { state.pace = value; draw(); }), toggles([["head", "Nối Heading"]], state, draw), player(root, () => { f = (f + 1) % (FRAMES + 1); draw(); })), stage, graph, h("div", { class: "srows" }, slide("Frame", 0, FRAMES, 1, f, value => { f = value; draw(); })), note, h("p", { class: "dim" }, "Đồ thị dưới là Displacement: 0 ở đáy là đầu đường, 1 ở đỉnh là cuối đường. Mỗi chấm vàng cách nhau 5 frame."));
    draw();
  };

  demos["m08-08/i2"] = root => {
    const noise = t => { const at = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5; return (v - Math.floor(v)) * 2 - 1; }, i = Math.floor(t), u = t - i; return at(i) + (at(i + 1) - at(i)) * u * u * (3 - 2 * u); };
    const kinds = { spin: ["Quay đều", "Angle", (a, b) => `time*${a}`, (t, a) => t * a, [["Nhân với", 0, 12, 1, 2]], "Mỗi frame cộng thêm bấy nhiêu độ. Không cần keyframe, dài bao nhiêu cũng chạy."], wave: ["Nhịp thở", "Size", (a, b) => `1+sin(time/${a})*${b}`, (t, a, b) => 1 + Math.sin(t / a) * b, [["Chia cho", 2, 30, 1, 8], ["Biên độ", 0, .5, .01, .15]], "Chia cho số lớn thì chậm. Biên độ là độ phập phồng."], shake: ["Perturb", "Center Y", () => "Modify With > Perturb", (t, a, b) => noise(t * a) * b, [["Speed", .02, .6, .02, .1], ["Strength", 0, 1, .05, .4]], "Đây là Modifier, không phải công thức. Giá trị rung ngẫu nhiên nhưng mượt."], late: ["Bám trễ", "Center X", a => `Transform1:GetValue("Center", time-${a}).X`, (t, a) => Math.sin((t - a) / 14), [["Trễ", 0, 24, 1, 6]], "Ô xanh lặp lại đúng chuyển động của ô vàng, muộn hơn vài frame."] };
    let kind = "spin", values = [2], f = 20; const code = h("p", { style: { font: "500 15px var(--mono)", color: "var(--fg)", "overflow-wrap": "anywhere" } }), stage = h("div", { class: "flat" }), graph = h("div", { class: "flat" }), rows = h("div", { class: "srows" }), note = out();
    const draw = () => {
      const [, name, text, fn, , say] = kinds[kind], v = fn(f, ...values), box = (x, y, angle, size, color) => `<rect x="-26" y="-26" width="52" height="52" rx="6" fill="${color}" transform="translate(${x} ${y}) rotate(${angle}) scale(${size})"/>`;
      code.textContent = `${name} = ${text(...values)}`;
      stage.innerHTML = `<svg viewBox="0 0 320 130" role="img" aria-label="Kết quả"><rect width="320" height="130" rx="6" fill="#2a3a48"/>${kind === "late" ? box(160 + v * 95, 92, 0, .6, "#6aa5e0") + box(160 + Math.sin(f / 14) * 95, 40, 0, .6, "#f2b84b") : box(160, kind === "shake" ? 65 - v * 34 : 65, kind === "spin" ? v : 0, kind === "wave" ? v : 1, "#f2b84b")}</svg>`;
      const scale = { spin: x => (x % 360) / 360, wave: x => (x - .5) , shake: x => x / 2 + .5, late: x => x / 2.2 + .5 }[kind], SPAN = 120;
      graph.innerHTML = lines("Giá trị theo thời gian", [kind === "late" && { f: x => scale(Math.sin(x * SPAN / 14)), color: "#f2b84b", dash: true }, { f: x => scale(fn(x * SPAN, ...values)), color: kind === "late" ? "#6aa5e0" : "#f2b84b" }].filter(Boolean), { W: 320, H: 130, marks: [[f / SPAN, "", "#e0524a"]] });
      note.replaceChildren(h("b", null, `Frame ${f}: ${kind === "spin" ? `${Math.round(v)} độ` : v.toFixed(2)}. `), say);
    };
    const set = key => { kind = key; const inputs = kinds[key][4]; values = inputs.map(input => input[4]); rows.replaceChildren(...inputs.map(([label, min, max, step, start], i) => slide(label, min, max, step, start, value => { values[i] = value; draw(); }))); draw(); };
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu", Object.entries(kinds).map(([key, [name]]) => [key, name]), kind, set), player(root, () => { f = (f + 1) % 120; draw(); })), code, h("div", { class: "duo", style: { "margin-top": "10px" } }, stage, graph), rows, note);
    set(kind);
  };

  /* ===== m09-01 ===== */
  demos["m09-01/i1"] = root => {
    // Tìm mẫu thật: mỗi khung so từng vị trí trong Search Area và lấy chỗ lệch ít nhất.
    const W = 200, H = 112, N = 40, HALF = 6, SIGN = { w: 46, h: 30 };
    const where = f => { const t = f / (N - 1), e = t * t * (3 - 2 * t); return [18 + e * 118, 18 + Math.sin(t * Math.PI) * 34 + t * 12]; };
    const frames = Array.from({ length: N }, (_, f) => {
      let seed = 97 + f * 7919; const next = () => (seed = seed * 16807 % 2147483647) / 2147483647, data = new Float32Array(W * H), [sx, sy] = where(f).map(Math.round);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let v = .62 - y / H * .2 + Math.sin(x / 23) * .03; const u = x - sx, w = y - sy;
        if (u >= 0 && w >= 0 && u < SIGN.w && w < SIGN.h) v = u > 10 && u < 24 && w > 9 && w < 13 ? .85 : .2;
        data[y * W + x] = clamp01(v + (next() - .5) * .07);
      }
      return data;
    });
    const spots = { corner: ["Góc nhọn", [SIGN.w, 0]], edge: ["Cạnh dài", [SIGN.w, 16]], flat: ["Mảng phẳng", [33, 20]] };
    const state = { spot: "corner", reach: 12, frame: 0 }; let path = [];
    const px = (data, x, y) => data[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
    const run = () => {
      const [ox, oy] = spots[state.spot][1], [sx, sy] = where(0).map(Math.round); let x = sx + ox, y = sy + oy; path = [[x, y]];
      const keep = []; for (let j = -HALF; j <= HALF; j++) for (let i = -HALF; i <= HALF; i++) keep.push(px(frames[0], x + i, y + j));
      for (let f = 1; f < N; f++) {
        let best = Infinity, bx = x, by = y;
        for (let dy = -state.reach; dy <= state.reach; dy++) for (let dx = -state.reach; dx <= state.reach; dx++) {
          let sum = 0, n = 0; for (let j = -HALF; j <= HALF && sum < best; j++) for (let i = -HALF; i <= HALF; i++) sum += Math.abs(px(frames[f], x + dx + i, y + dy + j) - keep[n++]);
          if (sum < best) { best = sum; bx = x + dx; by = y + dy; }
        }
        x = bx; y = by; path.push([x, y]);
      }
    };
    const canvas = h("canvas", { width: String(W * 3), height: String(H * 3), class: "pic", role: "img", "aria-label": "Tấm biển đang được bám" }), note = out(), small = document.createElement("canvas"); small.width = W; small.height = H;
    const slider = h("input", { type: "range", class: "d-range", min: "0", max: String(N - 1), step: "1", value: "0", "aria-label": "Khung hình", oninput() { state.frame = +this.value; draw(); } });
    const truth = f => { const [x, y] = where(f).map(Math.round), [ox, oy] = spots[state.spot][1]; return [x + ox, y + oy]; };
    const draw = () => {
      const f = state.frame, sg = small.getContext("2d"), image = sg.createImageData(W, H);
      frames[f].forEach((v, i) => { image.data[i * 4] = v * 215; image.data[i * 4 + 1] = v * 235; image.data[i * 4 + 2] = v * 255; image.data[i * 4 + 3] = 255; }); sg.putImageData(image, 0, 0);
      const g = canvas.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, W * 3, H * 3);
      const line = (points, color) => { g.strokeStyle = color; g.lineWidth = 3; g.beginPath(); points.forEach(([x, y]) => g.lineTo(x * 3 + 1.5, y * 3 + 1.5)); g.stroke(); };
      line(Array.from({ length: N }, (_, i) => truth(i)), "#1f7a4d"); line(path.slice(0, f + 1), "#dd3f78");
      const [x, y] = path[f], box = r => g.strokeRect((x - r) * 3, (y - r) * 3, r * 6 + 3, r * 6 + 3);
      g.lineWidth = 2; g.strokeStyle = "#d3261f"; box(HALF); g.setLineDash([6, 5]); box(HALF + state.reach); g.setLineDash([]);
      slider.value = f;
      const off = i => Math.hypot(path[i][0] - truth(i)[0], path[i][1] - truth(i)[1]), first = path.findIndex((_, i) => off(i) > 4), end = off(N - 1);
      let fast = 0; for (let i = 1; i < N; i++) { const a = truth(i), b = truth(i - 1); fast = Math.max(fast, Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); }
      note.replaceChildren(h("b", null, first < 0 ? "Bám được tới cuối. " : `Trượt từ khung ${first}. `), first < 0 ? end < 1 ? "Đường máy tìm được trùng với đường đi thật." : `Cuối đoạn chỉ lệch ${end.toFixed(0)} pixel.` : state.reach < fast ? `Tấm biển có lúc dời ${fast} pixel mỗi khung, Search Area chỉ tìm trong ${state.reach} pixel.` : state.spot === "edge" ? "Trượt dọc theo cạnh, vì chỗ nào trên cạnh cũng giống nhau." : "Vùng này không có chi tiết riêng nên máy bám theo nhiễu.");
    };
    const redo = () => { run(); state.frame = N - 1; draw(); };
    root.append(h("div", { class: "d-ctl" }, choice("Điểm bám", Object.entries(spots).map(([key, item]) => [key, item[0]]), state.spot, v => { state.spot = v; redo(); })), canvas,
      h("p", { class: "dim", style: { "margin-top": "8px" } }, "Xanh lá là đường đi thật, hồng là đường máy tìm được. Khung liền là Pattern, khung đứt là Search Area."),
      h("div", { class: "srows" }, slide("Search Area", 2, 16, 1, state.reach, v => { state.reach = v; redo(); }), h("label", { class: "srow" }, h("span", { class: "lab" }, "Khung hình"), slider)), note);
    redo();
  };

  demos["m09-01/i2"] = root => {
    let mode = "one", time = 70; const stage = h("div", { class: "flat wide" }), note = out();
    // Bốn góc biển hiệu khi máy đi vòng: chiếu một hình chữ nhật xoay quanh trục đứng.
    const quad = t => { const a = t / 100 * 1.05, roll = t / 100 * .12, zoom = 1 + t / 100 * .15; return [[-1, -.6], [1, -.6], [1, .6], [-1, .6]].map(([x, y]) => { const X = x * Math.cos(a), Z = 3.4 + x * Math.sin(a), px = X / Z * 400 * zoom, py = y / Z * 400 * zoom; return [270 + t * .9 + px * Math.cos(roll) - py * Math.sin(roll), 118 + t * .12 + px * Math.sin(roll) + py * Math.cos(roll)]; }); };
    // Phép chiếu từ hình vuông đơn vị sang bốn góc.
    const project = ([p0, p1, p2, p3]) => { const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], sx = p0[0] - p1[0] + p2[0] - p3[0], dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], sy = p0[1] - p1[1] + p2[1] - p3[1], d = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / d, k = (dx1 * sy - sx * dy1) / d; return (u, v) => { const w = g * u + k * v + 1; return [((p1[0] - p0[0] + g * p1[0]) * u + (p3[0] - p0[0] + k * p3[0]) * v + p0[0]) / w, ((p1[1] - p0[1] + g * p1[1]) * u + (p3[1] - p0[1] + k * p3[1]) * v + p0[1]) / w]; }; };
    const box = [[.14, .16], [.86, .16], [.86, .84], [.14, .84]], mark = [[.24, .4], [.56, .4], [.56, .27], [.78, .5], [.56, .73], [.56, .6], [.24, .6]];
    const first = project(quad(0)), P = [.14, .16], Q = [.86, .84];
    const draw = () => {
      const now = project(quad(time)), p0 = first(...P), q0 = first(...Q), p1 = now(...P), q1 = now(...Q);
      const move = { one: (u, v) => { const [x, y] = first(u, v); return [x + p1[0] - p0[0], y + p1[1] - p0[1]]; }, two: (u, v) => { const [x, y] = first(u, v), a = q0[0] - p0[0], b = q0[1] - p0[1], c = q1[0] - p1[0], d = q1[1] - p1[1], n = a * a + b * b, re = (c * a + d * b) / n, im = (d * a - c * b) / n, X = x - p0[0], Y = y - p0[1]; return [p1[0] + X * re - Y * im, p1[1] + X * im + Y * re]; }, planar: now }[mode];
      const poly = (points, fn) => points.map(point => fn(...point).map(v => v.toFixed(1)).join(",")).join(" "), dots = mode === "one" ? [p1] : mode === "two" ? [p1, q1] : box.map(point => now(...point));
      const miss = Math.max(...box.map(point => { const a = move(...point), b = now(...point); return Math.hypot(a[0] - b[0], a[1] - b[1]); }));
      stage.innerHTML = `<svg viewBox="0 0 620 240" role="img" aria-label="Biển hiệu và hình dán"><rect width="620" height="240" rx="6" fill="#33475a"/><rect y="196" width="620" height="44" fill="#4b5648"/><polygon points="${poly([[0, 0], [1, 0], [1, 1], [0, 1]], now)}" fill="#e9e4d6"/><polygon points="${poly(box, now)}" fill="none" stroke="#9a937f" stroke-width="2" stroke-dasharray="5 4"/><polygon points="${poly(box, move)}" fill="#2a6f8f" fill-opacity=".88"/><polygon points="${poly(mark, move)}" fill="#f3f6f8"/>${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="#1d8f5a" stroke-width="3"/>`).join("")}</svg>`;
      note.replaceChildren(h("b", null, miss < 3 ? "Dán khít. " : `Lệch tới ${miss.toFixed(0)} pixel ở góc xa. `), { one: "Một điểm chỉ cho vị trí. Hình dán đi theo nhưng không xoay, không nghiêng.", two: "Hai điểm cho thêm xoay và kích thước. Vẫn thiếu phối cảnh.", planar: "Planar Tracker biết cả bốn góc nên hình nghiêng đúng theo mặt biển." }[mode]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu track", [["one", "Một điểm"], ["two", "Hai điểm"], ["planar", "Planar"]], mode, v => { mode = v; draw(); })), stage, h("div", { class: "srows" }, slide("Thời gian", 0, 100, 1, time, v => { time = v; draw(); })), h("p", { class: "dim", style: { "margin-top": "6px" } }, "Khung đứt trên biển là chỗ hình dán phải nằm. Vòng xanh là điểm được bám."), note);
    draw();
  };

  /* ===== m09-02 đến m09-08 ===== */
  const NODE_RGB = "#d9a441", NODE_FG = "#7fbf6a", NODE_MASK = "#6aa5e0", NODE_3D = "#b495e0";
  const nodeBox = (x, y, name, hot, w = 66) => `<rect x="${x}" y="${y}" width="${w}" height="30" rx="5" fill="#2b2f35" stroke="${hot ? "#f2b84b" : "#4a5059"}"/><text x="${x + w / 2}" y="${y + 19}" text-anchor="middle" font-size="11" fill="#dfe3e8">${name}</text>`;
  const nodeWire = (d, color = NODE_RGB) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.5"/>`;
  const wiring = cards => h("div", { class: "eases", style: { "grid-template-columns": "repeat(auto-fit, minmax(240px, 1fr))" } }, cards.map(([title, art, text]) => h("div", { class: "ease-s" }, h("h4", null, title), h("div", { class: "flat", html: `<svg viewBox="0 0 300 120" role="img" aria-label="${title}"><rect width="300" height="120" rx="6" fill="#16181b"/>${art}</svg>` }), h("p", null, text))));

  demos["m09-02/i1"] = root => {
    const spots = { near: ["Sát bên trái", -14, 0], high: ["Cao hơn", -10, -34], ground: ["Dưới đất", -30, 58], time: ["Frame khác", 0, 0] }, canvas = pictureCanvas("Bầu trời có cột đèn"), note = out(); let pick = null;
    const wave = (x, y) => .035 * Math.sin(x / 9 + Math.sin(y / 7) * 2) + .025 * Math.sin(y / 5 - x / 17), clean = (x, y) => { if (y > 104) { const grit = .03 * Math.sin(x * 1.7 + y * 2.3) * Math.sin(x * .9 - y * 1.1); return [.42 + grit, .36 + grit, .28 + grit]; } const t = y / 104, s = x / SW, puff = wave(x, y) * 1.6; return [.22 + t * .52 + s * .1 + puff, .42 + t * .34 + s * .06 + puff, .72 + t * .12 + puff]; };
    const pole = (x, y) => (Math.abs(x - 120) < 4 && y > 18 && y < 112) || Math.hypot(x - 120, y - 18) < 9;
    const draw = () => {
      let gap = 0, count = 0;
      paint(canvas, (r, g, b, x, y) => { const real = clean(x, y), on = Math.abs(x - 120) < 8 && y > 6 && y < 113 && (Math.abs(x - 120) < 7 || Math.hypot(x - 120, y - 18) < 12); if (!pick) return pole(x, y) ? [.16, .17, .2] : real; if (!on) return real; const [, dx, dy] = spots[pick], got = clean(x + dx, Math.min(134, Math.max(0, y + dy))); gap += Math.hypot(...got.map((v, c) => v - real[c])); count++; return got; });
      if (pick && pick !== "time") { const g = canvas.getContext("2d"), [, dx, dy] = spots[pick]; g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.beginPath(); g.arc(120 + dx, 60 + dy, 6, 0, 7); g.moveTo(116 + dx, 56 + dy); g.lineTo(124 + dx, 64 + dy); g.moveTo(124 + dx, 56 + dy); g.lineTo(116 + dx, 64 + dy); g.stroke(); }
      const score = pick ? Math.round(gap / count * 400) : 0;
      note.replaceChildren(h("b", null, pick ? `${spots[pick][0]}. Độ lộ ${score}. ` : "Cần xóa cột đèn. "), { null: "Bấm chọn nguồn clone ở trên.", near: "Cùng độ cao nên gần đúng màu trời, chỉ còn một vệt rất mờ.", high: "Trời phía trên đậm hơn nên hiện một vệt xanh.", ground: "Phần dưới lấy trúng đất. Nguồn phải cùng loại bề mặt.", time: "Nền thật ở frame cột chưa vào khung. Trùng khít từng điểm." }[pick]);
    };
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, Object.entries(spots).map(([key, [name]]) => btn(name, () => { pick = key; draw(); })), btn("Làm lại", () => { pick = null; draw(); }))), canvas, note);
    draw();
  };

  demos["m09-02/i2"] = root => {
    let how = "each", f = 0; const LEN = 90, canvas = h("canvas", { width: "480", height: "200", class: "pic", role: "img", "aria-label": "Tường gạch có vết bẩn" }), note = out(), random = seeded(31), jit = Array.from({ length: LEN }, () => [random() * 6 - 3, random() * 6 - 3, random() * .22 - .11, random() * 5]);
    const says = { raw: ["Hình gốc. ", "Vết bẩn dính trên tường, máy quay trôi."], each: ["Tô từng frame. ", "Mỗi frame tô hơi khác nhau nên chỗ sửa lăn tăn."], stuck: ["Một nét, quên track. ", "Nét đứng yên trên màn hình, vết bẩn trôi ra khỏi chỗ che."], plate: ["Clean plate có track. ", "Một miếng vá duy nhất, dính theo tường. Không thấy gì."] };
    const draw = () => {
      const g = canvas.getContext("2d"), dx = Math.sin(f / LEN * 6.28) * 46, dy = Math.sin(f / LEN * 12.56) * 9, brick = (x0, y0, x1, y1, shade, ox, oy) => { g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.translate(ox, oy); for (let row = -2; row < 12; row++) for (let col = -3; col < 13; col++) { const tone = 1 + shade + ((row * 7 + col * 13) % 5 - 2) * .035; g.fillStyle = `rgb(${156 * tone},${92 * tone},${70 * tone})`; g.fillRect(col * 48 + (row % 2 ? 24 : 0) + 1.5, row * 22 + 1.5, 45, 19); } g.restore(); };
      g.fillStyle = "#b9ada0"; g.fillRect(0, 0, 480, 200); brick(0, 0, 480, 200, 0, dx, dy);
      const sx = 236 + dx, sy = 98 + dy; g.fillStyle = "#1f2a20"; g.beginPath(); g.ellipse(sx, sy, 24, 17, .3, 0, 7); g.ellipse(sx + 17, sy + 11, 11, 9, 0, 0, 7); g.fill();
      if (how === "each") { const [a, b, s, w] = jit[f]; g.fillStyle = "#b9ada0"; g.fillRect(sx - 33 - w, sy - 24, 72 + w, 52); brick(sx - 33 - w, sy - 24, sx + 39, sy + 28, s, dx + a, dy + b); }
      if (how === "stuck") { g.fillStyle = "#b9ada0"; g.fillRect(203, 74, 72, 52); brick(203, 74, 275, 126, 0, 0, 0); }
      if (how === "plate") { g.fillStyle = "#b9ada0"; g.fillRect(sx - 33, sy - 24, 72, 52); brick(sx - 33, sy - 24, sx + 39, sy + 28, 0, dx, dy); }
      note.replaceChildren(h("b", null, says[how][0]), says[how][1]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Cách che", [["raw", "Gốc"], ["each", "Từng frame"], ["stuck", "Quên track"], ["plate", "Clean plate"]], how, value => { how = value; draw(); }), player(root, () => { f = (f + 1) % LEN; draw(); })), canvas, h("div", { class: "srows" }, slide("Frame", 0, LEN - 1, 1, 0, value => { f = value; draw(); })), note);
    draw();
  };

  demos["m09-03/i1"] = root => {
    const state = { kind: "pre", times: false, lift: false, divide: false, back: "light" }, canvas = pictureCanvas("Viền phóng to"), note = out(), INK = [.86, .36, .24], backs = { light: [.86, .87, .9], dark: [.1, .11, .14] };
    const merge = (a, bg) => INK.map((ink, c) => { let v = state.kind === "pre" ? ink * a : ink; if (state.times) v *= a; if (state.lift) v = state.divide ? (a > .001 ? v / a + .22 : 0) * a : v + .22; return v + bg[c] * (1 - a); });
    const draw = () => {
      const bg = backs[state.back]; paint(canvas, (r, g, b, x, y) => merge(1 - edge(Math.hypot(x - 30, y - 67), 88, 122), bg));
      const good = INK.map((ink, c) => (ink + (state.lift ? .22 : 0)) * .5 + bg[c] * .5), got = merge(.5, bg), gap = luma(...got) - luma(...good), spill = state.lift && !state.divide, multiplied = (state.kind === "pre" ? 1 : 0) + (state.times ? 1 : 0);
      note.replaceChildren(h("b", null, spill ? "Nền sáng lên theo. " : gap > .04 ? "Viền sáng. " : gap < -.04 ? "Viền tối. " : "Viền sạch. "), spill ? "Brightness cộng thêm vào cả vùng trong suốt. Bật Pre-Divide/Post-Multiply." : multiplied === 1 ? "RGB được nhân với alpha đúng một lần." : multiplied === 0 ? "RGB chưa nhân nên phần đáng lẽ trong suốt vẫn được cộng vào nền. Thêm Alpha Multiply." : "RGB bị nhân hai lần. Bỏ Alpha Multiply.", h("br"), h("span", { class: "dim" }, `Kênh đỏ ở điểm alpha 0.5: ra ${got[0].toFixed(2)}, đúng phải là ${good[0].toFixed(2)}.`));
    };
    root.append(h("div", { class: "d-ctl" }, choice("Hình vào", [["pre", "Premultiplied"], ["raw", "Straight"]], state.kind, value => { state.kind = value; draw(); }), choice("Nền", [["light", "Nền sáng"], ["dark", "Nền tối"]], state.back, value => { state.back = value; draw(); })), h("div", { style: { "margin-bottom": "12px" } }, toggles([["times", "Alpha Multiply"], ["lift", "Tăng Brightness"], ["divide", "Pre-Divide/Post-Multiply"]], state, draw)), canvas, note);
    draw();
  };

  demos["m09-03/i2"] = root => {
    let view = "rgb", focus = 4.2; const canvas = pictureCanvas("Bản render 3D"), note = out(), rows = h("div", { class: "srows" }), balls = [[-1.25, 0, 4.2, .85, [.83, .32, .22]], [.55, -.1, 6.6, .75, [.25, .55, .72]], [2.5, .1, 10.5, .95, [.85, .68, .25]]];
    const N = SW * SH, rgb = new Float32Array(N * 3), z = new Float32Array(N), ids = new Uint8Array(N), nor = new Float32Array(N * 3), sun = [-.5, .72, -.48];
    for (let p = 0; p < N; p++) {
      const x = (p % SW - 120) / 120, y = -(((p / SW) | 0) - 60) / 120, len = Math.hypot(x, y, 1.15), d = [x / len, y / len, 1.15 / len]; let best = 1e9, who = 0, n = [0, 0, -1], base = null;
      if (d[1] < -.02) { best = -.85 / d[1]; n = [0, 1, 0]; const wx = d[0] * best, wz = d[2] * best; base = (Math.floor(wx) + Math.floor(wz)) % 2 ? [.42, .43, .46] : [.52, .53, .56]; who = 4; if (best > 26) { best = 1e9; who = 0; } }
      balls.forEach(([bx, by, bz, r, color], i) => { const b = d[0] * bx + d[1] * by + d[2] * bz, q = b * b - (bx * bx + by * by + bz * bz - r * r); if (q > 0) { const t = b - Math.sqrt(q); if (t > 0 && t < best) { best = t; who = i + 1; base = color; n = [(d[0] * t - bx) / r, (d[1] * t - by) / r, (d[2] * t - bz) / r]; } } });
      let c = [.13, .15, .2]; if (who) { const point = d.map(v => v * best), lit = Math.max(0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]); let shade = 1; if (who === 4) balls.forEach(([bx, , bz, r]) => { const s = (0.85 + 0) / sun[1]; const gap = Math.hypot(point[0] - bx + sun[0] * s * .9, (point[2] - bz + sun[2] * s * .9)); shade = Math.min(shade, .35 + .65 * edge(gap, r * .75, r * 1.25)); }); const fade = clamp01(1 - best / 40); c = base.map((v, k) => (v * (.28 + .8 * lit * shade)) * fade + [.13, .15, .2][k] * (1 - fade)); }
      for (let k = 0; k < 3; k++) { rgb[p * 3 + k] = c[k]; nor[p * 3 + k] = n[k]; } z[p] = who ? best : 40; ids[p] = who;
    }
    const softs = [0, 1, 2, 4, 6].map(r => (r ? blurPlate(rgb, r) : rgb));
    const says = { rgb: "Bản render thường. Kéo thanh Lấy nét: dùng Z để làm mờ mà không render lại.", a: "Trắng là có vật, đen là trống.", z: "Gần thì sáng, xa thì tối. Depth Blur và Fog đọc kênh này.", id: "Mỗi vật một số, ở đây tô mỗi số một màu. Bấm lấy mask từng quả cầu không cần khoanh.", n: "Màu cho biết bề mặt quay về hướng nào. Dùng để chiếu sáng lại." };
    const draw = () => {
      paint(canvas, (r, g, b, x, y, i) => { const p = i / 4; if (view === "a") { const v = ids[p] ? 1 : 0; return [v, v, v]; } if (view === "z") { const v = clamp01(1.15 - z[p] / 13); return [v, v, v]; } if (view === "id") return [[0, 0, 0], [.9, .3, .25], [.3, .7, .95], [.95, .8, .3], [.35, .35, .4]][ids[p]]; if (view === "n") return [0, 1, 2].map(k => (ids[p] ? nor[p * 3 + k] * (k === 2 ? -.5 : .5) + .5 : 0)); const amount = Math.min(3.99, Math.abs(1 / focus - 1 / z[p]) * 26), at = amount | 0, u = amount - at; return [0, 1, 2].map(k => softs[at][p * 3 + k] * (1 - u) + softs[at + 1][p * 3 + k] * u); });
      rows.style.display = view === "rgb" ? "" : "none"; note.replaceChildren(h("b", null, { rgb: "Màu. ", a: "Alpha. ", z: "Z-Depth. ", id: "Object ID. ", n: "Normals. " }[view]), says[view]);
    };
    rows.append(slide("Lấy nét", 3.4, 14, .1, focus, value => { focus = value; draw(); }));
    root.append(h("div", { class: "d-ctl" }, choice("Kênh", [["rgb", "Màu"], ["a", "Alpha"], ["z", "Z-Depth"], ["id", "Object ID"], ["n", "Normals"]], view, value => { view = value; draw(); })), canvas, rows, note);
    draw();
  };

  demos["m09-04/i1"] = root => {
    const sizes = { uhd: ["4K", 3840, 2160], hd: ["HD", 1920, 1080], small: ["720p", 1280, 720], tall: ["Dọc", 1080, 1920] }, state = { a: "small", b: "uhd", flip: false }, stage = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const back = sizes[state.flip ? state.b : state.a], front = sizes[state.flip ? state.a : state.b], colors = state.flip ? ["#6aa5e0", "#d9a441"] : ["#d9a441", "#6aa5e0"], K = 250 / Math.max(2160, back[2], front[2]), at = ([, w, t]) => [310 - w * K / 2, 135 - t * K / 2, w * K, t * K], [bx, by, bw, bh] = at(back), [fx, fy, fw, fh] = at(front), over = front[1] > back[1] || front[2] > back[2];
      stage.innerHTML = `<svg viewBox="0 0 620 270" role="img" aria-label="Khung ra của Merge"><defs><pattern id="cutoff" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#1b1e22"/><path d="M0 0V8" stroke="${colors[1]}" stroke-width="3"/></pattern><clipPath id="outframe"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}"/></clipPath></defs><rect width="620" height="270" rx="6" fill="#16181b"/><rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="url(#cutoff)" opacity=".55"/><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${colors[0]}"/><g clip-path="url(#outframe)"><rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="${colors[1]}" opacity=".85"/></g><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="none" stroke="#fff" stroke-width="2.5"/></svg>`;
      note.replaceChildren(h("b", null, `Merge ra ${back[1]}x${back[2]}. `), `Hình ${state.flip ? "B" : "A"} ở cổng nền nên nó quyết định. `, over ? "Phần gạch chéo của hình trước nằm ngoài khung, nhưng vẫn dời vào được." : "Hình trước nằm gọn trong khung.");
    };
    const options = Object.entries(sizes).map(([key, [name]]) => [key, name]);
    root.append(h("div", { class: "d-ctl" }, h("div", null, h("span", { class: "lab" }, "Hình A"), choice("Hình A", options, state.a, value => { state.a = value; draw(); })), h("div", null, h("span", { class: "lab" }, "Hình B"), choice("Hình B", options, state.b, value => { state.b = value; draw(); })), btn("Đổi hai cổng", () => { state.flip = !state.flip; draw(); })), stage, note, h("p", { class: "dim" }, "Vàng là hình A, xanh là hình B, viền trắng là khung ra."));
    draw();
  };

  demos["m09-04/i2"] = root => {
    let gain = .12; const strips = [["8-bit: làm tròn sau mỗi bước", v => Math.round(Math.min(255, Math.round(Math.min(255, Math.round(v * 255) * gain))) / gain) / 255], ["32-bit float", v => v * gain / gain]].map(([title, fn]) => ({ title, fn, canvas: h("canvas", { width: "600", height: "70", class: "pic", style: { "max-width": "none" }, role: "img", "aria-label": title }) })), note = out();
    const draw = () => {
      strips.forEach(({ fn, canvas }) => { const g = canvas.getContext("2d"); for (let x = 0; x < 600; x++) { const v = x / 599, c = [.12 + v * .55, .28 + v * .52, .5 + v * .45].map(n => clamp01(fn(n)) * 255); g.fillStyle = `rgb(${c})`; g.fillRect(x, 0, 1, 70); } });
      note.replaceChildren(h("b", null, `Nhân ${gain.toFixed(2)} rồi chia lại ${gain.toFixed(2)}. `), gain < .35 ? `Ở 8-bit chỉ còn khoảng ${Math.round(255 * gain)} bậc nên trời thành sọc.` : gain > 1.15 ? "Ở 8-bit phần vượt trắng bị cắt trước khi chia lại, vùng sáng thành mảng phẳng." : "Chỉnh nhẹ thì hai bên gần như nhau.", " Float trả lại đúng hình cũ.");
    };
    root.append(...strips.map(({ title, canvas }) => h("div", { style: { "margin-bottom": "10px" } }, titled(title, canvas))), h("div", { class: "srows" }, slide("Gain", .04, 2.2, .02, gain, value => { gain = value; draw(); })), note);
    draw();
  };

  demos["m09-04/i3"] = root => {
    let radius = 5; const left = pictureCanvas("Làm mờ trên Rec.709"), right = pictureCanvas("Làm mờ ở linear"), base = new Float32Array(SW * SH * 3), lamps = [[40, 38, 3, [1, .9, .7]], [74, 52, 2, [1, .85, .6]], [102, 60, 2, [1, .85, .6]], [150, 30, 4, [.85, .95, 1]], [196, 58, 3, [1, .35, .25]], [214, 72, 2, [1, .35, .25]], [128, 88, 2, [1, .9, .7]]];
    for (let p = 0; p < SW * SH; p++) { const x = p % SW, y = (p / SW) | 0; let c = y < 78 ? [.06, .07, .11] : [.045, .045, .055]; if (x > 160 && x < 236 && y > 44 && y < 100) c = [.1, .1, .12]; for (const [lx, ly, r, color] of lamps) if (Math.hypot(x - lx, y - ly) <= r) c = color; for (let k = 0; k < 3; k++) base[p * 3 + k] = c[k]; }
    const lin = base.map(v => v ** 2.4), soft = plate => { const part = Math.max(1, Math.round(radius * .55)); return radius < 2 ? plate : blurPlate(blurPlate(blurPlate(plate, part), part), part); }, note = out(), draw = () => { showPlate(left, soft(base)); showPlate(right, soft(lin).map(v => v ** (1 / 2.4))); note.replaceChildren(h("b", null, radius < 2 ? "Hình gốc. " : "Cùng một mức mờ. "), radius < 2 ? "Kéo thanh Blur." : "Bên trái đèn tắt dần thành vệt xám. Bên phải đèn nở ra mà vẫn sáng, giống ống kính thật."); };
    root.append(h("div", { class: "duo" }, titled("Tính thẳng trên Rec.709", left), titled("Đổi sang linear, tính, đổi lại", right)), h("div", { class: "srows" }, slide("Blur", 1, 14, 1, radius, value => { radius = value; draw(); })), note);
    draw();
  };

  demos["m09-05/i1"] = root => {
    const state = { side: .6, push: 0, gap: 1 }, eye = h("div", { class: "flat" }), top = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const near = 3.4, mid = 5, far = 5 + 9 * state.gap, F = 150, put = (z, art, size) => { const k = F / (z - state.push); return `<g transform="translate(${160 - state.side * k} 100) scale(${k * size / 100})">${art}</g>`; };
      eye.innerHTML = `<svg viewBox="0 0 320 180" role="img" aria-label="Nhìn qua máy quay"><defs><clipPath id="camview"><rect width="320" height="180" rx="6"/></clipPath></defs><g clip-path="url(#camview)"><rect width="320" height="180" fill="#8fb4d3"/>${put(far, '<circle cx="170" cy="-120" r="36" fill="#fbe6ae"/><path d="M-900 60-520-120-300-10-110-170 130 20 330-130 620 10 900-80V700H-900z" fill="#5f7c8d"/>', far / 5)}${put(mid, '<rect x="-900" y="96" width="1800" height="600" fill="#a98f63"/><text x="70" y="92" text-anchor="middle" font-size="92" font-weight="700" fill="#fff">HÀ GIANG</text>', 1)}${put(near, '<path d="M-190 300V120q-60-20-40-80 10-50 60-40 20-50 70-20 50 10 30 70-10 60-90 70v180z" fill="#2f4a35"/><path d="M190 300q-20-190 26-230 40 60 24 230z" fill="#2f4a35"/>', 1)}</g></svg>`;
      const tz = z => 168 - z * 10.4, tx = x => 160 + x * 26, bar = (z, half, color, name) => `<path d="M${tx(-half)} ${tz(z)}H${tx(half)}" stroke="${color}" stroke-width="5"/><text x="${tx(half) + 6}" y="${tz(z) + 4}" font-size="11">${name}</text>`;
      top.innerHTML = `<svg viewBox="0 0 320 180" role="img" aria-label="Nhìn từ trên xuống"><rect width="320" height="180" rx="6" fill="#16181b"/><path d="M${tx(state.side)} ${tz(state.push)}l${-(15 - state.push) * 26 * 1.05} ${-(15 - state.push) * 10.4}h${(15 - state.push) * 52 * 1.05}z" fill="#fff" fill-opacity=".05"/>${bar(far, 3.6, "#7f9fb3", "núi")}${bar(mid, 2.4, "#f4f6f8", "chữ")}${bar(near, 1.6, "#5f9a6d", "cây")}<path d="M${tx(state.side) - 8} ${tz(state.push) + 9}h16l-8-13z" fill="#e0524a"/></svg>`;
      note.replaceChildren(h("b", null, state.gap < .15 ? "Ba lớp gần như chung một chỗ. " : "Lớp gần trượt nhanh, lớp xa trượt chậm. "), state.gap < .15 ? "Núi trượt cùng chữ nên hình trông phẳng." : "Cây che chữ, chữ che núi vì vị trí thật của chúng, không phải vì thứ tự dây nối.");
    };
    root.append(h("div", { class: "duo" }, titled("Qua máy quay", eye), titled("Nhìn từ trên xuống", top)), h("div", { class: "srows" }, slide("Máy ngang", -1.4, 1.4, .02, state.side, value => { state.side = value; draw(); }), slide("Máy tiến", -.6, 1.4, .02, 0, value => { state.push = value; draw(); }), slide("Đẩy núi xa", 0, 1, .02, 1, value => { state.gap = value; draw(); })), note);
    draw();
  };

  demos["m09-05/i2"] = root => {
    const kinds = { chalk: ["Phấn", .0, 10, 0, 1], rubber: ["Cao su", .22, 5, 0, .8], plastic: ["Nhựa", .75, 90, 0, 1], metal: ["Kim loại", 1.1, 26, 1, .35] }, state = { kind: "plastic", spec: .75, exp: 90, sun: -35 }, canvas = pictureCanvas("Quả cầu"), rows = h("div", { class: "srows" }), note = out(), INK = [.85, .5, .16];
    const says = { chalk: "Không có đốm sáng: bề mặt nhám hút hết ánh sáng.", rubber: "Đốm rộng và mờ.", plastic: "Đốm nhỏ, sắc và màu trắng.", metal: "Đốm mang màu của chính nó, phần còn lại tối." };
    const draw = () => {
      const [, , , tint, body] = kinds[state.kind], a = state.sun * Math.PI / 180, L = [Math.sin(a) * .8, .55, Math.cos(a) * .8], ln = Math.hypot(...L), l = L.map(v => v / ln), H = [l[0], l[1], l[2] + 1], hn = Math.hypot(...H), half = H.map(v => v / hn);
      paint(canvas, (r, g, b, x, y) => { const u = (x - 120) / 54, v = -(y - 66) / 54, q = u * u + v * v, floor = y > 104 ? .17 : .1, ground = floor * (y > 104 ? 1 - .6 * Math.exp(-(((x - 120 + l[0] * 40) / 46) ** 2) - ((y - 121) / 7) ** 2) : 1); if (q > 1.02) return [ground, ground * 1.03, ground * 1.12]; const n = [u, v, Math.sqrt(Math.max(0, 1 - q))], lit = Math.max(0, n[0] * l[0] + n[1] * l[1] + n[2] * l[2]), shine = Math.max(0, n[0] * half[0] + n[1] * half[1] + n[2] * half[2]) ** state.exp * state.spec, cover = 1 - edge(q, .97, 1.02); return INK.map((ink, c) => { const lum = (ink ** 2.2 * body * (.09 + .9 * lit) + shine * (tint ? ink ** 1.1 : 1)) ** (1 / 2.2); return lum * cover + ground * (1 - cover); }); });
      note.replaceChildren(h("b", null, kinds[state.kind][0] + ". "), says[state.kind]);
    };
    const sliders = () => rows.replaceChildren(slide("Specular", 0, 1.5, .01, state.spec, value => { state.spec = value; draw(); }), slide("Exponent", 2, 160, 1, state.exp, value => { state.exp = value; draw(); }), slide("Góc đèn", -80, 80, 1, state.sun, value => { state.sun = value; draw(); }));
    root.append(h("div", { class: "d-ctl" }, choice("Chất liệu", Object.entries(kinds).map(([key, [name]]) => [key, name]), state.kind, key => { state.kind = key; [, state.spec, state.exp] = kinds[key]; sliders(); draw(); })), canvas, rows, note);
    sliders(); draw();
  };

  demos["m09-06/i1"] = root => {
    const state = { how: "slide", t: .7 }, stage = h("div", { class: "flat" }), note = out(), things = [["Cột đèn", 2.2, 250, "#c9573f"], ["Nhà", 6, 400, "#d9a441"], ["Núi", 40, 520, "#8fb4d3"]];
    const draw = () => {
      const moves = things.map(([, z]) => state.how === "slide" ? -state.t * 330 / z : state.how === "pan" ? -state.t * 90 : 0), at = i => things[i][2] + moves[i];
      stage.innerHTML = `<svg viewBox="0 0 620 230" role="img" aria-label="Cảnh khi máy quay chuyển động"><rect width="620" height="230" rx="6" fill="#33475a"/><path transform="translate(${moves[2]} 0)" d="M-300 160L-60 80 60 130 220 60 400 140 520 74 700 150 900 90V230H-300z" fill="#4f6a7c"/><rect y="160" width="620" height="70" fill="#5b5747"/><g transform="translate(${at(1) - 45} 0)"><path d="M0 172V112h90v60z" fill="#a37a4b"/><path d="M-8 114L45 82l53 32z" fill="#7d5133"/><path d="M36 172v-32h18v32z" fill="#4c3423"/></g><g transform="translate(${at(0)} 0)"><path d="M-5 220V52h10v168z" fill="#23272c"/><path d="M-20 52h40l-8-16h-24z" fill="#23272c"/></g>${things.map(([name, , x, color], i) => { const y = [206, 186, 66][i]; return `<path d="M${x} ${y}H${x + moves[i]}" stroke="${color}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="4" fill="${color}"/><path d="M${x + moves[i] - 9} ${y}l11-6v12z" fill="${color}" ${Math.abs(moves[i]) < 3 ? 'opacity="0"' : ""}/><text x="${x + 8}" y="${y - 7}" font-size="12">${name}: ${Math.round(Math.abs(moves[i]))} px</text>`; }).join("")}</svg>`;
      note.replaceChildren(h("b", null, { slide: "Tính được. ", pan: "Không tính được. ", still: "Không tính được. " }[state.how]), { slide: "Vật gần trượt xa hơn vật ở xa. Từ chênh lệch đó suy ra được khoảng cách.", pan: "Mọi thứ trượt bằng nhau, không biết cái nào gần cái nào xa. Dùng Tracker hoặc PlanarTracker.", still: "Không có gì trượt. Dùng một Camera3D đứng yên tự đặt." }[state.how]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Máy quay", [["slide", "Trượt ngang"], ["pan", "Xoay trên chân máy"], ["still", "Đứng yên"]], state.how, value => { state.how = value; draw(); })), stage, h("div", { class: "srows" }, slide("Di chuyển", 0, 1, .01, state.t, value => { state.t = value; draw(); })), note);
    draw();
  };

  demos["m09-06/i2"] = root => {
    const random = seeded(77), spots = []; const add = (count, x0, x1, y0, y1, low, high, why) => { for (let i = 0; i < count; i++) spots.push({ x: x0 + random() * (x1 - x0), y: y0 + random() * (y1 - y0), e: low + random() * (high - low), why, gone: false }); };
    add(11, 30, 210, 60, 158, .2, .7, "nhà"); add(9, 20, 600, 186, 224, .2, .8, "mặt đường"); add(4, 236, 330, 150, 176, .3, 1.1, "vỉa hè"); add(6, 392, 430, 96, 186, 3.2, 6.5, "người đi bộ"); add(4, 88, 146, 82, 116, 2.4, 4.4, "kính phản chiếu"); add(4, 300, 580, 18, 60, 1.6, 3.6, "mây"); add(2, 211, 214, 100, 130, 2, 3, "góc giả ở mép nhà");
    let result = null; const stage = h("div", { class: "flat" }), note = out(), tint = e => e < .9 ? "#6fcf6a" : e < 1.7 ? "#ecd24b" : e < 3 ? "#ee9a3c" : "#ef5148", live = () => spots.filter(s => !s.gone);
    const solve = () => { const kept = live(); if (kept.length < 8) { result = null; note.replaceChildren(h("b", null, `Chỉ còn ${kept.length} điểm. `), "Dưới 8 điểm thì không tính được. Bấm Làm lại."); draw(); return; } const mean = kept.reduce((sum, s) => sum + s.e, 0) / kept.length, thin = kept.length < 20 ? (20 - kept.length) * .13 : 0; result = mean * .95 + thin; draw(); note.replaceChildren(h("b", null, `Average Solve Error: ${result.toFixed(2)}. `), result < 1 ? `Đạt, còn ${kept.length} điểm.` : thin > .2 ? "Xóa quá tay nên thiếu dữ liệu, sai số tăng lại." : kept.some(s => s.e > 3) ? "Còn điểm đỏ. Xem chúng nằm trên vật gì rồi xóa." : "Xóa tiếp vài điểm cam."); };
    const draw = () => {
      stage.innerHTML = `<svg viewBox="0 0 620 240" role="group" aria-label="Các điểm track trên cảnh phố"><rect width="620" height="240" rx="6" fill="#7f9db5"/><path d="M300 50q20-24 50-10 30-20 56 6 26 2 20 16H300z M480 40q20-20 46-6 34-6 36 18h-84z" fill="#b7c8d6"/><path d="M0 178V40h212v138z" fill="#8a6a52"/><path d="M84 78h66v42H84z" fill="#a9c4d6"/><path d="M34 78h34v42H34zM166 78h30v42h-30z" fill="#4a3a30"/><path d="M212 146h408v34H212z" fill="#8e8a80"/><rect y="178" width="620" height="62" fill="#55585b"/><circle cx="411" cy="100" r="12" fill="#3a2d28"/><path d="M394 116h34l6 44h-10l-2 32h-22l-2-32h-10z" fill="#3b4f73"/><rect width="620" height="240" rx="6" fill="#000" fill-opacity=".28"/>${spots.map((s, i) => s.gone ? "" : `<circle data-i="${i}" cx="${s.x}" cy="${s.y}" r="6" fill="${result === null ? "#fff" : tint(s.e)}" stroke="#111" stroke-width="1.5" style="cursor:pointer"/>`).join("")}</svg>`;
      stage.querySelectorAll("circle[data-i]").forEach(node => node.addEventListener("click", () => { const s = spots[+node.dataset.i]; s.gone = true; draw(); note.replaceChildren(h("b", null, `Xóa điểm trên ${s.why}. `), "Bấm Solve để tính lại."); }));
    };
    const wipe = test => () => { if (result === null) { note.replaceChildren(h("b", null, "Chưa Solve. "), "Bấm Solve trước để điểm có màu."); return; } let n = 0; live().forEach(s => { if (test(s)) { s.gone = true; n++; } }); draw(); note.replaceChildren(h("b", null, `Đã xóa ${n} điểm. `), "Bấm Solve để tính lại."); };
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, btn("Solve", solve), btn("Xóa điểm đỏ", wipe(s => s.e >= 3)), btn("Xóa điểm cam", wipe(s => s.e >= 1.7 && s.e < 3)), btn("Xóa cả điểm vàng và nửa điểm xanh", wipe(s => s.e >= .9 || s.e > .45)), btn("Làm lại", () => { spots.forEach(s => { s.gone = false; }); result = null; draw(); start(); }))), stage, note);
    const start = () => note.replaceChildren(h("b", null, "40 điểm vừa track xong. "), "Bấm Solve để biết điểm nào tốt. Bấm vào điểm để xóa.");
    draw(); start();
  };

  demos["m09-07/i1"] = root => {
    const presets = { fountain: ["Vòi phun", { number: 6, life: 60, speed: 6.2, wide: 14, pull: .16, wind: 0 }], snow: ["Tuyết", { number: 4, life: 150, speed: 1.6, wide: 12, pull: 0, wind: .35 }], spark: ["Tia lửa", { number: 9, life: 34, speed: 6.5, wide: 90, pull: .2, wind: 0 }], smoke: ["Khói", { number: 3, life: 90, speed: 1.7, wide: 8, pull: -.004, wind: .3 }] };
    let kind = "fountain", set = { ...presets.fountain[1] }, dots = [], time = 0; const canvas = h("canvas", { width: "480", height: "250", class: "pic", role: "img", "aria-label": "Hệ hạt" }), rows = h("div", { class: "srows" }), note = out(), random = seeded(9);
    const spread = () => random() + random() - 1, step = () => {
      time++; for (let i = 0; i < set.number; i++) { const down = kind === "snow", angle = (down ? 90 : -90) + spread() * set.wide, v = set.speed * (1 + spread() * .35); dots.push({ x: down ? random() * 540 - 30 : 240, y: down ? -6 : kind === "spark" ? 120 : 236, vx: Math.cos(angle * Math.PI / 180) * v, vy: Math.sin(angle * Math.PI / 180) * v, age: 0, life: set.life * (1 + spread() * .3), size: .7 + random() * .8, seed: random() * 100 }); }
      dots = dots.filter(d => { d.age++; d.vy += set.pull; const gust = set.wind * .22; d.vx += Math.sin(time / 19 + d.y / 40 + d.seed * .05) * gust; d.vy += Math.cos(time / 23 + d.x / 37) * gust * .3; if (set.wind) { d.vx *= .97; } d.x += d.vx; d.y += d.vy; return d.age < d.life; });
    };
    const draw = () => {
      const g = canvas.getContext("2d"); g.globalCompositeOperation = "source-over"; g.fillStyle = "#14181f"; g.fillRect(0, 0, 480, 250); g.globalCompositeOperation = kind === "smoke" ? "source-over" : "lighter";
      for (const d of dots) { const t = d.age / d.life; let r = 2.2 * d.size, color; if (kind === "fountain") color = `rgba(120,185,240,${.75 * (1 - t)})`; else if (kind === "snow") { r = 1.6 * d.size + .6; color = `rgba(240,246,255,${.85 * Math.min(1, (1 - t) * 5)})`; } else if (kind === "spark") { r = 1.8 * d.size * (1 - t * .6); color = `rgba(255,${Math.round(235 - t * 190)},${Math.round(170 - t * 160)},${1 - t})`; } else { r = 6 + t * 26 * d.size; color = `rgba(170,176,186,${.09 * (1 - t)})`; } g.fillStyle = color; g.beginPath(); g.arc(d.x, d.y, r, 0, 7); g.fill(); }
      note.replaceChildren(h("b", null, `${dots.length} hạt đang sống. `), `Number ${set.number} nhân Lifespan ${set.life} khoảng ${set.number * set.life}.`, set.number * set.life > 1500 ? " Trong Fusion, cỡ này bắt đầu nặng máy." : "");
    };
    const warm = () => { dots = []; for (let i = 0; i < 160; i++) step(); draw(); };
    const sliders = () => rows.replaceChildren(...[["Number", "number", 1, 20, 1], ["Lifespan", "life", 10, 180, 2], ["Velocity", "speed", 0, 9, .1], ["Variance", "wide", 0, 180, 2], ["Trọng lực", "pull", -.05, .3, .005], ["Gió rối", "wind", 0, 1, .05]].map(([name, key, min, max, gap]) => slide(name, min, max, gap, set[key], value => { set[key] = value; warm(); })));
    root.append(h("div", { class: "d-ctl" }, choice("Mẫu", Object.entries(presets).map(([key, [name]]) => [key, name]), kind, key => { kind = key; set = { ...presets[key][1] }; sliders(); warm(); }), player(root, () => { step(); draw(); })), canvas, rows, note, h("p", { class: "dim" }, "Variance ở đây là Angle Variance, độ xòe của hạt."));
    sliders(); warm();
  };

  demos["m09-07/i2"] = root => root.append(wiring([
    ["Tối thiểu", nodeWire("M86 55H190", NODE_3D) + nodeWire("M256 55H290") + nodeBox(20, 40, "pEmitter", 1) + nodeBox(190, 40, "pRender"), "Một loại hạt, xuất 2D rồi Merge lên clip."],
    ["Hai loại hạt", nodeWire("M76 30H100C116 30 108 55 122 55M76 80H100C116 80 108 55 122 55M182 55H214", NODE_3D) + nodeWire("M280 55H294") + nodeBox(10, 15, "pEmitter1") + nodeBox(10, 65, "pEmitter2") + nodeBox(122, 40, "pMerge", 1, 60) + nodeBox(214, 40, "pRender"), "Khói và tàn lửa trong cùng một hệ."],
    ["Có lực tự nhiên", nodeWire("M74 55H96M178 55H200", NODE_3D) + nodeWire("M266 55H290") + nodeBox(8, 40, "pEmitter") + nodeBox(96, 40, "pTurbulence", 1, 82) + nodeBox(200, 40, "pRender"), "Chèn lực vào giữa. Chèn bao nhiêu node lực cũng được."],
    ["Trong cảnh 3D", nodeWire("M66 30H76M136 30C160 30 140 62 164 62M136 92C156 92 146 66 164 66M230 64H238", NODE_3D) + nodeWire("M292 64H300") + nodeBox(4, 15, "pEmitter", 0, 62) + nodeBox(76, 15, "pRender", 0, 60) + nodeBox(66, 77, "Camera3D", 0, 70) + nodeBox(164, 49, "Merge3D", 1) + nodeBox(238, 49, "Render", 0, 54), "Hạt nhận đèn, đổ bóng và đi theo máy quay."]
  ]), h("p", { class: "dim", style: { "margin-top": "12px" } }, "Dây tím là dữ liệu hạt hoặc 3D, dây vàng là hình 2D. Ô Render trong hình cuối là Renderer3D."));

  demos["m09-08/i1"] = root => {
    const params = [["name", "Styled Text", "Tên", "text", "Nguyễn Thu Hà"], ["job", "Styled Text", "Chức danh", "text", "Kiến trúc sư"], ["ink", "Color", "Màu chính", "color", "#d9543f"], ["size", "Size", "Cỡ chữ", "range", 26], ["track", "Character Spacing", "Giãn chữ", "range", 0], ["shear", "Shear X", "Nghiêng chữ", "range", 0], ["soft", "Corner Radius", "Bo góc", "range", 4], ["blend", "Blend", "Độ đậm", "range", 100], ["kern", "Manual Font Kerning", "Kerning", "none"], ["prec", "Precision", "Precision", "none"], ["proc", "Process Mode", "Process Mode", "none"]], on = new Set(["name", "job", "ink"]), vals = Object.fromEntries(params.map(p => [p[0], p[4]])), limits = { size: [16, 38], track: [-1, 8], shear: [-15, 15], soft: [0, 20], blend: [0, 100] };
    const view = h("div", { class: "flat" }), panel = h("div", { class: "d-col", style: { "--c": C.rose } }), note = out(), safe = text => String(text).replace(/[<>&]/g, "");
    const show = () => { const name = safe(vals.name), width = Math.max(name.length * vals.size * .56 + name.length * vals.track, safe(vals.job).length * 9) + 44; view.innerHTML = `<svg viewBox="0 0 480 170" role="img" aria-label="Lower third"><rect width="480" height="170" rx="6" fill="#3c5163"/><circle cx="330" cy="82" r="38" fill="#d6a582"/><path d="M262 170q4-54 68-54t68 54z" fill="#2e4a45"/><g opacity="${vals.blend / 100}"><rect x="22" y="98" width="${width}" height="52" rx="${vals.soft}" fill="${vals.ink}"/><g transform="translate(40 ${116 + vals.size * .18}) skewX(${-vals.shear})"><text font-size="${vals.size}" font-weight="700" fill="#fff" letter-spacing="${vals.track}">${name}</text></g><text x="40" y="143" font-size="14" fill="#fff" fill-opacity=".9">${safe(vals.job)}</text></g></svg>`; };
    const build = () => {
      const count = on.size; panel.replaceChildren(h("h4", null, "Inspector trong Edit"), count ? h("div", { style: { display: "grid", gap: "8px", "margin-top": "10px" } }, params.filter(p => on.has(p[0])).map(([key, , label, type]) => type === "none" ? h("div", { class: "srow" }, h("span", { class: "lab" }, label), h("span", { class: "dim" }, "không ai biết để làm gì")) : h("label", { class: "srow" }, h("span", { class: "lab" }, label), h("input", { type, value: String(vals[key]), ...(type === "range" ? { class: "d-range", min: String(limits[key][0]), max: String(limits[key][1]) } : type === "text" ? { maxlength: "26", style: { flex: "1", "min-width": "0", width: "100%", "box-sizing": "border-box", background: "var(--sunk)", color: "var(--fg)", border: "1px solid var(--line2)", "border-radius": "5px", padding: "7px 9px", font: "inherit" } } : {}), oninput() { vals[key] = type === "range" ? +this.value : this.value; show(); } })))) : h("p", null, "Trống. Người dựng không sửa được gì."));
      note.replaceChildren(h("b", null, `${count} ô chỉnh. `), count === 0 ? "Template không sửa được chữ thì chỉ dùng một lần." : count <= 4 ? "Gọn. Người khác nhìn là biết sửa gì." : count <= 7 ? "Hơi nhiều. Hỏi lại xem ô nào thật sự cần." : "Quá nhiều. Người dựng sẽ ngại dùng.");
    };
    const list = h("div", { class: "d-col", style: { "--c": C.violet } }, h("h4", null, "Macro Editor"), h("div", { style: { display: "grid", gap: "4px", "margin-top": "10px" } }, params.map(([key, raw, label]) => h("label", { style: { display: "flex", gap: "9px", "align-items": "center", "min-height": "28px" } }, h("input", { type: "checkbox", checked: on.has(key), onchange() { if (this.checked) on.add(key); else on.delete(key); build(); } }), h("span", null, raw, h("span", { class: "dim" }, raw === label ? "" : ` → ${label}`))))));
    root.append(view, h("div", { class: "d-cols", style: { "margin-top": "12px" } }, list, panel), note);
    show(); build();
  };

  demos["m09-08/i2"] = root => {
    const state = { how: "plain", len: 9, t: .6 }, view = h("div", { class: "flat" }), lane = h("div", { class: "flat", style: { "margin-top": "10px" } }), note = out(), BASE = 5, IN = .8;
    const plan = () => state.how === "plain" ? [IN, BASE - IN, BASE] : state.how === "curve" ? [IN * state.len / BASE, state.len - IN * state.len / BASE, state.len] : [IN, state.len - IN, state.len];
    const draw = () => {
      const [a, b, c] = plan(), now = state.t * state.len, x = now < a ? -330 * (1 - edge(now, 0, a)) : now < b ? 0 : now < c ? -330 * edge(now, b, c) : -330, px = s => 10 + Math.min(s, state.len) / 12 * 600, end = px(state.len);
      view.innerHTML = `<svg viewBox="0 0 480 130" role="img" aria-label="Tiêu đề tại playhead"><rect width="480" height="130" rx="6" fill="#3c5163"/><g transform="translate(${x} 0)"><rect x="24" y="66" width="250" height="44" rx="4" fill="#d9543f"/><text x="40" y="95" font-size="21" font-weight="700" fill="#fff">Nguyễn Thu Hà</text></g><text x="468" y="22" font-size="13" text-anchor="end">${now.toFixed(1)} giây</text></svg>`;
      const block = (from, to, color, name) => px(to) - px(from) < 1 ? "" : `<rect x="${px(from)}" y="20" width="${px(to) - px(from)}" height="32" fill="${color}"/>${px(to) - px(from) > 34 ? `<text x="${(px(from) + px(to)) / 2}" y="41" font-size="12" text-anchor="middle" fill="#17181a">${name}</text>` : ""}`;
      lane.innerHTML = `<svg viewBox="0 0 620 78" role="img" aria-label="Clip trên Timeline"><rect x="10" y="20" width="600" height="32" rx="4" fill="#16181b"/>${block(0, a, "#e58a6f", "vào")}${block(a, b, "#d9a441", "đứng yên")}${block(b, c, "#e58a6f", "ra")}${state.len > c ? block(c, state.len, "#4a5059", "trống") : ""}<path d="M${end} 14V58" stroke="#fff" stroke-width="2"/><path d="M${px(now)} 12V62" stroke="#e0524a" stroke-width="2"/>${[0, 3, 6, 9, 12].map(s => `<text x="${10 + s / 12 * 600}" y="74" font-size="11" text-anchor="${s === 12 ? "end" : s ? "middle" : "start"}" fill="#a4abb5">${s} giây</text>`).join("")}</svg>`;
      note.replaceChildren(h("b", null, { plain: "Keyframe thường. ", curve: "Anim Curves. ", keep: "Keyframe Stretcher. " }[state.how]), state.how === "plain" ? (state.len > BASE + .2 ? `Chữ bay ra ở giây thứ 5, còn ${(state.len - BASE).toFixed(1)} giây cuối trống trơn.` : state.len < BASE - .2 ? "Clip hết trước khi chữ kịp bay ra, hình bị cắt ngang." : "Đúng bằng độ dài lúc thiết kế nên chưa thấy lỗi.") : state.how === "curve" ? `Cả chuyển động co giãn: bay vào mất ${a.toFixed(1)} giây.` : "Bay vào và bay ra giữ nguyên nhịp, chỉ đoạn đứng yên dài ngắn theo clip.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Cách làm", [["plain", "Keyframe thường"], ["curve", "Anim Curves"], ["keep", "Keyframe Stretcher"]], state.how, value => { state.how = value; draw(); }), player(root, () => { state.t = (state.t + .04 / state.len) % 1; draw(); })), view, lane, h("div", { class: "srows" }, slide("Độ dài clip", 2, 12, .1, state.len, value => { state.len = value; draw(); }), slide("Playhead", 0, 1, .005, state.t, value => { state.t = value; draw(); })), note);
    draw();
  };

  /* ===== m10-01 ===== */
  demos["m10-01/i1"] = areaMap([
    ["bar", "Thanh nút trên cùng", "#59616d", "Bật tắt từng vùng. Mất vùng nào thì bấm lại nút của nó, hoặc chọn Workspace > Reset UI Layout."],
    ["met", "Dãy đồng hồ", C.green, "Mức của từng track, rồi từng bus, cuối cùng là Control Room và Loudness."],
    ["view", "Viewer", C.blue, "Hình tại playhead. Bấm nút góc dưới bên phải để tách thành cửa sổ riêng."],
    ["left", "Cột trái", C.sand, "Chỗ của Media Pool, Effects, Index, Sound Library và ADR. Mở cái nào thì cái đó hiện."],
    ["head", "Track header", C.violet, "Tên, màu, kiểu kênh và mức của track. Có nút khóa, thu (R), nghe riêng (S), tắt tiếng (M)."],
    ["time", "Timeline", C.teal, "Cùng một Timeline với Edit Page, nhưng mỗi kênh hiện thành một lane."],
    ["scr", "Scroller", "#4f8f83", "Dải hình và dạng sóng luôn phóng to quanh playhead. Bật trong Timeline View Options."],
    ["mix", "Mixer", C.coral, "Mỗi track một cột, mỗi bus một cột: hiệu ứng, Dynamics, EQ, pan, fader."],
    ["insp", "Inspector", C.rose, "Chỉnh clip hoặc track đang chọn. Nhìn tên ở trên cùng để biết đang chỉnh cái nào."]
  ], 5, "fmap");

  demos["m10-01/i2"] = root => {
    let mode = "over", step = 0, cut = false;
    const stage = h("div"), note = out(), A = [1, 6], B = 3;
    const draw = () => {
      const at = step === 1 ? 4.5 : 8, clipB = { id: "B", label: "B", start: at, dur: B, color: C.coral };
      let tracks;
      if (mode === "over") tracks = [{ name: "A1", clips: [{ id: "A", label: "A", start: A[0], dur: cut ? 3.5 : A[1], color: C.teal }, clipB] }];
      else tracks = [{ name: "L2", clips: [clipB] }, { name: "L1", clips: step === 1 ? [{ id: "A", label: "A", start: 1, dur: 3.5, color: C.teal }, { id: "A2", label: "", start: 4.5, dur: 2.5, color: C.teal, cls: "spare" }] : [{ id: "A", label: "A", start: 1, dur: 6, color: C.teal }] }];
      stage.replaceChildren(strip(mode === "over" ? "Một lớp duy nhất" : "Hai lớp trong cùng một track", tracks, 12));
      note.replaceChildren(h("b", null, ["Lúc đầu. ", "B đè lên A. ", "Kéo B ra. "][step]), step === 0 ? "A dài 6 giây, B đứng cạnh." : mode === "over" ? (step === 1 ? "Phần cuối của A bị cắt để nhường chỗ." : "A vẫn cụt. Trim mép phải của A để lấy lại phần đã mất.") : (step === 1 ? "Chỉ nghe B ở chỗ chồng nhau. A nằm nguyên ở lớp dưới." : "A lại nghe được từ đầu tới cuối."));
      buttons[0].disabled = step === 1; buttons[1].disabled = step !== 1;
    };
    const buttons = [btn("Kéo B đè lên A", () => { step = 1; cut = true; draw(); }), btn("Kéo B ra", () => { step = 2; draw(); })];
    const reset = () => { step = 0; cut = false; draw(); };
    root.append(h("div", { class: "d-ctl" }, choice("Chế độ", [["over", "Overwrite"], ["layer", "Layered"]], mode, value => { mode = value; reset(); }), h("div", null, buttons, btn("Đặt lại", reset))), stage, note);
    draw();
  };

  /* ===== m10-02 ===== */
  demos["m10-02/i1"] = root => {
    const tracks = [["Thoại Việt 1", 0], ["Thoại Việt 2", 0], ["Thoại Anh", 1], ["Nhạc", 2], ["Tiếng động 1", 3], ["Tiếng động 2", 3]];
    const groups = [["Thoại Việt", C.sand], ["Thoại Anh", C.violet], ["Nhạc", C.teal], ["Tiếng động", C.coral]], mains = [["Bản Việt", [0, 2, 3]], ["Bản Anh", [1, 2, 3]]];
    let main = 0; const muted = new Set(), stage = h("div", { class: "flat wide" }), note = out();
    const draw = () => {
      const live = index => mains[main][1].includes(index) && !muted.has(index), ty = i => 22 + i * 38, gy = i => 32 + i * 56, my = i => 70 + i * 92;
      const wire = (x1, y1, x2, y2, color, on) => `<path d="M${x1} ${y1}C${x1 + 45} ${y1} ${x2 - 45} ${y2} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${on ? 3.5 : 1.5}" stroke-opacity="${on ? 1 : .28}"/>`;
      const box = (x, y, w, name, color, on) => `<rect x="${x}" y="${y - 15}" width="${w}" height="30" rx="5" fill="${color}" fill-opacity="${on ? 1 : .22}"/><text x="${x + w / 2}" y="${y + 4.5}" text-anchor="middle" font-size="13" font-weight="600" fill="${on ? "#17181a" : "#9aa1ab"}">${name}</text>`;
      stage.innerHTML = `<svg viewBox="0 0 620 236" role="img" aria-label="Đường đi từ track tới bus">${tracks.map(([, g], i) => wire(130, ty(i), 230, gy(g), groups[g][1], live(g))).join("")}${mains.map(([, list], m) => list.map(g => wire(350, gy(g), 480, my(m), groups[g][1], m === main && live(g))).join("")).join("")}
        ${tracks.map(([name, g], i) => box(6, ty(i), 124, name, groups[g][1], live(g))).join("")}${groups.map(([name, color], i) => box(230, gy(i), 120, name, color, live(i))).join("")}${mains.map(([name], i) => box(480, my(i), 130, name, "#cfd4dc", i === main)).join("")}</svg>`;
      const heard = mains[main][1].filter(live).map(i => groups[i][0]);
      note.replaceChildren(h("b", null, "Đang nghe: "), heard.length ? `${heard.join(", ")}. ` : "không có gì. ", muted.size ? "Tắt một bus là tắt mọi track đổ vào nó." : "Nhạc và tiếng động dùng chung cho cả hai bản, chỉ thoại là khác.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Bus đang nghe", [[0, "Bản Việt"], [1, "Bản Anh"]], main, value => { main = value; draw(); })), stage,
      h("div", { class: "marks", style: { "margin-top": "12px" } }, groups.map(([name], i) => h("button", { type: "button", class: "btn small", "aria-pressed": "false", onclick() { muted.has(i) ? muted.delete(i) : muted.add(i); this.setAttribute("aria-pressed", String(muted.has(i))); draw(); } }, `Mute ${name}`))), note);
    draw();
  };

  demos["m10-02/i2"] = root => {
    const parts = [["File", "Tín hiệu gốc đọc từ đĩa, đã tính gain của clip. Không có tiếng ở đây thì kiểm clip và Clip Attributes."], ["Track FX", "Voice Isolation và Dialogue Leveler. Xử lý ngay khi vừa đọc file, mặc định tắt."], ["Trim", "Tăng giảm mức vào các khối phía sau mà không đổi file gốc."], ["Effects", "Tối đa sáu plugin: Fairlight FX, VST hoặc AU. Nút Effects In tắt hết cùng lúc."], ["Dynamics", "Expander/Gate, Compressor, Limiter. Đứng trước fader nên kéo fader không làm nó nén ít đi."], ["EQ", "Sáu band. Đổi chỗ được với Dynamics và Effects bằng nút Order."], ["Fader", "Mức ra của track. Bus Send mặc định lấy tín hiệu sau điểm này."], ["Pan", "Đặt vị trí trái phải hoặc quanh người nghe."], ["Bus", "Track đổ vào bus. Bus lại có một chuỗi xử lý riêng của nó."]];
    const note = out(), list = h("ol", { class: "chain" }, parts.map(([name], i) => h("li", null, h("button", { type: "button", class: i > 2 && i < 6 ? "swap" : "", onclick: () => show(i) }, h("small", null, String(i + 1)), name))));
    const show = index => { list.querySelectorAll("button").forEach((button, i) => button.setAttribute("aria-pressed", String(i === index))); note.replaceChildren(h("b", null, parts[index][0] + ". "), parts[index][1]); };
    root.append(list, h("p", { class: "dim", style: { "margin-top": "10px" } }, "Ba ô viền nét đứt đổi thứ tự được cho nhau."), note); show(4);
  };

  /* ===== m10-05 ===== */
  demos["m10-05/i1"] = root => {
    const bump = (f, center, width) => Math.exp(-((Math.log2(f / center) / width) ** 2));
    const voice = f => -34 + 24 * bump(f, 190, 1.5) + 17 * bump(f, 900, 1.7) + 13 * bump(f, 3200, 1.2) - 8 * bump(f, 30, 1);
    const cases = {
      boom: { name: "Ù phòng", fix: [125, -9, 2.2], bad: f => 9 * bump(f, 125, .45), say: "Phòng nhỏ làm vùng quanh 125 Hz vang lên." },
      mud: { name: "Giọng đục", fix: [300, -7, 1.6], bad: f => 7 * bump(f, 300, .6), say: "Dư vùng quanh 300 Hz, nghe như nói qua tấm chăn." },
      dull: { name: "Thiếu rõ", fix: [3500, 7, 1.1], bad: f => -7 * bump(f, 3500, .85), say: "Mic đặt xa, phụ âm bị chìm. Vùng này nằm quanh 3.5 kHz." },
      harsh: { name: "Chói", fix: [5200, -8, 2.4], bad: f => 8 * bump(f, 5200, .42), say: "Tiếng gắt ở vùng quanh 5 kHz." }
    };
    const state = { key: "boom", freq: 1000, gain: 0, q: 1, pass: false }, W = 620, H = 230;
    const eq = f => {
      const x = f / state.freq - state.freq / f, A = 10 ** (state.gain / 40);
      const bell = 10 * Math.log10((x * x + (A / state.q) ** 2) / (x * x + (1 / (A * state.q)) ** 2));
      return bell + (state.pass ? -10 * Math.log10(1 + (80 / f) ** 4) : 0);
    };
    const px = f => Math.log10(f / 20) / 3 * W, py = db => 118 - (db + 20) * 3.4, gy = db => 118 - db * 4.6;
    const freqs = Array.from({ length: 156 }, (_, i) => 20 * 10 ** (i / 155 * 3));
    const stage = h("div", { class: "flat wide" }), note = out(), say = h("p", { style: { "margin-bottom": "12px" } });
    const error = fix => Math.sqrt(freqs.filter(f => f > 70 && f < 11000).reduce((sum, f) => sum + (cases[state.key].bad(f) + (fix ? eq(f) : 0)) ** 2, 0));
    const path = fn => freqs.map((f, i) => `${i ? "L" : "M"}${px(f).toFixed(1)} ${Math.min(H - 20, Math.max(4, fn(f))).toFixed(1)}`).join("");
    const hz = f => (f >= 1000 ? `${(f / 1000).toFixed(1)} kHz` : `${Math.round(f)} Hz`);
    const draw = () => {
      const { bad } = cases[state.key], base = H - 20, fill = fn => `${path(fn)}L${W} ${base}L0 ${base}Z`;
      stage.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Đồ thị EQ"><rect width="${W}" height="${H}" rx="6" fill="#16181b"/>${[100, 1000, 10000].map(f => `<path d="M${px(f)} 0V${base}" stroke="#fff" stroke-opacity=".14"/><text x="${px(f) + 4}" y="${H - 6}" font-size="12" fill="#a4abb5">${hz(f)}</text>`).join("")}<path d="M0 ${gy(0)}H${W}" stroke="#fff" stroke-opacity=".25" stroke-dasharray="3 4"/>
        <path d="${fill(f => py(voice(f) + bad(f) + eq(f)))}" fill="#55b8a6" fill-opacity=".45"/><path d="${path(f => py(voice(f) + bad(f)))}" fill="none" stroke="#dd7298" stroke-width="2"/><path d="${path(f => gy(eq(f)))}" fill="none" class="pl" stroke-width="3"/><circle cx="${px(state.freq)}" cy="${Math.min(base, Math.max(8, gy(eq(state.freq))))}" r="8" fill="#fff"/></svg>`;
      const left = error(true) / error(false);
      say.textContent = cases[state.key].say;
      note.replaceChildren(h("b", null, `${hz(state.freq)}, ${state.gain > 0 ? "+" : ""}${state.gain} dB, Q ${state.q.toFixed(1)}. `), Math.abs(state.gain) < .5 && !state.pass ? "Chưa chỉnh gì." : left < .4 ? "Tốt, giọng đã gần tự nhiên." : left < .85 ? "Đỡ hơn. Dời tần số hoặc đổi Q thêm chút nữa." : left <= 1.05 ? "Chưa trúng chỗ có vấn đề." : "Tệ hơn lúc đầu. Thử ngược dấu hoặc đổi tần số.");
    };
    const sliders = h("div", { class: "srows" }), build = () => sliders.replaceChildren(slide("Frequency", 0, 3, .01, Math.log10(state.freq / 20), v => { state.freq = 20 * 10 ** v; draw(); }), slide("Gain", -15, 15, .5, state.gain, v => { state.gain = v; draw(); }), slide("Q", .3, 10.3, .1, state.q, v => { state.q = v; draw(); }));
    const pass = h("button", { type: "button", class: "btn small", "aria-pressed": "false", onclick() { state.pass = !state.pass; this.setAttribute("aria-pressed", String(state.pass)); draw(); } }, "High Pass 80 Hz");
    root.append(h("div", { class: "d-ctl" }, choice("Vấn đề", Object.entries(cases).map(([key, item]) => [key, item.name]), state.key, value => { Object.assign(state, { key: value, freq: 1000, gain: 0, q: 1 }); build(); draw(); })), say, stage, h("p", { class: "dim", style: { "margin-top": "8px" } }, "Đường hồng là giọng gốc, mảng xanh là sau khi chỉnh. Đường có chấm trắng là EQ."), sliders,
      h("div", { class: "marks", style: { "margin-top": "10px" } }, pass, btn("Xem đáp án", () => { [state.freq, state.gain, state.q] = cases[state.key].fix; build(); draw(); })), note);
    build(); draw();
  };

  // Mức ra của compressor, tính bằng dB.
  const squeeze = (level, threshold, ratio, knee) => {
    const over = level - threshold, slope = 1 / ratio - 1;
    if (knee > 0 && Math.abs(over) * 2 <= knee) return level + slope * (over + knee / 2) ** 2 / (2 * knee);
    return over > 0 ? level + slope * over : level;
  };
  demos["m10-05/i2"] = root => {
    const state = { t: -15, r: 3, k: 0, m: 0 };
    const words = [-22, -20, -24, -7, -5, -8, -21, -25, -19, -10, -6, -12, -23, -26, -20], levels = words.flatMap(level => [level - 9, level - 2, level, level - 1, level - 4, level - 13]);
    const graph = h("div", { class: "flat" }), wave = h("div", { class: "flat" }), note = out(), G = 200, gx = db => (db + 50) / 60 * G, gyy = db => G - (db + 50) / 60 * G;
    const signed = value => (value > 0 ? "+" : "") + value.toFixed(0);
    const draw = () => {
      const f = level => squeeze(level, state.t, state.r, state.k) + state.m;
      let curve = ""; for (let db = -50; db <= 0; db++) curve += `${db > -50 ? "L" : "M"}${gx(db).toFixed(1)} ${gyy(f(db)).toFixed(1)}`;
      graph.innerHTML = `<svg viewBox="0 0 ${G} ${G}" role="img" aria-label="Đồ thị vào ra"><rect width="${G}" height="${G}" rx="6" fill="#16181b"/><path d="M0 ${G}L${G} 0" stroke="#fff" stroke-opacity=".25" stroke-dasharray="3 4"/><path d="M${gx(state.t)} 0V${G}" stroke="#6aa5e0" stroke-width="1.5"/><path d="M0 ${gyy(0)}H${G}" stroke="#e0605a" stroke-opacity=".7"/><path d="${curve}" fill="none" stroke="#7fbf6a" stroke-width="3"/><text x="6" y="16" font-size="11" fill="#a4abb5">ra</text><text x="${G - 24}" y="${G - 7}" font-size="11" fill="#a4abb5">vào</text></svg>`;
      const step = 420 / levels.length, tall = db => 10 ** (Math.min(db, 6) / 20) * 88, bars = (fn, color, opacity) => levels.map((level, i) => `<rect x="${(i * step + .6).toFixed(1)}" y="${(100 - tall(fn(level))).toFixed(1)}" width="${(step - 1.2).toFixed(1)}" height="${(tall(fn(level)) * 2).toFixed(1)}" fill="${color}" fill-opacity="${opacity}"/>`).join("");
      wave.innerHTML = `<svg viewBox="0 0 420 200" role="img" aria-label="Dạng sóng trước và sau"><rect width="420" height="200" rx="6" fill="#16181b"/>${bars(level => level, "#9fb0c3", .38)}${bars(f, "#55b8a6", .85)}<path d="M0 12H420M0 188H420" stroke="#e0605a" stroke-opacity=".7"/></svg>`;
      const loud = -5, soft = -26, before = loud - soft, after = f(loud) - f(soft);
      note.replaceChildren(h("b", null, `Threshold ${state.t} dB, Ratio ${state.r}:1, Make Up ${signed(state.m)} dB. `), `Chênh lệch giữa chỗ to và chỗ nhỏ: ${before} dB còn ${after.toFixed(0)} dB. `, f(loud) >= 0 ? "Đỉnh chạm 0, tiếng sẽ vỡ. Giảm Make Up Gain." : after > before - 1 ? "Gần như chưa nén." : after < 9 ? "Nén rất nặng, giọng dễ bẹt." : state.m < 1 ? "Tiếng to đã xuống. Tăng Make Up Gain để kéo cả câu lên." : "Câu đều hơn và nghe to hơn.");
    };
    root.append(h("div", { class: "comp" }, graph, wave), h("p", { class: "dim", style: { "margin-top": "8px" } }, "Xám là câu gốc, xanh là sau khi nén. Vạch đỏ là 0 dB. Mô phỏng bỏ qua Attack và Release."),
      h("div", { class: "srows" }, slide("Threshold", -50, 0, 1, state.t, v => { state.t = v; draw(); }), slide("Ratio", 1, 10, .5, state.r, v => { state.r = v; draw(); }), slide("Knee", 0, 24, 1, state.k, v => { state.k = v; draw(); }), slide("Make Up", 0, 20, 1, state.m, v => { state.m = v; draw(); })), note);
    draw();
  };

  demos["m10-05/i3"] = root => {
    const speech = [[.8, 2.2], [2.65, 4], [4.35, 5.7], [8, 9.3], [9.7, 11]], state = { on: true, depth: 10, release: .15 }, stage = h("div", { class: "flat wide" }), note = out();
    const draw = () => {
      const dt = .02; let level = 0, ups = 0, line = ""; const curve = [];
      for (let t = 0; t <= 12.001; t += dt) {
        const goal = state.on && speech.some(([a, b]) => t >= a && t < b) ? -state.depth : 0;
        level += (goal - level) * (1 - Math.exp(-dt / (goal < level ? .06 : state.release))); curve.push(level);
      }
      // Đếm số khoảng nghỉ ngắn mà nhạc kịp bật lên hơn một phần ba độ giảm.
      if (state.on) for (const [a, b] of [[2.2, 2.65], [4, 4.35], [9.3, 9.7]]) if (curve[Math.floor(b / dt) - 1] - curve[Math.floor(a / dt)] > state.depth / 3) ups++;
      const y = db => 78 - db * 4.6, base = 190;
      curve.forEach((db, i) => { if (i % 3 === 0) line += `${i ? "L" : "M"}${(i * dt / 12 * 620).toFixed(1)} ${y(db).toFixed(1)}`; });
      stage.innerHTML = `<svg viewBox="0 0 620 200" role="img" aria-label="Lời và mức nhạc theo thời gian"><rect width="620" height="200" rx="6" fill="#16181b"/>${speech.map(([a, b]) => `<rect x="${a / 12 * 620}" y="26" width="${(b - a) / 12 * 620}" height="28" rx="4" fill="${C.sand}"/>`).join("")}<path d="${line}L620 ${base}L0 ${base}Z" fill="${C.teal}" fill-opacity=".4"/><path d="${line}" fill="none" stroke="${C.teal}" stroke-width="3"/><text x="8" y="18" font-size="12" fill="#c9ced6">Lời</text><text x="8" y="${base - 8}" font-size="12" fill="#c9ced6">Mức nhạc</text></svg>`;
      note.replaceChildren(h("b", null, `Release ${Math.round(state.release * 1000)} ms, giảm ${state.depth} dB. `), !state.on || state.depth < 1 ? "Nhạc giữ nguyên và tranh với lời." : ups ? `Nhạc bật lên ở ${ups} khoảng nghỉ ngắn. Nghe sẽ nhấp nhô, tăng Release.` : state.release > 1.4 ? "Mượt, nhưng nhạc lên lại khá chậm ở khoảng trống dài giữa bài." : "Nhạc nằm yên suốt câu và lên lại khi dứt lời.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Sidechain", [["on", "Sidechain bật"], ["off", "Tắt"]], "on", value => { state.on = value === "on"; draw(); })), stage, h("div", { class: "srows" }, slide("Độ giảm", 0, 18, 1, state.depth, v => { state.depth = v; draw(); }), slide("Release", .05, 2.5, .05, state.release, v => { state.release = v; draw(); })), note);
    draw();
  };

  /* ===== m10-08 ===== */
  // Cột mức dọc, thang từ -48 tới +6 dB.
  const meter = (name, level, color, text, mark) => {
    const at = db => clamp01((db + 48) / 54) * 100;
    return h("div", { class: "vu" }, h("b", null, text), h("div", { class: "vu-t" }, h("i", { style: { height: `${at(level)}%`, background: color } }), h("u", { style: { bottom: `${at(0)}%`, "--c": "#e0605a" } }), mark != null && h("u", { style: { bottom: `${at(mark)}%`, "--c": "#fff" } })), h("span", null, name));
  };
  const db1 = value => value.toFixed(1).replace("-0.0", "0.0");
  demos["m10-08/i1"] = root => {
    const goals = { ebu: ["EBU R128", -23], atsc: ["ATSC A/85", -24], yt: ["YouTube", -14] }, kinds = { talk: ["Người dẫn nói đều", -27, -15], film: ["Phim có tiếng nổ", -26, -5] };
    const state = { goal: "yt", kind: "talk", fader: 0, limit: false }, stage = h("div", { class: "vus" }), note = out();
    const draw = () => {
      const goal = goals[state.goal][1], [, base, top] = kinds[state.kind], raw = top + state.fader, over = Math.max(0, raw + 1);
      const loud = base + state.fader - (state.limit ? over * .12 : 0), peak = state.limit ? Math.min(raw, -1) : raw, gap = loud - goal, ok = Math.abs(gap) <= 1;
      stage.replaceChildren(meter("Integrated", loud, ok ? "#e2b93b" : gap < 0 ? "#5b8fd6" : "#d9534f", `${db1(loud)} LUFS`, goal), meter("Đỉnh", peak, peak >= 0 ? "#d9534f" : "#7fbf6a", `${peak >= 0 ? "vỡ tiếng" : db1(peak) + " dB"}`));
      note.replaceChildren(h("b", null, peak >= 0 ? "Vỡ tiếng. " : ok ? "Đạt mức đích. " : gap < 0 ? `Còn nhỏ, thiếu ${Math.abs(gap).toFixed(1)} LU. ` : `Quá to, dư ${gap.toFixed(1)} LU. `), peak >= 0 ? "Đỉnh đã chạm 0. Hạ fader, hoặc bật Limiter để giữ đỉnh." : state.limit && over > 5 ? "Limiter đang giữ đỉnh ở -1 dB, tiếng nổ bớt mạnh đi thấy rõ." : "Đỉnh vẫn an toàn.");
    };
    const limiter = h("button", { type: "button", class: "btn small", "aria-pressed": "false", onclick() { state.limit = !state.limit; this.setAttribute("aria-pressed", String(state.limit)); draw(); } }, "Limiter ở bus chính");
    root.append(h("div", { class: "d-ctl" }, choice("Nội dung", Object.entries(kinds).map(([key, item]) => [key, item[0]]), state.kind, value => { state.kind = value; draw(); }), choice("Mức đích", Object.entries(goals).map(([key, item]) => [key, `${item[0]} ${item[1]}`]), state.goal, value => { state.goal = value; draw(); })),
      h("div", { class: "vubox" }, stage, h("div", null, h("div", { class: "srows" }, slide("Fader bus", -12, 16, .5, 0, v => { state.fader = v; draw(); })), h("div", { class: "marks", style: { margin: "12px 0" } }, limiter), note, h("p", { class: "dim", style: { "margin-top": "10px" } }, "Vạch trắng là mức đích, vạch đỏ là 0 dB. Số liệu minh họa, dung sai lấy 1 LU."))));
    draw();
  };

  demos["m10-08/i2"] = root => {
    const state = { fader: 0, gain: 0, mute: false }, stage = h("div", { class: "vus" }), note = out();
    const draw = () => {
      const pre = -2 + state.gain, post = state.mute ? -99 : pre + state.fader, tone = v => (v >= 0 ? "#d9534f" : v > -9 ? "#e2b93b" : "#7fbf6a");
      stage.replaceChildren(meter("Trước fader", pre, tone(pre), `${db1(pre)} dB`), meter("Sau fader", post, tone(post), state.mute ? "im" : `${db1(post)} dB`));
      note.replaceChildren(h("b", null, state.mute ? "Track đang tắt. " : `Fader ${state.fader > 0 ? "+" : ""}${state.fader} dB. `), state.mute ? "Đồng hồ trước fader vẫn chạy vì nó đo trước nút Mute." : state.fader === 0 && state.gain === 0 ? "Hai đồng hồ bằng nhau. Kéo fader để thấy khác biệt." : state.fader === 0 ? "Gain của clip đổi cả hai đồng hồ, vì nó xảy ra trước Mixer." : "Chỉ đồng hồ sau fader đổi theo.");
    };
    root.append(h("div", { class: "vubox" }, stage, h("div", null, h("div", { class: "srows" }, slide("Fader track", -40, 10, 1, 0, v => { state.fader = v; draw(); }), slide("Gain clip", -20, 0, 1, 0, v => { state.gain = v; draw(); })), h("div", { class: "marks", style: { margin: "12px 0" } }, h("button", { type: "button", class: "btn small", "aria-pressed": "false", onclick() { state.mute = !state.mute; this.setAttribute("aria-pressed", String(state.mute)); draw(); } }, "Mute")), note)));
    draw();
  };

  /* ===== m11-01 ===== */
  demos["m11-01/i1"] = areaMap([
    ["bar", "Thanh nút trên cùng", "#59616d", "Bật tắt Render Settings, Clips và Render Queue. Nút Tape chỉ dùng khi xuất ra băng."],
    ["set", "Render Settings", C.sand, "Chọn preset, tên file, nơi lưu, Single hay Individual, rồi các tab Video, Audio, File. Cuối vùng là nút Add to Render Queue."],
    ["view", "Viewer", C.blue, "Cho xem đúng hình sẽ được xuất với thông số hiện tại."],
    ["queue", "Render Queue", C.coral, "Các việc đang chờ và đã xong. Nút Start Render nằm ở đây."],
    ["thumb", "Dãy thumbnail", C.violet, "Hiện bằng nút Clips. Dùng để chọn hoặc lọc clip khi chỉ xuất một phần."],
    ["time", "Timeline", C.teal, "Đặt In và Out để giới hạn đoạn xuất. Không đặt thì xuất cả Timeline."]
  ], 1, "dvmap");

  demos["m11-01/i2"] = root => {
    let mode = "single"; const files = h("ul", { class: "files" }), table = h("table", { class: "kv" }), note = out();
    const names = ["Mở đầu", "Slow motion", "Phỏng vấn"], clips = [["Mo_dau", 0, 4, C.teal, "25 fps"], ["Slow_motion", 4, 4, C.coral, "50 fps"], ["Phong_van", 8, 4, C.violet, "25 fps, zoom 120%"]];
    const draw = () => {
      const one = mode === "single";
      files.replaceChildren(...(one ? [["Phim_v03.mp4", "0:12, 25 fps"]] : clips.map(clip => [`${clip[0]}.mov`, `0:04, ${clip[4].split(",")[0]}`])).map(([name, info]) => h("li", null, h("code", null, name), h("span", null, info))));
      table.replaceChildren(h("tbody", null, [["Màu đã chỉnh", "Ghi vào hình", "Ghi vào hình"], ["Transition", "Ghi vào hình", "Đi theo XML, AAF"], ["Tốc độ", "Ghi vào hình", "Đi theo XML, AAF"], ["Zoom, dời khung", "Ghi vào hình", "Tùy ô Disable sizing"], ["Frame rate", "Về 25 fps của Timeline", "Giữ của từng clip"], ["Timecode", "Theo Timeline", "Theo file gốc"]].map(([name, a, b]) => h("tr", null, h("th", { scope: "row" }, name), h("td", null, one ? a : b)))));
      note.replaceChildren(h("b", null, one ? "Một file. " : "Ba file. "), one ? "Mở lên là xem được ngay. Dùng để đăng, duyệt và làm master." : "Từng clip đã có màu, người nhận dựng tiếp. Gửi kèm XML hoặc AAF.");
    };
    root.append(strip("Timeline 25 fps, có transition giữa hai clip đầu", [{ name: "V1", clips: [...clips.map(([id, start, dur, color], i) => ({ id, label: names[i], start, dur, color })), { id: "tr", label: "", start: 3.6, dur: .8, color: "#e9edf2" }] }], 12),
      h("div", { class: "d-ctl", style: { "margin-top": "14px" } }, choice("Kiểu xuất", [["single", "Single Clip"], ["many", "Individual Clips"]], mode, value => { mode = value; draw(); })), h("div", { class: "two" }, files, table), note);
    draw();
  };

  /* ===== m11-02 ===== */
  demos["m11-02/i1"] = root => {
    // Mb/s ở 1080p 25 fps. ProRes theo tốc độ Apple công bố; H.264 và H.265 là mức hay đặt cho web.
    const codecs = [["H.265", 6, C.blue], ["H.264", 10, C.teal], ["ProRes 422 HQ", 184, C.sand], ["ProRes 4444", 275, C.coral]];
    const uses = { review: ["Xem duyệt", 1, "MP4 hoặc QuickTime, H.264. Máy nào cũng mở được."], small: ["Cần file nhỏ", 0, "MP4, H.265 Main10. Nhỏ và 10-bit, nhưng máy cũ khó phát."], keep: ["Lưu kho", 2, "QuickTime, ProRes 422 HQ. Nặng, đổi lại dựng tiếp hoặc xuất lại vẫn đẹp."], alpha: ["Chữ nền trong", 3, "QuickTime, ProRes 4444, bật Export Alpha."] };
    const state = { use: "review", minutes: 5 }, rows = h("div", { class: "bars" }), note = out();
    const size = rate => { const mb = rate * state.minutes * 60 / 8; return mb >= 1000 ? `${(mb / 1000).toFixed(1)} GB` : `${Math.round(mb)} MB`; };
    const draw = () => {
      const [, pick, text] = uses[state.use];
      rows.replaceChildren(...codecs.map(([name, rate, color], i) => h("div", { class: i === pick ? "on" : "" }, h("span", null, name), h("i", null, h("b", { style: { width: `${Math.max(.8, rate / 275 * 100)}%`, background: color } })), h("em", null, size(rate)))));
      note.replaceChildren(h("b", null, `${state.minutes} phút: ${size(codecs[pick][1])}. `), text);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Dùng để", Object.entries(uses).map(([key, item]) => [key, item[0]]), state.use, value => { state.use = value; draw(); })), rows, h("div", { class: "srows" }, slide("Số phút", 1, 60, 1, state.minutes, v => { state.minutes = v; draw(); })), note,
      h("p", { class: "dim", style: { "margin-top": "8px" } }, "Ước tính cho 1080p 25 fps, chưa tính tiếng. H.264 lấy 10 Mb/s, H.265 lấy 6 Mb/s."));
    draw();
  };

  demos["m11-02/i2"] = root => {
    const clips = [["Phong_van", C.violet], ["Canh_pho", C.teal], ["Phong_van", C.violet], ["Phong_van", C.violet]], no = i => `V1-000${i + 1}`;
    const ways = { source: ["Tên file gốc", i => `${clips[i][0]}.mov`], custom: ["Tên riêng", () => "PhimA.mov"], unique: ["Tên riêng + unique", i => `PhimA_${no(i)}.mov`], folder: ["Mỗi clip một thư mục", i => `Clip_${i + 1}/${clips[i][0]}.mov`] };
    let way = "source"; const list = h("ul", { class: "files" }), note = out();
    const draw = () => {
      const names = clips.map((_, i) => ways[way][1](i)), lost = names.map((name, i) => names.lastIndexOf(name) !== i), kept = lost.filter(value => !value).length;
      list.replaceChildren(...names.map((name, i) => h("li", { class: lost[i] ? "gone" : "" }, h("code", null, name), h("span", null, lost[i] ? `clip ${i + 1}, bị ghi đè` : `clip ${i + 1}`))));
      note.replaceChildren(h("b", null, `Còn ${kept} trên 4 file. `), kept === 4 ? (way === "unique" ? "Mỗi tên có thêm số track và số clip." : "Tên gốc giữ nguyên, thư mục khác nhau nên không đụng nhau. Tên thư mục ở đây chỉ để minh họa.") : way === "source" ? "Ba clip cùng cắt từ Phong_van nên trùng tên. File sau đè file trước." : "Cả bốn clip dùng chung một tên, chỉ còn clip cuối.");
    };
    root.append(strip("Bốn clip, ba clip cùng một file gốc", [{ name: "V1", clips: clips.map(([name, color], i) => ({ id: String(i), label: name === "Canh_pho" ? "Cảnh phố" : "Phỏng vấn", start: i * 3, dur: 2.94, color })) }], 12),
      h("div", { class: "d-ctl", style: { "margin-top": "14px" } }, choice("Cách đặt tên", Object.entries(ways).map(([key, item]) => [key, item[0]]), way, value => { way = value; draw(); })), list, note);
    draw();
  };

  /* ===== m10-03 đến m11-05 ===== */
  let audioDesk = null;
  const playSound = (seconds, fill) => {
    const Desk = window.AudioContext || window.webkitAudioContext; if (!Desk) return;
    audioDesk = audioDesk || new Desk(); if (audioDesk.state === "suspended") audioDesk.resume();
    const buffer = audioDesk.createBuffer(1, Math.round(seconds * audioDesk.sampleRate), audioDesk.sampleRate), data = buffer.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.max(-.6, Math.min(.6, fill(i / audioDesk.sampleRate)));
    const node = audioDesk.createBufferSource(); node.buffer = buffer; node.connect(audioDesk.destination); node.start();
  };
  const wavePath = (fn, x0, x1, mid, height, step = 2) => { let d = ""; for (let x = x0; x <= x1; x += step) d += `${d ? "L" : "M"}${x} ${(mid - fn(x) * height).toFixed(1)}`; return d; };
  const svgBox = (W, H, label, art) => `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}"><rect width="${W}" height="${H}" rx="6" fill="#16181b"/>${art}</svg>`;

  demos["m10-03/i1"] = root => {
    const fresh = () => [[{ a: 20, b: 210, n: "Lời 1" }, { a: 240, b: 430, n: "Lời 2" }, { a: 450, b: 600, n: "Lời 3" }], [{ a: 60, b: 330, n: "Tiếng phố" }, { a: 350, b: 580, n: "Tiếng gió" }], [{ a: 10, b: 610, n: "Nhạc (khóa)" }]];
    let tracks = fresh(), mode = "focus", pick = null, drag = null; const stage = h("div", { class: "flat", style: { cursor: "crosshair", "touch-action": "pan-y" } }), note = out(), colors = ["#4f9a86", "#5b84b8", "#6b6f77"], TOP = i => 12 + i * 58;
    const says = { pointer: "Pointer: bấm vào clip để chọn cả clip.", range: "Range: kéo để quét một đoạn, qua được nhiều track.", focus: "Focus: nửa trên để quét đoạn, nửa dưới để chọn cả clip." };
    const show = text => {
      const svg = `<svg viewBox="0 0 620 186" role="img" aria-label="Ba track âm thanh"><rect width="620" height="186" rx="6" fill="#16181b"/>${tracks.map((clips, i) => `<rect x="0" y="${TOP(i)}" width="620" height="50" fill="#1e2125"/>${clips.map(c => `<g><rect x="${c.a}" y="${TOP(i)}" width="${Math.max(0, c.b - c.a)}" height="50" rx="4" fill="${colors[i]}" fill-opacity="${i === 2 ? .35 : .6}"/><path d="${wavePath(x => Math.sin(x * 1.9 + i) * (.35 + .5 * Math.abs(Math.sin(x / (13 + i * 7)))), c.a + 2, c.b - 2, TOP(i) + 30, 15)}" fill="none" stroke="#e8edf2" stroke-opacity=".55"/>${c.b - c.a > 60 ? `<text x="${c.a + 7}" y="${TOP(i) + 13}" font-size="11">${c.n}</text>` : ""}</g>`).join("")}${mode === "focus" && i < 2 ? `<path d="M0 ${TOP(i) + 25}H620" stroke="#fff" stroke-opacity=".16" stroke-dasharray="4 5"/>` : ""}`).join("")}${pick ? `<rect x="${pick.a}" y="${TOP(pick.t0)}" width="${pick.b - pick.a}" height="${TOP(pick.t1) - TOP(pick.t0) + 50}" fill="#f2b84b" fill-opacity=".3" stroke="#f2b84b" stroke-width="2"/>` : ""}</svg>`;
      stage.innerHTML = svg; note.replaceChildren(h("b", null, text ? text[0] : ""), text ? text[1] : says[mode]);
    };
    const spot = event => { const box = stage.getBoundingClientRect(), x = (event.clientX - box.left) / box.width * 620, y = (event.clientY - box.top) / box.height * 186, t = Math.max(0, Math.min(2, Math.floor((y - 12) / 58))); return { x: Math.max(0, Math.min(620, x)), t, low: y - TOP(t) > 25 }; };
    const whole = p => { const clip = tracks[p.t].find(c => p.x >= c.a && p.x <= c.b); if (p.t === 2) { pick = null; show(["Track nhạc đang khóa. ", "Không gì tác động được vào nó."]); return; } pick = clip ? { a: clip.a, b: clip.b, t0: p.t, t1: p.t } : null; show(clip ? ["Đã chọn cả clip. ", "Bấm Delete để thử."] : null); };
    stage.addEventListener("pointerdown", event => { const p = spot(event); if (mode === "pointer" || (mode === "focus" && p.low)) { whole(p); return; } if (p.t === 2) { whole(p); return; } drag = p; stage.setPointerCapture?.(event.pointerId); });
    stage.addEventListener("pointermove", event => { if (!drag) return; const p = spot(event), t = mode === "range" ? Math.min(1, p.t) : drag.t; pick = { a: Math.min(drag.x, p.x), b: Math.max(drag.x, p.x), t0: Math.min(drag.t, t), t1: Math.max(drag.t, t) }; show(["Đang quét. ", "Thả tay rồi bấm Delete."]); });
    const stop = () => { if (!drag) return; drag = null; if (pick && pick.b - pick.a < 4) { pick = null; show(); } }; stage.addEventListener("pointerup", stop); stage.addEventListener("pointercancel", stop);
    const cut = ripple => () => {
      if (!pick) { show(["Chưa chọn gì. ", says[mode]]); return; } const { a, b, t0, t1 } = pick;
      tracks = tracks.map((clips, i) => i < t0 || i > t1 ? clips : clips.flatMap(c => c.b <= a || c.a >= b ? [c] : [{ ...c, b: Math.max(c.a, a) }, { ...c, a: Math.min(c.b, b) }].filter(k => k.b - k.a > 2)).map(c => ripple && c.a >= b - 1 ? { ...c, a: c.a - (b - a), b: c.b - (b - a) } : c));
      pick = null; show(ripple ? ["Ripple Delete. ", "Phần sau dồn sang trái. Track khác không dồn theo nên có thể lệch hình."] : ["Delete. ", "Để lại khoảng trống, mọi thứ phía sau đứng yên."]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Chế độ", [["pointer", "Pointer"], ["range", "Range"], ["focus", "Focus"]], mode, value => { mode = value; pick = null; show(); }), h("div", { class: "marks" }, btn("Delete", cut(false)), btn("Ripple Delete", cut(true)), btn("Làm lại", () => { tracks = fresh(); pick = null; show(); }))), stage, note);
    pick = { a: 90, b: 160, t0: 0, t1: 0 }; show(["Đã quét sẵn một đoạn. ", "Bấm Delete hoặc Ripple Delete, rồi tự quét đoạn khác."]);
  };

  demos["m10-03/i2"] = root => {
    let cut = 236, fade = 0; const stage = h("div", { class: "flat" }), note = out(), left = x => Math.sin(x / 26) * .85, right = x => Math.sin(x / 17 + 2.1) * .7;
    const mix = x => { const u = fade ? clamp01((x - cut + fade / 2) / fade) : x < cut ? 0 : 1; return left(x) * (1 - u) + right(x) * u; };
    const jump = () => fade ? 0 : Math.abs(left(cut) - right(cut));
    const draw = () => {
      const j = jump(), y0 = 90 - left(cut) * 60, y1 = 90 - right(cut) * 60;
      stage.innerHTML = svgBox(620, 180, "Sóng tại điểm nối", `<path d="M0 90H620" stroke="#fff" stroke-opacity=".28" stroke-dasharray="3 5"/>${fade ? `<rect x="${cut - fade / 2}" y="10" width="${fade}" height="160" fill="#3fb6a8" fill-opacity=".18"/>` : ""}<path d="${wavePath(mix, 0, fade ? 620 : cut, 90, 60)}" fill="none" stroke="#7fc3ee" stroke-width="2.5"/>${fade ? "" : `<path d="${wavePath(right, cut, 620, 90, 60)}" fill="none" stroke="#e8b04a" stroke-width="2.5"/><path d="M${cut} ${y0}V${y1}" stroke="#ef5148" stroke-width="4"/>`}<path d="M${cut} 10V170" stroke="#fff" stroke-opacity=".5"/>`);
      note.replaceChildren(h("b", null, fade ? "Không còn tiếng tạch. " : j > .5 ? "Tiếng tạch rõ. " : j > .15 ? "Tiếng tạch nhỏ. " : "Gần như sạch. "), fade ? "Hai đoạn hòa vào nhau, không có bước nhảy." : `Mức nhảy ${Math.round(j * 100)}% tại điểm nối.${j <= .15 ? " Hai sóng gặp nhau gần cùng một mức." : " Kéo điểm cắt tới chỗ hai sóng gặp nhau, hoặc thêm crossfade."}`);
    };
    const listen = () => { const j = jump(), u = fade ? .03 : .0002; playSound(1.2, t => { const w = clamp01((t - .6 + u / 2) / u), a = Math.sin(t * 2 * Math.PI * 196) * .16, b = Math.sin(t * 2 * Math.PI * 262) * .16, edgeFade = Math.min(1, t * 20, (1.2 - t) * 20); return (a * (1 - w) + b * w) * edgeFade + (fade ? 0 : j * .55 * Math.exp(-Math.abs(t - .6) * 900)); }); };
    root.append(stage, h("div", { class: "srows" }, slide("Điểm cắt", 120, 500, 1, cut, value => { cut = value; draw(); }), slide("Crossfade", 0, 120, 2, fade, value => { fade = value; draw(); })), h("div", { class: "marks", style: { margin: "10px 0" } }, btn("Nghe thử", listen)), note);
    draw();
  };

  demos["m10-03/i3"] = root => {
    const parts = ["Hôm nay", "chúng ta đi", "Hà Giang", "bằng xe máy"], marks = [["ok", "bad", "ok", "good"], ["good", "ok", "bad", "ok"], ["bad", "good", "good", "bad"]], words = { good: ["Hay", "#6fcf6a"], ok: ["Tạm", "#ecd24b"], bad: ["Vấp", "#ef5148"] }, top = [2, 2, 2, 2], grid = h("div", { style: { display: "grid", "grid-template-columns": "52px repeat(4, minmax(0, 1fr))", gap: "6px", "align-items": "stretch" } }), note = out();
    const draw = () => {
      grid.replaceChildren(h("span"), ...parts.map(p => h("span", { class: "dim", style: { "text-align": "center" } }, p)), ...[2, 1, 0].flatMap(take => [h("span", { class: "dim", style: { "align-self": "center" } }, `Take ${take + 1}`), ...parts.map((p, i) => { const [word, color] = words[marks[take][i]], on = top[i] === take; return h("button", { type: "button", "aria-pressed": String(on), "aria-label": `Take ${take + 1}, ${p}, ${word}`, style: { padding: "12px 4px", "border-radius": "6px", border: `2px solid ${on ? color : "transparent"}`, background: on ? `color-mix(in srgb, ${color} 32%, #1c1f23)` : "#1c1f23", color: on ? "#fff" : "#7d848d", cursor: "pointer", font: "inherit" }, onclick() { top[i] = take; draw(); } }, word); })]));
      const score = top.filter((t, i) => marks[t][i] === "good").length; note.replaceChildren(h("b", null, `Đang nghe: ${top.map(t => t + 1).join(", ")}. `), score === 4 ? "Cả câu đều hay. Các take khác vẫn còn nguyên ở dưới." : `Mới có ${score} trên 4 cụm hay. Bấm một ô để đưa đoạn đó lên trên cùng.`);
    };
    root.append(grid, note); draw();
  };

  demos["m10-04/i1"] = root => {
    const state = { patch: false, arm: false, when: "wait", style: "auto" }, chain = h("div", { class: "flat" }), note = out();
    const heard = { input: { wait: "mic", rec: "mic", play: "mic" }, auto: { wait: "mic", rec: "mic", play: "track" }, record: { wait: "none", rec: "mic", play: "track" }, mute: { wait: "none", rec: "none", play: "none" }, repro: { wait: "none", rec: "repro", play: "track" } };
    const words = { mic: "tiếng micro trực tiếp", track: "tiếng đã thu trong track", repro: "thứ vừa ghi xong, trễ một chút", none: "không nghe gì" };
    const draw = () => {
      const ready = state.patch && state.arm, going = ready && state.when === "rec", hears = state.when !== "play" && !ready ? (state.style === "input" && state.patch ? "mic" : "none") : heard[state.style][state.when], stops = [["Micro", true], ["Patch", state.patch], ["Nút R", ready], ["Record", going]];
      chain.innerHTML = svgBox(620, 120, "Đường tín hiệu thu", stops.map(([name, ok], i) => `${i ? `<path d="M${i * 150 - 14} 46H${i * 150 + 24}" stroke="${ok && stops[i - 1][1] ? "#6fcf6a" : "#4a5059"}" stroke-width="4" ${ok ? "" : 'stroke-dasharray="4 6"'}/>` : ""}<rect x="${24 + i * 150}" y="24" width="112" height="44" rx="6" fill="${ok ? (i === 3 ? "#8e2f2a" : "#274437") : "#2a2d32"}" stroke="${ok ? "#6fcf6a" : "#4a5059"}"/><text x="${80 + i * 150}" y="51" text-anchor="middle" font-size="14" fill="${ok ? "#fff" : "#8b929b"}">${name}</text>`).join("") + `<text x="24" y="100" font-size="13">Tai nghe: ${words[hears]}</text>`);
      const [head, text] = going ? ["Đang thu. ", "Sóng âm hiện dần trên track."] : state.when === "rec" ? !state.patch ? ["Không thu được. ", "Micro chưa nối vào track. Mở Patch Input/Output."] : ["Không thu được. ", "Track chưa bật nút R."] : state.arm && !state.patch ? ["Nút R không sáng. ", "Phải patch trước."] : ready ? ["Sẵn sàng. ", "Chọn Đang thu để bắt đầu."] : ["Chưa sẵn sàng. ", "Bật Patch rồi bật nút R."]; note.replaceChildren(h("b", null, head), text);
    };
    root.append(h("div", { class: "d-ctl" }, toggles([["patch", "Patch micro"], ["arm", "Nút R"]], state, draw), choice("Lúc này", [["wait", "Đang chờ"], ["rec", "Đang thu"], ["play", "Phát lại"]], state.when, value => { state.when = value; draw(); })), chain, h("div", { style: { margin: "12px 0" } }, h("span", { class: "lab" }, "Input Monitor Style"), choice("Input Monitor Style", [["input", "Input"], ["auto", "Auto"], ["record", "Record"], ["mute", "Mute"], ["repro", "Repro"]], state.style, value => { state.style = value; draw(); })), note);
    draw();
  };

  demos["m10-04/i2"] = root => {
    const PRE = 3, LEN = 4.4, stage = h("div", { class: "flat" }), note = out(); let start = 0, said = null, timer = 0, t = 0;
    const draw = () => {
      const gap = Math.max(0, PRE - t) / PRE * 280, live = t >= PRE && t < LEN, beat = [0, 1, 2].some(b => t >= b && t < b + .16);
      stage.innerHTML = svgBox(620, 190, "Streamer ADR", `<circle cx="310" cy="88" r="46" fill="#d6a582"/><path d="M232 190q4-58 78-58t78 58z" fill="#33506b"/><path d="M296 ${live ? 104 : 108}q14 ${live ? 16 : 3} 28 0" fill="${live ? "#5b2620" : "none"}" stroke="#5b2620" stroke-width="3"/>${t < PRE ? `<path d="M${310 - gap} ${beat ? 8 : 30}V${beat ? 182 : 160}M${310 + gap} ${beat ? 8 : 30}V${beat ? 182 : 160}" stroke="#f2b84b" stroke-width="5"/>` : live ? '<path d="M290 88h40M310 68v40" stroke="#6fcf6a" stroke-width="5"/>' : ""}<text x="310" y="26" text-anchor="middle" font-size="14">${live ? "ĐANG THU" : t >= LEN ? "Hết câu" : `Còn ${Math.max(0, PRE - t).toFixed(1)} giây`}</text><text x="310" y="180" text-anchor="middle" font-size="15">Anh về lúc nào thế?</text>`);
    };
    const tick = () => { if (!root.isConnected) { clearInterval(timer); return; } t = (performance.now() - start) / 1000; if (t >= LEN) { t = LEN; clearInterval(timer); timer = 0; if (said === null) note.replaceChildren(h("b", null, "Bạn chưa vào câu. "), "Bấm Nói ngay sau ba tiếng bíp, đúng lúc hai vạch chạm nhau."); } draw(); };
    const go = () => { clearInterval(timer); said = null; t = 0; start = performance.now(); note.replaceChildren(h("b", null, "Nghe đếm. "), "Bíp, bíp, bíp, nói."); playSound(2.4, s => { const b = Math.floor(s), u = s - b; return b < 3 && u < .1 ? Math.sin(u * 6283) * .22 * Math.min(1, (.1 - u) * 60) : 0; }); timer = setInterval(tick, 33); };
    const speak = () => { if (!timer || said !== null) return; said = (performance.now() - start) / 1000 - PRE; const f = Math.round(said * 24); note.replaceChildren(h("b", null, Math.abs(f) <= 2 ? "Rất khớp. " : f < 0 ? `Sớm ${-f} frame. ` : `Muộn ${f} frame. `), Math.abs(f) <= 2 ? `Lệch ${Math.abs(f)} frame, người xem không nhận ra.` : f < 0 ? "Vào sớm hay gặp ở diễn viên. Có thể bật Record Early In." : "Lắng nghe nhịp đều của ba tiếng bíp, nhịp thứ tư là lúc nói."); };
    root.append(h("div", { class: "marks", style: { "margin-bottom": "12px" } }, btn("Bắt đầu", go), btn("Nói", speak)), stage, note);
    t = 0; draw(); note.replaceChildren(h("b", null, "Bấm Bắt đầu, "), "rồi bấm Nói đúng lúc hai vạch chạm nhau.");
  };

  const mixLine = (points, x) => { for (let i = 1; i < points.length; i++) if (x <= points[i][0]) { const [a, u] = points[i - 1], [b, v] = points[i]; return u + (v - u) * (b === a ? 1 : (x - a) / (b - a)); } return points[points.length - 1][1]; };
  const MIX_OLD = [[0, 0], [150, 0], [175, -9], [330, -9], [360, -2], [450, -2], [475, -11], [560, -11], [590, 0], [620, 0]];
  const mixChart = (fn, zones, label) => { const y = v => 26 + -v * 6.2; return svgBox(620, 190, label, `${[0, -6, -12, -18, -24].map(v => `<path d="M34 ${y(v)}H620" stroke="#fff" stroke-opacity=".08"/><text x="4" y="${y(v) + 4}" font-size="11" fill="#a4abb5">${v}</text>`).join("")}${zones}<path d="${wavePath(x => mixLine(MIX_OLD, x), 34, 620, 26, 6.2)}" fill="none" stroke="#8b929b" stroke-width="2" stroke-dasharray="5 5"/><path d="${wavePath(fn, 34, 620, 26, 6.2)}" fill="none" stroke="#6fcf6a" stroke-width="3"/>`); };

  demos["m10-06/i1"] = root => {
    let mode = "write", move = -4; const stage = h("div", { class: "flat" }), note = out(), A = 200, B = 520;
    const draw = () => {
      const base = mixLine(MIX_OLD, A), fn = x => x < A || x > B ? mixLine(MIX_OLD, x) : mode === "write" ? Math.max(-24, base + move) : Math.max(-24, mixLine(MIX_OLD, x) + move);
      stage.innerHTML = mixChart(fn, `<rect x="${A}" y="10" width="${B - A}" height="170" fill="#ef5148" fill-opacity=".1"/><text x="${A + 8}" y="180" font-size="11">đoạn đang ghi</text>`, "Đường automation");
      note.replaceChildren(h("b", null, mode === "write" ? "Write. " : "Trim. "), mode === "write" ? `Cả đoạn thành một mức ${db1(Math.max(-24, base + move))} dB. Chỗ lên xuống cũ mất hết.` : `Cộng ${move > 0 ? "+" : ""}${db1(move)} dB vào đường cũ. Hình dáng còn nguyên.`);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Automation Mode", [["write", "Write"], ["trim", "Trim"]], mode, value => { mode = value; draw(); })), stage, h("div", { class: "srows" }, slide("Kéo fader", -12, 6, .5, move, value => { move = value; draw(); })), note, h("p", { class: "dim" }, "Đường xám đứt là automation cũ, đường xanh là kết quả."));
    draw();
  };

  demos["m10-06/i2"] = root => {
    const state = { touch: "latch", stop: "return" }, stage = h("div", { class: "flat" }), note = out(), DOWN = 90, UP = 250, STOP = 400, LOW = -18;
    const draw = () => {
      const next = 450, fn = x => { const old = mixLine(MIX_OLD, x); if (x < DOWN) return old; if (x < UP) return old + (LOW - old) * edge(x, DOWN, DOWN + 60); if (state.touch === "snap") return x < UP + 40 ? LOW + (old - LOW) * ((x - UP) / 40) : old; if (x < STOP) return LOW; if (state.stop === "hold") return LOW; if (state.stop === "event") return x < next ? LOW : old; return x < STOP + 40 ? LOW + (old - LOW) * ((x - STOP) / 40) : old; };
      const mark = (x, name, color, y = 178) => `<path d="M${x} 10V166" stroke="${color}" stroke-dasharray="4 4"/><text x="${x + 5}" y="${y}" font-size="11">${name}</text>`;
      stage.innerHTML = mixChart(fn, `<rect x="${DOWN}" y="10" width="${UP - DOWN}" height="156" fill="#ef5148" fill-opacity=".12"/>${mark(DOWN, "chạm fader", "#ef5148")}${mark(UP, "nhả tay", "#ecd24b")}${mark(STOP, "bấm dừng", "#fff")}`, "Kết quả ghi automation");
      note.replaceChildren(h("b", null, state.touch === "snap" ? "Snap. " : `Latch, ${{ event: "Event", hold: "Hold", return: "Return" }[state.stop]}. `), state.touch === "snap" ? "Nhả tay là trượt về đường cũ. Lúc dừng không còn gì để giữ nên On Stop không khác nhau." : { event: "Giữ mức cuối tới điểm automation kế tiếp, rồi theo đường cũ.", hold: "Giữ mức cuối tới hết track. Mọi thứ đã làm phía sau bị xóa.", return: "Dừng thì dốc trở về đường cũ." }[state.stop]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Touch", [["latch", "Latch"], ["snap", "Snap"]], state.touch, value => { state.touch = value; draw(); }), choice("On Stop", [["event", "Event"], ["hold", "Hold"], ["return", "Return"]], state.stop, value => { state.stop = value; draw(); })), stage, note);
    draw();
  };

  demos["m10-06/i3"] = root => {
    const names = ["Lời Lan", "Lời Minh", "Lời Hoa", "Nhạc", "Mưa"], fresh = [-4, -8, -6, -14, -18]; let level = [...fresh], group = true, clutch = false; const stage = h("div", { class: "flat" }), rows = h("div", { class: "srows" }), note = out(), inside = i => i < 3;
    const draw = moved => {
      const y = v => 20 + -v * 4.2;
      stage.innerHTML = svgBox(620, 200, "Năm fader", names.map((name, i) => { const x = 62 + i * 124; return `${inside(i) && group ? `<rect x="${x - 52}" y="8" width="104" height="184" rx="6" fill="#b495e0" fill-opacity=".14"/>` : ""}<path d="M${x} 20V168" stroke="#4a5059" stroke-width="4"/><rect x="${x - 22}" y="${y(level[i]) - 8}" width="44" height="16" rx="3" fill="${inside(i) && group ? "#b495e0" : "#a4abb5"}"/><path d="M${x - 18} ${y(level[i])}h36" stroke="#16181b" stroke-width="2"/><text x="${x}" y="186" text-anchor="middle" font-size="12">${name}</text><text x="${x + 28}" y="${y(level[i]) + 4}" font-size="11" fill="#a4abb5">${db1(level[i])}</text>`; }).join(""));
      note.replaceChildren(h("b", null, !group ? "Nhóm đang tắt. " : clutch ? "Đang tạm tách. " : "Nhóm LỜI đang bật. "), !group ? "Kéo cái nào đi cái đó." : clutch ? "Chỉ fader bạn kéo thay đổi, giống giữ Ctrl-Shift." : moved === undefined ? "Kéo một fader lời, cả ba cùng đi và giữ khoảng cách." : inside(moved) ? "Ba fader lời đi cùng nhau, khoảng cách giữ nguyên." : "Fader này ở ngoài nhóm nên đi một mình.");
    };
    const build = () => rows.replaceChildren(...names.map((name, i) => slide(name, -30, 0, .5, level[i], value => { const gap = value - level[i]; level = level.map((v, k) => k === i ? value : group && !clutch && inside(i) && inside(k) ? Math.max(-30, Math.min(0, v + gap)) : v); [...rows.querySelectorAll("input")].forEach((node, k) => { if (k !== i) node.value = level[k]; }); draw(i); })));
    root.append(h("div", { class: "d-ctl" }, choice("Nhóm", [["on", "Bật nhóm"], ["off", "Tắt nhóm"]], "on", value => { group = value === "on"; draw(); }), choice("Phím", [["no", "Kéo thường"], ["yes", "Giữ Ctrl-Shift"]], "no", value => { clutch = value === "yes"; draw(); }), btn("Đặt lại", () => { level = [...fresh]; build(); draw(); })), stage, rows, note);
    build(); draw();
  };

  demos["m10-07/i1"] = root => {
    const PX = f => 30 + Math.log10(f / 30) / Math.log10(18000 / 30) * 570, voice = x => { const f = 30 * (18000 / 30) ** ((x - 30) / 570); return .62 * Math.exp(-((Math.log2(f / 260)) ** 2) / 2.2) + .34 * Math.exp(-((Math.log2(f / 2100)) ** 2) / 1.6) + .02 * Math.sin(x / 5); }, peak = (x, f, w) => Math.exp(-(((x - PX(f)) / w) ** 2));
    const faults = { hum: ["Ù điện", "De-Hummer", "50 Hz, Amount vừa đủ", x => .75 * peak(x, 50, 5) + .5 * peak(x, 100, 5) + .35 * peak(x, 150, 5) + .25 * peak(x, 200, 5), "Các vạch cách đều ở 50, 100, 150 Hz."], ess: ["Xì chữ s", "De-Esser", "Target 6 kHz, Narrow Band", x => .7 * peak(x, 6500, 34), "Một cụm nhọn từ 5 tới 8 kHz."], hiss: ["Rè đều", "Noise Reduction", "Preset De-Hiss rồi giảm bớt", x => .2 + .07 * clamp01((x - 200) / 400), "Nền phẳng ở mọi tần số."], cafe: ["Quán ồn", "Voice Isolation", "Amount 70 tới 80, bản Studio", x => .34 * Math.exp(-(((x - 300) / 170) ** 2)) + .05 * Math.sin(x / 9), "Tiếng ồn nằm chồng đúng lên giọng nên EQ không tách nổi."], pop: ["Bụp chữ p", "Dialogue Processor", "De-Pop khoảng 100 Hz, thêm De-Rumble", x => .85 * peak(x, 80, 30), "Cú hơi mạnh dưới 150 Hz."] };
    let key = "hum", fixed = false; const stage = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const [, tool, dose, bad, why] = faults[key], floor = 160, area = (fn, color, op) => `<path d="${wavePath(x => clamp01(fn(x)), 30, 600, floor, 135)}L600 ${floor}L30 ${floor}Z" fill="${color}" fill-opacity="${op}"/>`;
      stage.innerHTML = svgBox(620, 190, "Phổ tần số", `${area(x => voice(x) + bad(x) * (fixed ? .1 : 1), fixed ? "#5f9a86" : "#ef5148", fixed ? .35 : .55)}${area(voice, "#4f9a86", .95)}${[50, 200, 1000, 5000, 15000].map(f => `<text x="${PX(f)}" y="180" text-anchor="middle" font-size="11" fill="#a4abb5">${f >= 1000 ? f / 1000 + " kHz" : f + " Hz"}</text>`).join("")}`);
      note.replaceChildren(h("b", null, `${tool}. `), `${dose}. `, h("span", { class: "dim" }, why));
    };
    root.append(h("div", { class: "d-ctl" }, choice("Lỗi nghe được", Object.entries(faults).map(([id, [name]]) => [id, name]), key, value => { key = value; draw(); }), choice("Plugin", [["off", "Chưa sửa"], ["on", "Đã sửa"]], "off", value => { fixed = value === "on"; draw(); })), stage, note, h("p", { class: "dim" }, "Xanh là giọng nói, đỏ là phần gây lỗi. Trái là trầm, phải là bổng."));
    draw();
  };

  demos["m10-07/i2"] = root => {
    const good = { amount: 5, look: 60, hold: 150, back: 900 }, state = { ...good }, stage = h("div", { class: "flat" }), rows = h("div", { class: "srows" }), note = out(), talk = [[.8, 1.15], [1.35, 1.8], [2, 2.5], [2.75, 3.3], [5.2, 5.6], [5.8, 6.5]], X = t => 10 + t * 75;
    const draw = () => {
      let level = 0, held = -9; const points = []; let dips = 0, was = 0;
      for (let t = 0; t <= 8; t += .01) { const on = talk.some(([a, b]) => t >= a - state.look / 1000 && t < b); if (on) held = t; const target = t - held <= state.hold / 1000 ? -state.amount : 0; level += (target - level) * (target < level ? .35 : 1 - Math.exp(-.01 / (state.back / 3000))); if (level < -state.amount * .7 && !was) { dips++; was = 1; } if (level > -state.amount * .35) was = 0; points.push([X(t), level]); }
      stage.innerHTML = svgBox(620, 180, "Lời và mức nhạc", `<text x="10" y="18" font-size="12">Lời</text>${talk.map(([a, b]) => `<path d="${wavePath(x => Math.sin(x * 2.3) * (.3 + .7 * Math.abs(Math.sin(x / 7))), X(a), X(b), 40, 14)}" stroke="#7fc3ee" fill="none"/>`).join("")}<text x="10" y="78" font-size="12">Mức nhạc</text><path d="M10 90H610" stroke="#fff" stroke-opacity=".15"/><path d="M${points.map(([x, v]) => `${x.toFixed(1)} ${(90 - v * 5.5).toFixed(1)}`).join("L")}" fill="none" stroke="#e8b04a" stroke-width="3"/>`);
      note.replaceChildren(h("b", null, dips > 3 ? "Nhạc phập phồng. " : state.amount > 9 ? "Hạ quá sâu. " : state.amount < 2 ? "Hạ quá ít. " : "Nghe tự nhiên. "), dips > 3 ? `Lên xuống ${dips} lần trong 8 giây. Tăng Recovery hoặc Hold.` : state.amount > 9 ? "Nhạc gần như biến mất khi có lời." : state.amount < 2 ? "Lời vẫn phải tranh chỗ với nhạc." : `Chỉ hạ ${dips} lần, mỗi lần cho cả một cụm câu.`);
    };
    const build = () => rows.replaceChildren(slide("Amount", 0, 15, .5, state.amount, v => { state.amount = v; draw(); }), slide("Lookahead", 0, 300, 5, state.look, v => { state.look = v; draw(); }), slide("Hold", 0, 800, 10, state.hold, v => { state.hold = v; draw(); }), slide("Recovery", 50, 2500, 25, state.back, v => { state.back = v; draw(); }));
    root.append(h("div", { class: "marks", style: { "margin-bottom": "12px" } }, btn("Tự nhiên", () => { Object.assign(state, good); build(); draw(); }), btn("Phập phồng", () => { Object.assign(state, { amount: 8, look: 0, hold: 0, back: 120 }); build(); draw(); })), stage, rows, note);
    build(); draw();
  };

  demos["m10-07/i3"] = root => {
    const goal = [120, 290, 480], src = [120, 290, 480].map((v, i) => v + [22, -26, 30][i]); let at = [...src]; const stage = h("div", { class: "flat" }), rows = h("div", { class: "srows" }), note = out(), names = ["Xin", "chào", "bạn"];
    const hits = (list, y, color) => `<path d="${wavePath(x => list.reduce((sum, c) => sum + (x > c - 6 ? Math.exp(-(x - c + 6) / 26) * Math.min(1, (x - c + 6) / 5) : 0), 0) * Math.sin(x * 2.1), 10, 610, y, 30)}" fill="none" stroke="${color}" stroke-width="1.6"/>`;
    const draw = () => {
      stage.innerHTML = svgBox(620, 190, "Hai dải sóng", `<text x="10" y="18" font-size="12">Mẫu trên hình</text>${hits(goal, 52, "#7fc3ee")}<text x="10" y="108" font-size="12">Bản thu lại</text>${hits(at, 144, "#e8b04a")}${goal.map((g, i) => { const off = Math.abs(at[i] - g); return `<path d="M${g} 60L${at[i]} 134" stroke="${off <= 4 ? "#6fcf6a" : "#ef5148"}" stroke-width="2" stroke-dasharray="4 4"/><circle cx="${at[i]}" cy="178" r="5" fill="#f2b84b"/><text x="${at[i] + 9}" y="182" font-size="11">${names[i]}</text>`; }).join("")}`);
      const off = at.map((v, i) => Math.abs(v - goal[i])), worst = Math.round(Math.max(...off) / 4); note.replaceChildren(h("b", null, worst <= 1 ? "Khớp. " : `Lệch nhiều nhất ${worst} frame. `), worst <= 1 ? "Đoạn giữa các điểm tự giãn hoặc co, cao độ không đổi." : "Kéo từng điểm cho tới khi đường nối thẳng đứng.");
    };
    const build = () => rows.replaceChildren(...names.map((name, i) => slide(`Chữ ${name}`, src[i] - 45, src[i] + 45, 1, at[i], v => { at[i] = v; draw(); })));
    root.append(stage, rows, h("div", { class: "marks", style: { margin: "10px 0" } }, btn("Reset Speed Curve", () => { at = [...src]; build(); draw(); })), note);
    build(); draw();
  };

  const RINGS = { L: [-.72, -.95], C: [0, -1], R: [.72, -.95], Ls: [-1, .1], Rs: [1, .1], Lb: [-.6, .95], Rb: [.6, .95], Lw: [-1, -.5], Rw: [1, -.5] };
  const LAYOUTS = { "2.0": [["L", "R"], 0, 0], "5.1": [["L", "C", "R", "Ls", "Rs"], 1, 0], "7.1": [["L", "C", "R", "Ls", "Rs", "Lb", "Rb"], 1, 0], "5.1.2": [["L", "C", "R", "Ls", "Rs"], 1, 2], "7.1.4": [["L", "C", "R", "Ls", "Rs", "Lb", "Rb"], 1, 4], "9.1.6": [["L", "C", "R", "Ls", "Rs", "Lb", "Rb", "Lw", "Rw"], 1, 6] };
  demos["m10-09/i1"] = root => {
    let pick = "7.1.4"; const stage = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const [ring, sub, high] = LAYOUTS[pick], rows = high === 2 ? [0] : high === 4 ? [-.5, .5] : high === 6 ? [-.6, 0, .6] : [], box = (x, y, c, r = 9) => `<rect x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" rx="3" fill="${c}"/>`;
      stage.innerHTML = svgBox(620, 230, `Dàn loa ${pick}`, `<text x="20" y="22" font-size="12">Nhìn từ trên xuống</text><rect x="60" y="34" width="220" height="180" rx="6" fill="#1f2329" stroke="#4a5059"/><path d="M100 38H240" stroke="#dfe3e8" stroke-width="4"/><circle cx="170" cy="128" r="9" fill="#d6a582"/>${ring.map(n => box(170 + RINGS[n][0] * 100, 124 + RINGS[n][1] * 80, "#6aa5e0")).join("")}${sub ? box(118, 52, "#ef8a4b", 7) : ""}${rows.flatMap(y => [-1, 1].map(s => box(170 + s * 45, 124 + y * 90, "#7fd08a", 7))).join("")}<text x="350" y="22" font-size="12">Nhìn từ bên cạnh</text><rect x="350" y="44" width="240" height="160" rx="6" fill="#1f2329" stroke="#4a5059"/><path d="M356 80V160" stroke="#dfe3e8" stroke-width="4"/><circle cx="470" cy="136" r="9" fill="#d6a582"/><path d="M470 146v34" stroke="#d6a582" stroke-width="8"/>${[...new Set(ring.map(n => RINGS[n][1].toFixed(1)))].map(y => box(470 + y * 100, 136, "#6aa5e0")).join("")}${sub ? box(380, 190, "#ef8a4b", 7) : ""}${rows.map(y => box(470 + y * 130, 54, "#7fd08a", 7)).join("")}`);
      note.replaceChildren(h("b", null, `${pick}: `), h("span", { style: { color: "#8fbdec" } }, `${ring.length} loa ngang tai`), ", ", h("span", { style: { color: "#f0a071" } }, sub ? "1 loa trầm" : "không có loa trầm"), ", ", h("span", { style: { color: "#8fdc9a" } }, high ? `${high} loa trên cao` : "không có loa trên cao"), ".");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Cấu hình", Object.keys(LAYOUTS).map(n => [n, n]), pick, value => { pick = value; draw(); })), stage, note);
    draw();
  };

  demos["m10-09/i2"] = root => {
    const state = { how: "object", x: -.9, y: 0 }, stage = h("div", { class: "flat" }), note = out(), rooms = [["Phòng nhỏ", 2, 150, 120], ["Rạp vừa", 4, 170, 150], ["Rạp lớn", 8, 190, 176]];
    const draw = () => {
      let first = null; stage.innerHTML = svgBox(620, 220, "Ba căn phòng", rooms.map(([name, side, W, H], r) => {
        const cx = [92, 292, 508][r], top = 24, px = cx + state.x * (W / 2 - 14), py = top + H / 2 + state.y * (H / 2 - 14), spk = [[-.6, -1], [0, -1], [.6, -1]]; for (let i = 0; i < side; i++) { const y = side === 1 ? 0 : -.7 + 1.6 * (i + .5) / side; spk.push([-1, y], [1, y]); }
        const gain = spk.map(([x, y], i) => state.how === "object" ? Math.exp(-((x - state.x) ** 2 + (y - state.y) ** 2) * (3 + side * 2.4)) : i === 5 ? 1 : 0), max = Math.max(...gain), hot = spk[gain.indexOf(max)]; if (r === 0) first = hot[1];
        return `<rect x="${cx - W / 2}" y="${top}" width="${W}" height="${H}" rx="5" fill="#1f2329" stroke="#4a5059"/><path d="M${cx - W / 4} ${top + 3}h${W / 2}" stroke="#dfe3e8" stroke-width="3"/>${spk.map(([x, y], i) => { const v = max ? gain[i] / max : 0, sx = cx + x * (W / 2 - 8), sy = top + H / 2 + y * (H / 2 - 10); return `${v > .12 ? `<circle cx="${sx}" cy="${sy}" r="${6 + v * 13}" fill="#f2b84b" fill-opacity="${.35 * v}"/>` : ""}<rect x="${sx - 5}" y="${sy - 5}" width="10" height="10" rx="2" fill="${v > .12 ? "#f2b84b" : "#5b84b8"}"/>`; }).join("")}<circle cx="${px}" cy="${py}" r="5" fill="none" stroke="#fff" stroke-width="2"/><text x="${cx}" y="214" text-anchor="middle" font-size="12">${name}</text>`;
      }).join(""));
      note.replaceChildren(h("b", null, state.how === "object" ? "Object. " : "Gửi vào loa cố định. "), state.how === "object" ? "Mỗi phòng tự chọn loa gần vị trí đó nhất. Khán giả nghe cùng một chỗ." : "Luôn là loa bên trái thứ hai. Phòng càng to, loa đó càng nằm sai so với vòng tròn trắng.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Cách ghi", [["object", "Object"], ["fixed", "Loa cố định"]], state.how, value => { state.how = value; draw(); })), stage, h("div", { class: "srows" }, slide("Trái phải", -1, 1, .02, state.x, value => { state.x = value; draw(); }), slide("Trước sau", -1, 1, .02, state.y, value => { state.y = value; draw(); })), note, h("p", { class: "dim" }, "Vòng tròn trắng là chỗ bạn muốn nghe thấy tiếng. Ô vàng là loa đang phát."));
    draw();
  };

  demos["m11-03/i1"] = root => {
    const clips = [["PHONGVAN_A.mov", 1200, [[90, 26], [300, 40], [700, 31], [960, 22]]], ["CANH_CHO.mov", 420, [[60, 6], [310, 5]]], ["FLYCAM.mov", 600, [[250, 8]]], ["DU_PHONG.mov", 900, []]], state = { take: "trim", hand: 24, join: false }, stage = h("div", { class: "flat" }), note = out(), RATE = .055;
    const draw = () => {
      let seconds = 0, files = 0; const total = clips.reduce((s, c) => s + c[1], 0), pad = state.hand / 24;
      stage.innerHTML = svgBox(620, 176, "Phần được chép", clips.map(([name, len, used], i) => {
        const y = 14 + i * 40, W = v => v / 1200 * 470; let spans = state.take === "all" ? [[0, len]] : !used.length ? [] : state.take === "used" ? [[0, len]] : used.map(([a, d]) => [Math.max(0, a - pad), Math.min(len, a + d + pad)]); if (state.take === "trim" && state.join && spans.length) spans = [[spans[0][0], spans[spans.length - 1][1]]];
        spans.forEach(([a, b]) => { seconds += b - a; files++; }); return `<text x="8" y="${y + 18}" font-size="11">${name.replace(".mov", "")}</text><rect x="138" y="${y}" width="${W(len)}" height="26" rx="3" fill="#2a2d32"/>${spans.map(([a, b]) => `<rect x="${138 + W(a)}" y="${y}" width="${Math.max(2, W(b - a))}" height="26" rx="2" fill="#3fb6a8" fill-opacity=".75"/>`).join("")}${used.map(([a, d]) => `<rect x="${138 + W(a)}" y="${y + 7}" width="${Math.max(2, W(d))}" height="12" fill="#f2b84b"/>`).join("")}`;
      }).join(""));
      const size = seconds * RATE, all = total * RATE; note.replaceChildren(h("b", null, `Chép ${size.toFixed(1)} GB trong ${all.toFixed(0)} GB, ra ${files} file. `), state.take === "all" ? "Có cả clip không dùng." : state.take === "used" ? "Clip nào dùng thì lấy nguyên cả file, bỏ hẳn DU_PHONG." : state.join ? "Mỗi nguồn còn một file, gồm cả phần ở giữa." : state.hand < 6 ? "Handles quá ngắn, người sau khó thêm dissolve." : "Chỉ đúng đoạn dùng cộng hai đầu.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Lấy gì", [["all", "All media"], ["used", "Used media"], ["trim", "Used and trim"]], state.take, value => { state.take = value; draw(); }), toggles([["join", "Consolidate"]], state, draw)), stage, h("div", { class: "srows" }, slide("Handles", 0, 240, 1, state.hand, value => { state.hand = value; draw(); })), note, h("p", { class: "dim" }, "Vàng là đoạn có trong timeline, xanh là phần sẽ được chép. Handles tính bằng frame ở 24 fps."));
    draw();
  };

  demos["m11-03/i2"] = root => root.append(columns([
    { title: "Giao chỉnh màu", color: C.teal, rows: ["Timelines", "Copy", "Used and trim, 24 frame", "Relink: tắt"], note: "Nhẹ, giữ nguyên chất lượng máy quay." },
    { title: "Lưu trữ phim xong", color: C.sand, rows: ["Timelines", "Copy", "Used and trim, 48 frame", "Consolidate: bật"], note: "Sau này còn dựng lại bản khác được." },
    { title: "Người nhận máy yếu", color: C.violet, rows: ["Timelines", "Transcode DNxHR", "Used media", "Relink: không có"], note: "File dễ phát, đổi lại nặng hơn H.264." },
    { title: "Nhận ổ quá lớn", color: C.rose, rows: ["Nhập XML hoặc AAF trước", "Timelines, Copy", "Used and trim, 12 frame", "Relink: bật"], note: "Kéo đúng phần cần về ổ nhanh rồi làm tiếp trên đó." }
  ]));

  demos["m11-04/i1"] = root => {
    const goes = { resolve: ["Resolve khác", ".drt", ["Cắt, track, transition", "Màu, node, Fusion", "Marker, tiêu đề"], ["Media: phải gửi riêng"], ["Thư mục footage hoặc gói Media Management"]], premiere: ["Premiere, Final Cut", "OTIO, hoặc XML", ["Cắt, track, thứ tự", "Tốc độ đều, cỡ hình, opacity"], ["Màu, node", "Fusion, Resolve FX", "Tiêu đề thường bị đổi"], ["Clip đã render nếu cần màu", "Bản H.264 tham chiếu"]], avid: ["Avid", "AAF", ["Cắt, track", "Âm thanh, volume cơ bản"], ["Màu, node, Fusion", "Hiệu ứng lạ, nếu đã sửa timeline"], ["Clip MXF đã render", "ALE cho metadata"]], tools: ["Pro Tools", "AAF", ["Clip tiếng và vị trí", "Fade, volume cơ bản"], ["Hình", "Plugin Fairlight, automation phức tạp"], ["Bản H.264 có timecode", "File tiếng gốc có handles"]], old: ["Phần mềm cũ", "EDL", ["Điểm cắt, timecode, tên cuộn", "Dissolve đơn giản"], ["Mọi track trừ một", "Cỡ hình, chữ, hiệu ứng"], ["Mỗi track một EDL", "Ảnh chụp từng shot"]] };
    const area = h("div"), draw = key => { const [name, format, keep, lose, plus] = goes[key]; area.replaceChildren(h("p", null, h("b", null, `${name}: gửi ${format}.`)), columns([{ title: "Qua được", color: C.green, rows: keep }, { title: "Sẽ mất", color: C.rose, rows: lose }, { title: "Gửi kèm", color: C.sand, rows: plus }])); };
    root.append(h("div", { class: "d-ctl" }, choice("Nơi nhận", Object.entries(goes).map(([key, [name]]) => [key, name]), "premiere", draw)), area);
    draw("premiere");
  };

  demos["m11-04/i2"] = root => {
    const shots = { V2: [["B_CHEN_01", 4, 6, 88], ["CHU_TEN", 9, 11, 0]], V1: [["PV_LAN_A", 0, 5, 312], ["CANH_CHO", 5, 8, 47], ["PV_LAN_A", 8, 12, 401]] }; let track = "V1", hot = 0; const tc = s => { const t = s + 3600; return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60, 0].map(v => String(v).padStart(2, "0")).join(":"); }, src = s => [10, Math.floor(s / 60) % 60, s % 60, 0].map(v => String(v).padStart(2, "0")).join(":"), stage = h("div", { class: "flat" }), text = h("div", { style: { "overflow-x": "auto", background: "var(--sunk)", "border-radius": "6px", padding: "10px 12px", margin: "12px 0", font: "12.5px/1.9 ui-monospace, Consolas, monospace" } }), note = out();
    const heads = ["số thứ tự", "tên cuộn", "V là video", "C là cắt thẳng", "vào ở nguồn", "ra ở nguồn", "vào trên timeline", "ra trên timeline"];
    const draw = (cell = -1) => {
      stage.innerHTML = svgBox(620, 104, "Timeline hai track", ["V2", "V1"].map((t, r) => `<text x="10" y="${34 + r * 44}" font-size="12" fill="${t === track ? "#f2b84b" : "#a4abb5"}">${t}</text>${shots[t].map(([name, a, b], i) => `<rect x="${44 + a * 47}" y="${12 + r * 44}" width="${(b - a) * 47 - 3}" height="34" rx="4" fill="${t === track ? (i === hot ? "#f2b84b" : "#4f7fb0") : "#33373d"}"/><text x="${51 + a * 47}" y="${33 + r * 44}" font-size="11" fill="${t === track && i === hot ? "#17181a" : "#dfe3e8"}">${name}</text>`).join("")}`).join(""));
      text.replaceChildren(h("div", { class: "dim" }, "TITLE: PHIM_v12"), ...shots[track].map(([name, a, b, s], i) => h("div", { style: { "white-space": "nowrap" } }, [String(i + 1).padStart(3, "0"), name.padEnd(9, "\u00a0"), "V", "C", src(s), src(s + b - a), tc(a), tc(b)].map((word, c) => h("button", { type: "button", "aria-label": `${word}, ${heads[c]}`, style: { font: "inherit", border: "0", "border-radius": "3px", padding: "1px 5px", "margin-right": "4px", cursor: "pointer", color: i === hot ? "#fff" : "var(--dim)", background: i === hot && c === cell ? "#3f5f86" : "transparent" }, onclick() { hot = i; draw(c); } }, word)))));
      note.replaceChildren(h("b", null, cell < 0 ? `EDL của ${track}. ` : `${heads[cell][0].toUpperCase()}${heads[cell].slice(1)}. `), cell < 0 ? `Chỉ có ${shots[track].length} shot của ${track}, track kia không được ghi. Bấm một cột để biết nghĩa.` : cell < 4 ? "Phần nhận dạng của shot." : cell < 6 ? "Lấy đoạn nào trong file gốc." : "Đặt vào đâu trên timeline. Độ dài phải bằng đoạn nguồn.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Track đích", [["V1", "Đích ở V1"], ["V2", "Đích ở V2"]], track, value => { track = value; hot = 0; draw(); })), stage, text, note);
    draw();
  };

  demos["m11-05/i1"] = root => {
    const files = [["ASSETMAP.xml", "Bản đồ file: máy chiếu đọc file này trước để biết mọi thứ nằm đâu.", "Máy chiếu không thấy phim nào trong ổ."], ["PKL_….xml", "Danh sách đóng gói, có mã kiểm từng file để biết chép có lỗi không.", "Máy từ chối nhập vì không kiểm được file."], ["CPL_….xml", "Composition Playlist: thứ tự phát hình, tiếng, phụ đề. Đây chính là 'phim'.", "Có hình có tiếng nhưng không có gì để chiếu."], ["video_….mxf", "Hình, mỗi frame một ảnh JPEG 2000.", "Báo thiếu tài nguyên, không chiếu được."], ["audio_….mxf", "Tiếng không nén, mỗi kênh riêng.", "Báo thiếu tài nguyên, không chiếu được."]], gone = new Set(); let on = 0; const list = h("div", { style: { display: "grid", gap: "6px" } }), note = out();
    const draw = () => { list.replaceChildren(...files.map(([name], i) => h("div", { style: { display: "flex", gap: "8px" } }, h("button", { type: "button", "aria-pressed": String(on === i), style: { flex: "1", "text-align": "left", padding: "9px 12px", "border-radius": "6px", border: `1px solid ${on === i ? "#f2b84b" : "transparent"}`, background: "#1c1f23", color: gone.has(i) ? "#7d848d" : "#e6eaee", "text-decoration": gone.has(i) ? "line-through" : "none", font: "13px ui-monospace, Consolas, monospace", cursor: "pointer" }, onclick() { on = i; draw(); } }, name), btn(gone.has(i) ? "Trả lại" : "Bỏ file", () => { on = i; if (gone.has(i)) gone.delete(i); else gone.add(i); draw(); })))); note.replaceChildren(h("b", null, gone.has(on) ? "Rạp báo lỗi. " : gone.size ? "Gói đang thiếu file. " : `${files[on][0]} `), gone.has(on) ? files[on][2] : files[on][1]); };
    const name = { title: "BENSONG", kind: "SHR", shape: "F", sub: "VI-EN", sound: "20" }, line = h("div", { style: { font: "14px ui-monospace, Consolas, monospace", background: "var(--sunk)", padding: "11px 13px", "border-radius": "6px", "overflow-wrap": "anywhere", margin: "10px 0" } }), nameIt = () => { line.textContent = `${name.title}_${name.kind}_${name.shape}_${name.sub}_VN_${name.sound}_2K_20261223_SMPTE_OV`; }, set = key => value => { name[key] = value; nameIt(); };
    root.append(h("b", null, "Bên trong thư mục DCP"), h("div", { style: { height: "8px" } }), list, note, h("b", null, "Ghép tên theo chuẩn"), line, h("div", { class: "d-ctl" }, choice("Loại", [["SHR", "Phim ngắn"], ["FTR", "Phim dài"], ["TLR", "Trailer"]], name.kind, set("kind")), choice("Khung", [["F", "Flat"], ["S", "Scope"]], name.shape, set("shape")), choice("Phụ đề", [["VI-EN", "Phụ đề Anh"], ["VI-XX", "Không phụ đề"]], name.sub, set("sub")), choice("Tiếng", [["20", "Stereo"], ["51", "5.1"]], name.sound, set("sound"))), h("p", { class: "dim" }, "Tên minh họa. Khi làm thật hãy dùng Composition Name Generator và hỏi rạp."));
    draw(); nameIt();
  };

  demos["m11-05/i2"] = root => {
    const boxes = { flat: ["Flat", 1998, 1080], scope: ["Scope", 2048, 858] }, films = { hd: ["16:9", 16 / 9], flat: ["1.85", 1.85], wide: ["2.39", 2.39], tall: ["Dọc 9:16", 9 / 16] }, state = { box: "flat", film: "hd" }, stage = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const [name, W, H] = boxes[state.box], ratio = films[state.film][1]; let w = W, t = Math.round(W / ratio / 2) * 2; if (t > H) { t = H; w = Math.round(H * ratio / 2) * 2; } if (W - w < 6) w = W; if (H - t < 6) t = H; const K = 560 / 2048, x0 = 310 - W * K / 2, y0 = 160 - H * K / 2, x = 310 - w * K / 2, y = 160 - t * K / 2, side = (W - w) / 2, top = (H - t) / 2;
      stage.innerHTML = `<svg viewBox="0 0 620 320" role="img" aria-label="Phim trong khung rạp"><defs><clipPath id="dcpfilm"><rect x="${x}" y="${y}" width="${w * K}" height="${t * K}"/></clipPath></defs><rect width="620" height="320" rx="6" fill="#2a2024"/><rect x="${x0}" y="${y0}" width="${W * K}" height="${H * K}" fill="#000"/><g clip-path="url(#dcpfilm)"><rect width="620" height="320" fill="#7fa3bd"/><circle cx="${310 + w * K * .28}" cy="${160 - t * K * .22}" r="${t * K * .09}" fill="#fbe3a4"/><path d="M0 230L150 120 260 210 400 100 620 230V320H0z" fill="#4d6b62"/><path d="M0 240H620V320H0z" fill="#3a5348"/></g><rect x="${x0}" y="${y0}" width="${W * K}" height="${H * K}" fill="none" stroke="#f2b84b" stroke-width="2"/></svg>`;
      note.replaceChildren(h("b", null, `${name} ${W}x${H}. `), side ? `Phim ${w}x${t}, viền đen mỗi bên ${side} pixel.` : top ? `Phim ${w}x${t}, viền đen trên dưới ${top} pixel.` : "Vừa khít khung.", side > 300 || top > 120 ? " Mất nhiều diện tích, thử khung kia." : "");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Phim", Object.entries(films).map(([key, [name]]) => [key, name]), state.film, value => { state.film = value; draw(); }), choice("Khung DCP", [["flat", "Flat"], ["scope", "Scope"]], state.box, value => { state.box = value; draw(); })), stage, note);
    draw();
  };

  /* ===== m12-01 ===== */
  demos["m12-01/i1"] = root => {
    const state = { why: "footage", much: "lot", move: "no" }, card = h("div", { class: "d-col advice" }), row = h("div", { class: "asks" });
    const advice = () => {
      if (state.why === "footage") {
        if (state.move === "yes") return ["Proxy Media", C.teal, "Tạo file nhẹ riêng, chép đi được, tới nơi nối lại bản gốc.", "Media Pool: right-click clip > Generate Proxy Media"];
        return state.much === "bit" ? ["Hạ Decode Quality hoặc Timeline Proxy", C.sand, "Chậm ít thì chưa cần tạo file. Raw thì hạ Decode Quality, footage thường thì thử Timeline Proxy Resolution.", "Project Settings > Camera Raw, hoặc Playback > Timeline Proxy Resolution"] : ["Proxy Media hoặc Optimized Media", C.teal, "Cả hai đều chữa được. Proxy linh hoạt hơn nếu sau này đổi ý. Optimized đỡ phải quản lý file.", "Media Pool: right-click clip > Generate Proxy Media hoặc Generate Optimized Media"];
      }
      if (state.much === "bit") return ["Timeline Proxy Resolution", C.sand, "Hạ hình xuống Half trong lúc làm việc. Không phải chờ, không tốn ổ đĩa.", "Playback > Timeline Proxy Resolution > Half"];
      return ["Render Cache", C.coral, `Tính sẵn đoạn nặng rồi phát bản đã tính.${state.move === "yes" ? " Cache không mang sang máy khác được, máy kia sẽ phải tính lại." : " Để Smart nếu không muốn nghĩ nhiều."}`, "Playback > Render Cache > Smart"];
    };
    const draw = () => { const [title, color, text, menu] = advice(); card.style.setProperty("--c", color); card.replaceChildren(h("h4", null, title), h("p", null, text), h("p", null, h("b", null, "Bấm ở đâu: "), menu)); };
    const ask = (text, key, options) => h("div", null, h("span", null, text), choice(text, options, state[key], v => { state[key] = v; draw(); }));
    row.append(ask("Clip gốc chưa có hiệu ứng thì sao?", "why", [["footage", "Đã giật"], ["effect", "Vẫn mượt"]]), ask("Chậm tới mức nào?", "much", [["bit", "Chậm chút ít"], ["lot", "Rất giật"]]), ask("Có mang sang máy khác không?", "move", [["no", "Không"], ["yes", "Có"]]));
    root.append(row, card); card.setAttribute("aria-live", "polite"); draw();
  };

  demos["m12-01/i2"] = root => {
    const clips = [["Rec.709 nhẹ", 0, 3, C.gray, "light"], ["H.264", 3, 3, C.blue, "codec"], ["Khử nhiễu", 6, 3, C.coral, "noise"], ["Fusion", 9, 3, C.violet, "fusion"]], FADE = [5.6, .8, "fade"];
    let mode = "smart", flagged = false; const done = new Set(), stage = h("div"), note = out();
    const wants = kind => mode === "smart" ? kind !== "light" : mode === "user" ? kind === "fusion" || (kind === "noise" && flagged) : false;
    const list = () => [...clips.map(clip => [clip[4], clip[1], clip[2]]), [FADE[2], FADE[0], FADE[1]]].filter(([kind]) => wants(kind));
    const draw = () => {
      const need = list(), left = need.filter(([kind]) => !done.has(kind)), bar = h("div", { class: "cachebar" }, need.map(([kind, start, length]) => h("i", { style: { left: `${start / 12 * 100}%`, width: `${length / 12 * 100}%`, "--c": done.has(kind) ? "#4f8fe8" : "#e0504a", "z-index": kind === "fade" ? 2 : 1 } })));
      stage.replaceChildren(h("div", { class: "cachewrap" }, bar), strip(null, [{ name: "V1", clips: [...clips.map(([label, start, dur, color, id]) => ({ id, label, start, dur, color })), { id: "fade", label: "", start: FADE[0], dur: FADE[1], color: "#e9edf2" }] }], 12));
      note.replaceChildren(h("b", null, mode === "off" ? "Cache tắt. " : left.length ? `Còn ${left.length} đoạn chờ tính. ` : need.length ? (mode === "user" && !flagged ? "Phần được cache đã xong. " : "Tất cả đã tính xong, phát mượt. ") : "Không có gì để cache. "), { off: "Mọi thứ được tính ngay khi phát.", smart: "Smart tự nhận H.264, khử nhiễu, Fusion và transition. Clip nhẹ thì bỏ qua.", user: flagged ? "User làm phần bạn đánh dấu, cộng Fusion theo mặc định." : "User chỉ làm Fusion theo mặc định. Clip khử nhiễu vẫn giật cho tới khi bạn đánh dấu." }[mode]);
      play.disabled = !left.length; edit.disabled = !done.has("noise") || !wants("noise"); flag.disabled = mode !== "user";
    };
    const play = btn("Phát hết một lượt", () => { list().forEach(([kind]) => done.add(kind)); draw(); }), edit = btn("Sửa clip khử nhiễu", () => { done.delete("noise"); draw(); });
    const flag = h("button", { type: "button", class: "btn small", "aria-pressed": "false", onclick() { flagged = !flagged; this.setAttribute("aria-pressed", String(flagged)); draw(); } }, "Đánh dấu clip khử nhiễu");
    root.append(h("div", { class: "d-ctl" }, choice("Render Cache", [["off", "Off"], ["smart", "Smart"], ["user", "User"]], mode, v => { mode = v; draw(); }), h("div", { class: "marks" }, play, edit, flag)), stage, h("p", { class: "dim", style: { "margin-top": "8px" } }, "Đỏ là đang chờ, xanh dương là đã xong. Khối trắng là transition."), note);
    draw();
  };

  /* ===== m12-02 đến m12-08 ===== */
  const hanoiTown = (() => { let keep; return () => { if (keep) return keep; const cv = document.createElement("canvas"); cv.width = 960; cv.height = 540; const g = cv.getContext("2d"), sky = g.createLinearGradient(0, 0, 0, 330); sky.addColorStop(0, "#7fb0d6"); sky.addColorStop(1, "#dfe9ec"); g.fillStyle = sky; g.fillRect(0, 0, 960, 540); g.fillStyle = "#7c97a6"; g.beginPath(); g.moveTo(0, 300); [[140, 180], [260, 250], [430, 130], [600, 260], [760, 170], [960, 290]].forEach(p => g.lineTo(...p)); g.lineTo(960, 540); g.lineTo(0, 540); g.fill(); const random = seeded(4); for (let i = 0; i < 9; i++) { const x = 20 + i * 104, w = 92, t = 200 + random() * 90; g.fillStyle = ["#c98f52", "#d9b56a", "#b0694d", "#8fa88a", "#c9a27e"][i % 5]; g.fillRect(x, t, w, 420 - t); g.fillStyle = "#7d3f2f"; g.beginPath(); g.moveTo(x - 7, t); g.lineTo(x + w / 2, t - 32); g.lineTo(x + w + 7, t); g.fill(); g.fillStyle = "#2f3a42"; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (t + 22 + r * 46 < 390) g.fillRect(x + 12 + c * 26, t + 18 + r * 46, 15, 24); } g.fillStyle = "#66635c"; g.fillRect(0, 420, 960, 120); g.strokeStyle = "#8b877d"; g.lineWidth = 2; for (let x = -200; x < 1200; x += 42) { g.beginPath(); g.moveTo(x, 540); g.lineTo(480 + (x - 480) * .45, 420); g.stroke(); } g.fillStyle = "#1f2a30"; g.fillRect(470, 300, 10, 140); g.fillStyle = "#c23a2e"; g.fillRect(480, 300, 112, 34); g.fillStyle = "#fff"; g.font = "700 21px sans-serif"; g.fillText("PHỞ 24H", 485, 325); return keep = cv; }; })();
  const softCopy = (canvas, source, sx, sy, sw, sh, factor) => { const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height; if (factor <= 1) { g.imageSmoothingQuality = "high"; g.drawImage(source, sx, sy, sw, sh, 0, 0, W, H); return; } const low = document.createElement("canvas"); low.width = Math.max(4, Math.round(W / factor)); low.height = Math.max(4, Math.round(H / factor)); const lg = low.getContext("2d"); lg.imageSmoothingQuality = "high"; lg.drawImage(source, sx, sy, sw, sh, 0, 0, low.width, low.height); g.imageSmoothingQuality = "high"; g.drawImage(low, 0, 0, W, H); };
  const frameCanvas = label => h("canvas", { width: "480", height: "270", class: "pic", role: "img", "aria-label": label });

  demos["m12-02/i1"] = root => {
    const clips = { k8: ["8K", 7680], k4: ["4K", 3840], hd: ["HD", 1920], low: ["720p", 1280] }, lines_ = { hd: ["HD", 1920], uhd: ["4K", 3840] }, state = { clip: "k4", line: "hd", zoom: 100 }, canvas = frameCanvas("Hình ra"), map = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const src = clips[state.clip][1], tl = lines_[state.line][1], ratio = src / tl * 100 / state.zoom, part = 100 / state.zoom, w = 960 * part, t = 540 * part, x = 520 - 520 * part, y = 318 - 318 * part;
      softCopy(canvas, hanoiTown(), x, y, w, t, Math.max(1, 1 / ratio * 1.6));
      map.innerHTML = svgBox(300, 169, "Vùng lấy từ file gốc", `<rect x="10" y="10" width="280" height="149" fill="#33475a"/><path d="M10 110l50-46 40 26 60-44 60 48 70-30v95H10z" fill="#4f6a7c"/><rect x="${10 + x / 960 * 280}" y="${10 + y / 540 * 149}" width="${280 * part}" height="${149 * part}" fill="#f2b84b" fill-opacity=".25" stroke="#f2b84b" stroke-width="2"/>`);
      note.replaceChildren(h("b", null, ratio >= 1 ? "Vẫn nét. " : ratio > .85 ? "Bắt đầu mềm. " : "Mềm rõ. "), `Mỗi pixel ra lấy từ ${ratio.toFixed(2)} pixel gốc. ${src < tl ? "Clip đã nhỏ hơn Timeline sẵn rồi." : `Phóng được tối đa ${Math.round(src / tl * 100)}%.`}`, ratio < .85 ? " Muốn hơn thì dùng Super Scale." : "");
    };
    root.append(h("div", { class: "d-ctl" }, h("div", null, h("span", { class: "lab" }, "Clip"), choice("Cỡ clip", Object.entries(clips).map(([k, [n]]) => [k, n]), state.clip, v => { state.clip = v; draw(); })), h("div", null, h("span", { class: "lab" }, "Timeline"), choice("Cỡ Timeline", Object.entries(lines_).map(([k, [n]]) => [k, n]), state.line, v => { state.line = v; draw(); }))), h("div", { class: "duo" }, titled("Hình ra", canvas), titled("Vùng lấy từ file gốc", map)), h("div", { class: "srows" }, slide("Zoom %", 100, 500, 5, 100, v => { state.zoom = v; draw(); })), note);
    draw();
  };

  demos["m12-02/i2"] = root => {
    const clips = { tall: ["Clip dọc", 9 / 16, 200], old: ["Clip 4:3", 4 / 3, 190], wide: ["Clip rất rộng", 2.39, 250] }, ways = { fit: ["Scale entire image to fit", "Hiện đủ hình, phần thiếu là viền đen."], crop: ["Scale full frame with crop", "Đầy khung, phần dư bị cắt."], none: ["Center crop with no resizing", "Giữ đúng từng pixel, không co giãn."], stretch: ["Stretch frame to all corners", "Kéo cho đầy, người bị béo hoặc gầy."] }, state = { clip: "tall", way: "fit" }, stage = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const W = 320, H = 180, r = clips[state.clip][1]; let w, t; if (state.way === "fit") { w = Math.min(W, H * r); t = w / r; } else if (state.way === "crop") { w = Math.max(W, H * r); t = w / r; } else if (state.way === "none") { t = clips[state.clip][2]; w = t * r; if (state.clip === "old") { t = 90; w = 120; } } else { w = W; t = H; }
      const cx = 310, cy = 160, k = t / 180, kx = w / (180 * r), art = `<g transform="translate(${cx - w / 2} ${cy - t / 2}) scale(${kx} ${k})"><rect width="${180 * r}" height="180" fill="#8fb4d3"/><path d="M0 120L${60 * r} 60 ${110 * r} 105 ${180 * r} 70V180H0z" fill="#5f7c6b"/><circle cx="${90 * r}" cy="92" r="26" fill="#d6a582"/><path d="M${90 * r - 42} 180q4-60 42-60t42 60z" fill="#a8432f"/></g>`;
      stage.innerHTML = `<svg viewBox="0 0 620 320" role="img" aria-label="Clip trong khung Timeline"><defs><clipPath id="tlbox"><rect x="${cx - W / 2}" y="${cy - H / 2}" width="${W}" height="${H}"/></clipPath></defs><rect width="620" height="320" rx="6" fill="#16181b"/><g opacity=".22">${art}</g><rect x="${cx - W / 2}" y="${cy - H / 2}" width="${W}" height="${H}" fill="#000"/><g clip-path="url(#tlbox)">${art}</g><rect x="${cx - W / 2}" y="${cy - H / 2}" width="${W}" height="${H}" fill="none" stroke="#f2b84b" stroke-width="2.5"/></svg>`;
      note.replaceChildren(h("b", null, `${ways[state.way][0]}. `), ways[state.way][1]);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Clip", Object.entries(clips).map(([k, [n]]) => [k, n]), state.clip, v => { state.clip = v; draw(); }), choice("Cách xử lý", [["fit", "Fit"], ["crop", "Fill, crop"], ["none", "Không đổi cỡ"], ["stretch", "Stretch"]], state.way, v => { state.way = v; draw(); })), stage, note);
    draw();
  };

  demos["m12-02/i3"] = root => {
    const names = { edit: "Edit sizing", resize: "Resize trong Fusion", trans: "Transform trong Fusion", input: "Input sizing", output: "Output sizing" }, state = { down: "edit", up: "input" }, canvas = frameCanvas("Kết quả"), note = out();
    const draw = () => { const fusion = state.down === "resize" || state.down === "trans", lose = state.up === "output" || fusion && !(state.down === "trans" && state.up === "trans"); softCopy(canvas, hanoiTown(), 0, 0, 960, 540, lose ? 5 : 1); note.replaceChildren(h("b", null, lose ? "Mờ. " : "Nét như gốc. "), lose ? state.up === "output" ? "Output sizing phóng cái hình nhỏ 20%, không quay lại file gốc." : state.down === "resize" ? "Resize đổi cỡ thật, chi tiết mất ngay tại node đó." : "Hình ra khỏi Fusion ở cỡ nhỏ trở thành gốc mới cho các trang sau." : "Resolve gộp hai phép tính rồi mới lấy hình từ file gốc."); };
    root.append(h("div", { class: "d-ctl" }, h("div", null, h("span", { class: "lab" }, "Thu còn 20%"), choice("Thu ở", [["edit", "Edit"], ["trans", "Fusion Transform"], ["resize", "Fusion Resize"]], state.down, v => { state.down = v; draw(); })), h("div", null, h("span", { class: "lab" }, "Phóng lại 100%"), choice("Phóng ở", [["trans", "Fusion Transform"], ["input", "Input"], ["output", "Output"]], state.up, v => { state.up = v; if (v === "trans" && state.down === "edit") note.replaceChildren(h("b", null, "Fusion chạy trước Edit. "), "Thứ tự này không có thật, hãy thu ở Fusion."); else draw(); }))), canvas, note);
    draw();
  };

  demos["m12-03/i1"] = root => {
    const cases = { ok: ["Bình thường", 1, 1, "Mọi thứ nối đủ.", ""], drive: ["Rút ổ cứng", 1, 0, "Unlinked. ", "Cắm lại ổ, hoặc Relink Selected Clips. Màu và metadata còn nguyên."], move: ["Đổi tên thư mục", 1, 0, "Unlinked. ", "Cây thư mục giữ nguyên thì dùng Change Source Folder, nhanh hơn Relink."], bin: ["Xóa khỏi Media Pool", 0, 0, "Missing. ", "Nhập lại media rồi conform. Remote grade và metadata tự gõ bị mất."], name: ["Đổi tên file trên ổ", 1, 0, "Unlinked và khó tìm. ", "Relink tìm theo tên nên không thấy. Đổi lại tên cũ là cách nhanh nhất."] }; let key = "drive"; const stage = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const [, a, b, head, fix] = cases[key], box = (x, title, sub, dead) => `<rect x="${x}" y="46" width="160" height="88" rx="7" fill="${dead ? "#241d1e" : "#23282e"}" stroke="${dead ? "#8a3a34" : "#4a5059"}" ${dead ? 'stroke-dasharray="6 5"' : ""}/><text x="${x + 80}" y="78" text-anchor="middle" font-size="15" ${dead ? 'fill="#8b929b"' : ""}>${title}</text><text x="${x + 80}" y="106" text-anchor="middle" font-size="11.5" fill="#a4abb5">${sub}</text>`, link = (x, ok, name) => `<path d="M${x} 90h${ok ? 60 : 18}${ok ? "" : `m24 0h18`}" stroke="${ok ? "#6fcf6a" : "#ef5148"}" stroke-width="5"/>${ok ? "" : `<path d="M${x + 23} 82l14 16m0-16l-14 16" stroke="#ef5148" stroke-width="3"/>`}<text x="${x + 30}" y="70" text-anchor="middle" font-size="12">${name}</text>`;
      stage.innerHTML = svgBox(620, 170, "Hai mối nối của một clip", box(10, "Timeline", "clip trong bản dựng") + link(170, a, "conform") + box(230, "Media Pool", key === "bin" ? "đã bị xóa" : "màu, metadata", key === "bin") + link(390, b, "relink") + box(450, "Ổ cứng", { drive: "ổ đã rút", move: "thư mục tên khác", name: "file tên khác" }[key] || "A001_C003.braw", key === "drive"));
      note.replaceChildren(h("b", null, head), fix);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Chuyện gì xảy ra", Object.entries(cases).map(([k, [n]]) => [k, n]), key, v => { key = v; draw(); })), stage, note);
    draw();
  };

  demos["m12-03/i2"] = root => {
    const files = [["A001_C003.mov", "10:02", "A001", "bản nhẹ dùng để dựng"], ["A001_C003.braw", "10:02", "A001", "file gốc máy A"], ["B001_C003.mov", "10:02", "B001", "máy B, cùng giờ"], ["A001_C003_v2.mov", "10:02", "A001", "bản xuất lại, tên khác"]], state = { kind: "xml", ext: false, reel: false }, list = h("div", { style: { display: "grid", gap: "7px" } }), want = h("p"), note = out(), base = n => n.replace(/\.[^.]+$/, "");
    const draw = () => {
      const edl = state.kind === "edl", hit = files.map(([name, , reel]) => edl ? (state.reel ? reel === "A001" : true) : state.ext ? base(name) === "A001_C003" : name === "A001_C003.mov"), n = hit.filter(Boolean).length;
      want.replaceChildren(h("b", null, "Đang tìm: "), edl ? `timecode 10:02${state.reel ? ", reel A001" : ", không có reel"}` : `${state.ext ? "A001_C003 (bỏ qua đuôi)" : "A001_C003.mov"}, timecode 10:02`);
      list.replaceChildren(...files.map(([name, tc, reel, what], i) => h("div", { style: { display: "flex", "flex-wrap": "wrap", gap: "4px 14px", padding: "9px 12px", "border-radius": "6px", background: hit[i] ? "#21392f" : "#1c1f23", color: hit[i] ? "#e9f3ee" : "#9aa1aa", border: `1px solid ${hit[i] ? "#4f9a86" : "transparent"}` } }, h("b", { style: { "min-width": "150px" } }, name), h("span", null, tc), h("span", null, reel), h("span", { style: { opacity: ".8" } }, what))));
      note.replaceChildren(h("b", null, n === 1 ? "Khớp đúng một file. " : n > 1 ? `Có ${n} file cùng khớp. ` : "Không khớp. "), n === 1 ? "Clip được nối ngay." : edl ? "EDL không nhìn tên file. Bật reel name, rồi chia bin để loại bớt." : "Hai bản cùng tên sinh ra dấu <!>. Để bản gốc ở một bin riêng rồi Reconform From Bins.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Loại file", [["xml", "XML, AAF"], ["edl", "EDL"]], state.kind, v => { state.kind = v; draw(); }), toggles([["ext", "Ignore file extensions"], ["reel", "Reel names"]], state, draw)), want, list, note);
    draw();
  };

  demos["m12-03/i3"] = root => {
    const shots = { ok: ["Shot 12", "Khớp. ", "Hai hình giống hệt nên Difference đen hoàn toàn."], size: ["Shot 27", "Lệch cỡ. ", "Mọi đường nét hiện viền sáng, càng xa tâm càng dày. Bản dựng có phóng nhẹ mà ta chưa nhận."], slip: ["Shot 41", "Lệch thời gian. ", "Chỉ xe chuyển động sáng lên, cảnh đứng yên thì đen. Clip lệch vài frame."], color: ["Shot 58", "Khác màu. ", "Cả hình sáng lên đều, không có viền. Conform đúng, chỉ khác màu."] }, state = { shot: "size", view: "diff" }, canvas = frameCanvas("So sánh"), note = out();
    const paintShot = (g, ref) => { const zoom = state.shot === "size" && !ref ? 1.05 : 1; g.save(); g.filter = state.shot === "color" && !ref ? "brightness(1.18) saturate(.7)" : "none"; g.translate(240, 135); g.scale(zoom, zoom); g.translate(-240, -135); g.drawImage(hanoiTown(), 0, 0, 480, 270); const x = 150 + (state.shot === "slip" && !ref ? 26 : 0); g.fillStyle = "#c9b23a"; g.fillRect(x, 212, 84, 24); g.fillRect(x + 15, 198, 48, 18); g.fillStyle = "#22262a"; g.beginPath(); g.arc(x + 18, 237, 8, 0, 7); g.arc(x + 66, 237, 8, 0, 7); g.fill(); g.restore(); };
    const draw = () => { const g = canvas.getContext("2d"); g.globalCompositeOperation = "source-over"; paintShot(g, true); if (state.view === "diff") { g.globalCompositeOperation = "difference"; paintShot(g, false); g.globalCompositeOperation = "source-over"; } else if (state.view === "wipe") { g.save(); g.beginPath(); g.rect(240, 0, 240, 270); g.clip(); paintShot(g, false); g.restore(); g.fillStyle = "#fff"; g.fillRect(239, 0, 2, 270); } else if (state.view === "mine") paintShot(g, false); note.replaceChildren(h("b", null, shots[state.shot][1]), shots[state.shot][2]); };
    root.append(h("div", { class: "d-ctl" }, choice("Shot", Object.entries(shots).map(([k, [n]]) => [k, n]), state.shot, v => { state.shot = v; draw(); }), choice("Xem", [["ref", "Tham chiếu"], ["mine", "Timeline"], ["wipe", "Wipe"], ["diff", "Difference"]], state.view, v => { state.view = v; draw(); })), canvas, note);
    draw();
  };

  demos["m12-04/i1"] = root => {
    const state = { nle: "pr", two: true, at: 0 }, stage = h("div", { class: "flat" }), note = out();
    const plan = () => { const avid = state.nle === "avid", file = avid ? "AAF" : "XML", name = avid ? "Avid" : "Premiere", all = [["Dọn timeline", name, "Dồn về V1, bỏ track tắt, render hiệu ứng lạ.", "Để sót track tắt có clip, Resolve vẫn đòi file."], [`Xuất ${file}`, name, avid ? "Bật AAF Edit Protocol, media là DNxHD MXF." : "Final Cut Pro XML, kèm một file H.264 tham chiếu.", "Quên file tham chiếu thì không có gì để so."], ["Nhập và nối", "Resolve", "Ctrl-Shift-I, bật Use sizing information, bỏ qua đuôi file nếu đổi sang file gốc.", "Clip đỏ: xem unlinked hay missing."], ["Tô màu", "Resolve", "Kiểm conform bằng Difference rồi mới tô.", "Tô trước khi conform đúng là làm hai lần."]]; return state.two ? [...all, ["Render từng clip", "Resolve", `Preset ${avid ? "Avid AAF" : "Premiere XML"}, handles 24 frame, Unique Filename.`, "Trùng tên thì clip đè lên nhau."], [`Mở ${file} mới`, name, avid ? "Chép clip vào Avid MediaFiles/MXF/số mới, rồi nhập AAF." : "Nhập XML nằm trong thư mục vừa render.", avid ? "Thư mục không đặt bằng số thì Avid không quét." : "Mở nhầm XML cũ thì thấy hình chưa có màu."]] : [...all, ["Chữ, âm thanh, xuất", "Resolve", "Thêm tiêu đề, mix, rồi Deliver một file duy nhất.", "Còn sửa cắt dựng thì sửa ngay trong Resolve."]]; };
    const draw = () => {
      const steps = plan(); state.at = Math.min(state.at, steps.length - 1); const W = 620 / steps.length;
      stage.innerHTML = `<svg viewBox="0 0 620 176" role="group" aria-label="Các chặng"><rect width="620" height="176" rx="6" fill="#16181b"/><rect y="10" width="620" height="74" fill="#6aa5e0" fill-opacity=".08"/><rect y="92" width="620" height="74" fill="#d9a441" fill-opacity=".08"/><text x="8" y="24" font-size="11" fill="#8fbdec">${state.nle === "avid" ? "Avid" : "Premiere"}</text><text x="8" y="162" font-size="11" fill="#e8c27a">Resolve</text>${steps.map(([, who], i) => { const y = p => p[1] === "Resolve" ? 126 : 52; return i ? `<path d="M${(i - .5) * W} ${y(steps[i - 1])}C${i * W} ${y(steps[i - 1])} ${i * W} ${y(steps[i])} ${(i + .5) * W} ${y(steps[i])}" fill="none" stroke="#4a5059" stroke-width="3"/>` : ""; }).join("")}${steps.map((p, i) => { const y = p[1] === "Resolve" ? 126 : 52, on = i === state.at; return `<g data-i="${i}" style="cursor:pointer"><circle cx="${(i + .5) * W}" cy="${y}" r="17" fill="${on ? "#f2b84b" : p[1] === "Resolve" ? "#6b5325" : "#2f4c6b"}"/><text x="${(i + .5) * W}" y="${y + 5}" text-anchor="middle" font-size="14" fill="${on ? "#17181a" : "#fff"}">${i + 1}</text></g>`; }).join("")}</svg>`;
      stage.querySelectorAll("[data-i]").forEach(node => node.addEventListener("click", () => { state.at = +node.dataset.i; draw(); }));
      const [name, who, todo, trap] = steps[state.at]; note.replaceChildren(h("b", null, `${state.at + 1}. ${name}, ở ${who}. `), todo, h("br"), h("span", { class: "dim" }, `Hay sai: ${trap}`));
    };
    root.append(h("div", { class: "d-ctl" }, choice("Phần mềm dựng", [["pr", "Premiere"], ["avid", "Avid"]], state.nle, v => { state.nle = v; draw(); }), choice("Lộ trình", [["one", "Một chiều"], ["two", "Hai chiều"]], "two", v => { state.two = v === "two"; draw(); }), h("div", { class: "marks" }, btn("Lùi", () => { state.at = Math.max(0, state.at - 1); draw(); }), btn("Tiếp", () => { state.at = Math.min(plan().length - 1, state.at + 1); draw(); }))), stage, note);
    draw();
  };

  demos["m12-04/i2"] = root => {
    const lens = [62, 48, 90, 36, 74, 58, 110, 44, 78], tints = ["#8c5a43", "#4f7fa8", "#5f8a5a", "#a88a45", "#7a5a94", "#b0604f", "#467d7a", "#93783e", "#56689a"], total = lens.reduce((a, b) => a + b); let cut = false, fps = 1; const stage = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const X = f => 10 + Math.min(1, f / total) * 600; let at = 0, marks = "", worst = 0; const blocks = lens.map((n, i) => { const x = X(at); at += n; return `<rect x="${x}" y="40" width="${X(at) - x}" height="64" fill="${tints[i]}"/>`; }).join(""); at = 0; lens.forEach((n, i) => { at += n; if (i < lens.length - 1 && cut) { const p = at * fps, off = Math.abs(p - at); worst = Math.max(worst, off); marks += `<path d="M${X(p)} 28V116" stroke="${off < 1 ? "#fff" : "#ef5148"}" stroke-width="2.5"/>`; } });
      stage.innerHTML = svgBox(620, 140, "File phim và điểm cắt", `<text x="10" y="22" font-size="12">PHIM_da_xuat.mov</text>${blocks}${marks}<text x="610" y="134" text-anchor="end" font-size="11" fill="#a4abb5">${cut ? "9 clip rời" : "1 clip liền"}</text>`);
      note.replaceChildren(h("b", null, !cut ? "Một file liền. " : worst < 1 ? "Cắt đúng. " : `Lệch tới ${Math.round(worst)} frame. `), !cut ? "Bấm Nhập Preconformed EDL." : worst < 1 ? "Mỗi shot thành một clip, sẵn sàng tô màu." : "Đầu phim gần đúng, càng về cuối càng lệch. Đó là dấu hiệu sai Timeline frame rate.");
    };
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, btn("Nhập Preconformed EDL", () => { cut = true; draw(); }), btn("Làm lại", () => { cut = false; draw(); })), choice("fps của project", [["24", "24, đúng"], ["25", "25, sai"]], "24", v => { fps = v === "24" ? 1 : 24 / 25; draw(); })), stage, note);
    draw();
  };

  const CUTS = [[38, .92, "cut"], [81, .78, "cut"], [119, .97, "cut"], [150, .55, "flash", "Đèn flash: frame giữa trắng xóa, hai bên vẫn cùng một shot."], [186, .85, "cut"], [214, .42, "cut", "Hai shot cùng màu và sáng nên cột thấp, dễ bị sót."], [243, .9, "cut"], [268, .22, "fade"], [271, .33, "fade"], [274, .46, "cut", "Giữa dissolve: giữ một điểm này là đủ."], [277, .34, "fade"], [280, .2, "fade"], [318, .88, "cut"], [347, .38, "pan", "Lia máy nhanh: hình nhòe hẳn nhưng vẫn cùng một shot."], [382, .95, "cut"]];
  const thumb = (x, y, kind, seed) => { const hue = (seed * 67) % 360, s = kind === "flash" ? 92 : 45; return `<rect x="${x}" y="${y}" width="112" height="63" rx="3" fill="hsl(${hue} ${kind === "flash" ? 10 : 32}% ${s}%)"/><circle cx="${x + 30 + seed % 5 * 12}" cy="${y + 28}" r="13" fill="hsl(${(hue + 40) % 360} 45% ${kind === "flash" ? 96 : 66}%)"/><rect x="${x}" y="${y + 46}" width="112" height="17" fill="hsl(${hue} 30% ${kind === "flash" ? 84 : 26}%)"/>`; };

  demos["m12-05/i1"] = root => {
    let bar = .3, at = 0, gone = new Set(); const stage = h("div", { class: "flat" }), trio = h("div", { class: "flat", style: { "margin-top": "10px" } }), note = out(), X = f => 12 + f / 400 * 596, kept = () => CUTS.map((c, i) => i).filter(i => CUTS[i][1] >= bar && !gone.has(i));
    const draw = () => {
      const keep = kept(), good = keep.filter(i => CUTS[i][2] === "cut").length, wrong = keep.length - good, all = CUTS.filter(c => c[2] === "cut").length, y = v => 128 - v * 108;
      stage.innerHTML = `<svg viewBox="0 0 620 140" role="group" aria-label="Đồ thị điểm cắt"><rect width="620" height="140" rx="6" fill="#16181b"/>${CUTS.map(([f, v], i) => `<g data-i="${i}" style="cursor:pointer"><rect x="${X(f) - 5}" y="8" width="10" height="124" fill="transparent"/><path d="M${X(f)} 128V${y(v)}" stroke="${!keep.includes(i) ? "#4a5059" : i === at ? "#fff" : "#6fcf6a"}" stroke-width="${i === at ? 4 : 3}"/></g>`).join("")}<path d="M12 ${y(bar)}H608" stroke="#e05a9b" stroke-width="2"/></svg>`;
      stage.querySelectorAll("[data-i]").forEach(n => n.addEventListener("click", () => { at = +n.dataset.i; draw(); }));
      const [f, , kind, why] = CUTS[at], a = at + 2, same = kind !== "cut"; trio.innerHTML = svgBox(380, 92, "Ba khung hình", [[8, same && kind !== "flash" ? a + 3 : same ? a : a + 9, "n"], [134, a + (kind === "cut" ? 3 : 3), kind], [260, a + 3, kind === "flash" ? "n" : kind]].map(([x, seed, k], i) => thumb(x, 6, k === "flash" ? "flash" : "n", kind === "flash" ? a : seed) + `<text x="${x + 56}" y="84" text-anchor="middle" font-size="10.5" fill="#a4abb5">${["frame trước", "frame này", "frame sau"][i]}</text>`).join(""));
      note.replaceChildren(h("b", null, `Đúng ${good}/${all}, nhầm ${wrong}, sót ${all - good}. `), h("span", { class: "dim" }, `Frame ${f}: ${why || (kind === "cut" ? "Khác, giống, giống. Cắt đúng." : "Một phần của dissolve. Dùng Prune cho cả cụm.")}`));
    };
    root.append(stage, h("div", { class: "srows" }, slide("Tin cậy", .05, .98, .01, bar, v => { bar = v; draw(); })), h("div", { class: "marks", style: { margin: "10px 0" } }, btn("Delete điểm này", () => { gone.add(at); draw(); }), btn("Prune cụm dissolve", () => { [7, 8, 10, 11].forEach(i => gone.add(i)); draw(); }), btn("Làm lại", () => { gone = new Set(); draw(); })), trio, note);
    at = 3; draw();
  };

  demos["m12-05/i2"] = root => {
    const quizzes = [["cut", 3, 11, 11], ["same", 6, 6, 6], ["flash", 9, 9, 9], ["cut", 14, 2, 2], ["same", 8, 8, 8], ["cut", 5, 17, 17], ["flash", 12, 12, 12], ["cut", 7, 7.5, 7.5]], why = { cut: "Khác, giống, giống.", same: "Giống, giống, giống. Vẫn trong một shot.", flash: "Chớp sáng ở frame giữa, trước và sau vẫn một cảnh." }; let at = 0, score = 0, done = false; const stage = h("div", { class: "flat" }), note = out();
    const draw = text => { const q = quizzes[Math.min(at, 7)]; stage.innerHTML = svgBox(400, 100, "Ba frame", [1, 2, 3].map((k, i) => thumb(14 + i * 128, 10, q[0] === "flash" && k === 2 ? "flash" : "n", q[k])).join("")); note.replaceChildren(h("b", null, done ? `Xong, đúng ${score} trên 8. ` : `Câu ${at + 1} trên 8. `), text || "Đây có phải điểm cắt thật không?"); };
    const answer = yes => () => { if (done) return; const q = quizzes[at], real = q[0] === "cut", good = real === yes; score += good; const text = `${good ? "Chính xác." : "Chưa đúng."} ${why[q[0]]}`; if (at === 7) { done = true; draw(text); return; } at++; draw(text); };
    root.append(stage, h("div", { class: "marks", style: { margin: "10px 0" } }, btn("Đúng là điểm cắt", answer(true)), btn("Cắt nhầm", answer(false)), btn("Làm lại", () => { at = score = 0; done = false; draw(); })), note);
    draw();
  };

  demos["m12-06/i1"] = root => {
    const sets = { client: { rec: true, src: false, name: false, date: true, logo: true, draft: true }, daily: { rec: false, src: true, name: true, date: false, logo: false, draft: false }, final: {} }, state = { ...sets.client, low: true, op: .55 }, stage = h("div", { class: "flat" }), picks = h("div"), note = out();
    const draw = () => {
      const tag = (x, y, text, anchor = "middle", size = 17) => { const w = text.length * size * .56 + 18, left = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x; return `<rect x="${left}" y="${y - size - 4}" width="${w}" height="${size + 12}" rx="3" fill="#000" fill-opacity="${state.op}"/><text x="${left + w / 2}" y="${y}" text-anchor="middle" font-size="${size}" fill="#fff">${text}</text>`; }, base = state.low ? 252 : 34, n = ["rec", "src", "name", "date", "logo", "draft"].filter(k => state[k]).length;
      stage.innerHTML = `<svg viewBox="0 0 480 270" role="img" aria-label="Bản duyệt"><rect width="480" height="270" rx="6" fill="#86a9c2"/><path d="M0 170L90 90 170 150 270 70 380 160 480 110V270H0z" fill="#5d7a83"/><rect y="196" width="480" height="74" fill="#5b5747"/><circle cx="250" cy="130" r="30" fill="#d6a582"/><path d="M200 236q4-70 50-70t50 70z" fill="#8c3b33"/>${state.draft ? '<text x="240" y="150" text-anchor="middle" font-size="46" font-weight="700" fill="#fff" fill-opacity=".34" transform="rotate(-14 240 150)">BẢN NHÁP</text>' : ""}${state.logo ? '<g opacity=".8"><circle cx="446" cy="32" r="15" fill="#f2b84b"/><path d="M438 39l8-16 8 16z" fill="#17181a"/></g>' : ""}${state.rec ? tag(240, base, "01:02:14:08") : ""}${state.src ? tag(12, base, "TC 10:28:27:03", "start", 14) : ""}${state.name ? tag(468, base, "A001_C003.braw", "end", 14) : ""}${state.date ? tag(12, 32, "23.12.2026", "start", 13) : ""}</svg>`;
      note.replaceChildren(h("b", null, n ? `${n} trường đang bật. ` : "Sạch, sẵn sàng giao. "), !n ? "Đây phải là bộ được chọn trước khi xuất bản cuối." : state.src && !state.rec ? "Source timecode giúp trợ lý tìm lại đúng đoạn trong ổ." : state.rec && !state.src ? "Record timecode để khách góp ý đúng vị trí trong phim." : "Có đủ hai loại timecode, nhớ ghi chú loại nào là loại nào.");
    };
    const build = () => picks.replaceChildren(toggles([["rec", "Record TC"], ["src", "Source TC"], ["name", "Tên clip"], ["date", "Ngày"], ["logo", "Logo"], ["draft", "BẢN NHÁP"]], state, draw));
    root.append(h("div", { class: "d-ctl" }, choice("Preset", [["client", "KHACH"], ["daily", "DAILIES"], ["final", "KHONG GI"]], "client", v => { ["rec", "src", "name", "date", "logo", "draft"].forEach(k => { state[k] = !!sets[v][k]; }); build(); draw(); }), choice("Vị trí", [["low", "Dưới"], ["top", "Trên"]], "low", v => { state.low = v === "low"; draw(); })), picks, h("div", { style: { height: "10px" } }), stage, h("div", { class: "srows" }, slide("Độ đậm nền", 0, 1, .05, state.op, v => { state.op = v; draw(); })), note);
    build(); draw();
  };

  demos["m12-06/i2"] = root => {
    const clips = [{ Scene: "12", Shot: "A", Take: "3", Clip: "A001_C003", Timeline: "PHIM_v7", Date: "2026-12-23" }, { Scene: "12", Shot: "B", Take: "1", Clip: "A001_C004", Timeline: "PHIM_v7", Date: "2026-12-23" }, { Scene: "", Shot: "", Take: "", Clip: "DJI_0042", Timeline: "PHIM_v7", Date: "2026-12-23" }], labels = { Scene: "%Scene", Shot: "%Shot", Take: "%Take", Clip: "%Clip Name", Timeline: "%Timeline Name", Date: "%Date ISO" }; let parts = ["Scene", "_", "Shot", "_", "Take"]; const bar = h("div", { style: { display: "flex", "flex-wrap": "wrap", gap: "5px", padding: "10px", "border-radius": "6px", background: "var(--sunk)", "min-height": "52px", "align-items": "center" } }), list = h("div", { style: { display: "grid", gap: "6px", "margin-top": "12px" } }), note = out();
    const draw = () => { bar.replaceChildren(...parts.map(p => labels[p] ? h("span", { style: { background: "#3a5f86", color: "#fff", "border-radius": "4px", padding: "3px 8px" } }, labels[p]) : h("b", null, p))); const names = clips.map(c => parts.map(p => labels[p] ? c[p] : p).join("")); list.replaceChildren(...clips.map((c, i) => h("div", { style: { display: "flex", gap: "12px", "flex-wrap": "wrap", padding: "9px 12px", background: "#1c1f23", color: "#e6eaee", "border-radius": "6px" } }, h("span", { style: { "min-width": "110px", opacity: ".7" } }, c.Clip), h("b", { style: { "overflow-wrap": "anywhere" } }, names[i] || "(trống)")))); const hole = names.some(n => !n || /^_|__|_$/.test(n)), twin = new Set(names).size < 3; note.replaceChildren(h("b", null, !parts.length ? "Công thức trống. " : hole ? "Có tên bị hổng. " : twin ? "Có tên trùng nhau. " : "Dùng được. "), !parts.length ? "Bấm một biến để thêm." : hole ? "DJI_0042 chưa điền Scene, Shot, Take nên tên có dấu gạch thừa." : twin ? "Các file sẽ đè lên nhau. Thêm Clip Name hoặc Take." : "Mỗi clip một tên khác nhau."); };
    root.append(h("div", { class: "marks", style: { "margin-bottom": "10px" } }, Object.keys(labels).map(k => btn(labels[k], () => { if (parts.length < 11) parts.push(k); draw(); })), btn("_", () => { if (parts.length < 11) parts.push("_"); draw(); }), btn("Xóa cuối", () => { parts.pop(); draw(); }), btn("Xóa hết", () => { parts = []; draw(); })), bar, list, note);
    draw();
  };

  demos["m12-06/i3"] = root => {
    const words = { phongvan: "#e58a6f", flycam: "#6aa5e0", dem: "#b495e0", hay: "#7fbf6a" }, clips = [["Lan 1", ["phongvan", "hay"]], ["Lan 2", ["phongvan"]], ["Cầu", ["flycam"]], ["Cầu đêm", ["flycam", "dem", "hay"]], ["Chợ", []], ["Chợ đêm", ["dem"]], ["Minh 1", []], ["Sông", ["flycam", "hay"]]].map(([n, k]) => ({ n, k: new Set(k) })); let brush = "hay", want = new Set(["hay"]); const grid = h("div", { style: { display: "grid", "grid-template-columns": "repeat(auto-fill, minmax(110px, 1fr))", gap: "8px" } }), result = h("div", { style: { display: "flex", "flex-wrap": "wrap", gap: "7px", "min-height": "40px" } }), note = out(), rules = h("div", { class: "marks" });
    const dots = c => h("span", { style: { display: "flex", gap: "4px", height: "9px" } }, [...c.k].map(k => h("i", { style: { width: "9px", height: "9px", "border-radius": "50%", background: words[k] } })));
    const draw = () => { grid.replaceChildren(...clips.map((c, i) => h("button", { type: "button", style: { padding: "26px 8px 8px", "border-radius": "6px", border: "1px solid transparent", background: `linear-gradient(hsl(${i * 47} 22% 34%), #1c1f23)`, color: "#fff", "text-align": "left", cursor: "pointer", font: "inherit" }, onclick() { if (c.k.has(brush)) c.k.delete(brush); else c.k.add(brush); draw(); } }, c.n, dots(c)))); rules.replaceChildren(...Object.keys(words).map(k => btn(k, () => { if (want.has(k)) want.delete(k); else want.add(k); draw(); }, { "aria-pressed": String(want.has(k)) }))); const found = want.size ? clips.filter(c => [...want].every(k => c.k.has(k))) : []; result.replaceChildren(...found.map(c => h("span", { style: { background: "var(--sunk)", padding: "7px 12px", "border-radius": "6px" } }, c.n))); note.replaceChildren(h("b", null, `Smart Bin có ${found.length} clip. `), want.size ? `Điều kiện: ${[...want].join(" và ")}. Gắn thêm từ khóa là clip tự nhảy vào.` : "Chọn ít nhất một từ khóa."); };
    root.append(h("div", { class: "d-ctl" }, h("div", null, h("span", { class: "lab" }, "Từ đang gắn"), choice("Từ khóa", Object.keys(words).map(k => [k, k]), brush, v => { brush = v; }))), grid, h("p", { style: { margin: "14px 0 6px" } }, h("b", null, "Điều kiện Smart Bin")), rules, h("div", { style: { height: "10px" } }), result, note);
    draw();
  };

  demos["m12-07/i1"] = root => {
    const state = { n: "one", where: "room", live: false }, stage = h("div", { class: "flat" }), note = out();
    const pc = (x, y, name) => `<rect x="${x - 34}" y="${y - 24}" width="68" height="42" rx="4" fill="#2b3038" stroke="#6aa5e0"/><path d="M${x - 16} ${y + 26}h32" stroke="#6aa5e0" stroke-width="4"/><text x="${x}" y="${y + 2}" text-anchor="middle" font-size="12">${name}</text>`, db = (x, y, name) => `<path d="M${x - 24} ${y - 16}v30q24 14 48 0v-30" fill="#5d4a20" stroke="#d9a441"/><ellipse cx="${x}" cy="${y - 16}" rx="24" ry="8" fill="#7a622b" stroke="#d9a441"/><text x="${x}" y="${y + 38}" text-anchor="middle" font-size="11">${name}</text>`, disk = (x, y, name) => `<rect x="${x - 26}" y="${y - 14}" width="52" height="28" rx="4" fill="#29443a" stroke="#7fbf6a"/><circle cx="${x + 15}" cy="${y}" r="3" fill="#7fbf6a"/><text x="${x}" y="${y + 30}" text-anchor="middle" font-size="11">${name}</text>`, wire = (a, b, c, d) => `<path d="M${a} ${b}L${c} ${d}" stroke="#5a626c" stroke-width="2.5"/>`;
    const draw = () => {
      const kind = state.n === "one" ? "local" : state.where === "room" ? "net" : "cloud"; stage.innerHTML = svgBox(620, 210, "Sơ đồ thư viện", kind === "local" ? wire(310, 80, 220, 140) + wire(310, 80, 400, 140) + pc(310, 62, "Bạn") + db(220, 146, "Thư viện Local") + disk(400, 146, "Footage") : kind === "net" ? wire(120, 60, 230, 130) + wire(310, 60, 230, 130) + wire(500, 60, 230, 130) + wire(120, 60, 410, 130) + wire(310, 60, 410, 130) + wire(500, 60, 410, 130) + pc(120, 50, "Dựng") + pc(310, 50, "Màu") + pc(500, 50, "Tiếng") + db(230, 146, "Project Server") + disk(410, 146, "Footage trên NAS") : wire(130, 110, 310, 60) + wire(490, 110, 310, 60) + `<path d="M262 76q-22-2-20-20 2-16 22-14 8-22 36-18 24 2 30 20 24-2 26 16 0 16-20 16z" fill="#2f3f52" stroke="#6aa5e0"/><text x="306" y="64" text-anchor="middle" font-size="12">Cloud</text>` + pc(130, 110, "Hà Nội") + pc(490, 110, "Sài Gòn") + wire(130, 138, 130, 158) + wire(490, 138, 490, 158) + disk(130, 168, "Footage hoặc proxy") + disk(490, 168, "Footage hoặc proxy"));
      note.replaceChildren(h("b", null, { local: "Local. ", net: "Network. ", cloud: "Cloud. " }[kind]), { local: "Không cần cài gì thêm. Nhớ tự sao lưu mỗi tuần.", net: "Một máy luôn bật chạy Project Server, mạng dây Gigabit, footage trên NAS.", cloud: "Mỗi người một Blackmagic ID, thư viện thuê theo tháng, mỗi nơi có proxy hoặc bản chép footage." }[kind], state.n === "many" ? state.live ? " Bật Multiple User Collaboration để cùng sửa." : " Lần lượt từng người mở, người thứ hai chỉ xem được." : "");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Số người", [["one", "Một mình"], ["many", "Nhiều người"]], state.n, v => { state.n = v; draw(); }), choice("Ở đâu", [["room", "Cùng văn phòng"], ["far", "Ở xa nhau"]], state.where, v => { state.where = v; draw(); }), choice("Cách làm", [["no", "Lần lượt"], ["yes", "Cùng lúc"]], "no", v => { state.live = v === "yes"; draw(); })), stage, note);
    draw();
  };

  demos["m12-07/i2"] = root => {
    const state = { pace: "week", day: 19, what: "disk" }, stage = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const every = { none: 0, week: 7, day: 1 }[state.pace], saves = every ? Array.from({ length: 30 }, (_, i) => i + 1).filter(d => d % every === 0 && d < state.day) : [], off = state.what === "same", last = off ? 0 : saves[saves.length - 1] || 0, lost = state.day - last, X = d => 14 + d * 19.5;
      stage.innerHTML = svgBox(620, 110, "Ba mươi ngày làm phim", `<path d="M14 58H608" stroke="#4a5059" stroke-width="4"/><path d="M14 58H${X(last)}" stroke="#6fcf6a" stroke-width="6"/><path d="M${X(last)} 58H${X(state.day)}" stroke="#ef5148" stroke-width="6"/>${saves.map(d => `<circle cx="${X(d)}" cy="58" r="${every === 1 ? 5 : 8}" fill="${off ? "#5a3432" : "#2f6b4a"}" stroke="${off ? "#ef5148" : "#6fcf6a"}"/>`).join("")}<path d="M${X(state.day) - 8} 30l16 16m0-16l-16 16" stroke="#ef5148" stroke-width="4"/><text x="14" y="98" font-size="11" fill="#a4abb5">ngày 1</text><text x="606" y="98" text-anchor="end" font-size="11" fill="#a4abb5">ngày 30</text>`);
      note.replaceChildren(h("b", null, `Mất ${lost} ngày công. `), off ? "Bản sao lưu nằm cùng ổ với thư viện nên hỏng cùng lúc. Phải để ở ổ khác." : !every ? "Không có gì để khôi phục." : state.what === "up" ? "Restore bản sao lưu bằng Resolve phiên bản cũ." : "Restore bản sao lưu gần nhất, footage vẫn còn.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Sao lưu", [["none", "Không"], ["week", "Hằng tuần"], ["day", "Hằng ngày"]], state.pace, v => { state.pace = v; draw(); }), choice("Sự cố", [["disk", "Hỏng ổ"], ["up", "Nâng cấp lỗi"], ["same", "Hỏng ổ chứa cả bản sao"]], state.what, v => { state.what = v; draw(); })), stage, h("div", { class: "srows" }, slide("Ngày hỏng", 2, 30, 1, state.day, v => { state.day = v; draw(); })), note);
    draw();
  };

  demos["m12-08/i1"] = root => {
    const state = { sync: "proxy", size: 800, up: 40 }, stage = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const gb = state.sync === "none" ? 0 : state.sync === "proxy" ? state.size * .05 : state.size * 1.05, hours = gb * 8000 / state.up / 3600, wide = gb ? Math.max(3, Math.min(20, gb / 42)) : 2, line = (x1, x2) => `<path d="M${x1} 92H${x2}" stroke="${gb ? "#d9a441" : "#4a5059"}" stroke-width="${wide}" ${gb ? "" : 'stroke-dasharray="5 7"'}/>`;
      stage.innerHTML = svgBox(620, 170, "Đồng bộ qua Cloud", `${line(158, 260)}${line(362, 462)}<path d="M158 60H260M362 60H462" stroke="#6aa5e0" stroke-width="3"/><rect x="30" y="40" width="128" height="76" rx="6" fill="#2b3038" stroke="#6aa5e0"/><text x="94" y="72" text-anchor="middle" font-size="14">Hà Nội</text><text x="94" y="96" text-anchor="middle" font-size="11" fill="#a4abb5">có file gốc</text><rect x="260" y="34" width="102" height="88" rx="22" fill="#2f3f52" stroke="#6aa5e0"/><text x="311" y="72" text-anchor="middle" font-size="14">Cloud</text><text x="311" y="96" text-anchor="middle" font-size="11" fill="#a4abb5">${gb ? Math.round(gb) + " GB" : "chỉ project"}</text><rect x="462" y="40" width="128" height="76" rx="6" fill="#2b3038" stroke="${gb ? "#6fcf6a" : "#ef5148"}"/><text x="526" y="72" text-anchor="middle" font-size="14">Sài Gòn</text><text x="526" y="96" text-anchor="middle" font-size="11" fill="#a4abb5">${{ none: "clip đỏ", proxy: "xem proxy", all: "có file gốc" }[state.sync]}</text><text x="30" y="152" font-size="11" fill="#8fbdec">xanh: project</text><text x="130" y="152" font-size="11" fill="#e8c27a">vàng: media</text>`);
      const span = hours < 1 ? `${Math.round(hours * 60)} phút` : hours < 48 ? `${Math.round(hours)} giờ` : `${Math.round(hours / 24)} ngày`; note.replaceChildren(h("b", null, gb ? `Tải lên ${Math.round(gb)} GB, khoảng ${span}. ` : "Không tải media. "), state.sync === "none" ? "Phải chép ổ hoặc tự đồng bộ, rồi đặt Path Mapping." : state.sync === "proxy" ? "Dựng và làm tiếng được ngay. Người tô màu nên có file gốc." : hours > 24 ? "Quá lâu với đường truyền này. Chọn proxy, rồi Sync Original Media cho vài clip cần." : "Mạng đủ nhanh để đồng bộ hết.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Đồng bộ", [["none", "Không"], ["proxy", "Chỉ proxy"], ["all", "Cả file gốc"]], state.sync, v => { state.sync = v; draw(); })), stage, h("div", { class: "srows" }, slide("Footage GB", 50, 3000, 50, state.size, v => { state.size = v; draw(); }), slide("Mạng Mbps", 5, 500, 5, state.up, v => { state.up = v; draw(); })), note, h("p", { class: "dim" }, "Ước tính proxy bằng 5% file gốc. Tốc độ mạng là tốc độ tải lên."));
    draw();
  };

  demos["m12-08/i2"] = root => {
    const bins = ["TAP_01", "TAP_02", "NHAC"], people = { lan: ["Lan", "#e58a6f"], minh: ["Minh", "#6aa5e0"] }; let who = "lan", hold = { lan: { t: "bin", i: 0 }, minh: { t: "clip", i: 4 } }, stale = false; const stage = h("div", { class: "flat" }), note = out(), side = h("div", { class: "marks", style: { margin: "10px 0" } });
    const owner = (t, i) => Object.keys(hold).find(p => hold[p].t === t && hold[p].i === i);
    const draw = text => {
      const badge = (x, y, p) => p ? `<circle cx="${x}" cy="${y}" r="11" fill="${people[p][1]}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="#17181a">${people[p][0][0]}</text>` : "";
      stage.innerHTML = `<svg viewBox="0 0 620 170" role="group" aria-label="Bin và clip đang khóa"><rect width="620" height="170" rx="6" fill="#16181b"/><text x="14" y="24" font-size="12">Trang Edit: bin trong Media Pool</text>${bins.map((b, i) => `<g data-t="bin" data-i="${i}" style="cursor:pointer"><rect x="${14 + i * 150}" y="34" width="138" height="38" rx="5" fill="#262a30" stroke="${owner("bin", i) ? people[owner("bin", i)][1] : "#4a5059"}" stroke-width="2"/><text x="${28 + i * 150}" y="58" font-size="13">${b}</text>${badge(132 + i * 150, 53, owner("bin", i))}</g>`).join("")}<text x="14" y="100" font-size="12">Trang Color: clip trên timeline</text>${[0, 1, 2, 3, 4, 5].map(i => `<g data-t="clip" data-i="${i}" style="cursor:pointer"><rect x="${14 + i * 100}" y="110" width="90" height="48" rx="4" fill="hsl(${i * 52} 26% 32%)" stroke="${owner("clip", i) ? people[owner("clip", i)][1] : "transparent"}" stroke-width="3"/><text x="${22 + i * 100}" y="150" font-size="11">shot ${i + 1}</text>${badge(90 + i * 100, 124, owner("clip", i))}</g>`).join("")}</svg>`;
      stage.querySelectorAll("[data-t]").forEach(n => n.addEventListener("click", () => { const t = n.dataset.t, i = +n.dataset.i, o = owner(t, i), name = t === "bin" ? bins[i] : `shot ${i + 1}`; if (o && o !== who) { draw([`${people[who][0]} chỉ xem được ${name}. `, `${people[o][0]} đang giữ khóa. Nhắn qua chat hoặc chọn chỗ khác.`]); return; } if (o === who) return; hold = { ...hold, [who]: { t, i } }; stale = true; draw([`${people[who][0]} đang giữ ${name}. `, "Chỗ cũ tự mở khóa, việc đã làm được lưu vào project."]); }));
      side.replaceChildren(btn(stale ? "↻ Làm mới, có thay đổi" : "↻ Không có gì mới", () => { stale = false; draw(["Đã cập nhật. ", "Giờ bạn thấy việc người kia vừa làm."]); }));
      const [a, b] = text || ["Hai người, hai chỗ. ", "Chọn đang là ai, rồi bấm vào bin hoặc clip."]; note.replaceChildren(h("b", null, a), b);
    };
    root.append(h("div", { class: "d-ctl" }, choice("Bạn là", [["lan", "Lan"], ["minh", "Minh"]], who, v => { who = v; draw([`Bạn là ${people[v][0]}. `, "Thử bấm vào chỗ người kia đang giữ."]); })), stage, side, note);
    draw();
  };

  /* ===== m13 và m14 ===== */
  const say = (note, head, ...rest) => note.replaceChildren(h("b", null, `${head} `), ...rest);
  const cards = items => h("div", { style: { display: "grid", gap: "9px", "grid-template-columns": "repeat(auto-fit, minmax(210px, 1fr))" } }, items.map(([title, text, where, color]) => h("div", { style: { padding: "11px 13px", "border-radius": "7px", background: "#1c1f23", "border-left": `3px solid ${color || C.sand}` } }, h("b", null, title), h("p", { style: { margin: "4px 0" } }, text), where && h("p", { class: "dim" }, where))));

  demos["m13-01/i1"] = root => {
    const kinds = ["good", "blur", "good", "shut", "best", "dark", "good", "blur", "best", "shut", "good", "best"], names = { good: "ổn", best: "rất đẹp", blur: "mất nét", shut: "nhắm mắt", dark: "quá tối" }, state = { at: 0, tag: Array(12).fill(""), star: Array(12).fill(0), show: "all" };
    const grid = h("div", { tabindex: "0", "aria-label": "Lưới ảnh, dùng phím S, X, 0 tới 5 và mũi tên", style: { display: "grid", gap: "7px", "grid-template-columns": "repeat(auto-fill, minmax(104px, 1fr))" } }), big = h("div", { class: "flat" }), note = out();
    const art = i => { const k = kinds[i], hue = (i * 47 + 200) % 360, blur = k === "blur" ? 'filter="url(#pblur)"' : "", smile = k === "best" ? "M-9 9q9 10 18 0" : k === "shut" ? "M-6 12h12" : "M-7 11q7 5 14 0"; return `<svg viewBox="0 0 150 100" role="img" aria-label="Ảnh ${i + 1}"><defs><filter id="pblur"><feGaussianBlur stdDeviation="3"/></filter></defs><g ${blur} opacity="${k === "dark" ? .32 : 1}"><rect width="150" height="100" fill="hsl(${hue} 30% 52%)"/><path d="M0 78l40-26 36 20 32-16 42 24v20H0z" fill="hsl(${hue} 28% 34%)"/><g transform="translate(${62 + i % 3 * 14} 50)"><path d="M-26 52q3-32 26-32t26 32" fill="hsl(${(hue + 150) % 360} 48% 42%)"/><ellipse rx="17" ry="20" fill="#d9a583"/><path d="M-18-4q0-20 18-20t18 20q-8-9-18-9t-18 9" fill="#2a1f1b"/>${k === "shut" ? '<path d="M-10-1h7m6 0h7" stroke="#2a1f1b" stroke-width="2"/>' : '<circle cx="-6" cy="-1" r="2.2" fill="#2a1f1b"/><circle cx="6" cy="-1" r="2.2" fill="#2a1f1b"/>'}<path d="${smile}" stroke="#8a3f33" stroke-width="2.4" fill="none"/></g></g></svg>`; };
    const seen = i => state.show === "all" || state.show === "s" && state.tag[i] === "S" || state.show === "x" && state.tag[i] === "X" || state.show === "4" && state.star[i] >= 4;
    const draw = () => {
      grid.replaceChildren(...kinds.map((_, i) => i).filter(seen).map(i => h("button", { type: "button", tabindex: "-1", "aria-label": `Ảnh ${i + 1}`, onclick: () => { state.at = i; draw(); }, style: { padding: "0", border: `2px solid ${i === state.at ? "#f2b84b" : "transparent"}`, "border-radius": "6px", overflow: "hidden", background: "#1c1f23", opacity: state.tag[i] === "X" ? ".45" : "1", cursor: "pointer" } }, h("div", { class: "flat", html: art(i) }), h("div", { style: { font: "600 12px var(--mono)", padding: "3px 6px", "min-height": "22px", color: state.tag[i] === "X" ? "#ef8a82" : "#f2cf86", "text-align": "left" } }, `${state.tag[i]} ${"★".repeat(state.star[i])}`))));
      if (!grid.children.length) grid.append(h("p", { class: "dim" }, "Không có ảnh nào khớp bộ lọc."));
      big.innerHTML = art(state.at); const done = state.tag.filter(Boolean).length, wrong = state.tag.filter((t, i) => t === "S" && ["blur", "shut", "dark"].includes(kinds[i]) || t === "X" && kinds[i] === "best").length;
      say(note, `Ảnh ${state.at + 1}: ${names[kinds[state.at]]}.`, `Đã xét ${done}/12, giữ ${state.tag.filter(t => t === "S").length}, loại ${state.tag.filter(t => t === "X").length}.${wrong ? ` Có ${wrong} ảnh nên xem lại.` : done === 12 ? " Lượt một xong, giờ chấm sao cho các ảnh giữ lại." : ""}`);
    };
    const move = d => { state.at = (state.at + d + 12) % 12; draw(); }, tag = t => { state.tag[state.at] = state.tag[state.at] === t ? "" : t; move(1); }, rate = n => { state.star[state.at] = n; draw(); };
    grid.addEventListener("keydown", e => { const k = e.key.toUpperCase(); if (k === "S" || k === "X") tag(k); else if (/^[0-5]$/.test(k)) rate(+k); else if (k === "ARROWRIGHT") move(1); else if (k === "ARROWLEFT") move(-1); else return; e.preventDefault(); e.stopPropagation(); });
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, btn("S giữ", () => tag("S")), btn("X loại", () => tag("X")), ...[1, 2, 3, 4, 5].map(n => btn(`${n} sao`, () => rate(n)))), choice("Bộ lọc", [["all", "Tất cả"], ["s", "Đã giữ"], ["x", "Đã loại"], ["4", "Từ 4 sao"]], "all", v => { state.show = v; draw(); })), h("div", { class: "mix" }, grid, big), note, h("p", { class: "dim" }, "Bấm vào lưới rồi dùng phím S, X, 1 tới 5 và mũi tên như trong Photo Page."));
    draw();
  };

  demos["m13-01/i2"] = root => {
    const base = plate(); let key = "light"; const a = pictureCanvas("Trước"), b = pictureCanvas("Sau"), note = out();
    const jobs = { light: ["Mặt hơi tối", "Photo.", "Kéo Exposure và Shadows, vài giây là xong. Không cần sang trang khác.", () => mapPlate(base, (r, g, u) => [r, g, u].map(v => Math.pow(v, .72) * 1.05))], shirt: ["Đổi màu áo", "Color.", "Tạo node, dùng qualifier hoặc Color Warper chọn đúng màu áo. Da và trời giữ nguyên.", () => mapPlate(base, (r, g, u, x, y, p) => region(x, y, p * 4) === "shirt" ? [g * 1.05, r * .6, u * .75] : [r, g, u])], blur: ["Mờ hậu cảnh", "Photo, tab Effects.", "Kéo CineFocus vào ảnh, bấm vào mặt để chọn điểm nét.", () => { const soft = blurPlate(base, 5); return mapPlate(base, (r, g, u, x, y, p) => personAt(x, y, p * 4) ? [r, g, u] : [soft[p * 3], soft[p * 3 + 1], soft[p * 3 + 2]]); }], text: ["Thêm chữ", "Fusion.", "Thêm node Text+, ghép bằng Merge. Quay lại Photo vẫn thấy chữ.", () => base] };
    const draw = () => { showPlate(a, base); showPlate(b, jobs[key][3]()); if (key === "text") titleOn(b); say(note, jobs[key][1], jobs[key][2]); };
    root.append(h("div", { class: "d-ctl" }, choice("Việc cần làm", Object.entries(jobs).map(([k, [n]]) => [k, n]), key, v => { key = v; draw(); })), h("div", { class: "duo" }, titled("Trước", a), titled("Sau", b)), note);
    draw();
  };

  demos["m13-02/i1"] = root => {
    const { rgb } = scene(), sun = new Float32Array(SW * SH * 3), state = { kind: "raw", temp: 0, ev: 0, hi: 0, sh: 0, con: 0, boost: 0, sat: 0 }, canvas = pictureCanvas("Ảnh"), hist = scopeCanvas(), note = out(), rows = h("div", { class: "srows" });
    for (let y = 0, p = 0; y < SH; y++) for (let x = 0; x < SW; x++, p++) { const i = p * 4, r = region(x, y, i), k = r === "sky" || r === "cloud" ? 1.75 : personAt(x, y, i) ? .42 : .8; [1.14, 1, .74].forEach((w, c) => { sun[p * 3 + c] = rgb[i + c] * k * w; }); }
    const draw = () => {
      const raw = state.kind === "raw", gain = Math.pow(2, state.ev), rk = 1 - state.temp * .0022, bk = 1 + state.temp * .0042;
      const data = mapPlate(sun, (r, g, b) => { let v = [r, g, b]; if (!raw) v = v.map(q => Math.round(clamp01(q) * 40) / 40); v = [v[0] * rk * gain, v[1] * gain, v[2] * bk * gain]; const y = luma(...v), up = edge(y, .35, 1.1), low = 1 - edge(y, 0, .5); let m = 1 + state.hi / 100 * .62 * up + state.sh / 100 * 1.5 * low; v = v.map(q => q * Math.max(.05, m)); v = v.map(q => .42 + (q - .42) * (1 + state.con / 110)); const l = luma(...v), s = (Math.max(...v) - Math.min(...v)) / (Math.max(...v) + 1e-4), k = 1 + state.sat / 55 + state.boost / 45 * (1 - clamp01(s * 1.7)); return v.map(q => l + (q - l) * k); });
      showPlate(canvas, data); drawScope(hist, data, "hist"); let hot = 0, sky = 0; for (let p = 0; p < SW * SH; p += 3) { const g = region(p % SW, (p / SW) | 0, p * 4); if (g === "sky" || g === "cloud") { sky++; if (data[p * 3] > .97 && data[p * 3 + 1] > .97) hot++; } }
      const face = average(data, ["skin"], luma), burnt = hot / sky * 100;
      say(note, face < .33 ? "Mặt còn tối." : face > .78 ? "Mặt quá sáng." : "Mặt sáng vừa.", burnt > 25 ? raw ? `Trời cháy ${burnt.toFixed(0)}%. Hạ Highlights, RAW còn chi tiết để lấy lại.` : `Trời cháy ${burnt.toFixed(0)}%. JPEG đã mất chi tiết, hạ xuống chỉ ra màu xám.` : !raw && state.hi < -20 ? "Trời hết chói nhưng bệt màu, vì JPEG không còn chi tiết ở đó." : "Trời còn chi tiết.", state.sat > 35 ? " Da bắt đầu gắt, thử Color Boost thay cho Saturation." : "");
    };
    const build = () => rows.replaceChildren(...[["Color Temp", "temp", -100, 100], ["Exposure", "ev", -2, 2, .05], ["Highlights", "hi", -100, 100], ["Shadows", "sh", -100, 100], ["Contrast", "con", -60, 60], ["Color Boost", "boost", -50, 60], ["Saturation", "sat", -50, 60]].map(([n, k, lo, up, st]) => slide(n, lo, up, st || 1, state[k], v => { state[k] = v; draw(); })));
    const set = v => { Object.assign(state, v); build(); draw(); };
    root.append(h("div", { class: "d-ctl" }, choice("Loại file", [["raw", "RAW"], ["jpg", "JPEG"]], "raw", v => { state.kind = v; draw(); }), h("div", { class: "marks" }, btn("Ảnh gốc", () => set({ temp: 0, ev: 0, hi: 0, sh: 0, con: 0, boost: 0, sat: 0 })), btn("Chỉnh mẫu", () => set({ temp: 62, ev: .7, hi: -72, sh: 45, con: 8, boost: 22, sat: 0 })))), h("div", { class: "duo" }, canvas, hist), rows, note);
    build(); draw();
  };

  demos["m13-02/i2"] = root => {
    const state = { r: "r45", rot: 0, x: 0 }, ratios = { r32: ["Gốc 3:2", 1.5], r45: ["4:5", .8], r11: ["1:1", 1], r169: ["16:9", 16 / 9] }, stage = h("div", { class: "flat" }), note = out(), TILT = 5;
    const draw = () => {
      const W = 420, H = 280, a = Math.abs(state.rot) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), r = ratios[state.r][1], t = Math.min(W / (r * c + s), H / (r * s + c)), w = r * t, room = Math.max(0, (W - (w * c + t * s)) / 2), cx = 310 + state.x / 100 * room, cy = 170, left = state.rot - TILT, box = `x="${cx - w / 2}" y="${cy - t / 2}" width="${w}" height="${t}"`;
      const pic = `<g transform="rotate(${state.rot} 310 170)"><g transform="translate(100 30)"><clipPath id="ph"><rect width="${W}" height="${H}"/></clipPath><g clip-path="url(#ph)"><rect width="${W}" height="${H}" fill="#8db6d6"/><g transform="rotate(-${TILT} 210 165)"><rect x="-60" y="165" width="560" height="200" fill="#3f7f92"/><path d="M-60 165h560" stroke="#dfeef2" stroke-width="2"/><path d="M296 165l12-46 12 46z" fill="#f2efe6"/><path d="M288 165h42l-8 12h-26z" fill="#a8432f"/></g><circle cx="150" cy="150" r="24" fill="#d6a582"/><path d="M108 290q4-108 42-108t42 108z" fill="#d9a441"/></g></g></g>`;
      stage.innerHTML = `<svg viewBox="0 0 620 340" role="img" aria-label="Ảnh và khung cắt"><defs><clipPath id="crop"><rect ${box}/></clipPath></defs><rect width="620" height="340" rx="6" fill="#16181b"/><g opacity=".3">${pic}</g><g clip-path="url(#crop)">${pic}</g><rect ${box} fill="none" stroke="#f2b84b" stroke-width="2.5"/>${[1, 2].map(i => `<path d="M${cx - w / 2 + w * i / 3} ${cy - t / 2}v${t}M${cx - w / 2} ${cy - t / 2 + t * i / 3}h${w}" stroke="#fff" stroke-opacity=".45"/>`).join("")}</svg>`;
      say(note, Math.abs(left) < .4 ? "Chân trời đã thẳng." : `Chân trời còn nghiêng ${Math.abs(left).toFixed(1)} độ.`, `Khung ${ratios[state.r][0]} giữ ${(w * t / (W * H) * 100).toFixed(0)}% diện tích ảnh.`, Math.abs(state.rot) > 8 ? " Xoay càng nhiều thì mất càng nhiều góc." : "");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Tỷ lệ", Object.entries(ratios).map(([k, [n]]) => [k, n]), state.r, v => { state.r = v; draw(); })), stage, h("div", { class: "srows" }, slide("Rotation", -10, 15, .1, 0, v => { state.rot = v; draw(); }), slide("Vị trí", -100, 100, 1, 0, v => { state.x = v; draw(); })), note);
    draw();
  };

  demos["m13-03/i1"] = root => {
    const state = { x: 34, y: 14, k: 86, op: 45, on: true }, stage = h("div", { class: "flat" }), note = out();
    const shoe = (x, y, k, body, sole, extra = "") => `<g transform="translate(${x} ${y}) scale(${k / 100})" ${extra}><path d="M-96 26q-6-56 22-60l34 4q16 26 48 30l50 10q34 6 38 28v14H-96z" fill="${body}"/><path d="M-98 50h198q2 16-10 18h-176q-12-2-12-18z" fill="${sole}"/><path d="M-34-20l16 10m-6-14l18 14m-6-12l18 14" stroke="${sole}" stroke-width="5"/></g>`;
    const draw = () => {
      stage.innerHTML = svgBox(620, 300, "Hình trực tiếp từ máy ảnh", `<rect y="0" width="620" height="210" fill="#c9c4ba"/><rect y="210" width="620" height="90" fill="#aaa498"/>${shoe(310 + state.x, 170 + state.y, state.k, "#2f6f8f", "#f3f1ec")}${state.on ? shoe(310, 170, 100, "#c5432f", "#ffffff", `opacity="${state.op / 100}"`) : ""}`);
      const off = Math.hypot(state.x, state.y) / 620 * 100, size = Math.abs(state.k - 100);
      say(note, off < .7 && size < 3 ? "Khớp với đôi trước." : `Lệch ${off.toFixed(1)}% khung, khác cỡ ${size}%.`, state.on ? off < .7 && size < 3 ? "Xếp cạnh nhau trên web, hai đôi sẽ thẳng hàng." : "Dời đôi giày, đừng dời máy ảnh." : "Không có ảnh phủ thì chỉ đoán bằng mắt.");
    };
    root.append(h("div", { class: "d-ctl" }, toggles([["on", "Overlay"]], state, draw)), stage, h("div", { class: "srows" }, slide("Ngang", -80, 80, 1, state.x, v => { state.x = v; draw(); }), slide("Dọc", -40, 40, 1, state.y, v => { state.y = v; draw(); }), slide("Cỡ", 70, 130, 1, state.k, v => { state.k = v; draw(); }), slide("Opacity", 0, 100, 1, state.op, v => { state.op = v; draw(); })), note);
    draw();
  };

  demos["m13-03/i2"] = root => {
    const cams = { phone: ["12 MP", 4000, 3000], mid: ["24 MP", 6000, 4000], big: ["45 MP", 8256, 5504], old: ["Ảnh từ Zalo", 1280, 853] }, uses = { web: ["Web", 2048, 0, "JPEG chất lượng 85, Long Side 2048."], ig: ["Instagram", 1350, 0, "JPEG, cắt 4:5, cạnh dài 1350."], a4: ["In A4", 3508, 29.7, "JPEG chất lượng cao hoặc TIFF, Size là Original."], a3: ["In A3", 4961, 42, "TIFF, Size là Original."], poster: ["Poster 100 cm", 5906, 100, "Xem từ xa nên 150 ppi là đủ. TIFF, Original."] }, state = { cam: "mid", use: "a3" }, stage = h("div", { class: "flat" }), note = out();
    const draw = () => {
      const [n, w] = cams[state.cam], [name, need, cm, tip] = uses[state.use], k = 560 / 8300, ok = w >= need, ppi = cm ? Math.round(w / (cm / 2.54)) : 0;
      stage.innerHTML = svgBox(620, 150, "So số pixel", `<text x="20" y="30" font-size="13">Ảnh ${n}: cạnh dài ${w} pixel</text><rect x="20" y="40" width="${w * k}" height="26" rx="4" fill="${ok ? "#55b8a6" : "#e0605a"}"/><text x="20" y="98" font-size="13">${name} cần khoảng ${need} pixel</text><rect x="20" y="108" width="${need * k}" height="26" rx="4" fill="#d9a441"/>`);
      say(note, ok ? "Đủ." : "Thiếu.", cm ? `In cạnh dài ${cm} cm sẽ được ${ppi} ppi. ` : "Trên màn hình chỉ tính số pixel, ppi không có tác dụng. ", ok ? tip : cm && ppi >= 150 ? "Vẫn in được nếu xem cách một bước chân." : "Phóng lên sẽ mềm và vỡ. Tìm file gốc.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Máy ảnh", Object.entries(cams).map(([k, [n]]) => [k, n]), state.cam, v => { state.cam = v; draw(); }), choice("Dùng ở đâu", Object.entries(uses).map(([k, [n]]) => [k, n]), state.use, v => { state.use = v; draw(); })), stage, note);
    draw();
  };

  demos["m14-01/i1"] = root => {
    const clips = [["Chó vàng chạy ven biển", "#c79a52", "chó biển ngày", "", "B-roll"], ["Lan mặc váy đỏ ở phố", "#b8473c", "đỏ phố ngày", "Hôm nay đông quá", "Cảnh 4", "Lan"], ["Phố đêm có đèn lồng đỏ", "#6b2f3d", "đêm đỏ phố", "", "B-roll"], ["Minh phỏng vấn", "#4d6a86", "người trong nhà", "Tôi sợ biển từ nhỏ", "Phỏng vấn", "Minh"], ["Thuyền ra khơi", "#3f7f92", "biển ngày", "", "B-roll"], ["Lan phỏng vấn", "#6d5a86", "người trong nhà", "Con chó này theo tôi mười năm", "Phỏng vấn", "Lan"], ["Lan và Minh ăn phở", "#8a6a45", "người trong nhà", "Cảm ơn bạn đã đến", "Cảnh 7", "Lan Minh"], ["Biển đêm", "#22384a", "biển đêm", "", "Cảnh 9"], ["Xe máy đỏ", "#a2392f", "đỏ phố ngày", "", "B-roll"], ["Minh dắt chó", "#6f8a56", "chó phố ngày", "Đi thôi nào", "Cảnh 2", "Minh"]], state = { q: "chó", who: "", where: "all", seg: "full" };
    const grid = h("div", { style: { display: "grid", gap: "7px", "grid-template-columns": "repeat(auto-fill, minmax(118px, 1fr))" } }), note = out();
    const draw = () => {
      const hit = clips.map(([, , vis, words, meta, who = ""]) => { const v = vis.includes(state.q), t = words.toLowerCase().includes(state.q), m = meta.toLowerCase().includes(state.q), ok = !state.q || (state.where === "all" ? v || t || m : state.where === "vis" ? v : state.where === "txt" ? t : m); return ok && who.includes(state.who) ? { v: v && (state.where === "all" || state.where === "vis"), t } : null; });
      grid.replaceChildren(...clips.map(([name, color, , words], i) => h("div", { style: { "border-radius": "6px", overflow: "hidden", background: "#1c1f23", opacity: hit[i] ? "1" : ".22", outline: hit[i] ? "2px solid #f2b84b" : "none" } }, h("div", { style: { height: "46px", background: color, position: "relative" } }, hit[i] && state.seg === "seg" && h("i", { style: { position: "absolute", bottom: "0", left: `${18 + i * 5}%`, width: "28%", height: "7px", background: "#f2b84b" } })), h("p", { style: { padding: "6px 8px 2px", margin: "0", "font-size": "13px", "line-height": "1.35" } }, name), words && h("p", { class: "dim", style: { padding: "0 8px 7px", margin: "0", "font-size": "12px" } }, `"${words}"`))));
      const n = hit.filter(Boolean).length; say(note, `${n} kết quả.`, state.q === "chó" && state.where === "all" ? "Có cả clip không thấy chó nhưng người nói tới chó. Chọn Visual để bỏ clip đó." : state.where === "txt" ? "Chỉ tìm trong lời đã chép." : state.where === "meta" ? "Chỉ tìm trong ghi chú như Scene, từ khóa." : state.where === "vis" ? "Chỉ tìm trong hình." : "Tìm ở mọi nơi.", state.seg === "seg" ? " Vạch vàng là đúng đoạn cần, bấm đúp là nhảy tới đó." : "");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Từ tìm", [["chó", "chó"], ["đỏ", "đỏ"], ["biển", "biển"], ["đêm", "đêm"], ["phỏng vấn", "phỏng vấn"], ["", "mọi thứ"]], state.q, v => { state.q = v; draw(); }), choice("Khuôn mặt", [["", "Ai cũng được"], ["Lan", "Lan"], ["Minh", "Minh"]], "", v => { state.who = v; draw(); })), h("div", { class: "d-ctl" }, choice("Tìm ở", [["all", "All"], ["vis", "Visual"], ["txt", "Transcript"], ["meta", "Metadata"]], "all", v => { state.where = v; draw(); }), choice("Hiện", [["full", "Full Clips"], ["seg", "Segments"]], "full", v => { state.seg = v; draw(); })), grid, note);
    draw();
  };

  demos["m14-01/i2"] = root => {
    const base = plate(), soft = [base, ...[1, 2, 4, 6, 9].map(r => blurPlate(base, r))], depth = new Float32Array(SW * SH), state = { focus: .2, ap: 60, dof: 12, view: "res", x: 118, y: 62 }, canvas = pictureCanvas("Cảnh, bấm để chọn điểm nét"), note = out();
    for (let y = 0, p = 0; y < SH; y++) for (let x = 0; x < SW; x++, p++) { const r = region(x, y, p * 4), pole = x >= 203 && x < 207 && y >= 74 && y < 112; depth[p] = personAt(x, y, p * 4) ? .2 : r === "sign" || pole ? .45 : r === "sky" || r === "cloud" ? 1 : y >= 84 ? .85 - (y - 84) / 51 * .72 : .85; if (r === "card") depth[p] = .36; }
    const draw = () => {
      const g = canvas.getContext("2d");
      if (state.view === "map") showPlate(canvas, mapPlate(base, (r, q, b, x, y, p) => { const v = 1.05 - depth[p]; return [v, v, v]; }));
      else showPlate(canvas, mapPlate(base, (r, q, b, x, y, p) => { const away = Math.max(0, Math.abs(depth[p] - state.focus) - state.dof / 200), k = Math.min(4.99, away * state.ap / 100 * 10), i = k | 0, f = k - i; return [0, 1, 2].map(c => soft[i][p * 3 + c] * (1 - f) + soft[i + 1][p * 3 + c] * f); }));
      g.strokeStyle = "#f2b84b"; g.lineWidth = 1.5; g.strokeRect(state.x - 7, state.y - 7, 14, 14);
      const what = state.focus < .28 ? "người phía trước" : state.focus < .4 ? "tấm bìa" : state.focus < .6 ? "tấm bảng đỏ" : "núi và trời phía xa"; say(note, `Đang nét ở ${what}.`, state.view === "map" ? "Vùng sáng là gần, vùng tối là xa. Viền người phải gọn thì kết quả mới đẹp." : state.dof > 60 ? "Depth of Field rộng nên gần như mọi thứ đều nét." : state.ap > 80 ? "Khẩu mở rất lớn, dễ lộ là giả. Giảm lại một chút." : "Bấm vào chỗ khác để chuyển nét.");
    };
    canvas.style.cursor = "crosshair"; canvas.addEventListener("click", e => { const b = canvas.getBoundingClientRect(); state.x = Math.min(SW - 1, (e.clientX - b.left) / b.width * SW | 0); state.y = Math.min(SH - 1, (e.clientY - b.top) / b.height * SH | 0); state.focus = depth[state.y * SW + state.x]; draw(); });
    root.append(h("div", { class: "d-ctl" }, choice("Tab", [["map", "Depth"], ["res", "Result"]], "res", v => { state.view = v; draw(); })), canvas, h("div", { class: "srows" }, slide("Aperture", 0, 100, 1, state.ap, v => { state.ap = v; draw(); }), slide("Vùng nét", 0, 100, 1, state.dof, v => { state.dof = v; draw(); })), note);
    draw();
  };

  demos["m14-01/i3"] = root => {
    const base = plate(), smear = (d, n) => { const r = new Float32Array(d.length); for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let k = 0; k < n; k++) s += d[(y * SW + Math.min(SW - 1, x + k)) * 3 + c]; r[(y * SW + x) * 3 + c] = s / n; } return r; }, onMan = (d, e) => mapPlate(d, (r, g, b, x, y, p) => personAt(x, y, p * 4) ? [e[p * 3], e[p * 3 + 1], e[p * 3 + 2]] : [r, g, b]), crisp = (d, k) => { const s = blurPlate(d, 2); return mapPlate(d, (r, g, b, x, y, p) => [r + (r - s[p * 3]) * k, g + (g - s[p * 3 + 1]) * k, b + (b - s[p * 3 + 2]) * k]); };
    const cases = { soft: ["Sai nét nhẹ", "AI UltraSharpen.", "Cứu được. Kéo Sharpen Amount tới khi lông mày rõ, dừng trước khi da thành vân.", () => blurPlate(base, 1), d => crisp(d, 1.1), 0], lost: ["Mất nét nặng", "Không cứu được.", "Phần mềm chỉ đoán ra viền giả. Tìm take khác hoặc thu nhỏ hình trong khung.", () => blurPlate(base, 5), d => crisp(d, 2.2), 0], pan: ["Lia máy chậm", "AI Motion DeBlur, Standard.", "Thường tốt vì cả khung nhòe đều một hướng.", () => smear(base, 7), () => mapPlate(blurPlate(base, 1), (r, g, b, x, y, p) => [0, 1, 2].map(c => base[p * 3 + c] * .75 + [r, g, b][c] * .25)), 1], run: ["Người chạy nhanh", "AI Motion DeBlur, Extreme.", "Lúc được lúc không. Tay chân dễ bị vẽ sai, xem kỹ từng frame.", () => onMan(base, smear(base, 16)), () => onMan(base, smear(base, 5)), 1] };
    const state = { k: "pan", len: 4 }, a = pictureCanvas("Trước"), b = pictureCanvas("Sau"), note = out();
    const draw = () => { const [, tool, text, make, fix, slow] = cases[state.k], before = make(); showPlate(a, before); showPlate(b, fix(before)); const max = state.len * 60; say(note, tool, text, slow ? ` Đoạn ${state.len} giây có thể mất tới ${max < 120 ? `${max} giây` : `${(max / 60).toFixed(0)} phút`}.` : ""); };
    root.append(h("div", { class: "d-ctl" }, choice("Lỗi", Object.entries(cases).map(([k, [n]]) => [k, n]), state.k, v => { state.k = v; draw(); })), h("div", { class: "duo" }, titled("Trước", a), titled("Sau, minh họa", b)), h("div", { class: "srows" }, slide("Dài, giây", 1, 60, 1, state.len, v => { state.len = v; draw(); })), note);
    draw();
  };

  demos["m14-02/i1"] = root => {
    const kinds = { line: ["Thường", "Đi một lần rồi đứng yên ở giá trị cuối."], sin: ["Step In", "Giữ giá trị cũ tới keyframe sau rồi mới nhảy."], sout: ["Step Out", "Nhảy ngay sang giá trị mới rồi giữ."], loop: ["Loop", "Lặp lại từ đầu. Giá trị cuối khác giá trị đầu nên có cú giật ở mỗi vòng."], ping: ["Ping Pong", "Chạy tới rồi chạy lùi, không giật. Hợp với bóng nảy, đèn nhấp nháy."], rev: ["Reverse", "Đoạn đã chọn chạy ngược: từ cao xuống thấp."] }, state = { k: "ping", t: 0 }, stage = h("div", { class: "flat" }), note = out(), A = .1, B = .3;
    const value = t => { const u = (t - A) / (B - A); if (state.k === "sin") return u >= 1 ? 1 : 0; if (state.k === "sout") return u > 0 ? 1 : 0; if (state.k === "rev") return 1 - clamp01(u); if (state.k === "line" || u <= 0) return clamp01(u); const m = u % 2; return state.k === "loop" ? u % 1 : m <= 1 ? m : 2 - m; };
    const draw = () => { const v = value(state.t), x = 16 + state.t * 430; stage.innerHTML = svgBox(620, 190, "Đồ thị giá trị theo thời gian", `${[A, B].map(q => `<path d="M${16 + q * 430} 20V170" stroke="#4a5059" stroke-dasharray="3 4"/><path d="M${16 + q * 430} 162l6 6-6 6-6-6z" fill="#f2b84b"/>`).join("")}<path d="${wavePath(px => value((px - 16) / 430), 16, 446, 148, 110, 1)}" fill="none" stroke="#6fcf6a" stroke-width="3"/><path d="M${x} 14V176" stroke="#e0524a" stroke-width="2"/><rect x="470" y="16" width="134" height="158" rx="5" fill="#23282e"/><circle cx="537" cy="${148 - v * 110}" r="14" fill="#6fcf6a"/><text x="18" y="184" font-size="11" fill="#a4abb5">Hai keyframe ở hai hình thoi</text>`); say(note, `${kinds[state.k][0]}.`, kinds[state.k][1]); };
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu", Object.entries(kinds).map(([k, [n]]) => [k, n]), state.k, v => { state.k = v; draw(); }), player(root, () => { state.t = (state.t + .006) % 1; draw(); })), stage, h("div", { class: "srows" }, slide("Playhead", 0, 1, .005, 0, v => { state.t = v; draw(); })), note);
    draw();
  };

  demos["m14-02/i2"] = root => {
    const sets = { yt: [["Loop Type", "Biểu tượng nhún nhảy chỉ với hai keyframe.", "Menu ba chấm của Keyframe Editor"], ["Font Browser", "Thử phông với câu tiếng Việt có đủ dấu.", "Cạnh ô phông trong Text+"], ["Keyframe cho Fusion Title", "Cho tiêu đề động mà không mở Fusion.", "Keyframe Editor, Display Selected Parameters"], ["Emoji", "Gõ thẳng trong Text+.", "Windows và dấu chấm"]], doc: [["Tab trong Media Pool", "Giữ PHỎNG VẤN và B-ROLL luôn mở.", "Right-click bin > Open as New Tab"], ["Chấm sao", "Lọc cảnh từ 4 sao bằng Smart Bin.", "Shot & Scene trong Metadata"], ["Transcription", "Xem ngay lời nói trong danh sách clip.", "Cột Transcription ở List View"], ["Compare with Timeline Backup", "Xem hôm qua đã bỏ cảnh nào.", "Right-click timeline"]], ad: [["Keyframe nhiều clip", "Co cả chục logo một lần bằng Shape Box.", "Chọn nhiều clip, mở Keyframe Editor"], ["File Affinity .af", "Tách lớp ngay trên timeline.", "Right-click > Split Layers in Place"], ["Retime có đường cong mềm", "Tốc độ dùng chung kiểu easing.", "Keyframe Editor"], ["Export PDF", "Gửi khách bảng ảnh nhỏ để chọn cảnh.", "Menu của Media Pool"]], team: [["Smart Bin offline", "Một chỗ chứa mọi clip mất file.", "Preferences > User > Editing"], ["Compare with Timeline Backup", "Biết đồng nghiệp đã đổi gì.", "Right-click timeline"], ["Metadata tự tạo", "Dùng làm điều kiện cho Smart Bin.", "Menu ba chấm của Metadata"], ["Paste Attributes mở rộng", "Dán cả màu clip, marker và flag.", "Alt-V"]] }, box = h("div"), note = out(); const colors = [C.sand, C.teal, C.blue, C.violet];
    const draw = key => { box.replaceChildren(cards(sets[key].map((c, i) => [...c, colors[i]]))); say(note, "Tuần này thử một mục thôi.", "Dùng trong việc thật thì mới nhớ."); };
    root.append(h("div", { class: "d-ctl" }, choice("Bạn hay làm", [["yt", "YouTube"], ["doc", "Phim tài liệu"], ["ad", "Quảng cáo"], ["team", "Làm nhóm"]], "yt", draw)), box, note); draw("yt");
  };

  demos["m14-03/i1"] = root => {
    const base = plate(), nodes = [["Cân sáng", C.sand], ["Tương phản", C.blue], ["Trời xanh", C.teal], ["Da ấm", C.coral], ["Tối góc", C.violet]], state = { view: "tree", on: [1, 1, 1, 1, 1] }, canvas = pictureCanvas("Hình sau các node"), side = h("div"), note = out();
    const picture = () => { let d = base; if (state.on[0]) d = mapPlate(d, (r, g, b) => [r * 1.16, g * 1.13, b * 1.08]); if (state.on[1]) d = mapPlate(d, (...v) => v.map(q => .45 + (q - .45) * 1.3)); d = mapPlate(d, (r, g, b, x, y, p) => { const w = region(x, y, p * 4); return state.on[2] && w === "sky" ? [r * .72, g * .92, b * 1.12] : state.on[3] && w === "skin" ? [r * 1.1, g * 1.0, b * .84] : [r, g, b]; }); if (state.on[4]) d = mapPlate(d, (r, g, b, x, y) => { const k = 1 - .72 * edge(Math.hypot((x - 120) / 120, (y - 67) / 67), .6, 1.4); return [r * k, g * k, b * k]; }); showPlate(canvas, d); };
    const flip = i => { state.on[i] = state.on[i] ? 0 : 1; draw(); };
    const draw = () => {
      if (state.view === "tree") { const box = (i, x, y) => `<g data-i="${i}" style="cursor:pointer" opacity="${state.on[i] ? 1 : .35}"><rect x="${x}" y="${y}" width="92" height="44" rx="5" fill="#2b2f35" stroke="${nodes[i][1]}" stroke-width="2"/><text x="${x + 8}" y="${y + 17}" font-size="12" fill="#a4abb5">0${i + 1}</text><text x="${x + 46}" y="${y + 34}" font-size="12.5" text-anchor="middle">${nodes[i][0]}</text></g>`, w = d => `<path d="${d}" fill="none" stroke="#55b8a6" stroke-width="2.5"/>`; side.replaceChildren(h("div", { class: "flat", html: svgBox(470, 220, "Node Editor", w("M8 110H20M112 110H136M228 110C250 110 240 60 262 60M228 110C250 110 240 160 262 160M354 60C372 60 362 100 374 108M354 160C372 160 362 120 374 112M374 110h4M462 110h8") + box(0, 20, 88) + box(1, 136, 88) + box(2, 262, 38) + box(3, 262, 138) + `<circle cx="368" cy="110" r="7" fill="#dfe3e8"/>` + box(4, 378, 88)) })); side.querySelectorAll("[data-i]").forEach(n => n.addEventListener("click", () => flip(+n.dataset.i))); }
      else side.replaceChildren(h("div", { style: { display: "grid", gap: "6px" } }, [4, 3, 2, 1, 0].map(i => h("button", { type: "button", "aria-pressed": String(!!state.on[i]), onclick: () => flip(i), style: { display: "flex", gap: "12px", "align-items": "center", padding: "9px 12px", "border-radius": "6px", border: "0", "border-left": `4px solid ${nodes[i][1]}`, background: "#23282e", color: "inherit", opacity: state.on[i] ? "1" : ".42", cursor: "pointer", "text-align": "left", font: "inherit" } }, h("span", { class: "dim" }, `0${i + 1}`), h("span", { style: { flex: "1" } }, nodes[i][0]), h("span", { class: "dim" }, state.on[i] ? "bật" : "tắt")))));
      picture(); say(note, state.view === "tree" ? "Dạng node." : "Dạng lớp.", state.view === "tree" ? "Thấy rõ node 3 và 4 chạy song song. Bấm vào node để tắt bật." : "Node 1 nằm dưới cùng, node sau xếp lên trên. Danh sách không cho thấy 3 và 4 là hai nhánh song song.");
    };
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu xem", [["tree", "Node"], ["list", "Layer List"]], "tree", v => { state.view = v; draw(); })), h("div", { class: "mix" }, side, canvas), note);
    draw();
  };

  demos["m14-03/i2"] = root => {
    const state = { x: 84, y: 73, w: 25, r: 100, b: 3, s: 50 }, canvas = frameCanvas("Hình trong hình"), man = pictureCanvas("mặt"), note = out(), rows = h("div", { class: "srows" }); paint(man, (r, g, b) => [r, g, b]);
    const presets = { round: ["Góc tròn", { x: 84, y: 73, w: 25, r: 100, b: 3, s: 50 }], card: ["Thẻ bo góc", { x: 74, y: 30, w: 40, r: 14, b: 0, s: 60 }], half: ["Chia đôi", { x: 75, y: 50, w: 50, r: 0, b: 0, s: 0 }] };
    const draw = () => {
      const g = canvas.getContext("2d"), W = 480, H = 270, w = W * state.w / 100, half = state.r === 0 && state.w >= 50, t = half ? H : state.r > 60 ? w : w * .62, rad = Math.min(w, t) / 2 * state.r / 100, x = state.x / 100 * W - w / 2, y = state.y / 100 * H - t / 2; g.drawImage(hanoiTown(), 0, 0, W, H); g.fillStyle = "rgba(20,24,30,.86)"; g.fillRect(28, 26, 190, 120); g.fillStyle = "#e9e4d8"; g.font = "600 17px sans-serif"; g.fillText("Bước 1: Mở bin", 42, 56); g.fillStyle = "#8b929b"; for (let i = 0; i < 4; i++) g.fillRect(42, 72 + i * 16, 150 - i * 22, 7);
      const path = () => { g.beginPath(); g.roundRect(x, y, w, t, rad); }; g.save(); if (state.s) { g.shadowColor = `rgba(0,0,0,${state.s / 100})`; g.shadowBlur = 18; g.shadowOffsetY = 6; } path(); g.fillStyle = "#222"; g.fill(); g.restore(); g.save(); path(); g.clip(); const k = Math.max(w / 112, t / 90); g.drawImage(man, 118 - w / k / 2, 68 - t / k / 2, w / k, t / k, x, y, w, t); g.restore(); if (state.b) { path(); g.strokeStyle = "#fff"; g.lineWidth = state.b; g.stroke(); }
      const hide = x < 218 && y < 146, cut = x < 4 || y < 4 && !half || x + w > W + 1 || y + t > H + 1; say(note, hide ? "Đang che nội dung." : cut ? "Ô bị tràn khung." : "Ổn.", hide ? "Chuyển sang góc trống." : cut ? "Kéo vào trong hoặc thu nhỏ lại." : "Chừa lề đều với hai cạnh gần nhất cho gọn mắt.");
    };
    const build = () => rows.replaceChildren(...[["Ngang", "x", 0, 100], ["Dọc", "y", 0, 100], ["Width", "w", 12, 60], ["Rounding", "r", 0, 100], ["Border", "b", 0, 10], ["Shadow", "s", 0, 100]].map(([n, k, lo, up]) => slide(n, lo, up, 1, state[k], v => { state[k] = v; draw(); })));
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, Object.values(presets).map(([n, v]) => btn(n, () => { Object.assign(state, v); build(); draw(); })))), canvas, rows, note); build(); draw();
  };

  demos["m14-03/i3"] = root => {
    const state = { src: "drum", what: "size", k: 60, t: 0 }, stage = h("div", { class: "flat" }), note = out(), beat = t => Math.exp(-(t % .5) * 9), pad = t => .55 + .22 * Math.sin(t * 5) + .16 * Math.sin(t * 13.7), level = t => state.src === "drum" ? beat(t) : clamp01(pad(t) + beat(t) * .22);
    const draw = () => { const v = level(state.t), m = v * state.k / 100, s = state.what === "size" ? .75 + m * .8 : 1, r = state.what === "turn" ? m * 60 - 10 : 0, o = state.what === "fade" ? .15 + m * .85 : 1; stage.innerHTML = svgBox(620, 210, "Mức tiếng và logo", `<path d="${wavePath(x => level((x - 16) / 390 * 4), 16, 406, 170, 120)}" fill="none" stroke="#6fcf6a" stroke-width="2.5"/><path d="M${16 + state.t / 4 * 390} 30V178" stroke="#e0524a" stroke-width="2"/><text x="16" y="24" font-size="12" fill="#a4abb5">${state.src === "drum" ? "Track trống" : "Cả bản nhạc"}</text><rect x="426" y="22" width="178" height="166" rx="6" fill="#23282e"/><g transform="translate(515 105) rotate(${r}) scale(${s})" opacity="${o}"><circle r="38" fill="#f2b84b"/><path d="M-12-18L20 0-12 18z" fill="#17181a"/></g>`); say(note, state.src === "drum" ? "Logo nhún đúng nhịp." : "Logo rung liên tục.", state.src === "drum" ? "Track chỉ có trống nên giữa hai nhịp logo về yên." : "Nhạc lúc nào cũng có tiếng nên logo không nghỉ. Chọn track trống riêng.", state.k > 85 ? " Biên độ lớn quá sẽ mệt mắt." : ""); };
    root.append(h("div", { class: "d-ctl" }, choice("Nguồn", [["drum", "Chỉ trống"], ["mix", "Cả bản nhạc"]], "drum", v => { state.src = v; draw(); }), choice("Thông số", [["size", "Cỡ"], ["turn", "Xoay"], ["fade", "Độ mờ"]], "size", v => { state.what = v; draw(); }), player(root, () => { state.t = (state.t + .04) % 4; draw(); }), btn("Nghe", () => playSound(4, t => beat(t) * Math.sin(2 * Math.PI * (55 + 60 * Math.exp(-(t % .5) * 30)) * t) * .5 + (state.src === "mix" ? .1 * (Math.sin(t * 2 * Math.PI * 220) + Math.sin(t * 2 * Math.PI * 277)) * pad(t) : 0)))), stage, h("div", { class: "srows" }, slide("Độ mạnh", 0, 100, 1, 60, v => { state.k = v; draw(); })), note);
    draw();
  };

  /* ===== Phần mở rộng của m01, m02, m03 và m05 ===== */
  // Dải timeline vẽ bằng SVG: tracks = [[tên, [{a, b, t, c, dim, hot}]]], đơn vị là frame.
  function lane(tracks, total, { ph, label = "Timeline", marks = "", W = 620, rowH = 40 } = {}) {
    const x = v => 40 + v / total * (W - 50), H = tracks.length * (rowH + 6) + 16;
    return svgBox(W, H, label, `${tracks.map(([name, clips], i) => { const y = 8 + i * (rowH + 6); return `<rect x="40" y="${y}" width="${W - 50}" height="${rowH}" rx="3" fill="#1e2227"/><text x="8" y="${y + rowH / 2 + 4}" font-size="12" fill="#a4abb5">${name}</text>${clips.filter(c => c.b > c.a).map(c => `<g ${c.id != null ? `data-i="${c.id}" style="cursor:pointer"` : ""} opacity="${c.dim ? .35 : 1}"><rect x="${x(c.a) + .7}" y="${y + 1}" width="${Math.max(1, x(c.b) - x(c.a) - 1.4)}" height="${rowH - 2}" rx="4" fill="${c.c || C.teal}" ${c.hot ? 'stroke="#fff" stroke-width="2.5"' : ""}/><text x="${x(c.a) + 7}" y="${y + rowH / 2 + 5}" font-size="12.5" style="fill:#14171a;font-weight:600">${x(c.b) - x(c.a) > (c.t || "").length * 7.4 + 10 ? c.t : ""}</text></g>`).join("")}`; }).join("")}${ph != null ? `<path d="M${x(ph)} 4V${H - 6}" stroke="#e0524a" stroke-width="2"/>` : ""}${typeof marks === "function" ? marks(x, H) : marks}`);
  }

  demos["m01-05/i1"] = root => {
    const zones = [["System", "Theo máy: phần cứng", C.blue], ["User", "Theo người: thói quen", C.teal], ["Project Settings", "Theo từng phim", C.sand], ["Keyboard Customization", "Phím tắt", C.violet]];
    const jobs = [["Đổi ổ chứa cache", 0, "Media Storage. Ổ đứng đầu danh sách là nơi ghi cache."], ["Ảnh tĩnh kéo vào chỉ dài 3 giây", 1, "Editing > Standard still duration."], ["Phim này chạy 25 fps", 2, "Master Settings. Mỗi phim một khác nên không nằm trong Preferences."], ["Bật sao lưu mỗi 10 phút", 1, "Project Save and Load > Project Backups."], ["Bấm Q để tỉa đầu clip", 3, "Tìm lệnh Trim Start, bấm cột Keystroke, gõ Q."], ["Resolve chỉ được dùng 16 GB RAM", 0, "Memory and GPU > Limit Resolve Memory Usage."], ["Giao diện tiếng Việt", 1, "UI Settings > Language."], ["Timeline mới là 4K", 2, "Master Settings > Timeline resolution."]];
    let at = 0, right = 0; const ask = h("p", { style: { "font-size": "18px", margin: "0 0 12px" } }), box = h("div", { style: { display: "grid", gap: "9px", "grid-template-columns": "repeat(auto-fit, minmax(150px, 1fr))" } }), note = out(), next = btn("Câu tiếp", () => { at = (at + 1) % jobs.length; if (!at) right = 0; draw(); });
    const draw = () => { ask.replaceChildren(h("span", { class: "dim" }, `${at + 1}/${jobs.length}. Muốn: `), h("b", null, jobs[at][0])); note.replaceChildren(h("span", { class: "dim" }, "Bấm vào nơi bạn nghĩ là đúng.")); box.replaceChildren(...zones.map(([n, d, color], i) => h("button", { type: "button", onclick() { const ok = i === jobs[at][1]; if (ok) right++; this.style.background = ok ? "#21392f" : "#3a2224"; say(note, ok ? "Đúng." : `Chưa đúng, nó ở ${zones[jobs[at][1]][0]}.`, jobs[at][2]); box.childNodes.forEach(b => (b.disabled = true)); }, style: { padding: "14px", "border-radius": "8px", border: "0", "border-top": `4px solid ${color}`, background: "#23282e", color: "inherit", font: "inherit", "text-align": "left", cursor: "pointer" } }, h("b", null, n), h("br"), h("span", { class: "dim" }, d)))); };
    root.append(ask, box, note, h("div", { class: "d-ctl", style: { "margin-top": "12px" } }, next)); draw();
  };

  demos["m01-05/i2"] = root => {
    const state = { m: 10, h: 2, d: 2, bad: 3 }, NOW = 46, stage = h("div", { class: "flat" }), note = out(), clock = t => { const day = Math.min(4, t / 10 | 0), v = 8 + t - day * 10; return `${["Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Hôm nay"][day]} ${v | 0}:${String(Math.round(v % 1 * 60 / 5) * 5 % 60).padStart(2, "0")}`; };
    const draw = () => {
      const saves = []; for (let k = 1; k * state.m <= 60; k++) saves.push([NOW - k * state.m / 60, C.teal]); for (let k = 1; k <= state.h; k++) if (NOW - 1 - k >= 40) saves.push([NOW - 1 - k, C.sand]); for (let k = 0; k < state.d; k++) if (k < 4) saves.push([40 - k * 10 - .05, C.violet]);
      const when = NOW - state.bad, good = saves.filter(([t]) => t <= when).sort((a, b) => b[0] - a[0])[0], x = t => 20 + t / 50 * 580;
      stage.innerHTML = svgBox(620, 150, "Các bản sao lưu trong năm ngày", `${[0, 1, 2, 3, 4].map(i => `<rect x="${x(i * 10) + 1}" y="34" width="114" height="66" rx="4" fill="${i === 4 ? "#262b31" : "#1e2227"}"/><text x="${x(i * 10) + 8}" y="26" font-size="12" fill="#a4abb5">${["Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Hôm nay"][i]}</text>`).join("")}${saves.map(([t, c]) => `<circle cx="${x(t)}" cy="67" r="${good && t === good[0] ? 7 : 4}" fill="${c}" ${good && t === good[0] ? 'stroke="#fff" stroke-width="2"' : ""}/>`).join("")}<path d="M${x(NOW)} 34V104" stroke="#e8ebef" stroke-width="2"/><path d="M${x(when)} 34V112" stroke="#e0605a" stroke-width="2.5"/><text x="${Math.min(520, x(when))}" y="126" font-size="12" text-anchor="middle" fill="#ef8a82">lỡ tay lúc này</text><g font-size="12"><circle cx="24" cy="142" r="4" fill="${C.teal}"/><text x="33" y="146">theo phút</text><circle cx="114" cy="142" r="4" fill="${C.sand}"/><text x="123" y="146">theo giờ</text><circle cx="198" cy="142" r="4" fill="${C.violet}"/><text x="207" y="146">theo ngày</text></g>`);
      if (!good) say(note, "Không còn bản nào trước lúc đó.", "Tăng số ngày giữ lại."); else { const gap = when - good[0]; say(note, `Quay về được bản ${clock(good[0])}.`, gap < .2 ? "Gần như không mất gì." : gap < 1.1 ? `Mất khoảng ${Math.round(gap * 60)} phút làm việc trước lúc lỡ tay.` : `Mất khoảng ${gap.toFixed(1)} giờ làm việc trước lúc lỡ tay.`); }
    };
    root.append(stage, h("div", { class: "srows" }, slide("Lỡ tay, giờ", .2, 44, .1, 3, v => { state.bad = v; draw(); }), slide("Mỗi X phút", 5, 30, 5, 10, v => { state.m = v; draw(); }), slide("Giữ X giờ", 0, 6, 1, 2, v => { state.h = v; draw(); }), slide("Giữ X ngày", 0, 4, 1, 2, v => { state.d = v; draw(); })), note, h("p", { class: "dim" }, "Mỗi ngày tính 10 giờ làm việc. Thanh đầu là số giờ làm việc tính ngược từ bây giờ.")); draw();
  };

  demos["m02-03/i1"] = root => {
    const who = ["Lan", "Minh", "không người"], size = ["cận", "trung", "toàn"], place = ["quán ăn", "phố", "nhà"], messy = ["quán ăn", "nhà hàng", "quan an", "tiệm phở"], random = seeded(7), clips = Array.from({ length: 24 }, (_, i) => ({ w: random() * 3 | 0, s: random() * 3 | 0, p: random() * 3 | 0, i })), state = { w: -1, s: -1, p: 0, clean: "yes" }, grid = h("div", { style: { display: "grid", gap: "6px", "grid-template-columns": "repeat(auto-fill, minmax(84px, 1fr))" } }), note = out();
    const label = c => state.clean === "yes" || c.p ? place[c.p] : messy[c.i % 4], match = c => (state.w < 0 || c.w === state.w) && (state.s < 0 || c.s === state.s) && (state.p < 0 || c.p === state.p), found = c => match(c) && (state.p !== 0 || label(c) === "quán ăn");
    const draw = () => { const real = clips.filter(match).length, got = clips.filter(found).length; grid.replaceChildren(...clips.map(c => { const on = found(c), miss = match(c) && !on; return h("div", { style: { "border-radius": "6px", padding: "7px 8px", "font-size": "12px", "line-height": "1.4", background: ["#4a3a2c", "#2d3f4d", "#343b30"][c.p], opacity: on || miss ? "1" : ".25", outline: on ? "2px solid #f2b84b" : miss ? "2px dashed #ef6a62" : "none" } }, h("b", null, who[c.w]), h("br"), size[c.s], h("br"), label(c)); })); say(note, `Tìm được ${got} clip.`, got < real ? `Thật ra có ${real}. Viền đỏ là clip bị sót vì gõ tên khác.` : real === 0 ? "Bỏ bớt một điều kiện." : "Không sót clip nào."); };
    const pick = (name, list, key) => choice(name, [[-1, "tất cả"], ...list.map((n, i) => [i, n])], state[key], v => { state[key] = v; draw(); });
    root.append(h("div", { class: "d-ctl" }, choice("Từ khóa", [["yes", "Nhất quán"], ["no", "Mỗi người gõ một kiểu"]], "yes", v => { state.clean = v; draw(); })), h("div", { class: "d-ctl" }, pick("Người", who, "w"), pick("Cỡ cảnh", size, "s"), pick("Nơi", place, "p")), grid, note); draw();
  };

  demos["m02-03/i2"] = root => {
    const rows = [["A003_C017.braw", { Scene: "12", Shot: "A", Take: "3", Camera: "A" }], ["A003_C018.braw", { Scene: "12", Shot: "A", Take: "4", Camera: "A" }], ["B001_C002.braw", { Scene: "12", Shot: "B", Take: "1", Camera: "B" }], ["A003_C021.braw", { Scene: "13", Shot: "", Take: "1", Camera: "A" }], ["A003_C022.braw", { Scene: "", Shot: "", Take: "", Camera: "A" }]]; let parts = ["%Scene", "_", "%Shot", "_", "%Take"]; const bar = h("div", { style: { display: "flex", "flex-wrap": "wrap", gap: "5px", "min-height": "44px", padding: "8px", "border-radius": "7px", background: "#1c1f23", "align-items": "center" } }), table = h("div", { style: { display: "grid", gap: "5px", "margin-top": "12px" } }), note = out();
    const draw = () => { bar.replaceChildren(...parts.map((p, i) => h("button", { type: "button", title: "Bấm để bỏ", onclick: () => { parts.splice(i, 1); draw(); }, style: { border: "0", padding: "5px 9px", "border-radius": "5px", font: "600 13px var(--mono)", cursor: "pointer", background: p[0] === "%" ? "#3d5f8a" : "transparent", color: "#eef2f6" } }, p[0] === "%" ? p.slice(1) : p))); let holes = 0; table.replaceChildren(...rows.map(([file, meta]) => { const name = parts.map(p => p[0] === "%" ? meta[p.slice(1)] || "" : p).join(""), hole = parts.some(p => p[0] === "%" && !meta[p.slice(1)]); if (hole) holes++; return h("div", { style: { display: "flex", "flex-wrap": "wrap", gap: "4px 18px", padding: "8px 12px", "border-radius": "6px", background: "#1c1f23" } }, h("span", { class: "dim", style: { "min-width": "140px" } }, file), h("b", { style: { color: hole ? "#ef9a92" : "#dfe9e4" } }, name || "(trống)")); })); say(note, holes ? `${holes} clip thiếu dữ liệu.` : "Mọi clip có tên đầy đủ.", holes ? "Ô trống thì biến để trống, dấu gạch vẫn còn. Điền metadata là tên tự đúng." : "Đổi metadata thì tên đổi theo ngay."); };
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, ...["Scene", "Shot", "Take", "Camera"].map(n => btn(`+ ${n}`, () => { parts.push(`%${n}`); draw(); })), btn("+ _", () => { parts.push("_"); draw(); }), btn("+ chữ LAN", () => { parts.push("LAN"); draw(); }), btn("Xóa hết", () => { parts = []; draw(); }))), bar, table, note); draw();
  };

  demos["m02-04/i1"] = root => {
    const state = { off: 7 }, random = seeded(5), hiss = Array.from({ length: 700 }, () => random() - .5), stage = h("div", { class: "flat" }), note = out(), row = h("div", { class: "srows" });
    const wave = (t, noise) => { const clap = t >= 0 ? Math.exp(-t * 1.6) * 1 : 0, talk = t > 14 ? .34 * Math.abs(Math.sin(t * .55)) * Math.abs(Math.sin(t * .13)) : 0; return (clap + talk) * (noise ? .6 : 1); };
    const track = (y, off, color, noise) => { let d = ""; for (let i = 0; i < 280; i++) { const f = i / 5 - 12, a = Math.min(1, wave(f - off, noise) + (noise ? .13 * Math.abs(hiss[i * 2]) * 2 : .015)) * 24 * (.55 + Math.abs(hiss[i])); d += `M${30 + i * 2.1} ${y - a}v${a * 2}`; } return `<path d="${d}" stroke="${color}" stroke-width="1.5"/>`; };
    const draw = () => { const g = state.off < 0 ? -1 : 1, off = Math.abs(state.off); stage.innerHTML = svgBox(620, 260, "Hình vỗ tay và hai dạng sóng", `<rect x="30" y="10" width="588" height="86" fill="#33475a"/>${[-8, -4, 0, 4, 8, 14, 20, 26, 32, 38].map(f => { const x = 30 + (f + 12) * 10.5, gap = f <= 0 ? Math.min(20, -f * 2.4) : Math.min(16, f * 2.2); return `<g transform="translate(${x} 56)"><rect x="-19" y="-32" width="38" height="66" rx="3" fill="${f === 0 ? "#5a4a2c" : "#25323e"}"/><path d="M${-gap / 2 - 3} 14v-22q0-5-4-5t-4 5v22zM${gap / 2 + 3} 14v-22q0-5 4-5t4 5v22z" fill="#d9a583"/></g>`; }).join("")}${track(135, 0, "#8b929b", true)}<text x="34" y="112" font-size="12" fill="#a4abb5">Tiếng máy quay, có ồn</text>${track(215, state.off, "#6fcf6a", false)}<text x="34" y="190" font-size="12" fill="#a4abb5">Tiếng sạch từ máy ghi</text><path d="M156 6V250" stroke="#e0524a" stroke-width="2" stroke-dasharray="5 4"/>`); say(note, off === 0 ? "Khớp." : `Tiếng ${g > 0 ? "trễ" : "sớm"} ${off} frame.`, off === 0 ? "Hai cú nhọn nằm cùng một chỗ." : off <= 1 ? "Một frame thì ít người nhận ra, nhưng nên sửa." : off <= 3 ? "Nhìn miệng đã thấy sai." : "Lệch rõ, nghe như hai lần vỗ tay."); };
    const build = () => row.replaceChildren(slide("Trượt, frame", -12, 14, 1, state.off, v => { state.off = v; draw(); }));
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, btn("Auto Sync, Waveform", () => { state.off = 0; build(); draw(); }), btn("Làm lệch", () => { state.off = 9; build(); draw(); }), btn("Nghe cả hai", () => { const clap = t => t >= 0 && t < .09 ? (Math.random() - .5) * 1.1 * Math.exp(-t * 50) : 0; playSound(1.6, t => clap(t - .6) * .7 + clap(t - .6 - state.off / 24)); }))), stage, row, note); build(); draw();
  };

  demos["m02-04/i2"] = root => {
    const mics = ["Boom", "Lan", "Minh", "Mix"], colors = [C.teal, C.coral, C.blue, C.sand], state = { f: "mono", 0: true, 1: true, 2: true, 3: false }, stage = h("div", { class: "flat" }), note = out();
    const draw = () => { const on = mics.map((_, i) => i).filter(i => state[i]), tracks = state.f === "mono" ? on.map(i => [i]) : state.f === "stereo" ? on.reduce((r, i, k) => { k % 2 ? r[r.length - 1].push(i) : r.push([i]); return r; }, []) : on.length ? [on] : [], H = 60 + Math.max(1, tracks.length) * 50; stage.innerHTML = svgBox(620, H, "Track sẽ xuất hiện trên timeline", `<rect x="50" y="10" width="560" height="38" rx="4" fill="#5b7690"/><text x="60" y="34" font-size="13" style="fill:#12161a;font-weight:600">Lan và Minh nói chuyện</text><text x="12" y="34" font-size="12" fill="#a4abb5">V1</text>${tracks.map((t, k) => `<text x="12" y="${84 + k * 50}" font-size="12" fill="#a4abb5">A${k + 1}</text>${t.map((i, j) => { const h_ = 42 / t.length, y = 58 + k * 50 + j * h_; return `<rect x="50" y="${y}" width="560" height="${h_ - 1}" rx="3" fill="${colors[i]}"/><text x="58" y="${y + h_ / 2 + 4}" font-size="${h_ < 13 ? 9 : 12}" style="fill:#14171a;font-weight:600">${mics[i]}</text>`; }).join("")}`).join("")}`); say(note, tracks.length ? `${tracks.length} track tiếng.` : "Không có tiếng.", !tracks.length ? "Bật ít nhất một micro." : state.f === "mono" ? "Mỗi micro một track, chỉnh to nhỏ và cắt riêng được. Hợp với phỏng vấn." : state.f === "stereo" ? "Hai micro bị ghép thành trái và phải. Người này nói bên tai trái, người kia bên tai phải, thường là sai." : "Gọn một track, nhưng cắt là cắt mọi micro cùng lúc."); };
    root.append(h("div", { class: "d-ctl" }, choice("Format", [["mono", "Mono"], ["stereo", "Stereo"], ["adaptive", "Adaptive"]], "mono", v => { state.f = v; draw(); }), toggles(mics.map((n, i) => [i, n]), state, draw)), stage, note); draw();
  };

  demos["m03-03/i1"] = root => {
    const state = { mode: "size", d: 0, rip: true }, stage = h("div", { class: "flat" }), pics = h("div", { class: "duo" }), note = out(), row = h("div", { class: "srows" });
    // Mỗi clip dài 60 frame trên timeline, còn dư 24 frame ở mỗi đầu.
    const shot = (n, f) => { const t = clamp01((f + 24) / 108); return n === "A" ? `<rect width="280" height="120" rx="5" fill="#33475a"/><rect y="86" width="280" height="34" fill="#22303b"/><circle cx="${30 + t * 220}" cy="70" r="16" fill="#f2b84b"/><text x="10" y="20" font-size="12">A, frame ${f + 24}</text>` : `<rect width="280" height="120" rx="5" fill="#4a3a45"/><path d="M96 120q4-50 44-50t44 50z" fill="#55b8a6"/><circle cx="140" cy="48" r="24" fill="#d9a583"/><path d="M128 ${56 + 4}q12 ${2 + 14 * Math.abs(Math.sin(t * 9))} 24 0" fill="#7a2f2a"/><path d="M${184} 100l${20 + t * 30} ${-20 - t * 50}" stroke="#d9a583" stroke-width="9" stroke-linecap="round"/><text x="10" y="20" font-size="12">B, frame ${f + 24}</text>`; };
    const draw = () => {
      const { mode, d, rip } = state; let a = [0, 60], b = [60, 120], c = [120, 180], outA = 59, inB = 0, total = 180, aa = 60, tip = "", gap = "";
      if (mode === "size") { b = [60, 120 + d]; c = rip ? [120 + d, 180 + d] : d > 0 ? [120 + d, 180] : [120, 180]; total = rip ? 180 + d : 180; tip = rip ? d ? `Clip C tự ${d > 0 ? "lùi ra" : "trượt vào"}, cả phim ${d > 0 ? "dài thêm" : "ngắn đi"} ${Math.abs(d)} frame.` : "Kéo thanh để đổi độ dài clip B." : d < 0 ? `Để lại khoảng đen ${-d} frame trước C.` : d > 0 ? `Đè mất ${d} frame đầu của C.` : "Ripple tắt: C đứng yên."; }
      if (mode === "roll") { a = [0, 60 + d]; b = [60 + d, 120]; aa = 60 + d; outA = 59 + d; inB = d; tip = "Chỗ cắt dời đi, phim dài như cũ. Hai khung hình bên trên cùng đổi."; }
      if (mode === "slip") { inB = d; tip = `B đứng yên, dài như cũ, nhưng lấy đoạn footage ${d > 0 ? "trễ" : d < 0 ? "sớm" : "như cũ"}${d ? ` hơn ${Math.abs(d)} frame` : ""}.`; }
      if (mode === "jl") { aa = 60 + d; tip = d < 0 ? `J-cut: nghe B trước khi thấy B ${-d} frame.` : d > 0 ? `L-cut: đã thấy B mà vẫn nghe A thêm ${d} frame.` : "Chỉ kéo chỗ cắt tiếng, hình đứng yên."; }
      const end = mode === "size" ? b[1] : 120, blue = "#6aa5e0", coral = "#e58a6f", green = "#7fbf6a";
      stage.innerHTML = lane([["V1", [{ a: a[0], b: a[1], t: "A", c: blue }, { a: b[0], b: b[1], t: mode === "slip" ? `B, từ frame ${inB + 24}` : "B", c: coral, hot: mode === "size" || mode === "slip" }, { a: Math.max(c[0], end), b: c[1], t: "C", c: green }]], ["A1", [{ a: 0, b: aa, t: "tiếng A", c: "#4d7aa6" }, { a: aa, b: b[1], t: "tiếng B", c: "#a8654f" }, { a: Math.max(c[0], end), b: c[1], t: "tiếng C", c: "#5c8a4d" }]]], 210);
      pics.replaceChildren(...[["Khung cuối của A", "A", outA], ["Khung đầu của B", "B", inB]].map(([t, n, f]) => titled(t, h("div", { class: "flat", html: `<svg viewBox="0 0 280 120" role="img" aria-label="${t}">${shot(n, f)}</svg>` }))));
      say(note, `Phim dài ${total} frame.`, tip);
    };
    const build = () => row.replaceChildren(slide("Kéo, frame", -24, 24, 1, state.d, v => { state.d = v; draw(); }));
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu trim", [["size", "Resize đuôi B"], ["roll", "Roll A|B"], ["slip", "Slip B"], ["jl", "Chỉ tiếng"]], "size", v => { state.mode = v; state.d = 0; build(); draw(); }), toggles([["rip", "Ripple On"]], state, draw)), pics, h("div", { style: { height: "12px" } }), stage, row, note); build(); draw();
  };

  demos["m03-04/i1"] = root => {
    const face = (x, y, k = 1, o = 1) => `<g transform="translate(${x} ${y}) scale(${k})" opacity="${o}"><path d="M-34 60q3-34 34-34t34 34z" fill="#55b8a6"/><circle r="24" fill="#d9a583"/><path d="M-25-4q0-24 25-24t25 24q-10-10-25-10t-25 10" fill="#2a1f1b"/></g>`, bg = '<rect width="290" height="130" rx="5" fill="#33475a"/>', wv = (f, c, y = 65) => `<path d="${Array.from({ length: 88 }, (_, i) => { const a = Math.max(1.5, f(i / 88) * 46); return `M${12 + i * 3.04} ${y - a}v${a * 2}`; }).join("")}" stroke="${c}" stroke-width="2"/>`, talk = t => [.1, .42, .72].some(s => t > s && t < s + .2) ? .4 + .5 * Math.abs(Math.sin(t * 90)) : 0, room = t => .22 + .1 * Math.abs(Math.sin(t * 173));
    const jobs = { jump: ["Hình nhảy khi cắt bỏ chữ ừm", "Smooth Cut", "Nút Smooth Cut dưới Media Pool", "2 tới 6 frame", "Không ghi là cần Studio", bg + face(105, 62) + face(175, 58, 1, .55), bg + face(140, 60)], still: ["Ảnh tĩnh nhìn đơ", "Dynamic Zoom", "Tools > Dynamic Zoom", "Khung đỏ nhỏ hơn khung xanh khoảng 10%", "Không cần Studio", bg + face(145, 66), bg + face(145, 66) + '<rect x="6" y="4" width="278" height="122" fill="none" stroke="#6fcf6a" stroke-width="3"/><rect x="50" y="24" width="190" height="84" fill="none" stroke="#ef5148" stroke-width="3"/>'], shake: ["Máy cầm tay bị rung", "Stabilization", "Tools > Stabilization > Stabilize", "Bắt đầu với Similarity", "Không cần Studio", bg + `<path d="${wavePath(x => Math.sin(x * .5) * .6 + Math.sin(x * .23) * .4, 14, 276, 65, 34)}" fill="none" stroke="#ef8a82" stroke-width="3"/>`, bg + `<path d="${wavePath(x => Math.sin(x * .02) * .4, 14, 276, 65, 34)}" fill="none" stroke="#6fcf6a" stroke-width="3"/>`], noise: ["Nền ồn, quạt, xe", "Voice Isolation", "Inspector > Audio", "Amount 70 tới 80", "Cần Studio", bg + wv(t => Math.max(talk(t), room(t)), "#ef8a82"), bg + wv(talk, "#6fcf6a")], duck: ["Nhạc át lời", "Ducker trên track nhạc", "Chọn track nhạc, Inspector > Audio", "Source là track lời, 4 dB", "Không ghi là cần Studio", bg + wv(talk, "#6fcf6a", 34) + wv(t => .42 + .08 * Math.sin(t * 70), "#d9a441", 98), bg + wv(talk, "#6fcf6a", 34) + wv(t => (talk(t) || talk(t + .02) ? .16 : .42) + .06 * Math.sin(t * 70), "#d9a441", 98)], long: ["Nhạc dài hơn phim", "Music Editor", "Inspector > Audio, gõ Target Length", "Chọn một trong bốn phương án", "Cần Studio, nhạc có nhịp rõ", bg + `<rect x="12" y="24" width="150" height="34" rx="4" fill="#6aa5e0"/><rect x="12" y="70" width="268" height="34" rx="4" fill="#d9a441"/>`, bg + `<rect x="12" y="24" width="150" height="34" rx="4" fill="#6aa5e0"/><rect x="12" y="70" width="86" height="34" rx="4" fill="#d9a441"/><path d="M98 70l6 8-6 9 6 8-6 9" stroke="#16181b" fill="none" stroke-width="2"/><rect x="104" y="70" width="58" height="34" rx="4" fill="#d9a441"/>`] };
    const view = h("div", { class: "duo" }), box = h("div", { style: { "margin-top": "12px" } }), draw = k => { const [, tool, where, start, cost, a, b] = jobs[k]; view.replaceChildren(...[["Trước", a], ["Sau", b]].map(([t, art]) => titled(t, h("div", { class: "flat", html: `<svg viewBox="0 0 290 130" role="img" aria-label="${t}">${art}</svg>` })))); box.replaceChildren(cards([["Dùng", tool, where, C.teal], ["Trị số bắt đầu", start, "", C.sand], ["Bản nào", cost, "", cost.startsWith("Cần") ? C.coral : C.green]])); };
    root.append(h("div", { class: "d-ctl" }, choice("Vấn đề", Object.entries(jobs).map(([k, [n]]) => [k, n]), "jump", draw)), view, box); draw("jump");
  };

  demos["m03-04/i2"] = root => {
    const parts = [[.8, 2.2], [2.7, 3.9], [5.4, 6.8]], state = { amt: 8, look: 60, hold: 150, rec: 750 }, stage = h("div", { class: "flat" }), note = out(), says = t => parts.some(([a, b]) => t > a && t < b) ? .45 + .5 * Math.abs(Math.sin(t * 17) * Math.sin(t * 5.3)) : 0;
    const drop = t => { let v = 0; for (const [a, b] of parts) { const s = a - state.look / 1000, e = b + state.hold / 1000; if (t >= s && t <= e) v = Math.max(v, clamp01((t - s) / .05)); else if (t > e) v = Math.max(v, 1 - clamp01((t - e) / (state.rec / 1000))); } return v * state.amt; };
    const draw = () => { const x = t => 40 + t / 8 * 570, y = db => 122 + db * 5; let d = "", m = ""; for (let t = 0; t <= 8; t += .02) { d += `${d ? "L" : "M"}${x(t).toFixed(1)} ${y(drop(t)).toFixed(1)}`; } for (let i = 0; i < 190; i++) { const t = i / 190 * 8, a = says(t) * 34 + 1; m += `M${x(t)} ${52 - a}v${a * 2}`; } stage.innerHTML = svgBox(620, 220, "Lời và mức nhạc", `<path d="${m}" stroke="#8b929b" stroke-width="2"/><text x="6" y="56" font-size="12" fill="#a4abb5">Lời</text>${[0, -6, -12, -18].map(v => `<path d="M40 ${y(-v)}H610" stroke="#fff" stroke-opacity=".08"/><text x="6" y="${y(-v) + 4}" font-size="11" fill="#a4abb5">${v} dB</text>`).join("")}<path d="${d}" fill="none" stroke="#f2cf4b" stroke-width="3"/>`); const pump = state.hold + state.rec < 450; say(note, pump ? "Nhạc phập phồng." : state.amt > 14 ? "Nhạc gần như biến mất." : state.amt < 2 ? "Hạ quá ít." : "Nghe tự nhiên.", pump ? "Người nói nghỉ nửa giây là nhạc đã vọt lên. Tăng Recovery hoặc Hold." : state.amt > 14 ? "Người nghe sẽ để ý thấy nhạc tắt. Thử 3 tới 6 dB." : state.amt < 2 ? "Lời vẫn bị nhạc che." : "Khoảng nghỉ ngắn thì nhạc chỉ nhích nhẹ, hết câu mới lên hẳn."); };
    const set = k => v => { state[k] = v; draw(); };
    root.append(h("div", { class: "d-ctl" }, btn("Nghe 8 giây", () => playSound(8, t => says(t) * .32 * (Math.sin(2 * Math.PI * 150 * t) + .6 * Math.sin(2 * Math.PI * 450 * t + 2 * Math.sin(t * 30))) + Math.pow(10, -drop(t) / 20) * .11 * [262, 330, 392].reduce((s, f) => s + Math.sin(2 * Math.PI * f * (t % 4 < 2 ? 1 : .89) * t), 0)))), stage, h("div", { class: "srows" }, slide("Duck, dB", 0, 20, .5, 8, set("amt")), slide("Lookahead", 0, 400, 5, 60, set("look")), slide("Hold ms", 0, 800, 10, 150, set("hold")), slide("Recovery ms", 50, 2000, 25, 750, set("rec"))), note, h("p", { class: "dim" }, "Mức mặc định trong Resolve là 2.7 dB, ở đây để 8 dB cho dễ thấy.")); draw();
  };

  demos["m05-03/i1"] = root => {
    const make = fn => { const cv = document.createElement("canvas"); cv.width = 480; cv.height = 270; fn(cv.getContext("2d")); return cv; }, random = seeded(9);
    const tops = { fire: ["Lửa nền đen", make(g => { g.fillStyle = "#000"; g.fillRect(0, 0, 480, 270); g.globalCompositeOperation = "lighter"; for (let i = 0; i < 70; i++) { const x = 240 + (random() - .5) * 190, y = 270 - random() * 190 * (1 - Math.abs(x - 240) / 150), r = 16 + random() * 34, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, "rgba(255,150,40,.42)"); q.addColorStop(.5, "rgba(200,60,10,.2)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } })], ink: ["Chữ mực nền trắng", make(g => { g.fillStyle = "#fff"; g.fillRect(0, 0, 480, 270); g.fillStyle = "#1a2440"; g.font = "italic 700 62px Georgia, serif"; g.textAlign = "center"; g.fillText("Hà Nội", 240, 130); g.font = "italic 26px Georgia, serif"; g.fillText("một ngày mùa thu", 240, 176); g.fillRect(120, 192, 240, 3); })], paper: ["Vân giấy xám", make(g => { const im = g.createImageData(480, 270); for (let i = 0; i < im.data.length; i += 4) { const x = i / 4 % 480, y = i / 1920 | 0, v = 128 + (random() - .5) * 70 + 34 * Math.sin(x * .05 + Math.sin(y * .04) * 3); im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); })] };
    const modes = { "source-over": ["Normal", "Che hết lớp dưới."], screen: ["Screen", "Đen thành trong suốt, sáng thì cộng vào."], lighter: ["Add", "Giống Screen nhưng gắt hơn, dễ cháy."], multiply: ["Multiply", "Trắng thành trong suốt, tối thì nhân vào."], overlay: ["Overlay", "Xám giữa thành trong suốt, tăng tương phản."], "soft-light": ["Soft Light", "Như Overlay nhưng nhẹ hơn."], difference: ["Difference", "Lấy hiệu hai lớp, giống nhau thì ra đen. Dùng để so hai bản."] }, best = { fire: ["screen", "lighter"], ink: ["multiply"], paper: ["overlay", "soft-light"] }, state = { top: "fire", mode: "source-over", op: 100 }, canvas = frameCanvas("Hai lớp trộn lại"), note = out();
    const draw = () => { const g = canvas.getContext("2d"); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.drawImage(hanoiTown(), 0, 0, 480, 270); g.globalAlpha = state.op / 100; g.globalCompositeOperation = state.mode; g.drawImage(tops[state.top][1], 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; say(note, `${modes[state.mode][0]}.`, modes[state.mode][1], best[state.top].includes(state.mode) ? " Hợp với lớp này." : state.mode === "source-over" ? " Đổi mode để thấy lớp dưới." : ""); };
    root.append(h("div", { class: "d-ctl" }, choice("Lớp trên", Object.entries(tops).map(([k, [n]]) => [k, n]), "fire", v => { state.top = v; draw(); }), choice("Composite Mode", Object.entries(modes).map(([k, [n]]) => [k, n]), state.mode, v => { state.mode = v; draw(); })), canvas, h("div", { class: "srows" }, slide("Opacity", 0, 100, 1, 100, v => { state.op = v; draw(); })), note); draw();
  };

  demos["m05-03/i2"] = root => {
    const N = 200, random = seeded(21), sx = [], sy = []; let a = 0, b = 0; for (let i = 0; i < N; i++) { a = a * .8 + (random() - .5) * 13; b = b * .8 + (random() - .5) * 11; sx.push(a + Math.sin(i * .055) * 22); sy.push(b + Math.sin(i * .09) * 7); }
    const state = { ratio: 50, str: 100, lock: false, zoom: true, t: 60 }, canvas = frameCanvas("Cảnh sau khi chống rung"), chart = h("div", { class: "flat" }), note = out(), mean = (s, i, r) => { let v = 0, n = 0; for (let k = -r; k <= r; k++) if (s[i + k] != null) { v += s[i + k]; n++; } return v / n; };
    const draw = () => {
      const r = Math.round((100 - state.ratio) / 100 * 26), max = state.lock ? 60 : (100 - state.ratio) / 100 * 44, fix = s => s.map((v, i) => { const want = v - (state.lock ? 0 : mean(s, i, r)), lim = Math.max(-max, Math.min(max, want)); return -lim * state.str / 100; }), fx = fix(sx), fy = fix(sy), needX = Math.max(...fx.map(Math.abs)), needY = Math.max(...fy.map(Math.abs)), z = state.zoom ? Math.max(1 + needX * 2 / 480, 1 + needY * 2 / 270) : 1, i = Math.floor(state.t) % N, g = canvas.getContext("2d"), pad = 1.24;
      const world = document.createElement("canvas"); world.width = 480; world.height = 270; world.getContext("2d").drawImage(hanoiTown(), 960 * (1 - 1 / pad) / 2 - sx[i] * 2 / pad, 540 * (1 - 1 / pad) / 2 - sy[i] * 2 / pad, 960 / pad, 540 / pad, 0, 0, 480, 270); g.fillStyle = "#000"; g.fillRect(0, 0, 480, 270); g.save(); g.translate(240, 135); g.scale(z, z); g.translate(-240 + fx[i], -135 + fy[i]); g.drawImage(world, 0, 0); g.restore();
      const after = sx.map((v, k) => v + fx[k]); chart.innerHTML = svgBox(620, 110, "Đường đi của máy theo chiều ngang", `<path d="${wavePath(x => sx[Math.min(N - 1, (x - 10) / 600 * N | 0)] / 50, 10, 609, 55, 48)}" fill="none" stroke="#ef8a82" stroke-width="1.5" opacity=".75"/><path d="${wavePath(x => after[Math.min(N - 1, (x - 10) / 600 * N | 0)] / 50, 10, 609, 55, 48)}" fill="none" stroke="#6fcf6a" stroke-width="2.5"/><path d="M${10 + i / N * 600} 6V104" stroke="#e8ebef"/>`);
      say(note, state.zoom ? `Hình bị phóng ${((z - 1) * 100).toFixed(0)}%.` : needX > 2 ? "Có viền đen chạy quanh hình." : "Chưa chống rung.", state.lock ? "Camera Lock ép máy đứng yên hẳn, chỉ hợp với cảnh vốn đứng yên." : state.ratio > 90 ? "Cropping Ratio gần 1 là gần như không làm gì." : z > 1.17 ? "Giữ chắc nhưng mất nhiều hình. Nâng Cropping Ratio." : "Đỏ là đường máy gốc, xanh là sau khi giữ.");
    };
    root.append(h("div", { class: "d-ctl" }, toggles([["lock", "Camera Lock"], ["zoom", "Zoom"]], state, draw), player(root, () => { state.t = (state.t + 1) % N; draw(); })), canvas, h("div", { style: { height: "10px" } }), chart, h("div", { class: "srows" }, slide("Crop Ratio %", 25, 100, 1, 50, v => { state.ratio = v; draw(); }), slide("Strength %", 0, 100, 1, 100, v => { state.str = v; draw(); })), note); draw();
  };

  demos["m05-04/i1"] = root => {
    const state = { a: 100, b: 30, c: 100, soft: 40, t: 0 }, stage = h("div", { class: "flat" }), note = out(), rows = h("div", { class: "srows" }); let map = [], total = 0;
    const speed = s => { const v = [state.a, state.b, state.c], w = .05 + state.soft / 100 * .75; let r = s < 2 ? v[0] : s < 4 ? v[1] : v[2]; for (const [at, p, q] of [[2, v[0], v[1]], [4, v[1], v[2]]]) if (Math.abs(s - at) < w) { const k = edge(s, at - w, at + w); r = Math.exp(Math.log(p) * (1 - k) + Math.log(q) * k); } return r / 100; };
    const solve = () => { map = [[0, 0]]; let t = 0; for (let s = 0; s < 6; s += .02) { t += .02 / speed(s + .01); map.push([t, s + .02]); } total = t; }, source = t => { let i = map.findIndex(m => m[0] >= t); if (i < 1) i = i < 0 ? map.length - 1 : 1; const [t0, s0] = map[i - 1], [t1, s1] = map[i]; return s0 + (s1 - s0) * clamp01((t - t0) / (t1 - t0)); };
    const draw = () => {
      const s = source(state.t), x = 60 + s / 6 * 500, y = s < 3 ? 128 - 95 * Math.max(0, 1 - Math.pow((s - 2.2) / 1.1, 2)) * (s > 1.1 ? 1 : 0) : 128 - 60 * Math.max(0, Math.sin((s - 3.3) / 2.7 * Math.PI)) * (s > 3.3 ? 1 : 0), px = t => 20 + t / total * 580; let arrows = ""; for (let t = .05; t < total;) { const v = speed(source(t)); arrows += `<path d="M${px(t)} 172l7 5-7 5z" fill="${v > 1.02 ? "#6aa5e0" : v < .98 ? "#f2cf4b" : "#9fb0c3"}"/>`; t += Math.max(total / 90, total / 34 / Math.sqrt(v)); }
      stage.innerHTML = svgBox(620, 330, "Bóng, mũi tên tốc độ và đường Retime Frame", `<rect width="620" height="150" fill="#2b3a47"/><rect y="142" width="620" height="8" fill="#1c262e"/><circle cx="${x}" cy="${y}" r="14" fill="#f2b84b"/><rect x="20" y="160" width="580" height="34" rx="4" fill="#23282e"/>${arrows}<path d="M20 316H600M20 206V316" stroke="#4a5059"/><path d="M${map.filter((_, i) => i % 6 === 0).map(([t, q]) => `${px(t).toFixed(1)} ${(314 - q / 6 * 104).toFixed(1)}`).join("L")}" fill="none" stroke="#6fcf6a" stroke-width="3"/><path d="M${px(state.t)} 156V318" stroke="#e0524a" stroke-width="2"/><text x="26" y="220" font-size="12" fill="#a4abb5">Retime Frame: dốc là nhanh, thoải là chậm</text>`);
      say(note, `Gốc 6 giây, giờ dài ${total.toFixed(1)} giây.`, `Đang chạy ${(speed(s) * 100).toFixed(0)}%.`, state.soft < 8 ? " Chỗ đổi tốc độ gãy khúc nên mắt thấy khựng." : "", Math.min(state.a, state.b, state.c) < 40 ? " Đoạn dưới 40% cần quay 60 fps trở lên." : "");
    };
    const build = () => rows.replaceChildren(...[["Đoạn 1 %", "a", 10, 400], ["Đoạn 2 %", "b", 10, 400], ["Đoạn 3 %", "c", 10, 400], ["Làm mềm", "soft", 0, 100]].map(([n, k, lo, up]) => slide(n, lo, up, 5, state[k], v => { state[k] = v; solve(); state.t = Math.min(state.t, total); draw(); })));
    root.append(h("div", { class: "d-ctl" }, player(root, () => { state.t = (state.t + .042) % total; draw(); }), h("div", { class: "marks" }, ...[["Chậm lúc bay", [100, 30, 100, 40]], ["Vụt rồi chậm", [300, 25, 100, 60]], ["Đều 100%", [100, 100, 100, 0]]].map(([n, v]) => btn(n, () => { [state.a, state.b, state.c, state.soft] = v; state.t = 0; build(); solve(); draw(); })))), stage, rows, note); build(); solve(); draw();
  };

  demos["m05-04/i2"] = root => {
    const state = { n: 5, fence: false }, views = ["Nearest", "Frame Blend", "Optical Flow"].map(n => h("canvas", { width: "300", height: "150", class: "pic", role: "img", "aria-label": n })), note = out(), STEP = 46;
    const place = f => 40 + f * STEP, back = g => { g.fillStyle = "#8fb0c6"; g.fillRect(0, 0, 300, 150); g.fillStyle = "#6c7f6a"; g.fillRect(0, 70, 300, 30); g.fillStyle = "#5a5c60"; g.fillRect(0, 100, 300, 50); }, car = (g, x) => { g.fillStyle = "#c23a2e"; g.fillRect(x - 32, 92, 64, 20); g.fillRect(x - 18, 78, 36, 16); g.fillStyle = "#cfe3ee"; g.fillRect(x - 13, 81, 26, 10); g.fillStyle = "#17191c"; for (const d of [-19, 19]) { g.beginPath(); g.arc(x + d, 113, 7, 0, 7); g.fill(); } }, bars = (g, x, warp) => { g.fillStyle = "#e9e4d8"; for (let i = 6; i < 300; i += 24) { const near = warp && Math.abs(i - x) < 52; if (!near) g.fillRect(i, 64, 6, 66); else for (let y = 64; y < 130; y += 3) g.fillRect(i + Math.sin(y * .16 + i) * 7 * (1 - Math.abs(i - x) / 52), y, 6, 3.4); } g.fillRect(0, 72, 300, 5); };
    const draw = () => { const f = state.n / 4, lo = Math.floor(f), k = f - lo, total = 5; views.forEach((cv, i) => { const g = cv.getContext("2d"); g.globalAlpha = 1; back(g); if (i === 0) car(g, place(lo % total)); else if (i === 1) { car(g, place(lo % total)); g.globalAlpha = k; back(g); car(g, place((lo + 1) % (total + 1))); g.globalAlpha = 1; } else car(g, place(f % total)); if (state.fence) bars(g, place(f % total), i === 2 && k > 0); }); say(note, `Frame ${state.n + 1}, ${k ? "không có trong file gốc." : "có thật trong file gốc."}`, k ? state.fence ? "Hàng rào che xe nên Optical Flow đoán sai, thanh rào quanh xe bị cong. Frame Blend an toàn hơn." : "Nearest đứng lại, Frame Blend chồng hai xe mờ, Optical Flow vẽ xe ở giữa." : "Ba cách giống hệt nhau."); };
    root.append(h("div", { class: "d-ctl" }, player(root, () => { state.k = (state.k || 0) + 1; if (state.k % 3 === 0) { state.n = (state.n + 1) % 20; draw(); } }), btn("Từng frame", () => { state.n = (state.n + 1) % 20; draw(); }), toggles([["fence", "Có hàng rào che"]], state, draw)), h("div", { style: { display: "grid", gap: "10px", "grid-template-columns": "repeat(auto-fit, minmax(170px, 1fr))" } }, views.map((v, i) => titled(["Nearest", "Frame Blend", "Optical Flow"][i], v))), note, h("p", { class: "dim" }, "Xe chạy ở 25%: cứ bốn frame mới có một frame thật.")); draw();
  };

  demos["m05-06/i1"] = root => {
    const state = { text: "Hôm qua tôi đi Huế, trời mưa suốt cả buổi chiều.", sec: 1.8, max: 17, show: true }, stage = h("div", { class: "flat" }), note = out(), input = h("input", { type: "text", maxlength: "90", value: state.text, "aria-label": "Câu phụ đề", style: { width: "100%", "box-sizing": "border-box", padding: "10px 12px", "border-radius": "7px", border: "1px solid #3a4048", background: "#1c1f23", color: "inherit", font: "inherit", "margin-bottom": "12px" }, oninput() { state.text = this.value; draw(); } });
    const wrap = s => { if (s.length <= 40) return [s]; const mid = s.length / 2; let cut = -1; for (let i = 0; i < s.length; i++) if (s[i] === " " && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i; return cut < 0 ? [s] : [s.slice(0, cut), s.slice(cut + 1)]; }, safe = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const draw = () => { const n = state.text.trim().length, cps = n / state.sec, bad = cps > state.max, rows = wrap(state.text.trim()); stage.innerHTML = svgBox(620, 250, "Khung hình có phụ đề", `<rect width="620" height="250" rx="6" fill="#4b6272"/><path d="M0 170l130-70 110 50 150-80 230 100v80H0z" fill="#33454f"/>${state.show ? rows.map((r, i) => `<text x="310" y="${(rows.length > 1 ? 196 : 212) + i * 28}" text-anchor="middle" font-size="22" style="fill:#fff;font-weight:600;paint-order:stroke;stroke:#000;stroke-width:4px">${safe(r)}</text>`).join("") : ""}<rect x="20" y="14" width="${Math.min(580, cps / 40 * 580)}" height="12" rx="3" fill="${bad ? "#e0605a" : "#55b8a6"}"/><path d="M${20 + state.max / 40 * 580} 8V34" stroke="#f2cf4b" stroke-width="3"/>`); say(note, n ? `${n} ký tự trong ${state.sec.toFixed(1)} giây là ${cps.toFixed(0)} CPS.` : "Gõ một câu.", !n ? "" : bad ? `Quá nhanh. Cần ít nhất ${(n / state.max).toFixed(1)} giây, hoặc rút còn ${Math.floor(state.max * state.sec)} ký tự.` : cps < 6 ? "Dư thời gian, người xem đọc xong phải chờ." : "Đọc kịp."); };
    let timer; root.append(input, stage, h("div", { class: "srows" }, slide("Hiện, giây", .5, 7, .1, state.sec, v => { state.sec = v; draw(); }), slide("Ngưỡng CPS", 10, 25, 1, 17, v => { state.max = v; draw(); })), h("div", { class: "d-ctl" }, btn("Thử đọc", () => { clearTimeout(timer); state.show = false; draw(); timer = setTimeout(() => { state.show = true; draw(); timer = setTimeout(() => { state.show = false; draw(); timer = setTimeout(() => { state.show = true; draw(); }, 1500); }, state.sec * 1000); }, 700); })), note); draw();
  };

  demos["m05-06/i2"] = root => {
    const places = { yt: ["YouTube", "File .srt riêng", "Người xem tắt bật được, YouTube đọc được chữ để tìm kiếm và dịch.", 0, 1], tik: ["TikTok, Reels", "Burn into video", "Không phải ai cũng bật phụ đề. Chữ dính vào hình thì chắc chắn thấy, nhớ tránh vùng nút bấm.", 1, 0], hall: ["Chiếu ở hội nghị", "Burn into video", "Máy chiếu của người khác có thể không đọc được phụ đề rời.", 0, 0], tv: ["Đài truyền hình", "Theo yêu cầu của đài", "Thường là file riêng hoặc nhúng vào file. Hỏi bản kỹ thuật trước khi xuất.", 0, 1], tr: ["Gửi người dịch", "File .srt riêng", "Họ mở bằng phần mềm chữ, dịch rồi gửi lại, giờ giấc giữ nguyên.", 0, 1] }, state = { k: "yt", on: true }, stage = h("div", { class: "flat" }), note = out(), ctl = btn("CC", () => { state.on = !state.on; draw(); });
    const draw = () => { const [, way, why, tall, free] = places[state.k], show = !free || state.on, W = tall ? 150 : 400, H = tall ? 260 : 226, x = 310 - W / 2; ctl.disabled = !free; ctl.setAttribute("aria-pressed", String(show)); stage.innerHTML = svgBox(620, 280, "Màn hình người xem", `<rect x="${x - 8}" y="8" width="${W + 16}" height="${H + 4}" rx="${tall ? 18 : 8}" fill="#0c0d0f" stroke="#4a5059"/><rect x="${x}" y="${14}" width="${W}" height="${H - 8}" fill="#4b6272"/><path d="M${x} ${H * .7}l${W * .3} ${-H * .2} ${W * .3} ${H * .1} ${W * .4} ${-H * .16}V${H + 6}H${x}z" fill="#33454f"/>${tall ? [0, 1, 2].map(i => `<circle cx="${x + W - 16}" cy="${150 + i * 32}" r="9" fill="#fff" fill-opacity=".75"/>`).join("") : ""}${show ? `<text x="${tall ? 300 : 310}" y="${tall ? 118 : 200}" text-anchor="middle" font-size="${tall ? 14 : 20}" style="fill:#fff;font-weight:600;paint-order:stroke;stroke:#000;stroke-width:4px">${tall ? "Trời mưa cả chiều" : "Hôm qua trời mưa cả buổi chiều"}</text>` : ""}`); say(note, `${way}.`, why, free ? " Bấm CC để thử tắt." : " Nút CC không có tác dụng vì chữ là một phần của hình."); };
    root.append(h("div", { class: "d-ctl" }, choice("Nơi xem", Object.entries(places).map(([k, [n]]) => [k, n]), "yt", v => { state.k = v; state.on = true; draw(); }), ctl), stage, note); draw();
  };

  /* ===== Phần mở rộng của m04 và m06 ===== */
  // Chạy step(số giây trôi qua) liên tục khi alive() còn đúng.
  function clockwork(root, alive, step) { let last = 0, busy = false; const tick = now => { if (!alive() || !root.isConnected) { busy = false; return; } const dt = last ? Math.min(.1, (now - last) / 1000) : 0; last = now; step(dt); requestAnimationFrame(tick); }; return () => { if (!busy) { busy = true; last = 0; requestAnimationFrame(tick); } }; }

  demos["m04-03/i1"] = root => {
    const good = [[6, 10, "Tôi bán nhà để làm phim."], [19, 24, "Mẹ tôi không nói gì cả."], [37, 41, "Đêm đó mưa rất to."], [50, 55, "Và tôi biết mình đúng."]], state = { t: 0, v: 0, i: null, o: null, marks: [] }, stage = h("div", { class: "flat", tabindex: "0", "aria-label": "Clip phỏng vấn, dùng phím J K L I O" }), note = out(), LEN = 60;
    const draw = () => { const { t, i, o, marks } = state, x = v => 20 + v / LEN * 580, hot = good.find(([a, b]) => t >= a && t < b), mouth = state.v && (hot || t % 7 > 2) ? 3 + 9 * Math.abs(Math.sin(t * 11)) : 3; stage.innerHTML = svgBox(620, 260, "Clip phỏng vấn", `<rect width="620" height="190" rx="6" fill="#33475a"/><path d="M230 190q6-74 80-74t80 74z" fill="${hot ? "#d9a441" : "#5f7c8f"}"/><circle cx="310" cy="78" r="40" fill="#d9a583"/><path d="M269 72q0-40 41-40t41 40q-16-16-41-16t-41 16" fill="#2a1f1b"/><circle cx="296" cy="78" r="3.5" fill="#2a1f1b"/><circle cx="324" cy="78" r="3.5" fill="#2a1f1b"/><ellipse cx="310" cy="98" rx="9" ry="${mouth}" fill="#7a2f2a"/>${hot ? `<text x="310" y="176" text-anchor="middle" font-size="19" style="fill:#fff;font-weight:600;paint-order:stroke;stroke:#000;stroke-width:4px">${hot[2]}</text>` : `<text x="310" y="176" text-anchor="middle" font-size="14" fill="#c9d3dc">${t % 14 > 7 ? "à, ừm..." : "nói chuyện ngoài lề"}</text>`}<text x="606" y="24" text-anchor="end" font-size="14">${state.v ? `${state.v}x` : "dừng"}</text><rect x="20" y="206" width="580" height="22" rx="3" fill="#23282e"/>${i != null ? `<rect x="${x(i)}" y="206" width="${Math.max(2, x(o ?? Math.max(i, t)) - x(i))}" height="22" fill="#e8ebef" fill-opacity=".35"/>` : ""}${marks.map(([a, b, ok]) => `<rect x="${x(a)}" y="234" width="${x(b) - x(a)}" height="12" rx="3" fill="${ok ? "#6fcf6a" : "#d9a441"}"/>`).join("")}<path d="M${x(t)} 200V250" stroke="#e0524a" stroke-width="2.5"/>`); };
    const tell = () => { const hit = state.marks.filter(m => m[2]).length; say(note, `Đã ghi ${state.marks.length} đoạn, đúng ${hit}/4 câu hay.`, hit === 4 ? "Đủ cả bốn." : state.i == null ? "Bấm L để phát, I khi thấy câu hay bắt đầu." : state.o == null ? "Bấm O khi hết câu." : "Đổi thành marker để ghi đoạn kế tiếp, nếu không In Out mới sẽ xóa đoạn này."); };
    const run = clockwork(root, () => state.v, dt => { state.t += dt * state.v * 1.6; if (state.t >= LEN || state.t < 0) { state.t = Math.max(0, Math.min(LEN - .01, state.t)); state.v = 0; } draw(); });
    const act = { J() { state.v = state.v < 0 ? Math.max(-8, state.v * 2) : -1; run(); }, K() { state.v = 0; }, L() { state.v = state.v > 0 ? Math.min(8, state.v * 2) : 1; run(); }, I() { state.i = state.t; if (state.o != null && state.o <= state.i) state.o = null; }, O() { state.o = state.t; if (state.i == null || state.i >= state.o) state.i = Math.max(0, state.o - 1); }, M() { if (state.i == null || state.o == null) return; const { i, o } = state, ok = good.some(([a, b]) => i <= a + .7 && o >= b - .9 && o - i < 9) && !state.marks.some(m => m[2] && m[0] < o && m[1] > i); state.marks.push([i, o, ok]); state.i = state.o = null; } };
    const go = k => { act[k](); draw(); tell(); }; stage.addEventListener("keydown", e => { const k = e.key.toUpperCase(); if (act[k] && !e.ctrlKey) { go(k); e.preventDefault(); e.stopPropagation(); } });
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, ...[["J lùi", "J"], ["K dừng", "K"], ["L tới", "L"], ["I", "I"], ["O", "O"], ["Thành marker", "M"]].map(([n, k]) => btn(n, () => go(k))), btn("Làm lại", () => { Object.assign(state, { t: 0, v: 0, i: null, o: null, marks: [] }); draw(); tell(); }))), stage, note, h("p", { class: "dim" }, "Bấm vào hình rồi dùng phím J K L I O, phím M để đổi thành marker. Bấm L nhiều lần để chạy nhanh.")); draw(); tell();
  };

  demos["m04-03/i2"] = root => {
    const FPS = 24, two = v => String(v).padStart(2, "0"), show = f => [f / 86400 | 0, (f / 1440 | 0) % 60, (f / 24 | 0) % 60, f % 24].map(two).join(":"), START = ((1 * 60 + 10) * 60 + 10) * FPS + 10; let now = START; const box = h("p", { style: { "font-size": "17px", margin: "0 0 10px" } }), path = h("div"), note = out(), input = h("input", { type: "text", value: "+5.", "aria-label": "Số bạn gõ", style: { width: "180px", padding: "10px 12px", "border-radius": "7px", border: "1px solid #3a4048", background: "#1c1f23", color: "inherit", font: "600 18px var(--mono)" }, oninput: () => draw() });
    const parse = text => { const m = text.trim().match(/^([+-]?)([\d.]+)$/); if (!m || !/\d/.test(m[2])) return null; const pairs = [], bits = m[2].match(/\d+|\.+/g); bits.forEach((bit, i) => { if (bit[0] === ".") { const inside = i > 0 && i < bits.length - 1, n = inside ? bit.length - 1 : bit.length; for (let k = 0; k < n; k++) pairs.push([0, "."]); } else { const list = []; for (let e = bit.length; e > 0; e -= 2) list.unshift(bit.slice(Math.max(0, e - 2), e)); list.forEach(v => pairs.push([+v, v])); } }); return pairs.length > 4 ? null : { sign: m[1], pairs }; };
    const work = () => { const p = parse(input.value); if (!p) return null; const names = ["giờ", "phút", "giây", "frame"].slice(4 - p.pairs.length), size = [86400, 1440, 24, 1].slice(4 - p.pairs.length), sum = p.pairs.reduce((s, [v], i) => s + v * size[i], 0); if (p.sign) return { names, ...p, to: Math.max(0, now + (p.sign === "+" ? sum : -sum)) }; const cur = [now / 86400 | 0, (now / 1440 | 0) % 60, (now / 24 | 0) % 60, now % 24], full = [...cur.slice(0, 4 - p.pairs.length), ...p.pairs.map(q => q[0])]; return { names, ...p, to: full.reduce((s, v, i) => s + v * [86400, 1440, 24, 1][i], 0) }; };
    const draw = () => { const w = work(); box.replaceChildren(h("span", { class: "dim" }, "Đang ở "), h("b", { style: { font: "600 26px var(--mono)" } }, show(now))); if (!w) { path.replaceChildren(); return say(note, "Chưa hiểu.", "Chỉ dùng số, dấu chấm, và dấu cộng hoặc trừ ở đầu. Tối đa bốn cặp số."); } path.replaceChildren(h("div", { style: { display: "flex", gap: "8px", "flex-wrap": "wrap", margin: "12px 0 0" } }, w.sign && h("div", { style: { padding: "9px 14px", "border-radius": "7px", background: "#3a3324" } }, h("b", null, w.sign === "+" ? "đi tới" : "lùi lại")), w.pairs.map(([v, raw], i) => h("div", { style: { padding: "9px 14px", "border-radius": "7px", background: "#23282e", "text-align": "center" } }, h("b", { style: { font: "600 18px var(--mono)" } }, two(v)), h("br"), h("span", { class: "dim" }, `${w.names[i]}${raw === "." ? ", từ dấu chấm" : ""}`))))); say(note, `Tới ${show(w.to)}.`, w.sign ? "Có dấu nên cộng trừ từ chỗ đang đứng." : w.pairs.length < 4 ? "Phần không gõ thì giữ như cũ." : "Gõ đủ bốn cặp."); };
    root.append(box, h("div", { class: "d-ctl" }, input, btn("Enter", () => { const w = work(); if (w) { now = w.to; draw(); } }), h("div", { class: "marks" }, ...["+5.", "-12", "+1..", "2..", "15", "1.2"].map(v => btn(v, () => { input.value = v; draw(); })), btn("Về đầu", () => { now = START; draw(); }))), path, note); draw();
  };

  demos["m04-05/i1"] = root => {
    const base = [["A", 40, C.blue], ["B", 30, C.teal], ["C", 40, C.sand], ["D", 50, C.violet], ["E", 40, C.green]], box = h("div"), note = out(); const lay = list => { let t = 0; return list.map(([n, d, c]) => { const r = { a: t, b: t += d, t: n, c, hot: n[0] === "C" }; return r; }); };
    const ways = { nudge: ["Nhích sang phải 25 frame", [{ a: 0, b: 40, t: "A", c: C.blue }, { a: 40, b: 70, t: "B", c: C.teal }, { a: 95, b: 135, t: "C", c: C.sand, hot: 1 }, { a: 135, b: 160, t: "D", c: C.violet }, { a: 160, b: 200, t: "E", c: C.green }], "D mất 25 frame đầu, và hở 25 frame.", "Selection Mode dời là đè. Chỉ dùng khi bên cạnh là khoảng trống."], swap: ["Ctrl-Shift kéo qua D", lay([base[0], base[1], base[3], base[2], base[4]]), "Không mất frame nào, không hở.", "D bước sang chỗ của C. Cách an toàn nhất để đổi thứ tự."], paste: ["Copy C, dán ở đầu E", [...lay(base).slice(0, 4), { a: 160, b: 200, t: "C (bản sao)", c: C.sand, hot: 1 }], "E bị đè mất hoàn toàn.", "Ctrl-V luôn ghi đè lên clip nằm dưới."], insert: ["Copy C, dán chèn ở đầu E", lay([...base.slice(0, 4), ["C (bản sao)", 40, C.sand], base[4]]), "E lùi lại, phim dài thêm 40 frame.", "Ctrl-Shift-V đẩy mọi thứ phía sau. Nhạc ở track khác cũng lùi nếu Auto Select của nó đang bật."] };
    const draw = k => { const [, after, head, text] = ways[k]; box.replaceChildren(titled("Trước", h("div", { class: "flat", html: lane([["V1", lay(base)]], 245, { label: "Trước" }) })), h("div", { style: { height: "10px" } }), titled("Sau", h("div", { class: "flat", html: lane([["V1", after]], 245, { label: "Sau" }) }))); say(note, head, text); };
    root.append(h("div", { class: "d-ctl" }, choice("Lệnh trên clip C", Object.entries(ways).map(([k, [n]]) => [k, n]), "swap", draw)), box, note); draw("swap");
  };

  demos["m04-05/i2"] = root => {
    const hits = [6, 20, 27, 44, 52, 70], other = [3, 13, 38, 61], start = [10, 34, 2, 25], state = { off: [...start], done: false }, stage = h("div", { class: "flat" }), note = out(), names = ["Điện thoại 1", "Điện thoại 2", "Điện thoại 3", "Quay hôm khác"], colors = [C.blue, C.coral, C.green, C.gray], random = seeded(3), rough = Array.from({ length: 300 }, () => .5 + random() * .5);
    const amp = (k, t) => (k === 3 ? other : hits).reduce((s, q) => s + (t >= q ? Math.exp(-(t - q) * .55) : 0), .05);
    const draw = () => { stage.innerHTML = svgBox(620, 230, "Bốn track", names.map((n, k) => { const y = 10 + k * 54, x0 = 20 + state.off[k] * 4.6; let d = ""; for (let i = 0; i < 160; i++) { const a = Math.min(1, amp(k, i / 2)) * 20 * rough[(i + k * 31) % 300]; d += `M${x0 + 6 + i * 2.3} ${y + 28 - a}v${a * 2}`; } return `<rect x="${x0}" y="${y}" width="380" height="48" rx="4" fill="${colors[k]}" fill-opacity=".3" stroke="${colors[k]}"/><path d="${d}" stroke="${colors[k]}" stroke-width="1.6"/><text x="${x0 + 8}" y="${y + 13}" font-size="11.5">${n}</text>`; }).join("")); say(note, state.done ? "Ba track đã khớp." : "Ba điện thoại quay cùng một bài hát, nhưng bấm máy khác lúc.", state.done ? "Track cuối không cùng âm thanh nên Resolve để yên và báo lỗi. Mọi clip chạy theo clip ở track thấp nhất." : "Nhìn các cú nhọn: chúng giống nhau, chỉ lệch chỗ."); };
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, btn("Auto Align, Waveform", () => { state.off = [10, 10, 10, 25]; state.done = true; draw(); }), btn("Làm lệch lại", () => { state.off = [...start]; state.done = false; draw(); }), btn("Nghe ba track", () => playSound(5, t => { let v = 0; for (let k = 0; k < 3; k++) for (const q of hits) { const s = (q + state.off[k] - 2) / 18; if (t > s && t < s + .25) v += Math.exp(-(t - s) * 26) * Math.sin(2 * Math.PI * (380 + k * 40) * (t - s)) * .3; } return v; })))), stage, note); draw();
  };

  demos["m04-08/i1"] = root => {
    const talk = [[1, 2.9], [4.6, 6.6]], state = { voice: -9, music: -16, duck: true, slope: .5 }, stage = h("div", { class: "flat" }), note = out(), says = t => talk.some(([a, b]) => t > a && t < b) ? .4 + .6 * Math.abs(Math.sin(t * 19) * Math.sin(t * 6.1)) : 0;
    const dip = t => { if (!state.duck) return 0; let k = 0; for (const [a, b] of talk) k = Math.max(k, clamp01((t - a + state.slope) / state.slope) * clamp01((b + state.slope - t) / state.slope)); return k * -12; };
    const draw = () => { const x = t => 50 + t / 8 * 560, bars = (fn, y, c, s) => { let d = ""; for (let i = 0; i < 186; i++) { const t = i / 186 * 8, a = Math.max(1, fn(t) * s); d += `M${x(t)} ${y - a}v${a * 2}`; } return `<path d="${d}" stroke="${c}" stroke-width="2"/>`; }, db = v => Math.pow(10, v / 20), yk = v => 200 - v * 0 - (v + 40) * 1.6; stage.innerHTML = svgBox(620, 230, "Lời và nhạc", `<rect x="50" y="10" width="560" height="84" rx="4" fill="#1e2a26"/><rect x="50" y="106" width="560" height="114" rx="4" fill="#2a251b"/><text x="10" y="56" font-size="12">Lời</text><text x="8" y="166" font-size="12">Nhạc</text>${bars(t => says(t) * db(state.voice + 6), 52, "#6fcf6a", 34)}${bars(t => (.7 + .3 * Math.sin(t * 27)) * db(state.music + dip(t) + 12), 163, "#d9a441", 40)}<path d="${wavePath(px => (state.music + dip((px - 50) / 70) + 40) / 40, 50, 610, 212, 100)}" fill="none" stroke="#fff" stroke-width="2"/>${state.duck ? talk.flatMap(([a, b]) => [[a - state.slope, 0], [a, -12], [b, -12], [b + state.slope, 0]]).map(([t, v]) => `<path d="M${x(t)} ${212 - (state.music + v + 40) / 40 * 100 - 5}l5 5-5 5-5-5z" fill="#fff"/>`).join("") : ""}`); const gap = state.voice - (state.music + (state.duck ? -12 : 0)); say(note, gap < 10 ? "Nhạc át lời." : gap > 28 ? "Nhạc quá nhỏ khi có lời." : "Nghe rõ lời.", `Lời cao hơn nhạc ${gap} dB.`, gap < 10 ? " Cần ít nhất khoảng 12 dB, ở loa điện thoại càng cần nhiều hơn." : "", state.voice > -4 ? " Lời sát 0 dB, dễ vỡ." : "", state.duck && state.slope < .12 ? " Dốc quá gấp, nhạc nghe như bị tắt." : ""); };
    root.append(h("div", { class: "d-ctl" }, toggles([["duck", "Hạ nhạc khi có lời"]], state, draw), btn("Nghe 8 giây", () => playSound(8, t => says(t) * Math.pow(10, state.voice / 20) * (Math.sin(2 * Math.PI * 160 * t) + .5 * Math.sin(2 * Math.PI * 480 * t + 2 * Math.sin(t * 31))) + Math.pow(10, (state.music + dip(t)) / 20) * .5 * [220, 277, 330].reduce((s, f) => s + Math.sin(2 * Math.PI * f * (t % 4 < 2 ? 1 : 1.12) * t), 0)))), stage, h("div", { class: "srows" }, slide("Lời, dB", -30, 0, 1, state.voice, v => { state.voice = v; draw(); }), slide("Nhạc, dB", -36, -4, 1, state.music, v => { state.music = v; draw(); }), slide("Độ dốc, giây", .04, .9, .02, .5, v => { state.slope = v; draw(); })), note); draw();
  };

  demos["m04-08/i2"] = root => {
    const state = { fade: 0, cut: 60 }, stage = h("div", { class: "flat" }), note = out(), CUT = 310, left = x => Math.sin((x + state.cut) * .045) * .8, right = x => Math.sin(x * .06 + 3.6) * .8, wave = x => { const w = state.fade * 14, k = w ? Math.min(1, Math.abs(x - CUT) / w) : 1; return (x < CUT ? left(x) : right(x)) * k; };
    const draw = () => { const jump = Math.abs(left(CUT - .01) - right(CUT)) * (state.fade ? 0 : 1); stage.innerHTML = svgBox(620, 190, "Hai đoạn sóng nối nhau", `<rect x="10" y="10" width="300" height="170" fill="#55b8a6" fill-opacity=".12"/><rect x="310" y="10" width="300" height="170" fill="#6aa5e0" fill-opacity=".12"/><path d="M10 95H610" stroke="#fff" stroke-opacity=".12"/><path d="${wavePath(wave, 10, 309.5, 95, 76, 1)}" fill="none" stroke="#55b8a6" stroke-width="3"/><path d="${wavePath(wave, 310, 610, 95, 76, 1)}" fill="none" stroke="#6aa5e0" stroke-width="3"/>${jump > .12 ? `<path d="M310 ${95 - left(CUT) * 76}V${95 - right(CUT) * 76}" stroke="#ef5148" stroke-width="4"/><circle cx="310" cy="${95 - (left(CUT) + right(CUT)) / 2 * 76}" r="${16 + jump * 30}" fill="none" stroke="#ef5148" stroke-width="2"/>` : ""}`); say(note, jump > .12 ? "Có tiếng tách." : state.fade ? "Hết tiếng tách." : "Hai đầu gặp nhau, gần như không nghe tách.", jump > .12 ? "Loa phải nhảy ngay từ mức này sang mức kia." : state.fade > 4 ? "Fade dài nghe hụt hơi, 2 frame thường là đủ." : state.fade ? "Âm lượng về 0 ngay chỗ nối nên không còn bậc nhảy." : "Hiếm khi may mắn thế này, vẫn nên fade 2 frame."); };
    root.append(stage, h("div", { class: "srows" }, slide("Fade, frame", 0, 6, 1, 0, v => { state.fade = v; draw(); }), slide("Dời chỗ cắt", 0, 140, 1, state.cut, v => { state.cut = v; draw(); })), h("div", { class: "d-ctl" }, btn("Nghe", () => { const j = left(CUT - .01) - right(CUT), f = state.fade / 24; playSound(1.6, t => { const d = Math.abs(t - .8), k = f ? Math.min(1, d / f) : 1; return .3 * k * (t < .8 ? Math.sin(2 * Math.PI * 200 * (t - .8) + Math.asin(clamp01(Math.abs(left(CUT))) * Math.sign(left(CUT)))) : Math.sin(2 * Math.PI * 200 * (t - .8) + Math.asin(clamp01(Math.abs(right(CUT))) * Math.sign(right(CUT))))) + (f ? 0 : t > .8 && t < .803 ? j * .4 : 0); }); })), note); draw();
  };

  demos["m04-09/i1"] = root => {
    const COLORS = { red: ["đỏ", "#e0605a"], green: ["xanh lá", "#7fbf6a"], violet: ["tím", "#b495e0"] }, first = () => [["Lan 1", "A001"], ["Phố", "B002"], ["Lan 2", "A001"], ["Chợ", "C003"], ["Minh", "D004"], ["Lan 3", "A001"], ["Biển", "E005"], ["Kết", "F006"]].map(([n, src], i) => ({ n, src, id: i, w: 26 })), state = { kind: "flag", color: "red", clips: first(), marks: [], flags: {}, only: "all", sel: 0 }, stage = h("div", { class: "flat" }), list = h("div", { style: { display: "grid", gap: "5px", "margin-top": "12px" } }), note = out();
    const draw = (msg = ["Chọn loại dấu rồi bấm vào một clip.", "Lan 1, Lan 2, Lan 3 cùng một file nguồn."]) => {
      let t = 0; const pos = state.clips.map(c => ({ ...c, a: t, b: t += c.w })), rows = [];
      stage.innerHTML = lane([["V1", pos.map(c => ({ a: c.a, b: c.b, t: c.n, c: c.tint ? COLORS[c.tint][1] : "#5b7690", id: c.id }))]], 208, { rowH: 56, marks: x => state.marks.map(m => { const c = pos.find(q => q.id === m.clip); return m.clip != null && !c ? "" : `<path d="M${x(m.clip == null ? m.t : c.a + 13) - 6} ${m.clip == null ? 2 : 10}h12v8l-6 7-6-7z" fill="${COLORS[m.color][1]}" stroke="#16181b"/>`; }).join("") + pos.map(c => state.flags[c.src] ? `<path d="M${x(c.b) - 16} 60v-14l10 5-10 5" fill="${COLORS[state.flags[c.src]][1]}" stroke="${COLORS[state.flags[c.src]][1]}" stroke-width="2"/>` : "").join("") });
      stage.querySelectorAll("[data-i]").forEach(n => n.addEventListener("click", () => tap(+n.dataset.i)));
      state.marks.forEach(m => { const c = pos.find(q => q.id === m.clip); if (m.clip == null || c) rows.push([m.color, "Marker", m.clip == null ? "trên thước timeline" : `trên ${c.n}`]); }); Object.entries(state.flags).forEach(([src, color]) => { const n = pos.filter(c => c.src === src).length; if (n) rows.push([color, "Flag", `nguồn ${src}, ${n} clip`]); }); pos.filter(c => c.tint).forEach(c => rows.push([c.tint, "Clip Color", `chỉ ${c.n}`]));
      const seen = rows.filter(r => state.only === "all" || r[0] === state.only); list.replaceChildren(h("p", { class: "dim", style: { margin: "0" } }, `Danh sách dấu, ${seen.length} dòng`), ...seen.map(([c, k, w]) => h("div", { style: { padding: "7px 12px", "border-radius": "6px", background: "#1c1f23", "border-left": `4px solid ${COLORS[c][1]}` } }, h("b", null, k), " ", h("span", { class: "dim" }, w)))); say(note, ...msg);
    };
    const tap = id => { const c = state.clips.find(q => q.id === id); state.sel = id; if (state.kind === "flag") { state.flags[c.src] = state.color; const n = state.clips.filter(q => q.src === c.src).length; draw(["Flag gắn vào nguồn.", n > 1 ? `Bấm một clip mà ${n} clip cùng có cờ.` : "Nguồn này chỉ dùng một lần nên thấy một cờ."]); } else if (state.kind === "mark") { state.marks.push({ clip: id, color: state.color }); draw(["Marker nằm trên clip.", "Dời clip thì marker đi theo, xóa clip thì mất."]); } else { c.tint = state.color; draw(["Clip Color chỉ tô đúng clip này.", "Clip cùng nguồn không đổi."]); } };
    root.append(h("div", { class: "d-ctl" }, choice("Loại dấu", [["flag", "Flag"], ["mark", "Marker"], ["tint", "Clip Color"]], "flag", v => { state.kind = v; }), choice("Màu", Object.entries(COLORS).map(([k, [n]]) => [k, n]), "red", v => { state.color = v; })), stage, h("div", { class: "d-ctl", style: { margin: "12px 0 0" } }, h("div", { class: "marks" }, btn("Marker trên thước", () => { state.marks.push({ clip: null, t: 100, color: state.color }); draw(["Marker nằm trên thước.", "Không thuộc clip nào nên xóa clip vẫn còn."]); }), btn("Xóa clip vừa bấm", () => { if (state.clips.length > 2) { state.clips = state.clips.filter(c => c.id !== state.sel); draw(["Đã xóa clip.", "Marker và màu trên clip đó mất theo. Flag vẫn còn ở các clip cùng nguồn."]); } }), btn("Làm lại", () => { Object.assign(state, { clips: first(), marks: [], flags: {} }); draw(); })), choice("Lọc", [["all", "Mọi màu"], ["red", "Chỉ đỏ"], ["green", "Chỉ xanh lá"], ["violet", "Chỉ tím"]], "all", v => { state.only = v; draw(); })), list, note); draw();
  };

  demos["m04-09/i2"] = root => {
    const clips = [["Lan kể chuyện", 0, 50, 300, 90, C.sand], ["Phố", 50, 85, 120, 40, C.blue], ["Lan kể chuyện", 85, 140, 300, 190, C.sand]], state = { t: 30, on: false }, top = h("div", { class: "flat" }), low = h("div", { class: "flat" }), note = out();
    const draw = () => { const c = clips.find(q => state.t >= q[1] && state.t < q[2]) || clips[2], [n, a, b, len, inn, color] = c, f = inn + state.t - a, x = v => 20 + v / 300 * 580; low.innerHTML = lane([["V1", clips.map(q => ({ a: q[1], b: q[2], t: q[0], c: q[5], hot: q === c }))]], 140, { ph: state.t }); top.innerHTML = svgBox(620, 90, "Source Viewer", state.on ? `<text x="20" y="22" font-size="13">${n}, clip gốc ${len} frame</text><rect x="20" y="34" width="${x(len) - 20}" height="30" rx="4" fill="${color}" fill-opacity=".3"/><rect x="${x(inn)}" y="34" width="${x(inn + b - a) - x(inn)}" height="30" fill="${color}"/><text x="${x(inn) - 4}" y="80" font-size="12" text-anchor="end">I</text><text x="${x(inn + b - a) + 4}" y="80" font-size="12">O</text><path d="M${x(f)} 28V72" stroke="#e0524a" stroke-width="2.5"/>` : `<text x="310" y="50" font-size="14" text-anchor="middle" fill="#a4abb5">Source Viewer đang trống. Bấm F.</text>`); say(note, state.on ? `Đúng frame ${Math.round(f)} của clip gốc.` : "Kéo playhead tới một clip, rồi bấm F.", state.on ? `Phía trước còn ${inn} frame, phía sau còn ${len - inn - (b - a)} frame chưa dùng.` : ""); };
    root.append(titled("Source Viewer", top), h("div", { style: { height: "10px" } }), titled("Timeline", low), h("div", { class: "srows" }, slide("Playhead", 0, 139, 1, state.t, v => { state.t = v; state.on = false; draw(); })), h("div", { class: "d-ctl" }, h("div", { class: "marks" }, btn("F, Match Frame", () => { state.on = true; draw(); }))), note); draw();
  };

  demos["m04-10/i1"] = root => {
    const text = ["Ờ thì … tôi sinh ra ở Hội An.", "Hồi đó … nhà nghèo lắm, à ừm, nghèo lắm.", "… Mẹ bán cao lầu ở góc chợ.", "Có hôm lụt … hai mẹ con ngồi trên nóc tủ.", "Tôi nói lại nhé … à thôi.", "Giờ tôi nấu lại đúng món đó. …"], fresh = () => text.map((s, id) => ({ id, words: s.split(" ").map(w => ({ w, off: false })) })); let rows = fresh(); const box = h("div", { style: { display: "grid", gap: "7px", "margin-bottom": "12px" } }), stage = h("div", { class: "flat" }), note = out(), len = w => w === "…" ? 1.6 : .28 + w.length * .035, colors = [C.sand, C.teal, C.blue, C.violet, C.coral, C.green];
    const draw = () => {
      box.replaceChildren(...rows.map((r, i) => h("div", { style: { display: "flex", gap: "8px", "align-items": "center", padding: "6px 8px 6px 12px", "border-radius": "7px", background: "#1c1f23", "border-left": `4px solid ${colors[r.id]}` } }, h("div", { style: { flex: "1", display: "flex", "flex-wrap": "wrap", gap: "2px" } }, r.words.map(q => h("button", { type: "button", "aria-pressed": String(!q.off), onclick: () => { q.off = !q.off; draw(); }, style: { border: "0", background: "transparent", padding: "4px 4px", font: "inherit", "font-size": "15px", cursor: "pointer", color: q.off ? "#e58a4f" : q.w === "…" ? "#f2cf4b" : "inherit", "text-decoration": q.off ? "line-through" : "none" } }, q.w))), btn("↑", () => { if (i) { [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; draw(); } }, { "aria-label": `Đưa câu ${i + 1} lên`, disabled: !i }))));
      let t = 0; const clips = []; rows.forEach(r => { let open = null; r.words.forEach(q => { if (q.off) { open = null; return; } if (!open) { open = { a: t, b: t, t: `câu ${r.id + 1}`, c: colors[r.id] }; clips.push(open); } t += len(q.w); open.b = t; }); }); const all = text.join(" ").split(" ").reduce((s, w) => s + len(w), 0); stage.innerHTML = lane([["V1", clips]], all + .5); const quiet = rows.some(r => r.words.some(q => q.w === "…" && !q.off)); say(note, `${t.toFixed(1)} giây, gốc ${all.toFixed(1)} giây, ${clips.length} clip.`, quiet ? "Ba chấm vàng là khoảng lặng, bấm để gạch." : "Không còn khoảng lặng. Nghe thử, có thể cần trả lại một chỗ để thở.");
    };
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, btn("Remove Silent Portions", () => { rows.forEach(r => r.words.forEach(q => { if (q.w === "…") q.off = true; })); draw(); }), btn("Gạch à, ừm, ờ", () => { rows.forEach(r => r.words.forEach(q => { if (/^(à|ừm,|Ờ|thì)$/.test(q.w)) q.off = true; })); draw(); }), btn("Bỏ câu nói lại", () => { rows.find(r => r.id === 4).words.forEach(q => (q.off = true)); draw(); }), btn("Làm lại", () => { rows = fresh(); draw(); }))), box, stage, note, h("p", { class: "dim" }, "Bấm vào chữ để gạch hoặc lấy lại. Mũi tên để đưa câu lên trước.")); draw();
  };

  demos["m04-10/i2"] = root => {
    const script = ["Sáng nào tôi cũng dậy lúc bốn giờ.", "Nước dùng phải ninh mười hai tiếng.", "Khách quen gọi món bằng cái gật đầu.", "Mời bạn ghé quán."], takes = [["Take 1", "Sáng nào tôi cũng dậy lúc bốn giờ.", 0], ["Take 2", "Sáng nào cũng dậy bốn giờ, buồn ngủ lắm.", 0], ["Take 3", "Nước dùng phải ninh mười hai tiếng.", 1], ["Take 4", "Nước thì ninh mười hai tiếng nhé.", 1], ["Take 5", "Khách quen chỉ cần gật đầu là biết món.", 2], ["Take 6", "Mời bạn ghé quán.", 3], ["Take 7", "Mời các bạn ghé quán chơi nha.", 3]], clean = s => s.toLowerCase().replace(/[.,]/g, "").split(" "), score = i => { const a = clean(script[takes[i][2]]), b = clean(takes[i][1]); return Math.round(a.filter(w => b.includes(w)).length / Math.max(a.length, b.length) * 100); }, best = script.map((_, s) => takes.map((_, i) => i).filter(i => takes[i][2] === s).sort((p, q) => score(q) - score(p))), state = { made: false, use: best.map(l => l[0]) }, left = h("div", { style: { display: "grid", gap: "6px", "align-content": "start" } }), right = h("div", { style: { display: "grid", gap: "6px" } }), stage = h("div", { class: "flat", style: { "margin-top": "12px" } }), note = out(), colors = [C.sand, C.teal, C.blue, C.violet];
    const line = (color, ...x) => h("div", { style: { padding: "8px 11px", "border-radius": "6px", background: "#1c1f23", "border-left": `4px solid ${color}`, "font-size": "14px" } }, x);
    const draw = () => { left.replaceChildren(...script.map((s, i) => line(colors[i], s))); right.replaceChildren(...takes.map(([n, s, k], i) => line(state.made ? colors[k] : "#4a5059", h("b", null, `${n}. `), s, state.made && h("span", { class: "dim" }, ` khớp ${score(i)}%`)))); if (!state.made) { stage.innerHTML = ""; return say(note, "Bảy take, chưa biết take nào của câu nào.", "Bấm Ráp để Resolve so lời."); } const row = r => best.flatMap((l, s) => l[r] == null ? [] : [{ a: s * 50, b: s * 50 + 48, t: takes[l[r]][0], c: colors[s], dim: state.use[s] !== l[r], id: l[r] }]); stage.innerHTML = lane([["V2", row(1)], ["V1", row(0)]], 200); stage.querySelectorAll("[data-i]").forEach(n => n.addEventListener("click", () => { const i = +n.dataset.i; state.use[takes[i][2]] = i; draw(); })); const mine = state.use.some((u, s) => u !== best[s][0]); say(note, mine ? "Bạn đã đổi take." : "Take khớp lời nhất nằm ở V1.", mine ? "Máy chọn theo chữ, bạn chọn theo diễn xuất." : "Take khác nằm ở V2 và đang tắt. Bấm vào clip mờ để dùng nó."); };
    root.append(h("div", { class: "d-ctl" }, h("div", { class: "marks" }, btn("Ráp bằng IntelliScript", () => { state.made = true; draw(); }), btn("Làm lại", () => { state.made = false; state.use = best.map(l => l[0]); draw(); }))), h("div", { class: "mix" }, titled("Kịch bản", left), titled("Các take", right)), stage, note); draw();
  };

  demos["m04-11/i1"] = root => {
    const LEN = 20, colors = [C.blue, C.coral, C.teal, C.violet], names = ["1 Toàn cảnh", "2 Ca sĩ", "3 Đàn", "4 Trống"], state = { t: 0, on: false, cuts: [[0, 0]], mode: "cut", review: false }, grid = h("div", { style: { display: "grid", "grid-template-columns": "1fr 1fr", gap: "6px" } }), prog = h("div", { class: "flat" }), stage = h("div", { class: "flat", style: { "margin-top": "12px" } }), note = out();
    const man = (x, y, k, c, extra = "") => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-26 60q2-40 26-40t26 40z" fill="${c}"/><circle r="18" fill="#d9a583"/><path d="M-18-3q0-18 18-18t18 18q-8-8-18-8t-18 8" fill="#2a1f1b"/>${extra}</g>`, mic = '<path d="M4 14l14 12" stroke="#c9ced4" stroke-width="5" stroke-linecap="round"/>', scene_ = (a, t) => { const beat = Math.abs(Math.sin(t * 4)), sway = Math.sin(t * 2) * 6, light = `<path d="M${80 + Math.sin(t) * 30} 0L30 180H130z" fill="#f2cf4b" fill-opacity=".13"/><path d="M${240 - Math.sin(t) * 30} 0L190 180H290z" fill="#dd7298" fill-opacity=".13"/>`, drum = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="40" rx="34" ry="24" fill="#c23a2e"/><ellipse cx="0" cy="34" rx="34" ry="10" fill="#e9e4d8"/><path d="M-30 ${4 - beat * 18}L-6 32M30 ${-14 + beat * 18}L6 32" stroke="#d9b56a" stroke-width="4"/></g>`, guitar = `<g transform="rotate(-24 0 40)"><ellipse cx="6" cy="44" rx="20" ry="15" fill="#b0694d"/><rect x="22" y="40" width="46" height="6" fill="#7d3f2f"/></g>`; return `<rect width="320" height="180" fill="#1f2532"/>${light}${a === 0 ? `<rect y="140" width="320" height="40" fill="#2c3344"/>${man(160 + sway, 88, .9, "#d9a441", mic)}${man(80, 94, .75, "#55b8a6", guitar)}${man(244, 86, .7, "#6aa5e0")}${drum(244, 100, .7)}` : a === 1 ? man(160 + sway * 2, 84, 2.1, "#d9a441", mic + `<ellipse cy="9" rx="4" ry="${1 + beat * 4}" fill="#7a2f2a"/>`) : a === 2 ? man(150, 62, 1.9, "#55b8a6", guitar) : man(160, 52, 1.5, "#6aa5e0") + drum(160, 84, 1.7)}`; };
    const at = t => state.cuts.filter(c => c[0] <= t + 1e-6).pop()[1], svg = (a, t, label) => `<svg viewBox="0 0 320 180" role="img" aria-label="${label}">${scene_(a, t)}</svg>`;
    const tiles = names.map((n, a) => { const pic = h("div", { class: "flat" }), b = h("button", { type: "button", onclick: () => pick(a), style: { padding: "0", border: "3px solid transparent", "border-radius": "7px", overflow: "hidden", background: "#16181b", cursor: "pointer", color: "inherit", font: "inherit", "text-align": "left" } }, pic, h("span", { style: { display: "block", padding: "3px 8px", "font-size": "13px" } }, n)); return { pic, b }; }); grid.append(...tiles.map(t => t.b));
    const draw = () => { const now = at(state.t); tiles.forEach(({ pic, b }, a) => { pic.innerHTML = svg(a, state.t, names[a]); b.style.borderColor = a === now ? "#e0524a" : "transparent"; }); prog.innerHTML = svg(now, state.t, "Hình đang phát"); const segs = state.cuts.map(([a, s], i) => ({ a, b: state.cuts[i + 1]?.[0] ?? LEN, t: names[s].slice(2), c: colors[s] })); stage.innerHTML = lane([["V1", segs], ["A1", [{ a: 0, b: LEN, t: "tiếng chung cho mọi góc", c: "#5c8a4d" }]]], LEN, { ph: state.t, rowH: 32 }); const quick = segs.filter(s => s.b - s.a < .5).length; say(note, `${segs.length - 1} chỗ cắt.`, quick ? `${quick} đoạn ngắn dưới nửa giây, mắt không kịp nhìn.` : segs.length > 1 ? "Bấm Phát để xem lại, dùng Switch để đổi góc của đoạn đang đứng." : "Bấm Phát rồi bấm vào góc bạn muốn, hoặc phím 1 tới 4."); };
    const pick = a => { if (state.mode === "switch") { const i = state.cuts.findIndex(c => c === state.cuts.filter(q => q[0] <= state.t + 1e-6).pop()); state.cuts[i][1] = a; } else if (at(state.t) !== a) { const same = state.cuts.find(c => Math.abs(c[0] - state.t) < .02); if (same) same[1] = a; else { state.cuts.push([state.t, a]); state.cuts.sort((p, q) => p[0] - q[0]); } } draw(); };
    const run = clockwork(root, () => state.on, dt => { state.t += dt; if (state.t >= LEN) { state.t = 0; state.on = false; play.textContent = "Phát"; } draw(); }), play = btn("Phát", function () { state.on = !state.on; this.textContent = state.on ? "Dừng" : "Phát"; if (state.on) run(); });
    root.tabIndex = -1; root.addEventListener("keydown", e => { if (/^[1-4]$/.test(e.key) && e.target.tagName !== "INPUT") { pick(+e.key - 1); e.preventDefault(); e.stopPropagation(); } });
    root.append(h("div", { class: "d-ctl" }, play, btn("Về đầu", () => { state.t = 0; draw(); }), choice("Bấm góc thì", [["cut", "Cut"], ["switch", "Switch"]], "cut", v => { state.mode = v; }), btn("Xóa hết", () => { state.cuts = [[0, 0]]; draw(); })), h("div", { class: "duo" }, titled("Multicam Viewer", grid), titled("Bản dựng", prog)), stage, h("div", { class: "srows" }, slide("Playhead", 0, LEN - .1, .05, 0, v => { state.t = v; draw(); })), note); draw();
  };

  demos["m04-12/i1"] = root => {
    const base = () => ({ inner: [["Chữ", 0, 40, "V2", C.sand], ["Logo", 40, 70, "V2", C.coral], ["Nền", 0, 70, "V1", C.violet]], len: 70, packed: false, inside: false }); let state = base(); const stage = h("div", { class: "flat" }), crumb = h("p", { class: "dim" }), bar = h("div", { class: "d-ctl" }), note = out(); let msg = ["Ba lớp chữ, logo, nền làm timeline rối.", "Gói chúng lại."];
    const draw = () => { const { inner, len, packed, inside } = state, shift = v => v + 40, real = Math.max(...inner.map(c => c[2])), pick = (n, d) => inner.filter(c => c[3] === n).map(c => ({ a: d + c[1], b: d + c[2], t: c[0], c: c[4] })), rest = [{ a: 0, b: 40, t: "Cảnh 1", c: C.blue }, { a: 40 + len, b: 70 + len, t: "Cảnh 2", c: C.green }]; crumb.textContent = inside ? "MAIN  ›  INTRO" : "MAIN"; stage.innerHTML = inside ? lane([["V2", pick("V2", 0)], ["V1", pick("V1", 0)]], 150) : packed ? lane([["V2", []], ["V1", [rest[0], { a: 40, b: 40 + real, t: "INTRO (compound)", c: C.sand, hot: 1 }, { a: 40 + real, b: 40 + len, t: "", c: "#000" }, rest[1]]]], 150) : lane([["V2", pick("V2", shift(0))], ["V1", [rest[0], ...pick("V1", 40), rest[1]]]], 150);
      const go = (n, on, fn) => btn(n, () => { fn(); draw(); }, { disabled: !on }); bar.replaceChildren(h("div", { class: "marks" }, go("New Compound Clip", !packed, () => { state.packed = true; msg = ["Một clip duy nhất.", "Thêm hiệu ứng hay dời đi thì cả ba lớp đi cùng."]; }), go("Open in Timeline", packed && !inside, () => { state.inside = true; msg = ["Đang ở bên trong INTRO.", "Đường dẫn cho biết bạn ở đâu. Thử rút ngắn 25 frame."]; }), go("Rút ngắn bên trong", inside && real === len, () => { state.inner = [["Chữ", 0, 25, "V2", C.sand], ["Logo", 25, 45, "V2", C.coral], ["Nền", 0, 45, "V1", C.violet]]; msg = ["Bên trong còn 45 frame.", "Giờ đi ra xem MAIN có đổi không."]; }), go("Ra MAIN", inside, () => { state.inside = false; msg = real < len ? ["MAIN không ngắn lại.", `Phần thiếu ${len - real} frame thành đen. Phải trim ở ngoài.`] : ["Đã ra ngoài.", "Không có gì thay đổi."]; }), go("Trim cho khớp", packed && !inside && real < len, () => { state.len = real; msg = ["Hết khoảng đen.", "Cảnh 2 đã trượt vào."]; }), go("Decompose in Place", packed && !inside, () => { state.packed = false; state.len = real; msg = ["Ba lớp trở lại.", "Dùng khi cần gửi sang phần mềm khác."]; }), go("Làm lại", true, () => { state = base(); msg = ["Ba lớp chữ, logo, nền làm timeline rối.", "Gói chúng lại."]; }))); say(note, ...msg); };
    root.append(bar, crumb, stage, note); draw();
  };

  demos["m04-12/i2"] = root => {
    const takes = [["Take 1, vội", 50, C.sand], ["Take 2, chậm, buồn", 72, C.coral], ["Take 3, ngắn gọn", 34, C.teal]], state = { k: 0, rip: true }, stack = h("div", { style: { display: "grid", gap: "6px", "margin-bottom": "12px" } }), stage = h("div", { class: "flat" }), note = out();
    const draw = () => { const [n, d, c] = takes[state.k], next = state.rip ? 60 + d : 110, end = next + 60; stack.replaceChildren(...takes.map(([name, len, color], i) => h("button", { type: "button", "aria-pressed": String(i === state.k), onclick: () => { state.k = i; draw(); }, style: { width: `${28 + len}%`, "max-width": "100%", padding: "9px 12px", border: "0", "border-radius": "6px", background: color, color: "#14171a", font: "inherit", "font-weight": "600", "text-align": "left", cursor: "pointer", opacity: i === state.k ? "1" : ".5" } }, `${i === state.k ? "★ " : ""}${name}`))); stage.innerHTML = lane([["V1", [{ a: 0, b: 60, t: "Câu hỏi", c: C.blue }, { a: 60, b: 60 + d, t: n, c, hot: 1 }, { a: Math.max(next, 60 + d), b: end, t: "Phản ứng", c: C.green }]]], 200); const gap = 110 - 60 - d; say(note, `${n}, ${d} frame.`, state.rip ? "Ripple Take bật: clip sau tự dời cho khớp." : gap > 0 ? `Ripple Take tắt: hở ${gap} frame.` : gap < 0 ? `Ripple Take tắt: đè mất ${-gap} frame đầu của Phản ứng.` : "Dài bằng bản đầu nên không có gì xảy ra."); };
    root.append(h("div", { class: "d-ctl" }, toggles([["rip", "Ripple Take"]], state, draw)), titled("Take Selector, bấm để đổi", stack), stage, note); draw();
  };

  const hueColor = (hue, s, l) => { const k = n => (n + hue / 30) % 12, a = s * Math.min(l, 1 - l); return [0, 8, 4].map(n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))); };
  demos["m06-06/i1"] = root => {
    const flat = () => [.25, .5, .75], xs = [.25, .5, .75], state = { ch: "all", y: { all: flat(), r: flat(), g: flat(), b: flat() }, low: { all: 0, r: 0, g: 0, b: 0 }, lock: false, mixv: 100 }, canvas = pictureCanvas("Hình sau curve"), hist = scopeCanvas(), curve = h("div", { class: "flat", style: { "max-width": "300px", "touch-action": "none", cursor: "grab" } }), note = out(), sl = h("div", { class: "srows" });
    const table = key => { const X = [0, ...xs, 1], Y = [state.low[key], ...state.y[key], 1], n = 5, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]); return Float32Array.from({ length: 256 }, (_, j) => { const v = j / 255; let i = 0; while (i < n - 2 && v > X[i + 1]) i++; const w = X[i + 1] - X[i], t = (v - X[i]) / w, t2 = t * t, t3 = t2 * t; const out_ = (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * w * m[i] + (-2 * t3 + 3 * t2) * Y[i + 1] + (t3 - t2) * w * m[i + 1]; return v + (clamp01(out_) - v) * state.mixv / 100; }); };
    const draw = () => { const T = { all: table("all"), r: table("r"), g: table("g"), b: table("b") }, at = (t, v) => t[clamp01(v) * 255 | 0]; const data = paint(canvas, (r, g, b) => [at(T.r, at(T.all, r)), at(T.g, at(T.all, g)), at(T.b, at(T.all, b))]); drawScope(hist, data, "hist"); const S = 260, p = (x, y) => `${20 + x * S} ${280 - y * S}`, col = { all: "#e8ebef", r: "#ef6a62", g: "#6fcf6a", b: "#6aa5e0" }; curve.innerHTML = `<svg viewBox="0 0 300 300" role="img" aria-label="Custom Curves"><rect width="300" height="300" rx="6" fill="#16181b"/>${[0, .25, .5, .75, 1].map(v => `<path d="M${p(v, 0)}L${p(v, 1)}M${p(0, v)}L${p(1, v)}" stroke="#fff" stroke-opacity=".09"/>`).join("")}<path d="M${p(0, 0)}L${p(1, 1)}" stroke="#8b929b" stroke-dasharray="4 5"/>${["r", "g", "b", "all"].map(k => `<path d="M${Array.from({ length: 65 }, (_, i) => p(i / 64, T[k][Math.min(255, i * 4)])).join("L")}" fill="none" stroke="${col[k]}" stroke-width="${k === state.ch ? 3 : 1.2}" opacity="${k === state.ch ? 1 : .55}"/>`).join("")}${xs.map((x, i) => { const y = x + (state.y[state.ch][i] - x) * state.mixv / 100; return `<circle cx="${20 + x * S}" cy="${280 - y * S}" r="8" fill="${state.lock && i === 1 ? "#f2b84b" : col[state.ch]}" stroke="#16181b" stroke-width="2"/>`; }).join("")}</svg>`; const y = state.y[state.ch], sc = y[2] - y[0]; say(note, y.some((v, i) => i && v <= y[i - 1] + .02) ? "Đường bị gãy." : sc > .6 ? "Tương phản cao hơn." : sc < .4 ? "Hình phẳng hơn." : "Gần như chưa đổi tương phản.", y.some((v, i) => i && v <= y[i - 1] + .02) ? "Vùng sáng tối đảo nhau, hình nổi vệt như bản đồ." : state.lock ? "Điểm giữa đã neo nên da ít đổi." : state.ch !== "all" ? "Đang sửa riêng một kênh nên màu sẽ ngả." : "Kéo điểm trái xuống, điểm phải lên để thành chữ S."); };
    let drag = -1; const move = e => { const b = curve.firstChild.getBoundingClientRect(), y = clamp01((280 - (e.clientY - b.top) / b.height * 300) / 260); if (drag >= 0 && !(state.lock && drag === 1)) { state.y[state.ch][drag] = y; draw(); } };
    curve.addEventListener("pointerdown", e => { const b = curve.firstChild.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width * 300 - 20) / 260; drag = xs.reduce((q, v, i) => Math.abs(v - x) < Math.abs(xs[q] - x) ? i : q, 0); curve.setPointerCapture(e.pointerId); move(e); }); curve.addEventListener("pointermove", move); curve.addEventListener("pointerup", () => { drag = -1; }); curve.addEventListener("pointercancel", () => { drag = -1; });
    const preset = fn => { state.y = { all: flat(), r: flat(), g: flat(), b: flat() }; state.low = { all: 0, r: 0, g: 0, b: 0 }; fn(); draw(); };
    sl.append(slide("Intensity %", 0, 100, 1, 100, v => { state.mixv = v; draw(); }));
    root.append(h("div", { class: "d-ctl" }, choice("Kênh", [["all", "YRGB"], ["r", "R"], ["g", "G"], ["b", "B"]], "all", v => { state.ch = v; draw(); }), h("div", { class: "marks" }, btn("S-curve", () => preset(() => { state.y.all = [.17, .5, .84]; })), btn("Phim cũ", () => preset(() => { state.y.all = [.24, .5, .74]; state.low.all = .06; state.low.b = .1; state.y.b = [.3, .5, .69]; })), btn("Về thẳng", () => preset(() => {}))), toggles([["lock", "Neo điểm giữa"]], state, () => { if (state.lock) state.y[state.ch][1] = .5; draw(); })), h("div", { class: "mix" }, h("div", null, canvas, h("div", { style: { height: "8px" } }), hist), curve), sl, note); draw();
  };

  demos["m06-06/i2"] = root => {
    const base = mapPlate(plate(), (r, g, b, x, y, p) => { const w = region(x, y, p * 4), l = luma(r, g, b); if (w === "sky") return [r * .72, g * 1.12, b * .98]; if (w === "sign") return [Math.min(1, r * 1.2), g * .6, b * .55]; const k = (1 - edge(l, .1, .42)) * .16; return [r + k * .8, g - k * .25, b + k * 1.2]; });
    const jobs = { sky: ["Trời ngả lục", "Hue vs Hue", 198, 22, "hue", 22, "Kéo dải cyan về phía xanh. Áo và da không nằm trong dải nên đứng yên."], sign: ["Bảng đỏ quá gắt", "Hue vs Sat", 0, 26, "sat", -45, "Hạ đúng dải đỏ. Da cũng có chút đỏ nên đừng hạ quá tay."], shirt: ["Áo sáng quá", "Hue vs Lum", 166, 24, "lum", -40, "Làm riêng dải xanh ngọc tối đi. Footage nén mạnh thì dễ lộ khối vuông."], shade: ["Bóng ám tím", "Lum vs Sat", 0, .3, "lsat", -90, "Bỏ màu ở vùng tối, bên trái đường cong. Vùng sáng giữ nguyên màu."], film: ["Muốn màu đậm tối đi", "Sat vs Lum", 1, .5, "slum", -45, "Chỗ nào càng đậm thì càng tối, giống phim nhựa."] }, state = { k: "sky", v: 0 }, a = pictureCanvas("Trước"), b = pictureCanvas("Sau"), curve = h("div", { class: "flat", style: { "margin-top": "10px" } }), row = h("div", { class: "srows" }), note = out(); showPlate(a, base);
    const near = (hue, at, w) => { const d = Math.abs((hue - at + 540) % 360 - 180); return 1 - edge(d, w * .5, w * 1.5); };
    const draw = () => { const [, name, at, w, kind, , text] = jobs[state.k], v = state.v; const result = mapPlate(base, (r, g, u) => { let [q, s, l] = hsl(clamp01(r), clamp01(g), clamp01(u)); s = clamp01(s); const m = kind === "hue" || kind === "sat" || kind === "lum" ? near(q, at, w) * edge(s, .04, .16) : kind === "lsat" ? 1 - edge(l, .12, .42) : edge(s, .3, .85); if (kind === "hue") q = (q + v * m + 360) % 360; else if (kind === "sat" || kind === "lsat") s = clamp01(s * (1 + v / 100 * m)); else l = clamp01(l * (1 + v / 100 * m)); return hueColor(q, s, l); }); showPlate(b, result);
      const byHue = ["hue", "sat", "lum"].includes(kind), fall = x => byHue ? near(x * 360, at, w) : kind === "lsat" ? 1 - edge(x, .12, .42) : edge(x, .3, .85), stops = Array.from({ length: 13 }, (_, i) => { const c = byHue ? hueColor(i / 12 * 359.9, .6, .42) : kind === "lsat" ? hueColor(265, .25, .08 + i / 12 * .8) : hueColor(210, i / 12, .45); return `<stop offset="${i / 12 * 100}%" stop-color="rgb(${c.map(q => q * 255 | 0).join(",")})"/>`; }).join(""); curve.innerHTML = `<svg viewBox="0 0 620 140" role="img" aria-label="${name}"><defs><linearGradient id="hg">${stops}</linearGradient></defs><rect width="620" height="140" rx="6" fill="url(#hg)"/><rect width="620" height="140" rx="6" fill="#16181b" fill-opacity=".45"/><path d="M0 70H620" stroke="#fff" stroke-opacity=".35" stroke-dasharray="4 5"/><path d="${wavePath(x => fall(x / 620) * v / 100, 0, 620, 70, 62)}" fill="none" stroke="#fff" stroke-width="3"/><text x="10" y="20" font-size="13" style="fill:#fff;font-weight:600">${name}</text></svg>`; say(note, v ? `${name}.` : `Mở ${name}.`, v ? text : "Kéo thanh, hoặc bấm Gợi ý."); };
    const build = () => row.replaceChildren(slide("Kéo điểm", -100, 100, 1, state.v, v => { state.v = v; draw(); }));
    root.append(h("div", { class: "d-ctl" }, choice("Vấn đề", Object.entries(jobs).map(([k, [n]]) => [k, n]), "sky", v => { state.k = v; state.v = 0; build(); draw(); }), btn("Gợi ý", () => { state.v = jobs[state.k][5]; build(); draw(); })), h("div", { class: "duo" }, titled("Trước", a), titled("Sau", b)), curve, row, note); build(); draw();
  };

  demos["m06-10/i1"] = root => {
    const ref = plate(), state = { temp: 0, ev: 0, pos: 50, way: "ver" }, canvas = pictureCanvas("Still và shot hiện tại"), note = out(), off = mapPlate(ref, (r, g, b) => [r * .74, g * .82, b * .98]);
    const draw = () => { const k = Math.pow(2, state.ev / 50), rk = 1 + state.temp / 200, bk = 1 - state.temp / 200, mine = mapPlate(off, (r, g, b) => [r * k * rk, g * k, b * k * bk]), c = state.pos / 100; showPlate(canvas, mapPlate(ref, (r, g, b, x, y, p) => { const m = [mine[p * 3], mine[p * 3 + 1], mine[p * 3 + 2]], s = [r, g, b]; if (state.way === "ver") return x / SW < c ? s : m; if (state.way === "hor") return y / SH < c ? s : m; if (state.way === "mix") return s.map((q, i) => q * (1 - c) + m[i] * c); return s.map((q, i) => Math.abs(q - m[i]) * 3); })); if (state.way === "ver" || state.way === "hor") { const g = canvas.getContext("2d"); g.fillStyle = "#fff"; if (state.way === "ver") g.fillRect(c * SW - .5, 0, 1, SH); else g.fillRect(0, c * SH - .5, SW, 1); }
      let e = 0; for (let i = 0; i < ref.length; i += 7) e += Math.abs(ref[i] - mine[i]); e = e / (ref.length / 7) * 100; const face = average(mine, ["skin"], luma) - average(ref, ["skin"], luma), warm = average(mine, ["card"], (r, g, b) => r - b) - average(ref, ["card"], (r, g, b) => r - b); say(note, e < 1.6 ? "Khớp." : `Còn lệch ${e.toFixed(1)}%.`, e < 1.6 ? "Kéo vạch qua lại mà không thấy ranh giới là được." : `${Math.abs(face) > .02 ? face < 0 ? "Shot đang tối hơn still. " : "Shot đang sáng hơn still. " : ""}${Math.abs(warm) > .02 ? warm < 0 ? "Còn lạnh hơn." : "Đang ấm hơn." : ""}`); };
    root.append(h("div", { class: "d-ctl" }, choice("Kiểu wipe", [["ver", "Chia dọc"], ["hor", "Chia ngang"], ["mix", "Mix"], ["dif", "Difference"]], "ver", v => { state.way = v; draw(); })), canvas, h("div", { class: "srows" }, slide("Vạch chia", 0, 100, 1, 50, v => { state.pos = v; draw(); }), slide("Temp", -40, 60, 1, 0, v => { state.temp = v; draw(); }), slide("Exposure", -40, 60, 1, 0, v => { state.ev = v; draw(); })), note, h("p", { class: "dim" }, "Bên trái hoặc bên trên là still, phần còn lại là shot đang chỉnh.")); draw();
  };

  demos["m06-10/i2"] = root => {
    const shots = [["bếp", "A"], ["bếp", "B"], ["bếp", "A"], ["bếp", "B"], ["bếp", "A"], ["phố", "A"], ["phố", "B"], ["phố", "A"]], ways = { copy: ["Copy grade", () => [0], "Copy là chụp lại lúc đó. Sửa shot 1 sau khi copy thì các shot kia vẫn giữ bản cũ."], shared: ["Shared Node", i => shots[i][1] === "A", "Mọi shot có gắn node này đổi theo, ở đây là tất cả shot của máy A, dù ở cảnh nào."], group: ["Group Post-Clip", i => shots[i][0] === "bếp", "Cả nhóm cảnh bếp đổi theo, dù quay bằng máy nào."], adj: ["Adjustment Clip", i => i < 3, "Đổi mọi thứ nằm dưới clip phủ, ở đây là shot 1 tới 3. Tắt clip phủ là hết."], line: ["Timeline", () => true, "Cả phim đổi. Chỉ nên dùng cho một chỉnh rất nhẹ."] }, state = { k: "group", v: 45 }, note = out(), cells = shots.map(([place, cam], i) => { const cv = pictureCanvas(`Shot ${i + 1}`), box = h("div", { style: { "border-radius": "7px", overflow: "hidden", border: "3px solid transparent", background: "#1c1f23" } }, cv, h("p", { style: { margin: "0", padding: "4px 8px", "font-size": "13px" } }, h("b", null, `${i + 1}`), ` ${place}, máy ${cam}`)); return { cv, box }; }), src = plate();
    const draw = () => { const [n, test, text] = ways[state.k], hit = i => state.k === "copy" ? i === 0 : test(i); cells.forEach(({ cv, box }, i) => { const on = hit(i), v = on ? state.v / 100 : 0, street = shots[i][0] === "phố", camB = shots[i][1] === "B"; showPlate(cv, mapPlate(src, (r, g, b, x) => { const p = street ? [r * .92, g * .98, b * 1.08] : [r * .98 + .03, g * .9 + .02, b * .78]; return [p[0] * (1 + v * .34) * (camB ? .95 : 1), p[1] * (camB ? 1.04 : 1), p[2] * (1 - v * .45)]; })); box.style.borderColor = on ? "#f2b84b" : "transparent"; }); const c = shots.filter((_, i) => hit(i)).length; say(note, `${c}/8 shot đổi theo.`, text); };
    root.append(h("div", { class: "d-ctl" }, choice("Cách", Object.entries(ways).map(([k, [n]]) => [k, n]), "group", v => { state.k = v; draw(); })), h("div", { style: { display: "grid", gap: "7px", "grid-template-columns": "repeat(auto-fill, minmax(120px, 1fr))" } }, cells.map(c => c.box)), h("div", { class: "srows" }, slide("Lạnh, ấm", -100, 100, 5, 45, v => { state.v = v; draw(); })), note, h("p", { class: "dim" }, "Bạn đang chỉnh ở shot 1. Viền vàng là shot bị ảnh hưởng.")); draw();
  };

  return demos;
})();

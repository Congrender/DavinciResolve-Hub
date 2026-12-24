/* Tủ tài liệu của bản web: giữ file PDF người đọc tự chọn ngay trong trình duyệt của họ, và tìm chữ trong đó.
   File không được gửi đi đâu; Hub cũng không kèm sẵn tài liệu của Blackmagic Design. */
(function (H) {
  "use strict";
  if (!H.ok) return;
  const { CFG, STORE } = H;
  // congrender.github.io có thể chứa nhiều trang, nên file nằm trong thư mục riêng của Hub.
  const FOLDER = "resolve-hub", KEY = "resolve-hub:files", SAVE_EVERY = 400, MAX_HITS = 60;
  const base = new URL("vendor/pdfjs/", document.baseURI).href;
  const supported = location.protocol !== "file:" && isSecureContext && Boolean(navigator.storage?.getDirectory && window.Worker);
  const texts = {}, building = {}, progress = {};

  /* ---------- Sổ ghi file nào đã lưu ---------- */
  const all = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (error) { return {}; } };
  const info = source => all()[source] || null;
  function note(source, value) { const data = all(); if (value) data[source] = value; else delete data[source]; localStorage.setItem(KEY, JSON.stringify(data)); tell(source); }
  const tell = source => document.dispatchEvent(new CustomEvent("hub-library", { detail: source }));
  const folder = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(FOLDER, { create: true });
  const lock = (source, work) => (navigator.locks ? navigator.locks.request(`${FOLDER}:${source}`, work) : work());

  async function read(name) {
    try { return await (await (await folder()).getFileHandle(name)).getFile(); }
    catch (error) { if (error.name === "NotFoundError") return null; throw error; }
  }
  // Trả về file đã lưu. Nếu trình duyệt đã dọn mất file thì xóa luôn dòng ghi để Hub hỏi lại.
  async function file(source) {
    const saved = info(source);
    if (!supported || !saved) return null;
    const found = await read(saved.file);
    if (found && found.size === saved.size) return found;
    note(source, null);
    return null;
  }
  function write(name, blob, onStep, signal) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL("js/library-worker.js", document.baseURI));
      const end = (action, value) => { worker.terminate(); action(value); };
      worker.onmessage = ({ data }) => { if (data.done) end(resolve); else if (data.error) end(reject, new DOMException(name, data.error)); else onStep?.(data.at / blob.size); };
      worker.onerror = () => end(reject, new Error("library-worker.js"));
      signal?.addEventListener("abort", () => end(reject, new DOMException("", "AbortError")), { once: true });
      worker.postMessage({ folder: FOLDER, name, blob });
    });
  }
  // Xóa các file của tài liệu này, trừ những tên cần giữ.
  async function sweep(source, keep = []) {
    const dir = await folder(), names = [];
    for await (const name of dir.keys()) if (name.startsWith(`${source}-`) && !keep.includes(name)) names.push(name);
    for (const name of names) await dir.removeEntry(name).catch(() => {});
  }

  /* ---------- PDF.js, chỉ tải khi cần ---------- */
  let engine = null;
  function pdfjs() {
    engine = engine || import(`${base}pdf.min.mjs`).then(lib => {
      globalThis.pdfjsLib = lib;
      lib.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`;
      return lib;
    }).catch(error => { engine = null; throw error; });
    return engine;
  }
  // Chỉ đọc phần file của trang đang xem, không nạp cả 183 MB. "from" là file đã lưu hoặc địa chỉ trên máy.
  async function openPdf(from) {
    const lib = await pdfjs(), options = { disableAutoFetch: true, disableStream: true, rangeChunkSize: 262144,
      cMapUrl: `${base}cmaps/`, cMapPacked: true, standardFontDataUrl: `${base}standard_fonts/`, wasmUrl: `${base}wasm/`, iccUrl: `${base}iccs/` };
    if (typeof from === "string") return lib.getDocument({ ...options, url: from });
    const range = new lib.PDFDataRangeTransport(from.size, null);
    let task = null;
    range.requestDataRange = (begin, end) => from.slice(begin, end).arrayBuffer().then(data => range.onDataRange(begin, new Uint8Array(data)), error => { console.warn("Đọc file:", error); task?.destroy(); });
    return (task = lib.getDocument({ ...options, range }));
  }

  /* ---------- Kiểm tra và lưu file ---------- */
  // Trả về { ok } hoặc lý do: "not-pdf", "other" (chọn nhầm tài liệu kia), "pages" (bản khác, số trang có thể lệch).
  async function check(source, picked) {
    if (await picked.slice(0, 1024).text().then(text => !text.includes("%PDF-"))) return { reason: "not-pdf" };
    if (picked.size === CFG.pdfBytes[source]) return { ok: true };
    let task = null, pages = 0;
    try { task = await openPdf(picked); pages = (await task.promise).numPages; }
    catch (error) { return { reason: "not-pdf" }; }
    finally { task?.destroy(); }
    if (pages === CFG.pdfPages[source]) return { ok: true };
    const other = Object.keys(CFG.pdfPages).find(name => name !== source && (CFG.pdfBytes[name] === picked.size || CFG.pdfPages[name] === pages));
    return other ? { reason: "other", other } : { reason: "pages", pages };
  }
  async function save(source, picked, onStep, signal) {
    const { quota, usage } = await navigator.storage.estimate();
    if (quota - usage < picked.size) throw new DOMException("", "QuotaExceededError");
    // Xin trình duyệt đừng tự dọn file khi máy gần hết chỗ. Bị từ chối thì vẫn lưu được.
    navigator.storage.persist?.().catch(() => {});
    const name = `${source}-${Date.now()}.pdf`;
    try { await write(name, picked, onStep, signal); }
    catch (error) { setTimeout(() => folder().then(dir => dir.removeEntry(name)).catch(() => {}), 500); throw error; }
    delete texts[source]; delete progress[source];
    note(source, { file: name, name: picked.name, size: picked.size, savedAt: new Date().toISOString(), indexed: false });
    await sweep(source, [name]);
  }
  async function remove(source) {
    note(source, null); delete texts[source]; delete progress[source];
    await sweep(source);
  }

  /* ---------- Tìm chữ: đọc chữ từng trang một lần rồi giữ lại ---------- */
  async function load(source) {
    const saved = info(source);
    if (!saved) return null;
    if (texts[source]?.file === saved.file) return texts[source];
    const stored = await read(`${saved.file}.json`).catch(() => null);
    let pages = [];
    try { if (stored) pages = JSON.parse(await stored.text()); } catch (error) { pages = []; }
    if (texts[source]?.file === saved.file) return texts[source];
    return (texts[source] = { file: saved.file, pages, low: [] });
  }
  function prepare(source) {
    const saved = info(source);
    if (!saved || saved.indexed || building[source] === saved.file) return;
    building[source] = saved.file;
    const alive = () => info(source)?.file === saved.file;
    lock(source, async () => {
      if (!alive() || info(source).indexed) return;
      delete texts[source];   // tab khác có thể vừa làm thêm một phần
      const data = await load(source), task = await openPdf(await file(source));
      try {
        const doc = await task.promise, total = doc.numPages;
        const keep = () => write(`${saved.file}.json`, new Blob([JSON.stringify(data.pages)]));
        while (data.pages.length < total) {
          const page = await doc.getPage(data.pages.length + 1), content = await page.getTextContent();
          if (!alive()) return;
          const text = content.items.map(item => (item.str || "") + (item.hasEOL ? "\n" : "")).join("");
          const contents = (text.match(/\.{3,}\s*\d+\s*$/gm) || []).length > 4;
          data.pages.push([text.replace(/\s+/g, " ").trim(), contents ? 1 : 0]);
          page.cleanup();
          if (data.pages.length % 20 === 0) { progress[source] = data.pages.length / total; tell(source); }
          if (data.pages.length % SAVE_EVERY === 0) await keep();
        }
        await keep();
        if (alive()) { delete progress[source]; note(source, { ...info(source), indexed: true }); } else await sweep(source, [info(source)?.file, `${info(source)?.file}.json`]);
      } finally { task.destroy(); }
    }).catch(error => console.warn("Chuẩn bị tìm chữ:", error)).finally(() => { if (building[source] === saved.file) delete building[source]; });
  }
  // Tìm nguyên cụm trước; không có thì tìm trang chứa đủ các từ. Cùng cách xếp với hub/serve.py.
  async function search(source, asked) {
    const query = asked.toLowerCase().split(/\s+/).filter(Boolean).join(" ").slice(0, 100), words = query.split(" ");
    const [data, ref] = await Promise.all([load(source), H.loadRef().catch(() => ({}))]);
    if (!data) return { total: 0, hits: [], ready: false };
    const low = i => (data.low[i] ??= data.pages[i][0].toLowerCase());
    const find = test => data.pages.flatMap((row, i) => { const at = test(low(i)); return at < 0 ? [] : [{ i, at }]; });
    let found = find(text => text.indexOf(query));
    const exact = found.length > 0;
    if (!exact && words.length > 1) found = find(text => (words.every(word => text.includes(word)) ? text.indexOf(words[0]) : -1));
    const titled = new Set((source === "manual" ? ref.manual : ref.guide || [])?.filter(row => row[2].toLowerCase().includes(query)).map(row => row[1]));
    const rank = i => (data.pages[i][1] ? 2 : titled.has(i + 1) ? 0 : 1);
    found.sort((a, b) => rank(a.i) - rank(b.i) || a.i - b.i);
    const hits = found.slice(0, MAX_HITS).map(({ i, at }) => { const start = Math.max(0, at - 50); return { page: i + 1, text: `${start ? "…" : ""}${data.pages[i][0].slice(start, at + 110).trim()}…` }; });
    return { total: found.length, hits, exact, ready: true, upTo: info(source)?.indexed ? 0 : data.pages.length };
  }
  window.addEventListener("storage", event => { if (event.key === KEY) Object.keys(CFG.pdfUrls).forEach(source => { if (!building[source]) delete texts[source]; tell(source); }); });

  H.library = {
    supported, base, info, file, check, save, remove, prepare, search, openPdf, pdfjs,
    // Bấm số trang thì mở trong Hub, trừ khi người đọc đã chọn mở trên trang của hãng.
    opens: source => supported && Boolean(CFG.pdfUrls[source]) && STORE.manual() !== "site",
    progress: source => (info(source)?.indexed ? 1 : progress[source] || 0)
  };
})(window.Hub);

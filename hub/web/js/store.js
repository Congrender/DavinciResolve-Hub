/* Lưu tiến độ và tùy chọn vào localStorage. Nếu trình duyệt chặn lưu trữ, trang vẫn chạy bằng bộ nhớ tạm. */
window.HubStore = (function () {
  const KEY = window.HUB_CONFIG.storageKey;
  const PREFS = ["os", "lang", "theme", "collapsed", "track", "manual"];
  const empty = () => ({ done: {}, quiz: {}, checks: {}, recent: [], os: null, lang: null, theme: null, collapsed: false, track: "", manual: "" });
  let persistent = true;
  let state = empty();

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      state = saved && typeof saved === "object" ? { ...empty(), ...saved } : empty();
    } catch (error) {
      state = empty();
      try { localStorage.getItem(KEY); } catch (blocked) { persistent = false; }
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); persistent = true; }
    catch (error) { persistent = false; }
  }
  load();

  return {
    isDone: id => Boolean(state.done[id]),
    setDone(id, value) {
      if (value) state.done[id] = new Date().toISOString();
      else delete state.done[id];
      save();
    },
    quiz: id => state.quiz[id] || null,
    // Chỉ giữ điểm cao nhất của mỗi bài.
    saveQuiz(id, score, total) {
      const old = state.quiz[id];
      if (!old || old.total !== total || score > old.score) state.quiz[id] = { score, total };
      save();
    },
    checks: id => state.checks[id] || {},
    setCheck(id, key, value) {
      const group = state.checks[id] || (state.checks[id] = {});
      if (value) group[key] = 1; else delete group[key];
      save();
    },
    recent: () => (Array.isArray(state.recent) ? state.recent : []),
    visit(kind, id) {
      const key = `${kind}:${id}`;
      state.recent = [key, ...this.recent().filter(item => item !== key)].slice(0, 12);
      save();
    },
    os() {
      if (state.os) return state.os;
      return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "mac" : "windows";
    },
    lang: () => (state.lang === "en" ? "en" : "vi"),
    theme: () => (state.theme === "light" ? "light" : "dark"),
    collapsed: () => Boolean(state.collapsed),
    track: () => state.track || "",
    // "site": bấm số trang thì mở trên trang của hãng thay vì trong khung đọc.
    manual: () => (state.manual === "site" ? "site" : "hub"),
    set(name, value) { if (PREFS.includes(name)) { state[name] = value; save(); } },
    // Xóa tiến độ nhưng giữ tùy chọn giao diện.
    reset() {
      const keep = Object.fromEntries(PREFS.map(name => [name, state[name]]));
      state = { ...empty(), ...keep };
      save();
    },
    reload: load,
    isPersistent: () => persistent
  };
})();

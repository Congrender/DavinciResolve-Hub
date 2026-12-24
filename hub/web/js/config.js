/* Cấu hình chung của trang. Nội dung bài học KHÔNG nằm ở đây mà ở data/hub-data.js. */
window.HUB_CONFIG = {
  name: "Resolve Hub",
  version: "21.1",
  // Khóa lưu tiến độ trong localStorage. Đổi khóa này là mất tiến độ cũ.
  storageKey: "resolve-hub:v1",

  // PDF chính thức trên trang của Blackmagic Design. Số trang trong bài khớp với hai file này.
  // Hub chỉ dẫn link và tóm tắt, không chép nội dung tài liệu.
  pdfUrls: {
    manual: "https://documents.blackmagicdesign.com/UserManuals/DaVinci_Resolve_21.1_Reference_Manual.pdf",
    new_features: "https://documents.blackmagicdesign.com/SupportNotes/DaVinci_Resolve_21_New_Features_Guide.pdf"
  },
  // Dung lượng và số trang của đúng bản mà số trang trong bài dựa vào, để nhận ra file người đọc chọn.
  pdfBytes: { manual: 183209611, new_features: 8775376 },
  pdfPages: { manual: 4351, new_features: 150 },
  pdfSizes: { manual: "183 MB", new_features: "9 MB" },
  sourceNames: { manual: "Manual", new_features: "New Features Guide" },
  levelNames: { co_ban: ["Cơ bản", "Basic"], trung_binh: ["Trung bình", "Intermediate"], nang_cao: ["Nâng cao", "Advanced"] },

  // Màu nhận diện của từng module. Module không có ở đây dùng màu mặc định.
  moduleColors: {
    m01: "#9fb0c3", m02: "#d9a441", m03: "#55b8a6", m04: "#6aa5e0", m05: "#b495e0",
    m06: "#e58a6f", m07: "#dd7298", m08: "#8f97ee", m09: "#7f86d6", m10: "#7fbf6a",
    m11: "#c9b458", m12: "#8fa89a", m13: "#e09ac0", m14: "#5fc3d6"
  },
  defaultColor: "#9fb0c3",

  // Khung menu chung của Hub: 6 mục chính theo đúng thứ tự, rồi nhóm Hỗ trợ.
  nav: {
    main: [
      { id: "overview", to: "#/", icon: "layout-dashboard", vi: "Tổng quan", en: "Overview" },
      { id: "path", to: "#/path", icon: "route", vi: "Lộ trình", en: "Learning path", match: ["lessons"] },
      { id: "topics", to: "#/topics", icon: "graduation-cap", vi: "Kiến thức", en: "Topics" },
      { id: "catalog", to: "#/catalog", icon: "boxes", vi: "Danh mục", en: "Catalog" },
      { id: "shortcuts", to: "#/shortcuts", icon: "keyboard", vi: "Phím tắt", en: "Shortcuts" },
      { id: "manual", to: "#/manual", icon: "library", vi: "Tài liệu gốc", en: "Manual" }
    ],
    support: [
      { id: "whats-new", to: "#/whats-new", icon: "sparkles", vi: "Mới trong 21", en: "New in 21" },
      { id: "glossary", to: "#/glossary", icon: "languages", vi: "Thuật ngữ", en: "Glossary" },
      { id: "help", to: "#/help", icon: "life-buoy", vi: "Gỡ rối", en: "Fix it" }
    ]
  }
};

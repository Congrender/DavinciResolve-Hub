/* Chép file vào bộ nhớ riêng của trang trong trình duyệt. Chạy ở luồng phụ để trang không bị khựng. */
"use strict";
const PART = 4 * 1024 * 1024;
onmessage = async ({ data }) => {
  try {
    const root = await navigator.storage.getDirectory(), dir = await root.getDirectoryHandle(data.folder, { create: true });
    const access = await (await dir.getFileHandle(data.name, { create: true })).createSyncAccessHandle();
    try {
      await access.truncate(0);
      for (let at = 0; at < data.blob.size;) {
        const bytes = new Uint8Array(await data.blob.slice(at, at + PART).arrayBuffer());
        if (await access.write(bytes, { at }) !== bytes.length) throw new DOMException("", "QuotaExceededError");
        at += bytes.length;
        postMessage({ at });
      }
      await access.flush();
    } finally { await access.close(); }
    postMessage({ done: true });
  } catch (error) { postMessage({ error: error.name || "Error" }); }
};

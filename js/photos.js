// The pictures. They are too big for localStorage, so they are kept in this browser's IndexedDB ("rasoi", by file name)
// and fetched from GitHub when a device doesn't have one yet.
const Photos = (() => {
  const LONGEST = 2000;   // enough to read a page of a book, at well under 1 MB
  let opened;
  const db = () => opened ||= new Promise((resolve, reject) => {
    const req = indexedDB.open("rasoi", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("photos");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { opened = null; reject(req.error); };
  });
  const run = async (mode, fn) => { const d = await db(); return new Promise((resolve, reject) => { const t = d.transaction("photos", mode), req = fn(t.objectStore("photos")); t.oncomplete = () => resolve(req.result); t.onerror = t.onabort = () => reject(t.error); }); };
  // Kept as bytes: some versions of Safari lose a Blob.
  const stored = async name => { const bytes = await run("readonly", s => s.get(name)); return bytes ? new Blob([bytes], { type: "image/jpeg" }) : null; };
  const keep = async (name, blob) => { const bytes = await blob.arrayBuffer(); await run("readwrite", s => s.put(bytes, name)); };

  // Any picture the phone can show, upright and smaller, as a JPEG. Gives its name.
  async function add(file) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      img.src = url;
      await img.decode();
      const scale = Math.min(1, LONGEST / Math.max(img.naturalWidth, img.naturalHeight)), canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .82));
      if (!blob) throw new Error("no picture");
      const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`;
      await keep(name, blob);
      return name;
    } finally { URL.revokeObjectURL(url); }
  }

  const urls = {};
  // An address for <img>, or null when the picture isn't here and can't be fetched.
  async function url(name) {
    if (urls[name]) return urls[name];
    let blob = await stored(name).catch(() => null);
    if (!blob && Store.hasToken()) {
      blob = await Store.photo(name).catch(() => null);
      if (blob) { blob = new Blob([blob], { type: "image/jpeg" }); keep(name, blob).catch(() => {}); }
    }
    return blob ? urls[name] = URL.createObjectURL(blob) : null;
  }
  const drop = name => run("readwrite", s => s.delete(name)).catch(() => {});
  return { add, url, stored, drop };
})();

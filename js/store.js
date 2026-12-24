// Recipes: this browser always, plus one text file each in a private GitHub repository when a token is set.
//
// "rasoi.data.v1" is { recipes, gone, photos, cooked, changedAt }:
//   recipes: by id, which is the file's name. Each is what Format.fromFile gives, plus sha (the version on GitHub it matches),
//     dirty (changed here since) and pushedAt.
//   gone: id → sha of recipes deleted here. Kept, so that an old answer from GitHub can't bring one back.
//   photos: { up, del }, the names still to be sent or deleted. The pictures themselves are in photos.js.
//   cooked: the cooking log. items is what Format.fromLog gives, todo the entries added or removed here since the last sync,
//     sha the version on GitHub it matches, was the one before that, and pushedAt.
// Nothing is lost when two devices change the same recipe: both versions are kept, the one from here under a new name.
// The log is one file, cooked.md: what was added or removed here is done again on top of what GitHub has.
const Store = (() => {
  const REPO = "ivaturi/rasoi-recipes";
  const NS = "rasoi.", KEY = NS + "data.v1", DRAFTS = NS + "drafts.v1", TOKEN = NS + "repo.token", SYNCED = NS + "synced", TROUBLE = NS + "trouble";
  const LAG = 60000;   // GitHub's list can be a little behind what was just saved

  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; } };
  const load = () => { const d = read(KEY, {}); return { recipes: Object.fromEntries(Object.entries(d.recipes || {}).map(([id, r]) => [id, Format.upgrade(r)])), gone: d.gone || {}, photos: { up: [], del: [], ...d.photos }, cooked: { items: {}, todo: {}, ...d.cooked }, changedAt: d.changedAt || "" }; };
  // Throws when the browser is out of room, so that nothing seems saved when it isn't.
  const write = d => localStorage.setItem(KEY, JSON.stringify(d));
  const change = fn => { const d = load(), result = fn(d); write(d); return result; };
  const now = () => new Date().toISOString();
  const free = (d, id) => { let n = 2, next = id; while (d.recipes[next] || d.gone[next]) next = `${id}-${n++}`; return next; };
  const usesPhoto = (d, name) => Object.values(d.recipes).some(r => r.photos.includes(name));
  const same = (a, b) => Format.toFile({ ...a, updatedAt: "" }) === Format.toFile({ ...b, updatedAt: "" });

  function save(id, fields, newPhotos = []) {
    return change(d => {
      const old = d.recipes[id], key = old ? id : free(d, Format.slug(fields.name)), at = now();
      d.recipes[key] = { ...old, ...fields, updatedAt: at, dirty: true };
      d.photos.up.push(...newPhotos);
      for (const name of (old ? old.photos : [])) if (!usesPhoto(d, name)) d.photos.del.push(name);
      d.changedAt = at;
      return key;
    });
  }
  // Gives back a function that undoes it.
  function remove(id) {
    const r = load().recipes[id];
    change(d => {
      delete d.recipes[id];
      if (r.sha) d.gone[id] = r.sha;
      for (const name of r.photos) if (!usesPhoto(d, name)) d.photos.del.push(name);
      d.changedAt = now();
    });
    return () => change(d => {
      delete d.gone[id];
      d.recipes[id] = { ...r, dirty: true };
      d.photos.del = d.photos.del.filter(name => !r.photos.includes(name));
      d.photos.up = [...new Set([...d.photos.up, ...r.photos])];
      d.changedAt = now();
    });
  }

  // Notes that a recipe was cooked on a day, or with `on` false takes that back. False when there was nothing to change.
  function cook(day, id, name, on = true) {
    const key = `${day} ${id}`;
    if (key in load().cooked.items === on) return false;
    change(d => {
      const at = now();
      if (on) d.cooked.items[key] = name; else delete d.cooked.items[key];
      d.cooked.todo[key] = { on, at };
      d.changedAt = at;
    });
    return true;
  }

  // ---- GitHub ----
  const token = () => localStorage.getItem(TOKEN);
  async function gh(path, { method = "GET", body, raw = false } = {}) {
    const fail = (status, message) => Object.assign(new Error(message), { status, method });
    let res;
    try {
      res = await fetch(`https://api.github.com/repos/${REPO}${path}`, { method, cache: "no-store", body: body && JSON.stringify(body),
        headers: { Authorization: "Bearer " + token(), Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json" } });
    } catch (e) { throw fail(0, "offline"); }
    if (!res.ok) throw fail(res.status, "GitHub " + res.status);
    return raw ? res.blob() : res.json();
  }
  const base64 = bytes => { let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
  const file = (folder, name) => `/contents/${folder}/${encodeURIComponent(name)}`;
  const recipeAt = id => file("recipes", id + ".md");

  async function pull(remote) {
    for (const [id, sha] of Object.entries(remote)) {
      const d = load(), mine = d.recipes[id];
      if (mine ? mine.sha === sha : d.gone[id] === sha) continue;
      const text = await (await gh(`/git/blobs/${sha}`, { raw: true })).text(), theirs = { ...Format.fromFile(text, id), sha };
      change(d => {
        const mine = d.recipes[id];   // read again: it may have changed while waiting
        if (!mine) { delete d.gone[id]; d.recipes[id] = theirs; return; }
        if (same(mine, theirs)) { d.recipes[id] = { ...mine, sha, dirty: false }; return; }
        if (!mine.dirty) { if (!(theirs.updatedAt < mine.updatedAt && Date.now() - mine.pushedAt < LAG)) d.recipes[id] = theirs; return; }
        const { sha: _, pushedAt: __, ...copy } = mine;
        d.recipes[free(d, id)] = { ...copy, name: mine.name + " (2)" };
        d.recipes[id] = theirs;
      });
    }
    change(d => {
      for (const [id, r] of Object.entries(d.recipes)) {
        if (!r.sha || remote[id]) continue;
        // Deleted on another device, unless it was changed here since, or only just sent.
        if (r.dirty) delete r.sha; else if (!(Date.now() - r.pushedAt < LAG)) delete d.recipes[id];
      }
    });
  }

  async function push(remote, shots) {
    for (const name of load().photos.up) {
      const blob = !shots[name] && await Photos.stored(name);
      if (blob) await gh(file("photos", name), { method: "PUT", body: { message: "add photo " + name, content: base64(new Uint8Array(await blob.arrayBuffer())) } });
      change(d => { d.photos.up = d.photos.up.filter(x => x !== name); });
    }
    for (const [id, r] of Object.entries(load().recipes)) {
      if (!r.dirty) continue;
      const res = await gh(recipeAt(id), { method: "PUT", body: { message: `${r.sha ? "change" : "add"} ${r.name}`, content: base64(new TextEncoder().encode(Format.toFile(r))), ...(r.sha && { sha: r.sha }) } });
      change(d => {
        const mine = d.recipes[id];
        if (mine) Object.assign(mine, { sha: res.content.sha, pushedAt: Date.now(), dirty: mine.updatedAt !== r.updatedAt });
        else d.gone[id] = res.content.sha;   // deleted here while it was being sent
      });
    }
    for (const [id, sha] of Object.entries(load().gone))
      if (remote[id] === sha) await gh(recipeAt(id), { method: "DELETE", body: { message: `delete ${id}`, sha } });
    for (const name of load().photos.del) {
      if (shots[name]) await gh(file("photos", name), { method: "DELETE", body: { message: "delete photo " + name, sha: shots[name] } });
      change(d => { d.photos.del = d.photos.del.filter(x => x !== name); });
    }
  }

  async function syncLog(remote) {
    const { sha, was, pushedAt } = load().cooked;
    // GitHub may still show the version from before what was just sent.
    if (sha && remote === was && Date.now() - pushedAt < LAG) remote = sha;
    if (remote && remote !== sha) {
      const items = Format.fromLog(await (await gh(`/git/blobs/${remote}`, { raw: true })).text());
      change(({ cooked: c }) => {
        for (const [key, { on }] of Object.entries(c.todo)) if (on) items[key] = c.items[key]; else delete items[key];
        Object.assign(c, { items, sha: remote });
      });
    }
    const { items, todo } = load().cooked;
    // If the file is gone from GitHub, it is written again.
    if (!Object.keys(todo).length && (remote || !Object.keys(items).length)) return;
    const res = await gh("/contents/cooked.md", { method: "PUT", body: { message: "log what was cooked", content: base64(new TextEncoder().encode(Format.toLog(items))), ...(remote && { sha: remote }) } });
    change(({ cooked: c }) => {
      for (const key of Object.keys(todo)) if (c.todo[key].at === todo[key].at) delete c.todo[key];
      Object.assign(c, { sha: res.content.sha, was: remote, pushedAt: Date.now() });
    });
  }

  async function run(again = true) {
    const { tree } = await gh("/git/trees/HEAD?recursive=1"), remote = {}, shots = {}, log = tree.find(f => f.path === "cooked.md");
    for (const { path, sha } of tree) {
      const [, id] = path.match(/^recipes\/([^/]+)\.md$/) || [], [, shot] = path.match(/^photos\/([^/]+)$/) || [];
      if (id) remote[id] = sha;
      if (shot) shots[shot] = sha;
    }
    try { await pull(remote); await push(remote, shots); await syncLog(log?.sha); }
    catch (e) { if (again && (e.status === 409 || e.status === 422)) return run(false); throw e; }   // it changed on GitHub meanwhile
    localStorage.setItem(SYNCED, now());
  }

  // One sync at a time. What went wrong last is kept, for the home screen; being offline doesn't count, nor does a change on GitHub at the same moment.
  let last = Promise.resolve();
  const sync = () => last = last.catch(() => {}).then(async () => {
    if (!token()) return;
    try { await run(); localStorage.removeItem(TROUBLE); }
    catch (e) { if (e.status && e.status !== 409 && e.status !== 422) localStorage.setItem(TROUBLE, "1"); throw e; }
  });

  return {
    REPO, save, remove, cook, sync,
    all: () => Object.entries(load().recipes).map(([id, r]) => ({ id, ...r })).sort((a, b) => a.name.localeCompare(b.name)),
    get(id) { const r = load().recipes[id]; return r ? { id, ...r } : null; },
    // Newest day first, and within a day in the order it was logged.
    cooked: () => Object.entries(load().cooked.items).map(([key, name]) => ({ day: key.slice(0, 10), id: key.slice(11), name })).sort((a, b) => b.day.localeCompare(a.day)),
    draft: id => read(DRAFTS, {})[id] || null,
    keepDraft(id, draft) { const all = read(DRAFTS, {}); if (draft) all[id] = draft; else delete all[id]; localStorage.setItem(DRAFTS, JSON.stringify(all)); },
    photo: name => gh(file("photos", name), { raw: true }),
    hasToken: () => !!token(), trouble: () => !!token() && !!localStorage.getItem(TROUBLE), lastSync: () => localStorage.getItem(SYNCED),
    async connect(value) {
      localStorage.setItem(TOKEN, value.trim());
      try { await sync(); }
      catch (e) { localStorage.removeItem(TOKEN); localStorage.removeItem(TROUBLE); throw e; }
    },
    disconnect() { [TOKEN, SYNCED, TROUBLE].forEach(k => localStorage.removeItem(k)); }
  };
})();
if (typeof module !== "undefined") module.exports = Store;

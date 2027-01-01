// Recipes: this browser always, plus one JSON file each in a private GitHub repository when a token is set.
//
// "rasoi.data.v1" is { recipes, gone, photos, cooked, books, plans, trips, aisles, changedAt }:
//   recipes: by id, which is the file's name. Each is what Files.readRecipe gives, plus sha (the version on GitHub it matches),
//     dirty (changed here since) and pushedAt.
//   gone: id → sha of recipes deleted here. Kept, so that an old answer from GitHub can't bring one back.
//   photos: { up, del }, the names still to be sent or deleted. The pictures themselves are in photos.js.
//   cooked: the cooking log. items is what Files.readCooked gives, todo the entries added or removed here since the last sync,
//     sha the version on GitHub it matches, was the one before that, pushedAt, and sent: what is on its way, until GitHub answers.
//   books: the cookbooks, kept the same way. items is what Files.readBooks gives.
//   plans: the meal planner with its shopping lists, the same way again. items is what Files.readPlans gives.
//   trips: the shopping that is done, the same way too. items is what Files.readTrips gives.
//   aisles: the ingredients that you gave a category, the same way again. items is what Files.readAisles gives.
//   format: what this device last checked, as the version of the files it knows and the version of format.json on GitHub.
// Nothing is lost when two devices change the same recipe: both versions are kept, the one from here under a new name.
// The log is one file, cooked.json, and so are the cookbooks, cookbooks.json, the plans, plans.json, and the shopping that is done, trips.json: what was added or removed here is done again on top of what GitHub has.
// Until 0.22 the files were Markdown. The first device to sync turns them into JSON, in one go (move, below). One that an older Rasoi still saves is taken in the same way.
const Store = (() => {
  const REPO = "ivaturi/rasoi-recipes";
  const NS = "rasoi.", KEY = NS + "data.v1", DRAFTS = NS + "drafts.v1", TOKEN = NS + "repo.token", SYNCED = NS + "synced", TROUBLE = NS + "trouble";
  const LAG = 60000;   // GitHub's list can be a little behind what was just saved

  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; } };
  const load = () => { const d = read(KEY, {}); return { recipes: Object.fromEntries(Object.entries(d.recipes || {}).map(([id, r]) => [id, Format.upgrade(r)])), gone: d.gone || {}, photos: { up: [], del: [], ...d.photos }, cooked: { items: {}, todo: {}, ...d.cooked }, books: { items: {}, todo: {}, ...d.books }, plans: { items: {}, todo: {}, ...d.plans }, trips: { items: {}, todo: {}, ...d.trips }, aisles: { items: {}, todo: {}, ...d.aisles }, format: d.format || "", changedAt: d.changedAt || "" }; };
  // Throws when the browser is out of room, so that nothing seems saved when it isn't.
  const write = d => localStorage.setItem(KEY, JSON.stringify(d));
  const change = fn => { const d = load(), result = fn(d); write(d); return result; };
  const now = () => new Date().toISOString();
  const free = (d, id) => { let n = 2, next = id; while (d.recipes[next] || d.gone[next]) next = `${id}-${n++}`; return next; };
  const usesPhoto = (d, name) => Object.values(d.recipes).some(r => r.photos.includes(name));
  const same = (a, b) => Files.writeRecipe({ ...a, updatedAt: "" }) === Files.writeRecipe({ ...b, updatedAt: "" });

  function save(id, fields, newPhotos = []) {
    return change(d => {
      const old = d.recipes[id], key = old ? id : free(d, Format.slug(fields.name)), at = now();
      d.recipes[key] = { ...old, ...fields, updatedAt: at, dirty: true };
      d.photos.up = [...new Set([...d.photos.up, ...newPhotos])];
      d.photos.del = d.photos.del.filter(name => !(fields.photos || []).includes(name));   // put back in time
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

  // Entries of the log, the cookbooks or the plans to add or, with `on` false, take off: [{ key, name, on }]. False when there was nothing to change.
  function mark(list, entries) {
    const { items } = load()[list], news = entries.filter(e => e.key in items !== e.on);
    if (!news.length) return false;
    change(d => {
      const at = now();
      for (const { key, name, on } of news) {
        if (on) d[list].items[key] = name; else delete d[list].items[key];
        // Undone before it was sent: nothing to tell GitHub, and nothing of another device's to touch.
        const { todo, sent } = d[list];
        if (todo[key] && todo[key].on !== on && !sent?.todo[key]) delete todo[key]; else todo[key] = { on, at };
      }
      d.changedAt = at;
    });
    return true;
  }
  // A dish can be cooked more than once a day. Taking one off takes the last, so that the numbers stay 1, 2, 3.
  function cook(day, id, name, on = true) {
    const { items } = load().cooked, key = `${day} ${id}`, free = Format.nth(items, key), last = Object.keys(items).filter(k => k.split("\t")[0] === key).at(-1);
    return on ? mark("cooked", [{ key: free, name, on }]) : !!last && mark("cooked", [{ key: last, name, on }]);
  }
  // A cookbook goes by its name. Without an id, it's the cookbook itself.
  const shelve = (book, id, name, on = true) => mark("books", [{ key: id ? `${book}\t${id}` : book, name: id ? name : book, on }]);
  // Everything under one name: a cookbook in "books", a plan or a list in "plans".
  const under = (list, name) => Object.entries(load()[list].items).filter(([key]) => key === name || key.startsWith(name + "\t"));
  // Gives back a function that undoes it.
  function drop(list, entries) {
    mark(list, entries.map(([key, name]) => ({ key, name, on: false })));
    return () => mark(list, entries.map(([key, name]) => ({ key, name, on: true })));
  }
  const removeNamed = (list, name) => drop(list, under(list, name));
  const rename = (list, old, next) => mark(list, under(list, old).flatMap(([key, name]) => [{ key, name, on: false }, { key: next + key.slice(old.length), name: key === old ? next : name, on: true }]));
  // A plan with another name or other days. slotOf says where each meal goes.
  function replan(old, next, slotOf) {
    const all = under("plans", old), move = key => key.split("\t").map((part, i, [, what]) => i === 0 ? next : i === 2 && ["dish", "times", "done"].includes(what) ? slotOf(part) : part).join("\t");
    return mark("plans", [...all.map(([key, name]) => ({ key, name, on: false })), { key: next, name: next, on: true }, ...all.filter(([key]) => key !== old).map(([key, name]) => ({ key: move(key), name, on: true }))]);
  }

  // A dish in a plan. Without an id, it's the plan itself. Taking a dish out takes its tick too, but it stays in the cooking log.
  function plan(name, slot, id, dish, on = true) {
    const key = `${name}\tdish\t${slot}\t${id}`;
    if (!on) return drop("plans", [[key, dish], ...["times", "done"].flatMap(what => under("plans", `${name}\t${what}\t${slot}\t${id}`))]);
    return mark("plans", [{ key: name, name, on }, ...(id ? [{ key, name: dish, on }] : [])]);
  }
  // An occasion: a plan that says how many people come. Also changes how many.
  const host = (name, people) => mark("plans", [{ key: name, name, on: true }, ...under("plans", `${name}\tpeople`).filter(([k]) => k !== `${name}\tpeople\t${people}`).map(([key]) => ({ key, name, on: false })), { key: `${name}\tpeople\t${people}`, name, on: true }]);
  // Whether the dishes of an occasion are also made on the days before. Each keeps its day when this is off.
  const prepare = (name, on) => mark("plans", [{ key: `${name}\tprep\ton`, name, on }]);
  // How many times the recipe a dish in a plan is. In an occasion that follows the people until you set it, and again with 0.
  function times(name, { slot, id, name: dish }, n) {
    const key = `${name}\ttimes\t${slot}\t${id}`, next = `${key}\t${n}`;
    mark("plans", [...under("plans", key).filter(([k]) => k !== next).map(([k]) => ({ key: k, name: dish, on: false })), ...(!n || n === 1 && !under("plans", `${name}\tpeople`).length ? [] : [{ key: next, name: dish, on: true }])]);
  }
  // Fills in a new plan or list, all at once: lines for a list, or dishes, people and prep for a plan. next: the name it gets, which can be the same. Gives back a function that undoes it.
  function startFrom(name, next, { lines = [], dishes = [], people = 0, prep = false }) {
    const was = under("plans", name);
    return together(() => {
      if (next !== name) rename("plans", name, next);
      mark("plans", [{ key: next, name: next, on: true }, ...lines.map(text => ({ key: `${next}\titem\t${text}`, name: text, on: true })),
        ...dishes.flatMap(d => [{ key: `${next}\tdish\t${d.slot}\t${d.id}`, name: d.name, on: true }, ...(d.set ? [{ key: `${next}\ttimes\t${d.slot}\t${d.id}\t${d.times}`, name: d.name, on: true }] : [])])]);
      if (people) host(next, people);
      if (prep) prepare(next, true);
      return () => together(() => { removeNamed("plans", next); mark("plans", was.map(([key, name]) => ({ key, name, on: true }))); });
    });
  }
  // Ticking a dish logs it as cooked that day, unless it is already logged from the recipe or the log. Says whether it was logged. Taking the tick away takes it off the log.
  function made(name, { slot, id, name: dish, done }, day, on = true) {
    const key = `${name}\tdone\t${slot}\t${id}\t`, { cooked, plans } = load();
    // Nothing was cooked for a plain item, so it only gets its tick.
    if (Plan.isItem(id)) { mark("plans", on ? [{ key: key + day, name: dish, on }] : done.map(d => ({ key: key + d, name: dish, on }))); return false; }
    if (!on) { mark("plans", done.map(d => ({ key: key + d, name: dish, on }))); for (const d of done) cook(d, id, dish, false); return true; }
    const times = Object.keys(cooked.items).filter(k => k.split("\t")[0] === `${day} ${id}`).length, ticks = Object.keys(plans.items).filter(k => { const [, what, , i, d] = k.split("\t"); return what === "done" && i === id && d === day; }).length;
    mark("plans", [{ key: key + day, name: dish, on }]);
    return times <= ticks && cook(day, id, dish);
  }
  // Lines you add to a shopping list yourself: [{ key, text }], the ingredient's key and the line as it is kept. What was bought before doesn't count for them.
  function want(name, lines) {
    drop("plans", lines.flatMap(({ key }) => ["bought", "settled"].flatMap(what => under("plans", `${name}\t${what}\t${key}`))));
    return mark("plans", [{ key: name, name, on: true }, ...lines.map(({ text }) => ({ key: `${name}\titem\t${text}`, name: text, on: true }))]);
  }
  // Takes them off again. Gives back a function that undoes it.
  const unwant = (name, items) => drop("plans", items.flatMap(({ key, own }) => [...own.flatMap(text => under("plans", `${name}\titem\t${text}`)), ...under("plans", `${name}\tbought\t${key}`)]));
  // An ingredient that was bought, in every plan that needs it: [{ name, need }], the plan and the amount.
  function buy(key, plans, on = true) {
    if (on) mark("plans", plans.map(({ name, need }) => ({ key: `${name}\tbought\t${key}\t${need}`, name: key, on }))); else drop("plans", plans.flatMap(({ name }) => under("plans", `${name}\tbought\t${key}`)));
  }

  // The category of an ingredient, by its key. Without one, Rasoi's own counts again.
  const aisle = (key, category) => mark("aisles", [...under("aisles", key).filter(([k]) => k !== `${key}\t${category}`).map(([k, name]) => ({ key: k, name, on: false })), ...(category ? [{ key: `${key}\t${category}`, name: category, on: true }] : [])]);

  // ---- Done shopping ----
  // Several changes that belong together: all of them, or none when the browser runs out of room.
  function together(fn) {
    const before = localStorage.getItem(KEY);
    try { return fn(); } catch (e) { if (before !== null) localStorage.setItem(KEY, before); throw e; }
  }
  // A list of your own goes by "list: party". Gives the first name that is free: "list: party 2" when there is one already. gone: those that are about to go.
  const LIST = "list: ", isList = name => name.startsWith(LIST);
  function listNamed(called, gone = []) {
    const { items } = load().plans;
    let name = LIST + called;
    for (let n = 2; name in items && !gone.includes(name); n++) name = `${LIST}${called} ${n}`;
    return name;
  }
  // { "rice": ["300 g"] } as entries under a plan, bought or settled.
  const amounts = (name, what, all, on = true) => Object.entries(all).flatMap(([key, needs]) => needs.map(need => ({ key: `${name}\t${what}\t${key}\t${need}`, name: key, on })));
  // The trip, as Files.readTrips gives it, and what it cost, if you said.
  // A list of your own goes from the lists to what is done. A plan stays, with what was on its list settled. What's left goes on the list called rest. Gives back the trip's id.
  function finish(trip, cost = 0) {
    return together(() => {
      const id = now();
      mark("trips", [{ key: id, name: trip, on: true }]);
      setCost(id, cost);
      for (const { name, settled } of trip.lists) if (isList(name)) removeNamed("plans", name); else mark("plans", amounts(name, "settled", settled));
      if (trip.rest) mark("plans", [{ key: trip.rest, name: trip.rest, on: true }, ...trip.left.map(text => ({ key: `${trip.rest}\titem\t${text}`, name: text, on: true }))]);
      return id;
    });
  }
  // What a trip cost, or 0 for not saying.
  function setCost(id, cost) {
    const key = `${id}\tcost\t${cost}`;
    mark("trips", [...under("trips", `${id}\tcost`).filter(([k]) => k !== key).map(([k, name]) => ({ key: k, name, on: false })), ...(cost ? [{ key, name: String(cost), on: true }] : [])]);
  }
  // Opens it again: its lists come back with their ticks, and the list of what was left goes, unless you changed it since. Gives back what they are called now.
  function reopen(id) {
    if (!load().trips.items[id]) return [];   // already opened, here or on another device
    return together(() => {
      const { rest, left, lists } = load().trips.items[id], there = rest ? under("plans", rest).map(([key]) => key.split("\t")).filter(([, what]) => what) : [];
      if (there.length === left.length && there.every(([, what, text]) => what === "item" && left.includes(text))) removeNamed("plans", rest);
      const names = lists.filter(l => isList(l.name) || under("plans", l.name).length).map(({ name, own, bought, settled }) => {
        if (!isList(name)) { mark("plans", amounts(name, "settled", settled, false)); return name; }
        const next = listNamed(name.slice(LIST.length));
        mark("plans", [{ key: next, name: next, on: true }, ...own.map(text => ({ key: `${next}\titem\t${text}`, name: text, on: true })), ...amounts(next, "bought", bought)]);
        return next;
      });
      removeNamed("trips", id);
      return names;
    });
  }

  // Until 0.8.0 a recipe had a type, such as breakfast, and until 0.8.2 a style, such as french. Each is now a cookbook of that name, also for recipes that arrive with one from an older version.
  function typesToBooks() {
    const typed = Object.entries(load().recipes).filter(([, r]) => r.meals.length);
    if (!typed.length) return;
    mark("books", typed.flatMap(([id, r]) => r.meals.flatMap(m => [{ key: m, name: m, on: true }, { key: `${m}\t${id}`, name: r.name, on: true }])));
    change(d => { for (const [id] of typed) Object.assign(d.recipes[id], { meals: [], updatedAt: now(), dirty: true }); });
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
  const pathOf = id => `recipes/${id}.json`, recipeAt = id => file("recipes", id + ".json");

  const blob = async sha => (await gh(`/git/blobs/${sha}`, { raw: true })).text();
  // Texts from before and after the move to JSON.
  const isJson = text => /^\uFEFF?\s*[{[]/.test(text);
  const recipeIn = (text, id) => isJson(text) ? Files.readRecipe(text, id) : Markdown.recipe(text, id);

  const LISTS = {
    cooked: { path: "cooked.json", old: "cooked.md", write: Files.writeCooked, read: text => isJson(text) ? Files.readCooked(text) : Markdown.cooked(text), message: "log what was cooked" },
    books: { path: "cookbooks.json", old: "cookbooks.md", write: Files.writeBooks, read: text => isJson(text) ? Files.readBooks(text) : Markdown.books(text), message: "change cookbooks" },
    plans: { path: "plans.json", old: "plans.md", write: Files.writePlans, read: text => isJson(text) ? Files.readPlans(text) : Markdown.plans(text), message: "change plans" },
    aisles: { path: "ingredients.json", write: Files.writeAisles, read: Files.readAisles, message: "change categories" },
    trips: { path: "trips.json", write: Files.writeTrips, read: Files.readTrips, message: "change what was bought" }
  };
  const OLD = /^recipes\/([^/]+)\.md$/, isOld = path => OLD.test(path) || Object.values(LISTS).some(l => l.old === path);

  // Turns the Markdown files on GitHub into JSON, all in one commit: either all of it arrives or nothing changes.
  // Refused with status 422 when something else was saved meanwhile. Gives the new list of files.
  // outdated: format.json is there, and older than this Rasoi.
  async function move(outdated) {
    const branch = (await gh("")).default_branch, head = (await gh(`/git/ref/heads/${branch}`)).object.sha, list = async commit => (await gh(`/git/trees/${commit}?recursive=1`)).tree;
    const tree = await list(head), at = Object.fromEntries(tree.map(f => [f.path, f.sha])), files = {};
    if (!at[Files.ABOUT] || outdated) files[Files.ABOUT] = Files.about;
    for (const path of Object.keys(at).filter(isOld)) {
      const text = await blob(at[path]), [, id] = path.match(OLD) || [];
      files[path] = null;
      if (id) {
        const mine = Markdown.recipe(text, id), there = at[pathOf(id)];
        if (!there) files[pathOf(id)] = Files.writeRecipe(mine);
        // Saved by an older Rasoi after the move: both versions are kept.
        else if (!same(mine, Files.readRecipe(await blob(there), id))) {
          let n = 2;
          while (at[pathOf(`${id}-${n}`)] || files[pathOf(`${id}-${n}`)]) n++;
          files[pathOf(`${id}-${n}`)] = Files.writeRecipe({ ...mine, name: mine.name + " (2)" });
        }
      } else {
        const { path: next, read, write } = Object.values(LISTS).find(l => l.old === path);
        files[next] = write({ ...(at[next] && read(await blob(at[next]))), ...read(text) });
      }
    }
    if (!Object.keys(files).length) return tree;
    const post = (path, body, method = "POST") => gh(path, { method, body }), base = (await gh(`/git/commits/${head}`)).tree.sha;
    const next = await post("/git/trees", { base_tree: base, tree: Object.entries(files).map(([path, text]) => ({ path, mode: "100644", type: "blob", ...(text === null ? { sha: null } : { content: text }) })) });
    const { sha } = await post("/git/commits", { message: Object.keys(files).some(isOld) ? "save as JSON instead of Markdown" : "set the version of the format", tree: next.sha, parents: [head] });
    await post(`/git/refs/heads/${branch}`, { sha, force: false }, "PATCH");
    return list(sha);
  }

  // Whether GitHub's version of a recipe says the same as the one that this device last had, which was perhaps still Markdown.
  async function onlyMoved(sha, theirs, id) {
    try { return same(recipeIn(await blob(sha), id), theirs); }
    catch (e) { if (e.status === 404 || e.status === 422 || e.broken) return false; throw e; }
  }

  async function pull(remote) {
    for (const [id, sha] of Object.entries(remote)) {
      const d = load(), mine = d.recipes[id];
      if (mine ? mine.sha === sha : d.gone[id] === sha) continue;
      const theirs = { ...recipeIn(await blob(sha), id), sha }, was = mine ? mine.dirty && mine.sha : d.gone[id], moved = !!was && await onlyMoved(was, theirs, id);
      change(d => {
        const mine = d.recipes[id];   // read again: it may have changed while waiting
        if (moved && !mine && d.gone[id] === was) { d.gone[id] = sha; return; }
        if (moved && mine?.dirty && mine.sha === was) { mine.sha = sha; return; }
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
      const res = await gh(recipeAt(id), { method: "PUT", body: { message: `${r.sha ? "change" : "add"} ${r.name}`, content: base64(new TextEncoder().encode(Files.writeRecipe(r))), ...(r.sha && { sha: r.sha }) } });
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

  async function syncList(list, tree, again) {
    const { path, write, read, message } = LISTS[list];
    let remote = tree.find(f => f.path === path)?.sha;
    const { sha, was, pushedAt } = load()[list];
    // GitHub may still show the version from before what was just sent. If it then refuses, another device really did put that version back.
    if (again && sha && remote === was && Date.now() - pushedAt < LAG) remote = sha;
    if (remote && remote !== sha) {
      const items = read(await blob(remote)), all = x => Object.keys(x).sort().join("\n");
      change(({ [list]: c }) => {
        // What was sent before the connection broke may have arrived after all.
        const arrived = c.sent && all(read(c.sent.text)) === all(items) ? c.sent.todo : {}, todo = {};
        for (const [key, t] of Object.entries(c.todo)) {
          if (arrived[key]?.at === t.at) continue;
          // The same dish logged on another device too is one more time, not the same one.
          const at = t.on && list === "cooked" ? Format.nth(items, key.split("\t")[0]) : key;
          if (t.on) items[at] = c.items[key]; else delete items[key];
          todo[at] = t;
        }
        Object.assign(c, { items, todo, sha: remote, sent: null });
      });
    }
    const { items, todo } = load()[list];
    // If the file is gone from GitHub, it is written again.
    if (!Object.keys(todo).length && (remote || !Object.keys(items).length)) return;
    const text = write(items);
    change(({ [list]: c }) => { c.sent = { text, todo }; });
    const res = await gh(`/contents/${path}`, { method: "PUT", body: { message, content: base64(new TextEncoder().encode(text)), ...(remote && { sha: remote }) } });
    change(({ [list]: c }) => {
      for (const key of Object.keys(todo)) if (c.todo[key]?.at === todo[key].at) delete c.todo[key];
      Object.assign(c, { sha: res.content.sha, was: remote, pushedAt: Date.now(), sent: null });
    });
  }

  async function run(again = true) {
    let { tree } = await gh("/git/trees/HEAD?recursive=1");
    const remote = {}, shots = {}, about = tree.find(f => f.path === Files.ABOUT)?.sha;
    const checked = `${Files.VERSION} ${about}`;
    let outdated = false;
    if (about && checked !== load().format) { outdated = Files.check(await blob(about)); if (!outdated) change(d => { d.format = checked; }); }
    try {
      if (!about || outdated || tree.some(f => isOld(f.path))) tree = await move(outdated);
      for (const { path, sha } of tree) {
        const [, id] = path.match(/^recipes\/([^/]+)\.json$/) || [], [, shot] = path.match(/^photos\/([^/]+)$/) || [];
        if (id) remote[id] = sha;
        if (shot) shots[shot] = sha;
      }
      await pull(remote); typesToBooks(); await push(remote, shots); for (const list of Object.keys(LISTS)) await syncList(list, tree, again);
    } catch (e) { if (again && (e.status === 409 || e.status === 422)) return run(false); throw e; }   // it changed on GitHub meanwhile
    localStorage.setItem(SYNCED, now());
  }

  // One sync at a time. What went wrong last is kept, for the home screen; being offline doesn't count, nor does a change on GitHub at the same moment.
  let last = Promise.resolve();
  const sync = () => last = last.catch(() => {}).then(async () => {
    if (!token()) return;
    try { await run(); localStorage.removeItem(TROUBLE); }
    catch (e) { if (e.status && e.status !== 409 && e.status !== 422) localStorage.setItem(TROUBLE, "1"); throw e; }
  });

  // Each recipe with the names of the cookbooks it's in.
  const withBooks = (d, id) => ({ id, ...d.recipes[id], books: Object.keys(d.books.items).filter(key => key.split("\t")[1] === id).map(key => key.split("\t")[0]).sort((a, b) => a.localeCompare(b)) });
  try { typesToBooks(); } catch (e) {}   // out of room: they keep their type until there is some

  return {
    REPO, save, remove, cook, shelve, removeNamed, rename, replan, plan, host, prepare, startFrom, times, made, want, unwant, buy, aisle, listNamed, finish, setCost, reopen, sync,
    all: () => { const d = load(); return Object.keys(d.recipes).map(id => withBooks(d, id)).sort((a, b) => a.name.localeCompare(b.name)); },
    get(id) { const d = load(); return d.recipes[id] ? withBooks(d, id) : null; },
    // Newest first, also within a day.
    cooked: () => Object.entries(load().cooked.items).map(([key, name]) => ({ day: key.slice(0, 10), id: key.slice(11).split("\t")[0], name })).reverse().sort((a, b) => b.day.localeCompare(a.day)),
    // The cookbooks by name, each with the ids of its recipes. A recipe that was deleted no longer counts.
    books() {
      const d = load(), books = {};
      for (const key of Object.keys(d.books.items)) { const [book, id] = key.split("\t"); books[book] ||= []; if (id && d.recipes[id]) books[book].push(id); }
      return Object.entries(books).map(([name, ids]) => ({ name, ids })).sort((a, b) => a.name.localeCompare(b.name));
    },
    // In an occasion, a dish that you didn't set is as much as the people need.
    plans() { const d = load(); return Format.plans(d.plans.items).map(p => p.people ? { ...p, dishes: p.dishes.map(x => x.set ? x : { ...x, times: Plan.timesFor(d.recipes[x.id], p.people) }) } : p); },
    aisles: () => Object.fromEntries(Object.keys(load().aisles.items).sort().map(key => key.split("\t"))),
    // The shopping that is done, newest first: [{ id, day, cost, bought, left, rest, lists }].
    trips() { const { items } = load().trips; return Object.entries(items).filter(([key]) => !key.includes("\t")).map(([id, t]) => ({ id, ...t, cost: Files.costOf(items, id) })).sort((a, b) => b.id.localeCompare(a.id)); },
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

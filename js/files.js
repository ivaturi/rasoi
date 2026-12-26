// What is saved on GitHub, as JSON, and back. docs/format.md describes the files. Tested by tools/test.mjs.
//
// A recipe's id is the name of its file, which never changes, also when the recipe gets another name.
// The app holds ingredients as the lines that were typed, and a file has them in parts: name, amount, unit, note.
const Files = (() => {
  const VERSION = 3;   // of the files. Raise it when something that is there changes meaning, or when an older app would drop something new.
  const ABOUT = "format.json";

  // A file that can't be read stops the sync, so that it can't look as if something was deleted.
  const broken = path => Object.assign(new Error("can't read " + path), { status: 500, broken: path });
  const isObject = x => !!x && typeof x === "object" && !Array.isArray(x);
  function open(path, text) {
    let x;
    try { x = JSON.parse(text.replace(/^\uFEFF/, "")); } catch (e) { throw broken(path); }
    if (!isObject(x)) throw broken(path);
    return x;
  }
  function list(path, x, ok) {
    if (x === undefined || x === null) return [];
    if (!Array.isArray(x) || !x.every(ok)) throw broken(path);
    return x;
  }
  const isText = x => typeof x === "string", named = x => isObject(x) && isText(x.name) && !!x.name.trim(), listed = x => isText(x) || named(x);

  // One line for each small thing, such as an ingredient or a step, so that a file is easy to read and a change is a line.
  const plain = x => !x || typeof x !== "object", short = x => plain(x) || Array.isArray(x) && x.every(plain);
  function print(x, pad = "") {
    if (plain(x)) return JSON.stringify(x);
    const all = Object.entries(x), small = pad.length > 2 && Object.values(x).every(Array.isArray(x) ? plain : short);
    if (!all.length) return Array.isArray(x) ? "[]" : "{}";
    const [open, close] = Array.isArray(x) ? "[]" : "{}", parts = all.map(([k, v]) => (Array.isArray(x) ? "" : JSON.stringify(k) + ": ") + print(v, pad + "  "));
    return small ? (Array.isArray(x) ? `[${parts.join(", ")}]` : `{ ${parts.join(", ")} }`) : `${open}\n${parts.map(p => pad + "  " + p).join(",\n")}\n${pad}${close}`;
  }
  // Without what is empty.
  const full = x => Object.fromEntries(Object.entries(x).filter(([, v]) => Array.isArray(v) ? v.length : v !== "" && v !== null && v !== undefined && v !== 0));
  const file = x => print(x) + "\n";

  // ---- An ingredient ----
  // "2 cloves garlic, sliced" ↔ { name: "garlic", amount: 2, unit: "clove", note: "sliced" }
  function parts(text) {
    const l = Format.line(text);
    return { name: l.name, ...(l.q != null && { amount: Number(l.q.toFixed(3)) }), ...(l.unit && { unit: l.unit }), ...(l.note && { note: l.note }) };
  }
  // By hand, a line as you would type it in the app is fine too.
  function typed(x) {
    if (isText(x)) return Format.lines(x).map(Format.tidy).join("\n");
    return Format.tidy(Format.line([x.amount, x.unit, x.name].filter(v => v !== undefined && v !== null && v !== "").join(" ") + (x.note ? ", " + x.note : "")));
  }

  // ---- A recipe ----
  const KNOWN = ["name", "kind", "ratio", "flourUsed", "makes", "time", "from", "flours", "photos", "meals", "ingredients", "steps", "updatedAt"];
  // `more` is what a file has that this version of the app doesn't know. It is kept.
  function writeRecipe(r) {
    const { one } = Format, baking = r.kind === "baking";
    return file({ ...full({
      name: one(r.name), kind: r.kind, ratio: baking && r.ratio || "", flourUsed: baking && r.flourUsed || 0, makes: one(r.makes), time: Format.minutes(r.time), from: one(r.from), flours: r.flours, photos: r.photos, meals: r.meals,
      ingredients: Format.lines(r.ingredients).map(l => parts(Format.tidy(l))), steps: Format.steps(r.steps)
    }), ...r.more, ...(r.updatedAt && { updatedAt: r.updatedAt }) });
  }
  function readRecipe(text, id) {
    const path = `recipes/${id}.json`, x = open(path, text), texts = key => list(path, x[key], isText).map(Format.one).filter(Boolean), more = Object.fromEntries(Object.entries(x).filter(([key]) => !KNOWN.includes(key)));
    return Format.upgrade({
      name: Format.one(x.name) || id.replace(/-/g, " "), kind: x.kind === "baking" ? "baking" : "cooking", ratio: x.ratio, flourUsed: Number(x.flourUsed) || 0, makes: Format.one(x.makes), meals: texts("meals"), time: Format.duration(Format.minutes(x.time)), from: Format.one(x.from),
      flours: texts("flours"), photos: texts("photos").filter(p => /^[^/\\]+$/.test(p)), ingredients: list(path, x.ingredients, listed).map(typed).filter(Boolean).join("\n"), steps: Format.steps(texts("steps").join("\n")).join("\n"), updatedAt: x.updatedAt || "",
      ...(Object.keys(more).length && { more })
    });
  }

  // ---- The cooking log ----
  const COOKED = "cooked.json", BOOKS = "cookbooks.json", PLANS = "plans.json";
  const idOf = x => isText(x.recipe) && x.recipe || Format.slug(x.name);
  const isDay = d => /^\d{4}-\d\d-\d\d$/.test(d);
  const writeCooked = items => file({ cooked: Object.entries(items).map(([key, name]) => ({ day: key.slice(0, 10), recipe: key.slice(11).split("\t")[0], name: Format.one(name) })).sort((a, b) => b.day.localeCompare(a.day)) });
  function readCooked(text) {
    const items = {};
    for (const c of list(COOKED, open(COOKED, text).cooked, c => named(c) && isDay(c.day))) items[Format.nth(items, `${c.day} ${idOf(c)}`)] = Format.one(c.name);
    return items;
  }

  // ---- Cookbooks ----
  // In the app they are { "weeknights": "weeknights", "weeknights\tdal": "dal" }: the book, and the book with the recipe's id.
  function writeBooks(items) {
    const books = new Map();
    for (const key of Object.keys(items)) {
      const [name, id] = key.split("\t");
      if (!books.has(name)) books.set(name, { name, recipes: [] });
      if (id) books.get(name).recipes.push(id);
    }
    return file({ cookbooks: [...books.values()] });
  }
  function readBooks(text) {
    const items = {};
    for (const b of list(BOOKS, open(BOOKS, text).cookbooks, named)) {
      const name = Format.title(b.name);
      items[name] = name;
      for (const id of list(BOOKS, b.recipes, isText)) items[`${name}\t${id}`] = id;
    }
    return items;
  }

  // ---- Where an ingredient belongs in the shop, when you said so ----
  // In the app they are { "paprika\tspices": "spices" }: the ingredient's key with its category.
  const INGREDIENTS = "ingredients.json";
  const writeAisles = items => file({ ingredients: Object.keys(items).sort().map(key => { const [name, category] = key.split("\t"); return { name, category }; }) });
  const readAisles = text => Object.fromEntries(list(INGREDIENTS, open(INGREDIENTS, text).ingredients, i => named(i) && isText(i.category)).map(i => [`${Find.same(Format.title(i.name))}\t${i.category}`, i.category]));

  // ---- Plans ----
  // { "rice": ["300 g"] } ↔ [{ name: "rice", amounts: ["300 g"] }]
  const amountsOf = all => Object.entries(all).map(([name, amounts]) => ({ name, ...full({ amounts: amounts.filter(Boolean) }) }));
  const readAmounts = (path, x) => Object.fromEntries(list(path, x, named).map(b => { const amounts = list(path, b.amounts, isText); return [b.name, amounts.length ? amounts : [""]]; }));
  const writePlans = items => file({ plans: Format.plans(items).map(({ name, people, prep, dishes, own, bought, settled }) => ({ name, ...full({ people, prep: prep || "",
    dishes: dishes.map(d => { const [day = "", meal = ""] = d.slot.split(" "); return full({ day, meal, recipe: d.id, name: Format.one(d.name), times: d.times === 1 && !(people && d.set) ? "" : d.times, made: d.done }); }),
    toBuy: own.map(parts), bought: amountsOf(bought), settled: amountsOf(settled)
  }) })) });
  function readPlans(text) {
    const items = {}, days = d => list(PLANS, d, isDay);
    for (const p of list(PLANS, open(PLANS, text).plans, named)) {
      const plan = Format.title(p.name);
      items[plan] = plan;
      if (Number(p.people) >= 1) items[`${plan}\tpeople\t${Math.round(p.people)}`] = plan;
      if (p.prep === true) items[`${plan}\tprep\ton`] = plan;
      for (const d of list(PLANS, p.dishes, named)) {
        const slot = [d.day, d.meal].filter(Boolean).join(" ").toLowerCase(), key = `${slot}\t${idOf(d)}`, name = Format.one(d.name), times = Number(d.times) || 1;
        if (slot && !(Format.MEALS.includes(slot.split(" ")[1]) && (Format.DAYS.includes(slot.split(" ")[0]) || isDay(slot.split(" ")[0])))) throw broken(PLANS);
        items[`${plan}\tdish\t${key}`] = name;
        if (times !== 1 || p.people && d.times) items[`${plan}\ttimes\t${key}\t${times}`] = name;
        for (const day of days(d.made)) items[`${plan}\tdone\t${key}\t${day}`] = name;
      }
      for (const text of list(PLANS, p.toBuy, listed).map(typed).filter(Boolean)) items[`${plan}\titem\t${text}`] = Format.line(text).name;
      for (const what of ["bought", "settled"]) for (const [name, amounts] of Object.entries(readAmounts(PLANS, p[what]))) for (const a of amounts) items[`${plan}\t${what}\t${name}\t${a}`] = name;
    }
    return items;
  }

  // ---- Shopping that is done ----
  // In the app it is { "2026-12-26T12:30:00.000Z": trip, "2026-12-26T12:30:00.000Z\tcost\t412": "412" }: when you were done, and what it cost, apart so that it can be changed on its own.
  // A trip is { day, bought: [{ name, amount }], left, rest, lists: [{ name, own, bought, settled }] }. left: the lines that weren't bought, and rest the list they went on, if any.
  // lists: what it was for. To open it again, a list of your own has the lines and the ticks it had, and a plan what was settled.
  const TRIPS = "trips.json";
  const costOf = (items, id) => Number(Object.keys(items).filter(k => k.startsWith(`${id}\tcost\t`)).sort().at(-1)?.split("\t")[2]) || 0;
  const writeTrips = items => file({ trips: Object.entries(items).filter(([key]) => !key.includes("\t")).sort(([a], [b]) => b.localeCompare(a)).map(([at, t]) => ({ at, day: t.day, ...full({
    cost: costOf(items, at), bought: t.bought.map(full), left: t.left.map(parts), rest: t.rest,
    lists: t.lists.map(l => ({ name: l.name, ...full({ toBuy: l.own.map(parts), bought: amountsOf(l.bought), settled: amountsOf(l.settled) }) }))
  }) })) });
  function readTrips(text) {
    const items = {}, lines = x => list(TRIPS, x, listed).map(typed).filter(Boolean);
    for (const t of list(TRIPS, open(TRIPS, text).trips, t => isObject(t) && isText(t.at) && isDay(t.day))) {
      items[t.at] = {
        day: t.day, bought: list(TRIPS, t.bought, named).map(b => ({ name: b.name, amount: Format.one(b.amount) })), left: lines(t.left), rest: Format.title(t.rest),
        lists: list(TRIPS, t.lists, named).map(l => ({ name: Format.title(l.name), own: lines(l.toBuy), bought: readAmounts(TRIPS, l.bought), settled: readAmounts(TRIPS, l.settled) }))
      };
      if (Number(t.cost) > 0) items[`${t.at}\tcost\t${Number(t.cost)}`] = String(Number(t.cost));
    }
    return items;
  }

  const about = file({ version: VERSION, app: "https://ivaturi.github.io/rasoi/", description: "https://github.com/ivaturi/rasoi/blob/main/docs/format.md" });
  // Files from a newer Rasoi than this one: stop, rather than save over what this one can't read. Says whether they are from an older one, which then has to stop.
  function check(text) {
    const version = Number(open(ABOUT, text).version);
    if (!version) throw broken(ABOUT);
    if (version > VERSION) throw Object.assign(new Error("newer files"), { status: 500, newer: true });
    return version < VERSION;
  }

  return { ABOUT, VERSION, about, check, writeRecipe, readRecipe, writeCooked, readCooked, writeBooks, readBooks, writeAisles, readAisles, writePlans, readPlans, writeTrips, readTrips, costOf };
})();
if (typeof module !== "undefined") module.exports = Files;

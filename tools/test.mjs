// Checks the format, baker's math, the shopping list and the sync against a pretend GitHub. Run: node tools/test.mjs
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url), Format = globalThis.Format = require("../js/format.js"), Files = globalThis.Files = require("../js/files.js"), Markdown = globalThis.Markdown = require("../js/markdown.js");

// ---- Lines ----
const LINES = {
  "2 cloves garlic, sliced": "2 cloves garlic, sliced", "400g tomatoes": "400 g tomatoes", "bread flour 500 g": "500 g bread flour", "1 1/2 cups milk": "1½ cups milk", "1 ½ cups milk": "1½ cups milk", "½ tsp salt": "½ tsp salt",
  "2,5% salt": "2.5% salt", "0.25% yeast": "0.25% yeast", "a pinch of salt": "1 pinch salt", "1.5 kg potatoes": "1500 g potatoes", "2-3 carrots": "3 carrots", "salt": "salt", "- eggs 2": "2 eggs", "200 g glass noodles": "200 g glass noodles",
  "5 dl vetemjöl": "500 ml vetemjöl", "2 msk olja": "2 tbsp olja", "3 st ägg": "3 pcs ägg", "2 delar mjölk": "2 parts mjölk", "½ part milk": "½ part milk", "00 flour 500 g": "500 g 00 flour", "500 g 00 flour": "500 g 00 flour", "flour type 550": "flour type 550", "100 g 70% chocolate": "100 g 70% chocolate",
  "1/3 cup oil": "⅓ cup oil", "4 cloves": "4 cloves", "2 l stock": "2000 ml stock", "0.4 g saffron": "0.4 g saffron", "1.7 onions": "1.7 onions"
};
for (const [typed, kept] of Object.entries(LINES)) {
  assert.equal(Format.tidy(Format.line(typed)), kept, typed);
  assert.equal(Format.tidy(Format.line(kept)), kept, `${kept}: reads the same again`);
}
assert.deepEqual(["2 loaves", "serves 4", "4", "", "a big pot"].map(t => { const m = Format.makes(t); return `${m.n} ${m.what}`; }), ["2 loaves", "4 servings", "4 servings", "1 batch", "1 a big pot"]);
assert.deepEqual([Format.amount(1250, "g"), Format.amount(3, "tin"), Format.amount(2, "bunch"), Format.amount(.75, "tsp"), Format.amount(4.4, "g")], ["1.25 kg", "3 tins", "2 bunches", "¾ tsp", "4.4 g"]);

// ---- Baker's math ----
const bake = (ingredients, more, at) => Format.work({ kind: "baking", ratio: "percent", ingredients, ...more }, at);
const grams = w => w.list.map(l => l.q == null ? null : Math.round(l.q * 10) / 10), pcts = w => w.list.map(l => l.pct);
// Abhi's crepes: ratios first, then the flour used
let w = bake("100 flour\n200 milk\n3 pcs eggs");
assert.deepEqual([pcts(w), grams(w), w.base, w.problem], [[100, 200, undefined], [null, null, 3], 0, ""], "no flour weight: no grams, and no 500 g");
w = bake("100 flour\n200 milk\n3 pcs eggs", { flourUsed: 250 });
assert.deepEqual([grams(w), w.flour, w.dough], [[250, 500, 3], 250, 750]);
w = bake("100 flour\n200 milk\n3 pcs eggs", { flourUsed: 250 }, { flour: 500 });
assert.deepEqual([grams(w), w.dough], [[500, 1000, 6], 1500]);
assert.deepEqual(grams(bake("100 flour\n200 milk", {}, { flour: 300 })), [300, 600]);
w = bake("1 flour\n2 milk\n½ sugar\n3 pcs eggs", { ratio: "parts", flourUsed: 200 });
assert.deepEqual([pcts(w), w.list.map(l => l.part), grams(w)], [[100, 200, 50, undefined], [1, 2, .5, undefined], [200, 400, 100, 3]]);
w = bake("3 bread flour\n1 rye flour\n2 water", { ratio: "parts", flourUsed: 400 });
assert.deepEqual([pcts(w), grams(w)], [[75, 25, 50], [300, 100, 200]]);
assert.deepEqual([pcts(bake("flour\n200 milk")), pcts(bake("flour\n2 milk", { ratio: "parts" })), pcts(bake("bread flour\n20 rye flour"))], [[100, 200], [100, 200], [80, 20]], "a flour without an amount is the rest");
w = bake("250 g flour\n500 g milk\n3 eggs", { ratio: "weight" }, { flour: 500 });
assert.deepEqual([w.base, pcts(w), grams(w)], [250, [100, 200, undefined], [500, 1000, 6]]);
w = bake("400 g bread flour\n20% wholemeal flour\n70% water\n2% salt");
assert.deepEqual([w.flour, w.dough, grams(w), w.problem], [500, 860, [400, 100, 350, 10], ""]);
assert.equal(bake("80% bread flour\n70% water").problem, "not 100");
assert.deepEqual(["300 g rye\n60% water", "5 dl vetemjöl\n2 dl vatten", "100 g flour\n100% rye flour", "50 g cornflour\n10 g salt"].map(t => bake(t).problem), ["no flour", "volume", "too much", "no flour"]);
assert.deepEqual([bake("flour", { ratio: "weight" }).problem, bake("100 g flour\n2 milk", { ratio: "parts" }).problem], ["no weight", "mixed"]);
assert.equal(bake("300 g rye\n200 g spelt\n60% water", { flours: ["rye", "spelt"] }).flour, 500);
assert.equal(Format.weigh({ kind: "baking", ratio: "weight", ingredients: "5 dl vetemjöl\n2 dl vatten", flours: [] }), "300 g vetemjöl\n200 ml vatten");
const as = (ratio, ingredients, next) => Format.reratio({ kind: "baking", ratio, ingredients }, next);
assert.deepEqual([as("percent", "1 flour\n2 milk", "parts"), as("percent", "100% flour\n200% milk", "parts"), as("parts", "2 parts flour\n4 parts milk", "percent")], ["1 flour\n2 milk", "1 part flour\n2 parts milk", "100% flour\n200% milk"]);
assert.deepEqual(Format.read({ kind: "cooking", ingredients: "3 st ägg\n2 pcs onions" }).map(Format.tidy), ["3 ägg", "2 onions"]);
// Recipes saved by 0.1.0
assert.deepEqual([Format.upgrade({ kind: "baking", ingredients: "100% flour\n2 eggs" }), Format.upgrade({ kind: "baking", ingredients: "200 g flour\n2 eggs" })].map(r => [r.ratio, r.ingredients]), [["percent", "100% flour\n2 pcs eggs"], ["weight", "200 g flour\n2 eggs"]]);

// ---- The file ----
const loaf = { name: "everyday loaf", kind: "baking", ratio: "percent", flourUsed: 250, makes: "1 loaf", meals: ["breakfast", "fika"], time: "90 min", from: "https://youtu.be/a?b=1", flours: ["rye"], photos: ["a.jpg", "b.jpg"], ingredients: "100% rye\n70% water, warm\n2 pcs eggs", steps: "mix\nbake at 220°C", updatedAt: "2026-12-24T07:00:00.000Z" };
assert.deepEqual(Files.readRecipe(Files.writeRecipe(loaf), "x"), loaf);
assert.deepEqual(Files.readRecipe(Files.writeRecipe({ ...loaf, meals: ["breakfast", "lunch", "dinner"] }), "x").meals, ["breakfast", "meal"], "lunch and dinner are one");
const bare = { ...loaf, meals: [], time: "", ratio: "parts", flourUsed: 0, ingredients: "1 part flour", from: "", flours: [], photos: [], steps: "" };
assert.deepEqual(Files.readRecipe(Files.writeRecipe(bare), "x"), bare);
// Added by title alone: empty until it has ingredients or a photo
for (const kind of ["cooking", "baking"]) {
  const stub = { name: "crêpes", kind, ratio: "percent", flourUsed: 0, makes: "", meals: [], time: "", from: "", flours: [], photos: [], ingredients: "", steps: "", updatedAt: "2026-12-24T07:00:00.000Z" }, back = Files.readRecipe(Files.writeRecipe(stub), "x");
  assert.deepEqual(back, stub, "a title alone survives the file");
  assert.deepEqual([stub, { ...stub, from: "https://youtu.be/a", steps: "mix" }, { ...stub, ingredients: "2 eggs" }, { ...stub, photos: ["a.jpg"] }].map(Format.empty), [true, true, false, false]);
}
// Every way to write an ingredient comes back the same, in parts too
for (const kept of Object.values(LINES)) assert.equal(Files.readRecipe(Files.writeRecipe({ ...bare, ingredients: kept }), "x").ingredients, kept);
assert.deepEqual(JSON.parse(Files.writeRecipe({ ...loaf, kind: "cooking", ingredients: "2 cloves garlic, sliced\n⅓ cup oil\nsalt" })).ingredients, [{ name: "garlic", amount: 2, unit: "clove", note: "sliced" }, { name: "oil", amount: .333, unit: "cup" }, { name: "salt" }]);
assert.ok(Files.writeRecipe(loaf).includes('\n    { "name": "water", "amount": 70, "unit": "%", "note": "warm" },\n'), "a line for each ingredient");
// By hand: only a name is needed, amounts can be in other units, and what the app doesn't know is kept
const byHand = Files.readRecipe('{ "name": "Dal", "ingredients": ["2 dl lentils", { "name": "stock", "amount": 1, "unit": "l" }], "rating": 5, "tried": false }', "dal");
assert.deepEqual([byHand.ingredients, byHand.steps, byHand.more], ["200 ml lentils\n1000 ml stock", "", { rating: 5, tried: false }]);
assert.deepEqual(Files.readRecipe(Files.writeRecipe(byHand), "dal"), byHand);
for (const bad of ["{ \"name\": \"dal\" ", "[]", '{ "ingredients": "2 eggs" }', '{ "steps": [1] }']) assert.throws(() => Files.readRecipe(bad, "dal"), { broken: "recipes/dal.json" });
assert.throws(() => Files.check('{ "version": 99 }'), { newer: true }); assert.equal(Files.check(Files.about), false); assert.equal(Files.check('{ "version": 1 }'), true);
// From before 0.23
assert.deepEqual(Markdown.recipe("---\nkind: baking\nratio: percent\nflour_used: 250 g\nmakes: 1 loaf\nmeal: breakfast, fika\ntime: 90 min\nfrom: https://youtu.be/a?b=1\nflour: rye\nphotos: a.jpg, b.jpg\nupdated: 2026-12-24T07:00:00.000Z\n---\n\n# everyday loaf\n\n## ingredients\n\n- 100% rye\n- 70% water, warm\n- 2 pcs eggs\n\n## steps\n\n1. mix\n2. bake at 220°C\n"), loaf);
assert.equal(Format.title("  Mormors   Kanelbullar "), "mormors kanelbullar");
assert.equal(Markdown.recipe("# By hand\r\n\r\n## Ingredients\r\n* 2 eggs\r\n\r\n## Steps\r\nfry", "x").ingredients, "2 eggs");
assert.deepEqual(["Mormors kanelbullar", "Crème brûlée!", "दाल", "???"].map(Format.slug), ["mormors-kanelbullar", "creme-brulee", "दाल", "recipe"]);
assert.deepEqual([Format.link("https://youtu.be/abc").video, Format.link("www.ica.se/recept/x").site, Format.link("javascript:alert(1)"), Format.link("Mat & Vin, p. 12")], [true, "ica.se", null, null]);

// The name first on screen, and either way round when typed
const turned = "garlic 2 cloves, sliced\nrice 300 g\n1 onion\nflour type 550 500 g\nsalt\nwater 70%\nmilk 2 parts";
assert.equal(Format.nameFirst("2 cloves garlic, sliced\n300 g rice\nonion 1\n500 g flour type 550\nsalt\n70% water\n2 parts milk"), turned.replace("1 onion", "onion 1"));
assert.equal(Format.lines(turned).map(Format.tidy).join("\n"), "2 cloves garlic, sliced\n300 g rice\n1 onion\n500 g flour type 550\nsalt\n70% water\n2 parts milk");
assert.equal(Format.nameFirst("60 almonds"), "60 almonds", "kept when it would read as something else");
assert.deepEqual(Format.read({ kind: "baking", ratio: "percent", ingredients: "flour 100\nmilk 200\nsalt 1\neggs 3 pcs" }).map(Format.tidy), ["100% flour", "200% milk", "1% salt", "3 pcs eggs"]);
assert.equal(Format.read({ kind: "baking", ratio: "percent", ingredients: "flour type 550" })[0].q, null);

// ---- Time, search and filters ----
assert.deepEqual(["45", "45 min", "1 h 30 min", "1,5 h", "1 tim 15", "1h30", "2 timmar", "20 minuter", "a while", ""].map(Format.minutes), [45, 45, 90, 90, 75, 90, 120, 20, 0, 0]);
assert.deepEqual([45, 60, 90, 0].map(Format.duration), ["45 min", "60 min", "90 min", ""]);
assert.equal(Markdown.recipe("---\ntime: 1 h 30 min\n---\n\n# rye\n").time, "90 min", "hours from before 0.8.2");
globalThis.Languages = require("../js/languages.js");
globalThis.Find = require("../js/find.js");
const box = [
  { name: "crêpes", kind: "baking", ratio: "percent", ingredients: "100% flour\n200% milk\n100% eggs", books: ["breakfast", "dessert", "french"], time: "20 min" },
  { name: "tomato soup", kind: "cooking", ingredients: "2 tins tomatoes\n1 onion\n500 ml water", books: ["meal", "italian"], time: "40 min" },
  { name: "omelette", kind: "cooking", ingredients: "1 egg\n1 tomato\n50 ml milk", books: ["breakfast"], time: "" }
].map(r => ({ from: "", steps: "", ...r }));
const find = asked => { const { found, tags } = Find.search(box, asked); return [found.map(r => r.name).join(), tags.map(t => t.name).join()]; };
assert.deepEqual(find({}), ["crêpes,tomato soup,omelette", ""], "no tags until something is typed");
assert.deepEqual([find({ text: "crepes" }), find({ text: "tomato  onion" }), find({ text: "FRENCH" }), find({ text: "zebra" })], [["crêpes", ""], ["tomato soup", "onion"], ["crêpes", "french"], ["", ""]]);
assert.deepEqual([find({ text: "egg" }), find({ text: "m" }), find({ text: "an" })], [["crêpes,omelette", "eggs"], ["crêpes,tomato soup,omelette", "milk,meal"], ["tomato soup", "italian"]], "one letter only finds beginnings, and eggs are one tag");
assert.equal(Find.search([{ ...box[2], name: "a stew", ingredients: "1 crepe" }, box[0]], { text: "crepe" }).found.map(r => r.name).join(), "crêpes,a stew", "names come before ingredients");
assert.deepEqual([find({ text: "30" }), find({ text: "bre" }), find({ text: "water" })], [["crêpes", "30 min or less"], ["crêpes,omelette", "breakfast"], ["tomato soup", ""]]);
assert.deepEqual([find({ chosen: ["egg"] }), find({ chosen: ["egg", "breakfast"], text: "fr" }), find({ chosen: ["meal", "dessert"] })], [["crêpes,omelette", ""], ["crêpes", "french"], ["", ""]], "every chosen tag has to fit");
assert.deepEqual([Find.nameOf(box, "tomato"), Find.nameOf(box, "leek")], ["tomatoes", undefined]);

// ---- Sync: devices that share one pretend repository ----
const shaOf = bytes => createHash("sha1").update(bytes).digest("hex"), ever = {}, drafts = [];   // ever: git keeps every version of a file
const files = new Proxy({}, { set(all, path, bytes) { all[path] = ever[shaOf(bytes)] = bytes; return true; } });
const head = () => shaOf(Object.entries(files).map(([path, bytes]) => path + shaOf(bytes)).sort().join());
let broken = 0, calls = [];
globalThis.fetch = async (url, { method, body, headers }) => {
  const path = decodeURIComponent(url.split("rasoi-recipes")[1]), data = body && JSON.parse(body), answer = (status, value) => ({ ok: status < 300, status, json: async () => value, blob: async () => new Blob([value]) });
  calls.push(method + " " + path);
  if (broken) return answer(broken);
  assert.equal(headers.Authorization, "Bearer t");
  if (path === "") return answer(200, { default_branch: "main" });
  if (path === "/git/ref/heads/main") return answer(200, { object: { sha: head() } });
  if (path.startsWith("/git/commits/")) return answer(200, { tree: { sha: path.slice(13) } });
  if (method === "POST" && path === "/git/trees") { drafts.push({ base: data.base_tree, tree: data.tree }); return answer(201, { sha: "tree" + (drafts.length - 1) }); }
  if (method === "POST" && path === "/git/commits") return answer(201, { sha: data.tree });
  if (method === "PATCH") {
    const { base, tree } = drafts[data.sha.slice(4)];
    if (base !== head()) return answer(422);
    for (const { path, sha, content } of tree) if (sha === null) delete files[path]; else files[path] = Buffer.from(content);
    return answer(200, {});
  }
  if (path.startsWith("/git/trees")) return answer(200, { tree: Object.entries(files).map(([path, bytes]) => ({ path, sha: shaOf(bytes) })) });
  if (path.startsWith("/git/blobs/")) return answer(200, ever[path.slice(11)]);
  const name = path.replace("/contents/", ""), old = files[name] && shaOf(files[name]);
  if (method === "PUT") { if (old !== data.sha) return answer(old && !data.sha ? 422 : 409); files[name] = Buffer.from(data.content, "base64"); return answer(200, { content: { sha: shaOf(files[name]) } }); }
  if (method === "DELETE") { if (old !== data.sha) return answer(409); delete files[name]; return answer(200, {}); }
};
const disks = {}, code = readFileSync(new URL("../js/store.js", import.meta.url), "utf8");
function device(name) {
  const disk = disks[name] ||= {};
  const localStorage = { getItem: k => k in disk ? disk[k] : null, setItem: (k, v) => { disk[k] = String(v); }, removeItem: k => { delete disk[k]; } };
  return new Function("localStorage", "Photos", "module", code + "\nreturn Store;")(localStorage, { stored: async n => new Blob(["picture " + n]) }, {});
}
const later = name => { const d = JSON.parse(disks[name]["rasoi.data.v1"]); for (const r of Object.values(d.recipes)) if (r.pushedAt) r.pushedAt -= 120000; disks[name]["rasoi.data.v1"] = JSON.stringify(d); };
const wait = () => new Promise(r => setTimeout(r, 5));
const fields = (name, more) => ({ name, kind: "cooking", makes: "4 servings", ingredients: "2 eggs", steps: "", from: "", flours: [], photos: [], ...more });
const phone = device("phone"), pad = device("pad"), namesOn = s => s.all().map(r => r.name).join();

phone.save("new", fields("crêpes", { photos: ["p.jpg"] }), ["p.jpg"]);
await phone.connect("t"); await pad.connect("t");
assert.deepEqual(Object.keys(files).sort(), ["format.json", "photos/p.jpg", "recipes/crepes.json"]);
assert.equal(namesOn(pad), "crêpes", "a recipe reaches the other device");
calls = []; await pad.sync(); assert.equal(calls.length, 1, "nothing to do: one question to GitHub");

await wait(); pad.save("crepes", fields("crêpes", { photos: ["p.jpg"], ingredients: "3 eggs" })); await pad.sync(); await phone.sync();
later("phone"); await phone.sync();
assert.equal(phone.get("crepes").ingredients, "3 eggs", "a change reaches the other device");

await wait(); phone.save("crepes", fields("crêpes", { photos: ["p.jpg"], ingredients: "4 eggs" })); pad.save("crepes", fields("crêpes", { photos: ["p.jpg"], ingredients: "5 eggs" }));
await phone.sync(); await pad.sync(); await phone.sync();
for (const s of [phone, pad]) assert.deepEqual(s.all().map(r => r.name + ": " + r.ingredients), ["crêpes: 4 eggs", "crêpes (2): 5 eggs"], "both versions are kept");

pad.remove("crepes-2"); await pad.sync();
assert.ok(files["photos/p.jpg"], "a photo another recipe uses stays");
later("phone"); await phone.sync();
assert.equal(namesOn(phone), "crêpes", "a deletion reaches the other device");

const undo = phone.remove("crepes"); undo(); await phone.sync();
assert.ok(files["recipes/crepes.json"] && files["photos/p.jpg"], "undone in time");
const late = phone.remove("crepes"); await phone.sync();
assert.deepEqual(Object.keys(files), ["format.json"], "the photo goes with its recipe");
late(); await phone.sync();
assert.deepEqual(Object.keys(files).sort(), ["format.json", "photos/p.jpg", "recipes/crepes.json"], "undone too late: saved again");

broken = 401; await assert.rejects(phone.sync(), { status: 401 }); assert.ok(phone.trouble());
broken = 0; await phone.sync(); assert.ok(!phone.trouble());
await assert.rejects((broken = 404, device("new").connect("t"))); assert.ok(!device("new").hasToken(), "a token that doesn't work isn't kept"); broken = 0;

files["recipes/by-hand.md"] = Buffer.from("# From GitHub\n\n## ingredients\n- 1 onion\n"); later("pad"); await pad.sync();
assert.equal(pad.get("by-hand").ingredients, "1 onion", "a file written on GitHub shows up");
phone.disconnect(); assert.equal(namesOn(phone), "crêpes", "disconnecting keeps the recipes");

// ---- The cooking log ----
const kept = { "2026-12-24 risotto": "risotto", "2026-12-23 दाल": "दाल [tadka] (hot)", "2026-12-23 risotto": "risotto" };
assert.deepEqual(Files.readCooked(Files.writeCooked(kept)), kept);
assert.deepEqual(Markdown.cooked("# cooked\r\n* 2026-12-01 Crème brûlée\r\nsomething else\n"), { "2026-12-01 creme-brulee": "Crème brûlée" }, "a line by hand");
const dishes = s => s.cooked().map(c => c.day.slice(8) + " " + c.id).join(), agedLog = name => { const d = JSON.parse(disks[name]["rasoi.data.v1"]); d.cooked.pushedAt -= 120000; if (d.plans) d.plans.pushedAt -= 120000; if (d.trips) d.trips.pushedAt -= 120000; if (d.aisles) d.aisles.pushedAt -= 120000; disks[name]["rasoi.data.v1"] = JSON.stringify(d); };
await phone.connect("t"); await pad.sync(); await phone.sync();
assert.ok(phone.cook("2026-12-24", "crepes", "crêpes"));
pad.cook("2026-12-23", "dal", "dal"); pad.cook("2026-12-22", "rice", "rice");
await phone.sync(); await pad.sync(); await phone.sync();
assert.deepEqual([dishes(phone), dishes(pad)], ["24 crepes,23 dal,22 rice", "24 crepes,23 dal,22 rice"], "both devices' entries are kept");
phone.cook("2026-12-23", "dal", "dal", false); pad.cook("2026-12-24", "soup", "soup"); await phone.sync(); await pad.sync(); await phone.sync();
assert.deepEqual([dishes(phone), dishes(pad)], ["24 soup,24 crepes,22 rice", "24 soup,24 crepes,22 rice"], "taken off on both");
calls = []; await phone.sync(); assert.equal(calls.length, 1, "nothing to do: one question to GitHub");
// GitHub's list a little behind: what was just sent isn't undone
const before = files["cooked.json"]; phone.cook("2026-12-25", "crepes", "crêpes"); await phone.sync();
const after = files["cooked.json"]; files["cooked.json"] = before; await phone.sync(); assert.equal(dishes(phone).slice(0, 9), "25 crepes"); files["cooked.json"] = after;
phone.cook("2026-12-26", "rice", "rice"); broken = 500; await assert.rejects(phone.sync()); broken = 0; await phone.sync(); await pad.sync();
assert.equal(dishes(pad).slice(0, 7), "26 rice", "sent once GitHub answers again");
delete files["cooked.json"]; agedLog("phone"); await phone.sync(); assert.equal(Object.keys(Files.readCooked(String(files["cooked.json"]))).length, 5, "written again if it is gone");

// ---- Cookbooks ----
const shelf = { "weeknights": "weeknights", "weeknights\tdal": "dal", "empty one": "empty one", "diwali": "diwali", "diwali\tदाल": "दाल [hot] (x)" };
assert.deepEqual(Object.keys(Files.readBooks(Files.writeBooks(shelf))), Object.keys(shelf));
assert.deepEqual(Markdown.books("# cookbooks\r\n- stray\r\n## Mormor's  Best\r\n* Crème brûlée\r\n"), { "mormor's best": "mormor's best", "mormor's best\tcreme-brulee": "Crème brûlée" }, "by hand");
const books = s => s.books().map(b => b.name + ":" + b.ids).join(" ");
const both = async () => { await phone.sync(); await pad.sync(); await phone.sync(); };
await both();
phone.shelve("weeknights"); phone.shelve("weeknights", "crepes", "crêpes"); pad.shelve("sweet"); pad.shelve("sweet", "crepes", "crêpes"); await both();
assert.deepEqual([books(phone), books(pad)], Array(2).fill("sweet:crepes weeknights:crepes"), "cookbooks from both devices are kept");
phone.rename("books", "weeknights", "week"); pad.shelve("sweet", "by-hand", "From GitHub"); await both();
assert.deepEqual([books(phone), books(pad)], Array(2).fill("sweet:crepes,by-hand week:crepes"));
const putBack = pad.removeNamed("books", "sweet"); assert.equal(books(pad), "week:crepes"); putBack(); assert.equal(books(pad), "sweet:crepes,by-hand week:crepes");
pad.removeNamed("books", "sweet"); await both(); assert.equal(books(phone), "week:crepes"); assert.ok(phone.get("crepes"), "its recipes stay");
const gone = phone.remove("crepes"); assert.equal(books(phone), "week:"); gone(); assert.equal(books(phone), "week:crepes");
assert.ok(files["cookbooks.json"] && files["cooked.json"], "each has its own file");
await both(); calls = []; await phone.sync(); assert.equal(calls.length, 1, "nothing to do: one question to GitHub");

// Types from before 0.8.0 become cookbooks, also when they arrive from an older version
files["recipes/porridge.md"] = Buffer.from("---\nkind: cooking\nmeal: breakfast, lunch\n---\n\n# porridge\n\n## ingredients\n- 1 dl oats\n"); await both();
assert.deepEqual([phone, pad].map(s => [s.get("porridge").books.join(), s.get("porridge").meals.length]), Array(2).fill(["breakfast,meal", 0]));
assert.ok(!String(files["recipes/porridge.json"]).includes("meals") && String(files["cookbooks.json"]).includes('"breakfast"'));
phone.shelve("breakfast", "porridge", "porridge", false); await both(); assert.equal(pad.get("porridge").books.join(), "meal", "and stay out once taken out");
disks.old = { "rasoi.data.v1": JSON.stringify({ recipes: { soup: fields("soup", { meals: ["dinner"] }) } }) };
assert.deepEqual(device("old").get("soup").books, ["meal"], "without GitHub too");
// Styles from before 0.8.2 too
files["recipes/ragu.md"] = Buffer.from("---\nkind: cooking\nstyle: Italian, slow\n---\n\n# ragu\n\n## ingredients\n- 1 onion\n"); await both();
assert.deepEqual([phone, pad].map(d => d.get("ragu").books.join()), Array(2).fill("italian,slow"));
assert.ok(!String(files["recipes/ragu.json"]).includes("style") && !("style" in phone.get("ragu")));

// Twice a day, also from two devices that didn't know of each other
const jan = s => s.cooked().filter(c => c.day.startsWith("2027")).map(c => c.day.slice(8) + c.id).join();
phone.cook("2027-01-01", "dal", "dal"); phone.cook("2027-01-01", "dal", "dal"); pad.cook("2027-01-01", "dal", "dal"); await both();
assert.deepEqual([jan(phone), jan(pad)], Array(2).fill("01dal,01dal,01dal"));
assert.equal(String(files["cooked.json"]).match(/"2027-01-01", "recipe": "dal"/g).length, 3);
phone.cook("2027-01-01", "dal", "dal", false); await phone.sync(); agedLog("pad"); await pad.sync(); pad.cook("2027-01-01", "dal", "dal", false); await both(); agedLog("phone"); await both();
assert.deepEqual([jan(phone), jan(pad)], ["01dal", "01dal"], "taken off one at a time");
assert.equal(phone.cook("2027-01-02", "dal", "dal", false), false, "nothing to take off");
// Undone before it was sent: the other device's stays, and it isn't logged twice
pad.cook("2027-01-02", "dal", "dal"); phone.cook("2027-01-02", "dal", "dal"); phone.cook("2027-01-02", "dal", "dal", false); await both(); await both();
assert.deepEqual([jan(phone), jan(pad)], Array(2).fill("02dal,01dal"));
phone.cook("2027-01-02", "dal", "dal", false); phone.cook("2027-01-02", "dal", "dal"); pad.cook("2027-01-02", "soup", "soup"); await pad.sync(); await both();
assert.equal(jan(phone).match(/02dal/g).length, 1);
phone.cook("2027-01-02", "dal", "dal", false); phone.cook("2027-01-02", "soup", "soup", false); await both();
// The answer is lost after GitHub has saved it: not logged twice
const real = globalThis.fetch; globalThis.fetch = async (u, o) => { const res = await real(u, o); if (o.method === "PUT") throw new Error("offline"); return res; };
phone.cook("2027-01-03", "rice", "rice"); await assert.rejects(phone.sync()); globalThis.fetch = real; phone.cook("2027-01-04", "rice", "rice"); await both();
assert.deepEqual([jan(phone), jan(pad)], Array(2).fill("04rice,03rice,01dal"));

// ---- The meal planner ----
const Plan = globalThis.Plan = require("../js/plan.js");
assert.deepEqual([["2026-12-25", 1], ["2026-12-27", 1], ["2026-12-27", 0], ["2026-12-28", 0], ["2026-12-28", 1]].map(a => Plan.range(Plan.week(...a)).from), ["2026-12-28", "2026-12-28", "2026-12-21", "2026-12-28", "2027-01-04"], "Sunday belongs to the week before");
const wk = "week of 2026-12-28";
assert.equal(Plan.dayOf(wk, "saturday dinner"), "2027-01-02");
// Plans for other days, with or without a name
const nye = "2026-12-31: new year's eve", trip = "2026-12-30 to 2027-01-02";
assert.deepEqual([wk + ": skiing", nye, trip, "2027-01-02 to 2027-01-01", "list: x", "diwali"].map(p => { const r = Plan.range(p); return r && [r.from, r.to, r.called, r.week].join(); }), ["2026-12-28,2027-01-02,skiing,true", "2026-12-31,2026-12-31,new year's eve,false", "2026-12-30,2027-01-02,,false", "2027-01-02,2027-01-02,,false", null, null]);
assert.deepEqual([["2026-12-28", "2027-01-02"], ["2026-12-31", "2026-12-31", "new year's eve"], ["2026-12-30", "2027-01-02"]].map(a => Plan.heading(...a)), [wk, nye, trip]);
assert.deepEqual([Plan.days(trip).map(d => d.day).join(), Plan.dayOf(nye, "2026-12-31 dinner")], ["2026-12-30,2026-12-31,2027-01-01,2027-01-02", "2026-12-31"]);
assert.deepEqual([["diwali", nye, ""], [trip, "2026-12-31 to 2027-01-05", "2027-01-01 lunch"], [trip, "2026-12-31 to 2027-01-05", "2026-12-30 lunch"], [trip, "2027-02-01 to 2027-02-02", "2026-12-31 lunch"], [trip, "2027-02-01", "2027-01-02 lunch"], [wk, wk + ": skiing", "friday lunch"], [trip, wk, "2027-01-01 lunch"]].map(([a, b, slot]) => Plan.moved(a, b)(slot)),
  ["2026-12-31 dinner", "2027-01-01 lunch", "2026-12-31 lunch", "2027-02-02 lunch", "2027-02-01 lunch", "friday lunch", "friday lunch"], "a dish keeps its date, or its place");
const dated = { [nye]: nye, [`${nye}\tdish\t2026-12-31 dinner\tdal`]: "dal", [`${nye}\tdone\t2026-12-31 dinner\tdal\t2026-12-31`]: "dal", [trip]: trip, [`${trip}\tdish\t2026-12-31 lunch\tdal`]: "dal", [`${trip}\tdish\t2027-01-01 breakfast\tdal`]: "dal" };
assert.deepEqual(Files.readPlans(Files.writePlans(dated)), dated);
assert.deepEqual(Format.plans(Object.fromEntries(Object.entries(dated).reverse())).find(p => p.name === trip).dishes.map(d => d.slot), ["2026-12-31 lunch", "2027-01-01 breakfast"], "in the order of the days");
const planned = { [wk]: wk, [`${wk}\tdish\tmonday dinner\tdal`]: "dal", [`${wk}\tdish\tmonday dinner\tदाल`]: "दाल [hot] (x)", [`${wk}\tdone\tmonday dinner\tdal\t2026-12-28`]: "dal", [`${wk}\tbought\trice\t300 g + 2 clove`]: "rice", [`${wk}\tbought\tsalt\t`]: "salt", "diwali": "diwali", "diwali\tdish\t\trisotto": "risotto" };
assert.deepEqual(Files.readPlans(Files.writePlans(planned)), planned);
const many = Markdown.plans(`# plans\n## ${wk}\n- [ ] monday lunch: 2 × [dal](recipes/dal.md)\n- [x] monday dinner: ½ x [7 × rice](recipes/rice.md) 2026-12-28\n- [ ] tuesday lunch: 1 × [dal](recipes/dal.md)\n`);
assert.deepEqual(Format.plans(many)[0].dishes.map(d => [d.id, d.name, d.times, d.done.length]), [["dal", "dal", 2, 0], ["rice", "7 × rice", .5, 1], ["dal", "dal", 1, 0]], "how many of a dish");
assert.deepEqual(Files.readPlans(Files.writePlans(many)), many);
assert.deepEqual(Plan.shopping([{ id: "a", times: 2 }, { id: "a", times: .5 }, { id: "a" }], () => ({ kind: "cooking", ratio: "percent", ingredients: "2 eggs\n10 g butter\nsalt" })).items.map(i => i.amount), ["35 g", "7", ""], "the list counts them");
assert.deepEqual(Markdown.plans("# plans\r\n## Week of 2026-12-28\r\n* Monday lunch: Tomato soup\r\n"), { [wk]: wk, [`${wk}\tdish\tmonday lunch\ttomato-soup`]: "Tomato soup" }, "by hand");
// The same thing from several dishes is added up, water isn't bought, and half an onion is one
const cook = { a: { kind: "cooking", ingredients: "300 g rice\n1 onion, sliced\n2 cloves garlic\n500 ml water\nsalt\n1 tbsp oil" }, b: { kind: "cooking", ingredients: "200 g rice\n½ onions\n2 tsp oil\n5 g salt\n1 tin tomatoes" }, c: { kind: "baking", ratio: "percent", flourUsed: 250, ingredients: "100% flour\n200% milk\n3 pcs eggs" }, d: { kind: "baking", ratio: "percent", flourUsed: 0, ingredients: "100% flour\n200% milk" }, e: { kind: "cooking", ingredients: "" } };
const toBuy = ids => { const { items, unknown } = Plan.shopping([...ids].map(id => ({ id, name: id })), id => cook[id]); return [items.map(i => `${i.name} ${i.amount}`.trim()).join(", "), unknown.map(d => d.id).join("")]; };
assert.deepEqual([toBuy("ab"), toBuy("aa"), toBuy("ceex"), toBuy("d")], [["garlic 2 cloves, oil 1⅔ tbsp, onion 2, rice 500 g, salt 5 g, tomatoes 1 tin", ""], ["garlic 4 cloves, oil 2 tbsp, onion 2, rice 600 g, salt", ""], ["eggs 3, flour 250 g, milk 500 ml".replace("500 ml", "500 g"), "ex"], ["flour, milk", ""]]);
assert.deepEqual([[["300 g"], "200 g"], [["300 g"], "500 g"], [["300 g", "500 g"], "500 g"], [["45 ml"], "3 tbsp"], [[""], ""], [[""], "5 g"], [undefined, ""], [["2 clove"], "2 g"]].map(a => Plan.enough(...a)), [true, false, true, true, true, false, false, false]);
// Lines you add yourself, and lists without dishes
const mine = { "list: my list": "list: my list", "list: my list\titem\t2000 ml milk": "milk", "list: my list\titem\tcoffee": "coffee", "list: my list\tbought\tcoffee\t": "coffee" };
assert.deepEqual(Files.readPlans(Files.writePlans(mine)), mine);
assert.deepEqual(Plan.shopping([], () => null, ["2 l milk", "coffee", "1 l milk", "sparkling water"]).items.map(i => [i.name, i.amount, i.own.length]), [["milk", "3 l", 2], ["coffee", "", 1], ["sparkling water", "", 1]]);
assert.deepEqual(Plan.shopping([{ id: "a" }], id => cook[id], ["200 g rice", "coffee"]).items.filter(i => i.own.length).map(i => `${i.name} ${i.amount}`), ["coffee ", "rice 500 g"], "added to what the dishes need");
phone.want("list: x", [{ key: "milk", text: "milk" }]); phone.buy("milk", [{ name: "list: x", need: "" }]); await both();
const own = s => s.plans().filter(p => p.name === "list: x").map(p => p.own.join() + "|" + Object.keys(p.bought)).join(); assert.equal(own(pad), "milk|milk");
const unclear = pad.unwant("list: x", [{ key: "milk", own: ["milk"] }]); assert.equal(own(pad), "|"); unclear(); assert.equal(own(pad), "milk|milk");
pad.want("list: x", [{ key: "milk", text: "milk" }]); assert.equal(own(pad), "milk|", "wanted again"); pad.removeNamed("plans", "list: x"); await both(); assert.equal(own(phone), "");
// On two devices, with the ticks in the cooking log
const plansOn = s => s.plans().map(p => `${p.name}: ${p.dishes.map(d => d.id + (d.done.length ? "!" : "")).join()} ${Object.keys(p.bought)}`).join("; "), feb = s => s.cooked().filter(c => c.day.startsWith("2027-02")).length, dishOn = (s, id) => s.plans().find(p => p.name === "feast").dishes.find(d => d.id === id);
phone.plan("feast"); phone.plan("feast", "", "dal", "dal"); pad.plan("feast", "", "rice", "rice"); await both(); await both();
assert.deepEqual([plansOn(phone), plansOn(pad)].map(t => t.split(/[:, ]+/).sort().join()), Array(2).fill(",dal,feast,rice"), "dishes from both");
assert.ok(phone.made("feast", dishOn(phone, "dal"), "2027-02-01")); pad.buy("rice", [{ name: "feast", need: "300 g" }]); await both(); await both();
assert.ok(dishOn(pad, "dal").done.length && phone.plans()[0].bought.rice, "ticks from both");
assert.equal(feb(pad), 1, "a tick is in the log");
pad.made("feast", dishOn(pad, "dal"), "", false); agedLog("phone"); await both(); assert.deepEqual([feb(phone), dishOn(phone, "dal").done.length], [0, 0], "and off it again");
phone.cook("2027-02-02", "rice", "rice"); assert.equal(phone.made("feast", dishOn(phone, "rice"), "2027-02-02"), false); assert.equal(feb(phone), 1, "already logged from the recipe: not twice");
const back = phone.plan("feast", "", "rice", "rice", false); assert.ok(!dishOn(phone, "rice")); back(); assert.ok(dishOn(phone, "rice").done.length);
phone.plan("picnic", "", "rice", "rice"); phone.buy("rice", [{ name: "feast", need: "300 g" }, { name: "picnic", need: "100 g" }]);
assert.deepEqual(phone.plans().map(p => p.bought.rice), [["300 g"], ["100 g"]], "bought for every plan that needs it");
phone.buy("rice", [{ name: "feast" }, { name: "picnic" }], false); assert.ok(phone.plans().every(p => !p.bought.rice)); phone.removeNamed("plans", "picnic"); phone.rename("plans", "feast", "big feast"); await both(); assert.equal(pad.plans()[0].name, "big feast");
phone.replan("big feast", nye, Plan.moved("big feast", nye)); await both(); assert.deepEqual(pad.plans().map(p => [p.name, p.dishes.map(d => d.slot + (d.done.length ? "!" : "")).sort().join()]), [[nye, "2026-12-31 dinner,2026-12-31 dinner!"]], "an occasion gets its day, and keeps its dishes and ticks");
const soup = { slot: "2026-12-31 lunch", id: "soup", name: "soup" }, howMany = s => s.plans().flatMap(p => p.dishes).filter(d => d.id === "soup").map(d => d.slot + d.times).join();
phone.plan(nye, soup.slot, "soup", "soup"); phone.times(nye, soup, 2); await both(); pad.times(nye, soup, 3); await both(); assert.deepEqual([howMany(phone), howMany(pad)], ["2026-12-31 lunch3", "2026-12-31 lunch3"], "how many, on both");
phone.replan(nye, "2027-01-01", Plan.moved(nye, "2027-01-01")); assert.equal(howMany(phone), "2027-01-01 lunch3"); phone.replan("2027-01-01", nye, Plan.moved("2027-01-01", nye));
const soupBack = phone.plan(nye, soup.slot, "soup", "soup", false); assert.equal(howMany(phone), ""); soupBack(); assert.equal(howMany(phone), "2026-12-31 lunch3", "put back"); phone.times(nye, soup, 1); await both(); assert.equal(howMany(pad), "2026-12-31 lunch1");
phone.removeNamed("plans", nye); await both(); assert.equal(pad.plans().length, 0);

// Snacks, and plain items that aren't recipes
const apples = Plan.item("apples"), snack = { [wk]: wk, [`${wk}\tdish\tmonday snacks\t${apples.id}`]: "apples", [`${wk}\ttimes\tmonday snacks\t${apples.id}\t2`]: "apples", [`${wk}\tdish\tmonday dinner\tdal`]: "dal" };
assert.deepEqual(Files.readPlans(Files.writePlans(snack)), snack);
assert.deepEqual(Format.plans(snack)[0].dishes.map(d => d.slot), ["monday dinner", "monday snacks"]);
assert.deepEqual(Plan.shopping([{ ...apples, times: 2 }, apples, Plan.item("yogurt 2 dl"), Plan.item("yogurt 2 dl")], () => null, ["2 apples", "milk"]), { items: Plan.shopping([], () => null, ["5 apples", "milk", "400 ml yogurt"]).items.map(i => ({ ...i, own: { apples: ["2 apples"], milk: ["milk"], yogurt: [] }[i.name] })), unknown: [] }, "one for each day, added to what you typed yourself");
phone.plan(wk, "monday snacks", apples.id, "apples"); await both(); const eaten = pad.plans()[0].dishes[0], logs = pad.cooked().length;
assert.equal(pad.made(wk, eaten, "2026-12-28"), false); await both(); assert.deepEqual([phone.plans()[0].dishes[0].done, phone.cooked().length], [["2026-12-28"], logs], "ticked, and not in the cooking log");
phone.made(wk, phone.plans()[0].dishes[0], "", false); assert.deepEqual([phone.plans()[0].dishes[0].done.length, phone.cooked().length], [0, logs]); phone.removeNamed("plans", wk); await both();

// An occasion: how many people, with or without prep, and how much of each dish
const eve = "2027-03-05: anniversary", sup = { slot: "2027-03-04 dinner", id: "eve-dal", name: "dal" }, eveOn = s => s.plans().find(p => p.name === eve), much = s => eveOn(s).dishes.map(d => d.slot.slice(8, 10) + " " + d.times).join();
phone.save("eve-dal", { name: "eve dal", kind: "cooking", ratio: "percent", flourUsed: 0, makes: "4 servings", ingredients: "300 g lentils", steps: "", meals: [], time: "", from: "", flours: [], photos: [] });
phone.host(eve, 4); phone.plan(eve, sup.slot, sup.id, sup.name); await both(); assert.deepEqual([eveOn(pad).people, eveOn(pad).prep, much(pad)], [4, false, "04 1"]);
phone.host(eve, 9); phone.prepare(eve, true); await both(); assert.deepEqual([eveOn(pad).people, eveOn(pad).prep, much(pad)], [9, true, "04 2.5"], "follows the people");
pad.times(eve, sup, 1); await both(); assert.deepEqual([much(phone), eveOn(phone).dishes[0].set], ["04 1", true], "once, because you said so");
pad.times(eve, sup, 0); pad.prepare(eve, false); await both(); assert.deepEqual([much(phone), eveOn(phone).prep], ["04 2.5", false]);
phone.host(eve, 5); pad.host(eve, 6); await both(); await both(); assert.equal(eveOn(phone).people, eveOn(pad).people, "changed on both");
const later5 = "2027-03-10: anniversary"; phone.replan(eve, later5, Plan.moved(eve, later5, true)); assert.equal(phone.plans().find(p => p.name === later5).dishes[0].slot, "2027-03-09 dinner", "as long before it as it was"); assert.ok(phone.plans().find(p => p.name === later5).people);
phone.removeNamed("plans", later5); await both(); assert.ok(![phone, pad].some(s => s.plans().some(p => /anniversary/.test(p.name))));
assert.deepEqual([["4 servings", 9], ["serves 4", 2], ["8", 8], ["24 cookies", 8], ["", 8]].map(([makes, n]) => Plan.timesFor({ makes }, n)), [2.5, .5, 1, 1, 1]);
files["format.json"] = Buffer.from('{ "version": 1 }'); await phone.sync(); assert.equal(JSON.parse(files["format.json"]).version, Files.VERSION, "files from an older Rasoi are marked as newer"); await pad.sync(); await phone.sync(); calls = []; await phone.sync(); assert.equal(calls.length, 1);
phone.remove(phone.all().find(r => r.name === "eve dal").id); await both();

// ---- Done shopping ----
const basics = "list: basics", rest = "list: still to buy", listsOn = s => s.plans().map(p => `${p.name.replace("list: ", "")}: ${p.own.join()}|${Object.keys(p.bought)}|${Object.keys(p.settled)}`).sort().join("; ");
const shopped = { day: "2027-04-01", bought: [{ name: "milk", amount: "2 l" }], left: ["coffee", "500 g rice"], rest, lists: [{ name: basics, own: ["2000 ml milk", "coffee", "500 g rice"], bought: { milk: ["2000 ml"] }, settled: {} }] };
const fill = s => { s.want(basics, [{ key: "milk", text: "2000 ml milk" }, { key: "coffee", text: "coffee" }, { key: "rice", text: "500 g rice" }]); s.buy("milk", [{ name: basics, need: "2000 ml" }]); };
fill(phone); await both(); const asItWas = listsOn(phone);
let ended = phone.finish(shopped, 412.5); await both();
assert.deepEqual([listsOn(phone), listsOn(pad)], Array(2).fill("still to buy: coffee,500 g rice||"), "what's left is a list of its own");
assert.deepEqual(pad.trips(), [{ id: ended, ...shopped, cost: 412.5 }]); assert.deepEqual(phone.trips(), pad.trips());
pad.setCost(ended, 99); await both(); assert.equal(phone.trips()[0].cost, 99); phone.setCost(ended, 0); await both(); assert.equal(pad.trips()[0].cost, 0);
assert.deepEqual(pad.reopen(ended), [basics]); await pad.sync(); agedLog("phone"); await both(); assert.deepEqual([listsOn(phone), phone.trips().length], [asItWas, 0], "opened again as it was"); assert.deepEqual(phone.reopen(ended), []);
// The list of what was left stays when it was used, and a name that is taken gets a number
ended = phone.finish(shopped); phone.buy("coffee", [{ name: rest, need: "" }]); phone.want(basics, []); assert.deepEqual(phone.reopen(ended), [basics + " 2"]); assert.ok(phone.plans().some(p => p.name === rest));
assert.deepEqual([phone.listNamed("basics"), phone.listNamed("basics", [basics]), phone.listNamed("x")], [basics + " 3", basics, "list: x"]);
for (const n of [basics, basics + " 2", rest]) phone.removeNamed("plans", n);
// A plan stays, and moves with what was settled. Something you add again is wanted again
phone.plan(wk, "monday dinner", "dal", "dal"); ended = phone.finish({ day: "2027-04-02", bought: [], left: [], rest: "", lists: [{ name: wk, own: [], bought: {}, settled: { rice: ["300 g"], salt: [""] } }] }); await both();
const settledOn = s => s.plans().map(p => p.settled); assert.deepEqual([settledOn(phone), settledOn(pad)], Array(2).fill([{ rice: ["300 g"], salt: [""] }]));
pad.want(wk, [{ key: "salt", text: "salt" }]); assert.deepEqual(settledOn(pad), [{ rice: ["300 g"] }]); assert.deepEqual(pad.reopen(ended), [wk]); await pad.sync(); agedLog("phone"); await both(); assert.deepEqual([settledOn(phone), phone.trips().length], [[{}], 0]);
phone.removeNamed("plans", wk); assert.equal(phone.trips().length, 0); await both();
// Two devices are done with different lists
fill(phone); ended = phone.finish({ ...shopped, rest: "" }, 10); await new Promise(r => setTimeout(r, 3)); pad.finish({ ...shopped, day: "2027-04-03", rest: "", lists: [{ ...shopped.lists[0], name: "list: other" }] }, 20); await both(); await both();
assert.deepEqual([phone, pad].map(s => s.trips().map(t => t.cost).join()), ["20,10", "20,10"]); assert.deepEqual(JSON.parse(files["trips.json"]).trips.map(t => [t.day, t.cost, t.left.length]), [["2027-04-03", 20, 2], ["2027-04-01", 10, 2]]);

// ---- Categories and usual units ----
const Aisles = require("../js/aisles.js");
const AISLE = { "red onions": "fruit and vegetables", "tomatoes diced": "fruit and vegetables", "garlic cloves": "fruit and vegetables", "peaches": "fruit and vegetables", "burger bread": "bread", "garlic bread": "bread", "bread for the wife": "bread", "chicken stock": "pasta, rice and tins", "chicken kebab": "meat and fish", "coconut milk": "pasta, rice and tins", "milk 2x": "dairy and eggs", "cheddar cheese slices": "dairy and eggs",
  "peanut butter": "oils, sauces and spreads", "solrosolja": "oils, sauces and spreads", "ground coriander": "spices", "coriander": "fruit and vegetables", "cloves": "spices", "dinkelmjöl": "baking", "baking powder": "baking", "frozen spinach": "frozen", "ärtor (frysta)": "frozen", "tinned tuna": "pasta, rice and tins", "bakplåtspapper": "household", "toilet paper": "household", "zebra": "everything else" };
for (const [name, aisle] of Object.entries(AISLE)) assert.equal(Aisles.guess(name), aisle, name);
assert.deepEqual(["onions", "baking powder", "garlic", "eggs", "frozen spinach", "zebra"].map(n => Aisles.units(n).join(" ")), ["pcs g", "g tsp tbsp", "clove pcs", "pcs", "g pcs", "pcs g"]);
const bag = ["salt", "paprika", "zebra", "onions"].map(name => ({ key: Find.same(name), name })), sortedBag = chosen => Aisles.group(bag, chosen).map(g => `${g.aisle}: ${g.items.map(i => i.name)}`);
assert.deepEqual(sortedBag(), ["fruit and vegetables: paprika,onions", "spices: salt", "everything else: zebra"], "in the order of the shop, and then as typed");
assert.deepEqual(sortedBag({ paprika: "spices", salt: "no such category" }), ["fruit and vegetables: onions", "spices: salt,paprika", "everything else: zebra"], "yours goes first, unless it's gone");
assert.deepEqual([Aisles.matches("mi", ["mirchi powder"]).slice(0, 3), Aisles.matches("jord", []), Aisles.matches("m"), Aisles.matches("zzz")], [["mirchi powder", "milk", "mint"], ["jordgubbar", "jordnötter", "jordnötssmör"], [], []]);
assert.deepEqual(Aisles.matches("onio", ["red onions", "onions"]), ["onions", "onion powder", "red onions", "spring onion"], "yours first, once, and then what begins with it");
// Your own reach the other device, also a second change and one taken back
phone.aisle("paprika", "spices"); pad.aisle("zebra", "drinks"); await both(); assert.deepEqual([phone.aisles(), pad.aisles()], Array(2).fill({ paprika: "spices", zebra: "drinks" }));
assert.deepEqual(JSON.parse(files["ingredients.json"]).ingredients[0], { name: "paprika", category: "spices" });
phone.aisle("paprika", "baking"); phone.aisle("zebra", ""); await both(); agedLog("pad"); await both(); assert.deepEqual([phone.aisles(), pad.aisles()], Array(2).fill({ paprika: "baking" }));
assert.deepEqual(Files.readAisles('{ "ingredients": [{ "name": "Red Onions", "category": "frozen" }] }'), { "red onion\tfrozen": "frozen" }, "by hand");
phone.aisle("paprika", ""); await both();

for (const t of phone.trips()) phone.reopen(t.id); for (const p of phone.plans()) phone.removeNamed("plans", p.name); await both();

// ---- The move from Markdown, and files that can't be read ----
const old = { "README.md": "# Rasoi recipes\n", "photos/a.jpg": "picture", "recipes/dal.md": "---\nkind: cooking\nmakes: 4 servings\ntime: 30 min\n---\n\n# dal\n\n## ingredients\n\n- 200 g lentils\n\n## steps\n\n1. Boil\n", "recipes/rice.md": "# rice\n\n## ingredients\n\n- 300 g rice\n", "recipes/soup.md": "# soup\n",
  "cooked.md": "# cooked\n\n- 2026-12-24 [dal](recipes/dal.md)\n", "cookbooks.md": "# cookbooks\n\n## weeknights\n\n- [dal](recipes/dal.md)\n", "plans.md": `# plans\n\n## ${wk}\n\n- [ ] monday lunch: 2 × [dal](recipes/dal.md)\n` };
const start = () => { for (const f of Object.keys(files)) delete files[f]; for (const [f, t] of Object.entries(old)) files[f] = Buffer.from(t); };
start();
// Two devices as 0.22 left them: in step with the Markdown files, each with changes that it hadn't sent yet
const from22 = (name, change) => {
  const sha = f => shaOf(old[f]), recipes = Object.fromEntries(["dal", "rice", "soup"].map(id => [id, { ...Markdown.recipe(old[`recipes/${id}.md`], id), sha: sha(`recipes/${id}.md`) }]));
  const d = { recipes, gone: {}, cooked: { items: Markdown.cooked(old["cooked.md"]), todo: {}, sha: sha("cooked.md") }, books: { items: Markdown.books(old["cookbooks.md"]), todo: {}, sha: sha("cookbooks.md") }, plans: { items: Markdown.plans(old["plans.md"]), todo: {}, sha: sha("plans.md") } };
  change(d);
  disks[name] = { "rasoi.data.v1": JSON.stringify(d), "rasoi.repo.token": "t" };
  return device(name);
};
const one = from22("one", d => { Object.assign(d.recipes.rice, { ingredients: "400 g rice", updatedAt: "2026-12-26T07:00:00.000Z", dirty: true }); });
const two = from22("two", d => { Object.assign(d.recipes.dal, { steps: "Boil\nServe", updatedAt: "2026-12-26T07:00:00.000Z", dirty: true }); d.gone.soup = d.recipes.soup.sha; delete d.recipes.soup; d.cooked.items["2026-12-25 rice"] = "rice"; d.cooked.todo["2026-12-25 rice"] = { on: true, at: "2026-12-25T18:00:00.000Z" }; });
const everything = s => JSON.stringify([s.all().map(({ sha, pushedAt, dirty, ...r }) => r), s.cooked(), s.books(), s.plans()]);
broken = 500; await assert.rejects(one.sync()); broken = 0; assert.ok(files["plans.md"] && !files["plans.json"], "nothing half done");
calls = []; await one.sync(); assert.equal(calls.filter(c => c.startsWith("PATCH")).length, 1, "moved in one commit");
assert.deepEqual(Object.keys(files).sort(), ["README.md", "cookbooks.json", "cooked.json", "format.json", "photos/a.jpg", "plans.json", "recipes/dal.json", "recipes/rice.json", "recipes/soup.json"]);
await two.sync(); await one.sync(); later("one"); later("two"); await one.sync(); await two.sync();
assert.equal(everything(one), everything(two));
assert.deepEqual(one.all().map(r => `${r.name}: ${r.ingredients}; ${r.steps.replace("\n", ", ")}`), ["dal: 200 g lentils; Boil, Serve", "rice: 400 g rice; "], "changes that were waiting are sent, a deletion too, and nothing is doubled");
assert.deepEqual([one.cooked().length, one.books()[0].ids.join(), one.plans()[0].dishes[0].times, one.get("dal").time], [2, "dal", 2, "30 min"]);
calls = []; await one.sync(); await two.sync(); assert.equal(calls.length, 2, "nothing to do: one question to GitHub each");
// A device still on 0.22 saves Markdown again
files["recipes/dal.md"] = Buffer.from(old["recipes/dal.md"]); files["recipes/tea.md"] = Buffer.from("# tea\n\n## ingredients\n- 1 tsp tea\n"); files["cooked.md"] = Buffer.from("# cooked\n\n- 2026-12-24 [dal](recipes/dal.md)\n- 2026-12-26 [tea](recipes/tea.md)\n");
await one.sync(); assert.deepEqual([one.all().map(r => r.name).join(), one.cooked().map(c => c.id).join(), Object.keys(files).some(f => f.endsWith(".md") && f !== "README.md")], ["dal,dal (2),rice,tea", "tea,rice,dal", false], "taken in, and both versions kept");
// A file that can't be read stops the sync, and loses nothing
const fine = files["recipes/dal.json"]; files["recipes/dal.json"] = Buffer.from('{ "name": "dal", '); await assert.rejects(two.sync(), { broken: "recipes/dal.json" }); assert.ok(two.get("dal") && two.trouble());
files["recipes/dal.json"] = fine; await two.sync(); assert.ok(!two.trouble());
const about = files["format.json"]; files["format.json"] = Buffer.from('{ "version": 99 }'); calls = []; await assert.rejects(two.sync(), { newer: true }); assert.ok(calls.every(c => c.startsWith("GET")), "a newer Rasoi's files are left alone"); files["format.json"] = about; await two.sync();

// ---- English and Swedish ----
const swede = Files.readRecipe('{ "name": "löksoppa", "makes": "4 servings", "ingredients": [{ "name": "lök", "amount": 2, "note": "skivad" }, { "name": "vitlök", "amount": 2, "unit": "clove" }, { "name": "salt" }], "steps": ["Fräs löken."], "inEnglish": { "löksoppa": "onion soup", "lök": "onions", "skivad": "sliced", "vitlök": "garlic" } }', "soup");
assert.deepEqual([Languages.shown(swede, null), Languages.shown(swede, "english"), Languages.shown({ ...swede, more: {} }, "english"), Languages.shown({ ...swede, more: { inSwedish: { a: "b" } } }, null)], ["swedish", "english", "", "english"]);
const both2 = lang => Languages.lines(swede, Format.work(swede).list, lang).map(l => `${l.name} ${Languages.amount(Format.amount(l.q, l.unit), lang)} ${l.note}`.trim());
assert.deepEqual([both2("english"), both2("swedish")], [["onions 2 sliced", "garlic 2 cloves", "salt"], ["lök 2 skivad", "vitlök 2 klyftor", "salt"]]);
assert.deepEqual([Languages.say(swede, "Fräs löken.", "english"), Languages.say(swede, "constructor", "english"), Languages.amount("1.25 kg", "swedish")], ["Fräs löken.", "constructor", "1,25 kg"], "what isn't translated shows as typed");
assert.ok(Files.writeRecipe({ ...swede, steps: "Koka" }).includes('"lök": "onions"'), "kept when the recipe is changed");
const dal2 = Files.readRecipe('{ "name": "dal", "ingredients": [{ "name": "onion", "amount": 1 }] }', "dal"), pot = { soup: swede, dal: dal2 };
assert.equal(Plan.shopping([{ id: "soup" }, { id: "dal" }], id => pot[id]).items.map(i => `${i.name} ${i.amount}`.trim()).join(), "garlic 2 cloves,onions 3,salt", "one thing to buy, under its English name");
const finds = text => Find.search([{ ...swede, books: [] }, { ...dal2, books: [] }], { text }).found.map(r => r.name).join();
assert.deepEqual([finds("onion soup"), finds("lök"), finds("onion")], ["löksoppa", "löksoppa", "löksoppa,dal"]);

// ---- The version is the same everywhere ----
const text = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"), version = text("js/app.js").match(/VERSION = "(.+?)"/)[1];
assert.equal(text("CHANGELOG.md").match(/^## (\S+) ·/m)[1], version);
assert.ok([...text("index.html").matchAll(/\?v=([\d.]+)/g)].every(m => m[1] === version));
console.log("All good.");

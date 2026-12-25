// The standard recipe format: reading what was typed, baker's math, and the text file each recipe is saved as.
//
// Ingredients are one per line: "amount unit name, note", such as "2 cloves garlic, sliced".
// In baking an amount can also be a share of the flour, "70% water", or a part, "2 parts milk". All the flour together is 100%.
// Steps are one per line. docs/format.md describes the file.
const Format = (() => {
  // What may be typed, and the unit it is kept as: one spelling each, and metric for weight and volume.
  const UNITS = {
    g: "g", gr: "g", gram: "g", grams: "g", kg: ["g", 1000], oz: ["g", 28.35], lb: ["g", 453.6], lbs: ["g", 453.6],
    ml: "ml", cl: ["ml", 10], dl: ["ml", 100], l: ["ml", 1000], litre: ["ml", 1000], litres: ["ml", 1000], liter: ["ml", 1000], liters: ["ml", 1000], krm: "ml",
    tsp: "tsp", teaspoon: "tsp", teaspoons: "tsp", tsk: "tsp", tbsp: "tbsp", tablespoon: "tbsp", tablespoons: "tbsp", msk: "tbsp", cup: "cup", cups: "cup",
    clove: "clove", cloves: "clove", klyfta: "clove", klyftor: "clove", tin: "tin", tins: "tin", can: "tin", cans: "tin", burk: "tin", burkar: "tin",
    bunch: "bunch", bunches: "bunch", knippe: "bunch", slice: "slice", slices: "slice", skiva: "slice", skivor: "slice",
    pinch: "pinch", pinches: "pinch", nypa: "pinch", nypor: "pinch", handful: "handful", handfuls: "handful", näve: "handful",
    pcs: "pcs", pc: "pcs", piece: "pcs", pieces: "pcs", st: "pcs", part: "part", parts: "part", del: "part", delar: "part", "%": "%"
  };
  const FRACTIONS = { "½": 1 / 2, "¼": 1 / 4, "¾": 3 / 4, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 1 / 8 };
  const NUM = "(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|(?:\\d+\\s*)?[½¼¾⅓⅔⅛]|\\d+(?:[.,]\\d+)?)", RANGE = `${NUM}(?:\\s*[-–]\\s*${NUM})?`;
  const names = Object.keys(UNITS).filter(u => u !== "%").sort((a, b) => b.length - a.length).join("|");
  const FRONT = new RegExp(`^(${RANGE})\\s*(%|(?:${names})(?=[\\s.]))?\\.?\\s*(?:of\\s+)?(.+)$`, "i");
  const BACK = new RegExp(`^(.+?)[\\s:]+(${RANGE})\\s*(%|${names})?$`, "i");

  // Of a range, the larger: better a little too much in the bag than too little.
  function number(text) {
    const last = text.split(/\s*[-–]\s*/).pop().replace(/[½¼¾⅓⅔⅛]/, c => " " + FRACTIONS[c]).trim();
    return last.split(/\s+/).reduce((sum, part) => { const [a, b] = part.replace(",", ".").split("/"); return sum + (b ? a / (Number(b) || 1) : Number(a)); }, 0);
  }

  // One line as { q, unit, name, note }. q is null when no amount was given.
  function line(raw) {
    const text = raw.trim().replace(/^[-•*]\s+/, "").replace(/\s+/g, " ").replace(/^an?\s+(?=(pinch|handful|bunch|clove|tin|can)\b)/i, "1 ");
    if (!text) return null;
    const cut = text.search(/,(?!\d)/), note = cut < 0 ? "" : text.slice(cut + 1).trim();
    let name = cut < 0 ? text : text.slice(0, cut).trim(), q = null, unit = "";
    const back = name.match(BACK), front = !/^0\d/.test(name) && name.match(FRONT);
    if (front && (front[2] || !(back && back[3]))) [q, unit, name] = [number(front[1]), front[2] || "", front[3]];
    // "bread flour 500 g" and "eggs 2" are read too, but "flour type 550" is a name.
    else if (back && (back[3] || (number(back[2]) <= 50 && !/\b(type|typ|no\.?|nr\.?)$/i.test(back[1])))) [name, q, unit] = [back[1], number(back[2]), back[3] || ""];
    const kept = UNITS[unit.toLowerCase()] || "";
    if (Array.isArray(kept)) { q *= kept[1]; unit = kept[0]; } else unit = kept;
    return { q, unit, name: name.trim().toLowerCase(), note };
  }
  const lines = text => String(text || "").split("\n").map(line).filter(Boolean);
  const steps = text => String(text || "").split("\n").map(s => s.trim().replace(/^(\d+[.)]|[-•*])\s+/, "")).filter(Boolean);

  // "2 loaves", "serves 4", "4" → { n, what }
  function makes(text) {
    const t = String(text || "").trim(), m = t.match(new RegExp(NUM)), n = m ? number(m[0]) : 0;
    const what = (m ? t.replace(m[0], "") : t).replace(/^\s*(serves|makes|for)\b/i, "").trim();
    return { n: n || 1, what: what || (n ? "servings" : "batch") };
  }

  // "45", "45 min", "1 h 30 min", "1,5 h", "1 tim 15" → minutes, or 0 when it can't be read. Only minutes are written since 0.8.2.
  function minutes(text) {
    const t = String(text || "").trim().toLowerCase().replace(",", ".");
    const m = t.match(/^(?:(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?|tim|timme|timmar)\b\.?)?\s*(?:(\d+)\s*(?:m|min|mins|minutes?|minuter)?\.?)?$/) || t.match(/^(\d+)h(\d+)$/);
    return m ? Math.round((m[1] || 0) * 60 + Number(m[2] || 0)) : 0;
  }
  const duration = n => n ? n + " min" : "";

  // Counts and spoons, with fractions where they fit: 1.5 → 1½
  function count(q) {
    if (q >= 20) return String(Math.round(q));
    const whole = Math.floor(q + .02), rest = q - whole;
    if (rest < .03 && whole) return String(whole);
    for (const [sign, value] of Object.entries(FRACTIONS)) if (Math.abs(rest - value) < .02) return (whole || "") + sign;
    return String(Number(q.toFixed(q < 1 ? 2 : 1)));
  }
  const percent = p => Number(p.toFixed(p < 1 ? 2 : 1)) + "%";
  const plural = (q, unit) => q <= 1 || ["g", "ml", "tsp", "tbsp", "pcs"].includes(unit) ? unit : unit + (unit.endsWith("ch") ? "es" : "s");
  // An amount to read in the kitchen, rounded to what a scale can show.
  function amount(q, unit) {
    if (q == null) return "";
    if (unit === "%") return percent(q);
    if (unit === "g" || unit === "ml") return q >= 1000 ? `${Number((q / 1000).toFixed(2))} ${unit === "g" ? "kg" : "l"}` : `${q >= 10 ? Math.round(q) : Number(q.toFixed(1))} ${unit}`;
    return count(q) + (unit && unit !== "pcs" ? " " + plural(q, unit) : "");
  }
  // The line in the standard format, with the amount as exact as it was typed.
  function tidy(l) {
    const exact = String(Number((l.q || 0).toFixed(3))), nice = count(l.q || 0);
    const q = Math.abs(number(nice) - l.q) < .004 ? nice : exact;
    const start = l.q == null ? "" : l.unit === "%" ? exact + "% " : ["g", "ml"].includes(l.unit) ? `${exact} ${l.unit} ` : l.unit ? `${q} ${plural(l.q, l.unit)} ` : q + " ";
    return start + l.name + (l.note ? ", " + l.note : "");
  }

  // The lines to change on screen, with the name first: "garlic 2 cloves, sliced". One that wouldn't read the same that way round stays as it is.
  const nameFirst = text => lines(text).map(l => {
    const usual = tidy(l), size = l.q == null ? "" : tidy({ ...l, name: "", note: "" }).trim(), turned = `${l.name}${size && " " + size}${l.note ? ", " + l.note : ""}`, back = line(turned);
    return back && tidy(back) === usual && back.unit === l.unit ? turned : usual;
  }).join("\n");

  // ---- Baker's math ----
  // A baking recipe's amounts are in "percent" (of the flour), "parts" or "weight", which is the recipe's `ratio`.
  // There a number on its own is a percentage or a part. Things you count are written "2 pcs eggs". Elsewhere a number on its own is a count.
  const RATIOS = ["percent", "parts", "weight"];
  function read(recipe) {
    const bare = recipe.kind === "baking" ? { percent: "%", parts: "part" }[recipe.ratio] : undefined;
    // "flour 100" is a share here, and not a flour called 100.
    const last = l => { const m = bare && l.q == null && l.name.match(/^(.+?)\s+([1-9]\d{0,2}(?:[.,]\d+)?)$/); return m && number(m[2]) <= 300 && !/\b(type|typ|tipo|no\.?|nr\.?)$/i.test(m[1]) ? { ...l, name: m[1], q: number(m[2]) } : l; };
    return lines(recipe.ingredients).map(last).map(l => l.q == null ? l : bare && !l.unit ? { ...l, unit: bare } : !bare && l.unit === "pcs" ? { ...l, unit: "" } : l);
  }
  const looksLikeFlour = name => /\b(flour|semolina|wholemeal)\b|mjöl$/.test(name) && !/\bcorn ?flour|flour tortilla|majsmjöl|potatismjöl/.test(name);
  const isFlour = (l, chosen) => looksLikeFlour(l.name) || (chosen || []).includes(l.name);
  // Water is the only volume that is safely a weight.
  const weight = l => l.unit === "g" ? l.q : l.unit === "ml" && /\bwater$|vatten$/.test(l.name) ? l.q : null;
  const sum = (list, fn) => list.reduce((s, l) => s + (fn(l) || 0), 0);

  // The ingredients of a recipe. Cooking: at k times the recipe. Baking: with `flour` grams of flour, or what the recipe was made with.
  // Each share of the flour is pct, and in parts also part. Without any flour weight there are shares but no grams (q is null).
  // base: the flour the recipe was made with, in grams, or 0. perFlour: grams of everything for each gram of flour.
  // problem: "" or what stops the math: "no flour", "volume" (flour not by weight), "no weight", "too much" (no room for the flour in grams), "not 100" (shares of flour), "mixed" (flour in parts and in grams).
  function work(recipe, { k = 1, flour } = {}) {
    let list = read(recipe);
    if (recipe.kind !== "baking") return { list: list.map(l => ({ ...l, q: l.q == null ? null : l.q * k })) };
    const inParts = recipe.ratio === "parts", unit = inParts ? "part" : "%", is = l => isFlour(l, recipe.flours);
    // A flour without an amount is the rest of the 100%, or one part.
    const open = list.filter(l => is(l) && l.q == null);
    if (recipe.ratio !== "weight" && open.length === 1) {
      const rest = inParts ? 1 : 100 - sum(list.filter(is), l => l.unit === "%" ? l.q : 0);
      if (rest > 0 && !list.some(l => is(l) && weight(l))) list = list.map(l => l === open[0] ? { ...l, q: rest, unit } : l);
    }
    const flours = list.filter(is), grams = sum(flours, weight), shares = sum(flours, l => l.unit === unit ? l.q : 0);
    let problem = "", given = 0;   // given: flour in grams that follows from the lines
    if (!flours.length) problem = "no flour";
    else if (inParts) { if (grams) problem = "mixed"; else if (!shares) problem = "no weight"; }
    else if (grams && shares < 100) given = grams / (1 - shares / 100);
    else if (grams) problem = "too much";
    else if (shares) { if (Math.abs(shares - 100) > .5) problem = "not 100"; }
    else problem = flours.some(l => l.unit === "ml" || l.unit === "cup") ? "volume" : "no weight";
    const works = !problem || problem === "not 100", base = works ? recipe.flourUsed || given : 0, now = works ? flour || base : 0;
    const out = list.map(l => {
      const g = weight(l), row = { ...l, flour: flours.includes(l) };
      const pct = l.unit === "part" ? (inParts && shares ? l.q / shares * 100 : undefined) : l.unit === "%" ? l.q : g != null && (given || base) ? g / (given || base) * 100 : undefined;
      if (!works || pct === undefined) return { ...row, q: l.q == null ? null : l.q * (base && now ? now / base : 1) };
      return { ...row, pct, ...(inParts && { part: pct / 100 * shares }), q: now ? pct / 100 * now : null, unit: "g" };
    });
    const perFlour = sum(out, l => l.pct) / 100;
    return { list: out, base, flour: now, dough: now * perFlour, perFlour, shares, problem };
  }
  // Going from % to parts or back: what is written with its unit keeps its meaning, and a number on its own is read the new way.
  function reratio(recipe, ratio) {
    const { list, shares } = work(recipe), typed = lines(recipe.ingredients);
    if (ratio === "weight" || !typed.some(l => l.unit === "%" || l.unit === "part")) return recipe.ingredients;
    return typed.map((l, i) => {
      if (l.unit === "%" && ratio === "parts") return tidy({ ...l, q: l.q / 100, unit: "part" });
      if (l.unit === "part" && ratio === "percent" && list[i].pct !== undefined && shares) return tidy({ ...l, q: list[i].pct, unit: "%" });
      return tidy(l);
    }).join("\n");
  }
  // Recipes from before 0.1.1 didn't say what their amounts were in, and a number on its own was a count.
  // Lunch and dinner are one since 0.4.1: "meal".
  // Styles, such as "french", go the way of the types since 0.8.2: the store makes a cookbook of each.
  const oneMeal = meals => [...new Set((meals || []).map(m => m === "lunch" || m === "dinner" ? "meal" : m))];
  function upgrade({ style, ...recipe }) {
    const styles = String(style || "").toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
    const r = { ...recipe, meals: oneMeal([...(recipe.meals || []), ...styles]), time: recipe.time || "" };   // since 0.4.0
    if (r.kind !== "baking" || RATIOS.includes(r.ratio)) return { ...r, ratio: RATIOS.includes(r.ratio) ? r.ratio : "percent", flourUsed: Number(r.flourUsed) || 0 };
    const list = lines(r.ingredients), ratio = list.some(l => l.unit === "%") ? "percent" : "weight";
    return { ...r, ratio, flourUsed: 0, ingredients: ratio === "weight" ? r.ingredients : list.map(l => tidy(l.q != null && !l.unit ? { ...l, unit: "pcs" } : l)).join("\n") };
  }
  // Flour given by volume, at 60 g per dl, the usual Swedish figure for wheat flour. A US cup is 2.4 dl.
  const weigh = recipe => read(recipe).map(l => tidy(isFlour(l, recipe.flours) && ["ml", "cup"].includes(l.unit) ? { ...l, q: Math.round(l.q * (l.unit === "cup" ? 240 : 1) * .6), unit: "g" } : l)).join("\n");

  // ---- The file ----
  const one = text => String(text || "").replace(/\s+/g, " ").trim();
  function toFile(r) {
    const head = [["kind", r.kind], ["ratio", r.kind === "baking" && r.ratio], ["flour_used", r.kind === "baking" && r.flourUsed && r.flourUsed + " g"], ["makes", one(r.makes)], ["meal", (r.meals || []).join(", ")], ["time", one(r.time)], ["from", one(r.from)], ["flour", (r.flours || []).join(", ")], ["photos", (r.photos || []).join(", ")], ["updated", r.updatedAt]];
    return `---\n${head.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n")}\n---\n\n# ${one(r.name)}\n\n## ingredients\n\n${lines(r.ingredients).map(l => "- " + tidy(l)).join("\n")}\n\n## steps\n\n${steps(r.steps).map((s, i) => `${i + 1}. ${s}`).join("\n")}\n`;
  }
  // Forgiving, since a file may have been edited by hand on GitHub.
  function fromFile(text, id = "") {
    const t = String(text).replace(/\r/g, ""), [, head = "", body = t] = t.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/) || [];
    const at = Object.fromEntries(head.split("\n").map(l => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map(m => [m[1].toLowerCase(), m[2].trim()]));
    const part = name => (body.match(new RegExp(`^##\\s*${name}\\s*\\n([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, "im")) || [])[1] || "";
    const list = v => (v || "").split(",").map(x => x.trim()).filter(Boolean);
    return upgrade({
      name: one((body.match(/^#\s+(.+)$/m) || [])[1]) || id.replace(/-/g, " "), kind: at.kind === "baking" ? "baking" : "cooking", ratio: at.ratio, flourUsed: parseFloat(at.flour_used) || 0, makes: at.makes || "", meals: list(at.meal).map(m => m.toLowerCase()), time: duration(minutes(at.time)), style: at.style, from: at.from || "",
      flours: list(at.flour), photos: list(at.photos).filter(p => /^[^/\\]+$/.test(p)), ingredients: lines(part("ingredients")).map(tidy).join("\n"), steps: steps(part("steps")).join("\n"), updatedAt: at.updated || ""
    });
  }
  // A recipe's name as it is kept.
  const title = name => one(name).toLowerCase();
  // Still to be filled in: nothing to cook from yet, neither ingredients nor a photo of them.
  const empty = r => !lines(r.ingredients).length && !(r.photos || []).length;
  // The file's name: "Mormors kanelbullar" → "mormors-kanelbullar"
  const slug = name => one(name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "recipe";

  // ---- The cooking log ----
  // One file, a line for each dish and day: "- 2026-12-24 [risotto](recipes/risotto.md)". In the app it is { "2026-12-24 risotto": "risotto" }, by day and the recipe's id. The second time that day is "2026-12-24 risotto\t2", and so on.
  const nth = (items, key) => { let n = 1; while ((n > 1 ? `${key}\t${n}` : key) in items) n++; return n > 1 ? `${key}\t${n}` : key; };   // the first one that is free
  const linkTo = (id, name) => `[${one(name)}](recipes/${encodeURIComponent(id)}.md)`;
  // A line written by hand can do without the link.
  function linked(text) {
    const [, name = text, file] = text.match(/^\[(.+)\]\(recipes\/(.+)\.md\)$/) || [];
    let id = file || slug(name);
    try { id = decodeURIComponent(id); } catch (e) {}
    return { id, name: one(name) };
  }
  const toLog = items => `# cooked\n\n${Object.entries(items).map(([key, name]) => ({ day: key.slice(0, 10), id: key.slice(11).split("\t")[0], name })).sort((a, b) => b.day.localeCompare(a.day)).map(c => `- ${c.day} ${linkTo(c.id, c.name)}\n`).join("")}`;
  function fromLog(text) {
    const items = {};
    for (const l of String(text).split(/\r?\n/)) {
      const [, day, rest] = l.match(/^\s*[-*]\s+(\d{4}-\d\d-\d\d)[\s:,]+(.+?)\s*$/) || [];
      if (day) { const { id, name } = linked(rest); items[nth(items, `${day} ${id}`)] = name; }
    }
    return items;
  }

  // ---- Cookbooks ----
  // One file, a heading for each cookbook and a line for each recipe in it. In the app it is { "weeknights": "weeknights", "weeknights\tdal": "dal" }: the book, and the book with the recipe's id.
  function toBooks(items) {
    const books = new Map();
    for (const [key, name] of Object.entries(items)) {
      const [book, id] = key.split("\t");
      if (!books.has(book)) books.set(book, []);
      if (id) books.get(book).push(`- ${linkTo(id, name)}\n`);
    }
    return `# cookbooks\n${[...books].map(([book, lines]) => `\n## ${book}\n\n${lines.join("")}`).join("")}`;
  }
  function fromBooks(text) {
    const items = {};
    let book = "";
    for (const l of String(text).split(/\r?\n/)) {
      const [, head] = l.match(/^##\s+(.+?)\s*$/) || [], [, rest] = l.match(/^\s*[-*]\s+(.+?)\s*$/) || [];
      if (head) { book = title(head); items[book] = book; }
      else if (rest && book) { const { id, name } = linked(rest); items[`${book}\t${id}`] = name; }
    }
    return items;
  }

  // ---- Plans ----
  // One file, a heading for each week, occasion or list of your own ("list: party"), a line for each dish in it, what you added to its shopping list, and what was bought for it.
  // In the app every line is a key, so that two devices can each add theirs: "plan", "plan\tdish\tslot\tid", "plan\ttimes\tslot\tid\t2", "plan\tdone\tslot\tid\tday", "plan\titem\t2 l milk" and "plan\tbought\tingredient\tamount".
  // The slot is "monday dinner", or empty for an occasion. The day is when the dish was cooked.
  const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], MEALS = ["breakfast", "lunch", "dinner"];
  const SLOT = `(?:${DAYS.join("|")}|\\d{4}-\\d\\d-\\d\\d) (?:${MEALS.join("|")})`;
  const inOrder = slot => { const [day, meal] = slot.split(" "), n = DAYS.indexOf(day); return (n < 0 ? day : n) + " " + MEALS.indexOf(meal); };
  // [{ name, dishes: [{ slot, id, name, times, done }], own, bought }], where times is how many times the recipe, done is the days it was cooked, own the lines you added and bought is { ingredient: [amounts] }.
  function plans(items) {
    const all = new Map(), rows = Object.entries(items).map(([key, name]) => ({ key: key.split("\t"), name }));
    for (const { key: [plan, what, slot, id], name } of rows) {
      if (!all.has(plan)) all.set(plan, { name: plan, dishes: [], own: [], bought: {} });
      if (what === "dish") all.get(plan).dishes.push({ slot, id, name, times: 1, done: [] });
      if (what === "item") all.get(plan).own.push(slot);
    }
    for (const { key: [plan, what, a, b, day] } of rows) {
      const dish = what === "times" && all.get(plan).dishes.find(d => d.slot === a && d.id === b);
      if (dish) dish.times = Number(day);
      if (what === "done") all.get(plan).dishes.find(d => d.slot === a && d.id === b)?.done.push(day);
      if (what === "bought") (all.get(plan).bought[a] ||= []).push(b);
    }
    for (const p of all.values()) p.dishes.sort((a, b) => inOrder(a.slot) < inOrder(b.slot) ? -1 : inOrder(a.slot) > inOrder(b.slot) ? 1 : 0);
    return [...all.values()];
  }
  const toPlans = items => `# plans\n${plans(items).map(({ name, dishes, own, bought }) => {
    const got = Object.entries(bought).flatMap(([key, amounts]) => amounts.map(a => `- ${key}${a && ": " + a}\n`)).join("");
    return `\n## ${name}\n\n${dishes.map(d => `- [${d.done.length ? "x" : " "}] ${d.slot && d.slot + ": "}${d.times === 1 ? "" : d.times + " × "}${linkTo(d.id, d.name)}${d.done.map(day => " " + day).join("")}\n`).join("")}${own.length ? `\n### to buy\n\n${own.map(l => `- ${l}\n`).join("")}` : ""}${got && `\n### bought\n\n${got}`}`;
  }).join("")}`;
  function fromPlans(text) {
    const items = {};
    let plan = "", part = "";
    for (const l of String(text).split(/\r?\n/)) {
      const [, head] = l.match(/^##\s+(.+?)\s*$/) || [], [, rest] = l.match(/^\s*[-*]\s+(?:\[[ x]\]\s+)?(.+?)\s*$/i) || [];
      if (head) { plan = title(head); part = ""; items[plan] = plan; }
      else if (/^###\s/.test(l)) part = title(l.slice(3));
      else if (rest && plan && part === "to buy") { const own = line(rest); items[`${plan}\titem\t${tidy(own)}`] = own.name; }
      else if (rest && plan && part === "bought") { const [, key, amount = ""] = rest.match(/^(.+?)(?:: (\d.*))?$/); items[`${plan}\tbought\t${key}\t${amount}`] = key; }
      else if (rest && plan) {
        const [, slot = "", times, dish, days] = rest.match(new RegExp(`^(?:(${SLOT}):\\s*)?(?:(\\d+(?:\\.5)?|½)\\s*[×x]\\s+)?(.+?)((?:\\s+\\d{4}-\\d\\d-\\d\\d)*)$`, "i")), { id, name } = linked(dish), key = `${slot.toLowerCase()}\t${id}`;
        items[`${plan}\tdish\t${key}`] = name;
        const many = times === "½" ? .5 : Number(times);
        if (many && many !== 1) items[`${plan}\ttimes\t${key}\t${many}`] = name;
        for (const day of days.trim().split(/\s+/).filter(Boolean)) items[`${plan}\tdone\t${key}\t${day}`] = name;
      }
    }
    return items;
  }

  // Where a recipe is from: { url, site } for a web address, otherwise null.
  function link(from) {
    const t = one(from);
    if (!/^https?:\/\/\S+$|^(www\.)?[\w-]+(\.[\w-]+)+\/\S+$|^www\.\S+$/i.test(t)) return null;
    try {
      const url = new URL(/^https?:/i.test(t) ? t : "https://" + t), site = url.hostname.replace(/^(www|m)\./, "");
      return { url: url.href, site, video: site === "youtube.com" || site === "youtu.be" };
    } catch (e) { return null; }
  }

  return { line, lines, read, reratio, upgrade, steps, makes, minutes, duration, count, percent, amount, tidy, nameFirst, work, weigh, toFile, fromFile, nth, toLog, fromLog, toBooks, fromBooks, DAYS, MEALS, plans, toPlans, fromPlans, title, empty, slug, link };
})();
if (typeof module !== "undefined") module.exports = Format;

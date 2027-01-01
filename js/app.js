// The screens: home, the cooking log, the recipes, their lists and the cookbooks, the meal planner and its shopping lists, a recipe, settings, customize, sync, versions and sources.
(() => {
  const app = document.getElementById("app"), toastAt = document.getElementById("toast"), VERSION = "0.33.0";
  // GitHub's link for a new token named Rasoi: files read and write, never expires. The repository has to be picked by hand.
  const TOKEN_URL = "https://github.com/settings/personal-access-tokens/new?name=Rasoi&description=Keeps+your+recipes+in+your+private+repository&expires_in=none&contents=write";
  const $ = q => app.querySelector(q), $$ = q => app.querySelectorAll(q);
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const when = date => new Date(date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  // js/theme.js adds the app's name, which goes home, and the sun to every header. The way back is here only when it leads somewhere else.
  const top = (back = "", to, more = "") => `<header class="top">${back ? `<a href="${to}">‹ ${back}</a>` : ""}${more}</header>`;
  const to = (screen, id) => `#${screen}-${encodeURIComponent(id)}`;

  // ---- Home: the way to each part of the kitchen ----
  // Laid out like the other apps: the name a third of the way down, and settings in a corner. The four parts weigh the same.
  function home() {
    const all = Store.all(), empty = all.filter(Format.empty).length, part = (to, name, note) => `<li><a class="part" href="#${to}"><b>${name}</b><small>${note}</small></a></li>`;
    app.innerHTML = `<header class="top"></header>
      <div class="home">${Store.trouble() ? `<a class="trouble" href="#sync">Your recipes aren't being saved to GitHub. See why</a>` : ""}
        <h1>rasoi <small>kitchen</small></h1><p>what's cooking at home?</p>
        <nav aria-label="kitchen"><ul>${part("log", "cooking log", esc(lately()))}${part("recipes", "recipes", all.length ? `${all.length} saved${empty ? `, ${empty} to fill in` : ""}` : "add your first one")}${part("planner", "meal planner", esc(ahead()))}${part("shopping", "shopping list", esc(toBuy()))}</ul></nav></div>
      <div class="foot"></div>`;
  }
  // What was cooked last, for the menu: "dal, yesterday".
  function lately() {
    const log = Store.cooked(), last = log.filter(c => c.day === log[0].day).map(called);
    return log.length ? `${last.slice(0, 2).join(", ")}${last.length > 2 ? ` and ${last.length - 2} more` : ""}, ${dayName(log[0].day)}` : "what did you cook?";
  }
  // What's planned, and what is still to buy for it.
  function ahead() {
    const left = plansAhead().flatMap(p => p.dishes).filter(d => !d.done.length && !Plan.isItem(d.id)).length;
    return left ? `${left === 1 ? "1 dish" : left + " dishes"} to cook` : "what's for next week?";
  }
  function toBuy() {
    const lists = plansAhead(), left = new Set(lists.flatMap(p => needs(p).items.filter(i => !i.got).map(i => i.key))).size;   // what several lists share is one thing to buy
    return left ? `${left} to buy` : lists.length ? "nothing left to buy" : "what do you need?";
  }

  // ---- The recipes, laid out like Fairbairn's shelves: one box to search everything or add a title, the lists that fill themselves, and your cookbooks. ----
  // What matches the word being typed shows as tags under the box. A tapped tag stays there until it's tapped again, or the app is closed.
  // The page with every recipe has the same box, and each of the two remembers its own search, so that coming back from a recipe finds it as it was.
  const searches = { "#recipes": { text: "", chosen: [] }, "#all": { text: "", chosen: [] } };
  let wanted = searches["#recipes"];
  let cameFrom = "#recipes";   // the list a recipe was opened from
  const LISTS = { "#recipes": "recipes", "#all": "all recipes", "#uncooked": "not cooked yet", "#loose": "not in a cookbook", "#empty": "to fill in", "#log": "cooking log", "#ingredients": "ingredients" };
  const listName = () => LISTS[cameFrom] || (/^#(shop|buying)/.test(cameFrom) ? "shopping list" : planName(decodeURIComponent(cameFrom.replace(/^#(book|plan|ingredient)-/, ""))));
  const about = (r, but) => [...r.books.filter(b => b !== but), Format.duration(Format.minutes(r.time))].filter(Boolean).join(", ");
  const started = r => Store.draft(r.id) || r.from || r.steps || r.time;
  const entry = (r, to, but) => `<li><a class="row${Format.empty(r) ? " unfilled" : ""}" href="${to}"><b>${esc(r.name)}</b><small>${esc(Format.empty(r) ? (started(r) ? "started" : "to fill in") : about(r, but) || makes(r, 1))}</small></a></li>`;
  const goTo = (href, text, action) => `<a class="goto" href="${href}"><span>${esc(text)}</span><span>${action} ›</span></a>`;

  // Adding a recipe by its title alone, here and in the cooking log.
  const addTitle = name => Store.save("new", { name, kind: "cooking", ratio: "percent", flourUsed: 0, makes: "", ingredients: "", steps: "", meals: [], time: "", from: "", flours: [], photos: [] });
  // The name of a cookbook is a search, not a new recipe.
  const offer = (name, what) => bookOf(name) ? "" : `<div class="new"><p>“${esc(name)}” is new</p><button type="button" data-add>${what}</button></div>`;

  function recipes(every) {
    cameFrom = every ? "#all" : "#recipes";
    wanted = searches[cameFrom];
    app.innerHTML = `${every ? top("recipes", "#recipes") : top()}<h1 class="title">${every ? howMany(Store.all().length) : "recipes"}</h1><div id="above"></div>
      <form id="box" class="find" autocomplete="off"><input id="search" type="search" placeholder="search everything, or add" aria-label="search names, ingredients and cookbooks, or add a recipe" autocapitalize="off" autocorrect="off" enterkeyhint="search" value="${esc(wanted.text)}"><button type="button" id="cancel" hidden>cancel</button></form>
      <div id="tags" role="group" aria-label="tags"></div><p class="message" id="said" role="alert"></p>
      <p class="count" id="count" role="status"></p><div id="list"></div><div id="newbook"></div>`;
    const field = $("#search"), say = html => { $("#said").innerHTML = html; };
    field.oninput = () => { wanted.text = field.value; say(""); list(); };
    $("#box").onsubmit = e => { e.preventDefault(); field.blur(); };
    // As in Fairbairn, tapping the box makes the page a search: the box moves to the top, with what fits right under it, until "cancel".
    field.onfocus = () => { finding(); scrollTo(0, 0); };
    field.onblur = () => setTimeout(() => { if (field.isConnected) finding(); }, 200);   // a moment later, so that nothing moves under the finger
    const cancel = () => { Object.assign(wanted, { text: field.value = "", chosen: [] }); say(""); field.blur(); list(); };
    $("#cancel").onclick = cancel;
    field.onkeydown = e => { if (e.key === "Escape") { e.preventDefault(); cancel(); } };
    // A tapped match takes the place of what was typed, and the box keeps the cursor for the next word.
    $("#tags").onclick = e => {
      const { tag, chosen } = e.target.closest("button")?.dataset || {};
      if (tag === undefined) return;
      if (chosen) wanted.chosen = wanted.chosen.filter(k => k !== tag);
      else { wanted.chosen.push(tag); wanted.text = field.value = ""; field.focus({ preventScroll: true }); }
      list();
    };
    $("#list").onclick = e => {
      const name = Format.title(wanted.text);
      if (!e.target.closest("[data-add]")) return;
      let id;
      try { id = addTitle(name); }
      catch (e) { return say("This browser is out of room, so it couldn't be added."); }
      Object.assign(wanted, { text: "", chosen: [] });
      quietly();
      // Straight on to the rest of it, in the same tap, so that an iPhone keeps its keyboard open. Its title is saved already.
      history.pushState(null, "", to("edit", id));
      route();
      $("#ingredients").focus({ preventScroll: true });
    };
    if (!every) plusBook();
    list();
  }
  const searching = () => !!wanted.text.trim() || wanted.chosen.length > 0;
  function finding() {
    const on = searching() || document.activeElement === $("#search");
    app.classList.toggle("finding", on);
    $("#cancel").hidden = !on;
  }
  // Everything around the box is drawn on its own, so that neither typing nor a sync disturbs what is being typed.
  function list() {
    const all = Store.all(), draft = Store.draft("new");
    $("#above").innerHTML = `${draft ? goTo("#new", draft.name.trim() || "your recipe", "carry on") : ""}`;
    // A tag that no recipe has any more would hide everything.
    wanted.chosen = wanted.chosen.filter(k => Find.nameOf(all, k));
    const { found, tags } = Find.search(all, wanted), name = Format.title(wanted.text), twin = name && all.find(r => r.name.toLowerCase() === name);
    $("#tags").innerHTML = wanted.chosen.map(k => { const n = esc(Find.nameOf(all, k)); return `<button type="button" class="on" data-tag="${esc(k)}" data-chosen="1" aria-label="remove ${n}">${n} <span aria-hidden="true">×</span></button>`; }).join("")
      + tags.map(t => `<button type="button" data-tag="${esc(t.key)}">${esc(t.name)}</button>`).join("");
    const every = wanted === searches["#all"];
    finding();
    if (every) $(".title").textContent = howMany(all.length);
    $("#count").textContent = searching() && all.length ? `${found.length} of ${all.length}` : "";
    $("#newbook").hidden = searching() || !all.length;
    if (!searching() && all.length && !every) { $("#list").innerHTML = overview(all); return; }
    $("#list").innerHTML = (found.length ? `<ul class="rows">${found.map(r => entry(r, to("recipe", r.id))).join("")}</ul>` : "")
      + (!name ? "" : !twin ? `<button type="button" class="plus" data-add>+ add “${esc(name)}” as a new recipe</button>` : found.includes(twin) ? "" : `<p class="hint">You already have <a href="${to("recipe", twin.id)}">${esc(twin.name)}</a>.</p>`)
      + (all.length || name ? "" : `<p class="lead">Your recipes gather here. Type the title of one you know by heart, and fill it in later.</p>`);
  }
  const howMany = n => n === 1 ? "1 recipe" : `${n} recipes`;
  const uncooked = all => { const cooked = new Set(Store.cooked().map(c => c.id)); return all.filter(r => !cooked.has(r.id)); };
  const loose = all => all.filter(r => !r.books.length);
  function overview(all) {
    const empty = all.filter(Format.empty), fresh = uncooked(all).length, books = Store.books(), out = loose(all);
    const shelf = (href, name, note = "") => `<li><a class="row" href="${href}"><b>${esc(name)}</b>${note ? `<small>${esc(note)}</small>` : ""}</a></li>`;
    const quick = (href, name, n) => n ? `<li><a href="${href}"><span>${name}</span><span>${n}</span></a></li>` : "";
    return `<ul class="quick">${quick("#all", "all recipes", all.length)}${quick("#empty", "to fill in", empty.length)}${quick("#uncooked", "not cooked yet", fresh)}${quick("#loose", "not in a cookbook", books.length && out.length)}${quick("#ingredients", "ingredients", everything().length)}</ul>
      <h2 class="yours">your cookbooks</h2><ul class="rows">${books.map(b => shelf(to("book", b.name), b.name, howMany(b.ids.length))).join("")}</ul>`;
  }
  // The line that makes a new cookbook. It opens straight on choosing its recipes. The name of one you have opens that one.
  function plusBook() {
    const at = $("#newbook");
    at.innerHTML = `<button type="button" class="plus">+ new cookbook</button>`;
    at.querySelector("button").onclick = () => {
      at.innerHTML = `<form autocomplete="off"><input id="bookname" placeholder="name the cookbook" aria-label="name the cookbook" autocapitalize="off" enterkeyhint="done"><p class="message" role="alert"></p></form>`;
      const field = $("#bookname"), done = () => {
        const name = Format.title(field.value);
        if (!name) return plusBook();
        try { Store.shelve(name); location.hash = to("choose", name); } catch (err) { at.querySelector(".message").textContent = "This browser is out of room, so it couldn't be made."; }
      };
      field.focus();
      at.querySelector("form").onsubmit = e => { e.preventDefault(); done(); };
      field.onkeydown = e => { if (e.key === "Escape") plusBook(); };
      // Closing the keyboard is enough too, but not leaving by a link, or for another app.
      field.onblur = () => setTimeout(() => { if (field.isConnected && document.hasFocus() && document.activeElement !== field) done(); }, 200);
    };
  }

  // A list of recipes on a page of its own.
  function listed(hash, title, recipes, none, screen = "recipe") {
    cameFrom = hash;
    app.innerHTML = `${top("recipes", "#recipes")}<h1 class="title">${title}</h1>${recipes.length ? `<ul class="rows">${recipes.map(r => entry(r, to(screen, r.id))).join("")}</ul>` : `<p class="lead">${none}</p>`}`;
  }
  const notCooked = () => listed("#uncooked", "not cooked yet", uncooked(Store.all()), "You've cooked them all.");
  const notInBook = () => listed("#loose", "not in a cookbook", loose(Store.all()), "Every recipe is in a cookbook.");
  const toFill = () => listed("#empty", "to fill in", Store.all().filter(Format.empty), "Nothing to fill in. A recipe you add by its title waits here.", "edit");

  // ---- The ingredients: everything in your recipes and on your lists, under its category. ----
  function everything() {
    const all = new Map(), put = (name, recipe) => { const key = Find.same(name), i = all.get(key) || { key, name, recipes: [] }; if (recipe && !i.recipes.includes(recipe)) i.recipes.push(recipe); all.set(key, i); };
    for (const r of Store.all()) for (const l of Format.read(r)) if (!Find.isWater(l.name)) put(l.name, r);
    for (const p of plansAhead()) for (const i of needs(p).items) put(i.name);
    return [...all.values()].sort((a, b) => a.name.localeCompare(b.name));
  }
  let shelfFrom = ["recipes", "#recipes"];   // the ingredients are opened from the recipes, or from a shopping list
  function ingredients() {
    const all = everything();
    if (!cameFrom.startsWith("#ingredient")) shelfFrom = [listName(), cameFrom];
    cameFrom = "#ingredients";
    app.innerHTML = `${top(esc(shelfFrom[0]), shelfFrom[1])}<h1 class="title">${all.length} ingredients</h1><form id="box" class="find" autocomplete="off"><input id="search" type="search" placeholder="search ingredients" aria-label="search ingredients" autocapitalize="off"></form><div id="list"></div>`;
    const show = () => { const t = Find.plain(Format.title($("#search").value)); $("#list").innerHTML = Aisles.group(all.filter(i => Find.plain(i.name).includes(t)), Store.aisles()).map(g => `<h2>${esc(g.aisle)}</h2><ul class="quick close">${g.items.map(i => `<li><a href="${to("ingredient", i.key)}"><span>${esc(i.name)}</span><span>${i.recipes.length || ""}</span></a></li>`).join("")}</ul>`).join(""); };
    $("#search").oninput = show;
    $("#box").onsubmit = e => { e.preventDefault(); $("#search").blur(); };
    show();
  }
  function ingredient(key) {
    const i = everything().find(i => i.key === key);
    if (!i) return location.replace("#ingredients");
    cameFrom = to("ingredient", key);
    const now = Aisles.group([i], Store.aisles())[0].aisle, usual = Aisles.guess(i.name), SAY = { pcs: "pieces", clove: "cloves", slice: "slices", tin: "tins", bunch: "bunches", handful: "handfuls", pinch: "pinches" };
    const units = Aisles.units(i.name).map(u => SAY[u] || u).join(", ").replace(/, ([^,]+)$/, " or $1");
    app.innerHTML = `${top("ingredients", "#ingredients")}<h1 class="title">${esc(i.name)}</h1><p class="count close">usually in ${units}</p>
      <h2>category</h2><div class="tabs">${Aisles.NAMES.map(a => `<button type="button" data-aisle="${esc(a)}" aria-pressed="${a === now}">${esc(a)}</button>`).join("")}</div><p class="message" id="said" role="alert"></p>
      ${i.recipes.length ? `<h2>in</h2><ul class="rows">${i.recipes.map(r => entry(r, to("recipe", r.id))).join("")}</ul>` : ""}`;
    app.onclick = e => {
      const b = e.target.closest("[data-aisle]");
      if (!b) return;
      const { aisle } = b.dataset;
      try { Store.aisle(key, aisle === usual ? "" : aisle); } catch (err) { $("#said").textContent = "This browser is out of room, so it couldn't be moved."; return; }
      for (const x of $$("[data-aisle]")) x.setAttribute("aria-pressed", x === b);
      soon();
    };
  }

  // ---- The usual units of what is being typed ----
  // Shows once there is a number without a unit. A number on its own means pieces, so for what is counted that one is already chosen.
  function unitsFor(text) {
    const l = Format.line(text), units = l && l.q != null && !l.unit ? Aisles.units(l.name) : [];
    return units.length > 1 || units.length && units[0] !== "pcs" ? `<span class="units" role="group" aria-label="unit for ${esc(l.name)}">${units.map(u => `<button type="button" data-unit="${u}" aria-pressed="${u === "pcs"}">${u}</button>`).join("")}</span>` : "";
  }
  // The ingredients that match the name being typed, without those that are there already, by their keys. None once it is a whole name with its amount.
  function fitting(text, have) {
    const l = Format.line(text), typed = l && Find.same(l.name);
    const fits = l ? Aisles.matches(l.name, everything().map(i => i.name).filter(n => !/\d/.test(n)), 12).filter(n => !have.includes(Find.same(n))).slice(0, 6) : [];
    return l && l.q != null && fits.some(n => Find.same(n) === typed) ? "" : fits.map(n => `<button type="button" data-add="${esc(n)}">${esc(n)}</button>`).join("");
  }
  // The same line with this name instead of what was typed of it. After the name comes its amount, if there isn't one yet.
  function withName(text, name) {
    const l = Format.line(text), at = text.toLowerCase().lastIndexOf(l.name), next = at < 0 ? Format.tidy({ ...l, name }) : text.slice(0, at) + name + text.slice(at + l.name.length);
    return next.trimEnd() + (l.q == null && !l.note ? " " : "");
  }
  // The same line with the unit after its number.
  const withUnit = (text, one) => { const { q } = Format.line(text), unit = ["g", "ml"].includes(one) ? one : Format.amount(q, one).split(" ").at(-1), [, what, note] = text.match(/^(.*?)(\s*(?:,(?!\d).*)?)$/s), back = /[\d½¼¾⅓⅔⅛]$/.test(what); return (back ? `${what} ${unit}` : what.replace(/^([\d.,\/½¼¾⅓⅔⅛ –-]*[\d½¼¾⅓⅔⅛])/, `$1 ${unit}`)) + note; };

  // ---- A cookbook ----
  const bookOf = name => Store.books().find(b => b.name === name);
  function book(name) {
    const b = bookOf(name);
    if (!b) return location.replace("#recipes");
    const recipes = Store.all().filter(r => b.ids.includes(r.id));
    cameFrom = to("book", name);
    app.innerHTML = `${top("recipes", "#recipes", EDIT)}${named(name, "cookbook")}
      <div class="count between"><span>${howMany(recipes.length)}</span><a href="${to("choose", name)}">choose recipes</a></div>
      ${recipes.length ? `<ul class="rows">${recipes.map(r => entry(r, to("recipe", r.id), name)).join("")}</ul>` : `<p class="lead">Nothing in this cookbook yet.</p>`}`;
    manage(name, { list: "books", what: "cookbook", screen: "book", taken: bookOf, home: "#recipes" });
  }
  // The name of a cookbook, a plan or a list of your own. "edit" at the top turns it into a line to type on, with what removes it under it.
  const EDIT = `<span class="acts"><button type="button" id="manage">edit</button></span>`;
  // typed: the name to change, when it isn't what the title says. dates: what else can be changed.
  const named = (name, what, { note = ", keep its recipes", typed = name, dates = "" } = {}) => `<h1 class="title" id="name">${esc(name)}</h1>
      <form id="managing" autocomplete="off" hidden><input id="rename" aria-label="name of the ${what}" autocapitalize="off" enterkeyhint="done" value="${esc(typed)}" placeholder="${esc(name)}"><p class="message" role="alert"></p>${dates}<button type="button" id="unbook">remove ${what}${note}</button></form>`;
  // keyOf: what it is kept under with this name, or "" when something is missing. rename: does it. shown: the name without what isn't shown of it.
  function manage(name, { list, what, screen, taken, home, shown = name, blank = false, keyOf = typed => typed, rename = Store.rename }) {
    const form = $("#managing"), say = text => { form.querySelector(".message").textContent = text; };
    const save = () => {
      const typed = Format.title($("#rename").value), next = keyOf(typed);
      if (!typed && !blank) return $("#rename").focus();
      if (!next) return say("Tap the day it's for, or the first and the last.");
      if (next === name) return route();
      if (taken(next)) return say(typed ? `You already have a ${what} called ${typed}.` : "You already have a plan for those days.");
      try { rename(list, name, next); } catch (err) { return say("This browser is out of room, so it couldn't be changed."); }
      quietly();
      location.replace(to(screen, next));
    };
    form.onsubmit = e => { e.preventDefault(); save(); };
    $("#manage").onclick = () => {
      if (!form.hidden) return save();
      form.hidden = false;
      $("#name").hidden = true;
      $("#manage").textContent = "done";
      app.classList.add("naming");
      $("#rename").focus();
    };
    $("#unbook").onclick = () => {
      const undo = Store.removeNamed(list, name);
      location.replace(home);
      toast(`${shown} removed`, () => { undo(); route(); quietly(); }, quietly);
    };
  }
  // Every recipe with a tick for those in the cookbook, or in a plan. A tap is kept at once, and sent when you leave the page.
  let unsent = false;
  function choose(name) {
    if (!bookOf(name)) return location.replace("#recipes");
    unsent = true;   // the cookbook itself may be new
    const set = (r, on) => Store.shelve(name, r.id, r.name, on);
    picker({ title: "choose recipes", from: esc(name), back: to("book", name), count: howMany, what: "recipe", chosen: () => bookOf(name).ids, set, add: adding(set) });
  }
  // Adding a title that is new where recipes are being chosen: it's ticked there at once. unset: what undo does, when that differs.
  const adding = (set, unset = set) => title => {
    const id = addTitle(title), r = { id, name: title };
    set(r, true);
    toast(`${title} added`, () => { unset(r, false); if (Store.get(id)) Store.remove(id); route(); quietly(); }, () => {});
  };
  // add: what to do with a title that is new. what: what the box says it adds.
  function picker({ title, from, back, ...how }) {
    app.innerHTML = `${top(from, back)}<h1 class="title">${esc(title)}</h1><div id="picking"></div>`;
    picking($("#picking"), { ...how, back });
  }
  // just: what to do with a title that is a plain item, where those can be chosen.
  // count: says how many are ticked, above the list, with "done" beside it.
  function picking(at, { chosen, set, add, just, count, back, what = "dish" }) {
    at.innerHTML = `<form id="box" autocomplete="off"><input id="pick" type="search" placeholder="search, or add a ${what}" aria-label="search your recipes, or add a ${what}" autocapitalize="off" autocorrect="off" enterkeyhint="search"></form>
      ${count ? `<p class="count between"><span id="chosen" role="status"></span><a href="${back}">done</a></p>` : ""}<p class="message" id="said" role="alert"></p><ul id="ticks"></ul>`;
    const tally = () => { if (count) $("#chosen").textContent = count(chosen().length); };
    const field = $("#pick"), full = () => { $("#said").textContent = "This browser is out of room, so it couldn't be changed."; };
    const show = () => {
      tally();
      const ids = chosen(), all = Store.all(), { found } = Find.search(all, { text: field.value }), name = Format.title(field.value);
      $("#ticks").innerHTML = (found.map(r => `<li><button type="button" class="tick" role="checkbox" aria-checked="${ids.includes(r.id)}" data-id="${esc(r.id)}"><i aria-hidden="true"></i><span>${esc(r.name)}</span></button></li>`).join("") || (name ? "" : `<li class="lead">Type the title of a ${what} to add it.</li>`))
        + (name && !all.some(r => r.name.toLowerCase() === name) ? `<li><button type="button" class="plus" data-add>+ add “${esc(name)}” as a new recipe</button></li>${just ? `<li><button type="button" class="plus" data-just>+ just ${esc(name)}, nothing to cook</button></li>` : ""}` : "");
    };
    field.oninput = show;
    $("#box").onsubmit = e => { e.preventDefault(); field.blur(); };
    $("#ticks").onclick = e => {
      const b = e.target.closest("button");
      if (!b) return;
      if ("add" in b.dataset || "just" in b.dataset) {
        try { ("add" in b.dataset ? add : just)(Format.title(field.value)); } catch (err) { return full(); }
        field.value = "";
        if (count) field.focus({ preventScroll: true });   // so that several can be added in a row
        return show();
      }
      const on = b.getAttribute("aria-checked") !== "true";
      try { set(Store.get(b.dataset.id), on); } catch (err) { return full(); }
      b.setAttribute("aria-checked", on);
      tally();
      unsent = true;
    };
    show();
  }

  // ---- The meal planner: next week, Monday to Saturday, or the days you pick. ----
  const LIST = "list: ", isList = name => name.startsWith(LIST);   // a shopping list of your own, without dishes
  const blank = name => ({ name, people: 0, dishes: [], own: [], bought: {}, settled: {} }), isPlan = name => Store.plans().some(p => p.name === name), planOf = name => Store.plans().find(p => p.name === name) || blank(name);
  // The plans for the same days. The one without a name comes first, since that is the one still being set up.
  const sameDays = ({ from, to }) => Store.plans().filter(p => { const r = Plan.range(p.name); return r && r.from === from && r.to === to; }).sort((a, b) => !!Plan.range(a.name).called - !!Plan.range(b.name).called);
  // This week (0) or next week (1), also when it has a name of its own.
  const weekOf = ahead => { const name = Plan.week(dayOf(), ahead); return sameDays(Plan.range(name))[0] || blank(name); };
  const inWords = (day, how) => new Date(day + "T12:00").toLocaleDateString("en-GB", how).toLowerCase();
  const short = day => inWords(day, { day: "numeric", month: "short" }), weekday = day => inWords(day, { weekday: "long" });
  const span = (from, to) => to <= from ? short(from) : `${from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) : short(from)} to ${short(to)}`;
  // What a plan is called when you haven't named it, and what it's called.
  const daysName = ({ from, to, week }) => { const n = week ? [0, 1].find(n => Plan.range(Plan.week(dayOf(), n)).from === from) : undefined; return n === undefined ? span(from, to) : ["this week", "next week"][n]; };
  const planName = name => { const r = Plan.range(name); return r ? r.called || daysName(r) : isList(name) ? name.slice(LIST.length) : name; };
  // The plans that still matter: until the day after their last one, and then they are only in the file. Those from before plans had dates wait for theirs.
  const undated = () => Store.plans().filter(p => !Plan.range(p.name) && !isList(p.name));
  const coming = () => Store.plans().filter(p => Plan.range(p.name)?.to >= dayOf(1)).sort((a, b) => a.name.replace("week of ", "") < b.name.replace("week of ", "") ? -1 : 1);
  const plansAhead = () => [...[...coming(), ...undated()].filter(p => p.dishes.length || p.own.length), ...Store.plans().filter(p => isList(p.name))];
  const dishCount = n => n === 1 ? "1 dish" : `${n} dishes`;
  const dishesIn = p => { const n = p.dishes.length, done = p.dishes.filter(d => d.done.length).length; return !n ? "nothing planned yet" : dishCount(n) + (done ? `, ${done} done` : ""); };
  const line = (href, name, note) => `<li><a class="row" href="${href}"><b>${esc(name)}</b><small>${esc(note)}</small></a></li>`;

  function planner() {
    if (Plan.days(opened.plan).length < 2) opened.plan = "";   // one day opens on its shopping list
    const next = weekOf(1), all = [...coming().filter(p => p.name !== next.name && (p.dishes.length || p.own.length || !Plan.range(p.name).week || Plan.range(p.name).called)), next].sort((a, b) => Plan.range(a.name).from < Plan.range(b.name).from ? -1 : 1);
    const row = p => { const r = Plan.range(p.name); return line(to("plan", p.name), planName(p.name), (r.called ? daysName(r) + ", " : "") + dishesIn(p)); };
    app.innerHTML = `${top()}<h1 class="title">meal planner</h1><ul class="rows shelves">${all.map(row).join("")}${undated().map(p => line(to("plan", p.name), p.name, "pick its days")).join("")}</ul><a class="plus" href="#occasion">+ plan an occasion</a><div id="newplan"></div>`;
    plusDays();
  }
  // A new occasion: its name and its day. Then come the dishes.
  function occasion() {
    app.innerHTML = `${top("meal planner", "#planner")}<form id="starting" autocomplete="off"><input id="rename" aria-label="name of the occasion" placeholder="what's the occasion?" autocapitalize="off" enterkeyhint="done"><div id="calendar"></div><p class="message" role="alert"></p><button id="planit" disabled>tap its day</button></form>`;
    let day = "";
    const go = $("#planit"), say = text => { $(".message").textContent = text; };
    calendar($("#calendar"), {}, d => { day = d.from; go.disabled = false; go.textContent = "choose the dishes ›"; say(""); }, true);
    $("#rename").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } };
    $("#starting").onsubmit = e => {
      e.preventDefault();
      const typed = Format.title($("#rename").value), name = Plan.heading(day, day, typed);
      if (isPlan(name)) return say(typed ? `You already have a plan called ${typed} that day.` : "You already have a plan for that day, so give this one a name.");
      try { Store.host(name, 4); } catch (err) { return say("This browser is out of room, so it couldn't be made."); }
      soon();
      location.replace(to("plan", name));
    };
    $("#rename").focus();
  }
  // The line that makes a plan for other days. The same days again open the plan you have, or start another one if it has a name.
  function plusDays() {
    const at = $("#newplan");
    at.innerHTML = `<button type="button" class="plus">+ plan other days</button>`;
    at.querySelector("button").onclick = () => {
      at.innerHTML = `<div id="calendar"></div><p class="message" role="alert"></p><p class="count between"><button type="button" id="planit" disabled></button><button type="button" id="never">cancel</button></p>`;
      let days = {};
      const go = $("#planit"), say = () => { go.disabled = !days.from; go.textContent = days.from ? `plan ${span(days.from, days.to)}` : "tap a day, or the first and the last"; };
      calendar($("#calendar"), days, picked => { days = picked; say(); });
      say();
      $("#never").onclick = plusDays;
      go.onclick = () => {
        const name = Plan.heading(days.from, days.to);
        try { if (!isPlan(name)) Store.plan(name); } catch (err) { at.querySelector(".message").textContent = "This browser is out of room, so it couldn't be made."; return; }
        soon();
        location.hash = to("plan", name);
      };
    };
  }
  // A month to tap days in: one tap is that day, and a second, later one makes it all the days up to there. then: gets { from, to }. one: only one day.
  const LONGEST = 31;
  function calendar(at, { from = "", to = from }, then, one = false) {
    const first = [dayOf(), from || dayOf()].sort()[0], step = (month, n) => { const d = new Date(month + "-01T12:00"); d.setMonth(d.getMonth() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
    let month = (from || first).slice(0, 7), open = false;   // open: the next tap can make it longer. A plan you change starts over, so that one tap moves it.
    const draw = () => {
      const start = month + "-01", lead = (new Date(start + "T12:00").getDay() + 6) % 7, days = [];
      for (let d = start; d.startsWith(month); d = Plan.plus(d, 1)) days.push(d);
      at.innerHTML = `<div class="months"><button type="button" data-step="-1" aria-label="the month before" ${month <= first.slice(0, 7) ? "disabled" : ""}>‹</button><b aria-live="polite">${inWords(start, { month: "long", year: "numeric" })}</b><button type="button" data-step="1" aria-label="the month after">›</button></div>
        <div class="dates">${["mo", "tu", "we", "th", "fr", "sa", "su"].map(d => `<small aria-hidden="true">${d}</small>`).join("")}${days.map((d, n) => `<button type="button" data-date="${d}" ${n ? "" : `style="grid-column: ${lead + 1}"`} aria-label="${weekday(d)} ${short(d)}" aria-pressed="${!!from && d >= from && d <= to}" class="${d === from || d === to ? "end" : ""}${d === dayOf() ? " now" : ""}" ${d < first ? "disabled" : ""}>${n + 1}</button>`).join("")}</div>`;
    };
    at.onclick = e => {
      const b = e.target.closest("button"), { step: by, date } = b?.dataset || {};
      if (!b) return;
      if (by) month = step(month, Number(by));
      else {
        if (!one && open && date > from && date <= Plan.plus(from, LONGEST - 1)) { to = date; open = false; } else { from = to = date; open = true; }
        then({ from, to });
      }
      draw();
      at.querySelector(by ? `[data-step="${by}"]` : `[data-date="${date}"]`)?.focus({ preventScroll: true });
    };
    draw();
  }

  // A plan for two to seven days is a board (below). One for more days is a list of its days, each with its dishes. One day at a time opens in place, with its three meals to fill in. A plan for one day is only the meals.
  // On an iPad held sideways, or a computer, the shopping list stands beside the plan, and gives way to the recipes for one meal while a day is open.
  const roomy = matchMedia("(min-width: 60rem) and (orientation: landscape)");   // the same as in style.css
  const opened = { plan: "", day: "", meal: "", size: "" };   // meal: the one the recipes beside the plan are for. size: the dish whose number can be changed now
  let weekly = null;   // draws the open plan again, and nothing you may be typing in
  function plan(name) {
    const range = Plan.range(name), days = Plan.days(name), single = days.length === 1, party = !!range && single && planOf(name).people > 0, prep = party && planOf(name).prep;
    if (isList(name) || !isPlan(name) && !range?.week) return location.replace("#planner");
    cameFrom = shopFrom = to("plan", name);
    if (opened.plan !== name) Object.assign(opened, { plan: name, day: "", meal: "" });
    opened.size = "";
    if (single && !roomy.matches) opened.meal = "";
    const usual = range ? daysName(range) : name, when = !range ? "" : single ? weekday(range.from) + (range.called ? " " + short(range.from) : "") : range.called ? span(range.from, range.to) : "";
    app.innerHTML = `${top("meal planner", "#planner", EDIT)}<div class="beside"><div>${named(planName(name), "plan", { typed: range ? range.called : name, dates: range?.week ? "" : `<button type="button" id="dates">change the day${single ? "" : "s"}</button><div id="calendar" hidden></div>` })}${when ? `<p class="count">${when}</p>` : ""}<div id="plan"></div></div><div id="side"></div></div>`;
    let picked = range;
    manage(name, { list: "plans", what: "plan", screen: "plan", taken: isPlan, home: "#planner", shown: planName(name), blank: !!range, keyOf: typed => picked ? Plan.heading(picked.from, picked.to, typed) : "", rename: (list, old, next) => Store.replan(old, next, Plan.moved(old, next, party)) });
    $("#rename").placeholder = usual;
    $("#unbook").hidden = !isPlan(name);
    if ($("#dates")) {
      $("#dates").onclick = () => { $("#dates").hidden = true; $("#calendar").hidden = false; };
      calendar($("#calendar"), range || {}, d => { picked = d; $("#rename").placeholder = daysName(Plan.range(Plan.heading(d.from, d.to))); }, party);
    }
    // An occasion from before plans had days: it asks for them, and its dishes are kept.
    if (!range) {
      weekly = () => {};
      $("#plan").innerHTML = `<p class="lead">${esc(planOf(name).dishes.map(called).join(", ") || "Nothing planned yet.")}</p>`;
      $("#manage").click();
      $("#dates").click();
      return $("#rename").blur();
    }

    if (party) return board(name, prep ? Plan.cookingDays(name) : days, true, prep);
    if (days.length > 1 && days.length < 8) return board(name, days);

    const tick = d => `<button type="button" class="tick" role="checkbox" aria-checked="${!!d.done.length}" aria-label="${esc(called(d))}, made" data-made data-slot="${d.slot}" data-id="${esc(d.id)}"><i aria-hidden="true"></i></button>`;
    const many = d => Format.count(d.times) + "×";
    // Under a dish of the open day is how many times the recipe it is, which a tap opens to change, as on the recipe's own page.
    function size(d) {
      const r = Store.get(d.id), at = `data-slot="${d.slot}" data-id="${esc(d.id)}"`, m = Format.makes(r?.makes || ""), note = r?.makes && m.n !== 1 ? `, ${esc(makes(r, d.times))}` : "";
      return opened.size === `${d.slot}\t${d.id}` ? `<span class="size"><button type="button" data-more="" ${at} aria-label="less ${esc(called(d))}">−</button><span role="status">${many(d)}${note}</span><button type="button" data-more="1" ${at} aria-label="more ${esc(called(d))}">+</button></span>`
        : `<button type="button" class="times" data-size ${at} aria-label="${esc(called(d))}, ${many(d)}${note}, change how much">${many(d)}${note}</button>`;
    }
    const dish = (d, after = "", open = false) => `<li>${tick(d)}<div>${open || d.times === 1 ? "" : `<small>${many(d)}</small> `}${Store.get(d.id) ? `<a href="${to("recipe", d.id)}" data-slot="${d.slot}" data-id="${esc(d.id)}">${esc(called(d))}</a>` : `<span>${esc(d.name)}</span>`}${open ? size(d) : ""}</div>${after}</li>`;
    const place = slot => to("pick", `${name}\t${slot}`);
    const meals = (p, day, date) => `<div class="meals">${Format.MEALS.map(m => {
        const slot = `${day} ${m}`, mine = p.dishes.filter(d => d.slot === slot), on = roomy.matches && opened.meal === m;
        return `<div class="meal"><small>${m}</small>${mine.length ? `<ul class="planned">${mine.map(d => dish(d, `<button type="button" class="off" data-off data-slot="${slot}" data-id="${esc(d.id)}" aria-label="take ${esc(called(d))} out of ${m}">×</button>`, true)).join("")}</ul>` : ""}<a class="choose" href="${place(slot)}" data-meal="${m}" ${on ? `aria-current="true"` : ""} aria-label="choose ${weekday(date)} ${m}">${single && on ? "done" : mine.length ? "+ another dish" : "+ choose a dish"}</a></div>`;
      }).join("")}</div>`;
    function dayRow(p, { day, date }) {
      const list = p.dishes.filter(d => d.slot.startsWith(day)), open = opened.day === day, name = weekday(date);
      const said = list.map((d, n) => { const m = d.slot.split(" ")[1]; return dish(d, `<small>${n && list[n - 1].slot === d.slot ? "" : m}</small>`); }).join("");
      return `<section class="day${open ? " opened" : ""}${date === dayOf() ? " today" : ""}" data-at="${day}"><button type="button" class="which-day" data-day="${day}" aria-expanded="${open}"><b>${open ? name : name.slice(0, 3)}</b><small>${date === dayOf() ? "today" : open ? short(date) : Number(date.slice(8))}</small></button>
        ${open ? "" : `<ul class="planned">${said}</ul>`}<button type="button" class="fill" data-day="${day}" aria-label="${open ? "close" : "plan"} ${name} ${short(date)}">${open ? "done" : "+"}</button>${open ? meals(p, day, date) : ""}</section>`;
    }
    const draw = () => {
      const p = planOf(name), left = needs(p).items.filter(i => !i.got).length;
      const shop = p.dishes.length || p.own.length ? `<a class="goto" href="${to("shop", name)}"><span>shopping list</span><span>${left ? left + " to buy" : "all bought"} ›</span></a>` : "";
      // One day has its dishes first, and then their shopping list.
      $("#plan").innerHTML = single ? `${meals(p, days[0].day, days[0].date)}${shop && `<ul class="rows bag">${line(to("shop", name), "shopping list", left ? left + " to buy" : "all bought")}</ul>`}`
        : `${shop}<div class="week">${days.map(d => dayRow(p, d)).join("")}</div>`;
      if (!p.dishes.length && (single || !opened.day)) { $("#plan").insertAdjacentHTML("beforeend", `<div id="earlier"></div>`); earlier($("#earlier"), name); }
    };
    // What stands beside the plan, when there is room.
    function aside() {
      const at = $("#side");
      if (!roomy.matches) { at.innerHTML = ""; return; }
      if (!opened.meal) { at.innerHTML = `<h2>shopping list</h2><div id="list"></div>`; return listing($("#list"), name); }
      const slot = `${single ? days[0].day : opened.day} ${opened.meal}`;
      at.innerHTML = `<h2>${slotName(name, slot)}</h2><div id="picking"></div>`;
      picking($("#picking"), choosing(name, slot, draw));
    }
    weekly = () => { draw(); if ($("#left")) stock(name); };
    draw();
    aside();
    roomy.onchange = () => { if ($("#plan")) { draw(); aside(); } };
    if (opened.day) $(`[data-at="${opened.day}"]`)?.scrollIntoView({ block: "nearest" });

    app.onclick = e => {
      const link = e.target.closest("#plan .planned a"), b = e.target.closest("#plan button, #plan [data-meal]");
      // The recipe opens with the amounts for this meal.
      if (link) { const d = planOf(name).dishes.find(d => d.slot === link.dataset.slot && d.id === link.dataset.id); if (d) scaled(d.id, d.times); }
      if (!b) return;
      const { day, meal, slot, id } = b.dataset, refocus = q => $(q)?.focus({ preventScroll: true });
      if (day) {
        const open = opened.day !== day, free = open && Format.MEALS.find(m => !planOf(name).dishes.some(d => d.slot === `${day} ${m}`));
        Object.assign(opened, { day: open ? day : "", meal: open ? free || "dinner" : "", size: "" });
        draw(); aside();
        refocus(`.${b.classList[0]}[data-day="${day}"]`);
        // The day before closed above it, so it may have moved out of sight.
        const top = $(`[data-at="${day}"]`).getBoundingClientRect().top;
        if (open && top < 0) scrollTo(0, scrollY + top - 10);
        return;
      }
      // With the recipes beside it there is no page to go to.
      if (meal) { opened.meal = single && opened.meal === meal ? "" : meal; if (roomy.matches) { e.preventDefault(); draw(); aside(); refocus(`[data-meal="${meal}"]`); } return; }
      const find = () => planOf(name).dishes.find(d => d.slot === slot && d.id === id), d = find(), full = () => toast("This browser is out of room, so it couldn't be changed.", null, () => {});
      if (!d) return;
      const again = () => { if ($("#plan") && location.hash === to("plan", name)) { weekly(); if ($("#picking")) aside(); } else route(); soon(); };
      if ("size" in b.dataset || "more" in b.dataset) {
        try { if ("more" in b.dataset) Store.times(name, d, stepped(d.times, b.dataset.more)); else opened.size = `${slot}\t${id}`; } catch (err) { return full(); }
        weekly();
        if ("more" in b.dataset) soon();
        return refocus(`[data-more="${b.dataset.more ?? 1}"][data-slot="${slot}"][data-id="${CSS.escape(id)}"]`);
      }
      if ("off" in b.dataset) {
        let undo;
        try { undo = Store.plan(name, slot, id, d.name, false); } catch (err) { return full(); }
        again();
        return toast(`${called(d)} taken out`, () => { undo(); again(); }, () => {});
      }
      // A tick says it's made, and puts it in the cooking log: for the day it was planned, or today when that day is still to come.
      const on = !d.done.length, when = on ? [Plan.dayOf(name, d.slot), dayOf()].sort()[0] : d.done[0];
      let logged;
      try { logged = Store.made(name, d, when, on); } catch (err) { return full(); }
      again();
      refocus(`.tick[data-slot="${slot}"][data-id="${CSS.escape(id)}"]`);
      if (logged) toast(on ? `${called(d)} logged for ${dayName(when)}` : `${called(d)} taken off ${dayName(when)}`, () => { const now = find(); if (now) Store.made(name, now, when, !on); again(); }, () => {});
    };
  }
  // ---- The board: dishes down, days across, and a dot for each day a dish is for. ----
  // A tap puts a dish on a day or takes it off, and a swipe along the row does several. From the day itself, a tap on a planned dish first says it's made.
  // A dish keeps its place while the board is open, also when its last day is taken off. One that was added and has no day yet waits here until the app is closed.
  // Here opened.day is the day that stands out, opened.meal the meal that gets a dish, and opened.size the dish that can be changed.
  // An occasion is a board too, with one row of dishes, how many people come, and with prep the two days before it. There a dish is made once, so a tap moves it to that day, and how much of it follows the people until you set it. Without prep it is only its dishes, and from the day itself a tick for each.
  const waiting = {};
  function board(name, days, party = false, prep = false) {
    const at = $("#plan"), today = dayOf(), day0 = days.find(d => d.date === today)?.day, dateOf = day => days.find(d => d.day === day).date;
    const rows = waiting[name] || [], keyOf = r => `${r.meal}\t${r.id}`, rowOf = key => rows.find(r => keyOf(r) === key), planned = r => Object.values(r.on);
    let paint = null, swiped = false;
    const MEALS = party ? ["dinner"] : Format.MEALS, label = meal => party ? "dishes" : meal, own = r => party ? r.set : r.times !== 1;
    if (party && !prep) opened.day = "";
    Object.assign(opened, { meal: party && !planOf(name).dishes.length ? "dinner" : "", size: "" });
    const full = () => toast("This browser is out of room, so it couldn't be changed.", null, () => {});
    // on: the dishes of the row by day.
    function read() {
      const found = new Map();
      for (const d of planOf(name).dishes) {
        const [day, meal] = d.slot.split(" "), key = `${meal}\t${d.id}`;
        if (!found.has(key)) found.set(key, { meal, id: d.id, name: d.name, times: d.times, set: d.set, on: {} });
        found.get(key).on[day] = d;
      }
      for (const r of rows) { const now = found.get(keyOf(r)); found.delete(keyOf(r)); if (now) Object.assign(r, now, { added: false }); else r.on = {}; }
      rows.push(...found.values());
      waiting[name] = rows.filter(r => r.added);
    }
    const many = r => { const all = [...new Set(planned(r).map(d => d.times))].sort((a, b) => a - b); return (all.length > 1 ? `${Format.count(all[0])}–${Format.count(all.at(-1))}` : Format.count(r.times)) + "×"; };
    const ahead = () => days.filter(d => d.date >= today);
    const dot = (r, { day, date }) => {
      const d = r.on[day], made = !!d?.done.length;
      return `<button type="button" class="dot${d ? " on" : ""}${made ? " did" : ""}${day === day0 ? " now" : date < today ? " gone" : ""}${opened.day && opened.day !== day ? " dim" : ""}" data-key="${esc(keyOf(r))}" data-on="${day}" aria-pressed="${!!d}" aria-label="${esc(called(r))}, ${weekday(date)}${made ? ", made" : ""}"><i></i></button>`;
    };
    function change(r) {
      const recipe = Store.get(r.id), m = Format.makes(recipe?.makes || ""), left = ahead().some(d => !r.on[d.day]);
      return `<div class="change"><span class="size"><button type="button" data-more="" aria-label="less ${esc(called(r))}">−</button><span role="status">${many(r)}${recipe?.makes && m.n !== 1 ? `, ${esc(makes(recipe, r.times))}` : ""}</span><button type="button" data-more="1" aria-label="more ${esc(called(r))}">+</button></span>${party && r.set && Plan.feeds(recipe) ? `<button type="button" data-follow>follow the people</button>` : ""}${!party && ahead().length ? `<button type="button" data-every>${left ? "every day" : "no days"}</button>` : ""}<button type="button" data-remove>remove</button>${recipe ? `<a href="${to("recipe", r.id)}">recipe ›</a>` : ""}</div>`;
    }
    // In an occasion for just the day: how much of the dish, and whether it's made.
    const plain = party && !prep, onDay = r => planned(r).find(d => d.done.length) || planned(r)[0];
    function simple(r) {
      const recipe = Store.get(r.id), made = !!onDay(r)?.done.length, much = recipe?.makes ? makes(recipe, r.times) : r.times === 1 ? "" : many(r);
      return `<div class="line simple"><button type="button" class="its" data-dish="${esc(keyOf(r))}" aria-expanded="${opened.size === keyOf(r)}">${esc(called(r))}</button><span class="much">${esc(much)}</span>${today >= days[0].date ? `<button type="button" class="dot${made ? " on did" : ""}" data-key="${esc(keyOf(r))}" data-on="${days[0].day}" aria-pressed="${made}" aria-label="${esc(called(r))}, made"><i></i></button>` : ""}</div>${opened.size === keyOf(r) ? change(r) : ""}`;
    }
    const line = r => {
      if (plain) return simple(r);
      const open = opened.size === keyOf(r), some = planned(r).length;
      return `<div class="line${some ? "" : " none"}"><button type="button" class="its${opened.day && !r.on[opened.day] ? " dim" : ""}" data-dish="${esc(keyOf(r))}" aria-expanded="${open}">${r.times !== 1 || /–/.test(many(r)) ? `<small>${many(r)}</small> ` : ""}${esc(called(r))}</button>${days.map(d => dot(r, d)).join("")}</div>${open ? change(r) : ""}`;
    };
    function draw() {
      read();
      const p = planOf(name), left = needs(p).items.filter(i => !i.got).length, col = days.findIndex(d => d.day === (opened.day || day0)), typing = $("#adder"), shade = col < 0 && party ? days.length - 1 : col;
      $("#unbook").hidden = !isPlan(name);
      at.innerHTML = `${party ? `<p class="guests">for<span class="size"><button type="button" data-people="-1" aria-label="fewer people" ${p.people > 1 ? "" : "disabled"}>−</button><span role="status">${p.people === 1 ? "1 person" : p.people + " people"}</span><button type="button" data-people="1" aria-label="more people">+</button></span></p><p class="kinds"><button type="button" data-prep="" aria-pressed="${!prep}">just the day</button><button type="button" data-prep="1" aria-pressed="${prep}">with prep</button></p>` : ""}<div class="board${prep ? " few" : ""}" style="--n:${days.length}">${plain || shade < 0 || opened.meal && !roomy.matches ? "" : `<div class="band" style="--at:${days.length - 1 - shade}"></div>`}
        ${plain ? "" : `<div class="line"><span></span>${days.map(({ day, date }) => `<button type="button" class="col${day === day0 ? " now" : ""}${opened.day && opened.day !== day ? " dim" : ""}" data-col="${day}" aria-pressed="${opened.day === day}" aria-label="${weekday(date)} ${short(date)}"><b>${weekday(date)[0]}<span>${weekday(date).slice(1, 3)}</span></b>${Number(date.slice(8))}</button>`).join("")}</div>`}
        ${MEALS.map(m => `<button type="button" class="add" data-to="${m}" aria-label="add to ${label(m)}">${label(m)}<span aria-hidden="true">+</span></button>${rows.filter(r => r.meal === m).map(line).join("")}${opened.meal === m && !roomy.matches ? `<div id="adder"></div>` : ""}`).join("")}</div>
        ${p.dishes.length || p.own.length ? `<p class="buy"><a href="${to("shop", name)}">shopping list, <b>${left ? left + " to buy" : "all bought"} ›</b></a></p>` : ""}<div id="earlier"></div>`;
      const offer = !p.dishes.length && !rows.length && (party || roomy.matches || !opened.meal);
      at.classList.toggle("offers", offer);
      if (offer) earlier($("#earlier"), name);
      if ($("#adder") && typing?.dataset.meal === opened.meal) $("#adder").replaceWith(typing); else if ($("#adder")) adder($("#adder"));
    }
    // The shopping list stands beside the board when there is room, and gives way to the dishes to choose from.
    function aside() {
      const side = $("#side");
      if (!roomy.matches) { side.innerHTML = ""; return; }
      if (!opened.meal) { side.innerHTML = `<h2>shopping list</h2><div id="list"></div>`; return listing($("#list"), name); }
      side.innerHTML = `<h2>${label(opened.meal)}</h2><div id="adder"></div>`;
      adder($("#adder"));
    }
    const again = () => { if (at.isConnected) { draw(); if ($("#left")) stock(name); } else route(); soon(); };
    weekly = () => { if (paint || !roomy.matches && document.activeElement?.id === "pick") return; if (party && planOf(name).prep !== prep) return plan(name); draw(); if ($("#left")) stock(name); };

    // Gives back what undoes it, when it's taken off.
    function put(r, day, on) {
      const slot = `${day} ${r.meal}`;
      if (!on) return Store.plan(name, slot, r.id, r.name, false);
      Store.plan(name, slot, r.id, r.name);
      if (own(r)) Store.times(name, { slot, id: r.id, name: r.name }, r.times);
    }
    function tap(r, day) {
      const d = plain ? onDay(r) : r.on[day], date = dateOf(day), title = called(r);
      if (party && !d?.done.length && (!d || date > today)) {
        const others = planned(r).filter(x => x !== d);
        if (others.some(x => x.done.length)) return toast(`${title} is already made`, null, () => {});
        if (!d) put(r, day, true);
        for (const x of others) Store.plan(name, x.slot, x.id, x.name, false);
        return;
      }
      if (!d) return void put(r, day, true);
      const find = () => planOf(name).dishes.find(x => x.slot === d.slot && x.id === d.id);
      if (!d.done.length && date <= today) {
        if (Store.made(name, d, date)) toast(`${title} logged for ${dayName(date)}`, () => { const now = find(); if (now) Store.made(name, now, date, false); again(); }, () => {});
        return;
      }
      if (!d.done.length) return void put(r, day, false);
      Store.made(name, d, "", false);
      // It is still one of the dishes, only not made yet.
      if (party) return toast(`${title} isn't made yet`, () => { for (const on of d.done) Store.made(name, { ...d, done: [] }, on); again(); }, () => {});
      const undo = put(r, day, false);
      toast(`${title} taken off ${weekday(date)}`, () => { undo(); for (const on of d.done) Store.made(name, { ...d, done: [] }, on); again(); }, () => {});
    }

    // Adding: the recipes, and the plain items from earlier, with those you have most often at that meal first.
    function adder(box) {
      const meal = opened.meal, what = meal === "snacks" ? "snack" : "dish", have = new Set(rows.filter(r => r.meal === meal).map(r => r.id)), often = {}, items = new Map();
      for (const d of Store.plans().flatMap(p => p.dishes)) { if (d.slot.endsWith(" " + meal)) often[d.id] = (often[d.id] || 0) + 1; if (Plan.isItem(d.id)) items.set(d.id, { id: d.id, name: d.name }); }
      box.dataset.meal = meal;
      box.innerHTML = `<form id="box" autocomplete="off"><input id="pick" type="search" placeholder="search, or add a ${what}" aria-label="search, or add a ${what} to ${label(meal)}" autocapitalize="off" autocorrect="off" enterkeyhint="done"></form><ul id="ticks"></ul>`;
      const field = $("#pick"), all = Store.all(), fits = typed => [...Find.search(all, { text: typed }).found, ...[...items.values()].filter(i => i.name.includes(typed))].filter(x => !have.has(x.id)).sort((a, b) => (often[b.id] || 0) - (often[a.id] || 0) || a.name.localeCompare(b.name));
      const show = () => {
        const name = Format.title(field.value), known = [...all, ...items.values()].some(x => x.name.toLowerCase() === name);
        const fresh = [`<li><button type="button" data-new>${esc(name)} <small>a new recipe</small></button></li>`, `<li><button type="button" data-just>just ${esc(name)} <small>nothing to cook</small></button></li>`];
        $("#ticks").innerHTML = fits(name).slice(0, name ? 8 : 12).map(x => `<li><button type="button" data-id="${esc(x.id)}">${esc(x.name)}</button></li>`).join("") + (name && !known ? (meal === "snacks" ? fresh.reverse() : fresh).join("") : "") + `<li><button type="button" class="quiet" data-cancel>cancel</button></li>`;
      };
      // It goes on the day that stands out, or waits for you to tap its days.
      const choose = ({ id, name: title }, fresh) => {
        const r = { meal, id, name: title, times: 1, set: false, on: {}, added: true }, day = opened.day || (party ? days.at(-1).day : "");
        rows.push(r);
        opened.meal = "";
        if (day) put(r, day, true);
        again(); aside();
        const undo = fresh && (() => { const now = rowOf(keyOf(r)); for (const d of now ? planned(now) : []) Store.plan(name, d.slot, id, title, false); if (now) rows.splice(rows.indexOf(now), 1); if (Store.get(id)) Store.remove(id); again(); });
        if (fresh || !day) toast(day ? `${title} added` : `now tap the days for ${title}`, undo, () => {});
        $(`[data-dish="${CSS.escape(keyOf(r))}"]`)?.focus({ preventScroll: true });
        if (!roomy.matches) $(`[data-dish="${CSS.escape(keyOf(r))}"]`)?.scrollIntoView({ block: "center" });
      };
      field.oninput = show;
      $("#box").onsubmit = e => { e.preventDefault(); const name = Format.title(field.value), same = name && fits(name).find(x => x.name.toLowerCase() === name); if (same) choose(same); else field.blur(); };
      $("#ticks").onclick = e => {
        const b = e.target.closest("button"), title = Format.title(field.value);
        if (!b) return;
        e.stopPropagation();
        if ("cancel" in b.dataset) { opened.meal = ""; draw(); return aside(); }
        try { if ("new" in b.dataset) choose({ id: addTitle(title), name: title }, true); else if ("just" in b.dataset) choose(Plan.item(title)); else choose(fits(title).find(x => x.id === b.dataset.id)); } catch (err) { full(); }
      };
      show();
    }

    at.onclick = e => {
      const b = e.target.closest("button, .change a");
      if (!b || swiped && b.matches(".dot")) return;
      const s = b.dataset, r = rowOf(s.key || opened.size), refocus = q => q && $(q)?.focus({ preventScroll: true });
      if (b.matches("a")) return scaled(r.id, r.times);   // the recipe opens with the amounts for this plan
      if (s.to) {
        Object.assign(opened, { meal: opened.meal === s.to ? "" : s.to, size: "" });
        draw(); aside();
        if (opened.meal) { $("#pick").focus({ preventScroll: true }); if (!roomy.matches) $("#adder").scrollIntoView({ block: "start" }); }
        return;
      }
      if (s.col) { opened.day = opened.day === s.col ? "" : s.col; draw(); return refocus(`[data-col="${s.col}"]`); }
      if (s.dish) { Object.assign(opened, { size: opened.size === s.dish ? "" : s.dish }); draw(); return refocus(`[data-dish="${CSS.escape(s.dish)}"]`); }
      if ("prep" in s) { if (!!s.prep === prep) return; try { Store.prepare(name, !prep); } catch (err) { return full(); } soon(); plan(name); return refocus(`[data-prep="${s.prep}"]`); }
      if (s.people) { try { Store.host(name, Math.max(1, planOf(name).people + Number(s.people))); } catch (err) { full(); } again(); return refocus(`[data-people="${s.people}"]`); }
      if (!r) return;
      try {
        if (s.on) tap(r, s.on);
        else if ("more" in s) { r.times = stepped(r.times, s.more); for (const d of planned(r)) Store.times(name, d, r.times); }
        else if ("follow" in s) for (const d of planned(r)) Store.times(name, d, 0);
        else if ("every" in s) { const free = ahead().filter(d => !r.on[d.day]); if (free.length) for (const d of free) put(r, d.day, true); else for (const d of ahead()) if (!r.on[d.day].done.length) put(r, d.day, false); }
        else if ("remove" in s) {
          const undo = planned(r).map(d => Store.plan(name, d.slot, d.id, d.name, false));
          rows.splice(rows.indexOf(r), 1);
          opened.size = "";
          toast(`${called(r)} taken out`, () => { for (const back of undo) back(); if (!undo.length && at.isConnected) rows.push(r); again(); }, () => {});
        }
      } catch (err) { full(); }
      again();
      refocus(s.on ? `[data-key="${CSS.escape(s.key)}"][data-on="${s.on}"]` : "more" in s ? `[data-more="${s.more}"]` : "every" in s ? "[data-every]" : "follow" in s ? `[data-dish="${CSS.escape(keyOf(r))}"]` : "");
    };
    // A swipe does what its first dot would: put the dish on the days, or take it off. What is made stays. The board is drawn again when the finger lifts, since a dot that is gone would end the swipe.
    at.onpointerdown = e => {
      swiped = false;
      if (party) return;   // a dish is made on one day
      const b = e.target.closest(".dot");
      if (!b || e.button) return;
      if (b.hasPointerCapture?.(e.pointerId)) b.releasePointerCapture(e.pointerId);
      const n = days.findIndex(d => d.day === b.dataset.on);
      paint = { id: e.pointerId, line: b.closest(".line"), r: rowOf(b.dataset.key), on: !b.classList.contains("on"), last: n, days: new Set([n]) };
    };
    at.onpointermove = e => {
      if (!paint || e.pointerId !== paint.id) return;
      const b = document.elementFromPoint(e.clientX, e.clientY)?.closest(".dot");
      if (!b || b.closest(".line") !== paint.line) return;
      const n = days.findIndex(d => d.day === b.dataset.on);
      while (paint.last !== n) paint.days.add(paint.last += Math.sign(n - paint.last));
      if (paint.days.size > 1) for (const i of paint.days) { const x = paint.line.querySelectorAll(".dot")[i]; if (!x.classList.contains("did")) x.classList.toggle("on", paint.on); }
    };
    at.onpointerup = at.onpointercancel = at.onpointerleave = e => {
      const p = paint;
      if (!p || e.pointerId !== p.id) return;
      paint = null;
      if (p.days.size < 2) return;
      swiped = true;   // until the next touch
      try { for (const i of p.days) { const d = p.r.on[days[i].day]; if (!d === p.on && !d?.done.length) put(p.r, days[i].day, p.on); } } catch (err) { full(); }
      again();
    };
    roomy.onchange = () => { if (at.isConnected) { draw(); aside(); } };
    draw();
    aside();
  }
  // ---- Starting from an earlier one: what an empty list or plan offers, the newest first. ----
  // A list starts from your other lists, those you are done with, and what a plan needs, also one that is over. A plan starts from other plans, a plan for one day from others for one day, and an occasion from other occasions.
  let everyEarlier = "";   // the list or plan that shows more than the first five
  function startsFor(name) {
    const plans = Store.plans().filter(p => p.name !== name), dated = p => { const r = Plan.range(p.name); return r && { ...r, days: r.called ? daysName(r) : "" }; };
    const note = (...parts) => parts.filter(Boolean).join(", "), things = n => n === 1 ? "1 thing" : `${n} things`;
    if (!isList(name)) {
      const party = planOf(name).people > 0;
      const one = p => Plan.days(p.name).length === 1;
      return plans.filter(p => Plan.range(p.name) && p.people > 0 === party && (one(p) || !one({ name }))).map(p => {
        const place = Plan.copied(p.name, name, p.dishes.map(d => d.slot), party), dishes = p.dishes.map(d => ({ ...d, slot: place(d.slot) })).filter(d => d.slot), { from, called, days } = dated(p);
        return { name: planName(p.name), called, at: from, size: dishes.length, note: note(days, dishCount(dishes.length)), fill: { dishes, people: party ? p.people : 0, prep: party && p.prep } };
      }).filter(s => s.size).sort((a, b) => b.at.localeCompare(a.at));
    }
    const list = (p, at, day = "") => ({ name: planName(p.name), called: planName(p.name), at, size: p.own.length, note: note(day, things(Plan.shopping([], Store.get, p.own).items.length)), fill: { lines: p.own } });
    const done = Store.trips().flatMap(t => t.lists.filter(l => isList(l.name)).map(l => list(l, t.day, short(t.day))));
    const needed = plans.filter(p => !isList(p.name)).map(p => { const { items } = Plan.shopping(p.dishes, Store.get, p.own), r = dated(p); return { name: planName(p.name), called: "", at: r ? r.from : "", size: items.length, note: note(r && r.days, things(items.length)), fill: { lines: items.flatMap(linesOf) } }; });
    const seen = new Set(), twice = s => { const key = [s.name, ...[...s.fill.lines].sort()].join("\n"), had = s.called && seen.has(key); seen.add(key); return had; };   // the same list, done every week, is offered once
    return [...plans.filter(p => isList(p.name)).map(p => list(p, "")), ...[...done, ...needed].sort((a, b) => b.at.localeCompare(a.at))].filter(s => s.size && !twice(s));
  }
  function earlier(at, name) {
    const all = startsFor(name), some = everyEarlier === name ? all : all.slice(0, 5);
    at.innerHTML = all.length ? `<h2>or start from an earlier one</h2><ul class="rows shelves">${some.map((s, n) => `<li><button type="button" class="row" data-from="${n}"><b>${esc(s.name)}</b><small>${esc(s.note)}</small></button></li>`).join("")}</ul>${all.length > some.length ? `<button type="button" class="plus" data-all>show more</button>` : ""}` : "";
    at.onclick = e => {
      const b = e.target.closest("button"), from = b && all[b.dataset.from];
      if (!b) return;
      e.stopPropagation();   // the plan around it listens too
      if (!from) { everyEarlier = name; earlier(at, name); return $(`[data-from="${some.length}"]`)?.focus({ preventScroll: true }); }
      // It keeps its name when the new one has none yet and the name is free.
      const range = Plan.range(name), own = isList(name), unnamed = own ? /^my list( \d+)?$/.test(planName(name)) : !range.called, kept = unnamed && from.called ? own ? LIST + from.called : Plan.heading(range.from, range.to, from.called) : name, next = isPlan(kept) ? name : kept;
      const open = to => { const there = `#${own ? "shop" : "plan"}-${encodeURIComponent(to)}`; if (location.hash === there) route(); else location.replace(there); };
      let undo;
      try { undo = Store.startFrom(name, next, from.fill); } catch (err) { return toast("This browser is out of room, so it couldn't be filled in.", null, () => {}); }
      open(next);
      scrollTo(0, 0);
      soon();
      toast(`started from ${from.name}`, () => { undo(); open(name); soon(); }, () => {});
    };
  }
  const slotName = (name, slot) => `${weekday(Plan.dayOf(name, slot))} ${slot.split(" ")[1]}`;
  // Choosing the dishes of one meal. `then` runs after each change.
  function choosing(name, slot, then) {
    const keep = (r, on) => Store.plan(name, slot, r.id, r.name, on), set = (r, on) => { keep(r, on); then(on); };
    return { set, add: adding(set, keep), just: title => set(Plan.item(title), true), what: slot.endsWith(" snacks") ? "snack" : "dish", chosen: () => planOf(name).dishes.filter(d => d.slot === slot).map(d => d.id) };
  }
  // On a page of its own. One tap is enough for a meal, so it goes straight back to the plan. In a plan for one day you can tick several.
  function pick(at) {
    const [name, slot = ""] = at.split("\t"), back = to("plan", name), range = Plan.range(name), [day, meal] = slot.split(" ");
    if (!meal || !range || !isPlan(name) && !range.week) return location.replace(isPlan(name) ? back : "#planner");
    const single = range.from === range.to;
    Object.assign(opened, { plan: name, day: single ? "" : day, meal });
    unsent = true;
    picker({ title: slotName(name, slot), from: esc(planName(name)), back, count: single ? dishCount : null, ...choosing(name, slot, on => { if (on && !single) location.replace(back); }) });
  }

  // ---- The shopping list of a plan: what its dishes need together, without those already made and what was on it when you were done shopping. ----
  let shopFrom = "#shopping", listOf = "", under = null; const elsewhere = new Set();   // listOf: the plan whose list is open. under: what was already bought when the list was opened, which goes last. Nothing moves while you tick.
  function needs(p) {
    const { items, unknown } = Plan.shopping(p.dishes.filter(d => !d.done.length), Store.get, p.own);
    const settled = i => Plan.enough(p.settled[i.key], i.need);
    return { items: items.filter(i => !settled(i)).map(i => ({ ...i, got: Plan.enough(p.bought[i.key], i.need) })), settled: items.filter(settled).map(i => i.key), unknown };
  }
  // The lists that are still open. A plan you are done shopping for isn't, until it needs something more.
  const toShop = () => plansAhead().filter(p => { const { items, settled } = needs(p); return items.length || !settled.length; });
  // The lists to shop for together: all of them, except those you took the tick off, which this browser remembers.
  const APART = "rasoi.apart";
  const apart = () => { try { return JSON.parse(localStorage.getItem(APART)) || []; } catch (e) { return []; } };
  const picked = () => { const not = apart(); return toShop().filter(p => !not.includes(p.name)); };
  // What these plans need in all: { items, unknown }, as needs gives. What was bought for only some of them is what the others still need, and had is then what was bought.
  function together(plans) {
    const each = plans.map(p => ({ p, ...needs(p) })), sums = new Map();
    const sum = some => { const names = some.map(p => p.name).join("\n"); if (!sums.has(names)) sums.set(names, Plan.shopping(some.flatMap(p => p.dishes.filter(d => !d.done.length)), Store.get, some.flatMap(p => p.own))); return sums.get(names); };
    const all = sum(plans);
    return { unknown: all.unknown, items: all.items.flatMap(i => {
      const need = each.filter(e => e.items.some(x => x.key === i.key)), left = need.filter(e => !e.items.find(x => x.key === i.key).got), got = !left.length;
      if (!need.length) return [];
      const settled = each.some(e => e.settled.includes(i.key)), of = some => some.length === need.length && !settled ? i : sum(some.map(e => e.p)).items.find(x => x.key === i.key);
      return [{ ...of(got ? need : left), got, had: got || left.length === need.length ? null : of(need.filter(e => !left.includes(e))) }];
    }).sort((a, b) => a.name.localeCompare(b.name)) };
  }
  const toGet = items => { const left = items.filter(i => !i.got).length; return left ? left + " to buy" : items.length ? "all bought" : "nothing to buy"; };
  function shopping() {
    shopFrom = cameFrom = "#shopping";
    const say = p => { const { items, unknown } = needs(p); return items.length ? toGet(items) : isList(p.name) ? "nothing on it yet" : unknown.length ? "no ingredients yet" : "nothing to buy"; };
    const lists = toShop(), several = lists.length > 1;
    const row = p => several ? `<li><button type="button" class="tick" role="checkbox" data-pick="${esc(p.name)}" aria-label="shop for ${esc(planName(p.name))}"><i aria-hidden="true"></i></button><a class="row" href="${to("shop", p.name)}"><b>${esc(planName(p.name))}</b><small>${esc(say(p))}</small></a></li>` : line(to("shop", p.name), planName(p.name), say(p));
    app.innerHTML = `${top()}<div class="beside"><div><h1 class="title">shopping list</h1>${several ? `<p class="count">tick the ones to shop for</p>` : ""}<ul class="rows shelves${several ? " picks" : ""}">${lists.map(row).join("")}</ul>${several ? `<a class="goto" id="all" href="#buying"></a>` : ""}
      <button type="button" class="plus" id="newlist">+ new list</button><p class="hint">Type your own, or <a href="#planner">plan</a> some days and their list writes itself.</p><p class="message" role="alert"></p><div id="trips"></div></div><div id="side"></div></div>`;
    // One list for those with a tick. When there is room, it's beside them.
    const tally = () => {
      const some = picked(), names = some.map(p => p.name);
      for (const b of $$("[data-pick]")) b.setAttribute("aria-checked", names.includes(b.dataset.pick));
      if (!several) return;
      $("#all").hidden = !some.length;
      $("#all").innerHTML = `<span>one list for ${some.length === lists.length ? "all" : some.length === 1 ? "this one" : `these ${some.length}`}</span><span>${toGet(together(some).items)} ›</span>`;
      if (roomy.matches && some.length) { $("#side").innerHTML = `<h2>one list</h2><div id="list"></div>`; buyingList($("#list"), rows); } else $("#side").innerHTML = "";
    };
    // The numbers under the names, after a tick in the list beside them.
    const rows = () => { for (const b of $$("[data-pick]")) b.nextElementSibling.querySelector("small").textContent = say(planOf(b.dataset.pick)); };
    tally();
    doneLists();
    roomy.onchange = () => { if ($("#newlist")) tally(); };
    app.onclick = e => {
      const b = e.target.closest("[data-pick]");
      if (!b) return;
      const here = toShop().map(p => p.name), name = b.dataset.pick, not = apart().filter(n => here.includes(n));   // forgets plans that are over
      try { localStorage.setItem(APART, JSON.stringify(not.includes(name) ? not.filter(n => n !== name) : [...not, name])); } catch (err) { $(".message").textContent = "This browser is out of room, so it couldn't be ticked."; return; }
      tally();
    };
    // It opens straight on typing. The name can wait.
    $("#newlist").onclick = () => {
      const name = Store.listNamed("my list");
      try { Store.want(name, []); } catch (err) { $(".message").textContent = "This browser is out of room, so it couldn't be made."; return; }
      location.hash = to("shop", name);
    };
  }
  // One list for all the lists with a tick, on a page of its own.
  function buying() {
    if (!picked().length) return location.replace("#shopping");
    cameFrom = shopFrom = "#buying";
    app.innerHTML = `${top("shopping list", "#shopping")}<h1 class="title">one list</h1><p class="count parts">${picked().map(p => `<a href="${to("shop", p.name)}">${esc(planName(p.name))}</a>`).join("")}</p><div id="list"></div>`;
    buyingList($("#list"));
  }
  // What is bought here is bought for these lists, and not for those without a tick, since they aren't in the amounts.
  let allAgain = null;   // draws the open list again
  function buyingList(at, then = () => {}) {
    at.innerHTML = `<p class="count" id="sum" role="status"></p><p class="message" id="said" role="alert"></p><ul id="ticks"></ul>${finishing("#finish")}<div id="unknown"></div>`;
    let last = null;   // what was already bought when the list was opened goes last, and nothing moves while you tick
    allAgain = () => {
      const { items, unknown } = together(picked());
      last ||= new Set(items.filter(i => i.got).map(i => i.key));
      $("#sum").textContent = toGet(items);
      $("#finishing").hidden = !items.some(i => i.got || i.had);
      $("#ticks").innerHTML = sorted(items, last, i => `<li><button type="button" class="tick" role="checkbox" aria-checked="${i.got}" data-key="${esc(i.key)}"><i aria-hidden="true"></i><span>${esc(i.name)}</span><b>${esc(i.amount)}</b></button></li>`);
      $("#unknown").innerHTML = unfilled(unknown);
      then();
    };
    allAgain();
    $("#ticks").onclick = e => {
      const b = e.target.closest("button");
      if (!b) return;
      const { key } = b.dataset;
      try { Store.buy(key, picked().flatMap(p => needs(p).items.filter(i => i.key === key).map(i => ({ name: p.name, need: i.need }))), b.getAttribute("aria-checked") !== "true"); } catch (err) { $("#said").textContent = "This browser is out of room, so it couldn't be ticked."; return; }
      allAgain();
      [...$$("#ticks button")].find(x => x.dataset.key === key)?.focus({ preventScroll: true });
      soon();
    };
  }
  function shop(name) {
    const own = isList(name), p = Store.plans().find(p => p.name === name);
    if (!p || !own && !p.dishes.length && !p.own.length) return location.replace("#shopping");
    cameFrom = location.hash;
    app.innerHTML = `${shopFrom === "#buying" ? top("one list", shopFrom, own ? EDIT : "") : own || shopFrom === "#shopping" ? top("shopping list", "#shopping", own ? EDIT : "") : top(esc(planName(name)), shopFrom)}${own ? named(planName(name), "list", { note: "" }) : `<h1 class="title">shopping list</h1>`}<div id="list"></div>`;
    if (own) manage(name, { list: "plans", what: "list", screen: "shop", taken: isPlan, home: "#shopping", shown: planName(name), keyOf: typed => LIST + typed });
    listing($("#list"), name);
    if (own && !p.own.length) $("#thing").focus();
  }
  function listing(at, name) {
    at.innerHTML = `<form id="box" autocomplete="off"><input id="thing" placeholder="add milk 2 l, coffee" aria-label="add something to buy" autocapitalize="off" enterkeyhint="done"><div id="unit"></div><div id="tags" role="group" aria-label="ingredients that match"></div></form>
      <p class="count" id="left" role="status"></p><p class="message" id="said" role="alert"></p><ul id="ticks"></ul>${finishing(to("finish", name))}<div id="unknown"></div>${isList(name) ? `<div id="earlier"></div>` : ""}`;
    listOf = name;
    under = null;
    elsewhere.clear();
    stock(name);
    const again = () => { if ($("#plan")) weekly(); else if ($("#left") && listOf === name) stock(name); soon(); }, full = () => { $("#said").textContent = "This browser is out of room, so it couldn't be changed."; };
    const thing = $("#thing"), cut = () => { const n = thing.value.search(/[^,]*$/); return /,\d*$/.test(thing.value) ? 0 : n; };
    // The units, or while the name is still being typed, the ingredients that match it. Those already on the list are left out.
    thing.oninput = () => {
      const text = thing.value.slice(cut());
      $("#unit").innerHTML = unitsFor(text);
      $("#tags").innerHTML = fitting(text, needs(planOf(name)).items.filter(i => !i.got).map(i => i.key));
    };
    $("#unit").onpointerdown = $("#tags").onpointerdown = e => e.preventDefault();   // the keyboard stays
    $("#unit").onclick = e => { const b = e.target.closest("[data-unit]"); if (!b || b.dataset.unit === "pcs") return; const n = cut(); thing.value = thing.value.slice(0, n) + withUnit(thing.value.slice(n), b.dataset.unit); thing.oninput(); };
    // Several at once with commas between them. The box keeps the cursor for the next one.
    const put = lines => {
      try { Store.want(name, lines.map(l => ({ key: Find.same(l.name), text: Format.tidy(l) }))); } catch (err) { return full(); }
      thing.value = "";
      thing.oninput();
      for (const l of lines) under.delete(Find.same(l.name));
      again();
    };
    const typedLines = text => text.split(/,(?!\d)/).map(Format.line).filter(Boolean);
    $("#box").onsubmit = e => { e.preventDefault(); const lines = typedLines(thing.value); if (lines.length) put(lines); else thing.blur(); };
    // A tap puts it on the list, with the amount if there is one, and with what was typed before it.
    $("#tags").onclick = e => { const b = e.target.closest("[data-add]"); if (b) put([...typedLines(thing.value.slice(0, cut())), { ...Format.line(thing.value.slice(cut())), name: b.dataset.add }]); };
    const takeOff = item => {
      let undo;
      try { undo = Store.unwant(name, [item]); } catch (err) { return full(); }
      again();
      toast(`${item.name} taken off`, () => { undo(); again(); }, () => {});
    };
    $("#ticks").onclick = e => {
      const b = e.target.closest("button");
      if (!b) return;
      const on = b.getAttribute("aria-checked") !== "true", { key, drop } = b.dataset;
      if (drop) { const item = needs(planOf(name)).items.find(i => i.key === drop); if (item) takeOff(item); return; }
      // The lists are separate, but what is bought is bought for all of them.
      try { Store.buy(key, [planOf(name), ...plansAhead().filter(p => p.name !== name)].flatMap(p => needs(p).items.filter(i => i.key === key).map(i => ({ name: p.name, need: i.need }))), on); } catch (err) { $("#said").textContent = "This browser is out of room, so it couldn't be ticked."; return; }
      if ($("#plan")) weekly(); else stock(name);
      [...$$("#ticks button")].find(x => x.dataset.key === b.dataset.key)?.focus({ preventScroll: true });
      soon();
    };
  }
  // A dish that was only added by its title can't say what it needs.
  const unfilled = unknown => unknown.length ? `<h2>no ingredients yet</h2><ul class="rows">${unknown.map(d => { const r = Store.get(d.id); return `<li>${r ? `<a class="row" href="${to("edit", d.id)}"><b>${esc(r.name)}</b><small>fill in</small></a>` : `<div class="row"><b>${esc(d.name)}</b><small>its recipe was deleted</small></div>`}</li>`; }).join("")}</ul>` : "";
  // The lines of a list under the categories, in the order of the shop. What was already bought when it was opened goes last, under a heading of its own.
  function sorted(items, last, line) {
    const groups = Aisles.group(items.filter(i => !last.has(i.key)), Store.aisles()), done = items.filter(i => last.has(i.key));
    return [...groups.map(g => ({ ...g, name: g.aisle })), ...(done.length ? [{ name: "bought", items: done }] : [])].map(g => `<li class="aisle"><h2>${esc(g.name)}</h2><ul>${g.items.map(line).join("")}</ul></li>`).join("") + (items.length ? `<li class="hint"><a href="#ingredients">change where something goes</a></li>` : "");
  }
  function stock(name) {
    const { items, settled, unknown } = needs(planOf(name)), left = items.filter(i => !i.got).length;
    const others = plansAhead().filter(p => p.name !== name).map(p => ({ name: planName(p.name), items: needs(p).items }));
    // "+ 190 g for new year's eve", so that you know what to buy in all. Not what was already bought for the other list, as when this one is a copy of it.
    const open = new Set(items.filter(i => !i.got).map(i => i.key));
    for (const o of others) for (const i of o.items) { const both = `${o.name}\t${i.key}`; if (!i.got) elsewhere.delete(both); else if (open.has(i.key)) elsewhere.add(both); }
    const also = key => {
      const more = others.flatMap(o => o.items.filter(i => i.key === key && !elsewhere.has(`${o.name}\t${key}`)).map(i => ({ amount: i.amount, name: o.name }))), known = more.filter(m => m.amount), rest = more.filter(m => !m.amount);
      return [known.length && "+ " + known.map(m => `${m.amount} for ${m.name}`).join(", "), rest.length && "also for " + rest.map(m => m.name).join(", ")].filter(Boolean).join(", ");
    };
    under ||= new Set(items.filter(i => i.got).map(i => i.key));
    $("#left").textContent = `${$("#plan") || isList(name) ? "" : planName(name) + ", "}${left ? left + " to buy" : items.length ? "that's everything" : settled.length ? "done shopping" : "nothing to buy yet"}`;
    $("#finishing").hidden = left === items.length;
    $("#ticks").innerHTML = sorted(items, under, i => `<li><button type="button" class="tick" role="checkbox" aria-checked="${i.got}" data-key="${esc(i.key)}"><i aria-hidden="true"></i><span>${esc(i.name)}${also(i.key) ? `<small>${esc(also(i.key))}</small>` : ""}</span><b>${esc(i.amount)}</b></button>${i.own.length ? `<button type="button" class="off" data-drop="${esc(i.key)}" aria-label="take ${esc(i.name)} off">×</button>` : ""}</li>`);
    $("#unknown").innerHTML = unfilled(unknown);
    if (isList(name)) { if (items.length) $("#earlier").innerHTML = ""; else earlier($("#earlier"), name); }
  }
  // Ticks are sent together, a moment after the last one.
  let sending;
  function soon() { clearTimeout(sending); sending = setTimeout(quietly, 3000); }

  // ---- Done shopping: what it cost, and a list for what's left. Both can be skipped. ----
  // The button under the thumb, once something is ticked. Where the list stands beside something else, it's under the list.
  const finishing = href => `<div class="${$(".beside") ? "after" : "bar"}" id="finishing" hidden><a id="done" href="${href}">done shopping</a></div>`;
  // What is needed of something as lines for a list, one for each unit.
  const linesOf = i => (i.need ? i.need.split(" + ") : [""]).map(q => Format.tidy(Format.line(`${q} ${i.name}`.trim())));
  // "1 234,50", "1,180" and "412 kr" as numbers. 0 for nothing typed, and null for what isn't a number.
  function price(text) {
    const t = text.replace(/\s|kr/gi, "").replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", ".");
    return !t ? 0 : /^\d+(\.\d*)?$/.test(t) ? Math.round(t * 100) / 100 : null;
  }
  const kr = n => { const [whole, part] = String(n % 1 ? n.toFixed(2) : n).split("."); return whole.replace(/\B(?=(\d{3})+$)/g, "\u00a0") + (part ? "." + part : ""); };
  const costBox = cost => `<label class="ask" for="cost">what did it cost?</label><div class="cost"><input id="cost" inputmode="decimal" enterkeyhint="done" value="${cost ? kr(cost) : ""}"><span>kr</span></div>`;
  const NOT_A_PRICE = "That isn't an amount I can read. Try 412 or 412,50.";
  const calledTrip = t => t.lists.map(l => planName(l.name)).join(", ");
  // name: one list, or none for all those with a tick.
  function finish(name) {
    const lists = name ? Store.plans().filter(p => p.name === name) : picked(), from = name ? to("shop", name) : "#buying", { items } = together(lists);
    const bought = items.flatMap(i => i.got ? [i] : i.had ? [i.had] : []), left = items.filter(i => !i.got);
    if (!bought.length) return location.replace(lists.length ? from : "#shopping");
    app.innerHTML = `${top(name ? esc(planName(name)) : "one list", from)}<h1 class="title">done shopping</h1><p class="count close">${bought.length} bought${left.length ? `, ${left.length} not` : ""}</p>
      <form id="paying" autocomplete="off">${costBox(0)}<small>or leave it empty</small></form><p class="message" id="said" role="alert"></p>
      ${left.length ? `<button type="button" class="tick" id="rest" role="checkbox" aria-checked="true"><i aria-hidden="true"></i><span>put the rest on a new list<small>${esc(left.map(i => i.name).join(", "))}</small></span></button>` : ""}
      <div class="bar"><button type="button" id="done">done</button></div>`;
    aboveKeyboard($(".bar"));
    const rest = $("#rest"), on = () => rest?.getAttribute("aria-checked") === "true";
    $("#cost").oninput = () => { $("#said").textContent = ""; };
    if (rest) rest.onclick = () => rest.setAttribute("aria-checked", !on());
    $("#paying").onsubmit = e => { e.preventDefault(); $("#cost").blur(); };
    $("#done").onclick = () => {
      const cost = price($("#cost").value);
      if (cost === null) { $("#said").textContent = NOT_A_PRICE; return $("#cost").focus(); }
      const trip = {
        day: dayOf(), bought: bought.map(i => ({ name: i.name, amount: i.amount })), left: left.flatMap(linesOf), rest: on() ? Store.listNamed("still to buy", lists.map(p => p.name)) : "",
        lists: lists.map(p => isList(p.name) ? { name: p.name, own: p.own, bought: p.bought, settled: {} } : { name: p.name, own: [], bought: {}, settled: Object.fromEntries(needs(p).items.map(i => [i.key, [i.need]])) })
      };
      let id;
      try { id = Store.finish(trip, cost); } catch (err) { $("#said").textContent = "This browser is out of room, so it couldn't be saved."; return; }
      location.replace("#shopping");
      toast(`${calledTrip(trip)} done`, () => { Store.reopen(id); if (location.hash === "#shopping") route(); else location.hash = "#shopping"; quietly(); }, quietly);
    };
  }
  // What is done, under the lists that are open, the newest first.
  let allTrips = false;
  function doneLists() {
    const trips = Store.trips(), some = allTrips ? trips : trips.slice(0, 5);
    $("#trips").innerHTML = trips.length ? `<h2>done</h2><ul class="rows shelves">${some.map(t => line(to("trip", t.id), calledTrip(t), dayName(t.day).toLowerCase() + (t.cost ? `, ${kr(t.cost)} kr` : ""))).join("")}</ul>${trips.length > some.length ? `<button type="button" class="plus" id="older">show more</button>` : ""}` : "";
    if ($("#older")) $("#older").onclick = () => { allTrips = true; doneLists(); };
  }
  // One of them: what was bought, and what it cost, which can be typed or changed here.
  function trip(id) {
    const t = Store.trips().find(t => t.id === id);
    if (!t) return location.replace("#shopping");
    const full = () => { $("#said").textContent = "This browser is out of room, so it couldn't be changed."; };
    app.innerHTML = `${top("shopping list", "#shopping")}<h1 class="title">${esc(calledTrip(t))}</h1><p class="count close">done ${esc(dayName(t.day).toLowerCase())}</p>
      <form id="paying" autocomplete="off">${costBox(t.cost)}</form><p class="message" id="said" role="alert"></p>
      <h2>bought</h2><ul class="got">${t.bought.map(b => `<li><span>${esc(b.name)}</span><b>${esc(b.amount)}</b></li>`).join("")}</ul>${t.lists.some(l => isList(l.name) || isPlan(l.name)) ? `<button type="button" class="plus" id="again">open it again</button>` : ""}`;
    $("#paying").onsubmit = e => { e.preventDefault(); $("#cost").blur(); };
    $("#cost").onchange = e => {
      const cost = price(e.target.value);
      $("#said").textContent = cost === null ? NOT_A_PRICE : "";
      if (cost === null) return;
      try { Store.setCost(id, cost); } catch (err) { return full(); }
      e.target.value = cost ? kr(cost) : "";
      soon();
    };
    if ($("#again")) $("#again").onclick = () => {
      let names;
      try { names = Store.reopen(id); } catch (err) { return full(); }
      shopFrom = "#shopping";
      soon();
      location.replace(names.length === 1 ? to("shop", names[0]) : "#shopping");
    };
  }

  // ---- The cooking log: type what you cooked, and tap the recipe or let the title become a new one. ----
  // The day in this place, not in Greenwich.
  const dayOf = (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-"); };
  const dayName = day => day === dayOf() ? "today" : day === dayOf(1) ? "yesterday" : when(day);
  // A recipe's name now, or the name it had if it has been deleted.
  const called = c => Store.get(c.id)?.name || c.name;
  const cooking = { text: "", only: "", back: 0, other: "", months: 0, all: false };   // only: the id of the one recipe to show, until something is typed. back: days ago, or null for the day in `other`. months: how many earlier ones to show
  const onLog = () => /^#log(-|$)/.test(location.hash);
  const cookedOn = () => cooking.back === null ? cooking.other : dayOf(cooking.back);

  // How often a recipe was cooked, and when last.
  const past = (id, log = Store.cooked()) => { const mine = log.filter(c => c.id === id); return mine.length ? `${mine.length > 1 ? `cooked ${mine.length} times, last` : "cooked"} ${dayName(mine[0].day)}` : ""; };

  // With a recipe's id it opens on that recipe's history, and closes back to the recipe.
  function log(id) {
    const only = id && Store.get(id);
    if (id && !only) return location.replace("#log");
    if (!only) cameFrom = "#log";
    Object.assign(cooking, { text: only?.name || "", only: only?.id || "", back: 0, other: dayOf(2), months: 0, all: false });
    app.innerHTML = `${only ? top(esc(only.name), to("recipe", id)) : top()}<h1 class="title">cooking log</h1>
      <form id="box" autocomplete="off"><input id="dish" type="search" value="${esc(cooking.text)}" placeholder="what did you cook?" aria-label="what did you cook?" autocapitalize="off" enterkeyhint="done"></form>
      <div id="when" hidden><div class="tabs" id="days" role="group" aria-label="day">${[[0, "today"], [1, "yesterday"], ["", "another day"]].map(([back, name]) => `<button type="button" data-back="${back}" aria-pressed="${back === 0}">${name}</button>`).join("")}</div>
      <input id="day" type="date" aria-label="day" max="${dayOf()}" value="${cooking.other}" hidden></div>
      <p class="message" id="said" role="alert"></p><div id="diary"></div>`;
    const field = $("#dish"), say = html => { $("#said").innerHTML = html; };
    // After an undo the chosen day stays chosen.
    const redone = () => { if (onLog()) { say(""); logged(); } else route(); quietly(); };
    const note = (id, name, isNew) => {
      const day = cookedOn(), full = () => say("This browser is out of room, so it couldn't be logged.");
      try { Store.cook(day, id, name); }
      catch (e) { if (isNew) Store.remove(id); return full(); }
      plainly();
      field.blur();
      say(isNew ? `<a href="${to("edit", id)}">fill in ${esc(name)} now</a>` : "");
      logged();
      quietly();
      toast(`${name} logged for ${dayName(day)}`, () => { Store.cook(day, id, name, false); if (isNew && Store.get(id)) { Store.remove(id); Store.keepDraft(id, null); } redone(); }, () => {});
    };
    // Every dish starts at today again, since the day only shows while you type.
    const choose = back => { cooking.back = back; $$("#days button").forEach(x => x.setAttribute("aria-pressed", x.dataset.back === String(back ?? ""))); $("#day").hidden = back !== null; };
    const plainly = () => { Object.assign(cooking, { text: field.value = "", only: "", months: 0, all: false }); choose(0); };
    field.oninput = () => { if (field.value.trim()) cooking.text = field.value; else plainly(); Object.assign(cooking, { only: "", months: 0, all: false }); say(""); logged(); };
    // Enter is enough when the title is one you have.
    $("#box").onsubmit = e => { e.preventDefault(); const name = Format.title(cooking.text), twin = name && (Store.get(cooking.only) || Store.all().find(r => r.name.toLowerCase() === name)); if (twin) note(twin.id, twin.name); else field.blur(); };
    $("#days").onclick = e => {
      const b = e.target.closest("button");
      if (!b) return;
      choose(b.dataset.back === "" ? null : Number(b.dataset.back));
      say(""); logged();
    };
    // An emptied or future day keeps the last good one.
    $("#day").onchange = e => { if (e.target.value && e.target.value <= dayOf()) cooking.other = e.target.value; else e.target.value = cooking.other; say(""); logged(); };
    $("#diary").onclick = e => {
      const b = e.target.closest("button"), { cook, add, drop } = b?.dataset || {};
      if (!b) return;
      if (b.id === "allfits") { cooking.all = true; return logged(); }
      if (b.id === "earlier") { cooking.months++; return logged(); }
      if (cook) return note(cook, Store.get(cook).name);
      if (add !== undefined) {
        const name = Format.title(cooking.text);
        let id;
        try { id = addTitle(name); } catch (err) { return say("This browser is out of room, so it couldn't be added."); }
        return note(id, name, true);
      }
      const c = Store.cooked().find(c => `${c.day} ${c.id}` === drop), name = called(c);
      Store.cook(c.day, c.id, c.name, false);
      say(""); logged(); quietly();
      toast(`${name} taken off ${dayName(c.day)}`, () => { Store.cook(c.day, c.id, c.name); redone(); }, () => {});
    };
    logged();
  }
  // Below the box: one line through time, like the events in Varv, with the latest day at the top. While you type, first the recipes that fit, a line each to log one, and then only the days you cooked one of them.
  const FEW = 3;   // how many recipes that fit show at first
  const MONTH = 12;   // show whole months until there are this many dishes
  function logged() {
    const all = Store.all(), log = Store.cooked(), name = Format.title(cooking.text);
    let html = "", shown = log;
    $("#when").hidden = !name;
    if (name) {
      const fits = cooking.only ? all.filter(r => r.id === cooking.only) : Find.search(all, { text: name }).found, on = cookedOn();
      const line = r => {
        const done = log.filter(c => c.day === on && c.id === r.id).length, text = done ? `logged${done > 1 ? ` ${done} times` : ""}` : "log it";
        return `<li><button type="button" data-cook="${esc(r.id)}"><b>${esc(r.name)}</b><small>${text}</small></button>${done ? `<button type="button" data-drop="${esc(`${on} ${r.id}`)}" aria-label="take ${esc(r.name)} off ${dayName(on)}">×</button>` : ""}</li>`;
      };
      const isNew = !cooking.only && !all.some(r => r.name.toLowerCase() === name) && !bookOf(name);
      html = `<ul class="tolog">${(cooking.all ? fits : fits.slice(0, FEW)).map(line).join("")}${isNew ? `<li><button type="button" data-add><b>“${esc(name)}”</b><small>add and log it</small></button></li>` : ""}</ul>${!cooking.all && fits.length > FEW ? `<button type="button" class="earlier" id="allfits">all ${fits.length} recipes</button>` : ""}`;
      // A dish whose recipe was deleted is found by its name.
      const ids = new Set(fits.map(r => r.id)), known = new Set(all.map(r => r.id));
      shown = log.filter(c => ids.has(c.id) || !cooking.only && !known.has(c.id) && c.name.toLowerCase().includes(name));
    }
    const byId = Object.fromEntries(all.map(r => [r.id, r])), months = [...new Set(shown.map(c => c.day.slice(0, 7)))], dishes = month => shown.filter(c => c.day.startsWith(month));
    let show = 0;
    for (let n = 0; show < months.length && n < MONTH; show++) n += dishes(months[show]).length;
    show += cooking.months;
    const dish = c => {
      const r = byId[c.id], note = r ? [Format.empty(r) && "to fill in", ...r.books].filter(Boolean).join(", ") : "", text = `<b>${esc(r ? r.name : c.name)}</b>${note ? `<small>${esc(note)}</small>` : ""}`;
      return r ? `<a href="${to("recipe", c.id)}">${text}</a>` : `<div>${text}</div>`;
    };
    // A dot for each day you cooked, and a dash for today until you have. The more days between two of them, the longer the line, within reason.
    const now = dayOf(), seen = shown.filter(c => months.indexOf(c.day.slice(0, 7)) < show), days = [...new Set([...(name ? [] : [now]), ...seen.map(c => c.day)])];
    const gap = (a, b) => b ? Math.min(2.5, (new Date(a + "T12:00") - new Date(b + "T12:00")) / 864e5 * .25 - .25).toFixed(2) : 0, year = d => d.slice(0, 4);
    const row = (day, n) => {
      const cooked = seen.filter(c => c.day === day);
      return `${year(day) === year(days[n - 1] || now) ? "" : `<li class="year">${year(day)}</li>`}<li${cooked.length ? "" : ` class="now"`} style="--gap:${gap(day, days[n + 1])}rem"><span>${day === now ? "today" : short(day)}</span><i></i>${cooked.map(dish).join("")}</li>`;
    };
    $("#diary").innerHTML = html + (shown.length ? `<ol class="road">${days.map(row).join("")}</ol>${show < months.length ? `<button type="button" class="earlier" id="earlier">earlier</button>` : ""}`
      : name ? (html.includes("data-cook") ? `<p class="hint">Not cooked yet.</p>` : "") : `<p class="lead">What you cook gathers here. A title is enough.</p>`);
  }

  // ---- A recipe: one page to read and to change it. ----
  const makes = (r, k) => { const m = Format.makes(r.makes); return `${Format.count(m.n * k)} ${m.what}`; };
  // Each ingredient's name, then with baker's math its share of the flour, then the amount.
  const share = l => l.part !== undefined ? Format.amount(l.part, "part") : l.pct !== undefined ? Format.percent(l.pct) : "";
  const amounts = (kind, list) => `<ul class="amounts${kind === "baking" ? " shares" : ""}">${list.map(l => `<li><span>${esc(l.name)}${l.note ? `<small>${esc(l.note)}</small>` : ""}</span>${kind === "baking" ? `<b>${share(l)}</b>` : ""}<b>${esc(Format.amount(l.q, l.unit))}</b></li>`).join("")}</ul>`;
  const scales = {}, using = {};   // how many times each recipe, or how much flour, until the app is closed
  function scaled(id, times) {
    const r = Store.get(id), w = r && Format.work(r);
    delete scales[id]; delete using[id];
    if (!r || times === 1) return;
    if (r.kind === "baking" && w.base > 0) using[id] = w.flour * times; else scales[id] = times;
  }

  // One more or one less of what it makes; below one, by halves.
  function stepped(n, more) {
    const step = more ? (n < 1 ? .5 : 1) : (n <= 1 ? .5 : 1);
    return Math.max(.5, more ? Math.floor(n / step + 1e-6) * step + step : Math.ceil(n / step - 1e-6) * step - step);
  }

  // The index card at the bottom right, under the thumb, shows a recipe by hand, and from the same place takes you back. It is filled in while the card shows.
  // before: what stands beside it, which is how much to make.
  const switcher = (on, before = "") => `<div class="bar corner">${before}<button type="button" class="switch" aria-label="${on ? "back to plain type" : "show it handwritten"}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9.5h18M6.5 12.7h11M6.5 15.7h7"/></svg></button></div>`;

  const FIELDS = ["name", "kind", "ratio", "flourUsed", "makes", "ingredients", "steps", "time", "from"], TYPED = ["name", "makes", "ingredients", "steps", "time", "from"];
  const RATIOS = { percent: "% of the flour", parts: "parts", weight: "grams" };   // with baker's math, which is kind "baking"
  const EXAMPLES = { cooking: "onions 2, sliced&#10;tomatoes 400 g&#10;salt", percent: "flour 100&#10;milk 200&#10;salt 1&#10;eggs 3 pcs", parts: "flour 1&#10;milk 2&#10;eggs 3 pcs", weight: "flour 250 g&#10;milk 500 g&#10;eggs 3" };
  const HINTS = { percent: "A number on its own is a percentage. For things you count, write eggs 3 pcs.", parts: "A number on its own is a part. For things you count, write eggs 3 pcs." };
  const PROBLEMS = { "too much": "The flour percentages leave no room for the flour in grams.", "no weight": "Give the flour an amount.", mixed: "Give all the flour in parts. How many grams you used goes below." };
  // A choice of several, ticked as on the page where a cookbook's recipes are chosen.
  const tick = (key, name, on) => `<button type="button" class="tick" role="checkbox" aria-checked="${on}" data-${key}="${esc(name)}"><i aria-hidden="true"></i><span>${esc(name)}</span></button>`;
  // Under the ingredients while you type them: with baker's math what they come to, and what is still needed for it.
  function reading(d) {
    if (d.kind !== "baking" || !d.ingredients.trim()) return "";
    const w = Format.work(d), weighed = w.list.filter(l => ["g", "%", "part"].includes(l.unit));
    const ask = w.problem === "no flour" || d.flours.length ? `<p class="label">which of these is flour?</p>${weighed.map(l => tick("flour", l.name, !!l.flour)).join("")}`
      : w.problem === "volume" ? `<p class="label">baker's math needs the flour by weight</p><button type="button" class="plus" data-weigh>count 1 dl as 60 g</button>`
      : w.problem === "not 100" ? `<p class="message">The flours add up to ${Format.percent(w.shares)}. Together they should be 100%.</p>` : w.problem ? `<p class="message">${PROBLEMS[w.problem]}</p>` : "";
    return `<p class="label">comes to</p>${amounts(d.kind, w.list)}${ask}`;
  }

  // Reading, only the name stands out. A new recipe, or "edit", has everything to type in on the same page, and one "done", under the thumb, that saves it all.
  // What is typed is kept as a draft at once, so nothing is lost by leaving.
  function recipe(id, change = false) {
    if (!Store.get(id)) return location.replace("#recipes");
    const inOrder = names => [...new Set(names)].sort((a, b) => a.localeCompare(b));
    const draft = Store.draft(id);
    let r, d, shelves, editing = change || !!draft || Format.empty(Store.get(id)), hand = false, back = false;
    // What is saved now, with what was typed on top of it.
    const start = typed => {
      r = Store.get(id);
      d = { ...Format.upgrade({ ...r, ...typed }), added: typed?.added || [], books: typed?.books || r.books };
      d.ingredients = typed ? d.ingredients : Format.nameFirst(d.ingredients);
      shelves = inOrder([...Store.books().map(b => b.name), ...d.books]);
    };
    start(draft);
    const unchanged = () => FIELDS.every(f => f === "ingredients" ? d[f] === r[f] || d[f] === Format.nameFirst(r[f]) : d[f] === r[f]) && ["photos", "books", "flours"].every(f => String(d[f]) === String(r[f]));
    const say = text => { const m = $("#message"); if (m) m.textContent = text; };
    const FULL = "This browser is out of room, so this couldn't be saved.";
    const keep = () => { try { Store.keepDraft(id, unchanged() ? null : d); } catch (e) { say(FULL); } };

    // Saves what was typed. False when something has to be put right first.
    function save() {
      const list = Format.read(d), name = Format.title(d.name), bake = d.kind === "baking";
      if (!name) { say("Give it a name first."); return false; }
      if (d.time.trim() && !Format.minutes(d.time)) { say("Write the cooking time as a number of minutes, like 45."); return false; }
      if (unchanged()) { Store.keepDraft(id, null); return true; }
      const m = Format.makes(d.makes), before = r, cut = ["ingredients", "steps"].find(f => before[f].trim() && !d[f].trim());
      const write = (fields, books, added) => {
        Store.save(id, fields, added);
        for (const s of books) Store.shelve(s);
        for (const s of inOrder([...shelves, ...before.books])) Store.shelve(s, id, fields.name, books.includes(s));
      };
      try {
        write({ name, kind: d.kind, ratio: d.ratio, flourUsed: bake && d.ratio !== "weight" ? d.flourUsed : 0, makes: d.makes.trim() ? `${Format.count(m.n)} ${m.what}` : "", ingredients: list.map(Format.tidy).join("\n"), steps: Format.steps(d.steps).join("\n"),
          meals: [], time: Format.duration(Format.minutes(d.time)), from: d.from.trim(), flours: d.flours.filter(n => list.some(l => l.name === n)), photos: d.photos }, d.books, d.added);
      } catch (e) { say(FULL); return false; }
      Store.keepDraft(id, null);
      delete scales[id]; delete using[id];
      const gone = before.photos.filter(n => !d.photos.includes(n));
      start();
      quietly();
      const back = () => { write(Object.fromEntries([...FIELDS, "flours", "photos"].map(f => [f, before[f]])), before.books, gone); quietly(); route(); };
      if (cut || gone.length) toast(cut ? `${cut} taken out` : "photo removed", back, () => {});
      return true;
    }

    // Everything that can be typed, laid out as the page reads, without boxes. As in Fairbairn, what to type stands in its place, and "done" is at the bottom right.
    function form() {
      const bake = d.kind === "baking", ratios = bake && d.ratio !== "weight";
      const field = (name, label, attributes, value) => `<input id="${name}" aria-label="${label}" autocomplete="off" autocapitalize="off" enterkeyhint="next" ${attributes} value="${esc(value)}">`;
      app.innerHTML = `<div class="dish editing"><header class="top"><a href="${cameFrom}">‹ ${esc(listName())}</a></header>
        <div class="sides two-sided"><div>
          ${field("name", "name", `class="title" placeholder="name"`, d.name)}
          <h2>ingredients</h2><textarea id="ingredients" aria-label="ingredients, one per line" rows="1" autocapitalize="off" placeholder="${EXAMPLES[bake ? d.ratio : "cooking"]}">${esc(d.ingredients)}</textarea>
          <div class="tabs" id="math"><button type="button" data-bakers="${bake ? "" : "1"}" aria-pressed="${bake}">baker's math</button></div>${bake ? `<div class="tabs" role="group" aria-label="typed in">${Object.entries(RATIOS).map(([k, text]) => `<button type="button" data-ratio="${k}" aria-pressed="${d.ratio === k}">${text}</button>`).join("")}</div>` : ""}${ratios ? `<p class="hint">${HINTS[d.ratio]}</p>` : ""}
          <div id="reading">${reading(d)}</div>
          ${ratios ? `<label for="flourUsed">how much flour did you use? <small>in grams</small></label><input id="flourUsed" inputmode="decimal" autocomplete="off" placeholder="${Math.round(Format.work({ ...d, flourUsed: 0 }).base) || "250"}" value="${d.flourUsed || ""}">` : ""}
        </div><div>
          <h2>steps</h2><textarea id="steps" aria-label="steps, one per line" rows="1" placeholder="one step per line">${esc(d.steps)}</textarea>
          <h2>the rest</h2>
          ${field("makes", "servings", `placeholder="servings"`, d.makes)}
          ${field("time", "cooking time in minutes", `inputmode="numeric" placeholder="time in minutes"`, Format.duration(Format.minutes(d.time)) || d.time)}
          ${field("from", "source", `placeholder="source, a link or a book"`, d.from)}
          <div id="photos"></div><input type="file" id="file" accept="image/*" multiple hidden>
          <h2>cookbooks</h2><div id="shelves" class="tabs" role="group" aria-label="cookbooks"></div>
          <button type="button" id="away">delete recipe</button>
        </div></div>
        <div class="bar"><p class="message" id="message" role="alert"></p><div id="unit"></div><button type="button" id="done">done</button></div></div>`;
      const box = $("#ingredients"), at = () => { const from = box.value.lastIndexOf("\n", box.selectionStart - 1) + 1, end = box.value.indexOf("\n", from); return [from, end < 0 ? box.value.length : end]; };
      // Beside "done" while an ingredient is typed: its usual units, or the ones that match. With baker's math in % or parts, a number on its own is a share, so there it's only the names.
      const offer = () => {
        if (document.activeElement !== box) { $("#unit").innerHTML = ""; return; }
        const [from, end] = at(), text = box.value.slice(from, end), others = Format.lines(box.value.slice(0, from) + box.value.slice(end)).map(l => Find.same(l.name));
        const units = d.kind === "baking" && d.ratio !== "weight" ? "" : unitsFor(text), names = units ? "" : fitting(text, others);
        $("#unit").innerHTML = units || (names && `<span class="units" role="group" aria-label="ingredients that match">${names}</span>`);
        $("#unit").scrollLeft = 0;
      };
      box.addEventListener("keyup", offer); box.addEventListener("input", offer); box.addEventListener("click", offer); box.addEventListener("focus", offer); box.addEventListener("blur", offer);
      $("#unit").onpointerdown = e => e.preventDefault();   // the keyboard stays
      $("#unit").onclick = e => { const b = e.target.closest("button"); if (!b || b.dataset.unit === "pcs") return; const [from, end] = at(), text = box.value.slice(from, end); box.setRangeText("add" in b.dataset ? withName(text, b.dataset.add) : withUnit(text, b.dataset.unit), from, end, "end"); box.dispatchEvent(new Event("input", { bubbles: true })); };
      reshelve();
      pictures();
      mathToo();
      $$("textarea").forEach(grow);
      aboveKeyboard($(".bar"));
    }
    // Baker's math is only offered once there is something to count.
    const mathToo = () => { $("#math").hidden = d.kind !== "baking" && !d.ingredients.trim(); };
    const pictures = () => { $("#photos").innerHTML = (d.photos.length ? shots(d.photos, true) : "") + `<button type="button" class="plus" id="add">+ ${d.photos.length ? "another photo" : "photo"}</button>`; fillShots(); };
    // A box is as high as what is in it, so that only the page scrolls. The line being typed stays clear of "done".
    function grow(box) {
      const y = scrollY;
      box.style.height = "auto";
      box.style.height = box.scrollHeight + "px";
      scrollTo(0, y);
      const over = box.getBoundingClientRect().bottom + 8 - $(".bar").getBoundingClientRect().top;
      if (over > 0 && document.activeElement === box && box.selectionEnd === box.value.length) scrollBy(0, over);
    }

    function draw() {
      if (editing) return form();
      const bake = r.kind === "baking", k = scales[id] || 1, w = Format.work(r, { k, flour: using[id] }), counts = bake && w.perFlour > 0;
      const size = counts && w.base ? w.flour / w.base : k, source = Format.link(r.from), steps = Format.steps(r.steps), time = Format.duration(Format.minutes(r.time)), shown = (r.makes || w.list.length) && !(counts && !w.base), scaling = shown && w.list.some(l => l.q);
      const from = source ? `<a href="${esc(source.url)}" target="_blank" rel="noopener">${source.video ? "watch on youtube" : "open " + esc(source.site)} ›</a>` : r.from ? `from ${esc(r.from)}` : "";
      const part = html => html ? `<section>${html}</section>` : "", title = `<h1 class="title">${esc(r.name)}</h1>`;
      const list = part(w.list.length && `<h2>ingredients</h2><div id="amounts">${amounts(r.kind, w.list)}</div>`), method = part(steps.length && `<h2>steps</h2><ol>${steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>`);
      if (hand) {
        app.innerHTML = indexCard([`${title}${shown ? `<p class="meta">${esc(makes(r, size))}</p>` : ""}${list}`, method && `<p class="title">${esc(r.name)}</p>${method}`]);
        return;
      }
      // What it makes is at the bottom, where it can be changed while you cook. It is only told here when there is nothing to scale.
      const told = [shown && !scaling && esc(makes(r, 1)), time].filter(Boolean).join(", "), facts = told && `<p>${told}</p>`;
      const grams = `<label>flour, g<input id="flour" inputmode="decimal" autocomplete="off" enterkeyhint="done"></label><label>everything, g<input id="dough" inputmode="decimal" autocomplete="off" enterkeyhint="done"></label>`;
      const flour = counts && !w.base ? `<div class="two">${grams}</div><p class="hint">Type how much flour you're using to see the amounts.</p>` : "";
      const scale = scaling ? `<div class="scale" role="group" aria-label="how much to make">${counts ? `<div class="two" id="grams" hidden>${grams}</div>` : ""}<button type="button" data-more="" aria-label="make less">−</button><label><span><input id="many" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="how many ${esc(Format.makes(r.makes).what)}"><span>${esc(Format.makes(r.makes).what)}</span></span><small id="usual" role="status"></small></label><button type="button" data-more="1" aria-label="make more">+</button></div>` : "";
      app.innerHTML = `<div class="dish"><header class="top"><a href="${cameFrom}">‹ ${esc(listName())}</a><button type="button" id="edit">edit</button></header>
        <div class="sides${steps.length ? " two-sided" : ""}"><div>${part(title)}
          <div class="meta">${facts}${part(esc(r.books.join(", ")))}${past(id) ? `<p><a href="${to("log", id)}">${past(id)} ›</a></p>` : ""}${part(from)}</div>${flour}${list}</div><div>${method}${made()}</div></div>
        ${r.photos.length ? `<section><h2>${r.photos.length > 1 ? "photos" : "photo"}</h2>${shots(r.photos)}</section>` : ""}<p class="message" id="message" role="alert"></p>${switcher(false, scale)}</div>`;
      fillShots();
      if ($("#flour")) sizes(w);
      if (!scaling) return;
      tell(size);
      const many = $("#many");
      many.onfocus = () => { if ($("#grams")) $("#grams").hidden = false; setTimeout(() => many.select()); };
      many.onblur = () => tell(factor(working()));   // an emptied one says again what the amounts are for
      aboveKeyboard($(".bar"));
    }
    // "I made this" asks for the day, with the choices of the cooking log, and a tap on one logs it. They stand under it, so that a double tap doesn't log anything.
    let asking = "";   // "days", or "date" for another day
    const made = () => `<div class="made"><div class="asks"><button type="button" data-made="" aria-expanded="${!!asking}">I made this</button><button type="button" data-toplan="" aria-expanded="${planning !== null}">add to a meal plan</button></div>
      ${asking ? `<div class="tabs" role="group" aria-label="day"><button type="button" data-made="0">today</button><button type="button" data-made="1">yesterday</button><button type="button" data-made="date" aria-pressed="${asking === "date"}">another day</button></div>` : ""}
      ${asking === "date" ? `<div class="which"><input id="madeon" type="date" aria-label="day" max="${dayOf()}" value="${dayOf(2)}"><button type="button" data-made="on">log it</button></div>` : ""}${planning === null ? "" : toPlan()}</div>`;
    function madeIt(what) {
      const field = $("#madeon"), ask = to => { asking = to; planning = null; again(); $(`[data-made="${what}"]`).focus({ preventScroll: true }); };
      if (!what) return ask(asking ? "" : "days");
      if (what === "date") return ask("date");
      if (what === "on" && !(field.value && field.value <= dayOf())) return field.focus();
      const day = what === "on" ? field.value : dayOf(Number(what)), { name } = r;
      try { Store.cook(day, id, name); } catch (e) { return say("This browser is out of room, so it couldn't be logged."); }
      what = "";
      ask("");
      quietly();
      toast(`${name} logged for ${dayName(day)}`, () => {
        Store.cook(day, id, name, false);
        if (onLog()) logged(); else if (!$(".editing")) { const y = scrollY; route(); scrollTo(0, y); }
        quietly();
      }, () => {});
    }
    // "Add to a meal plan" stands beside it: the plans that aren't over, and for the one you tap its meals and the days still to come, with the dots of its board. A tap on a day puts the recipe there or takes it off, for as much as the page shows now.
    let planning = null, atMeal = "";   // planning: the name of the plan, "" until one is tapped, or null when it's closed. atMeal: the meal that was tapped
    const open = () => { const next = weekOf(1); return [...coming().filter(p => p.name !== next.name && Plan.range(p.name).to >= dayOf()), next].sort((a, b) => Plan.range(a.name).from < Plan.range(b.name).from ? -1 : 1); };
    // What the recipe is in the open plan. In an occasion it's made once, and there are no meals.
    function inPlan() {
      const p = planOf(planning), party = p.people > 0, all = p.dishes.filter(x => x.id === id), meal = party ? "dinner" : atMeal || all[0]?.slot.split(" ")[1] || "dinner";
      const days = (party && p.prep ? Plan.cookingDays(planning) : Plan.days(planning)).filter(x => x.date >= dayOf()), mine = party ? all : all.filter(x => x.slot.endsWith(" " + meal));
      return { party, meal, days, mine, on: day => mine.find(x => x.slot === `${day} ${meal}`) || (party && !p.prep ? mine[0] : undefined) };
    }
    const amount = () => Math.round(factor(working()) * 100) / 100;
    function toPlan() {
      const plans = open().map(p => { const at = Plan.range(p.name); return `<button type="button" data-toplan="${esc(p.name)}" aria-pressed="${planning === p.name}">${esc(planName(p.name))}${at.called ? ` <small>${daysName(at)}</small>` : ""}</button>`; }).join("");
      if (!planning) return `<div class="toplan"><div class="tabs" role="group" aria-label="meal plan">${plans}</div></div>`;
      const { party, meal, days, on } = inPlan();
      const day = ({ day, date }) => { const x = on(day), did = !!x?.done.length; return `<button type="button" class="col${date === dayOf() ? " now" : ""}" data-onday="${day}" aria-pressed="${!!x}" aria-label="${weekday(date)} ${short(date)}${did ? ", made" : ""}"><b>${weekday(date)[0]}</b>${Number(date.slice(8))}<span class="dot${x ? " on" : ""}${did ? " did" : ""}${date === dayOf() ? " now" : ""}"><i></i></span></button>`; };
      return `<div class="toplan"><div class="tabs" role="group" aria-label="meal plan">${plans}</div>
        ${party ? "" : `<div class="tabs" role="group" aria-label="meal">${Format.MEALS.map(m => `<button type="button" data-atmeal="${m}" aria-pressed="${m === meal}">${m}</button>`).join("")}</div>`}
        <div class="ondays" role="group" aria-label="day">${days.map(day).join("")}</div><p class="hint"><a href="${to("plan", planning)}">see the plan ›</a></p></div>`;
    }
    function plot(key, value) {
      if (key === "toplan") { planning = value || (planning === null ? "" : null); asking = atMeal = ""; if (planning === "" && open().length === 1) planning = open()[0].name; }
      if (key === "atmeal") atMeal = value;
      if (key === "onday") {
        const { party, meal, mine, on } = inPlan(), x = on(value), slot = `${value} ${meal}`, k = amount(), { name } = r;
        if (x?.done.length || party && mine.some(m => m.done.length)) return toast(`${name} is already made`, null, () => {});
        atMeal = meal;
        try {
          if (x) Store.plan(planning, x.slot, id, name, false);
          else {
            // It stays as much as it is on the other days, unless the page shows something else now.
            const before = mine.find(m => m.set), times = k !== 1 ? k : before?.times;
            Store.plan(planning, slot, id, name);
            if (times) Store.times(planning, { slot, id, name }, times);
            if (party) for (const m of mine) Store.plan(planning, m.slot, id, name, false);
          }
        } catch (e) { return say("This browser is out of room, so it couldn't be planned."); }
        soon();
      }
      again();
      $(`[data-${key}="${CSS.escape(value)}"]`)?.focus({ preventScroll: true });
      $(".toplan")?.scrollIntoView({ block: "nearest" });
    }
    // By hand it is an index card: the ingredients on the front and the steps on the back, each under the name.
    // It fills the screen, and all there is to tap is the switcher, back to plain type, and the card itself, which turns over. On a bigger screen both sides show, and there is only the switcher. The amounts are for the servings chosen in plain type.
    const indexCard = sides => `<div class="dish hand"><div class="index">${sides.filter(Boolean).map((side, n, { length }) => `<div${back === !!n ? "" : " hidden"}>${side}${length > 1 ? `<button type="button" class="turn">${n ? "ingredients" : "steps"} ↻</button>` : ""}</div>`).join("")}</div>${switcher(true)}</div>`;
    async function turn() {
      const card = $(".index"), sides = [...card.children], still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (sides.every(s => s.offsetWidth) || card.getAnimations().length) return;   // all of it shows, on a bigger screen or without steps
      // It turns around the middle of what is on screen, with a glimpse of the table behind it.
      card.style.transformOrigin = `50% ${innerHeight / 2 - card.getBoundingClientRect().top}px`;
      if (!still) document.documentElement.classList.add("turning");
      const swing = (from, to, easing) => still ? null : card.animate([from, to].map(a => ({ transform: `perspective(60rem) rotateY(${a}deg)` })), { duration: 170, easing, fill: "forwards" });
      const away = swing(0, 90, "ease-in");
      await away?.finished.catch(() => {});
      back = !back;
      sides.forEach((s, n) => { s.hidden = back !== !!n; });
      // The new side is read from its top.
      scrollTo(0, 0);
      card.style.transformOrigin = `50% ${innerHeight / 2}px`;
      swing(-90, 0, "ease-out")?.finished.then(a => { a.cancel(); document.documentElement.classList.remove("turning"); }, () => {});
      away?.cancel();
      card.querySelector(":scope > :not([hidden]) > .turn").focus({ preventScroll: true });
    }
    const again = () => { const y = scrollY; draw(); scrollTo(0, y); };

    // ---- Reading: how much to make ----
    function sizes(w, typing) { for (const key of ["flour", "dough"]) { const f = $("#" + key); if (f && f !== typing) f.value = w[key] ? Math.round(w[key]) : ""; } }
    const working = () => Format.work(r, { k: scales[id], flour: using[id] });
    const factor = w => r.kind === "baking" && w.base ? w.flour / w.base : scales[id] || 1;
    const setFactor = k => { const { base } = working(); if (r.kind === "baking" && base > 0) using[id] = base * k; else scales[id] = k; };
    // How much is being made, and what the recipe itself makes when that's something else.
    function tell(k, typing) {
      const many = $("#many"), { n } = Format.makes(r.makes);
      if (!many) return;
      if (many !== typing) many.value = Format.count(n * k);
      many.style.width = Math.max(1, many.value.length) + .3 + "ch";
      $("#usual").textContent = Math.abs(k - 1) < .001 ? "" : `recipe makes ${Format.count(n)}`;
    }
    function resize(typing) {
      const w = working();
      tell(factor(w), typing);
      $("#amounts").innerHTML = amounts(r.kind, w.list);
      sizes(w, typing);
    }

    // ---- Changing ----
    function done() {
      if (!save()) return;
      if (Format.empty(r)) return location.replace(cameFrom);   // still only a title: it waits under "to fill in"
      editing = false;
      history.replaceState(null, "", to("recipe", id));
      draw();
      scrollTo(0, 0);
    }
    const reshelve = () => { $("#shelves").innerHTML = shelves.map(b => `<button type="button" role="checkbox" aria-checked="${d.books.includes(b)}" data-book="${esc(b)}">${esc(b)}</button>`).join("") + `<button type="button" data-newbook>+ new</button>`; };
    const nameBook = () => {
      $("[data-newbook]").outerHTML = `<input id="bookname" placeholder="name it" aria-label="name the new cookbook" autocapitalize="off" enterkeyhint="done">`;
      const field = $("#bookname"), add = () => {
        const name = Format.title(field.value);
        if (name) { shelves = inOrder([...shelves, name]); d.books = inOrder([...d.books, name]); keep(); }
      };
      field.focus();
      field.onkeydown = e => { if (e.key !== "Enter" || e.isComposing) return; e.preventDefault(); e.stopPropagation(); add(); field.onblur = null; reshelve(); $("[data-newbook]").focus({ preventScroll: true }); };
      // Tapping elsewhere adds it too. It is drawn a moment later, so that nothing moves under the finger.
      field.onblur = () => { add(); setTimeout(() => { if (field.isConnected) reshelve(); }, 250); };
    };
    const reread = () => { $("#reading").innerHTML = reading(d); };

    draw();
    const page = $(".dish").parentNode;   // stays while the page is drawn again; route() clears what it listens to
    page.oninput = e => {
      const f = e.target.id, value = e.target.value;
      if (f === "flour" || f === "dough") {
        const grams = parseFloat(value.replace(",", "."));
        if (grams > 0) { using[id] = f === "flour" ? grams : grams / working().perFlour; resize(e.target); }
      }
      if (f === "many") {
        const n = /[\d½¼¾⅓⅔⅛]/.test(value) ? Format.makes(value).n : 0;
        if (n > 0 && !/^\s*0*[.,]?0*\s*$/.test(value)) { setFactor(n / Format.makes(r.makes).n); resize(e.target); } else tell(factor(working()), e.target);
      }
      if (f === "flourUsed") { d.flourUsed = Math.max(0, parseFloat(value.replace(",", ".")) || 0); reread(); keep(); }
      if (!TYPED.includes(f)) return;
      d[f] = value;
      if (e.target.tagName === "TEXTAREA") grow(e.target);
      if (f === "ingredients") {
        // A sign that says otherwise wins over the choice below. The cursor stays where it was.
        const has = unit => Format.lines(d.ingredients).some(l => l.unit === unit), ratio = has("%") ? "percent" : has("part") ? "parts" : null;
        if (ratio && !(d.kind === "baking" && d.ratio === ratio)) { const at = e.target.selectionStart; Object.assign(d, { kind: "baking", ratio }); keep(); again(); $("#ingredients").focus({ preventScroll: true }); $("#ingredients").setSelectionRange(at, at); return; }
        reread();
        mathToo();
      }
      say("");
      keep();
    };
    page.onkeydown = e => {
      if (e.key !== "Enter" || e.isComposing) return;
      if (["many", "flour", "dough"].includes(e.target.id)) return e.target.blur();
      // On to the next one, and the last one is done.
      const next = { name: "ingredients", makes: "time", time: "from", from: "" }[e.target.id];
      if (next === undefined) return;
      e.preventDefault();
      if (next) $("#" + next).focus(); else done();
    };
    page.onclick = e => {
      const b = e.target.closest("button");
      if ($("#grams") && !e.target.closest(".scale")) $("#grams").hidden = true;
      // The whole card turns, except where there is something else to tap.
      if (b ? b.classList.contains("turn") : e.target.closest(".index") && getSelection().isCollapsed) return turn();
      if (!b) return;
      const { bakers, ratio, more } = b.dataset;
      if (b.classList.contains("switch")) { hand = !hand; back = false; draw(); scrollTo(0, 0); return $(".switch").focus({ preventScroll: true }); }
      if ("made" in b.dataset) return madeIt(b.dataset.made);
      for (const key of ["toplan", "atmeal", "onday"]) if (key in b.dataset) return plot(key, b.dataset[key]);
      if (b.id === "edit") { editing = true; start(); draw(); return scrollTo(0, 0); }
      if (b.id === "done") return done();
      if (more !== undefined) {
        const { n } = Format.makes(r.makes);
        setFactor(stepped(n * factor(working()), more) / n);
        return resize();
      }
      if (b.id === "add") return $("#file").click();
      if (b.id === "away") {
        const undo = Store.remove(id);
        Store.keepDraft(id, null);
        location.replace(cameFrom);
        return toast("Recipe deleted", () => { undo(); route(); quietly(); }, quietly);
      }
      if (b.dataset.drop) { d.photos = d.photos.filter(n => n !== b.dataset.drop); keep(); return pictures(); }
      if (bakers !== undefined && !!bakers !== (d.kind === "baking")) {
        // Amounts already typed in grams stay grams, and get their percentages beside them.
        const signs = Format.lines(d.ingredients).map(l => l.unit);
        if (bakers) d.ratio = signs.includes("%") ? "percent" : signs.includes("part") ? "parts" : signs.includes("g") ? "weight" : "percent";
        d.kind = bakers ? "baking" : "cooking";
        keep(); again(); return $("[data-bakers]").focus({ preventScroll: true });
      }
      if (ratio && ratio !== d.ratio) { d.ingredients = Format.nameFirst(Format.reratio(d, ratio)); d.ratio = ratio; keep(); again(); return $(`[data-ratio="${ratio}"]`).focus({ preventScroll: true }); }
      if (b.dataset.book) { const s = b.dataset.book, on = !d.books.includes(s); d.books = shelves.filter(x => x === s ? on : d.books.includes(x)); b.setAttribute("aria-checked", on); return keep(); }
      if ("newbook" in b.dataset) return nameBook();
      if (b.dataset.flour) { const n = b.dataset.flour; d.flours = d.flours.includes(n) ? d.flours.filter(x => x !== n) : [...d.flours, n]; keep(); return reread(); }
      if ("weigh" in b.dataset) { d.ingredients = Format.nameFirst(Format.weigh(d)); keep(); return again(); }
    };
    page.onchange = async e => {
      if (e.target.id === "time") e.target.value = Format.duration(Format.minutes(d.time)) || d.time;
      if (e.target.id !== "file") return;
      const files = [...e.target.files], at = location.hash;
      $("#add").disabled = true; $("#add").textContent = "adding…";
      const names = [];
      for (const f of files) try { names.push(await Photos.add(f)); } catch (err) {}
      // Kept also when you have gone to another page meanwhile.
      if (location.hash !== at || !$("#photos")) {
        const now = Store.get(id), draft = Store.draft(id), more = kept => [...kept, ...names];
        if (now && names.length && draft) Store.keepDraft(id, { ...draft, photos: more(draft.photos || now.photos), added: more(draft.added || []) });
        else if (now && names.length) { Store.save(id, { name: now.name, photos: more(now.photos) }, names); quietly(); }
        return;
      }
      d.photos = [...d.photos, ...names]; d.added = [...d.added, ...names];
      keep();
      pictures();
      if (names.length < files.length) say(names.length ? "Some of the photos couldn't be added." : "That photo couldn't be added. Try another one.");
    };
  }
  // A new recipe starts with its title, on the recipes page. What an older version left half written becomes a recipe of its own.
  function fresh() {
    const draft = Store.draft("new");
    if (!draft) return location.replace("#recipes");
    const { added = [], books = [], ...d } = Format.upgrade(draft), name = Format.title(d.name) || "my recipe";
    let id;
    try { id = Store.save("new", { ...d, name }, added); for (const s of books) { Store.shelve(s); Store.shelve(s, id, name); } } catch (e) { return location.replace("#recipes"); }
    Store.keepDraft("new", null);
    location.replace(to("edit", id));
    quietly();
  }

  // ---- Photos ----
  const shots = (names, remove) => `<ul class="shots">${names.map(n => `<li><button type="button" class="shot" data-shot="${esc(n)}" aria-label="see the photo larger"><span>loading</span></button>${remove ? `<button type="button" class="quiet" data-drop="${esc(n)}">remove</button>` : ""}</li>`).join("")}</ul>`;
  function fillShots() {
    $$("[data-shot]").forEach(async b => {
      const url = await Photos.url(b.dataset.shot);
      if (!url) { b.textContent = "This photo isn't on this device. Connect to GitHub to see it."; b.disabled = true; return; }
      b.innerHTML = `<img alt="photo of the recipe" src="${url}">`;
      b.onclick = () => { const d = document.getElementById("viewer"); d.innerHTML = `<button type="button">close</button><img alt="photo of the recipe" src="${url}">`; d.onclick = () => d.close(); d.showModal(); };
    });
  }

  // An iPhone keeps what is fixed at the bottom behind its keyboard. The visual viewport says how much is covered, as in Fairbairn.
  function aboveKeyboard(bar) {
    const seen = window.visualViewport;
    if (!seen) return;
    const lift = () => { const covered = innerHeight - seen.height - seen.offsetTop; bar.style.bottom = covered > 1 ? covered + "px" : ""; bar.classList.toggle("lifted", covered > 1); };
    seen.onresize = seen.onscroll = lift;
    lift();
  }

  // A line at the bottom with an undo. `after` runs once it is too late to undo.
  let pending;
  function toast(text, undo, after) {
    if (pending) pending();
    toastAt.innerHTML = `<div>${esc(text)}${undo ? `<button type="button">undo</button>` : ""}</div>`;
    const end = () => { clearTimeout(timer); pending = null; toastAt.innerHTML = ""; };
    const timer = setTimeout(() => { end(); after(); }, 8000);
    pending = () => { end(); after(); };
    if (undo) toastAt.querySelector("button").onclick = () => { end(); undo(); };
  }

  // ---- Settings, laid out as in every app. The look is /settings.css, on the launchpad's site. ----
  const row = (to, text, note = "") => `<a class="s-row" href="${to}"><span>${text}</span><span class="s-note">${note} &nbsp;→</span></a>`;
  // The theme, the texture and the typeface have a page of their own, filled by /looks.js. The row is hidden where the themes can't be loaded.
  function customize() {
    if (!RasoiTheme.available) return settings();
    app.innerHTML = `<div class="settings">${top("settings", "#settings")}<h1 class="title">customize</h1><div id="looks"></div></div>`;
    Looks.show($("#looks"), RasoiTheme);
  }
  function settings() {
    app.innerHTML = `<div class="settings">${top()}<h1 class="title">settings</h1>
      ${RasoiTheme.available ? `<div class="s-group">${row("#customize", "customize", Looks.name(RasoiTheme))}</div>` : ""}
      <div class="s-group">${row("#sync", "github sync", Store.hasToken() ? "connected" : "not connected")}${row("/", "launchpad", "your other apps")}</div>
      <div class="s-group">${row("#versions", `rasoi ${VERSION}`, "release notes")}${row("#sources", "sources")}</div></div>`;
  }
  function sources() {
    app.innerHTML = `<div class="settings">${top("settings", "#settings")}<h1 class="title">sources</h1>
      <p class="s-print">In baker's math all the flour together is 100%, and everything else is a share of it. Flour given in dl is counted as 60 g per dl when you ask for it, which fits wheat flour best.</p>
      <p class="s-print">The <a href="https://github.com/ivaturi/rasoi" target="_blank" rel="noopener">code</a> is MIT licensed. The typefaces are <a href="/fonts/Lora-OFL.txt">Lora</a>, <a href="/fonts/SpaceGrotesk-OFL.txt">Space Grotesk</a>, <a href="fonts/Inter-OFL.txt">Inter</a> and, for the handwriting, <a href="fonts/LaBelleAurore-OFL.txt">La Belle Aurore</a> by Kimberly Geswein (SIL Open Font License).</p>
      <p class="s-print">Nothing you do here is counted, or sent anywhere except to your own private repository.</p></div>`;
  }

  // What went wrong, in plain words.
  function why(e) {
    if (e.status === 401) return "GitHub didn't accept that token. Check that you copied all of it, and that it hasn't expired.";
    if (e.status === 403 || e.status === 404) return e.method === "GET" ? "The token works, but it can't open rasoi-recipes. Under “Repository access”, pick “Only select repositories” and then rasoi-recipes."
      : "The token can read your recipes but not save them. Under “Permissions”, set Contents to “Read and write”.";
    if (e.newer) return "Your recipes were saved by a newer Rasoi. Close Rasoi and open it again to get it.";
    if (e.broken) return `Rasoi can't read ${e.broken} on GitHub. Mend it there, or ask Claude to.`;
    if (e.status === 0) return "Couldn't reach GitHub. Check that you're online and try again.";
    return e.status ? `GitHub had a problem (${e.status}). Try again in a while.` : "That didn't work. This browser may be out of room.";
  }
  function sync(message = "") {
    const on = Store.hasToken(), last = Store.lastSync();
    app.innerHTML = `${top("settings", "#settings")}
      <form id="connect" class="page" action="#" method="post" autocomplete="on">
        <h1 class="title">${on ? "Saved in your private repository" : "Save in your private repository"}</h1>
        ${on ? `<p>Each recipe is a file in <a href="https://github.com/${Store.REPO}" target="_blank" rel="noopener">rasoi-recipes</a> on GitHub, with its photos beside it. Rasoi syncs when you open it and when you save.</p>
            <p>${last ? `Last synced ${new Date(last).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.` : "Not synced yet."}</p>`
          : `<p>Your recipes are only on this device. To keep them safe and see them on your other devices, connect a GitHub token, once on each device.</p>
            <ol class="steps"><li><a href="${TOKEN_URL}" target="_blank" rel="noopener">Create a token on GitHub</a></li><li>Under “Repository access”, pick “Only select repositories”, then rasoi-recipes.</li><li>Create it, copy it and paste it here.</li></ol>
            <input class="vh" type="text" name="username" autocomplete="username" value="Rasoi" readonly tabindex="-1" aria-hidden="true">
            <input id="token" name="password" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" placeholder="github_pat_…" aria-label="GitHub token">`}
        <p class="message" role="status">${esc(message)}</p>
        ${on ? `<button type="button" class="go" id="now">sync now</button><button type="button" class="quiet" id="off">disconnect from github sync</button>` : `<button class="go">connect</button>`}</form>`;
    const busy = text => { $$("form button").forEach(b => b.disabled = true); $(".message").textContent = text; };
    const stay = text => { if (location.hash === "#sync") sync(text); };
    $("#connect").onsubmit = e => {
      e.preventDefault();
      if (on) return;
      const token = $("#token").value.trim();
      if (!token) return $("#token").focus();
      busy("Connecting…");
      Store.connect(token).then(() => stay("Done. Your recipes are saved on GitHub."), e => stay(why(e)));
    };
    if (!on) return;
    $("#now").onclick = () => { busy("Syncing…"); Store.sync().then(() => stay("Synced."), e => stay(why(e) + " Everything is still on this device.")); };
    $("#off").onclick = () => { Store.disconnect(); sync("Disconnected. Your recipes are still on this device."); };
  }

  // The versions are read straight from CHANGELOG.md, so the history is written once.
  function parseLog(md) {
    return md.split(/^## /m).slice(1).map(part => {
      const [, number, name, date] = part.match(/^(\S+) · (.+?)(?: \((\d{4}-\d\d-\d\d)\))?\s*\n/) || [];
      const news = (part.split(/^\*\*.+\*\*\s*$/m)[1] || "").split("\n").filter(l => l.startsWith("- ")).map(l => l.slice(2));
      return { number, name, date, news };
    });
  }
  function versions() {
    const head = `${top("settings", "#settings")}<h1 class="title">versions</h1>`;
    app.innerHTML = head;
    fetch(`CHANGELOG.md?v=${VERSION}`).then(r => r.ok ? r.text() : Promise.reject()).then(md =>
      head + parseLog(md).map(v => `<section class="version"><h2>${esc(v.number)} · ${esc(v.name)}</h2><small>${v.date ? when(v.date) : ""}</small><ul>${v.news.map(n => `<li>${esc(n)}</li>`).join("")}</ul></section>`).join(""),
      () => head + `<p class="lead">Couldn't load it. Check that you're online and try again.</p>`
    ).then(html => { if (location.hash === "#versions") app.innerHTML = html; });
  }

  function route() {
    let name = location.hash.slice(1);
    try { name = decodeURIComponent(name); } catch (e) {}
    const [, screen, id] = name.match(/^(recipe|edit|ingredient|book|choose|log|plan|pick|shop|finish|trip)-(.+)$/s) || [];
    scrollTo(0, 0);
    app.classList.remove("finding", "naming");
    document.documentElement.classList.remove("turning");
    app.onclick = app.oninput = app.onkeydown = app.onchange = null;   // a recipe listens to the whole page
    awake();
    if (unsent && screen !== "choose" && screen !== "pick") { unsent = false; quietly(); }
    if (screen) return ({ recipe, ingredient, edit: id => recipe(id, true), book, choose, log, plan, pick, shop: name => shop(name), finish, trip })[screen](id);
    ({ log: () => log(), recipes: () => recipes(), all: () => recipes(true), uncooked: notCooked, loose: notInBook, empty: toFill, ingredients, planner, occasion, shopping, buying, finish: () => finish(), new: fresh, settings, customize, sync: () => sync(), versions, sources }[name] || home)();
  }
  // The screen stays on while a recipe is open. The browser lets go of it when Rasoi is in the background, and Safari first allows it after a tap.
  let lock, asking = false;
  async function awake() {
    const on = !document.hidden && /^#(recipe|edit)-/.test(location.hash);
    if (!on) { lock?.release().catch(() => {}); lock = null; return; }
    if (asking || lock && !lock.released || !navigator.wakeLock) return;
    asking = true;
    try { lock = await navigator.wakeLock.request("screen"); } catch (e) { return; } finally { asking = false; }
    awake();   // the recipe may have been closed meanwhile
  }
  document.addEventListener("click", awake);
  document.addEventListener("visibilitychange", awake);
  // A screen that is drawn again gives the focus back to what was tapped, and Safari then outlines it. So the outline is only for when a key was used last.
  for (const [event, tapped] of [["pointerdown", true], ["keydown", false]]) addEventListener(event, () => document.documentElement.classList.toggle("tapped", tapped), true);
  addEventListener("hashchange", route);
  route();

  // Sync without a word, and redraw only home and the lists of recipes, so that nothing moves while you read or type.
  function quietly() {
    if (!Store.hasToken()) return;
    const redraw = () => { if (location.hash === "#recipes" || location.hash === "#all") list(); else if (onLog()) logged(); else if ($("#plan")) { if ($("#managing")?.hidden !== false) weekly(); } else if ($("#left")) stock(listOf); else if (location.hash === "#buying" && $("#sum")) allAgain(); else if (/^#?(home|empty|uncooked|loose|ingredients|planner|shopping|(book|ingredient|plan|shop)-.*)?$/.test(location.hash) && !$("#search")?.value && !$("#bookname") && !$("#calendar") && $("#managing")?.hidden !== false) { const y = scrollY; route(); scrollTo(0, y); } };
    Store.sync().then(redraw, redraw);
  }
  quietly();
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !pending) quietly(); });
})();

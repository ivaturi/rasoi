// The screens: home, the cooking log, the recipes, their lists and the cookbooks, a recipe, logging or editing one, settings, customize, sync, versions and sources.
(() => {
  const app = document.getElementById("app"), toastAt = document.getElementById("toast"), VERSION = "0.8.2";
  // GitHub's link for a new token named Rasoi: files read and write, never expires. The repository has to be picked by hand.
  const TOKEN_URL = "https://github.com/settings/personal-access-tokens/new?name=Rasoi&description=Keeps+your+recipes+in+your+private+repository&expires_in=none&contents=write";
  const $ = q => app.querySelector(q), $$ = q => app.querySelectorAll(q);
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const when = date => new Date(date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const top = (title, to = "#home") => `<header class="top"><span>${title}</span><a href="${to}">close</a></header>`;
  const to = (screen, id) => `#${screen}-${encodeURIComponent(id)}`;

  // ---- Home: the way to each part of the kitchen ----
  const SUN = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M19.2 12.0L21.6 12.0M17.1 17.1L18.8 18.8M12.0 19.2L12.0 21.6M6.9 17.1L5.2 18.8M4.8 12.0L2.4 12.0M6.9 6.9L5.2 5.2M12.0 4.8L12.0 2.4M17.1 6.9L18.8 5.2"/></svg>`;
  const GEAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 5.6L10.5 2.9L13.5 2.9L13.7 5.6L15.3 6.3L17.3 4.5L19.5 6.7L17.7 8.7L18.4 10.3L21.1 10.5L21.1 13.5L18.4 13.7L17.7 15.3L19.5 17.3L17.3 19.5L15.3 17.7L13.7 18.4L13.5 21.1L10.5 21.1L10.3 18.4L8.7 17.7L6.7 19.5L4.5 17.3L6.3 15.3L5.6 13.7L2.9 13.5L2.9 10.5L5.6 10.3L6.3 8.7L4.5 6.7L6.7 4.5L8.7 6.3Z"/><circle cx="12" cy="12" r="2.8"/></svg>`;
  function home() {
    const all = Store.all(), empty = all.filter(Format.empty).length, logged = all.length - empty, note = [logged && `${logged} saved`, empty && `${empty} to fill in`].filter(Boolean).join(", "), part = (to, name, note, later) => `<li><a class="part${later ? " later" : ""}" href="#${to}"><b>${name}</b><small>${note}</small></a></li>`;
    app.innerHTML = `<header class="home-top"><div><h1>rasoi</h1><p>your recipes, in one simple format</p></div><a id="gear" href="#settings" aria-label="settings">${GEAR}</a><button id="mode" type="button" role="switch" aria-checked="${RasoiTheme.dark()}" aria-label="dark mode">${SUN}</button></header>
      ${Store.trouble() ? `<a class="trouble" href="#sync">Your recipes aren't being saved to GitHub. See why</a>` : ""}
      <nav aria-label="kitchen"><ul>${part("log", "cooking log", esc(lately()))}${part("recipes", "recipes", note || "add your first one")}${part("planner", "meal planner", "still to come", true)}${part("shopping", "shopping list", "still to come", true)}</ul></nav>`;
    $("#mode").onclick = RasoiTheme.toggle;
  }
  // What was cooked last, for the menu.
  function lately() {
    const log = Store.cooked(), last = log.filter(c => c.day === log[0].day).map(called);
    return log.length ? `${last.slice(0, 2).join(", ")}${last.length > 2 ? ` and ${last.length - 2} more` : ""}, ${dayName(log[0].day)}` : "what did you cook?";
  }
  // A part that has its place in the menu before what it does is decided.
  const later = (title, text) => { app.innerHTML = `${top("")}<h1 class="title">${title}</h1><p class="lead">${text}</p>`; };

  // ---- The recipes, laid out like Fairbairn's shelves: one box to search everything or add a title, the lists that fill themselves, and your cookbooks. ----
  // What matches the word being typed shows as tags under the box. A tapped tag stays there until it's tapped again, or the app is closed.
  const wanted = { text: "", chosen: [] };
  let cameFrom = "#recipes";   // the list a recipe was opened from
  const about = (r, but) => [...r.books.filter(b => b !== but), Format.duration(Format.minutes(r.time))].filter(Boolean).join(", ");
  const started = r => Store.draft(r.id) || r.from || r.steps || r.time;
  const entry = (r, to, but) => `<li><a class="row${Format.empty(r) ? " unfilled" : ""}" href="${to}"><b>${esc(r.name)}</b><small>${esc(Format.empty(r) ? (started(r) ? "started" : "to fill in") : about(r, but) || makes(r, 1))}</small></a></li>`;
  const goTo = (href, text, action) => `<a class="goto" href="${href}"><span>${esc(text)}</span><span>${action} ›</span></a>`;

  // Adding a recipe by its title alone, here and in the cooking log.
  const addTitle = name => Store.save("new", { name, kind: "cooking", ratio: "percent", flourUsed: 0, makes: "", ingredients: "", steps: "", meals: [], time: "", from: "", flours: [], photos: [] });
  // The name of a cookbook is a search, not a new recipe.
  const offer = (name, what) => bookOf(name) ? "" : `<div class="new"><p>“${esc(name)}” is new</p><button type="button" data-add>${what}</button></div>`;

  function recipes() {
    cameFrom = "#recipes";
    app.innerHTML = `${top("")}<h1 class="title">recipes</h1><div id="above"></div>
      <form id="box" autocomplete="off"><input id="search" type="search" placeholder="search everything, or add" aria-label="search names, ingredients and cookbooks, or add a recipe" autocapitalize="off" autocorrect="off" enterkeyhint="search" value="${esc(wanted.text)}"></form>
      <div id="tags" role="group" aria-label="tags"></div><p class="message" id="said" role="alert"></p>
      <p class="count" id="count" role="status"></p><div id="list"></div><div id="newbook"></div>`;
    const field = $("#search"), say = html => { $("#said").innerHTML = html; };
    field.oninput = () => { wanted.text = field.value; say(""); list(); };
    $("#box").onsubmit = e => { e.preventDefault(); field.blur(); };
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
      // The box keeps the cursor, so that several can be added in a row.
      field.focus({ preventScroll: true });
      let id;
      try { id = addTitle(name); }
      catch (e) { return say("This browser is out of room, so it couldn't be added."); }
      Object.assign(wanted, { text: field.value = "", chosen: [] });
      say(`<a href="${to("edit", id)}">fill in ${esc(name)} now</a>`);
      list();
      quietly();
      toast(`${name} added`, () => { if (Store.get(id)) Store.remove(id); Store.keepDraft(id, null); route(); quietly(); }, () => {});
    };
    plusBook();
    list();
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
    const searching = !!name || wanted.chosen.length > 0;
    $("#count").textContent = searching && all.length ? `${found.length} of ${all.length}` : "";
    $("#newbook").hidden = searching || !all.length;
    if (!searching && all.length) { $("#list").innerHTML = overview(all); return; }
    $("#list").innerHTML = (found.length ? `<ul class="rows">${found.map(r => entry(r, to("recipe", r.id))).join("")}</ul>` : "")
      + (!name ? "" : !twin ? offer(name, "add it") : found.includes(twin) ? "" : `<p class="hint">You already have <a href="${to("recipe", twin.id)}">${esc(twin.name)}</a>.</p>`)
      + (all.length || name ? "" : `<p class="lead">Your recipes gather here. Type the title of one you know by heart, and fill it in later.</p>`);
  }
  const howMany = n => n === 1 ? "1 recipe" : `${n} recipes`;
  const uncooked = all => { const cooked = new Set(Store.cooked().map(c => c.id)); return all.filter(r => !cooked.has(r.id)); };
  const loose = all => all.filter(r => !r.books.length);
  function overview(all) {
    const some = list => list.slice(0, 2).map(r => r.name).join(", ") + (list.length > 2 ? ` and ${list.length - 2} more` : "");
    const empty = all.filter(Format.empty), fresh = uncooked(all).length, books = Store.books(), out = loose(all);
    const shelf = (href, name, note = "") => `<li><a class="row" href="${href}"><b>${esc(name)}</b>${note ? `<small>${esc(note)}</small>` : ""}</a></li>`;
    return `<ul class="rows shelves">${shelf("#all", howMany(all.length))}${empty.length ? shelf("#empty", `${empty.length} to fill in`, some(empty)) : ""}${fresh ? shelf("#uncooked", `${fresh} not cooked yet`) : ""}${books.length && out.length ? shelf("#loose", `${out.length} not in a cookbook`, some(out)) : ""}</ul>
      <p class="label yours">your cookbooks</p><ul class="rows">${books.map(b => shelf(to("book", b.name), b.name, howMany(b.ids.length))).join("")}</ul>`;
  }
  // The line that makes a new cookbook. It opens straight on choosing its recipes.
  function plusBook() {
    const at = $("#newbook");
    at.innerHTML = `<button type="button" class="plus">+ new cookbook</button>`;
    at.querySelector("button").onclick = () => {
      at.innerHTML = `<form autocomplete="off"><input id="bookname" placeholder="name the cookbook" aria-label="name the cookbook" autocapitalize="off" enterkeyhint="done"><p class="message" role="alert"></p><button class="go">choose its recipes</button><button type="button" class="quiet">cancel</button></form>`;
      const field = $("#bookname");
      field.focus();
      at.querySelector(".quiet").onclick = plusBook;
      at.querySelector("form").onsubmit = e => {
        e.preventDefault();
        const name = Format.title(field.value);
        if (!name) return field.focus();
        // The name of one you have opens that one.
        try { Store.shelve(name); } catch (err) { at.querySelector(".message").textContent = "This browser is out of room, so it couldn't be made."; return; }
        location.hash = to("choose", name);
      };
    };
  }

  // A list of recipes on a page of its own.
  function listed(hash, title, recipes, none, screen = "recipe") {
    cameFrom = hash;
    app.innerHTML = `${top("", "#recipes")}<h1 class="title">${title}</h1>${recipes.length ? `<ul class="rows">${recipes.map(r => entry(r, to(screen, r.id))).join("")}</ul>` : `<p class="lead">${none}</p>`}`;
  }
  const everyRecipe = () => { const all = Store.all(); listed("#all", howMany(all.length), all, "Your recipes gather here."); };
  const notCooked = () => listed("#uncooked", "not cooked yet", uncooked(Store.all()), "You've cooked them all.");
  const notInBook = () => listed("#loose", "not in a cookbook", loose(Store.all()), "Every recipe is in a cookbook.");
  const toFill = () => listed("#empty", "to fill in", Store.all().filter(Format.empty), "Nothing to fill in. A recipe you add by its title waits here.", "edit");

  // ---- A cookbook ----
  const bookOf = name => Store.books().find(b => b.name === name);
  function book(name) {
    const b = bookOf(name);
    if (!b) return location.replace("#recipes");
    const recipes = Store.all().filter(r => b.ids.includes(r.id));
    cameFrom = to("book", name);
    app.innerHTML = `${top("", "#recipes")}<div class="named"><h1 class="title">${esc(name)}</h1><button type="button" id="manage" aria-expanded="false">rename or remove</button></div>
      <form id="managing" autocomplete="off" hidden><input id="rename" aria-label="name of the cookbook" autocapitalize="off" enterkeyhint="done" value="${esc(name)}"><p class="message" role="alert"></p><button class="go">save name</button><button type="button" class="quiet" id="unbook">remove cookbook, keep its recipes</button></form>
      <div class="count between"><span>${howMany(recipes.length)}</span><a href="${to("choose", name)}">choose recipes</a></div>
      ${recipes.length ? `<ul class="rows">${recipes.map(r => entry(r, to("recipe", r.id), name)).join("")}</ul>` : `<p class="lead">Nothing in this cookbook yet.</p>`}`;
    const form = $("#managing"), say = text => { form.querySelector(".message").textContent = text; };
    $("#manage").onclick = () => { form.hidden = !form.hidden; $("#manage").setAttribute("aria-expanded", !form.hidden); if (!form.hidden) $("#rename").focus(); };
    form.onsubmit = e => {
      e.preventDefault();
      const next = Format.title($("#rename").value);
      if (!next) return $("#rename").focus();
      if (next !== name) {
        if (bookOf(next)) return say(`You already have a cookbook called ${next}.`);
        try { Store.renameBook(name, next); } catch (err) { return say("This browser is out of room, so the name couldn't be changed."); }
        quietly();
      }
      if (next === name) book(name); else location.replace(to("book", next));
    };
    $("#unbook").onclick = () => {
      const undo = Store.removeBook(name);
      location.replace("#recipes");
      toast(`${name} removed`, () => { undo(); route(); quietly(); }, quietly);
    };
  }
  // Every recipe with a tick for those in the cookbook. A tap is kept at once, and sent when you leave the page.
  let unsent = false;
  function choose(name) {
    if (!bookOf(name)) return location.replace("#recipes");
    app.innerHTML = `<header class="top"><span>choose recipes</span><a href="${to("book", name)}">done</a></header><h1 class="title">${esc(name)}</h1>
      <form id="box" autocomplete="off"><input id="pick" type="search" placeholder="search your recipes" aria-label="search your recipes" autocapitalize="off" autocorrect="off" enterkeyhint="search"></form>
      <p class="message" id="said" role="alert"></p><ul id="ticks"></ul>`;
    const field = $("#pick");
    const show = () => {
      const { ids } = bookOf(name), { found } = Find.search(Store.all(), { text: field.value });
      $("#ticks").innerHTML = found.map(r => `<li><button type="button" class="tick" role="checkbox" aria-checked="${ids.includes(r.id)}" data-id="${esc(r.id)}"><i aria-hidden="true"></i><span>${esc(r.name)}</span></button></li>`).join("") || `<li class="lead">No recipe fits.</li>`;
    };
    field.oninput = show;
    $("#box").onsubmit = e => { e.preventDefault(); field.blur(); };
    $("#ticks").onclick = e => {
      const b = e.target.closest("button");
      if (!b) return;
      const on = b.getAttribute("aria-checked") !== "true";
      try { Store.shelve(name, b.dataset.id, Store.get(b.dataset.id).name, on); } catch (err) { $("#said").textContent = "This browser is out of room, so it couldn't be changed."; return; }
      b.setAttribute("aria-checked", on);
      unsent = true;
    };
    unsent = true;   // the cookbook itself may be new
    show();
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
    app.innerHTML = `${top("", only ? to("recipe", id) : undefined)}<h1 class="title">cooking log</h1>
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
  // Below the box: a diary by month, laid out like Fairbairn's activity. While you type, first the recipes that fit, to log one, and then only the days you cooked one of them.
  const FEW = 4;   // how many recipes that fit show at first
  const MONTH = 12;   // show whole months until there are this many dishes
  const monthName = month => new Date(month + "-01T12:00").toLocaleDateString("en-GB", { month: "long", ...(month.slice(0, 4) !== dayOf().slice(0, 4) && { year: "numeric" }) }).toLowerCase();
  function logged() {
    const all = Store.all(), log = Store.cooked(), name = Format.title(cooking.text);
    let html = "", shown = log;
    $("#when").hidden = !name;
    if (name) {
      // Those with the words in their name come before those that only have them among the ingredients.
      const found = cooking.only ? all.filter(r => r.id === cooking.only) : Find.search(all, { text: name }).found, named = Find.search(all.map(r => ({ ...r, ingredients: "", books: [], from: "", time: "" })), { text: name }).found.map(r => r.id);
      const fits = [...found.filter(r => named.includes(r.id)), ...found.filter(r => !named.includes(r.id))], on = cookedOn();
      const line = r => {
        const done = log.filter(c => c.day === on && c.id === r.id).length, text = done ? `logged ${done > 1 ? `${done} times ` : ""}for ${dayName(on)}` : past(r.id, log) || about(r) || (Format.empty(r) ? "to fill in" : makes(r, 1));
        return `<li class="cooked"><button type="button" class="row" data-cook="${esc(r.id)}"><b>${esc(r.name)}</b><small>${esc(text)}</small></button>${done ? `<button type="button" data-drop="${esc(`${on} ${r.id}`)}" aria-label="take ${esc(r.name)} off ${dayName(on)}">×</button>` : ""}</li>`;
      };
      html = (fits.length ? `<ul class="rows">${(cooking.all ? fits : fits.slice(0, FEW)).map(line).join("")}</ul>${!cooking.all && fits.length > FEW ? `<button type="button" class="earlier" id="allfits">all ${fits.length} recipes</button>` : ""}` : "")
        + (cooking.only || all.some(r => r.name.toLowerCase() === name) ? "" : offer(name, "add and log it"));
      // A dish whose recipe was deleted is found by its name.
      const ids = new Set(found.map(r => r.id)), known = new Set(all.map(r => r.id));
      shown = log.filter(c => ids.has(c.id) || !cooking.only && !known.has(c.id) && c.name.toLowerCase().includes(name));
    }
    const byId = Object.fromEntries(all.map(r => [r.id, r])), months = [...new Set(shown.map(c => c.day.slice(0, 7)))], dishes = month => shown.filter(c => c.day.startsWith(month));
    let show = 0;
    for (let n = 0; show < months.length && n < MONTH; show++) n += dishes(months[show]).length;
    show += cooking.months;
    const entry = c => {
      const r = byId[c.id], note = r ? [Format.empty(r) && "to fill in", ...r.books].filter(Boolean).join(", ") : "", text = `<span class="d">${Number(c.day.slice(8))}</span><span>${esc(r ? r.name : c.name)}</span>${note ? `<small>${esc(note)}</small>` : ""}`;
      return `<li>${r ? `<a class="entry" href="${to("recipe", c.id)}">${text}</a>` : `<div class="entry">${text}</div>`}</li>`;
    };
    $("#diary").innerHTML = html + (shown.length ? months.slice(0, show).map(m => `<h2 class="month">${monthName(m)}</h2><ul>${dishes(m).map(entry).join("")}</ul>`).join("") + (show < months.length ? `<button type="button" class="earlier" id="earlier">earlier</button>` : "")
      : name ? "" : `<p class="lead">What you cook gathers here. A title is enough.</p>`);
  }

  // ---- A recipe ----
  const makes = (r, k) => { const m = Format.makes(r.makes); return `${Format.count(m.n * k)} ${m.what}`; };
  // The longest bar is the largest share, so 200% milk is twice as long as the flour.
  const share = l => l.part !== undefined ? Format.amount(l.part, "part") : l.pct !== undefined ? Format.percent(l.pct) : "";
  const shares = (list, most = Math.max(...list.map(l => l.pct || 0))) => list.map(l => `<li class="share"><i style="width:${l.pct ? l.pct / most * 100 : 0}%"></i><span>${esc(l.name)}${l.note ? `<small>${esc(l.note)}</small>` : ""}</span><b>${share(l)}</b><b class="amount">${esc(Format.amount(l.q, l.unit))}</b></li>`).join("");
  const plain = list => list.map(l => `<li class="item"><span>${esc(l.name)}${l.note ? `<small>${esc(l.note)}</small>` : ""}</span><b>${esc(Format.amount(l.q, l.unit))}</b></li>`).join("");
  const amounts = (kind, list) => `<ul>${kind === "baking" ? shares(list) : plain(list)}</ul>`;
  const scales = {}, using = {};   // how many times each recipe, or how much flour, until the app is closed

  // One more or one less of what it makes; below one, by halves.
  function stepped(n, more) {
    const step = more ? (n < 1 ? .5 : 1) : (n <= 1 ? .5 : 1);
    return Math.max(.5, more ? Math.floor(n / step + 1e-6) * step + step : Math.ceil(n / step - 1e-6) * step - step);
  }

  function recipe(id) {
    const r = Store.get(id);
    if (!r) return location.replace("#recipes");
    const now = () => Format.work(r, { k: scales[id], flour: using[id] }), w = now(), ratios = r.kind === "baking" && w.perFlour > 0, source = Format.link(r.from), steps = Format.steps(r.steps), empty = Format.empty(r);
    app.innerHTML = `${top("", cameFrom)}<h1 class="title">${esc(r.name)}</h1>
      <div class="makes" ${empty || ratios && !w.base ? "hidden" : ""}><span id="makes"></span><span><button type="button" data-more="" aria-label="make less">−</button><button type="button" data-more="1" aria-label="make more">+</button></span></div>
      ${about(r) ? `<p class="about">${esc(about(r))}</p>` : ""}
      ${past(id) ? `<a class="source" href="${to("log", id)}">${past(id)}</a>` : ""}
      ${source ? `<a class="source" href="${esc(source.url)}" target="_blank" rel="noopener">${source.video ? "watch on youtube" : "open " + esc(source.site)}</a>` : r.from ? `<p class="source">from ${esc(r.from)}</p>` : ""}
      ${ratios ? `<div class="two"><label>flour, g<input id="flour" inputmode="decimal" autocomplete="off"></label><label>everything, g<input id="dough" inputmode="decimal" autocomplete="off"></label></div>${w.base ? "" : `<p class="hint">Type how much flour you're using to see the amounts.</p>`}` : ""}
      ${empty ? `<p class="lead">No ingredients yet.</p><a class="go fill-in" href="${to("edit", id)}">fill it in</a>` : `<h2>ingredients</h2>`}<div id="amounts"></div>
      ${steps.length ? `<h2>steps</h2><ol class="steps">${steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
      ${r.photos.length ? `<h2>${r.photos.length > 1 ? "photos" : "photo"}</h2>${shots(r.photos)}` : ""}
      ${empty ? "" : `<nav class="bottom"><a href="${to("edit", id)}">edit recipe</a></nav>`}`;
    const show = typing => {
      const w = now(), k = ratios && w.base ? w.flour / w.base : scales[id] || 1;
      $("#makes").textContent = "makes " + makes(r, k);
      $("#amounts").innerHTML = amounts(r.kind, w.list);
      for (const key of ["flour", "dough"]) { const field = $("#" + key); if (field && field !== typing) field.value = w[key] ? Math.round(w[key]) : ""; }
    };
    $$("[data-more]").forEach(b => b.onclick = () => { 
      const n = Format.makes(r.makes).n, w = now(), k = ratios ? w.flour / w.base : scales[id] || 1, next = stepped(n * k, b.dataset.more) / n;
      if (ratios) using[id] = w.base * next; else scales[id] = next;
      show();
    });
    $$(".two input").forEach(field => field.oninput = () => {
      const grams = parseFloat(field.value.replace(",", "."));
      if (grams > 0) { using[id] = field.id === "flour" ? grams : grams / w.perFlour; show(field); }
    });
    show();
    fillShots();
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

  // ---- Logging and editing. Everything typed is kept as a draft at once, so nothing is lost by leaving. ----
  const FIELDS = ["name", "kind", "ratio", "flourUsed", "makes", "ingredients", "steps", "time", "from"], TYPED = ["name", "makes", "ingredients", "steps", "time", "from"];
  const RATIOS = { percent: "% of the flour", parts: "parts", weight: "grams" };   // with baker's math, which is kind "baking"
  const EXAMPLES = { cooking: "2 onions, sliced&#10;400 g tomatoes&#10;salt", percent: "100 flour&#10;200 milk&#10;1 salt&#10;3 pcs eggs", parts: "1 flour&#10;2 milk&#10;3 pcs eggs", weight: "250 g flour&#10;500 g milk&#10;3 eggs" };
  const HINTS = { percent: "A number on its own is a percentage. For things you count, write 3 pcs eggs.", parts: "A number on its own is a part. For things you count, write 3 pcs eggs." };
  const PROBLEMS = { "too much": "The flour percentages leave no room for the flour in grams.", "no weight": "Give the flour an amount.", mixed: "Give all the flour in parts. How many grams you used goes below." };
  function reading(d) {
    if (!d.ingredients.trim()) return "";
    const w = Format.work(d), weighed = w.list.filter(l => ["g", "%", "part"].includes(l.unit));
    const ask = w.problem === "no flour" || d.flours.length ? `<p class="label">which of these is flour?</p><div class="chips">${weighed.map(l => `<button type="button" data-flour="${esc(l.name)}" aria-pressed="${!!l.flour}">${esc(l.name)}</button>`).join("")}</div>`
      : w.problem === "volume" ? `<p class="label">baker's math needs the flour by weight</p><div class="chips"><button type="button" data-weigh>count 1 dl as 60 g</button></div>`
      : w.problem === "not 100" ? `<p class="message">The flours add up to ${Format.percent(w.shares)}. Together they should be 100%.</p>` : w.problem ? `<p class="message">${PROBLEMS[w.problem]}</p>` : "";
    return `<p class="label">reads as</p>${amounts(d.kind, w.list)}${ask}`;
  }
  function edit(key, current) {
    const isNew = key === "new", r = isNew ? null : Store.get(key), back = isNew ? "#recipes" : r && Format.empty(r) ? cameFrom : to("recipe", key);
    if (!isNew && !r) return location.replace("#recipes");
    const d = current || Format.upgrade(Store.draft(key) || { name: "", kind: "cooking", ratio: "percent", flourUsed: 0, makes: "", ingredients: "", steps: "", meals: [], books: [], time: "", from: "", flours: [], photos: [], ...r, added: [] });
    d.books ||= r ? r.books : [];   // a draft from before 0.8.0
    // The cookbooks to choose from. A new one is made when the recipe is saved.
    const inOrder = names => [...new Set(names)].sort((a, b) => a.localeCompare(b));
    let shelves = inOrder([...Store.books().map(b => b.name), ...d.books]);
    const empty = () => isNew && !d.photos.length && !d.books.length && !TYPED.some(f => d[f].trim());
    const unchanged = () => r && FIELDS.every(f => d[f] === r[f]) && ["photos", "books"].every(f => String(d[f]) === String(r[f])) && String(d.flours) === String(r.flours);
    const keep = () => { try { Store.keepDraft(key, empty() || unchanged() ? null : d); } catch (e) { say("This browser is out of room, so this isn't kept if you leave."); } };
    const say = text => { const m = $("#message"); if (m) m.textContent = text; };
    const bake = d.kind === "baking", ratios = bake && d.ratio !== "weight";
    // In baking the ratios come first, then how much flour that was and what it makes.
    const makesField = `<label for="makes">${ratios ? "how much does that make?" : "makes"}</label><input id="makes" placeholder="${bake ? "8 crepes" : "4 servings"}" value="${esc(d.makes)}">`;
    app.innerHTML = `${top(isNew ? "write a recipe" : Format.empty(r) ? "fill in a recipe" : "edit recipe", back)}
      <form id="form" autocomplete="off">
        <label for="name">name</label><input id="name" value="${esc(d.name)}">
        ${bake ? "" : makesField}
        <p class="label" id="how">amounts</p><div class="chips" role="group" aria-labelledby="how">${[["", "as written"], ["1", "baker's math"]].map(([on, text]) => `<button type="button" data-bakers="${on}" aria-pressed="${bake === !!on}">${text}</button>`).join("")}</div>
        ${bake ? `<p class="label" id="in">typed in</p><div class="chips" role="group" aria-labelledby="in">${Object.entries(RATIOS).map(([k, text]) => `<button type="button" data-ratio="${k}" aria-pressed="${d.ratio === k}">${text}</button>`).join("")}</div>` : ""}
        <label for="ingredients">ingredients <small>one per line</small></label><textarea id="ingredients" rows="6" autocapitalize="off" placeholder="${EXAMPLES[bake ? d.ratio : "cooking"]}">${esc(d.ingredients)}</textarea>${ratios ? `<p class="hint">${HINTS[d.ratio]}</p>` : ""}
        <div id="reading">${reading(d)}</div>
        ${ratios ? `<label for="flourUsed">how much flour did you use? <small>in grams</small></label><input id="flourUsed" inputmode="decimal" placeholder="${Math.round(Format.work({ ...d, flourUsed: 0 }).base) || "250"}" value="${d.flourUsed || ""}">` : ""}
        ${bake ? makesField : ""}
        <label for="steps">steps <small>one per line</small></label><textarea id="steps" rows="5">${esc(d.steps)}</textarea>
        <p class="label" id="in-books">cookbooks</p><div class="chips" id="shelves" role="group" aria-labelledby="in-books"></div>
        <label for="time">cooking time <small>in minutes, from start to table</small></label><input id="time" inputmode="numeric" placeholder="45" value="${esc(Format.minutes(d.time) || d.time)}">
        <label for="from">from <small>a link, or the book or magazine</small></label><input id="from" autocapitalize="off" placeholder="https://youtube.com/…" value="${esc(d.from)}">
        <p class="label">photos</p>${d.photos.length ? shots(d.photos, true) : ""}
        <button type="button" class="add" id="add">add a photo</button><input type="file" id="file" accept="image/*" multiple hidden>
        <p class="message" id="message" role="alert"></p>
        <button class="go">save recipe</button>
        <button type="button" class="quiet" id="away">${isNew ? "throw this away" : "delete recipe"}</button>
      </form>`;
    fillShots();
    const again = () => { const y = scrollY; keep(); edit(key, d); scrollTo(0, y); };
    const reshelve = () => { $("#shelves").innerHTML = shelves.map(b => `<button type="button" data-book="${esc(b)}" aria-pressed="${d.books.includes(b)}">${esc(b)}</button>`).join("") + `<button type="button" data-newbook>+ new cookbook</button>`; };
    reshelve();
    const nameBook = () => {
      $("[data-newbook]").outerHTML = `<input id="bookname" placeholder="name it" aria-label="name the new cookbook" autocapitalize="off" enterkeyhint="done">`;
      const field = $("#bookname"), add = () => {
        const name = Format.title(field.value);
        if (name) { shelves = inOrder([...shelves, name]); d.books = inOrder([...d.books, name]); keep(); }
      };
      field.focus();
      field.onkeydown = e => { if (e.key !== "Enter" || e.isComposing) return; e.preventDefault(); add(); field.onblur = null; reshelve(); $("[data-newbook]").focus({ preventScroll: true }); };
      // Tapping elsewhere adds it too. It is drawn a moment later, so that nothing moves under the finger.
      field.onblur = () => { add(); setTimeout(() => { if (field.isConnected) reshelve(); }, 250); };
    };
    const reread = () => { $("#reading").innerHTML = reading(d); };
    const dropped = names => names.filter(n => d.added.includes(n)).forEach(Photos.drop);

    if (ratios) $("#flourUsed").oninput = e => { d.flourUsed = Math.max(0, parseFloat(e.target.value.replace(",", ".")) || 0); reread(); keep(); };
    TYPED.forEach(f => $("#" + f).oninput = e => {
      d[f] = e.target.value;
      if (f === "ingredients") {
        // A sign that says otherwise wins over the choice above. The cursor stays where it was.
        const has = unit => Format.lines(d.ingredients).some(l => l.unit === unit), ratio = has("%") ? "percent" : has("part") ? "parts" : null;
        if (ratio && !(d.kind === "baking" && d.ratio === ratio)) { const at = e.target.selectionStart; Object.assign(d, { kind: "baking", ratio }); again(); $("#ingredients").focus({ preventScroll: true }); $("#ingredients").setSelectionRange(at, at); return; }
        reread();
      }
      keep();
    });
    $("#form").onclick = e => {
      const b = e.target.closest("button");
      if (!b) return;
      const { bakers, ratio } = b.dataset;
      if (bakers !== undefined && !!bakers !== bake) {
        // Amounts already typed in grams stay grams, and get their percentages beside them.
        const signs = Format.lines(d.ingredients).map(l => l.unit);
        if (bakers) d.ratio = signs.includes("%") ? "percent" : signs.includes("part") ? "parts" : signs.includes("g") ? "weight" : "percent";
        d.kind = bakers ? "baking" : "cooking";
        again(); $(`[data-bakers="${bakers}"]`).focus({ preventScroll: true });
      }
      if (ratio && ratio !== d.ratio) { d.ingredients = Format.reratio(d, ratio); d.ratio = ratio; again(); $(`[data-ratio="${ratio}"]`).focus({ preventScroll: true }); }
      if (b.dataset.book) { const s = b.dataset.book, on = !d.books.includes(s); d.books = shelves.filter(x => x === s ? on : d.books.includes(x)); b.setAttribute("aria-pressed", on); keep(); }
      if ("newbook" in b.dataset) nameBook();
      if (b.dataset.flour) { const n = b.dataset.flour; d.flours = d.flours.includes(n) ? d.flours.filter(x => x !== n) : [...d.flours, n]; keep(); reread(); }
      if ("weigh" in b.dataset) { d.ingredients = Format.weigh(d); again(); }
      if (b.dataset.drop) { dropped([b.dataset.drop]); d.photos = d.photos.filter(n => n !== b.dataset.drop); d.added = d.added.filter(n => n !== b.dataset.drop); again(); }
    };
    $("#add").onclick = () => $("#file").click();
    $("#file").onchange = async e => {
      const files = [...e.target.files], at = location.hash;
      $("#add").disabled = true; $("#add").textContent = "adding…";
      let failed = 0;
      for (const f of files) try { const n = await Photos.add(f); d.photos.push(n); d.added.push(n); } catch (err) { failed++; }
      keep();
      if (location.hash !== at) return;
      again();
      if (failed) say(failed === files.length ? "That photo couldn't be added. Try another one." : "Some of the photos couldn't be added.");
    };
    $("#form").onsubmit = e => {
      e.preventDefault();
      const list = Format.read(d);
      if (!d.name.trim()) { say("Give it a name first."); return $("#name").focus(); }
      if (d.time.trim() && !Format.minutes(d.time)) { say("Write the cooking time as a number of minutes, like 45."); return $("#time").focus(); }
      const m = Format.makes(d.makes);
      let id;
      try {
        id = Store.save(key, { name: Format.title(d.name), kind: d.kind, ratio: d.ratio, flourUsed: bake && ratios ? d.flourUsed : 0, makes: d.makes.trim() || list.length ? `${Format.count(m.n)} ${m.what}` : "", ingredients: list.map(Format.tidy).join("\n"), steps: Format.steps(d.steps).join("\n"),
          meals: [], time: Format.duration(Format.minutes(d.time)), from: d.from.trim(), flours: d.flours.filter(n => list.some(l => l.name === n)), photos: d.photos }, d.added);
        for (const s of d.books) Store.shelve(s);
        for (const s of shelves) Store.shelve(s, id, Format.title(d.name), d.books.includes(s));
      } catch (err) { return say("This browser is out of room, so the recipe couldn't be saved."); }
      Store.keepDraft(key, null);
      delete scales[id]; delete using[id];
      location.replace(to("recipe", id));
      quietly();
    };
    $("#away").onclick = () => {
      const kept = { ...d };
      if (isNew) {
        Store.keepDraft("new", null);
        location.replace("#recipes");
        toast("Thrown away", () => { Store.keepDraft("new", kept); route(); }, () => dropped(kept.photos));
      } else {
        const undo = Store.remove(key);
        Store.keepDraft(key, null);
        location.replace(cameFrom);
        toast("Recipe deleted", () => { undo(); route(); quietly(); }, quietly);
      }
    };
  }

  // A line at the bottom with an undo. `after` runs once it is too late to undo.
  let pending;
  function toast(text, undo, after) {
    if (pending) pending();
    toastAt.innerHTML = `<div>${esc(text)}<button type="button">undo</button></div>`;
    const end = () => { clearTimeout(timer); pending = null; toastAt.innerHTML = ""; };
    const timer = setTimeout(() => { end(); after(); }, 8000);
    pending = () => { end(); after(); };
    toastAt.querySelector("button").onclick = () => { end(); undo(); };
  }

  // ---- Settings, laid out as in every app. The look is /settings.css, on the launchpad's site. ----
  const row = (to, text, note = "") => `<a class="s-row" href="${to}"><span>${text}</span><span class="s-note">${note} &nbsp;→</span></a>`;
  // The theme, the texture and the typeface have a page of their own, filled by /looks.js. The row is hidden where the themes can't be loaded.
  function customize() {
    if (!RasoiTheme.available) return settings();
    app.innerHTML = `<div class="settings">${top("customize", "#settings")}<div id="looks"></div></div>`;
    Looks.show($("#looks"), RasoiTheme);
  }
  function settings() {
    app.innerHTML = `<div class="settings">${top("settings")}
      ${RasoiTheme.available ? `<div class="s-group">${row("#customize", "customize", Looks.name(RasoiTheme))}</div>` : ""}
      <div class="s-group">${row("#sync", "github sync", Store.hasToken() ? "connected" : "not connected")}${row("/", "launchpad", "your other apps")}</div>
      <div class="s-group">${row("#versions", `rasoi ${VERSION}`, "release notes")}${row("#sources", "sources")}</div></div>`;
  }
  function sources() {
    app.innerHTML = `<div class="settings">${top("sources", "#settings")}
      <p class="s-print">In baker's math all the flour together is 100%, and everything else is a share of it. Flour given in dl is counted as 60 g per dl when you ask for it, which fits wheat flour best.</p>
      <p class="s-print">The <a href="https://github.com/ivaturi/rasoi" target="_blank" rel="noopener">code</a> is MIT licensed. The typefaces are <a href="/fonts/Lora-OFL.txt">Lora</a>, <a href="/fonts/SpaceGrotesk-OFL.txt">Space Grotesk</a> and <a href="fonts/Inter-OFL.txt">Inter</a> (SIL Open Font License).</p>
      <p class="s-print">Nothing you do here is counted, or sent anywhere except to your own private repository.</p></div>`;
  }

  // What went wrong, in plain words.
  function why(e) {
    if (e.status === 401) return "GitHub didn't accept that token. Check that you copied all of it, and that it hasn't expired.";
    if (e.status === 403 || e.status === 404) return e.method === "GET" ? "The token works, but it can't open rasoi-recipes. Under “Repository access”, pick “Only select repositories” and then rasoi-recipes."
      : "The token can read your recipes but not save them. Under “Permissions”, set Contents to “Read and write”.";
    if (e.status === 0) return "Couldn't reach GitHub. Check that you're online and try again.";
    return e.status ? `GitHub had a problem (${e.status}). Try again in a while.` : "That didn't work. This browser may be out of room.";
  }
  function sync(message = "") {
    const on = Store.hasToken(), last = Store.lastSync();
    app.innerHTML = `${top("github sync", "#settings")}
      <form id="connect" class="page" action="#" method="post" autocomplete="on">
        <h1 class="title">${on ? "Saved in your private repository" : "Save in your private repository"}</h1>
        ${on ? `<p>Each recipe is a text file in <a href="https://github.com/${Store.REPO}" target="_blank" rel="noopener">rasoi-recipes</a> on GitHub, with its photos beside it. Rasoi syncs when you open it and when you save.</p>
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
    const head = top("versions", "#settings");
    app.innerHTML = head;
    fetch(`CHANGELOG.md?v=${VERSION}`).then(r => r.ok ? r.text() : Promise.reject()).then(md =>
      head + parseLog(md).map(v => `<section class="version"><h2>${esc(v.number)} · ${esc(v.name)}</h2><small>${v.date ? when(v.date) : ""}</small><ul>${v.news.map(n => `<li>${esc(n)}</li>`).join("")}</ul></section>`).join(""),
      () => head + `<p class="lead">Couldn't load it. Check that you're online and try again.</p>`
    ).then(html => { if (location.hash === "#versions") app.innerHTML = html; });
  }

  function route() {
    let name = location.hash.slice(1);
    try { name = decodeURIComponent(name); } catch (e) {}
    const [, screen, id] = name.match(/^(recipe|edit|book|choose|log)-(.+)$/) || [];
    scrollTo(0, 0);
    if (unsent && screen !== "choose") { unsent = false; quietly(); }
    if (screen) return ({ recipe, edit, book, choose, log })[screen](id);
    ({ log: () => log(), recipes, all: everyRecipe, uncooked: notCooked, loose: notInBook, empty: toFill, planner: () => later("meal planner", "The place to decide what you'll cook, and when."), shopping: () => later("shopping list", "Still to come: the place for what to buy."), new: () => edit("new"), settings, customize, sync: () => sync(), versions, sources }[name] || home)();
  }
  addEventListener("hashchange", route);
  route();

  // Sync without a word, and redraw only home and the lists of recipes, so that nothing moves while you read or type.
  function quietly() {
    if (!Store.hasToken()) return;
    const redraw = () => { if (location.hash === "#recipes") list(); else if (onLog()) logged(); else if (/^#?(home|empty|all|uncooked|loose|book-.*)?$/.test(location.hash) && $("#managing")?.hidden !== false) { const y = scrollY; route(); scrollTo(0, y); } };
    Store.sync().then(redraw, redraw);
  }
  quietly();
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !pending) quietly(); });
})();

// The Markdown files that Rasoi saved until 0.22, only to read them: the store turns each into JSON once. js/files.js has what is saved now.
const Markdown = (() => {
  const { one, lines, line, tidy, steps, minutes, duration, upgrade, title, slug, nth, DAYS, MEALS } = Format;
  const SLOT = `(?:${DAYS.join("|")}|\\d{4}-\\d\\d-\\d\\d) (?:${MEALS.join("|")})`;

  // Forgiving, since a file may have been edited by hand on GitHub.
  function recipe(text, id = "") {
    const t = String(text).replace(/\r/g, ""), [, head = "", body = t] = t.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/) || [];
    const at = Object.fromEntries(head.split("\n").map(l => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map(m => [m[1].toLowerCase(), m[2].trim()]));
    const part = name => (body.match(new RegExp(`^##\\s*${name}\\s*\\n([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, "im")) || [])[1] || "";
    const list = v => (v || "").split(",").map(x => x.trim()).filter(Boolean);
    return upgrade({
      name: one((body.match(/^#\s+(.+)$/m) || [])[1]) || id.replace(/-/g, " "), kind: at.kind === "baking" ? "baking" : "cooking", ratio: at.ratio, flourUsed: parseFloat(at.flour_used) || 0, makes: at.makes || "", meals: list(at.meal).map(m => m.toLowerCase()), time: duration(minutes(at.time)), style: at.style, from: at.from || "",
      flours: list(at.flour), photos: list(at.photos).filter(p => /^[^/\\]+$/.test(p)), ingredients: lines(part("ingredients")).map(tidy).join("\n"), steps: steps(part("steps")).join("\n"), updatedAt: at.updated || ""
    });
  }

  // A line written by hand can do without the link.
  function linked(text) {
    const [, name = text, file] = text.match(/^\[(.+)\]\(recipes\/(.+)\.md\)$/) || [];
    let id = file || slug(name);
    try { id = decodeURIComponent(id); } catch (e) {}
    return { id, name: one(name) };
  }

  // "- 2026-12-24 [risotto](recipes/risotto.md)"
  function cooked(text) {
    const items = {};
    for (const l of String(text).split(/\r?\n/)) {
      const [, day, rest] = l.match(/^\s*[-*]\s+(\d{4}-\d\d-\d\d)[\s:,]+(.+?)\s*$/) || [];
      if (day) { const { id, name } = linked(rest); items[nth(items, `${day} ${id}`)] = name; }
    }
    return items;
  }

  // A heading for each cookbook, a line for each recipe in it
  function books(text) {
    const items = {};
    let book = "";
    for (const l of String(text).split(/\r?\n/)) {
      const [, head] = l.match(/^##\s+(.+?)\s*$/) || [], [, rest] = l.match(/^\s*[-*]\s+(.+?)\s*$/) || [];
      if (head) { book = title(head); items[book] = book; }
      else if (rest && book) { const { id, name } = linked(rest); items[`${book}\t${id}`] = name; }
    }
    return items;
  }

  // A heading for each plan, a line for each dish, then what to buy and what was bought
  function plans(text) {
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

  return { recipe, cooked, books, plans };
})();
if (typeof module !== "undefined") module.exports = Markdown;

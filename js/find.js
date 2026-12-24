// Finding recipes from one box. Everything a recipe says about itself is a tag: whether it's cooking or baking, its type, style,
// ingredients, time and where it's from. Every chosen tag has to fit.
const Find = (() => {
  const MEALS = ["breakfast", "meal", "snack", "dessert"], TIMES = [15, 30, 60, 120];
  const plain = text => String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
  // One name for one thing: "2 eggs" and "1 egg", "tomatoes" and "tomato".
  const same = name => plain(name).replace(/ies$/, "y").replace(/oes$/, "o").replace(/([^su])s$/, "$1");
  const list = text => String(text || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  const isWater = name => /(^|\s)water$|vatten$/.test(name);
  // A single letter only finds the words that begin with it.
  const has = (text, typed) => typed.length > 1 ? text.includes(typed) : (" " + text).includes(" " + typed);
  // The times only answer to a number, or "m", "o" and "l" would bring up all of them.
  const LESS = " or less", shows = (name, word) => (/\d/.test(word) || !name.endsWith(LESS)) && has(plain(name), word);

  // What a recipe says about itself: key → the word to show.
  function tagsOf(r) {
    const minutes = Format.minutes(r.time), source = Format.link(r.from);
    const words = [...r.meals, ...list(r.style), ...Format.read(r).map(l => l.name).filter(n => !isWater(n)), r.kind, ...TIMES.filter(t => minutes && minutes <= t).map(t => Format.duration(t) + LESS), source ? source.site : r.from.trim().toLowerCase()];
    const tags = new Map();
    for (const w of words) if (w && !tags.has(same(w))) tags.set(same(w), w);
    return tags;
  }

  // All styles in use, the most used first.
  function styles(recipes) {
    const n = {};
    for (const r of recipes) for (const s of list(r.style)) n[s] = (n[s] || 0) + 1;
    return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b));
  }

  // chosen: keys of tags. Gives { found, tags }: the recipes that fit, and what in them matches the text being typed, as [{ key, name }].
  // With several words that match nothing together, the tags are for the last one, the word being typed.
  function search(recipes, { text = "", chosen = [] }) {
    const typed = plain(text).trim().replace(/\s+/g, " "), words = typed.split(" ").filter(Boolean);
    const fits = recipes.map(r => ({ r, tags: tagsOf(r) })).filter(x => chosen.every(k => x.tags.has(k)));
    const found = fits.filter(({ r, tags }) => { const all = plain([r.name, r.ingredients, r.from].join("\n")).replace(/\n/g, " "); return words.every(w => has(all, w) || [...tags.values()].some(t => shows(t, w))); });
    const matching = word => {
      const hits = new Map();
      if (word) for (const x of found) for (const [key, name] of x.tags) if (!chosen.includes(key) && shows(name, word)) hits.set(key, { key, name: hits.get(key)?.name || name, n: (hits.get(key)?.n || 0) + 1 });
      const starts = t => plain(t.name).startsWith(word) ? 0 : 1;
      return [...hits.values()].sort((a, b) => starts(a) - starts(b) || b.n - a.n || a.name.localeCompare(b.name));
    };
    let tags = matching(typed);
    if (!tags.length && words.length > 1) tags = matching(words.at(-1));
    return { found: found.map(x => x.r), tags };
  }
  // The word to show for a key, or undefined when no recipe has it any more.
  const nameOf = (recipes, key) => { for (const r of recipes) { const name = tagsOf(r).get(key); if (name) return name; } };
  return { MEALS, list, styles, search, nameOf };
})();
if (typeof module !== "undefined") module.exports = Find;

// Searching and filtering recipes. Within meal and style any of the chosen will do; every chosen ingredient has to be in it; time is at most.
const Find = (() => {
  const MEALS = ["breakfast", "lunch", "dinner", "snack", "dessert"], TIMES = [15, 30, 60, 120];
  const plain = text => String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
  // One name for one thing: "2 eggs" and "1 egg", "tomatoes" and "tomato".
  const same = name => plain(name).replace(/ies$/, "y").replace(/oes$/, "o").replace(/([^su])s$/, "$1");
  const list = text => String(text || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  const isWater = name => /(^|\s)water$|vatten$/.test(name);
  const ingredients = r => Format.read(r).filter(l => !isWater(l.name));

  // What there is to choose from: { ingredients: [{ key, name, n }], meals, styles }, the most used first (meals in the order of the day).
  function options(recipes) {
    const found = new Map(), styles = new Map(), meals = new Set();
    for (const r of recipes) {
      for (const [key, name] of new Map(ingredients(r).map(l => [same(l.name), l.name]))) found.set(key, { key, name: found.has(key) ? found.get(key).name : name, n: (found.get(key)?.n || 0) + 1 });
      for (const s of list(r.style)) styles.set(s, (styles.get(s) || 0) + 1);
      r.meals.forEach(m => meals.add(m));
    }
    return {
      ingredients: [...found.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)),
      meals: [...MEALS.filter(m => meals.has(m)), ...[...meals].filter(m => !MEALS.includes(m)).sort()],
      styles: [...styles].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0])
    };
  }

  // { found, unsaid }. unsaid: recipes that fit as far as they go, but don't say their meal, time or style.
  function search(recipes, { text = "", ingredients: need = [], meals = [], time = 0, styles = [] }) {
    const words = plain(text).split(/\s+/).filter(Boolean), found = [], unsaid = [];
    for (const r of recipes) {
      const has = new Set(ingredients(r).map(l => same(l.name))), all = plain([r.name, r.ingredients, r.meals, r.style, r.from].join("\n"));
      if (!words.every(w => all.includes(w)) || !need.every(k => has.has(k))) continue;
      const mine = list(r.style), minutes = Format.minutes(r.time);
      const answers = [[meals.length, r.meals.length, r.meals.some(m => meals.includes(m))], [time, minutes, minutes <= time], [styles.length, mine.length, mine.some(s => styles.includes(s))]].filter(([asked]) => asked);
      if (answers.some(([, said, fits]) => said && !fits)) continue;
      (answers.every(([, said]) => said) ? found : unsaid).push(r);
    }
    return { found, unsaid };
  }
  return { MEALS, TIMES, list, options, search };
})();
if (typeof module !== "undefined") module.exports = Find;

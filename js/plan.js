// The days of a meal plan, and the shopping list that a plan comes to.
const Plan = (() => {
  const at = day => new Date(day + "T12:00");
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  const plus = (day, n) => { const d = at(day); d.setDate(d.getDate() + n); return iso(d); };
  // A week is planned under its Monday, as "week of 2026-12-28". Sunday belongs to the week before it.
  const week = (today, ahead = 0) => "week of " + plus(today, -((at(today).getDay() + 6) % 7) + 7 * ahead);
  // The days a plan is for, which its heading says, with the name you gave it: "week of 2026-12-28", "2026-12-31: new year's eve", "2027-02-01 to 2027-02-05". Null for a list, or a plan without dates.
  function range(plan) {
    const [, monday, called = ""] = plan.match(/^week of (\d{4}-\d\d-\d\d)(?:: (.+))?$/) || [];
    if (monday) return { from: monday, to: plus(monday, 5), called, week: true };
    const [, from, to = from, name = ""] = plan.match(/^(\d{4}-\d\d-\d\d)(?: to (\d{4}-\d\d-\d\d))?(?:: (.+))?$/) || [];
    return from ? { from, to: to < from ? from : to, called: name, week: false } : null;
  }
  // The heading for these days. Monday to Saturday is a week, however it was chosen.
  const heading = (from, to, called = "") => (at(from).getDay() === 1 && to === plus(from, 5) ? `week of ${from}` : to > from ? `${from} to ${to}` : from) + (called && `: ${called}`);
  // Each day of a plan, with what its meals start with in the file: "monday" in a week, the date in other plans.
  function days(plan) {
    const r = range(plan), all = [];
    if (r) for (let date = r.from; date <= r.to; date = plus(date, 1)) all.push({ date, day: r.week ? Format.DAYS[all.length] : date });
    return all;
  }
  // An occasion is a plan for one day that says how many people come. Its board also has the two days before, to cook ahead.
  const cookingDays = plan => { const { from } = range(plan); return [-2, -1, 0].map(n => plus(from, n)).map(date => ({ date, day: date })); };
  const dayOf = (plan, slot) => { const [day] = slot.split(" "); return days(plan).find(d => d.day === day)?.date || (/^\d{4}-/.test(day) ? day : range(plan).from); };
  // Where a meal goes when its plan gets other days: it keeps its date if it can, and otherwise its place in the plan, or the last day.
  // The dishes of an occasion stay as many days before it as they were.
  function moved(old, next, occasion) {
    const was = range(old), now = range(next), to = days(next);
    if (occasion) { const far = Math.round((at(now.from) - at(was.from)) / 864e5); return slot => { const [day, meal] = slot.split(" "); return `${plus(day, far)} ${meal}`; }; }
    const apart = !was || was.to < now.from || was.from > now.to;
    return slot => {
      const date = was ? dayOf(old, slot) : now.from, far = Math.round((at(date) - at(was ? was.from : date)) / 864e5);
      const { day } = (apart ? to[far] : to.find(d => d.date === date)) || (!apart && date < now.from ? to[0] : to.at(-1));
      return `${day} ${slot.split(" ")[1] || "dinner"}`;
    };
  }

  // Where a meal goes in a copy of its plan: the same weekday when the new days have all of those, and otherwise the same place, the first day on the first. Null when the new plan is too short for it.
  // An occasion keeps what is made on the days before.
  function copied(old, next, slots, occasion) {
    if (occasion) return moved(old, next, true);
    const was = days(old), to = days(next), nth = slot => was.findIndex(d => d.date === dayOf(old, slot)), same = slot => to.find(d => at(d.date).getDay() === at(dayOf(old, slot)).getDay());
    const weekly = was.length < 8 && to.length < 8 && slots.every(same);
    return slot => { const day = weekly ? same(slot) : to[nth(slot)]; return day ? `${day.day} ${slot.split(" ")[1]}` : null; };
  }

  // ---- What isn't a recipe ----
  // A plain item on a day, such as apples, is kept like a dish with an id that no recipe can have: "item:apples". Its name can have an amount, "yogurt 200 ml".
  const item = name => ({ id: "item:" + Format.slug(name), name }), isItem = id => id.startsWith("item:");

  // ---- How much for how many ----
  // Whether a recipe says how many people it feeds, "4 servings". "24 cookies" doesn't.
  const feeds = recipe => { const { n, what } = Format.makes(recipe?.makes); return /^(servings?|portions?|people|persons?|portion(er)?|personer)\b/i.test(what) ? n : 0; };
  // How many times the recipe that is for this many people, up to the next half. Once, when it doesn't say.
  const timesFor = (recipe, people) => { const n = feeds(recipe); return n ? Math.max(.5, Math.ceil(people / n * 2 - .01) / 2) : 1; };

  // ---- Shopping ----
  const WHOLE = ["", "clove", "tin", "bunch", "slice"];   // half an onion is still one to buy
  const SPOONS = { tsp: 5, tbsp: 15 };
  // What the dishes need together, with the lines you added yourself: { items: [{ key, name, amount, need, own }], unknown }. own: which of those lines are in it. unknown: the dishes without ingredients to read.
  // need is the amount as text that can be read again, such as "300 g + 2 clove".
  function shopping(dishes, recipeOf, own = []) {
    const found = new Map(), unknown = [];
    const put = l => {
      const key = Find.same(l.name), item = found.get(key) || { key, name: l.name, sums: {}, own: [] }, unit = l.unit === "pcs" ? "" : l.unit;
      if (l.q) item.sums[unit] = (item.sums[unit] || 0) + l.q;
      found.set(key, item);
      return item;
    };
    for (const dish of dishes) {
      // A plain item is what to buy, one for each time unless its name says how much.
      if (isItem(dish.id)) { const l = Format.line(dish.name); put({ ...l, q: (l.q ?? 1) * (dish.times || 1) }); continue; }
      const recipe = recipeOf(dish.id), list = recipe ? Format.work(recipe).list : [];
      if (!list.length) { if (!unknown.some(d => d.id === dish.id)) unknown.push(dish); continue; }
      for (const l of list) if (!Find.isWater(l.name)) put({ ...l, q: l.q && l.q * (dish.times || 1) });
    }
    for (const text of own) put(Format.line(text)).own.push(text);
    const items = [...found.values()].map(({ key, name, sums, own }) => {
      if (sums.tsp && (sums.tbsp || sums.ml)) { sums.tbsp = (sums.tbsp || 0) + sums.tsp / 3; delete sums.tsp; }
      if (sums.tbsp && sums.ml) { sums.ml += sums.tbsp * 15; delete sums.tbsp; }
      const parts = Object.entries(sums).map(([unit, q]) => [WHOLE.includes(unit) ? Math.ceil(q - .02) : Number(q.toFixed(2)), unit]);
      return { key, name, own, amount: parts.map(([q, unit]) => Format.amount(q, unit)).join(" + "), need: parts.map(([q, unit]) => `${q} ${unit}`.trim()).join(" + ") };
    });
    // A list of your own stays in the order you typed it.
    return { items: dishes.length ? items.sort((a, b) => a.name.localeCompare(b.name)) : items, unknown };
  }
  const read = text => {
    const sums = {};
    for (const [, q, unit] of text.matchAll(/([\d.]+) ?([a-z]*)/g)) { const ml = SPOONS[unit], u = ml ? "ml" : unit; sums[u] = (sums[u] || 0) + q * (ml || 1); }
    return sums;
  };
  // Whether one of the amounts bought is enough. A dish added later can need more than was bought.
  const enough = (bought, need) => (bought || []).some(b => { const got = read(b); return Object.entries(read(need)).every(([unit, q]) => got[unit] >= q - .01); });
  return { week, item, isItem, feeds, timesFor, range, heading, days, cookingDays, dayOf, moved, copied, plus, shopping, enough };
})();
if (typeof module !== "undefined") module.exports = Plan;

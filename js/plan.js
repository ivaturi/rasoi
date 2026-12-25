// The weeks of the meal planner, and the shopping list that a plan comes to.
const Plan = (() => {
  const at = day => new Date(day + "T12:00");
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  const plus = (day, n) => { const d = at(day); d.setDate(d.getDate() + n); return iso(d); };
  // A week is planned under its Monday, as "week of 2026-12-28". Sunday belongs to the week before it.
  const week = (today, ahead = 0) => "week of " + plus(today, -((at(today).getDay() + 6) % 7) + 7 * ahead);
  const monday = plan => (plan.match(/^week of (\d{4}-\d\d-\d\d)$/) || [])[1];
  const dayOf = (plan, slot) => plus(monday(plan), Format.DAYS.indexOf(slot.split(" ")[0]));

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
      const recipe = recipeOf(dish.id), list = recipe ? Format.work(recipe).list : [];
      if (!list.length) { if (!unknown.some(d => d.id === dish.id)) unknown.push(dish); continue; }
      for (const l of list) if (!Find.isWater(l.name)) put(l);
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
  return { week, monday, dayOf, plus, shopping, enough };
})();
if (typeof module !== "undefined") module.exports = Plan;

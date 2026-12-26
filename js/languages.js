// A recipe in English and in Swedish. It is typed in one of them, and its file can have the other under `inEnglish` or `inSwedish`:
// what was typed, each with its translation, such as { "lök": "onion", "Hacka löken.": "Chop the onion." }.
// They go by the text, so a line that is changed or added later shows as it was typed, never with an old translation. Tested by tools/test.mjs.
const Languages = (() => {
  const isObject = x => !!x && typeof x === "object" && !Array.isArray(x);
  const found = (r, key) => isObject(r?.more?.[key]) && Object.keys(r.more[key]).length ? r.more[key] : null;
  // The language a recipe was typed in, or "" when there is no other one to choose.
  const typedIn = r => found(r, "inEnglish") ? "swedish" : found(r, "inSwedish") ? "english" : "";
  const other = language => language === "english" ? "swedish" : "english";
  // The one to show: the one you chose, or without a choice the one it was typed in.
  const shown = (r, chosen) => typedIn(r) && (["english", "swedish"].includes(chosen) ? chosen : typedIn(r));
  // One text of the recipe in that language.
  function say(r, text, language) {
    const all = language && language !== typedIn(r) && found(r, language === "english" ? "inEnglish" : "inSwedish");
    return all && Object.hasOwn(all, text) && typeof all[text] === "string" && all[text] || text;
  }
  // What the app itself says in a recipe.
  const SWEDISH = {
    ingredients: "ingredienser", steps: "gör så här", servings: "portioner", serving: "portion", batch: "sats", pcs: "st", tsp: "tsk", tbsp: "msk", cup: "kopp", cups: "koppar", clove: "klyfta", cloves: "klyftor", tin: "burk", tins: "burkar",
    bunch: "knippe", bunches: "knippen", slice: "skiva", slices: "skivor", pinch: "nypa", pinches: "nypor", handful: "näve", handfuls: "nävar", part: "del", parts: "delar"
  };
  const ours = (word, language) => language === "swedish" && Object.hasOwn(SWEDISH, word) ? SWEDISH[word] : word;
  // "2 cloves" → "2 klyftor", "1.2 kg" → "1,2 kg"
  const amount = (text, language) => language === "swedish" ? text.replace(/(\d)\.(\d)/g, "$1,$2").replace(/[a-z]+$/, word => ours(word, language)) : text;
  // The lines of a recipe, as Format.work gives them.
  const lines = (r, list, language) => list.map(l => ({ ...l, name: say(r, l.name, language), note: say(r, l.note, language) }));
  // The name that shopping lists, ingredients and the search go by: English where there is one, so that "lök" and "onion" are one thing to buy.
  const english = (r, name) => say(r, name, "english");
  // Everything the search can find a recipe by in its other language: its name and ingredients, but not its steps.
  const searched = r => { const all = found(r, "inEnglish") || found(r, "inSwedish"); return all ? [r.name, ...Format.lines(r.ingredients).map(l => l.name)].map(t => Object.hasOwn(all, t) ? String(all[t]) : "").join("\n") : ""; };
  return { typedIn, other, shown, say, ours, amount, lines, english, searched };
})();
if (typeof module !== "undefined") module.exports = Languages;

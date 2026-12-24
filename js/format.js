// The standard recipe format: reading what was typed, baker's math, and the text file each recipe is saved as.
//
// Ingredients are one per line: "amount unit name, note", such as "2 cloves garlic, sliced".
// In baking an amount can also be a share of the flour, such as "70% water". All the flour together is 100%.
// Steps are one per line. docs/format.md describes the file.
const Format = (() => {
  // What may be typed, and the unit it is kept as: one spelling each, and metric for weight and volume.
  const UNITS = {
    g: "g", gr: "g", gram: "g", grams: "g", kg: ["g", 1000], oz: ["g", 28.35], lb: ["g", 453.6], lbs: ["g", 453.6],
    ml: "ml", cl: ["ml", 10], dl: ["ml", 100], l: ["ml", 1000], litre: ["ml", 1000], litres: ["ml", 1000], liter: ["ml", 1000], liters: ["ml", 1000], krm: "ml",
    tsp: "tsp", teaspoon: "tsp", teaspoons: "tsp", tsk: "tsp", tbsp: "tbsp", tablespoon: "tbsp", tablespoons: "tbsp", msk: "tbsp", cup: "cup", cups: "cup",
    clove: "clove", cloves: "clove", klyfta: "clove", klyftor: "clove", tin: "tin", tins: "tin", can: "tin", cans: "tin", burk: "tin", burkar: "tin",
    bunch: "bunch", bunches: "bunch", knippe: "bunch", slice: "slice", slices: "slice", skiva: "slice", skivor: "slice",
    pinch: "pinch", pinches: "pinch", nypa: "pinch", nypor: "pinch", handful: "handful", handfuls: "handful", näve: "handful", st: "", "%": "%"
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

  // Counts and spoons, with fractions where they fit: 1.5 → 1½
  function count(q) {
    if (q >= 20) return String(Math.round(q));
    const whole = Math.floor(q + .02), rest = q - whole;
    if (rest < .03 && whole) return String(whole);
    for (const [sign, value] of Object.entries(FRACTIONS)) if (Math.abs(rest - value) < .02) return (whole || "") + sign;
    return String(Number(q.toFixed(q < 1 ? 2 : 1)));
  }
  const percent = p => Number(p.toFixed(p < 1 ? 2 : 1)) + "%";
  const plural = (q, unit) => q <= 1 || ["g", "ml", "tsp", "tbsp"].includes(unit) ? unit : unit + (unit.endsWith("ch") ? "es" : "s");
  // An amount to read in the kitchen, rounded to what a scale can show.
  function amount(q, unit) {
    if (q == null) return "";
    if (unit === "%") return percent(q);
    if (unit === "g" || unit === "ml") return q >= 1000 ? `${Number((q / 1000).toFixed(2))} ${unit === "g" ? "kg" : "l"}` : `${q >= 10 ? Math.round(q) : Number(q.toFixed(1))} ${unit}`;
    return count(q) + (unit ? " " + plural(q, unit) : "");
  }
  // The line in the standard format, with the amount as exact as it was typed.
  function tidy(l) {
    const exact = String(Number((l.q || 0).toFixed(3))), nice = count(l.q || 0);
    const q = Math.abs(number(nice) - l.q) < .004 ? nice : exact;
    const start = l.q == null ? "" : l.unit === "%" ? exact + "% " : ["g", "ml"].includes(l.unit) ? `${exact} ${l.unit} ` : l.unit ? `${q} ${plural(l.q, l.unit)} ` : q + " ";
    return start + l.name + (l.note ? ", " + l.note : "");
  }

  // ---- Baker's math ----
  const looksLikeFlour = name => /\b(flour|semolina|wholemeal)\b|mjöl$/.test(name) && !/\bcorn ?flour|flour tortilla|majsmjöl|potatismjöl/.test(name);
  const isFlour = (l, chosen) => looksLikeFlour(l.name) || (chosen || []).includes(l.name);
  // Water is the only volume that is safely a weight.
  const weight = l => l.unit === "g" ? l.q : l.unit === "ml" && /\bwater$|vatten$/.test(l.name) ? l.q : null;

  // The ingredients at k times the recipe. In baking also the flour and the dough in grams, and each share of the flour (pct).
  // problem: "" or what stops the math: "no flour", "volume" (flour not by weight), "no weight", "too much" (no room for the flour in grams), "not 100" (shares of flour).
  function work(recipe, k = 1) {
    const list = lines(recipe.ingredients);
    if (recipe.kind !== "baking") return { list: list.map(l => ({ ...l, q: l.q == null ? null : l.q * k })) };
    const flours = list.filter(l => isFlour(l, recipe.flours)), grams = flours.reduce((s, l) => s + (weight(l) || 0), 0), shares = flours.reduce((s, l) => s + (l.unit === "%" ? l.q : 0), 0);
    let problem = "", flour = 0;
    if (!flours.length) problem = "no flour";
    else if (grams && shares < 100) flour = grams / (1 - shares / 100);
    else if (grams) problem = "too much";
    else if (shares) { flour = 500; if (Math.abs(shares - 100) > .5) problem = "not 100"; }
    else problem = flours.some(l => l.unit === "ml" || l.unit === "cup") ? "volume" : "no weight";
    const out = list.map(l => {
      const g = weight(l), base = { ...l, flour: flours.includes(l) };
      if (l.unit === "%") return flour ? { ...base, pct: l.q, q: l.q / 100 * flour * k, unit: "g" } : base;
      if (g != null && flour) return { ...base, pct: g / flour * 100, q: g * k, unit: "g" };
      return { ...base, q: l.q == null ? null : l.q * k };
    });
    return { list: out, flour: flour * k, dough: out.reduce((s, l) => s + (l.pct != null ? l.q : 0), 0), shares, problem };
  }
  // Flour given by volume, at 60 g per dl, the usual Swedish figure for wheat flour. A US cup is 2.4 dl.
  const weigh = recipe => lines(recipe.ingredients).map(l => tidy(isFlour(l, recipe.flours) && ["ml", "cup"].includes(l.unit) ? { ...l, q: Math.round(l.q * (l.unit === "cup" ? 240 : 1) * .6), unit: "g" } : l)).join("\n");

  // ---- The file ----
  const one = text => String(text || "").replace(/\s+/g, " ").trim();
  function toFile(r) {
    const head = [["kind", r.kind], ["makes", one(r.makes)], ["from", one(r.from)], ["flour", (r.flours || []).join(", ")], ["photos", (r.photos || []).join(", ")], ["updated", r.updatedAt]];
    return `---\n${head.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n")}\n---\n\n# ${one(r.name)}\n\n## ingredients\n\n${lines(r.ingredients).map(l => "- " + tidy(l)).join("\n")}\n\n## steps\n\n${steps(r.steps).map((s, i) => `${i + 1}. ${s}`).join("\n")}\n`;
  }
  // Forgiving, since a file may have been edited by hand on GitHub.
  function fromFile(text, id = "") {
    const t = String(text).replace(/\r/g, ""), [, head = "", body = t] = t.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/) || [];
    const at = Object.fromEntries(head.split("\n").map(l => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map(m => [m[1].toLowerCase(), m[2].trim()]));
    const part = name => (body.match(new RegExp(`^##\\s*${name}\\s*\\n([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, "im")) || [])[1] || "";
    const list = v => (v || "").split(",").map(x => x.trim()).filter(Boolean);
    return {
      name: one((body.match(/^#\s+(.+)$/m) || [])[1]) || id.replace(/-/g, " "), kind: at.kind === "baking" ? "baking" : "cooking", makes: at.makes || "", from: at.from || "",
      flours: list(at.flour), photos: list(at.photos).filter(p => /^[^/\\]+$/.test(p)), ingredients: lines(part("ingredients")).map(tidy).join("\n"), steps: steps(part("steps")).join("\n"), updatedAt: at.updated || ""
    };
  }
  // The file's name: "Mormors kanelbullar" → "mormors-kanelbullar"
  const slug = name => one(name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "recipe";

  // Where a recipe is from: { url, site } for a web address, otherwise null.
  function link(from) {
    const t = one(from);
    if (!/^https?:\/\/\S+$|^(www\.)?[\w-]+(\.[\w-]+)+\/\S+$|^www\.\S+$/i.test(t)) return null;
    try {
      const url = new URL(/^https?:/i.test(t) ? t : "https://" + t), site = url.hostname.replace(/^(www|m)\./, "");
      return { url: url.href, site, video: site === "youtube.com" || site === "youtu.be" };
    } catch (e) { return null; }
  }

  return { line, lines, steps, makes, count, percent, amount, tidy, work, weigh, toFile, fromFile, slug, link };
})();
if (typeof module !== "undefined") module.exports = Format;

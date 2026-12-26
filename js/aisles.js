// Where an ingredient is in the shop. The words here are the ones Rasoi knows, in English and Swedish; what isn't among them goes last, under "everything else", until you say where it belongs.
const Aisles = (() => {
  // In the order of a walk through the shop, with frozen food last.
  const KNOWN = {
    "fruit and vegetables": `apple, apricot, artichoke, asparagus, aubergine, eggplant, avocado, banana, bean sprout, beet, beetroot, bell pepper, paprika, capsicum, blackberry, blueberry, bok choy, pak choi, broccoli, brussel, brussels sprout, brussel sprout, sprout, butternut, cabbage, carrot, cauliflower, celeriac, celery, chard, cherry, cherry tomato, chestnut, chicory, chilli, chili, chile, green chilli, red chilli, green chili, red chili, clementine, corn on the cob, courgette, zucchini, cranberry, cucumber, curry leaf, curry leaves, daikon, date, dragon fruit, endive, fennel, fig, garlic, ginger, gooseberry, grape, grapefruit, green bean, haricots verts, horseradish, jerusalem artichoke, kale, kiwi, kohlrabi, leek, lemon, lemon juice, lemon zest, lemongrass, lettuce, lime, lime juice, lime zest, lychee, mandarin, mango, mangetout, melon, mushroom, champignon, nectarine, okra, bhindi, onion, orange, orange zest, papaya, parsnip, passion fruit, peach, pear, pea shoot, physalis, pineapple, plum, pomegranate, potato, pumpkin, radish, raspberry, rhubarb, rocket, arugula, rucola, romaine, salad, salad leaf, salad leaves, satsuma, scallion, shallot, spinach, spring onion, squash, strawberry, sugar snap, swede, sweet potato, swiss chard, tomato, turnip, vegetable, fruit, berry, garlic clove, clove of garlic, watercress, watermelon, yam,
      basil, chive, coriander, cilantro, dill, mint, parsley, flat leaf parsley, rosemary, sage, tarragon, thyme, herb, fresh herb,
      äpple, apelsin, aubergin, banan, basilika, blomkål, blåbär, brysselkål, bönor gröna, clementin, dragon, fänkål, färskpotatis, gräslök, grönkål, gul lök, gurka, hallon, ingefära, isbergssallad, jordgubbar, koriander, kål, körsbär, lök, majskolv, morot, morötter, mynta, palsternacka, persika, persilja, plommon, potatis, purjolök, päron, rabarber, rosmarin, rädisa, rädisor, rödbeta, rödbetor, rödkål, rödlök, salladslök, sallad, schalottenlök, selleri, sparris, spenat, svamp, sötpotatis, timjan, tomat, tomater, vattenmelon, vindruvor, vitkål, vitlök, vårlök, ruccola`,
    "bread": `bread, baguette, bagel, brioche, bun, burger bun, ciabatta, crispbread, croissant, flatbread, focaccia, naan, pita, pitta, roti, chapati, roll, sourdough bread, sourdough loaf, toast, tortilla, wrap, garlic bread,
      bröd, fralla, frallor, hamburgerbröd, hönökaka, knäckebröd, korvbröd, limpa, rostbröd, tunnbröd, pitabröd`,
    "meat and fish": `meat, bacon, beef, minced beef, ground beef, mince, bratwurst, chicken, kebab, chorizo, duck, gammon, ham, lamb, liver, meatball, mortadella, pancetta, pastrami, patty, pepperoni, pork, prosciutto, ribs, salami, sausage, hot dog, steak, turkey, veal, venison, cold cuts,
      fish, anchovy, clam, cod, crab, crayfish, haddock, halibut, herring, lobster, mackerel, mussel, octopus, oyster, prawn, roe, salmon, scallop, sea bass, seafood, shrimp, squid, trout, tuna,
      anka, biff, blandfärs, falukorv, fisk, fläsk, fläskfilé, färs, kassler, korv, kött, köttbullar, köttfärs, kyckling, kycklingfärs, kycklingfilé, lamm, lax, leverpastej, nötfärs, nötkött, prinskorv, renskav, räkor, sej, sill, skinka, strömming, torsk, tonfisk, kalkon, kyckling kebab`,
    "dairy and eggs": `butter, buttermilk, cheese, brie, camembert, cheddar, cottage cheese, cream cheese, emmental, feta, goat cheese, gorgonzola, gouda, gruyere, halloumi, manchego, mascarpone, mozzarella, paneer, parmesan, parmigiano, pecorino, quark, ricotta, grated cheese, cream, creme fraiche, double cream, whipping cream, sour cream, soured cream, custard, egg, egg white, egg yolk, yolk, ghee, kefir, margarine, milk, oat milk, almond milk, soy milk, oat cream, skyr, yoghurt, yogurt, yeast fresh, fresh yeast, tofu, tempeh, hummus,
      bregott, crème fraiche, fil, filmjölk, grädde, vispgrädde, matlagningsgrädde, gräddfil, färskost, keso, kvarg, laktosfri mjölk, mjölk, havremjölk, havregrädde, ost, riven ost, hushållsost, grevéost, prästost, västerbottensost, smör, ägg, äggula, äggulor, äggvita, äggvitor, jäst`,
    "pasta, rice and tins": `bean, black bean, kidney bean, white bean, baked bean, butter bean, bouillon, broth, stock, stock cube, bulgur, chickpea, coconut milk, coconut cream, couscous, dal, daal, lentil, toor dal, moong dal, chana dal, urad dal, gnocchi, lasagne, macaroni, noodle, pasta, penne, fusilli, spaghetti, tagliatelle, orzo, polenta, quinoa, rice, basmati, jasmine rice, risotto rice, arborio, poha, semolina, rava, sooji, suji, sweetcorn, corn, tomato paste, tomato puree, passata, crushed tomato, chopped tomato, tinned tomato, canned tomato, sun-dried tomato, oats, rolled oats, oatmeal, porridge oats, granola, muesli, cereal, cornflakes, dried mushroom, taco shell, soup, tomato soup, papad, papadum, seaweed, nori, rice paper,
      buljong, buljongtärning, bönor, fond, havregryn, kalvfond, kikärtor, kokosmjölk, krossade tomater, linser, makaroner, manna gryn, mannagryn, matvete, majs, nudlar, ris, jasminris, basmatiris, tomatpuré, flingor, fil flingor`,
    "oils, sauces and spreads": `oil, olive oil, rapeseed oil, sunflower oil, vegetable oil, coconut oil, sesame oil, vinegar, balsamic, balsamic vinegar, rice vinegar, wine vinegar, white wine vinegar, red wine vinegar, aioli, bbq sauce, barbecue sauce, caper, chutney, dressing, fish sauce, gochujang, harissa, hoisin, honey, hot sauce, jam, ketchup, marmalade, mayo, mayonnaise, miso, mustard, dijon, nutella, olive, oyster sauce, pate, peanut butter, almond butter, pesto, pickle, gherkin, relish, salsa, sambal, sambal oelek, sauce, soy, soy sauce, sriracha, tabasco, tahini, tamarind, teriyaki, worcestershire sauce, curry paste, sirracha,
      ajvar, honung, jordnötssmör, kapris, lingonsylt, majonnäs, olivolja, oliver, olja, rapsolja, senap, soja, sylt, sås, vinäger, vitvinsvinäger, ättika, ättiksgurka, saltgurka`,
    "spices": `salt, sea salt, flaky salt, pepper, black pepper, white pepper, peppercorn, spice, spice mix, seasoning, powder, garlic powder, onion powder, chilli powder, chili powder, chilli flakes, chili flakes, ajwain, allspice, amchur, anise, star anise, asafoetida, hing, bay leaf, bay leaves, caraway, cardamom, elaichi, cayenne, cinnamon, clove, cumin, jeera, cumin seed, coriander seed, coriander powder, ground coriander, curry powder, dhania, dhania powder, fennel seed, fenugreek, methi, kasuri methi, five spice, garam masala, masala, ground ginger, herbes de provence, italian seasoning, juniper, mace, mirchi, mirchi powder, mustard seed, nigella, nutmeg, oregano, dried basil, dried thyme, dried parsley, dried dill, dried mint, dried rosemary, paprika powder, smoked paprika, sweet paprika, ground paprika, saffron, sumac, taco spice, turmeric, haldi, za'atar,
      kanel, kardemumma, kryddpeppar, kryddor, krydda, kummin, spiskummin, gurkmeja, lagerblad, muskot, paprikapulver, chilipulver, chiliflingor, vitlökspulver, lökpulver, vitpeppar, svartpeppar, peppar, stjärnanis, nejlika, nejlikor, tacokrydda, örtkryddor`,
    "baking": `flour, plain flour, bread flour, wholemeal flour, rye flour, almond flour, corn flour, cornflour, cornstarch, potato starch, starch, sugar, brown sugar, icing sugar, caster sugar, powdered sugar, vanilla sugar, baking powder, baking soda, bicarbonate of soda, bicarbonate, yeast, dry yeast, instant yeast, vanilla, vanilla extract, vanilla pod, vanilla bean, cocoa, cocoa powder, baking chocolate, dark chocolate, chocolate chip, condensed milk, milk powder, custard powder, desiccated coconut, coconut flake, gelatine, gelatin, golden syrup, maple syrup, syrup, molasses, treacle, marzipan, almond paste, food colouring, food coloring, sprinkles, psyllium, breadcrumb, panko, sesame seed, poppy seed, chia seed, flax seed, linseed, sunflower seed, pumpkin seed, seed, sourdough starter, pie dough, puff pastry, filo, phyllo, pearl sugar,
      bakpulver, bikarbonat, florsocker, farinsocker, mandelmassa, mjöl, grahamsmjöl, majsmjöl, majsstärkelse, potatismjöl, rågmjöl, vetemjöl, vetemjöl special, pärlsocker, sirap, ströbröd, socker, strösocker, råsocker, torrjäst, vaniljsocker, vaniljstång, kakao, kokosflingor, fröer, sesamfrön, solrosfrön, pumpafrön, linfrön, chiafrön, smördeg`,
    "nuts and snacks": `nut, nuts, almond, cashew, hazelnut, macadamia, peanut, pecan, pine nut, pistachio, walnut, dried fruit, dried apricot, prune, raisin, sultana, currant, dried cranberry, biscuit, cake, candy, chip, chips, chocolate, cookie, cookies, cracker, crisps, digestive, gum, ice cream cone, oreo, popcorn, pretzel, snack, sweets, wafer,
      choklad, godis, jordnötter, kakor, kex, mandel, nötter, ostbågar, russin, valnötter, cashewnötter, hasselnötter, pinjenötter, digestivekex`,
    "drinks": `ale, beer, cider, coffee, coffee powder, coffee bean, instant coffee, cola, coke, cordial, espresso, gin, juice, apple juice, orange juice, kombucha, lemonade, liqueur, prosecco, champagne, rum, soda, sparkling water, mineral water, water, squash drink, tea, tea bag, chai, tonic, vodka, whisky, whiskey, wine, red wine, white wine, sherry, port, hot chocolate, brandy, cognac, energy drink, smoothie, smoothies,
      kaffe, te, läsk, saft, öl, vin, rödvin, vitt vin, rött vin, apelsinjuice, bubbelvatten, julmust, alkoholfri öl, matlagningsvin`,
    "frozen": `frozen, pea, green pea, ärtor, fries, french fries, chip shop chips, ice, ice cube, ice cream, sorbet, fish finger, oven chips, veggie burger,
      blomkålsris, broccoliris, djupfryst, fryst, frysta, fryspizza, glass, pommes, pommes frites, fiskpinnar`,
    "household": `aluminium foil, tin foil, foil, baking paper, parchment paper, bin bag, bleach, cling film, cat food, dog food, cleaner, cleaning spray, conditioner, deodorant, detergent, dish soap, washing up liquid, dishwasher tablet, fabric softener, kitchen roll, paper towel, kitchen paper, napkin, nappy, nappies, diaper, wet wipe, light bulb, battery, batteries, match, matches, candle, freezer bag, laundry detergent, muffin case, plaster, razor, sandwich bag, shampoo, shower gel, soap, sponge, sunscreen, tissue, toilet paper, toothbrush, toothpaste, cotton bud,
      aluminiumfolie, bakplåtspapper, batterier, blöjor, diskmedel, disktabletter, diskborste, folie, fryspåsar, hushållspapper, plastfolie, servetter, schampo, soppåsar, svamp disk, tandborste, tandkräm, toalettpapper, toapapper, tvål, tvättmedel, våtservetter, värmeljus, ljus, kattmat, hundmat`
  };
  const LAST = "everything else", NAMES = [...Object.keys(KNOWN), LAST];
  // Words that decide it wherever they stand: "peas (frozen)", "tinned tuna".
  const FIRST = { frozen: "frozen", fryst: "frozen", frysta: "frozen", djupfryst: "frozen", tinned: "pasta, rice and tins", canned: "pasta, rice and tins", burk: "pasta, rice and tins" };
  // The end of a Swedish word that is written in one: "solrosolja", "dinkelmjol".
  const ENDS = { mjol: "baking", socker: "baking", brod: "bread", korv: "meat and fish", fars: "meat and fish", file: "meat and fish", olja: "oils, sauces and spreads", vinager: "oils, sauces and spreads", krydda: "spices", pulver: "spices", juice: "drinks", saft: "drinks", notter: "nuts and snacks", pasta: "pasta, rice and tins" };
  const split = text => Find.same(text).replace(/[^a-z0-9%]+/g, " ").trim().split(" ").map(w => Find.same(w).replace(/(ch|sh|x)e$/, "$1"));
  const words = new Map(Object.entries(KNOWN).flatMap(([aisle, list]) => list.split(",").map(w => [split(w).join(" "), aisle])));
  const LONGEST = Math.max(...[...words.keys()].map(k => k.split(" ").length));

  // In "burger bread" and "chicken stock" the last word says what it is, so the match that ends last counts, and of those the longest.
  // Gives { hit, aisle }, the word that was recognised and its category.
  const guess = name => find(name).aisle;
  function find(name) {
    const w = split(name);
    const first = w.find(x => FIRST[x]);
    if (first) return { hit: first, aisle: FIRST[first] };
    // What comes after "for" or "with" is about something else: "juice for the party".
    const stop = w.findIndex((x, i) => i && /^(for|with|to|till|med|or|eller)$/.test(x)), end = stop < 0 ? w.length : stop;
    for (let to = end; to > 0; to--) {
      for (let n = Math.min(LONGEST, to); n > 0; n--) { const hit = w.slice(to - n, to).join(" "); if (words.has(hit)) return { hit, aisle: words.get(hit) }; }
      const ending = Object.keys(ENDS).find(e => w[to - 1].length > e.length && w[to - 1].endsWith(e));
      if (ending) return { hit: ending, aisle: ENDS[ending] };
    }
    return { hit: "", aisle: LAST };
  }
  // ---- What you may be typing ----
  // Words that only help to recognise something, and aren't a thing to buy.
  const HIDE = "powder, frozen, fryst, frysta, djupfryst, yeast fresh, squash drink, svamp disk, fil flingor, brussel, brussel sprout, sirracha, clove of garlic, garlic clove, chip shop chips, seed, starch, wrap, roll, yolk, fresh herb".split(", ");
  const all = [...new Set(Object.values(KNOWN).flatMap(list => list.split(",").map(w => w.trim())))].filter(w => !HIDE.includes(w));
  // The ingredients with a word that begins like this: yours first, and then those that begin with it themselves, the shortest first.
  function matches(typed, yours = [], most = 6) {
    const text = Find.plain(typed).trim().replace(/\s+/g, " "), found = new Map();
    if (text.length < 2) return [];
    const put = (name, mine) => { const plain = Find.plain(name), key = split(name).join(" "); if (!found.has(key) && (" " + plain).includes(" " + text)) found.set(key, { name, rank: (plain.startsWith(text) ? 0 : 2) + (mine ? 0 : 1) }); };
    for (const name of yours) put(name, true);
    for (const name of all) put(name, false);
    return [...found.values()].sort((a, b) => a.rank - b.rank || a.name.length - b.name.length || a.name.localeCompare(b.name)).slice(0, most).map(m => m.name);
  }

  // The items under their headings, in the order of the shop: [{ aisle, items }]. chosen: where you said that something belongs, by its key, as Store.aisles gives it.
  function group(items, chosen = {}) {
    const of = i => NAMES.includes(chosen[i.key]) ? chosen[i.key] : guess(i.name);
    return NAMES.map(aisle => ({ aisle, items: items.filter(i => of(i) === aisle) })).filter(g => g.items.length);
  }

  // ---- What it is usually measured in ----
  // The first is the most usual. "pcs" is a number on its own. A word here goes before the whole category.
  const UNITS = {
    "fruit and vegetables": "pcs g", "bread": "pcs slice g", "meat and fish": "g pcs", "dairy and eggs": "g tbsp", "pasta, rice and tins": "g tin", "oils, sauces and spreads": "tbsp tsp ml",
    "spices": "tsp tbsp pinch", "baking": "g tbsp tsp", "nuts and snacks": "g handful", "drinks": "ml pcs", "frozen": "g pcs", "household": "pcs", "everything else": "pcs g"
  };
  const OWN = Object.entries({
    "clove pcs": "garlic, vitlök", "g tbsp": "ginger, ingefära, honey, peanut butter, coffee, coffee powder, kaffe", "bunch tbsp handful": "basil, chive, coriander, cilantro, dill, mint, parsley, tarragon, thyme, rosemary, sage, basilika, koriander, persilja, gräslök, mynta",
    "g handful": "spinach, spenat, salad, salad leaves, rocket, ruccola, kale, blueberry, raspberry, blackberry, cranberry, berry, green bean, mushroom, champignon",
    "tbsp ml": "lemon juice, lime juice", "ml tbsp": "milk, buttermilk, cream, double cream, whipping cream, oat milk, coconut cream, mjölk, grädde, vispgrädde", "pcs": "egg, egg yolk, egg white, ägg, bay leaf, bay leaves, lagerblad, star anise, stock cube, vanilla pod, vanilla bean",
    "g slice": "cheese, cheddar, gouda, ost, ham, salami, bacon, skinka", "ml": "stock, broth, buljong", "ml tin": "coconut milk, kokosmjölk", "g tsp tbsp": "baking powder, baking soda, bicarbonate, bakpulver, bikarbonat, yeast, dry yeast, instant yeast", "g": "flour, mjöl"
  }).flatMap(([units, list]) => list.split(",").map(w => [split(w).join(" "), units]));
  const own = new Map(OWN);
  function units(name) {
    const { hit, aisle } = find(name);
    return (aisle !== "frozen" && own.get(hit) || UNITS[aisle]).split(" ");
  }
  return { NAMES, units, guess, group, matches };
})();
if (typeof module !== "undefined") module.exports = Aisles;

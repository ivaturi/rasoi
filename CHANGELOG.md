# Changelog

Newest first. Each entry carries the stakeholder summary that also goes in the GitHub Release.

## 0.3.0 · Add a recipe by its title (2026-12-24)

**What's new for you**

- Add a recipe with just its title: type it and tap cook or bake. The field stays ready for the next one.
- To fill in, at the top of your recipes, lists the ones that are still empty. Tap one to fill it in.
- Home says how many are waiting.
- You can save a recipe before it has ingredients, with only a link for example. It stays under to fill in until it has ingredients or a photo.

**What we're testing**

- Do you add a title the moment you think of a dish, and come back to fill it in?

**Known gaps**

- To fill in only looks for ingredients or a photo. It doesn't say when only the steps are missing.
- Checked in a simulated phone only.

## 0.2.0 · A menu on the home screen (2026-12-24)

**What's new for you**

- Home is now a menu: recipes, meal planner and shopping list.
- Your recipes, and the button to log one, are under recipes.
- The meal planner and the shopping list have their place, but don't do anything yet.

**What we're testing**

- Do these three cover what you come to the app for?

**Known gaps**

- Recipes are one tap further away than before.
- Checked in a simulated phone only.

## 0.1.1 · Baking by ratio (2026-12-24)

**What's new for you**

- In baking you choose what the amounts are in: % of the flour, parts or grams. A number on its own is then read that way, so "200 milk" or "2 milk" is enough.
- No more 500 g of flour that you didn't ask for. After the ratios you say how much flour you used and how much that makes.
- The bars compare with the largest ingredient, so 200% milk is twice as long as the flour.
- For things you count, write "3 pcs eggs".
- Tapping "baking" on an empty form works. Before, it jumped back to cooking.

**What we're testing**

- Can you log your crepes without stopping to think about the form?

**Known gaps**

- Recipes you saved with only percentages no longer show grams until you add how much flour you used.
- Update every device: an older version doesn't understand recipes in parts.
- Checked in a simulated phone only.

## 0.1.0 · Log a recipe (2026-12-24)

**What's new for you**

- Log a recipe in one simple format: a name, what it makes, ingredients and steps, one per line.
- Baking uses baker's math. Write the flour in grams and the rest as percentages, then change the flour or the dough and everything follows.
- Add photos of a handwritten card or a page, and a link to the web page or YouTube video a recipe came from.
- Connect a GitHub token, and every recipe is saved as a text file in your private repository, with its photos.

**What we're testing**

- Is logging a recipe quick enough that you do it while you still have the card in your hand?

**Known gaps**

- Photos are kept as pictures. The app doesn't read the text in them.
- The shopping list and finding recipes by ingredient come in later releases.
- Checked in a simulated phone only.

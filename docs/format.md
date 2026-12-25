# The recipe format

One recipe is one Markdown file, `recipes/<name>.md`. Its photos are in `photos/`. You can read and change the files on GitHub; Rasoi picks up the change when it next syncs.

```
---
kind: baking
ratio: percent
flour_used: 500 g
makes: 1 loaf
from: https://youtu.be/…
photos: mjk3x2a1b2.jpg
updated: 2026-12-24T07:00:00.000Z
---

# everyday loaf

## ingredients

- 80% bread flour
- 20% wholemeal flour
- 70% water, lukewarm
- 2% salt

## steps

1. Mix until no dry flour is left
2. Bake at 220°C for 35 min
```

## At the top

| Line | What it says |
| --- | --- |
| kind | `baking` if the recipe uses baker's math, otherwise `cooking`. |
| ratio | With baker's math, what the amounts are in: `percent` (of the flour), `parts` or `weight`. |
| flour_used | With baker's math, the flour that `makes` goes with. Optional. |
| makes | A number and a word, such as `4 servings`. Scaling counts from it. |
| meal | The type a recipe had before 0.8.0. Rasoi turns each into a cookbook of that name, and takes the line out. |
| time | Minutes from start to table, such as `90 min`. Optional. Hours, as in `1 h 30 min`, are read too. |
| style | What a recipe had before 0.8.2, such as `french`. It becomes a cookbook too. |
| from | A web address, or the name of a book or magazine. Optional. |
| flour | Ingredients to count as flour when their name doesn't say so, such as `rye, spelt`. Optional. |
| photos | File names in `photos/`. Optional. |
| updated | When it was last changed in the app. |

## Ingredients

`amount unit name, note`, one per line. The note, after the comma, is how it is prepared, so that "onions, sliced" and "onions, diced" are the same thing to buy.

- Weight and volume are kept in `g` and `ml`. Spoons, cups, cloves, tins, bunches, slices, pinches and handfuls stay as they are. English and Swedish units are read.
- An amount can be left out: `salt`.
- Of a range, the larger number is kept: `2-3 carrots` becomes `3 carrots`.

A recipe can have no ingredients yet. The app then lists it under "to fill in" until it has some, or a photo.

## Baker's math

All the flour together is the baseline, 100%. Everything else is a share of it: `200% milk`, or `2 parts milk` to `1 part flour`.

- With `ratio: percent` or `parts`, a number on its own is a percentage or a part. The app writes the sign out when it saves. Things you count are written `3 pcs eggs`.
- With `ratio: weight`, a number on its own is a count, and the percentages are worked out from the grams.
- A single flour without an amount is the rest of the 100%, or one part.
- The ratios have no size of their own. `flour_used` gives it, or some flour in grams: `400 g bread flour` with `20% wholemeal flour` means 500 g of flour. Without either, the app shows no grams until you say how much flour you're using.
- Eggs, spoons and milk in ml have no known weight, so they scale but have no share. A sourdough starter counts as one ingredient; the flour and water inside it aren't split out.

Recipes from before 0.1.1 have no `ratio`. They are read as `percent` if any amount has a `%`, otherwise as `weight`, and there a number on its own is a count.

## The cooking log

What was cooked is in one file, `cooked.md`, with a line for each time a dish was cooked, newest first:

```
# cooked

- 2026-12-24 [risotto](recipes/risotto.md)
```

A line you write by hand can do without the link: `- 2026-12-24 risotto`. If a recipe is deleted, its lines stay.

## Cookbooks

They are in one file, `cookbooks.md`, with a heading for each and a line for each recipe in it. A cookbook goes by its name.

```
# cookbooks

## weeknights

- [dal](recipes/dal.md)
```

Here too, a line you write by hand can do without the link.

## Plans

The meal planner is in one file, `plans.md`, with a heading for each plan and a line for each dish. `[x]` is a dish that was made, with the day after it. `2 ×` before a dish is twice its recipe, and `0.5 ×` half of it. What was bought is listed under it, with the amount, so that a dish added later can ask for more.

```
# plans

## week of 2026-12-28

- [x] monday dinner: [dal](recipes/dal.md) 2026-12-28
- [ ] tuesday lunch: 2 × [risotto](recipes/risotto.md)

### to buy

- coffee

### bought

- rice: 300 g

## 2026-12-31: new year's eve

- [ ] 2026-12-31 dinner: [dal](recipes/dal.md)

## 2027-02-01 to 2027-02-04

- [ ] 2027-02-01 lunch: [risotto](recipes/risotto.md)
```

"To buy" is what you added to the shopping list yourself. A list without dishes has a heading such as `## list: party`, and only those lines.

A week goes by its Monday, and has breakfast, lunch and dinner from Monday to Saturday. Any other plan goes by its day, or its first and last, and its dishes by their date. The name you give a plan comes after a colon. A heading that is neither, such as `## diwali`, is an occasion from before 0.19: the app keeps its dishes and asks for its days. Here too, a line you write by hand can do without the link and the box.

# The recipe format

One recipe is one Markdown file, `recipes/<name>.md`. Its photos are in `photos/`. You can read and change the files on GitHub; Rasoi picks up the change when it next syncs.

```
---
kind: baking
makes: 1 loaf
from: https://youtu.be/…
photos: mjk3x2a1b2.jpg
updated: 2026-12-24T07:00:00.000Z
---

# everyday loaf

## ingredients

- 400 g bread flour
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
| kind | `cooking` or `baking`. Only baking uses baker's math. |
| makes | A number and a word, such as `4 servings`. Scaling counts from it. |
| from | A web address, or the name of a book or magazine. Optional. |
| flour | Ingredients to count as flour when their name doesn't say so, such as `rye, spelt`. Optional. |
| photos | File names in `photos/`. Optional. |
| updated | When it was last changed in the app. |

## Ingredients

`amount unit name, note`, one per line. The note, after the comma, is how it is prepared, so that "onions, sliced" and "onions, diced" are the same thing to buy.

- Weight and volume are kept in `g` and `ml`. Spoons, cups, cloves, tins, bunches, slices, pinches and handfuls stay as they are. English and Swedish units are read.
- An amount can be left out: `salt`.
- Of a range, the larger number is kept: `2-3 carrots` becomes `3 carrots`.

## Baker's math

All the flour together is 100%. An amount written with `%` is a share of it.

- With some flour in grams, that sets the size: 400 g and 20% means 400 g is the other 80%, so the flour is 500 g.
- With all the flour in percent, a recipe starts at 500 g of flour.
- Grams of anything, and millilitres of water, get their percentage worked out.
- Eggs, spoons and milk in ml have no known weight, so they scale but have no percentage. A sourdough starter counts as one ingredient; the flour and water inside it aren't split out.

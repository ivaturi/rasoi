# The files

Rasoi saves to the private repository `rasoi-recipes`. This is version 3 of the format. The files are JSON, with the names the app itself uses.

```
format.json          the version of the format, and a link to this page
recipes/<id>.json    one file per recipe
cookbooks.json       your cookbooks, and the recipes in them
cooked.json          the cooking log
plans.json           the meal plans and shopping lists
trips.json           the shopping that is done, and what it cost
ingredients.json     the categories you gave ingredients yourself
photos/              the pictures that the recipes name
```

A file can be changed on GitHub, and Rasoi picks it up when it next syncs. A detail in a recipe that it doesn't know, it keeps. A file that isn't valid JSON stops the syncing until it is mended, so that it can't look like something was deleted; github sync in settings says which one it is.

A recipe's id is the name of its file. It never changes, also when the recipe is renamed, because the cookbooks, the log and the plans go by it. So don't rename the file.

## A recipe

```json
{
  "name": "everyday loaf",
  "kind": "baking",
  "ratio": "percent",
  "flourUsed": 500,
  "makes": "1 loaf",
  "time": 90,
  "from": "https://youtu.be/…",
  "photos": [
    "mjk3x2a1b2.jpg"
  ],
  "ingredients": [
    { "name": "bread flour", "amount": 80, "unit": "%" },
    { "name": "wholemeal flour", "amount": 20, "unit": "%" },
    { "name": "water", "amount": 70, "unit": "%", "note": "lukewarm" },
    { "name": "salt", "amount": 2, "unit": "%" }
  ],
  "steps": [
    "Mix until no dry flour is left",
    "Bake at 220°C for 35 min"
  ],
  "updatedAt": "2026-12-24T07:00:00.000Z"
}
```

Only `name` is always there; a detail without a value is left out.

| Name | What it says |
| --- | --- |
| `kind` | `baking` if the recipe uses baker's math, otherwise `cooking`. |
| `ratio` | With baker's math, what the amounts are in: `percent` (of the flour), `parts` or `weight`. |
| `flourUsed` | With baker's math, the flour that `makes` goes with, in grams. |
| `makes` | A number and a word, such as `4 servings`. Scaling counts from it. |
| `time` | Minutes from start to table. |
| `from` | A web address, or the name of a book or magazine. |
| `flours` | Ingredients to count as flour when their name doesn't say so, such as `rye`. |
| `photos` | File names in `photos/`. |
| `meals` | Types and styles from before 0.8.2. Rasoi turns each into a cookbook of that name, and takes them out. |
| `inEnglish` or `inSwedish` | The recipe in its other language, see below. |
| `updatedAt` | When it was last changed in the app. |

## English and Swedish

A recipe is typed in one language. If its file has `inEnglish`, it was typed in Swedish, and with `inSwedish` in English. Each has what was typed, with its translation:

```json
"inEnglish": {
  "löksoppa": "onion soup",
  "lök": "onion",
  "skivad": "sliced",
  "Fräs löken.": "Fry the onion."
}
```

- The texts are the recipe's name, the names and notes of its ingredients, its steps, and the word in `makes` if it isn't servings. Names of ingredients are in lower case.
- Amounts aren't repeated, except those written in a step. Units, "servings" and the headings Rasoi knows itself.
- A text without a translation shows as it was typed. So a step that is changed needs a new translation.
- Shopping lists and categories go by the English name.

## Ingredients

Each has a `name`, and an `amount`, `unit` and `note` if there is one. In the app you type them as a line, `2 cloves garlic, sliced`, and by hand a line like that in quotes is fine in the file too. The note, after the comma, is how it is prepared, so that "onions, sliced" and "onions, diced" are the same thing to buy.

- Weight and volume are kept in `g` and `ml`. Spoons, cups, cloves, tins, bunches, slices, pinches and handfuls stay as they are. English and Swedish units are read.
- An amount can be left out: `salt`.
- Of a range, the larger number is kept: `2-3 carrots` becomes `3 carrots`.

A recipe can have no ingredients yet. The app then lists it under "to fill in" until it has some, or a photo.

## Baker's math

All the flour together is the baseline, 100%. Everything else is a share of it: `200% milk`, or `2 parts milk` to `1 part flour`.

- With the ratio in `percent` or `parts`, a number on its own is a percentage or a part. The app writes the unit out when it saves, `%` or `part`. Things you count are written `3 pcs eggs`.
- With the ratio in `weight`, a number on its own is a count, and the percentages are worked out from the grams.
- A single flour without an amount is the rest of the 100%, or one part.
- The ratios have no size of their own. `flourUsed` gives it, or some flour in grams: `400 g bread flour` with `20% wholemeal flour` means 500 g of flour. Without either, the app shows no grams until you say how much flour you're using.
- Eggs, spoons and milk in ml have no known weight, so they scale but have no share. A sourdough starter counts as one ingredient; the flour and water inside it aren't split out.

Recipes from before 0.1.1 have no `ratio`. They are read as `percent` if any amount has a `%`, otherwise as `weight`, and there a number on its own is a count.

## The cooking log

Each time a dish was cooked, newest first. `recipe` is the id. If a recipe is deleted, its lines stay, with the name.

```json
{
  "cooked": [
    { "day": "2026-12-24", "recipe": "risotto", "name": "risotto" }
  ]
}
```

## Cookbooks

A cookbook goes by its name, and has the ids of its recipes.

```json
{
  "cookbooks": [
    { "name": "weeknights", "recipes": ["dal", "risotto"] }
  ]
}
```

## Plans

```json
{
  "plans": [
    {
      "name": "week of 2026-12-28",
      "dishes": [
        { "day": "monday", "meal": "dinner", "recipe": "dal", "name": "dal", "made": ["2026-12-28"] },
        { "day": "tuesday", "meal": "lunch", "recipe": "risotto", "name": "risotto", "times": 2 },
        { "day": "tuesday", "meal": "snacks", "recipe": "item:apples", "name": "apples" }
      ],
      "toBuy": [
        { "name": "coffee" }
      ],
      "bought": [
        { "name": "rice", "amounts": ["300 g"] }
      ]
    }
  ]
}
```

- `made` has the days a dish was made, and `times` is how many times its recipe, such as `2` or `0.5`.
- `toBuy` is what you added to the shopping list yourself, written like the ingredients of a recipe. `bought` has the amount too, so that a dish added later can ask for more.
- A week goes by its Monday, and has breakfast, lunch, dinner and snacks from Monday to Saturday. Any other plan goes by its day, `2026-12-31`, or its first and last, `2027-02-01 to 2027-02-04`, and its dishes by their date. The name you give a plan comes after a colon: `2026-12-31: new year's eve`.
- An occasion is a plan for one day with `people`, how many come. Its dishes go by the day they are made, on the day itself or up to two days before, always as `dinner`. `prep` is `true` when those days show. A dish without `times` is as much as the people need, so there `"times": 1` is written too.
- What isn't a recipe, such as apples for a snack, has `item:` before its id. It goes on the shopping list under its name, one for each time, or with the amount in its name, such as `yogurt 200 ml`.
- A list without dishes has a name such as `list: party`.
- Any other name, such as `diwali`, is an occasion from before 0.19, when plans had no days: the app keeps its dishes and asks for its days.

- `settled` is what was on a plan's shopping list when you were done shopping, bought or not. It is off the list, until the plan needs more than that.

## Shopping that is done

Newest first. `at` is the moment you were done, and tells one from another.

```json
{
  "trips": [
    {
      "at": "2026-12-26T12:30:00.000Z",
      "day": "2026-12-26",
      "cost": 412,
      "bought": [
        { "name": "milk", "amount": "2 l" }
      ],
      "left": [
        { "name": "coffee" }
      ],
      "rest": "list: still to buy",
      "lists": [
        {
          "name": "list: weekly basics",
          "toBuy": [
            { "name": "milk", "amount": 2000, "unit": "ml" },
            { "name": "coffee" }
          ],
          "bought": [
            { "name": "milk", "amounts": ["2000 ml"] }
          ]
        }
      ]
    }
  ]
}
```

- `cost` is in kronor, and missing when you didn't say.
- `left` is what wasn't bought, and `rest` is the list it went on, if you wanted one.
- `lists` is what the trip was for, so that it can be opened again: a list of your own with its lines and ticks, or a plan with what was `settled`.

## Categories

Only the ingredients you moved. The others have the category that Rasoi knows, in `js/aisles.js`.

```json
{
  "ingredients": [
    { "name": "paprika", "category": "spices" }
  ]
}
```

- `category` is written as in the app. One that the app doesn't have is passed over.

## Markdown, until 0.22

The files used to be Markdown. The first device that syncs with 0.23 or later turns them all into JSON in one commit; the earlier versions stay in the repository's history. If a device that hasn't been updated saves Markdown afterwards, that is taken in at the next sync, and if a recipe differs, both versions are kept. `js/markdown.js` reads the old files, and can go once no device has an older Rasoi.

## Changing the format

- A new detail needs no new version: an app that doesn't know it keeps it in a recipe. In the other files it is dropped, so raise the version for those.
- When something that is there changes meaning, raise `VERSION` in `js/files.js`, and have it read the earlier one too. An app older than the files stops syncing and says so.
- Say so here.

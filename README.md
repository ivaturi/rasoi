# Rasoi

What's cooking at home? Recipes are kept in one simple format, with baker's math for baking. *Rasoi* (रसोई) is Hindi for kitchen.

Static site: plain JS, no build step. Recipes are kept in the browser and, if you connect a token, as JSON files in a private GitHub repository.

- [Vision, principles and persona](docs/vision.md)
- [The files it saves](docs/format.md)
- [Learning log](docs/learning-log.md)
- [Ideas parking lot](docs/ideas.md)
- [Changelog](CHANGELOG.md)

Run locally: `python3 -m http.server` and open it in a browser. The themes and the page where you choose one come from `/themes.css` and `/looks.js` on the launchpad's site (repo `ivaturi.github.io`); without them, Rasoi shows its built-in simple look. Test after any change: `node tools/test.mjs`.

## How it's put together

- `js/format.js`: reads what is typed, and does the baker's math.
- `js/files.js`: turns recipes, the log, cookbooks, plans and finished shopping into the JSON files that are saved, and back. `js/markdown.js` reads the files from before 0.23.
- `js/find.js`: the search, and the tags that match.
- `js/languages.js`: a recipe in its other language, English or Swedish.
- `js/aisles.js`: the ingredients Rasoi knows, with their category in the shop and their usual units.
- `js/plan.js`: the days of a meal plan, and what a plan comes to on the shopping list.
- `js/store.js`: recipes in this browser and the sync with the private repository. The top of the file explains the record.
- `js/photos.js`: the pictures, in IndexedDB, since they are too big for localStorage.
- `js/app.js`: the screens. `js/theme.js`: the theme, the texture, the typeface and light or dark.
- For a new version, change the number in `js/app.js`, `index.html` and `CHANGELOG.md`; the test checks that they agree.

A push to `main` runs the test and deploys.

## Where it differs from the other apps

- The token is under `rasoi.repo.token`, not `rasoi.gist.token`: it opens one repository and can't read gists, so the launchpad must not use it as one. Until the launchpad knows this name, its dot for Rasoi stays hollow and "disconnect all" doesn't cover the photos.
- Connecting never asks which side to keep. Every recipe is its own file, so nothing is replaced: recipes from both sides are added together, and if the same one was changed on both, both versions stay.

MIT, see [LICENSE](LICENSE). The fonts have their own licences: [Inter](fonts/Inter-OFL.txt) and [La Belle Aurore](fonts/LaBelleAurore-OFL.txt), the handwriting.

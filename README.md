# Pokédex

[![Test and deploy](https://github.com/AkosKappel/Pokedex/actions/workflows/deploy.yml/badge.svg)](https://github.com/AkosKappel/Pokedex/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A fast Pokédex for all 1025 Pokémon. Search by name or number, filter by type and region, and see each Pokémon's stats, type matchups, evolution chain, moves and other forms. Moves, abilities and items have their own pages, and a team builder checks a team of six for shared weaknesses and suggests Pokémon that fill its gaps.

**Live demo:** https://pokedex.akoskappel.dev/

**Case study:** [akoskappel.dev/projects/pokedex](https://akoskappel.dev/projects/pokedex)

![Home page](screenshots/home.png)

| Pokémon page                                 | Browse in dark mode                                             |
| -------------------------------------------- | --------------------------------------------------------------- |
| ![Charizard's page](screenshots/pokemon.png) | ![Dragon types sorted by strength](screenshots/browse-dark.png) |

## Features

- **Search** by name or number from any page, with suggestions. Accents and punctuation do not matter (`flabebe`, `mr mime`).
- **Browse** with type filters (up to two), region filter, minimum values per base stat, and sorting by number, name, stat total or a single stat (the fastest Water types, for example). Filters and pages live in the URL, so every view can be shared.
- **Pokémon pages** with artwork (normal and shiny), description, height and weight, abilities, base stats, weaknesses and resistances, evolution chain with conditions, moves by learn method, other forms, cries and sharing.
- **Moves, abilities and items**: searchable lists with filters, a page per move and ability listing the Pokémon that learn or have it, and item details in a dialog.
- **Team builder** for six Pokémon: up to four moves and an ability for each, shared weaknesses, attack coverage, a table per attack type, a summary of the gaps and up to three suggested Pokémon that close them (filterable by region). Abilities that change the damage taken (Levitate, Flash Fire, Thick Fat and others) count, and members without moves attack with their own types. Shareable by URL.
- **Languages**: Pokémon, move, ability and item names (and Pokémon descriptions) in English, German, French, Spanish, Italian, Japanese, Korean and Chinese. Search accepts names in the chosen language.
- **Compare** up to three Pokémon side by side.
- **Favorites** saved in the browser: filter, sort (number, name, recently added), share as a link, export and import as JSON.
- **Dark mode**, page transitions where the artwork moves into the Pokémon page, keyboard shortcuts (<kbd>/</kbd> for search, <kbd>Ctrl</kbd> <kbd>K</kbd> for quick find of pages, types, regions and Pokémon, <kbd>←</kbd> <kbd>→</kbd> on a Pokémon page), installable and usable offline after the first visit.

## Stack

| Area      | Choice                                                                   |
| --------- | ------------------------------------------------------------------------ |
| Framework | Vue 3.5 (Composition API, `<script setup>`), Vue Router 5                |
| Language  | TypeScript 6, strict                                                     |
| Build     | Vite 8, `vite-plugin-pwa` (Workbox service worker)                       |
| Styling   | Plain CSS with custom properties and `light-dark()`, Rubik variable font |
| Tests     | Vitest, Playwright with axe-core, Lighthouse CI                          |
| Hosting   | GitHub Pages, deployed by GitHub Actions                                 |

## Data

All data comes from [PokéAPI](https://pokeapi.co/).

- `src/data/` holds snapshots taken from PokéAPI by `scripts/build-data.js` (GraphQL, and REST for the game order): every species (number, name, region, types, base stats), the abilities each species can have, moves, abilities, items, names in eight more languages, and the release order of the games. Search, filters and sorting need no requests. The Pokédex index is part of the main bundle; the other files load with the pages that need them. Refresh them with `pnpm data` when new games are released. PokéAPI's current GraphQL schema has few item prices, so the script keeps the ones already saved.
- Details (abilities, descriptions, evolutions, learnable moves) load from the PokéAPI REST endpoints when a Pokémon is opened. The service worker caches responses and artwork for 30 days.
- `data/details/` holds a saved copy of those details, trimmed to what the pages show. The build publishes it as one small file per entry, and the app falls back to it when PokéAPI does not answer. Refresh it with `pnpm data:details`, after `pnpm data`. Artwork and cries are not part of the copy.
- Artwork comes from the [PokéAPI sprites](https://github.com/PokeAPI/sprites) through jsDelivr, resized to WebP by the [wsrv.nl](https://wsrv.nl/) image CDN (about 10 kB per card instead of 115 to 200 kB). The original PNG is the fallback.
- The type chart in `src/lib/types.ts` is the generation 6+ chart, checked against PokéAPI's damage relations.

## Getting started

Requires Node.js 24 (see `.nvmrc`) and pnpm.

```bash
pnpm install
pnpm dev
```

The app runs at http://localhost:5173/.

## Scripts

| Command                        | What it does                                                              |
| ------------------------------ | ------------------------------------------------------------------------- |
| `pnpm dev`                     | Development server                                                        |
| `pnpm build`                   | Type check, production build, then `scripts/prerender.js`                 |
| `pnpm preview`                 | Serve the production build                                                |
| `pnpm typecheck`               | `vue-tsc`                                                                 |
| `pnpm lint`                    | ESLint                                                                    |
| `pnpm format` / `format:check` | Prettier                                                                  |
| `pnpm test`                    | Unit tests (Vitest)                                                       |
| `pnpm test:e2e`                | End-to-end and accessibility tests (Playwright, needs `pnpm build` first) |
| `pnpm lighthouse`              | Lighthouse CI on the built site                                           |
| `pnpm data`                    | Refresh `src/data/` from PokéAPI                                          |
| `pnpm data:details`            | Refresh the saved details in `data/details/`                              |

## Deployment

Every push to `main` and every pull request run `.github/workflows/deploy.yml`; pull requests run all checks but never deploy. The build job runs the format check, lint, type check and unit tests, then builds `dist/` once. End-to-end tests and Lighthouse in two shards then run in parallel on that same build, and it deploys to GitHub Pages only when all of them pass.

GitHub Pages serves static files only. `scripts/prerender.js` writes an HTML file for each route (all 1025 Pokémon, 833 moves and 306 abilities) with its own title, description and link preview, plus `404.html` as the single-page-app fallback, `sitemap.xml` and `robots.txt`.

## Project structure

```
src/
  components/   Header, cards, stat bars, type matchups, evolution chain, ...
  data/         Bundled Pokédex index
  lib/          Data and logic: search, API client, type chart, evolutions, moves, items, team analysis, languages
  views/        One component per page
scripts/        Data snapshots and prerendering
test/e2e/       Playwright tests and PokéAPI fixtures
```

## License

[MIT](LICENSE). Pokémon and Pokémon character names are trademarks of Nintendo, Game Freak and Creatures. This is a fan project and is not affiliated with them.

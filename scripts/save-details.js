// Saves what the detail pages load from PokéAPI into data/details/, so the site keeps working when
// the API is down. The files hold the API's own shape without the fields the app does not read, one
// entry per line. `pnpm build` publishes each entry as /saved/<resource>/<id>.json (see
// scripts/prerender.js) and src/lib/api.ts falls back to those.
// Run with `pnpm data:details` when new games are released, after `pnpm data`.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const API = 'https://pokeapi.co/api/v2';
const PARALLEL_REQUESTS = 8;

// The app's own modules decide which languages and which game's moves are needed.
const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' });
const { latestLearnset } = await vite.ssrLoadModule('/src/lib/learnset.ts');
const { LANGUAGES } = await vite.ssrLoadModule('/src/lib/language.ts');
const { describesMove, idFromUrl } = await vite.ssrLoadModule('/src/lib/format.ts');
await vite.close();

const fetchJson = async path => {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt === 4) throw new Error(`${path}: ${error.message}`, { cause: error });
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
    }
  }
};

const idsOf = async file =>
  JSON.parse(await readFile(new URL(`../src/data/${file}.json`, import.meta.url), 'utf8')).map(entry => entry.id);

const reference = ({ name, url }) => ({ name, url: String(idFromUrl(url)) });
const nameOnly = resource => resource && { name: resource.name };
// Forms (Mega, Alolan, ...) are numbered from 10001; the pages list species only.
const isSpecies = resource => idFromUrl(resource.url) < 10_000;

const languageCodes = Object.values(LANGUAGES).flatMap(language => language.api);
/** The newest text per language, the one `pickText` shows. */
const newestTexts = (entries, field) =>
  languageCodes.flatMap(code => {
    const entry = entries.findLast(text => text.language.name.toLowerCase() === code);
    return entry ? [{ [field]: entry[field], language: { name: code } }] : [];
  });

const trimPokemon = pokemon => {
  const { game, learned } = latestLearnset(pokemon.moves);
  return {
    id: pokemon.id,
    name: pokemon.name,
    height: pokemon.height,
    weight: pokemon.weight,
    types: pokemon.types.map(({ slot, type }) => ({ slot, type: nameOnly(type) })),
    stats: pokemon.stats.map(({ base_stat, stat }) => ({ base_stat, stat: nameOnly(stat) })),
    abilities: pokemon.abilities.map(({ is_hidden, ability }) => ({ is_hidden, ability: reference(ability) })),
    cries: pokemon.cries,
    moves: learned.map(({ id, method, level }) => ({
      move: { url: String(id) },
      version_group_details: [
        { level_learned_at: level, move_learn_method: { name: method }, version_group: { name: game } },
      ],
    })),
  };
};

const trimSpecies = species => ({
  id: species.id,
  genera: newestTexts(species.genera, 'genus'),
  flavor_text_entries: newestTexts(species.flavor_text_entries, 'flavor_text'),
  evolution_chain: species.evolution_chain && { url: `evolution-chain/${idFromUrl(species.evolution_chain.url)}` },
  varieties: species.varieties.map(({ is_default, pokemon }) => ({ is_default, pokemon: reference(pokemon) })),
});

// Optional in EvolutionDetail (src/lib/api.ts).
const RARE_CONDITIONS = [
  'evolved_pokemon_form',
  'gender',
  'min_beauty',
  'min_damage_taken',
  'min_move_count',
  'min_steps',
  'needs_multiplayer',
  'needs_overworld_rain',
  'party_species',
  'party_type',
  'relative_physical_stats',
  'turn_upside_down',
  'used_move',
];

const trimLink = link => ({
  species: reference(link.species),
  evolution_details: link.evolution_details.map(detail => ({
    trigger: nameOnly(detail.trigger),
    min_level: detail.min_level,
    item: nameOnly(detail.item),
    held_item: nameOnly(detail.held_item),
    known_move: nameOnly(detail.known_move),
    known_move_type: nameOnly(detail.known_move_type),
    location: nameOnly(detail.location),
    min_happiness: detail.min_happiness,
    min_affection: detail.min_affection,
    time_of_day: detail.time_of_day,
    trade_species: nameOnly(detail.trade_species),
    ...Object.fromEntries(
      RARE_CONDITIONS.filter(key => detail[key] || detail[key] === 0).map(key => [
        key,
        detail[key].name ? nameOnly(detail[key]) : detail[key],
      ]),
    ),
  })),
  evolves_to: link.evolves_to.map(trimLink),
});

const trimMove = move => ({
  id: move.id,
  learned_by_pokemon: move.learned_by_pokemon.filter(isSpecies).map(({ url }) => ({ url: String(idFromUrl(url)) })),
  flavor_text_entries: newestTexts(
    move.flavor_text_entries.filter(entry => describesMove(entry.flavor_text)),
    'flavor_text',
  ),
});

const trimAbility = ability => ({
  id: ability.id,
  pokemon: ability.pokemon
    .filter(({ pokemon }) => isSpecies(pokemon))
    .map(({ is_hidden, pokemon }) => ({ is_hidden, pokemon: { url: String(idFromUrl(pokemon.url)) } })),
  flavor_text_entries: newestTexts(ability.flavor_text_entries, 'flavor_text'),
  effect_entries: ability.effect_entries
    .filter(entry => entry.language.name === 'en')
    .map(({ effect }) => ({ effect, language: { name: 'en' } })),
});

const outputDir = new URL('../data/details/', import.meta.url);
await mkdir(outputDir, { recursive: true });

const save = async (resource, ids, trim) => {
  const entries = [];
  const queue = [...ids.entries()];
  await Promise.all(
    Array.from({ length: PARALLEL_REQUESTS }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const [index, id] = next;
        entries[index] = trim(await fetchJson(`${resource}/${id}`));
      }
    }),
  );
  await writeFile(
    new URL(`${resource}.json`, outputDir),
    `[\n${entries.map(entry => JSON.stringify(entry)).join(',\n')}\n]\n`,
  );
  console.log(`Saved ${entries.length} × ${resource}`);
  return entries;
};

const speciesIds = await idsOf('pokedex');
await save('pokemon', speciesIds, trimPokemon);
const species = await save('pokemon-species', speciesIds, trimSpecies);
const chainIds = new Set(
  species.flatMap(entry => (entry.evolution_chain ? [idFromUrl(entry.evolution_chain.url)] : [])),
);
await save(
  'evolution-chain',
  [...chainIds].sort((a, b) => a - b),
  chain => ({ id: chain.id, chain: trimLink(chain.chain) }),
);
await save('move', await idsOf('moves'), trimMove);
await save('ability', await idsOf('abilities'), trimAbility);

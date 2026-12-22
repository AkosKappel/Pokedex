// Snapshots the PokéAPI data that lists, search and filters need into src/data/, so pages work
// without a request per entry. The data changes only when new games are released.
// Run with `pnpm data`.
//
//   pokedex.json        every species: number, English name, generation, types, base stats
//   species-abilities.json  ability ids per species, in national number order
//   moves.json          moves that at least one Pokémon learns
//   abilities.json      main-series abilities that at least one Pokémon has
//   items.json          items with an English name, without TMs, data cards and unused items
//   names/<lang>.json   names of species, moves, abilities and items in other languages
//   version-groups.json release order of the games (PokéAPI ids are not chronological)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { cleanFlavorText, describesMove } from '../src/lib/format.ts';

const ENDPOINT = 'https://graphql.pokeapi.co/v1beta2';
const ENGLISH = 9;

// App language code and PokéAPI language ids, best first. Japanese names come from the katakana set.
export const LANGUAGES = {
  de: [6],
  fr: [5],
  es: [7],
  it: [8],
  ja: [1, 11],
  ko: [3],
  'zh-Hans': [12],
  'zh-Hant': [4],
};
const languageIds = [...new Set(Object.values(LANGUAGES).flat())];

const query = async text => {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: text }),
  });
  if (!response.ok) throw new Error(`PokéAPI GraphQL returned ${response.status}`);
  const { data, errors } = await response.json();
  if (errors) throw new Error(JSON.stringify(errors));
  return data;
};

const names = `names(where: {language_id: {_in: [${[ENGLISH, ...languageIds]}]}}) { name language_id }`;
const english = entry => entry.names.find(n => n.language_id === ENGLISH)?.name.trim();

const { species } = await query(`{
  species: pokemonspecies(order_by: {id: asc}) {
    id
    generation_id
    is_legendary
    is_mythical
    names: pokemonspeciesnames(where: {language_id: {_in: [${[ENGLISH, ...languageIds]}]}}) { name language_id }
    pokemon: pokemons(where: {is_default: {_eq: true}}) {
      types: pokemontypes(order_by: {slot: asc}) { type: type { name } }
      stats: pokemonstats(order_by: {stat_id: asc}) { base_stat }
      abilities: pokemonabilities(order_by: {slot: asc}) { ability_id }
    }
  }
}`);

const { moves } = await query(`{
  moves: move(
    where: {id: {_lt: 10000}, pokemonmoves: {id: {_is_null: false}}}
    order_by: {id: asc}
  ) {
    id
    power
    accuracy
    pp
    priority
    generation_id
    type: type { name }
    damageClass: movedamageclass { name }
    ${names.replace('names(', 'names: movenames(')}
    effect: moveeffect {
      texts: moveeffecteffecttexts(where: {language_id: {_eq: ${ENGLISH}}}) { short_effect }
    }
    flavor: moveflavortexts(where: {language_id: {_eq: ${ENGLISH}}}, order_by: {version_group_id: desc}, limit: 5) {
      flavor_text
    }
  }
}`);

const { abilities } = await query(`{
  abilities: ability(
    where: {is_main_series: {_eq: true}, pokemonabilities: {id: {_is_null: false}}}
    order_by: {id: asc}
  ) {
    id
    generation_id
    ${names.replace('names(', 'names: abilitynames(')}
    effect: abilityeffecttexts(where: {language_id: {_eq: ${ENGLISH}}}) { short_effect }
    flavor: abilityflavortexts(where: {language_id: {_eq: ${ENGLISH}}}, order_by: {version_group_id: desc}, limit: 5) {
      flavor_text
    }
  }
}`);

const { items } = await query(`{
  items: item(
    where: {item_category_id: {_nin: [23, 37, 41]}, itemnames: {language_id: {_eq: ${ENGLISH}}}}
    order_by: {id: asc}
  ) {
    id
    name
    prices: itemprices(where: {currency_id: {_eq: 1}}, order_by: {version_group_id: desc}, limit: 1) { purchase_price }
    category: itemcategory { name pocket: itempocket { name } }
    ${names.replace('names(', 'names: itemnames(')}
    effect: itemeffecttexts(where: {language_id: {_eq: ${ENGLISH}}}) { short_effect }
    flavor: itemflavortexts(where: {language_id: {_eq: ${ENGLISH}}}, order_by: {version_group_id: desc}, limit: 5) {
      flavor_text
    }
  }
}`);

// The GraphQL endpoint lags behind REST for new games, so the release order comes from REST.
const groupList = await (await fetch('https://pokeapi.co/api/v2/version-group?limit=200')).json();
const versionGroups = Object.fromEntries(
  await Promise.all(
    groupList.results.map(async ({ url }) => {
      const group = await (await fetch(url)).json();
      return [group.name, group.order];
    }),
  ),
);

const pokedex = species.map(entry => {
  const [pokemon] = entry.pokemon;
  if (!english(entry) || !pokemon) throw new Error(`Incomplete data for species ${entry.id}`);
  return {
    id: entry.id,
    name: english(entry),
    generation: entry.generation_id,
    types: pokemon.types.map(t => t.type.name),
    // HP, Attack, Defense, Special Attack, Special Defense, Speed (STATS in src/lib/pokedex.ts).
    stats: pokemon.stats.map(s => s.base_stat),
    ...(entry.is_legendary && { legendary: true }),
    ...(entry.is_mythical && { mythical: true }),
  };
});

// The newest games describe moves they dropped as "can't be used"; take the latest real description.
// Some texts are only dashes, or lost the name the game fills in ("[VAR]ā").
const isDescription = ({ flavor_text }) =>
  describesMove(flavor_text) && /\w/.test(flavor_text) && !flavor_text.includes('[VAR]');
const description = entry =>
  cleanFlavorText(
    entry.flavor.find(isDescription)?.flavor_text ??
      entry.effect?.texts?.[0]?.short_effect ??
      entry.effect?.[0]?.short_effect ??
      '',
  ).replace(/causes (?:\[VAR[^\]]*\] )?to appear/, 'causes a certain Pokémon to appear');

const moveIndex = moves.map(move => ({
  id: move.id,
  name: english(move),
  type: move.type.name,
  category: move.damageClass.name,
  power: move.power,
  accuracy: move.accuracy,
  pp: move.pp,
  generation: move.generation_id,
  description: description(move),
}));

const abilityIndex = abilities.map(ability => ({
  id: ability.id,
  name: english(ability),
  generation: ability.generation_id,
  description: description(ability),
}));

// Some items exist again in one game with their own sprite (Legends: Arceus balls "lagreat-ball",
// Let's Go key items "card-key--letsgo"). They keep the English name, so label the game.
const EDITIONS = {
  held: 'Held item',
  jacket: 'Jacket',
  la: 'Legends: Arceus',
  letsgo: "Let's Go",
  galar: 'Galar',
  pikachu: 'Pikachu',
  eevee: 'Eevee',
};
const slugs = new Set(items.map(item => item.name));
const editionOf = slug => {
  const suffix = slug.split('--')[1];
  if (suffix) return EDITIONS[suffix] ?? suffix;
  if (slug.startsWith('la') && slugs.has(slug.slice(2))) return EDITIONS.la;
};

const dataDir = new URL('../src/data/', import.meta.url);

// PokéAPI moved prices to a table that covers only a few items so far, so known prices are kept.
const savedItems = JSON.parse(await readFile(new URL('items.json', dataDir), 'utf8'));
const savedCosts = new Map(savedItems.map(item => [item.id, item.cost]));

const seen = new Set();
const itemIndex = items
  .filter(item => !seen.has(item.name) && seen.add(item.name))
  .map(item => ({
    id: item.id,
    slug: item.name,
    name: english(item),
    ...(editionOf(item.name) && { edition: editionOf(item.name) }),
    pocket: item.category.pocket.name,
    category: item.category.name,
    cost: savedCosts.get(item.id) ?? item.prices[0]?.purchase_price ?? 0,
    description: description(item),
  }));

const localized = (entries, ids) => {
  const result = {};
  for (const entry of entries) {
    const name = ids.map(id => entry.names.find(n => n.language_id === id)?.name.trim()).find(Boolean);
    if (name && name !== english(entry)) result[entry.id] = name;
  }
  return result;
};

const lines = entries => '[\n' + entries.map(entry => JSON.stringify(entry)).join(',\n') + '\n]\n';

await mkdir(new URL('names/', dataDir), { recursive: true });
await writeFile(new URL('pokedex.json', dataDir), lines(pokedex));
await writeFile(
  new URL('species-abilities.json', dataDir),
  lines(species.map(entry => [...new Set(entry.pokemon[0].abilities.map(a => a.ability_id))])),
);
await writeFile(new URL('moves.json', dataDir), lines(moveIndex));
await writeFile(new URL('abilities.json', dataDir), lines(abilityIndex));
await writeFile(new URL('items.json', dataDir), lines(itemIndex));
await writeFile(new URL('version-groups.json', dataDir), JSON.stringify(versionGroups) + '\n');
for (const [code, ids] of Object.entries(LANGUAGES)) {
  const translations = {
    pokemon: localized(species, ids),
    moves: localized(moves, ids),
    abilities: localized(abilities, ids),
    items: localized(items, ids),
  };
  await writeFile(new URL(`names/${code}.json`, dataDir), JSON.stringify(translations) + '\n');
}

console.log(
  `Wrote ${pokedex.length} species, ${moveIndex.length} moves, ${abilityIndex.length} abilities, ${itemIndex.length} items and ${Object.keys(LANGUAGES).length} languages`,
);

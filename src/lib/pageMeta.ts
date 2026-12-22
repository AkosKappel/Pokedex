// Titles and descriptions of every page. The router sets them in the browser and scripts/prerender.js
// writes them into the static files; Node runs this file as it is, so its imports need extensions.
import { formatNumber, titleCase } from './format.ts';
import type { Species } from './pokedex.ts';

const SITE = 'Pokédex';

export interface PageMeta {
  title?: string;
  description: string;
}

/** Pages with a fixed address, by route name. */
export const pageMeta = (speciesCount: number) =>
  ({
    home: {
      path: '',
      description: `Browse all ${speciesCount} Pokémon: search by name or number, filter by type and region, and see stats, evolutions and type matchups.`,
    },
    browse: {
      path: 'pokemon',
      title: 'Browse Pokémon',
      description: `All ${speciesCount} Pokémon, filtered by type, region and base stats.`,
    },
    compare: {
      path: 'compare',
      title: 'Compare Pokémon',
      description: 'Compare the base stats and types of up to three Pokémon.',
    },
    favorites: {
      path: 'favorites',
      title: 'Favorites',
      description: 'Your favorite Pokémon, saved in this browser.',
    },
    quiz: {
      path: 'quiz',
      title: "Who's that Pokémon?",
      description: 'Guess the Pokémon from its silhouette and build a streak.',
    },
    about: {
      path: 'about',
      title: 'About',
      description: 'What this Pokédex is, how it is built and where its data comes from.',
    },
    moves: {
      path: 'moves',
      title: 'Moves',
      description: 'Every move Pokémon can learn, with type, category, power, accuracy and PP.',
    },
    abilities: {
      path: 'abilities',
      title: 'Abilities',
      description: 'Every Pokémon ability, what it does and which Pokémon have it.',
    },
    items: {
      path: 'items',
      title: 'Items',
      description: 'Poké Balls, medicine, berries, held items and key items.',
    },
    team: {
      path: 'team',
      title: 'Team builder',
      description:
        'Build a team of six Pokémon with moves and abilities, and check its shared weaknesses and attack coverage.',
    },
  }) satisfies Record<string, PageMeta & { path: string }>;

export const speciesMeta = ({ id, name, types }: Pick<Species, 'id' | 'name' | 'types'>): PageMeta => {
  const typeNames = types.map(titleCase).join(' and ');
  return {
    title: `${name} ${formatNumber(id)}`,
    description: `${name} is ${/^[AEIOU]/.test(typeNames) ? 'an' : 'a'} ${typeNames} type Pokémon. See its base stats, abilities, evolutions, weaknesses and artwork.`,
  };
};

/** For a move or an ability. */
export const entryMeta = ({ name, description }: { name: string; description: string }): PageMeta => ({
  title: name,
  description: `${name}: ${description}`,
});

export const documentTitle = (title?: string) => (title ? `${title} · ${SITE}` : `${SITE}: every Pokémon at a glance`);

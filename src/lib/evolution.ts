import type { ChainLink, EvolutionDetail } from './api';
import { idFromUrl, titleCase } from './format';

export interface Evolution {
  id: number;
  /** How this Pokémon evolves from the previous stage, empty for the first stage. */
  condition: string;
}

/** Each stage of the chain in order; branching evolutions (Eevee) share a stage. */
export const evolutionStages = (root: ChainLink): Evolution[][] => {
  const stages: Evolution[][] = [];
  const visit = (link: ChainLink, depth: number) => {
    (stages[depth] ??= []).push({
      id: idFromUrl(link.species.url),
      condition: describeEvolution(link.evolution_details),
    });
    link.evolves_to.forEach(next => visit(next, depth + 1));
  };
  visit(root, 0);
  return stages;
};

const REGIONAL_FORM = /-(alola|galar|hisui|paldea)\b/;

// 1 when Attack is higher, -1 when Defense is, 0 when they are equal (Tyrogue).
const PHYSICAL_STATS: Record<string, string> = {
  '1': 'with Attack above Defense',
  '-1': 'with Defense above Attack',
  '0': 'with Attack equal to Defense',
};

/** What to do, before the conditions. Triggers that are missing here show their own name. */
const actionOf = (detail: EvolutionDetail) => {
  const move = detail.used_move && titleCase(detail.used_move.name);
  switch (detail.trigger.name) {
    case 'level-up':
      return detail.min_level ? `Level ${detail.min_level}` : 'Level up';
    case 'use-item':
      return detail.item ? `Use ${titleCase(detail.item.name)}` : 'Use an item';
    case 'use-move':
      return `Use ${move} ${detail.min_move_count} times`;
    case 'agile-style-move':
      return `Use ${move} in agile style ${detail.min_move_count} times`;
    case 'strong-style-move':
      return `Use ${move} in strong style ${detail.min_move_count} times`;
    case 'take-damage':
      return `Take ${detail.min_damage_taken} damage`;
    case 'recoil-damage':
      return `Take ${detail.min_damage_taken} recoil damage`;
    case 'three-critical-hits':
      return 'Land three critical hits in one battle';
    case 'three-defeated-bisharp':
      return 'Defeat three Bisharp';
    case 'in-battle-level-up':
      return `Level ${detail.min_level ?? 'up'} in battle`;
    case 'meltan-candies':
      return 'Collect 400 Meltan Candies';
    case 'gimmighoul-coins':
      return 'Collect 999 Gimmighoul Coins';
    case 'shed':
      return 'Level 20 with a free spot in the team and a Poké Ball';
    default:
      return titleCase(detail.trigger.name);
  }
};

/**
 * PokéAPI lists one detail per game method (Leafeon has six) and per regional form. Prefer the
 * standard form and an item, which works in every recent game, otherwise describe the first method.
 */
export const describeEvolution = (details: EvolutionDetail[]): string => {
  const standard = details.filter(d => !REGIONAL_FORM.test(d.evolved_pokemon_form?.name ?? ''));
  const candidates = standard.length ? standard : details;
  const detail = candidates.find(d => d.item) ?? candidates[0];
  if (!detail) return '';

  // Some species evolve as either gender, with one detail for each.
  const gender = details.every(d => d.gender === detail.gender) && detail.gender;
  const conditions = [
    gender && (gender === 1 ? 'if female' : 'if male'),
    detail.held_item && `holding ${titleCase(detail.held_item.name)}`,
    detail.known_move && `knowing ${titleCase(detail.known_move.name)}`,
    detail.known_move_type && `knowing a ${titleCase(detail.known_move_type.name)} move`,
    detail.min_happiness && 'with high friendship',
    detail.min_affection && 'with high affection',
    detail.min_beauty && 'with high beauty',
    PHYSICAL_STATS[String(detail.relative_physical_stats)],
    detail.party_species && `with ${titleCase(detail.party_species.name)} in the team`,
    detail.party_type && `with a ${titleCase(detail.party_type.name)} type in the team`,
    detail.min_steps && `after ${detail.min_steps} steps together`,
    detail.needs_multiplayer && 'in co-op play',
    detail.needs_overworld_rain && 'in the rain',
    detail.turn_upside_down && 'with the console upside down',
    detail.time_of_day === 'day' && 'during the day',
    detail.time_of_day === 'night' && 'at night',
    detail.location && `at ${titleCase(detail.location.name)}`,
    detail.trade_species && `for ${titleCase(detail.trade_species.name)}`,
  ].filter(Boolean);

  return [actionOf(detail), ...conditions].join(' ');
};

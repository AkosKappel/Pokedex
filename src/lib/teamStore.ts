import type { LocationQuery } from 'vue-router';
import { findById } from './pokedex';
import { MOVES_PER_MEMBER, TEAM_SIZE } from './team';

const STORAGE_KEY = 'team';

/** One place in the team, as kept in the address and in the browser. */
export interface Slot {
  id: number;
  /** Unset means the first ability of the species. */
  ability?: number;
  moves: number[];
}

type TeamQuery = Partial<Record<'ids' | 'abilities' | 'moves', string>>;

const numbers = (text: string | undefined, separator: string) =>
  (text ?? '').split(separator).map(part => (/^\d+$/.test(part) ? Number(part) : undefined));

/**
 * `ids=25,94&abilities=,26&moves=85.231,`: one entry per member in each list, with the moves of a
 * member separated by dots. Links from before moves were added only have `ids`.
 */
export const parseTeam = (query: LocationQuery | TeamQuery): Slot[] => {
  const text = (key: keyof TeamQuery) => (typeof query[key] === 'string' ? query[key] : undefined);
  const abilities = numbers(text('abilities'), ',');
  const moves = (text('moves') ?? '').split(',');
  return numbers(text('ids'), ',')
    .map((id, index) => ({
      id: id ?? 0,
      ability: abilities[index],
      moves: [...new Set(numbers(moves[index], '.').filter(move => move !== undefined))].slice(0, MOVES_PER_MEMBER),
    }))
    .filter(slot => findById(slot.id))
    .slice(0, TEAM_SIZE);
};

/** The query for a team, without the parts nobody has set. */
export const teamQuery = (slots: Slot[]): TeamQuery => ({
  ...(slots.length && { ids: slots.map(slot => slot.id).join(',') }),
  ...(slots.some(slot => slot.ability) && { abilities: slots.map(slot => slot.ability ?? '').join(',') }),
  ...(slots.some(slot => slot.moves.length) && { moves: slots.map(slot => slot.moves.join('.')).join(',') }),
});

export const readTeam = (): Slot[] => {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    // Teams saved before moves were added are a list of ids.
    return parseTeam(Array.isArray(stored) ? { ids: stored.join(',') } : ((stored ?? {}) as TeamQuery));
  } catch {
    return [];
  }
};

export const saveTeam = (slots: Slot[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(teamQuery(slots)));
  } catch {
    // The team still lives in the URL.
  }
};

/** Adds a Pokémon to the saved team (used from Pokémon pages); returns false when the team is full. */
export const addToTeam = (id: number) => {
  const team = readTeam();
  if (team.length >= TEAM_SIZE) return false;
  saveTeam([...team, { id, moves: [] }]);
  return true;
};

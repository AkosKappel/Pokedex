import { POKEDEX, type Species } from './pokedex';
import type { Move } from './moves';
import { effectiveness, TYPES, type TypeName } from './types';

export const TEAM_SIZE = 6;
export const MOVES_PER_MEMBER = 4;

/** A Pokémon in a team. Without an ability or moves, only its types count. */
export interface Member extends Species {
  /** English name. */
  ability?: string;
  moves?: Move[];
}

/** Abilities that change the damage a type deals to their owner, on top of the type chart. */
export const DEFENSIVE_ABILITIES: Record<string, Partial<Record<TypeName, number>>> = {
  'Dry Skin': { water: 0, fire: 1.25 },
  'Earth Eater': { ground: 0 },
  'Flash Fire': { fire: 0 },
  Fluffy: { fire: 2 },
  Heatproof: { fire: 0.5 },
  Levitate: { ground: 0 },
  'Lightning Rod': { electric: 0 },
  'Motor Drive': { electric: 0 },
  'Purifying Salt': { ghost: 0.5 },
  'Sap Sipper': { grass: 0 },
  'Storm Drain': { water: 0 },
  'Thick Fat': { fire: 0.5, ice: 0.5 },
  'Volt Absorb': { electric: 0 },
  'Water Absorb': { water: 0 },
  'Water Bubble': { fire: 0.5 },
  'Well-Baked Body': { fire: 0 },
};

/** Abilities that turn Normal moves into another type. */
export const CONVERTING_ABILITIES: Record<string, TypeName> = {
  Aerilate: 'flying',
  Galvanize: 'electric',
  Pixilate: 'fairy',
  Refrigerate: 'ice',
};

/** Their damage does not depend on the type chart (apart from immunities), so they never hit super effectively. */
export const FIXED_DAMAGE_MOVES = new Set([
  'Bide',
  'Comeuppance',
  'Counter',
  'Dragon Rage',
  'Endeavor',
  'Final Gambit',
  'Fissure',
  'Guillotine',
  'Horn Drill',
  'Metal Burst',
  'Mirror Coat',
  'Nature’s Madness',
  'Night Shade',
  'Psywave',
  'Ruination',
  'Seismic Toss',
  'Sheer Cold',
  'Sonic Boom',
  'Super Fang',
]);

const damageTaken = (attacking: TypeName, member: Member) => {
  const multiplier = effectiveness(attacking, member.types);
  // Only super effective moves hit it.
  if (member.ability === 'Wonder Guard') return multiplier > 1 ? multiplier : 0;
  return multiplier * (DEFENSIVE_ABILITIES[member.ability ?? '']?.[attacking] ?? 1);
};

/** Whether the member has a move, or without chosen moves a type, that is super effective against a type. */
const hitsHard = (member: Member, defending: TypeName) => {
  if (!member.moves?.length) return member.types.some(type => effectiveness(type, [defending]) > 1);
  return member.moves.some(move => {
    if (move.category === 'status' || FIXED_DAMAGE_MOVES.has(move.name)) return false;
    // The one move with its own exception to the type chart.
    if (move.name === 'Freeze-Dry' && defending === 'water') return true;
    const type = (move.type === 'normal' && CONVERTING_ABILITIES[member.ability ?? '']) || move.type;
    return effectiveness(type, [defending]) > 1;
  });
};

export interface DefenceRow {
  type: TypeName;
  /** Members that take more than normal damage from this attacking type. */
  weak: number;
  /** Members that take less (including immune). */
  resist: number;
}

/** How the team holds up against each attacking type. */
export const defence = (team: Member[]): DefenceRow[] =>
  TYPES.map(type => {
    const multipliers = team.map(member => damageTaken(type, member));
    return {
      type,
      weak: multipliers.filter(m => m > 1).length,
      resist: multipliers.filter(m => m < 1).length,
    };
  });

/** Attacking types the team should worry about: at least two members weak and more weak than resistant. */
export const sharedWeaknesses = (team: Member[]) => defence(team).filter(row => row.weak >= 2 && row.weak > row.resist);

/** Defending types that at least one member hits super effectively, and the ones nobody does. */
export const coverage = (team: Member[]) => {
  const covered = TYPES.filter(defending => team.some(member => hitsHard(member, defending)));
  return { covered, uncovered: TYPES.filter(type => !covered.includes(type)) };
};

export interface Gaps {
  /** Defending types no member hits super effectively. */
  offence: TypeName[];
  /** Attacking types at least two members are weak to while none resists. */
  defence: TypeName[];
}

export const gaps = (team: Member[]): Gaps => ({
  offence: coverage(team).uncovered,
  defence: defence(team)
    .filter(row => row.weak >= 2 && row.resist === 0)
    .map(row => row.type),
});

export interface Suggestion {
  species: Species;
  /** Offensive gaps its types hit super effectively. */
  hits: TypeName[];
  /** Defensive gaps it resists. */
  resists: TypeName[];
}

const score = (suggestion: Suggestion) => suggestion.hits.length + suggestion.resists.length;

/**
 * Pokémon that close the most gaps without adding a shared weakness, strongest first. One per type
 * combination so the picks differ, and no legendary or mythical Pokémon.
 */
export const suggest = (team: Member[], { generation, limit = 3 }: { generation?: number; limit?: number } = {}) => {
  if (!team.length || team.length >= TEAM_SIZE) return [];
  const open = gaps(team);
  const shared = new Set(sharedWeaknesses(team).map(row => row.type));
  const best = new Map<string, Suggestion>();

  for (const species of POKEDEX) {
    if (species.legendary || species.mythical) continue;
    if (generation && species.generation !== generation) continue;
    if (team.some(member => member.id === species.id)) continue;

    const candidate = {
      species,
      hits: open.offence.filter(defending => species.types.some(type => effectiveness(type, [defending]) > 1)),
      resists: open.defence.filter(attacking => effectiveness(attacking, species.types) < 1),
    };
    if (!score(candidate)) continue;
    if (sharedWeaknesses([...team, species]).some(row => !shared.has(row.type))) continue;

    const key = [...species.types].sort().join('/');
    // The same types close the same gaps, so keep the strongest.
    if (species.total > (best.get(key)?.species.total ?? 0)) best.set(key, candidate);
  }

  return [...best.values()]
    .sort((a, b) => score(b) - score(a) || b.species.total - a.species.total || a.species.id - b.species.id)
    .slice(0, limit);
};

import { describe, expect, it } from 'vitest';
import { findById, type Species } from './pokedex';
import abilities from '@/data/abilities.json';
import moveList from '@/data/moves.json';
import type { Move } from './moves';
import {
  CONVERTING_ABILITIES,
  coverage,
  defence,
  DEFENSIVE_ABILITIES,
  FIXED_DAMAGE_MOVES,
  gaps,
  sharedWeaknesses,
  suggest,
  type Member,
} from './team';

const team = (...ids: number[]) => ids.map(id => findById(id) as Species);

describe('team analysis', () => {
  it('counts weak and resistant members per attacking type', () => {
    // Charizard (fire/flying), Blastoise (water), Venusaur (grass/poison)
    const rows = defence(team(6, 9, 3));
    expect(rows.find(r => r.type === 'electric')).toEqual({ type: 'electric', weak: 2, resist: 1 });
    expect(rows.find(r => r.type === 'ground')).toEqual({ type: 'ground', weak: 0, resist: 1 });
  });

  it('flags weaknesses that several members share', () => {
    expect(sharedWeaknesses(team(6, 9, 3)).map(r => r.type)).toEqual(['electric']);
    // Two Pikachu share their ground weakness.
    expect(sharedWeaknesses(team(25, 25)).map(r => r.type)).toEqual(['ground']);
    expect(sharedWeaknesses(team(25))).toEqual([]);
  });

  it('lists types the team hits super effectively', () => {
    const { covered, uncovered } = coverage(team(25));
    expect(covered).toEqual(['water', 'flying']);
    expect(uncovered).toHaveLength(16);
  });
});

describe('team gaps and suggestions', () => {
  it('finds uncovered types and weaknesses nobody resists', () => {
    // Two Pikachu: only water and flying are hit hard, both members are weak to ground.
    expect(gaps(team(25, 25))).toEqual({ offence: coverage(team(25)).uncovered, defence: ['ground'] });
    // Venusaur resists electric, so the shared electric weakness of Charizard and Blastoise is no gap.
    expect(gaps(team(6, 9, 3)).defence).toEqual([]);
  });

  it('suggests Pokémon that close the most gaps without new shared weaknesses', () => {
    const current = team(25, 25);
    const picks = suggest(current);
    expect(picks).toHaveLength(3);
    for (const { species, hits, resists } of picks) {
      expect(hits.length + resists.length).toBeGreaterThan(0);
      expect(species.legendary || species.mythical).toBeFalsy();
      expect(sharedWeaknesses([...current, species]).map(r => r.type)).toEqual(['ground']);
    }
    const scores = picks.map(p => p.hits.length + p.resists.length);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(new Set(picks.map(p => [...p.species.types].sort().join('/'))).size).toBe(3);
  });

  it('filters by generation and skips empty or full teams', () => {
    expect(suggest(team(25), { generation: 1 }).every(p => p.species.generation === 1)).toBe(true);
    expect(suggest([])).toEqual([]);
    expect(suggest(team(25, 25, 25, 25, 25, 25))).toEqual([]);
  });
});

describe('abilities and moves', () => {
  const member = (id: number, extra: { ability?: string; moves?: string[] }): Member => ({
    ...(findById(id) as Species),
    ability: extra.ability,
    moves: extra.moves?.map(name => (moveList as Move[]).find(move => move.name === name) as Move),
  });
  const row = (type: string, ...members: Member[]) => defence(members).find(r => r.type === type);

  it('only names abilities and moves that exist', () => {
    const abilityNames = new Set(abilities.map(a => a.name));
    const moveNames = new Set(moveList.map(m => m.name));
    for (const name of [...Object.keys(DEFENSIVE_ABILITIES), ...Object.keys(CONVERTING_ABILITIES), 'Wonder Guard'])
      expect(abilityNames).toContain(name);
    for (const name of [...FIXED_DAMAGE_MOVES, 'Freeze-Dry']) expect(moveNames).toContain(name);
  });

  it('counts abilities that change the damage taken', () => {
    // Weezing is weak to ground unless it levitates.
    expect(row('ground', member(110, {}))).toMatchObject({ weak: 1, resist: 0 });
    expect(row('ground', member(110, { ability: 'Levitate' }))).toMatchObject({ weak: 0, resist: 1 });
    // Shedinja is hit by its five weaknesses only.
    const shedinja = defence([member(292, { ability: 'Wonder Guard' })]);
    expect(shedinja.filter(r => r.weak).map(r => r.type)).toEqual(['fire', 'flying', 'rock', 'ghost', 'dark']);
    expect(shedinja.filter(r => r.resist)).toHaveLength(13);
  });

  it('uses the chosen moves instead of the types', () => {
    const { covered } = coverage([member(25, { moves: ['Iron Tail', 'Thunder Wave'] })]);
    expect(covered).toEqual(['ice', 'rock', 'fairy']);
  });

  it('ignores status and fixed damage moves', () => {
    expect(coverage([member(25, { moves: ['Thunder Wave', 'Seismic Toss'] })]).covered).toEqual([]);
  });

  it('knows converted Normal moves and Freeze-Dry', () => {
    expect(coverage([member(700, { ability: 'Pixilate', moves: ['Hyper Voice'] })]).covered).toEqual([
      'fighting',
      'dragon',
      'dark',
    ]);
    expect(coverage([member(471, { moves: ['Freeze-Dry'] })]).covered).toContain('water');
  });
});

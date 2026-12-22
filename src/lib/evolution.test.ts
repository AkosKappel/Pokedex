import { describe, expect, it } from 'vitest';
import eevee from '../../test/e2e/fixtures/evolution-chain-67.json';
import pikachu from '../../test/e2e/fixtures/evolution-chain-10.json';
import type { EvolutionChain, EvolutionDetail } from './api';
import { describeEvolution, evolutionStages } from './evolution';

describe('evolutionStages', () => {
  it('lists a linear chain with level conditions', () => {
    expect(evolutionStages((pikachu as EvolutionChain).chain)).toEqual([
      [{ id: 172, condition: '' }],
      [{ id: 25, condition: 'Level up with high friendship' }],
      [{ id: 26, condition: 'Use Thunder Stone' }],
    ]);
  });

  it('puts branches in one stage and prefers items over locations', () => {
    const [first, second] = evolutionStages((eevee as EvolutionChain).chain);
    expect(first).toEqual([{ id: 133, condition: '' }]);
    expect(second).toHaveLength(8);
    expect(second).toContainEqual({ id: 470, condition: 'Use Leaf Stone' });
    expect(second).toContainEqual({ id: 197, condition: 'Level up with high friendship at night' });
    expect(second).toContainEqual({ id: 700, condition: 'Level up knowing a Fairy move with high affection' });
  });
});

describe('describeEvolution', () => {
  const detail = (trigger: string, rest: object) =>
    ({ trigger: { name: trigger, url: '' }, ...rest }) as EvolutionDetail;

  it('describes the standard form, not a regional one', () => {
    const alolan = { item: { name: 'ice-stone' }, evolved_pokemon_form: { name: 'sandslash-alola' } };
    expect(describeEvolution([detail('level-up', { min_level: 22 }), detail('use-item', alolan)])).toBe('Level 22');
  });

  it('spells out special triggers and conditions', () => {
    expect(describeEvolution([detail('use-move', { used_move: { name: 'rage-fist' }, min_move_count: 20 })])).toBe(
      'Use Rage Fist 20 times',
    );
    expect(describeEvolution([detail('level-up', { party_species: { name: 'remoraid' } })])).toBe(
      'Level up with Remoraid in the team',
    );
    expect(describeEvolution([detail('level-up', { min_level: 20, relative_physical_stats: 0 })])).toBe(
      'Level 20 with Attack equal to Defense',
    );
  });

  it('mentions the gender only when it decides', () => {
    expect(describeEvolution([detail('level-up', { min_level: 21, gender: 1 })])).toBe('Level 21 if female');
    const either = [1, 2].map(gender => detail('level-up', { min_level: 25, gender }));
    expect(describeEvolution(either)).toBe('Level 25');
  });
});

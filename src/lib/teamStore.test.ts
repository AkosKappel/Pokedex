import { beforeEach, describe, expect, it } from 'vitest';
import { addToTeam, parseTeam, readTeam, saveTeam, teamQuery } from './teamStore';

describe('team links', () => {
  it('survive a round trip', () => {
    const team = [
      { id: 25, ability: undefined, moves: [85, 231] },
      { id: 94, ability: 26, moves: [] },
    ];
    expect(teamQuery(team)).toEqual({ ids: '25,94', abilities: ',26', moves: '85.231,' });
    expect(parseTeam(teamQuery(team))).toEqual(team);
  });

  it('stay short without moves and abilities', () => {
    expect(teamQuery([{ id: 25, moves: [] }])).toEqual({ ids: '25' });
    expect(teamQuery([])).toEqual({});
  });

  it('keep moves with their Pokémon when an id is unknown, and drop anything invalid', () => {
    expect(parseTeam({ ids: '99999,25', moves: '1,85.85.x.231.1.2.3' })).toEqual([
      { id: 25, ability: undefined, moves: [85, 231, 1, 2] },
    ]);
    expect(parseTeam({ ids: '1,1,1,1,1,1,1' })).toHaveLength(6);
  });
});

describe('saved team', () => {
  beforeEach(() => localStorage.clear());

  it('reads teams saved as a list of ids', () => {
    localStorage.setItem('team', '[6,9]');
    expect(readTeam().map(slot => slot.id)).toEqual([6, 9]);
    expect(addToTeam(25)).toBe(true);
    expect(readTeam().map(slot => slot.id)).toEqual([6, 9, 25]);
  });

  it('survives broken data and stops at six', () => {
    for (const broken of ['null', '{', '"x"']) {
      localStorage.setItem('team', broken);
      expect(readTeam()).toEqual([]);
    }
    saveTeam(Array.from({ length: 6 }, () => ({ id: 1, moves: [] })));
    expect(addToTeam(25)).toBe(false);
  });
});

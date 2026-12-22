import type { Pokemon } from './api';
import { idFromUrl } from './format';
import VERSION_GROUPS from '@/data/version-groups.json';

export const LEARN_METHODS = { 'level-up': 'Level up', machine: 'TM', egg: 'Egg', tutor: 'Tutor' } as const;
export type LearnMethod = keyof typeof LEARN_METHODS;

export interface LearnedMove {
  id: number;
  method: LearnMethod;
  level: number;
}

// Games newer than the bundled order count as newest.
const releaseOrder = (name: string) => (VERSION_GROUPS as Record<string, number>)[name] ?? Number.MAX_SAFE_INTEGER;

/**
 * Learnsets differ per game; this is the one of the newest game with a level-up learnset (some newer
 * games list only a handful of moves for a Pokémon).
 */
export const latestLearnset = (moves: Pokemon['moves']): { game?: string; learned: LearnedMove[] } => {
  const all = moves.flatMap(entry =>
    entry.version_group_details
      .filter(detail => Object.hasOwn(LEARN_METHODS, detail.move_learn_method.name))
      .map(detail => ({
        id: idFromUrl(entry.move.url),
        method: detail.move_learn_method.name as LearnMethod,
        level: detail.level_learned_at,
        game: detail.version_group.name,
      })),
  );
  const levelUp = all.filter(entry => entry.method === 'level-up');
  const games = (levelUp.length ? levelUp : all).map(entry => entry.game);
  const game = games.reduce((latest, name) => (releaseOrder(name) > releaseOrder(latest) ? name : latest), games[0]);
  return {
    game,
    learned: all.filter(entry => entry.game === game).map(({ id, method, level }) => ({ id, method, level })),
  };
};

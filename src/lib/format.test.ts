import { describe, expect, it } from 'vitest';
import {
  cleanFlavorText,
  describesMove,
  formatHeight,
  formatNumber,
  formatWeight,
  formName,
  idFromUrl,
  pluralize,
  titleCase,
} from './format';

describe('format', () => {
  it('converts PokéAPI units', () => {
    expect(formatHeight(4)).toBe('0.4 m');
    expect(formatWeight(60)).toBe('6.0 kg');
  });

  it('removes game screen line breaks', () => {
    expect(cleanFlavorText('When several of\nthese POKéMON\fgather, their electricity')).toBe(
      'When several of these POKéMON gather, their electricity',
    );
    expect(cleanFlavorText('a high criti\u00AD\ncal hit, muscle- packed, 20-\nHP')).toBe(
      'a high critical hit, muscle-packed, 20-HP',
    );
    expect(cleanFlavorText('Fire- and Ice-type moves')).toBe('Fire- and Ice-type moves');
  });

  it('recognizes the notice of games that dropped a move', () => {
    expect(describesMove('This move can’t be used.\nIt’s recommended that this move is forgotten.')).toBe(false);
    expect(describesMove('この技は　使えません\n思い出すことが')).toBe(false);
    expect(describesMove('A strong blow. This move can’t be used twice in a row.')).toBe(true);
  });

  it('names forms and counts', () => {
    expect(formName('charizard-mega-x')).toBe('Mega Charizard X');
    expect(formName('urshifu-rapid-strike-gmax')).toBe('Gigantamax Urshifu Rapid Strike');
    expect(formName('pikachu-alola-cap')).toBe('Pikachu Alola Cap');
    expect(pluralize(1, 'ability', 'abilities')).toBe('1 ability');
    expect(pluralize(0, 'ability', 'abilities')).toBe('0 abilities');
  });

  it('title-cases slugs and reads ids from URLs', () => {
    expect(titleCase('lightning-rod')).toBe('Lightning Rod');
    expect(idFromUrl('https://pokeapi.co/api/v2/pokemon-species/133/')).toBe(133);
  });
});

it('formats national numbers with four digits', () => {
  expect(formatNumber(7)).toBe('#0007');
});

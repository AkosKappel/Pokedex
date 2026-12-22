const SPELLINGS: Record<string, string> = {
  farfetchd: "Farfetch'd",
  kings: "King's",
  mr: 'Mr.',
  of: 'of',
  phd: 'Ph.D.',
  pp: 'PP',
  tm: 'TM',
  'up-grade': 'Up-Grade',
};

/** "solar-power" → "Solar Power" */
export const titleCase = (slug: string) =>
  SPELLINGS[slug] ??
  slug
    .split('-')
    .map(word => SPELLINGS[word] ?? word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

export const pluralize = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;

const FORM_PREFIXES: Record<string, string> = {
  mega: 'Mega',
  gmax: 'Gigantamax',
  alola: 'Alolan',
  galar: 'Galarian',
  hisui: 'Hisuian',
  paldea: 'Paldean',
  primal: 'Primal',
};

/** "charizard-mega-x" → "Mega Charizard X". The Alola Cap is a hat of Pikachu, not a regional form. */
export const formName = (slug: string) => {
  const words = slug.split('-');
  const index = words.findIndex((word, i) => i > 0 && word in FORM_PREFIXES && words[i + 1] !== 'cap');
  if (index < 0) return titleCase(slug);
  const rest = words.filter((_, i) => i !== index).join('-');
  return `${FORM_PREFIXES[words[index]]} ${titleCase(rest)}`;
};

/** National number: 25 → "#0025" */
export const formatNumber = (id: number) => `#${String(id).padStart(4, '0')}`;

/** PokéAPI stores height in decimetres and weight in hectograms. */
export const formatHeight = (decimetres: number) => `${(decimetres / 10).toFixed(1)} m`;
export const formatWeight = (hectograms: number) => `${(hectograms / 10).toFixed(1)} kg`;

/**
 * Flavour text keeps the line and page breaks of the original game screens, also inside words:
 * "criti<soft hyphen> cal" and "muscle- packed", but "Fire- and Ice-type" is meant that way.
 */
export const cleanFlavorText = (text: string) =>
  text
    .replace(/\u00AD\s*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/([\p{L}\d]-) (?!(?:and|or|und|oder|bis|mit) )(?=[\p{L}\d])/gu, '$1')
    .trim();

// Games that dropped a move describe it as "This move can't be used. It's recommended that…".
const DROPPED_MOVE = new RegExp(
  [
    'This move can.t be used',
    'Diese Attacke kann nicht eingesetzt werden',
    'Cette capacité ne peut pas être utilisée',
    'Este movimiento no se puede usar',
    'Questa mossa non può essere usata',
    'この技は 使えません ?思い出す',
    'このわざは つかえません ?おもいだす',
    '사용할 수 없는 기술입니다',
    '無法使用此招式',
    '无法使用这个招式',
  ]
    .map(start => `^${start}`)
    .join('|'),
);

/** False for the notice that stands in for the description in games that dropped the move. */
export const describesMove = (text: string) => !DROPPED_MOVE.test(cleanFlavorText(text));

export const STAT_LABELS: Record<string, string> = {
  hp: 'HP',
  attack: 'Attack',
  defense: 'Defense',
  'special-attack': 'Sp. Atk',
  'special-defense': 'Sp. Def',
  speed: 'Speed',
};

/** Highest base stat of any Pokémon (Blissey's HP), used as the full width of stat bars. */
export const MAX_STAT = 255;

export const idFromUrl = (url: string) => Number(url.split('/').filter(Boolean).pop());

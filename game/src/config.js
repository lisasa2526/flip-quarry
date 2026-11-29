// Flip Quarry's tuning: the world's size, the block table, the digger's body, the flip meter and
// the timers the loop runs on. Tiles are the unit of length, seconds the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/** The world, in tiles: `ground` is the average row of the main terrain's surface. */
export const WORLD = { width: 64, height: 40, ground: 26 };

/** Six gems a world hides, three of them in the upside-down island that hangs from the ceiling. */
export const GEMS = 6;
export const GEMS_ABOVE = 3;
/** Falling out of the world costs one of these; at zero the run is over. */
export const LIVES = 3;

/**
 * The flip meter. Digging (`perDig`) and gems (`perGem`) fill it to `full`; press F at full to flip
 * gravity, which empties the meter, locks it for `cooldown` seconds and kicks the digger `launch`
 * tiles a second along the new gravity.
 */
export const FLIP = { full: 1, perDig: 0.085, perGem: 0.22, cooldown: 0.55, launch: 4.5 };

/** How often, in seconds, holding a mouse button mines or places one cell. */
export const MINE_EVERY = 0.16;
export const PLACE_EVERY = 0.18;
/** How often each loose block with nothing holding it up falls one tile, whichever way gravity points. */
export const FALL_EVERY = 0.11;

export const AIR = 0;
export const DIRT = 1;
export const STONE = 2;
export const SAND = 3;
export const ORE = 4;
export const GEM = 5;
export const MOSS = 6;
export const BEDROCK = 7;

/**
 * Each block kind: its name, its main colour and the two tones the renderer speckles onto it,
 * whether it is solid, and whether it falls when nothing holds it up.
 */
export const BLOCKS = [
  { name: 'Air', color: null, shade: null, light: null, solid: false, loose: false },
  { name: 'Dirt', color: '#9a6238', shade: '#7d4c2b', light: '#b5764a', solid: true, loose: false },
  { name: 'Stone', color: '#5f6878', shade: '#4c5464', light: '#78849a', solid: true, loose: false },
  { name: 'Sand', color: '#e6cb8b', shade: '#cdb075', light: '#f6e4ae', solid: true, loose: true },
  { name: 'Ore', color: '#b8792f', shade: '#8a541f', light: '#e8a852', solid: true, loose: false },
  { name: 'Gem', color: '#e0479a', shade: '#a82b6d', light: '#ff8ac4', solid: true, loose: false },
  { name: 'Moss', color: '#6f9440', shade: '#567a2f', light: '#8fb358', solid: true, loose: false },
  { name: 'Bedrock', color: '#2a2e39', shade: '#1e222b', light: '#3b4150', solid: true, loose: false },
];

/** The blocks the digger can place, in hotbar order (keys 1 to 5). */
export const HOTBAR = [DIRT, STONE, SAND, ORE, MOSS];
/** What the digger starts carrying. */
export const START_ITEMS = { [DIRT]: 14, [STONE]: 8, [SAND]: 6, [ORE]: 0, [MOSS]: 0 };

export const PLAYER = { width: 0.7, height: 1.6, speed: 6.2, jump: 11, gravity: 30, reach: 4.8 };

/** The score a run earns: per gem, per ore, per plain block dug, and how fast the win was. */
export const SCORE = { gem: 500, ore: 25, block: 2, winBonus: 3000, winPerSecond: 20 };

/** Screen-space buttons, shared by the renderer (draws them) and the loop (hit-tests them). */
export const START_BUTTON = { x: 500, y: 446, w: 280, h: 62, label: 'Start digging' };
export const RESTART_BUTTON = { x: 500, y: 464, w: 280, h: 62, label: 'Dig again' };

/** UI colours. */
export const INK = '#12141f';
export const PAPER = '#f7f2e6';
export const ACCENT = '#ffcf5c';

/** Where the best time is kept. */
export const BEST_KEY = 'flip-quarry-best';

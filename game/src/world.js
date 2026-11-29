// The block grid: seeded generation (a rolling main terrain of moss crust over dirt and stone, sand
// pockets, ore veins, bedrock with a couple of void shafts, a ceiling island that hangs upside down
// above it all, and six gems split between the two), reading and writing cells, digging and placing,
// and loose blocks falling one tile at a time whichever way gravity points.
import {
  AIR, BEDROCK, BLOCKS, DIRT, FALL_EVERY, GEM, GEMS, GEMS_ABOVE, MOSS, ORE, SAND, STONE, WORLD,
} from './config.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  /** `bottom[x]` is the last row of the ceiling island over column x, or 0 when the column is open sky. */
  const bottom = new Int16Array(w);
  /** `surface[x]` is the first (topmost) solid row of the main terrain over column x. */
  const surface = new Int16Array(w);
  const state = { cells, bottom, surface, gems: [], fallClock: 0 };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : BEDROCK);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;

  /** A random column away from the world's edges. */
  const column = (margin = 6) => margin + Math.floor(random() * (w - margin * 2));

  function generateIsland() {
    for (let x = 0; x < w; x += 1) {
      let depth = 0;
      // The island spans x 3..w-4, jagged underneath, and now and then a shaft of open sky
      // punches through it so a flipped digger can slip past the island and out of the world.
      if (x >= 3 && x <= w - 4 && random() > 0.06) {
        depth = 8 + Math.round(Math.sin(x * 0.31) * 1.7 + Math.sin(x * 0.11 + 1.7) * 1.1);
        depth = clamp(depth, 5, 11);
      }
      bottom[x] = depth;
      for (let y = 0; y < depth; y += 1) {
        const under = y === depth - 1;
        if (under) set(x, y, random() < 0.3 ? MOSS : DIRT);
        else if (y > 2 && random() < 0.14) set(x, y, ORE);
        else set(x, y, STONE);
      }
    }
  }

  function generateGround() {
    let ground = WORLD.ground;
    for (let x = 0; x < w; x += 1) {
      ground += Math.round((random() - 0.5) * 2.4);
      ground = clamp(ground, WORLD.ground - 4, WORLD.ground + 4);
      surface[x] = ground;
      for (let y = ground; y < h; y += 1) {
        const depth = y - ground;
        set(x, y, depth === 0 ? MOSS : depth < 3 ? DIRT : STONE);
      }
    }
  }

  function generatePockets() {
    // Sand lenses, buried in the stone: they fall as soon as something under them is dug away.
    for (let pocket = 0; pocket < 8; pocket += 1) {
      const cx = column(4);
      const cy = surface[cx] + 3 + Math.floor(random() * 7);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if (get(cx + dx, cy + dy) === STONE && random() < 0.8) set(cx + dx, cy + dy, SAND);
        }
      }
    }
    // Ore veins in the deep stone, and a few in the island's rock.
    for (let vein = 0; vein < 14; vein += 1) {
      const cx = column(4);
      const cy = surface[cx] + 4 + Math.floor(random() * 9);
      for (let dy = 0; dy < 2; dy += 1) {
        for (let dx = 0; dx < 2 + Math.floor(random() * 2); dx += 1) {
          if (get(cx + dx, cy + dy) === STONE) set(cx + dx, cy + dy, ORE);
        }
      }
    }
  }

  function generateFloor() {
    for (let x = 0; x < w; x += 1) {
      set(x, h - 1, BEDROCK);
      if (random() < 0.55) set(x, h - 2, BEDROCK);
    }
    // Two or three gaps in the bedrock: dig far enough down and the world has no floor there.
    const gaps = 2 + Math.floor(random() * 2);
    for (let gap = 0; gap < gaps; gap += 1) {
      const cx = column(8);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let y = h - 3; y < h; y += 1) set(cx + dx, y, AIR);
      }
    }
  }

  function generateGems() {
    state.gems.length = 0;
    // Three in the island, a couple of tiles up from its underside.
    for (let gem = 0; gem < GEMS_ABOVE; gem += 1) {
      let x = column(6);
      for (let tries = 0; tries < 80 && bottom[x] < 5; tries += 1) x = column(6);
      const y = Math.max(1, bottom[x] - 2 - Math.floor(random() * 3));
      set(x, y, GEM);
      state.gems.push([x, y]);
    }
    // Three buried in the main terrain, deep enough that they take a shaft to reach.
    for (let gem = GEMS_ABOVE; gem < GEMS; gem += 1) {
      const x = column(6);
      const y = clamp(surface[x] + 5 + Math.floor(random() * 7), 4, h - 4);
      set(x, y, GEM);
      state.gems.push([x, y]);
    }
  }

  function generate() {
    cells.fill(AIR);
    state.fallClock = 0;
    generateIsland();
    generateGround();
    generatePockets();
    generateFloor();
    generateGems();
  }

  /** Dig the cell; returns the block that was there, or AIR when there is nothing to dig. */
  function dig(x, y) {
    const id = get(x, y);
    if (id === AIR || id === BEDROCK || !inside(x, y)) return AIR;
    set(x, y, AIR);
    return id;
  }

  /** Place block `id` in an empty cell; false when the cell is taken or outside the world. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    return true;
  }

  /**
   * Loose blocks fall one tile in the gravity direction every FALL_EVERY seconds, dirtiest first so a
   * column of sand shifts as one body. `gravity` is 1 for down, -1 for up (the flip).
   */
  function settle(dt, gravity = 1) {
    state.fallClock += dt;
    if (state.fallClock < FALL_EVERY) return 0;
    state.fallClock -= FALL_EVERY;
    const step = gravity >= 0 ? 1 : -1;
    const from = gravity >= 0 ? h - 2 : 1;
    const to = gravity >= 0 ? -1 : h;
    let fell = 0;
    for (let y = from; y !== to; y -= step) {
      for (let x = 0; x < w; x += 1) {
        const id = get(x, y);
        if (!BLOCKS[id].loose) continue;
        const ny = y + step;
        if (get(x, ny) !== AIR) continue;
        set(x, ny, id);
        set(x, y, AIR);
        fell += 1;
      }
    }
    return fell;
  }

  /** The topmost solid row of column x, island included (the island is over the terrain). */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return h - 1;
  }

  /** The row of the main terrain's surface at x, whatever the island above does. */
  const surfaceAt = (x) => surface[clamp(x, 0, w - 1)];

  generate();
  return { state, get, set, solid, dig, place, settle, topAt, surfaceAt, generate, width: w, height: h };
}

// The rules of a run: the blocked world and the digger standing in it, the blocks carried, the gems
// dug, the score, the clock, the three lives, and the flip. One step advances gravity's falling
// blocks, the body, and the dig or place the mouse asked for; the modes decide which screen the
// renderer paints.
import { AIR, FLIP, GEM, GEMS, HOTBAR, LIVES, MINE_EVERY, MOSS, ORE, PLACE_EVERY, PLAYER, SCORE, START_ITEMS, TILE, VIEW } from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createPhysics } from './physics.js';

export const MODE_START = 'start';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';
export const MODE_TITLE = MODE_START;

export function createGame(random) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const physics = createPhysics(world);
  const camera = { x: 0, y: 0, shake: 0 };
  const spawnX = Math.floor(world.width / 2) + 2;

  const run = {
    mode: MODE_START,
    time: 0,
    gems: 0,
    lives: LIVES,
    score: 0,
    slot: 0,
    inventory: { ...START_ITEMS },
    mineClock: 0,
    placeClock: 0,
    message: '',
    messageClock: 0,
    hurtClock: 0,
    dug: 0,
    placed: 0,
    flips: 0,
    best: 0,
  };

  function reset() {
    world.generate();
    physics.reset();
    player.spawn(spawnX);
    Object.assign(run, {
      time: 0,
      gems: 0,
      lives: LIVES,
      score: 0,
      slot: 0,
      inventory: { ...START_ITEMS },
      mineClock: 0,
      placeClock: 0,
      message: 'Mine blocks to charge the flip, then press F',
      messageClock: 4,
      hurtClock: 0,
      dug: 0,
      placed: 0,
      flips: 0,
    });
    follow(1);
  }

  function follow(rate) {
    const b = player.body;
    const tx = (b.x + PLAYER.width / 2) * TILE - VIEW.width / 2;
    const ty = (b.y + PLAYER.height / 2) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  /** The cell under a point of the screen. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function say(text, seconds = 2.4) {
    run.message = text;
    run.messageClock = seconds;
  }

  function digAt(cx, cy) {
    if (!player.reaches(cx, cy)) return false;
    const id = world.dig(cx, cy);
    if (id === AIR) return false;
    run.dug += 1;
    if (id === GEM) {
      run.gems += 1;
      run.score += SCORE.gem;
      physics.charge(FLIP.perGem);
      say(run.gems === GEMS ? 'The last gem!' : `Gem ${run.gems} of ${GEMS}`, 2.6);
      if (run.gems >= GEMS) win();
      return true;
    }
    physics.charge(FLIP.perDig);
    if (id === ORE) run.score += SCORE.ore;
    else run.score += SCORE.block;
    if (run.inventory[id] !== undefined) run.inventory[id] += 1;
    return true;
  }

  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if ((run.inventory[id] ?? 0) <= 0) {
      say(`No ${id === MOSS ? 'moss' : 'blocks'} of that kind left`, 1.6);
      return false;
    }
    if (!player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.inventory[id] -= 1;
    run.placed += 1;
    return true;
  }

  /** Press F: flip gravity when the meter is full, kicking the digger along the new pull. */
  function flip() {
    const gravity = physics.flip();
    if (gravity === 0) return false;
    run.flips += 1;
    player.body.vy = FLIP.launch * gravity;
    player.body.onGround = false;
    camera.shake = 0.35;
    say(gravity < 0 ? 'Gravity flipped: falling up' : 'Gravity flipped: falling down', 2);
    return true;
  }

  function win() {
    run.mode = MODE_WON;
    run.score += Math.max(0, SCORE.winBonus - Math.floor(run.time) * SCORE.winPerSecond);
    if (run.best === 0 || run.time < run.best) run.best = run.time;
  }

  /** Fall out of the world: a life gone, a fresh start on the ground, or the run over. */
  function loseLife(where) {
    run.lives -= 1;
    run.hurtClock = 0.7;
    if (run.lives <= 0) {
      run.mode = MODE_LOST;
      run.message = `Lost in the void ${where}`;
      return;
    }
    physics.state.gravity = 1;
    player.spawn(spawnX);
    follow(1);
    say(`Lost in the void ${where} — ${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left`, 3);
  }

  /** One step of play: the twist, the body, then the mouse. */
  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    run.messageClock = Math.max(0, run.messageClock - dt);
    run.hurtClock = Math.max(0, run.hurtClock - dt);
    camera.shake = Math.max(0, camera.shake - dt);
    run.mineClock = Math.max(0, run.mineClock - dt);
    run.placeClock = Math.max(0, run.placeClock - dt);

    if (controls.flip) flip();
    physics.step(dt);
    if (controls.slot >= 0 && controls.slot < HOTBAR.length) run.slot = controls.slot;

    player.update(dt, physics.state.gravity, controls.move, controls.jump);
    if (player.outOfWorld()) {
      loseLife(physics.state.gravity < 0 ? 'above the island' : 'below the bedrock');
      return;
    }

    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.mine && run.mineClock <= 0) {
      if (digAt(cell.x, cell.y)) run.mineClock = MINE_EVERY;
    }
    if (controls.place && run.placeClock <= 0) {
      if (placeAt(cell.x, cell.y)) run.placeClock = PLACE_EVERY;
    }
    follow(0.14);
  }

  reset();
  return { world, player, physics, run, camera, reset, step, follow, cellAt, digAt, placeAt, flip, say };
}

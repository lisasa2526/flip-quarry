// Boot and the one loop: the world is built from ?seed= or a fresh random seed, the loop reads input,
// advances the game in fixed 1/60 s steps, plays a sound for each thing that happened and paints the
// frame. The title, play, paused, won and lost screens all live in the game's mode.
//
// ?shot=start|play|end (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady so a screenshot can be taken.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_START, MODE_WON } from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { playDig, playFlip, playGem, playLose, playPlace, playWin, resume } from './audio.js';

/** Never advance more than a quarter second of play in one frame after a stall. */
const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(seconds) {
  game.run.best = seconds;
  try {
    window.localStorage.setItem(BEST_KEY, String(seconds));
  } catch {
    // Storage can be off: the best time then lasts this visit only.
  }
}

function runShot(name) {
  stageShot(name, game);
  const mouse = { x: VIEW.width / 2 + 44, y: VIEW.height / 2 - 26 };
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse, 8.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW, resume);
  let best = readBest();
  game.run.best = best;
  let accumulator = 0;
  let last = performance.now();

  /** Play the sound of whatever changed during the last step. */
  function report(before) {
    const { run, physics } = game;
    if (physics.state.gravity !== before.gravity) playFlip(physics.state.gravity);
    if (run.gems > before.gems) playGem();
    else if (run.dug > before.dug) playDig();
    if (run.placed > before.placed) playPlace();
    if (run.mode === MODE_WON && before.mode !== MODE_WON) {
      if (best === 0 || run.time < best) writeBest(Math.floor(run.time));
      else game.run.best = best;
      playWin();
    } else if (run.mode === MODE_LOST && before.mode !== MODE_LOST) playLose();
  }

  function confirm() {
    const { run } = game;
    if (run.mode === MODE_START || run.mode === MODE_WON || run.mode === MODE_LOST) {
      game.reset();
      run.mode = MODE_PLAY;
      input.clear();
      game.say('Mine blocks to charge the flip, then press F', 3.5);
    } else if (run.mode === MODE_PAUSED) {
      run.mode = MODE_PLAY;
      input.clear();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const { run } = game;
    if (input.takePause()) {
      if (run.mode === MODE_PLAY) run.mode = MODE_PAUSED;
      else if (run.mode === MODE_PAUSED) run.mode = MODE_PLAY;
      input.clear();
    }
    if (input.takeConfirm()) confirm();
    // A number key pressed this frame is spent on the first step only.
    let slot = input.takeSlot();

    while (accumulator >= STEP) {
      const before = {
        mode: run.mode,
        gems: run.gems,
        dug: run.dug,
        placed: run.placed,
        gravity: game.physics.state.gravity,
      };
      game.step(STEP, {
        move: input.move(),
        jump: input.jump(),
        mine: input.mine(),
        place: input.place(),
        flip: input.takeFlip(),
        slot,
        mouse: input.mouse,
      });
      slot = -1;
      report(before);
      accumulator -= STEP;
    }

    renderer.draw(game, input.mouse, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

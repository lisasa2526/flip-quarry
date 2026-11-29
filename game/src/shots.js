// Screenshot staging: ?shot=start|play|end&seed=N puts the game straight into a scene that shows one
// part of the game, instead of playing it. start is the title screen, play is a run a little way in
// with a pit, a tunnel and the flip meter part charged, end is the win screen after all six gems.
import { PLAYER } from './config.js';
import { MODE_PLAY, MODE_START } from './game.js';

/** Move the digger's middle onto a cell, so the staged digging is always in reach. */
function standOn(game, x, y) {
  const body = game.player.body;
  body.x = x + 0.5 - PLAYER.width / 2;
  body.y = y + 0.5 - PLAYER.height / 2;
}

export function stageShot(name, game) {
  const { run, player, physics, world } = game;
  game.reset();
  game.camera.shake = 0;
  run.messageClock = 0;

  if (name === 'start') {
    run.mode = MODE_START;
    run.best = 96;
    game.follow(1);
    return 0;
  }

  const cx = Math.floor(world.width / 2);
  const sy = world.surfaceAt(cx);

  if (name === 'play') {
    run.mode = MODE_PLAY;
    // A pit dug down from the surface and a tunnel run off its side: the quarry after some work.
    for (let y = sy; y < sy + 6; y += 1) {
      for (let x = cx - 1; x <= cx + 2; x += 1) {
        standOn(game, x, y);
        game.digAt(x, y);
      }
    }
    for (let y = sy + 4; y <= sy + 5; y += 1) {
      for (let x = cx - 12; x <= cx - 2; x += 1) {
        standOn(game, x, y);
        game.digAt(x, y);
      }
    }
    // A short stair of blocks piled up beside the pit.
    for (let i = 0; i < 3; i += 1) {
      const x = cx + 3 + i;
      const y = sy - 1 - i;
      standOn(game, x + 1, y + 1);
      game.placeAt(x, y);
    }
    run.time = 74;
    run.gems = 1;
    run.score = 1264;
    run.message = 'Mine to charge the flip — then F';
    run.messageClock = 999;
    physics.state.charge = 0.58;
    physics.state.cooldown = 0;
    // Stand on the tunnel floor, facing the way the tunnel runs.
    player.body.x = cx - 7;
    player.body.y = sy + 6 - PLAYER.height - 0.002;
    player.body.vx = 0;
    player.body.vy = 0;
    player.body.onGround = true;
    player.body.facing = -1;
    game.follow(1);
    return 0;
  }

  // 'end': walk the digger to each gem in turn and take it, which ends the run in the win screen.
  run.mode = MODE_PLAY;
  run.time = 74.4;
  const gems = [...world.state.gems];
  for (const [gx, gy] of gems) {
    standOn(game, gx, gy);
    game.digAt(gx, gy);
  }
  run.messageClock = 0;
  player.spawn(cx + 3);
  game.follow(1);
  return 0;
}

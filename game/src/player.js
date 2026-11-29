// The digger: a box in tiles that walks, jumps and falls through the grid, stopped by solid cells on
// each axis in turn, whichever way gravity points, and the reach tests for the cell under the mouse.
import { PLAYER } from './config.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1 };

  /** Stand the digger on the main terrain's surface at column x. */
  function spawn(x) {
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = world.surfaceAt(x) - PLAYER.height - 0.02;
    body.vx = 0;
    body.vy = 0;
    body.onGround = true;
    body.facing = 1;
  }

  /** Whether the body's box at (x, y) overlaps any solid cell. */
  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    }
    return false;
  }

  /**
   * Advance one step: `move` is -1, 0 or 1, `jump` is held, and `gravity` is 1 for down or -1 for up.
   * Returns true when the digger is standing on solid ground in the current gravity.
   */
  function update(dt, gravity, move, jump) {
    body.vx = move * PLAYER.speed;
    if (move !== 0) body.facing = move;
    if (jump && body.onGround) body.vy = -PLAYER.jump * gravity;
    body.vy = clamp(body.vy + PLAYER.gravity * gravity * dt, -34, 34);

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else body.vx = 0;

    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) body.y = ny;
    else if (body.vy > 0) {
      // Landed on the floor below: feet on the cell's top edge.
      body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.002;
      body.onGround = gravity > 0;
      body.vy = 0;
    } else {
      // Hit the ceiling above: head against the cell's bottom edge.
      body.y = Math.floor(ny) + 1;
      body.onGround = gravity < 0;
      body.vy = 0;
    }

    // A block fell onto the digger: step out of it against gravity.
    for (let tries = 0; tries < 4 && blocked(body.x, body.y); tries += 1) body.y -= gravity;
    return body.onGround;
  }

  /** Whether a cell is within reach of the digger's middle. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the digger's box (no placing a block inside yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  /** The cell the digger's middle is in. */
  function cell() {
    return { x: Math.floor(body.x + PLAYER.width / 2), y: Math.floor(body.y + PLAYER.height / 2) };
  }

  /** Whether the digger has left the world at the top or the bottom. */
  function outOfWorld() {
    return body.y + PLAYER.height < -0.5 || body.y > world.height + 0.5;
  }

  return { body, spawn, update, reaches, overlaps, cell, outOfWorld, blocked };
}

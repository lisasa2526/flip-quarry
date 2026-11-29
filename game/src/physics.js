// The twist's rules: which way gravity points (down, or up after a flip), the flip meter that digging
// fills, and the falling of loose blocks in the current direction. The digger's own body physics live
// in player.js; this module owns the direction and the meter both of them read.
import { FALL_EVERY, FLIP } from './config.js';

export function createPhysics(world) {
  const state = { gravity: 1, charge: 0, cooldown: 0, flips: 0, settling: 0 };

  function reset() {
    state.gravity = 1;
    state.charge = 0;
    state.cooldown = 0;
    state.settling = 0;
  }

  /** Add to the meter, never past full. */
  function charge(amount) {
    state.charge = Math.min(FLIP.full, state.charge + amount);
  }

  /** Whether the meter is full and the flip is off cooldown. */
  function ready() {
    return state.charge >= FLIP.full && state.cooldown <= 0;
  }

  /**
   * Flip gravity if the meter allows it and the flip is off cooldown. Returns the new direction
   * (1 or -1), or 0 when the flip did not happen.
   */
  function flip() {
    if (!ready()) return 0;
    state.gravity = -state.gravity;
    state.charge = 0;
    state.cooldown = FLIP.cooldown;
    state.flips += 1;
    return state.gravity;
  }

  /** Advance the cooldown and drop the loose blocks one tile, in the current gravity. */
  function step(dt) {
    state.cooldown = Math.max(0, state.cooldown - dt);
    state.settling = world.settle(dt, state.gravity);
  }

  return { state, reset, charge, ready, flip, step, FALL_EVERY };
}

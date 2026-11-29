// Drawing: the sky and its stars, the visible tiles with their speckled faces, the gems' glow, the
// digger (upright or upside down with gravity), the aimed cell, the HUD (gems, score, lives, the flip
// meter and the five-slot hotbar) and the start, won, lost and paused screens over the world.
import {
  ACCENT, AIR, BLOCKS, GEM, GEMS, HOTBAR, INK, PAPER, PLAYER, RESTART_BUTTON, START_BUTTON, TILE, VIEW,
} from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_START, MODE_WON } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MONO = '"SFMono-Regular", Consolas, "Liberation Mono", monospace';

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** A repeatable pseudo-random number from two tile coordinates and a salt. */
function hash(x, y, salt) {
  let h = Math.imul(x + 0x9e37, 374761393) ^ Math.imul(y + 0x85eb, 668265263) ^ Math.imul(salt + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The static star field behind the sky, fixed so every frame and every screenshot agrees. */
const STARS = (() => {
  const stars = [];
  let seed = 2024;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 140; i += 1) stars.push({ x: next() * VIEW.width, y: next() * VIEW.height * 0.65, r: 0.7 + next() * 1.6, a: 0.25 + next() * 0.6 });
  return stars;
})();

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');

  function panel(x, y, w, h, r, fill, stroke) {
    g.beginPath();
    if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
    g.fillStyle = fill;
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 2;
      g.stroke();
    }
  }

  function drawSky() {
    const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, '#0d2230');
    sky.addColorStop(0.55, '#194a54');
    sky.addColorStop(1, '#2c6a63');
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const star of STARS) {
      g.fillStyle = `rgba(214, 236, 240, ${star.a})`;
      g.fillRect(star.x, star.y, star.r, star.r);
    }
  }

  /** How many tiles past the view's edges are drawn. */
  const MARGIN = 2;

  function drawTiles(game) {
    const { world, camera } = game;
    const x0 = Math.floor(camera.x / TILE) - MARGIN;
    const y0 = Math.floor(camera.y / TILE) - MARGIN;
    const x1 = Math.ceil((camera.x + VIEW.width) / TILE) + MARGIN;
    const y1 = Math.ceil((camera.y + VIEW.height) / TILE) + MARGIN;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        drawTile(id, x, y, Math.round(x * TILE - camera.x), Math.round(y * TILE - camera.y));
      }
    }
  }

  function drawTile(id, tx, ty, sx, sy) {
    const block = BLOCKS[id];
    g.fillStyle = block.color;
    g.fillRect(sx, sy, TILE, TILE);
    // Speckles: four little faces of shade and light, fixed per tile, so a wall looks like rock.
    for (let i = 0; i < 4; i += 1) {
      const px = sx + 3 + Math.floor(hash(tx, ty, i * 3) * (TILE - 12));
      const py = sy + 3 + Math.floor(hash(tx, ty, i * 3 + 1) * (TILE - 12));
      const size = 4 + Math.floor(hash(tx, ty, i * 3 + 2) * 5);
      g.fillStyle = i % 2 === 0 ? block.shade : block.light;
      g.fillRect(px, py, size, size);
    }
    if (id === GEM) {
      g.fillStyle = block.light;
      g.beginPath();
      g.moveTo(sx + TILE / 2, sy + 4);
      g.lineTo(sx + TILE - 6, sy + TILE / 2);
      g.lineTo(sx + TILE / 2, sy + TILE - 4);
      g.lineTo(sx + 6, sy + TILE / 2);
      g.closePath();
      g.fill();
      g.fillStyle = block.color;
      g.beginPath();
      g.moveTo(sx + TILE / 2, sy + 9);
      g.lineTo(sx + TILE - 10, sy + TILE / 2);
      g.lineTo(sx + TILE / 2, sy + TILE - 9);
      g.lineTo(sx + 10, sy + TILE / 2);
      g.closePath();
      g.fill();
    }
    // A lit top edge and a shadowed bottom edge give the grid its depth.
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(sx, sy, TILE, 2);
    g.fillStyle = 'rgba(0,0,0,0.20)';
    g.fillRect(sx, sy + TILE - 3, TILE, 3);
  }

  /** Gems shine through the rock: a soft pulsing halo, drawn under the tiles' neighbours. */
  function drawGemGlow(game, time) {
    const { camera, world } = game;
    for (const [gx, gy] of world.state.gems) {
      const sx = gx * TILE - camera.x + TILE / 2;
      const sy = gy * TILE - camera.y + TILE / 2;
      if (sx < -TILE * 2 || sy < -TILE * 2 || sx > VIEW.width + TILE * 2 || sy > VIEW.height + TILE * 2) continue;
      const pulse = 0.55 + Math.sin(time * 3 + gx * 0.6) * 0.28;
      const halo = g.createRadialGradient(sx, sy, 2, sx, sy, TILE * 2.2);
      halo.addColorStop(0, `rgba(255, 120, 190, ${0.42 * pulse})`);
      halo.addColorStop(1, 'rgba(255, 120, 190, 0)');
      g.fillStyle = halo;
      g.fillRect(sx - TILE * 2.2, sy - TILE * 2.2, TILE * 4.4, TILE * 4.4);
    }
  }

  function drawPlayer(game) {
    const b = game.player.body;
    const px = b.x * TILE - game.camera.x;
    const py = b.y * TILE - game.camera.y;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const up = game.physics.state.gravity < 0;
    g.save();
    // With gravity up the digger hangs upside down, still facing the way it walks.
    if (up) {
      g.translate(px + w / 2, py + h);
      g.scale(1, -1);
      g.translate(-(px + w / 2), -py);
    }
    // Shadow under the feet, on whichever side is "down".
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(px + 2, up ? py - 3 : py + h - 1, w - 4, 3);
    // Boots, body, backpack, helmet, visor, eye.
    g.fillStyle = '#2c3242';
    g.fillRect(px + 2, py + h - 8, w * 0.42, 8);
    g.fillRect(px + w * 0.56, py + h - 8, w * 0.42, 8);
    g.fillStyle = '#e9e2d0';
    g.fillRect(px + w * 0.14, py + h * 0.32, w * 0.72, h * 0.56);
    g.fillStyle = '#4f6f9e';
    g.fillRect(px + (b.facing > 0 ? -2 : w - 6), py + h * 0.38, 8, h * 0.34);
    g.fillStyle = ACCENT;
    g.fillRect(px + w * 0.1, py + h * 0.04, w * 0.8, h * 0.28);
    g.fillStyle = '#3a3f4d';
    g.fillRect(px + w * 0.16, py + h * 0.16, w * 0.68, h * 0.1);
    g.fillStyle = '#ffffff';
    g.fillRect(px + (b.facing > 0 ? w * 0.56 : w * 0.24), py + h * 0.18, 4, 4);
    g.restore();
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    const reach = game.player.reaches(cell.x, cell.y);
    g.strokeStyle = reach ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.3)';
    g.lineWidth = 2;
    g.strokeRect(cell.x * TILE - game.camera.x + 1, cell.y * TILE - game.camera.y + 1, TILE - 2, TILE - 2);
  }

  function gemIcon(x, y, size) {
    g.fillStyle = '#e0479a';
    g.beginPath();
    g.moveTo(x + size / 2, y);
    g.lineTo(x + size, y + size / 2);
    g.lineTo(x + size / 2, y + size);
    g.lineTo(x, y + size / 2);
    g.closePath();
    g.fill();
    g.fillStyle = '#ff9ecd';
    g.fillRect(x + size * 0.34, y + size * 0.34, size * 0.22, size * 0.22);
  }

  function diamond(x, y, size, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x + size / 2, y);
    g.lineTo(x + size, y + size / 2);
    g.lineTo(x + size / 2, y + size);
    g.lineTo(x, y + size / 2);
    g.closePath();
    g.fill();
  }

  function drawHud(game, time) {
    const { run, physics } = game;
    const { charge, gravity } = physics.state;

    // Gems, score, lives.
    panel(18, 14, 336, 96, 12, 'rgba(12,20,26,0.72)', 'rgba(247,242,230,0.18)');
    gemIcon(34, 26, 26);
    g.fillStyle = PAPER;
    g.textAlign = 'left';
    g.font = `bold 26px ${FONT}`;
    g.fillText(`${run.gems} / ${GEMS}`, 70, 48);
    g.font = `16px ${FONT}`;
    g.fillStyle = 'rgba(247,242,230,0.68)';
    g.fillText('gems', 146, 47);
    g.font = `bold 22px ${FONT}`;
    g.fillStyle = ACCENT;
    g.fillText(run.score.toLocaleString('en-US'), 34, 88);
    g.font = `14px ${FONT}`;
    g.fillStyle = 'rgba(247,242,230,0.6)';
    g.fillText('score', 140, 87);
    for (let i = 0; i < game.run.lives; i += 1) diamond(258 + i * 28, 24, 22, i === 0 ? '#ff6b6b' : '#e05656');
    g.fillStyle = 'rgba(247,242,230,0.6)';
    g.font = `13px ${FONT}`;
    g.textAlign = 'left';
    g.fillText('lives', 258, 66);
    g.textAlign = 'right';
    g.fillText(formatTime(run.time), 340, 66);

    // The flip meter: digging fills it, F spends it.
    const mx = VIEW.width - 296;
    panel(mx - 14, 14, 292, 82, 12, 'rgba(12,20,26,0.72)', physics.ready() ? 'rgba(255,207,92,0.9)' : 'rgba(247,242,230,0.18)');
    g.textAlign = 'left';
    g.fillStyle = PAPER;
    g.font = `bold 15px ${FONT}`;
    g.fillText('FLIP', mx, 38);
    g.font = `13px ${FONT}`;
    g.fillStyle = physics.ready() ? ACCENT : 'rgba(247,242,230,0.6)';
    g.fillText(physics.ready() ? 'F — gravity ready' : 'mine to charge   F', mx + 48, 38);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(mx, 48, 264, 16);
    const full = Math.min(1, charge);
    const grad = g.createLinearGradient(mx, 0, mx + 264, 0);
    grad.addColorStop(0, '#6be0c4');
    grad.addColorStop(0.6, ACCENT);
    grad.addColorStop(1, '#ff6fae');
    g.fillStyle = grad;
    g.fillRect(mx, 48, 264 * full, 16);
    if (physics.ready()) {
      g.strokeStyle = `rgba(255,207,92,${0.5 + Math.sin(time * 8) * 0.4})`;
      g.lineWidth = 2;
      g.strokeRect(mx - 1, 47, 266, 18);
    }
    g.fillStyle = 'rgba(247,242,230,0.7)';
    g.font = `13px ${FONT}`;
    g.fillText(gravity < 0 ? 'gravity: UP — you stand on the island' : 'gravity: DOWN', mx, 84);

    // The hotbar, five slots for keys 1 to 5.
    const slotSize = 56;
    const gap = 10;
    const total = HOTBAR.length * slotSize + (HOTBAR.length - 1) * gap;
    const hx = VIEW.width / 2 - total / 2;
    const hy = VIEW.height - slotSize - 22;
    HOTBAR.forEach((id, i) => {
      const x = hx + i * (slotSize + gap);
      const chosen = i === run.slot;
      panel(x, hy, slotSize, slotSize, 9, chosen ? 'rgba(255,207,92,0.18)' : 'rgba(12,20,26,0.72)', chosen ? ACCENT : 'rgba(247,242,230,0.22)');
      const block = BLOCKS[id];
      g.fillStyle = block.color;
      g.fillRect(x + 10, hy + 12, slotSize - 20, slotSize - 24);
      g.fillStyle = block.light;
      g.fillRect(x + 10, hy + 12, slotSize - 20, 3);
      g.fillStyle = PAPER;
      g.font = `bold 12px ${MONO}`;
      g.textAlign = 'left';
      g.fillText(String(i + 1), x + 5, hy + 14);
      g.textAlign = 'right';
      g.fillText(String(run.inventory[id] ?? 0), x + slotSize - 5, hy + slotSize - 5);
    });

    // The last thing the run said.
    if (run.message && run.messageClock > 0) {
      g.textAlign = 'center';
      g.font = `bold 19px ${FONT}`;
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillText(run.message, VIEW.width / 2 + 1, 141);
      g.fillStyle = PAPER;
      g.fillText(run.message, VIEW.width / 2, 140);
    }
  }

  function button(rect, mouse) {
    const hover = mouse.x >= rect.x && mouse.x <= rect.x + rect.w && mouse.y >= rect.y && mouse.y <= rect.y + rect.h;
    panel(rect.x, rect.y, rect.w, rect.h, 12, hover ? '#ffd873' : ACCENT, 'rgba(0,0,0,0.35)');
    g.fillStyle = INK;
    g.font = `bold 22px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(rect.label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 8);
    return hover;
  }

  function card(x, y, w, h) {
    g.fillStyle = 'rgba(6,10,16,0.62)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(x, y, w, h, 18, 'rgba(12,20,26,0.92)', 'rgba(247,242,230,0.16)');
  }

  function drawVignette(game) {
    if (game.run.hurtClock <= 0) return;
    const a = game.run.hurtClock / 0.7;
    const v = g.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.25, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.8);
    v.addColorStop(0, 'rgba(160,20,40,0)');
    v.addColorStop(1, `rgba(160,20,40,${0.55 * a})`);
    g.fillStyle = v;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawOverlay(game, mouse) {
    const { run } = game;
    if (run.mode === MODE_START) {
      card(300, 96, 680, 500);
      g.textAlign = 'center';
      g.fillStyle = PAPER;
      g.font = `bold 74px ${FONT}`;
      g.fillText('FLIP', VIEW.width / 2, 196);
      g.fillStyle = ACCENT;
      g.fillText('QUARRY', VIEW.width / 2, 264);
      gemIcon(VIEW.width / 2 - 108, 132, 22);
      gemIcon(VIEW.width / 2 + 86, 132, 22);
      g.font = `19px ${FONT}`;
      g.fillStyle = 'rgba(247,242,230,0.86)';
      g.fillText('Six gems are buried in the quarry. Three are in the island above your head.', VIEW.width / 2, 306);
      g.fillText('Mine to charge the flip, then press F: you fall up and stand on its ceiling.', VIEW.width / 2, 334);
      g.font = `16px ${FONT}`;
      g.fillStyle = 'rgba(247,242,230,0.66)';
      g.fillText('A / D or arrows walk    W or Space jump    hold left click to mine    right click to place    keys 1-5 pick a block', VIEW.width / 2, 380);
      g.fillText('Sand falls when nothing holds it — whichever way gravity pulls. Three lives.', VIEW.width / 2, 406);
      button(START_BUTTON, mouse);
      if (run.best > 0) {
        g.font = `15px ${FONT}`;
        g.fillStyle = 'rgba(247,242,230,0.6)';
        g.fillText(`best ${formatTime(run.best)}`, VIEW.width / 2, 545);
      }
    } else if (run.mode === MODE_WON) {
      card(340, 116, 600, 460);
      g.textAlign = 'center';
      g.fillStyle = ACCENT;
      g.font = `bold 46px ${FONT}`;
      g.fillText('ALL SIX GEMS', VIEW.width / 2, 208);
      g.fillStyle = PAPER;
      g.font = `22px ${FONT}`;
      g.fillText('The quarry is emptied.', VIEW.width / 2, 248);
      g.font = `bold 40px ${FONT}`;
      g.fillText(formatTime(run.time), VIEW.width / 2, 322);
      g.font = `18px ${FONT}`;
      g.fillStyle = 'rgba(247,242,230,0.8)';
      g.fillText(`${run.gems} gems · ${run.flips} flips · ${run.dug} blocks dug · ${run.placed} placed`, VIEW.width / 2, 360);
      g.font = `bold 30px ${FONT}`;
      g.fillStyle = ACCENT;
      g.fillText(run.score.toLocaleString('en-US'), VIEW.width / 2, 414);
      g.font = `16px ${FONT}`;
      g.fillStyle = 'rgba(247,242,230,0.6)';
      g.fillText('score', VIEW.width / 2, 438);
      button(RESTART_BUTTON, mouse);
    } else if (run.mode === MODE_LOST) {
      card(340, 140, 600, 420);
      g.textAlign = 'center';
      g.fillStyle = '#ff7d7d';
      g.font = `bold 46px ${FONT}`;
      g.fillText('GAME OVER', VIEW.width / 2, 232);
      g.fillStyle = PAPER;
      g.font = `21px ${FONT}`;
      g.fillText(run.message || 'The quarry won', VIEW.width / 2, 276);
      g.font = `18px ${FONT}`;
      g.fillStyle = 'rgba(247,242,230,0.8)';
      g.fillText(`${run.gems} of ${GEMS} gems · score ${run.score.toLocaleString('en-US')}`, VIEW.width / 2, 322);
      g.fillText(`time ${formatTime(run.time)}`, VIEW.width / 2, 350);
      button(RESTART_BUTTON, mouse);
    } else if (run.mode === MODE_PAUSED) {
      card(400, 200, 480, 300);
      g.textAlign = 'center';
      g.fillStyle = PAPER;
      g.font = `bold 44px ${FONT}`;
      g.fillText('PAUSED', VIEW.width / 2, 292);
      g.font = `18px ${FONT}`;
      g.fillStyle = 'rgba(247,242,230,0.75)';
      g.fillText('Press P or Escape to keep digging', VIEW.width / 2, 340);
      g.fillText(`${run.gems} of ${GEMS} gems · ${formatTime(run.time)}`, VIEW.width / 2, 372);
    }
  }

  /** Paint one frame of `game` in its mode; `mouse` is in view pixels. */
  function draw(game, mouse = { x: -1, y: -1 }, time = 0) {
    drawSky();
    const shake = game.camera.shake;
    if (shake > 0) {
      g.save();
      g.translate(Math.sin(time * 90) * shake * 6, Math.cos(time * 74) * shake * 6);
    }
    drawGemGlow(game, time);
    drawTiles(game);
    drawPlayer(game);
    if (shake > 0) g.restore();

    if (game.run.mode === MODE_PLAY) {
      drawAim(game, mouse);
      drawHud(game, time);
    } else if (game.run.mode === MODE_PAUSED) {
      drawHud(game, time);
    }
    drawVignette(game);
    drawOverlay(game, mouse);
  }

  return { draw };
}

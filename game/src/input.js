// Keyboard and mouse for the digger: held keys walk and jump, the mouse aims at a cell, holding the
// left button mines and the right places, 1 to 5 pick a hotbar block, F flips gravity and P or Escape
// pauses. One-shot presses are queued as flags and taken once by the loop, so nothing is missed or
// doubled between frames. The first gesture also resumes the audio context, if the browser paused it.
import { VIEW } from './config.js';

/** How many hotbar slots the number keys can reach. */
const SLOTS = 5;

export function createInput(canvas, view = VIEW, onGesture = () => {}) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, inside: false };
  const buttons = { left: false, right: false };
  const queued = { confirm: false, flip: false, pause: false, slot: -1 };
  let gestured = false;

  /** Screen pixels to view pixels, undoing the canvas's letterboxing. */
  function aim(event) {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(box.width / view.width, box.height / view.height) || 1;
    const offX = (box.width - view.width * scale) / 2;
    const offY = (box.height - view.height * scale) / 2;
    mouse.x = (event.clientX - box.left - offX) / scale;
    mouse.y = (event.clientY - box.top - offY) / scale;
    mouse.inside = mouse.x >= 0 && mouse.x <= view.width && mouse.y >= 0 && mouse.y <= view.height;
  }

  function gesture() {
    if (gestured) return;
    gestured = true;
    onGesture();
  }

  window.addEventListener('keydown', (event) => {
    gesture();
    if (/^Digit[1-9]$/.test(event.code)) {
      const slot = Number(event.code.slice(5)) - 1;
      if (slot < SLOTS) queued.slot = slot;
    }
    if (event.code === 'KeyF' && !event.repeat) queued.flip = true;
    if (['KeyP', 'Escape'].includes(event.code) && !event.repeat) queued.pause = true;
    if (['Space', 'Enter', 'NumpadEnter'].includes(event.code) && !event.repeat) queued.confirm = true;
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    buttons.left = false;
    buttons.right = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    aim(event);
    if (event.button === 0) {
      buttons.left = true;
      queued.confirm = true;
    }
    if (event.button === 2) buttons.right = true;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Capture is a convenience: the pointer still aims without it.
    }
  });
  canvas.addEventListener('pointermove', aim);
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) buttons.left = false;
    if (event.button === 2) buttons.right = false;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  window.addEventListener('pointercancel', () => {
    buttons.left = false;
    buttons.right = false;
  });

  return {
    mouse,
    /** -1, 0 or 1: walk left or right. */
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    mine() {
      return buttons.left;
    },
    place() {
      return buttons.right;
    },
    /** The hotbar slot pressed since the last call, or -1. */
    takeSlot() {
      const slot = queued.slot;
      queued.slot = -1;
      return slot;
    },
    /** The flip key, once. */
    takeFlip() {
      const flip = queued.flip;
      queued.flip = false;
      return flip;
    },
    /** Space, Enter or a left click, once. */
    takeConfirm() {
      const confirm = queued.confirm;
      queued.confirm = false;
      return confirm;
    },
    /** P or Escape, once. */
    takePause() {
      const pause = queued.pause;
      queued.pause = false;
      return pause;
    },
    /** Drop any queued one-shot presses (used when a screen starts or ends). */
    clear() {
      queued.confirm = false;
      queued.flip = false;
      queued.pause = false;
      queued.slot = -1;
      buttons.left = false;
      buttons.right = false;
    },
    /** Whether the mouse is over a screen-space rectangle. */
    over(rect) {
      return mouse.x >= rect.x && mouse.x <= rect.x + rect.w && mouse.y >= rect.y && mouse.y <= rect.y + rect.h;
    },
  };
}

// Keyboard and pointer: arrows or WASD move between beds, 1-4 pick a tool, Q/R turn the seed bag,
// Space works the bed, E ends the day, S sells, L and B open the purchases, M opens the market.
// Keys are collected per frame so a tap is never lost between steps.

const MOVE = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS2: [0, 1],
};

const TOOL_KEYS = { Digit1: 'hoe', Digit2: 'can', Digit3: 'seed', Digit4: 'hand' };

export function createInput(canvas) {
  const queue = [];

  function onKey(event) {
    if (event.repeat) return;
    const code = event.code;
    if (MOVE[code] || TOOL_KEYS[code] || ['Space', 'KeyE', 'KeyS', 'KeyL', 'KeyB', 'KeyM', 'KeyQ', 'KeyR', 'Escape'].includes(code)) {
      event.preventDefault();
      queue.push({ code, alt: event.shiftKey });
    }
  }

  window.addEventListener('keydown', onKey);
  // A click on a bed works it: the beds are found by the board's own layout, scaled to the window.
  canvas.addEventListener('pointerdown', (event) => {
    queue.push({ code: 'Pointer', x: event.clientX, y: event.clientY });
  });

  return {
    /** Everything pressed since the last call, in order. */
    take() {
      const actions = queue.slice();
      queue.length = 0;
      return actions;
    },
    isMove(code) {
      return Boolean(MOVE[code]);
    },
    moveOf(code) {
      return MOVE[code] ?? [0, 0];
    },
    toolOf(code) {
      return TOOL_KEYS[code] ?? null;
    },
  };
}

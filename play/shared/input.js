/**
 * Keyboard, swipe and tap input.
 * Swipes go to onDirection; short taps go to onTap with normalised board
 * coordinates (0..1) so the game can work out a tap-ahead direction.
 */

const KEY_MAP = {
  ArrowUp: 'up',
  ArrowLeft: 'left',
  ArrowDown: 'down',
  ArrowRight: 'right',
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
  W: 'up',
  A: 'left',
  S: 'down',
  D: 'right',
};

const SWIPE_MIN = 24;

export function attachInput({
  target,
  tapArea = target, // taps are measured against this element
  onDirection = () => {},
  onTap = () => {},
  onPause = () => {},
  onMute = () => {},
  onGesture = () => {},
}) {
  let start = null;

  function keyDown(e) {
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      e.preventDefault();
      onPause();
      return;
    }
    if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      onMute();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && !(e.target && e.target.closest && e.target.closest('button'))) {
      e.preventDefault();
      onGesture(e);
      return;
    }
    const dir = KEY_MAP[e.key];
    if (!dir) return;
    e.preventDefault();
    onGesture(e);
    onDirection(dir);
  }

  function pointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    onGesture(e);
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      /* not fatal */
    }
  }

  function pointerMove(e) {
    if (!start || e.pointerId !== start.id) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > SWIPE_MIN) start.moved = true;
  }

  function pointerUp(e) {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const rect = tapArea.getBoundingClientRect();
    const nx = rect.width ? (e.clientX - rect.left) / rect.width : 0.5;
    const ny = rect.height ? (e.clientY - rect.top) / rect.height : 0.5;
    if (Math.hypot(dx, dy) >= SWIPE_MIN) {
      if (Math.abs(dx) >= Math.abs(dy)) onDirection(dx > 0 ? 'right' : 'left');
      else onDirection(dy > 0 ? 'down' : 'up');
    } else {
      onTap({ x: nx, y: ny });
    }
    start = null;
  }

  function pointerCancel() {
    start = null;
  }

  function blockScroll(e) {
    if (e.touches && e.touches.length > 1) return;
    e.preventDefault();
  }

  window.addEventListener('keydown', keyDown, { passive: false });
  target.addEventListener('pointerdown', pointerDown);
  target.addEventListener('pointermove', pointerMove);
  target.addEventListener('pointerup', pointerUp);
  target.addEventListener('pointercancel', pointerCancel);
  target.addEventListener('touchmove', blockScroll, { passive: false });

  return {
    detach() {
      window.removeEventListener('keydown', keyDown);
      target.removeEventListener('pointerdown', pointerDown);
      target.removeEventListener('pointermove', pointerMove);
      target.removeEventListener('pointerup', pointerUp);
      target.removeEventListener('pointercancel', pointerCancel);
      target.removeEventListener('touchmove', blockScroll);
    },
  };
}

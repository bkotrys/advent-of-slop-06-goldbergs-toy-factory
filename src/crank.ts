import './crank.css';

interface Grip {
  pointerId: number;
  centerX: number;
  centerY: number;
  startX: number;
  startY: number;
  lastAngle: number | null;
  dragging: boolean;
  firstTurn: boolean;
}

const revolution = Math.PI * 2;

export function bindCrank(
  button: HTMLButtonElement,
  onTurn: (turns: number, firstTurn: boolean) => void,
): void {
  const wheel = button.querySelector<HTMLElement>('.crank-wheel');
  if (!wheel) throw new Error('Missing hand crank wheel');

  let grip: Grip | null = null;
  let angle = 0;
  let suppressPointerClick = false;

  function pointerAngle(x: number, y: number, centerX: number, centerY: number) {
    const dx = x - centerX;
    const dy = y - centerY;
    // At the axle there is no reliable direction to turn.
    return Math.hypot(dx, dy) < 4 ? null : Math.atan2(dy, dx);
  }

  function turn(delta: number, firstTurn: boolean) {
    angle = (angle + delta) % revolution;
    button.style.setProperty('--crank-angle', angle + 'rad');
    onTurn(Math.abs(delta) / revolution, firstTurn);
  }

  button.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || button.disabled) return;
    const rect = wheel.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    suppressPointerClick = false;
    grip = {
      pointerId: event.pointerId,
      centerX,
      centerY,
      startX: event.clientX,
      startY: event.clientY,
      lastAngle: pointerAngle(event.clientX, event.clientY, centerX, centerY),
      dragging: false,
      firstTurn: true,
    };
    button.setPointerCapture(event.pointerId);
  });

  button.addEventListener('pointermove', (event) => {
    if (!grip || grip.pointerId !== event.pointerId) return;
    if (button.disabled) {
      grip = null;
      suppressPointerClick = true;
      delete button.dataset.turning;
      return;
    }
    if (!grip.dragging) {
      if (Math.hypot(event.clientX - grip.startX, event.clientY - grip.startY) < 4) return;
      grip.dragging = true;
      suppressPointerClick = true;
      button.dataset.turning = '';
    }
    const current = pointerAngle(event.clientX, event.clientY, grip.centerX, grip.centerY);
    const previous = grip.lastAngle;
    grip.lastAngle = current;
    if (current === null || previous === null) return;
    // Take the short arc across the atan2 seam, in either direction.
    const arc = current - previous;
    const delta = Math.atan2(Math.sin(arc), Math.cos(arc));
    if (Math.abs(delta) < 0.0001) return;
    const firstTurn = grip.firstTurn;
    grip.firstTurn = false;
    turn(delta, firstTurn);
  });

  function release(event: PointerEvent) {
    if (!grip || grip.pointerId !== event.pointerId) return;
    if (event.type === 'pointercancel') suppressPointerClick = true;
    grip = null;
    delete button.dataset.turning;
  }
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);

  button.addEventListener('click', (event) => {
    const pointerClick = event.detail > 0 || ('pointerType' in event && Boolean(event.pointerType));
    if (button.disabled || (pointerClick && suppressPointerClick)) return;
    turn(Math.PI, true);
  });
}

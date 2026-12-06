// Keyboard and mouse input: WASD / arrows to fly, mouse to aim and thrust,
// E to scan, click to set a waypoint, P pause, M mute, R new sector.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, seen: false },
    pressed: new Set(),
    waypointClick: null,
  };
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!input.keys.has(key)) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => { input.keys.clear(); input.mouse.down = false; });
  canvas.addEventListener('pointermove', (event) => {
    input.mouse.x = event.clientX;
    input.mouse.y = event.clientY;
    input.mouse.seen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    input.mouse.x = event.clientX;
    input.mouse.y = event.clientY;
    input.mouse.down = true;
    input.mouse.seen = true;
    input.pressed.add('pointer');
    input.waypointClick = { x: event.clientX, y: event.clientY };
  });
  window.addEventListener('pointerup', () => { input.mouse.down = false; });
  input.down = (...names) => names.some((n) => input.keys.has(n));
  input.justPressed = (...names) => names.some((n) => input.pressed.has(n));
  input.endFrame = () => { input.pressed.clear(); input.waypointClick = null; };
  return input;
}

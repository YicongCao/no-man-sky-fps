// A drag on the unoccupied scene looks around. Independent pointer IDs allow
// movement, aiming and firing at the same time on touchscreens.
export function touchControls(canvas, api) {
  const panel = document.createElement('div');
  panel.className = 'touch-pad';
  panel.innerHTML = `
    <div class="touch-stick" aria-label="Move"><i></i></div>
    <div class="touch-buttons">
      <button data-key="aim" aria-label="Aim down sights" aria-pressed="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/></svg>
      </button>
      <button data-key="reload" aria-label="Reload">R</button>
      <button data-key="channel" aria-label="Stabilize">E</button>
      <button data-key="fire" aria-label="Fire">FIRE</button>
    </div>`;
  document.body.append(panel);
  const stick = panel.querySelector('.touch-stick'),
    knob = stick.firstElementChild;
  let look = null,
    move = null,
    lx = 0,
    ly = 0,
    cx = 0,
    cy = 0;
  const input = { x: 0, y: 0, fire: false, channel: false };
  const aimButton = panel.querySelector('[data-key="aim"]');
  aimButton.addEventListener('click', () => {
    const aiming = aimButton.getAttribute('aria-pressed') !== 'true';
    aimButton.setAttribute('aria-pressed', String(aiming));
    api.setAim(aiming);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !api.playing() || look !== null) return;
    look = e.pointerId;
    lx = e.clientX;
    ly = e.clientY;
    canvas.setPointerCapture(look);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== look) return;
    api.look(e.clientX - lx, e.clientY - ly, 0.004);
    lx = e.clientX;
    ly = e.clientY;
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, (e) => {
      if (e.pointerId === look) look = null;
    });
  stick.addEventListener('pointerdown', (e) => {
    if (move !== null) return;
    move = e.pointerId;
    stick.setPointerCapture(move);
    const rect = stick.getBoundingClientRect();
    cx = rect.x + rect.width / 2;
    cy = rect.y + rect.height / 2;
    steer(e);
  });
  function steer(e) {
    if (e.pointerId !== move) return;
    const dx = e.clientX - cx,
      dy = e.clientY - cy,
      mag = Math.max(27, Math.hypot(dx, dy));
    input.x = dx / mag;
    input.y = -dy / mag;
    knob.style.transform = 'translate(' + input.x * 25 + 'px,' + -input.y * 25 + 'px)';
  }
  stick.addEventListener('pointermove', steer);
  stick.addEventListener('lostpointercapture', () => {
    move = null;
    input.x = input.y = 0;
    knob.style.transform = '';
  });
  for (const button of panel.querySelectorAll('button:not([data-key="aim"])')) {
    const k = button.dataset.key;
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      if (k === 'reload') api.reload();
      else {
        input[k] = true;
        if (k === 'fire') api.pressFire();
      }
    });
    button.addEventListener('lostpointercapture', () => {
      if (k !== 'reload') input[k] = false;
    });
  }
  function show(visible) {
    panel.hidden = !visible;
    if (!visible) {
      look = move = null;
      input.x = input.y = 0;
      input.fire = input.channel = false;
      aimButton.setAttribute('aria-pressed', 'false');
      knob.style.transform = '';
    }
  }
  show(false);
  return { input, show };
}

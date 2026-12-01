import './hud.css';

const svg = (body, viewBox = '0 0 24 24') =>
  `<svg viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`;

const icons = {
  badge: svg(
    `
    <path d="M21 1.5 39 11.8v18.4L21 40.5 3 30.2V11.8Z" fill="none" stroke="currentColor" stroke-width="1.15"/>
    <path d="M6 14v14.4l15 8.7 15-8.7V14" fill="none" stroke="currentColor" stroke-opacity=".34"/>
    <path d="M8.5 22h5.7L21 33l6.8-11h5.7l-5.9 6.5L21 36l-6.6-7.5Z" fill="currentColor"/>
    <path d="m21 7 6.2 12.3-6.2 8.1-6.2-8.1Z" fill="none" stroke="currentColor" stroke-width="1.3"/>
    <path d="M21 7v20.4l-6.2-8.1Z" fill="currentColor"/>
    <path d="M21 1.5v2.4M3 30.2l2-1.2m34 1.2-2-1.2" stroke="currentColor" stroke-width="2"/>
  `,
    '0 0 42 42',
  ),
  objective: svg(
    '<path d="m12 2.75 9.25 9.25L12 21.25 2.75 12Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m12 8 4 4-4 4-4-4Z" fill="currentColor"/>',
  ),
  health: svg(
    '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5Z" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  ),
  shield: svg(
    '<path d="m12 3 8 3v5.5c0 4.25-3.6 7.46-8 9.5-4.4-2.04-8-5.25-8-9.5V6Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m12 6.5 4.5 1.7v3.3c0 2.6-2.2 4.65-4.5 6.05Z" fill="currentColor" fill-opacity=".65"/>',
  ),
  pause: svg('<path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="2"/>'),
  resume: svg(
    '<path d="m8 5 11 7-11 7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  ),
  sound: svg(
    '<path d="M4 9h3.5L12 5v14l-4.5-4H4Zm11.25-.2a4.5 4.5 0 0 1 0 6.4m2.4-8.8a7.9 7.9 0 0 1 0 11.2" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  muted: svg(
    '<path d="M4 9h3.5L12 5v14l-4.5-4H4Zm11.5.2 5 5.6m0-5.6-5 5.6" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  deploy: svg(
    '<path d="M3 12h15m-6-6 6 6-6 6M7 7 2 12l5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/>',
  ),
  carbine: svg(
    `
    <path d="M2 12h10V9h9l5-3h13l2-4h11l3 4h8l2 3h15l6 2v11h-6l-4-5H62l-3 4h-6l-4-4h-4l-1 9h-8l-3-9H22l-5-2h-5v-1H2Z" fill="currentColor"/>
    <path d="M43 4h7l1.3 2H42Zm-19 6h13v2H22Zm17 0h17l-3 3H39Zm23 2h11l3 2H63Z" fill="#101d24"/>
    <path d="m35.8 18 6.2.1-.5 1.9-5 .1Zm1.3 4h4l-.2 1.4h-3.3Z" fill="#101d24"/>
    <path d="M25 7.5h11m21-.2h5m-7.7 12.4h3.1" fill="none" stroke="currentColor" stroke-width=".65"/>
  `,
    '0 0 88 28',
  ),
};

const compassLabels = {
  0: 'N',
  45: 'NE',
  90: 'E',
  135: 'SE',
  180: 'S',
  225: 'SW',
  270: 'W',
  315: 'NW',
};
const tickCount = 15;
const circleDot = 'M0-2.6a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 1 1 0-5.2Z';
const diamondDot = 'M0-4 4 0 0 4-4 0Z';

const markup = `
  <div class="vf-impact" aria-hidden="true"></div>

  <header class="vf-identity">
    <div class="vf-brand">
      <span class="vf-brand-mark">${icons.badge}</span>
      <div class="vf-brand-copy">
        <div class="vf-brand-name">Vesper Frontier</div>
        <div class="vf-region">Crystal Reach</div>
      </div>
    </div>
    <section class="vf-plate vf-mission" aria-label="Current mission">
      <div class="vf-mission-main">${icons.objective}<span>Stabilize the terminals</span></div>
      <div class="vf-mission-data">
        <div class="vf-stage">
          <span class="vf-stage-marks" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="vf-stage-count" aria-label="Terminals stabilized">0/3</span>
        </div>
        <div class="vf-guards">Guards <b>0</b></div>
      </div>
    </section>
  </header>

  <div class="vf-compass" role="group" aria-label="Compass">
    <div class="vf-bearing">000°</div>
    <div class="vf-compass-window" aria-hidden="true">
      <div class="vf-compass-track">${Array.from({ length: tickCount }, () => '<span class="vf-compass-tick"></span>').join('')}</div>
    </div>
    <span class="vf-compass-index" aria-hidden="true"></span>
  </div>

  <nav class="vf-actions" aria-label="Game controls">
    <button class="vf-icon-button vf-pause" type="button" aria-label="Pause" title="Pause" disabled>${icons.pause}</button>
    <button class="vf-icon-button vf-mute" type="button" aria-label="Mute sound" title="Mute sound" aria-pressed="false">${icons.sound}</button>
  </nav>

  <div class="vf-marker" hidden aria-hidden="true">
    <div class="vf-marker-symbol">${icons.objective}</div>
    <div class="vf-marker-distance"></div>
  </div>
  <div class="vf-reticle" aria-hidden="true">
    <i></i><i></i><i></i><i></i><b></b>
    <svg class="vf-hit" viewBox="0 0 40 40" aria-hidden="true">
      <path d="m8 8 7 7m10 10 7 7m0-24-7 7M15 25l-7 7"/>
    </svg>
  </div>
  <div class="vf-interact" hidden>
    <div class="vf-interact-ready"><kbd>E</kbd><span>Hold to stabilize</span><span class="vf-interact-time">1.2 s</span></div>
    <div class="vf-interact-blocked" hidden>Clear guards to stabilize</div>
    <i role="progressbar" aria-label="Stabilization" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></i>
  </div>
  <div class="vf-notice" role="status" aria-live="polite"></div>

  <div class="vf-suit">
    <svg class="vf-radar" viewBox="0 0 120 120" role="img" aria-label="Radar. Orange circles are guards. Cyan diamonds are terminals.">
      <circle class="vf-radar-face" cx="60" cy="60" r="54.5"/>
      <circle class="vf-radar-edge" cx="60" cy="60" r="57.5"/>
      <path class="vf-radar-rings" d="M60 5v110M5 60h110M21.5 21.5l77 77m0-77-77 77"/>
      <circle class="vf-radar-rings" cx="60" cy="60" r="35"/>
      <circle class="vf-radar-rings" cx="60" cy="60" r="18"/>
      <path class="vf-radar-notch" d="M60 2.5v8M2.5 60h6m103 0h6M60 111.5v6m-33-105 3.4 5.5m59.2 0 3.4-5.5M12.5 27l5.5 3.4m84 59.2 5.5 3.4m0-66-5.5 3.4m-84 59.2-5.5 3.4m17.9 9-3.4 5.5m62.6-5.5 3.4 5.5"/>
      <path class="vf-radar-sweep" d="M60 60 40 10a54 54 0 0 1 20-4Z"/>
      <g class="vf-radar-contacts"></g>
      <path class="vf-radar-self" d="m60 53 4.8 11-4.8-2.7-4.8 2.7Z"/>
    </svg>
    <div class="vf-plate vf-vitals">
      <div class="vf-vital vf-vital-health" role="meter" aria-label="Health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
        ${icons.health}<b>100</b><span class="vf-vital-track"><i></i></span>
      </div>
      <div class="vf-vital vf-vital-shield" role="meter" aria-label="Shield" aria-valuemin="0" aria-valuemax="50" aria-valuenow="50">
        ${icons.shield}<b>50</b><span class="vf-vital-track"><i></i></span>
      </div>
    </div>
  </div>

  <section class="vf-plate vf-weapon" aria-label="Weapon status">
    <div class="vf-weapon-head"><span>Carbine</span>${icons.carbine}</div>
    <div class="vf-ammunition" role="group" aria-label="Ammunition"><b>12</b><span class="vf-ammo-divider">/</span><span class="vf-reserve">∞</span></div>
    <div class="vf-heat" role="meter" aria-label="Heat" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
      <span>Heat</span><i></i>
    </div>
    <div class="vf-reload" role="progressbar" aria-label="Reloading" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden>
      <span>Reloading</span><i></i>
    </div>
  </section>

  <div class="vf-command">
    <div class="vf-result" hidden>
      <strong></strong><span></span>
    </div>
    <div class="vf-command-actions">
      <button class="vf-deploy" type="button"><span>Deploy</span>${icons.deploy}</button>
      <button class="vf-restart" type="button" hidden>Restart</button>
    </div>
    <div class="vf-hints" role="group" aria-label="Controls">
      <div class="vf-keyboard-hints">
        <span><kbd>WASD</kbd> Move</span><span><kbd>Mouse</kbd> Aim</span><span><kbd>LMB</kbd> Fire</span><span><kbd>R</kbd> Reload</span>
      </div>
      <div class="vf-touch-hints"><span>Stick to move</span><span>Drag to aim</span></div>
    </div>
  </div>
`;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const normalizeHeading = (degrees) => ((degrees % 360) + 360) % 360;
const pad = (value, minimum = 2) => String(Math.max(0, Math.round(value))).padStart(minimum, '0');

function setText(element, text) {
  const value = String(text);
  if (element.textContent !== value) element.textContent = value;
}

function setMeter(element, value, max) {
  const display = clamp(value, 0, max);
  const rounded = String(Math.round(display));
  element.style.setProperty('--vf-level', display / max);
  if (element.getAttribute('aria-valuenow') !== rounded) element.setAttribute('aria-valuenow', rounded);
}

function animateFlash(element, duration) {
  element.getAnimations().forEach((animation) => animation.cancel());
  element.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: 'ease-out' });
}

export function createHUD({ onStart, onPause, onRestart, onMute }) {
  const root = document.createElement('div');
  root.className = 'vf-hud';
  root.dataset.phase = 'ready';
  root.innerHTML = markup;
  document.body.append(root);

  const find = (name) => root.querySelector(`.vf-${name}`);
  const pause = find('pause');
  const mute = find('mute');
  const command = find('command');
  const deploy = find('deploy');
  const restart = find('restart');
  const hints = find('hints');
  const result = find('result');
  const resultTitle = result.querySelector('strong');
  const resultStats = result.querySelector('span');
  const bearing = find('bearing');
  const track = find('compass-track');
  const ticks = [...track.children];
  const stageCount = find('stage-count');
  const stageMarks = [...find('stage-marks').children];
  const guards = find('guards').querySelector('b');
  const radarSweep = find('radar-sweep');
  const radarContacts = find('radar-contacts');
  const health = find('vital-health');
  const shield = find('vital-shield');
  const healthNumber = health.querySelector('b');
  const shieldNumber = shield.querySelector('b');
  const ammo = find('ammunition').querySelector('b');
  const reserve = find('reserve');
  const weapon = find('weapon');
  const heat = find('heat');
  const heatLabel = heat.querySelector('span');
  const reload = find('reload');
  const reticle = find('reticle');
  const hit = find('hit');
  const impact = find('impact');
  const marker = find('marker');
  const markerDistance = find('marker-distance');
  const interact = find('interact');
  const interactReady = find('interact-ready');
  const interactBlocked = find('interact-blocked');
  const stabilize = interact.querySelector('i');
  const notice = find('notice');
  const contacts = [];
  let phase = 'ready';
  let muted = false;
  let tickAnchor;
  let messageTimer;

  function bindControl(button, callback) {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      callback(event);
    });
  }

  bindControl(deploy, onStart);
  bindControl(restart, onRestart);
  bindControl(pause, (event) => (phase === 'paused' ? onStart(event) : onPause(event)));
  bindControl(mute, onMute);

  function refreshPhase(next) {
    phase = next;
    root.dataset.phase = phase;
    if (phase === 'ready') {
      clearTimeout(messageTimer);
      notice.classList.remove('vf-visible');
    }
    const finished = phase === 'won' || phase === 'lost';
    command.hidden = phase === 'play';
    deploy.hidden = finished;
    restart.hidden = phase !== 'paused' && !finished;
    hints.hidden = phase !== 'ready';
    result.hidden = !finished && phase !== 'paused';
    setText(deploy.querySelector('span'), phase === 'paused' ? 'Resume' : 'Deploy');
    setText(resultTitle, phase === 'won' ? 'Mission Complete' : phase === 'lost' ? 'Downed' : 'Paused');
    resultStats.hidden = !finished;
    pause.disabled = phase !== 'play' && phase !== 'paused';
    pause.innerHTML = phase === 'paused' ? icons.resume : icons.pause;
    const label = phase === 'paused' ? 'Resume' : 'Pause';
    pause.setAttribute('aria-label', label);
    pause.title = label;
  }

  function updateCompass(degrees) {
    const heading = normalizeHeading(degrees);
    const anchor = Math.floor(heading / 15) * 15;
    setText(bearing, `${pad(Math.round(heading) % 360, 3)}°`);

    if (tickAnchor !== anchor) {
      tickAnchor = anchor;
      ticks.forEach((tick, index) => {
        const offset = index - Math.floor(tickCount / 2);
        const degrees = normalizeHeading(anchor + offset * 15);
        const label = compassLabels[degrees];
        setText(tick, label || (degrees % 30 === 0 ? pad(degrees, 3) : ''));
        tick.dataset.cardinal = label || '';
        tick.style.setProperty('--vf-tick', offset);
      });
    }

    track.style.setProperty('--vf-heading-offset', -(heading - anchor) / 15);
  }

  function updateRadar(dots, elapsed) {
    radarSweep.style.transform = `rotate(${(elapsed * 72) % 360}deg)`;
    dots.forEach(({ x, y, kind }, index) => {
      let contact = contacts[index];
      if (!contact) {
        contact = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        radarContacts.append(contact);
        contacts.push(contact);
      }
      const distance = Math.max(1, Math.hypot(x, y));
      contact.setAttribute(
        'transform',
        `translate(${60 + (x * 49) / distance} ${60 + (y * 49) / distance})`,
      );
      if (contact.dataset.kind !== kind) {
        contact.dataset.kind = kind;
        contact.setAttribute('d', kind === 'relay' ? diamondDot : circleDot);
      }
    });
    while (contacts.length > dots.length) contacts.pop().remove();
  }

  function update(s) {
    if (phase !== s.phase) refreshPhase(s.phase);
    if (muted !== s.muted) {
      muted = s.muted;
      mute.innerHTML = muted ? icons.muted : icons.sound;
      mute.setAttribute('aria-pressed', String(muted));
      mute.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
      mute.title = muted ? 'Unmute sound' : 'Mute sound';
    }

    updateCompass(s.heading);
    updateRadar(s.stage < 3 ? s.dots : [], s.elapsed);
    setText(stageCount, `${s.stage}/3`);
    setText(guards, s.enemiesLeft ?? 0);
    stageMarks.forEach((mark, index) => {
      const status = index < s.stage ? 'done' : index === s.stage ? 'current' : 'pending';
      if (mark.dataset.status !== status) mark.dataset.status = status;
    });

    setText(healthNumber, Math.max(0, Math.ceil(s.hp)));
    setText(shieldNumber, Math.max(0, Math.ceil(s.shield)));
    setMeter(health, s.hp, 100);
    setMeter(shield, s.shield, 50);
    health.classList.toggle('vf-critical', s.hp <= 25);
    setText(ammo, pad(s.ammo));
    setText(reserve, s.reserve);
    weapon.classList.toggle('vf-critical', s.ammo <= 2);
    heat.classList.toggle('vf-overheated', s.overheated === true);
    setText(heatLabel, s.overheated ? 'Overheated' : 'Heat');
    setMeter(heat, s.heat ?? 0, 100);
    reload.hidden = s.reload <= 0;
    if (!reload.hidden) setMeter(reload, s.reload * 100, 100);

    root.classList.toggle('vf-ads', s.ads === true);
    reticle.style.setProperty('--vf-spread', `${clamp(s.spread, 0, 28)}px`);
    marker.hidden = !s.marker?.visible || s.stage >= 3;
    if (!marker.hidden) {
      marker.style.left = `${s.marker.x * 100}%`;
      marker.style.top = `${s.marker.y * 100}%`;
      setText(markerDistance, `${Math.round(s.marker.distance)} m`);
    }

    interact.hidden = phase !== 'play' || !s.near || s.stage >= 3;
    if (!interact.hidden) {
      const guarded = s.enemiesLeft > 0;
      interactReady.hidden = guarded;
      interactBlocked.hidden = !guarded;
      stabilize.hidden = guarded;
      if (!guarded) setMeter(stabilize, (s.stabilize ?? 0) * 100, 100);
    }
    if (phase === 'won' || phase === 'lost') {
      const seconds = Math.floor(s.elapsed);
      setText(
        resultStats,
        `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)} · ${s.kills} eliminated`,
      );
    }
  }

  updateCompass(0);
  stageMarks[0].dataset.status = 'current';

  return {
    update,
    hit(kill) {
      hit.dataset.hit = kill ? 'kill' : 'impact';
      animateFlash(hit, kill ? 360 : 190);
    },
    damage() {
      animateFlash(impact, 340);
    },
    message(text) {
      clearTimeout(messageTimer);
      setText(notice, text);
      notice.classList.add('vf-visible');
      messageTimer = setTimeout(() => notice.classList.remove('vf-visible'), 3000);
    },
  };
}

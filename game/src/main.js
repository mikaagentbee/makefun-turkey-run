// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), particles
// and the renderer paint what is there. The game moves between six screens:
// title, help, play, paused, caught and escaped.
//
// ?seed=N fixes the run's random pattern. ?shot=title|farm|kitchen|escaped|
// caught (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
// ?selftest=1 runs a headless autopilot through the real rules (escape run,
// caught run, restart) and reports in window.__testDone.
import { BEST_KEY, FIELD, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CORN, EVENT_ESCAPED, EVENT_HIT, EVENT_OVER, EVENT_SPOTTED, EVENT_STAGE, EVENT_STUMBLE, KIND_FENCE, KIND_HAY, KIND_OVEN } from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles } from './particles.js';
import { createRenderer, SCREEN_ESCAPED, SCREEN_HELP, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const particles = createParticles(320);

// Buttons live in logical-field coordinates; the renderer draws them.
const BUTTONS = {
  start: { x: 440, y: 566, width: 400, height: 56, label: '▶  START THE RUN' },
  help: { x: 440, y: 630, width: 400, height: 48, label: 'HOW TO PLAY' },
  back: { x: 440, y: 606, width: 400, height: 56, label: '◀  BACK' },
  again: { x: 440, y: 536, width: 400, height: 56, label: '↻  RUN AGAIN' },
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    particles.step(STEP);
    renderer.draw(world.state, scene.screen, scene.best, 3.2, BUTTONS);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Autopilot used by the self-test: the same policy a careful player uses. */
function testPilot(state) {
  const turkey = state.turkey;
  const cam = state.distance * 40;
  let nearest = null;
  let nearestX = Infinity;
  for (const o of state.obstacles) {
    const sx = o.worldX - cam;
    if ((o.kind === KIND_FENCE || o.kind === KIND_HAY || o.kind === KIND_OVEN) && sx > turkey.x - 20 && sx - turkey.x < nearestX) {
      nearestX = sx - turkey.x;
      nearest = o;
    }
  }
  let jump = false;
  let dash = false;
  let steer = 0;
  if (nearest) {
    const at = nearest.kind === KIND_OVEN ? 175 : 150;
    if (turkey.grounded && nearestX < at) jump = true;
    else if (!turkey.grounded && turkey.vy > 0 && turkey.flaps < 2 && nearestX < 150) jump = true;
  }
  for (const k of state.thrown) {
    const kx = k.worldX - cam;
    if (kx > turkey.x - 30 && kx < turkey.x + 450 && turkey.grounded) jump = true;
    else if (kx > turkey.x - 30 && kx < turkey.x + 200 && !turkey.grounded && turkey.vy > 0 && turkey.flaps < 2) jump = true;
  }
  for (const sw of state.swings) {
    const ax = sw.worldX - cam;
    const tipY = sw.anchorY + Math.cos(sw.angle) * sw.length;
    if (ax > turkey.x + 30 && ax < turkey.x + 320 && Math.abs(sw.angle) < 0.45) steer = -1;
    if (ax > turkey.x + 30 && ax < turkey.x + 220 && Math.abs(sw.angle) >= 0.45 && turkey.dashCooldown <= 0) dash = true;
    if (Math.abs(ax - (turkey.x + 32)) < 90 && tipY > 500 && turkey.grounded) jump = true;
  }
  if (steer === 0 && state.farmer.gap < 8 && (!nearest || nearestX > 300) && turkey.grounded && turkey.dashCooldown <= 0) dash = true;
  return { steer, jump, dash, hide: false };
}

function runSelfTest() {
  const results = {};
  // Run 1: can the autopilot escape?
  world.reset();
  let steps = 0;
  let hits = 0;
  while (steps < 60 * 180) {
    const p = testPilot(world.state);
    const events = world.step(STEP, p.steer, p.jump, p.dash, p.hide);
    if (events & EVENT_HIT) hits += 1;
    steps += 1;
    if (world.state.escaped || world.state.over) break;
  }
  results.escape = {
    escaped: world.state.escaped, over: world.state.over,
    distance: Math.floor(world.state.distance), score: Math.floor(world.state.score),
    lives: world.state.lives, hits, steps, corn: world.state.cornCount,
    grade: world.state.grade, time: Math.floor(world.state.elapsed),
  };
  // Run 2: standing still must get caught (the farmer really chases).
  world.reset();
  steps = 0;
  while (steps < 60 * 120) {
    const events = world.step(STEP, 0, false, false, false);
    steps += 1;
    if (world.state.over) break;
  }
  results.caughtByIdling = { over: world.state.over, distance: Math.floor(world.state.distance), steps };
  // Run 3: restart after an end returns a fresh world.
  world.reset();
  const fresh = world.state.distance === 0 && world.state.lives === LIVES && !world.state.over && !world.state.escaped;
  world.step(STEP, 0, true, false, false);
  results.restart = { fresh, moved: world.state.distance > 0 };
  results.pass = results.escape.escaped && results.caughtByIdling.over && results.restart.fresh;
  window.__testDone = results;
  document.title = `SELFTEST ${results.pass ? 'PASS' : 'FAIL'} ${JSON.stringify(results)}`;
  console.log('[selftest]', JSON.stringify(results));
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;
  let muted = false;
  let titleDrift = 0;
  // Jump/dash presses arrive between frames; handleActions reads them, and
  // step() spends them, so they are parked here in between.
  let pendingActions = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.gobble();
    announce(`Playing. ${LIVES} lives. Outrun the farmer to 900 metres.`);
  }

  function endGame(escaped) {
    screen = escaped ? SCREEN_ESCAPED : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(Math.floor(best));
    }
    if (escaped) {
      audio.win();
      particles.confetti(640, 300);
      announce(`Escaped! Score ${Math.floor(world.state.score)}. Best ${Math.floor(best)}.`);
    } else {
      audio.lose();
      announce(`Caught at ${Math.floor(world.state.distance)} metres. Score ${Math.floor(world.state.score)}. Best ${Math.floor(best)}.`);
    }
  }

  function buttonAt(px, py) {
    const p = renderer.toField(px, py);
    const list = screen === SCREEN_TITLE ? [BUTTONS.start, BUTTONS.help]
      : screen === SCREEN_HELP ? [BUTTONS.back]
      : (screen === SCREEN_OVER || screen === SCREEN_ESCAPED) ? [BUTTONS.again] : [];
    for (const b of list) {
      if (p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height) return b;
    }
    return null;
  }

  function handlePointer() {
    const pointer = input.pointer();
    if (!pointer.down) return false;
    const hit = buttonAt(pointer.x, pointer.y);
    if (!hit) return false;
    input.takeActions(); // swallow the click's jump so a button press is only a button press
    audio.unlock();
    if (hit === BUTTONS.start || hit === BUTTONS.again) startGame();
    else if (hit === BUTTONS.help) {
      screen = SCREEN_HELP;
      announce('How to play.');
    } else if (hit === BUTTONS.back) {
      screen = SCREEN_TITLE;
      announce('Title screen.');
    }
    return true;
  }

  function handleActions() {
    if (handlePointer()) return;
    const actions = input.takeActions();
    // On the play screen, jump and dash belong to the next step, not to the
    // menu handler: park them instead of dropping them.
    if (screen === SCREEN_PLAY) pendingActions |= actions & (ACTION_JUMP | ACTION_DASH);
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
      return;
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === SCREEN_HELP) {
      if (actions & ACTION_CONFIRM) {
        screen = SCREEN_TITLE;
        announce('Title screen.');
      }
    } else if (screen === SCREEN_OVER || screen === SCREEN_ESCAPED) {
      if (actions & ACTION_CONFIRM) startGame();
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE || screen === SCREEN_HELP) {
      // The title backdrop runs itself so the scene stays alive.
      titleDrift += STEP;
      const p = testPilot(world.state);
      world.step(STEP, p.steer, p.jump, p.dash, false);
      if (world.state.over || world.state.escaped) world.reset();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const jump = Boolean(pendingActions & ACTION_JUMP);
    const dash = Boolean(pendingActions & ACTION_DASH);
    pendingActions = 0;
    const events = world.step(STEP, input.steer(), jump, dash, input.hiding());
    const turkey = world.state.turkey;
    if (jump && turkey.grounded) audio.jump();
    else if (jump) audio.flap();
    if (dash) audio.dash();
    if (events & EVENT_CORN) {
      audio.corn();
      particles.sparkle(turkey.x + 30, turkey.y + 10);
      particles.floatText(turkey.x + 30, turkey.y - 10, `+${25 * Math.min(4, world.state.cornStreak)}`, '#f2b01e');
    }
    if (events & EVENT_HIT) {
      audio.hit();
      particles.feathers(turkey.x + 30, turkey.y + 20);
      particles.shake(0.7);
      particles.floatText(turkey.x + 30, turkey.y - 20, 'OUCH!', '#d94f2b');
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_STUMBLE) {
      particles.shake(0.3);
      announce('Stumbled in a puddle — the farmer is closer!');
    }
    if (events & EVENT_SPOTTED) {
      audio.spotted();
      announce('Spotted! The farmer is sprinting!');
    }
    if (events & EVENT_STAGE) {
      audio.stage();
      announce(`${world.state.banner}.`);
    }
    if (events & EVENT_ESCAPED) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
    // Running dust, now and then.
    if (turkey.grounded && Math.random() < 0.25) particles.dust(turkey.x - 20, FIELD.groundY);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    elapsed += dt;
    accumulator += dt;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_HELP || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_HELP || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    particles.step(STEP);
    const shake = particles.offset();
    renderer.setShake(shake.x, shake.y);
    renderer.draw(world.state, screen, best, elapsed, BUTTONS);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce("Gobble's Great Escape. Press Space or click Start to run.");
  requestAnimationFrame(frame);
}

if (selftest) runSelfTest();
else if (shot) runShot(shot);
else runGame();

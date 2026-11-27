// The game's rules and state, with no drawing and no browser in it: the
// turkey's run, the obstacles and corn ahead, the thrown and swinging knives,
// the farmer's gap, the three stages, score, lives and the win/lose ends.
// step() advances one fixed step and returns what happened as bit flags, so
// the caller can react (sound, particles, announcements) without the world
// knowing about screens or speakers.
import {
  CORN, ESCAPE_METRES, FARMER, FIELD, KNIFE, LIVES, NEAR_MISS_POINTS,
  OBSTACLE, STAGES, TURKEY,
} from './config.js';
import { createFarmer } from './farmer.js';

export const KIND_FENCE = 0;
export const KIND_HAY = 1;
export const KIND_PUDDLE = 2;
export const KIND_OVEN = 3;
export const KIND_CORN = 4;
export const KIND_THROWN = 5;
export const KIND_SWING = 6;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_STAGE = 16;
export const EVENT_SPOTTED = 32;
export const EVENT_STUMBLE = 64;
export const EVENT_NEAR_MISS = 128;

const PX_PER_METRE = 40;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const farmer = createFarmer();
  const turkey = {
    x: 320, y: FIELD.groundY - TURKEY.height, width: TURKEY.width, height: TURKEY.height,
    vy: 0, grounded: true, flaps: 0, dashTimer: 0, dashCooldown: 0, hidden: false,
    hideTimer: 0, hideCooldown: 0, invulnerable: 0, stumbleTimer: 0, runPhase: 0,
  };
  const obstacles = [];
  const corns = [];
  const thrown = [];
  const swings = [];
  const state = {
    turkey, farmer: farmer.state, obstacles, corns, thrown, swings,
    distance: 0, score: 0, lives: LIVES, stage: 0, elapsed: 0,
    cornStreak: 0, cornTimer: 0, cornCount: 0, nearMiss: 0, dashCount: 0,
    hideCount: 0, over: false, escaped: false, grade: '', spawnAhead: 0,
    knifeTimer: 0, swingTimer: 0, banner: '', bannerTimer: 0,
  };

  function stageFor(distance) {
    for (let i = STAGES.length - 1; i >= 0; i -= 1) {
      if (distance >= STAGES[i].from) return i;
    }
    return 0;
  }

  function reset() {
    turkey.x = 320;
    turkey.y = FIELD.groundY - TURKEY.height;
    turkey.vy = 0;
    turkey.grounded = true;
    turkey.flaps = 0;
    turkey.dashTimer = 0;
    turkey.dashCooldown = 0;
    turkey.hidden = false;
    turkey.hideTimer = 0;
    turkey.hideCooldown = 0;
    turkey.invulnerable = 0;
    turkey.stumbleTimer = 0;
    obstacles.length = 0;
    corns.length = 0;
    thrown.length = 0;
    swings.length = 0;
    farmer.reset();
    state.distance = 0;
    state.score = 0;
    state.lives = LIVES;
    state.stage = 0;
    state.elapsed = 0;
    state.cornStreak = 0;
    state.cornTimer = 0;
    state.cornCount = 0;
    state.nearMiss = 0;
    state.dashCount = 0;
    state.hideCount = 0;
    state.over = false;
    state.escaped = false;
    state.grade = '';
    state.spawnAhead = FIELD.width + 200;
    state.knifeTimer = 3;
    state.swingTimer = 4;
    state.banner = STAGES[0].name;
    state.bannerTimer = 2.4;
  }

  function worldXOf(screenX) {
    return state.distance * PX_PER_METRE + screenX;
  }

  function spawnObstacleAhead() {
    const stage = state.stage;
    const roll = random();
    let kind;
    if (stage === 0) kind = roll < 0.45 ? KIND_FENCE : roll < 0.75 ? KIND_HAY : KIND_PUDDLE;
    else if (stage === 1) kind = roll < 0.35 ? KIND_FENCE : roll < 0.6 ? KIND_HAY : roll < 0.85 ? KIND_PUDDLE : KIND_FENCE;
    else kind = roll < 0.3 ? KIND_OVEN : roll < 0.55 ? KIND_FENCE : roll < 0.8 ? KIND_HAY : KIND_PUDDLE;
    const spec = kind === KIND_FENCE ? OBSTACLE.fence : kind === KIND_HAY ? OBSTACLE.hay
      : kind === KIND_PUDDLE ? OBSTACLE.puddle : OBSTACLE.oven;
    const wx = state.spawnAhead;
    obstacles.push({
      kind, worldX: wx, width: spec.width, height: spec.height,
      x: 0, y: FIELD.groundY - spec.height, passed: false, hiddenIn: false,
    });
    if (kind === KIND_HAY && random() < 0.5) {
      corns.push({ worldX: wx + 4, y: FIELD.groundY - 130, width: CORN.size, height: CORN.size, taken: false });
    } else if (random() < 0.55) {
      corns.push({
        worldX: wx + 120 + random() * 160, y: FIELD.groundY - 90 - random() * 90,
        width: CORN.size, height: CORN.size, taken: false,
      });
    }
    state.spawnAhead += OBSTACLE.spawnGapMin + random() * (OBSTACLE.spawnGapMax - OBSTACLE.spawnGapMin);
    if (stage === 2 && random() < 0.25) {
      // A blade never hangs right over an obstacle or another blade: the
      // kitchen stays readable, one danger at a time.
      const clear = swings.every((s) => Math.abs(s.worldX - (wx + 220)) > 800);
      if (clear) swings.push({ worldX: wx + 220, anchorY: 90, length: KNIFE.swingLength, angle: 0, dir: 1 });
    }
  }

  function spawnThrown() {
    // The knife skims the ground: a grounded turkey is hit, a jumping one
    // clears it. Never stack one on top of a fence jump.
    thrown.push({
      worldX: worldXOf(1150), y: FIELD.groundY - 40 - random() * 40,
      vx: -KNIFE.thrownSpeed, vy: -20 - random() * 20, width: 46, height: 14, spin: random() * Math.PI,
    });
  }

  function hitTurkey(events, source) {
    if (turkey.invulnerable > 0 || turkey.hidden) return events;
    turkey.invulnerable = 1.5;
    turkey.stumbleTimer = 0.7;
    state.lives -= 1;
    state.lastHit = source;
    farmer.onHit();
    if (state.lives <= 0) {
      state.over = true;
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  /**
   * One fixed step. `steer` is -1/0/1, `jump`/`dash`/`hide` are one-shot
   * presses this step. Returns EVENT_* flags.
   */
  function step(dt, steer, jump, dash, hide) {
    if (state.over || state.escaped) return 0;
    let events = 0;
    state.elapsed += dt;
    const stage = stageFor(state.distance);
    if (stage !== state.stage) {
      state.stage = stage;
      state.banner = STAGES[stage].name;
      state.bannerTimer = 2.4;
      events |= EVENT_STAGE;
    }
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.cornTimer > 0) {
      state.cornTimer -= dt;
      if (state.cornTimer <= 0) state.cornStreak = 0;
    }

    // --- turkey vertical: jump, one mid-air flap, gravity, landing ---
    if (jump) {
      if (turkey.grounded) {
        turkey.vy = -TURKEY.jumpSpeed;
        turkey.grounded = false;
        turkey.flaps = 0;
      } else if (turkey.flaps < 2) {
        turkey.vy = -TURKEY.flapSpeed;
        turkey.flaps += 1;
      }
    }
    turkey.vy += TURKEY.gravity * dt;
    turkey.y += turkey.vy * dt;
    if (turkey.y >= FIELD.groundY - turkey.height) {
      turkey.y = FIELD.groundY - turkey.height;
      turkey.vy = 0;
      turkey.grounded = true;
      turkey.flaps = 0;
    }

    // --- dash ---
    if (turkey.dashCooldown > 0) turkey.dashCooldown -= dt;
    if (dash && turkey.dashCooldown <= 0 && !turkey.hidden) {
      turkey.dashTimer = TURKEY.dashSeconds;
      turkey.dashCooldown = TURKEY.dashCooldown;
      state.dashCount += 1;
    }
    const dashing = turkey.dashTimer > 0;
    if (dashing) turkey.dashTimer -= dt;

    // --- hide in a hay bale ---
    if (turkey.hideCooldown > 0) turkey.hideCooldown -= dt;
    if (turkey.hideTimer > 0) {
      turkey.hideTimer -= dt;
      turkey.hidden = true;
      if (turkey.hideTimer <= 0) {
        turkey.hidden = false;
        turkey.hideCooldown = 3;
      }
    } else if (hide && turkey.grounded && turkey.hideCooldown <= 0) {
      const nearHay = obstacles.some((o) => o.kind === KIND_HAY && !o.passed
        && Math.abs(o.worldX - worldXOf(turkey.x)) < 130);
      if (nearHay) {
        turkey.hideTimer = TURKEY.hideSeconds;
        turkey.hidden = true;
        state.hideCount += 1;
      }
    }

    // --- horizontal speed and distance ---
    let speed = TURKEY.baseSpeed;
    if (steer < 0) speed = TURKEY.slowSpeed;
    if (steer > 0) speed = TURKEY.baseSpeed + 60;
    if (dashing) speed = TURKEY.dashSpeed;
    if (turkey.hidden) speed = 0;
    // The farmer judges the turkey's effort, not the mud on its feet: the
    // ratio below uses the intended speed, before stumble/puddle slowdowns.
    const intendedSpeed = speed;
    if (turkey.stumbleTimer > 0) {
      turkey.stumbleTimer -= dt;
      speed *= 0.45;
    }
    // Puddles slow the turkey while it stands in one.
    const inPuddle = obstacles.some((o) => o.kind === KIND_PUDDLE && !o.passed
      && worldXOf(turkey.x + turkey.width / 2) > o.worldX
      && worldXOf(turkey.x + turkey.width / 2) < o.worldX + o.width && turkey.grounded);
    if (inPuddle) speed *= 0.55;
    turkey.runPhase += (speed / TURKEY.baseSpeed) * dt * 10;
    state.distance += (speed * dt) / PX_PER_METRE;
    state.score += speed * dt * 0.12;

    // --- the turkey holds its ground on screen; steering changes run speed,
    // not position, so it can never be pinned against the left edge ---

    // --- farmer ---
    const wasSpotted = farmer.state.spotted;
    farmer.step(dt, intendedSpeed / TURKEY.dashSpeed, dashing, turkey.hidden);
    if (farmer.state.spotted && !wasSpotted) events |= EVENT_SPOTTED;
    if (farmer.caught()) {
      state.over = true;
      return events | EVENT_OVER;
    }

    if (turkey.invulnerable > 0) turkey.invulnerable -= dt;

    // --- spawn ahead ---
    const aheadWorldX = worldXOf(FIELD.width + 300);
    while (state.spawnAhead < aheadWorldX) spawnObstacleAhead();
    if (state.stage >= 1) {
      state.knifeTimer -= dt;
      if (state.knifeTimer <= 0) {
        const busy = obstacles.some((o) => o.x > turkey.x && o.x < turkey.x + 600
          && (o.kind === KIND_FENCE || o.kind === KIND_HAY || o.kind === KIND_OVEN));
        if (!busy) spawnThrown();
        state.knifeTimer = KNIFE.thrownInterval * (0.7 + random() * 0.6);
      }
    }
    if (state.stage === 2) {
      state.swingTimer -= dt;
      if (state.swingTimer <= 0) {
        const at = worldXOf(FIELD.width + 100);
        const clear = swings.length < 2
          && swings.every((s) => Math.abs(s.worldX - at) > 800)
          && obstacles.every((o) => Math.abs(o.worldX - at) > 500);
        if (clear) swings.push({ worldX: at, anchorY: 80, length: KNIFE.swingLength, angle: -0.9, dir: 1 });
        state.swingTimer = 7 + random() * 4;
      }
    }

    // --- obstacles: screen positions, collisions, passing ---
    const turkeyWorldX = worldXOf(turkey.x);
    const camera = turkeyWorldX - turkey.x;
    const box = { x: turkey.x, y: turkey.y, width: turkey.width, height: turkey.height };
    for (let i = obstacles.length - 1; i >= 0; i -= 1) {
      const o = obstacles[i];
      o.x = o.worldX - camera;
      if (o.x + o.width < -80) {
        obstacles.splice(i, 1);
        continue;
      }
      if (o.x > FIELD.width + 200) continue;
      const oBox = { x: o.x, y: o.y, width: o.width, height: o.height };
      if (!o.passed && o.worldX + o.width < turkeyWorldX) {
        o.passed = true;
        if (o.kind !== KIND_PUDDLE && turkey.grounded) {
          // Cleared on foot without touching: a near miss only when it was close.
          if (Math.abs(o.x - turkey.x) < 190) {
            state.score += NEAR_MISS_POINTS;
            state.nearMiss += 1;
            events |= EVENT_NEAR_MISS;
          }
        }
      }
      if (turkey.hidden || turkey.invulnerable > 0) continue;
      if (o.kind === KIND_PUDDLE) {
        if (overlaps(box, oBox) && turkey.grounded && turkey.stumbleTimer <= 0 && !o.stumbled) {
          o.stumbled = true;
          turkey.stumbleTimer = 0.6;
          farmer.onStumble();
          events |= EVENT_STUMBLE;
        }
        continue;
      }
      if (overlaps(box, oBox)) {
        events = hitTurkey(events, `obstacle:${o.kind}`);
        o.passed = true;
        if (state.over) return events;
      }
    }

    // --- corn ---
    for (let i = corns.length - 1; i >= 0; i -= 1) {
      const c = corns[i];
      const cx = c.worldX - camera;
      if (cx < -60) {
        corns.splice(i, 1);
        continue;
      }
      if (!c.taken && !turkey.hidden && overlaps(box, { x: cx, y: c.y, width: c.width, height: c.height })) {
        c.taken = true;
        state.cornStreak += 1;
        state.cornTimer = CORN.comboWindow;
        state.cornCount += 1;
        const mult = Math.min(4, state.cornStreak);
        state.score += CORN.points * mult;
        farmer.onCorn();
        events |= EVENT_CORN;
        corns.splice(i, 1);
      }
    }

    // --- thrown knives ---
    for (let i = thrown.length - 1; i >= 0; i -= 1) {
      const k = thrown[i];
      k.worldX += k.vx * dt;
      k.y += k.vy * dt;
      k.vy += 60 * dt;
      k.spin += dt * 9;
      const kx = k.worldX - camera;
      if (kx < -80 || k.y > FIELD.groundY + 40) {
        thrown.splice(i, 1);
        continue;
      }
      if (!turkey.hidden && turkey.invulnerable <= 0
        && overlaps(box, { x: kx, y: k.y, width: k.width, height: k.height })) {
        thrown.splice(i, 1);
        events = hitTurkey(events, 'thrown-knife');
        if (state.over) return events;
      }
    }

    // --- swinging knives ---
    for (let i = swings.length - 1; i >= 0; i -= 1) {
      const s = swings[i];
      s.angle += s.dir * KNIFE.swingSpeed * dt;
      if (s.angle > 0.9) s.dir = -1;
      if (s.angle < -0.9) s.dir = 1;
      const sx = s.worldX - camera;
      if (sx < -200) {
        swings.splice(i, 1);
        continue;
      }
      const tipX = sx + Math.sin(s.angle) * s.length;
      const tipY = s.anchorY + Math.cos(s.angle) * s.length;
      if (!turkey.hidden && turkey.invulnerable <= 0
        && Math.abs(tipX - (turkey.x + turkey.width / 2)) < 26
        && tipY > turkey.y && tipY < turkey.y + turkey.height + 10) {
        events = hitTurkey(events, 'swinging-knife');
        if (state.over) return events;
      }
    }

    // --- escape! ---
    if (state.distance >= ESCAPE_METRES) {
      state.escaped = true;
      state.grade = state.lives === 3 ? 'LEGENDARY GOBBLER' : state.lives === 2 ? 'CLEVER ESCAPEE' : 'BARELY FREE';
      state.score += 500;
      return events | EVENT_ESCAPED;
    }
    return events;
  }

  function forceEnd(escaped) {
    if (escaped) {
      state.escaped = true;
      state.grade = 'CLEVER ESCAPEE';
      state.score = Math.max(state.score, 2400);
    } else {
      state.over = true;
      state.lives = 0;
    }
  }

  function setDistance(metres) {
    state.distance = metres;
    state.stage = stageFor(metres);
    // Keep the score honest for the distance: ~4.8 points per metre run.
    state.score = Math.max(state.score, metres * 4.8);
    state.spawnAhead = worldXOf(FIELD.width + 200);
  }

  reset();
  return { state, reset, step, farmer, forceEnd, setDistance, stageFor };
}

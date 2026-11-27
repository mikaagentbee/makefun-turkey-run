// The screenshot scenes behind ?shot=title|farm|kitchen|escaped|caught.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (jump when a fence or oven is close, dash on open ground,
// grab the lowest corn when it is safe), so the frame is what a real game
// looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_FENCE, KIND_HAY, KIND_OVEN } from './world.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;

/** Jump when a jumpable obstacle is this close, in screen pixels. */
const JUMP_AT = 150;
const JUMP_AT_OVEN = 175;

function autopilot(state) {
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
    const at = nearest.kind === KIND_OVEN ? JUMP_AT_OVEN : JUMP_AT;
    if (turkey.grounded && nearestX < at) jump = true;
    // Mid-air flap to stretch a jump over a wide obstacle.
    else if (!turkey.grounded && turkey.vy > 0 && turkey.flaps < 2 && nearestX < 150) jump = true;
  }
  // Dodge a thrown knife: jump it, or flap over it while already airborne.
  for (const k of state.thrown) {
    const kx = k.worldX - cam;
    if (kx > turkey.x - 30 && kx < turkey.x + 450 && turkey.grounded) jump = true;
    else if (kx > turkey.x - 30 && kx < turkey.x + 200 && !turkey.grounded && turkey.vy > 0 && turkey.flaps < 2) jump = true;
  }
  // Swing blades: wait outside the danger zone while the blade is low,
  // cross while it is high (dashing the last stretch), jump if caught under it.
  for (const sw of state.swings) {
    const ax = sw.worldX - cam;
    const tipY = sw.anchorY + Math.cos(sw.angle) * sw.length;
    if (ax > turkey.x + 30 && ax < turkey.x + 320 && Math.abs(sw.angle) < 0.45) steer = -1;
    if (ax > turkey.x + 30 && ax < turkey.x + 220 && Math.abs(sw.angle) >= 0.45 && turkey.dashCooldown <= 0) dash = true;
    if (Math.abs(ax - (turkey.x + 32)) < 90 && tipY > 500 && turkey.grounded) jump = true;
  }
  // Dash is a resource: save it for blades, or for pulling away when the
  // farmer is close.
  if (steer === 0 && state.farmer.gap < 8 && (!nearest || nearestX > 300) && turkey.grounded && turkey.dashCooldown <= 0) dash = true;
  // Steer toward the lowest corn when nothing blocks the way.
  if (!nearest && steer === 0) {
    let corn = null;
    for (const c of state.corns) {
      const sx = c.worldX - cam;
      if (sx > turkey.x && (!corn || c.worldX < corn.worldX)) corn = c;
    }
    if (corn) {
      const sx = corn.worldX - cam;
      steer = sx > turkey.x + 40 ? 1 : sx < turkey.x - 40 ? -1 : 0;
    }
  }
  return { steer, jump, dash, hide: false };
}

function playFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const a = autopilot(world.state);
    const events = world.step(STEP, a.steer, a.jump, a.dash, a.hide);
    if (events & EVENT_OVER) break;
    if (world.state.escaped) break;
  }
}

/** Is the turkey mid-jump over a jumpable obstacle? A lively action frame. */
function midJump(state) {
  if (state.turkey.grounded) return false;
  const cam = state.distance * 40;
  for (const o of state.obstacles) {
    const sx = o.worldX - cam;
    if (sx > state.turkey.x - 60 && sx < state.turkey.x + 300) return true;
  }
  return false;
}

/** Play until the turkey is mid-jump (or `maxSeconds` pass). */
function playUntilJump(world, maxSeconds) {
  const chunk = Math.floor(0.1 / STEP);
  const chunks = Math.floor(maxSeconds / 0.1);
  for (let i = 0; i < chunks; i += 1) {
    for (let j = 0; j < chunk; j += 1) {
      const a = autopilot(world.state);
      const events = world.step(STEP, a.steer, a.jump, a.dash, a.hide);
      if (events & EVENT_OVER || world.state.escaped) return;
    }
    if (midJump(world.state)) return;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the title.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'farm') {
    playUntilJump(world, 22);
    world.state.farmer.gap = 5;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'kitchen') {
    world.setDistance(640);
    playUntilJump(world, 22);
    world.state.farmer.gap = 4;
    // Guarantee the kitchen's stars are in frame: a glowing oven ahead and
    // a swinging knife hanging where the eye can find it.
    const cam = world.state.distance * 40;
    const hasOven = world.state.obstacles.some((o) => o.kind === KIND_OVEN && o.x > 500 && o.x < 1050);
    if (!hasOven) {
      world.state.obstacles.push({
        kind: KIND_OVEN, worldX: cam + 860, width: 84, height: 96,
        x: 860, y: FIELD.groundY - 96, passed: false, hiddenIn: false,
      });
    }
    const swingVisible = world.state.swings.some((s) => {
      const tipX = s.worldX - cam + Math.sin(s.angle) * s.length;
      return tipX > 100 && tipX < 1200;
    });
    if (!swingVisible) {
      world.state.swings.push({ worldX: cam + 1050, anchorY: 80, length: 520, angle: 0.35, dir: 1 });
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'escaped') {
    world.setDistance(850);
    playFor(world, 6);
    if (!world.state.escaped) world.forceEnd(true);
    world.state.distance = 900;
    // The staged escape stands in for a full run's ending: plausible
    // end-of-run stats, not the six seconds this staging took.
    world.state.cornCount = 14;
    world.state.elapsed = 148;
    return { screen: SCREEN_ESCAPED, best: Math.floor(world.state.score) };
  }
  if (name === 'caught') {
    world.state.farmer.gap = 0.5;
    playFor(world, 4);
    if (!world.state.over) world.forceEnd(false);
    return { screen: SCREEN_OVER, best: 0 };
  }
  // Title: let the backdrop run so knives, corn and the farmer are mid-scene.
  for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
    const a = autopilot(world.state);
    world.step(STEP, a.steer, a.jump, a.dash, false);
  }
  world.state.turkey.x = 320;
  return { screen: SCREEN_TITLE, best: 1250 };
}

// Farmer Bram, the chaser. He never teleports: a gap in metres separates him
// from the turkey, and it moves by simple rules the player can read — run
// fast or dash and he falls behind; dawdle, stumble or get hit and he closes
// in. When the turkey hides in hay he stops, looks around (searching), and
// loses ground. When the gap is small he sprints and the game warns SPOTTED.
import { FARMER } from './config.js';

export const FARMER_CHASING = 'chasing';
export const FARMER_SEARCHING = 'searching';
export const FARMER_SPRINTING = 'sprinting';

export function createFarmer() {
  const state = { gap: FARMER.startGap, mode: FARMER_CHASING, searchTimer: 0, spotted: false };

  return {
    state,
    reset() {
      state.gap = FARMER.startGap;
      state.mode = FARMER_CHASING;
      state.searchTimer = 0;
      state.spotted = false;
    },
    /** dt seconds of chase. `speedRatio` is 0..1 of the turkey's run speed. */
    step(dt, speedRatio, dashing, hidden) {
      if (hidden) {
        state.mode = FARMER_SEARCHING;
        state.searchTimer = 2.4;
        state.gap = Math.min(24, state.gap + (FARMER.searchBonus * dt) / 2.4);
        state.spotted = false;
        return;
      }
      if (state.searchTimer > 0) {
        state.searchTimer -= dt;
        state.mode = FARMER_SEARCHING;
        if (state.searchTimer <= 0) state.mode = FARMER_CHASING;
        return;
      }
      if (dashing) {
        state.gap = Math.min(24, state.gap + FARMER.lossPerSecondDash * dt);
      } else if (speedRatio < 0.35) {
        state.gap -= FARMER.gainPerSecondIdle * dt;
      } else if (speedRatio < 0.5) {
        state.gap -= 1.5 * dt;
      } else if (speedRatio < 0.7) {
        // A steady run roughly holds the farmer off; corn and dashes pull away.
        state.gap = Math.min(24, state.gap + 0.25 * dt);
      } else {
        state.gap = Math.min(24, state.gap + 0.3 * dt);
      }
      const close = state.gap <= FARMER.spottedGap;
      state.mode = close ? FARMER_SPRINTING : FARMER_CHASING;
      const wasSpotted = state.spotted;
      state.spotted = close;
      if (close && !wasSpotted) state.justSpotted = true;
      else state.justSpotted = false;
      if (state.gap <= FARMER.catchGap) state.gap = FARMER.catchGap;
    },
    onHit() {
      state.gap = Math.max(0, state.gap - FARMER.gainOnHit);
    },
    onStumble() {
      state.gap = Math.max(0, state.gap - FARMER.gainOnStumble);
    },
    onCorn() {
      state.gap = Math.min(24, state.gap + FARMER.lossPerCorn);
    },
    caught() {
      return state.gap <= FARMER.catchGap;
    },
  };
}

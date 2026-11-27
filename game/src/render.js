// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Everything
// is flat vector shapes drawn with canvas paths — the turkey, Farmer Bram,
// the farm, the barn and the kitchen are all original art made here.
import { ESCAPE_METRES, FIELD, FONT, LIVES, PALETTE, STAGES } from './config.js';
import { KIND_CORN, KIND_FENCE, KIND_HAY, KIND_OVEN, KIND_PUDDLE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';
export const SCREEN_HELP = 'help';

const PANEL = { width: 640, top: 150, line: 32, bottom: 64 };

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let shakeX = 0;
  let shakeY = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = `${weight || ''} ${size}px ${FONT}`.trim();
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function drawSky(state, t) {
    const stage = STAGES[state.stage];
    context.fillStyle = stage.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun and drifting clouds.
    context.fillStyle = '#fff2b0';
    context.beginPath();
    context.arc(1080, 90, 44, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((t * 12 + i * 430) % 1500) - 120;
      context.beginPath();
      context.ellipse(cx, 70 + i * 46, 70, 20, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Far hills / barn roofline / kitchen wall, by stage.
    context.fillStyle = stage.far;
    if (state.stage === 2) {
      context.fillRect(0, 0, FIELD.width, 190);
      context.fillStyle = '#8a5a3d';
      for (let x = 0; x < FIELD.width; x += 128) context.fillRect(x, 0, 4, 190);
      // A clock and two framed pictures, hung below the HUD bar.
      context.fillStyle = '#fff3d6';
      context.beginPath();
      context.arc(640, 128, 34, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#3a2417';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(640, 128);
      context.lineTo(640, 106);
      context.moveTo(640, 128);
      context.lineTo(658, 128);
      context.stroke();
      context.fillStyle = '#e8a33c';
      context.fillRect(150, 100, 130, 64);
      context.fillStyle = '#d94f2b';
      context.beginPath();
      context.arc(215, 132, 18, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#5d8a3c';
      context.fillRect(1010, 100, 130, 64);
      context.fillStyle = '#f2b01e';
      context.beginPath();
      context.arc(1075, 132, 18, 0, Math.PI * 2);
      context.fill();
    } else {
      context.beginPath();
      context.moveTo(0, 420);
      context.quadraticCurveTo(320, 300, 640, 410);
      context.quadraticCurveTo(960, 500, 1280, 380);
      context.lineTo(1280, FIELD.height);
      context.lineTo(0, FIELD.height);
      context.closePath();
      context.fill();
      if (state.stage === 1) {
        context.fillStyle = '#5d3a1e';
        context.fillRect(80, 250, 220, 180);
        context.beginPath();
        context.moveTo(60, 250);
        context.lineTo(190, 170);
        context.lineTo(320, 250);
        context.closePath();
        context.fill();
        context.fillStyle = '#3a2417';
        context.fillRect(160, 330, 60, 100);
      }
    }
    // Ground.
    context.fillStyle = state.stage === 2 ? '#7a5a44' : stage.hill;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = 'rgba(0,0,0,0.12)';
    context.fillRect(0, FIELD.groundY, FIELD.width, 6);
    // Grass tufts / floorboards.
    context.strokeStyle = 'rgba(0,0,0,0.15)';
    context.lineWidth = 2;
    for (let x = 30; x < FIELD.width; x += 90) {
      context.beginPath();
      context.moveTo(x, FIELD.groundY + 24);
      context.lineTo(x + 8, FIELD.groundY + 12);
      context.moveTo(x + 12, FIELD.groundY + 24);
      context.lineTo(x + 16, FIELD.groundY + 10);
      context.stroke();
    }
  }

  function drawTurkey(turkey, t) {
    const cx = turkey.x + turkey.width / 2;
    const base = turkey.y + turkey.height;
    const bob = turkey.grounded ? Math.sin(turkey.runPhase) * 3 : 0;
    const squash = turkey.grounded ? 1 + Math.sin(turkey.runPhase * 2) * 0.04 : 1;
    context.save();
    context.translate(cx, base + bob);
    context.scale(1, squash);
    // Tail fan: five feathers.
    for (let i = 0; i < 5; i += 1) {
      const spread = (i - 2) * 0.42;
      context.save();
      context.rotate(spread);
      context.fillStyle = PALETTE.tail[i];
      context.beginPath();
      context.ellipse(-26, -34, 12, 30, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.35)';
      context.beginPath();
      context.ellipse(-26, -52, 5, 9, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(0, -24, 30, 24, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(-6, -14, 18, 10, 0, 0, Math.PI * 2);
    context.fill();
    // Wing, flapping in the air.
    const wingLift = turkey.grounded ? 0 : -14 - Math.sin(t * 18) * 8;
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(-4, -24 + wingLift, 18, 11, -0.4, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.strokeStyle = '#f2b01e';
    context.lineWidth = 4;
    const step = Math.sin(turkey.runPhase) * 8;
    context.beginPath();
    context.moveTo(-8, -4);
    context.lineTo(-8 + step, 0);
    context.moveTo(8, -4);
    context.lineTo(8 - step, 0);
    context.stroke();
    // Head, beak, wattle, eye.
    context.fillStyle = PALETTE.head;
    context.beginPath();
    context.arc(24, -52, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(34, -54);
    context.lineTo(46, -50);
    context.lineTo(34, -46);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(28, -40, 4, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#3a2417';
    context.beginPath();
    context.arc(28, -54, 2.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawFarmer(state, t) {
    const gap = state.farmer.gap;
    const pxPerMetre = 26;
    const x = state.turkey.x - 70 - gap * pxPerMetre;
    if (x < -160) return;
    const y = FIELD.groundY;
    const run = Math.sin(t * 14) * 6;
    context.save();
    context.translate(x, y);
    // Legs mid-stride.
    context.strokeStyle = '#2b2b33';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(0, -52);
    context.lineTo(-10 + run, 0);
    context.moveTo(0, -52);
    context.lineTo(10 - run, 0);
    context.stroke();
    // Coat.
    context.fillStyle = PALETTE.farmerCoat;
    context.beginPath();
    context.moveTo(-18, -52);
    context.lineTo(18, -52);
    context.lineTo(14, -96);
    context.lineTo(-14, -96);
    context.closePath();
    context.fill();
    // Reaching arm.
    context.strokeStyle = PALETTE.farmerCoat;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(10, -88);
    context.lineTo(34, -72 + run * 0.5);
    context.stroke();
    // Head + straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(0, -108, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(0, -118, 26, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(-12, -136, 24, 16);
    // Moustache.
    context.fillStyle = '#6b4423';
    context.fillRect(-10, -104, 20, 4);
    context.restore();
    if (state.farmer.mode === 'searching') {
      text('?', x + 10, y - 150, 30, PALETTE.hud, 'center', 'bold');
    }
  }

  function drawObstacle(o) {
    if (o.kind === KIND_FENCE) {
      context.fillStyle = PALETTE.fence;
      context.fillRect(o.x, o.y + 8, o.width, 8);
      context.fillRect(o.x, o.y + 30, o.width, 8);
      context.fillRect(o.x + 2, o.y, 6, o.height);
      context.fillRect(o.x + o.width - 8, o.y, 6, o.height);
    } else if (o.kind === KIND_HAY) {
      context.fillStyle = PALETTE.hay;
      context.beginPath();
      context.ellipse(o.x + o.width / 2, o.y + o.height / 2, o.width / 2, o.height / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#c9a13c';
      context.lineWidth = 2;
      for (let i = -2; i <= 2; i += 1) {
        context.beginPath();
        context.ellipse(o.x + o.width / 2, o.y + o.height / 2, o.width / 2 - 6, (o.height / 2 - 6) * (1 - Math.abs(i) * 0.18), 0, 0, Math.PI * 2);
        context.stroke();
      }
    } else if (o.kind === KIND_PUDDLE) {
      context.fillStyle = PALETTE.puddle;
      context.beginPath();
      context.ellipse(o.x + o.width / 2, o.y + 7, o.width / 2, 8, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.5)';
      context.beginPath();
      context.ellipse(o.x + o.width / 2 - 14, o.y + 5, 18, 3, 0, 0, Math.PI * 2);
      context.fill();
    } else if (o.kind === KIND_OVEN) {
      context.fillStyle = PALETTE.ovenBody;
      roundRect(context, o.x, o.y, o.width, o.height, 8);
      context.fill();
      context.fillStyle = '#2b2b33';
      context.fillRect(o.x + 10, o.y + 12, o.width - 20, 26);
      context.fillStyle = PALETTE.ovenGlow;
      context.beginPath();
      context.ellipse(o.x + o.width / 2, o.y + 25, 34, 9, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ff9a4d';
      context.beginPath();
      context.moveTo(o.x + o.width / 2 - 10, o.y + 28);
      context.lineTo(o.x + o.width / 2, o.y + 8);
      context.lineTo(o.x + o.width / 2 + 10, o.y + 28);
      context.closePath();
      context.fill();
      context.fillStyle = '#dfe5ec';
      context.fillRect(o.x + 14, o.y + 52, o.width - 28, 6);
      context.fillRect(o.x + 14, o.y + 66, o.width - 28, 6);
      text('HOT!', o.x + o.width / 2, o.y - 8, 18, PALETTE.danger, 'center', 'bold');
    }
  }

  function drawKnifeBlade(x, y, angle, scale) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.scale(scale, scale);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-4, -26, 8, 22);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-9, -4);
    context.lineTo(9, -4);
    context.lineTo(0, 34);
    context.closePath();
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.7)';
    context.fillRect(-6, -2, 3, 26);
    context.restore();
  }

  function drawWorld(state, t) {
    // Camera: turkey world x is distance*40 + turkey.x, so the world scrolls
    // left by distance*40 and the turkey stays where the player steers it.
    const cam = state.distance * 40;
    for (const o of state.obstacles) {
      if (o.x < -160 || o.x > FIELD.width + 160) continue;
      if (o.kind === KIND_HAY && state.turkey.hidden) {
        // The turkey is tucked inside this hay bale: draw the bale over it.
        drawObstacle(o);
        continue;
      }
      drawObstacle(o);
    }
    for (const c of state.corns) {
      const sx = c.worldX - cam;
      if (sx < -40 || sx > FIELD.width + 40) continue;
      const bobY = Math.sin(t * 4 + c.worldX * 0.01) * 4;
      context.fillStyle = '#f2c94c';
      context.beginPath();
      context.ellipse(sx + 13, c.y + bobY + 13, 10, 14, 0.3, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#5d8a3c';
      context.beginPath();
      context.moveTo(sx + 3, c.y + bobY + 24);
      context.lineTo(sx + 23, c.y + bobY + 24);
      context.lineTo(sx + 13, c.y + bobY + 32);
      context.closePath();
      context.fill();
      context.fillStyle = '#c9a13c';
      context.fillRect(sx + 8, c.y + bobY + 4, 2, 18);
      context.fillRect(sx + 16, c.y + bobY + 4, 2, 18);
    }
    for (const k of state.thrown) {
      const kx = k.worldX - cam;
      if (kx < -80 || kx > FIELD.width + 80) continue;
      drawKnifeBlade(kx, k.y, k.spin, 1);
    }
    for (const s of state.swings) {
      const sx = s.worldX - cam;
      if (sx < -220 || sx > FIELD.width + 220) continue;
      const tipX = sx + Math.sin(s.angle) * s.length;
      const tipY = s.anchorY + Math.cos(s.angle) * s.length;
      context.strokeStyle = '#3a2417';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(sx, s.anchorY);
      context.lineTo(tipX, tipY);
      context.stroke();
      context.fillStyle = '#3a2417';
      context.beginPath();
      context.arc(sx, s.anchorY, 7, 0, Math.PI * 2);
      context.fill();
      drawKnifeBlade(tipX, tipY, s.angle + Math.PI, 1.15);
    }
    if (!state.turkey.hidden) drawTurkey(state.turkey, t);
    else {
      // A rustling hay bale with two tail feathers poking out.
      const hay = state.obstacles.find((o) => o.kind === KIND_HAY && Math.abs(o.x - state.turkey.x) < 130);
      if (hay) {
        context.fillStyle = PALETTE.tail[0];
        context.beginPath();
        context.ellipse(hay.x + hay.width / 2 - 8, hay.y + 4, 6, 14, -0.4, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = PALETTE.tail[1];
        context.beginPath();
        context.ellipse(hay.x + hay.width / 2 + 8, hay.y + 2, 6, 14, 0.4, 0, Math.PI * 2);
        context.fill();
      }
    }
    drawFarmer(state, t);
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Top bar.
    context.fillStyle = 'rgba(43,26,18,0.72)';
    roundRect(context, 12, 10, FIELD.width - 24, 56, 12);
    context.fill();
    text(`SCORE ${Math.floor(state.score)}`, 28, 24, 26, PALETTE.hud, 'left', 'bold');
    text(`${Math.floor(state.distance)} m / ${ESCAPE_METRES} m`, 330, 24, 26, PALETTE.hud, 'left', 'bold');
    text(STAGES[state.stage].name, 640, 24, 26, PALETTE.gold, 'center', 'bold');
    // Lives as little turkey heads.
    text('LIVES', 980, 24, 22, PALETTE.hud, 'left', 'bold');
    for (let i = 0; i < LIVES; i += 1) {
      const lx = 1050 + i * 34;
      context.fillStyle = i < state.lives ? PALETTE.turkeyBody : 'rgba(255,255,255,0.25)';
      context.beginPath();
      context.arc(lx, 36, 11, 0, Math.PI * 2);
      context.fill();
      if (i < state.lives) {
        context.fillStyle = PALETTE.wattle;
        context.beginPath();
        context.arc(lx + 4, 44, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Farmer gap meter.
    const meterX = 28;
    const meterY = 78;
    const meterW = 300;
    context.fillStyle = 'rgba(43,26,18,0.72)';
    roundRect(context, meterX - 8, meterY - 8, meterW + 16, 40, 10);
    context.fill();
    text('FARMER', meterX, meterY + 2, 18, PALETTE.hud, 'left', 'bold');
    const frac = Math.max(0, Math.min(1, state.farmer.gap / 24));
    context.fillStyle = 'rgba(255,255,255,0.25)';
    context.fillRect(meterX + 92, meterY + 6, meterW - 92, 12);
    context.fillStyle = state.farmer.gap <= 4 ? PALETTE.danger : state.farmer.gap <= 9 ? PALETTE.gold : PALETTE.safe;
    context.fillRect(meterX + 92, meterY + 6, (meterW - 92) * frac, 12);
    if (state.farmer.gap <= 4) {
      const blink = Math.floor(performance.now() / 250) % 2 === 0;
      if (blink) text('SPOTTED! RUN!', 360, 80, 26, PALETTE.danger, 'left', 'bold');
    }
    // Corn streak.
    if (state.cornStreak >= 2) {
      text(`CORN x${Math.min(4, state.cornStreak)} COMBO`, FIELD.width - 28, 80, 22, PALETTE.gold, 'right', 'bold');
    }
    // Stage banner.
    if (state.bannerTimer > 0) {
      context.globalAlpha = Math.min(1, state.bannerTimer);
      text(state.banner, FIELD.width / 2, 150, 44, PALETTE.hud, 'center', 'bold');
      context.globalAlpha = 1;
    }
    // Dash / hide hints at the bottom.
    context.textBaseline = 'alphabetic';
    text('SHIFT dash   •   DOWN hide in hay   •   SPACE flap   •   P pause   •   M mute', FIELD.width / 2, FIELD.height - 12, 16, 'rgba(255,243,214,0.85)', 'center');
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(43,26,18,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, PANEL.width, height, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 4;
    roundRect(context, x, y, PANEL.width, height, 18);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 74, 46, accent || PALETTE.ink, 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.accent, 'center', 'bold');
  }

  function draw(state, screen, best, t, buttons) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSky(state, t);
    if (screen === SCREEN_TITLE || screen === SCREEN_HELP) {
      // A lively title backdrop: turkey mid-run, farmer in pursuit.
      drawWorld(state, t);
      if (screen === SCREEN_TITLE) {
        drawPanel(
          "Gobble's Great Escape",
          [
            'Thanksgiving is coming — and you are the main course.',
            'Outrun Farmer Bram from the farmyard, through the barn,',
            'past the oven and the carving knives, to the Wildwood.',
            '',
            `Best escape: ${Math.floor(best)} pts`,
          ],
          'Press SPACE or click START to run',
        );
        drawButton(buttons.start);
        drawButton(buttons.help);
      } else {
        drawPanel(
          'How to play',
          [
            '← → or A D — speed up / slow down',
            'SPACE / ↑ / click — jump, again in mid-air to flap',
            'SHIFT — dash (a short burst of speed)',
            '↓ near a hay bale — hide while the farmer searches',
            'Grab corn for points and to shake the farmer off.',
            'Jump the fences, the oven and the swinging knives.',
            'Reach 900 m to escape. 3 lives — do not get caught!',
          ],
          'Press SPACE or click BACK to go back',
        );
        drawButton(buttons.back);
      }
      return;
    }
    drawWorld(state, t);
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits. The oven stays hot.'], 'Press P or click to carry on');
    } else if (screen === SCREEN_OVER) {
      drawPanel(
        'Caught for Dinner!',
        [
          `Farmer Bram got you at ${Math.floor(state.distance)} m.`,
          `Score ${Math.floor(state.score)}  •  Best ${Math.floor(best)}`,
          `Corn grabbed: ${state.cornCount}  •  Near misses: ${state.nearMiss}`,
        ],
        'Press SPACE or click PLAY AGAIN',
        PALETTE.danger,
      );
      drawButton(buttons.again);
    } else if (screen === SCREEN_ESCAPED) {
      drawPanel(
        'ESCAPED!',
        [
          `${state.grade} — you made the Wildwood!`,
          `Score ${Math.floor(state.score)}  •  Best ${Math.floor(best)}`,
          `Corn grabbed: ${state.cornCount}  •  Time ${Math.floor(state.elapsed)} s`,
        ],
        'Press SPACE or click RUN AGAIN',
        PALETTE.safe,
      );
      drawButton(buttons.again);
    }
  }

  function drawButton(button) {
    if (!button) return;
    context.fillStyle = PALETTE.accent;
    roundRect(context, button.x, button.y, button.width, button.height, 12);
    context.fill();
    context.textBaseline = 'alphabetic';
    text(button.label, button.x + button.width / 2, button.y + button.height / 2 + 8, 24, '#fff3d6', 'center', 'bold');
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    setShake(x, y) {
      shakeX = x;
      shakeY = y;
    },
    /** Logical-field coordinates of a canvas pixel point. */
    toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - view.x / (window.devicePixelRatio || 1)) / view.scale,
        y: (clientY - rect.top - view.y / (window.devicePixelRatio || 1)) / view.scale,
      };
    },
  };
}

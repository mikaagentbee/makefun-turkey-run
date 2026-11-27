// Particles, floating score text and screen shake. One fixed pool, allocated
// at boot; nothing here allocates during play.
export function createParticles(capacity) {
  const parts = [];
  for (let i = 0; i < capacity; i += 1) {
    parts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 4, color: '#ffffff', gravity: 0 });
  }
  const floats = [];
  for (let i = 0; i < 24; i += 1) {
    floats.push({ active: false, x: 0, y: 0, life: 0, text: '', color: '#ffffff' });
  }
  let trauma = 0;

  function spawn(x, y, vx, vy, life, size, color, gravity) {
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.life = life;
      p.max = life;
      p.size = size;
      p.color = color;
      p.gravity = gravity;
      return;
    }
  }

  return {
    burst(x, y, color, count, speed) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random() * 0.8);
        spawn(x, y, Math.cos(a) * s, Math.sin(a) * s - 60, 0.5 + Math.random() * 0.5, 3 + Math.random() * 5, color, 500);
      }
    },
    feathers(x, y) {
      this.burst(x, y, '#8a5a2e', 16, 260);
      this.burst(x, y, '#e8a33c', 8, 200);
    },
    dust(x, y) {
      spawn(x, y, -40 - Math.random() * 60, -20 - Math.random() * 30, 0.4, 4 + Math.random() * 4, '#c9a06a', -40);
    },
    sparkle(x, y) {
      this.burst(x, y, '#f2b01e', 8, 140);
    },
    confetti(x, y) {
      const colors = ['#d94f2b', '#f2b01e', '#5d8a3c', '#e8a33c', '#3d5a80'];
      for (let i = 0; i < 40; i += 1) {
        spawn(x, y, (Math.random() - 0.5) * 520, -120 - Math.random() * 320, 1 + Math.random(), 5, colors[i % colors.length], 700);
      }
    },
    floatText(x, y, text, color) {
      for (let i = 0; i < floats.length; i += 1) {
        const f = floats[i];
        if (f.active) continue;
        f.active = true;
        f.x = x;
        f.y = y;
        f.life = 1;
        f.text = text;
        f.color = color;
        return;
      }
    },
    shake(amount) {
      trauma = Math.min(1, trauma + amount);
    },
    step(dt) {
      trauma = Math.max(0, trauma - dt * 1.6);
      for (const p of parts) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (const f of floats) {
        if (!f.active) continue;
        f.life -= dt * 0.9;
        f.y -= 42 * dt;
        if (f.life <= 0) f.active = false;
      }
    },
    /** Current shake offset in pixels; call once per frame. */
    offset() {
      const s = trauma * trauma * 14;
      return { x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s };
    },
    draw(context) {
      for (const p of parts) {
        if (!p.active) continue;
        context.globalAlpha = Math.max(0, p.life / p.max);
        context.fillStyle = p.color;
        context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      context.globalAlpha = 1;
      context.textAlign = 'center';
      context.textBaseline = 'alphabetic';
      for (const f of floats) {
        if (!f.active) continue;
        context.globalAlpha = Math.max(0, f.life);
        context.font = 'bold 22px "Trebuchet MS", sans-serif';
        context.fillStyle = f.color;
        context.fillText(f.text, f.x, f.y);
      }
      context.globalAlpha = 1;
    },
  };
}

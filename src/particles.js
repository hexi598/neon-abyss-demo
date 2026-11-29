export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.texts = [];
    this.ghosts = [];
  }

  clear() {
    this.particles = [];
    this.rings = [];
    this.texts = [];
    this.ghosts = [];
  }

  burst(x, y, color, count = 14, speed = 260, size = 4, life = 0.45, gravity = 320) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.25 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (gravity > 0 ? 40 : 0),
        size: size * (0.5 + Math.random() * 0.9),
        color,
        life: life * (0.6 + Math.random() * 0.6),
        maxLife: life,
        gravity,
      });
    }
  }

  directionalSparks(x, y, angle, color, count = 7, speed = 340) {
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * 0.8;
      const s = speed * (0.4 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: 2.5 + Math.random() * 2.5,
        color,
        life: 0.22 + Math.random() * 0.18,
        maxLife: 0.4,
        gravity: 220,
      });
    }
  }

  ring(x, y, maxRadius, color, duration = 0.35, lineWidth = 4) {
    this.rings.push({
      x,
      y,
      r: 8,
      maxR: maxRadius,
      color,
      life: duration,
      maxLife: duration,
      lineWidth,
    });
  }

  floatingText(x, y, text, color = '#ffffff', size = 16) {
    this.texts.push({
      x: x + (Math.random() - 0.5) * 18,
      y,
      vy: -55,
      text,
      color,
      size,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  ghost(x, y, w, h, color) {
    this.ghosts.push({
      x,
      y,
      w,
      h,
      color,
      life: 0.22,
      maxLife: 0.22,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxR - 8) * (1 - Math.pow(1 - t, 3));
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.94;
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.ghosts.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    // Ghosts
    for (const g of this.ghosts) {
      const alpha = (g.life / g.maxLife) * 0.45;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g.color;
      ctx.shadowColor = g.color;
      ctx.shadowBlur = 12;
      ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.restore();
    }

    // Rings
    for (const r of this.rings) {
      const alpha = r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * alpha;
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      ctx.restore();
    }

    // Floating texts
    for (const t of this.texts) {
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${t.size}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = t.color;
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 10;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
}

import { ROOM_BOTTOM } from './constants.js';

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.texts = [];
    this.ghosts = [];
    this.bolts = [];
    this.casings = [];
  }

  clear() {
    this.particles = [];
    this.rings = [];
    this.texts = [];
    this.ghosts = [];
    this.bolts = [];
    this.casings = [];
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

  casing(x, y, facing, color = '#ffd60a') {
    this.casings.push({
      x,
      y,
      vx: -facing * (60 + Math.random() * 90),
      vy: -(120 + Math.random() * 110),
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 18,
      color,
      life: 1.1,
      maxLife: 1.1,
    });
  }

  lightning(x1, y1, x2, y2, color = '#00f5ff', duration = 0.16, width = 2.5) {
    const segs = 6;
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 24,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 24,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.bolts.push({
      pts,
      color,
      width,
      life: duration,
      maxLife: duration,
    });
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
      vy: -62,
      text,
      color,
      size,
      life: 0.8,
      maxLife: 0.8,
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

  update(dt, floorY = ROOM_BOTTOM) {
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

    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.casings.splice(i, 1);
        continue;
      }
      c.vy += 900 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      if (c.y > floorY - 3) {
        c.y = floorY - 3;
        c.vy = -c.vy * 0.42;
        c.vx *= 0.7;
        c.vrot *= 0.6;
      }
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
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
      this.ghosts[i].life -= dt;
      if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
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

    // Shell casings
    for (const c of this.casings) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (c.life / c.maxLife) * 2);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-3, -1.5, 6, 3);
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
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Lightning bolts
    for (const b of this.bolts) {
      const alpha = b.life / b.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      b.pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, b.width * 0.45);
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

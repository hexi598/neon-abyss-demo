import {
  CANVAS_W,
  CANVAS_H,
  ROOM_LEFT,
  ROOM_RIGHT,
  ROOM_TOP,
  ROOM_BOTTOM,
  PHYSICS,
  COLORS,
  ROOM_TYPES,
  DIRS,
} from './constants.js';
import { audio } from './audio.js';
import { WEAPONS, pickRandomPetType, pickRandomRelic } from './items.js';
import { ParticleSystem } from './particles.js';
import { generateFloor } from './dungeon.js';
import { createEnemy, createBoss, updateEnemy } from './enemies.js';
import { getDoorRect } from './renderer.js';

export class NeonAbyssGame {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.particles = new ParticleSystem();
    this.keys = new Set();
    this.mouse = { x: CANVAS_W * 0.65, y: CANVAS_H * 0.5, down: false };
    this.time = 0;
    this.hitstop = 0;
    this.shake = { mag: 0 };
    this.transitionAlpha = 0;
    this.state = 'title'; // title | playing | paused | gameover

    this.resetRun();
  }

  resetRun() {
    this.time = 0;
    this.hitstop = 0;
    this.shake = { mag: 0 };
    this.transitionAlpha = 0.6;
    this.particles.clear();

    this.stats = {
      kills: 0,
      roomsCleared: 0,
      floorsCleared: 0,
      eggsHatched: 0,
    };

    this.player = {
      x: CANVAS_W / 2 - 15,
      y: ROOM_BOTTOM - 46,
      w: 30,
      h: 44,
      vx: 0,
      vy: 0,
      hp: 6,
      maxHp: 6,
      shield: 2,
      coins: 12,
      bombs: 3,
      keys: 1,
      grounded: false,
      coyote: 0,
      jumpBuffer: 0,
      jumpsLeft: 2,
      dropTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: 1,
      invuln: 0,
      fireCooldown: 0,
      muzzleFlash: 0,
      weapons: [WEAPONS[0], WEAPONS[1]],
      weaponIndex: 0,
      get weapon() {
        return this.weapons[this.weaponIndex];
      },
      relics: [],
      eggs: [],
      pets: [],
      trailHistory: [],
      mods: {
        bonusPellets: 0,
        maxJumps: 2,
        speedMult: 1,
        bonusBounces: 0,
        bonusHoming: 0,
        damageMult: 1,
        bulletSizeMult: 1,
        fireRateMult: 1,
        explosive: 0,
      },
    };

    this.bullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.doorCooldown = 0;

    this.loadFloor(1);
    this.callbacks.onHudDirty();
  }

  loadFloor(floorNum) {
    const ownedIds = this.player.relics.map((r) => r.id);
    this.floor = generateFloor(floorNum, ownedIds);
    this.room = this.floor.rooms.get(this.floor.startId);
    this.room.visited = true;
    this.player.x = CANVAS_W / 2 - this.player.w / 2;
    this.player.y = 410 - this.player.h - 2;
    this.player.vx = 0;
    this.player.vy = 0;
    this.doorCooldown = 0.45;
    this.bullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.particles.clear();
    this.transitionAlpha = 0.85;
    this.callbacks.onToast(`深渊第 ${floorNum} 层`, '探索房间、收集道具并击败深渊首领！');
    this.callbacks.onHudDirty();
  }

  startGame() {
    audio.unlock();
    this.resetRun();
    this.state = 'playing';
    this.callbacks.onStateChange(this.state);
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.callbacks.onStateChange(this.state);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.callbacks.onStateChange(this.state);
    }
  }

  onKeyDown(code) {
    audio.unlock();
    if (code === 'Escape' && (this.state === 'playing' || this.state === 'paused')) {
      this.togglePause();
      return;
    }
    if (code === 'KeyR' && (this.state === 'gameover' || this.state === 'playing')) {
      this.startGame();
      return;
    }
    if (this.state !== 'playing') return;

    if (!this.keys.has(code)) {
      if (code === 'KeyW' || code === 'Space' || code === 'ArrowUp') {
        this.player.jumpBuffer = 0.13;
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        this.player.dropTimer = 0.22;
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        this.tryDash();
      } else if (code === 'KeyQ') {
        this.switchWeapon(-1);
      } else if (code === 'KeyE') {
        if (!this.tryBuyNearestShopItem()) {
          this.switchWeapon(1);
        }
      } else if (code === 'KeyG' || code === 'KeyF') {
        this.throwBomb();
      } else if (code.startsWith('Digit')) {
        const idx = Number(code.slice(5)) - 1;
        if (idx >= 0 && idx < this.player.weapons.length) {
          this.player.weaponIndex = idx;
          this.callbacks.onHudDirty();
        }
      }
    }
    this.keys.add(code);
  }

  onKeyUp(code) {
    this.keys.delete(code);
  }

  switchWeapon(dir) {
    const len = this.player.weapons.length;
    if (len <= 1) return;
    this.player.weaponIndex = (this.player.weaponIndex + dir + len) % len;
    this.particles.floatingText(
      this.player.x + this.player.w / 2,
      this.player.y - 12,
      this.player.weapon.name,
      this.player.weapon.color,
      14
    );
    this.callbacks.onHudDirty();
  }

  tryDash() {
    const p = this.player;
    if (p.dashCooldown > 0 || p.dashTimer > 0) return;
    let dir = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dir -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dir += 1;
    if (dir === 0) {
      dir = this.mouse.x >= p.x + p.w / 2 ? 1 : -1;
    }
    p.dashDir = dir;
    p.dashTimer = PHYSICS.DASH_DURATION;
    p.dashCooldown = PHYSICS.DASH_COOLDOWN;
    p.invuln = Math.max(p.invuln, PHYSICS.DASH_DURATION + 0.08);
    p.vy = 0;
    audio.playDash();
    this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, COLORS.cyan, 10, 220, 3, 0.25, 0);
  }

  throwBomb() {
    const p = this.player;
    if (p.bombs <= 0) return;
    p.bombs--;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const ang = Math.atan2(this.mouse.y - cy, this.mouse.x - cx);
    this.bombs.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * 460 + p.vx * 0.25,
      vy: Math.sin(ang) * 460 - 140,
      fuse: 1.15,
    });
    this.callbacks.onHudDirty();
  }

  teleportToRoom(targetRoom) {
    if (this.state !== 'playing') return;
    if (!targetRoom || !targetRoom.visited || !targetRoom.cleared || this.room.locked) return;
    if (targetRoom.id === this.room.id) return;

    this.room = targetRoom;
    this.bullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.player.x = CANVAS_W / 2 - 150;
    this.player.y = ROOM_BOTTOM - this.player.h - 4;
    this.player.vx = 0;
    this.player.vy = 0;
    this.doorCooldown = 0.45;
    this.transitionAlpha = 0.65;
    audio.playPortal();
    this.particles.ring(this.player.x + 15, this.player.y + 22, 70, COLORS.cyan, 0.35, 4);
    this.callbacks.onHudDirty();
  }

  update(dt) {
    if (this.state !== 'playing') return;

    this.time += dt;
    if (this.transitionAlpha > 0) {
      this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 2.8);
    }
    if (this.shake.mag > 0) {
      this.shake.mag = Math.max(0, this.shake.mag - dt * 26);
    }
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      return;
    }

    if (this.doorCooldown > 0) this.doorCooldown -= dt;

    this.updatePlayer(dt);
    this.updateEggsAndPets(dt);
    this.updateBullets(dt);
    this.updateEnemyBullets(dt);
    this.updateBombs(dt);
    this.updateEnemies(dt);
    this.updatePickupsAndInteractables(dt);
    this.checkDoors();
    this.particles.update(dt);
  }

  updatePlayer(dt) {
    const p = this.player;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
    if (p.dropTimer > 0) p.dropTimer = Math.max(0, p.dropTimer - dt);
    if (p.jumpBuffer > 0) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    if (p.coyote > 0) p.coyote = Math.max(0, p.coyote - dt);

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDir * PHYSICS.DASH_SPEED;
      p.vy = 0;
      if (Math.random() < 0.7) {
        this.particles.ghost(p.x, p.y, p.w, p.h, COLORS.cyan);
      }
    } else {
      let move = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move += 1;

      const maxSpd = PHYSICS.BASE_SPEED * p.mods.speedMult;
      if (move !== 0) {
        p.vx += move * PHYSICS.MOVE_ACCEL * dt;
        if (Math.abs(p.vx) > maxSpd) p.vx = Math.sign(p.vx) * maxSpd;
      } else {
        const dec = PHYSICS.MOVE_FRICTION * dt;
        if (Math.abs(p.vx) <= dec) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * dec;
      }

      p.vy = Math.min(PHYSICS.MAX_FALL, p.vy + PHYSICS.GRAVITY * dt);

      // Jump / Multi-Jump with coyote & buffer
      if (p.jumpBuffer > 0) {
        if (p.coyote > 0) {
          p.vy = PHYSICS.JUMP_VEL;
          p.grounded = false;
          p.coyote = 0;
          p.jumpBuffer = 0;
          p.jumpsLeft = p.mods.maxJumps - 1;
          audio.playJump(false);
          this.particles.burst(p.x + p.w / 2, p.y + p.h, COLORS.cyan, 6, 120, 3, 0.22);
        } else if (p.jumpsLeft > 0) {
          p.vy = PHYSICS.JUMP_VEL * 0.92;
          p.jumpsLeft--;
          p.jumpBuffer = 0;
          audio.playJump(true);
          this.particles.ring(p.x + p.w / 2, p.y + p.h, 30, COLORS.pink, 0.22, 3);
        }
      }
    }

    // Horizontal move
    p.x += p.vx * dt;
    if (p.x < ROOM_LEFT) {
      p.x = ROOM_LEFT;
      p.vx = 0;
    }
    if (p.x + p.w > ROOM_RIGHT) {
      p.x = ROOM_RIGHT - p.w;
      p.vx = 0;
    }

    // Vertical move + One-way platforms
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.grounded = false;

    if (p.vy >= 0 && p.dropTimer <= 0) {
      for (const plat of this.room.platforms) {
        if (
          p.x + p.w > plat.x + 4 &&
          p.x < plat.x + plat.w - 4 &&
          prevBottom <= plat.y + 10 &&
          p.y + p.h >= plat.y
        ) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.coyote = 0.1;
          p.jumpsLeft = p.mods.maxJumps;
        }
      }
    }

    if (p.y + p.h >= ROOM_BOTTOM) {
      p.y = ROOM_BOTTOM - p.h;
      p.vy = 0;
      p.grounded = true;
      p.coyote = 0.1;
      p.jumpsLeft = p.mods.maxJumps;
    }
    if (p.y < ROOM_TOP) {
      p.y = ROOM_TOP;
      p.vy = 0;
    }

    // Record trail for trailing eggs
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const last = p.trailHistory[0];
    if (!last || Math.hypot(cx - last.x, cy - last.y) > 8) {
      p.trailHistory.unshift({ x: cx, y: cy });
      if (p.trailHistory.length > 80) p.trailHistory.pop();
    }

    // Shooting
    if (this.mouse.down && p.fireCooldown <= 0) {
      this.firePlayerWeapon();
    }
  }

  firePlayerWeapon() {
    const p = this.player;
    const w = p.weapon;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2 + 2;
    const baseAngle = Math.atan2(this.mouse.y - cy, this.mouse.x - cx);

    const totalPellets = w.pellets + p.mods.bonusPellets;
    const spreadArc = Math.max(w.spread, totalPellets > 1 ? 0.14 + totalPellets * 0.045 : w.spread);

    for (let i = 0; i < totalPellets; i++) {
      let offset = 0;
      if (totalPellets > 1) {
        offset = ((i / (totalPellets - 1)) - 0.5) * spreadArc + (Math.random() - 0.5) * 0.03;
      } else {
        offset = (Math.random() - 0.5) * w.spread;
      }
      const ang = baseAngle + offset;
      const spd = w.bulletSpeed * (0.96 + Math.random() * 0.08);
      this.bullets.push({
        x: cx + Math.cos(ang) * 22,
        y: cy + Math.sin(ang) * 22,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: w.bulletRadius * p.mods.bulletSizeMult,
        damage: Math.round(w.damage * p.mods.damageMult),
        color: w.color,
        pierce: w.pierce,
        bounces: w.bounces + p.mods.bonusBounces,
        homing: w.homing + p.mods.bonusHoming,
        explosive: p.mods.explosive,
        life: 1.65,
        hitSet: new Set(),
      });
    }

    p.fireCooldown = Math.max(0.06, w.fireRate * p.mods.fireRateMult);
    p.muzzleFlash = 0.06;
    p.vx -= Math.cos(baseAngle) * w.recoil * 0.25;
    this.shake.mag = Math.max(this.shake.mag, w.id === 'scatter' ? 4.5 : 2.2);
    audio.playShoot(w.id);
    this.particles.directionalSparks(cx + Math.cos(baseAngle) * 24, cy + Math.sin(baseAngle) * 24, baseAngle, w.color, 4, 240);
  }

  updateEggsAndPets(dt) {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;

    // Trailing Eggs follow trailHistory smoothly
    p.eggs.forEach((egg, idx) => {
      const target = p.trailHistory[Math.min(p.trailHistory.length - 1, (idx + 1) * 5)] || { x: pcx - 24, y: pcy };
      egg.x += (target.x - egg.x) * Math.min(1, dt * 8);
      egg.y += (target.y - egg.y) * Math.min(1, dt * 8);
    });

    // Orbiting Hatched Pets
    p.pets.forEach((pet, idx) => {
      const orbitAng = this.time * 2.3 + (Math.PI * 2 * idx) / Math.max(1, p.pets.length);
      const tx = pcx + Math.cos(orbitAng) * 52;
      const ty = pcy - 10 + Math.sin(orbitAng) * 40;
      pet.x += (tx - pet.x) * Math.min(1, dt * 10);
      pet.y += (ty - pet.y) * Math.min(1, dt * 10);

      if (pet.type.id === 'laser_drone' || pet.type.id === 'bomb_buddy') {
        pet.cooldown -= dt;
        if (pet.cooldown <= 0 && this.room.enemies.length > 0) {
          const target = this.findNearestEnemy(pet.x, pet.y);
          if (target) {
            const ang = Math.atan2(target.y + target.h / 2 - pet.y, target.x + target.w / 2 - pet.x);
            const isBomb = pet.type.id === 'bomb_buddy';
            this.bullets.push({
              x: pet.x,
              y: pet.y,
              vx: Math.cos(ang) * (isBomb ? 460 : 680),
              vy: Math.sin(ang) * (isBomb ? 460 : 680),
              r: isBomb ? 6 : 4,
              damage: isBomb ? 20 : 9,
              color: pet.type.color,
              pierce: 0,
              bounces: 0,
              homing: isBomb ? 3 : 0,
              explosive: isBomb ? 1 : 0,
              life: 1.5,
              hitSet: new Set(),
            });
            pet.cooldown = pet.type.cooldown;
          }
        }
      }
    });
  }

  updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Homing steering
      if (b.homing > 0 && this.room.enemies.length > 0) {
        const target = this.findNearestEnemy(b.x, b.y, b.hitSet);
        if (target) {
          const tx = target.x + target.w / 2;
          const ty = target.y + target.h / 2;
          const desired = Math.atan2(ty - b.y, tx - b.x);
          const speed = Math.hypot(b.vx, b.vy);
          let current = Math.atan2(b.vy, b.vx);
          let diff = desired - current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          current += Math.max(-b.homing * dt, Math.min(b.homing * dt, diff));
          b.vx = Math.cos(current) * speed;
          b.vy = Math.sin(current) * speed;
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Wall bounce / destroy
      let hitWall = false;
      if (b.x - b.r < ROOM_LEFT || b.x + b.r > ROOM_RIGHT) {
        if (b.bounces > 0) {
          b.vx = -b.vx;
          b.x = Math.max(ROOM_LEFT + b.r, Math.min(ROOM_RIGHT - b.r, b.x));
          b.bounces--;
          this.particles.burst(b.x, b.y, b.color, 4, 120, 2.5, 0.2, 0);
        } else {
          hitWall = true;
        }
      }
      if (b.y - b.r < ROOM_TOP || b.y + b.r > ROOM_BOTTOM) {
        if (b.bounces > 0) {
          b.vy = -b.vy;
          b.y = Math.max(ROOM_TOP + b.r, Math.min(ROOM_BOTTOM - b.r, b.y));
          b.bounces--;
          this.particles.burst(b.x, b.y, b.color, 4, 120, 2.5, 0.2, 0);
        } else {
          hitWall = true;
        }
      }
      if (hitWall) {
        if (b.explosive > 0) this.triggerMiniExplosion(b.x, b.y, b.damage * 0.7, b.color);
        this.particles.burst(b.x, b.y, b.color, 5, 140, 2.5, 0.22, 0);
        this.bullets.splice(i, 1);
        continue;
      }

      // Hit Crates
      let consumed = false;
      for (let ci = this.room.crates.length - 1; ci >= 0; ci--) {
        const c = this.room.crates[ci];
        if (circleRectHit(b.x, b.y, b.r, c.x, c.y, c.w, c.h)) {
          c.hp -= b.damage;
          c.flash = 0.08;
          audio.playHit();
          this.particles.burst(b.x, b.y, COLORS.gold, 5, 150, 3, 0.25);
          if (c.hp <= 0) {
            this.breakCrate(ci);
          }
          consumed = true;
          break;
        }
      }
      if (consumed) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Hit Enemies
      for (let ei = this.room.enemies.length - 1; ei >= 0; ei--) {
        const e = this.room.enemies[ei];
        if (b.hitSet.has(e)) continue;
        if (circleRectHit(b.x, b.y, b.r, e.x, e.y, e.w, e.h)) {
          b.hitSet.add(e);
          this.damageEnemy(e, ei, b.damage, b.x, b.y, b.color);
          if (b.explosive > 0) {
            this.triggerMiniExplosion(b.x, b.y, Math.round(b.damage * 0.75), COLORS.orange);
          }
          if (b.pierce > 0) {
            b.pierce--;
          } else {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        this.bullets.splice(i, 1);
      }
    }
  }

  triggerMiniExplosion(x, y, damage, color) {
    const radius = 78;
    this.particles.ring(x, y, radius, color, 0.26, 4);
    this.particles.burst(x, y, color, 10, 220, 3.5, 0.32);
    for (let ei = this.room.enemies.length - 1; ei >= 0; ei--) {
      const e = this.room.enemies[ei];
      if (Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) <= radius + e.w * 0.4) {
        this.damageEnemy(e, ei, damage, x, y, color);
      }
    }
  }

  updateEnemyBullets(dt) {
    const p = this.player;
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (
        b.life <= 0 ||
        b.x < ROOM_LEFT ||
        b.x > ROOM_RIGHT ||
        b.y < ROOM_TOP ||
        b.y > ROOM_BOTTOM
      ) {
        this.enemyBullets.splice(i, 1);
        continue;
      }

      // Shield Bot interception!
      let blocked = false;
      for (const pet of p.pets) {
        if (pet.type.id === 'shield_bot' && Math.hypot(pet.x - b.x, pet.y - b.y) < 18 + b.r) {
          this.particles.burst(b.x, b.y, COLORS.violet, 6, 150, 3, 0.22, 0);
          blocked = true;
          break;
        }
      }
      if (blocked) {
        this.enemyBullets.splice(i, 1);
        continue;
      }

      // Player Hit
      if (circleRectHit(b.x, b.y, b.r * 0.85, p.x + 4, p.y + 4, p.w - 8, p.h - 8)) {
        this.damagePlayer(1);
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  updateBombs(dt) {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse -= dt;
      b.vy += PHYSICS.GRAVITY * 0.8 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < ROOM_LEFT + 10) {
        b.x = ROOM_LEFT + 10;
        b.vx = -b.vx * 0.6;
      }
      if (b.x > ROOM_RIGHT - 10) {
        b.x = ROOM_RIGHT - 10;
        b.vx = -b.vx * 0.6;
      }
      if (b.y > ROOM_BOTTOM - 10) {
        b.y = ROOM_BOTTOM - 10;
        b.vy = -b.vy * 0.45;
        b.vx *= 0.72;
      }

      if (b.fuse <= 0) {
        this.explodeBomb(b);
        this.bombs.splice(i, 1);
      }
    }
  }

  explodeBomb(b) {
    const radius = 148;
    audio.playExplosion();
    this.shake.mag = Math.max(this.shake.mag, 12);
    this.particles.ring(b.x, b.y, radius, COLORS.pink, 0.38, 6);
    this.particles.burst(b.x, b.y, COLORS.gold, 28, 380, 5, 0.5);
    this.particles.burst(b.x, b.y, COLORS.pink, 20, 310, 4, 0.45);

    for (let ci = this.room.crates.length - 1; ci >= 0; ci--) {
      const c = this.room.crates[ci];
      if (Math.hypot(c.x + c.w / 2 - b.x, c.y + c.h / 2 - b.y) <= radius) {
        this.breakCrate(ci);
      }
    }
    for (let ei = this.room.enemies.length - 1; ei >= 0; ei--) {
      const e = this.room.enemies[ei];
      if (Math.hypot(e.x + e.w / 2 - b.x, e.y + e.h / 2 - b.y) <= radius + e.w * 0.4) {
        this.damageEnemy(e, ei, 95, b.x, b.y, COLORS.gold);
      }
    }
  }

  updateEnemies(dt) {
    const spawnEnemyBullet = (x, y, ang, spd, r, color) => {
      this.enemyBullets.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r,
        color,
        life: 3.4,
      });
    };

    const spawnHelper = (type, x, y) => {
      this.room.enemies.push(createEnemy(type, x, y, this.floor.floorNum));
      this.particles.ring(x + 18, y + 18, 45, COLORS.cyan, 0.3, 3);
    };

    for (const c of this.room.crates) {
      if (c.flash > 0) c.flash = Math.max(0, c.flash - dt);
    }

    for (let i = this.room.enemies.length - 1; i >= 0; i--) {
      const e = this.room.enemies[i];
      updateEnemy(e, dt, this.player, this.room, spawnEnemyBullet, this.particles, spawnHelper);

      // Contact damage
      if (
        rectOverlap(
          this.player.x + 4,
          this.player.y + 4,
          this.player.w - 8,
          this.player.h - 8,
          e.x + 4,
          e.y + 4,
          e.w - 8,
          e.h - 8
        )
      ) {
        this.damagePlayer(e.contactDamage);
      }
    }

    // Sync Boss HUD if boss is present
    const boss = this.room.enemies.find((e) => e.isBoss);
    this.callbacks.onBossUpdate(boss || null);
  }

  damageEnemy(e, index, dmg, hx, hy, color) {
    e.hp -= dmg;
    e.flash = 0.08;
    audio.playHit();
    this.particles.burst(hx, hy, color, 5, 160, 3, 0.22, 0);
    this.particles.floatingText(e.x + e.w / 2, e.y - 4, `${dmg}`, color, e.isBoss ? 18 : 14);

    if (e.hp <= 0) {
      this.room.enemies.splice(index, 1);
      this.stats.kills++;
      audio.playEnemyDeath();
      this.shake.mag = Math.max(this.shake.mag, e.isBoss ? 16 : 5);
      this.hitstop = e.isBoss ? 0.09 : 0.025;

      const cx = e.x + e.w / 2;
      const cy = e.y + e.h / 2;
      this.particles.burst(cx, cy, e.color, e.isBoss ? 48 : 18, e.isBoss ? 440 : 280, e.isBoss ? 6 : 4, 0.55);
      this.particles.ring(cx, cy, e.isBoss ? 180 : 54, e.color, 0.35, e.isBoss ? 6 : 3);

      // Loot drops
      const coinCount = e.isBoss ? 10 : 1 + Math.floor(Math.random() * 2);
      for (let c = 0; c < coinCount; c++) {
        this.spawnPickup(cx, cy, 'coin');
      }
      if (!e.isBoss && Math.random() < 0.16) this.spawnPickup(cx, cy, 'heart');
      if (!e.isBoss && Math.random() < 0.12) this.spawnPickup(cx, cy, 'egg');

      if (e.isBoss) {
        this.onBossDefeated(cx, cy);
      }

      if (this.room.locked && this.room.enemies.length === 0) {
        this.onRoomCleared();
      }
    }
  }

  onBossDefeated(cx, cy) {
    this.stats.floorsCleared++;
    this.enemyBullets = [];
    // Spawn Boss Relic reward + Weapon upgrade + Next Floor Portal
    const relic = pickRandomRelic(this.player.relics.map((r) => r.id));
    this.room.pedestals.push({
      x: CANVAS_W / 2 - 110,
      y: ROOM_BOTTOM - 36,
      kind: 'relic',
      item: relic,
      taken: false,
    });
    this.spawnPickup(cx, cy, 'egg');
    this.spawnPickup(cx, cy, 'shield');
    this.room.portal = { x: CANVAS_W / 2 + 120, y: ROOM_BOTTOM - 58 };
    this.callbacks.onToast('深渊首领已击败！', '拾取战利品并通过传送门进入更深一层！');
    this.callbacks.onBossUpdate(null);
  }

  onRoomCleared() {
    this.room.locked = false;
    this.room.cleared = true;
    this.stats.roomsCleared++;
    audio.playDoorUnlock();

    // Room clear reward in center
    const cx = CANVAS_W / 2;
    const cy = ROOM_BOTTOM - 36;
    const roll = Math.random();
    if (roll < 0.38) this.spawnPickup(cx, cy, 'egg');
    else if (roll < 0.65) this.spawnPickup(cx, cy, 'shield');
    else if (roll < 0.85) this.spawnPickup(cx, cy, 'bomb');
    else this.spawnPickup(cx, cy, 'heart');

    // Healer Wisp passive
    const healers = this.player.pets.filter((pt) => pt.type.id === 'healer_wisp').length;
    if (healers > 0 && Math.random() < 0.55) {
      if (this.player.hp < this.player.maxHp) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
      } else {
        this.player.shield += 1;
      }
      this.particles.floatingText(this.player.x + 15, this.player.y - 16, '精灵治愈 +1', COLORS.lime, 14);
    }

    // Attempt Egg Hatching!
    this.tryHatchEggs();
    this.callbacks.onHudDirty();
  }

  tryHatchEggs() {
    const p = this.player;
    for (let i = p.eggs.length - 1; i >= 0; i--) {
      const egg = p.eggs[i];
      egg.rooms += 1;
      if (egg.rooms >= 2 || Math.random() < 0.65) {
        p.eggs.splice(i, 1);
        const petType = pickRandomPetType();
        p.pets.push({
          type: petType,
          x: egg.x,
          y: egg.y,
          cooldown: 0.4,
        });
        this.stats.eggsHatched++;
        audio.playEggHatch();
        this.particles.ring(egg.x, egg.y, 64, petType.color, 0.4, 4);
        this.particles.burst(egg.x, egg.y, petType.color, 18, 240, 4, 0.45);
        this.callbacks.onToast(`宠物孵化：${petType.name}！`, petType.desc);
      }
    }
  }

  breakCrate(index) {
    const c = this.room.crates[index];
    this.room.crates.splice(index, 1);
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;
    this.particles.burst(cx, cy, COLORS.gold, 12, 220, 4, 0.35);
    const r = Math.random();
    if (r < 0.45) {
      this.spawnPickup(cx, cy, 'coin');
      this.spawnPickup(cx, cy, 'coin');
    } else if (r < 0.65) {
      this.spawnPickup(cx, cy, 'heart');
    } else if (r < 0.8) {
      this.spawnPickup(cx, cy, 'bomb');
    } else if (r < 0.92) {
      this.spawnPickup(cx, cy, 'egg');
    }
  }

  spawnPickup(x, y, type) {
    this.room.pickups.push({
      x,
      y: y - 8,
      vx: (Math.random() - 0.5) * 180,
      vy: -180 - Math.random() * 140,
      type,
      bob: Math.random() * Math.PI * 2,
    });
  }

  damagePlayer(amount) {
    const p = this.player;
    if (p.invuln > 0) return;

    p.invuln = 1.05;
    this.shake.mag = Math.max(this.shake.mag, 10);
    this.hitstop = 0.04;
    audio.playHurt();
    this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, COLORS.pink, 16, 260, 4, 0.38);

    if (p.shield > 0) {
      p.shield = Math.max(0, p.shield - amount);
      this.particles.floatingText(p.x + 15, p.y - 10, '护盾 -1', COLORS.cyan, 15);
    } else {
      p.hp = Math.max(0, p.hp - amount);
      this.particles.floatingText(p.x + 15, p.y - 10, '生命 -1', COLORS.pink, 15);
    }

    this.callbacks.onHudDirty();

    if (p.hp <= 0) {
      this.state = 'gameover';
      this.callbacks.onStateChange(this.state);
    }
  }

  updatePickupsAndInteractables(dt) {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    const hasMagnet = p.pets.some((pt) => pt.type.id === 'magnet_wisp');
    const magnetRange = hasMagnet ? 340 : 95;

    for (let i = this.room.pickups.length - 1; i >= 0; i--) {
      const it = this.room.pickups[i];
      it.vy = Math.min(PHYSICS.MAX_FALL, it.vy + PHYSICS.GRAVITY * 0.75 * dt);
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.vx *= 0.94;

      if (it.x < ROOM_LEFT + 12) it.x = ROOM_LEFT + 12;
      if (it.x > ROOM_RIGHT - 12) it.x = ROOM_RIGHT - 12;
      if (it.y > ROOM_BOTTOM - 16) {
        it.y = ROOM_BOTTOM - 16;
        it.vy = 0;
      }

      const dist = Math.hypot(pcx - it.x, pcy - it.y);
      if (dist < magnetRange) {
        const pull = hasMagnet ? 520 : 280;
        it.x += ((pcx - it.x) / (dist || 1)) * pull * dt;
        it.y += ((pcy - it.y) / (dist || 1)) * pull * dt;
      }

      if (dist < 28) {
        this.collectPickup(it);
        this.room.pickups.splice(i, 1);
      }
    }

    // Pedestals
    for (const ped of this.room.pedestals) {
      if (ped.taken) continue;
      if (Math.hypot(pcx - ped.x, pcy - ped.y) < 42) {
        ped.taken = true;
        this.grantRelic(ped.item);
      }
    }

    // Portal
    if (this.room.portal && Math.hypot(pcx - this.room.portal.x, pcy - this.room.portal.y) < 46) {
      audio.playPortal();
      this.loadFloor(this.floor.floorNum + 1);
    }
  }

  tryBuyNearestShopItem() {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    for (const s of this.room.shopItems) {
      if (s.bought) continue;
      if (Math.hypot(pcx - s.x, pcy - s.y) < 66) {
        if (p.coins < s.price) {
          this.particles.floatingText(s.x, s.y - 30, '金币不足!', COLORS.red, 14);
          return true;
        }
        p.coins -= s.price;
        s.bought = true;
        audio.playPickup('relic');
        if (s.kind === 'heart') {
          p.hp = Math.min(p.maxHp, p.hp + 2);
          this.callbacks.onToast('购买成功：红心补给', '恢复 2 点生命值');
        } else if (s.kind === 'shield') {
          p.shield += 2;
          this.callbacks.onToast('购买成功：全息护盾', '护盾 +2');
        } else if (s.kind === 'egg') {
          this.addEgg(s.x, s.y);
          this.callbacks.onToast('购买成功：神秘宠物蛋', '清理房间后有概率孵化！');
        } else if (s.kind === 'relic') {
          this.grantRelic(s.item);
        } else if (s.kind === 'weapon') {
          this.grantWeapon(s.item);
        }
        this.callbacks.onHudDirty();
        return true;
      }
    }
    return false;
  }

  collectPickup(it) {
    const p = this.player;
    if (it.type === 'coin') {
      p.coins += 2;
      audio.playPickup('coin');
      this.particles.floatingText(it.x, it.y - 10, '+$2', COLORS.gold, 13);
    } else if (it.type === 'heart') {
      if (p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 1);
        this.particles.floatingText(it.x, it.y - 10, '♥ +1', COLORS.pink, 14);
      } else {
        p.coins += 3;
        this.particles.floatingText(it.x, it.y - 10, '+$3', COLORS.gold, 13);
      }
      audio.playPickup('heart');
    } else if (it.type === 'shield') {
      p.shield += 1;
      audio.playPickup('heart');
      this.particles.floatingText(it.x, it.y - 10, '护盾 +1', COLORS.cyan, 14);
    } else if (it.type === 'bomb') {
      p.bombs += 1;
      audio.playPickup('coin');
      this.particles.floatingText(it.x, it.y - 10, '手雷 +1', COLORS.orange, 14);
    } else if (it.type === 'key') {
      p.keys += 1;
      audio.playPickup('coin');
      this.particles.floatingText(it.x, it.y - 10, '钥匙 +1', COLORS.cyan, 14);
    } else if (it.type === 'egg') {
      this.addEgg(it.x, it.y);
      audio.playPickup('egg');
      this.particles.floatingText(it.x, it.y - 10, '获得宠物蛋!', COLORS.lime, 14);
    }
    this.callbacks.onHudDirty();
  }

  addEgg(x, y) {
    const colors = [COLORS.lime, COLORS.cyan, COLORS.pink, COLORS.gold, COLORS.violet];
    this.player.eggs.push({
      x,
      y,
      color: colors[Math.floor(Math.random() * colors.length)],
      phase: Math.random() * Math.PI * 2,
      rooms: 0,
    });
  }

  grantRelic(relic) {
    this.player.relics.push(relic);
    relic.apply(this.player.mods, this.player);
    audio.playPickup('relic');
    this.particles.ring(this.player.x + 15, this.player.y + 22, 95, relic.color, 0.45, 5);
    this.particles.burst(this.player.x + 15, this.player.y + 22, relic.color, 24, 300, 4, 0.45);
    this.callbacks.onToast(`获得道具：${relic.name}`, relic.desc);
    this.callbacks.onHudDirty();
  }

  grantWeapon(weapon) {
    const existsIdx = this.player.weapons.findIndex((w) => w.id === weapon.id);
    if (existsIdx >= 0) {
      this.player.weaponIndex = existsIdx;
      this.player.mods.damageMult *= 1.15;
      this.callbacks.onToast(`武器强化：${weapon.name}`, '重复获取，全武器伤害 +15%！');
    } else {
      this.player.weapons.push(weapon);
      this.player.weaponIndex = this.player.weapons.length - 1;
      this.callbacks.onToast(`解锁武器：${weapon.name}`, weapon.desc);
    }
    this.callbacks.onHudDirty();
  }

  checkDoors() {
    if (this.room.locked || this.doorCooldown > 0) return;
    const p = this.player;

    for (const [dir, targetId] of Object.entries(this.room.doors)) {
      const rect = getDoorRect(dir);
      // Expand trigger zone slightly inside room
      const trigger = {
        x: rect.x - (dir === 'right' ? 14 : 0),
        y: rect.y - (dir === 'down' ? 14 : 0),
        w: rect.w + (dir === 'left' || dir === 'right' ? 14 : 0),
        h: rect.h + (dir === 'up' || dir === 'down' ? 14 : 0),
      };
      if (dir === 'down' && !this.keys.has('KeyS') && !this.keys.has('ArrowDown')) {
        continue;
      }
      if (rectOverlap(p.x, p.y, p.w, p.h, trigger.x, trigger.y, trigger.w, trigger.h)) {
        this.enterRoom(targetId, DIRS[dir].opp);
        return;
      }
    }
  }

  enterRoom(targetId, enteredFromDir) {
    const nextRoom = this.floor.rooms.get(targetId);
    if (!nextRoom) return;

    this.room = nextRoom;
    this.room.visited = true;
    this.bullets = [];
    this.enemyBullets = [];
    this.bombs = [];
    this.doorCooldown = 0.35;
    this.transitionAlpha = 0.55;

    // Position player cleanly opposite to entry door
    const p = this.player;
    const midX = CANVAS_W / 2 - p.w / 2;
    const midY = CANVAS_H / 2 + 40 - p.h / 2;
    if (enteredFromDir === 'left') {
      p.x = ROOM_LEFT + 22;
      p.y = midY;
    } else if (enteredFromDir === 'right') {
      p.x = ROOM_RIGHT - p.w - 22;
      p.y = midY;
    } else if (enteredFromDir === 'up') {
      p.x = midX;
      p.y = ROOM_TOP + 22;
    } else {
      p.x = midX;
      p.y = ROOM_BOTTOM - p.h - 22;
      p.vy = -260;
    }

    // Trigger combat or boss encounter if not cleared
    if (!this.room.cleared) {
      this.room.locked = true;
      if (this.room.type === ROOM_TYPES.BOSS) {
        const boss = createBoss(this.floor.floorNum);
        this.room.enemies = [boss];
        audio.playBossRoar();
        this.shake.mag = 10;
        this.callbacks.onToast(boss.name, '深渊首领降临！小心弹幕与震地波！');
        this.callbacks.onBossUpdate(boss);
      } else {
        this.room.enemies = this.room.enemySpawns.map((s) =>
          createEnemy(s.type, s.x, s.y, this.floor.floorNum)
        );
        for (const e of this.room.enemies) {
          this.particles.ring(e.x + e.w / 2, e.y + e.h / 2, 48, e.color, 0.35, 3);
        }
      }
    } else {
      this.callbacks.onBossUpdate(null);
    }

    this.callbacks.onHudDirty();
  }

  findNearestEnemy(x, y, excludeSet = null) {
    let best = null;
    let bestDist = Infinity;
    for (const e of this.room.enemies) {
      if (excludeSet && excludeSet.has(e)) continue;
      const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }
}

function rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function circleRectHit(cx, cy, r, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

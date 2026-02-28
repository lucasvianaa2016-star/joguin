const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const statsRoot = document.getElementById("stats");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const keys = new Set();

const rand = (min, max) => Math.random() * (max - min) + min;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

class Vector {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }
  add(v) { this.x += v.x; this.y += v.y; return this; }
  scale(s) { this.x *= s; this.y *= s; return this; }
  clone() { return new Vector(this.x, this.y); }
  length() { return Math.hypot(this.x, this.y); }
  normalize() {
    const l = this.length() || 1;
    this.x /= l;
    this.y /= l;
    return this;
  }
}

class Entity {
  constructor(x, y, r) {
    this.pos = new Vector(x, y);
    this.vel = new Vector();
    this.radius = r;
    this.dead = false;
  }
  wrap() {
    if (this.pos.x < -this.radius) this.pos.x = WIDTH + this.radius;
    if (this.pos.x > WIDTH + this.radius) this.pos.x = -this.radius;
    if (this.pos.y < -this.radius) this.pos.y = HEIGHT + this.radius;
    if (this.pos.y > HEIGHT + this.radius) this.pos.y = -this.radius;
  }
  integrate(dt) {
    this.pos.add(this.vel.clone().scale(dt));
    this.wrap();
  }
}

class Player extends Entity {
  constructor() {
    super(WIDTH * 0.5, HEIGHT * 0.5, 14);
    this.angle = -Math.PI / 2;
    this.hp = 100;
    this.energy = 100;
    this.cooldown = 0;
    this.dashCd = 0;
    this.invul = 0;
    this.score = 0;
  }
  update(dt, game) {
    const rotateSpeed = 3.6;
    const thrust = 340;

    if (keys.has("KeyA")) this.angle -= rotateSpeed * dt;
    if (keys.has("KeyD")) this.angle += rotateSpeed * dt;

    if (keys.has("KeyW")) {
      const force = new Vector(Math.cos(this.angle), Math.sin(this.angle)).scale(thrust * dt);
      this.vel.add(force);
      this.energy = clamp(this.energy - 14 * dt, 0, 100);
    } else {
      this.energy = clamp(this.energy + 10 * dt, 0, 100);
    }

    const maxSpeed = 330;
    const speed = this.vel.length();
    if (speed > maxSpeed) this.vel.scale(maxSpeed / speed);
    this.vel.scale(0.992);

    this.cooldown -= dt;
    this.dashCd -= dt;
    this.invul -= dt;

    if (keys.has("Space") && this.cooldown <= 0) {
      this.cooldown = 0.16;
      const muzzle = new Vector(Math.cos(this.angle), Math.sin(this.angle));
      game.projectiles.push(new Projectile(
        this.pos.x + muzzle.x * 20,
        this.pos.y + muzzle.y * 20,
        this.angle,
        620,
        1.4,
        "player"
      ));
    }

    if ((keys.has("ShiftLeft") || keys.has("ShiftRight")) && this.dashCd <= 0 && this.energy >= 30) {
      this.energy -= 30;
      this.dashCd = 2.2;
      this.invul = 0.35;
      const boost = new Vector(Math.cos(this.angle), Math.sin(this.angle)).scale(580);
      this.vel.add(boost);
    }

    super.integrate(dt);
  }
  draw(ctx) {
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.rotate(this.angle);
    const alpha = this.invul > 0 ? 0.55 : 1;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "#59f3ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

class Projectile extends Entity {
  constructor(x, y, angle, speed, ttl, owner) {
    super(x, y, 2.5);
    this.vel = new Vector(Math.cos(angle), Math.sin(angle)).scale(speed);
    this.ttl = ttl;
    this.owner = owner;
  }
  update(dt) {
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
    super.integrate(dt);
  }
  draw(ctx) {
    ctx.fillStyle = this.owner === "player" ? "#f8fdff" : "#ff6e8a";
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

class Asteroid extends Entity {
  constructor(x, y, size = 3) {
    const radiusMap = { 3: 42, 2: 26, 1: 16 };
    super(x, y, radiusMap[size]);
    this.size = size;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 70) + (4 - size) * 22;
    this.vel = new Vector(Math.cos(angle), Math.sin(angle)).scale(speed);
    this.rotation = rand(0, Math.PI * 2);
    this.spin = rand(-1.3, 1.3);
    this.hp = size * 2;
  }
  update(dt) {
    this.rotation += this.spin * dt;
    super.integrate(dt);
  }
  damage() {
    this.hp -= 1;
    if (this.hp <= 0) {
      this.dead = true;
      return true;
    }
    return false;
  }
  draw(ctx) {
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.rotate(this.rotation);
    ctx.strokeStyle = "#93a4c6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    const spikes = 10;
    for (let i = 0; i < spikes; i += 1) {
      const a = (i / spikes) * Math.PI * 2;
      const jitter = i % 2 === 0 ? 0.85 : 1.12;
      const r = this.radius * jitter;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

class Drone extends Entity {
  constructor(x, y, level) {
    super(x, y, 14);
    this.level = level;
    this.hp = 4 + level;
    this.fireCd = rand(0.3, 1.2);
  }
  update(dt, game) {
    const toPlayer = new Vector(game.player.pos.x - this.pos.x, game.player.pos.y - this.pos.y);
    const dist = toPlayer.length();
    toPlayer.normalize();

    const desired = toPlayer.scale(dist > 160 ? 130 : -90);
    this.vel.x += (desired.x - this.vel.x) * 0.9 * dt;
    this.vel.y += (desired.y - this.vel.y) * 0.9 * dt;

    this.fireCd -= dt;
    if (this.fireCd <= 0 && dist < 420) {
      this.fireCd = clamp(1.45 - this.level * 0.08, 0.6, 1.45);
      const angle = Math.atan2(game.player.pos.y - this.pos.y, game.player.pos.x - this.pos.x);
      game.projectiles.push(new Projectile(this.pos.x, this.pos.y, angle, 280 + this.level * 20, 2.4, "enemy"));
    }

    super.integrate(dt);
  }
  damage() {
    this.hp -= 1;
    if (this.hp <= 0) {
      this.dead = true;
      return true;
    }
    return false;
  }
  draw(ctx) {
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.strokeStyle = "#ff9eb0";
    ctx.lineWidth = 2;
    ctx.strokeRect(-12, -8, 24, 16);
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-20, 0);
    ctx.moveTo(12, 0);
    ctx.lineTo(20, 0);
    ctx.stroke();
    ctx.restore();
  }
}

class Game {
  constructor() {
    this.player = new Player();
    this.projectiles = [];
    this.asteroids = [];
    this.drones = [];
    this.particles = [];
    this.level = 1;
    this.elapsed = 0;
    this.paused = false;
    this.gameOver = false;
    this.highscore = 0;
    this.spawnWave(this.level);
  }

  spawnWave(level) {
    for (let i = 0; i < 4 + level; i += 1) {
      let x = rand(0, WIDTH);
      let y = rand(0, HEIGHT);
      if (Math.hypot(x - this.player.pos.x, y - this.player.pos.y) < 180) {
        x = (x + 260) % WIDTH;
        y = (y + 200) % HEIGHT;
      }
      this.asteroids.push(new Asteroid(x, y, 3));
    }
    const dronesCount = Math.floor(level / 2) + 1;
    for (let i = 0; i < dronesCount; i += 1) {
      this.drones.push(new Drone(rand(0, WIDTH), rand(0, HEIGHT), level));
    }
  }

  explode(x, y, amount, color) {
    for (let i = 0; i < amount; i += 1) {
      this.particles.push({
        x,
        y,
        vx: rand(-140, 140),
        vy: rand(-140, 140),
        ttl: rand(0.25, 0.8),
        color,
      });
    }
  }

  reset() {
    this.highscore = Math.max(this.highscore, this.player.score);
    this.player = new Player();
    this.projectiles = [];
    this.asteroids = [];
    this.drones = [];
    this.particles = [];
    this.level = 1;
    this.elapsed = 0;
    this.paused = false;
    this.gameOver = false;
    this.spawnWave(this.level);
  }

  update(dt) {
    if (this.paused || this.gameOver) return;
    this.elapsed += dt;
    this.player.update(dt, this);

    this.projectiles.forEach((p) => p.update(dt));
    this.asteroids.forEach((a) => a.update(dt));
    this.drones.forEach((d) => d.update(dt, this));

    this.particles.forEach((p) => {
      p.ttl -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    });

    this.collisions();

    this.projectiles = this.projectiles.filter((e) => !e.dead);
    this.asteroids = this.asteroids.filter((e) => !e.dead);
    this.drones = this.drones.filter((e) => !e.dead);
    this.particles = this.particles.filter((p) => p.ttl > 0);

    if (this.asteroids.length === 0 && this.drones.length === 0) {
      this.level += 1;
      this.player.hp = clamp(this.player.hp + 8, 0, 100);
      this.spawnWave(this.level);
    }

    if (this.player.hp <= 0) {
      this.gameOver = true;
      this.highscore = Math.max(this.highscore, this.player.score);
    }
  }

  hitPlayer(dmg) {
    if (this.player.invul > 0) return;
    this.player.hp -= dmg;
    this.player.invul = 0.45;
    this.explode(this.player.pos.x, this.player.pos.y, 18, "#ff6e8a");
  }

  collisions() {
    for (const p of this.projectiles) {
      if (p.owner === "player") {
        for (const a of this.asteroids) {
          if (a.dead) continue;
          if (Math.hypot(p.pos.x - a.pos.x, p.pos.y - a.pos.y) < a.radius + p.radius) {
            p.dead = true;
            const destroyed = a.damage();
            if (destroyed) {
              this.player.score += 20 * a.size;
              this.explode(a.pos.x, a.pos.y, 16, "#d4ddf7");
              if (a.size > 1) {
                this.asteroids.push(new Asteroid(a.pos.x + 8, a.pos.y - 5, a.size - 1));
                this.asteroids.push(new Asteroid(a.pos.x - 10, a.pos.y + 6, a.size - 1));
              }
            }
            break;
          }
        }

        for (const d of this.drones) {
          if (d.dead || p.dead) continue;
          if (Math.hypot(p.pos.x - d.pos.x, p.pos.y - d.pos.y) < d.radius + p.radius) {
            p.dead = true;
            const destroyed = d.damage();
            this.explode(p.pos.x, p.pos.y, 7, "#ffb6c4");
            if (destroyed) {
              this.player.score += 140;
              this.explode(d.pos.x, d.pos.y, 25, "#ff6e8a");
            }
          }
        }
      } else {
        if (Math.hypot(p.pos.x - this.player.pos.x, p.pos.y - this.player.pos.y) < this.player.radius + p.radius) {
          p.dead = true;
          this.hitPlayer(8);
        }
      }
    }

    for (const a of this.asteroids) {
      if (a.dead) continue;
      if (Math.hypot(a.pos.x - this.player.pos.x, a.pos.y - this.player.pos.y) < a.radius + this.player.radius) {
        this.hitPlayer(14);
      }
    }

    for (const d of this.drones) {
      if (Math.hypot(d.pos.x - this.player.pos.x, d.pos.y - this.player.pos.y) < d.radius + this.player.radius) {
        this.hitPlayer(10);
      }
    }
  }

  drawBackground() {
    ctx.fillStyle = "#030611";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    for (let i = 0; i < 110; i += 1) {
      const x = (i * 83 + Math.floor(this.elapsed * 9)) % WIDTH;
      const y = (i * 127 + Math.floor(this.elapsed * 13)) % HEIGHT;
      ctx.fillStyle = i % 7 === 0 ? "#30456f" : "#1d2d50";
      ctx.fillRect(x, y, 2, 2);
    }
  }

  render() {
    this.drawBackground();

    this.asteroids.forEach((a) => a.draw(ctx));
    this.drones.forEach((d) => d.draw(ctx));
    this.projectiles.forEach((p) => p.draw(ctx));

    for (const part of this.particles) {
      ctx.globalAlpha = clamp(part.ttl / 0.8, 0, 1);
      ctx.fillStyle = part.color;
      ctx.fillRect(part.x, part.y, 3, 3);
      ctx.globalAlpha = 1;
    }

    this.player.draw(ctx);

    if (this.paused) {
      this.banner("PAUSADO", "Pressione P para continuar");
    }
    if (this.gameOver) {
      this.banner("GAME OVER", "Pressione R para reiniciar");
    }
  }

  banner(title, subtitle) {
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#f4f8ff";
    ctx.textAlign = "center";
    ctx.font = "bold 54px Segoe UI";
    ctx.fillText(title, WIDTH / 2, HEIGHT / 2 - 20);
    ctx.font = "24px Segoe UI";
    ctx.fillText(subtitle, WIDTH / 2, HEIGHT / 2 + 34);
  }

  updateStats() {
    const stats = [
      ["Pontuação", Math.floor(this.player.score)],
      ["Recorde", Math.floor(this.highscore)],
      ["Vida", `${Math.ceil(this.player.hp)}%`],
      ["Energia", `${Math.ceil(this.player.energy)}%`],
      ["Fase", this.level],
      ["Inimigos", this.asteroids.length + this.drones.length],
      ["Tempo", `${this.elapsed.toFixed(1)}s`],
    ];

    statsRoot.innerHTML = stats
      .map(([name, value]) => `<div class="stat"><span>${name}</span><strong>${value}</strong></div>`)
      .join("");
  }
}

const game = new Game();
let last = performance.now();

function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.033);
  last = now;
  game.update(dt);
  game.render();
  game.updateStats();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (e) => {
  if (["KeyW", "KeyA", "KeyD", "Space", "ShiftLeft", "ShiftRight"].includes(e.code)) {
    e.preventDefault();
  }

  if (e.code === "KeyP") game.paused = !game.paused;
  if (e.code === "KeyR" && game.gameOver) game.reset();

  keys.add(e.code);
});

window.addEventListener("keyup", (e) => keys.delete(e.code));

requestAnimationFrame(loop);

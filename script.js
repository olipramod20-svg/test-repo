const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hpEl = document.getElementById('hp');
const aliveEl = document.getElementById('alive');
const killsEl = document.getElementById('kills');
const zoneEl = document.getElementById('zone');
const overlay = document.getElementById('overlay');
const resultTitle = document.getElementById('result-title');
const resultText = document.getElementById('result-text');
const restartBtn = document.getElementById('restart-btn');
const fireBtn = document.getElementById('fire-btn');

const MAP_SIZE = 1600;
const keys = new Set();
const touchDirs = { up: false, down: false, left: false, right: false };
let mouse = { x: 0, y: 0 };
let firing = false;
let gameOver = false;

let player, bots, bullets, medkits, crates, zone, kills;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function init() {
  gameOver = false;
  kills = 0;
  overlay.classList.add('hidden');

  player = { x: MAP_SIZE / 2, y: MAP_SIZE / 2, r: 16, hp: 100, speed: 4.1, angle: 0, cd: 0 };

  zone = { x: MAP_SIZE / 2, y: MAP_SIZE / 2, r: 900, minR: 120, maxR: 900 };

  crates = Array.from({ length: 18 }, () => ({
    x: rand(140, MAP_SIZE - 140),
    y: rand(140, MAP_SIZE - 140),
    w: rand(56, 110),
    h: rand(56, 110),
  }));

  medkits = Array.from({ length: 6 }, () => ({
    x: rand(180, MAP_SIZE - 180),
    y: rand(180, MAP_SIZE - 180),
    r: 12,
  }));

  bots = Array.from({ length: 8 }, () => ({
    x: rand(140, MAP_SIZE - 140),
    y: rand(140, MAP_SIZE - 140),
    r: 16,
    hp: 60,
    speed: rand(1.9, 2.7),
    cd: rand(25, 65),
  }));

  bullets = [];
  updateHud();
}

function updateHud() {
  hpEl.textContent = Math.max(0, Math.round(player.hp));
  aliveEl.textContent = bots.length + (player.hp > 0 ? 1 : 0);
  killsEl.textContent = kills;
  zoneEl.textContent = `${Math.round((zone.r / zone.maxR) * 100)}%`;
}

function shoot(x, y, angle, fromPlayer) {
  bullets.push({
    x: x + Math.cos(angle) * 22,
    y: y + Math.sin(angle) * 22,
    vx: Math.cos(angle) * (fromPlayer ? 11 : 7.5),
    vy: Math.sin(angle) * (fromPlayer ? 11 : 7.5),
    fromPlayer,
    life: 90,
  });
}

function endGame(won) {
  gameOver = true;
  resultTitle.textContent = won ? 'BOOYAH!' : 'ELIMINATED';
  resultTitle.style.color = won ? '#facc15' : '#f87171';
  resultText.textContent = won
    ? `Victory! Total kills: ${kills}`
    : `You were knocked out. Kills: ${kills}`;
  overlay.classList.remove('hidden');
}

function clampEntity(e) {
  e.x = Math.max(e.r, Math.min(MAP_SIZE - e.r, e.x));
  e.y = Math.max(e.r, Math.min(MAP_SIZE - e.r, e.y));
}

function update() {
  if (gameOver) return;

  let dx = 0;
  let dy = 0;
  if (keys.has('w') || keys.has('arrowup') || touchDirs.up) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown') || touchDirs.down) dy += 1;
  if (keys.has('a') || keys.has('arrowleft') || touchDirs.left) dx -= 1;
  if (keys.has('d') || keys.has('arrowright') || touchDirs.right) dx += 1;
  if (dx || dy) {
    const len = Math.hypot(dx, dy);
    player.x += (dx / len) * player.speed;
    player.y += (dy / len) * player.speed;
    clampEntity(player);
  }

  // Aim at nearest bot on touch devices or mouse cursor on PC
  const camX = player.x - canvas.width / 2;
  const camY = player.y - canvas.height / 2;
  if (mouse.x || mouse.y) {
    player.angle = Math.atan2(mouse.y + camY - player.y, mouse.x + camX - player.x);
  }

  if (player.cd > 0) player.cd -= 1;
  if (firing && player.cd <= 0) {
    if (bots.length && !mouse.x && !mouse.y) {
      const nearest = bots.reduce((a, b) => (dist(player, a) < dist(player, b) ? a : b));
      player.angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
    }
    shoot(player.x, player.y, player.angle, true);
    player.cd = 10;
  }

  // Shrink safe zone
  if (zone.r > zone.minR) zone.r -= 0.14;
  if (dist(player, zone) > zone.r) player.hp -= 0.14;

  // Medkits
  medkits = medkits.filter((m) => {
    if (dist(player, m) < player.r + m.r) {
      player.hp = Math.min(100, player.hp + 35);
      return false;
    }
    return true;
  });

  // Bots AI
  for (const bot of bots) {
    const d = dist(bot, player);
    const angle = Math.atan2(player.y - bot.y, player.x - bot.x);
    if (d > 190) {
      bot.x += Math.cos(angle) * bot.speed;
      bot.y += Math.sin(angle) * bot.speed;
    } else if (d < 120) {
      bot.x -= Math.cos(angle) * bot.speed * 0.6;
      bot.y -= Math.sin(angle) * bot.speed * 0.6;
    }
    clampEntity(bot);
    if (dist(bot, zone) > zone.r) bot.hp -= 0.08;
    bot.cd -= 1;
    if (bot.cd <= 0 && d < 460) {
      shoot(bot.x, bot.y, angle + rand(-0.12, 0.12), false);
      bot.cd = rand(50, 95);
    }
  }

  // Bullets
  bullets = bullets.filter((b) => {
    b.x += b.vx;
    b.y += b.vy;
    b.life -= 1;
    if (b.life <= 0 || b.x < 0 || b.y < 0 || b.x > MAP_SIZE || b.y > MAP_SIZE) return false;
    if (b.fromPlayer) {
      for (const bot of bots) {
        if (Math.hypot(b.x - bot.x, b.y - bot.y) < bot.r + 5) {
          bot.hp -= 25;
          return false;
        }
      }
    } else if (Math.hypot(b.x - player.x, b.y - player.y) < player.r + 4) {
      player.hp -= 9;
      return false;
    }
    return true;
  });

  const before = bots.length;
  bots = bots.filter((b) => b.hp > 0);
  kills += before - bots.length;

  updateHud();
  if (player.hp <= 0) endGame(false);
  else if (bots.length === 0) endGame(true);
}

function draw() {
  const camX = player.x - canvas.width / 2;
  const camY = player.y - canvas.height / 2;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-camX, -camY);

  // Arena ground grid
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= MAP_SIZE; i += 80) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, MAP_SIZE); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(MAP_SIZE, i); ctx.stroke();
  }

  // Crates / cover
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#94a3b8';
  for (const c of crates) {
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeRect(c.x, c.y, c.w, c.h);
  }

  // Medkits
  for (const m of medkits) {
    ctx.fillStyle = '#10b981';
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(m.x - 6, m.y - 2, 12, 4);
    ctx.fillRect(m.x - 2, m.y - 6, 4, 12);
  }

  // Safe zone ring
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(zone.x, zone.y, zone.r, 0, Math.PI * 2);
  ctx.stroke();

  // Bots
  for (const bot of bots) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(bot.x, bot.y, bot.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bot.x - 16, bot.y - 26, 32, 5);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(bot.x - 16, bot.y - 26, (bot.hp / 60) * 32, 5);
  }

  // Player
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(0, 0, player.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(8, -4, 16, 8);
  ctx.restore();

  // Bullets
  for (const b of bullets) {
    ctx.fillStyle = b.fromPlayer ? '#facc15' : '#fb7185';
    ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (e) => keys.add(e.key.toLowerCase()));
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
canvas.addEventListener('mousedown', () => { firing = true; });
window.addEventListener('mouseup', () => { firing = false; });

document.querySelectorAll('#pad button').forEach((btn) => {
  const dir = btn.dataset.dir;
  btn.addEventListener('pointerdown', () => { touchDirs[dir] = true; });
  btn.addEventListener('pointerup', () => { touchDirs[dir] = false; });
  btn.addEventListener('pointerleave', () => { touchDirs[dir] = false; });
});
fireBtn.addEventListener('pointerdown', () => { firing = true; });
fireBtn.addEventListener('pointerup', () => { firing = false; });
fireBtn.addEventListener('pointerleave', () => { firing = false; });
restartBtn.addEventListener('click', init);

init();
loop();
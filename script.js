const hpEl = document.getElementById('hp');
const ammoEl = document.getElementById('ammo');
const aliveEl = document.getElementById('alive');
const killsEl = document.getElementById('kills');
const zoneEl = document.getElementById('zone');
const flashEl = document.getElementById('damage-flash');
const startScreen = document.getElementById('start-screen');
const endScreen = document.getElementById('end-screen');
const resultTitle = document.getElementById('result-title');
const resultText = document.getElementById('result-text');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const fireBtn = document.getElementById('fire-btn');
const reloadBtn = document.getElementById('reload-btn');

const MAX_AMMO = 24;
const ARENA_HALF = 75;
const EYE_HEIGHT = 1.7;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87c5ff);
scene.fog = new THREE.Fog(0x87c5ff, 35, 130);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.65));
const sun = new THREE.DirectionalLight(0xfff4d6, 0.9);
sun.position.set(40, 70, 30);
scene.add(sun);

// Ground + subtle grid
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(ARENA_HALF * 2.4, ARENA_HALF * 2.4),
  new THREE.MeshStandardMaterial({ color: 0x4d7c3f, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
scene.add(new THREE.GridHelper(ARENA_HALF * 2, 30, 0x365314, 0x3f6212));

// Safe zone cylinder
const zoneGeo = new THREE.CylinderGeometry(1, 1, 22, 48, 1, true);
const zoneMat = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.32,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
zoneMesh.position.y = 11;
scene.add(zoneMesh);

// First-person 3D rifle attached to camera
const gunGroup = new THREE.Group();
const gunBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.12, 0.14, 0.55),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 })
);
const gunBarrel = new THREE.Mesh(
  new THREE.BoxGeometry(0.05, 0.05, 0.35),
  new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.25 })
);
gunBarrel.position.set(0, 0.02, -0.38);
const muzzleFlash = new THREE.Mesh(
  new THREE.SphereGeometry(0.11, 8, 8),
  new THREE.MeshBasicMaterial({ color: 0xfacc15 })
);
muzzleFlash.position.set(0, 0.02, -0.6);
muzzleFlash.visible = false;
gunGroup.add(gunBody, gunBarrel, muzzleFlash);
gunGroup.position.set(0.28, -0.25, -0.45);
camera.add(gunGroup);
scene.add(camera);

const obstacles = [];
let bots = [];
let medkits = [];
let tracers = [];

const keys = new Set();
const touchDirs = { up: false, down: false, left: false, right: false };
let playing = false;
let firing = false;
let yaw = 0;
let pitch = 0;
let hp = 100;
let ammo = MAX_AMMO;
let reloading = false;
let kills = 0;
let shootCd = 0;
let velY = 0;
let onGround = true;
let zoneR = 78;
const MAX_ZONE = 78;
const MIN_ZONE = 10;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function buildMap() {
  // Crates & small buildings
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x713f12 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d });

  for (let i = 0; i < 22; i++) {
    const x = rand(-ARENA_HALF + 10, ARENA_HALF - 10);
    const z = rand(-ARENA_HALF + 10, ARENA_HALF - 10);
    if (Math.hypot(x, z) < 10) continue;
    const w = rand(3.5, 8);
    const d = rand(3.5, 8);
    const h = rand(2.5, 5.5);
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), i % 3 === 0 ? roofMat : wallMat);
    box.position.set(x, h / 2, z);
    scene.add(box);
    obstacles.push({ x, z, hw: w / 2 + 0.6, hd: d / 2 + 0.6 });
  }

  for (let i = 0; i < 26; i++) {
    const x = rand(-ARENA_HALF + 6, ARENA_HALF - 6);
    const z = rand(-ARENA_HALF + 6, ARENA_HALF - 6);
    if (Math.hypot(x, z) < 9) continue;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 3.2, 8), trunkMat);
    trunk.position.set(x, 1.6, z);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.5, 8), leafMat);
    crown.position.set(x, 5.0, z);
    scene.add(trunk, crown);
    obstacles.push({ x, z, hw: 0.9, hd: 0.9 });
  }
}
buildMap();

function makeBot() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.35, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xdc2626 })
  );
  body.position.y = 0.9;
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.62, 0.62),
    new THREE.MeshStandardMaterial({ color: 0xfca5a5 })
  );
  head.position.y = 1.92;
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.16, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x111827 })
  );
  visor.position.set(0, 1.95, 0.26);
  const hpBar = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })
  );
  hpBar.position.y = 2.6;
  group.add(body, head, visor, hpBar);
  let x = 0, z = 0;
  do {
    x = rand(-55, 55);
    z = rand(-55, 55);
  } while (Math.hypot(x, z) < 18);
  group.position.set(x, 0, z);
  scene.add(group);
  return { group, hpBar, hp: 75, speed: rand(4.0, 5.5), cd: rand(0.9, 1.8) };
}

function makeMedkit() {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.6, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x065f46 })
  );
  m.position.set(rand(-55, 55), 0.55, rand(-55, 55));
  scene.add(m);
  return m;
}

function clearEntities() {
  bots.forEach((b) => scene.remove(b.group));
  medkits.forEach((m) => scene.remove(m));
  tracers.forEach((t) => scene.remove(t.mesh));
  bots = [];
  medkits = [];
  tracers = [];
}

function updateHud() {
  hpEl.textContent = Math.max(0, Math.round(hp));
  ammoEl.textContent = reloading ? 'RLD' : `${ammo}/${MAX_AMMO}`;
  aliveEl.textContent = bots.length + (hp > 0 ? 1 : 0);
  killsEl.textContent = kills;
  zoneEl.textContent = `${Math.round((zoneR / MAX_ZONE) * 100)}%`;
}

function resetGame() {
  clearEntities();
  hp = 100;
  ammo = MAX_AMMO;
  reloading = false;
  kills = 0;
  zoneR = MAX_ZONE;
  yaw = 0;
  pitch = 0;
  velY = 0;
  onGround = true;
  camera.position.set(0, EYE_HEIGHT, 0);
  for (let i = 0; i < 8; i++) bots.push(makeBot());
  for (let i = 0; i < 6; i++) medkits.push(makeMedkit());
  endScreen.classList.add('hidden');
  startScreen.classList.add('hidden');
  playing = true;
  updateHud();
}

function reload() {
  if (reloading || ammo === MAX_AMMO || !playing) return;
  reloading = true;
  updateHud();
  setTimeout(() => {
    ammo = MAX_AMMO;
    reloading = false;
    updateHud();
  }, 900);
}

function addTracer(from, to, color) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const mesh = new THREE.Line(geo, new THREE.LineBasicMaterial({ color }));
  scene.add(mesh);
  tracers.push({ mesh, life: 0.08 });
}

function flashDamage() {
  flashEl.style.opacity = '1';
  setTimeout(() => { flashEl.style.opacity = '0'; }, 100);
}

function fireShot() {
  if (!playing || reloading || shootCd > 0) return;
  if (ammo <= 0) { reload(); return; }
  ammo -= 1;
  shootCd = 0.14;
  muzzleFlash.visible = true;
  gunGroup.position.z = -0.34;
  setTimeout(() => { muzzleFlash.visible = false; }, 45);

  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const origin = camera.position.clone();
  const raycaster = new THREE.Raycaster(origin, dir, 0.2, 120);
  const botMeshes = bots.map((b) => b.group);
  const hits = raycaster.intersectObjects(botMeshes, true);
  let endPoint = origin.clone().addScaledVector(dir, 90);

  if (hits.length > 0) {
    endPoint = hits[0].point;
    let obj = hits[0].object;
    while (obj.parent && !bots.some((b) => b.group === obj)) obj = obj.parent;
    const hitBot = bots.find((b) => b.group === obj);
    if (hitBot) {
      const isHead = hits[0].point.y > 1.6;
      hitBot.hp -= isHead ? 45 : 26;
    }
  }
  const gunWorld = origin.clone().addScaledVector(dir, 0.6);
  addTracer(gunWorld, endPoint, 0xfacc15);
  updateHud();
}

function collides(x, z) {
  if (Math.abs(x) > ARENA_HALF || Math.abs(z) > ARENA_HALF) return true;
  return obstacles.some((o) => Math.abs(x - o.x) < o.hw && Math.abs(z - o.z) < o.hd);
}

function endGame(won) {
  playing = false;
  firing = false;
  if (document.pointerLockElement) document.exitPointerLock();
  resultTitle.textContent = won ? 'BOOYAH!' : 'ELIMINATED';
  resultTitle.style.color = won ? '#facc15' : '#f87171';
  resultText.textContent = won ? `Victory! Total kills: ${kills}` : `Knocked out. Kills: ${kills}`;
  endScreen.classList.remove('hidden');
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (playing) {
    // Smooth weapon recoil recovery
    gunGroup.position.z += (-0.45 - gunGroup.position.z) * Math.min(1, dt * 14);
    if (shootCd > 0) shootCd -= dt;
    if (firing) fireShot();

    // Camera rotation
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;

    // Movement
    let f = 0, s = 0;
    if (keys.has('w') || keys.has('arrowup') || touchDirs.up) f += 1;
    if (keys.has('s') || keys.has('arrowdown') || touchDirs.down) f -= 1;
    if (keys.has('d') || keys.has('arrowright') || touchDirs.right) s += 1;
    if (keys.has('a') || keys.has('arrowleft') || touchDirs.left) s -= 1;
    if (f || s) {
      const len = Math.hypot(f, s);
      f /= len; s /= len;
      const spd = 11 * dt;
      const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const nx = camera.position.x + (forward.x * f + right.x * s) * spd;
      const nz = camera.position.z + (forward.z * f + right.z * s) * spd;
      if (!collides(nx, camera.position.z)) camera.position.x = nx;
      if (!collides(camera.position.x, nz)) camera.position.z = nz;
    }

    // Jump / gravity
    if (!onGround) {
      velY -= 22 * dt;
      camera.position.y += velY * dt;
      if (camera.position.y <= EYE_HEIGHT) {
        camera.position.y = EYE_HEIGHT;
        velY = 0;
        onGround = true;
      }
    }

    // Zone shrink
    if (zoneR > MIN_ZONE) zoneR = Math.max(MIN_ZONE, zoneR - dt * 1.15);
    zoneMesh.scale.set(zoneR, 1, zoneR);
    if (Math.hypot(camera.position.x, camera.position.z) > zoneR) {
      hp -= dt * 7;
    }

    // Medkits
    medkits = medkits.filter((m) => {
      m.rotation.y += dt * 2;
      if (Math.hypot(camera.position.x - m.position.x, camera.position.z - m.position.z) < 2.2) {
        hp = Math.min(100, hp + 35);
        scene.remove(m);
        return false;
      }
      return true;
    });

    // Bots AI
    for (const bot of bots) {
      const dx = camera.position.x - bot.group.position.x;
      const dz = camera.position.z - bot.group.position.z;
      const d = Math.hypot(dx, dz);
      bot.group.lookAt(camera.position.x, 0, camera.position.z);
      bot.hpBar.scale.x = Math.max(0.01, bot.hp / 75);
      bot.hpBar.lookAt(camera.position);
      if (d > 10) {
        const bx = bot.group.position.x + (dx / d) * bot.speed * dt;
        const bz = bot.group.position.z + (dz / d) * bot.speed * dt;
        if (!collides(bx, bz)) {
          bot.group.position.x = bx;
          bot.group.position.z = bz;
        }
      }
      if (Math.hypot(bot.group.position.x, bot.group.position.z) > zoneR) bot.hp -= dt * 4;
      bot.cd -= dt;
      if (bot.cd <= 0 && d < 52) {
        bot.cd = rand(1.1, 2.1);
        const start = bot.group.position.clone().add(new THREE.Vector3(0, 1.5, 0));
        const end = camera.position.clone().add(new THREE.Vector3(rand(-0.5, 0.5), rand(-0.4, 0.2), rand(-0.5, 0.5)));
        addTracer(start, end, 0xfb7185);
        if (Math.random() < 0.42) {
          hp -= 7;
          flashDamage();
        }
      }
    }

    const prevCount = bots.length;
    bots = bots.filter((b) => {
      if (b.hp <= 0) { scene.remove(b.group); return false; }
      return true;
    });
    kills += prevCount - bots.length;

    updateHud();
    if (hp <= 0) endGame(false);
    else if (bots.length === 0) endGame(true);
  }

  tracers = tracers.filter((t) => {
    t.life -= dt;
    if (t.life <= 0) { scene.remove(t.mesh); return false; }
    return true;
  });

  renderer.render(scene, camera);
}
animate();

// Controls
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === 'r') reload();
  if (k === ' ' && onGround && playing) { velY = 8.5; onGround = false; }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

renderer.domElement.addEventListener('mousedown', () => {
  if (!playing) return;
  if (document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock?.();
  }
  firing = true;
});
window.addEventListener('mouseup', () => { firing = false; });
window.addEventListener('mousemove', (e) => {
  if (!playing || document.pointerLockElement !== renderer.domElement) return;
  yaw -= e.movementX * 0.0024;
  pitch = Math.max(-0.9, Math.min(0.9, pitch - e.movementY * 0.0024));
});

// Touch look on mobile
let lastTouch = null;
renderer.domElement.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) lastTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });
renderer.domElement.addEventListener('touchmove', (e) => {
  if (!playing || !lastTouch || e.touches.length !== 1) return;
  const tx = e.touches[0].clientX;
  const ty = e.touches[0].clientY;
  yaw -= (tx - lastTouch.x) * 0.005;
  pitch = Math.max(-0.9, Math.min(0.9, pitch - (ty - lastTouch.y) * 0.004));
  lastTouch = { x: tx, y: ty };
}, { passive: true });
renderer.domElement.addEventListener('touchend', () => { lastTouch = null; });

document.querySelectorAll('#pad button').forEach((btn) => {
  const dir = btn.dataset.dir;
  btn.addEventListener('pointerdown', () => { touchDirs[dir] = true; });
  btn.addEventListener('pointerup', () => { touchDirs[dir] = false; });
  btn.addEventListener('pointerleave', () => { touchDirs[dir] = false; });
});
fireBtn.addEventListener('pointerdown', () => { firing = true; });
fireBtn.addEventListener('pointerup', () => { firing = false; });
fireBtn.addEventListener('pointerleave', () => { firing = false; });
reloadBtn.addEventListener('click', reload);
startBtn.addEventListener('click', () => {
  resetGame();
  renderer.domElement.requestPointerLock?.();
});
restartBtn.addEventListener('click', () => {
  resetGame();
  renderer.domElement.requestPointerLock?.();
});
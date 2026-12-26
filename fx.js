// Upgrade #3: Live Minimap Radar, Gunshot/Kill Sound Effects, and Kill Banner.
// Leaves style.css, script.js, and houses.js completely untouched!

// --- 1. Live Minimap Canvas ---
const mini = document.createElement('canvas');
mini.width = 136;
mini.height = 136;
mini.style.cssText = [
  'position:fixed',
  'top:56px',
  'left:12px',
  'border-radius:50%',
  'border:2px solid rgba(56,189,248,0.75)',
  'background:rgba(15,23,42,0.72)',
  'z-index:11',
  'pointer-events:none',
].join(';');
document.body.appendChild(mini);
const mctx = mini.getContext('2d');

// --- 2. Kill Banner Popup ---
const banner = document.createElement('div');
banner.style.cssText = [
  'position:fixed',
  'top:62px',
  'left:50%',
  'transform:translateX(-50%)',
  'padding:6px 18px',
  'border-radius:999px',
  'background:rgba(250,204,21,0.92)',
  'color:#0f172a',
  'font-weight:800',
  'font-size:14px',
  'opacity:0',
  'transition:opacity 0.18s',
  'z-index:15',
  'pointer-events:none',
].join(';');
document.body.appendChild(banner);

let bannerTimer = null;
function showKillBanner(total) {
  banner.textContent = `ELIMINATION! (${total} kills)`;
  banner.style.opacity = '1';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { banner.style.opacity = '0'; }, 1200);
}

// --- 3. Synthesized Sound Effects (Web Audio API, no MP3 files needed) ---
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

function playGunshot() {
  ensureAudio();
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.08);
  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}

function playKillSound() {
  ensureAudio();
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(980, now + 0.12);
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}

// Hook gunshot sound without touching script.js
const origFireShot = fireShot;
fireShot = function () {
  const beforeAmmo = ammo;
  origFireShot();
  if (ammo < beforeAmmo) playGunshot();
};

// Track kills for sound + banner
let lastKills = 0;

function drawMinimap() {
  requestAnimationFrame(drawMinimap);
  const size = mini.width;
  const half = size / 2;
  const scale = half / ARENA_HALF;

  mctx.clearRect(0, 0, size, size);

  if (kills > lastKills) {
    lastKills = kills;
    playKillSound();
    showKillBanner(kills);
  } else if (kills < lastKills) {
    lastKills = kills;
  }

  // Safe zone ring
  mctx.strokeStyle = '#38bdf8';
  mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.arc(half, half, Math.max(2, zoneR * scale), 0, Math.PI * 2);
  mctx.stroke();

  // Houses (if houses.js is loaded)
  if (typeof HOUSE_LOCATIONS !== 'undefined') {
    mctx.fillStyle = '#cbd5e1';
    for (const h of HOUSE_LOCATIONS) {
      const mx = half + h.x * scale;
      const my = half + h.z * scale;
      mctx.fillRect(mx - 4, my - 4, 8, 8);
    }
  }

  // Medkits
  mctx.fillStyle = '#10b981';
  for (const m of medkits) {
    const mx = half + m.position.x * scale;
    const my = half + m.position.z * scale;
    mctx.beginPath();
    mctx.arc(mx, my, 2.5, 0, Math.PI * 2);
    mctx.fill();
  }

  // Enemy bots
  mctx.fillStyle = '#ef4444';
  for (const b of bots) {
    const bx = half + b.group.position.x * scale;
    const by = half + b.group.position.z * scale;
    mctx.beginPath();
    mctx.arc(bx, by, 3, 0, Math.PI * 2);
    mctx.fill();
  }

  // Player dot + look direction arrow
  const px = half + camera.position.x * scale;
  const py = half + camera.position.z * scale;
  mctx.fillStyle = '#facc15';
  mctx.beginPath();
  mctx.arc(px, py, 4, 0, Math.PI * 2);
  mctx.fill();
  mctx.strokeStyle = '#facc15';
  mctx.lineWidth = 2;
  mctx.beginPath();
  mctx.moveTo(px, py);
  mctx.lineTo(px - Math.sin(yaw) * 10, py - Math.cos(yaw) * 10);
  mctx.stroke();
}
drawMinimap();
// Adds 3D houses with open doorways where enemy bots walk out to fight.
// Keeps script.js and style.css completely untouched!

const HOUSE_LOCATIONS = [
  { x: -24, z: -26, rot: 0 },
  { x: 26, z: -22, rot: -Math.PI / 2 },
  { x: 0, z: 32, rot: Math.PI },
];

const spawnDoors = [];

function createHouse(hx, hz, rot) {
  const house = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.75 });
  const doorMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const winMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const W = 10;
  const D = 9;
  const H = 4.6;
  const T = 0.5;

  // Back wall
  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), wallMat);
  back.position.set(0, H / 2, -D / 2);

  // Left & Right walls
  const left = new THREE.Mesh(new THREE.BoxGeometry(T, H, D), wallMat);
  left.position.set(-W / 2, H / 2, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(T, H, D), wallMat);
  right.position.set(W / 2, H / 2, 0);

  // Front wall split for doorway opening
  const frontL = new THREE.Mesh(new THREE.BoxGeometry(3.4, H, T), wallMat);
  frontL.position.set(-3.3, H / 2, D / 2);
  const frontR = new THREE.Mesh(new THREE.BoxGeometry(3.4, H, T), wallMat);
  frontR.position.set(3.3, H / 2, D / 2);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, T), wallMat);
  lintel.position.set(0, H - 0.7, D / 2);

  // Dark doorway backdrop + sign strip
  const darkEntry = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.2), doorMat);
  darkEntry.position.set(0, 1.6, D / 2 - 0.6);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.25, 0.7), trimMat);
  frame.position.set(0, 3.2, D / 2 + 0.1);

  // Windows
  const winL = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), winMat);
  winL.position.set(-3.3, 2.7, D / 2 + 0.27);
  const winR = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), winMat);
  winR.position.set(3.3, 2.7, D / 2 + 0.27);

  // Floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.15, D), trimMat);
  floor.position.set(0, 0.08, 0);

  // Pitched roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.2, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, H + 1.55, 0);

  house.add(back, left, right, frontL, frontR, lintel, darkEntry, frame, winL, winR, floor, roof);
  house.position.set(hx, 0, hz);
  house.rotation.y = rot;
  scene.add(house);

  // Register simple collision box so player doesn't walk straight through walls
  obstacles.push({ x: hx, z: hz, hw: 4.5, hd: 4.5 });

  // Compute world doorway spawn point right in front of the house
  const doorOffset = new THREE.Vector3(0, 0, D / 2 + 2.2).applyAxisAngle(
    new THREE.Vector3(0, 1, 0),
    rot
  );
  spawnDoors.push({
    x: hx + doorOffset.x,
    z: hz + doorOffset.z,
  });
}

HOUSE_LOCATIONS.forEach((h) => createHouse(h.x, h.z, h.rot));

// Every 7 seconds during active play, spawn a reinforcement bot from a random house door
setInterval(() => {
  if (!playing || bots.length >= 10 || spawnDoors.length === 0) return;
  const door = spawnDoors[Math.floor(Math.random() * spawnDoors.length)];
  const bot = makeBot();
  bot.group.position.set(door.x, 0, door.z);
  bots.push(bot);
}, 7000);
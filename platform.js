const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const gravity = 0.7;
const friction = 0.85;

// how far from the start things are allowed to be dangerous
const SAFE_START_DISTANCE = 300;

// random name generator
const firstNames = ["Alex","Jordan","Taylor","Morgan","Sam","Chris","Jamie","Riley","Casey","Drew"];
const lastNames  = ["Smith","Johnson","Brown","Garcia","Jones","Miller","Davis","Wilson","Moore","Anderson"];

function randomName() {
  const f = firstNames[Math.floor(Math.random() * firstNames.length)];
  const l = lastNames[Math.floor(Math.random() * lastNames.length)];
  return f + " " + l;
}

const player = {
  x: 50,
  y: 0,
  width: 36,
  height: 60,
  velocityX: 0,
  velocityY: 0,
  speed: 5,
  jumping: false,
  grounded: false,
  name: randomName(),
  animTime: 0,
  animState: 'idle' // 'idle' | 'run' | 'jump'
};

const keys = {
  right: false,
  left: false
};

let platforms = [];
let obstacles = [];
let cameraX = 0;
let isGameOver = false;
let maxPlatformX = 0;

// -------- WORLD GENERATION --------

function generateWorld() {
  platforms = [];
  obstacles = [];
  cameraX = 0;

  const groundY = 350;

  // 1) Guaranteed safe starting ground
  const safeGroundWidth = SAFE_START_DISTANCE + 200; // safe area + a bit more
  platforms.push({
    x: 0,
    y: groundY,
    width: safeGroundWidth,
    height: 50
  });

  let xCursor = safeGroundWidth;

  // 2) Additional ground segments with gaps AFTER safe zone
  for (let i = 0; i < 10; i++) {
    const segWidth = 150 + Math.random() * 150;
    platforms.push({
      x: xCursor,
      y: groundY,
      width: segWidth,
      height: 50
    });
    xCursor += segWidth;

    const gap = 40 + Math.random() * 80;
    xCursor += gap;
  }

  // 3) Floating platforms anywhere after a little distance
  const floatCount = 8;
  for (let i = 0; i < floatCount; i++) {
    const w = 80 + Math.random() * 80;
    const x = SAFE_START_DISTANCE + 100 + Math.random() * (xCursor - SAFE_START_DISTANCE - 200);
    const y = 200 + Math.random() * 120;
    platforms.push({
      x,
      y,
      width: w,
      height: 15
    });
  }

  // 4) Random obstacles, but NEVER in the safe zone
  obstacles = [];
  platforms.forEach((p) => {
    const isGround = p.y === groundY;
    const segmentIsSafe = p.x < SAFE_START_DISTANCE && p.x + p.width <= SAFE_START_DISTANCE + 50;

    if (isGround && !segmentIsSafe) {
      if (Math.random() < 0.6) {
        const count = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) {
          const ow = 20 + Math.random() * 25;
          const oh = 20 + Math.random() * 25;

          // ensure obstacle starts AFTER safe distance
          const minX = Math.max(p.x + 20, SAFE_START_DISTANCE + 20);
          const maxX = p.x + p.width - 40 - ow;
          if (maxX <= minX) continue;

          const x = minX + Math.random() * (maxX - minX);
          obstacles.push({
            x,
            y: p.y - oh,
            width: ow,
            height: oh
          });
        }
      }
    }
  });

  maxPlatformX = platforms.reduce((m, p) => Math.max(m, p.x + p.width), 0);
}

function spawnPlatform() {
  const lastEnd = maxPlatformX;
  const gap = 80 + Math.random() * 80;
  const width = 120 + Math.random() * 120;
  const yBase = 280;
  const yVar = 120;
  const y = yBase - Math.random() * yVar;

  const plat = {
    x: lastEnd + gap,
    y,
    width,
    height: 15
  };
  platforms.push(plat);
  maxPlatformX = plat.x + plat.width;

  // obstacle only if well past the safe zone
  if (plat.x > SAFE_START_DISTANCE && Math.random() < 0.4 && Math.abs(plat.y - 350) < 5) {
    const ow = 20 + Math.random() * 25;
    const oh = 20 + Math.random() * 25;
    obstacles.push({
      x: plat.x + 20 + Math.random() * (plat.width - 40 - ow),
      y: plat.y - oh,
      width: ow,
      height: oh
    });
  }
}

function ensurePlatformsAhead() {
  const buffer = 300;
  const targetX = cameraX + canvas.width + buffer;

  while (maxPlatformX < targetX) {
    spawnPlatform();
  }

  const leftCull = cameraX - 400;
  while (platforms.length && platforms[0].x + platforms[0].width < leftCull) {
    platforms.shift();
  }

  obstacles = obstacles.filter(o => o.x + o.width >= leftCull);
}

// -------- RESET --------

function resetGame() {
  player.x = 50;
  player.y = 0;
  player.velocityX = 0;
  player.velocityY = 0;
  player.jumping = false;
  player.grounded = false;
  player.animTime = 0;
  player.animState = 'idle';
  player.name = randomName();
  isGameOver = false;
  generateWorld();
}

// -------- DRAWING --------

function drawRoundedRect(x, y, w, h, r, fillStyle, strokeStyle) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.stroke();
  }
}

function drawPlayer(drawX, y) {
  const bodyWidth = player.width;
  const bodyHeight = player.height;
  const radius = 10;

  const t = player.animTime;
  let bob = 0;
  if (player.animState === 'run') {
    bob = Math.sin(t * 8) * 2;
  } else if (player.animState === 'jump') {
    bob = -4;
  }

  const baseY = y + bob;

  drawRoundedRect(
    drawX,
    baseY,
    bodyWidth,
    bodyHeight,
    radius,
    '#3b82f6',
    '#111827'
  );

  const faceH = 18;
  drawRoundedRect(
    drawX + 4,
    baseY + 6,
    bodyWidth - 8,
    faceH,
    6,
    '#facc6b',
    '#111827'
  );

  ctx.fillStyle = '#111827';
  const eyeY = baseY + 12;
  ctx.fillRect(drawX + 10, eyeY, 3, 3);
  ctx.fillRect(drawX + bodyWidth - 13, eyeY, 3, 3);
  ctx.fillRect(drawX + bodyWidth / 2 - 3, eyeY + 6, 6, 2);

  ctx.fillStyle = '#ec4899';
  ctx.fillRect(drawX + 4, baseY, bodyWidth - 8, 6);
  ctx.fillRect(drawX + 8, baseY - 4, bodyWidth - 16, 4);
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#87ceeb';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#654321';
  platforms.forEach(p => {
    const drawX = p.x - cameraX;
    if (drawX + p.width >= 0 && drawX <= canvas.width) {
      ctx.fillRect(drawX, p.y, p.width, p.height);
    }
  });

  ctx.fillStyle = '#ef4444';
  obstacles.forEach(o => {
    const drawX = o.x - cameraX;
    if (drawX + o.width >= 0 && drawX <= canvas.width) {
      ctx.fillRect(drawX, o.y, o.width, o.height);
    }
  });

  const playerDrawX = player.x - cameraX;
  drawPlayer(playerDrawX, player.y);

  ctx.fillStyle = '#000000';
  ctx.font = '14px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(player.name, playerDrawX + player.width / 2, player.y - 10);

  if (isGameOver) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ffffff';
    ctx.font = '32px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Game Over', canvas.width / 2, canvas.height / 2 - 20);
    ctx.font = '20px Arial';
    ctx.fillText('Press R to restart', canvas.width / 2, canvas.height / 2 + 20);
  }
}

// -------- LOGIC --------

function rectsCollide(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function update() {
  if (isGameOver) return;

  if (keys.right) {
    player.velocityX = player.speed;
  } else if (keys.left) {
    player.velocityX = -player.speed;
  } else {
    player.velocityX *= friction;
  }

  player.x += player.velocityX;

  player.velocityY += gravity;
  player.y += player.velocityY;
  player.grounded = false;

  for (let i = 0; i < platforms.length; i++) {
    const plat = platforms[i];
    if (
      player.x < plat.x + plat.width &&
      player.x + player.width > plat.x &&
      player.y + player.height > plat.y &&
      player.y + player.height < plat.y + plat.height &&
      player.velocityY >= 0
    ) {
      player.y = plat.y - player.height;
      player.velocityY = 0;
      player.grounded = true;
      player.jumping = false;
    }
  }

  if (player.y > canvas.height + 100) {
    isGameOver = true;
  }

  for (let i = 0; i < obstacles.length; i++) {
    if (rectsCollide(player, obstacles[i])) {
      isGameOver = true;
      break;
    }
  }

  const movingHoriz = Math.abs(player.velocityX) > 0.5;
  if (!player.grounded) {
    player.animState = 'jump';
  } else if (movingHoriz) {
    player.animState = 'run';
  } else {
    player.animState = 'idle';
  }
  player.animTime += 0.15;

  const halfCanvas = canvas.width / 2;
  if (player.x > halfCanvas) {
    cameraX = player.x - halfCanvas;
  } else {
    cameraX = 0;
  }

  ensurePlatformsAhead();
}

function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

// -------- INPUT --------

window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keys.right = true;
  }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keys.left = true;
  }
  if (
    (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') &&
    !player.jumping &&
    player.grounded &&
    !isGameOver
  ) {
    player.jumping = true;
    player.grounded = false;
    player.velocityY = -15;
  }
  if (e.code === 'KeyR') {
    resetGame();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keys.right = false;
  }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keys.left = false;
  }
});

// start
generateWorld();
gameLoop();

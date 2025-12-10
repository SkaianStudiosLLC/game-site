const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const gameOverDiv = document.createElement('div');
gameOverDiv.id = 'gameOverOverlay';
gameOverDiv.textContent = 'GAME OVER';
gameOverDiv.style.position = 'fixed';
gameOverDiv.style.top = '50%';
gameOverDiv.style.left = '50%';
gameOverDiv.style.transform = 'translate(-50%, -50%)';
gameOverDiv.style.fontSize = '72px';
gameOverDiv.style.color = '#ff5555';
gameOverDiv.style.fontWeight = '900';
gameOverDiv.style.display = 'none';
gameOverDiv.style.zIndex = '9999';
document.body.appendChild(gameOverDiv);

// Extended bendy multi-point path for enemies (longer)
const path = [
  { x: 0, y: 180 },
  { x: 200, y: 180 },
  { x: 280, y: 140 },
  { x: 400, y: 180 },
  { x: 600, y: 180 },
  { x: 720, y: 150 },
  { x: 850, y: 180 },
  { x: 980, y: 180 }, // Base start
];

let lives = 5;
let gold = 120;
let enemies = [];
let towers = [];
let bullets = [];
let damageIndicators = [];
let waveInProgress = false;
let wave = 0;
let baseHp = 50;

const livesSpan = document.getElementById('lives');
const goldSpan = document.getElementById('gold');
const waveSpan = document.getElementById('wave');

livesSpan.textContent = lives;
goldSpan.textContent = gold;
waveSpan.textContent = wave;

const towerOptions = {
  basic: {
    cost: 50,
    range: 100,
    damage: 7,
    fireRate: 60,
    color: '#5555cc',
    upgradeBuff: 'Flame Ammo',
    effects: ['flame'],
  },
  fast: {
    cost: 70,
    range: 80,
    damage: 3,
    fireRate: 25,
    color: '#55cc55',
    upgradeBuff: 'Stealth Detection',
    effects: ['stealth'],
  },
  strong: {
    cost: 100,
    range: 120,
    damage: 30,
    fireRate: 90,
    color: '#cc5555',
    upgradeBuff: 'Explosive + Pierce',
    effects: ['explosive', 'pierce'],
  },
  EvoStrong: {
    cost: 120,
    range: 120,
    damage: 170,
    fireRate: 120,
    color: '#cc5500',
    upgradeBuff: 'All Buffs',
    effects: ['flame', 'stealth', 'explosive', 'pierce'],
  },
};

let selectedTowerType = 'basic';

const towerStatsPre = document.getElementById('towerStats');
function updateTowerStats(type) {
  const stats = towerOptions[type];
  towerStatsPre.textContent = `Cost: ${stats.cost}g | Range: ${stats.range} | Damage: ${stats.damage} | Rate: ${stats.fireRate} | Buff: ${stats.upgradeBuff}`;
}
updateTowerStats(selectedTowerType);

const towerElems = document.querySelectorAll('.tower-option');
towerElems.forEach(elem => {
  elem.addEventListener('click', () => {
    towerElems.forEach(e => e.classList.remove('selected'));
    elem.classList.add('selected');
    selectedTowerType = elem.getAttribute('data-type');
    updateTowerStats(selectedTowerType);
  });
});

class Enemy {
  constructor(isBoss = false) {
    this.pathIndex = 0;
    this.x = path[0].x;
    this.y = path[0].y;
    this.isBoss = isBoss;
    this.speed = isBoss ? 1.5 + wave * 0.12 : 1.2 + wave * 0.1;
    this.maxHealth = isBoss ? 150 + wave * 50 : 10 + wave * 5;
    this.health = this.maxHealth;
    this.radius = isBoss ? 15 : 10;
    this.dead = false;
    this.reward = isBoss ? 50 : 10;
  }

  move() {
    if (this.pathIndex >= path.length - 1) {
      // Reached base
      return;
    }

    const start = path[this.pathIndex];
    const end = path[this.pathIndex + 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const segmentLength = Math.sqrt(dx * dx + dy * dy);

    let moveDist = this.speed;
    let distToNext = Math.sqrt((end.x - this.x) ** 2 + (end.y - this.y) ** 2);

    while (moveDist > distToNext) {
      this.x = end.x;
      this.y = end.y;
      this.pathIndex++;
      if (this.pathIndex >= path.length - 1) return;
      moveDist -= distToNext;

      const newStart = path[this.pathIndex];
      const newEnd = path[this.pathIndex + 1];
      distToNext = Math.sqrt((newEnd.x - newStart.x) ** 2 + (newEnd.y - newStart.y) ** 2);
    }

    if (this.pathIndex < path.length - 1) {
      const dirX = (end.x - start.x) / segmentLength;
      const dirY = (end.y - start.y) / segmentLength;
      this.x += dirX * moveDist;
      this.y += dirY * moveDist;
    }
  }

  draw() {
    // Health bar
    let barWidth = this.isBoss ? 50 : 30;
    let barHeight = 6;
    ctx.fillStyle = 'black';
    ctx.fillRect(this.x - barWidth / 2, this.y - 25, barWidth, barHeight);
    ctx.fillStyle = this.isBoss ? '#aa0000' : 'red';
    ctx.fillRect(this.x - barWidth / 2, this.y - 25, barWidth * (this.health / this.maxHealth), barHeight);

    // Draw bigger/redder stickman for bosses
    ctx.fillStyle = this.isBoss ? '#880000' : 'red';
    ctx.beginPath();
    ctx.arc(this.x, this.y - 10, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = this.isBoss ? '#660000' : 'red';
    ctx.lineWidth = this.isBoss ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y - 5);
    ctx.lineTo(this.x, this.y + 10);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(this.x - 7, this.y);
    ctx.lineTo(this.x + 7, this.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(this.x, this.y + 10);
    ctx.lineTo(this.x - 6, this.y + 20);
    ctx.moveTo(this.x, this.y + 10);
    ctx.lineTo(this.x + 6, this.y + 20);
    ctx.stroke();
  }

  hit(damage) {
    this.health -= damage;
    spawnDamageIndicator(this.x, this.y - 30, damage);
    if (this.health <= 0) {
      this.dead = true;
      gold += this.reward;
      goldSpan.textContent = gold;
    }
  }
}

class Tower {
  constructor(x, y, type = 'basic') {
    const t = towerOptions[type];
    this.x = x;
    this.y = y;
    this.range = t.range;
    this.fireRate = t.fireRate;
    this.damage = t.damage;
    this.color = t.color;
    this.counter = 0;
    this.type = type;
    this.upgradeBuff = t.upgradeBuff;
    this.effects = t.effects || [];
  }

  draw() {
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 15;

    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(this.x, this.y, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y - 5, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(this.upgradeBuff, this.x, this.y - 30);

    if (this.effects.includes('flame')) {
      let gradient = ctx.createRadialGradient(this.x, this.y, 12, this.x, this.y, 25);
      gradient.addColorStop(0, 'rgba(255,140,0,0.7)');
      gradient.addColorStop(1, 'rgba(255,140,0,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 25, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.effects.includes('stealth')) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.effects.includes('explosive')) {
      for (let i = 0; i < 5; i++) {
        let angle = (i / 5) * Math.PI * 2 + performance.now() / 500;
        let sx = this.x + Math.cos(angle) * 18;
        let sy = this.y + Math.sin(angle) * 18;
        ctx.fillStyle = 'rgba(255,0,0,0.7)';
        ctx.beginPath();
        ctx.arc(sx, sy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.effects.includes('pierce')) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 16, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.shadowBlur = 0;
  }

  update() {
    this.counter++;
    if (this.counter >= this.fireRate) {
      this.counter = 0;
      let target = null;
      for (let enemy of enemies) {
        let dx = enemy.x - this.x;
        let dy = enemy.y - this.y;
        let dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= this.range && !enemy.dead) {
          target = enemy;
          break;
        }
      }
      if (target) {
        bullets.push(new Bullet(this.x, this.y, target, this.damage, this.effects));
      }
    }
  }
}

class Bullet {
  constructor(x, y, target, damage, effects = []) {
    this.x = x;
    this.y = y;
    this.target = target;
    this.speed = 7;
    this.radius = 3;
    this.damage = damage;
    this.dead = false;
    this.effects = effects;
  }

  update() {
    if (this.target.dead) {
      this.dead = true;
      return;
    }
    let dx = this.target.x - this.x;
    let dy = this.target.y - this.y;
    let dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < this.speed) {
      if (this.effects.includes('explosive')) {
        for (let enemy of enemies) {
          if (enemy.dead) continue;
          let edx = enemy.x - this.x;
          let edy = enemy.y - this.y;
          let edist = Math.sqrt(edx * edx + edy * edy);
          if (edist <= 40) {
            enemy.hit(this.damage);
          }
        }
      } else {
        this.target.hit(this.damage);
      }
      this.dead = true;
    } else {
      this.x += (dx / dist) * this.speed;
      this.y += (dy / dist) * this.speed;
    }
  }

  draw() {
    if (this.effects.includes('flame')) {
      ctx.fillStyle = 'orange';
    } else if (this.effects.includes('stealth')) {
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
    } else if (this.effects.includes('explosive')) {
      ctx.fillStyle = 'red';
    } else if (this.effects.includes('pierce')) {
      ctx.fillStyle = 'white';
    } else {
      ctx.fillStyle = 'black';
    }
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function spawnDamageIndicator(x, y, damage) {
  damageIndicators.push({ x, y, value: damage, alpha: 1, riseSpeed: 0.7 });
}

function drawDamageIndicators() {
  for (let i = damageIndicators.length - 1; i >= 0; i--) {
    const d = damageIndicators[i];
    ctx.globalAlpha = d.alpha;
    ctx.fillStyle = 'red';
    ctx.font = 'bold 16px Arial';
    ctx.fillText(d.value, d.x, d.y);
    ctx.globalAlpha = 1;

    d.y -= d.riseSpeed;
    d.alpha -= 0.02;

    if (d.alpha <= 0) {
      damageIndicators.splice(i, 1);
    }
  }
}

canvas.addEventListener('click', (e) => {
  if (lives <= 0) return; // no tower placement after game over
  let rect = canvas.getBoundingClientRect();
  let mouseX = e.clientX - rect.left;
  let mouseY = e.clientY - rect.top;

  const towerCost = towerOptions[selectedTowerType].cost;
  if (gold >= towerCost) {
    towers.push(new Tower(mouseX, mouseY, selectedTowerType));
    gold -= towerCost;
    goldSpan.textContent = gold;
  } else {
    alert(`Not enough gold to place ${selectedTowerType} tower (${towerCost} gold)`);
  }
});

const baseWidth = 80;
const baseHeight = 60;

function drawBase() {
  const basePos = path[path.length - 1];
  const baseX = basePos.x;
  const baseY = basePos.y;

  ctx.fillStyle = '#444444';
  ctx.fillRect(baseX, baseY - baseHeight, baseWidth, baseHeight);

  ctx.fillStyle = '#ff4444';
  ctx.font = '18px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(`Base HP: ${baseHp}`, baseX + baseWidth / 2, baseY - baseHeight - 15);
}

let autoWaveInterval = 3000; // 3 seconds between waves

function spawnEnemy() {
  // Spawn boss every 10th wave
  const isBoss = (wave > 0 && wave % 10 === 0);
  enemies.push(new Enemy(isBoss));
}

function startWave() {
  if (waveInProgress) return;
  waveInProgress = true;
  wave++;
  waveSpan.textContent = wave;

  let spawnCount = 10 + wave * 5;
  if (wave % 10 === 0) spawnCount = 1; // Boss wave has 1 big enemy

  let spawned = 0;
  let spawnInterval = setInterval(() => {
    if (spawned >= spawnCount) {
      clearInterval(spawnInterval);
      waveInProgress = false;
      setTimeout(() => {
        if (lives > 0 && baseHp > 0) startWave();
      }, autoWaveInterval);
      return;
    }
    spawnEnemy();
    spawned++;
  }, 500);
}

function gameLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw extended path
  ctx.strokeStyle = '#666';
  ctx.lineWidth = 20;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) {
    ctx.lineTo(path[i].x, path[i].y);
  }
  ctx.stroke();

  drawBase();

  for (let tower of towers) {
    tower.update();
    tower.draw();
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    let b = bullets[i];
    b.update();
    if (b.dead) {
      bullets.splice(i, 1);
    } else {
      b.draw();
    }
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    let enemy = enemies[i];
    if (!enemy.dead) {
      enemy.move();
      enemy.draw();

      if (enemy.pathIndex >= path.length - 1) {
        // Enemy reached base: reduce base HP
        baseHp -= enemy.isBoss ? 10 : 1;
        baseHp = Math.max(baseHp, 0);
        enemies.splice(i, 1);

        if (baseHp <= 0) {
          showGameOver();
          return;
        }
      }
    } else {
      enemies.splice(i, 1);
    }
  }

  drawDamageIndicators();

  requestAnimationFrame(gameLoop);
}

function showGameOver() {
  gameOverDiv.style.display = 'block';
}

function resetGame() {
  lives = 5;
  gold = 100;
  enemies = [];
  towers = [];
  bullets = [];
  damageIndicators = [];
  wave = 0;
  baseHp = 50;

  livesSpan.textContent = lives;
  goldSpan.textContent = gold;
  waveSpan.textContent = wave;
  gameOverDiv.style.display = 'none';

  startWave();
}

document.getElementById('startWave').addEventListener('click', () => {
  startWave();
});

resetGame();
gameLoop();

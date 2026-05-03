const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('high-score');
const overlay = document.getElementById('overlay');
const statusText = document.getElementById('status-text');
const finalScoreText = document.getElementById('final-score-text');
const restartBtn = document.getElementById('restart-btn');

// Game logic setup
const GRID_SIZE = 20;
const TILE_COUNT = 25;
canvas.width = GRID_SIZE * TILE_COUNT;
canvas.height = GRID_SIZE * TILE_COUNT;

let score = 0, highScore = localStorage.getItem('snakeRunHighScore') || 0;
let gameSpeed = 100, gameLoop, isGameOver = false, isPaused = false, gameActive = false;
let lastUpdateTime = 0;
let snake = [{ x: 10, y: 15 }, { x: 10, y: 16 }, { x: 10, y: 17 }];
let dx = 0, dy = -1, nextDx = 0, nextDy = -1, food = { x: 5, y: 5 }, particles = [];

// Power-up state
const POWER_UPS = {
    DOUBLE: { color: '#ffd700', label: 'X2 PUNTOS', probability: 0.15 },
    SLOW: { color: '#39ff14', label: 'LENTITUD', probability: 0.1 },
    GHOST: { color: '#00ffff', label: 'FANTASMA', probability: 0.1 }
};
let activePowerUp = null, powerUpTimer = 0, foodType = 'REGULAR';

class Particle {
    constructor(x, y, color) {
        this.x = x; this.y = y;
        this.vx = (Math.random() - 0.5) * 8; this.vy = (Math.random() - 0.5) * 8;
        this.life = 1.0; this.decay = 0.02 + Math.random() * 0.02; this.color = color;
    }
    update() { this.x += this.vx; this.y += this.vy; this.life -= this.decay; }
    draw() {
        ctx.save(); ctx.globalAlpha = this.life; ctx.fillStyle = this.color;
        ctx.shadowBlur = 10; ctx.shadowColor = this.color;
        ctx.fillRect(this.x, this.y, 4, 4); ctx.restore();
    }
}

function init() {
    score = 0; gameSpeed = 100; isGameOver = false; isPaused = false; gameActive = true;
    snake = [{ x: 10, y: 15 }, { x: 10, y: 16 }, { x: 10, y: 17 }];
    dx = 0; dy = -1; nextDx = 0; nextDy = -1;
    activePowerUp = null; powerUpTimer = 0;
    lastUpdateTime = performance.now();
    updateScoreUI(); spawnFood();
    overlay.classList.add('hidden');
    if (gameLoop) cancelAnimationFrame(gameLoop);
    gameLoop = requestAnimationFrame(main);
}

function togglePause() {
    if (!gameActive || isGameOver) return;
    isPaused = !isPaused;
    if (isPaused) {
        statusText.innerText = "PAUSA"; finalScoreText.innerText = "ESPERANDO EL FUTURO...";
        overlay.classList.remove('hidden'); restartBtn.classList.add('hidden');
    } else {
        lastUpdateTime = performance.now();
        overlay.classList.add('hidden'); restartBtn.classList.remove('hidden');
    }
}

function main(timestamp) {
    if (isGameOver) return;
    
    gameLoop = requestAnimationFrame(main);
    
    if (isPaused) return;

    // Movement logic (buffered by gameSpeed)
    const currentSpeed = activePowerUp === 'SLOW' ? 150 : gameSpeed;
    if (timestamp - lastUpdateTime >= currentSpeed) {
        updateMovement();
        lastUpdateTime = timestamp;
    }

    // Smooth updates (run every frame)
    updateVisuals();
    draw();
}

function updateMovement() {
    dx = nextDx; dy = nextDy;
    
    let headX = snake[0].x + dx;
    let headY = snake[0].y + dy;

    // Ghost Mode Logic (Wall-pass)
    if (activePowerUp === 'GHOST') {
        if (headX < 0) headX = TILE_COUNT - 1;
        if (headX >= TILE_COUNT) headX = 0;
        if (headY < 0) headY = TILE_COUNT - 1;
        if (headY >= TILE_COUNT) headY = 0;
    } else {
        if (headX < 0 || headX >= TILE_COUNT || headY < 0 || headY >= TILE_COUNT) { gameOver(); return; }
    }

    const head = { x: headX, y: headY };
    for (let s of snake) { if (head.x === s.x && head.y === s.y) { gameOver(); return; } }
    
    snake.unshift(head);

    // Trail particles
    if (gameActive && Math.random() > 0.3) {
        const pColor = activePowerUp ? POWER_UPS[activePowerUp].color : '#00f3ff';
        particles.push(new Particle(snake[0].x * GRID_SIZE + GRID_SIZE/2, snake[0].y * GRID_SIZE + GRID_SIZE/2, pColor));
    }

    if (head.x === food.x && head.y === food.y) {
        let points = 10;
        let pColor = '#ff00ff';

        if (foodType !== 'REGULAR') {
            activePowerUp = foodType;
            powerUpTimer = 100; 
            pColor = POWER_UPS[foodType].color;
        }
        
        if (activePowerUp === 'DOUBLE') points *= 2;
        score += points;
        createParticles(food.x * GRID_SIZE + GRID_SIZE/2, food.y * GRID_SIZE + GRID_SIZE/2, pColor);
        spawnFood(); updateScoreUI();
        
        if (activePowerUp !== 'SLOW' && gameSpeed > 50) { 
            gameSpeed -= 1; 
        }
    } else { snake.pop(); }

    if (powerUpTimer > 0) {
        powerUpTimer--;
        if (powerUpTimer === 0) {
            activePowerUp = null;
        }
    }
}

function updateVisuals() {
    for (let i = particles.length - 1; i >= 0; i--) { 
        particles[i].update(); if (particles[i].life <= 0) particles.splice(i, 1); 
    }
}

function draw() {
    ctx.fillStyle = '#0d0221'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.strokeStyle = 'rgba(157, 0, 255, 0.05)'; ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += GRID_SIZE) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
    }
    
    const glowPulse = Math.sin(Date.now() / 200) * 5 + 15;
    const powerUpGlow = activePowerUp ? 20 : 0;

    const foodColor = foodType === 'REGULAR' ? '#ff00ff' : POWER_UPS[foodType].color;
    ctx.shadowBlur = glowPulse + 5 + powerUpGlow; 
    ctx.shadowColor = foodColor; 
    ctx.fillStyle = foodColor;
    ctx.beginPath(); 
    ctx.roundRect(food.x * GRID_SIZE + 2, food.y * GRID_SIZE + 2, GRID_SIZE - 4, GRID_SIZE - 4, 5); 
    ctx.fill();

    snake.forEach((segment, index) => {
        const isHead = index === 0;
        const ratio = index / snake.length;
        let segmentColor;
        
        if (isHead) {
            segmentColor = '#fff';
        } else {
            const r = Math.floor(0 + (157 - 0) * ratio);
            const g = Math.floor(243 + (0 - 243) * ratio);
            const b = Math.floor(255 + (255 - 255) * ratio);
            segmentColor = `rgb(${r}, ${g}, ${b})`;
        }

        if (activePowerUp === 'GHOST') ctx.globalAlpha = 0.6;

        ctx.shadowBlur = isHead ? glowPulse + 10 + powerUpGlow : glowPulse + powerUpGlow; 
        ctx.shadowColor = activePowerUp ? POWER_UPS[activePowerUp].color : '#00f3ff';
        ctx.fillStyle = segmentColor; 
        ctx.beginPath();
        ctx.roundRect(segment.x * GRID_SIZE + 1, segment.y * GRID_SIZE + 1, GRID_SIZE - 2, GRID_SIZE - 2, isHead ? 5 : 2); 
        ctx.fill();
        ctx.globalAlpha = 1.0;
    });

    particles.forEach(p => p.draw());

    if (activePowerUp) {
        ctx.fillStyle = POWER_UPS[activePowerUp].color;
        ctx.font = 'bold 16px Orbitron';
        ctx.textAlign = 'center';
        ctx.fillText(`${POWER_UPS[activePowerUp].label}: ${Math.ceil(powerUpTimer / 10)}`, canvas.width / 2, 35);
    }
}

function spawnFood() {
    food = { x: Math.floor(Math.random() * TILE_COUNT), y: Math.floor(Math.random() * TILE_COUNT) };
    for (let s of snake) { if (food.x === s.x && food.y === s.y) { spawnFood(); return; } }
    
    // Determine food type
    const rand = Math.random();
    if (rand < POWER_UPS.DOUBLE.probability) foodType = 'DOUBLE';
    else if (rand < POWER_UPS.DOUBLE.probability + POWER_UPS.SLOW.probability) foodType = 'SLOW';
    else if (rand < POWER_UPS.DOUBLE.probability + POWER_UPS.SLOW.probability + POWER_UPS.GHOST.probability) foodType = 'GHOST';
    else foodType = 'REGULAR';
}

function createParticles(x, y, color) { for (let i = 0; i < 10; i++) particles.push(new Particle(x, y, color)); }

function updateScoreUI() {
    scoreElement.innerText = score.toString().padStart(4, '0');
    if (score > highScore) { highScore = score; localStorage.setItem('snakeRunHighScore', highScore); }
    highScoreElement.innerText = highScore.toString().padStart(4, '0');
}

function gameOver() {
    isGameOver = true; gameActive = false; 
    if (gameLoop) cancelAnimationFrame(gameLoop);
    statusText.innerText = "GAME OVER"; finalScoreText.innerText = `PUNTUAJE FINAL: ${score}`;
    restartBtn.innerText = "REINTENTAR"; restartBtn.classList.remove('hidden'); overlay.classList.remove('hidden');
}

function handleInput(e) {
    if (e.code === 'Space') { if (!gameActive || isGameOver) { init(); e.preventDefault(); } }
    if (e.code === 'Enter') { togglePause(); e.preventDefault(); }
    if (isPaused) return;
    switch(e.key) {
        case 'ArrowUp': case 'w': case 'W': if (dy !== 1) { nextDx = 0; nextDy = -1; } break;
        case 'ArrowDown': case 's': case 'S': if (dy !== -1) { nextDx = 0; nextDy = 1; } break;
        case 'ArrowLeft': case 'a': case 'A': if (dx !== 1) { nextDx = -1; nextDy = 0; } break;
        case 'ArrowRight': case 'd': case 'D': if (dx !== -1) { nextDx = 1; nextDy = 0; } break;
    }
}

window.addEventListener('keydown', handleInput);
if (restartBtn) restartBtn.addEventListener('click', init);

statusText.innerText = "SNAKE RUN";
finalScoreText.innerText = "PREPÁRATE PARA EL NEÓN";
restartBtn.innerText = "EMPEZAR (ESPACIO)";
overlay.classList.remove('hidden');
updateScoreUI(); draw();

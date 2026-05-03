class EscapeGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.setupCanvas();

        this.tileSize = 40;
        this.mapWidth = 20;
        this.mapHeight = 14;

        this.player = {
            x: 1,
            y: 1,
            size: 0.8,
            speed: 0.15,
            color: '#4CAF50'
        };

        this.obstacles = [];
        this.energyBalls = [];
        this.exit = { x: 0, y: 0 };
        this.collectedEnergy = 0;
        this.totalEnergy = 3;

        this.level = 1;
        this.difficulty = 'easy';
        this.timeRemaining = 10;
        this.isRunning = false;
        this.isPaused = false;
        this.gameLoopId = null;
        this.lastTime = 0;

        this.keys = {
            w: false, a: false, s: false, d: false,
            ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false
        };

        this.setupEventListeners();
        this.onGameOver = null;
        this.onLevelComplete = null;
        this.onTimerUpdate = null;
    }

    setupCanvas() {
        this.canvas.width = 800;
        this.canvas.height = 560;
    }

    setupEventListeners() {
        document.addEventListener('keydown', (e) => {
            if (this.keys.hasOwnProperty(e.key)) {
                e.preventDefault();
                this.keys[e.key] = true;
            }
        });

        document.addEventListener('keyup', (e) => {
            if (this.keys.hasOwnProperty(e.key)) {
                this.keys[e.key] = false;
            }
        });
    }

    setDifficulty(difficulty) {
        this.difficulty = difficulty;
    }

    getObstacleCount() {
        const baseCount = this.difficulty === 'easy' ? 8 : 15;
        const levelBonus = Math.floor(this.level * 1.5);
        return Math.min(baseCount + levelBonus, (this.mapWidth - 2) * (this.mapHeight - 2) * 0.6);
    }

    generateMap() {
        this.obstacles = [];
        this.energyBalls = [];
        this.collectedEnergy = 0;
        this.totalEnergy = Math.min(3 + Math.floor(this.level / 3), 8);

        const obstacleCount = this.getObstacleCount();
        const occupiedPositions = new Set();

        occupiedPositions.add('1,1');
        occupiedPositions.add(`${this.mapWidth - 2},${this.mapHeight - 2}`);

        this.exit = {
            x: this.mapWidth - 2,
            y: this.mapHeight - 2
        };

        let placed = 0;
        let attempts = 0;
        const maxAttempts = 1000;

        while (placed < obstacleCount && attempts < maxAttempts) {
            attempts++;
            const x = Math.floor(Math.random() * (this.mapWidth - 2)) + 1;
            const y = Math.floor(Math.random() * (this.mapHeight - 2)) + 1;
            const key = `${x},${y}`;

            if (!occupiedPositions.has(key) && this.isValidObstaclePosition(x, y, occupiedPositions)) {
                this.obstacles.push({ x, y });
                occupiedPositions.add(key);
                placed++;
            }
        }

        let energyPlaced = 0;
        attempts = 0;

        while (energyPlaced < this.totalEnergy && attempts < maxAttempts) {
            attempts++;
            const x = Math.floor(Math.random() * (this.mapWidth - 2)) + 1;
            const y = Math.floor(Math.random() * (this.mapHeight - 2)) + 1;
            const key = `${x},${y}`;

            if (!occupiedPositions.has(key)) {
                this.energyBalls.push({
                    x, y,
                    collected: false,
                    pulsePhase: Math.random() * Math.PI * 2
                });
                occupiedPositions.add(key);
                energyPlaced++;
            }
        }

        if (!this.isPathValid()) {
            this.regeneratePath();
        }

        this.player.x = 1;
        this.player.y = 1;
        this.timeRemaining = 10;
        this.updateHUD();
    }

    isValidObstaclePosition(x, y, occupied) {
        if (x <= 2 && y <= 2) return false;
        if (x >= this.mapWidth - 3 && y >= this.mapHeight - 3) return false;
        return true;
    }

    isPathValid() {
        return this.findPath(
            Math.floor(this.player.x),
            Math.floor(this.player.y),
            this.exit.x,
            this.exit.y
        ) !== null;
    }

    findPath(startX, startY, endX, endY) {
        const queue = [{ x: startX, y: startY, path: [] }];
        const visited = new Set();
        visited.add(`${startX},${startY}`);

        const directions = [
            { dx: 0, dy: -1 },
            { dx: 1, dy: 0 },
            { dx: 0, dy: 1 },
            { dx: -1, dy: 0 }
        ];

        while (queue.length > 0) {
            const current = queue.shift();

            if (current.x === endX && current.y === endY) {
                return current.path;
            }

            for (const dir of directions) {
                const newX = current.x + dir.dx;
                const newY = current.y + dir.dy;
                const key = `${newX},${newY}`;

                if (this.isValidPosition(newX, newY) && !visited.has(key) && !this.isObstacleAt(newX, newY)) {
                    visited.add(key);
                    queue.push({
                        x: newX,
                        y: newY,
                        path: [...current.path, { x: newX, y: newY }]
                    });
                }
            }
        }

        return null;
    }

    regeneratePath() {
        const path = [];
        let x = 1, y = 1;

        while (x < this.exit.x || y < this.exit.y) {
            const canMoveRight = x < this.exit.x && !this.isObstacleAt(x + 1, y);
            const canMoveDown = y < this.exit.y && !this.isObstacleAt(x, y + 1);

            if (canMoveRight && (!canMoveDown || Math.random() > 0.5)) {
                x++;
            } else if (canMoveDown) {
                y++;
            } else {
                x++;
            }

            this.obstacles = this.obstacles.filter(obs => !(obs.x === x && obs.y === y));
        }
    }

    isValidPosition(x, y) {
        return x >= 0 && x < this.mapWidth && y >= 0 && y < this.mapHeight;
    }

    isObstacleAt(x, y) {
        return this.obstacles.some(obs => obs.x === x && obs.y === y);
    }

    checkCollision(newX, newY) {
        const playerLeft = newX;
        const playerRight = newX + this.player.size;
        const playerTop = newY;
        const playerBottom = newY + this.player.size;

        for (const obs of this.obstacles) {
            const obsLeft = obs.x;
            const obsRight = obs.x + 1;
            const obsTop = obs.y;
            const obsBottom = obs.y + 1;

            if (playerRight > obsLeft && playerLeft < obsRight &&
                playerBottom > obsTop && playerTop < obsBottom) {
                return true;
            }
        }

        if (newX < 1 || newX + this.player.size > this.mapWidth - 1 ||
            newY < 1 || newY + this.player.size > this.mapHeight - 1) {
            return true;
        }

        return false;
    }

    update(deltaTime) {
        if (!this.isRunning || this.isPaused) return;

        this.timeRemaining -= deltaTime;
        if (this.onTimerUpdate) {
            this.onTimerUpdate(this.timeRemaining);
        }

        if (this.timeRemaining <= 0) {
            this.timeRemaining = 0;
            this.gameOver(false, '时间耗尽！');
            return;
        }

        let dx = 0, dy = 0;

        if (this.keys.w || this.keys.ArrowUp) dy -= this.player.speed;
        if (this.keys.s || this.keys.ArrowDown) dy += this.player.speed;
        if (this.keys.a || this.keys.ArrowLeft) dx -= this.player.speed;
        if (this.keys.d || this.keys.ArrowRight) dx += this.player.speed;

        if (dx !== 0 && dy !== 0) {
            const factor = 1 / Math.sqrt(2);
            dx *= factor;
            dy *= factor;
        }

        if (dx !== 0) {
            const newX = this.player.x + dx;
            if (!this.checkCollision(newX, this.player.y)) {
                this.player.x = newX;
            }
        }

        if (dy !== 0) {
            const newY = this.player.y + dy;
            if (!this.checkCollision(this.player.x, newY)) {
                this.player.y = newY;
            }
        }

        const playerCenterX = this.player.x + this.player.size / 2;
        const playerCenterY = this.player.y + this.player.size / 2;

        for (const ball of this.energyBalls) {
            if (!ball.collected) {
                const ballCenterX = ball.x + 0.5;
                const ballCenterY = ball.y + 0.5;
                const distance = Math.sqrt(
                    Math.pow(playerCenterX - ballCenterX, 2) +
                    Math.pow(playerCenterY - ballCenterY, 2)
                );

                if (distance < 0.6) {
                    ball.collected = true;
                    this.collectedEnergy++;
                    this.updateHUD();
                }
            }
        }

        const exitCenterX = this.exit.x + 0.5;
        const exitCenterY = this.exit.y + 0.5;
        const exitDistance = Math.sqrt(
            Math.pow(playerCenterX - exitCenterX, 2) +
            Math.pow(playerCenterY - exitCenterY, 2)
        );

        if (exitDistance < 0.6 && this.collectedEnergy >= this.totalEnergy) {
            this.levelComplete();
        }
    }

    render() {
        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.ctx.strokeStyle = '#16213e';
        this.ctx.lineWidth = 1;
        for (let x = 0; x <= this.mapWidth; x++) {
            this.ctx.beginPath();
            this.ctx.moveTo(x * this.tileSize, 0);
            this.ctx.lineTo(x * this.tileSize, this.canvas.height);
            this.ctx.stroke();
        }
        for (let y = 0; y <= this.mapHeight; y++) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y * this.tileSize);
            this.ctx.lineTo(this.canvas.width, y * this.tileSize);
            this.ctx.stroke();
        }

        this.ctx.fillStyle = '#0f0f23';
        this.ctx.fillRect(0, 0, this.canvas.width, this.tileSize);
        this.ctx.fillRect(0, 0, this.tileSize, this.canvas.height);
        this.ctx.fillRect(0, (this.mapHeight - 1) * this.tileSize, this.canvas.width, this.tileSize);
        this.ctx.fillRect((this.mapWidth - 1) * this.tileSize, 0, this.tileSize, this.canvas.height);

        for (const obs of this.obstacles) {
            const gradient = this.ctx.createLinearGradient(
                obs.x * this.tileSize, obs.y * this.tileSize,
                (obs.x + 1) * this.tileSize, (obs.y + 1) * this.tileSize
            );
            gradient.addColorStop(0, '#e94560');
            gradient.addColorStop(1, '#a31545');

            this.ctx.fillStyle = gradient;
            this.ctx.fillRect(
                obs.x * this.tileSize + 2,
                obs.y * this.tileSize + 2,
                this.tileSize - 4,
                this.tileSize - 4
            );

            this.ctx.fillStyle = '#ff6b9d';
            this.ctx.fillRect(
                obs.x * this.tileSize + 4,
                obs.y * this.tileSize + 4,
                this.tileSize - 16,
                4
            );
        }

        const currentTime = Date.now() / 1000;
        for (const ball of this.energyBalls) {
            if (!ball.collected) {
                const pulse = Math.sin(currentTime * 3 + ball.pulsePhase) * 0.2 + 0.8;
                const radius = (this.tileSize * 0.3) * pulse;
                const centerX = (ball.x + 0.5) * this.tileSize;
                const centerY = (ball.y + 0.5) * this.tileSize;

                const glowGradient = this.ctx.createRadialGradient(
                    centerX, centerY, 0,
                    centerX, centerY, radius * 2
                );
                glowGradient.addColorStop(0, 'rgba(255, 215, 0, 0.8)');
                glowGradient.addColorStop(0.5, 'rgba(255, 215, 0, 0.3)');
                glowGradient.addColorStop(1, 'rgba(255, 215, 0, 0)');

                this.ctx.fillStyle = glowGradient;
                this.ctx.beginPath();
                this.ctx.arc(centerX, centerY, radius * 2, 0, Math.PI * 2);
                this.ctx.fill();

                const ballGradient = this.ctx.createRadialGradient(
                    centerX - radius * 0.3, centerY - radius * 0.3, 0,
                    centerX, centerY, radius
                );
                ballGradient.addColorStop(0, '#fff9c4');
                ballGradient.addColorStop(0.5, '#ffeb3b');
                ballGradient.addColorStop(1, '#f9a825');

                this.ctx.fillStyle = ballGradient;
                this.ctx.beginPath();
                this.ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
                this.ctx.fill();
            }
        }

        const exitX = (this.exit.x + 0.5) * this.tileSize;
        const exitY = (this.exit.y + 0.5) * this.tileSize;
        const exitPulse = this.collectedEnergy >= this.totalEnergy;
        const exitGlow = exitPulse ? Math.sin(currentTime * 5) * 0.3 + 0.7 : 0.4;

        const exitGradient = this.ctx.createRadialGradient(
            exitX, exitY, 0,
            exitX, exitY, this.tileSize * 0.6
        );

        if (exitPulse) {
            exitGradient.addColorStop(0, `rgba(76, 175, 80, ${exitGlow})`);
            exitGradient.addColorStop(0.5, `rgba(76, 175, 80, ${exitGlow * 0.5})`);
            exitGradient.addColorStop(1, 'rgba(76, 175, 80, 0)');
        } else {
            exitGradient.addColorStop(0, 'rgba(158, 158, 158, 0.4)');
            exitGradient.addColorStop(1, 'rgba(158, 158, 158, 0)');
        }

        this.ctx.fillStyle = exitGradient;
        this.ctx.beginPath();
        this.ctx.arc(exitX, exitY, this.tileSize * 0.6, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.strokeStyle = exitPulse ? '#4CAF50' : '#9e9e9e';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.arc(exitX, exitY, this.tileSize * 0.35, 0, Math.PI * 2);
        this.ctx.stroke();

        this.ctx.fillStyle = exitPulse ? '#81C784' : '#bdbdbd';
        this.ctx.beginPath();
        this.ctx.arc(exitX, exitY, this.tileSize * 0.25, 0, Math.PI * 2);
        this.ctx.fill();

        const playerScreenX = this.player.x * this.tileSize;
        const playerScreenY = this.player.y * this.tileSize;
        const playerSize = this.player.size * this.tileSize;

        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        this.ctx.beginPath();
        this.ctx.ellipse(
            playerScreenX + playerSize / 2,
            playerScreenY + playerSize + 3,
            playerSize / 2,
            5,
            0, 0, Math.PI * 2
        );
        this.ctx.fill();

        const playerGradient = this.ctx.createRadialGradient(
            playerScreenX + playerSize * 0.3,
            playerScreenY + playerSize * 0.3,
            0,
            playerScreenX + playerSize / 2,
            playerScreenY + playerSize / 2,
            playerSize / 2
        );
        playerGradient.addColorStop(0, '#81C784');
        playerGradient.addColorStop(1, '#388E3C');

        this.ctx.fillStyle = playerGradient;
        this.ctx.beginPath();
        this.ctx.arc(
            playerScreenX + playerSize / 2,
            playerScreenY + playerSize / 2,
            playerSize / 2,
            0, Math.PI * 2
        );
        this.ctx.fill();

        this.ctx.fillStyle = 'white';
        this.ctx.beginPath();
        this.ctx.arc(
            playerScreenX + playerSize * 0.35,
            playerScreenY + playerSize * 0.4,
            playerSize * 0.12,
            0, Math.PI * 2
        );
        this.ctx.arc(
            playerScreenX + playerSize * 0.65,
            playerScreenY + playerSize * 0.4,
            playerSize * 0.12,
            0, Math.PI * 2
        );
        this.ctx.fill();

        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.beginPath();
        this.ctx.arc(
            playerScreenX + playerSize * 0.35,
            playerScreenY + playerSize * 0.4,
            playerSize * 0.06,
            0, Math.PI * 2
        );
        this.ctx.arc(
            playerScreenX + playerSize * 0.65,
            playerScreenY + playerSize * 0.4,
            playerSize * 0.06,
            0, Math.PI * 2
        );
        this.ctx.fill();

        if (this.isPaused) {
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

            this.ctx.fillStyle = 'white';
            this.ctx.font = 'bold 48px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('游戏暂停', this.canvas.width / 2, this.canvas.height / 2);

            this.ctx.font = '24px Arial';
            this.ctx.fillText('按空格键继续', this.canvas.width / 2, this.canvas.height / 2 + 50);
        }
    }

    gameLoop(currentTime) {
        if (!this.isRunning) return;

        if (this.lastTime === 0) {
            this.lastTime = currentTime;
        }

        const deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;

        this.update(deltaTime);
        this.render();

        if (this.isRunning) {
            this.gameLoopId = requestAnimationFrame((time) => this.gameLoop(time));
        }
    }

    start(level = 1) {
        this.level = level;
        this.isRunning = true;
        this.isPaused = false;
        this.lastTime = 0;
        this.generateMap();
        this.gameLoopId = requestAnimationFrame((time) => this.gameLoop(time));
    }

    pause() {
        this.isPaused = !this.isPaused;
    }

    stop() {
        this.isRunning = false;
        if (this.gameLoopId) {
            cancelAnimationFrame(this.gameLoopId);
            this.gameLoopId = null;
        }
    }

    levelComplete() {
        this.level++;
        if (this.onLevelComplete) {
            this.onLevelComplete(this.level);
        }
        this.generateMap();
    }

    gameOver(success, message) {
        this.stop();
        if (this.onGameOver) {
            this.onGameOver({
                success,
                message,
                level: this.level,
                difficulty: this.difficulty
            });
        }
    }

    updateHUD() {
        const levelEl = document.getElementById('current-level');
        const energyCountEl = document.getElementById('energy-count');
        const energyTotalEl = document.getElementById('energy-total');

        if (levelEl) levelEl.textContent = this.level;
        if (energyCountEl) energyCountEl.textContent = this.collectedEnergy;
        if (energyTotalEl) energyTotalEl.textContent = this.totalEnergy;
    }
}

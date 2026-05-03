class App {
    constructor() {
        this.game = null;
        this.selectedDifficulty = 'easy';
        this.init();
    }

    init() {
        this.checkAuth();
        this.setupEventListeners();
    }

    checkAuth() {
        if (API.isLoggedIn()) {
            this.showMainContainer();
            this.loadUserProfile();
        } else {
            this.showAuthContainer();
        }
    }

    showAuthContainer() {
        document.getElementById('auth-container').classList.remove('hidden');
        document.getElementById('main-container').classList.add('hidden');
    }

    showMainContainer() {
        document.getElementById('auth-container').classList.add('hidden');
        document.getElementById('main-container').classList.remove('hidden');

        const user = API.getCurrentUser();
        if (user) {
            document.getElementById('current-username').textContent = user.username;
        }
    }

    setupEventListeners() {
        document.getElementById('showRegister').addEventListener('click', (e) => {
            e.preventDefault();
            this.showRegisterForm();
        });

        document.getElementById('showLogin').addEventListener('click', (e) => {
            e.preventDefault();
            this.showLoginForm();
        });

        document.getElementById('loginForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });

        document.getElementById('registerForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleRegister();
        });

        document.getElementById('logoutBtn').addEventListener('click', () => {
            this.handleLogout();
        });

        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.switchPage(btn.dataset.page);
            });
        });

        document.querySelectorAll('.difficulty-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectDifficulty(btn);
            });
        });

        document.getElementById('startGameBtn').addEventListener('click', () => {
            this.startGame();
        });

        document.getElementById('pauseBtn').addEventListener('click', () => {
            this.togglePause();
        });

        document.getElementById('restartBtn').addEventListener('click', () => {
            this.startGame();
        });

        document.getElementById('backToMenuBtn').addEventListener('click', () => {
            this.backToMenu();
        });

        document.querySelectorAll('.sort-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.sortLeaderboard(btn.dataset.sort);
            });
        });

        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space' && this.game && this.game.isRunning) {
                e.preventDefault();
                this.togglePause();
            }
        });
    }

    showLoginForm() {
        document.getElementById('login-form').classList.remove('hidden');
        document.getElementById('register-form').classList.add('hidden');
        document.getElementById('loginError').textContent = '';
        document.getElementById('registerError').textContent = '';
    }

    showRegisterForm() {
        document.getElementById('login-form').classList.add('hidden');
        document.getElementById('register-form').classList.remove('hidden');
        document.getElementById('loginError').textContent = '';
        document.getElementById('registerError').textContent = '';
    }

    async handleLogin() {
        const username = document.getElementById('loginUsername').value.trim();
        const password = document.getElementById('loginPassword').value;
        const errorEl = document.getElementById('loginError');

        if (!username || !password) {
            errorEl.textContent = '请输入用户名和密码';
            return;
        }

        try {
            const result = await API.login(username, password);
            API.setToken(result.token);
            API.setCurrentUser(result.user);
            this.resetGamePageState();
            this.showMainContainer();
            this.switchPage('profile');
        } catch (error) {
            errorEl.textContent = error.message;
        }
    }

    async handleRegister() {
        const username = document.getElementById('registerUsername').value.trim();
        const password = document.getElementById('registerPassword').value;
        const confirmPassword = document.getElementById('registerConfirmPassword').value;
        const errorEl = document.getElementById('registerError');

        if (!username || !password) {
            errorEl.textContent = '请输入用户名和密码';
            return;
        }

        if (password !== confirmPassword) {
            errorEl.textContent = '两次输入的密码不一致';
            return;
        }

        if (password.length < 4) {
            errorEl.textContent = '密码长度至少4位';
            return;
        }

        try {
            const result = await API.register(username, password);
            API.setToken(result.token);
            API.setCurrentUser(result.user);
            this.resetGamePageState();
            this.showMainContainer();
            this.switchPage('profile');
        } catch (error) {
            errorEl.textContent = error.message;
        }
    }

    resetGamePageState() {
        if (this.game) {
            this.game.stop();
        }
        this.game = null;

        const gameSetup = document.getElementById('game-setup');
        const gameContainer = document.getElementById('game-container');
        const gameOverScreen = document.getElementById('game-over-screen');

        if (gameSetup) gameSetup.classList.remove('hidden');
        if (gameContainer) gameContainer.classList.add('hidden');
        if (gameOverScreen) gameOverScreen.classList.add('hidden');

        const timerEl = document.getElementById('timer');
        const pauseBtn = document.getElementById('pauseBtn');
        if (timerEl) {
            timerEl.textContent = '10.0';
            timerEl.classList.remove('danger');
        }
        if (pauseBtn) pauseBtn.textContent = '暂停';
    }

    handleLogout() {
        API.clearToken();
        API.clearCurrentUser();
        this.resetGamePageState();
        this.showAuthContainer();
        this.showLoginForm();

        document.getElementById('loginUsername').value = '';
        document.getElementById('loginPassword').value = '';
        document.getElementById('registerUsername').value = '';
        document.getElementById('registerPassword').value = '';
        document.getElementById('registerConfirmPassword').value = '';
    }

    switchPage(pageName) {
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.page === pageName);
        });

        document.querySelectorAll('.page').forEach(page => {
            page.classList.add('hidden');
        });

        const targetPage = document.getElementById(`${pageName}-page`);
        if (targetPage) {
            targetPage.classList.remove('hidden');
        }

        if (pageName === 'leaderboard') {
            this.loadLeaderboard();
        } else if (pageName === 'profile') {
            this.loadUserProfile();
        } else if (pageName === 'game') {
            if (this.game && this.game.isRunning) {
                this.backToMenu();
            }
        }
    }

    async loadUserProfile() {
        try {
            const profile = await API.getProfile();
            document.getElementById('profile-username').textContent = profile.username;
            document.getElementById('profile-highest').textContent = profile.highest_level;
            document.getElementById('profile-total').textContent = profile.total_games;

            const user = API.getCurrentUser();
            if (user) {
                user.highest_level = profile.highest_level;
                user.total_games = profile.total_games;
                API.setCurrentUser(user);
            }
        } catch (error) {
            console.error('加载用户资料失败:', error);
        }
    }

    selectDifficulty(btn) {
        document.querySelectorAll('.difficulty-btn').forEach(b => {
            b.classList.remove('active');
        });
        btn.classList.add('active');
        this.selectedDifficulty = btn.dataset.difficulty;
    }

    startGame() {
        document.getElementById('game-setup').classList.add('hidden');
        document.getElementById('game-container').classList.remove('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');

        if (!this.game) {
            this.game = new EscapeGame();
        }

        this.game.setDifficulty(this.selectedDifficulty);
        this.game.onGameOver = (result) => this.onGameOver(result);
        this.game.onLevelComplete = (level) => this.onLevelComplete(level);
        this.game.onTimerUpdate = (time) => this.updateTimerDisplay(time);

        this.game.start(1);
    }

    togglePause() {
        if (this.game) {
            this.game.pause();
            const pauseBtn = document.getElementById('pauseBtn');
            pauseBtn.textContent = this.game.isPaused ? '继续' : '暂停';
        }
    }

    updateTimerDisplay(time) {
        const timerEl = document.getElementById('timer');
        timerEl.textContent = Math.max(0, time).toFixed(1);

        if (time <= 3) {
            timerEl.classList.add('danger');
        } else {
            timerEl.classList.remove('danger');
        }
    }

    onLevelComplete(level) {
        document.getElementById('current-level').textContent = level;
    }

    async onGameOver(result) {
        document.getElementById('game-container').classList.add('hidden');
        document.getElementById('game-over-screen').classList.remove('hidden');

        const titleEl = document.getElementById('game-over-title');
        const messageEl = document.getElementById('game-over-message');
        const levelEl = document.getElementById('final-level');
        const difficultyEl = document.getElementById('final-difficulty');

        if (result.success) {
            titleEl.textContent = '恭喜过关！';
            titleEl.style.color = '#4CAF50';
        } else {
            titleEl.textContent = '游戏结束';
            titleEl.style.color = '#e94560';
        }

        messageEl.textContent = result.message;
        levelEl.textContent = result.level;
        difficultyEl.textContent = result.difficulty === 'easy' ? '简单' : '困难';

        try {
            await API.saveRecord(result.level, result.difficulty, null);
            await this.loadUserProfile();
        } catch (error) {
            console.error('保存游戏记录失败:', error);
        }
    }

    backToMenu() {
        if (this.game) {
            this.game.stop();
        }

        document.getElementById('game-container').classList.add('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
        document.getElementById('game-setup').classList.remove('hidden');

        document.getElementById('timer').textContent = '10.0';
        document.getElementById('timer').classList.remove('danger');
        document.getElementById('pauseBtn').textContent = '暂停';
    }

    async loadLeaderboard() {
        const listEl = document.getElementById('leaderboard-list');
        listEl.innerHTML = '<div class="loading">加载中...</div>';

        try {
            const data = await API.getLeaderboard();
            this.leaderboardData = data;
            this.renderLeaderboard('highest');
        } catch (error) {
            listEl.innerHTML = '<div class="error">加载排行榜失败</div>';
        }
    }

    sortLeaderboard(sortType) {
        document.querySelectorAll('.sort-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.sort === sortType);
        });
        this.renderLeaderboard(sortType);
    }

    renderLeaderboard(sortType) {
        const listEl = document.getElementById('leaderboard-list');
        let data = [...(this.leaderboardData || [])];

        if (sortType === 'games') {
            data.sort((a, b) => b.total_games - a.total_games);
        } else {
            data.sort((a, b) => b.highest_level - a.highest_level || b.total_games - a.total_games);
        }

        if (data.length === 0) {
            listEl.innerHTML = '<div class="empty">暂无玩家记录</div>';
            return;
        }

        const currentUser = API.getCurrentUser();
        let html = '';

        data.forEach((player, index) => {
            const isCurrentUser = currentUser && currentUser.id === player.id;
            let rankClass = '';
            let rankIcon = index + 1;

            if (index === 0) {
                rankClass = 'rank-gold';
                rankIcon = '🥇';
            } else if (index === 1) {
                rankClass = 'rank-silver';
                rankIcon = '🥈';
            } else if (index === 2) {
                rankClass = 'rank-bronze';
                rankIcon = '🥉';
            }

            html += `
                <div class="leaderboard-item ${isCurrentUser ? 'current-user' : ''} ${rankClass}">
                    <div class="rank">${rankIcon}</div>
                    <div class="player-info">
                        <div class="username">${player.username}${isCurrentUser ? ' (你)' : ''}</div>
                    </div>
                    <div class="stats">
                        <div class="stat">
                            <span class="stat-label">最高关卡</span>
                            <span class="stat-value highlight">${player.highest_level}</span>
                        </div>
                        <div class="stat">
                            <span class="stat-label">游戏次数</span>
                            <span class="stat-value">${player.total_games}</span>
                        </div>
                    </div>
                </div>
            `;
        });

        listEl.innerHTML = html;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new App();
});

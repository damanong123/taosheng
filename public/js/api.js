const API_BASE_URL = window.location.origin;

const API = {
    async request(endpoint, options = {}) {
        const token = localStorage.getItem('token');
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || '请求失败');
        }

        return data;
    },

    async register(username, password) {
        return this.request('/api/register', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
    },

    async login(username, password) {
        return this.request('/api/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
    },

    async getProfile() {
        return this.request('/api/user/profile');
    },

    async saveRecord(level, difficulty, completionTime) {
        return this.request('/api/game/save-record', {
            method: 'POST',
            body: JSON.stringify({ level, difficulty, completion_time: completionTime })
        });
    },

    async getLeaderboard(limit = 50) {
        return this.request(`/api/leaderboard?limit=${limit}`);
    },

    setToken(token) {
        localStorage.setItem('token', token);
    },

    getToken() {
        return localStorage.getItem('token');
    },

    clearToken() {
        localStorage.removeItem('token');
    },

    isLoggedIn() {
        return !!this.getToken();
    },

    getCurrentUser() {
        const userStr = localStorage.getItem('user');
        return userStr ? JSON.parse(userStr) : null;
    },

    setCurrentUser(user) {
        localStorage.setItem('user', JSON.stringify(user));
    },

    clearCurrentUser() {
        localStorage.removeItem('user');
    }
};

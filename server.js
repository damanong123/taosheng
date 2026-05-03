const express = require('express');
const cors = require('cors');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'escape_game_secret_key_2024';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./escape_game.db');

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        highest_level INTEGER DEFAULT 0,
        total_games INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS game_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        level INTEGER NOT NULL,
        difficulty TEXT NOT NULL,
        completion_time INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
    )`);
});

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: '未授权访问' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Token无效' });
        }
        req.user = user;
        next();
    });
};

app.post('/api/register', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    db.get('SELECT id FROM users WHERE username = ?', [username], (err, row) => {
        if (row) {
            return res.status(400).json({ error: '用户名已存在' });
        }

        const hashedPassword = bcrypt.hashSync(password, 8);

        db.run(
            'INSERT INTO users (username, password) VALUES (?, ?)',
            [username, hashedPassword],
            function(err) {
                if (err) {
                    return res.status(500).json({ error: '注册失败' });
                }

                const token = jwt.sign(
                    { id: this.lastID, username },
                    JWT_SECRET,
                    { expiresIn: '24h' }
                );

                res.status(201).json({
                    message: '注册成功',
                    token,
                    user: {
                        id: this.lastID,
                        username,
                        highest_level: 0,
                        total_games: 0
                    }
                });
            }
        );
    });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
        if (!user) {
            return res.status(400).json({ error: '用户名或密码错误' });
        }

        if (!bcrypt.compareSync(password, user.password)) {
            return res.status(400).json({ error: '用户名或密码错误' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            message: '登录成功',
            token,
            user: {
                id: user.id,
                username: user.username,
                highest_level: user.highest_level,
                total_games: user.total_games
            }
        });
    });
});

app.get('/api/user/profile', authenticateToken, (req, res) => {
    db.get(
        'SELECT id, username, highest_level, total_games FROM users WHERE id = ?',
        [req.user.id],
        (err, user) => {
            if (!user) {
                return res.status(404).json({ error: '用户不存在' });
            }
            res.json(user);
        }
    );
});

app.post('/api/game/save-record', authenticateToken, (req, res) => {
    const { level, difficulty, completion_time } = req.body;
    const userId = req.user.id;

    db.run(
        'INSERT INTO game_records (user_id, level, difficulty, completion_time) VALUES (?, ?, ?, ?)',
        [userId, level, difficulty, completion_time],
        function(err) {
            if (err) {
                return res.status(500).json({ error: '保存记录失败' });
            }

            db.get(
                'SELECT highest_level FROM users WHERE id = ?',
                [userId],
                (err, user) => {
                    if (level > user.highest_level) {
                        db.run(
                            'UPDATE users SET highest_level = ?, total_games = total_games + 1 WHERE id = ?',
                            [level, userId]
                        );
                    } else {
                        db.run(
                            'UPDATE users SET total_games = total_games + 1 WHERE id = ?',
                            [userId]
                        );
                    }
                    res.json({ message: '记录保存成功' });
                }
            );
        }
    );
});

app.get('/api/leaderboard', (req, res) => {
    const limit = req.query.limit || 50;

    db.all(
        `SELECT u.id, u.username, u.highest_level, u.total_games,
                MAX(gr.level) as best_level
         FROM users u
         LEFT JOIN game_records gr ON u.id = gr.user_id
         GROUP BY u.id
         ORDER BY u.highest_level DESC, u.total_games DESC
         LIMIT ?`,
        [limit],
        (err, rows) => {
            if (err) {
                return res.status(500).json({ error: '获取排行榜失败' });
            }
            res.json(rows);
        }
    );
});

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
});

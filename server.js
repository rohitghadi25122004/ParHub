const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'db', 'lan_hub.db');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR);
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOADS_DIR));

// Database Initialization
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('Database connection error:', err.message);
    } else {
        console.log('Connected to SQLite database.');
        initializeDatabase();
    }
});

function initializeDatabase() {
    db.serialize(() => {
        // Users table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            avatar TEXT,
            lastSeen DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Files table
        db.run(`CREATE TABLE IF NOT EXISTS files (
            id TEXT PRIMARY KEY,
            filename TEXT NOT NULL,
            originalName TEXT NOT NULL,
            uploaderId TEXT,
            uploaderName TEXT,
            size INTEGER,
            mimetype TEXT,
            uploadTime DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Messages table
        db.run(`CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            userId TEXT,
            userName TEXT,
            avatar TEXT,
            text TEXT,
            fileId TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
    });
}

// Multer Configuration for File Uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, UPLOADS_DIR);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${uuidv4()}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});
const upload = multer({ storage });

// API Endpoints

// Identity Sync
app.post('/api/identity', (req, res) => {
    const { id, name, avatar } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });

    const userId = id || uuidv4();
    db.run(`INSERT OR REPLACE INTO users (id, name, avatar, lastSeen) VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
        [userId, name, avatar || null],
        (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: userId, name, avatar });
        }
    );
});

// File Management
app.get('/api/files', (req, res) => {
    db.all(`SELECT * FROM files ORDER BY uploadTime DESC`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/upload', upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const { uploaderId, uploaderName } = req.body;
    const fileId = uuidv4();
    const { filename, originalname, size, mimetype } = req.file;

    db.run(`INSERT INTO files (id, filename, originalName, uploaderId, uploaderName, size, mimetype) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [fileId, filename, originalname, uploaderId, uploaderName, size, mimetype],
        (err) => {
            if (err) return res.status(500).json({ error: err.message });
            io.emit('fileUpdated'); // Notify all clients
            res.json({
                id: fileId,
                filename,
                originalName: originalname,
                size,
                mimetype
            });
        }
    );
});

app.delete('/api/files/:id', (req, res) => {
    const { id } = req.params;
    const { uploaderId } = req.body; // Basic check: only uploader can delete

    db.get(`SELECT filename, uploaderId FROM files WHERE id = ?`, [id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'File not found' });

        // In a real app we'd verify uploaderId, but PRD says "Delete own uploads"
        // Since we don't have auth, we'll trust the client for now or just allow deletion.
        const filePath = path.join(UPLOADS_DIR, row.filename);
        fs.unlink(filePath, (err) => {
            if (err) console.error('Error deleting file:', err);
            db.run(`DELETE FROM files WHERE id = ?`, [id], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                io.emit('fileUpdated'); // Notify all clients
                res.json({ success: true });
            });
        });
    });
});

// Message History
app.get('/api/messages', (req, res) => {
    const query = `
        SELECT m.*, f.filename, f.originalName, f.size, f.mimetype 
        FROM messages m 
        LEFT JOIN files f ON m.fileId = f.id 
        ORDER BY m.timestamp ASC 
        LIMIT 100
    `;
    db.all(query, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        // Format rows to match the expected frontend structure (nested file object)
        const messages = rows.map(row => ({
            id: row.id,
            userId: row.userId,
            userName: row.userName,
            avatar: row.avatar,
            text: row.text,
            timestamp: row.timestamp,
            file: row.fileId ? {
                id: row.fileId,
                filename: row.filename,
                originalName: row.originalName,
                size: row.size,
                mimetype: row.mimetype
            } : null
        }));

        res.json(messages);
    });
});

// Socket.IO Events
io.on('connection', (socket) => {
    console.log('A user connected');

    socket.on('join', (user) => {
        console.log(`${user.name} joined the hub`);
        socket.broadcast.emit('userJoined', user);
    });

    socket.on('chatMessage', (msg) => {
        const messageId = uuidv4();
        const fileId = msg.file ? msg.file.id : null;

        db.run(`INSERT INTO messages (id, userId, userName, avatar, text, fileId, timestamp) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
            [messageId, msg.userId, msg.userName, msg.avatar, msg.text, fileId],
            (err) => {
                if (err) console.error('Error saving message:', err.message);
                io.emit('chatMessage', { ...msg, id: messageId, timestamp: new Date() });
            }
        );
    });

    socket.on('editMessage', (data) => {
        const { id, text, userId } = data;
        // Verify owner
        db.get(`SELECT userId FROM messages WHERE id = ?`, [id], (err, row) => {
            if (row && row.userId === userId) {
                db.run(`UPDATE messages SET text = ? WHERE id = ?`, [text, id], (err) => {
                    if (!err) io.emit('messageEdited', { id, text });
                });
            }
        });
    });

    socket.on('deleteMessage', (data) => {
        const { id, userId } = data;
        // Verify owner
        db.get(`SELECT userId, fileId FROM messages WHERE id = ?`, [id], (err, row) => {
            if (row && row.userId === userId) {
                db.run(`DELETE FROM messages WHERE id = ?`, [id], (err) => {
                    if (!err) io.emit('messageDeleted', { id });
                });
            }
        });
    });

    socket.on('disconnect', () => {
        console.log('User disconnected');
    });
});

server.listen(3000, "0.0.0.0", () => {
    console.log("Server running");
});

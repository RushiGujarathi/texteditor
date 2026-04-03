require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
const Y = require('yjs');

const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

// ── MongoDB Schema ──────────────────────────────────────────
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/collabedit');

const RevisionSchema = new mongoose.Schema({
  content: String,
  savedAt: { type: Date, default: Date.now },
  authorName: String
});

const DocumentSchema = new mongoose.Schema({
  docId: { type: String, unique: true },
  title: { type: String, default: 'Untitled Document' },
  content: { type: String, default: '' },
  yDocState: { type: Buffer },
  revisions: [RevisionSchema],
  updatedAt: { type: Date, default: Date.now }
});

const Document = mongoose.model('Document', DocumentSchema);

// ── In-memory state ─────────────────────────────────────────
const rooms = {}; // docId -> { ydoc, users, saveTimer }

const COLORS = [
  '#e74c3c','#3498db','#2ecc71','#f39c12',
  '#9b59b6','#1abc9c','#e67e22','#e91e63'
];

function getRoom(docId) {
  if (!rooms[docId]) {
    rooms[docId] = {
      ydoc: new Y.Doc(),
      users: new Map(), // socketId -> { name, color, cursor }
      saveTimer: null
    };
  }
  return rooms[docId];
}

// ── REST: load doc ──────────────────────────────────────────
app.get('/doc/:docId', async (req, res) => {
  try {
    let doc = await Document.findOne({ docId: req.params.docId });
    if (!doc) {
      doc = await Document.create({ docId: req.params.docId });
    }
    res.json({
      docId: doc.docId,
      title: doc.title,
      content: doc.content,
      revisions: doc.revisions.slice(-20).reverse()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── REST: revision history ──────────────────────────────────
app.get('/doc/:docId/revisions', async (req, res) => {
  const doc = await Document.findOne({ docId: req.params.docId });
  res.json(doc ? doc.revisions.slice(-30).reverse() : []);
});

// ── Save helper (debounced per doc) ─────────────────────────
async function scheduleSave(docId, content, authorName) {
  const room = rooms[docId];
  if (!room) return;
  if (room.saveTimer) clearTimeout(room.saveTimer);
  room.saveTimer = setTimeout(async () => {
    try {
      await Document.findOneAndUpdate(
        { docId },
        {
          content,
          updatedAt: new Date(),
          $push: {
            revisions: {
              $each: [{ content, authorName, savedAt: new Date() }],
              $slice: -50
            }
          }
        },
        { upsert: true }
      );
    } catch (e) {
      console.error('Save error:', e.message);
    }
  }, 2000);
}

// ── WebSocket ────────────────────────────────────────────────
io.on('connection', (socket) => {
  let currentDocId = null;
  let userInfo = null;

  socket.on('join-doc', async ({ docId, userName }) => {
    currentDocId = docId;
    const room = getRoom(docId);
    const color = COLORS[room.users.size % COLORS.length];
    userInfo = { name: userName || 'Anonymous', color, cursor: null };

    room.users.set(socket.id, userInfo);
    socket.join(docId);

    // Send existing content
    let doc = await Document.findOne({ docId });
    if (!doc) doc = await Document.create({ docId });

    socket.emit('load-doc', {
      content: doc.content,
      title: doc.title
    });

    // Sync Y.js state
    const stateVector = Y.encodeStateVector(room.ydoc);
    socket.emit('sync-state', {
      state: Buffer.from(Y.encodeStateAsUpdate(room.ydoc)).toString('base64')
    });

    // Announce presence
    broadcastUsers(docId);
    socket.to(docId).emit('user-joined', { id: socket.id, ...userInfo });
  });

  // ── CRDT update (Y.js) ──────────────────────────────────
  socket.on('yjs-update', ({ docId, update }) => {
    const room = rooms[docId];
    if (!room) return;
    const uint8 = Buffer.from(update, 'base64');
    Y.applyUpdate(room.ydoc, uint8);
    socket.to(docId).emit('yjs-update', { update });
  });

  // ── Plain text delta (fallback / formatting) ─────────────
  socket.on('text-change', ({ docId, delta, content, userName }) => {
    socket.to(docId).emit('text-change', { delta, content, senderId: socket.id });
    scheduleSave(docId, content, userName || 'Anonymous');
  });

  // ── Title change ─────────────────────────────────────────
  socket.on('title-change', async ({ docId, title }) => {
    socket.to(docId).emit('title-change', { title });
    await Document.findOneAndUpdate({ docId }, { title });
  });

  // ── Cursor position ──────────────────────────────────────
  socket.on('cursor-move', ({ docId, range }) => {
    const room = rooms[docId];
    if (!room) return;
    const user = room.users.get(socket.id);
    if (user) {
      user.cursor = range;
      socket.to(docId).emit('cursor-move', {
        id: socket.id,
        name: user.name,
        color: user.color,
        range
      });
    }
  });

  // ── Disconnect ───────────────────────────────────────────
  socket.on('disconnect', () => {
    if (currentDocId) {
      const room = rooms[currentDocId];
      if (room) {
        room.users.delete(socket.id);
        broadcastUsers(currentDocId);
        io.to(currentDocId).emit('user-left', { id: socket.id });
        if (room.users.size === 0) {
          // Keep ydoc alive for 10 min then clear
          setTimeout(() => {
            if (rooms[currentDocId]?.users.size === 0) {
              delete rooms[currentDocId];
            }
          }, 600000);
        }
      }
    }
  });

  function broadcastUsers(docId) {
    const room = rooms[docId];
    if (!room) return;
    const users = Array.from(room.users.entries()).map(([id, u]) => ({
      id, name: u.name, color: u.color
    }));
    io.to(docId).emit('users-update', users);
  }
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
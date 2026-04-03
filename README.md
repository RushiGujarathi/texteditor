# CollabDocs — Real-time Collaborative Text Editor

Live URL: https://your-app.vercel.app
Demo Video: https://youtube.com/your-demo


## Setup
```bash
cd server && npm install && node index.js

add .env file in backend 
MONGO_URI=mongodb+srv://<username>:<password>@cluster0.1sxqxyg.mongodb.net/?appName=Cluster0
PORT=3001

cd client && npm install && npm run dev

## Features
- Real-time multi-user text editing (WebSocket + Socket.io)
- CRDT-based conflict resolution (Y.js)
- Colored cursor tracking per user
- User presence indicators
- Bold / Italic / Underline / Heading formatting
- Document persistence (MongoDB)
- Revision history with one-click restore

## Tech Stack
- **Frontend**: React, Quill.js, Socket.io-client, Y.js
- **Backend**: Node.js, Express, Socket.io
- **Database**: MongoDB Atlas
- **Deployment**: Vercel (frontend) + Render (backend)

## Architecture
Client (React/Quill) ←→ Socket.io ←→ Node.js Server
↓
MongoDB Atlas
(persistence + revisions)

Conflict resolution: Y.js CRDT handles concurrent edits.
Server echoes all operations to connected clients after applying to shared Y.Doc.

## AI Tools Used
- Claude (Anthropic) — architecture design, code generation, debugging

## Known Limitations
- Cursor positions reset on page refresh
- No authentication (anyone with doc ID can edit)
- Free-tier backend may sleep after inactivity
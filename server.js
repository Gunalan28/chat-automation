const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const BrowserEngine = require('./browser_engine');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = 3000;

app.use(express.static(path.join(__dirname, 'public')));

// Persistent browser instance because we need the session
let globalEngine = null;

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    if (!globalEngine) {
        globalEngine = new BrowserEngine((update) => {
            // Broadcast status to all clients if needed, or just this one
            socket.emit('browser-update', update);
        });
    } else {
        // Re-attach status listener for new connection
        globalEngine.onUpdate = (update) => socket.emit('browser-update', update);
    }

    socket.on('chat-message', async (msg) => {
        console.log('Received message:', msg);

        // No immediate chat-response, frontend handles loading state
        const result = await globalEngine.askChatGPT(msg);

        socket.emit('chat-response', {
            role: 'assistant',
            content: result
        });
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

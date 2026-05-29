import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// Servir archivos estáticos del frontend construido (dist)
app.use(express.static(path.join(__dirname, 'dist')));


const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Game state kept in memory
let gameState = {
  calledNumbers: [],
  meetLink: '',
  winConfig: {
    line1: true,
    line2: true,
    line3: true,
    full: true
  },
  activeTarget: 'line1', // 'line1', 'line2', 'line3', 'full'
  keys: {}, // map of accessKey -> numberOfCards (e.g. { 'BINGO-777': 2 })
  gameActive: false
};

// API routes for standard HTTP control if needed
app.get('/api/state', (req, res) => {
  res.json(gameState);
});

app.post('/api/reset', (req, res) => {
  gameState.calledNumbers = [];
  gameState.gameActive = false;
  io.emit('stateUpdated', gameState);
  res.json({ success: true });
});

// Track active players (socket.id -> key)
let activePlayers = {};

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Send current state to newly connected client
  socket.emit('stateUpdated', gameState);

  // Admin events
  socket.on('admin:config', (config) => {
    gameState.meetLink = config.meetLink || '';
    gameState.winConfig = { ...gameState.winConfig, ...config.winConfig };
    gameState.activeTarget = config.activeTarget || 'line1';
    io.emit('stateUpdated', gameState);
  });

  socket.on('admin:start', () => {
    gameState.gameActive = true;
    gameState.calledNumbers = [];
    io.emit('stateUpdated', gameState);
  });

  socket.on('admin:callNumber', (num) => {
    if (!gameState.calledNumbers.includes(num)) {
      gameState.calledNumbers.push(num);
      io.emit('numberCalled', {
        number: num,
        calledNumbers: gameState.calledNumbers
      });
      io.emit('stateUpdated', gameState);
    }
  });

  socket.on('admin:keys', (keysMap) => {
    gameState.keys = keysMap;
    io.emit('stateUpdated', gameState);
  });

  socket.on('admin:reset', () => {
    gameState.calledNumbers = [];
    gameState.gameActive = false;
    io.emit('gameReset');
    io.emit('stateUpdated', gameState);
  });

  socket.on('admin:changeTarget', (target) => {
    gameState.activeTarget = target;
    io.emit('stateUpdated', gameState);
  });

  // Player events
  socket.on('player:join', (key, callback) => {
    if (gameState.keys[key] === undefined) {
      return callback({ success: false, error: 'Código de acceso no válido' });
    }

    // Check if key is already in use by another socket connection
    const alreadyConnected = Object.values(activePlayers).includes(key);
    if (alreadyConnected) {
      return callback({ success: false, error: 'Esta llave de acceso ya está en uso' });
    }

    activePlayers[socket.id] = key;
    socket.join('players');
    callback({ success: true, cardCount: gameState.keys[key] });
  });

  socket.on('player:claimWin', ({ key, pattern, cardIndex }) => {
    console.log(`Player ${key} claiming ${pattern} on card index ${cardIndex}`);
    // Notify admin
    io.emit('admin:claimReceived', {
      key,
      pattern,
      cardIndex,
      timestamp: new Date().toLocaleTimeString()
    });
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    delete activePlayers[socket.id];
  });
});

// Fallback para SPA (cualquier otra ruta sirve index.html)
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Bingo server running on http://localhost:${PORT}`);
});

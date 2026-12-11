const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  maxHttpBufferSize: 15 * 1024 * 1024,
});

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'FlowVIP Hybrid Chatroulette Server' });
});

let waitingQueue = [];
const peers = new Map();

function removeFromQueue(socketId) {
  waitingQueue = waitingQueue.filter((id) => id !== socketId);
}

function pairUsers(socketA, socketB) {
  peers.set(socketA.id, socketB.id);
  peers.set(socketB.id, socketA.id);

  socketA.emit('matched', { partnerId: socketB.id, initiator: true });
  socketB.emit('matched', { partnerId: socketA.id, initiator: false });
}

function findMatchFor(socket) {
  removeFromQueue(socket.id);

  const idx = waitingQueue.findIndex((candidateId) => {
    if (candidateId === socket.id) return false;
    const candidateSocket = io.sockets.sockets.get(candidateId);
    return Boolean(candidateSocket && candidateSocket.connected && !peers.has(candidateId));
  });

  if (idx !== -1) {
    const [partnerId] = waitingQueue.splice(idx, 1);
    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket && partnerSocket.connected) {
      pairUsers(socket, partnerSocket);
      return;
    }
  }

  waitingQueue.push(socket.id);
  socket.emit('waiting');
}

function unpairUser(socketId, notifyPartner = true) {
  removeFromQueue(socketId);
  const partnerId = peers.get(socketId);

  if (partnerId) {
    peers.delete(socketId);
    peers.delete(partnerId);

    if (notifyPartner) {
      const partnerSocket = io.sockets.sockets.get(partnerId);
      if (partnerSocket && partnerSocket.connected) {
        partnerSocket.emit('partner-left');
        findMatchFor(partnerSocket);
      }
    }
  }
}

io.on('connection', (socket) => {
  io.emit('online-count', io.engine.clientsCount);

  socket.on('find-partner', () => {
    unpairUser(socket.id, true);
    findMatchFor(socket);
  });

  socket.on('next-partner', () => {
    unpairUser(socket.id, true);
    findMatchFor(socket);
  });

  socket.on('leave-search', () => {
    unpairUser(socket.id, true);
    socket.emit('idle');
  });

  socket.on('webrtc-signal', ({ to, signal }) => {
    const targetId = to || peers.get(socket.id);
    if (targetId) {
      io.to(targetId).emit('webrtc-signal', {
        from: socket.id,
        signal,
      });
    }
  });

  socket.on('chat-message', (payload) => {
    const partnerId = peers.get(socket.id);
    if (!partnerId || !payload) return;
    io.to(partnerId).emit('chat-message', payload);
  });

  socket.on('stage-sync', (stageData) => {
    const partnerId = peers.get(socket.id);
    if (!partnerId) return;
    io.to(partnerId).emit('stage-sync', stageData || null);
  });

  socket.on('save-request', () => {
    const partnerId = peers.get(socket.id);
    if (!partnerId) return;
    io.to(partnerId).emit('save-request', { fromId: socket.id });
  });

  socket.on('save-response', ({ toId, approved }) => {
    const target = toId || peers.get(socket.id);
    if (!target) return;
    io.to(target).emit('save-response', {
      approved: Boolean(approved),
      partnerId: socket.id,
    });
  });

  socket.on('disconnect', () => {
    unpairUser(socket.id, true);
    io.emit('online-count', io.engine.clientsCount);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`FlowVIP signaling server running on port ${PORT}`);
});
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
  maxHttpBufferSize: 10 * 1024 * 1024,
});

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'FlowVIP Live Server' });
});

let waitingQueue = [];
const peers = new Map();
// socketId -> Set of blocked partner socketIds
const blockedPartners = new Map();
const reports = [];

function getBlockedSet(socketId) {
  if (!blockedPartners.has(socketId)) {
    blockedPartners.set(socketId, new Set());
  }
  return blockedPartners.get(socketId);
}

function isBlockedPair(idA, idB) {
  return getBlockedSet(idA).has(idB) || getBlockedSet(idB).has(idA);
}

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
    if (isBlockedPair(socket.id, candidateId)) return false;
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
    if (targetId && signal) {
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

  socket.on('report-partner', ({ reason }) => {
    const partnerId = peers.get(socket.id);
    if (!partnerId) return;

    // Shikoyat qilingan odam bilan qayta ulanmaslik uchun ikki tomonlama blok qo'yamiz
    getBlockedSet(socket.id).add(partnerId);
    getBlockedSet(partnerId).add(socket.id);

    reports.push({
      from: socket.id,
      reported: partnerId,
      reason: reason || 'Inappropriate behavior',
      at: new Date().toISOString(),
    });
    if (reports.length > 500) reports.shift();

    peers.delete(socket.id);
    peers.delete(partnerId);

    socket.emit('report-received', { ok: true });
    findMatchFor(socket);

    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket && partnerSocket.connected) {
      partnerSocket.emit('partner-left');
      findMatchFor(partnerSocket);
    }
  });

  socket.on('disconnect', () => {
    blockedPartners.delete(socket.id);
    for (const set of blockedPartners.values()) {
      set.delete(socket.id);
    }
    unpairUser(socket.id, true);
    io.emit('online-count', io.engine.clientsCount);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`FlowVIP signaling server running on port ${PORT}`);
});
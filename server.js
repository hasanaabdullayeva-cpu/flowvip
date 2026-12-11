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
const socketToLinkCode = new Map();
const linkCodeToSocket = new Map();

function createLinkCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `FC-${part(4)}-${part(4)}`;
}

function cleanupLinkCodeForSocket(socketId) {
  const oldCode = socketToLinkCode.get(socketId);
  if (oldCode) {
    socketToLinkCode.delete(socketId);
    if (linkCodeToSocket.get(oldCode) === socketId) {
      linkCodeToSocket.delete(oldCode);
    }
  }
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

  socket.on('register-link-code', ({ code }) => {
    if (!code || typeof code !== 'string') return;
    cleanupLinkCodeForSocket(socket.id);
    const cleanCode = code.trim().toUpperCase();
    socketToLinkCode.set(socket.id, cleanCode);
    linkCodeToSocket.set(cleanCode, socket.id);
  });

  socket.on('connect-by-code', ({ code }) => {
    const cleanCode = (code || '').trim().toUpperCase();
    const targetId = linkCodeToSocket.get(cleanCode);
    const targetSocket = targetId ? io.sockets.sockets.get(targetId) : null;

    if (!targetSocket || !targetSocket.connected || targetSocket.id === socket.id) {
      socket.emit('code-connect-result', {
        ok: false,
        code: cleanCode,
        reason: 'offline',
      });
      return;
    }

    if (peers.has(targetSocket.id)) {
      socket.emit('code-connect-result', {
        ok: false,
        code: cleanCode,
        reason: 'busy',
      });
      return;
    }

    unpairUser(socket.id, true);
    socket.emit('code-connect-result', {
      ok: true,
      code: cleanCode,
      partnerId: targetSocket.id,
    });
    pairUsers(socket, targetSocket);
  });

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

  socket.on('save-request', ({ requesterCode }) => {
    const partnerId = peers.get(socket.id);
    if (!partnerId) return;
    io.to(partnerId).emit('save-request', {
      fromId: socket.id,
      requesterCode: requesterCode || null,
    });
  });

  socket.on('save-response', ({ toId, approved, responderCode }) => {
    const target = toId || peers.get(socket.id);
    if (!target) return;
    const sharedCode = approved ? createLinkCode() : null;
    if (approved && sharedCode) {
      socket.emit('save-response', {
        approved: true,
        partnerId: target,
        linkCode: sharedCode,
      });
      io.to(target).emit('save-response', {
        approved: true,
        partnerId: socket.id,
        linkCode: sharedCode,
      });
    } else {
      io.to(target).emit('save-response', {
        approved: false,
        partnerId: socket.id,
        linkCode: null,
      });
    }
  });

  socket.on('disconnect', () => {
    cleanupLinkCodeForSocket(socket.id);
    unpairUser(socket.id, true);
    io.emit('online-count', io.engine.clientsCount);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`FlowVIP signaling server running on port ${PORT}`);
});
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
});

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'FlowVIP Hybrid Chatroulette Server' });
});

// socket.id -> { region, gender }
const userPrefs = new Map();
// navbatdagi foydalanuvchilar ID ro'yxati
let waitingQueue = [];
// socket.id -> partnerSocket.id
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

function findMatchFor(socket, prefs) {
  removeFromQueue(socket.id);

  if (prefs && (prefs.region || prefs.gender)) {
    userPrefs.set(socket.id, {
      region: prefs.region || 'Barcha davlatlar',
      gender: prefs.gender || 'Ko‘rsatilmagan',
    });
  } else if (!userPrefs.has(socket.id)) {
    userPrefs.set(socket.id, {
      region: 'Barcha davlatlar',
      gender: 'Ko‘rsatilmagan',
    });
  }

  const myPrefs = userPrefs.get(socket.id);

  // Avval davlat/jins bo'yicha mos keladigan nomzodni qidiramiz
  let matchedIndex = -1;
  for (let i = 0; i < waitingQueue.length; i++) {
    const candidateId = waitingQueue[i];
    if (candidateId === socket.id) continue;

    const candidateSocket = io.sockets.sockets.get(candidateId);
    if (!candidateSocket || !candidateSocket.connected || peers.has(candidateId)) {
      continue;
    }

    const candPrefs = userPrefs.get(candidateId) || {
      region: 'Barcha davlatlar',
      gender: 'Ko‘rsatilmagan',
    };

    const regionOk =
      myPrefs.region === 'Barcha davlatlar' ||
      candPrefs.region === 'Barcha davlatlar' ||
      myPrefs.region === candPrefs.region;

    const genderOk =
      myPrefs.gender === 'Ko‘rsatilmagan' ||
      candPrefs.gender === 'Ko‘rsatilmagan' ||
      myPrefs.gender === candPrefs.gender;

    if (regionOk && genderOk) {
      matchedIndex = i;
      break;
    }
  }

  // Agar qat'iy filtr bo'yicha topilmasa, birinchi bo'sh foydalanuvchiga ulaymiz (kutib qolmaslik uchun)
  if (matchedIndex === -1) {
    matchedIndex = waitingQueue.findIndex((candidateId) => {
      if (candidateId === socket.id) return false;
      const candidateSocket = io.sockets.sockets.get(candidateId);
      return Boolean(
        candidateSocket && candidateSocket.connected && !peers.has(candidateId)
      );
    });
  }

  if (matchedIndex !== -1) {
    const [partnerId] = waitingQueue.splice(matchedIndex, 1);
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
        findMatchFor(partnerSocket, userPrefs.get(partnerId));
      }
    }
  }
}

io.on('connection', (socket) => {
  userPrefs.set(socket.id, {
    region: 'Barcha davlatlar',
    gender: 'Ko‘rsatilmagan',
  });
  io.emit('online-count', io.engine.clientsCount);

  socket.on('find-partner', (prefs) => {
    unpairUser(socket.id, true);
    findMatchFor(socket, prefs);
  });

  socket.on('next-partner', (prefs) => {
    unpairUser(socket.id, true);
    findMatchFor(socket, prefs);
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

  socket.on('chat-message', ({ text }) => {
    const partnerId = peers.get(socket.id);
    if (!partnerId || typeof text !== 'string') return;

    const cleanText = text.trim().slice(0, 500);
    if (!cleanText) return;

    io.to(partnerId).emit('chat-message', {
      text: cleanText,
      time: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
  });

  socket.on('disconnect', () => {
    unpairUser(socket.id, true);
    userPrefs.delete(socket.id);
    io.emit('online-count', io.engine.clientsCount);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`FlowVIP signaling server running on port ${PORT}`);
});
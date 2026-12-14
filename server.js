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
const userProfiles = new Map(); // socketId -> { country, detectedCountry, gender, lookingFor }
const blockedPartners = new Map();
const reports = [];

function normalizeCountry(code, fallback = 'ALL') {
  if (!code || typeof code !== 'string') return fallback;
  const clean = code.trim().toUpperCase();
  if (clean === 'ALL' || clean === 'WORLD' || clean === 'GLOBAL') return 'ALL';
  return /^[A-Z]{2}$/.test(clean) ? clean : fallback;
}

function normalizeGender(val) {
  if (val === 'male' || val === 'female') return val;
  return 'all';
}

function getProfile(socketId) {
  return (
    userProfiles.get(socketId) || {
      country: 'ALL',
      detectedCountry: 'UZ',
      gender: 'all',
      lookingFor: 'all',
    }
  );
}

function applyPrefs(socketId, prefs = {}) {
  const prev = getProfile(socketId);
  const nextDetected =
    prefs.detectedCountry && /^[A-Z]{2}$/.test(String(prefs.detectedCountry).trim().toUpperCase())
      ? String(prefs.detectedCountry).trim().toUpperCase()
      : prefs.country && /^[A-Z]{2}$/.test(String(prefs.country).trim().toUpperCase())
      ? String(prefs.country).trim().toUpperCase()
      : prev.detectedCountry || 'UZ';

  const nextCountry =
    prefs.country !== undefined ? normalizeCountry(prefs.country, prev.country) : prev.country;

  const nextProfile = {
    country: nextCountry,
    detectedCountry: nextDetected,
    gender: prefs.gender !== undefined ? normalizeGender(prefs.gender) : prev.gender,
    lookingFor:
      prefs.lookingFor !== undefined ? normalizeGender(prefs.lookingFor) : prev.lookingFor,
  };
  userProfiles.set(socketId, nextProfile);
  return nextProfile;
}

function broadcastStats() {
  const countryCounts = {};
  for (const [sid] of io.sockets.sockets) {
    const prof = getProfile(sid);
    const activeCountry =
      prof.country && prof.country !== 'ALL'
        ? prof.country
        : prof.detectedCountry && prof.detectedCountry !== 'ALL'
        ? prof.detectedCountry
        : 'UZ';
    countryCounts[activeCountry] = (countryCounts[activeCountry] || 0) + 1;
  }

  const onlineCountries = Object.entries(countryCounts)
    .filter(([, count]) => count > 0)
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count);

  io.emit('online-count', io.engine.clientsCount);
  io.emit('online-countries', onlineCountries);
}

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

function isCompatibleMatch(idA, idB) {
  const a = getProfile(idA);
  const b = getProfile(idB);

  const hasGenderFilter = a.lookingFor !== 'all' || b.lookingFor !== 'all';

  if (!hasGenderFilter) {
    const countryOk =
      a.country === 'ALL' ||
      b.country === 'ALL' ||
      a.country === b.country;

    if (!countryOk) return false;
  }

  const aWantsB = a.lookingFor === 'all' || b.gender === a.lookingFor;
  const bWantsA = b.lookingFor === 'all' || a.gender === b.lookingFor;

  return aWantsB && bWantsA;
}

function pairUsers(socketA, socketB) {
  peers.set(socketA.id, socketB.id);
  peers.set(socketB.id, socketA.id);

  const profA = getProfile(socketA.id);
  const profB = getProfile(socketB.id);

  const countryForA =
    profB.country !== 'ALL' ? profB.country : profB.detectedCountry || 'UZ';
  const countryForB =
    profA.country !== 'ALL' ? profA.country : profA.detectedCountry || 'UZ';

  socketA.emit('matched', {
    partnerId: socketB.id,
    initiator: true,
    partnerCountry: countryForA,
    partnerGender: profB.gender,
  });
  socketB.emit('matched', {
    partnerId: socketA.id,
    initiator: false,
    partnerCountry: countryForB,
    partnerGender: profA.gender,
  });
}

function findMatchFor(socket) {
  removeFromQueue(socket.id);

  const idx = waitingQueue.findIndex((candidateId) => {
    if (candidateId === socket.id) return false;
    if (isBlockedPair(socket.id, candidateId)) return false;
    if (!isCompatibleMatch(socket.id, candidateId)) return false;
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
  const prof = getProfile(socket.id);
  socket.emit('waiting', {
    hasGenderFilter: prof.lookingFor !== 'all',
    lookingFor: prof.lookingFor,
    country: prof.country,
  });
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
  userProfiles.set(socket.id, {
    country: 'ALL',
    detectedCountry: 'UZ',
    gender: 'all',
    lookingFor: 'all',
  });
  broadcastStats();

  socket.on('update-preferences', (prefs = {}) => {
    applyPrefs(socket.id, prefs);
    broadcastStats();
  });

  socket.on('find-partner', (prefs = {}) => {
    applyPrefs(socket.id, prefs);
    broadcastStats();
    unpairUser(socket.id, true);
    findMatchFor(socket);
  });

  socket.on('next-partner', (prefs = {}) => {
    applyPrefs(socket.id, prefs);
    broadcastStats();
    unpairUser(socket.id, true);
    findMatchFor(socket);
  });

  socket.on('leave-search', () => {
    unpairUser(socket.id, true);
    socket.emit('idle');
  });

  socket.on('webrtc-signal', ({ to, signal }) => {
    const partnerId = peers.get(socket.id);
    const targetId = to && to === partnerId ? to : partnerId;
    if (targetId && signal && typeof signal === 'object') {
      io.to(targetId).emit('webrtc-signal', {
        from: socket.id,
        signal,
      });
    }
  });

  socket.on('chat-message', (payload) => {
    const partnerId = peers.get(socket.id);
    if (!partnerId || !payload || typeof payload.text !== 'string') return;
    const cleanText = payload.text.trim().slice(0, 1000);
    if (!cleanText) return;
    io.to(partnerId).emit('chat-message', {
      text: cleanText,
      time: typeof payload.time === 'string' ? payload.time.slice(0, 12) : '',
    });
  });

  socket.on('report-partner', ({ reason }) => {
    const partnerId = peers.get(socket.id);
    if (!partnerId) return;

    getBlockedSet(socket.id).add(partnerId);
    getBlockedSet(partnerId).add(socket.id);

    reports.push({
      from: socket.id,
      reported: partnerId,
      reason: typeof reason === 'string' ? reason.slice(0, 120) : 'User report',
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
    userProfiles.delete(socket.id);
    blockedPartners.delete(socket.id);
    for (const set of blockedPartners.values()) {
      set.delete(socket.id);
    }
    unpairUser(socket.id, true);
    broadcastStats();
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`FlowVIP signaling server running on port ${PORT}`);
});
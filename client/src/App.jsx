import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Send,
  Search,
  Maximize2,
  SlidersHorizontal,
  Sparkles,
  Smartphone,
  ShieldCheck,
  Smile,
  Globe,
  User,
  Square,
  SkipForward,
  Paperclip,
  Download,
  BookmarkPlus,
  KeyRound,
  Layers,
} from 'lucide-react';
import { TRANSLATIONS } from './i18n';
import FloatingMediaWidget from './components/FloatingMediaWidget';
import AccountModal from './components/AccountModal';

const SIGNALING_URL =
  import.meta.env.VITE_SIGNALING_URL || 'http://localhost:3001';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const REGIONS = ['Barcha davlatlar', 'O‘zbekiston', 'MDH', 'Yevropa'];
const GENDERS = ['Ko‘rsatilmagan', 'Yigit', 'Qiz'];
const STICKERS = ['🔥', '⚡', '👑', '🎧', '💥', '🕶️', '🚀', '❤️'];

function generateRecoveryKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `FV-${part(4)}-${part(4)}`;
}

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('flowvip_lang') || 'uz');
  const t = TRANSLATIONS[lang] || TRANSLATIONS.uz;

  const [recoveryKey, setRecoveryKey] = useState(() => {
    const saved = localStorage.getItem('flowvip_key');
    if (saved) return saved;
    const fresh = generateRecoveryKey();
    localStorage.setItem('flowvip_key', fresh);
    return fresh;
  });

  const [savedPartners, setSavedPartners] = useState(() => {
    try {
      const raw = localStorage.getItem(`flowvip_saved_${recoveryKey}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [status, setStatus] = useState('idle');
  const [partnerId, setPartnerId] = useState(null);
  const [onlineCount, setOnlineCount] = useState(1);
  const [mediaMode, setMediaMode] = useState('av');
  const [mediaNotice, setMediaNotice] = useState('');

  const [region, setRegion] = useState(REGIONS[0]);
  const [gender, setGender] = useState(GENDERS[0]);

  const [camEnabled, setCamEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showWidget, setShowWidget] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [incomingSaveRequest, setIncomingSaveRequest] = useState(null);
  const [showPicker, setShowPicker] = useState(false);

  // Sizning yuzingiz oynasida tayyor turadigan narsalar (odam ulanishini kutmaydi)
  const [myEdit, setMyEdit] = useState(null); // { url, name, paused }
  const [myPhoto, setMyPhoto] = useState(null); // { url, name, index, total }
  const [myStickers, setMyStickers] = useState([]); // [{ id, sticker, x, y }]

  // Suhbatdoshga ulanish bilanoq ko'rinadigan narsalar
  const [peerStage, setPeerStage] = useState(null); // { editName, editPaused, photoName, photoIndex, photoTotal, stickers }

  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const pcRef = useRef(null);
  const partnerIdRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const myStageRef = useRef({
    editName: null,
    editPaused: false,
    photoName: null,
    photoIndex: 0,
    photoTotal: 0,
    stickers: [],
  });

  useEffect(() => {
    myStageRef.current = {
      editName: myEdit?.name || null,
      editPaused: Boolean(myEdit?.paused),
      photoName: myPhoto?.name || null,
      photoIndex: myPhoto?.index ?? 0,
      photoTotal: myPhoto?.total ?? 0,
      stickers: myStickers,
    };
    if (status === 'connected' && socketRef.current) {
      socketRef.current.emit('stage-sync', myStageRef.current);
    }
  }, [myEdit, myPhoto, myStickers, status]);

  useEffect(() => {
    localStorage.setItem('flowvip_lang', lang);
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(`flowvip_saved_${recoveryKey}`, JSON.stringify(savedPartners));
    } catch {}
  }, [recoveryKey, savedPartners]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleRestoreKey(newKey) {
    setRecoveryKey(newKey);
    localStorage.setItem('flowvip_key', newKey);
    try {
      const raw = localStorage.getItem(`flowvip_saved_${newKey}`);
      setSavedPartners(raw ? JSON.parse(raw) : []);
    } catch {
      setSavedPartners([]);
    }
  }

  async function ensureLocalMedia() {
    if (localStreamRef.current) return localStreamRef.current;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaMode('text-only');
      setMediaNotice(t.noCamera);
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      localStreamRef.current = stream;
      setMediaMode('av');
      setMediaNotice('');
      setCamEnabled(true);
      setMicEnabled(true);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      return stream;
    } catch {
      setMediaMode('text-only');
      setMediaNotice(t.noCamera);
      return null;
    }
  }

  function closePeerConnection() {
    if (pcRef.current) {
      pcRef.current.ontrack = null;
      pcRef.current.onicecandidate = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    partnerIdRef.current = null;
    setPartnerId(null);
    pendingCandidatesRef.current = [];
    setHasRemoteStream(false);
    setPeerStage(null);
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
  }

  async function createPeerConnection(remoteId, isInitiator) {
    closePeerConnection();
    partnerIdRef.current = remoteId;
    setPartnerId(remoteId);

    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    const localStream = await ensureLocalMedia();
    if (localStream) {
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
    }

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      if (remoteStream && remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
        setHasRemoteStream(true);
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('webrtc-signal', {
          to: remoteId,
          signal: { type: 'ice-candidate', candidate: event.candidate },
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) {
        setHasRemoteStream(false);
      }
    };

    if (isInitiator) {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      socketRef.current?.emit('webrtc-signal', {
        to: remoteId,
        signal: { type: 'offer', sdp: offer },
      });
    }
  }

  useEffect(() => {
    const socket = io(SIGNALING_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('online-count', (count) => setOnlineCount(count));
    socket.on('waiting', () => {
      closePeerConnection();
      setStatus('searching');
    });

    socket.on('matched', async ({ partnerId: pId, initiator }) => {
      setMessages([
        {
          id: Date.now(),
          sender: 'system',
          text: t.matchedMsg,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setStatus('connected');

      // Ulanish bilanoq sizning yuzingiz oynasidagi tayyor narsalar narigi tomonga yuboriladi
      socket.emit('stage-sync', myStageRef.current);

      await createPeerConnection(pId, initiator);
    });

    socket.on('stage-sync', (stageData) => {
      setPeerStage(stageData || null);
    });

    socket.on('partner-left', () => {
      closePeerConnection();
      setStatus('searching');
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          sender: 'system',
          text: t.leftMsg,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    });

    socket.on('idle', () => {
      closePeerConnection();
      setStatus('idle');
    });

    socket.on('webrtc-signal', async ({ from, signal }) => {
      if (!signal) return;
      if (signal.type === 'offer') {
        if (!pcRef.current || partnerIdRef.current !== from) await createPeerConnection(from, false);
        const pc = pcRef.current;
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        while (pendingCandidatesRef.current.length > 0) {
          const cand = pendingCandidatesRef.current.shift();
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socketRef.current?.emit('webrtc-signal', { to: from, signal: { type: 'answer', sdp: answer } });
      } else if (signal.type === 'answer') {
        const pc = pcRef.current;
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        while (pendingCandidatesRef.current.length > 0) {
          const cand = pendingCandidatesRef.current.shift();
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        }
      } else if (signal.type === 'ice-candidate' && signal.candidate) {
        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        } else {
          pendingCandidatesRef.current.push(signal.candidate);
        }
      }
    });

    socket.on('chat-message', (payload) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random()}`,
          sender: 'peer',
          ...payload,
        },
      ]);
    });

    socket.on('save-request', ({ fromId }) => {
      setIncomingSaveRequest({ fromId });
    });

    socket.on('save-response', ({ approved, partnerId: pId }) => {
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (approved) {
        setSavedPartners((prev) => {
          if (prev.some((x) => x.id === pId)) return prev;
          return [{ id: pId, savedAt: nowStr }, ...prev];
        });
        setMessages((prev) => [
          ...prev,
          { id: Date.now(), sender: 'system', text: t.saveAcceptedMsg, time: nowStr },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: Date.now(), sender: 'system', text: t.saveRejectedMsg, time: nowStr },
        ]);
      }
    });

    return () => {
      closePeerConnection();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((tr) => tr.stop());
        localStreamRef.current = null;
      }
      socket.disconnect();
    };
  }, [t]);

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [status, mediaMode]);

  async function handleStartSearch() {
    await ensureLocalMedia();
    setMessages([]);
    setStatus('searching');
    socketRef.current?.emit('find-partner', { region, gender });
  }

  function handleNext() {
    closePeerConnection();
    setMessages([]);
    setStatus('searching');
    socketRef.current?.emit('next-partner', { region, gender });
  }

  function handleStop() {
    closePeerConnection();
    setStatus('idle');
    socketRef.current?.emit('leave-search');
  }

  function toggleCamera() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const videoTrack = stream.getVideoTracks()[0];
    if (!videoTrack) return;
    videoTrack.enabled = !videoTrack.enabled;
    setCamEnabled(videoTrack.enabled);
  }

  function toggleMic() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack) return;
    audioTrack.enabled = !audioTrack.enabled;
    setMicEnabled(audioTrack.enabled);
  }

  function sendPayload(data) {
    if (status !== 'connected') return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const full = { ...data, time };
    socketRef.current?.emit('chat-message', full);
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, sender: 'me', ...full },
    ]);
  }

  function handleSendMessage(e) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || status !== 'connected') return;
    sendPayload({ kind: 'text', text: trimmed });
    setDraft('');
  }

  function handleFileAttach(e) {
    const file = e.target.files?.[0];
    if (!file || status !== 'connected') return;
    if (file.size > 12 * 1024 * 1024) {
      alert('Fayl hajmi 12MB dan kichik bo‘lishi kerak.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      let kind = 'file';
      if (file.type.startsWith('image/')) kind = 'image';
      else if (file.type.startsWith('video/')) kind = 'video';
      else if (file.type.startsWith('audio/')) kind = 'audio';

      sendPayload({
        kind,
        fileUrl: dataUrl,
        fileName: file.name,
        text: file.name,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleSendStickerInChat(sticker) {
    if (status !== 'connected') return;
    sendPayload({ kind: 'sticker', sticker, text: sticker });
    setShowPicker(false);
  }

  function handleAddMySticker(sticker) {
    const x = 14 + Math.floor(Math.random() * 68);
    const y = 14 + Math.floor(Math.random() * 64);
    setMyStickers((prev) => [
      ...prev.slice(-11),
      { id: `${Date.now()}-${Math.random()}`, sticker, x, y },
    ]);
  }

  function handleClearMyStage() {
    setMyEdit(null);
    setMyPhoto(null);
    setMyStickers([]);
  }

  function handleRequestSavePartner() {
    if (status !== 'connected' || !partnerId) return;
    socketRef.current?.emit('save-request');
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), sender: 'system', text: t.saveSentMsg, time: nowStr },
    ]);
  }

  function handleRespondSaveRequest(approved) {
    if (!incomingSaveRequest) return;
    socketRef.current?.emit('save-response', {
      toId: incomingSaveRequest.fromId,
      approved,
    });
    if (approved) {
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setSavedPartners((prev) => {
        if (prev.some((x) => x.id === incomingSaveRequest.fromId)) return prev;
        return [{ id: incomingSaveRequest.fromId, savedAt: nowStr }, ...prev];
      });
    }
    setIncomingSaveRequest(null);
  }

  return (
    <div className="min-h-screen bg-[#b7cde2] text-slate-900 flex flex-col font-sans relative">
      <header className="bg-slate-950 text-white px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 text-xs">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="font-bold text-sm">{t.brand}</span>
          <span className="text-slate-400 hidden md:inline">• {t.subtitle}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white/10 rounded-lg p-0.5">
            {['uz', 'ru', 'en'].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-0.5 rounded uppercase text-[11px] font-semibold cursor-pointer ${
                  lang === code ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowWidget((p) => !p)}
            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.mediaWidgetBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAccountModal(true)}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t.accountKeyBtn} ({savedPartners.length})</span>
          </button>

          <span className="bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full text-[11px] font-medium">
            {t.onlineBadge(onlineCount)}
          </span>

          <span className="text-slate-300 text-[11px]">
            {status === 'idle' ? t.statusIdle : status === 'searching' ? t.statusSearching : t.statusConnected}
          </span>
        </div>
      </header>

      {mediaNotice && (
        <div className="bg-amber-950 text-amber-200 px-4 py-1.5 text-xs flex justify-between items-center">
          <span>{mediaNotice}</span>
          <button type="button" onClick={ensureLocalMedia} className="underline cursor-pointer">
            {t.settings}
          </button>
        </div>
      )}

      <main className="flex-1 max-w-[1600px] w-full mx-auto p-2 sm:p-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* CHAP OYNA: Suhbatdosh + suhbatdosh ulanishi bilanoq ko'rinadigan elementlar */}
        <section className="flex flex-col gap-2.5">
          <div className="relative bg-[#2b2e33] text-white rounded-xl overflow-hidden border border-slate-900/15 shadow-sm flex items-center justify-center min-h-[300px] sm:min-h-[430px] lg:flex-1">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover ${hasRemoteStream ? 'block' : 'hidden'}`}
            />

            {status === 'connected' && peerStage && (
              <>
                {(peerStage.stickers || []).map((st) => (
                  <div
                    key={st.id}
                    style={{ left: `${st.x}%`, top: `${st.y}%` }}
                    className="absolute z-20 text-3xl sm:text-4xl pointer-events-none drop-shadow-lg"
                  >
                    {st.sticker}
                  </div>
                ))}

                {(peerStage.editName || peerStage.photoName) && (
                  <div className="absolute bottom-3 left-3 z-20 bg-black/75 border border-white/20 rounded-xl px-3 py-2 text-xs space-y-1">
                    {peerStage.editName && (
                      <div className="text-amber-300">
                        Edit: {peerStage.editName} ({peerStage.editPaused ? 'Pauza' : 'Ijro'})
                      </div>
                    )}
                    {peerStage.photoName && (
                      <div className="text-sky-300">
                        Rasm ({(peerStage.photoIndex ?? 0) + 1}/{peerStage.photoTotal || 1}): {peerStage.photoName}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {!hasRemoteStream && (
              <div className="px-6 py-8 text-center max-w-md flex flex-col items-center z-10">
                <div className="w-20 h-20 rounded-full border-4 border-white/90 bg-white/10 flex items-center justify-center mb-3 shadow-md">
                  {status === 'searching' ? (
                    <Search className="w-9 h-9 text-emerald-400 animate-pulse" />
                  ) : (
                    <Sparkles className="w-9 h-9 text-white" />
                  )}
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">{t.brand}</h1>
                <div className="mt-2 inline-flex items-center gap-2 text-xs sm:text-sm text-slate-200 bg-black/20 px-3 py-1 rounded-full border border-white/10">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span>{t.onlineUsers(onlineCount)}</span>
                </div>
                <p className="mt-3 text-xs text-slate-300 max-w-xs leading-relaxed">
                  {status === 'idle'
                    ? t.idleDesc
                    : status === 'searching'
                    ? t.searchingDesc
                    : t.connectedDesc}
                </p>
                <div className="mt-5 flex gap-2 justify-center">
                  <div className="px-3.5 py-1.5 rounded-lg bg-black/80 border border-white/25 text-xs flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                    <span>Web & Mobile</span>
                  </div>
                  <div className="px-3.5 py-1.5 rounded-lg bg-black/80 border border-white/25 text-xs flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                    <span>UZ / RU / EN</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {status === 'idle' ? (
              <button
                type="button"
                onClick={handleStartSearch}
                className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white font-bold text-lg flex flex-col items-center justify-center gap-1.5 shadow-md border border-blue-300/40 cursor-pointer"
              >
                <Search className="w-5 h-5" />
                <span>{t.start}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white font-bold text-lg flex flex-col items-center justify-center gap-1.5 shadow-md border border-blue-300/40 cursor-pointer"
              >
                <SkipForward className="w-5 h-5" />
                <span>{t.next}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleStop}
              disabled={status === 'idle'}
              className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-[#d59aa0] to-[#c4838a] hover:from-[#deacb1] hover:to-[#ce9097] disabled:opacity-60 text-white font-bold text-lg flex flex-col items-center justify-center gap-1.5 shadow-md border border-white/40 cursor-pointer"
            >
              <Square className="w-5 h-5" />
              <span>{t.stop}</span>
            </button>

            <button
              type="button"
              onClick={() => setRegion((prev) => REGIONS[(REGIONS.indexOf(prev) + 1) % REGIONS.length])}
              className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] text-slate-800 font-semibold text-sm flex flex-col items-center justify-center gap-1 shadow-md border border-white/80 cursor-pointer"
            >
              <div className="flex items-center gap-1">
                <span>{t.country}</span>
                <Globe className="w-4 h-4 text-rose-500" />
              </div>
              <span className="text-xs text-slate-500">{region}</span>
            </button>

            <button
              type="button"
              onClick={() => setGender((prev) => GENDERS[(GENDERS.indexOf(prev) + 1) % GENDERS.length])}
              className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] text-slate-800 font-semibold text-sm flex flex-col items-center justify-center gap-1 shadow-md border border-white/80 cursor-pointer"
            >
              <div className="flex items-center gap-1">
                <span>{t.gender}</span>
                <span className="w-5 h-5 rounded-full bg-sky-500 text-white inline-flex items-center justify-center">
                  <User className="w-3 h-3" />
                </span>
              </div>
              <span className="text-xs text-slate-500">{gender}</span>
            </button>
          </div>
        </section>

        {/* O'NG OYNA: Sizning yuzingiz oynasi — rasm, edit va stikerlar shu yerda saqlanib tayyor turadi */}
        <section className="flex flex-col bg-white border border-slate-900/15 shadow-sm rounded-xl overflow-hidden">
          <div className="relative h-60 sm:h-72 lg:flex-1 min-h-[240px] bg-[#5b5e62] flex items-center justify-center overflow-hidden">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover scale-x-[-1] ${mediaMode === 'av' && camEnabled ? 'block' : 'hidden'}`}
            />

            {(mediaMode !== 'av' || !camEnabled) && (
              <div className="text-center text-zinc-200 px-4">
                <VideoOff className="w-8 h-8 mx-auto mb-1.5 text-zinc-300" />
                <p className="text-xs sm:text-sm font-medium">
                  {mediaMode !== 'av' ? t.noCamera : t.camOff}
                </p>
              </div>
            )}

            {/* Sizning yuzingiz oynasida tayyor turgan rasm */}
            {myPhoto?.url && (
              <img
                src={myPhoto.url}
                alt={myPhoto.name}
                className="absolute bottom-3 left-3 z-20 w-28 h-20 object-cover rounded-lg border-2 border-white/70 shadow-lg"
              />
            )}

            {/* Sizning yuzingiz oynasida tayyor turgan 1 ta edit video */}
            {myEdit?.url && (
              <video
                src={myEdit.url}
                autoPlay={!myEdit.paused}
                muted
                loop
                playsInline
                className="absolute bottom-3 right-3 z-20 w-32 h-20 object-cover rounded-lg border-2 border-amber-300/80 shadow-lg bg-black"
              />
            )}

            {/* Sizning yuzingiz oynasida saqlangan stikerlar */}
            {myStickers.map((st) => (
              <div
                key={st.id}
                style={{ left: `${st.x}%`, top: `${st.y}%` }}
                className="absolute z-20 text-3xl pointer-events-none drop-shadow-lg"
              >
                {st.sticker}
              </div>
            ))}

            {status === 'connected' && (
              <button
                type="button"
                onClick={handleRequestSavePartner}
                className="absolute top-3 left-3 z-30 px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>{t.savePartner}</span>
              </button>
            )}

            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 z-10 pointer-events-none">
              <button
                type="button"
                onClick={() => setFullscreen((p) => !p)}
                className="pointer-events-auto w-44 py-2 rounded-md bg-black/45 hover:bg-black/65 text-white text-sm font-medium border border-white/25 backdrop-blur-[2px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
                <span>{fullscreen ? t.exitFullscreen : t.fullscreen}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSettings((p) => !p)}
                className="pointer-events-auto w-44 py-2 rounded-md bg-black/45 hover:bg-black/65 text-white text-sm font-medium border border-white/25 backdrop-blur-[2px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>{t.settings}</span>
              </button>
            </div>
          </div>

          {showSettings && (
            <div className="px-3 py-2 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">{t.settings}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={toggleCamera}
                  disabled={mediaMode !== 'av'}
                  className="px-2.5 py-1 rounded bg-slate-800 text-white text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  {camEnabled ? <Video className="w-3.5 h-3.5 text-emerald-400" /> : <VideoOff className="w-3.5 h-3.5 text-rose-400" />}
                  <span>{camEnabled ? t.camOn : t.camOffShort}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleMic}
                  disabled={mediaMode !== 'av'}
                  className="px-2.5 py-1 rounded bg-slate-800 text-white text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  {micEnabled ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <MicOff className="w-3.5 h-3.5 text-rose-400" />}
                  <span>{micEnabled ? t.micOn : t.micOffShort}</span>
                </button>
              </div>
            </div>
          )}

          <div className="px-3 py-2 bg-[#dfeaf5] border-t border-slate-200 flex items-start gap-2.5 text-xs text-slate-700">
            <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5 font-bold">
              F
            </div>
            <p className="leading-snug">{t.rulesText}</p>
          </div>

          {messages.length > 0 && (
            <div className="max-h-48 overflow-y-auto px-3 py-2 space-y-2 bg-white border-t border-slate-100">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.sender === 'me' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-xl px-3 py-1.5 text-xs sm:text-sm space-y-1.5 ${
                      msg.sender === 'me'
                        ? 'bg-blue-600 text-white'
                        : msg.sender === 'system'
                        ? 'bg-slate-100 text-slate-500'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {msg.kind === 'image' && msg.fileUrl && (
                      <img src={msg.fileUrl} alt={msg.fileName} className="max-h-40 rounded-lg object-cover" />
                    )}
                    {msg.kind === 'video' && msg.fileUrl && (
                      <video src={msg.fileUrl} controls className="max-h-44 rounded-lg bg-black" />
                    )}
                    {msg.kind === 'audio' && msg.fileUrl && (
                      <audio src={msg.fileUrl} controls className="h-8 max-w-full" />
                    )}
                    {msg.kind === 'sticker' ? (
                      <span className="text-3xl leading-none block">{msg.sticker}</span>
                    ) : (
                      msg.text && <div className="break-words">{msg.text}</div>
                    )}

                    {msg.fileUrl && (
                      <a
                        href={msg.fileUrl}
                        download={msg.fileName || 'flowvip-media'}
                        className={`inline-flex items-center gap-1 text-[11px] underline ${
                          msg.sender === 'me' ? 'text-blue-100' : 'text-blue-600'
                        }`}
                      >
                        <Download className="w-3 h-3" />
                        <span>{t.download}</span>
                      </a>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 px-1">{msg.time}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
          )}

          <form onSubmit={handleSendMessage} className="relative px-3 py-2 bg-white border-t border-slate-200 flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*,audio/*"
              onChange={handleFileAttach}
              className="hidden"
            />

            {showPicker && (
              <div className="absolute bottom-12 right-12 bg-white border border-slate-200 shadow-lg rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 z-20">
                {STICKERS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleSendStickerInChat(st)}
                    className="hover:scale-125 transition text-lg cursor-pointer"
                  >
                    {st}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={status !== 'connected'}
              title={t.attachFile}
              className="text-slate-500 hover:text-blue-600 disabled:text-slate-300 p-1 cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={status !== 'connected'}
              placeholder={status === 'connected' ? t.chatPlaceholder : t.chatDisabledPlaceholder}
              className="flex-1 bg-transparent outline-none text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 py-1"
            />

            <button
              type="button"
              onClick={() => setShowPicker((p) => !p)}
              disabled={status !== 'connected'}
              title={t.stickerPicker}
              className="text-slate-400 hover:text-slate-600 disabled:text-slate-200 p-1 cursor-pointer"
            >
              <Smile className="w-4 h-4" />
            </button>

            <button
              type="submit"
              disabled={status !== 'connected' || !draft.trim()}
              className="text-blue-600 hover:text-blue-500 disabled:text-slate-300 p-1 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      </main>

      {showWidget && (
        <FloatingMediaWidget
          t={t}
          onClose={() => setShowWidget(false)}
          onSetMyEdit={setMyEdit}
          onSetMyPhoto={setMyPhoto}
          onAddMySticker={handleAddMySticker}
          onClearMyStage={handleClearMyStage}
        />
      )}

      <AccountModal
        t={t}
        open={showAccountModal}
        onClose={() => setShowAccountModal(false)}
        recoveryKey={recoveryKey}
        onRestoreKey={handleRestoreKey}
        savedPartners={savedPartners}
        incomingSaveRequest={incomingSaveRequest}
        onRespondSaveRequest={handleRespondSaveRequest}
      />
    </div>
  );
}
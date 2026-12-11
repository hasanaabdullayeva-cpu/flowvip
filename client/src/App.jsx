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
  Square,
  SkipForward,
  Paperclip,
  Download,
  BookmarkPlus,
  KeyRound,
  Film,
  Image as ImageIcon,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import { TRANSLATIONS } from './i18n';
import AccountModal from './components/AccountModal';

const SIGNALING_URL =
  import.meta.env.VITE_SIGNALING_URL || 'http://localhost:3001';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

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

  const [camEnabled, setCamEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [incomingSaveRequest, setIncomingSaveRequest] = useState(null);
  const [showPicker, setShowPicker] = useState(false);

  // Maksimal 1 ta edit video va bir nechta rasm (chat oynasi ichida sudraladi)
  const [myEdit, setMyEdit] = useState(null); // { url, name, paused }
  const [photos, setPhotos] = useState([]);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [cardPos, setCardPos] = useState({ x: 16, y: 16 }); // chat maydoni ichidagi koordinata

  // Ekranda yurguzib/surib qo'yiladigan stikerlar
  const [screenStickers, setScreenStickers] = useState([]); // [{ id, sticker, x, y }]
  const [peerStage, setPeerStage] = useState(null);

  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const pcRef = useRef(null);
  const partnerIdRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const editInputRef = useRef(null);
  const photosInputRef = useRef(null);
  const chatBoxRef = useRef(null);
  const stageBoxRef = useRef(null);
  const editPlayerRef = useRef(null);

  const dragCardRef = useRef({ active: false, offsetX: 0, offsetY: 0 });
  const dragStickerIdRef = useRef(null);

  const currentPhoto = photos[photoIdx] || null;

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
      photoName: currentPhoto?.name || null,
      photoIndex: photoIdx,
      photoTotal: photos.length,
      stickers: screenStickers,
    };
    if (status === 'connected' && socketRef.current) {
      socketRef.current.emit('stage-sync', myStageRef.current);
    }
  }, [myEdit, currentPhoto, photoIdx, photos.length, screenStickers, status]);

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

  // Chat ichidagi rasm/video kartani surish + ekrandagi stikerlarni yurguzish
  useEffect(() => {
    function handlePointerMove(e) {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;

      if (dragCardRef.current.active && chatBoxRef.current) {
        const rect = chatBoxRef.current.getBoundingClientRect();
        const maxX = Math.max(8, rect.width - 220);
        const maxY = Math.max(8, rect.height - 150);
        setCardPos({
          x: Math.min(maxX, Math.max(8, clientX - rect.left - dragCardRef.current.offsetX)),
          y: Math.min(maxY, Math.max(8, clientY - rect.top - dragCardRef.current.offsetY)),
        });
      }

      if (dragStickerIdRef.current && stageBoxRef.current) {
        const rect = stageBoxRef.current.getBoundingClientRect();
        const xPct = Math.min(90, Math.max(5, ((clientX - rect.left) / rect.width) * 100));
        const yPct = Math.min(88, Math.max(5, ((clientY - rect.top) / rect.height) * 100));
        setScreenStickers((prev) =>
          prev.map((st) =>
            st.id === dragStickerIdRef.current ? { ...st, x: xPct, y: yPct } : st
          )
        );
      }
    }

    function handlePointerUp() {
      dragCardRef.current.active = false;
      dragStickerIdRef.current = null;
    }

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('touchmove', handlePointerMove, { passive: false });
    window.addEventListener('touchend', handlePointerUp);

    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerUp);
    };
  }, []);

  function startCardDrag(e) {
    if (!chatBoxRef.current) return;
    const rect = chatBoxRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragCardRef.current = {
      active: true,
      offsetX: clientX - rect.left - cardPos.x,
      offsetY: clientY - rect.top - cardPos.y,
    };
  }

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
    socketRef.current?.emit('find-partner');
  }

  function handleNext() {
    closePeerConnection();
    setMessages([]);
    setStatus('searching');
    socketRef.current?.emit('next-partner');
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

  // Maksimal 1 ta edit video tanlash
  function handleSelectEdit(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setMyEdit({ url, name: file.name, paused: false });
    setTimeout(() => {
      editPlayerRef.current?.play().catch(() => {});
    }, 50);
    e.target.value = '';
  }

  function toggleEditPlay() {
    const vid = editPlayerRef.current;
    if (!vid || !myEdit) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setMyEdit((prev) => (prev ? { ...prev, paused: false } : null));
    } else {
      vid.pause();
      setMyEdit((prev) => (prev ? { ...prev, paused: true } : null));
    }
  }

  // Bir nechta rasm tanlash va almashtirish
  function handleSelectPhotos(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const mapped = files.map((f) => ({
      name: f.name,
      url: URL.createObjectURL(f),
    }));
    setPhotos(mapped);
    setPhotoIdx(0);
    e.target.value = '';
  }

  function switchPhoto(delta) {
    if (!photos.length) return;
    setPhotoIdx((prev) => (prev + delta + photos.length) % photos.length);
  }

  // Stiker qo'shish (keyin xohlagan joyga yurguzib surish mumkin)
  function addStickerToStage(sticker) {
    setScreenStickers((prev) => [
      ...prev.slice(-11),
      {
        id: `${Date.now()}-${Math.random()}`,
        sticker,
        x: 20 + Math.floor(Math.random() * 55),
        y: 20 + Math.floor(Math.random() * 50),
      },
    ]);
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
      {/* Yashirin fayl inputlari (Edit max 1 ta va Rasmlar) */}
      <input
        ref={editInputRef}
        type="file"
        accept="video/*"
        onChange={handleSelectEdit}
        className="hidden"
      />
      <input
        ref={photosInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleSelectPhotos}
        className="hidden"
      />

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
        {/* CHAP USTUN: Suhbatdosh + stikerlarni yurguzib surish maydoni + pastki tugmalar */}
        <section className="flex flex-col gap-2.5">
          <div
            ref={stageBoxRef}
            className="relative bg-[#2b2e33] text-white rounded-xl overflow-hidden border border-slate-900/15 shadow-sm flex items-center justify-center min-h-[300px] sm:min-h-[430px] lg:flex-1 select-none"
          >
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover ${hasRemoteStream ? 'block' : 'hidden'}`}
            />

            {/* Xohlagan joyga yurguzib/surib qo'yiladigan stikerlar */}
            {screenStickers.map((st) => (
              <div
                key={st.id}
                onMouseDown={() => {
                  dragStickerIdRef.current = st.id;
                }}
                onTouchStart={() => {
                  dragStickerIdRef.current = st.id;
                }}
                style={{ left: `${st.x}%`, top: `${st.y}%` }}
                className="absolute z-30 text-3xl sm:text-4xl cursor-grab active:cursor-grabbing drop-shadow-lg -translate-x-1/2 -translate-y-1/2"
                title="Surib ko‘chiring"
              >
                {st.sticker}
              </div>
            ))}

            {status === 'connected' && peerStage && (
              <>
                {(peerStage.stickers || []).map((st) => (
                  <div
                    key={`peer-${st.id}`}
                    style={{ left: `${st.x}%`, top: `${st.y}%` }}
                    className="absolute z-20 text-3xl sm:text-4xl pointer-events-none drop-shadow-lg -translate-x-1/2 -translate-y-1/2"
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
              <div className="px-6 py-8 text-center max-w-md flex flex-col items-center z-10 pointer-events-none">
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

          {/* 4 ta pastki tugma ("Davlat" va "Jinsingiz" o'rniga: 1 Edit video va Rasm almashtirish) */}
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
              onClick={() => editInputRef.current?.click()}
              className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] text-slate-800 font-semibold text-sm flex flex-col items-center justify-center gap-1 shadow-md border border-white/80 px-2 text-center cursor-pointer"
            >
              <Film className="w-4 h-4 text-blue-600" />
              <span>Edit (Max 1)</span>
              <span className="text-[11px] text-slate-500 truncate max-w-full">
                {myEdit ? myEdit.name : 'Tanlash'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (photos.length > 1) {
                  switchPhoto(1);
                } else {
                  photosInputRef.current?.click();
                }
              }}
              onDoubleClick={() => photosInputRef.current?.click()}
              className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] text-slate-800 font-semibold text-sm flex flex-col items-center justify-center gap-1 shadow-md border border-white/80 px-2 text-center cursor-pointer"
              title="1 marta bosish: rasm almashtirish | 2 marta bosish: yangi rasm tanlash"
            >
              <ImageIcon className="w-4 h-4 text-emerald-600" />
              <span>{photos.length > 1 ? 'Rasm Almash' : 'Rasmlar'}</span>
              <span className="text-[11px] text-slate-500">
                {photos.length > 0 ? `${photoIdx + 1}/${photos.length}` : 'Tanlash'}
              </span>
            </button>
          </div>
        </section>

        {/* O'NG USTUN: Kamera + qoidalar + chat oynasi ichida sudraladigan rasm/edit ramka */}
        <section className="flex flex-col bg-white border border-slate-900/15 shadow-sm rounded-xl overflow-hidden">
          <div className="relative h-56 sm:h-68 bg-[#5b5e62] flex items-center justify-center overflow-hidden">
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

            {status === 'connected' && (
              <button
                type="button"
                onClick={handleRequestSavePartner}
                className="absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow cursor-pointer"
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

          {/* CHAT OYNASI ICHIDA: Xabarlar + xohlagan joyga sudraladigan rasm/edit ramka */}
          <div
            ref={chatBoxRef}
            className="relative flex-1 min-h-[210px] max-h-64 overflow-y-auto px-3 py-2 space-y-2 bg-white border-t border-slate-100"
          >
            {/* Chat oynasi ichida sudraladigan aniq rasm yoki 1 ta edit video ramkasi */}
            {(currentPhoto || myEdit) && (
              <div
                onMouseDown={startCardDrag}
                onTouchStart={startCardDrag}
                style={{ left: `${cardPos.x}px`, top: `${cardPos.y}px` }}
                className="absolute z-30 w-52 rounded-xl bg-slate-900/95 text-white border border-blue-400/60 shadow-2xl p-1.5 cursor-grab active:cursor-grabbing select-none"
              >
                <div className="flex items-center justify-between text-[10px] text-slate-300 px-1 pb-1">
                  <span className="truncate font-medium">
                    {myEdit ? `Edit: ${myEdit.name}` : `Rasm ${photoIdx + 1}/${photos.length}`}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMyEdit(null);
                      setPhotos([]);
                      setPhotoIdx(0);
                    }}
                    className="text-rose-300 hover:text-rose-200 cursor-pointer"
                    title="Olib tashlash"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                {myEdit ? (
                  <div className="space-y-1">
                    <video
                      ref={editPlayerRef}
                      src={myEdit.url}
                      playsInline
                      loop
                      muted
                      className="w-full max-h-36 object-contain rounded-lg bg-black"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleEditPlay();
                      }}
                      className="w-full py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {myEdit.paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                      <span>{myEdit.paused ? t.play : t.pause}</span>
                    </button>
                  </div>
                ) : (
                  currentPhoto && (
                    <div className="space-y-1">
                      <img
                        src={currentPhoto.url}
                        alt={currentPhoto.name}
                        className="w-full max-h-36 object-contain rounded-lg bg-black"
                      />
                      {photos.length > 1 && (
                        <div className="flex items-center justify-between text-[11px]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              switchPhoto(-1);
                            }}
                            className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                          >
                            <ChevronLeft className="w-3 h-3" />
                          </button>
                          <span>
                            {photoIdx + 1}/{photos.length}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              switchPhoto(1);
                            }}
                            className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                          >
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  )
                )}
              </div>
            )}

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
                    <img src={msg.fileUrl} alt={msg.fileName} className="max-h-40 rounded-lg object-contain bg-black/5" />
                  )}
                  {msg.kind === 'video' && msg.fileUrl && (
                    <video src={msg.fileUrl} controls className="max-h-44 rounded-lg bg-black object-contain" />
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

          <form onSubmit={handleSendMessage} className="relative px-3 py-2 bg-white border-t border-slate-200 flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*,audio/*"
              onChange={handleFileAttach}
              className="hidden"
            />

            {showPicker && (
              <div className="absolute bottom-12 right-12 bg-white border border-slate-200 shadow-lg rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 z-40">
                {STICKERS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      addStickerToStage(st);
                      handleSendStickerInChat(st);
                    }}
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
              title={t.stickerPicker}
              className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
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
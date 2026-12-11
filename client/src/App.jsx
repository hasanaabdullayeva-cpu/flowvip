import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  SkipForward,
  Send,
  Search,
  Square,
  MessageSquare,
  Users,
  RefreshCw,
} from 'lucide-react';

// Agar signaling server boshqa manzilda (masalan, Render'da) bo'lsa, VITE_SIGNALING_URL ga bering
const SIGNALING_URL =
  import.meta.env.VITE_SIGNALING_URL || 'http://localhost:3001';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export default function App() {
  const [status, setStatus] = useState('idle'); // 'idle' | 'searching' | 'connected'
  const [onlineCount, setOnlineCount] = useState(1);
  const [mediaMode, setMediaMode] = useState('av'); // 'av' | 'text-only'
  const [mediaNotice, setMediaNotice] = useState('');

  const [camEnabled, setCamEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');

  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const pcRef = useRef(null);
  const partnerIdRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function ensureLocalMedia() {
    if (localStreamRef.current) {
      return localStreamRef.current;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaMode('text-only');
      setMediaNotice('Brauzerda media API cheklangan — matnli rejim faol.');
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
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch {
      // Kamera/mikrofon yo'q yoki ruxsat berilmasa ham matnli chat ishlayveradi
      setMediaMode('text-only');
      setMediaNotice(
        'Kamera yoki mikrofon topilmadi/ruxsat berilmadi — gibrid matnli chat rejimida ishlaysiz.'
      );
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
    pendingCandidatesRef.current = [];
    setHasRemoteStream(false);
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
  }

  async function createPeerConnection(remoteId, isInitiator) {
    closePeerConnection();
    partnerIdRef.current = remoteId;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    const localStream = await ensureLocalMedia();
    if (localStream) {
      localStream.getTracks().forEach((track) => {
        pc.addTrack(track, localStream);
      });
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
      if (
        pc.connectionState === 'failed' ||
        pc.connectionState === 'disconnected' ||
        pc.connectionState === 'closed'
      ) {
        setHasRemoteStream(false);
      }
    };

    if (isInitiator) {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await pc.setLocalDescription(offer);
      socketRef.current?.emit('webrtc-signal', {
        to: remoteId,
        signal: { type: 'offer', sdp: offer },
      });
    }
  }

  async function handleIncomingSignal({ from, signal }) {
    if (!signal) return;

    if (signal.type === 'offer') {
      if (!pcRef.current || partnerIdRef.current !== from) {
        await createPeerConnection(from, false);
      }
      const pc = pcRef.current;
      if (!pc) return;

      await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

      while (pendingCandidatesRef.current.length > 0) {
        const cand = pendingCandidatesRef.current.shift();
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      }

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socketRef.current?.emit('webrtc-signal', {
        to: from,
        signal: { type: 'answer', sdp: answer },
      });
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
  }

  useEffect(() => {
    const socket = io(SIGNALING_URL, {
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('online-count', (count) => {
      setOnlineCount(count);
    });

    socket.on('waiting', () => {
      closePeerConnection();
      setStatus('searching');
    });

    socket.on('matched', async ({ partnerId, initiator }) => {
      setMessages([
        {
          id: Date.now(),
          sender: 'system',
          text: 'Suhbatdosh topildi! Salom ayting.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setStatus('connected');
      await createPeerConnection(partnerId, initiator);
    });

    socket.on('partner-left', () => {
      closePeerConnection();
      setStatus('searching');
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          sender: 'system',
          text: 'Suhbatdosh chiqdi. Yangi foydalanuvchi qidirilmoqda...',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    });

    socket.on('idle', () => {
      closePeerConnection();
      setStatus('idle');
    });

    socket.on('webrtc-signal', async (payload) => {
      try {
        await handleIncomingSignal(payload);
      } catch (err) {
        console.error('WebRTC signal error:', err);
      }
    });

    socket.on('chat-message', ({ text, time }) => {
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}-${Math.random()}`, sender: 'peer', text, time },
      ]);
    });

    return () => {
      closePeerConnection();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      socket.disconnect();
    };
  }, []);

  // Kamera yoqilganda localVideoRef ga stream bog'lash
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

  function handleSendMessage(e) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || status !== 'connected') return;

    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    socketRef.current?.emit('chat-message', { text: trimmed });
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, sender: 'me', text: trimmed, time },
    ]);
    setDraft('');
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {/* Yuqori panel */}
      <header className="border-b border-zinc-800 bg-zinc-900/80 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-3 w-3 rounded-full bg-emerald-400 inline-block" />
          <h1 className="font-bold text-lg tracking-tight">FlowVIP Hybrid Roulette</h1>
          <span className="text-xs px-2.5 py-1 rounded-full bg-zinc-800 text-zinc-300">
            {mediaMode === 'av' ? 'Video + Audio + Chat' : 'Text-Only Hybrid'}
          </span>
        </div>

        <div className="flex items-center gap-3 text-sm text-zinc-300">
          <div className="flex items-center gap-1.5 bg-zinc-800/90 px-3 py-1.5 rounded-full">
            <Users className="w-4 h-4 text-emerald-400" />
            <span>Online: {onlineCount}</span>
          </div>
          <span className="text-xs text-zinc-400">
            {status === 'idle' && 'Tayyor'}
            {status === 'searching' && 'Qidirilmoqda...'}
            {status === 'connected' && 'Ulangan'}
          </span>
        </div>
      </header>

      {mediaNotice && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 text-amber-200 text-xs sm:text-sm px-4 py-2 flex items-center justify-between gap-2">
          <span>{mediaNotice}</span>
          <button
            type="button"
            onClick={ensureLocalMedia}
            className="underline font-medium shrink-0 flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Kamerani tekshirish
          </button>
        </div>
      )}

      {/* Asosiy gibrid maydon: Video + Chat */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-3 sm:p-4 max-w-7xl w-full mx-auto">
        {/* Video / Suhbatdosh maydoni */}
        <section className="lg:col-span-8 flex flex-col gap-3">
          <div className="relative flex-1 min-h-[280px] sm:min-h-[380px] bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex items-center justify-center">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover ${
                hasRemoteStream ? 'block' : 'hidden'
              }`}
            />

            {!hasRemoteStream && (
              <div className="text-center px-6 py-10 max-w-md">
                {status === 'idle' && (
                  <>
                    <Video className="w-12 h-12 mx-auto mb-3 text-zinc-500" />
                    <p className="text-base font-medium text-zinc-200">
                      Tasodifiy suhbatni boshlashga tayyor
                    </p>
                    <p className="text-sm text-zinc-400 mt-1">
                      Telefon, planshet yoki kompyuterdan kiring. Kamera bo‘lmasa ham
                      matnli chat orqali suhbatlashishingiz mumkin.
                    </p>
                  </>
                )}
                {status === 'searching' && (
                  <>
                    <Search className="w-11 h-11 mx-auto mb-3 text-emerald-400 animate-pulse" />
                    <p className="text-base font-medium text-zinc-200">
                      Suhbatdosh qidirilmoqda...
                    </p>
                    <p className="text-sm text-zinc-400 mt-1">
                      Boshqa foydalanuvchi ulanishi kutilmoqda.
                    </p>
                  </>
                )}
                {status === 'connected' && (
                  <>
                    <MessageSquare className="w-11 h-11 mx-auto mb-3 text-sky-400" />
                    <p className="text-base font-medium text-zinc-200">
                      Suhbatdosh bilan bog‘landingiz
                    </p>
                    <p className="text-sm text-zinc-400 mt-1">
                      Suhbatdoshda kamera yo‘q bo‘lishi yoki video hali yuklanayotgan
                      bo‘lishi mumkin. O‘ng tarafdagi chatdan yozing!
                    </p>
                  </>
                )}
              </div>
            )}

            {/* O'z kamerangiz (Picture-in-Picture) */}
            <div className="absolute bottom-3 right-3 w-28 sm:w-40 aspect-video rounded-xl overflow-hidden border border-zinc-700 bg-zinc-950 shadow-lg">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover scale-x-[-1] ${
                  mediaMode === 'av' && camEnabled ? 'block' : 'hidden'
                }`}
              />
              {(mediaMode !== 'av' || !camEnabled) && (
                <div className="w-full h-full flex flex-col items-center justify-center text-[11px] text-zinc-400 px-2 text-center">
                  <VideoOff className="w-4 h-4 mb-1" />
                  <span>{mediaMode !== 'av' ? 'Kamera yo‘q' : 'Kamera o‘chiq'}</span>
                </div>
              )}
            </div>
          </div>

          {/* Boshqaruv tugmalari */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900 border border-zinc-800 rounded-2xl p-3">
            <div className="flex items-center gap-2">
              {status === 'idle' ? (
                <button
                  type="button"
                  onClick={handleStartSearch}
                  className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold px-5 py-2.5 rounded-xl flex items-center gap-2 transition cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  Boshlash
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 transition cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                    Next
                  </button>
                  <button
                    type="button"
                    onClick={handleStop}
                    className="bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium px-4 py-2.5 rounded-xl flex items-center gap-2 transition cursor-pointer"
                  >
                    <Square className="w-4 h-4" />
                    To‘xtatish
                  </button>
                </>
              )}
            </div>

            {mediaMode === 'av' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleCamera}
                  className={`p-2.5 rounded-xl border transition cursor-pointer ${
                    camEnabled
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-100 hover:bg-zinc-700'
                      : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                  }`}
                  title={camEnabled ? 'Kamerani o‘chirish' : 'Kamerani yoqish'}
                >
                  {camEnabled ? (
                    <Video className="w-4 h-4" />
                  ) : (
                    <VideoOff className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleMic}
                  className={`p-2.5 rounded-xl border transition cursor-pointer ${
                    micEnabled
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-100 hover:bg-zinc-700'
                      : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                  }`}
                  title={micEnabled ? 'Mikrofonni o‘chirish' : 'Mikrofonni yoqish'}
                >
                  {micEnabled ? (
                    <Mic className="w-4 h-4" />
                  ) : (
                    <MicOff className="w-4 h-4" />
                  )}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Matnli chat paneli */}
        <aside className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-2xl flex flex-col h-[360px] lg:h-auto overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <h2 className="font-semibold text-sm">Jonli Chat</h2>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-zinc-500 text-center px-4">
                Suhbatdoshga ulanganingizda xabarlar shu yerda ko‘rinadi.
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.sender === 'system') {
                  return (
                    <div
                      key={msg.id}
                      className="text-center text-[11px] text-zinc-400 bg-zinc-800/60 rounded-lg py-1.5 px-2.5"
                    >
                      {msg.text}
                    </div>
                  );
                }
                const isMe = msg.sender === 'me';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isMe ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm break-words ${
                        isMe
                          ? 'bg-emerald-500 text-zinc-950 font-medium'
                          : 'bg-zinc-800 text-zinc-100'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-zinc-500 mt-0.5 px-1">
                      {msg.time}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-zinc-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={status !== 'connected'}
              placeholder={
                status === 'connected'
                  ? 'Xabar yozing...'
                  : 'Avval suhbatdoshga ulaning'
              }
              className="flex-1 bg-zinc-950 border border-zinc-800 focus:border-emerald-500 outline-none rounded-xl px-3.5 py-2 text-sm disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={status !== 'connected' || !draft.trim()}
              className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 p-2.5 rounded-xl transition cursor-pointer"
              title="Yuborish"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      </main>
    </div>
  );
}
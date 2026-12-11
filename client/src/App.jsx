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
  Minimize2,
  SlidersHorizontal,
  Sparkles,
  Smartphone,
  ShieldCheck,
  Smile,
  Globe,
  User,
  Square,
  SkipForward
} from 'lucide-react';

const SIGNALING_URL = import.meta.env.VITE_SIGNALING_URL || 'http://localhost:3001';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const REGIONS = ['Barcha davlatlar', 'O‘zbekiston', 'MDH', 'Yevropa'];
const GENDERS = ['Ko‘rsatilmagan', 'Yigit', 'Qiz'];

export default function App() {
  const [status, setStatus] = useState('idle'); // 'idle' | 'searching' | 'connected'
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
    if (localStreamRef.current) return localStreamRef.current;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaMode('text-only');
      setMediaNotice('Media API mavjud emas — matnli rejim.');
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
      setMediaNotice('Kamera/mikrofon ruxsat berilmadi — gibrid matnli chat.');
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
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
  }

  async function createPeerConnection(remoteId, isInitiator) {
    closePeerConnection();
    partnerIdRef.current = remoteId;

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
      socketRef.current?.emit('webrtc-signal', { to: remoteId, signal: { type: 'offer', sdp: offer } });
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

    socket.on('matched', async ({ partnerId, initiator }) => {
      setMessages([{ id: Date.now(), sender: 'system', text: 'Suhbatdosh topildi! Salom yozing.', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
      setStatus('connected');
      await createPeerConnection(partnerId, initiator);
    });

    socket.on('partner-left', () => {
      closePeerConnection();
      setStatus('searching');
      setMessages((prev) => [...prev, { id: Date.now(), sender: 'system', text: 'Suhbatdosh chiqdi. Qidirilmoqda...', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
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

    socket.on('chat-message', ({ text, time }) => {
      setMessages((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, sender: 'peer', text, time }]);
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

  function handleSendMessage(e) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || status !== 'connected') return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    socketRef.current?.emit('chat-message', { text: trimmed });
    setMessages((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, sender: 'me', text: trimmed, time }]);
    setDraft('');
  }

  return (
    <div className="min-h-screen bg-[#b7cde2] text-slate-900 flex flex-col font-sans">
      {/* Top navbar */}
      <header className="bg-slate-950 text-white px-4 py-2 flex items-center justify-between border-b border-white/10 text-xs sm:text-sm">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="font-bold">FlowVIP</span>
          <span className="text-slate-400 hidden sm:inline">• FlowVIP Hybrid Roulette</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="bg-white/10 px-2.5 py-0.5 rounded-full text-[11px]">{onlineCount} foydalanuvchi onlayn</span>
          <span className="bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full text-[11px]">Onlayn: {onlineCount}</span>
          <span className="text-slate-300 text-[11px]">{status === 'idle' ? 'Tayyor' : status === 'searching' ? 'Qidirilmoqda' : 'Ulangan'}</span>
        </div>
      </header>

      {mediaNotice && (
        <div className="bg-amber-950 text-amber-200 px-4 py-1.5 text-xs flex justify-between items-center">
          <span>{mediaNotice}</span>
          <button onClick={ensureLocalMedia} className="underline cursor-pointer">Tekshirish</button>
        </div>
      )}

      {/* Main split view */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-2 sm:p-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Left column */}
        <section className="flex flex-col gap-2.5">
          <div className="relative bg-[#2b2e33] text-white rounded-xl overflow-hidden border border-slate-900/15 shadow-sm flex items-center justify-center min-h-[300px] sm:min-h-[430px] lg:flex-1">
            <video ref={remoteVideoRef} autoPlay playsInline className={`w-full h-full object-cover ${hasRemoteStream ? 'block' : 'hidden'}`} />
            {!hasRemoteStream && (
              <div className="px-6 py-8 text-center max-w-md flex flex-col items-center z-10">
                <div className="w-20 h-20 rounded-full border-4 border-white/90 bg-white/10 flex items-center justify-center mb-3 shadow-md">
                  {status === 'searching' ? <Search className="w-9 h-9 text-emerald-400 animate-pulse" /> : <Sparkles className="w-9 h-9 text-white" />}
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">FlowVIP</h1>
                <div className="mt-2 inline-flex items-center gap-2 text-xs sm:text-sm text-slate-200 bg-black/20 px-3 py-1 rounded-full border border-white/10">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span>{onlineCount} foydalanuvchi onlayn</span>
                </div>
                <p className="mt-3 text-xs text-slate-300 max-w-xs leading-relaxed">
                  {status === 'idle' && 'Suhbatni boshlash uchun pastdagi «Start» tugmasini bosing. Kamera bo‘lmasa ham chatda yozishishingiz mumkin.'}
                  {status === 'searching' && 'Suhbatdosh qidirilmoqda... Boshqa foydalanuvchi ulanishi kutilmoqda.'}
                  {status === 'connected' && 'Suhbatdoshga ulandingiz. Video kutilmoqda yoki chatdan yozing.'}
                </p>
                <div className="mt-5 flex gap-2 justify-center">
                  <div className="px-3.5 py-1.5 rounded-lg bg-black/80 border border-white/25 text-xs flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                    <span>Web & Mobile</span>
                  </div>
                  <div className="px-3.5 py-1.5 rounded-lg bg-black/80 border border-white/25 text-xs flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                    <span>Hybrid Chat</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Buttons bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {status === 'idle' ? (
              <button onClick={handleStartSearch} className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white font-bold text-lg flex flex-col items-center justify-center gap-1.5 shadow-md border border-blue-300/40 cursor-pointer">
                <Search className="w-5 h-5" />
                <span>Start</span>
              </button>
            ) : (
              <button onClick={handleNext} className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white font-bold text-lg flex flex-col items-center justify-center gap-1.5 shadow-md border border-blue-300/40 cursor-pointer">
                <SkipForward className="w-5 h-5" />
                <span>Next</span>
              </button>
            )}

            <button onClick={handleStop} disabled={status === 'idle'} className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-[#d59aa0] to-[#c4838a] hover:from-[#deacb1] hover:to-[#ce9097] disabled:opacity-60 text-white font-bold text-lg flex flex-col items-center justify-center gap-1.5 shadow-md border border-white/40 cursor-pointer">
              <Square className="w-5 h-5" />
              <span>Stop</span>
            </button>

            <button onClick={() => setRegion(prev => REGIONS[(REGIONS.indexOf(prev) + 1) % REGIONS.length])} className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] text-slate-800 font-semibold text-sm flex flex-col items-center justify-center gap-1 shadow-md border border-white/80 cursor-pointer">
              <div className="flex items-center gap-1">
                <span>Davlat</span>
                <Globe className="w-4 h-4 text-rose-500" />
              </div>
              <span className="text-xs text-slate-500">{region}</span>
            </button>

            <button onClick={() => setGender(prev => GENDERS[(GENDERS.indexOf(prev) + 1) % GENDERS.length])} className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] text-slate-800 font-semibold text-sm flex flex-col items-center justify-center gap-1 shadow-md border border-white/80 cursor-pointer">
              <div className="flex items-center gap-1">
                <span>Jinsingiz</span>
                <span className="w-5 h-5 rounded-full bg-sky-500 text-white inline-flex items-center justify-center"><User className="w-3 h-3" /></span>
              </div>
              <span className="text-xs text-slate-500">{gender}</span>
            </button>
          </div>
        </section>

        {/* Right column */}
        <section className="flex flex-col bg-white border border-slate-900/15 shadow-sm rounded-xl overflow-hidden">
          <div className="relative h-60 sm:h-72 lg:flex-1 min-h-[240px] bg-[#5b5e62] flex items-center justify-center overflow-hidden">
            <video ref={localVideoRef} autoPlay playsInline muted className={`w-full h-full object-cover scale-x-[-1] ${mediaMode === 'av' && camEnabled ? 'block' : 'hidden'}`} />
            {(mediaMode !== 'av' || !camEnabled) && (
              <div className="text-center text-zinc-200 px-4">
                <VideoOff className="w-8 h-8 mx-auto mb-1.5 text-zinc-300" />
                <p className="text-xs sm:text-sm font-medium">{mediaMode !== 'av' ? 'Kamera topilmadi — matnli chat faol' : 'Kamerangiz o‘chirilgan'}</p>
              </div>
            )}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 z-10">
              <button onClick={() => setFullscreen(p => !p)} className="w-44 py-2 rounded-md bg-black/45 hover:bg-black/65 text-white text-sm font-medium border border-white/25 backdrop-blur-[2px] inline-flex items-center justify-center gap-2 cursor-pointer">
                <Maximize2 className="w-4 h-4" />
                <span>To‘liq ekran</span>
              </button>
              <button onClick={() => setShowSettings(p => !p)} className="w-44 py-2 rounded-md bg-black/45 hover:bg-black/65 text-white text-sm font-medium border border-white/25 backdrop-blur-[2px] inline-flex items-center justify-center gap-2 cursor-pointer">
                <SlidersHorizontal className="w-4 h-4" />
                <span>Sozlamalar</span>
              </button>
            </div>
          </div>

          {showSettings && (
            <div className="px-3 py-2 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Kamera va mikrofon sozlamalari</span>
              <div className="flex gap-2">
                <button onClick={toggleCamera} disabled={mediaMode !== 'av'} className="px-2.5 py-1 rounded bg-slate-800 text-white text-[11px] flex items-center gap-1 cursor-pointer">
                  {camEnabled ? <Video className="w-3.5 h-3.5 text-emerald-400" /> : <VideoOff className="w-3.5 h-3.5 text-rose-400" />}
                  <span>{camEnabled ? 'Kamera Yon' : 'Kamera O‘ch'}</span>
                </button>
                <button onClick={toggleMic} disabled={mediaMode !== 'av'} className="px-2.5 py-1 rounded bg-slate-800 text-white text-[11px] flex items-center gap-1 cursor-pointer">
                  {micEnabled ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <MicOff className="w-3.5 h-3.5 text-rose-400" />}
                  <span>{micEnabled ? 'Mik Yon' : 'Mik O‘ch'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="px-3 py-2 bg-[#dfeaf5] border-t border-slate-200 flex items-start gap-2.5 text-xs text-slate-700">
            <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5 font-bold">F</div>
            <p className="leading-snug">
              «Start» tugmasini bosib qoidalarga rioya qilishga rozilik bildirasiz. Har qanday qoida buzilishi cheklovga olib kelishi mumkin. Yuzingiz yaxshi ko‘rinib turishiga ishonch hosil qiling.
            </p>
          </div>

          {/* Messages list */}
          {messages.length > 0 && (
            <div className="max-h-36 overflow-y-auto px-3 py-2 space-y-1.5 bg-white border-t border-slate-100">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.sender === 'me' ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[85%] rounded-xl px-3 py-1 text-xs sm:text-sm ${msg.sender === 'me' ? 'bg-blue-600 text-white' : msg.sender === 'system' ? 'bg-slate-100 text-slate-500' : 'bg-slate-100 text-slate-800'}`}>
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-slate-400 px-1">{msg.time}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSendMessage} className="px-3 py-2 bg-white border-t border-slate-200 flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={status !== 'connected'}
              placeholder={status === 'connected' ? 'Xabar matnini shu yerga kiriting va Enter bosing' : 'Suhbatdoshga ulanganingizda xabar yozing'}
              className="flex-1 bg-transparent outline-none text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 py-1"
            />
            <button type="submit" disabled={status !== 'connected' || !draft.trim()} className="text-blue-600 hover:text-blue-500 disabled:text-slate-300 p-1 cursor-pointer">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
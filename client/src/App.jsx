import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  VolumeX,
  Volume2,
  Send,
  Search,
  Maximize2,
  Minimize2,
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
  Music,
  Play,
  Pause,
  ChevronRight,
  Trash2,
  Link2,
  Check,
  X,
} from 'lucide-react';
import { TRANSLATIONS } from './i18n';
import AccountModal from './components/AccountModal';

const SIGNALING_URL =
  import.meta.env.VITE_SIGNALING_URL || 'http://localhost:3001';

const TURN_URL = import.meta.env.VITE_TURN_URL;
const TURN_USER = import.meta.env.VITE_TURN_USER;
const TURN_PASS = import.meta.env.VITE_TURN_PASS;

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    // TURN bo'lmasa, turli tarmoqdagi (telefon mobil internet + kompyuter Wi-Fi) qurilmalar ko'p hollarda ulanmaydi
    ...(TURN_URL
      ? [{ urls: TURN_URL.split(','), username: TURN_USER, credential: TURN_PASS }]
      : []),
  ],
};

const STICKERS = ['🔥', '⚡', '👑', '🎧', '💥', '🕶️', '🚀', '❤️'];

const PRESET_MUSIC = [
  { id: 'track-1', title: 'Phonk Pulse', freq: 110, type: 'sawtooth' },
  { id: 'track-2', title: 'Midnight Synth', freq: 146.83, type: 'triangle' },
  { id: 'track-3', title: 'Arena Bass', freq: 82.41, type: 'square' },
];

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
  const [voiceMutedForPeer, setVoiceMutedForPeer] = useState(false);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [camHovered, setCamHovered] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [incomingSaveRequest, setIncomingSaveRequest] = useState(null);
  const [showPicker, setShowPicker] = useState(false);
  const [showMusicMenu, setShowMusicMenu] = useState(false);
  const [showCodeConnect, setShowCodeConnect] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');

  const [myEdit, setMyEdit] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [mediaOverlayPos, setMediaOverlayPos] = useState({ x: 14, y: 54 });
  const [myStickers, setMyStickers] = useState([]);
  const [activeMusic, setActiveMusic] = useState(null);
  const [peerStage, setPeerStage] = useState(null);

  const rootRef = useRef(null);
  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const pcRef = useRef(null);
  const partnerIdRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const pcReadyRef = useRef(null);
  const [rtcDebug, setRtcDebug] = useState('');
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const editInputRef = useRef(null);
  const photosInputRef = useRef(null);
  const musicInputRef = useRef(null);

  const localCamBoxRef = useRef(null);
  const editVideoElRef = useRef(null);
  const musicAudioElRef = useRef(null);
  const musicStreamTrackRef = useRef(null);
  const synthRef = useRef({ ctx: null, osc: null, dest: null });

  const dragTargetRef = useRef(null);
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  const currentPhoto = photos[photoIdx] || null;

  const myStageRef = useRef({
    editName: null,
    editPaused: false,
    photoName: null,
    photoIndex: 0,
    photoTotal: 0,
    musicTitle: null,
    stickers: [],
  });

  useEffect(() => {
    myStageRef.current = {
      editName: myEdit?.name || null,
      editPaused: Boolean(myEdit?.paused),
      photoName: currentPhoto?.name || null,
      photoIndex: photoIdx,
      photoTotal: photos.length,
      musicTitle: activeMusic?.playing ? activeMusic.title : null,
      stickers: myStickers,
    };
    if (status === 'connected' && socketRef.current) {
      socketRef.current.emit('stage-sync', myStageRef.current);
    }
  }, [myEdit, currentPhoto, photoIdx, photos.length, activeMusic, myStickers, status]);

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

  useEffect(() => {
    function onFsChange() {
      setFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  async function handleToggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        const target = rootRef.current || document.documentElement;
        if (target.requestFullscreen) {
          await target.requestFullscreen();
          setFullscreen(true);
          return;
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
        setFullscreen(false);
        return;
      }
    } catch {}
    setFullscreen((prev) => !prev);
  }

  useEffect(() => {
    function handleMove(e) {
      if (!dragTargetRef.current || !localCamBoxRef.current) return;
      const rect = localCamBoxRef.current.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;

      if (dragTargetRef.current === 'mediaBox') {
        const boxW = Math.min(208, rect.width - 16);
        const boxH = 148;
        const maxX = Math.max(8, rect.width - boxW);
        const maxY = Math.max(8, rect.height - boxH);
        setMediaOverlayPos({
          x: Math.min(maxX, Math.max(8, clientX - rect.left - dragOffsetRef.current.x)),
          y: Math.min(maxY, Math.max(8, clientY - rect.top - dragOffsetRef.current.y)),
        });
      } else {
        const xPct = Math.min(90, Math.max(6, ((clientX - rect.left) / rect.width) * 100));
        const yPct = Math.min(88, Math.max(6, ((clientY - rect.top) / rect.height) * 100));
        setMyStickers((prev) =>
          prev.map((st) =>
            st.id === dragTargetRef.current ? { ...st, x: xPct, y: yPct } : st
          )
        );
      }
    }

    function handleUp() {
      dragTargetRef.current = null;
    }

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleUp);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };
  }, []);

  function startDragMediaBox(e) {
    if (!localCamBoxRef.current) return;
    const rect = localCamBoxRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragTargetRef.current = 'mediaBox';
    dragOffsetRef.current = {
      x: clientX - rect.left - mediaOverlayPos.x,
      y: clientY - rect.top - mediaOverlayPos.y,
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
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.play().catch(() => {});
      }
      return stream;
    } catch {
      setMediaMode('text-only');
      setMediaNotice(t.noCamera);
      return null;
    }
  }

  async function attachAudioTrackToPeer(newAudioTrack) {
    const pc = pcRef.current;
    if (!pc || !newAudioTrack) return;
    const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'audio');
    if (sender) {
      await sender.replaceTrack(newAudioTrack);
    } else if (localStreamRef.current) {
      pc.addTrack(newAudioTrack, localStreamRef.current);
    }
  }

  async function restoreMicToPeer() {
    const micTrack = localStreamRef.current?.getAudioTracks()?.[0] || null;
    if (micTrack) {
      micTrack.enabled = micEnabled && !voiceMutedForPeer;
      await attachAudioTrackToPeer(micTrack);
    }
  }

  function stopSynthMusic() {
    if (synthRef.current.osc) {
      try {
        synthRef.current.osc.stop();
        synthRef.current.osc.disconnect();
      } catch {}
    }
    if (synthRef.current.ctx) {
      try {
        synthRef.current.ctx.close();
      } catch {}
    }
    synthRef.current = { ctx: null, osc: null, dest: null };
    musicStreamTrackRef.current = null;
  }

  async function playPresetMusic(track) {
    stopSynthMusic();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const dest = ctx.createMediaStreamDestination();

      osc.type = track.type;
      osc.frequency.setValueAtTime(track.freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);

      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.connect(dest);
      osc.start();

      synthRef.current = { ctx, osc, dest };
      const audioTrack = dest.stream.getAudioTracks()[0];
      if (audioTrack) {
        musicStreamTrackRef.current = audioTrack;
        await attachAudioTrackToPeer(audioTrack);
      }
    }
    setActiveMusic({ title: track.title, playing: true, isFile: false });
  }

  async function handleSelectMusicFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    stopSynthMusic();
    const url = URL.createObjectURL(file);
    setActiveMusic({ title: file.name, url, playing: true, isFile: true });
    setTimeout(async () => {
      const el = musicAudioElRef.current;
      if (!el) return;
      el.src = url;
      try {
        await el.play();
        if (typeof el.captureStream === 'function') {
          const track = el.captureStream().getAudioTracks()[0];
          if (track) {
            musicStreamTrackRef.current = track;
            await attachAudioTrackToPeer(track);
          }
        }
      } catch {}
    }, 60);
    e.target.value = '';
  }

  async function toggleMusicPlay() {
    if (!activeMusic) return;
    if (activeMusic.isFile && musicAudioElRef.current) {
      if (musicAudioElRef.current.paused) {
        await musicAudioElRef.current.play().catch(() => {});
        setActiveMusic((prev) => (prev ? { ...prev, playing: true } : null));
      } else {
        musicAudioElRef.current.pause();
        setActiveMusic((prev) => (prev ? { ...prev, playing: false } : null));
        await restoreMicToPeer();
      }
      return;
    }

    if (activeMusic.playing) {
      stopSynthMusic();
      setActiveMusic((prev) => (prev ? { ...prev, playing: false } : null));
      await restoreMicToPeer();
    } else {
      const found = PRESET_MUSIC.find((m) => m.title === activeMusic.title) || PRESET_MUSIC[0];
      await playPresetMusic(found);
    }
  }

  async function stopMusicCompletely() {
    stopSynthMusic();
    if (musicAudioElRef.current) {
      musicAudioElRef.current.pause();
      musicAudioElRef.current.removeAttribute('src');
    }
    setActiveMusic(null);
    await restoreMicToPeer();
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
    pcReadyRef.current = null;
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

    // MUHIM: avval kamera/mikrofon tayyor bo'lsin, keyin PeerConnection yaratamiz.
    // Aks holda offer kelganda treklar hali qo'shilmagan bo'ladi va video bir tomonga ketmaydi.
    const localStream = await ensureLocalMedia();
    if (partnerIdRef.current !== remoteId) return; // bu orada suhbatdosh almashgan

    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    const remoteStream = new MediaStream();
    const dbg = (extra = '') =>
      setRtcDebug(
        `rol:${isInitiator ? 'A' : 'B'} lokal treklar:${localStream ? localStream.getTracks().length : 0} ice:${pc.iceConnectionState} conn:${pc.connectionState} sig:${pc.signalingState} ${extra}`
      );
    pc.oniceconnectionstatechange = () => { console.log('[RTC] ice', pc.iceConnectionState); dbg(); };
    pc.onsignalingstatechange = () => { console.log('[RTC] sig', pc.signalingState); dbg(); };
    pc.onicecandidateerror = (e) => console.log('[RTC] ice error', e.errorCode, e.errorText);
    dbg('boshlandi');

    pc.ontrack = (event) => {
      if (!remoteStream.getTracks().includes(event.track)) {
        remoteStream.addTrack(event.track);
      }
      const el = remoteVideoRef.current;
      if (el) {
        if (el.srcObject !== remoteStream) el.srcObject = remoteStream;
        el.play().catch(() => {});
      }
      setHasRemoteStream(true);
      dbg(`ontrack:${event.track.kind}`);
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
      if (pc.connectionState === 'connected') {
        setHasRemoteStream(true);
        if (remoteVideoRef.current?.srcObject) {
          remoteVideoRef.current.play().catch(() => {});
        }
      } else if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) {
        setHasRemoteStream(false);
      }
    };

    if (localStream) {
      const micTrack = localStream.getAudioTracks()[0];
      if (micTrack) {
        micTrack.enabled = micEnabled && !voiceMutedForPeer;
      }
      localStream.getTracks().forEach((track) => {
        if (track.kind === 'audio' && musicStreamTrackRef.current && activeMusic?.playing) {
          pc.addTrack(musicStreamTrackRef.current, localStream);
        } else {
          pc.addTrack(track, localStream);
        }
      });
    }

    if (isInitiator) {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      socketRef.current?.emit('webrtc-signal', {
        to: remoteId,
        signal: { type: 'offer', sdp: pc.localDescription },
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
      pcReadyRef.current = createPeerConnection(pId, initiator);
      await pcReadyRef.current;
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

    socket.on('code-connect-result', ({ ok, code, reason }) => {
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (!ok) {
        const msgText =
          reason === 'busy'
            ? `${code}: Suhbatdosh hozir boshqa suhbatda.`
            : `${code}: Suhbatdosh hozir onlayn emas — ulanib bo‘lmadi.`;
        setMessages((prev) => [...prev, { id: Date.now(), sender: 'system', text: msgText, time: nowStr }]);
      }
    });

    socket.on('webrtc-signal', async ({ from, signal }) => {
      if (!signal) return;
      if (signal.type === 'offer') {
        if (partnerIdRef.current === from && pcReadyRef.current) {
          await pcReadyRef.current; // PeerConnection tayyor bo'lguncha kutamiz
        } else {
          pcReadyRef.current = createPeerConnection(from, false);
          await pcReadyRef.current;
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
        socketRef.current?.emit('webrtc-signal', { to: from, signal: { type: 'answer', sdp: pc.localDescription } });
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

    socket.on('save-request', ({ fromId, requesterCode }) => {
      setIncomingSaveRequest({ fromId, requesterCode });
    });

    socket.on('save-response', ({ approved, partnerId: pId, linkCode }) => {
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (approved && linkCode) {
        socket.emit('register-link-code', { code: linkCode });
        setSavedPartners((prev) => {
          const filtered = prev.filter((x) => x.code !== linkCode);
          return [{ id: pId, code: linkCode, savedAt: nowStr }, ...filtered];
        });
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now(),
            sender: 'system',
            text: `${t.saveAcceptedMsg} Kod: ${linkCode}`,
            time: nowStr,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: Date.now(), sender: 'system', text: t.saveRejectedMsg, time: nowStr },
        ]);
      }
    });

    return () => {
      stopSynthMusic();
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
      localVideoRef.current.play().catch(() => {});
    }
  }, [status, mediaMode]);

  useEffect(() => {
    ensureLocalMedia();
  }, []);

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

  async function handleConnectBySavedCode(codeValue) {
    const clean = (codeValue || '').trim().toUpperCase();
    if (!clean) return;
    await ensureLocalMedia();
    socketRef.current?.emit('register-link-code', { code: clean });
    socketRef.current?.emit('connect-by-code', { code: clean });
    setShowCodeConnect(false);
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
    const nextMic = !micEnabled;
    audioTrack.enabled = nextMic && !voiceMutedForPeer;
    setMicEnabled(nextMic);
  }

  function toggleVoiceMuteForPeer() {
    const nextMuted = !voiceMutedForPeer;
    setVoiceMutedForPeer(nextMuted);
    const stream = localStreamRef.current;
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !nextMuted && micEnabled;
      }
    }
  }

  function handleSelectEdit(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setMyEdit({ url, name: file.name, paused: false, muted: true });
    setTimeout(() => {
      editVideoElRef.current?.play().catch(() => {});
    }, 50);
    e.target.value = '';
  }

  function toggleEditPlay() {
    const vid = editVideoElRef.current;
    if (!vid || !myEdit) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setMyEdit((prev) => (prev ? { ...prev, paused: false } : null));
    } else {
      vid.pause();
      setMyEdit((prev) => (prev ? { ...prev, paused: true } : null));
    }
  }

  function toggleEditMute() {
    setMyEdit((prev) => {
      if (!prev) return null;
      const nextMuted = !prev.muted;
      if (editVideoElRef.current) {
        editVideoElRef.current.muted = nextMuted;
      }
      return { ...prev, muted: nextMuted };
    });
  }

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

  function addStickerToMyCam(sticker) {
    setMyStickers((prev) => [
      ...prev.slice(-11),
      {
        id: `${Date.now()}-${Math.random()}`,
        sticker,
        x: 22 + Math.floor(Math.random() * 52),
        y: 22 + Math.floor(Math.random() * 48),
      },
    ]);
  }

  function removeStickerFromMyCam(stickerId) {
    setMyStickers((prev) => prev.filter((st) => st.id !== stickerId));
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
      alert(t.fileSizeLimit);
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

  function handleRequestSavePartner() {
    if (status !== 'connected' || !partnerId) return;
    socketRef.current?.emit('save-request', { requesterCode: recoveryKey });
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
      responderCode: recoveryKey,
    });
    setIncomingSaveRequest(null);
  }

  return (
    <div
      ref={rootRef}
      className="min-h-screen bg-[#b7cde2] text-slate-900 flex flex-col font-sans relative"
    >
      <input ref={editInputRef} type="file" accept="video/*" onChange={handleSelectEdit} className="hidden" />
      <input ref={photosInputRef} type="file" accept="image/*" multiple onChange={handleSelectPhotos} className="hidden" />
      <input ref={musicInputRef} type="file" accept="audio/*" onChange={handleSelectMusicFile} className="hidden" />
      <audio ref={musicAudioElRef} loop className="hidden" />

      {/* Narigi tomondan saqlash so'rovi kelganda tasdiqlash oynasi */}
      {incomingSaveRequest && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
          <div className="bg-slate-900 text-white border border-white/20 rounded-2xl p-4 max-w-sm w-full space-y-3 shadow-2xl text-xs sm:text-sm">
            <div className="font-bold text-base">Saqlash so‘rovi</div>
            <p className="text-slate-300 text-xs leading-relaxed">
              Suhbatdosh sizni saqlamoqchi. Tasdiqlasangiz, ikkalangizda ham keyingi safar shu kod bilan ulanish uchun maxsus kod yaratiladi.
            </p>
            <div className="flex gap-2 justify-end pt-1">
              <button
                type="button"
                onClick={() => handleRespondSaveRequest(false)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Rad etish</span>
              </button>
              <button
                type="button"
                onClick={() => handleRespondSaveRequest(true)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Saqlash</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Kod orqali saqlangan suhbatdoshga ulanish oynasi */}
      {showCodeConnect && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
          <div className="bg-slate-900 text-white border border-white/20 rounded-2xl p-4 max-w-md w-full space-y-3 shadow-2xl text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">Kod orqali ulanish</span>
              <button
                type="button"
                onClick={() => setShowCodeConnect(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="FC-XXXX-XXXX"
                className="flex-1 bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white outline-none uppercase"
              />
              <button
                type="button"
                onClick={() => handleConnectBySavedCode(joinCodeInput)}
                className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 font-semibold cursor-pointer"
              >
                Ulanish
              </button>
            </div>

            {savedPartners.length > 0 && (
              <div className="space-y-1.5 pt-1 max-h-44 overflow-y-auto">
                <div className="text-slate-400 text-[11px]">Saqlangan kodlar:</div>
                {savedPartners.map((item, idx) => (
                  <div
                    key={`${item.code || item.id}-${idx}`}
                    className="flex items-center justify-between bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5"
                  >
                    <div>
                      <div className="font-mono text-emerald-300 font-semibold">
                        {item.code || item.id}
                      </div>
                      <div className="text-[10px] text-slate-400">{item.savedAt}</div>
                    </div>
                    {item.code && (
                      <button
                        type="button"
                        onClick={() => handleConnectBySavedCode(item.code)}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Ulash
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <header className="bg-slate-950 text-white px-2.5 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 text-xs">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="font-bold text-sm">{t.brand}</span>
          <span className="text-slate-400 hidden md:inline">• {t.subtitle}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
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
            onClick={() => setShowCodeConnect(true)}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5 text-sky-400" />
            <span>Kod ({savedPartners.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAccountModal(true)}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t.accountKeyBtn}</span>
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

      {/* 2 ta katta oyna: Chapda suhbatdosh oynasi + 4 tugma, O'ngda sizning kamerangiz + chat */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-2 sm:p-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
        <section className="flex flex-col gap-2.5">
          <div className="relative bg-[#2b2e33] text-white rounded-xl overflow-hidden border border-slate-900/15 shadow-sm flex items-center justify-center min-h-[270px] sm:min-h-[410px] lg:flex-1">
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
                    key={`peer-${st.id}`}
                    style={{ left: `${st.x}%`, top: `${st.y}%` }}
                    className="absolute z-20 text-3xl sm:text-4xl pointer-events-none drop-shadow-lg -translate-x-1/2 -translate-y-1/2"
                  >
                    {st.sticker}
                  </div>
                ))}

                {(peerStage.editName || peerStage.photoName || peerStage.musicTitle) && (
                  <div className="absolute bottom-3 left-3 z-20 bg-black/75 border border-white/20 rounded-xl px-3 py-2 text-xs space-y-1">
                    {peerStage.editName && (
                      <div className="text-amber-300">
                        {t.editBtn}: {peerStage.editName} ({peerStage.editPaused ? t.pause : t.play})
                      </div>
                    )}
                    {peerStage.photoName && (
                      <div className="text-sky-300">
                        {t.photosBtn} ({(peerStage.photoIndex ?? 0) + 1}/{peerStage.photoTotal || 1}): {peerStage.photoName}
                      </div>
                    )}
                    {peerStage.musicTitle && (
                      <div className="text-emerald-300">♪ {peerStage.musicTitle}</div>
                    )}
                  </div>
                )}
              </>
            )}

            {!hasRemoteStream && (
              <div className="px-4 sm:px-6 py-6 sm:py-8 text-center max-w-md flex flex-col items-center z-10">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-4 border-white/90 bg-white/10 flex items-center justify-center mb-3 shadow-md">
                  {status === 'searching' ? (
                    <Search className="w-8 h-8 sm:w-9 sm:h-9 text-emerald-400 animate-pulse" />
                  ) : (
                    <Sparkles className="w-8 h-8 sm:w-9 sm:h-9 text-white" />
                  )}
                </div>
                <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">{t.brand}</h1>
                <div className="mt-2 inline-flex items-center gap-2 text-xs sm:text-sm text-slate-200 bg-black/20 px-3 py-1 rounded-full border border-white/10">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span>{t.onlineUsers(onlineCount)}</span>
                </div>
                <p className="mt-2.5 text-xs text-slate-300 max-w-xs leading-relaxed">
                  {status === 'idle'
                    ? t.idleDesc
                    : status === 'searching'
                    ? t.searchingDesc
                    : t.connectedDesc}
                </p>
                {rtcDebug && <p className="mt-2 text-[10px] text-amber-300 font-mono break-all">{rtcDebug}</p>}
                <div className="mt-4 flex flex-wrap gap-2 justify-center">
                  <div className="px-3 py-1.5 rounded-lg bg-black/80 border border-white/25 text-xs flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                    <span>Web & Mobile</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-black/80 border border-white/25 text-xs flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                    <span>UZ / RU / EN</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 relative">
            {status === 'idle' ? (
              <button
                type="button"
                onClick={handleStartSearch}
                className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white font-bold text-base sm:text-lg flex flex-col items-center justify-center gap-1.5 shadow-md border border-blue-300/40 cursor-pointer"
              >
                <Search className="w-5 h-5" />
                <span>{t.start}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white font-bold text-base sm:text-lg flex flex-col items-center justify-center gap-1.5 shadow-md border border-blue-300/40 cursor-pointer"
              >
                <SkipForward className="w-5 h-5" />
                <span>{t.next}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleStop}
              disabled={status === 'idle'}
              className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-[#d59aa0] to-[#c4838a] hover:from-[#deacb1] hover:to-[#ce9097] disabled:opacity-60 text-white font-bold text-base sm:text-lg flex flex-col items-center justify-center gap-1.5 shadow-md border border-white/40 cursor-pointer"
            >
              <Square className="w-5 h-5" />
              <span>{t.stop}</span>
            </button>

            <button
              type="button"
              onClick={toggleVoiceMuteForPeer}
              className={`h-24 sm:h-28 rounded-2xl font-semibold text-xs sm:text-sm flex flex-col items-center justify-center gap-1 shadow-md border px-2 text-center cursor-pointer ${
                voiceMutedForPeer
                  ? 'bg-rose-600 text-white border-rose-300'
                  : 'bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] text-slate-800 border-white/80'
              }`}
            >
              {voiceMutedForPeer ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5 text-blue-600" />}
              <span>{voiceMutedForPeer ? t.voiceMutedBtn : t.voiceMuteBtn}</span>
              <span className="text-[10px] sm:text-[11px] opacity-75">
                {voiceMutedForPeer ? t.voiceMutedHint : t.voiceActiveHint}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowMusicMenu((p) => !p)}
              className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] text-slate-800 font-semibold text-xs sm:text-sm flex flex-col items-center justify-center gap-1 shadow-md border border-white/80 px-2 text-center cursor-pointer"
            >
              <Music className="w-5 h-5 text-emerald-600" />
              <span>{t.musicBtn}</span>
              <span className="text-[10px] sm:text-[11px] text-slate-500 truncate max-w-[120px]">
                {activeMusic ? activeMusic.title : t.musicDefaultHint}
              </span>
            </button>

            {showMusicMenu && (
              <div className="absolute bottom-28 sm:bottom-32 right-0 w-72 max-w-[92vw] rounded-2xl bg-slate-900 text-white border border-white/20 shadow-2xl p-3 z-40 space-y-2 text-xs">
                <div className="flex items-center justify-between font-semibold">
                  <span>{t.musicPanelTitle}</span>
                  <button
                    type="button"
                    onClick={() => musicInputRef.current?.click()}
                    className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-[11px] cursor-pointer"
                  >
                    {t.musicChooseFile}
                  </button>
                </div>
                <div className="space-y-1">
                  {PRESET_MUSIC.map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => playPresetMusic(tr)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-between text-left cursor-pointer"
                    >
                      <span>{tr.title}</span>
                      <Play className="w-3.5 h-3.5 text-emerald-400" />
                    </button>
                  ))}
                </div>
                {activeMusic && (
                  <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-1.5">
                    <span className="truncate text-emerald-300">♪ {activeMusic.title}</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={toggleMusicPlay}
                        className="px-2 py-1 rounded bg-white/15 cursor-pointer"
                      >
                        {activeMusic.playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={stopMusicCompletely}
                        className="px-2 py-1 rounded bg-rose-600/80 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="flex flex-col bg-white border border-slate-900/15 shadow-sm rounded-xl overflow-hidden">
          <div
            ref={localCamBoxRef}
            onMouseEnter={() => setCamHovered(true)}
            onMouseLeave={() => setCamHovered(false)}
            onClick={() => setCamHovered((prev) => !prev)}
            className="relative h-64 sm:h-76 lg:flex-1 min-h-[250px] bg-[#5b5e62] flex items-center justify-center overflow-hidden select-none"
          >
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover scale-x-[-1] ${mediaMode === 'av' && camEnabled ? 'block' : 'hidden'}`}
            />
            {(mediaMode !== 'av' || !camEnabled) && (
              <div className="text-center text-zinc-200 px-4 pointer-events-none">
                <VideoOff className="w-8 h-8 mx-auto mb-1.5 text-zinc-300" />
                <p className="text-xs sm:text-sm font-medium">
                  {mediaMode !== 'av' ? t.noCamera : t.camOff}
                </p>
              </div>
            )}

            {myStickers.map((st) => (
              <div
                key={st.id}
                style={{ left: `${st.x}%`, top: `${st.y}%` }}
                className="absolute z-30 -translate-x-1/2 -translate-y-1/2 group select-none"
              >
                <div
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    dragTargetRef.current = st.id;
                  }}
                  onTouchStart={(e) => {
                    e.stopPropagation();
                    dragTargetRef.current = st.id;
                  }}
                  className="text-3xl sm:text-4xl cursor-grab active:cursor-grabbing drop-shadow-lg"
                  title={t.dragStickerHint}
                >
                  {st.sticker}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeStickerFromMyCam(st.id);
                  }}
                  className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] leading-none flex items-center justify-center shadow cursor-pointer"
                  title={t.removeMediaHint}
                >
                  ×
                </button>
              </div>
            ))}

            {(myEdit || currentPhoto) && (
              <div
                onMouseDown={startDragMediaBox}
                onTouchStart={startDragMediaBox}
                onClick={(e) => e.stopPropagation()}
                style={{ left: `${mediaOverlayPos.x}px`, top: `${mediaOverlayPos.y}px` }}
                className="absolute z-30 w-44 sm:w-52 rounded-xl bg-slate-950/90 text-white border border-white/30 shadow-2xl p-1.5 cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center justify-between text-[10px] text-slate-300 px-1 pb-1">
                  <span className="truncate font-medium">
                    {myEdit ? myEdit.name : `${photoIdx + 1}/${photos.length} • ${currentPhoto?.name}`}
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
                    title={t.removeMediaHint}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                {myEdit ? (
                  <div className="space-y-1">
                    <video
                      ref={editVideoElRef}
                      src={myEdit.url}
                      playsInline
                      loop
                      muted={myEdit.muted}
                      className="w-full max-h-28 sm:max-h-32 object-contain rounded-lg bg-black"
                    />
                    <div className="grid grid-cols-2 gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleEditPlay();
                        }}
                        className="py-1 rounded bg-white/15 hover:bg-white/25 inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        {myEdit.paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                        <span>{myEdit.paused ? t.play : t.pause}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleEditMute();
                        }}
                        className="py-1 rounded bg-white/15 hover:bg-white/25 inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        {myEdit.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                        <span>{myEdit.muted ? t.mediaSoundOff : t.mediaSoundOn}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  currentPhoto && (
                    <div className="space-y-1">
                      <img
                        src={currentPhoto.url}
                        alt={currentPhoto.name}
                        className="w-full max-h-28 sm:max-h-32 object-contain rounded-lg bg-black"
                      />
                      {photos.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            switchPhoto(1);
                          }}
                          className="w-full py-1 rounded bg-white/15 hover:bg-white/25 text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <span>{t.nextPhotoBtn} ({photoIdx + 1}/{photos.length})</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )
                )}
              </div>
            )}

            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-2.5 left-2.5 z-30 flex flex-wrap gap-1.5"
            >
              <button
                type="button"
                onClick={() => editInputRef.current?.click()}
                className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-black/65 hover:bg-black/85 text-white text-[11px] sm:text-xs font-medium border border-white/20 inline-flex items-center gap-1 cursor-pointer"
              >
                <Film className="w-3.5 h-3.5 text-amber-300" />
                <span>{t.editBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => photosInputRef.current?.click()}
                className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-black/65 hover:bg-black/85 text-white text-[11px] sm:text-xs font-medium border border-white/20 inline-flex items-center gap-1 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-sky-300" />
                <span>{t.photosBtn}</span>
              </button>
              {status === 'connected' && (
                <button
                  type="button"
                  onClick={handleRequestSavePartner}
                  className="px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>{t.savePartner}</span>
                </button>
              )}
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute inset-0 flex flex-col items-center justify-center gap-2 z-20 transition-opacity duration-200 ${
                camHovered ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}
            >
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="w-36 sm:w-44 py-1.5 sm:py-2 rounded-md bg-black/55 hover:bg-black/75 text-white text-xs sm:text-sm font-medium border border-white/25 backdrop-blur-[2px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                <span>{fullscreen ? t.exitFullscreen : t.fullscreen}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSettings((p) => !p)}
                className="w-36 sm:w-44 py-1.5 sm:py-2 rounded-md bg-black/55 hover:bg-black/75 text-white text-xs sm:text-sm font-medium border border-white/25 backdrop-blur-[2px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>{t.settings}</span>
              </button>
            </div>
          </div>

          {showSettings && (
            <div className="px-3 py-2 bg-slate-100 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-700">{t.settings}</span>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={toggleCamera}
                  disabled={mediaMode !== 'av'}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  {camEnabled ? <Video className="w-3.5 h-3.5 text-emerald-400" /> : <VideoOff className="w-3.5 h-3.5 text-rose-400" />}
                  <span>{camEnabled ? t.camOn : t.camOffShort}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleMic}
                  disabled={mediaMode !== 'av'}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  {micEnabled ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <MicOff className="w-3.5 h-3.5 text-rose-400" />}
                  <span>{micEnabled ? t.micOn : t.micOffShort}</span>
                </button>
                {myEdit && (
                  <>
                    <button
                      type="button"
                      onClick={toggleEditPlay}
                      className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      {myEdit.paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                      <span>{myEdit.paused ? t.play : t.pause}</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleEditMute}
                      className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-white text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      {myEdit.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                      <span>{myEdit.muted ? t.mediaSoundOff : t.mediaSoundOn}</span>
                    </button>
                  </>
                )}
                {photos.length > 1 && (
                  <button
                    type="button"
                    onClick={() => switchPhoto(1)}
                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronRight className="w-3 h-3" />
                    <span>{t.nextPhotoBtn} ({photoIdx + 1}/{photos.length})</span>
                  </button>
                )}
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
            <div className="max-h-44 sm:max-h-52 overflow-y-auto px-3 py-2 space-y-2 bg-white border-t border-slate-100">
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
                      <img src={msg.fileUrl} alt={msg.fileName} className="max-h-36 rounded-lg object-contain bg-black/5" />
                    )}
                    {msg.kind === 'video' && msg.fileUrl && (
                      <video src={msg.fileUrl} controls className="max-h-40 rounded-lg bg-black object-contain" />
                    )}
                    {msg.kind === 'audio' && msg.fileUrl && (
                      <audio src={msg.fileUrl} controls className="h-8 max-w-full" />
                    )}
                    {msg.text && <div className="break-words">{msg.text}</div>}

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

          <form onSubmit={handleSendMessage} className="relative px-3 py-2.5 bg-white border-t border-slate-200 flex items-center gap-2">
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
                      addStickerToMyCam(st);
                      setShowPicker(false);
                    }}
                    className="hover:scale-125 transition text-lg cursor-pointer"
                  >
                    {st}
                  </button>
                ))}
                {myStickers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMyStickers([]);
                      setShowPicker(false);
                    }}
                    className="ml-1 px-1.5 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-semibold cursor-pointer"
                    title={t.removeMediaHint}
                  >
                    × All
                  </button>
                )}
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
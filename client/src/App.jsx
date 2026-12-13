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
  SlidersHorizontal,
  Sparkles,
  Smartphone,
  ShieldCheck,
  Smile,
  Square,
  SkipForward,
  Film,
  Image as ImageIcon,
  Music,
  Play,
  Pause,
  ChevronRight,
  Trash2,
  Flag,
  RefreshCw,
  X,
  FlipHorizontal2,
  Globe,
  Users,
  AlertTriangle,
} from 'lucide-react';
import { TRANSLATIONS } from './i18n';

const SIGNALING_URL =
  import.meta.env.VITE_SIGNALING_URL || 'http://localhost:3001';

const TURN_URL = import.meta.env.VITE_TURN_URL;
const TURN_USER = import.meta.env.VITE_TURN_USER;
const TURN_PASS = import.meta.env.VITE_TURN_PASS;

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    ...(TURN_URL
      ? [{ urls: TURN_URL.split(','), username: TURN_USER, credential: TURN_PASS }]
      : []),
  ],
};

const STICKERS = ['🔥', '⚡', '👑', '🎧', '💥', '🕶️', '🚀', '❤️', '😂', '👍'];

const PRESET_MUSIC = [
  { id: 'track-1', title: 'Phonk Pulse', freq: 110, type: 'sawtooth' },
  { id: 'track-2', title: 'Midnight Synth', freq: 146.83, type: 'triangle' },
  { id: 'track-3', title: 'Arena Bass', freq: 82.41, type: 'square' },
];

const COUNTRY_NAMES = {
  UZ: 'Uzbekistan',
  RU: 'Russia',
  KZ: 'Kazakhstan',
  KG: 'Kyrgyzstan',
  TJ: 'Tajikistan',
  TR: 'Turkey',
  US: 'United States',
  GB: 'United Kingdom',
  DE: 'Germany',
  FR: 'France',
  AE: 'UAE',
  KR: 'South Korea',
  JP: 'Japan',
  BR: 'Brazil',
};

function CountryFlag({ code, sizeClass = 'w-4 h-3' }) {
  if (!code || code === 'ALL') {
    return <span className="text-sm leading-none">🌍</span>;
  }
  const clean = String(code).trim().toLowerCase();
  if (!/^[a-z]{2}$/.test(clean)) {
    return <span className="text-sm leading-none">🌐</span>;
  }
  return (
    <img
      src={`https://flagcdn.com/w40/${clean}.png`}
      alt={clean.toUpperCase()}
      className={`${sizeClass} rounded-[2px] object-cover inline-block shrink-0 border border-white/25 bg-slate-800`}
      loading="lazy"
    />
  );
}

export default function App() {
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('flowvip_lang');
    return saved === 'ru' ? 'ru' : 'en';
  });
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const tRef = useRef(t);

  const [country, setCountry] = useState(() => {
    return localStorage.getItem('flowvip_country') || 'UZ';
  });
  const [onlineCountries, setOnlineCountries] = useState([{ code: 'UZ', count: 1 }]);
  const [showCountryPicker, setShowCountryPicker] = useState(false);

  const [myGender, setMyGender] = useState(() => {
    return localStorage.getItem('flowvip_my_gender') || 'all';
  });
  const [lookingFor, setLookingFor] = useState(() => {
    return localStorage.getItem('flowvip_looking_for') || 'all';
  });
  const [showGenderPicker, setShowGenderPicker] = useState(false);
  const [genderWaitAlert, setGenderWaitAlert] = useState(false);

  const [partnerCountry, setPartnerCountry] = useState(null);
  const [partnerGender, setPartnerGender] = useState(null);

  const countryRef = useRef(country);
  const myGenderRef = useRef(myGender);
  const lookingForRef = useRef(lookingFor);

  const [status, setStatus] = useState('idle');
  const [onlineCount, setOnlineCount] = useState(1);
  const [serverWaking, setServerWaking] = useState(false);
  const [mediaMode, setMediaMode] = useState('av');
  const [mediaNotice, setMediaNotice] = useState('');

  const [camEnabled, setCamEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [mirrorCam, setMirrorCam] = useState(true);
  const [videoQuality, setVideoQuality] = useState('hd');
  const [voiceMutedForPeer, setVoiceMutedForPeer] = useState(false);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showChatStickers, setShowChatStickers] = useState(false);

  const [myEdit, setMyEdit] = useState(null);
  const [editPos, setEditPos] = useState({ x: 22, y: 24 });

  const [photos, setPhotos] = useState([]);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [photoAsVideo, setPhotoAsVideo] = useState(false);
  const [photoPos, setPhotoPos] = useState({ x: 72, y: 30 });

  const [myStickers, setMyStickers] = useState([]);
  const [activeMusic, setActiveMusic] = useState(null);
  const [peerStage, setPeerStage] = useState(null);

  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const pcRef = useRef(null);
  const partnerIdRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const pcReadyRef = useRef(null);
  const statusRef = useRef(status);

  const chatEndRef = useRef(null);
  const editInputRef = useRef(null);
  const photosInputRef = useRef(null);
  const musicInputRef = useRef(null);

  const localCamBoxRef = useRef(null);
  const editVideoElRef = useRef(null);
  const musicAudioElRef = useRef(null);
  const musicStreamTrackRef = useRef(null);
  const synthRef = useRef({ ctx: null, osc: null, dest: null });

  const dragTargetRef = useRef(null);

  const currentPhoto = photos[photoIdx] || null;

  const myStageRef = useRef({
    editDataUrl: null,
    editName: null,
    editPaused: false,
    editPos: { x: 22, y: 24 },
    photoDataUrl: null,
    photoName: null,
    photoIndex: 0,
    photoTotal: 0,
    photoAsVideo: false,
    photoPos: { x: 72, y: 30 },
    musicTitle: null,
    stickers: [],
  });

  function getPrefsPayload() {
    return {
      country: countryRef.current,
      gender: myGenderRef.current,
      lookingFor: lookingForRef.current,
    };
  }

  function emitStageToPeer() {
    if (statusRef.current === 'connected' && socketRef.current?.connected) {
      socketRef.current.emit('stage-sync', myStageRef.current);
    }
  }

  useEffect(() => {
    tRef.current = t;
    localStorage.setItem('flowvip_lang', lang);
  }, [lang, t]);

  useEffect(() => {
    countryRef.current = country;
    localStorage.setItem('flowvip_country', country);
    socketRef.current?.emit('update-preferences', getPrefsPayload());
  }, [country]);

  useEffect(() => {
    myGenderRef.current = myGender;
    localStorage.setItem('flowvip_my_gender', myGender);
    socketRef.current?.emit('update-preferences', getPrefsPayload());
  }, [myGender]);

  useEffect(() => {
    lookingForRef.current = lookingFor;
    localStorage.setItem('flowvip_looking_for', lookingFor);
    if (lookingFor === 'all') setGenderWaitAlert(false);
    socketRef.current?.emit('update-preferences', getPrefsPayload());
  }, [lookingFor]);

  useEffect(() => {
    let active = true;
    fetch('https://ipapi.co/json/')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.country_code) return;
        const detected = String(data.country_code).toUpperCase();
        if (/^[A-Z]{2}$/.test(detected)) {
          setCountry((prev) => {
            if (localStorage.getItem('flowvip_country')) return prev;
            return detected;
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    statusRef.current = status;
    if (status !== 'searching') {
      setGenderWaitAlert(false);
    }
    if (status === 'connected') {
      emitStageToPeer();
    }
  }, [status]);

  // Qidiruv paytida tanlangan jins bo'yicha darrov mos kelmasa foydalanuvchini ogohlantirish
  useEffect(() => {
    if (status !== 'searching' || lookingFor === 'all') {
      setGenderWaitAlert(false);
      return;
    }
    const timer = setTimeout(() => {
      if (statusRef.current === 'searching' && lookingForRef.current !== 'all') {
        setGenderWaitAlert(true);
      }
    }, 3500);
    return () => clearTimeout(timer);
  }, [status, lookingFor]);

  useEffect(() => {
    myStageRef.current = {
      editDataUrl: myEdit?.dataUrl || null,
      editName: myEdit?.name || null,
      editPaused: Boolean(myEdit?.paused),
      editPos,
      photoDataUrl: currentPhoto?.dataUrl || null,
      photoName: currentPhoto?.name || null,
      photoIndex: photoIdx,
      photoTotal: photos.length,
      photoAsVideo: Boolean(currentPhoto && photoAsVideo),
      photoPos,
      musicTitle: activeMusic?.playing ? activeMusic.title : null,
      stickers: myStickers,
    };
    emitStageToPeer();
  }, [
    myEdit,
    editPos,
    currentPhoto,
    photoIdx,
    photos.length,
    photoAsVideo,
    photoPos,
    activeMusic,
    myStickers,
  ]);

  useEffect(() => {
    if (messages.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled && !socketRef.current?.connected) {
        setServerWaking(true);
      }
    }, 1800);

    fetch(`${SIGNALING_URL}/`, { cache: 'no-store' })
      .then(() => {
        if (!cancelled) setServerWaking(false);
      })
      .catch(() => {
        if (!cancelled && !socketRef.current?.connected) {
          setServerWaking(true);
        }
      });

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    function handleMove(e) {
      if (!dragTargetRef.current || !localCamBoxRef.current) return;
      const rect = localCamBoxRef.current.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;

      const xPct = Math.min(86, Math.max(14, ((clientX - rect.left) / rect.width) * 100));
      const yPct = Math.min(84, Math.max(16, ((clientY - rect.top) / rect.height) * 100));

      if (dragTargetRef.current === 'editBox') {
        setEditPos({ x: xPct, y: yPct });
      } else if (dragTargetRef.current === 'photoBox') {
        setPhotoPos({ x: xPct, y: yPct });
      } else {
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

  function getVideoConstraints(quality = videoQuality) {
    return quality === 'sd'
      ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
      : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } };
  }

  async function ensureLocalMedia() {
    if (localStreamRef.current) return localStreamRef.current;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaMode('text-only');
      setMediaNotice(tRef.current.noCamera);
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: getVideoConstraints(videoQuality),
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
      setMediaNotice(tRef.current.noCamera);
      return null;
    }
  }

  async function applyVideoQuality(nextQuality) {
    setVideoQuality(nextQuality);
    const stream = localStreamRef.current;
    const oldVideoTrack = stream?.getVideoTracks()?.[0];
    if (!stream || !oldVideoTrack) return;

    try {
      await oldVideoTrack.applyConstraints(getVideoConstraints(nextQuality));
    } catch {
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const fresh = await navigator.mediaDevices.getUserMedia({
            video: getVideoConstraints(nextQuality),
            audio: false,
          });
          const newTrack = fresh.getVideoTracks()[0];
          if (newTrack) {
            newTrack.enabled = camEnabled;
            stream.removeTrack(oldVideoTrack);
            oldVideoTrack.stop();
            stream.addTrack(newTrack);
            if (localVideoRef.current) {
              localVideoRef.current.srcObject = stream;
              localVideoRef.current.play().catch(() => {});
            }
            const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
            if (sender) {
              await sender.replaceTrack(newTrack);
            }
          }
        } catch {}
      }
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
        if (typeof musicAudioElRef.current.captureStream === 'function') {
          const track = musicAudioElRef.current.captureStream().getAudioTracks()[0];
          if (track) {
            musicStreamTrackRef.current = track;
            await attachAudioTrackToPeer(track);
          }
        }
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
    pendingCandidatesRef.current = [];
    setHasRemoteStream(false);
    setPeerStage(null);
    setPartnerCountry(null);
    setPartnerGender(null);
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
  }

  async function createPeerConnection(remoteId, isInitiator) {
    closePeerConnection();
    partnerIdRef.current = remoteId;

    const localStream = await ensureLocalMedia();
    if (partnerIdRef.current !== remoteId) return;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    const remoteStream = new MediaStream();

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
        emitStageToPeer();
        if (remoteVideoRef.current?.srcObject) {
          remoteVideoRef.current.play().catch(() => {});
        }
      } else if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) {
        setHasRemoteStream(false);
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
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
    const socket = io(SIGNALING_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1200,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setServerWaking(false);
      socket.emit('update-preferences', getPrefsPayload());
      emitStageToPeer();
    });
    socket.on('connect_error', () => setServerWaking(true));
    socket.on('disconnect', () => {
      if (statusRef.current !== 'idle') setServerWaking(true);
    });

    socket.on('online-count', (count) => {
      setServerWaking(false);
      setOnlineCount(count);
    });

    socket.on('online-countries', (list) => {
      if (Array.isArray(list) && list.length > 0) {
        setOnlineCountries(list);
      }
    });

    socket.on('waiting', (info = {}) => {
      closePeerConnection();
      setStatus('searching');
      if (info.hasGenderFilter) {
        setGenderWaitAlert(true);
      }
    });

    socket.on(
      'matched',
      async ({ partnerId: pId, initiator, partnerCountry: pCountry, partnerGender: pGender }) => {
        setPartnerCountry(pCountry || 'UZ');
        setPartnerGender(pGender || 'all');
        setGenderWaitAlert(false);
        setMessages([
          {
            id: Date.now(),
            sender: 'system',
            text: tRef.current.matchedMsg,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setStatus('connected');
        socket.emit('stage-sync', myStageRef.current);
        pcReadyRef.current = createPeerConnection(pId, initiator);
        await pcReadyRef.current;
        socket.emit('stage-sync', myStageRef.current);
      }
    );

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
          text: tRef.current.leftMsg,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    });

    socket.on('idle', () => {
      closePeerConnection();
      setStatus('idle');
    });

    socket.on('report-received', () => {
      setMessages([
        {
          id: Date.now(),
          sender: 'system',
          text: tRef.current.reportSentMsg,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    });

    socket.on('webrtc-signal', async ({ from, signal }) => {
      if (!signal) return;
      if (signal.type === 'offer') {
        if (partnerIdRef.current === from && pcReadyRef.current) {
          await pcReadyRef.current;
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
        socketRef.current?.emit('webrtc-signal', {
          to: from,
          signal: { type: 'answer', sdp: pc.localDescription },
        });
        socketRef.current?.emit('stage-sync', myStageRef.current);
      } else if (signal.type === 'answer') {
        const pc = pcRef.current;
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        while (pendingCandidatesRef.current.length > 0) {
          const cand = pendingCandidatesRef.current.shift();
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        }
        socketRef.current?.emit('stage-sync', myStageRef.current);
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

    return () => {
      stopSynthMusic();
      closePeerConnection();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((tr) => tr.stop());
        localStreamRef.current = null;
      }
      socket.disconnect();
    };
  }, []);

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
    setShowCountryPicker(false);
    setShowGenderPicker(false);
    setGenderWaitAlert(false);
    await ensureLocalMedia();
    setMessages([]);
    setStatus('searching');
    socketRef.current?.emit('find-partner', getPrefsPayload());
  }

  function handleNext() {
    setShowCountryPicker(false);
    setShowGenderPicker(false);
    setGenderWaitAlert(false);
    closePeerConnection();
    setMessages([]);
    setStatus('searching');
    socketRef.current?.emit('next-partner', getPrefsPayload());
  }

  function handleStop() {
    closePeerConnection();
    setGenderWaitAlert(false);
    setStatus('idle');
    socketRef.current?.emit('leave-search');
  }

  function handleReportPartner() {
    if (status !== 'connected') return;
    closePeerConnection();
    setStatus('searching');
    socketRef.current?.emit('report-partner', { reason: 'User report' });
  }

  function selectCountryCode(code) {
    setCountry(code);
    setShowCountryPicker(false);
    if (statusRef.current === 'searching') {
      socketRef.current?.emit('find-partner', {
        ...getPrefsPayload(),
        country: code,
      });
    }
  }

  function updateGenderFilter(nextMyGender, nextLookingFor) {
    setMyGender(nextMyGender);
    setLookingFor(nextLookingFor);
    setGenderWaitAlert(false);
    if (statusRef.current === 'searching') {
      socketRef.current?.emit('find-partner', {
        country: countryRef.current,
        gender: nextMyGender,
        lookingFor: nextLookingFor,
      });
    }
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
    const reader = new FileReader();
    reader.onload = () => {
      setMyEdit({ url, dataUrl: reader.result, name: file.name, paused: false, muted: true });
      setTimeout(() => editVideoElRef.current?.play().catch(() => {}), 50);
    };
    reader.readAsDataURL(file);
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
      if (editVideoElRef.current) editVideoElRef.current.muted = nextMuted;
      return { ...prev, muted: nextMuted };
    });
  }

  function handleSelectPhotos(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    Promise.all(
      files.map(
        (f) =>
          new Promise((resolve) => {
            const url = URL.createObjectURL(f);
            const reader = new FileReader();
            reader.onload = () => resolve({ name: f.name, url, dataUrl: reader.result });
            reader.onerror = () => resolve({ name: f.name, url, dataUrl: null });
            reader.readAsDataURL(f);
          })
      )
    ).then((mapped) => {
      setPhotos(mapped);
      setPhotoIdx(0);
      setPhotoAsVideo(false);
    });
    e.target.value = '';
  }

  function switchPhoto(delta) {
    if (!photos.length) return;
    setPhotoIdx((prev) => (prev + delta + photos.length) % photos.length);
  }

  function addStickerToScreen(sticker) {
    setMyStickers((prev) => [
      ...prev.slice(-9),
      {
        id: `${Date.now()}-${Math.random()}`,
        sticker,
        x: 25 + Math.floor(Math.random() * 50),
        y: 25 + Math.floor(Math.random() * 45),
      },
    ]);
  }

  function removeStickerFromScreen(id) {
    setMyStickers((prev) => prev.filter((st) => st.id !== id));
  }

  function sendChatMessage(textValue) {
    const trimmed = (textValue || '').trim();
    if (!trimmed || status !== 'connected') return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const payload = { text: trimmed, time };
    socketRef.current?.emit('chat-message', payload);
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, sender: 'me', ...payload },
    ]);
  }

  function handleChatSubmit(e) {
    e.preventDefault();
    if (!draft.trim() || status !== 'connected') return;
    sendChatMessage(draft);
    setDraft('');
  }

  function genderLabelText(val) {
    if (val === 'male') return t.genderMale;
    if (val === 'female') return t.genderFemale;
    return t.genderAll;
  }

  const availableCountryOptions = (() => {
    const map = new Map();
    for (const item of onlineCountries) {
      if (item.code && item.code !== 'ALL') {
        map.set(item.code, item.count);
      }
    }
    if (country !== 'ALL' && !map.has(country)) {
      map.set(country, 1);
    }
    return Array.from(map.entries()).map(([code, count]) => ({ code, count }));
  })();

  return (
    <div className="min-h-screen lg:h-screen bg-[#b7cde2] text-slate-900 flex flex-col font-sans lg:overflow-hidden">
      <style>{`
        @keyframes photoMotion {
          0% { transform: scale(1) translate(0, 0); }
          50% { transform: scale(1.14) translate(-2%, -2%); }
          100% { transform: scale(1) translate(0, 0); }
        }
        .photo-as-video-anim {
          animation: photoMotion 4.5s ease-in-out infinite;
        }
        @keyframes settingsPop {
          0% { opacity: 0; transform: scale(0.94) translateY(10px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        .settings-panel-enter {
          animation: settingsPop 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      <input ref={editInputRef} type="file" accept="video/*" onChange={handleSelectEdit} className="hidden" />
      <input ref={photosInputRef} type="file" accept="image/*" multiple onChange={handleSelectPhotos} className="hidden" />
      <input ref={musicInputRef} type="file" accept="audio/*" onChange={handleSelectMusicFile} className="hidden" />
      <audio ref={musicAudioElRef} loop className="hidden" />

      <header className="bg-slate-950 text-white px-3 py-1.5 flex items-center justify-between gap-2 border-b border-white/10 text-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shrink-0" />
          <span className="font-bold text-sm truncate">{t.brand}</span>
          <span className="text-slate-400 hidden sm:inline truncate">• {t.subtitle}</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center bg-white/10 rounded-lg p-0.5">
            {['en', 'ru'].map((code) => (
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

          <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap">
            {t.onlineBadge(onlineCount)}
          </span>

          {status === 'connected' && (
            <button
              type="button"
              onClick={handleReportPartner}
              title={t.reportBtn}
              className="px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
            >
              <Flag className="w-3 h-3" />
              <span>{t.reportBtn}</span>
            </button>
          )}
        </div>
      </header>

      {serverWaking && (
        <div className="bg-indigo-950 text-indigo-100 px-3 py-1.5 text-xs flex items-center justify-center gap-2 border-b border-indigo-500/30 shrink-0">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-300 shrink-0" />
          <span>{t.wakingServer}</span>
        </div>
      )}

      {mediaNotice && (
        <div className="bg-amber-950 text-amber-200 px-3 py-1 text-xs flex justify-between items-center shrink-0">
          <span>{mediaNotice}</span>
          <button type="button" onClick={ensureLocalMedia} className="underline cursor-pointer">
            {t.settingsBtn}
          </button>
        </div>
      )}

      {/* Asosiy ekran: Telefonda vertikal (skrinshotdagi tartib), noutbukda 2 ustun */}
      <main className="flex-1 min-h-0 max-w-[1550px] w-full mx-auto p-2 sm:p-3 grid grid-cols-1 lg:grid-cols-2 gap-2.5 pb-16 lg:pb-3">
        {/* 1-EKRAN: Suhbatdosh videosi + (Mobil uchun Start/Jins/Davlat bloki) */}
        <section className="flex flex-col min-h-0 relative">
          <div className="relative flex-1 bg-[#1e2126] text-white rounded-2xl overflow-hidden border border-slate-900/15 shadow-sm flex flex-col items-center justify-center min-h-[250px] sm:min-h-[300px] lg:h-full">
            {/* Ulangan suhbatdoshning davlati va jinsi */}
            {status === 'connected' && (
              <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5">
                {partnerCountry && (
                  <div className="bg-slate-950/80 border border-white/20 rounded-full px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1.5 shadow">
                    <CountryFlag code={partnerCountry} sizeClass="w-4 h-3" />
                    <span>{COUNTRY_NAMES[partnerCountry] || partnerCountry}</span>
                  </div>
                )}
                {partnerGender && partnerGender !== 'all' && (
                  <div className="bg-slate-950/80 border border-white/20 rounded-full px-2.5 py-1 text-[11px] font-semibold text-sky-300 shadow">
                    {genderLabelText(partnerGender)}
                  </div>
                )}
              </div>
            )}

            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-contain bg-[#181a1f] ${hasRemoteStream ? 'block' : 'hidden'}`}
            />

            {status === 'connected' && peerStage && (
              <>
                {(peerStage.stickers || []).map((st) => (
                  <div
                    key={`peer-st-${st.id}`}
                    style={{ left: `${st.x}%`, top: `${st.y}%` }}
                    className="absolute z-20 text-2xl sm:text-4xl pointer-events-none drop-shadow-lg -translate-x-1/2 -translate-y-1/2"
                  >
                    {st.sticker}
                  </div>
                ))}

                {peerStage.editDataUrl && (
                  <div
                    style={{
                      left: `${peerStage.editPos?.x ?? 22}%`,
                      top: `${peerStage.editPos?.y ?? 24}%`,
                    }}
                    className="absolute z-20 w-28 sm:w-36 rounded-xl bg-black/90 border-2 border-white shadow-xl p-1 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  >
                    <video
                      src={peerStage.editDataUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-16 sm:h-20 object-cover rounded-lg"
                    />
                  </div>
                )}

                {peerStage.photoDataUrl && (
                  <div
                    style={{
                      left: `${peerStage.photoPos?.x ?? 72}%`,
                      top: `${peerStage.photoPos?.y ?? 30}%`,
                    }}
                    className="absolute z-20 w-28 sm:w-36 rounded-xl bg-black/90 border-2 border-white shadow-xl p-1 overflow-hidden -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  >
                    <img
                      src={peerStage.photoDataUrl}
                      alt={peerStage.photoName || 'Photo'}
                      className={`w-full h-16 sm:h-20 object-cover rounded-lg ${
                        peerStage.photoAsVideo ? 'photo-as-video-anim' : ''
                      }`}
                    />
                  </div>
                )}

                {peerStage.musicTitle && (
                  <div className="absolute top-2.5 right-2.5 z-20 bg-black/75 border border-white/25 rounded-full px-2.5 py-1 text-[11px] text-emerald-300">
                    ♪ {peerStage.musicTitle}
                  </div>
                )}
              </>
            )}

            {!hasRemoteStream && (
              <div className="px-3 py-2 text-center max-w-md flex flex-col items-center z-10 w-full">
                <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-full border-4 border-white/90 bg-white/10 flex items-center justify-center mb-1.5 shadow-md">
                  {status === 'searching' ? (
                    <Search className="w-5 h-5 sm:w-8 sm:h-8 text-emerald-400 animate-pulse" />
                  ) : (
                    <Sparkles className="w-5 h-5 sm:w-8 sm:h-8 text-white" />
                  )}
                </div>

                {/* Mobil ekranda markazda tezkor START / NEXT */}
                <div className="lg:hidden my-1.5 flex items-center gap-2">
                  {status === 'idle' ? (
                    <button
                      type="button"
                      onClick={handleStartSearch}
                      className="px-6 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs tracking-wide shadow-lg border border-blue-300/40 cursor-pointer"
                    >
                      {t.start}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleNext}
                      className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs tracking-wide shadow-lg border border-blue-300/40 cursor-pointer"
                    >
                      {t.next}
                    </button>
                  )}
                </div>

                <h1 className="text-lg sm:text-3xl font-bold tracking-tight">{t.brand}</h1>
                <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-200 bg-black/30 px-2.5 py-0.5 rounded-full border border-white/10">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <CountryFlag code={country} sizeClass="w-4 h-3" />
                  <span>
                    {t.onlineUsers(onlineCount)} • {genderLabelText(lookingFor)}
                  </span>
                </div>

                {/* Jins filtri bo'yicha kutish ogohlantirishi */}
                {genderWaitAlert && status === 'searching' && (
                  <div className="mt-2 mx-2 px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-300/40 text-amber-100 text-[11px] flex flex-col sm:flex-row items-center justify-center gap-2">
                    <span className="inline-flex items-center gap-1 text-left">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>{t.genderWaitWarning(genderLabelText(lookingFor))}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => updateGenderFilter(myGender, 'all')}
                      className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold text-[10px] shrink-0 cursor-pointer"
                    >
                      {t.switchToAllBtn}
                    </button>
                  </div>
                )}

                <p className="mt-1 text-[11px] sm:text-xs text-slate-300 max-w-xs leading-snug">
                  {status === 'idle'
                    ? t.idleDesc
                    : status === 'searching'
                    ? t.searchingDesc
                    : t.connectedDesc}
                </p>

                {/* Mobil skrinshotdagidek 2 ta yirik tugma: JINS va DAVLAT */}
                <div className="mt-2.5 grid grid-cols-2 gap-2 w-full max-w-xs lg:hidden px-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCountryPicker(false);
                      setShowGenderPicker((p) => !p);
                    }}
                    className="py-2 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="truncate">
                      {t.genderBtn}: {genderLabelText(lookingFor)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowGenderPicker(false);
                      setShowCountryPicker((p) => !p);
                    }}
                    className="py-2 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow cursor-pointer"
                  >
                    <CountryFlag code={country} sizeClass="w-4 h-3" />
                    <span className="truncate">
                      {country === 'ALL' ? 'ALL' : COUNTRY_NAMES[country] || country}
                    </span>
                  </button>
                </div>

                <div className="mt-2 hidden lg:flex gap-2 justify-center">
                  <div className="px-2.5 py-1 rounded-lg bg-black/80 border border-white/25 text-xs flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Web & Mobile</span>
                  </div>
                  <div className="px-2.5 py-1 rounded-lg bg-black/80 border border-white/25 text-xs flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                    <CountryFlag code={country} sizeClass="w-4 h-3" />
                    <span>{COUNTRY_NAMES[country] || country}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Davlat tanlash oynasi */}
            {showCountryPicker && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="settings-panel-enter absolute bottom-2 left-2 right-2 sm:left-3 sm:right-auto sm:w-80 z-40 rounded-2xl bg-slate-950/95 text-white border border-white/20 p-3 shadow-2xl space-y-2 text-xs"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                  <span className="font-bold flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-sky-400" />
                    <span>{t.countryBtn}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCountryPicker(false)}
                    className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => selectCountryCode('ALL')}
                  className={`w-full px-3 py-2 rounded-xl flex items-center justify-between cursor-pointer transition ${
                    country === 'ALL'
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'bg-white/10 hover:bg-white/15 text-slate-200'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <CountryFlag code="ALL" />
                    <span>{t.allCountries}</span>
                  </span>
                  <span className="text-[11px] bg-black/30 px-2 py-0.5 rounded-full">
                    {onlineCount}
                  </span>
                </button>

                <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                  {availableCountryOptions.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => selectCountryCode(item.code)}
                      className={`w-full px-3 py-1.5 rounded-xl flex items-center justify-between cursor-pointer transition ${
                        country === item.code
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'bg-white/5 hover:bg-white/15 text-slate-200'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <CountryFlag code={item.code} sizeClass="w-5 h-3.5" />
                        <span>
                          {COUNTRY_NAMES[item.code] || item.code} ({item.code})
                        </span>
                      </span>
                      <span className="text-[11px] text-emerald-300">
                        {t.onlineInCountry(item.count)}
                      </span>
                    </button>
                  ))}
                </div>

                {availableCountryOptions.length <= 1 && (
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {t.noOtherCountriesYet}
                  </p>
                )}
              </div>
            )}

            {/* Jins tanlash oynasi (O'zingizning jinsingiz + Kimni qidirish) */}
            {showGenderPicker && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="settings-panel-enter absolute bottom-2 left-2 right-2 sm:left-3 sm:right-auto sm:w-80 z-40 rounded-2xl bg-slate-950/95 text-white border border-white/20 p-3 shadow-2xl space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                  <span className="font-bold flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-sky-400" />
                    <span>{t.genderBtn}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowGenderPicker(false)}
                    className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] text-slate-400">{t.myGenderLabel}</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {['all', 'male', 'female'].map((g) => (
                      <button
                        key={`my-${g}`}
                        type="button"
                        onClick={() => updateGenderFilter(g, lookingFor)}
                        className={`py-1.5 rounded-lg font-medium cursor-pointer ${
                          myGender === g
                            ? 'bg-blue-600 text-white'
                            : 'bg-white/10 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {genderLabelText(g)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] text-slate-400">{t.lookingForLabel}</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {['all', 'male', 'female'].map((g) => (
                      <button
                        key={`want-${g}`}
                        type="button"
                        onClick={() => updateGenderFilter(myGender, g)}
                        className={`py-1.5 rounded-lg font-medium cursor-pointer ${
                          lookingFor === g
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white/10 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {genderLabelText(g)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Desktop pastki 4 asosiy tugma */}
          <div className="hidden lg:grid grid-cols-4 gap-2.5 mt-2.5 shrink-0">
            {status === 'idle' ? (
              <button
                type="button"
                onClick={handleStartSearch}
                className="h-20 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white font-bold text-sm flex flex-col items-center justify-center gap-1 shadow-md border border-blue-300/40 cursor-pointer"
              >
                <Search className="w-5 h-5" />
                <span>{t.start}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="h-20 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 text-white font-bold text-sm flex flex-col items-center justify-center gap-1 shadow-md border border-blue-300/40 cursor-pointer"
              >
                <SkipForward className="w-5 h-5" />
                <span>{t.next}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleStop}
              disabled={status === 'idle'}
              className="h-20 rounded-2xl bg-gradient-to-b from-[#d59aa0] to-[#c4838a] hover:from-[#deacb1] hover:to-[#ce9097] disabled:opacity-60 text-white font-bold text-sm flex flex-col items-center justify-center gap-1 shadow-md border border-white/40 cursor-pointer"
            >
              <Square className="w-5 h-5" />
              <span>{t.stop}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowGenderPicker(false);
                setShowCountryPicker((p) => !p);
              }}
              className="h-20 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] text-slate-800 font-semibold text-xs flex flex-col items-center justify-center gap-1 shadow-md border border-white/80 px-2 text-center cursor-pointer"
            >
              <div className="flex items-center gap-1.5 font-bold text-sm">
                <CountryFlag code={country} sizeClass="w-5 h-3.5" />
                <span>{t.countryBtn}</span>
              </div>
              <span className="text-[11px] text-slate-600 truncate max-w-full">
                {country === 'ALL' ? 'ALL' : `${COUNTRY_NAMES[country] || country} (${country})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowCountryPicker(false);
                setShowGenderPicker((p) => !p);
              }}
              className="h-20 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] text-slate-800 font-semibold text-xs flex flex-col items-center justify-center gap-1 shadow-md border border-white/80 px-2 text-center cursor-pointer"
            >
              <div className="flex items-center gap-1 font-bold text-sm">
                <span>{t.genderBtn}</span>
                <Users className="w-4 h-4 text-sky-600" />
              </div>
              <span className="text-[11px] text-slate-600 truncate max-w-full">
                {genderLabelText(myGender)} → {genderLabelText(lookingFor)}
              </span>
            </button>
          </div>
        </section>

        {/* 2-EKRAN: O'z kamerangiz + 1 edit & 1 rasm + sozlamalar + chat */}
        <section className="flex flex-col min-h-0 bg-white border border-slate-900/15 shadow-sm rounded-2xl overflow-hidden">
          <div
            ref={localCamBoxRef}
            className="relative flex-1 min-h-[220px] sm:min-h-[260px] lg:h-auto bg-[#5b5e62] flex items-center justify-center overflow-hidden select-none"
          >
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${
                mirrorCam ? 'scale-x-[-1]' : ''
              } ${mediaMode === 'av' && camEnabled ? 'block' : 'hidden'}`}
            />

            {(mediaMode !== 'av' || !camEnabled) && (
              <div className="text-center text-zinc-200 px-4 pointer-events-none">
                <VideoOff className="w-7 h-7 mx-auto mb-1 text-zinc-300" />
                <p className="text-xs font-medium">
                  {mediaMode !== 'av' ? t.noCamera : t.camOff}
                </p>
              </div>
            )}

            <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleVoiceMuteForPeer}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 shadow cursor-pointer border ${
                  voiceMutedForPeer
                    ? 'bg-rose-600 text-white border-rose-300'
                    : 'bg-slate-950/75 hover:bg-slate-950/90 text-white border-white/20'
                }`}
              >
                {voiceMutedForPeer ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                <span>{voiceMutedForPeer ? t.voiceMutedBtn : t.voiceMuteBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSettings((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 shadow cursor-pointer border ${
                  showSettings
                    ? 'bg-indigo-600 text-white border-indigo-300'
                    : 'bg-slate-950/75 hover:bg-slate-950/90 text-white border-white/20'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t.settingsBtn}</span>
              </button>
            </div>

            {myStickers.map((st) => (
              <div
                key={st.id}
                style={{ left: `${st.x}%`, top: `${st.y}%` }}
                className="absolute z-30 -translate-x-1/2 -translate-y-1/2 select-none"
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
                  className="text-2xl sm:text-4xl cursor-grab active:cursor-grabbing drop-shadow-lg"
                  title={t.dragHint}
                >
                  {st.sticker}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeStickerFromScreen(st.id);
                  }}
                  className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] flex items-center justify-center shadow cursor-pointer"
                  title={t.removeHint}
                >
                  ×
                </button>
              </div>
            ))}

            {myEdit && (
              <div
                onMouseDown={(e) => {
                  e.stopPropagation();
                  dragTargetRef.current = 'editBox';
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  dragTargetRef.current = 'editBox';
                }}
                style={{ left: `${editPos.x}%`, top: `${editPos.y}%` }}
                className="absolute z-30 w-28 sm:w-36 rounded-xl bg-black/90 text-white border-2 border-white shadow-xl p-1 -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center justify-between gap-1 text-[9px] text-slate-200 px-0.5 pb-0.5">
                  <span className="truncate font-semibold">{myEdit.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMyEdit(null);
                    }}
                    className="text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                    title={t.removeHint}
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
                <video
                  ref={editVideoElRef}
                  src={myEdit.url}
                  autoPlay
                  playsInline
                  loop
                  muted={myEdit.muted}
                  className="w-full h-16 sm:h-20 object-cover rounded-lg bg-black"
                />
                <div className="grid grid-cols-2 gap-1 pt-0.5 text-[9px]">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleEditPlay();
                    }}
                    className="py-0.5 rounded bg-white/15 hover:bg-white/25 inline-flex items-center justify-center gap-0.5 cursor-pointer"
                  >
                    {myEdit.paused ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
                    <span>{myEdit.paused ? t.play : t.pause}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleEditMute();
                    }}
                    className="py-0.5 rounded bg-white/15 hover:bg-white/25 inline-flex items-center justify-center gap-0.5 cursor-pointer"
                  >
                    {myEdit.muted ? <VolumeX className="w-2.5 h-2.5" /> : <Volume2 className="w-2.5 h-2.5" />}
                    <span>{myEdit.muted ? t.mediaSoundOff : t.mediaSoundOn}</span>
                  </button>
                </div>
              </div>
            )}

            {currentPhoto && (
              <div
                onMouseDown={(e) => {
                  e.stopPropagation();
                  dragTargetRef.current = 'photoBox';
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  dragTargetRef.current = 'photoBox';
                }}
                style={{ left: `${photoPos.x}%`, top: `${photoPos.y}%` }}
                className="absolute z-30 w-28 sm:w-36 rounded-xl bg-black/90 text-white border-2 border-white shadow-xl p-1 -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center justify-between gap-1 text-[9px] text-slate-200 px-0.5 pb-0.5">
                  <span className="truncate font-semibold">
                    {photoIdx + 1}/{photos.length} • {currentPhoto.name}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPhotos([]);
                      setPhotoIdx(0);
                      setPhotoAsVideo(false);
                    }}
                    className="text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                    title={t.removeHint}
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
                <div className="overflow-hidden rounded-lg bg-black">
                  <img
                    src={currentPhoto.url}
                    alt={currentPhoto.name}
                    className={`w-full h-16 sm:h-20 object-cover ${
                      photoAsVideo ? 'photo-as-video-anim' : ''
                    }`}
                  />
                </div>
                <div className="flex gap-1 pt-0.5 text-[9px]">
                  {photos.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        switchPhoto(1);
                      }}
                      className="flex-1 py-0.5 rounded bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer"
                    >
                      <span>{t.nextPhotoBtn}</span>
                      <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPhotoAsVideo((prev) => !prev);
                    }}
                    className={`flex-1 py-0.5 rounded inline-flex items-center justify-center cursor-pointer ${
                      photoAsVideo ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
                    }`}
                  >
                    {photoAsVideo ? t.videoToPhotoBtn : t.photoToVideoBtn}
                  </button>
                </div>
              </div>
            )}

            {showSettings && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="settings-panel-enter absolute inset-2 z-40 rounded-xl bg-slate-950/95 text-white border border-white/20 p-3 overflow-y-auto space-y-2.5 text-xs shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-white/15 pb-1.5">
                  <span className="font-bold text-sm">{t.settingsBtn}</span>
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={toggleCamera}
                    disabled={mediaMode !== 'av'}
                    className="py-2 px-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 flex items-center justify-center gap-1.5 font-medium cursor-pointer"
                  >
                    {camEnabled ? <Video className="w-4 h-4 text-emerald-400" /> : <VideoOff className="w-4 h-4 text-rose-400" />}
                    <span>{camEnabled ? t.camOn : t.camOffShort}</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleMic}
                    disabled={mediaMode !== 'av'}
                    className="py-2 px-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 flex items-center justify-center gap-1.5 font-medium cursor-pointer"
                  >
                    {micEnabled ? <Mic className="w-4 h-4 text-emerald-400" /> : <MicOff className="w-4 h-4 text-rose-400" />}
                    <span>{micEnabled ? t.micOn : t.micOffShort}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMirrorCam((prev) => !prev)}
                    className={`py-2 px-2 rounded-xl border flex items-center justify-center gap-1.5 font-medium cursor-pointer ${
                      mirrorCam
                        ? 'bg-indigo-600/30 border-indigo-400/50 text-indigo-200'
                        : 'bg-white/10 border-white/10 text-slate-300'
                    }`}
                  >
                    <FlipHorizontal2 className="w-4 h-4" />
                    <span>{t.mirrorLabel}</span>
                  </button>

                  <div className="flex items-center gap-1 bg-white/10 rounded-xl p-1">
                    {['hd', 'sd'].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => applyVideoQuality(q)}
                        className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          videoQuality === q ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {q === 'hd' ? t.qualityHd : t.qualitySd}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      editInputRef.current?.click();
                      setShowSettings(false);
                    }}
                    className="py-2 px-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 flex items-center justify-center gap-1.5 font-semibold cursor-pointer"
                  >
                    <Film className="w-4 h-4" />
                    <span>{t.editBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      photosInputRef.current?.click();
                      setShowSettings(false);
                    }}
                    className="py-2 px-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-sky-200 flex items-center justify-center gap-1.5 font-semibold cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span>{t.photosBtn}</span>
                  </button>
                </div>

                <div className="space-y-1 border-t border-white/10 pt-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span>{t.screenStickerTitle}</span>
                    {myStickers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMyStickers([])}
                        className="text-rose-300 underline cursor-pointer"
                      >
                        {t.clearStickers}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {STICKERS.map((st) => (
                      <button
                        key={`screen-${st}`}
                        type="button"
                        onClick={() => addStickerToScreen(st)}
                        className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-base flex items-center justify-center cursor-pointer"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 border-t border-white/10 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-300 flex items-center gap-1">
                      <Music className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t.musicBtn}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => musicInputRef.current?.click()}
                      className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-[11px] font-semibold cursor-pointer"
                    >
                      {t.musicChooseFile}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {PRESET_MUSIC.map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => playPresetMusic(tr)}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] truncate cursor-pointer"
                      >
                        ▶ {tr.title}
                      </button>
                    ))}
                  </div>

                  {activeMusic && (
                    <div className="flex items-center justify-between bg-emerald-500/15 border border-emerald-400/30 rounded-lg px-2.5 py-1">
                      <span className="truncate text-emerald-200 text-[11px]">♪ {activeMusic.title}</span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={toggleMusicPlay}
                          className="px-2 py-0.5 rounded bg-white/15 cursor-pointer"
                        >
                          {activeMusic.playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={stopMusicCompletely}
                          className="px-2 py-0.5 rounded bg-rose-600 text-[11px] cursor-pointer"
                        >
                          {t.musicStop}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="px-3 py-1 bg-[#dfeaf5] border-t border-slate-200 flex items-center gap-2 text-[11px] text-slate-700 shrink-0">
            <div className="w-4 h-4 rounded bg-blue-600 text-white flex items-center justify-center shrink-0 font-bold text-[10px]">
              F
            </div>
            <p className="truncate">{t.rulesText}</p>
          </div>

          {messages.length > 0 && (
            <div className="h-16 max-h-16 overflow-y-auto px-3 py-1 space-y-1 bg-white border-t border-slate-100 shrink-0">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'me' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-2.5 py-0.5 text-xs break-words ${
                      msg.sender === 'me'
                        ? 'bg-blue-600 text-white'
                        : msg.sender === 'system'
                        ? 'bg-slate-100 text-slate-500 text-[11px]'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
          )}

          <form
            onSubmit={handleChatSubmit}
            className="relative px-3 py-1.5 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            {showChatStickers && status === 'connected' && (
              <div className="absolute bottom-11 right-3 bg-white border border-slate-200 shadow-xl rounded-xl p-2 flex flex-wrap gap-1.5 max-w-[260px] z-40">
                {STICKERS.map((st) => (
                  <button
                    key={`chat-${st}`}
                    type="button"
                    onClick={() => {
                      sendChatMessage(st);
                      setShowChatStickers(false);
                    }}
                    className="w-8 h-8 rounded-lg hover:bg-slate-100 text-xl flex items-center justify-center cursor-pointer"
                  >
                    {st}
                  </button>
                ))}
              </div>
            )}

            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={status !== 'connected'}
              placeholder={status === 'connected' ? t.chatPlaceholder : t.chatDisabledPlaceholder}
              className="flex-1 bg-transparent outline-none text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 py-0.5"
            />

            <button
              type="button"
              onClick={() => setShowChatStickers((p) => !p)}
              disabled={status !== 'connected'}
              title={t.stickerPicker}
              className="text-slate-400 hover:text-amber-500 disabled:text-slate-300 p-1 cursor-pointer"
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

      {/* MOBIL PASTKI QULAY BOSHQARUV PANELI */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-950/95 backdrop-blur border-t border-white/15 px-2 py-1 grid grid-cols-3 gap-1.5">
        {status === 'idle' ? (
          <button
            type="button"
            onClick={handleStartSearch}
            className="h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{t.start}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            className="h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
            <span>{t.next}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleStop}
          disabled={status === 'idle'}
          className="h-11 rounded-xl bg-rose-900/75 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Square className="w-4 h-4" />
          <span>{t.stop}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowSettings((prev) => !prev)}
          className={`h-11 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
            showSettings ? 'bg-indigo-600 text-white' : 'bg-white/15 text-white'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>{t.settingsBtn}</span>
        </button>
      </div>
    </div>
  );
}
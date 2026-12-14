import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  VolumeX,
  Volume2,
  Send,
  Search,
  Sparkles,
  Smartphone,
  ShieldCheck,
  Smile,
  Square,
  SkipForward,
  Flag,
  RefreshCw,
  X,
  Globe,
  Users,
  AlertTriangle,
  Video,
  VideoOff,
  Mic,
  MicOff,
} from 'lucide-react';
import { TRANSLATIONS } from './i18n';
import {
  CountryFlag,
  GenderBadgeIcon,
  RemoteCameraView,
  LocalCameraView,
} from './CameraStage';

const SIGNALING_URL =
  import.meta.env.VITE_SIGNALING_URL || 'http://localhost:3001';

const TURN_URL = import.meta.env.VITE_TURN_URL;
const TURN_USER = import.meta.env.VITE_TURN_USER;
const TURN_PASS = import.meta.env.VITE_TURN_PASS;

function buildIceServers() {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  if (TURN_URL) {
    const urls = String(TURN_URL)
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);

    urls.forEach((url) => {
      const turnEntry = { urls: url };
      if (TURN_USER) turnEntry.username = TURN_USER;
      if (TURN_PASS) turnEntry.credential = TURN_PASS;
      servers.push(turnEntry);
    });
  }

  return servers;
}

const RTC_CONFIG = {
  iceServers: buildIceServers(),
  iceCandidatePoolSize: 4,
};

const STICKERS = ['🔥', '⚡', '👑', '🎧', '💥', '🕶️', '🚀', '❤️', '😂', '👍'];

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
  PT: 'Portugal',
  ES: 'Spain',
  IT: 'Italy',
  ID: 'Indonesia',
};

const ALPHA3_COUNTRY_CODES = {
  ID: 'IDN',
  UZ: 'UZB',
  RU: 'RUS',
  KZ: 'KAZ',
  KG: 'KGZ',
  TJ: 'TJK',
  TR: 'TUR',
  US: 'USA',
  GB: 'GBR',
  DE: 'DEU',
  FR: 'FRA',
  AE: 'ARE',
  KR: 'KOR',
  JP: 'JPN',
  BR: 'BRA',
  PT: 'PRT',
  ES: 'ESP',
  IT: 'ITA',
};

function detectLocaleCountry() {
  try {
    const langTag =
      (typeof Intl !== 'undefined' &&
        typeof Intl.DateTimeFormat === 'function' &&
        Intl.DateTimeFormat().resolvedOptions().locale) ||
      navigator.language ||
      '';
    if (typeof Intl !== 'undefined' && typeof Intl.Locale === 'function') {
      const region = new Intl.Locale(langTag).region;
      if (region && /^[A-Z]{2}$/i.test(region)) {
        return region.toUpperCase();
      }
    }
    const parts = String(langTag).split(/[-_]/);
    const last = parts[parts.length - 1];
    if (last && /^[A-Z]{2}$/i.test(last)) {
      return last.toUpperCase();
    }
  } catch {}
  return 'UZ';
}

function getCountryDisplayName(code) {
  if (!code || code === 'ALL') return 'Worldwide';
  const clean = String(code).trim().toUpperCase();
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const dn = new Intl.DisplayNames(['en'], { type: 'region' });
      const label = dn.of(clean);
      if (label && label !== clean) return label;
    }
  } catch {}
  return COUNTRY_NAMES[clean] || clean;
}

function getCountryShortCode(code) {
  if (!code || code === 'ALL') return 'ALL';
  const clean = String(code).trim().toUpperCase();
  if (ALPHA3_COUNTRY_CODES[clean]) return ALPHA3_COUNTRY_CODES[clean];
  return clean;
}

function formatCountryBadge(code) {
  if (!code || code === 'ALL') return 'Worldwide (ALL)';
  const clean = String(code).trim().toUpperCase();
  return `${getCountryDisplayName(clean)} (${getCountryShortCode(clean)})`;
}

export default function App() {
  const initialLocaleCountry = detectLocaleCountry() || 'UZ';

  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('flowvip_lang');
    return saved === 'ru' ? 'ru' : 'en';
  });
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const tRef = useRef(t);

  const [realCountry, setRealCountry] = useState(initialLocaleCountry);
  const [country, setCountry] = useState(initialLocaleCountry);

  const [onlineCountries, setOnlineCountries] = useState([]);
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
  const realCountryRef = useRef(realCountry);
  const userPickedFilterRef = useRef(false);
  const myGenderRef = useRef(myGender);
  const lookingForRef = useRef(lookingFor);

  const [status, setStatus] = useState('idle');
  const [onlineCount, setOnlineCount] = useState(1);
  const [serverWaking, setServerWaking] = useState(false);
  const [mediaMode, setMediaMode] = useState('av');
  const [mediaNotice, setMediaNotice] = useState('');

  const [camEnabled, setCamEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [mirrorCam] = useState(true);
  const [videoQuality] = useState('hd');
  const [voiceMutedForPeer, setVoiceMutedForPeer] = useState(false);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [showChatStickers, setShowChatStickers] = useState(false);
  const [chatExpanded, setChatExpanded] = useState(false);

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
  const localCamBoxRef = useRef(null);

  function getPrefsPayload() {
    return {
      country: countryRef.current,
      realCountry: realCountryRef.current,
      detectedCountry: realCountryRef.current,
      gender: myGenderRef.current,
      lookingFor: lookingForRef.current,
    };
  }

  function sendMyMetaToPartner(targetId) {
    const toId = targetId || partnerIdRef.current;
    if (!toId || !socketRef.current) return;
    socketRef.current.emit('webrtc-signal', {
      to: toId,
      signal: {
        type: 'peer-meta',
        country: realCountryRef.current || 'UZ',
        gender: myGenderRef.current || 'all',
      },
    });
  }

  useEffect(() => {
    tRef.current = t;
    localStorage.setItem('flowvip_lang', lang);
  }, [lang, t]);

  useEffect(() => {
    countryRef.current = country;
    socketRef.current?.emit('update-preferences', getPrefsPayload());
  }, [country]);

  useEffect(() => {
    realCountryRef.current = realCountry;
    socketRef.current?.emit('update-preferences', getPrefsPayload());
    if (statusRef.current === 'connected' && partnerIdRef.current) {
      sendMyMetaToPartner(partnerIdRef.current);
    }
  }, [realCountry]);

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

    async function autoDetectRealCountry() {
      const providers = [
        async () => {
          const r = await fetch('https://ipwho.is/', { cache: 'no-store' });
          if (!r.ok) return null;
          const d = await r.json();
          return d?.success ? d?.country_code : null;
        },
        async () => {
          const r = await fetch('https://api.country.is/', { cache: 'no-store' });
          if (!r.ok) return null;
          const d = await r.json();
          return d?.country;
        },
        async () => {
          const r = await fetch('https://ipapi.co/json/', { cache: 'no-store' });
          if (!r.ok) return null;
          const d = await r.json();
          return d?.country_code;
        },
      ];

      for (const getCode of providers) {
        try {
          const code = await getCode();
          if (!active) return;
          const clean = String(code || '').trim().toUpperCase();
          if (/^[A-Z]{2}$/.test(clean) && clean !== 'XX') {
            setRealCountry(clean);
            realCountryRef.current = clean;
            if (!userPickedFilterRef.current) {
              setCountry(clean);
              countryRef.current = clean;
            }
            socketRef.current?.emit('update-preferences', {
              ...getPrefsPayload(),
              realCountry: clean,
              detectedCountry: clean,
              country: userPickedFilterRef.current ? countryRef.current : clean,
            });
            if (statusRef.current === 'connected' && partnerIdRef.current) {
              sendMyMetaToPartner(partnerIdRef.current);
            }
            return;
          }
        } catch {}
      }
    }

    autoDetectRealCountry();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    statusRef.current = status;
    if (status !== 'searching') {
      setGenderWaitAlert(false);
    }
  }, [status]);

  useEffect(() => {
    if (status !== 'searching' || lookingFor === 'all') {
      setGenderWaitAlert(false);
      return;
    }
    const timer = setTimeout(() => {
      if (statusRef.current === 'searching' && lookingForRef.current !== 'all') {
        setGenderWaitAlert(true);
      }
    }, 3000);
    return () => clearTimeout(timer);
  }, [status, lookingFor]);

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

  function getVideoConstraints(quality = videoQuality) {
    return quality === 'sd'
      ? {
          facingMode: 'user',
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
          frameRate: { ideal: 30, min: 20 },
        }
      : {
          facingMode: 'user',
          width: { ideal: 1920, min: 1280 },
          height: { ideal: 1080, min: 720 },
          frameRate: { ideal: 30, min: 24 },
        };
  }

  async function tuneSenderBitrate(pc) {
    try {
      const videoSender = pc?.getSenders().find((s) => s.track?.kind === 'video');
      if (!videoSender || typeof videoSender.getParameters !== 'function') return;
      const params = videoSender.getParameters();
      params.encodings = params.encodings && params.encodings.length > 0 ? params.encodings : [{}];
      params.encodings[0].maxBitrate = 2_500_000;
      params.encodings[0].maxFramerate = 30;
      await videoSender.setParameters(params);
    } catch {}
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

  function closePeerConnection() {
    if (pcRef.current) {
      pcRef.current.ontrack = null;
      pcRef.current.onicecandidate = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    partnerIdRef.current = null;
    pcReadyRef.current = null;
    pendingCandidatesRef.current = [];
    setHasRemoteStream(false);
    setPartnerCountry(null);
    setPartnerGender(null);
    setChatExpanded(false);
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
  }

  async function createPeerConnection(remoteId, isInitiator) {
    closePeerConnection();
    partnerIdRef.current = remoteId;
    sendMyMetaToPartner(remoteId);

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

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        setHasRemoteStream(true);
        if (remoteVideoRef.current?.srcObject) {
          remoteVideoRef.current.play().catch(() => {});
        }
      } else if (pc.iceConnectionState === 'failed') {
        if (typeof pc.restartIce === 'function') {
          pc.restartIce();
        }
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setHasRemoteStream(true);
        sendMyMetaToPartner(remoteId);
        tuneSenderBitrate(pc);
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
        pc.addTrack(track, localStream);
      });
      await tuneSenderBitrate(pc);
    }

    if (isInitiator) {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      socketRef.current?.emit('webrtc-signal', {
        to: remoteId,
        signal: {
          type: 'offer',
          sdp: pc.localDescription,
          country: realCountryRef.current || 'UZ',
          gender: myGenderRef.current || 'all',
        },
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
      if (Array.isArray(list)) {
        setOnlineCountries(
          list.filter(
            (item) =>
              item &&
              /^[A-Z]{2}$/i.test(String(item.code || '').trim()) &&
              Number(item.count) > 0
          )
        );
      }
    });

    socket.on('waiting', (info = {}) => {
      closePeerConnection();
      setStatus('searching');
      if (info.hasGenderFilter) {
        setGenderWaitAlert(true);
      }
    });

    socket.on('matched', async (data = {}) => {
      const pId = data.partnerId;
      const initiator = data.initiator;
      const rawCountry =
        data.partnerCountry ||
        data.country ||
        data.peerCountry ||
        data.realCountry ||
        realCountryRef.current ||
        'UZ';
      const resolvedCountry = String(rawCountry).trim().toUpperCase();
      const resolvedGender = data.partnerGender || data.gender || 'all';

      setPartnerCountry(resolvedCountry);
      setPartnerGender(resolvedGender);
      setGenderWaitAlert(false);
      setMessages([
        {
          id: Date.now(),
          sender: 'system',
          text: tRef.current.matchedMsg,
          countryCode: resolvedCountry,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setStatus('connected');
      pcReadyRef.current = createPeerConnection(pId, initiator);
      await pcReadyRef.current;
      sendMyMetaToPartner(pId);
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

      if (signal.country && /^[A-Z]{2}$/i.test(String(signal.country).trim())) {
        setPartnerCountry(String(signal.country).trim().toUpperCase());
      }
      if (signal.gender) {
        setPartnerGender(signal.gender);
      }

      if (signal.type === 'peer-meta') {
        sendMyMetaToPartner(from);
        return;
      }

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
          signal: {
            type: 'answer',
            sdp: pc.localDescription,
            country: realCountryRef.current || 'UZ',
            gender: myGenderRef.current || 'all',
          },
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
    setChatExpanded(false);
    await ensureLocalMedia();
    setMessages([]);
    setStatus('searching');
    socketRef.current?.emit('find-partner', getPrefsPayload());
  }

  function handleNext() {
    setShowCountryPicker(false);
    setShowGenderPicker(false);
    setGenderWaitAlert(false);
    setChatExpanded(false);
    closePeerConnection();
    setMessages([]);
    setStatus('searching');
    socketRef.current?.emit('next-partner', getPrefsPayload());
  }

  function handleStop() {
    closePeerConnection();
    setGenderWaitAlert(false);
    setChatExpanded(false);
    setStatus('idle');
    socketRef.current?.emit('leave-search');
  }

  function handleReportPartner() {
    if (status !== 'connected') return;
    closePeerConnection();
    setChatExpanded(false);
    setStatus('searching');
    socketRef.current?.emit('report-partner', { reason: 'User report' });
  }

  function selectCountryCode(code) {
    userPickedFilterRef.current = true;
    setCountry(code);
    countryRef.current = code;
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
    myGenderRef.current = nextMyGender;
    setLookingFor(nextLookingFor);
    lookingForRef.current = nextLookingFor;
    setGenderWaitAlert(false);

    const nextCountry = nextLookingFor !== 'all' ? 'ALL' : countryRef.current;
    if (nextLookingFor !== 'all' && countryRef.current !== 'ALL') {
      userPickedFilterRef.current = true;
      setCountry('ALL');
      countryRef.current = 'ALL';
    }

    if (statusRef.current === 'searching') {
      socketRef.current?.emit('find-partner', {
        country: nextCountry,
        realCountry: realCountryRef.current,
        detectedCountry: realCountryRef.current,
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

  function isOnlyStickers(text) {
    const clean = String(text || '').trim();
    if (!clean) return false;
    return /^(?:[\p{Extended_Pictographic}\uFE0F\u200D\s]){1,12}$/u.test(clean);
  }

  const activeCountryOptions = onlineCountries
    .map((item) => ({
      code: String(item.code || '').trim().toUpperCase(),
      count: Number(item.count || 0),
    }))
    .filter((item) => /^[A-Z]{2}$/.test(item.code) && item.count > 0)
    .sort((a, b) => b.count - a.count);

  const displayCountryOptions =
    activeCountryOptions.length > 0
      ? activeCountryOptions
      : [{ code: realCountry || 'UZ', count: Math.max(1, Number(onlineCount) || 1) }];

  const resolvedPartnerCountry = partnerCountry || realCountry || 'UZ';

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] bg-[#b7cde2] text-slate-900 flex flex-col font-sans lg:overflow-hidden">
      <header className="bg-slate-950 text-white px-3 py-1.5 flex items-center justify-between gap-2 border-b border-white/10 text-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shrink-0" />
          <span className="font-bold text-sm truncate">{t.brand}</span>
          <span className="inline-flex items-center gap-1.5 bg-white/10 px-2 py-0.5 rounded-full text-[11px] text-slate-200 shrink-0">
            <CountryFlag code={realCountry} sizeClass="w-5 h-3.5" />
            <span>{formatCountryBadge(realCountry)}</span>
          </span>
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
        <div className="bg-indigo-950 text-indigo-100 px-3 py-1 text-xs flex items-center justify-center gap-2 border-b border-indigo-500/30 shrink-0">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-300 shrink-0" />
          <span>{t.wakingServer}</span>
        </div>
      )}

      {mediaNotice && (
        <div className="bg-amber-950 text-amber-200 px-3 py-1 text-xs flex justify-between items-center shrink-0">
          <span>{mediaNotice}</span>
          <button type="button" onClick={ensureLocalMedia} className="underline cursor-pointer">
            {t.start}
          </button>
        </div>
      )}

      <main className="flex-1 min-h-0 max-w-[1550px] w-full mx-auto p-2 sm:p-2.5 grid grid-cols-1 lg:grid-cols-2 gap-2.5 pb-16 lg:pb-2.5 lg:overflow-hidden">
        <section className="flex flex-col min-h-0 lg:h-full relative">
          <div className="h-[220px] sm:h-[260px] lg:h-auto lg:flex-1 lg:min-h-0 w-full">
            <RemoteCameraView
              remoteVideoRef={remoteVideoRef}
              hasRemoteStream={hasRemoteStream}
              status={status}
              partnerGender={partnerGender}
              partnerCountry={resolvedPartnerCountry}
              formatCountryBadge={formatCountryBadge}
              genderLabelText={genderLabelText}
            >
              {!hasRemoteStream && (
                <div className="px-3 py-2 text-center max-w-md flex flex-col items-center justify-center z-10 w-full">
                  <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full border-2 border-white/80 bg-white/10 flex items-center justify-center mb-1.5 shadow">
                    {status === 'searching' ? (
                      <Search className="w-5 h-5 sm:w-7 sm:h-7 text-emerald-400 animate-pulse" />
                    ) : (
                      <Sparkles className="w-5 h-5 sm:w-7 sm:h-7 text-white" />
                    )}
                  </div>

                  <h1 className="text-lg sm:text-2xl font-bold tracking-tight leading-tight">
                    {t.brand}
                  </h1>

                  <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-200 bg-black/35 px-2.5 py-0.5 rounded-full border border-white/10">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <GenderBadgeIcon gender={lookingFor} />
                    <span>
                      {t.onlineUsers(onlineCount)} • {genderLabelText(lookingFor)}
                    </span>
                  </div>

                  {genderWaitAlert && status === 'searching' && (
                    <div className="mt-2 mx-1 px-3 py-2 rounded-xl bg-amber-500/25 border border-amber-300/50 text-amber-100 text-xs flex items-center justify-between gap-2 shadow-lg backdrop-blur-xs">
                      <div className="flex items-center gap-1.5 text-left">
                        <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                        <span>{t.genderWaitWarning(genderLabelText(lookingFor))}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateGenderFilter(myGender, 'all')}
                        className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] shrink-0 cursor-pointer transition"
                      >
                        {t.switchToAllBtn}
                      </button>
                    </div>
                  )}

                  <p className="mt-1.5 text-xs text-slate-300 max-w-xs leading-snug">
                    {status === 'idle'
                      ? t.idleDesc
                      : status === 'searching'
                      ? t.searchingDesc
                      : t.connectedDesc}
                  </p>

                  <div className="mt-2 grid grid-cols-2 gap-1.5 w-full max-w-[320px] lg:hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setShowCountryPicker(false);
                        setShowGenderPicker((p) => !p);
                      }}
                      className="py-1.5 px-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <GenderBadgeIcon gender={lookingFor} />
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
                      className="py-1.5 px-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CountryFlag code={country} sizeClass="w-5 h-3.5" />
                      <span className="truncate">
                        {formatCountryBadge(country)}
                      </span>
                    </button>
                  </div>

                  <div className="mt-2.5 hidden lg:flex gap-2 justify-center">
                    <div className="px-2.5 py-1 rounded-lg bg-black/80 border border-white/25 text-xs flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Web & Mobile</span>
                    </div>
                    <div className="px-2.5 py-1 rounded-lg bg-black/80 border border-white/25 text-xs flex items-center gap-1.5">
                      <CountryFlag code={country} sizeClass="w-5 h-3.5" />
                      <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                      <span>{formatCountryBadge(country)}</span>
                    </div>
                  </div>
                </div>
              )}

              {showCountryPicker && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-2 left-2 right-2 sm:left-3 sm:right-auto sm:w-80 z-40 rounded-2xl bg-slate-950/95 text-white border border-white/20 p-3 shadow-2xl space-y-2 text-xs"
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
                      <CountryFlag code="ALL" sizeClass="w-5 h-3.5" />
                      <span>{t.allCountries}</span>
                    </span>
                    <span className="text-[11px] bg-black/30 px-2 py-0.5 rounded-full">
                      {onlineCount}
                    </span>
                  </button>

                  <div className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
                    {displayCountryOptions.map((item) => (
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
                        <span className="inline-flex items-center gap-2 truncate">
                          <CountryFlag code={item.code} sizeClass="w-6 h-4" />
                          <span className="truncate">
                            {formatCountryBadge(item.code)}
                          </span>
                        </span>
                        <span className="text-[11px] text-emerald-300 font-semibold shrink-0 ml-2">
                          {item.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {showGenderPicker && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-2 left-2 right-2 sm:left-3 sm:right-auto sm:w-80 z-40 rounded-2xl bg-slate-950/95 text-white border border-white/20 p-3 shadow-2xl space-y-2.5 text-xs"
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
                          className={`py-1.5 px-2 rounded-lg font-medium cursor-pointer inline-flex items-center justify-center gap-1 ${
                            myGender === g
                              ? 'bg-blue-600 text-white'
                              : 'bg-white/10 text-slate-300 hover:bg-white/15'
                          }`}
                        >
                          <GenderBadgeIcon gender={g} />
                          <span>{genderLabelText(g)}</span>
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
                          className={`py-1.5 px-2 rounded-lg font-medium cursor-pointer inline-flex items-center justify-center gap-1 ${
                            lookingFor === g
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white/10 text-slate-300 hover:bg-white/15'
                          }`}
                        >
                          <GenderBadgeIcon gender={g} />
                          <span>{genderLabelText(g)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </RemoteCameraView>
          </div>

          <div className="hidden lg:grid grid-cols-4 gap-2.5 mt-2 shrink-0 z-20">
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
                <CountryFlag code={country} sizeClass="w-6 h-4" />
                <span>{t.countryBtn}</span>
              </div>
              <span className="text-[11px] text-slate-600 truncate max-w-full">
                {formatCountryBadge(country)}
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
              <div className="flex items-center gap-1.5 font-bold text-sm">
                <span>{t.genderBtn}</span>
                <GenderBadgeIcon gender={lookingFor} />
              </div>
              <span className="text-[11px] text-slate-600 truncate max-w-full">
                {genderLabelText(myGender)} → {genderLabelText(lookingFor)}
              </span>
            </button>
          </div>
        </section>

        <section className="lg:flex-1 lg:min-h-0 flex flex-col bg-white border border-slate-900/15 shadow-sm rounded-2xl overflow-hidden relative">
          <div
            className={`shrink-0 overflow-hidden transition-all duration-200 ${
              chatExpanded
                ? 'h-[110px] sm:h-[130px] lg:h-[26%]'
                : 'h-[240px] sm:h-[280px] lg:h-[54%]'
            }`}
          >
            <LocalCameraView
              lang={lang}
              localCamBoxRef={localCamBoxRef}
              localVideoRef={localVideoRef}
              mediaMode={mediaMode}
              camEnabled={camEnabled}
              mirrorCam={mirrorCam}
            />
          </div>

          <div className="px-2.5 py-1.5 bg-[#e6eef7] border-t border-slate-200 flex items-center justify-between gap-1.5 text-xs shrink-0 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={toggleCamera}
                disabled={mediaMode !== 'av'}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 disabled:opacity-40 cursor-pointer"
              >
                {camEnabled ? (
                  <Video className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <VideoOff className="w-3.5 h-3.5 text-rose-600" />
                )}
                <span>{camEnabled ? t.camOnShort : t.camOffShort}</span>
              </button>

              <button
                type="button"
                onClick={toggleMic}
                disabled={mediaMode !== 'av'}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 disabled:opacity-40 cursor-pointer"
              >
                {micEnabled ? (
                  <Mic className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <MicOff className="w-3.5 h-3.5 text-rose-600" />
                )}
                <span>{micEnabled ? t.micOn : t.micOffShort}</span>
              </button>

              <button
                type="button"
                onClick={toggleVoiceMuteForPeer}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border transition ${
                  voiceMutedForPeer
                    ? 'bg-rose-600 text-white border-rose-500'
                    : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
                }`}
              >
                {voiceMutedForPeer ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                )}
                <span>{voiceMutedForPeer ? t.voiceMutedBtn : t.voiceMuteBtn}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setChatExpanded((prev) => !prev)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border transition ${
                chatExpanded
                  ? 'bg-slate-800 text-white border-slate-700'
                  : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
              }`}
            >
              {chatExpanded
                ? lang === 'ru'
                  ? 'Обычный чат'
                  : 'Normal chat'
                : lang === 'ru'
                ? 'Увеличить чат'
                : 'Expand chat'}
            </button>
          </div>

          <div
            onClick={() => {
              if (chatExpanded) setChatExpanded(false);
            }}
            className={`${
              chatExpanded ? 'h-[190px] lg:flex-1' : 'h-[110px] lg:flex-1'
            } lg:min-h-0 flex flex-col bg-white border-t border-slate-200 overflow-hidden transition-all duration-200 ${
              chatExpanded ? 'cursor-pointer' : ''
            }`}
          >
            <div className="px-2.5 py-1 bg-[#f4f7fb] border-b border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
              <span className="truncate">{t.rulesText}</span>
              {chatExpanded && (
                <span className="text-[10px] font-medium text-blue-600 shrink-0">
                  {lang === 'ru' ? 'Нажмите в чат, чтобы вернуть' : 'Click chat to reset'}
                </span>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-2 space-y-2 bg-white relative">
              {status === 'connected' && (
                <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs py-1.5 border-b border-slate-100 flex items-center justify-center">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800 shadow-2xs">
                    <CountryFlag code={resolvedPartnerCountry} sizeClass="w-6 h-4" />
                    <span>{formatCountryBadge(resolvedPartnerCountry)}</span>
                  </span>
                </div>
              )}

              {messages.map((msg) => {
                const pureSticker = msg.sender !== 'system' && isOnlyStickers(msg.text);
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === 'me'
                        ? 'items-end'
                        : msg.sender === 'system'
                        ? 'items-center'
                        : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] lg:max-w-[82%] break-words ${
                        msg.sender === 'system'
                          ? 'bg-slate-100 text-slate-600 text-xs sm:text-[13px] px-3 py-1 rounded-full'
                          : pureSticker
                          ? 'text-3xl sm:text-4xl px-1 py-0.5 leading-none'
                          : msg.sender === 'me'
                          ? 'bg-blue-600 text-white rounded-2xl px-3.5 py-2 text-[15px] sm:text-sm leading-relaxed shadow-2xs'
                          : 'bg-slate-100 text-slate-900 rounded-2xl px-3.5 py-2 text-[15px] sm:text-sm leading-relaxed'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>
          </div>

          <form
            onSubmit={handleChatSubmit}
            onClick={(e) => e.stopPropagation()}
            className="relative px-2.5 py-1.5 bg-[#f4f7fb] border-t border-slate-200 flex items-center gap-1.5 shrink-0"
          >
            {showChatStickers && status === 'connected' && (
              <div className="absolute bottom-12 right-2.5 bg-white border border-slate-200 shadow-xl rounded-2xl p-2.5 w-[275px] z-40 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                  <span>
                    {lang === 'ru'
                      ? 'Нажмите — добавить к тексту'
                      : 'Tap to add to text'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowChatStickers(false)}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {STICKERS.map((st) => (
                    <div key={`chat-${st}`} className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setDraft((prev) => `${prev}${st}`);
                        }}
                        onDoubleClick={() => {
                          sendChatMessage(st);
                          setShowChatStickers(false);
                        }}
                        title={
                          lang === 'ru'
                            ? '1 клик: в текст • 2 клика: отправить сразу'
                            : 'Click: add to text • Double-click: send now'
                        }
                        className="w-full h-10 rounded-xl bg-slate-50 hover:bg-slate-100 text-2xl flex items-center justify-center cursor-pointer transition"
                      >
                        {st}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sendChatMessage(st);
                          setShowChatStickers(false);
                        }}
                        title={lang === 'ru' ? 'Отправить отдельно' : 'Send alone'}
                        className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shadow cursor-pointer"
                      >
                        <Send className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={status !== 'connected'}
              placeholder={status === 'connected' ? t.chatPlaceholder : t.chatDisabledPlaceholder}
              className="flex-1 bg-white border border-slate-300 focus:border-blue-500 rounded-full px-3.5 py-2 outline-none text-[15px] sm:text-sm text-slate-900 placeholder:text-slate-400"
            />

            <button
              type="button"
              onClick={() => setShowChatStickers((p) => !p)}
              disabled={status !== 'connected'}
              title={t.stickerPicker}
              className={`p-1.5 rounded-full cursor-pointer transition ${
                showChatStickers
                  ? 'text-amber-500 bg-amber-50'
                  : 'text-slate-500 hover:text-amber-500 disabled:text-slate-300'
              }`}
            >
              <Smile className="w-5 h-5" />
            </button>

            <button
              type="submit"
              disabled={status !== 'connected' || !draft.trim()}
              className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-300 text-white p-2.5 rounded-full cursor-pointer transition"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      </main>

      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-950/95 backdrop-blur border-t border-white/15 px-2 py-1.5 grid grid-cols-2 gap-2">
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
          className="h-11 rounded-xl bg-rose-900/80 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Square className="w-4 h-4" />
          <span>{t.stop}</span>
        </button>
      </div>
    </div>
  );
}
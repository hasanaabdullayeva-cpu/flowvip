import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import RouletteLayout from './RouletteLayout';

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
    <RouletteLayout
      status={status}
      onlineCount={onlineCount}
      mediaMode={mediaMode}
      mediaNotice={mediaNotice}
      camEnabled={camEnabled}
      micEnabled={micEnabled}
      hasRemoteStream={hasRemoteStream}
      messages={messages}
      draft={draft}
      setDraft={setDraft}
      chatEndRef={chatEndRef}
      localVideoRef={localVideoRef}
      remoteVideoRef={remoteVideoRef}
      onStartSearch={handleStartSearch}
      onNext={handleNext}
      onStop={handleStop}
      onToggleCamera={toggleCamera}
      onToggleMic={toggleMic}
      onCheckMedia={ensureLocalMedia}
      onSendMessage={handleSendMessage}
    />
  );
}
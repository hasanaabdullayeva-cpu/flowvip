import React, { useEffect, useRef, useState } from 'react';
import {
  GripHorizontal,
  X,
  Film,
  Image as ImageIcon,
  Sparkles,
  Music,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  MonitorUp,
} from 'lucide-react';

const STICKERS = ['🔥', '⚡', '👑', '🎧', '💥', '🕶️', '🚀', '❤️'];

const PRESET_TRACKS = [
  { id: 'phonk-pulse', title: 'Night Drive Bass', freq: 110, type: 'sawtooth' },
  { id: 'chill-lofi', title: 'Midnight Calm', freq: 220, type: 'sine' },
  { id: 'hype-square', title: 'Arena Pulse', freq: 165, type: 'square' },
];

export default function FloatingMediaWidget({
  t,
  onClose,
  onSyncEditState,
  onSyncPhotoOverlay,
  onPlaceSticker,
  onSyncMusicState,
}) {
  const [tab, setTab] = useState('edit');
  const [pos, setPos] = useState({ x: 32, y: 84 });

  // Maksimal 1 ta edit video
  const [editVideoUrl, setEditVideoUrl] = useState('');
  const [editVideoName, setEditVideoName] = useState('');
  const [isPlayingEdit, setIsPlayingEdit] = useState(false);

  // Bir nechta rasm
  const [photos, setPhotos] = useState([]);
  const [photoIdx, setPhotoIdx] = useState(0);

  // Musiqa
  const [musicUrl, setMusicUrl] = useState('');
  const [musicTitle, setMusicTitle] = useState('');
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);

  const dragRef = useRef({ active: false, offsetX: 0, offsetY: 0 });
  const editVideoRef = useRef(null);
  const audioRef = useRef(null);
  const synthCtxRef = useRef(null);
  const synthOscRef = useRef(null);

  useEffect(() => {
    function handleMove(e) {
      if (!dragRef.current.active) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const maxX = Math.max(8, window.innerWidth - 340);
      const maxY = Math.max(8, window.innerHeight - 260);
      setPos({
        x: Math.min(maxX, Math.max(8, clientX - dragRef.current.offsetX)),
        y: Math.min(maxY, Math.max(8, clientY - dragRef.current.offsetY)),
      });
    }

    function handleUp() {
      dragRef.current.active = false;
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

  function startDrag(e) {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragRef.current = {
      active: true,
      offsetX: clientX - pos.x,
      offsetY: clientY - pos.y,
    };
  }

  function handleEditFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setEditVideoUrl(url);
    setEditVideoName(file.name);
    setIsPlayingEdit(true);
    setTimeout(() => {
      editVideoRef.current?.play().catch(() => {});
    }, 50);
    onSyncEditState?.({
      active: true,
      name: file.name,
      paused: false,
    });
  }

  function toggleEditPlayback() {
    const vid = editVideoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setIsPlayingEdit(true);
      onSyncEditState?.({
        active: true,
        name: editVideoName || 'Edit Video',
        paused: false,
      });
    } else {
      vid.pause();
      setIsPlayingEdit(false);
      onSyncEditState?.({
        active: true,
        name: editVideoName || 'Edit Video',
        paused: true,
      });
    }
  }

  function handlePhotosChange(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const mapped = files.map((f) => ({
      name: f.name,
      url: URL.createObjectURL(f),
    }));
    setPhotos(mapped);
    setPhotoIdx(0);
    onSyncPhotoOverlay?.({
      active: true,
      name: mapped[0].name,
      url: mapped[0].url,
      index: 0,
      total: mapped.length,
    });
  }

  function switchPhoto(nextIndex) {
    if (!photos.length) return;
    const normalized = (nextIndex + photos.length) % photos.length;
    setPhotoIdx(normalized);
    onSyncPhotoOverlay?.({
      active: true,
      name: photos[normalized].name,
      url: photos[normalized].url,
      index: normalized,
      total: photos.length,
    });
  }

  function stopSynth() {
    if (synthOscRef.current) {
      try {
        synthOscRef.current.stop();
        synthOscRef.current.disconnect();
      } catch {}
      synthOscRef.current = null;
    }
    if (synthCtxRef.current) {
      try {
        synthCtxRef.current.close();
      } catch {}
      synthCtxRef.current = null;
    }
  }

  function handleMusicFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    stopSynth();
    const url = URL.createObjectURL(file);
    setMusicUrl(url);
    setMusicTitle(file.name);
    setIsPlayingMusic(true);
    setTimeout(() => {
      audioRef.current?.play().catch(() => {});
    }, 50);
    onSyncMusicState?.({
      active: true,
      title: file.name,
      playing: true,
    });
  }

  function playPresetTrack(track) {
    setMusicUrl('');
    setMusicTitle(track.title);
    stopSynth();

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = track.type;
      osc.frequency.setValueAtTime(track.freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      synthCtxRef.current = ctx;
      synthOscRef.current = osc;
    }

    setIsPlayingMusic(true);
    onSyncMusicState?.({
      active: true,
      title: track.title,
      playing: true,
    });
  }

  function toggleMusicPlayback() {
    if (musicUrl && audioRef.current) {
      if (audioRef.current.paused) {
        audioRef.current.play().catch(() => {});
        setIsPlayingMusic(true);
        onSyncMusicState?.({ active: true, title: musicTitle, playing: true });
      } else {
        audioRef.current.pause();
        setIsPlayingMusic(false);
        onSyncMusicState?.({ active: true, title: musicTitle, playing: false });
      }
      return;
    }

    if (isPlayingMusic) {
      stopSynth();
      setIsPlayingMusic(false);
      onSyncMusicState?.({ active: true, title: musicTitle, playing: false });
    } else if (musicTitle) {
      const found = PRESET_TRACKS.find((item) => item.title === musicTitle) || PRESET_TRACKS[0];
      playPresetTrack(found);
    }
  }

  useEffect(() => {
    return () => stopSynth();
  }, []);

  const currentPhoto = photos[photoIdx] || null;

  return (
    <div
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      className="fixed z-40 w-[320px] sm:w-[340px] rounded-2xl bg-slate-900/95 text-white border border-white/20 shadow-2xl backdrop-blur-md overflow-hidden select-none"
    >
      <div
        onMouseDown={startDrag}
        onTouchStart={startDrag}
        className="px-3 py-2 bg-slate-950 border-b border-white/10 flex items-center justify-between cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <GripHorizontal className="w-4 h-4 text-slate-400" />
          <span>{t.widgetTitle}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
          title={t.close}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-4 border-b border-white/10 text-[11px]">
        <button
          type="button"
          onClick={() => setTab('edit')}
          className={`py-2 flex flex-col items-center gap-0.5 cursor-pointer ${
            tab === 'edit' ? 'bg-blue-600 text-white font-semibold' : 'text-slate-300 hover:bg-white/5'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          <span>{t.editTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('photos')}
          className={`py-2 flex flex-col items-center gap-0.5 cursor-pointer ${
            tab === 'photos' ? 'bg-blue-600 text-white font-semibold' : 'text-slate-300 hover:bg-white/5'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>{t.photosTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('sticker')}
          className={`py-2 flex flex-col items-center gap-0.5 cursor-pointer ${
            tab === 'sticker' ? 'bg-blue-600 text-white font-semibold' : 'text-slate-300 hover:bg-white/5'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t.stickerTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('music')}
          className={`py-2 flex flex-col items-center gap-0.5 cursor-pointer ${
            tab === 'music' ? 'bg-blue-600 text-white font-semibold' : 'text-slate-300 hover:bg-white/5'
          }`}
        >
          <Music className="w-3.5 h-3.5" />
          <span>{t.musicTab}</span>
        </button>
      </div>

      <div className="p-3 space-y-2.5 text-xs">
        {tab === 'edit' && (
          <div className="space-y-2">
            <p className="text-[11px] text-slate-300">{t.maxOneEditNotice}</p>
            <input
              type="file"
              accept="video/*"
              onChange={handleEditFileChange}
              className="block w-full text-[11px] text-slate-300 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:cursor-pointer"
            />
            {editVideoUrl ? (
              <div className="space-y-2">
                <video
                  ref={editVideoRef}
                  src={editVideoUrl}
                  playsInline
                  loop
                  className="w-full h-36 object-cover rounded-xl bg-black"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={toggleEditPlayback}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {isPlayingEdit ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlayingEdit ? t.pause : t.play}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSyncEditState?.({
                        active: true,
                        name: editVideoName || 'Edit Video',
                        paused: !isPlayingEdit,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MonitorUp className="w-3.5 h-3.5" />
                    <span>Narigi ekranga ulash</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-28 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center text-slate-400 text-center px-3">
                {t.noEditSelected}
              </div>
            )}
          </div>
        )}

        {tab === 'photos' && (
          <div className="space-y-2">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotosChange}
              className="block w-full text-[11px] text-slate-300 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:cursor-pointer"
            />
            {currentPhoto ? (
              <div className="space-y-2">
                <img
                  src={currentPhoto.url}
                  alt={currentPhoto.name}
                  className="w-full h-36 object-cover rounded-xl bg-black"
                />
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => switchPhoto(photoIdx - 1)}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>{t.prevPhoto}</span>
                  </button>
                  <span className="text-[11px] text-slate-300">
                    {photoIdx + 1} / {photos.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => switchPhoto(photoIdx + 1)}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{t.nextPhoto}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-28 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center text-slate-400 text-center px-3">
                {t.noPhotosSelected}
              </div>
            )}
          </div>
        )}

        {tab === 'sticker' && (
          <div className="grid grid-cols-4 gap-2 py-1">
            {STICKERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onPlaceSticker?.(st)}
                className="h-12 rounded-xl bg-white/10 hover:bg-white/20 text-2xl flex items-center justify-center transition cursor-pointer"
              >
                {st}
              </button>
            ))}
          </div>
        )}

        {tab === 'music' && (
          <div className="space-y-2">
            <input
              type="file"
              accept="audio/*"
              onChange={handleMusicFileChange}
              className="block w-full text-[11px] text-slate-300 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:cursor-pointer"
            />
            {musicUrl && (
              <audio
                ref={audioRef}
                src={musicUrl}
                controls
                onPlay={() => {
                  setIsPlayingMusic(true);
                  onSyncMusicState?.({ active: true, title: musicTitle, playing: true });
                }}
                onPause={() => {
                  setIsPlayingMusic(false);
                  onSyncMusicState?.({ active: true, title: musicTitle, playing: false });
                }}
                className="w-full h-8"
              />
            )}
            <div className="space-y-1">
              {PRESET_TRACKS.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => playPresetTrack(tr)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="truncate">{tr.title}</span>
                  <Play className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                </button>
              ))}
            </div>
            {musicTitle && (
              <div className="flex items-center justify-between pt-1 border-t border-white/10">
                <span className="truncate text-[11px] text-emerald-300">
                  ♪ {musicTitle}
                </span>
                <button
                  type="button"
                  onClick={toggleMusicPlayback}
                  className="px-2 py-1 rounded bg-white/15 text-[11px] cursor-pointer"
                >
                  {isPlayingMusic ? t.pause : t.play}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
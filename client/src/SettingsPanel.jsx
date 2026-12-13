import React from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Film,
  Image as ImageIcon,
  Music,
  Play,
  Pause,
  X,
  FlipHorizontal2,
} from 'lucide-react';
import { TRANSLATIONS } from './i18n';

export default function SettingsPanel({
  lang,
  onClose,
  mediaMode,
  camEnabled,
  micEnabled,
  onToggleCamera,
  onToggleMic,
  mirrorCam,
  onToggleMirror,
  videoQuality,
  onChangeQuality,
  onOpenEditPicker,
  onOpenPhotosPicker,
  stickers,
  myStickersCount,
  onAddSticker,
  onClearStickers,
  presetMusic,
  activeMusic,
  onOpenMusicPicker,
  onPlayPresetMusic,
  onToggleMusicPlay,
  onStopMusic,
}) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="settings-panel-enter absolute top-2 left-2 right-2 z-40 rounded-xl bg-slate-950/95 text-white border border-white/20 p-3 max-h-[68%] overflow-y-auto space-y-2.5 text-xs shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-white/15 pb-1.5">
        <span className="font-bold text-sm">{t.settingsBtn}</span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onToggleCamera}
          disabled={mediaMode !== 'av'}
          className="py-2 px-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 flex items-center justify-center gap-1.5 font-medium cursor-pointer"
        >
          {camEnabled ? (
            <Video className="w-4 h-4 text-emerald-400" />
          ) : (
            <VideoOff className="w-4 h-4 text-rose-400" />
          )}
          <span>{camEnabled ? t.camOn : t.camOffShort}</span>
        </button>

        <button
          type="button"
          onClick={onToggleMic}
          disabled={mediaMode !== 'av'}
          className="py-2 px-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 flex items-center justify-center gap-1.5 font-medium cursor-pointer"
        >
          {micEnabled ? (
            <Mic className="w-4 h-4 text-emerald-400" />
          ) : (
            <MicOff className="w-4 h-4 text-rose-400" />
          )}
          <span>{micEnabled ? t.micOn : t.micOffShort}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onToggleMirror}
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
              onClick={() => onChangeQuality(q)}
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
            onOpenEditPicker();
            onClose();
          }}
          className="py-2 px-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 flex items-center justify-center gap-1.5 font-semibold cursor-pointer"
        >
          <Film className="w-4 h-4" />
          <span>{t.editBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenPhotosPicker();
            onClose();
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
          {myStickersCount > 0 && (
            <button
              type="button"
              onClick={onClearStickers}
              className="text-rose-300 underline cursor-pointer"
            >
              {t.clearStickers}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {stickers.map((st) => (
            <button
              key={`screen-${st}`}
              type="button"
              onClick={() => onAddSticker(st)}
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
            onClick={onOpenMusicPicker}
            className="px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-[11px] font-semibold cursor-pointer"
          >
            {t.musicChooseFile}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {presetMusic.map((tr) => (
            <button
              key={tr.id}
              type="button"
              onClick={() => onPlayPresetMusic(tr)}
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
                onClick={onToggleMusicPlay}
                className="px-2 py-0.5 rounded bg-white/15 cursor-pointer"
              >
                {activeMusic.playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={onStopMusic}
                className="px-2 py-0.5 rounded bg-rose-600 text-[11px] cursor-pointer"
              >
                {t.musicStop}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
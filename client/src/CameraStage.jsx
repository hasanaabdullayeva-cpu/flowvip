import React from 'react';
import {
  VideoOff,
  VolumeX,
  Volume2,
  SlidersHorizontal,
  Play,
  Pause,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import { TRANSLATIONS } from './i18n';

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

export function CountryFlag({ code, sizeClass = 'w-4 h-3' }) {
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

// Suhbatdosh kamerasi bloki: kadr kesilmasdan, asl nisbatida ko'rsatiladi
export function RemoteCameraView({
  remoteVideoRef,
  hasRemoteStream,
  status,
  partnerCountry,
  partnerGender,
  peerStage,
  genderLabelText,
  children,
}) {
  return (
    <div className="relative flex-1 bg-[#1e2126] text-white rounded-2xl overflow-hidden border border-slate-900/15 shadow-sm flex flex-col items-center justify-center min-h-[250px] sm:min-h-[300px] lg:h-full">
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

      {/* object-contain: yuz kesilmaydi va deformatsiya bo'lmaydi */}
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        className={`w-full h-full object-contain object-center bg-black ${
          hasRemoteStream ? 'block' : 'hidden'
        }`}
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

      {children}
    </div>
  );
}

// Foydalanuvchi kamerasi bloki: kadr kesilmasdan, tabiiy holatda ko'rsatiladi
export function LocalCameraView({
  lang,
  localCamBoxRef,
  localVideoRef,
  mediaMode,
  camEnabled,
  mirrorCam,
  voiceMutedForPeer,
  showSettings,
  onToggleVoiceMute,
  onToggleSettings,
  myStickers,
  onDragStart,
  onRemoveSticker,
  myEdit,
  editPos,
  editVideoElRef,
  onRemoveEdit,
  onToggleEditPlay,
  onToggleEditMute,
  currentPhoto,
  photos,
  photoIdx,
  photoAsVideo,
  photoPos,
  onRemovePhotos,
  onSwitchPhoto,
  onTogglePhotoAsVideo,
  children,
}) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  return (
    <div
      ref={localCamBoxRef}
      className="relative flex-1 min-h-[220px] sm:min-h-[260px] lg:h-auto bg-[#2c2f36] flex items-center justify-center overflow-hidden select-none"
    >
      {/* object-contain: yuz kesilmaydi, mirrorCam yoqilganda esa ko'zgu holatida */}
      <video
        ref={localVideoRef}
        autoPlay
        playsInline
        muted
        className={`w-full h-full object-contain object-center bg-black ${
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
          onClick={onToggleVoiceMute}
          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 shadow cursor-pointer border ${
            voiceMutedForPeer
              ? 'bg-rose-600 text-white border-rose-300'
              : 'bg-slate-950/75 hover:bg-slate-950/90 text-white border-white/20'
          }`}
        >
          {voiceMutedForPeer ? (
            <VolumeX className="w-3.5 h-3.5" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span>{voiceMutedForPeer ? t.voiceMutedBtn : t.voiceMuteBtn}</span>
        </button>

        <button
          type="button"
          onClick={onToggleSettings}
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
            onMouseDown={(e) => onDragStart(e, st.id)}
            onTouchStart={(e) => onDragStart(e, st.id)}
            className="text-2xl sm:text-4xl cursor-grab active:cursor-grabbing drop-shadow-lg"
            title={t.dragHint}
          >
            {st.sticker}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemoveSticker(st.id);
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
          onMouseDown={(e) => onDragStart(e, 'editBox')}
          onTouchStart={(e) => onDragStart(e, 'editBox')}
          style={{ left: `${editPos.x}%`, top: `${editPos.y}%` }}
          className="absolute z-30 w-28 sm:w-36 rounded-xl bg-black/90 text-white border-2 border-white shadow-xl p-1 -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing"
        >
          <div className="flex items-center justify-between gap-1 text-[9px] text-slate-200 px-0.5 pb-0.5">
            <span className="truncate font-semibold">{myEdit.name}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemoveEdit();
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
                onToggleEditPlay();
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
                onToggleEditMute();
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
          onMouseDown={(e) => onDragStart(e, 'photoBox')}
          onTouchStart={(e) => onDragStart(e, 'photoBox')}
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
                onRemovePhotos();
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
                  onSwitchPhoto(1);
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
                onTogglePhotoAsVideo();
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

      {children}
    </div>
  );
}
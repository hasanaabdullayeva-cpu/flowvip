import React from 'react';
import { VideoOff } from 'lucide-react';
import { TRANSLATIONS } from './i18n';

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

export function GenderBadgeIcon({ gender }) {
  if (gender === 'male') {
    return (
      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-sky-500/20 text-sky-400 font-bold text-xs leading-none shrink-0">
        ♂
      </span>
    );
  }
  if (gender === 'female') {
    return (
      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-pink-500/20 text-pink-400 font-bold text-xs leading-none shrink-0">
        ♀
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs leading-none shrink-0">
      ⚥
    </span>
  );
}

export function RemoteCameraView({
  remoteVideoRef,
  hasRemoteStream,
  status,
  partnerGender,
  genderLabelText,
  children,
}) {
  return (
    <div className="relative w-full h-full bg-[#1e2228] text-white rounded-2xl overflow-hidden border border-slate-900/15 shadow-sm flex flex-col items-center justify-center">
      {status === 'connected' && partnerGender && partnerGender !== 'all' && (
        <div className="absolute top-2.5 left-2.5 z-20 bg-slate-950/85 border border-white/20 rounded-full px-2.5 py-1 text-xs font-semibold text-sky-300 shadow inline-flex items-center gap-1.5">
          <GenderBadgeIcon gender={partnerGender} />
          <span>{genderLabelText(partnerGender)}</span>
        </div>
      )}

      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        className={`w-full h-full object-cover object-center scale-x-[-1] ${
          hasRemoteStream ? 'block' : 'hidden'
        }`}
      />

      {children}
    </div>
  );
}

export function LocalCameraView({
  lang,
  localCamBoxRef,
  localVideoRef,
  mediaMode,
  camEnabled,
  mirrorCam,
}) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  return (
    <div
      ref={localCamBoxRef}
      className="relative w-full h-full bg-[#272b31] flex items-center justify-center overflow-hidden select-none"
    >
      <video
        ref={localVideoRef}
        autoPlay
        playsInline
        muted
        className={`w-full h-full object-cover object-center ${
          mirrorCam ? 'scale-x-[-1]' : ''
        } ${mediaMode === 'av' && camEnabled ? 'block' : 'hidden'}`}
      />

      {(mediaMode !== 'av' || !camEnabled) && (
        <div className="text-center text-zinc-200 px-3 pointer-events-none">
          <VideoOff className="w-6 h-6 mx-auto mb-1 text-zinc-300" />
          <p className="text-xs font-medium">
            {mediaMode !== 'av' ? t.noCamera : t.camOff}
          </p>
        </div>
      )}
    </div>
  );
}
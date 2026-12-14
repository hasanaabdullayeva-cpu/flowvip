import React, { useEffect, useState } from 'react';
import { VideoOff } from 'lucide-react';
import { TRANSLATIONS } from './i18n';

export function CountryFlag({ code, sizeClass = 'w-6 h-4' }) {
  const clean = code ? String(code).trim().toLowerCase() : '';
  const isIso2 = /^[a-z]{2}$/.test(clean) && clean !== 'xx';
  const [srcIndex, setSrcIndex] = useState(0);

  useEffect(() => {
    setSrcIndex(0);
  }, [clean]);

  const sources = isIso2
    ? [
        `https://flagcdn.com/w80/${clean}.png`,
        `https://flagpedia.net/data/flags/h80/${clean}.png`,
      ]
    : [];

  if (!isIso2 || srcIndex >= sources.length) {
    return (
      <span
        className={`${sizeClass} inline-flex items-center justify-center rounded-[3px] bg-slate-800 text-white text-[10px] font-bold tracking-wider uppercase shrink-0 border border-white/25 select-none`}
      >
        {isIso2 ? clean.toUpperCase() : 'UZ'}
      </span>
    );
  }

  return (
    <img
      src={sources[srcIndex]}
      alt={clean.toUpperCase()}
      onError={() => setSrcIndex((prev) => prev + 1)}
      className={`${sizeClass} rounded-[3px] object-cover inline-block shrink-0 border border-black/15 bg-slate-200 select-none`}
      loading="eager"
      referrerPolicy="no-referrer"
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
  partnerCountry,
  formatCountryBadge,
  genderLabelText,
  children,
}) {
  const shownCountry = partnerCountry || 'UZ';

  return (
    <div className="relative w-full h-full bg-[#1e2228] text-white rounded-2xl overflow-hidden border border-slate-900/15 shadow-sm flex flex-col items-center justify-center">
      {status === 'connected' && (
        <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 flex-wrap">
          <div className="bg-slate-950/90 border border-white/25 rounded-full px-2.5 py-1 text-xs font-semibold text-white shadow inline-flex items-center gap-1.5">
            <CountryFlag code={shownCountry} sizeClass="w-5 h-3.5" />
            <span>
              {formatCountryBadge ? formatCountryBadge(shownCountry) : shownCountry}
            </span>
          </div>

          {partnerGender && partnerGender !== 'all' && (
            <div className="bg-slate-950/85 border border-white/20 rounded-full px-2.5 py-1 text-xs font-semibold text-sky-300 shadow inline-flex items-center gap-1.5">
              <GenderBadgeIcon gender={partnerGender} />
              <span>{genderLabelText(partnerGender)}</span>
            </div>
          )}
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
import React from 'react';
import {
  Search,
  SkipForward,
  Square,
  Globe,
  User,
} from 'lucide-react';

export default function ActionControls({
  status,
  region,
  gender,
  onStart,
  onNext,
  onStop,
  onCycleRegion,
  onCycleGender,
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      {status === 'idle' ? (
        <button
          type="button"
          onClick={onStart}
          className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 active:scale-[0.99] text-white font-bold text-lg sm:text-xl shadow-md border border-blue-300/40 flex flex-col items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Search className="w-5 h-5" />
          <span>Start</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onNext}
          className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 active:scale-[0.99] text-white font-bold text-lg sm:text-xl shadow-md border border-blue-300/40 flex flex-col items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <SkipForward className="w-5 h-5" />
          <span>Next</span>
        </button>
      )}

      <button
        type="button"
        onClick={onStop}
        disabled={status === 'idle'}
        className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-[#d59aa0] to-[#c4838a] hover:from-[#deacb1] hover:to-[#ce9097] disabled:opacity-60 active:scale-[0.99] text-white font-bold text-lg sm:text-xl shadow-md border border-white/40 flex flex-col items-center justify-center gap-1.5 transition cursor-pointer"
      >
        <Square className="w-5 h-5" />
        <span>Stop</span>
      </button>

      <button
        type="button"
        onClick={onCycleRegion}
        className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] active:scale-[0.99] text-slate-800 font-semibold text-sm sm:text-base shadow-md border border-white/80 flex flex-col items-center justify-center gap-1 px-2 text-center transition cursor-pointer"
      >
        <div className="flex items-center gap-1.5">
          <span>Davlat</span>
          <Globe className="w-4 h-4 text-rose-500" />
        </div>
        <span className="text-xs text-slate-500 truncate max-w-full">
          {region}
        </span>
      </button>

      <button
        type="button"
        onClick={onCycleGender}
        className="h-24 sm:h-28 rounded-2xl bg-gradient-to-b from-white to-[#dfe4ea] hover:from-white hover:to-[#e9edf2] active:scale-[0.99] text-slate-800 font-semibold text-sm sm:text-base shadow-md border border-white/80 flex flex-col items-center justify-center gap-1 px-2 text-center transition cursor-pointer"
      >
        <div className="flex items-center gap-1.5">
          <span>Jinsingiz</span>
          <span className="w-5 h-5 rounded-full bg-sky-500 text-white inline-flex items-center justify-center">
            <User className="w-3 h-3" />
          </span>
        </div>
        <span className="text-xs text-slate-500 truncate max-w-full">
          {gender}
        </span>
      </button>
    </div>
  );
}
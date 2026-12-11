import React from 'react';
import {
  Search,
  SkipForward,
  Square,
  Globe,
  UserCheck,
  SlidersHorizontal,
} from 'lucide-react';

export default function ActionControls({
  status,
  region,
  genderFilter,
  onStart,
  onNext,
  onStop,
  onCycleRegion,
  onCycleGender,
  onToggleSettings,
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      {status === 'idle' ? (
        <button
          type="button"
          onClick={onStart}
          className="h-20 sm:h-24 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 active:scale-[0.99] text-white font-bold text-base sm:text-lg shadow-md flex flex-col items-center justify-center gap-1 transition cursor-pointer"
        >
          <Search className="w-5 h-5" />
          <span>Start</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onNext}
          className="h-20 sm:h-24 rounded-2xl bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 active:scale-[0.99] text-white font-bold text-base sm:text-lg shadow-md flex flex-col items-center justify-center gap-1 transition cursor-pointer"
        >
          <SkipForward className="w-5 h-5" />
          <span>Next</span>
        </button>
      )}

      <button
        type="button"
        onClick={onStop}
        disabled={status === 'idle'}
        className="h-20 sm:h-24 rounded-2xl bg-gradient-to-b from-rose-400 to-rose-500 hover:from-rose-300 hover:to-rose-400 disabled:opacity-55 active:scale-[0.99] text-white font-bold text-base sm:text-lg shadow-md flex flex-col items-center justify-center gap-1 transition cursor-pointer"
      >
        <Square className="w-5 h-5" />
        <span>Stop</span>
      </button>

      <button
        type="button"
        onClick={onCycleRegion}
        className="h-20 sm:h-24 rounded-2xl bg-gradient-to-b from-slate-100 to-slate-200 hover:from-white hover:to-slate-100 active:scale-[0.99] text-slate-800 font-semibold text-xs sm:text-sm shadow-md border border-white/80 flex flex-col items-center justify-center gap-1 px-2 text-center transition cursor-pointer"
      >
        <Globe className="w-5 h-5 text-blue-600" />
        <span>Davlat</span>
        <span className="text-[11px] text-slate-500 truncate max-w-full">
          {region}
        </span>
      </button>

      <button
        type="button"
        onClick={onCycleGender}
        className="h-20 sm:h-24 rounded-2xl bg-gradient-to-b from-slate-100 to-slate-200 hover:from-white hover:to-slate-100 active:scale-[0.99] text-slate-800 font-semibold text-xs sm:text-sm shadow-md border border-white/80 flex flex-col items-center justify-center gap-1 px-2 text-center transition cursor-pointer"
      >
        <UserCheck className="w-5 h-5 text-sky-600" />
        <span>Jinsingiz</span>
        <span className="text-[11px] text-slate-500 truncate max-w-full">
          {genderFilter}
        </span>
      </button>

      <button
        type="button"
        onClick={onToggleSettings}
        className="sr-only"
        aria-hidden="true"
      >
        <SlidersHorizontal className="w-4 h-4" />
      </button>
    </div>
  );
}
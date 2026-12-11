import React, { useState } from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Send,
  Search,
  MessageSquare,
  Users,
  RefreshCw,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import ActionControls from './ActionControls';

export default function RouletteView({
  status,
  onlineCount,
  mediaMode,
  mediaNotice,
  camEnabled,
  micEnabled,
  hasRemoteStream,
  messages,
  draft,
  setDraft,
  chatEndRef,
  localVideoRef,
  remoteVideoRef,
  onStartSearch,
  onNext,
  onStop,
  onToggleCamera,
  onToggleMic,
  onCheckMedia,
  onSendMessage,
}) {
  const [fullscreenRemote, setFullscreenRemote] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [region, setRegion] = useState('Barcha davlatlar');
  const [genderFilter, setGenderFilter] = useState('Ko‘rsatilmagan');

  const regions = ['Barcha davlatlar', 'O‘zbekiston', 'MDH', 'Yevropa'];
  const genders = ['Ko‘rsatilmagan', 'Yigit', 'Qiz'];

  function cycleRegion() {
    setRegion((prev) => regions[(regions.indexOf(prev) + 1) % regions.length]);
  }

  function cycleGender() {
    setGenderFilter((prev) => genders[(genders.indexOf(prev) + 1) % genders.length]);
  }

  return (
    <div className="min-h-screen bg-[#b8cce0] text-slate-900 flex flex-col">
      {/* Yuqori panel */}
      <header className="bg-slate-950 text-white px-4 py-2.5 flex items-center justify-between gap-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="font-bold text-sm sm:text-base tracking-tight">
            FlowVIP
          </span>
          <span className="hidden sm:inline-block text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-slate-300">
            {mediaMode === 'av' ? 'Dual Cam + Chat' : 'Gibrid Matn'}
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-xs sm:text-sm">
          <span className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            <span>{onlineCount} online</span>
          </span>
          <span className="text-slate-300 text-xs">
            {status === 'idle' && 'Tayyor'}
            {status === 'searching' && 'Qidirilmoqda...'}
            {status === 'connected' && 'Ulangan'}
          </span>
        </div>
      </header>

      {mediaNotice && (
        <div className="bg-amber-950 text-amber-200 px-4 py-2 text-xs flex items-center justify-between gap-2">
          <span>{mediaNotice}</span>
          <button
            type="button"
            onClick={onCheckMedia}
            className="underline font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Tekshirish
          </button>
        </div>
      )}

      {/* Asosiy sahna: 2 ta katta video oyna + tugmalar + jonli chat */}
      <main className="flex-1 w-full max-w-[1480px] mx-auto p-2.5 sm:p-4 flex flex-col gap-3">
        {/* 2 TA KATTA VIDEO OYNA */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* 1-KATTA OYNA: Suhbatdosh */}
          <div
            className={`relative bg-[radial-gradient(circle_at_top,#3f444b,#181a1f_70%)] text-white rounded-2xl overflow-hidden border-2 border-slate-900/15 shadow-lg flex items-center justify-center ${
              fullscreenRemote
                ? 'fixed inset-3 z-50'
                : 'h-[280px] sm:h-[380px] lg:h-[430px]'
            }`}
          >
            <span className="absolute top-3 left-3 z-10 text-xs font-semibold bg-black/55 backdrop-blur-xs px-3 py-1 rounded-full border border-white/15">
              Suhbatdosh
            </span>

            <button
              type="button"
              onClick={() => setFullscreenRemote((prev) => !prev)}
              className="absolute top-3 right-3 z-10 bg-black/55 hover:bg-black/75 text-white text-xs px-3 py-1.5 rounded-xl border border-white/15 inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              {fullscreenRemote ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Kichraytirish</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>To‘liq ekran</span>
                </>
              )}
            </button>

            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover ${
                hasRemoteStream ? 'block' : 'hidden'
              }`}
            />

            {!hasRemoteStream && (
              <div className="px-6 py-6 text-center max-w-sm flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3">
                  {status === 'searching' ? (
                    <Search className="w-7 h-7 text-emerald-400 animate-pulse" />
                  ) : (
                    <Sparkles className="w-7 h-7 text-white" />
                  )}
                </div>

                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  FlowVIP
                </h2>

                <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-200 bg-black/30 px-3 py-1 rounded-full border border-white/10">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span>{onlineCount} foydalanuvchi onlayn</span>
                </div>

                <p className="mt-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {status === 'idle' &&
                    'Suhbatni boshlash uchun «Start» tugmasini bosing. Kamera bo‘lmasa ham chat ishlaydi.'}
                  {status === 'searching' &&
                    'Yangi suhbatdosh qidirilmoqda...'}
                  {status === 'connected' &&
                    'Suhbatdosh bilan bog‘landingiz. Video kutilmoqda yoki chatdan yozing.'}
                </p>
              </div>
            )}
          </div>

          {/* 2-KATTA OYNA: Sizning kamerangiz */}
          <div className="relative h-[280px] sm:h-[380px] lg:h-[430px] bg-[radial-gradient(circle_at_top,#4b525c,#1e2228_75%)] text-white rounded-2xl overflow-hidden border-2 border-blue-500/40 shadow-lg flex items-center justify-center">
            <span className="absolute top-3 left-3 z-10 text-xs font-semibold bg-blue-600/85 backdrop-blur-xs px-3 py-1 rounded-full border border-white/20 inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5" />
              <span>Sizning kamerangiz</span>
            </span>

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className="absolute top-3 right-3 z-10 bg-black/55 hover:bg-black/75 text-white text-xs px-3 py-1.5 rounded-xl border border-white/15 inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Sozlamalar</span>
            </button>

            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover scale-x-[-1] ${
                mediaMode === 'av' && camEnabled ? 'block' : 'hidden'
              }`}
            />

            {(mediaMode !== 'av' || !camEnabled) && (
              <div className="px-6 py-6 text-center max-w-xs flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3">
                  <VideoOff className="w-7 h-7 text-slate-200" />
                </div>
                <p className="text-sm sm:text-base font-semibold">
                  {mediaMode !== 'av'
                    ? 'Kamera topilmadi (matnli rejim)'
                    : 'Kamerangiz o‘chirilgan'}
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  Matnli chat orqali bemalol yozishishingiz mumkin.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* SOZLAMALAR PANELI (ochilganda) */}
        {showSettings && (
          <div className="bg-white/95 rounded-2xl p-3 border border-white shadow flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="font-semibold text-slate-700">
              Kamera va mikrofon sozlamalari
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleCamera}
                disabled={mediaMode !== 'av'}
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {camEnabled ? (
                  <Video className="w-4 h-4 text-emerald-400" />
                ) : (
                  <VideoOff className="w-4 h-4 text-rose-400" />
                )}
                <span>{camEnabled ? 'Kamera: Yon' : 'Kamera: O‘ch'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleMic}
                disabled={mediaMode !== 'av'}
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {micEnabled ? (
                  <Mic className="w-4 h-4 text-emerald-400" />
                ) : (
                  <MicOff className="w-4 h-4 text-rose-400" />
                )}
                <span>{micEnabled ? 'Mik: Yon' : 'Mik: O‘ch'}</span>
              </button>
            </div>
          </div>
        )}

        {/* KATTA TUGMALAR */}
        <ActionControls
          status={status}
          region={region}
          genderFilter={genderFilter}
          onStart={onStartSearch}
          onNext={onNext}
          onStop={onStop}
          onCycleRegion={cycleRegion}
          onCycleGender={cycleGender}
          onToggleSettings={() => setShowSettings((prev) => !prev)}
        />

        {/* JONLI MATNLI CHAT */}
        <section className="bg-white/95 rounded-2xl overflow-hidden border border-white/80 shadow-lg flex flex-col">
          <div className="px-4 py-2 bg-sky-100/80 border-b border-sky-200/70 text-xs text-slate-700 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium">
              <MessageSquare className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Jonli Chat</span>
            </div>
            <span className="hidden sm:inline text-[11px] text-slate-500">
              Odob-axloq qoidalariga amal qiling
            </span>
          </div>

          <div className="h-40 sm:h-48 overflow-y-auto p-3 space-y-2 bg-white">
            {messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-4">
                Suhbatdoshga ulanganingizda xabarlar shu yerda ko‘rinadi.
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.sender === 'system') {
                  return (
                    <div
                      key={msg.id}
                      className="text-center text-[11px] text-slate-500 bg-slate-100 rounded-lg py-1 px-2.5"
                    >
                      {msg.text}
                    </div>
                  );
                }
                const isMe = msg.sender === 'me';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isMe ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-1.5 text-xs sm:text-sm break-words ${
                        isMe
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                      {msg.time}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={onSendMessage}
            className="p-2.5 bg-slate-50 border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={status !== 'connected'}
              placeholder={
                status === 'connected'
                  ? 'Xabar yozing va Enter bosing...'
                  : 'Avval suhbatdoshga ulaning'
              }
              className="flex-1 bg-white border border-slate-300 focus:border-blue-500 outline-none rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-800 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={status !== 'connected' || !draft.trim()}
              className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white px-4 py-2 rounded-xl inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium transition cursor-pointer"
              title="Yuborish"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Yuborish</span>
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
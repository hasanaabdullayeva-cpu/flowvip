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
  Smartphone,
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
      {/* Yuqori ixcham panel */}
      <header className="bg-slate-950 text-white px-4 py-2 flex items-center justify-between gap-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="font-bold text-sm tracking-tight">FlowVIP</span>
          <span className="hidden sm:inline-block text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-slate-300">
            {mediaMode === 'av' ? 'Video + Matn' : 'Gibrid Matn'}
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            <span>{onlineCount} online</span>
          </span>
          <span className="text-slate-300">
            {status === 'idle' && 'Tayyor'}
            {status === 'searching' && 'Qidirilmoqda...'}
            {status === 'connected' && 'Ulangan'}
          </span>
        </div>
      </header>

      {mediaNotice && (
        <div className="bg-amber-950 text-amber-200 px-4 py-1.5 text-xs flex items-center justify-between gap-2">
          <span>{mediaNotice}</span>
          <button
            type="button"
            onClick={onCheckMedia}
            className="underline font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Tekshirish
          </button>
        </div>
      )}

      {/* Skrinshotdagi 2 ustunli asosiy maydon */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto p-2.5 sm:p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* CHAP USTUN: Katta suhbatdosh oynasi + Ostida katta tugmalar */}
        <section className="lg:col-span-6 flex flex-col gap-3">
          <div
            className={`relative bg-[radial-gradient(circle_at_top,#3f444b,#181a1f_70%)] text-white rounded-2xl overflow-hidden border border-slate-900/15 shadow-lg flex items-center justify-center ${
              fullscreenRemote
                ? 'fixed inset-3 z-50'
                : 'min-h-[290px] sm:min-h-[410px] flex-1'
            }`}
          >
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover ${
                hasRemoteStream ? 'block' : 'hidden'
              }`}
            />

            {!hasRemoteStream && (
              <div className="px-6 py-8 text-center max-w-md flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3 shadow-inner">
                  {status === 'searching' ? (
                    <Search className="w-8 h-8 text-emerald-400 animate-pulse" />
                  ) : (
                    <Sparkles className="w-8 h-8 text-white" />
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  FlowVIP
                </h1>

                <div className="mt-2 inline-flex items-center gap-2 text-xs sm:text-sm text-slate-200 bg-black/30 px-3.5 py-1 rounded-full border border-white/10">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span>{onlineCount} foydalanuvchi onlayn</span>
                </div>

                <p className="mt-3.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {status === 'idle' &&
                    'Suhbatni boshlash uchun pastdagi «Start» tugmasini bosing. Kamera ishlamasa ham chat orqali yozishishingiz mumkin.'}
                  {status === 'searching' &&
                    'Tasodifiy suhbatdosh qidirilmoqda...'}
                  {status === 'connected' &&
                    'Suhbatdosh bilan bog‘landingiz. Video kutilmoqda yoki chatdan yozing.'}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  <span className="px-3.5 py-2 rounded-xl bg-black/65 border border-white/15 text-xs font-medium inline-flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                    Web & Mobile
                  </span>
                  <span className="px-3.5 py-2 rounded-xl bg-black/65 border border-white/15 text-xs font-medium inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                    Hybrid Chat
                  </span>
                </div>
              </div>
            )}

            {fullscreenRemote && (
              <button
                type="button"
                onClick={() => setFullscreenRemote(false)}
                className="absolute top-4 right-4 bg-black/70 hover:bg-black/85 text-white text-xs px-3.5 py-2 rounded-xl border border-white/20 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Kichraytirish</span>
              </button>
            )}
          </div>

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

          {showSettings && (
            <div className="bg-white/95 rounded-2xl p-3 border border-white shadow flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-medium text-slate-700">
                Kamera va mikrofon sozlamalari
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleCamera}
                  disabled={mediaMode !== 'av'}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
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
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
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
        </section>

        {/* O'NG USTUN: O'z kamerangiz + Ostida qoidalar va jonli chat */}
        <section className="lg:col-span-6 flex flex-col bg-white/95 rounded-2xl overflow-hidden border border-white/80 shadow-lg">
          {/* O'z kamerangiz oynasi */}
          <div className="relative h-56 sm:h-72 bg-zinc-700 flex items-center justify-center overflow-hidden">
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
              <div className="text-center text-zinc-200 px-4">
                <VideoOff className="w-9 h-9 mx-auto mb-1.5 text-zinc-300" />
                <p className="text-xs sm:text-sm font-medium">
                  {mediaMode !== 'av'
                    ? 'Kamera faol emas — matnli chat ishlaydi'
                    : 'Kamerangiz o‘chirilgan'}
                </p>
              </div>
            )}

            {/* Skrinshotdagi markaziy tugmalar uslubida */}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 pointer-events-none">
              <button
                type="button"
                onClick={() => setFullscreenRemote((prev) => !prev)}
                className="pointer-events-auto w-44 py-2.5 rounded-xl bg-black/50 hover:bg-black/70 text-white text-xs sm:text-sm font-medium border border-white/25 backdrop-blur-xs inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
                <span>To‘liq ekran</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSettings((prev) => !prev)}
                className="pointer-events-auto w-44 py-2.5 rounded-xl bg-black/50 hover:bg-black/70 text-white text-xs sm:text-sm font-medium border border-white/25 backdrop-blur-xs inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Sozlamalar</span>
              </button>
            </div>
          </div>

          {/* Eslatma / qoidalar bloki */}
          <div className="px-3.5 py-2 bg-sky-100/80 border-y border-sky-200/70 text-[11px] sm:text-xs text-slate-700 flex items-center gap-2">
            <span className="w-5 h-5 rounded-md bg-blue-600 text-white flex items-center justify-center shrink-0">
              <MessageSquare className="w-3 h-3" />
            </span>
            <span>
              «Start» tugmasini bosib suhbatni boshlang. Yuzingiz ko‘rinib tursin va odob qoidalariga amal qiling.
            </span>
          </div>

          {/* Xabarlar maydoni */}
          <div className="flex-1 min-h-[150px] max-h-[250px] overflow-y-auto p-3 space-y-2 bg-white">
            {messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-4">
                Suhbatdosh topilganda xabarlar shu yerda ko‘rinadi.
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

          {/* Pastki xabar yozish qatori */}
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
                  ? 'Xabar yozing...'
                  : 'Suhbatdoshga ulanganingizda yozing'
              }
              className="flex-1 bg-white border border-slate-300 focus:border-blue-500 outline-none rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-800 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={status !== 'connected' || !draft.trim()}
              className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white p-2.5 rounded-xl transition cursor-pointer"
              title="Yuborish"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
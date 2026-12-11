import React, { useState } from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Send,
  Search,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Sparkles,
  Smile,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';
import ActionControls from './ActionControls';

const QUICK_EMOJIS = ['👋', '😄', '🔥', '👍', '😂', '❤️'];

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
  region,
  gender,
  onCycleRegion,
  onCycleGender,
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
  const [fullscreenPanel, setFullscreenPanel] = useState(null); // null | 'remote' | 'local'
  const [showSettings, setShowSettings] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);

  function addEmoji(emoji) {
    setDraft((prev) => `${prev}${emoji}`);
    setShowEmojis(false);
  }

  return (
    <div className="min-h-screen bg-[#b7cde2] text-slate-900 flex flex-col">
      {/* Yuqori ixcham holat satri */}
      <div className="bg-slate-950/90 text-white px-3.5 py-1.5 text-xs flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="font-semibold tracking-tight">FlowVIP</span>
          <span className="text-slate-400 hidden sm:inline">
            • {mediaMode === 'av' ? 'Video + Matn' : 'Gibrid Matn'}
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-slate-300">
          {mediaNotice && (
            <button
              type="button"
              onClick={onCheckMedia}
              className="text-amber-300 underline cursor-pointer"
            >
              Kamera ruxsatini tekshirish
            </button>
          )}
          <span>
            Holat:{' '}
            <strong className="text-white">
              {status === 'idle' && 'Tayyor'}
              {status === 'searching' && 'Qidirilmoqda'}
              {status === 'connected' && 'Ulangan'}
            </strong>
          </span>
        </div>
      </div>

      {/* Asosiy 2 ustunli maydon — skrinshotdagi tartibda */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto p-2 sm:p-2.5 grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        {/* CHAP USTUN: Katta suhbatdosh oynasi + Ostida 4 ta katta tugma */}
        <section className="flex flex-col gap-2.5">
          <div
            className={`relative bg-[#2b2e33] text-white overflow-hidden border border-slate-900/15 shadow-sm flex items-center justify-center ${
              fullscreenPanel === 'remote'
                ? 'fixed inset-2 z-50 rounded-xl'
                : 'min-h-[300px] sm:min-h-[430px] lg:flex-1'
            }`}
          >
            {/* Nozik donador fon effekti */}
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(255,255,255,0.25) 1px, transparent 0)',
                backgroundSize: '4px 4px',
              }}
            />

            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`relative z-[1] w-full h-full object-cover ${
                hasRemoteStream ? 'block' : 'hidden'
              }`}
            />

            {!hasRemoteStream && (
              <div className="relative z-[1] px-6 py-8 text-center max-w-md flex flex-col items-center">
                <div className="w-20 h-20 rounded-full border-4 border-white/90 bg-white/10 flex items-center justify-center mb-3 shadow-md">
                  {status === 'searching' ? (
                    <Search className="w-9 h-9 text-emerald-400 animate-pulse" />
                  ) : (
                    <Sparkles className="w-9 h-9 text-white" />
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                  FlowVIP
                </h1>

                <div className="mt-2 inline-flex items-center gap-2 text-xs sm:text-sm text-slate-200">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 inline-block" />
                  <span>{onlineCount} foydalanuvchi onlayn</span>
                </div>

                <p className="mt-3 text-xs text-slate-300 max-w-xs leading-relaxed">
                  {status === 'idle' &&
                    'Suhbatni boshlash uchun pastdagi «Start» tugmasini bosing. Kamera bo‘lmasa ham chatda yozishishingiz mumkin.'}
                  {status === 'searching' &&
                    'Suhbatdosh qidirilmoqda... Boshqa foydalanuvchi ulanishi kutilmoqda.'}
                  {status === 'connected' &&
                    'Suhbatdoshga ulandingiz. Video kutilmoqda yoki o‘ng pastdagi chatdan yozing.'}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <div className="px-3.5 py-2 rounded-lg bg-black/80 border border-white/25 text-left flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                    <div>
                      <div className="text-[9px] uppercase tracking-wider text-slate-300 leading-none">
                        Har qanday qurilma
                      </div>
                      <div className="text-xs font-semibold leading-tight mt-0.5">
                        Web & Mobile
                      </div>
                    </div>
                  </div>

                  <div className="px-3.5 py-2 rounded-lg bg-black/80 border border-white/25 text-left flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                    <div>
                      <div className="text-[9px] uppercase tracking-wider text-slate-300 leading-none">
                        Gibrid rejim
                      </div>
                      <div className="text-xs font-semibold leading-tight mt-0.5">
                        AV + Text Chat
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {fullscreenPanel === 'remote' && (
              <button
                type="button"
                onClick={() => setFullscreenPanel(null)}
                className="absolute top-3 right-3 z-20 bg-black/70 hover:bg-black/85 text-white text-xs px-3 py-1.5 rounded-lg border border-white/20 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Chiqish</span>
              </button>
            )}
          </div>

          <ActionControls
            status={status}
            region={region}
            gender={gender}
            onStart={onStartSearch}
            onNext={onNext}
            onStop={onStop}
            onCycleRegion={onCycleRegion}
            onCycleGender={onCycleGender}
          />
        </section>

        {/* O'NG USTUN: Katta o'z kamerangiz + Ustida "To'liq ekran" va "Sozlamalar" + Ostida qoidalar va chat */}
        <section className="flex flex-col bg-white border border-slate-900/15 shadow-sm overflow-hidden">
          {/* O'z kamerangiz oynasi */}
          <div
            className={`relative bg-[#5b5e62] flex items-center justify-center overflow-hidden ${
              fullscreenPanel === 'local'
                ? 'fixed inset-2 z-50 rounded-xl'
                : 'h-60 sm:h-72 lg:flex-1 min-h-[240px]'
            }`}
          >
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
              <div className="text-center text-zinc-200 px-4 select-none">
                <VideoOff className="w-8 h-8 mx-auto mb-1.5 text-zinc-300" />
                <p className="text-xs sm:text-sm font-medium">
                  {mediaMode !== 'av'
                    ? 'Kamera topilmadi — matnli chat ishlaydi'
                    : 'Kamerangiz o‘chirilgan'}
                </p>
              </div>
            )}

            {/* Skrinshotdagi "Во весь экран" va "Настройки" tugmalari */}
            <div className="relative z-10 flex flex-col items-center justify-center gap-2.5 pointer-events-none">
              <button
                type="button"
                onClick={() =>
                  setFullscreenPanel((prev) =>
                    prev === 'local' ? null : 'local'
                  )
                }
                className="pointer-events-auto w-44 py-2 rounded-md bg-black/45 hover:bg-black/65 text-white text-sm font-medium border border-white/25 backdrop-blur-[2px] inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {fullscreenPanel === 'local' ? (
                  <>
                    <Minimize2 className="w-4 h-4" />
                    <span>Kichraytirish</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-4 h-4" />
                    <span>To‘liq ekran</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowSettings((prev) => !prev)}
                className="pointer-events-auto w-44 py-2 rounded-md bg-black/45 hover:bg-black/65 text-white text-sm font-medium border border-white/25 backdrop-blur-[2px] inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Sozlamalar</span>
              </button>
            </div>
          </div>

          {/* Sozlamalar ochilganda kamera/mikrofon tugmalari */}
          {showSettings && (
            <div className="px-3 py-2 bg-slate-100 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-700">
                Media boshqaruvi ({mediaMode === 'av' ? 'AV rejim' : 'Matnli rejim'})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleCamera}
                  disabled={mediaMode !== 'av'}
                  className="px-2.5 py-1 rounded bg-slate-800 text-white disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  {camEnabled ? (
                    <Video className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <VideoOff className="w-3.5 h-3.5 text-rose-400" />
                  )}
                  <span>{camEnabled ? 'Kamera Yon' : 'Kamera O‘ch'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleMic}
                  disabled={mediaMode !== 'av'}
                  className="px-2.5 py-1 rounded bg-slate-800 text-white disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  {micEnabled ? (
                    <Mic className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <MicOff className="w-3.5 h-3.5 text-rose-400" />
                  )}
                  <span>{micEnabled ? 'Mik Yon' : 'Mik O‘ch'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Skrinshotdagi ko'kimtir qoidalar / eslatma qatori */}
          <div className="px-3 py-2 bg-[#dfeaf5] border-t border-slate-200 flex items-start gap-2.5 text-xs text-slate-700">
            <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5 font-bold">
              F
            </div>
            <p className="leading-snug">
              «Start» tugmasini bosib suhbat qoidalariga rioya qilishga rozilik bildirasiz.
              Qoidalarni buzish cheklovga olib kelishi mumkin. Yuzingiz suhbatdoshga yaxshi
              ko‘rinib turishiga ishonch hosil qiling.
            </p>
          </div>

          {/* Xabarlar tarixi (faqat xabar bo'lganda ko'rinadi, bo'sh paytda skrinshotdek toza) */}
          {messages.length > 0 && (
            <div className="max-h-36 overflow-y-auto px-3 py-2 space-y-1.5 bg-white border-t border-slate-100">
              {messages.map((msg) => {
                if (msg.sender === 'system') {
                  return (
                    <div
                      key={msg.id}
                      className="text-center text-[11px] text-slate-500 bg-slate-100 rounded py-1 px-2"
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
                      className={`max-w-[85%] rounded-xl px-3 py-1 text-xs sm:text-sm break-words ${
                        isMe
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-slate-400 px-1">
                      {msg.time}
                    </span>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>
          )}

          {/* Pastki xabar kiritish qatori (skrinshotdagi kabi) */}
          <form
            onSubmit={onSendMessage}
            className="relative px-3 py-2 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            {showEmojis && (
              <div className="absolute bottom-12 right-8 bg-white border border-slate-200 shadow-lg rounded-lg px-2 py-1.5 flex items-center gap-1.5 z-20">
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => addEmoji(em)}
                    className="hover:scale-125 transition text-base cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={status !== 'connected'}
              placeholder={
                status === 'connected'
                  ? 'Xabar matnini shu yerga kiriting va Enter bosing'
                  : 'Suhbatdoshga ulanganingizda xabar yozing'
              }
              className="flex-1 bg-transparent outline-none text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 disabled:cursor-not-allowed py-1"
            />

            <button
              type="button"
              onClick={() => setShowEmojis((prev) => !prev)}
              className="text-slate-400 hover:text-slate-600 p-1 transition cursor-pointer"
              title="Emoji"
            >
              <Smile className="w-4 h-4" />
            </button>

            <button
              type="submit"
              disabled={status !== 'connected' || !draft.trim()}
              className="text-blue-600 hover:text-blue-500 disabled:text-slate-300 p-1 transition cursor-pointer"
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
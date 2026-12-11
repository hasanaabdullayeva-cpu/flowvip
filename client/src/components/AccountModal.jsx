import React, { useState } from 'react';
import { KeyRound, Copy, Check, RotateCcw, BookmarkCheck, X } from 'lucide-react';

export default function AccountModal({
  t,
  open,
  onClose,
  recoveryKey,
  onRestoreKey,
  savedPartners,
  incomingSaveRequest,
  onRespondSaveRequest,
}) {
  const [copied, setCopied] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [feedback, setFeedback] = useState('');

  if (!open && !incomingSaveRequest) return null;

  function handleCopy() {
    navigator.clipboard?.writeText(recoveryKey).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleRestoreSubmit(e) {
    e.preventDefault();
    const clean = restoreInput.trim().toUpperCase();
    if (clean.length < 6) {
      setFeedback(t.invalidKeyMsg);
      return;
    }
    onRestoreKey(clean);
    setRestoreInput('');
    setFeedback(t.restoredMsg);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 text-white border border-white/15 shadow-2xl overflow-hidden">
        {/* Agar narigi tomondan Saqlash so'rovi kelgan bo'lsa */}
        {incomingSaveRequest ? (
          <div className="p-5 space-y-4">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-base">
              <BookmarkCheck className="w-5 h-5" />
              <span>{t.saveModalTitle}</span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {t.saveModalDesc}
            </p>
            <div className="text-xs text-slate-400 bg-white/5 rounded-xl p-2.5">
              ID: <span className="font-mono text-white">{incomingSaveRequest.fromId}</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onRespondSaveRequest(true)}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold text-sm cursor-pointer"
              >
                {t.accept}
              </button>
              <button
                type="button"
                onClick={() => onRespondSaveRequest(false)}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 font-semibold text-sm cursor-pointer"
              >
                {t.reject}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-4 max-h-[85vh] overflow-y-auto text-xs sm:text-sm">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 font-bold text-base">
                <KeyRound className="w-5 h-5 text-emerald-400" />
                <span>{t.accountModalTitle}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Ilova kaliti */}
            <div className="space-y-1.5">
              <div className="text-xs text-slate-300">{t.yourKeyLabel}</div>
              <div className="flex items-center justify-between gap-2 bg-black/50 border border-white/15 rounded-xl px-3 py-2.5">
                <span className="font-mono font-bold text-emerald-300 tracking-wider">
                  {recoveryKey}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? t.copiedKey : t.copyKey}</span>
                </button>
              </div>
              <p className="text-[11px] text-amber-200/85">{t.keyWarning}</p>
            </div>

            {/* Boshqa telefondan tiklash */}
            <form onSubmit={handleRestoreSubmit} className="space-y-2 border-t border-white/10 pt-3">
              <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
                <span>{t.restoreTitle}</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={restoreInput}
                  onChange={(e) => setRestoreInput(e.target.value)}
                  placeholder={t.restorePlaceholder}
                  className="flex-1 bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold cursor-pointer"
                >
                  {t.restoreBtn}
                </button>
              </div>
              {feedback && (
                <p className="text-xs text-emerald-300">{feedback}</p>
              )}
            </form>

            {/* Saqlangan suhbatdoshlar */}
            <div className="space-y-2 border-t border-white/10 pt-3">
              <div className="text-xs font-semibold text-slate-200">
                {t.savedContactsTitle} ({savedPartners.length})
              </div>
              {savedPartners.length === 0 ? (
                <p className="text-xs text-slate-400">{t.noSavedContacts}</p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {savedPartners.map((item) => (
                    <div
                      key={`${item.id}-${item.savedAt}`}
                      className="flex items-center justify-between bg-white/5 px-3 py-2 rounded-xl text-xs"
                    >
                      <span className="font-mono text-slate-200">{item.id}</span>
                      <span className="text-slate-400 text-[11px]">{item.savedAt}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
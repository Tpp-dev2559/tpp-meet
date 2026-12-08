import { Delete, Lock, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { verifyAdminPin } from '../lib/supabase';

interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
}

const DIGIT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export default function AdminPinModal({
  isOpen,
  onClose,
  onAuthenticated,
}: AdminPinModalProps) {
  const [pin, setPin] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const resetTimerRef = useRef<number | null>(null);

  const clearResetTimer = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      clearResetTimer();
      setPin('');
      setErrorMsg(null);
      setIsShaking(false);
    }
    return () => {
      clearResetTimer();
    };
  }, [isOpen, clearResetTimer]);

  const handleDigit = useCallback(
    (digit: string) => {
      if (isShaking) return;

      setErrorMsg(null);
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const nextPin = prev + digit;

        if (nextPin.length === 4) {
          const ok = verifyAdminPin(nextPin);
          if (ok) {
            // Defer state transition slightly so the 4th dot visibly fills
            window.setTimeout(() => {
              onAuthenticated();
            }, 60);
          } else {
            setIsShaking(true);
            setErrorMsg('รหัส PIN ไม่ถูกต้อง');
            clearResetTimer();
            resetTimerRef.current = window.setTimeout(() => {
              setPin('');
              setIsShaking(false);
              resetTimerRef.current = null;
            }, 450);
          }
        }

        return nextPin;
      });
    },
    [isShaking, onAuthenticated, clearResetTimer],
  );

  const handleBackspace = useCallback(() => {
    if (isShaking) return;
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  }, [isShaking]);

  const handleClear = useCallback(() => {
    if (isShaking) return;
    setErrorMsg(null);
    setPin('');
  }, [isShaking]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
        return;
      }

      if (e.key === 'Delete' || e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handleClear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, handleDigit, handleBackspace, handleClear]);

  if (!isOpen) return null;

  const keyBaseClass =
    'h-13 rounded-2xl bg-slate-50/60 border border-slate-200/80 text-lg font-semibold text-slate-800 hover:bg-slate-100 active:scale-95 transition-all select-none flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-pin-modal-title"
        className="bg-white rounded-3xl shadow-2xl border border-slate-100 w-full max-w-[340px] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="admin-pin-modal-title"
                className="text-base font-bold text-slate-900 leading-snug"
              >
                กรอกรหัส PIN 4 หลัก
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ผู้ดูแลระบบ (Admin)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4-Digit PIN Indicator Boxes */}
        <div className="my-7">
          <div
            className={`grid grid-cols-4 gap-3 px-2 ${
              isShaking ? 'animate-pin-shake' : ''
            }`}
          >
            {[0, 1, 2, 3].map((idx) => {
              const isFilled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className={`h-14 rounded-2xl border flex items-center justify-center transition-colors ${
                    isShaking
                      ? 'bg-rose-50/80 border-rose-300'
                      : isFilled
                        ? 'bg-slate-50 border-slate-300'
                        : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full transition-all duration-150 ${
                      isShaking
                        ? 'bg-rose-600 scale-110'
                        : isFilled
                          ? 'bg-slate-900 scale-110'
                          : 'bg-slate-300'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="mt-2.5 text-center text-xs font-semibold text-rose-600"
            >
              {errorMsg}
            </p>
          )}
        </div>

        {/* 3x4 Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {DIGIT_KEYS.map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className={keyBaseClass}
            >
              {digit}
            </button>
          ))}

          {/* Bottom Row: Clear | 0 | Backspace */}
          <button
            type="button"
            onClick={handleClear}
            className={`${keyBaseClass} !text-xs !font-medium !text-slate-500 hover:!text-slate-700`}
          >
            ล้างค่า
          </button>

          <button
            type="button"
            onClick={() => handleDigit('0')}
            className={keyBaseClass}
          >
            0
          </button>

          <button
            type="button"
            onClick={handleBackspace}
            aria-label="ลบตัวเลขล่าสุด"
            title="ลบตัวเลขล่าสุด"
            className={`${keyBaseClass} !text-slate-600 hover:!text-slate-900`}
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import { Sparkles, Trophy, X } from 'lucide-react';
import { useStudy } from '../context/StudyContext';
import { BadgeIcon } from './SubjectIcon';

export const BadgeToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useStudy();

  if (toasts.length === 0) return null;

  return (
    <div
      className="no-print fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 flex flex-col gap-3 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto animate-pop-in bg-white border-2 rounded-2xl p-4 shadow-xl flex items-start gap-3"
          style={{ borderColor: toast.color ?? '#2563EB' }}
        >
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm"
            style={{ backgroundColor: toast.color ?? '#2563EB' }}
          >
            {toast.kind === 'level' ? (
              <Trophy className="w-6 h-6" />
            ) : toast.icon ? (
              <BadgeIcon name={toast.icon} className="w-6 h-6" />
            ) : (
              <Sparkles className="w-6 h-6" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-slate-900 text-sm">{toast.title}</p>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{toast.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors"
            aria-label="關閉通知"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

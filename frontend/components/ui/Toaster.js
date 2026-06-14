'use client';
// components/ui/Toaster.js
import { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

const ToastContext = createContext(null);

const icons = {
  success: <CheckCircle className="w-5 h-5 text-emerald-500" />,
  error: <AlertCircle className="w-5 h-5 text-red-500" />,
  warning: <AlertTriangle className="w-5 h-5 text-amber-500" />,
  info: <Info className="w-5 h-5 text-blue-500" />,
};

let toastFn = null;

export function toast(message, type = 'info', duration = 4000) {
  if (toastFn) toastFn({ message, type, duration });
}
toast.success = (msg, dur) => toast(msg, 'success', dur);
toast.error = (msg, dur) => toast(msg, 'error', dur);
toast.warning = (msg, dur) => toast(msg, 'warning', dur);
toast.info = (msg, dur) => toast(msg, 'info', dur);

export function Toaster() {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback(({ message, type, duration }) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration || 4000);
  }, []);

  useEffect(() => { toastFn = addToast; return () => { toastFn = null; }; }, [addToast]);

  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'flex items-start gap-3 px-4 py-3 rounded-xl border shadow-xl animate-fade-in',
            'bg-card text-card-foreground backdrop-blur-xl',
            {
              'border-emerald-500/30 bg-emerald-500/5': t.type === 'success',
              'border-red-500/30 bg-red-500/5': t.type === 'error',
              'border-amber-500/30 bg-amber-500/5': t.type === 'warning',
              'border-blue-500/30 bg-blue-500/5': t.type === 'info',
            }
          )}
        >
          {icons[t.type]}
          <p className="text-sm flex-1 font-medium">{t.message}</p>
          <button
            onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

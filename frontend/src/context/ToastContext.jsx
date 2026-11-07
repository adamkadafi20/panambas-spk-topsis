import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

const styles = {
  success: { wrap: 'border-leaf-200 bg-white', icon: 'bg-leaf-100 text-leaf-700', Icon: CheckCircle2 },
  error: { wrap: 'border-rose-200 bg-white', icon: 'bg-rose-100 text-rose-600', Icon: XCircle },
  info: { wrap: 'border-sky-200 bg-white', icon: 'bg-sky-100 text-sky-600', Icon: Info },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (message, type = 'success') => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((current) => [...current, { id, message, type }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );

  const toast = useMemo(
    () => ({
      success: (message) => push(message, 'success'),
      error: (message) => push(message, 'error'),
      info: (message) => push(message, 'info'),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[120] flex w-full max-w-sm flex-col gap-2">
        {toasts.map((item) => {
          const style = styles[item.type] || styles.info;
          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-soft animate-fade-up ${style.wrap}`}
            >
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${style.icon}`}>
                <style.Icon className="h-5 w-5" />
              </span>
              <p className="flex-1 pt-1 text-sm font-medium leading-snug text-ink-800">{item.message}</p>
              <button type="button" onClick={() => dismiss(item.id)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast harus digunakan di dalam ToastProvider');
  return context;
}

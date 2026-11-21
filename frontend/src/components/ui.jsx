import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Loader2, X } from 'lucide-react';
import { assetUrl, fetchAvatarBlob, isAvatarProxy } from '../lib/api';

export const cx = (...values) => values.filter(Boolean).join(' ');

const tones = {
  leaf: 'bg-leaf-100 text-leaf-800',
  lime: 'bg-lime/20 text-ink-800',
  amber: 'bg-amber-100 text-amber-800',
  rose: 'bg-rose-100 text-rose-700',
  slate: 'bg-slate-100 text-slate-600',
  sky: 'bg-sky-100 text-sky-700',
  violet: 'bg-violet-100 text-violet-700',
  dark: 'bg-ink-900 text-white',
};

export function Badge({ children, tone = 'slate', className = '', icon: Icon }) {
  return (
    <span className={cx('badge', tones[tone] || tones.slate, className)}>
      {Icon ? <Icon className="h-3 w-3" /> : null}
      {children}
    </span>
  );
}

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-leaf-600">{eyebrow}</p>
        ) : null}
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-[28px]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

const statTones = {
  leaf: 'bg-leaf-100 text-leaf-700',
  dark: 'bg-ink-900 text-leaf-300',
  amber: 'bg-amber-100 text-amber-700',
  sky: 'bg-sky-100 text-sky-700',
  violet: 'bg-violet-100 text-violet-700',
};

export function StatCard({ icon: Icon, label, value, hint, tone = 'leaf', trend }) {
  return (
    <div className="card card-hover p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">{value}</p>
        </div>
        {Icon ? (
          <span className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-2xl', statTones[tone])}>
            <Icon className="h-5 w-5" />
          </span>
        ) : null}
      </div>
      {hint || trend ? (
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          {trend ? <span className="font-semibold text-leaf-700">{trend}</span> : null}
          {hint ? <span>{hint}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={cx('animate-spin', className)} />;
}

export function Loading({ label = 'Memuat data...', full = false }) {
  return (
    <div className={cx('flex flex-col items-center justify-center gap-3 text-slate-500', full ? 'min-h-[70vh]' : 'py-16')}>
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-sm">
        <Spinner className="h-6 w-6 text-leaf-600" />
      </span>
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-14 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-leaf-50 text-leaf-600">
        <Icon className="h-7 w-7" />
      </span>
      <h3 className="mt-4 font-display text-base font-semibold text-ink-900">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-sm text-slate-500">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const handler = (event) => event.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl', xl: 'max-w-5xl' };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-ink-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className={cx('relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl animate-fade-up', widths[size])}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink-900">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p> : null}
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-ink-900">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer ? <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:px-6">{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = 'Hapus', loading = false }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title || 'Konfirmasi tindakan'}
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Batal</button>
          <button type="button" className="btn-danger" onClick={onConfirm} disabled={loading}>
            {loading ? <Spinner className="h-4 w-4" /> : null}
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="flex gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <p className="pt-1 text-sm leading-relaxed text-slate-600">{description}</p>
      </div>
    </Modal>
  );
}

export function Field({ label, error, hint, required, children, className = '' }) {
  return (
    <div className={className}>
      {label ? (
        <label className="label">
          {label} {required ? <span className="text-rose-500">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <p className="mt-1 text-xs font-medium text-rose-600">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

/** Avatar privat dimuat lewat fetch ber-auth karena <img> tidak bisa mengirim bearer token. */
function useAvatarSource(src) {
  const proxy = isAvatarProxy(src) ? String(src).trim() : '';
  const [objectUrl, setObjectUrl] = useState('');

  useEffect(() => {
    if (!proxy) {
      setObjectUrl('');
      return undefined;
    }
    let cancelled = false;
    let created = '';
    fetchAvatarBlob(proxy)
      .then((blob) => {
        if (cancelled) return;
        created = URL.createObjectURL(blob);
        setObjectUrl(created);
      })
      .catch(() => {
        if (!cancelled) setObjectUrl('');
      });
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [proxy]);

  return proxy ? objectUrl : assetUrl(src);
}

export function Avatar({ name = '', src = '', alt, size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);
  const resolved = useAvatarSource(src);
  useEffect(() => {
    setFailed(false);
  }, [src, resolved]);

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  const sizes = { sm: 'h-8 w-8 text-[11px]', md: 'h-10 w-10 text-xs', lg: 'h-14 w-14 text-base' };
  return (
    <span className={cx('grid shrink-0 place-items-center overflow-hidden rounded-full bg-leaf-100 font-bold text-leaf-800', sizes[size], className)}>
      {resolved && !failed ? (
        <img
          src={resolved}
          alt={alt || `Foto profil ${name || 'pengguna'}`}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        initials || '?'
      )}
    </span>
  );
}

export function Pagination({ page, totalPages, onChange, totalItems, pageSize }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row">
      <p className="text-xs text-slate-500">
        Menampilkan {Math.min((page - 1) * pageSize + 1, totalItems)}–{Math.min(page * pageSize, totalItems)} dari {totalItems} data
      </p>
      <div className="flex items-center gap-1">
        <button type="button" className="btn-ghost btn-sm" disabled={page === 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft className="h-4 w-4" /> Sebelumnya
        </button>
        <span className="px-2 text-xs font-semibold text-slate-600">{page} / {totalPages}</span>
        <button type="button" className="btn-ghost btn-sm" disabled={page === totalPages} onClick={() => onChange(page + 1)}>
          Berikutnya <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function ProgressBar({ value, className = '' }) {
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div className="h-full rounded-full bg-leaf-500 transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function SectionTitle({ title, description, action }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink-900">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-slate-500">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-3 text-left"
    >
      <span className={cx('relative h-6 w-11 rounded-full transition', checked ? 'bg-leaf-500' : 'bg-slate-300')}>
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
      {label ? <span className="text-sm font-medium text-ink-800">{label}</span> : null}
    </button>
  );
}

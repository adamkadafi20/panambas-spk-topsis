export const rupiah = (value) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0));

export const number = (value, digits = 0) =>
  new Intl.NumberFormat('id-ID', { maximumFractionDigits: digits }).format(Number(value || 0));

export const percent = (value, digits = 1) => `${(Number(value || 0) * 100).toFixed(digits)}%`;

export const formatDate = (value, withTime = false) => {
  if (!value) return '-';
  const normalized = typeof value === 'string' ? value.replace(' ', 'T') : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
};

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const monthsAgoISO = (months) => {
  const date = new Date();
  date.setMonth(date.getMonth() - months);
  return date.toISOString().slice(0, 10);
};

export const scoreColor = (value) => {
  const score = Number(value);
  if (score >= 0.8) return 'text-leaf-700 bg-leaf-100';
  if (score >= 0.6) return 'text-emerald-700 bg-emerald-50';
  if (score >= 0.4) return 'text-amber-700 bg-amber-50';
  return 'text-rose-700 bg-rose-50';
};

export const preferenceLabel = (value) => {
  const score = Number(value);
  if (score >= 0.8) return 'Sangat Sesuai';
  if (score >= 0.6) return 'Sesuai';
  if (score >= 0.4) return 'Cukup Sesuai';
  return 'Kurang Sesuai';
};

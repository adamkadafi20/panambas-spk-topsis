import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  Heart,
  History,
  Leaf,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar, Badge, Field, PageHeader, Spinner } from '../components/ui';
import { formatDate } from '../lib/format';

export default function Profile() {
  const { user, isAdmin, updateUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    document.title = 'Profil · Panambas';
  }, []);

  useEffect(() => {
    if (isAdmin) {
      api
        .get('/analytics/summary')
        .then((data) => setStats([
          { label: 'Tanaman dikelola', value: data.stats.plants, icon: Leaf },
          { label: 'Kriteria aktif', value: data.stats.criteria, icon: ShieldCheck },
          { label: 'Total konsultasi', value: data.stats.consultations, icon: History },
        ]))
        .catch(() => setStats(null));
    } else {
      Promise.all([api.get('/favorites'), api.get('/consultations?limit=100'), api.get('/plants')])
        .then(([favorites, history, plants]) =>
          setStats([
            { label: 'Tanaman favorit', value: favorites.favorites.length, icon: Heart },
            { label: 'Konsultasi', value: history.consultations.length, icon: History },
            { label: 'Katalog tanaman', value: plants.plants.length, icon: Leaf },
          ])
        )
        .catch(() => setStats(null));
    }
  }, [isAdmin]);

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Nama minimal 2 karakter.';
    if (form.phone && !/^[0-9+\-\s()]{8,20}$/.test(form.phone)) next.phone = 'Nomor telepon tidak valid.';
    if (form.password && form.password.length < 8) next.password = 'Password minimal 8 karakter.';
    else if (form.password && (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password))) {
      next.password = 'Password harus mengandung huruf dan angka.';
    }
    if (form.password && form.password !== form.confirm) next.confirm = 'Konfirmasi password tidak sama.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      await api.put('/auth/profile', {
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        ...(form.password ? { password: form.password } : {}),
      });
      updateUser({ ...user, name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim() });
      setForm((current) => ({ ...current, password: '', confirm: '' }));
      toast.success('Profil berhasil diperbarui.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Akun"
        title={isAdmin ? 'Profil Admin' : 'Profil Saya'}
        description="Kelola identitas akun dan keamanan akses Anda ke sistem Panambas."
        actions={<Badge tone={isAdmin ? 'dark' : 'leaf'} icon={isAdmin ? ShieldCheck : UserRound}>{isAdmin ? 'Administrator' : 'Pelanggan'}</Badge>}
      />

      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr] xl:grid-cols-[0.7fr_1.3fr]">
        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="relative h-28 bg-ink-950">
              <div className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-leaf-600/25 blur-2xl" />
              <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(#86efac 1px, transparent 1px)', backgroundSize: '16px 16px' }} />
            </div>
            <div className="relative px-5 pb-5 text-center">
              <Avatar name={user?.name} size="lg" className="-mt-7 border-4 border-white bg-leaf-100 text-lg shadow-sm" />
              <h2 className="mt-2 font-display text-lg font-semibold text-ink-900">{user?.name}</h2>
              <p className="text-xs text-slate-400">{user?.email}</p>
              <Badge tone={isAdmin ? 'dark' : 'leaf'} className="mt-2.5">{isAdmin ? 'Admin Panambas' : 'Pelanggan Panambas'}</Badge>

              <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-left">
                <p className="flex items-start gap-2.5 text-xs text-slate-500">
                  <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" /> {user?.email}
                </p>
                <p className="flex items-start gap-2.5 text-xs text-slate-500">
                  <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" /> {user?.phone || 'Belum diisi'}
                </p>
                <p className="flex items-start gap-2.5 text-xs text-slate-500">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" /> {user?.address || 'Belum diisi'}
                </p>
                <p className="flex items-start gap-2.5 text-xs text-slate-500">
                  <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" /> Bergabung {formatDate(user?.createdAt)}
                </p>
              </div>

              <button type="button" onClick={handleLogout} className="btn-secondary mt-5 w-full text-rose-600 hover:border-rose-200 hover:bg-rose-50">
                <LogOut className="h-4 w-4" /> Keluar dari akun
              </button>
            </div>
          </div>

          {stats ? (
            <div className="card p-4">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Ringkasan aktivitas</p>
              <div className="space-y-2">
                {stats.map((item) => (
                  <div key={item.label} className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5">
                    <item.icon className="h-4 w-4 text-leaf-600" />
                    <span className="flex-1 text-xs text-slate-500">{item.label}</span>
                    <span className="text-xs font-bold text-ink-900">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="card p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Informasi profil</h2>
              <p className="mt-0.5 text-xs text-slate-500">Perbarui data kontak agar admin dapat menghubungi Anda.</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-50 text-leaf-700">
              <UserRound className="h-4 w-4" />
            </span>
          </div>

          <form onSubmit={submit} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama lengkap" required error={errors.name}>
                <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className={`input ${errors.name ? 'input-error' : ''}`} />
              </Field>
              <Field label="Email" hint="Email digunakan untuk login dan tidak dapat diubah.">
                <input value={user?.email || ''} disabled className="input" />
              </Field>
              <Field label="Nomor telepon" error={errors.phone}>
                <input value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} className={`input ${errors.phone ? 'input-error' : ''}`} placeholder="0812-3456-7890" />
              </Field>
              <Field label="Alamat">
                <input value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} className="input" placeholder="Kota / alamat singkat" />
              </Field>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
              <div className="mb-3 flex items-center gap-2">
                <LockKeyhole className="h-4 w-4 text-slate-500" />
                <p className="text-xs font-bold text-ink-800">Ubah password <span className="font-normal text-slate-400">(opsional)</span></p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Password baru" error={errors.password}>
                  <input type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value, confirm: '' }))} className={`input ${errors.password ? 'input-error' : ''}`} placeholder="Kosongkan jika tidak diubah" />
                </Field>
                <Field label="Konfirmasi password" error={errors.confirm}>
                  <input type="password" autoComplete="new-password" value={form.confirm} onChange={(event) => setForm((current) => ({ ...current, confirm: event.target.value }))} className={`input ${errors.confirm ? 'input-error' : ''}`} placeholder="Ulangi password baru" disabled={!form.password} />
                </Field>
              </div>
              {form.password ? (
                <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                  <CheckCircle2 className="h-3 w-3 text-leaf-500" /> Password minimal 8 karakter, mengandung huruf dan angka, serta disimpan dalam bentuk hash.
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-[11px] text-slate-400">Perubahan berlaku setelah tombol simpan ditekan.</p>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                {saving ? 'Menyimpan...' : 'Simpan perubahan'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p className="text-xs leading-relaxed text-sky-800">
          Sesi login menggunakan JWT dan berlaku selama 7 hari. Jika Anda mengganti password, sesi aktif pada perangkat lain
          tetap berjalan hingga kedaluwarsa. Untuk keamanan tambahan, selalu logout saat menggunakan komputer bersama.
        </p>
      </div>
    </div>
  );
}

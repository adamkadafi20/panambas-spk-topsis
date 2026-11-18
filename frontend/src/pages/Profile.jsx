import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  History,
  ImagePlus,
  Leaf,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar, Badge, ConfirmDialog, Field, PageHeader, Spinner } from '../components/ui';
import { formatDate } from '../lib/format';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function passwordIssue(value) {
  if (!value) return '';
  if (value.length < 8) return 'Password minimal 8 karakter.';
  if (value.length > 72) return 'Password maksimal 72 karakter.';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Password harus mengandung huruf dan angka.';
  }
  return '';
}

export default function Profile() {
  const { user, isAdmin, updateUser, applySession, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const previewUrlRef = useRef('');
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
    password: '',
    confirm: '',
    currentPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [pendingFile, setPendingFile] = useState(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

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

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  const clearPreview = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = '';
    setAvatarPreview('');
    setPendingFile(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const pickAvatar = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      toast.error('Format foto harus JPEG, PNG, atau WebP.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Ukuran foto maksimal 2 MB.');
      event.target.value = '';
      return;
    }
    clearPreview();
    previewUrlRef.current = URL.createObjectURL(file);
    setAvatarPreview(previewUrlRef.current);
    setPendingFile(file);
  };

  const saveAvatar = async () => {
    if (!pendingFile) return;
    setAvatarBusy(true);
    try {
      const data = await api.uploadAvatar(pendingFile);
      updateUser({ ...user, ...data.user });
      clearPreview();
      toast.success(data.message || 'Foto profil berhasil disimpan.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setAvatarBusy(false);
    }
  };

  const removeAvatar = async () => {
    setAvatarBusy(true);
    try {
      const data = await api.deleteAvatar();
      updateUser({ ...user, ...data.user, avatar: null });
      clearPreview();
      setConfirmDelete(false);
      toast.success(data.message || 'Foto profil berhasil dihapus.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setAvatarBusy(false);
    }
  };

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Nama minimal 2 karakter.';
    if (form.phone && !/^[0-9+\-\s()]{8,20}$/.test(form.phone)) next.phone = 'Nomor telepon tidak valid.';
    if (form.password) {
      if (!form.currentPassword) next.currentPassword = 'Password sebelumnya wajib diisi.';
      const issue = passwordIssue(form.password);
      if (issue) next.password = issue;
      if (form.password === form.currentPassword) {
        next.password = 'Password baru harus berbeda dari password sebelumnya.';
      }
      if (form.password !== form.confirm) next.confirm = 'Konfirmasi password baru tidak sama.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const data = await api.put('/auth/profile', {
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        ...(form.password
          ? {
            password: form.password,
            confirmPassword: form.confirm,
            currentPassword: form.currentPassword,
          }
          : {}),
      });
      if (data.token) {
        applySession({ token: data.token, user: data.user });
      } else {
        updateUser(data.user);
      }
      setForm((current) => ({
        ...current,
        name: data.user.name,
        phone: data.user.phone || '',
        address: data.user.address || '',
        password: '',
        confirm: '',
        currentPassword: '',
      }));
      setErrors({});
      toast.success(data.message || 'Profil berhasil diperbarui.');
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
        description="Kelola identitas akun, foto profil, dan keamanan akses Anda ke sistem Panambas."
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
              <div className="relative mx-auto -mt-7 w-fit">
                <Avatar
                  name={user?.name}
                  src={avatarPreview || user?.avatar}
                  size="lg"
                  className="h-20 w-20 border-4 border-white bg-leaf-100 text-lg shadow-sm"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-ink-900 text-leaf-300 shadow hover:bg-ink-800"
                  aria-label="Pilih foto profil"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={pickAvatar}
                aria-label="Unggah foto profil"
              />
              <h2 className="mt-2 font-display text-lg font-semibold text-ink-900">{user?.name}</h2>
              <p className="text-xs text-slate-400">{user?.email}</p>
              <Badge tone={isAdmin ? 'dark' : 'leaf'} className="mt-2.5">{isAdmin ? 'Admin Panambas' : 'Pelanggan Panambas'}</Badge>

              <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-left">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Foto profil</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  JPEG, PNG, atau WebP · maksimal 2 MB. {user?.avatar ? 'Foto saat ini dapat diganti atau dihapus.' : 'Belum ada foto profil.'}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary btn-sm" onClick={() => fileRef.current?.click()} disabled={avatarBusy}>
                    <ImagePlus className="h-3.5 w-3.5" /> {user?.avatar ? 'Ganti foto' : 'Unggah foto'}
                  </button>
                  {pendingFile ? (
                    <>
                      <button type="button" className="btn-primary btn-sm" onClick={saveAvatar} disabled={avatarBusy}>
                        {avatarBusy ? <Spinner className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                        Simpan foto
                      </button>
                      <button type="button" className="btn-ghost btn-sm" onClick={clearPreview} disabled={avatarBusy}>
                        Batal
                      </button>
                    </>
                  ) : null}
                  {!pendingFile && user?.avatar ? (
                    <button type="button" className="btn-ghost btn-sm text-rose-600 hover:bg-rose-50" onClick={() => setConfirmDelete(true)} disabled={avatarBusy}>
                      <Trash2 className="h-3.5 w-3.5" /> Hapus foto
                    </button>
                  ) : null}
                </div>
              </div>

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
              <div className="grid gap-4">
                <Field
                  label="Password sebelumnya"
                  error={errors.currentPassword}
                  hint={form.password ? 'Wajib diisi untuk memastikan perubahan dilakukan oleh pemilik akun.' : 'Isi hanya jika Anda ingin mengganti password.'}
                >
                  <div className="relative">
                    <input
                      type={showCurrent ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={form.currentPassword}
                      onChange={(event) => {
                        setForm((current) => ({ ...current, currentPassword: event.target.value }));
                        setErrors((current) => ({ ...current, currentPassword: undefined }));
                      }}
                      className={`input pr-11 ${errors.currentPassword ? 'input-error' : ''}`}
                      placeholder="Masukkan password akun saat ini"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent((value) => !value)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                      aria-label={showCurrent ? 'Sembunyikan password sebelumnya' : 'Tampilkan password sebelumnya'}
                    >
                      {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Password baru" error={errors.password}>
                    <div className="relative">
                      <input
                        type={showNew ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={form.password}
                        onChange={(event) => {
                          setForm((current) => ({ ...current, password: event.target.value, confirm: '' }));
                          setErrors((current) => ({ ...current, password: undefined }));
                        }}
                        className={`input pr-11 ${errors.password ? 'input-error' : ''}`}
                        placeholder="Kosongkan jika tidak diubah"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew((value) => !value)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                        aria-label={showNew ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                      >
                        {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </Field>
                  <Field label="Konfirmasi password baru" error={errors.confirm}>
                    <input
                      type={showNew ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.confirm}
                      onChange={(event) => {
                        setForm((current) => ({ ...current, confirm: event.target.value }));
                        setErrors((current) => ({ ...current, confirm: undefined }));
                      }}
                      className={`input ${errors.confirm ? 'input-error' : ''}`}
                      placeholder="Ulangi password baru"
                      disabled={!form.password}
                    />
                  </Field>
                </div>
              </div>
              {form.password ? (
                <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                  <CheckCircle2 className="h-3 w-3 text-leaf-500" /> Minimal 8 karakter, mengandung huruf dan angka, serta disimpan dalam bentuk hash.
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
          Sesi login menggunakan JWT dan berlaku selama 7 hari. Saat password diubah, seluruh sesi lain pada perangkat
          berbeda otomatis berakhir; perangkat yang Anda gunakan sekarang tetap masuk dengan token baru. Selalu logout
          saat menggunakan komputer bersama.
        </p>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={removeAvatar}
        loading={avatarBusy}
        title="Hapus foto profil?"
        description="Foto profil akan dihapus dari akun dan penyimpanan. Anda dapat mengunggah foto baru kapan saja."
        confirmLabel="Hapus foto"
      />
    </div>
  );
}

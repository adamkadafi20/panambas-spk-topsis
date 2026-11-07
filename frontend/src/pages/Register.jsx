import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  UserPlus,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AuthLayout from '../components/auth/AuthLayout';

function homeForRole(role) {
  return role === 'admin' ? '/admin' : '/app';
}

export default function Register() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    document.title = 'Daftar · Panambas';
  }, []);

  if (user) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Nama lengkap minimal 2 karakter.';
    if (!form.email.trim()) next.email = 'Email wajib diisi.';
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Masukkan alamat email yang valid.';
    if (form.password.length < 8) next.password = 'Password minimal 8 karakter.';
    else if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      next.password = 'Password harus mengandung huruf dan angka.';
    }
    if (!form.confirmPassword) next.confirmPassword = 'Konfirmasi password wajib diisi.';
    else if (form.password !== form.confirmPassword) next.confirmPassword = 'Konfirmasi password tidak sama.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const update = (field) => (event) => {
    const value = event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setServerError('');
    if (!validate()) return;
    setLoading(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      toast.success('Registrasi berhasil. Silakan masuk menggunakan akun baru Anda.');
      navigate('/login', { replace: true, state: { registered: true } });
    } catch (error) {
      if (error.status === 409) {
        setErrors((current) => ({ ...current, email: error.message }));
      } else {
        setServerError(error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-leaf-600">Akun pelanggan</p>
        <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">Daftar ke Panambas</h2>
        <p className="mt-2 text-sm text-slate-500">
          Buat akun pelanggan untuk mulai berkonsultasi dan mendapatkan rekomendasi tanaman hias indoor.
        </p>
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="name">Nama lengkap</label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="name"
              type="text"
              autoComplete="name"
              value={form.name}
              onChange={update('name')}
              className={`input pl-10 ${errors.name ? 'input-error' : ''}`}
              placeholder="Nama lengkap Anda"
              maxLength={100}
            />
          </div>
          {errors.name ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.name}</p> : null}
        </div>

        <div>
          <label className="label" htmlFor="email">Email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              className={`input pl-10 ${errors.email ? 'input-error' : ''}`}
              placeholder="nama@email.com"
              maxLength={150}
            />
          </div>
          {errors.email ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.email}</p> : null}
        </div>

        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.password}
              onChange={update('password')}
              className={`input pl-10 pr-11 ${errors.password ? 'input-error' : ''}`}
              placeholder="Minimal 8 karakter"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password ? (
            <p className="mt-1 text-xs font-medium text-rose-600">{errors.password}</p>
          ) : (
            <p className="mt-1 text-[11px] text-slate-400">Minimal 8 karakter, mengandung huruf dan angka.</p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="confirmPassword">Konfirmasi password</label>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={update('confirmPassword')}
              className={`input pl-10 pr-11 ${errors.confirmPassword ? 'input-error' : ''}`}
              placeholder="Ulangi password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.confirmPassword ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.confirmPassword}</p> : null}
        </div>

        {serverError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700">
            {serverError}
          </div>
        ) : null}

        <button type="submit" disabled={loading} className="btn-primary w-full py-3">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          {loading ? 'Membuat akun...' : 'Daftar sebagai Pelanggan'}
        </button>
      </form>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
        <p className="text-xs leading-relaxed text-slate-600">Sudah memiliki akun Panambas?</p>
        <Link to="/login" className="btn-secondary mt-3 w-full py-2.5">
          <ArrowLeft className="h-4 w-4" /> Kembali ke halaman masuk
        </Link>
      </div>

      <p className="mt-6 text-center text-[11px] text-slate-400">
        Password disimpan dalam bentuk hash dan tidak pernah ditampilkan kembali.
      </p>
    </AuthLayout>
  );
}

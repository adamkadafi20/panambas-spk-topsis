import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AuthLayout from '../components/auth/AuthLayout';

function homeForRole(role) {
  return role === 'admin' ? '/admin' : '/app';
}

function allowsPath(path, role) {
  if (!path) return false;
  if (role === 'admin') return path === '/admin' || path.startsWith('/admin/');
  return path === '/app' || path.startsWith('/app/');
}

export default function Login() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const justRegistered = Boolean(location.state?.registered);

  useEffect(() => {
    document.title = 'Masuk · Panambas';
  }, []);

  if (user) {
    const from = location.state?.from;
    return <Navigate to={allowsPath(from, user.role) ? from : homeForRole(user.role)} replace />;
  }

  const validate = () => {
    const next = {};
    if (!form.email.trim()) next.email = 'Email wajib diisi.';
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Masukkan alamat email yang valid.';
    if (!form.password) next.password = 'Password wajib diisi.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    setServerError('');
    if (!validate()) return;
    setLoading(true);
    try {
      const account = await login(form.email.trim(), form.password);
      toast.success(`Selamat datang, ${account.name}!`);
      const from = location.state?.from;
      navigate(allowsPath(from, account.role) ? from : homeForRole(account.role), { replace: true });
    } catch (error) {
      setServerError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-leaf-600">Selamat datang kembali</p>
        <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">Masuk ke akun Anda</h2>
        <p className="mt-2 text-sm text-slate-500">
          Gunakan email dan password akun Panambas Anda untuk melanjutkan.
        </p>
      </div>

      {justRegistered ? (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-leaf-200 bg-leaf-50 px-3.5 py-3 text-xs font-medium text-leaf-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" />
          Akun berhasil dibuat. Silakan masuk menggunakan email dan password baru Anda.
        </div>
      ) : null}

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => {
                setForm((current) => ({ ...current, email: event.target.value }));
                setErrors((current) => ({ ...current, email: undefined }));
                setServerError('');
              }}
              className={`input pl-10 ${errors.email ? 'input-error' : ''}`}
              placeholder="nama@email.com"
            />
          </div>
          {errors.email ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.email}</p> : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label className="label" htmlFor="password">Password</label>
            <Link to="/lupa-password" className="text-xs font-semibold text-leaf-700 hover:text-leaf-800">
              Lupa password?
            </Link>
          </div>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.password}
              onChange={(event) => {
                setForm((current) => ({ ...current, password: event.target.value }));
                setErrors((current) => ({ ...current, password: undefined }));
                setServerError('');
              }}
              className={`input pl-10 pr-11 ${errors.password ? 'input-error' : ''}`}
              placeholder="••••••••"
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
          {errors.password ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.password}</p> : null}
        </div>

        {serverError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700">
            {serverError}
          </div>
        ) : null}

        <button type="submit" disabled={loading} className="btn-primary w-full py-3">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {loading ? 'Memeriksa akun...' : 'Masuk ke Panambas'}
        </button>
      </form>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
        <p className="text-xs leading-relaxed text-slate-600">
          Belum memiliki akun? Daftar sebagai pelanggan untuk mulai berkonsultasi dan mendapatkan
          rekomendasi tanaman hias indoor.
        </p>
        <Link to="/register" className="btn-secondary mt-3 w-full py-2.5">
          <UserPlus className="h-4 w-4" /> Daftar sebagai Pelanggan
        </Link>
      </div>

      <p className="mt-6 text-center text-[11px] text-slate-400">
        © 2026 Panambas · <Link to="/" className="hover:text-leaf-700">Tentang sistem</Link>
      </p>
    </AuthLayout>
  );
}

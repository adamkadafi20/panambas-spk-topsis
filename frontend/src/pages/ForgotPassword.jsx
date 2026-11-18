import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AuthLayout from '../components/auth/AuthLayout';

const STEPS = ['Email', 'Kode OTP', 'Password baru'];

function passwordIssue(value) {
  if (value.length < 8) return 'Password minimal 8 karakter.';
  if (value.length > 72) return 'Password maksimal 72 karakter.';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Password harus mengandung huruf dan angka.';
  }
  return '';
}

export default function ForgotPassword() {
  const { applySession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [expiresInMinutes, setExpiresInMinutes] = useState(10);

  useEffect(() => {
    document.title = 'Lupa Password · Panambas';
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => setCooldown((value) => (value > 0 ? value - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);

  const requestOtp = async (event) => {
    event?.preventDefault?.();
    setServerError('');
    const next = {};
    if (!normalizedEmail) next.email = 'Email wajib diisi.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) next.email = 'Masukkan alamat email yang valid.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      const data = await api.forgotPassword(normalizedEmail);
      setEmail(normalizedEmail);
      setExpiresInMinutes(data.expiresInMinutes || 10);
      setCooldown(data.cooldownSeconds || 60);
      setStep(1);
      setOtp('');
      toast.success('Jika email terdaftar, kode OTP telah dikirim. Periksa kotak masuk dan folder spam.');
    } catch (error) {
      setServerError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const verify = async (event) => {
    event.preventDefault();
    setServerError('');
    if (!/^\d{6}$/.test(otp.trim())) {
      setErrors({ otp: 'Masukkan 6 digit kode OTP.' });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const data = await api.verifyOtp(normalizedEmail, otp.trim());
      setResetToken(data.resetToken);
      setExpiresInMinutes(data.expiresInMinutes || 15);
      setStep(2);
      toast.success('Kode OTP terverifikasi. Silakan buat password baru.');
    } catch (error) {
      setServerError(error.message);
      setOtp('');
    } finally {
      setLoading(false);
    }
  };

  const reset = async (event) => {
    event.preventDefault();
    setServerError('');
    const next = {};
    const issue = passwordIssue(form.password);
    if (issue) next.password = issue;
    if (!form.confirmPassword) next.confirmPassword = 'Konfirmasi password wajib diisi.';
    else if (form.password !== form.confirmPassword) next.confirmPassword = 'Konfirmasi password tidak sama.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      const data = await api.resetPassword({
        resetToken,
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      applySession({ token: data.token, user: data.user });
      toast.success(data.message || 'Password berhasil diubah.');
      navigate(data.user.role === 'admin' ? '/admin' : '/app', { replace: true });
    } catch (error) {
      setServerError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-leaf-600">Pemulihan akun</p>
        <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">Lupa password?</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Masukkan email akun Panambas Anda. Kami akan mengirim kode OTP 6 digit untuk membuat password baru.
        </p>
      </div>

      <ol className="mt-6 flex items-center gap-1.5" aria-label="Langkah reset password">
        {STEPS.map((label, index) => (
          <li key={label} className="flex flex-1 items-center gap-1.5">
            <span
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                index < step
                  ? 'bg-leaf-600 text-white'
                  : index === step
                    ? 'bg-ink-900 text-leaf-300'
                    : 'bg-slate-100 text-slate-400'
              }`}
            >
              {index < step ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
            </span>
            <span className={`truncate text-[10px] font-semibold ${index <= step ? 'text-ink-800' : 'text-slate-400'}`}>{label}</span>
            {index < STEPS.length - 1 ? <span className={`h-px flex-1 ${index < step ? 'bg-leaf-400' : 'bg-slate-200'}`} /> : null}
          </li>
        ))}
      </ol>

      {serverError ? (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700" role="alert">
          {serverError}
        </div>
      ) : null}

      {step === 0 ? (
        <form onSubmit={requestOtp} className="mt-5 space-y-4" noValidate>
          <div>
            <label className="label" htmlFor="reset-email">Email akun</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setErrors((current) => ({ ...current, email: undefined }));
                  setServerError('');
                }}
                className={`input pl-10 ${errors.email ? 'input-error' : ''}`}
                placeholder="nama@email.com"
              />
            </div>
            {errors.email ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.email}</p> : null}
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailCheck className="h-4 w-4" />}
            {loading ? 'Mengirim kode...' : 'Kirim kode OTP'}
          </button>
        </form>
      ) : null}

      {step === 1 ? (
        <form onSubmit={verify} className="mt-5 space-y-4" noValidate>
          <div className="flex items-start gap-2.5 rounded-xl border border-leaf-200 bg-leaf-50 px-3.5 py-3 text-xs leading-relaxed text-leaf-800">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" />
            <span>
              Kode dikirim ke <strong>{email}</strong> jika email tersebut terdaftar. Kode berlaku {expiresInMinutes} menit
              dan hanya dapat dipakai satu kali.
            </span>
          </div>

          <div>
            <label className="label" htmlFor="otp">Kode OTP 6 digit</label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(event) => {
                  setOtp(event.target.value.replace(/\D/g, '').slice(0, 6));
                  setErrors({});
                  setServerError('');
                }}
                className={`input pl-10 text-center text-lg font-bold tracking-[0.5em] ${errors.otp ? 'input-error' : ''}`}
                placeholder="000000"
                aria-describedby="otp-hint"
              />
            </div>
            {errors.otp ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.otp}</p> : null}
            <p id="otp-hint" className="mt-1 text-xs text-slate-400">
              Tidak menerima email? Periksa folder spam, lalu minta kode baru setelah jeda 60 detik.
            </p>
          </div>

          <div className="flex gap-2">
            <button type="button" className="btn-secondary flex-1 py-3" onClick={() => setStep(0)} disabled={loading}>
              <ArrowLeft className="h-4 w-4" /> Ganti email
            </button>
            <button type="submit" className="btn-primary flex-1 py-3" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {loading ? 'Memeriksa...' : 'Verifikasi OTP'}
            </button>
          </div>

          <button
            type="button"
            onClick={requestOtp}
            disabled={loading || cooldown > 0}
            className="w-full text-center text-xs font-semibold text-leaf-700 hover:text-leaf-800 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            {cooldown > 0 ? `Kirim ulang kode dalam ${cooldown} detik` : 'Kirim ulang kode OTP'}
          </button>
        </form>
      ) : null}

      {step === 2 ? (
        <form onSubmit={reset} className="mt-5 space-y-4" noValidate>
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-xs leading-relaxed text-sky-800">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            <span>OTP terverifikasi. Buat password baru yang kuat. Tautan reset ini berlaku {expiresInMinutes} menit dan hanya untuk satu kali penggunaan.</span>
          </div>

          <div>
            <label className="label" htmlFor="new-password">Password baru</label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.password}
                onChange={(event) => {
                  setForm((current) => ({ ...current, password: event.target.value }));
                  setErrors((current) => ({ ...current, password: undefined }));
                  setServerError('');
                }}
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
            {errors.password ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.password}</p> : null}
            <p className="mt-1 text-xs text-slate-400">Wajib mengandung huruf dan angka, minimal 8 karakter.</p>
          </div>

          <div>
            <label className="label" htmlFor="confirm-password">Konfirmasi password baru</label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={(event) => {
                  setForm((current) => ({ ...current, confirmPassword: event.target.value }));
                  setErrors((current) => ({ ...current, confirmPassword: undefined }));
                  setServerError('');
                }}
                className={`input pl-10 ${errors.confirmPassword ? 'input-error' : ''}`}
                placeholder="Ulangi password baru"
              />
            </div>
            {errors.confirmPassword ? <p className="mt-1 text-xs font-medium text-rose-600">{errors.confirmPassword}</p> : null}
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            {loading ? 'Menyimpan password...' : 'Simpan password baru'}
          </button>
        </form>
      ) : null}

      <p className="mt-6 text-center text-xs text-slate-500">
        Ingat password Anda?{' '}
        <Link to="/login" className="font-semibold text-leaf-700 hover:text-leaf-800">Kembali ke halaman masuk</Link>
      </p>
      <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
        <ShieldCheck className="h-3 w-3" /> Kode OTP tidak pernah ditampilkan pada respons API.
      </p>
    </AuthLayout>
  );
}

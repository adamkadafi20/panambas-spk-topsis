import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home, Leaf, SearchX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function NotFound() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const home = !user ? '/login' : user.role === 'admin' ? '/admin' : '/app';

  return (
    <div className="grid min-h-screen place-items-center bg-surface px-4 py-12">
      <div className="w-full max-w-lg text-center">
        <div className="mx-auto flex items-center justify-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink-950">
            <Leaf className="h-6 w-6 text-leaf-400" />
          </span>
          <div className="text-left">
            <p className="font-display text-lg font-bold leading-none text-ink-900">Panambas</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-leaf-600">Plant Decision Lab</p>
          </div>
        </div>

        <div className="card mt-8 p-8">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-leaf-50 text-leaf-600">
            <SearchX className="h-8 w-8" />
          </span>
          <p className="mt-5 font-display text-6xl font-bold tracking-tight text-ink-900">404</p>
          <h1 className="mt-2 font-display text-xl font-semibold text-ink-900">Halaman tidak ditemukan</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
            Tautan yang Anda buka mungkin salah atau halaman sudah dipindahkan. Kembali ke halaman utama untuk melanjutkan.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Kembali
            </button>
            <Link to={home} className="btn-primary">
              <Home className="h-4 w-4" /> Halaman utama
            </Link>
          </div>

          <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <Compass className="h-3.5 w-3.5" />
            Gunakan menu navigasi di samping untuk menjelajah aplikasi.
          </div>
        </div>
      </div>
    </div>
  );
}

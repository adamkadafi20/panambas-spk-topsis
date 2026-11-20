import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChartNoAxesCombined,
  ChevronRight,
  GitCompareArrows,
  Heart,
  History,
  Home,
  LayoutDashboard,
  LayoutGrid,
  Leaf,
  LogOut,
  Menu,
  Sparkles,
  SlidersHorizontal,
  Table2,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Avatar } from '../ui';
import { cx } from '../ui';
import CustomerFooter from './CustomerFooter';

const CUSTOMER_NAV = [
  { to: '/app', label: 'Beranda', icon: Home, end: true },
  { to: '/app/katalog', label: 'Katalog Tanaman', icon: LayoutGrid },
  { to: '/app/konsultasi', label: 'Konsultasi', icon: Sparkles },
  { to: '/app/riwayat', label: 'Riwayat', icon: History },
  { to: '/app/favorit', label: 'Favorit', icon: Heart },
  { to: '/app/panduan', label: 'Panduan Perawatan', icon: BookOpen },
  { to: '/app/perbandingan', label: 'Perbandingan', icon: GitCompareArrows },
  { to: '/app/profil', label: 'Profil', icon: UserRound },
];

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/tanaman', label: 'Data Tanaman', icon: Leaf },
  { to: '/admin/kriteria', label: 'Kriteria & Bobot', icon: SlidersHorizontal },
  { to: '/admin/matriks', label: 'Matriks Keputusan', icon: Table2 },
  { to: '/admin/analitik', label: 'Analitik & Laporan', icon: ChartNoAxesCombined },
  { to: '/admin/profil', label: 'Profil', icon: UserRound },
];

const TITLES = [
  ['/app/katalog/', 'Detail Tanaman'],
  ['/app/katalog', 'Katalog Tanaman'],
  ['/app/konsultasi', 'Konsultasi Preferensi'],
  ['/app/hasil/', 'Hasil Rekomendasi'],
  ['/app/riwayat/', 'Detail Riwayat'],
  ['/app/riwayat', 'Riwayat Rekomendasi'],
  ['/app/favorit', 'Favorit Tanaman'],
  ['/app/panduan', 'Panduan Perawatan'],
  ['/app/perbandingan', 'Perbandingan Tanaman'],
  ['/app/profil', 'Profil Saya'],
  ['/app', 'Beranda'],
  ['/admin/tanaman', 'Manajemen Data Tanaman'],
  ['/admin/kriteria', 'Kriteria & Bobot'],
  ['/admin/matriks', 'Matriks Keputusan'],
  ['/admin/analitik', 'Analitik & Laporan'],
  ['/admin/profil', 'Profil Admin'],
  ['/admin', 'Dashboard Admin'],
];

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span className="relative grid h-11 w-11 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-leaf-400 to-leaf-700 shadow-glow">
        <Leaf className="h-6 w-6 text-white" strokeWidth={2.2} />
      </span>
      <div>
        <p className="font-display text-lg font-bold leading-none tracking-tight text-white">Panambas</p>
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-leaf-300/80">Plant Decision Lab</p>
      </div>
    </div>
  );
}

export default function DashboardLayout({ area = 'customer' }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isCustomer = area !== 'admin';
  const nav = area === 'admin' ? ADMIN_NAV : CUSTOMER_NAV;
  const title = TITLES.find(([prefix]) => location.pathname.startsWith(prefix))?.[1] || 'Panambas';

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-ink-950 text-white">
      <div className="flex items-center justify-between px-5 pb-5 pt-6">
        <Brand />
        <button type="button" className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 lg:hidden" onClick={() => setMobileOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mx-4 mb-5 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
        <span className="h-2 w-2 rounded-full bg-leaf-400 shadow-[0_0_10px_rgba(74,222,128,0.9)]" />
        <p className="text-[11px] font-medium text-white/60">
          {area === 'admin' ? 'Mode Administrator' : 'Area Pelanggan'}
        </p>
        <span className="ml-auto rounded-md bg-leaf-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-leaf-300">
          TOPSIS
        </span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/35">Menu Utama</p>
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cx(
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition',
                isActive
                  ? 'bg-leaf-500/15 text-white shadow-[inset_0_0_0_1px_rgba(74,222,128,0.18)]'
                  : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
              )
            }
          >
            {({ isActive }) => (
              <>
                <item.icon className={cx('h-[18px] w-[18px]', isActive ? 'text-leaf-300' : 'text-white/45 group-hover:text-leaf-300')} />
                <span className="flex-1">{item.label}</span>
                {isActive ? <ChevronRight className="h-3.5 w-3.5 text-leaf-400" /> : null}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mx-3 mb-3 rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-transparent p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-leaf-300">
          {area === 'admin' ? 'Tip Admin' : 'Butuh rekomendasi?'}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-white/55">
          {area === 'admin'
            ? 'Pastikan total bobot kriteria selalu 100% agar konsultasi pelanggan dapat diproses.'
            : 'Jawab 4 langkah singkat dan dapatkan ranking tanaman yang paling sesuai dengan ruanganmu.'}
        </p>
        <NavLink
          to={area === 'admin' ? '/admin/kriteria' : '/app/konsultasi'}
          className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-leaf-300 hover:text-leaf-200"
        >
          {area === 'admin' ? 'Atur bobot' : 'Mulai konsultasi'} <ChevronRight className="h-3.5 w-3.5" />
        </NavLink>
      </div>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <Avatar name={user?.name} src={user?.avatar} size="md" className="bg-leaf-500/20 text-leaf-200" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
            <p className="truncate text-[11px] text-white/45">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            className="rounded-lg p-2 text-white/45 transition hover:bg-rose-500/15 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={cx('min-h-screen bg-surface', isCustomer && 'flex flex-col')}>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative h-full w-[280px] max-w-[84vw] shadow-2xl">{sidebar}</aside>
        </div>
      ) : null}

      <div className={cx('lg:pl-[264px]', isCustomer && 'flex flex-1 flex-col')}>
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-surface/85 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                {area === 'admin' ? 'Admin Workspace' : 'Pelanggan Workspace'}
              </p>
              <h2 className="truncate font-display text-sm font-semibold text-ink-900 sm:text-base">{title}</h2>
            </div>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="badge bg-white text-slate-600 ring-1 ring-slate-200">
                <span className="h-1.5 w-1.5 rounded-full bg-leaf-500" />
                Sistem aktif
              </span>
              <span className={cx('badge', area === 'admin' ? 'bg-ink-900 text-leaf-300' : 'bg-leaf-100 text-leaf-800')}>
                {area === 'admin' ? 'Admin' : 'Pelanggan'}
              </span>
            </div>
            <NavLink to={area === 'admin' ? '/admin/profil' : '/app/profil'} className="ml-1 flex items-center gap-2 rounded-xl p-1.5 hover:bg-white">
              <Avatar name={user?.name} src={user?.avatar} size="sm" />
              <span className="hidden max-w-[140px] truncate text-xs font-semibold text-ink-800 md:block">{user?.name}</span>
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>

        {isCustomer ? (
          <div className="mx-auto mt-auto w-full max-w-[1500px] px-4 pb-6 sm:px-6 lg:px-8">
            <CustomerFooter />
          </div>
        ) : (
          <footer className="mx-auto flex w-full max-w-[1500px] flex-col items-center justify-between gap-2 px-4 pb-6 text-[11px] text-slate-400 sm:flex-row sm:px-6 lg:px-8">
            <p>© 2026 Panambas · Sistem Pendukung Keputusan Tanaman Hias Indoor</p>
            <p>Metode TOPSIS · React + Express + MySQL</p>
          </footer>
        )}
      </div>
    </div>
  );
}

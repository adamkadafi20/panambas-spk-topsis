import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileChartColumn,
  Leaf,
  Loader2,
  PawPrint,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../lib/api';
import { Badge, Loading, PageHeader, StatCard } from '../../components/ui';
import { formatDate, percent } from '../../lib/format';

const PIE_COLORS = ['#16a34a', '#4ade80', '#86efac', '#fbbf24', '#a78bfa', '#94a3b8'];

function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-soft">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-ink-900">{payload[0].value}{suffix}</p>
    </div>
  );
}

const QUICK_ACTIONS = [
  { to: '/admin/tanaman', label: 'Tambah tanaman', description: 'Kelola katalog & atribut', icon: Plus },
  { to: '/admin/kriteria', label: 'Atur bobot', description: 'Pastikan total 100%', icon: SlidersHorizontal },
  { to: '/admin/matriks', label: 'Matriks keputusan', description: 'Skor 1–5 per kriteria', icon: Table2 },
  { to: '/admin/analitik', label: 'Lihat laporan', description: 'Ekspor data konsultasi', icon: FileChartColumn },
];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [criteria, setCriteria] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Dashboard Admin · Panambas';
    Promise.all([api.get('/analytics/summary'), api.get('/criteria')])
      .then(([summary, criteriaData]) => {
        setData(summary);
        setCriteria(criteriaData);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading label="Menyiapkan dashboard admin..." />;
  if (!data) return <p className="text-sm text-slate-500">Dashboard tidak dapat dimuat.</p>;

  const { stats, trend, topPlants, distribution, scoreBuckets, recentActivity, recentConsultations } = data;
  const weightValid = Math.abs(Number(criteria?.totalWeight || 0) - 100) < 0.01;

  return (
    <div>
      <PageHeader
        eyebrow="Control center"
        title="Dashboard Admin"
        description="Ringkasan data master, aktivitas pelanggan, dan performa rekomendasi TOPSIS Panambas."
        actions={
          <>
            <Link to="/admin/tanaman" className="btn-secondary"><Leaf className="h-4 w-4" /> Kelola tanaman</Link>
            <Link to="/admin/analitik" className="btn-primary"><BarChart3 className="h-4 w-4" /> Analitik</Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Leaf} label="Data tanaman" value={stats.plants} hint="alternatif aktif" />
        <StatCard icon={SlidersHorizontal} label="Kriteria & bobot" value={stats.criteria} hint={`total ${criteria?.totalWeight ?? 0}%`} tone="violet" />
        <StatCard icon={Users} label="Pelanggan" value={stats.customers} hint="akun terdaftar" tone="sky" />
        <StatCard icon={Sparkles} label="Konsultasi" value={stats.consultations} hint={`${stats.recommendations} baris rekomendasi`} tone="amber" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_0.6fr]">
        <div className="card p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Tren konsultasi</h2>
              <p className="text-xs text-slate-500">Jumlah konsultasi pelanggan dalam 6 bulan terakhir.</p>
            </div>
            <Badge tone="leaf" icon={TrendingUp}>{trend.reduce((sum, item) => sum + item.total, 0)} total</Badge>
          </div>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip suffix=" konsultasi" />} />
                <Area type="monotone" dataKey="total" stroke="#16a34a" strokeWidth={2.5} fill="url(#trendFill)" dot={{ r: 3, fill: '#16a34a' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-display text-base font-semibold text-ink-900">Kesehatan sistem</h2>
          <p className="text-xs text-slate-500">Status komponen inti SPK.</p>
          <div className="mt-4 space-y-3">
            <div className="flex items-start gap-3 rounded-xl border border-slate-100 p-3">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${weightValid ? 'bg-leaf-50 text-leaf-700' : 'bg-amber-50 text-amber-600'}`}>
                {weightValid ? <CheckCircle2 className="h-4 w-4" /> : <Activity className="h-4 w-4" />}
              </span>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-ink-800">Bobot kriteria</p>
                  <span className={`text-xs font-bold ${weightValid ? 'text-leaf-700' : 'text-amber-600'}`}>{criteria?.totalWeight}%</span>
                </div>
                <p className="mt-0.5 text-[10px] text-slate-400">{weightValid ? 'Valid — konsultasi dapat diproses' : 'Tidak valid — perbaiki sebelum konsultasi'}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${weightValid ? 'bg-leaf-500' : 'bg-amber-400'}`} style={{ width: `${Math.min(100, Number(criteria?.totalWeight || 0))}%` }} />
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-100 p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600"><Users className="h-4 w-4" /></span>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-ink-800">Data pelanggan</p>
                  <Badge tone="leaf">Aktif</Badge>
                </div>
                <p className="mt-0.5 text-[10px] text-slate-400">{stats.customers} akun, {stats.favorites} favorit tersimpan</p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-100 p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-600"><Target className="h-4 w-4" /></span>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-ink-800">Kualitas rekomendasi</p>
                  <span className="text-xs font-bold text-leaf-700">{percent(stats.avgPreference, 1)}</span>
                </div>
                <p className="mt-0.5 text-[10px] text-slate-400">Rata-rata nilai preferensi peringkat #1</p>
              </div>
            </div>
          </div>
          <Link to="/admin/kriteria" className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-leaf-700 hover:underline">
            Periksa kriteria <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Tanaman paling direkomendasikan</h2>
              <p className="text-xs text-slate-500">Berdasarkan kemunculan pada 3 peringkat teratas.</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-50 text-leaf-700"><Leaf className="h-4 w-4" /></span>
          </div>
          {topPlants.length ? (
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topPlants} layout="vertical" margin={{ top: 0, right: 10, bottom: 0, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip suffix=" kemunculan" />} />
                  <Bar dataKey="total" fill="#4ade80" radius={[0, 6, 6, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="py-10 text-center text-xs text-slate-400">Belum ada data rekomendasi.</p>}
        </div>

        <div className="card p-5">
          <div className="mb-2 flex items-start justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Distribusi peringkat #1</h2>
              <p className="text-xs text-slate-500">Tanaman yang paling sering menempati posisi teratas.</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600"><Target className="h-4 w-4" /></span>
          </div>
          {distribution.length ? (
            <div className="grid items-center gap-3 sm:grid-cols-[0.9fr_1.1fr]">
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={distribution} dataKey="total" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3} stroke="none">
                      {distribution.map((entry, index) => <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip suffix=" konsultasi" />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">
                {distribution.map((item, index) => (
                  <div key={item.name} className="flex items-center gap-2 text-[11px]">
                    <span className="h-2 w-2 rounded-full" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} />
                    <span className="flex-1 truncate text-slate-600">{item.name}</span>
                    <span className="font-bold text-ink-800">{item.total}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : <p className="py-10 text-center text-xs text-slate-400">Belum ada distribusi.</p>}
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Konsultasi terbaru</h2>
              <p className="text-xs text-slate-500">Aktivitas pelanggan terakhir.</p>
            </div>
            <Link to="/admin/analitik" className="text-[11px] font-bold text-leaf-700 hover:underline">Lihat semua</Link>
          </div>
          <div className="space-y-2">
            {recentConsultations.map((item) => (
              <div key={item.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-leaf-50 text-leaf-700"><ClipboardList className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-ink-900">{item.userName}</p>
                  <p className="truncate text-[10px] text-slate-400">{item.topPlant || '-'} · {formatDate(item.createdAt, true)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-leaf-700">{percent(item.topScore, 1)}</p>
                  <p className="text-[9px] text-slate-400">skor #1</p>
                </div>
              </div>
            ))}
            {!recentConsultations.length ? <p className="py-8 text-center text-xs text-slate-400">Belum ada konsultasi.</p> : null}
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Aktivitas terbaru</h2>
              <p className="text-xs text-slate-500">Log perubahan dan interaksi pengguna.</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-50 text-slate-500"><Activity className="h-4 w-4" /></span>
          </div>
          <div className="space-y-3">
            {recentActivity.map((item, index) => (
              <div key={item.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="mt-1 h-2 w-2 rounded-full bg-leaf-500" />
                  {index < recentActivity.length - 1 ? <span className="mt-1 w-px flex-1 bg-slate-200" /> : null}
                </div>
                <div className="pb-1">
                  <p className="text-xs leading-snug text-slate-600">{item.message}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">{formatDate(item.createdAt, true)}</p>
                </div>
              </div>
            ))}
            {!recentActivity.length ? <p className="py-8 text-center text-xs text-slate-400">Belum ada aktivitas.</p> : null}
          </div>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-ink-900">Aksi cepat</h2>
          <span className="text-[11px] text-slate-400">Kelola data master Panambas</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {QUICK_ACTIONS.map((action) => (
            <Link key={action.to} to={action.to} className="card card-hover group flex items-center gap-3 p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-900 text-leaf-300 transition group-hover:bg-leaf-600 group-hover:text-white">
                <action.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-ink-900">{action.label}</p>
                <p className="text-[10px] text-slate-400">{action.description}</p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-leaf-600" />
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-2xl border border-leaf-100 bg-leaf-50/60 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-leaf-700"><PawPrint className="h-5 w-5" /></span>
          <div>
            <p className="text-sm font-semibold text-ink-900">Filter keamanan hewan aktif</p>
            <p className="text-xs text-slate-500">{stats.plants} tanaman terdaftar · pastikan atribut pet-safe selalu diperbarui.</p>
          </div>
        </div>
        <Link to="/admin/tanaman" className="btn-secondary shrink-0">Periksa data <ArrowRight className="h-4 w-4" /></Link>
      </div>
    </div>
  );
}

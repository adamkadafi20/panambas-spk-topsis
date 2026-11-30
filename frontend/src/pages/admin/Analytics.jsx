import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Download,
  Eye,
  FileChartColumn,
  Filter,
  Leaf,
  Loader2,
  PawPrint,
  Search,
  Sparkles,
  Target,
  Trash2,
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
import { useToast } from '../../context/ToastContext';
import { Badge, ConfirmDialog, EmptyState, Loading, PageHeader, Pagination, StatCard, cx } from '../../components/ui';
import { formatDate, monthsAgoISO, percent, todayISO } from '../../lib/format';
import {
  AREA_LABELS,
  EXPERIENCE_LABELS,
  HUMIDITY_LABELS,
  LIGHT_LABELS,
  WATER_LABELS,
} from '../../lib/constants';

const PIE_COLORS = ['#16a34a', '#4ade80', '#86efac', '#fbbf24', '#a78bfa', '#94a3b8'];
const PAGE_SIZE = 8;

function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-soft">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-ink-900">{payload[0].value}{suffix}</p>
    </div>
  );
}

export default function Analytics() {
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [filters, setFilters] = useState({ from: monthsAgoISO(5), to: todayISO() });
  const [applied, setApplied] = useState({ from: monthsAgoISO(5), to: todayISO() });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const deleteInFlight = useRef(false);

  const loadOverview = async ({ initial = false } = {}) => {
    if (initial) setLoading(true);
    else setReportsLoading(true);
    try {
      const params = new URLSearchParams();
      if (applied.from) params.set('from', applied.from);
      if (applied.to) params.set('to', applied.to);
      const [summaryData, reportData] = await Promise.all([
        api.get('/analytics/summary'),
        api.get(`/analytics/reports?${params.toString()}`),
      ]);
      setSummary(summaryData);
      setReports(reportData.reports);
      if (!initial) setPage(1);
    } catch (error) {
      toast.error(error.message);
    } finally {
      if (initial) setLoading(false);
      else setReportsLoading(false);
    }
  };

  const loadReports = async (range) => {
    setReportsLoading(true);
    try {
      const params = new URLSearchParams();
      if (range.from) params.set('from', range.from);
      if (range.to) params.set('to', range.to);
      const data = await api.get(`/analytics/reports?${params.toString()}`);
      setReports(data.reports);
      setPage(1);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setReportsLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Analitik & Laporan · Panambas';
    loadOverview({ initial: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyFilter = (event) => {
    event.preventDefault();
    if (filters.from && filters.to && filters.from > filters.to) {
      toast.error('Tanggal awal tidak boleh setelah tanggal akhir.');
      return;
    }
    setApplied(filters);
    loadReports(filters);
  };

  const resetFilter = () => {
    const range = { from: monthsAgoISO(5), to: todayISO() };
    setFilters(range);
    setApplied(range);
    loadReports(range);
  };

  const filteredReports = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return reports;
    return reports.filter((item) => `${item.userName} ${item.userEmail} ${item.topPlant || ''}`.toLowerCase().includes(term));
  }, [reports, search]);

  const totalPages = Math.max(1, Math.ceil(filteredReports.length / PAGE_SIZE));
  const paged = filteredReports.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const periodStats = useMemo(() => {
    if (!reports.length) return { total: 0, avg: 0, eligible: 0, customers: 0 };
    const avg = reports.reduce((sum, item) => sum + Number(item.topScore || 0), 0) / reports.length;
    return {
      total: reports.length,
      avg,
      eligible: reports.reduce((sum, item) => sum + Number(item.eligibleCount || 0), 0),
      customers: new Set(reports.map((item) => item.userEmail)).size,
    };
  }, [reports]);

  const exportCsv = () => {
    if (!filteredReports.length) {
      toast.error('Tidak ada data untuk diekspor.');
      return;
    }
    const header = ['ID', 'Tanggal', 'Pelanggan', 'Email', 'Anggaran', 'Cahaya', 'Suhu', 'Kelembapan', 'Area', 'Penyiraman', 'Pengalaman', 'Hewan', 'Tanaman Teratas', 'Skor', 'Eligible', 'Dikecualikan'];
    const rows = filteredReports.map((item) => [
      item.id,
      formatDate(item.createdAt, true),
      item.userName,
      item.userEmail,
      item.budget,
      LIGHT_LABELS[item.light],
      item.temperature,
      HUMIDITY_LABELS[item.humidity],
      AREA_LABELS[item.area],
      WATER_LABELS[item.water],
      EXPERIENCE_LABELS[item.experience],
      item.petOwner ? 'Ya' : 'Tidak',
      item.topPlant || '-',
      percent(item.topScore, 2),
      item.eligibleCount,
      item.excludedCount,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-panambas-${applied.from}-${applied.to}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Laporan CSV berhasil dibuat.');
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleteInFlight.current) return;
    deleteInFlight.current = true;
    setDeleting(true);
    const target = deleteTarget;
    try {
      await api.del(`/consultations/${target.id}`);
      setReports((current) => current.filter((item) => item.id !== target.id));
      setDeleteTarget(null);
      toast.success('Riwayat konsultasi dan rekomendasi terkait dihapus permanen.');
      await loadOverview();
    } catch (error) {
      setDeleteTarget(null);
      toast.error(error.message || 'Riwayat konsultasi gagal dihapus.');
      if (error.status === 404) await loadOverview();
    } finally {
      deleteInFlight.current = false;
      setDeleting(false);
    }
  };

  if (loading) return <Loading label="Menyiapkan analitik..." />;
  if (!summary) return <p className="text-sm text-slate-500">Analitik tidak dapat dimuat.</p>;

  const bucketData = [
    { label: 'Sangat sesuai', total: Number(summary.scoreBuckets.sangatSesuai || 0) },
    { label: 'Sesuai', total: Number(summary.scoreBuckets.sesuai || 0) },
    { label: 'Cukup sesuai', total: Number(summary.scoreBuckets.cukup || 0) },
    { label: 'Kurang sesuai', total: Number(summary.scoreBuckets.kurang || 0) },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Business intelligence"
        title="Analitik & Laporan"
        description="Pantau tren konsultasi, distribusi hasil rekomendasi, dan performa tanaman sepanjang periode."
        actions={
          <button type="button" onClick={exportCsv} className="btn-primary">
            <Download className="h-4 w-4" /> Ekspor CSV
          </button>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Sparkles} label="Konsultasi periode" value={periodStats.total} hint={`${applied.from} s/d ${applied.to}`} />
        <StatCard icon={TrendingUp} label="Rata-rata skor #1" value={percent(periodStats.avg, 1)} hint="nilai preferensi TOPSIS" tone="dark" />
        <StatCard icon={Target} label="Rekomendasi eligible" value={periodStats.eligible} hint="akumulasi alternatif lolos filter" tone="violet" />
        <StatCard icon={Users} label="Pelanggan unik" value={periodStats.customers} hint="pada periode terpilih" tone="sky" />
      </div>

      <div className="card mb-5 p-4 sm:p-5">
        <form onSubmit={applyFilter} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-50"><Filter className="h-4 w-4" /></span>
            Filter periode laporan
          </div>
          <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <div>
              <label className="label">Dari tanggal</label>
              <input type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} className="input py-2 text-xs" />
            </div>
            <div>
              <label className="label">Sampai tanggal</label>
              <input type="date" value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} className="input py-2 text-xs" />
            </div>
            <div className="flex items-end gap-2">
              <button type="submit" className="btn-primary btn-sm h-[38px]" disabled={reportsLoading}>
                {reportsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                Terapkan
              </button>
              <button type="button" onClick={resetFilter} className="btn-secondary btn-sm h-[38px]">Reset</button>
            </div>
          </div>
        </form>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="card p-5">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Tren konsultasi 6 bulan</h2>
              <p className="text-xs text-slate-500">Jumlah konsultasi yang diproses pelanggan.</p>
            </div>
            <Badge tone="leaf" icon={CalendarDays}>{summary.trend.reduce((sum, item) => sum + item.total, 0)} total</Badge>
          </div>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.trend} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="analyticTrend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip suffix=" konsultasi" />} />
                <Area type="monotone" dataKey="total" stroke="#16a34a" strokeWidth={2.5} fill="url(#analyticTrend)" dot={{ r: 3, fill: '#16a34a' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-3">
            <h2 className="font-display text-base font-semibold text-ink-900">Kualitas hasil</h2>
            <p className="text-xs text-slate-500">Distribusi nilai preferensi peringkat #1.</p>
          </div>
          <div className="h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={bucketData} dataKey="total" nameKey="label" innerRadius={45} outerRadius={72} paddingAngle={3} stroke="none">
                  {bucketData.map((entry, index) => <Cell key={entry.label} fill={['#16a34a', '#4ade80', '#fbbf24', '#f87171'][index]} />)}
                </Pie>
                <Tooltip content={<ChartTooltip suffix=" konsultasi" />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {bucketData.map((item, index) => (
              <div key={item.label} className="flex items-center gap-1.5 text-[10px] text-slate-500">
                <span className="h-2 w-2 rounded-full" style={{ background: ['#16a34a', '#4ade80', '#fbbf24', '#f87171'][index] }} />
                <span className="flex-1">{item.label}</span>
                <span className="font-bold text-ink-800">{item.total}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Tanaman paling direkomendasikan</h2>
              <p className="text-xs text-slate-500">Kemunculan pada 3 peringkat teratas sepanjang waktu.</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-50 text-leaf-700"><Leaf className="h-4 w-4" /></span>
          </div>
          {summary.topPlants.length ? (
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.topPlants} layout="vertical" margin={{ top: 0, right: 10, bottom: 0, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip suffix=" kemunculan" />} />
                  <Bar dataKey="total" fill="#4ade80" radius={[0, 6, 6, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="py-10 text-center text-xs text-slate-400">Belum ada data.</p>}
        </div>

        <div className="card p-5">
          <div className="mb-3 flex items-start justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Distribusi peringkat #1</h2>
              <p className="text-xs text-slate-500">Proporsi tanaman pada posisi teratas.</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600"><Target className="h-4 w-4" /></span>
          </div>
          {summary.distribution.length ? (
            <div className="grid items-center gap-2 sm:grid-cols-[0.8fr_1.2fr]">
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={summary.distribution} dataKey="total" nameKey="name" innerRadius={42} outerRadius={72} paddingAngle={3} stroke="none">
                      {summary.distribution.map((entry, index) => <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip suffix=" kali" />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">
                {summary.distribution.map((item, index) => (
                  <div key={item.name} className="flex items-center gap-2 text-[11px]">
                    <span className="h-2 w-2 rounded-full" style={{ background: PIE_COLORS[index % PIE_COLORS.length] }} />
                    <span className="flex-1 truncate text-slate-600">{item.name}</span>
                    <span className="font-bold text-ink-800">{item.total}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : <p className="py-10 text-center text-xs text-slate-400">Belum ada data.</p>}
        </div>
      </div>

      <div className="card mt-5 overflow-hidden">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-sm font-semibold text-ink-900">Tabel laporan rekomendasi</h2>
            <p className="text-[11px] text-slate-400">{filteredReports.length} konsultasi · periode {applied.from} s/d {applied.to}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Cari pelanggan / tanaman..." className="input py-2 pl-9 text-xs sm:w-60" />
            </div>
            <button type="button" onClick={exportCsv} className="btn-secondary btn-sm">
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
        </div>

        {reportsLoading ? (
          <div className="p-10"><Loading label="Memuat laporan..." /></div>
        ) : paged.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="table-modern min-w-[1180px]">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Pelanggan</th>
                    <th>Preferensi</th>
                    <th>Hewan</th>
                    <th>Rekomendasi teratas</th>
                    <th>Skor</th>
                    <th>Alternatif</th>
                    <th className="text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((item) => (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap">
                        <p className="text-xs font-semibold text-ink-800">{formatDate(item.createdAt)}</p>
                        <p className="text-[10px] text-slate-400">{formatDate(item.createdAt, true)}</p>
                      </td>
                      <td>
                        <p className="text-xs font-semibold text-ink-900">{item.userName}</p>
                        <p className="text-[10px] text-slate-400">{item.userEmail}</p>
                      </td>
                      <td>
                        <div className="flex max-w-[250px] flex-wrap gap-1">
                          <Badge tone="slate">{LIGHT_LABELS[item.light]}</Badge>
                          <Badge tone="slate">{item.temperature}°C</Badge>
                          <Badge tone="slate">{AREA_LABELS[item.area]}</Badge>
                          <Badge tone="slate">{WATER_LABELS[item.water]}</Badge>
                        </div>
                      </td>
                      <td>
                        {item.petOwner ? <Badge tone="amber" icon={PawPrint}>Ya</Badge> : <Badge tone="slate">Tidak</Badge>}
                      </td>
                      <td className="text-xs font-semibold text-ink-800">{item.topPlant || '-'}</td>
                      <td><span className={cx('inline-flex rounded-lg px-2 py-1 text-xs font-bold', Number(item.topScore) >= 0.8 ? 'bg-leaf-50 text-leaf-700' : 'bg-amber-50 text-amber-700')}>{percent(item.topScore, 1)}</span></td>
                      <td className="whitespace-nowrap text-xs text-slate-500">
                        {item.eligibleCount} eligible
                        {item.excludedCount ? <span className="block text-[10px] text-amber-600">{item.excludedCount} dikecualikan</span> : null}
                      </td>
                      <td className="text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Link
                            to={`/admin/analitik/${item.id}/detail`}
                            className="btn-secondary btn-sm whitespace-nowrap"
                            aria-label={`Lihat detail laporan ${item.userName}`}
                          >
                            <Eye className="h-3.5 w-3.5" /> Detail
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            disabled={deleting}
                            aria-label={`Hapus laporan konsultasi #${item.id} milik ${item.userName}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 hover:border-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} onChange={setPage} totalItems={filteredReports.length} pageSize={PAGE_SIZE} />
          </>
        ) : (
          <div className="p-5">
            <EmptyState
              icon={FileChartColumn}
              title="Tidak ada laporan pada periode ini"
              description="Ubah rentang tanggal atau reset filter untuk melihat data lainnya."
              action={<button type="button" onClick={resetFilter} className="btn-secondary">Reset filter</button>}
            />
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-[11px] leading-relaxed text-sky-800">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Laporan menampilkan snapshot hasil saat konsultasi diproses. Perubahan data master setelahnya tidak mengubah riwayat lama.
        Ekspor CSV menggunakan pemisah titik koma dan BOM agar kompatibel dengan Excel.
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Hapus riwayat konsultasi?"
        description={deleteTarget
          ? `Riwayat #${deleteTarget.id} milik ${deleteTarget.userName} (${deleteTarget.userEmail}) tanggal ${formatDate(deleteTarget.createdAt, true)} akan dihapus permanen beserta rekomendasi terkait. Tindakan ini tidak dapat dibatalkan.`
          : ''}
        confirmLabel="Ya, Hapus Riwayat"
        loading={deleting}
      />
    </div>
  );
}

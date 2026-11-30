import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Calculator,
  ChevronRight,
  Crown,
  History as HistoryIcon,
  PawPrint,
  Search,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import PlantImage from '../../components/PlantImage';
import { Badge, ConfirmDialog, EmptyState, Loading, PageHeader, Pagination, StatCard } from '../../components/ui';
import { formatDate, percent } from '../../lib/format';
import { LIGHT_LABELS } from '../../lib/constants';

const PAGE_SIZE = 8;

export default function History() {
  const toast = useToast();
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const deleteInFlight = useRef(false);

  const loadHistory = async ({ initial = false } = {}) => {
    if (initial) setLoading(true);
    try {
      const data = await api.get('/consultations');
      setConsultations(data.consultations);
      setLoadError('');
    } catch (error) {
      setLoadError(error.message || 'Riwayat konsultasi tidak dapat dimuat.');
      if (initial) setConsultations([]);
    } finally {
      if (initial) setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Riwayat Rekomendasi · Panambas';
    loadHistory({ initial: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const confirmDelete = async () => {
    if (!deleteTarget || deleteInFlight.current) return;
    deleteInFlight.current = true;
    setDeleting(true);
    const target = deleteTarget;
    try {
      await api.del(`/consultations/${target.id}`);
      setConsultations((current) => current.filter((item) => item.id !== target.id));
      setDeleteTarget(null);
      toast.success('Riwayat konsultasi dan rekomendasi terkait dihapus permanen.');
      await loadHistory();
    } catch (error) {
      setDeleteTarget(null);
      toast.error(error.message || 'Riwayat konsultasi gagal dihapus.');
      if (error.status === 404) await loadHistory();
    } finally {
      deleteInFlight.current = false;
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return consultations;
    return consultations.filter((item) =>
      `${item.topPlant || ''} ${item.notes || ''} ${formatDate(item.createdAt)}`.toLowerCase().includes(term)
    );
  }, [consultations, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const stats = useMemo(() => {
    if (!consultations.length) return null;
    const topScores = consultations.map((item) => Number(item.topScore || 0));
    const avg = topScores.reduce((sum, value) => sum + value, 0) / topScores.length;
    const counts = {};
    consultations.forEach((item) => {
      if (item.topPlant) counts[item.topPlant] = (counts[item.topPlant] || 0) + 1;
    });
    const favorite = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return {
      total: consultations.length,
      avg,
      favorite: favorite ? favorite[0] : '-',
      favoriteCount: favorite ? favorite[1] : 0,
      best: Math.max(...topScores),
    };
  }, [consultations]);

  if (loading) return <Loading label="Memuat riwayat konsultasi..." />;

  return (
    <div>
      <PageHeader
        eyebrow="Jejak keputusan"
        title="Riwayat Rekomendasi"
        description="Semua konsultasi tersimpan di database. Buka kembali detail untuk melihat ranking dan perhitungan TOPSIS saat itu."
        actions={<Link to="/app/konsultasi" className="btn-primary"><Sparkles className="h-4 w-4" /> Konsultasi baru</Link>}
      />

      {loadError ? (
        <div role="alert" className="mb-5 flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 sm:flex-row sm:items-center sm:justify-between">
          <span>{loadError}</span>
          <button type="button" onClick={() => loadHistory()} className="btn-secondary btn-sm w-fit">Coba lagi</button>
        </div>
      ) : null}

      {stats ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={HistoryIcon} label="Total konsultasi" value={stats.total} hint="tersimpan di database" />
          <StatCard icon={TrendingUp} label="Rata-rata skor teratas" value={percent(stats.avg, 1)} hint="nilai preferensi TOPSIS" tone="dark" />
          <StatCard icon={Crown} label="Paling sering direkomendasikan" value={stats.favorite} hint={`${stats.favoriteCount} kali menjadi peringkat 1`} tone="violet" />
          <StatCard icon={Target} label="Skor tertinggi" value={percent(stats.best, 1)} hint="sepanjang riwayat" tone="amber" />
        </div>
      ) : null}

      {consultations.length ? (
        <div className="card overflow-hidden">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink-900">Daftar konsultasi</h2>
              <p className="text-[11px] text-slate-400">{filtered.length} dari {consultations.length} konsultasi</p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari tanaman atau catatan..." className="input py-2 pl-9 text-xs" />
            </div>
          </div>

          {paged.length ? (
            <>
              <div className="overflow-x-auto">
                <table className="table-modern min-w-[860px]">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Ringkasan preferensi</th>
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
                          <span className="flex items-center gap-2 text-xs font-semibold text-ink-800">
                            <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                            {formatDate(item.createdAt, true)}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-slate-400">ID #{item.id}</span>
                        </td>
                        <td>
                          <div className="flex max-w-[260px] flex-wrap gap-1">
                            <Badge tone="slate" icon={Sun}>{LIGHT_LABELS[item.light]}</Badge>
                            <Badge tone="slate">{item.temperature}°C</Badge>
                            <Badge tone="slate">{item.area === 'small' ? 'Area kecil' : item.area === 'medium' ? 'Area sedang' : 'Area luas'}</Badge>
                            {item.petOwner ? <Badge tone="amber" icon={PawPrint}>Hewan</Badge> : null}
                          </div>
                        </td>
                        <td>
                          <div className="flex items-center gap-2.5">
                            <PlantImage src={item.topImage} alt={item.topPlant} className="h-10 w-10 shrink-0 rounded-xl" iconClass="h-4 w-4" />
                            <div>
                              <p className="text-xs font-semibold text-ink-900">{item.topPlant || '-'}</p>
                              <p className="text-[10px] text-slate-400">Peringkat #1</p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="inline-flex rounded-lg bg-leaf-50 px-2 py-1 text-xs font-bold text-leaf-700">
                            {percent(item.topScore, 1)}
                          </span>
                        </td>
                        <td className="text-xs text-slate-500">
                          {item.eligibleCount} eligible
                          {item.excludedCount ? <span className="block text-[10px] text-amber-600">{item.excludedCount} dikecualikan</span> : null}
                        </td>
                        <td className="text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <Link to={`/app/riwayat/${item.id}/detail`} className="inline-flex items-center gap-1 rounded-lg border border-leaf-200 bg-leaf-50 px-2.5 py-1.5 text-[11px] font-bold text-leaf-700 hover:border-leaf-300">
                              <Calculator className="h-3.5 w-3.5" /> Hitung
                            </Link>
                            <Link to={`/app/riwayat/${item.id}`} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:border-leaf-300 hover:text-leaf-700">
                              Detail <ChevronRight className="h-3.5 w-3.5" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              disabled={deleting}
                              aria-label={`Hapus riwayat konsultasi #${item.id} milik ${item.userName}`}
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
              <Pagination page={page} totalPages={totalPages} onChange={setPage} totalItems={filtered.length} pageSize={PAGE_SIZE} />
            </>
          ) : (
            <div className="p-6">
              <EmptyState
                icon={Search}
                title="Tidak ada riwayat yang cocok"
                description="Coba kata kunci lain untuk menemukan konsultasi sebelumnya."
                action={<button type="button" className="btn-secondary" onClick={() => setSearch('')}>Reset pencarian</button>}
              />
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          icon={HistoryIcon}
          title="Belum ada riwayat konsultasi"
          description="Setiap konsultasi yang Anda proses akan tersimpan di sini beserta ranking dan detail perhitungannya."
          action={<Link to="/app/konsultasi" className="btn-primary">Mulai konsultasi pertama <Sparkles className="h-4 w-4" /></Link>}
        />
      )}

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

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Leaf,
  Loader2,
  RotateCcw,
  Save,
  Search,
  Table2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import PlantImage from '../../components/PlantImage';
import { Badge, EmptyState, Loading, PageHeader, StatCard, cx } from '../../components/ui';
import { CRITERIA_SHORT } from '../../lib/constants';

const SCORE_HINTS = [
  { value: 1, label: 'Sangat kurang sesuai' },
  { value: 2, label: 'Kurang sesuai' },
  { value: 3, label: 'Cukup sesuai' },
  { value: 4, label: 'Sesuai' },
  { value: 5, label: 'Sangat sesuai' },
];

const clone = (value) => JSON.parse(JSON.stringify(value));

export default function Matrix() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [scores, setScores] = useState({});
  const [original, setOriginal] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [savingAll, setSavingAll] = useState(false);

  const load = () => {
    setLoading(true);
    api
      .get('/matrix')
      .then((result) => {
        setData(result);
        setScores(clone(result.matrix));
        setOriginal(clone(result.matrix));
      })
      .catch((error) => toast.error(error.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    document.title = 'Matriks Keputusan · Panambas';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredPlants = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    if (!term) return data.plants;
    return data.plants.filter((plant) => plant.name.toLowerCase().includes(term));
  }, [data, search]);

  const dirtyRows = useMemo(() => {
    if (!data) return [];
    return data.plants.filter((plant) =>
      data.criteria.some((criterion) => Number(scores[plant.id]?.[criterion.code]) !== Number(original[plant.id]?.[criterion.code]))
    );
  }, [data, scores, original]);

  const incomplete = useMemo(() => {
    if (!data) return 0;
    return data.plants.filter((plant) =>
      data.criteria.some((criterion) => {
        const value = Number(scores[plant.id]?.[criterion.code]);
        return !Number.isFinite(value) || value < 1 || value > 5;
      })
    ).length;
  }, [data, scores]);

  const setScore = (plantId, code, raw) => {
    let value = raw === '' ? '' : Number(raw);
    if (raw !== '') value = Math.max(1, Math.min(5, value));
    setScores((current) => ({
      ...current,
      [plantId]: { ...current[plantId], [code]: value },
    }));
  };

  const validateRow = (plantId) => {
    for (const criterion of data.criteria) {
      const value = Number(scores[plantId]?.[criterion.code]);
      if (!Number.isFinite(value) || value < 1 || value > 5) {
        toast.error(`Skor ${criterion.code} untuk tanaman ini harus 1–5.`);
        return false;
      }
    }
    return true;
  };

  const saveRow = async (plantId, silent = false) => {
    if (!validateRow(plantId)) return false;
    setSavingId(plantId);
    try {
      await api.put(`/matrix/${plantId}`, { scores: scores[plantId] });
      setOriginal((current) => ({ ...current, [plantId]: clone(scores[plantId]) }));
      if (!silent) toast.success('Baris matriks berhasil disimpan.');
      return true;
    } catch (error) {
      toast.error(error.message);
      return false;
    } finally {
      setSavingId(null);
    }
  };

  const saveAll = async () => {
    if (!dirtyRows.length) return;
    setSavingAll(true);
    let saved = 0;
    for (const plant of dirtyRows) {
      // eslint-disable-next-line no-await-in-loop
      const ok = await saveRow(plant.id, true);
      if (ok) saved += 1;
    }
    setSavingAll(false);
    if (saved) toast.success(`${saved} baris matriks berhasil disimpan.`);
  };

  const resetRow = (plantId) => {
    setScores((current) => ({ ...current, [plantId]: clone(original[plantId] || {}) }));
  };

  if (loading) return <Loading label="Memuat matriks keputusan..." />;
  if (!data) return <p className="text-sm text-slate-500">Matriks tidak dapat dimuat.</p>;

  return (
    <div>
      <PageHeader
        eyebrow="Data perhitungan"
        title="Matriks Keputusan"
        description="Isi skor 1–5 untuk setiap tanaman pada setiap kriteria. Skor dasar ini digabung dengan skor kecocokan preferensi pelanggan saat konsultasi."
        actions={
          <>
            <button type="button" onClick={load} className="btn-secondary"><RotateCcw className="h-4 w-4" /> Muat ulang</button>
            <button type="button" onClick={saveAll} disabled={!dirtyRows.length || savingAll || incomplete > 0} className="btn-primary">
              {savingAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {savingAll ? 'Menyimpan...' : `Simpan Semua${dirtyRows.length ? ` (${dirtyRows.length})` : ''}`}
            </button>
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard icon={Leaf} label="Alternatif tanaman" value={data.plants.length} hint="baris matriks" />
        <StatCard icon={Table2} label="Kriteria aktif" value={data.criteria.length} hint="kolom penilaian" tone="violet" />
        <StatCard icon={dirtyRows.length ? AlertTriangle : CheckCircle2} label="Perubahan belum disimpan" value={dirtyRows.length} hint={incomplete ? `${incomplete} baris belum lengkap` : 'semua skor valid'} tone={dirtyRows.length ? 'amber' : 'leaf'} />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-sm font-semibold text-ink-900">Matriks X (skor dasar)</h2>
            <p className="text-[11px] text-slate-400">Skala 1 = sangat kurang sesuai, 5 = sangat sesuai.</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari tanaman..." className="input py-2 pl-9 text-xs" />
          </div>
        </div>

        {filteredPlants.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-20 min-w-[220px] border-b border-r border-slate-200 bg-slate-50 px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Tanaman / Kriteria
                  </th>
                  {data.criteria.map((criterion) => (
                    <th key={criterion.id} className="border-b border-slate-200 bg-slate-50 px-2 py-3 text-center">
                      <span className="block text-[11px] font-bold text-ink-900">{criterion.code}</span>
                      <span className="block text-[9px] font-medium uppercase tracking-wide text-slate-400" title={criterion.name}>{CRITERIA_SHORT[criterion.code] || criterion.name}</span>
                      <span className="mt-1 inline-flex rounded bg-white px-1.5 py-0.5 text-[9px] font-bold text-leaf-700">{criterion.weight}%</span>
                    </th>
                  ))}
                  <th className="border-b border-slate-200 bg-slate-50 px-3 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredPlants.map((plant) => {
                  const dirty = dirtyRows.some((item) => item.id === plant.id);
                  return (
                    <tr key={plant.id} className={cx('group', dirty && 'bg-amber-50/40')}>
                      <td className={cx('sticky left-0 z-10 border-b border-r border-slate-100 px-4 py-3', dirty ? 'bg-amber-50' : 'bg-white')}>
                        <div className="flex items-center gap-2.5">
                          <PlantImage src={plant.image} alt={plant.name} className="h-9 w-9 shrink-0 rounded-lg" iconClass="h-3.5 w-3.5" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-ink-900">{plant.name}</p>
                            <p className="text-[10px] text-slate-400">ID #{plant.id}</p>
                          </div>
                        </div>
                      </td>
                      {data.criteria.map((criterion) => (
                        <td key={criterion.id} className="border-b border-slate-100 px-2 py-2 text-center">
                          <input
                            type="number"
                            min={1}
                            max={5}
                            step={1}
                            value={scores[plant.id]?.[criterion.code] ?? ''}
                            onChange={(event) => setScore(plant.id, criterion.code, event.target.value)}
                            className={cx(
                              'h-9 w-12 rounded-lg border text-center text-xs font-bold outline-none transition focus:ring-4',
                              Number(scores[plant.id]?.[criterion.code]) >= 4
                                ? 'border-leaf-200 bg-leaf-50 text-leaf-800 focus:border-leaf-500 focus:ring-leaf-500/10'
                                : Number(scores[plant.id]?.[criterion.code]) >= 3
                                  ? 'border-slate-200 bg-white text-slate-700 focus:border-leaf-500 focus:ring-leaf-500/10'
                                  : 'border-amber-200 bg-amber-50 text-amber-700 focus:border-amber-400 focus:ring-amber-400/10'
                            )}
                          />
                        </td>
                      ))}
                      <td className="border-b border-slate-100 px-3 py-2">
                        <div className="flex items-center justify-end gap-1">
                          {dirty ? (
                            <>
                              <button type="button" onClick={() => resetRow(plant.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" title="Batalkan perubahan baris">
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" onClick={() => saveRow(plant.id)} disabled={savingId === plant.id} className="rounded-lg bg-leaf-600 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-leaf-700 disabled:opacity-50">
                                {savingId === plant.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Simpan'}
                              </button>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-leaf-600"><CheckCircle2 className="h-3 w-3" /> Tersimpan</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5">
            <EmptyState icon={Leaf} title="Tanaman tidak ditemukan" description="Coba kata kunci lain atau tambahkan tanaman terlebih dahulu." action={<Link to="/admin/tanaman" className="btn-primary">Kelola tanaman</Link>} />
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_0.6fr]">
        <div className="card p-4">
          <p className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400"><Info className="h-3.5 w-3.5" /> Skala penilaian</p>
          <div className="flex flex-wrap gap-2">
            {SCORE_HINTS.map((item) => (
              <span key={item.value} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                <span className={cx('grid h-5 w-5 place-items-center rounded font-bold', item.value >= 4 ? 'bg-leaf-100 text-leaf-800' : item.value >= 3 ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-700')}>{item.value}</span>
                {item.label}
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-4 text-[11px] leading-relaxed text-sky-800">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Perubahan pada matriks hanya memengaruhi konsultasi baru. Riwayat konsultasi lama tetap menyimpan snapshot perhitungannya.
        </div>
      </div>
    </div>
  );
}

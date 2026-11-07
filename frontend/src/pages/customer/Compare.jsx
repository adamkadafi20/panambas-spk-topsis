import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Droplets,
  GitCompareArrows,
  PawPrint,
  Plus,
  Ruler,
  Search,
  Sun,
  Thermometer,
  Trash2,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import PlantImage from '../../components/PlantImage';
import { Badge, EmptyState, Loading, Modal, PageHeader, cx } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import {
  CARE_LABELS,
  HUMIDITY_LABELS,
  LIGHT_LABELS,
  SIZE_LABELS,
  WATER_LABELS,
} from '../../lib/constants';
import { rupiah } from '../../lib/format';

const MAX_COMPARE = 4;

export default function Compare() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState(() => {
    const raw = searchParams.get('plants') || '';
    return raw.split(',').map(Number).filter(Boolean).slice(0, MAX_COMPARE);
  });

  useEffect(() => {
    document.title = 'Perbandingan Tanaman · Panambas';
    api
      .get('/plants')
      .then((data) => setPlants(data.plants))
      .catch(() => setPlants([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedIds.length) params.set('plants', selectedIds.join(','));
    setSearchParams(params, { replace: true });
  }, [selectedIds, setSearchParams]);

  const selected = useMemo(
    () => selectedIds.map((id) => plants.find((plant) => plant.id === id)).filter(Boolean),
    [selectedIds, plants]
  );

  const togglePlant = (plant) => {
    setSelectedIds((current) => {
      if (current.includes(plant.id)) return current.filter((id) => id !== plant.id);
      if (current.length >= MAX_COMPARE) {
        toast.error(`Maksimal ${MAX_COMPARE} tanaman dapat dibandingkan.`);
        return current;
      }
      return [...current, plant.id];
    });
  };

  const filteredPicker = useMemo(() => {
    const term = pickerSearch.trim().toLowerCase();
    if (!term) return plants;
    return plants.filter((plant) => `${plant.name} ${plant.latinName}`.toLowerCase().includes(term));
  }, [plants, pickerSearch]);

  if (loading) return <Loading label="Menyiapkan perbandingan..." />;

  const cheapest = selected.length ? Math.min(...selected.map((plant) => plant.price)) : 0;
  const easiest = selected.filter((plant) => plant.care === 'easy').length;
  const petSafeCount = selected.filter((plant) => plant.petSafe).length;

  const rows = [
    {
      label: 'Harga',
      icon: CheckCircle2,
      render: (plant) => rupiah(plant.price),
      best: (plant) => plant.price === cheapest,
      bestLabel: 'Termurah',
    },
    {
      label: 'Kebutuhan cahaya',
      icon: Sun,
      render: (plant) => LIGHT_LABELS[plant.light],
    },
    {
      label: 'Suhu ideal',
      icon: Thermometer,
      render: (plant) => `${plant.tempMin}–${plant.tempMax}°C`,
    },
    {
      label: 'Kelembapan',
      icon: Wind,
      render: (plant) => HUMIDITY_LABELS[plant.humidity],
    },
    {
      label: 'Frekuensi penyiraman',
      icon: Droplets,
      render: (plant) => WATER_LABELS[plant.water],
    },
    {
      label: 'Ukuran tanaman',
      icon: Ruler,
      render: (plant) => SIZE_LABELS[plant.size],
    },
    {
      label: 'Tingkat perawatan',
      icon: Wrench,
      render: (plant) => `Perawatan ${CARE_LABELS[plant.care]}`,
      best: (plant) => plant.care === 'easy',
      bestLabel: 'Termudah',
    },
    {
      label: 'Keamanan hewan',
      icon: PawPrint,
      render: (plant) => (plant.petSafe ? 'Aman untuk hewan' : 'Perlu pengawasan'),
      best: (plant) => Boolean(plant.petSafe),
      bestLabel: 'Pet friendly',
    },
    {
      label: 'Stok tersedia',
      icon: CheckCircle2,
      render: (plant) => `${plant.stock} unit`,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Alat bantu keputusan"
        title="Perbandingan Tanaman"
        description="Pilih hingga 4 tanaman untuk membandingkan harga, kebutuhan cahaya, ukuran, perawatan, dan keamanan hewan peliharaan."
        actions={
          <button type="button" onClick={() => setPickerOpen(true)} className="btn-primary" disabled={selected.length >= MAX_COMPARE && plants.length > 0}>
            <Plus className="h-4 w-4" /> Tambah tanaman
          </button>
        }
      />

      {selected.length ? (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <div className="card flex items-center gap-3 p-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-50 text-leaf-700"><GitCompareArrows className="h-4 w-4" /></span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Dibandingkan</p>
                <p className="text-sm font-semibold text-ink-900">{selected.length} dari {MAX_COMPARE} tanaman</p>
              </div>
            </div>
            <div className="card flex items-center gap-3 p-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600"><Wrench className="h-4 w-4" /></span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Perawatan mudah</p>
                <p className="text-sm font-semibold text-ink-900">{easiest} tanaman</p>
              </div>
            </div>
            <div className="card flex items-center gap-3 p-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-600"><PawPrint className="h-4 w-4" /></span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pet friendly</p>
                <p className="text-sm font-semibold text-ink-900">{petSafeCount} tanaman</p>
              </div>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="w-44 border-b border-r border-slate-200 bg-slate-50 px-4 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Spesifikasi
                    </th>
                    {selected.map((plant) => (
                      <th key={plant.id} className="min-w-[190px] border-b border-slate-200 bg-white p-4 align-top">
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => togglePlant(plant)}
                            className="absolute -right-1 -top-1 z-10 grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:text-rose-500"
                            title="Hapus dari perbandingan"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                          <Link to={`/app/katalog/${plant.slug}`}>
                            <PlantImage src={plant.image} alt={plant.name} className="aspect-[4/3] rounded-xl" iconClass="h-7 w-7" />
                          </Link>
                          <p className="mt-2.5 truncate text-left font-display text-sm font-semibold text-ink-900">{plant.name}</p>
                          <p className="truncate text-left text-[10px] font-normal italic text-slate-400">{plant.latinName}</p>
                          <p className="mt-1 text-left text-xs font-bold text-leaf-700">{rupiah(plant.price)}</p>
                        </div>
                      </th>
                    ))}
                    {selected.length < MAX_COMPARE ? (
                      <th className="w-32 border-b border-slate-200 bg-slate-50/60 p-4">
                        <button
                          type="button"
                          onClick={() => setPickerOpen(true)}
                          className="flex h-full min-h-[150px] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 transition hover:border-leaf-300 hover:bg-leaf-50/40 hover:text-leaf-700"
                        >
                          <Plus className="h-5 w-5" />
                          <span className="text-[11px] font-semibold">Tambah</span>
                        </button>
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.label} className="even:bg-slate-50/40">
                      <td className="border-b border-r border-slate-100 px-4 py-3.5">
                        <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                          <row.icon className="h-3.5 w-3.5 text-slate-400" /> {row.label}
                        </span>
                      </td>
                      {selected.map((plant) => {
                        const isBest = row.best?.(plant);
                        return (
                          <td key={plant.id} className={cx('border-b border-slate-100 px-4 py-3.5 text-xs', isBest && 'bg-leaf-50/70')}>
                            <span className={cx('font-medium', isBest ? 'text-leaf-800' : 'text-slate-600')}>{row.render(plant)}</span>
                            {isBest ? <Badge tone="leaf" className="ml-2">{row.bestLabel}</Badge> : null}
                          </td>
                        );
                      })}
                      {selected.length < MAX_COMPARE ? <td className="border-b border-slate-100" /> : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {selected.length === 1 ? (
            <div className="mt-4 flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-xs font-medium text-amber-800">Tambahkan minimal satu tanaman lagi untuk melihat perbandingan berdampingan.</p>
              <button type="button" onClick={() => setPickerOpen(true)} className="text-xs font-bold text-amber-900 hover:underline">Tambah sekarang</button>
            </div>
          ) : null}

          <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl bg-ink-950 p-5 text-white sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-leaf-500/15 text-leaf-300"><GitCompareArrows className="h-5 w-5" /></span>
              <div>
                <p className="text-sm font-semibold">Sudah menemukan kandidat?</p>
                <p className="text-xs text-white/45">Biarkan TOPSIS menghitung kecocokan dengan kondisi ruangan Anda.</p>
              </div>
            </div>
            <Link to="/app/konsultasi" className="btn bg-leaf-500 text-ink-950 hover:bg-leaf-400 shrink-0">Mulai konsultasi</Link>
          </div>
        </>
      ) : (
        <EmptyState
          icon={GitCompareArrows}
          title="Belum ada tanaman dipilih"
          description="Pilih 2–4 tanaman dari katalog untuk membandingkan spesifikasi dan menemukan yang paling sesuai."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => setPickerOpen(true)} className="btn-primary"><Plus className="h-4 w-4" /> Pilih tanaman</button>
              <Link to="/app/katalog" className="btn-secondary">Buka katalog</Link>
            </div>
          }
        />
      )}

      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Pilih tanaman untuk dibandingkan"
        subtitle={`Maksimal ${MAX_COMPARE} tanaman. Terpilih ${selected.length}.`}
        size="lg"
        footer={
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setSelectedIds([])} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-600">
              <Trash2 className="h-3.5 w-3.5" /> Kosongkan pilihan
            </button>
            <button type="button" onClick={() => setPickerOpen(false)} className="btn-primary">
              <Check className="h-4 w-4" /> Selesai
            </button>
          </div>
        }
      >
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={pickerSearch} onChange={(event) => setPickerSearch(event.target.value)} placeholder="Cari tanaman..." className="input pl-10" />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {filteredPicker.map((plant) => {
            const active = selectedIds.includes(plant.id);
            return (
              <button
                key={plant.id}
                type="button"
                onClick={() => togglePlant(plant)}
                className={cx(
                  'flex items-center gap-3 rounded-2xl border p-2.5 text-left transition',
                  active ? 'border-leaf-400 bg-leaf-50 ring-2 ring-leaf-500/10' : 'border-slate-200 hover:border-leaf-200 hover:bg-slate-50'
                )}
              >
                <PlantImage src={plant.image} alt={plant.name} className="h-14 w-14 shrink-0 rounded-xl" iconClass="h-5 w-5" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-ink-900">{plant.name}</p>
                  <p className="text-[10px] text-slate-400">{plant.category} · {rupiah(plant.price)}</p>
                </div>
                <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full border', active ? 'border-leaf-500 bg-leaf-500 text-white' : 'border-slate-300 text-transparent')}>
                  <Check className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}
        </div>
        {!filteredPicker.length ? <p className="py-8 text-center text-sm text-slate-400">Tanaman tidak ditemukan.</p> : null}
      </Modal>
    </div>
  );
}

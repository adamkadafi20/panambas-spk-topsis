import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bug,
  CheckCircle2,
  Droplets,
  GitCompareArrows,
  Heart,
  Info,
  Leaf,
  PawPrint,
  Ruler,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Sun,
  Thermometer,
  WandSparkles,
  Wind,
  Wrench,
} from 'lucide-react';
import { api } from '../../lib/api';
import useFavorites from '../../hooks/useFavorites';
import PlantImage from '../../components/PlantImage';
import PlantCard from '../../components/PlantCard';
import { Badge, Loading, cx } from '../../components/ui';
import {
  CARE_LABELS,
  CRITERIA_SHORT,
  HUMIDITY_LABELS,
  LIGHT_LABELS,
  SIZE_LABELS,
  WATER_LABELS,
} from '../../lib/constants';
import { rupiah } from '../../lib/format';

const SPECS = [
  { key: 'light', label: 'Kebutuhan Cahaya', icon: Sun, tone: 'text-amber-500 bg-amber-50' },
  { key: 'temp', label: 'Suhu Ideal', icon: Thermometer, tone: 'text-orange-500 bg-orange-50' },
  { key: 'humidity', label: 'Kelembapan', icon: Wind, tone: 'text-sky-500 bg-sky-50' },
  { key: 'water', label: 'Penyiraman', icon: Droplets, tone: 'text-blue-500 bg-blue-50' },
  { key: 'size', label: 'Ukuran Tanaman', icon: Ruler, tone: 'text-violet-500 bg-violet-50' },
  { key: 'care', label: 'Tingkat Perawatan', icon: Wrench, tone: 'text-leaf-600 bg-leaf-50' },
];

export default function PlantDetail() {
  const { slug } = useParams();
  const { ids, toggle } = useFavorites();
  const [plant, setPlant] = useState(null);
  const [scores, setScores] = useState([]);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get(`/plants/${slug}`)
      .then(async (data) => {
        if (!active) return;
        setPlant(data.plant);
        setScores(data.scores);
        document.title = `${data.plant.name} · Panambas`;
        try {
          const all = await api.get(`/plants?category=${encodeURIComponent(data.plant.category)}`);
          if (active) setRelated(all.plants.filter((item) => item.id !== data.plant.id).slice(0, 3));
        } catch {
          /* related opsional */
        }
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) return <Loading label="Memuat detail tanaman..." />;
  if (error || !plant) {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-400" />
        <h2 className="mt-3 font-display text-lg font-semibold">Tanaman tidak ditemukan</h2>
        <p className="mt-1 text-sm text-slate-500">{error || 'Data tanaman mungkin telah dihapus.'}</p>
        <Link to="/app/katalog" className="btn-primary mt-5">Kembali ke katalog</Link>
      </div>
    );
  }

  const favorite = ids.has(plant.id);

  const specValue = (spec) => {
    if (spec.key === 'temp') return `${plant.tempMin}–${plant.tempMax}°C`;
    if (spec.key === 'humidity') return `${HUMIDITY_LABELS[plant.humidity]} (${plant.humidity === 'high' ? '>60%' : plant.humidity === 'medium' ? '40–60%' : '<40%'})`;
    if (spec.key === 'light') return LIGHT_LABELS[plant.light];
    if (spec.key === 'water') return WATER_LABELS[plant.water];
    if (spec.key === 'size') return SIZE_LABELS[plant.size];
    return CARE_LABELS[plant.care];
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to="/app/katalog" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-leaf-700">
          <ArrowLeft className="h-4 w-4" /> Kembali ke katalog
        </Link>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
          <Link to="/app" className="hover:text-leaf-700">Beranda</Link>
          <span>/</span>
          <Link to="/app/katalog" className="hover:text-leaf-700">Katalog</Link>
          <span>/</span>
          <span className="font-semibold text-slate-600">{plant.name}</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.05fr] xl:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="relative">
              <PlantImage src={plant.image} alt={plant.name} className="aspect-[4/3]" iconClass="h-16 w-16" />
              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                <Badge tone="dark">{plant.category}</Badge>
                {plant.petSafe ? <Badge tone="leaf" icon={PawPrint}>Aman hewan</Badge> : <Badge tone="rose" icon={ShieldAlert}>Tidak aman hewan</Badge>}
              </div>
              <button
                type="button"
                onClick={() => toggle(plant)}
                className={cx(
                  'absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full border backdrop-blur transition',
                  favorite ? 'border-rose-200 bg-rose-500 text-white' : 'border-white/70 bg-white/90 text-slate-500 hover:text-rose-500'
                )}
              >
                <Heart className={cx('h-5 w-5', favorite && 'fill-current')} />
              </button>
            </div>
            <div className="flex items-center justify-between gap-4 p-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Harga tanaman</p>
                <p className="font-display text-2xl font-bold text-leaf-700">{rupiah(plant.price)}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Ketersediaan</p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-800">
                  <ShoppingBag className="h-4 w-4 text-leaf-600" /> {plant.stock} unit
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => toggle(plant)}
              className={cx('btn', favorite ? 'border border-rose-200 bg-rose-50 text-rose-600' : 'btn-secondary')}
            >
              <Heart className={cx('h-4 w-4', favorite && 'fill-current')} />
              {favorite ? 'Tersimpan' : 'Favorit'}
            </button>
            <Link to={`/app/perbandingan?plants=${plant.id}`} className="btn-secondary">
              <GitCompareArrows className="h-4 w-4" /> Bandingkan
            </Link>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="leaf" icon={Leaf}>{plant.category}</Badge>
            <Badge tone={plant.care === 'easy' ? 'leaf' : plant.care === 'medium' ? 'amber' : 'rose'}>
              Perawatan {CARE_LABELS[plant.care]}
            </Badge>
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">{plant.name}</h1>
          <p className="mt-1 text-sm italic text-slate-400">{plant.latinName}</p>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">{plant.description}</p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {SPECS.map((spec) => (
              <div key={spec.key} className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-3.5">
                <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl', spec.tone)}>
                  <spec.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{spec.label}</p>
                  <p className="mt-0.5 text-xs font-semibold leading-snug text-ink-800">{specValue(spec)}</p>
                </div>
              </div>
            ))}
          </div>

          {plant.petSafe ? (
            <div className="mt-5 flex gap-3 rounded-2xl border border-leaf-200 bg-leaf-50 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-leaf-600" />
              <div>
                <p className="text-sm font-semibold text-leaf-900">Aman untuk hewan peliharaan</p>
                <p className="mt-0.5 text-xs leading-relaxed text-leaf-800/70">
                  Tanaman ini termasuk kategori non-toksik sehingga dapat ditempatkan di area yang diakses kucing atau anjing.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="text-sm font-semibold text-rose-900">Perhatian keamanan hewan peliharaan</p>
                <p className="mt-0.5 text-xs leading-relaxed text-rose-800/70">{plant.warning}</p>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/app/konsultasi" className="btn-primary flex-1 sm:flex-none">
              <WandSparkles className="h-4 w-4" /> Konsultasikan ruangan ini
            </Link>
            <Link to="/app/panduan" className="btn-secondary">
              <Info className="h-4 w-4" /> Panduan perawatan
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="card p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-ink-900">Tips perawatan dari Panambas</h2>
          <p className="mt-2 flex gap-2 text-sm leading-relaxed text-slate-600">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" />
            {plant.tips}
          </p>
          {plant.warning ? (
            <p className="mt-3 flex gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
              <Bug className="mt-0.5 h-4 w-4 shrink-0" /> {plant.warning}
            </p>
          ) : null}
        </div>

        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Skor awal matriks keputusan</h2>
              <p className="mt-0.5 text-xs text-slate-500">Penilaian admin pada skala 1–5 untuk setiap kriteria.</p>
            </div>
            <Badge tone="dark">Matriks X</Badge>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
            <p className="text-[11px] leading-relaxed text-sky-800">
              Nilai C1–C8 di bawah adalah <strong>skor dasar admin</strong>, yaitu sebagian dari matriks keputusan awal.
              Ini belum seluruh proses TOPSIS. Perhitungan lengkap (normalisasi, pembobotan, solusi ideal, jarak, Ci,
              ranking) ditampilkan setelah Anda menyelesaikan konsultasi melalui tombol{' '}
              <strong>Lihat Detail Perhitungan TOPSIS</strong> pada halaman hasil.
            </p>
          </div>
          <div className="mt-4 space-y-3">
            {scores.map((score) => (
              <div key={score.code}>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-600">
                    <span className="mr-1.5 rounded bg-slate-100 px-1 py-0.5 font-bold text-slate-500">{score.code}</span>
                    {CRITERIA_SHORT[score.code] || score.code}
                  </span>
                  <span className="font-bold text-ink-800">{Number(score.score).toFixed(1)} / 5</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-leaf-500" style={{ width: `${(Number(score.score) / 5) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {related.length ? (
        <div className="mt-8">
          <div className="mb-4 flex items-end justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink-900">Tanaman serupa</h2>
              <p className="text-sm text-slate-500">Alternatif lain dari kategori {plant.category}.</p>
            </div>
            <Link to="/app/katalog" className="text-xs font-bold text-leaf-700 hover:underline">Semua katalog</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <PlantCard key={item.id} plant={item} favorite={ids.has(item.id)} onToggleFavorite={toggle} />
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-8 flex items-center justify-between rounded-2xl bg-ink-950 p-5 text-white">
        <div>
          <p className="font-display text-sm font-semibold">Siap menemukan kombinasi terbaik?</p>
          <p className="mt-0.5 text-xs text-white/45">Bandingkan hingga 4 tanaman atau langsung mulai konsultasi.</p>
        </div>
        <Link to="/app/konsultasi" className="btn bg-leaf-500 text-ink-950 hover:bg-leaf-400">
          Mulai <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

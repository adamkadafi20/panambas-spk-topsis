import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Droplets,
  Leaf,
  Search,
  Sparkles,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import { api } from '../../lib/api';
import PlantImage from '../../components/PlantImage';
import { Badge, EmptyState, Loading, PageHeader } from '../../components/ui';
import { CARE_LABELS, HUMIDITY_LABELS, LIGHT_LABELS, WATER_LABELS } from '../../lib/constants';

const PRINCIPLES = [
  { icon: Sun, title: 'Kenali arah cahaya', text: 'Amati arah jendela dan durasi matahari masuk sebelum menempatkan tanaman. Cahaya tidak langsung tetap lebih aman untuk sebagian besar tanaman indoor.' },
  { icon: Droplets, title: 'Siram saat perlu', text: 'Cek kelembapan media sedalam 2–3 cm. Lebih baik kurang air daripada berlebihan yang memicu busuk akar.' },
  { icon: Wind, title: 'Jaga sirkulasi udara', text: 'Hindari sudut pengap. Aliran udara membantu mencegah jamur, terutama pada ruangan ber-AC atau kamar mandi.' },
  { icon: Thermometer, title: 'Stabil lebih baik', text: 'Jauhkan tanaman dari AC, radiator, dan perubahan suhu drastis. Suhu stabil membantu pertumbuhan daun.' },
];

export default function Guide() {
  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    document.title = 'Panduan Perawatan · Panambas';
    api
      .get('/plants')
      .then((data) => setPlants(data.plants))
      .catch(() => setPlants([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return plants;
    return plants.filter((plant) => `${plant.name} ${plant.latinName} ${plant.category}`.toLowerCase().includes(term));
  }, [plants, search]);

  if (loading) return <Loading label="Memuat panduan perawatan..." />;

  return (
    <div>
      <PageHeader
        eyebrow="Knowledge base"
        title="Panduan Perawatan Tanaman"
        description="Prinsip dasar merawat tanaman indoor dan ringkasan kebutuhan setiap alternatif Panambas."
        actions={<Badge tone="leaf" icon={BookOpen}>{plants.length} panduan tanaman</Badge>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PRINCIPLES.map((item) => (
          <div key={item.title} className="card p-5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-leaf-50 text-leaf-700">
              <item.icon className="h-5 w-5" />
            </span>
            <h2 className="mt-3.5 font-display text-sm font-semibold text-ink-900">{item.title}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{item.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-7 mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink-900">Panduan per tanaman</h2>
          <p className="text-sm text-slate-500">Kebutuhan cahaya, air, suhu ideal, dan tips praktis.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari tanaman..." className="input pl-10" />
        </div>
      </div>

      {filtered.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((plant) => (
            <article key={plant.id} className="card overflow-hidden">
              <div className="flex gap-4 p-4">
                <PlantImage src={plant.image} alt={plant.name} className="h-24 w-24 shrink-0 rounded-2xl" iconClass="h-7 w-7" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="truncate font-display text-sm font-semibold text-ink-900">{plant.name}</h3>
                      <p className="truncate text-[11px] italic text-slate-400">{plant.latinName}</p>
                    </div>
                    <Badge tone={plant.petSafe ? 'leaf' : 'rose'}>{plant.petSafe ? 'Pet safe' : 'Toksik'}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge tone="slate">{LIGHT_LABELS[plant.light]}</Badge>
                    <Badge tone="slate">{CARE_LABELS[plant.care]}</Badge>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-y border-slate-100 bg-slate-50/50 px-4 py-3 text-[11px]">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Sun className="h-3.5 w-3.5 text-amber-500" /> {LIGHT_LABELS[plant.light]}
                </span>
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Droplets className="h-3.5 w-3.5 text-sky-500" /> {WATER_LABELS[plant.water]}
                </span>
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Thermometer className="h-3.5 w-3.5 text-orange-500" /> {plant.tempMin}–{plant.tempMax}°C
                </span>
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Wind className="h-3.5 w-3.5 text-indigo-500" /> {HUMIDITY_LABELS[plant.humidity]}
                </span>
              </div>

              <div className="p-4">
                <p className="text-xs leading-relaxed text-slate-600">{plant.tips}</p>
                {plant.warning ? (
                  <p className="mt-2.5 flex gap-1.5 rounded-lg bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-800">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {plant.warning}
                  </p>
                ) : null}
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-400">Skala perawatan {CARE_LABELS[plant.care]}</span>
                  <Link to={`/app/katalog/${plant.slug}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-leaf-700 hover:underline">
                    Detail <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Sparkles}
          title="Panduan tidak ditemukan"
          description="Coba gunakan kata kunci lain atau reset pencarian."
          action={<button type="button" className="btn-secondary" onClick={() => setSearch('')}>Reset pencarian</button>}
        />
      )}

      <div className="mt-8 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5">
        <Leaf className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div>
          <p className="text-sm font-semibold text-amber-900">Catatan penting</p>
          <p className="mt-0.5 text-xs leading-relaxed text-amber-800/80">
            Panduan ini bersifat umum untuk tanaman indoor di iklim tropis. Kondisi nyata dapat berbeda tergantung media tanam,
            ukuran pot, dan lingkungan rumah. Periksa tanaman secara berkala, terutama pada minggu pertama setelah dipindahkan.
          </p>
        </div>
      </div>
    </div>
  );
}

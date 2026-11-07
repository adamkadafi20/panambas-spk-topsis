import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Heart,
  Leaf,
  PawPrint,
  Sparkles,
  Sprout,
  Sun,
  Target,
  TrendingUp,
  WandSparkles,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import useFavorites from '../../hooks/useFavorites';
import PlantImage from '../../components/PlantImage';
import PlantCard from '../../components/PlantCard';
import { Badge, EmptyState, Loading, SectionTitle } from '../../components/ui';
import { formatDate, percent, rupiah } from '../../lib/format';
import { LIGHT_LABELS } from '../../lib/constants';

const STEPS = [
  {
    icon: Sun,
    title: 'Ceritakan ruanganmu',
    text: 'Isi kondisi cahaya, suhu, kelembapan, dan ukuran area tempat tanaman akan diletakkan.',
  },
  {
    icon: Sparkles,
    title: 'Tentukan preferensi',
    text: 'Pilih rutinitas penyiraman, pengalaman merawat, anggaran, dan status hewan peliharaan.',
  },
  {
    icon: Target,
    title: 'TOPSIS memilih',
    text: 'Delapan kriteria berbobot dihitung untuk menghasilkan ranking tanaman paling sesuai.',
  },
];

export default function Home() {
  const { user } = useAuth();
  const { ids, toggle } = useFavorites();
  const [loading, setLoading] = useState(true);
  const [plants, setPlants] = useState([]);
  const [latest, setLatest] = useState(null);
  const [latestDetail, setLatestDetail] = useState(null);

  useEffect(() => {
    document.title = 'Beranda · Panambas';
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [plantData, historyData] = await Promise.all([
          api.get('/plants?sort=newest'),
          api.get('/consultations?limit=1'),
        ]);
        if (!active) return;
        setPlants(plantData.plants);
        const last = historyData.consultations[0];
        setLatest(last || null);
        if (last) {
          const detail = await api.get(`/consultations/${last.id}`);
          if (active) setLatestDetail(detail);
        }
      } catch {
        // Empty state ditampilkan jika data gagal dimuat.
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const petFriendly = plants.filter((plant) => plant.petSafe).slice(0, 3);
  const recommendations = latestDetail?.recommendations?.slice(0, 3) || [];
  const firstName = user?.name?.split(' ')[0] || 'Sahabat';

  if (loading) return <Loading label="Menyiapkan beranda..." />;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[28px] bg-ink-950 p-6 text-white shadow-soft sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-leaf-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 right-32 h-80 w-80 rounded-full bg-lime/10 blur-3xl" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="dark" className="border border-leaf-400/20 bg-leaf-400/10 text-leaf-300">
                <span className="h-1.5 w-1.5 rounded-full bg-leaf-400" /> TOPSIS Decision Engine
              </Badge>
              <span className="flex items-center gap-1 text-[11px] text-white/40">
                <CalendarDays className="h-3 w-3" /> {formatDate(new Date(), false)}
              </span>
            </div>
            <h1 className="mt-4 font-display text-[30px] font-bold leading-[1.15] tracking-tight sm:text-4xl">
              Halo, {firstName}. <br className="hidden sm:block" />
              Ruanganmu butuh <span className="text-leaf-300">tanaman yang tepat</span>.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/55">
              Ceritakan kondisi ruangan dan rutinitasmu. Panambas akan menghitung delapan kriteria dengan metode
              TOPSIS untuk merekomendasikan tanaman hias indoor yang paling sesuai — bukan sekadar tebakan.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link to="/app/konsultasi" className="btn bg-leaf-500 font-bold text-ink-950 hover:bg-leaf-400">
                <WandSparkles className="h-4 w-4" /> Mulai Konsultasi
              </Link>
              <Link to="/app/katalog" className="btn border border-white/15 bg-white/5 text-white hover:bg-white/10">
                Jelajahi Katalog <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/10 pt-5">
              {[
                ['8', 'Tanaman pilihan'],
                ['8', 'Kriteria penilaian'],
                ['100%', 'Bobot tervalidasi'],
              ].map(([value, label]) => (
                <div key={label}>
                  <p className="font-display text-xl font-bold text-leaf-300">{value}</p>
                  <p className="text-[10px] uppercase tracking-wider text-white/35">{label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative hidden lg:block">
            <div className="absolute -left-3 top-6 z-10 w-44 rounded-2xl border border-white/10 bg-ink-900/80 p-3.5 backdrop-blur-xl">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-leaf-500/15">
                  <TrendingUp className="h-4 w-4 text-leaf-300" />
                </span>
                <div>
                  <p className="text-[10px] text-white/40">Akurasi preferensi</p>
                  <p className="text-sm font-bold text-white">Terukur</p>
                </div>
              </div>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-[86%] rounded-full bg-leaf-400" />
              </div>
            </div>
            <div className="ml-auto w-[88%] overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-2.5 shadow-2xl">
              <PlantImage src="/plants/monstera.jpg" alt="Monstera" className="aspect-[4/3] rounded-2xl" />
              <div className="flex items-center justify-between px-2 pb-1 pt-3">
                <div>
                  <p className="text-xs font-semibold text-white">Monstera Deliciosa</p>
                  <p className="text-[10px] text-white/40">{LIGHT_LABELS.bright}</p>
                </div>
                <span className="badge bg-leaf-400/15 text-leaf-300">
                  <Leaf className="h-3 w-3" /> Favorit
                </span>
              </div>
            </div>
            <div className="absolute -bottom-5 right-4 z-10 flex items-center gap-2 rounded-2xl border border-white/10 bg-ink-900/90 px-3.5 py-2.5 backdrop-blur-xl">
              <PawPrint className="h-4 w-4 text-leaf-300" />
              <div>
                <p className="text-[10px] text-white/40">Filter hewan</p>
                <p className="text-xs font-semibold">Aktif otomatis</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {STEPS.map((step, index) => (
          <div key={step.title} className="card p-5">
            <div className="flex items-center justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-leaf-50 text-leaf-700">
                <step.icon className="h-5 w-5" />
              </span>
              <span className="font-display text-2xl font-bold text-slate-100">0{index + 1}</span>
            </div>
            <h3 className="mt-4 font-display text-sm font-semibold text-ink-900">{step.title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{step.text}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="card p-5 sm:p-6">
          <SectionTitle
            title="Rekomendasi terbaru"
            description="Hasil TOPSIS dari konsultasi terakhir Anda."
            action={
              latest ? (
                <Link to="/app/riwayat" className="text-xs font-bold text-leaf-700 hover:underline">
                  Semua riwayat
                </Link>
              ) : null
            }
          />
          {latestDetail ? (
            <div>
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-leaf-50/70 px-3.5 py-3 text-xs text-leaf-900">
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Konsultasi {formatDate(latestDetail.consultation.createdAt, true)}</span>
                <span className="text-leaf-300">•</span>
                <span>{latestDetail.recommendations.length} tanaman eligible</span>
                <Badge tone="leaf" className="ml-auto">Skor tertinggi {percent(latestDetail.recommendations[0]?.score || 0)}</Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {recommendations.map((item, index) => (
                  <Link
                    key={item.id}
                    to={`/app/hasil/${latestDetail.consultation.id}`}
                    className="group rounded-2xl border border-slate-100 bg-slate-50/50 p-2.5 transition hover:border-leaf-200 hover:bg-white hover:shadow-sm"
                  >
                    <div className="relative">
                      <PlantImage src={item.image} alt={item.name} className="aspect-[5/4] rounded-xl" />
                      <span className="absolute left-2 top-2 grid h-6 w-6 place-items-center rounded-lg bg-ink-900/85 text-[10px] font-bold text-leaf-300 backdrop-blur">
                        #{item.rankNo}
                      </span>
                    </div>
                    <p className="mt-2.5 truncate text-xs font-semibold text-ink-900 group-hover:text-leaf-700">{item.name}</p>
                    <p className="mt-0.5 text-[11px] font-bold text-leaf-700">{percent(item.score)}</p>
                  </Link>
                ))}
              </div>
              <Link to={`/app/hasil/${latestDetail.consultation.id}`} className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-leaf-700 hover:underline">
                Lihat perhitungan lengkap <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <EmptyState
              icon={Sparkles}
              title="Belum ada rekomendasi"
              description="Mulai konsultasi pertama Anda. Cukup jawab 4 langkah, hasil ranking muncul seketika."
              action={<Link to="/app/konsultasi" className="btn-primary">Mulai Konsultasi <ArrowRight className="h-4 w-4" /></Link>}
            />
          )}
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 pt-5">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Koleksi favorit</h2>
              <p className="mt-0.5 text-xs text-slate-500">{ids.size} tanaman disimpan</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-50 text-rose-500">
              <Heart className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {plants
              .filter((plant) => ids.has(plant.id))
              .slice(0, 3)
              .map((plant) => (
                <Link key={plant.id} to={`/app/katalog/${plant.slug}`} className="flex items-center gap-3 px-5 py-3 hover:bg-leaf-50/40">
                  <PlantImage src={plant.image} alt={plant.name} className="h-12 w-12 shrink-0 rounded-xl" iconClass="h-5 w-5" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink-900">{plant.name}</p>
                    <p className="text-[11px] text-slate-400">{rupiah(plant.price)}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                </Link>
              ))}
            {!ids.size ? (
              <div className="px-5 py-8 text-center">
                <Heart className="mx-auto h-7 w-7 text-slate-200" />
                <p className="mt-2 text-xs text-slate-400">Belum ada tanaman favorit.</p>
                <Link to="/app/katalog" className="mt-2 inline-block text-xs font-bold text-leaf-700 hover:underline">Cari tanaman</Link>
              </div>
            ) : null}
          </div>
          {ids.size > 0 ? (
            <div className="border-t border-slate-100 px-5 py-3">
              <Link to="/app/favorit" className="text-xs font-bold text-leaf-700 hover:underline">Lihat semua favorit</Link>
            </div>
          ) : null}
        </div>
      </section>

      <section>
        <SectionTitle
          title="Tanaman pilihan Panambas"
          description="Delapan alternatif yang dinilai pada matriks keputusan."
          action={<Link to="/app/katalog" className="text-xs font-bold text-leaf-700 hover:underline">Lihat katalog</Link>}
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {plants.slice(0, 4).map((plant) => (
            <PlantCard
              key={plant.id}
              plant={plant}
              favorite={ids.has(plant.id)}
              onToggleFavorite={toggle}
            />
          ))}
        </div>
      </section>

      {petFriendly.length ? (
        <section className="rounded-3xl border border-leaf-100 bg-gradient-to-br from-leaf-50 via-white to-emerald-50/60 p-6">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <Badge tone="leaf" icon={PawPrint}>Pet friendly corner</Badge>
              <h2 className="mt-2 font-display text-xl font-bold text-ink-900">Aman untuk teman berbulu</h2>
              <p className="mt-1 text-sm text-slate-500">Tanaman yang tidak beracun bagi kucing dan anjing.</p>
            </div>
            <Link to="/app/katalog?petSafe=1" className="text-xs font-bold text-leaf-700 hover:underline">Filter katalog <ArrowRight className="inline h-3 w-3" /></Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {petFriendly.map((plant) => (
              <div key={plant.id} className="flex items-center gap-3 rounded-2xl bg-white/80 p-3 backdrop-blur">
                <PlantImage src={plant.image} alt={plant.name} className="h-16 w-16 shrink-0 rounded-xl" iconClass="h-6 w-6" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-900">{plant.name}</p>
                  <p className="text-[11px] text-slate-400">{plant.category} · {rupiah(plant.price)}</p>
                  <Link to={`/app/katalog/${plant.slug}`} className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-leaf-700">
                    Detail <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 text-center sm:flex-row sm:text-left">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink-900 text-leaf-300">
            <Sprout className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-sm font-semibold text-ink-900">Ingin membandingkan beberapa tanaman?</p>
            <p className="text-xs text-slate-500">Bandingkan harga, cahaya, ukuran, dan keamanan hewan berdampingan.</p>
          </div>
        </div>
        <Link to="/app/perbandingan" className="btn-secondary shrink-0">Buka Perbandingan <ArrowRight className="h-4 w-4" /></Link>
      </section>
    </div>
  );
}

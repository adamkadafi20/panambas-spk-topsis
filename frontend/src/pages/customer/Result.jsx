import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Crown,
  Download,
  Droplets,
  Info,
  Leaf,
  PawPrint,
  Printer,
  Sparkles,
  Sun,
  Thermometer,
  TrendingUp,
  WandSparkles,
  Wind,
  Wrench,
} from 'lucide-react';
import { api } from '../../lib/api';
import PlantImage from '../../components/PlantImage';
import { Badge, EmptyState, Loading, PageHeader, cx } from '../../components/ui';
import { formatDate, percent, rupiah } from '../../lib/format';
import {
  AREA_LABELS,
  EXPERIENCE_LABELS,
  HUMIDITY_LABELS,
  LIGHT_LABELS,
  WATER_LABELS,
} from '../../lib/constants';

const TABS = [
  { key: 'matrix', label: 'Matriks Keputusan (X)' },
  { key: 'normalized', label: 'Normalisasi (R)' },
  { key: 'weighted', label: 'Terbobot (Y)' },
  { key: 'distance', label: 'Jarak & Preferensi' },
];

export default function Result() {
  const { id } = useParams();
  const location = useLocation();
  const isHistory = location.pathname.includes('riwayat');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('matrix');

  useEffect(() => {
    document.title = 'Hasil Rekomendasi · Panambas';
    let active = true;
    setLoading(true);
    api
      .get(`/consultations/${id}`)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => active && setError(err.status === 404 ? 'Riwayat konsultasi telah dihapus atau tidak ditemukan.' : err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  const plantById = useMemo(() => {
    if (!data) return {};
    return Object.fromEntries(data.recommendations.map((item) => [item.plantId, item]));
  }, [data]);

  if (loading) return <Loading label="Menghitung dan memuat hasil..." />;
  if (error || !data) {
    return (
      <EmptyState
        icon={Sparkles}
        title="Hasil tidak ditemukan"
        description={error || 'Riwayat konsultasi mungkin telah dihapus.'}
        action={<Link to="/app/riwayat" className="btn-secondary">Kembali ke riwayat</Link>}
      />
    );
  }

  const { consultation, calculation, recommendations } = data;
  const top = recommendations[0];
  const calcById = Object.fromEntries((calculation?.rows || []).map((row) => [row.plantId, row]));
  const criteria = calculation?.criteria || [];
  const excluded = calculation?.excluded || [];
  const topRow = calcById[top?.plantId];
  const detailPath = isHistory ? `/app/riwayat/${id}/detail` : `/app/hasil/${id}/detail`;

  const preferences = [
    { icon: Sun, label: 'Cahaya', value: LIGHT_LABELS[consultation.preferences.light] },
    { icon: Thermometer, label: 'Suhu', value: `${consultation.preferences.temperature}°C` },
    { icon: Wind, label: 'Kelembapan', value: HUMIDITY_LABELS[consultation.preferences.humidity] },
    { icon: Sparkles, label: 'Area', value: AREA_LABELS[consultation.preferences.area] },
    { icon: Droplets, label: 'Penyiraman', value: WATER_LABELS[consultation.preferences.water] },
    { icon: Wrench, label: 'Pengalaman', value: EXPERIENCE_LABELS[consultation.preferences.experience] },
    { icon: TrendingUp, label: 'Anggaran', value: rupiah(consultation.preferences.budget) },
    { icon: PawPrint, label: 'Hewan', value: consultation.preferences.petOwner ? 'Ada' : 'Tidak ada' },
  ];

  return (
    <div className="print-full">
      <div className="no-print">
        <PageHeader
          eyebrow="Hasil perhitungan TOPSIS"
          title="Rekomendasi Tanaman"
          description={`Konsultasi ${formatDate(consultation.createdAt, true)} · ${recommendations.length} alternatif eligible · ${excluded.length} dikecualikan.`}
          actions={
            <>
              <Link to={isHistory ? '/app/riwayat' : '/app/riwayat'} className="btn-secondary">
                <ArrowLeft className="h-4 w-4" /> Riwayat
              </Link>
              <button type="button" className="btn-secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Cetak
              </button>
              <Link to={detailPath} className="btn-secondary">
                <Calculator className="h-4 w-4" /> Lihat Detail Perhitungan TOPSIS
              </Link>
              <Link to="/app/konsultasi" className="btn-primary">
                <WandSparkles className="h-4 w-4" /> Konsultasi lagi
              </Link>
            </>
          }
        />
      </div>

      <section className="relative overflow-hidden rounded-[26px] bg-ink-950 p-5 text-white shadow-soft sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-leaf-600/25 blur-3xl" />
        <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_0.55fr]">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="relative w-full shrink-0 sm:w-48">
              <PlantImage src={top?.image} alt={top?.name} className="aspect-[4/3] rounded-2xl border border-white/10" iconClass="h-10 w-10" />
              <span className="absolute -left-2 -top-2 inline-flex items-center gap-1 rounded-full bg-leaf-400 px-2.5 py-1 text-[10px] font-bold text-ink-950 shadow">
                <Crown className="h-3 w-3" /> Rekomendasi #1
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-leaf-300">Paling sesuai untuk ruangan Anda</p>
              <h2 className="mt-1.5 font-display text-2xl font-bold sm:text-3xl">{top?.name}</h2>
              <p className="text-xs italic text-white/40">{top?.latinName}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge tone="dark" className="border border-leaf-400/20 bg-leaf-400/10 text-leaf-300">{rupiah(top?.price)}</Badge>
                <Badge tone="dark" className="border border-white/10 bg-white/5 text-white/70">
                  <Leaf className="h-3 w-3" /> {top?.category}
                </Badge>
                <Badge tone={top?.petSafe ? 'leaf' : 'amber'}>
                  <PawPrint className="h-3 w-3" /> {top?.petSafe ? 'Pet friendly' : 'Perlu pengawasan'}
                </Badge>
              </div>
              <p className="mt-3 max-w-xl text-xs leading-relaxed text-white/50">
                {topRow?.reasons?.[0] || 'Tanaman ini memiliki kedekatan tertinggi dengan solusi ideal berdasarkan preferensi Anda.'}
              </p>
              <Link to={`/app/katalog/${top?.slug}`} className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-leaf-300 hover:text-leaf-200 no-print">
                Lihat detail tanaman <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-center">
            <div
              className="grid h-36 w-36 place-items-center rounded-full p-2.5"
              style={{ background: `conic-gradient(#4ade80 ${(top?.score || 0) * 360}deg, rgba(255,255,255,0.1) 0)` }}
            >
              <div className="grid h-full w-full place-items-center rounded-full bg-ink-950 text-center">
                <div>
                  <p className="font-display text-3xl font-bold text-white">{percent(top?.score || 0, 1)}</p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wider text-white/40">Nilai preferensi</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {preferences.map((item) => (
          <div key={item.label} className="card flex items-center gap-3 p-3.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-500">
              <item.icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.label}</p>
              <p className="truncate text-xs font-semibold text-ink-800">{item.value}</p>
            </div>
          </div>
        ))}
      </section>

      {consultation.notes ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <p className="text-xs leading-relaxed text-slate-500"><span className="font-semibold text-slate-700">Catatan: </span>{consultation.notes}</p>
        </div>
      ) : null}

      <section className="mt-7">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink-900">Peringkat lengkap</h2>
            <p className="text-sm text-slate-500">Diurutkan berdasarkan nilai preferensi TOPSIS (semakin tinggi semakin sesuai).</p>
          </div>
          <Badge tone="leaf">{recommendations.length} alternatif</Badge>
        </div>

        <div className="grid gap-3">
          {recommendations.map((item, index) => {
            const row = calcById[item.plantId];
            const isTop = index === 0;
            return (
              <div
                key={item.id}
                className={cx(
                  'card flex flex-col gap-4 p-3.5 sm:flex-row sm:items-center',
                  isTop && 'border-leaf-300 bg-gradient-to-r from-leaf-50/80 to-white'
                )}
              >
                <div className="flex items-center gap-3 sm:w-[34%]">
                  <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-bold', isTop ? 'bg-leaf-600 text-white' : 'bg-slate-100 text-slate-500')}>
                    #{item.rankNo}
                  </span>
                  <PlantImage src={item.image} alt={item.name} className="h-16 w-16 shrink-0 rounded-xl" iconClass="h-5 w-5" />
                  <div className="min-w-0">
                    <Link to={`/app/katalog/${item.slug}`} className="truncate text-sm font-semibold text-ink-900 hover:text-leaf-700">{item.name}</Link>
                    <p className="text-[11px] text-slate-400">{item.category} · {rupiah(item.price)}</p>
                    <div className="mt-1 flex gap-1">
                      {item.petSafe ? <Badge tone="leaf">Pet safe</Badge> : <Badge tone="amber">Toksik</Badge>}
                    </div>
                  </div>
                </div>

                <div className="flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    {(row?.reasons || [item.reason]).slice(0, 2).map((reason, reasonIndex) => (
                      <span key={reasonIndex} className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 text-[10px] text-slate-500">
                        <CheckCircle2 className="h-3 w-3 text-leaf-500" /> {reason}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-leaf-500" style={{ width: `${Number(item.score) * 100}%` }} />
                    </div>
                    <span className="w-16 text-right text-[11px] font-bold text-slate-500">D+ {row?.dPlus ?? '-'} / D− {row?.dMinus ?? '-'}</span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-3 sm:w-32 sm:flex-col sm:items-end">
                  <div className="text-right">
                    <p className="font-display text-xl font-bold text-leaf-700">{percent(item.score, 1)}</p>
                    <p className="text-[9px] uppercase tracking-wider text-slate-400">Preferensi</p>
                  </div>
                  <Link to={`/app/katalog/${item.slug}`} className="text-[11px] font-bold text-slate-500 hover:text-leaf-700 no-print">Detail <ArrowRight className="inline h-3 w-3" /></Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {excluded.length ? (
        <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <Info className="h-4 w-4" /> {excluded.length} tanaman dikecualikan dari perhitungan
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {excluded.map((item) => (
              <span key={item.plantId} className="rounded-lg bg-white/70 px-2.5 py-1 text-[11px] text-amber-800">
                {item.name} — {item.reason}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-7 card overflow-hidden">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink-900 text-leaf-300">
              <Calculator className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Transparansi perhitungan</h2>
              <p className="text-[11px] text-slate-500">Total bobot {calculation?.totalWeight ?? 100}% · snapshot saat konsultasi</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={detailPath} className="btn-secondary btn-sm no-print">
              <Calculator className="h-3.5 w-3.5" /> Lihat Detail Perhitungan TOPSIS
            </Link>
            <button type="button" onClick={() => window.print()} className="btn-ghost btn-sm no-print">
              <Download className="h-3.5 w-3.5" /> Cetak laporan
            </button>
          </div>
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-slate-100 px-3 pt-3 sm:px-5">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cx(
                'shrink-0 rounded-t-xl border-b-2 px-3 py-2.5 text-[11px] font-semibold transition',
                tab === item.key ? 'border-leaf-600 text-leaf-700' : 'border-transparent text-slate-400 hover:text-ink-800'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto p-4 sm:p-5">
          {tab === 'matrix' ? (
            <MatrixTable
              rows={calculation?.rows || []}
              criteria={criteria}
              field="values"
              note="X = 50% skor admin + 50% skor kecocokan preferensi."
            />
          ) : null}
          {tab === 'normalized' ? (
            <MatrixTable
              rows={calculation?.rows || []}
              criteria={criteria}
              field="normalized"
              digits={4}
              note="Normalisasi benefit: nilai / nilai maksimum kolom."
            />
          ) : null}
          {tab === 'weighted' ? (
            <MatrixTable
              rows={calculation?.rows || []}
              criteria={criteria}
              field="weighted"
              digits={4}
              note="Y = R × bobot kriteria (dalam desimal)."
            />
          ) : null}
          {tab === 'distance' ? (
            <div>
              <div className="mb-3 grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl bg-leaf-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-leaf-700">Solusi ideal positif (A+)</p>
                  <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-leaf-900">
                    {criteria.map((criterion) => (
                      <span key={criterion.code}>{criterion.code}={calculation?.idealPositive?.[criterion.code]}</span>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Solusi ideal negatif (A−)</p>
                  <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-slate-600">
                    {criteria.map((criterion) => (
                      <span key={criterion.code}>{criterion.code}={calculation?.idealNegative?.[criterion.code]}</span>
                    ))}
                  </div>
                </div>
              </div>
              <table className="table-modern min-w-[520px]">
                <thead>
                  <tr><th>#</th><th>Tanaman</th><th>D+</th><th>D−</th><th>Ci = D− / (D+ + D−)</th></tr>
                </thead>
                <tbody>
                  {[...(calculation?.rows || [])].sort((a, b) => a.rank - b.rank).map((row) => (
                    <tr key={row.plantId}>
                      <td className="font-bold text-slate-400">{row.rank}</td>
                      <td className="font-semibold text-ink-800">{row.plantName}</td>
                      <td>{row.dPlus}</td>
                      <td>{row.dMinus}</td>
                      <td className="font-bold text-leaf-700">{percent(row.preference, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                Semakin besar Ci, semakin dekat alternatif dengan solusi ideal dan semakin jauh dari solusi terburuk.
              </p>
            </div>
          ) : null}
        </div>

        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3">
          <div className="flex flex-wrap gap-2">
            {criteria.map((criterion) => (
              <span key={criterion.code} className="badge bg-white text-slate-600 ring-1 ring-slate-200">
                {criterion.code} · {criterion.weight}% {criterion.attribute === 'benefit' ? '↑' : '↓'}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 no-print">
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <CalendarDays className="h-4 w-4 text-slate-400" />
          Hasil disimpan otomatis pada {formatDate(consultation.createdAt, true)}
        </p>
        <div className="flex gap-2">
          <Link to="/app/perbandingan" className="btn-secondary btn-sm">Bandingkan tanaman</Link>
          <Link to="/app/katalog" className="btn-dark btn-sm">Jelajahi katalog</Link>
        </div>
      </div>
    </div>
  );
}

function MatrixTable({ rows, criteria, field, digits = 2, note }) {
  return (
    <div>
      <table className="table-modern min-w-[720px]">
        <thead>
          <tr>
            <th>#</th>
            <th className="sticky left-0 bg-slate-50">Tanaman</th>
            {criteria.map((criterion) => (
              <th key={criterion.code} className="text-center">{criterion.code}<span className="block text-[9px] font-normal normal-case text-slate-400">{criterion.weight}%</span></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...rows].sort((a, b) => a.rank - b.rank).map((row) => (
            <tr key={row.plantId}>
              <td className="font-bold text-slate-400">{row.rank}</td>
              <td className="sticky left-0 whitespace-nowrap bg-white font-semibold text-ink-800">{row.plantName}</td>
              {criteria.map((criterion) => (
                <td key={criterion.code} className="text-center font-mono text-[11px] text-slate-600">
                  {Number(row[field]?.[criterion.code] ?? 0).toFixed(digits)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[11px] text-slate-400">{note}</p>
    </div>
  );
}

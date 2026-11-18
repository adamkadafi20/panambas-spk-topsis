import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Crown,
  Info,
  Printer,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, EmptyState, Loading, PageHeader, cx } from '../../components/ui';
import { formatDate, percent, rupiah } from '../../lib/format';
import { buildTopsisDetail } from '../../lib/topsisDetail';

const STAGES = [
  {
    title: 'Matriks keputusan (X)',
    description: 'Alternatif, kriteria, bobot, atribut, dan skor awal setiap tanaman sebelum dihitung.',
  },
  {
    title: 'Normalisasi (R)',
    description: 'Menyetarakan skala tiap kriteria dengan membagi nilai terhadap max (benefit) atau min (cost).',
  },
  {
    title: 'Matriks terbobot (Y)',
    description: 'Mengalikan setiap nilai normalisasi dengan bobot kriteria dalam bentuk desimal.',
  },
  {
    title: 'Solusi ideal A+ dan A−',
    description: 'Menentukan nilai terbesar (A+) dan terkecil (A−) pada setiap kolom matriks terbobot.',
  },
  {
    title: 'Jarak D+ dan D−',
    description: 'Menghitung jarak Euclidean setiap alternatif terhadap A+ dan A− beserta rincian tiap kriteria.',
  },
  {
    title: 'Nilai preferensi (Ci)',
    description: 'Membandingkan jarak ke solusi terburuk dengan total kedua jarak.',
  },
  {
    title: 'Peringkat & tie-break',
    description: 'Mengurutkan alternatif berdasarkan Ci dan menetapkan rekomendasi utama.',
  },
];

const fmt = (value, digits = 4) => Number(value || 0).toFixed(digits);

function Stage({ index, title, description, children, defaultOpen = false }) {
  return (
    <details open={defaultOpen} className="group card overflow-hidden">
      <summary className="flex cursor-pointer list-none items-start gap-3 p-4 transition hover:bg-slate-50/70 sm:p-5 [&::-webkit-details-marker]:hidden">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-ink-900 text-xs font-bold text-leaf-300">
          {index}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-semibold text-ink-900">{title}</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Tahap {index}</span>
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-slate-500">{description}</span>
        </span>
        <span className="mt-1 text-xs font-semibold text-leaf-700 group-open:hidden">Buka</span>
        <span className="mt-1 hidden text-xs font-semibold text-slate-400 group-open:inline">Tutup</span>
      </summary>
      <div className="border-t border-slate-100 p-4 sm:p-5">{children}</div>
    </details>
  );
}

function Formula({ children }) {
  return (
    <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-ink-800">
      {children}
    </p>
  );
}

function Hint({ tone = 'sky', children }) {
  const tones = {
    sky: 'border-sky-200 bg-sky-50 text-sky-800',
    leaf: 'border-leaf-200 bg-leaf-50 text-leaf-900',
    amber: 'border-amber-200 bg-amber-50 text-amber-900',
  };
  return (
    <div className={cx('flex items-start gap-2.5 rounded-xl border p-3', tones[tone])}>
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="text-[11px] leading-relaxed">{children}</p>
    </div>
  );
}

export default function TopsisDetail() {
  const { id } = useParams();
  const location = useLocation();
  const isHistory = location.pathname.includes('riwayat');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Detail Perhitungan TOPSIS · Panambas';
    let active = true;
    setLoading(true);
    api
      .get(`/consultations/${id}`)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  const detail = useMemo(() => (data ? buildTopsisDetail(data.calculation) : null), [data]);

  if (loading) return <Loading label="Menyiapkan detail perhitungan TOPSIS..." />;
  if (error || !data || !detail) {
    return (
      <EmptyState
        icon={Sparkles}
        title="Detail perhitungan tidak ditemukan"
        description={error || 'Snapshot perhitungan untuk konsultasi ini tidak tersedia.'}
        action={<Link to={isHistory ? '/app/riwayat' : '/app/konsultasi'} className="btn-secondary">Kembali</Link>}
      />
    );
  }

  const { consultation } = data;
  const {
    criteria,
    ranking,
    rows,
    excluded,
    decisions,
    normalizations,
    weights,
    ideals,
    preferences,
    rankingReasons,
  } = detail;
  const top = ranking[0];
  const backTo = `/app/hasil/${id}`;

  return (
    <div className="print-full">
      <div className="no-print">
        <PageHeader
          eyebrow="Transparansi TOPSIS"
          title="Detail Perhitungan Langkah demi Langkah"
          description={`Konsultasi ${formatDate(consultation.createdAt, true)} · ${rows.length} alternatif eligible · ${excluded.length} dikecualikan · snapshot tersimpan.`}
          actions={
            <>
              <Link to={isHistory ? '/app/riwayat' : backTo} className="btn-secondary">
                <ArrowLeft className="h-4 w-4" /> Kembali ke hasil
              </Link>
              <button type="button" className="btn-secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Cetak
              </button>
            </>
          }
        />
      </div>

      <section className="relative overflow-hidden rounded-[22px] bg-ink-950 p-5 text-white sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-leaf-600/25 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-leaf-300">Metode {detail.method}</p>
            <h2 className="mt-1 font-display text-xl font-bold sm:text-2xl">Perhitungan dapat ditelusuri hingga akar kuadrat</h2>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-white/55">
              Seluruh angka di bawah berasal dari snapshot yang disimpan saat konsultasi. Tidak ada angka yang diubah
              setelah perhitungan. Total bobot kriteria {detail.totalWeight}%.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-leaf-400 text-ink-950">
              <Crown className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-white/40">Rekomendasi #1</p>
              <p className="max-w-[180px] truncate text-sm font-bold">{top?.plantName}</p>
              <p className="text-[11px] text-leaf-300">Ci = {percent(top?.preference || 0, 2)}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 p-4 no-print">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p className="text-xs leading-relaxed text-sky-800">
          Panambas memakai normalisasi rasio terhadap nilai maksimum (benefit) dan minimum (cost), <strong>bukan</strong>{' '}
          normalisasi vektor <span className="font-mono">x / √Σx²</span>. Tahap jarak tetap memakai akar jumlah kuadrat
          selisih terhadap solusi ideal.
        </p>
      </div>

      <div className="mt-5 space-y-3">
        {/* TAHAP 1 — Matriks keputusan X */}
        <Stage index={1} title={STAGES[0].title} description={STAGES[0].description} defaultOpen>
          <div className="grid gap-3 sm:grid-cols-2">
            <Formula>x<sub>ij</sub> = (0,5 × skor dasar admin<sub>ij</sub>) + (0,5 × skor kecocokan<sub>ij</sub>)</Formula>
            <Hint tone="leaf">
              Skor gabungan 50% skor dasar + 50% skor kecocokan inilah yang menjadi nilai awal TOPSIS. Skor dasar berasal dari penilaian admin,
              sedangkan skor kecocokan dihitung dari preferensi pelanggan pada konsultasi ini.
            </Hint>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Kriteria, bobot & atribut</p>
              <div className="overflow-x-auto">
                <table className="table-modern min-w-[420px]">
                  <thead>
                    <tr><th>Kode</th><th>Kriteria</th><th className="text-center">Bobot</th><th className="text-center">Atribut</th></tr>
                  </thead>
                  <tbody>
                    {criteria.map((criterion) => (
                      <tr key={criterion.code}>
                        <td className="font-bold text-ink-800">{criterion.code}</td>
                        <td>{criterion.name}</td>
                        <td className="text-center">{criterion.weight}%</td>
                        <td className="text-center">
                          <Badge tone={criterion.attribute === 'benefit' ? 'leaf' : 'amber'}>
                            {criterion.attribute === 'benefit' ? 'Benefit ↑' : 'Cost ↓'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-slate-50 font-bold">
                      <td colSpan={2}>Total bobot</td>
                      <td className="text-center">{detail.totalWeight}%</td>
                      <td className="text-center text-leaf-700">Valid</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Alternatif eligible ({rows.length})</p>
              <div className="overflow-x-auto">
                <table className="table-modern min-w-[320px]">
                  <thead><tr><th>#</th><th>Tanaman</th><th className="text-right">Harga</th></tr></thead>
                  <tbody>
                    {ranking.map((row) => (
                      <tr key={row.plantId}>
                        <td className="font-bold text-slate-400">{row.rank}</td>
                        <td className="font-semibold text-ink-800">{row.plantName}</td>
                        <td className="text-right">{rupiah(row.price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {excluded.length ? (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900">
                    <TriangleAlert className="h-3.5 w-3.5" /> Dikecualikan ({excluded.length})
                  </p>
                  <ul className="mt-1.5 space-y-1 text-[11px] text-amber-800">
                    {excluded.map((item) => (
                      <li key={item.plantId}>{item.name} — {item.reason}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </div>

          <p className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-slate-400">
            Matriks keputusan X (angka besar) dengan komponen dasar / kecocokan (angka kecil)
          </p>
          <div className="overflow-x-auto">
            <table className="table-modern min-w-[760px]">
              <caption className="sr-only">Matriks keputusan X</caption>
              <thead>
                <tr>
                  <th>#</th>
                  <th className="sticky left-0 bg-slate-50">Tanaman</th>
                  {criteria.map((criterion) => (
                    <th key={criterion.code} className="text-center">
                      {criterion.code}
                      <span className="block text-[9px] font-normal normal-case text-slate-400">{criterion.weight}%</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {decisions.map((row) => (
                  <tr key={row.plantId}>
                    <td className="font-bold text-slate-400">{row.rank}</td>
                    <td className="sticky left-0 whitespace-nowrap bg-white font-semibold text-ink-800">{row.plantName}</td>
                    {row.cells.map((cell) => (
                      <td key={cell.code} className="text-center">
                        <span className="block font-mono text-[11px] font-bold text-ink-800">{fmt(cell.value, 2)}</span>
                        <span className="block font-mono text-[9px] text-slate-400">
                          {fmt(cell.base, 2)} / {fmt(cell.compat, 2)}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 rounded-xl bg-slate-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Contoh substitusi {top?.plantName}</p>
            <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-slate-600">
              {decisions[0]?.cells.map((cell) => `${cell.code}: ${cell.formula}`).join(' · ')}
            </p>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Angka kecil di bawah nilai adalah urutan skor dasar admin / skor kecocokan. Nilai X sudah dibulatkan 2
            desimal oleh mesin TOPSIS dan dipakai apa adanya pada tahap berikutnya.
          </p>
        </Stage>

        {/* TAHAP 2 — Normalisasi R */}
        <Stage index={2} title={STAGES[1].title} description={STAGES[1].description}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Formula>Benefit: r<sub>ij</sub> = x<sub>ij</sub> / max(x<sub>j</sub>)</Formula>
            <Formula>Cost: r<sub>ij</sub> = min(x<sub>j</sub>) / x<sub>ij</sub></Formula>
          </div>
          <div className="mt-3">
            <Hint tone="amber">
              <strong>Perbedaan dengan normalisasi vektor.</strong> Panambas <strong>tidak</strong> memakai{' '}
              <span className="font-mono">r<sub>ij</sub> = x<sub>ij</sub> / √Σx²</span>. Jika tahap ini diganti menjadi
              kuadrat–jumlah–akar, nilai normalisasi, jarak, Ci, dan peringkat akan berubah. Karena itu detail ini
              menampilkan pembagian yang benar-benar dijalankan backend: <span className="font-mono">x / max</span>{' '}
              untuk benefit dan <span className="font-mono">min / x</span> untuk cost. Akar kuadrat tetap muncul, tetapi
              pada Tahap 5 saat menghitung jarak D+ dan D−.
            </Hint>
          </div>

          {/* Ringkasan matriks R */}
          <div className="mt-4 overflow-x-auto">
            <table className="table-modern min-w-[760px]">
              <caption className="sr-only">Matriks normalisasi R</caption>
              <thead>
                <tr>
                  <th>#</th>
                  <th className="sticky left-0 bg-slate-50">Tanaman</th>
                  {criteria.map((criterion) => (
                    <th key={criterion.code} className="text-center">{criterion.code}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ranking.map((row) => (
                  <tr key={row.plantId}>
                    <td className="font-bold text-slate-400">{row.rank}</td>
                    <td className="sticky left-0 whitespace-nowrap bg-white font-semibold text-ink-800">{row.plantName}</td>
                    {criteria.map((criterion) => (
                      <td key={criterion.code} className="text-center font-mono text-[11px] text-slate-600">
                        {fmt(row.normalized?.[criterion.code], 4)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="bg-slate-50 font-semibold">
                  <td colSpan={2} className="sticky left-0 bg-slate-50">Pembagi</td>
                  {criteria.map((criterion) => (
                    <td key={criterion.code} className="text-center font-mono text-[11px] text-leaf-700">
                      {fmt(detail.denominators?.[criterion.code], 4)}
                      <span className="block text-[9px] font-normal text-slate-400">
                        {criterion.attribute === 'cost' ? 'min' : 'max'}
                      </span>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-4 space-y-2">
            {normalizations.map((criterion) => (
              <details key={criterion.code} className="rounded-xl border border-slate-200">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-semibold text-ink-800 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                  <span>{criterion.code} · {criterion.name}</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {criterion.attribute === 'cost' ? 'cost' : 'benefit'} · pembagi {fmt(criterion.denominator, 4)}
                  </span>
                </summary>
                <div className="overflow-x-auto border-t border-slate-100">
                  <table className="table-modern min-w-[620px]">
                    <thead>
                      <tr>
                        <th>Tanaman</th>
                        <th className="text-center">x<sub>ij</sub></th>
                        <th className="text-center">{criterion.denominatorLabel}(x)</th>
                        <th>Substitusi</th>
                        <th className="text-center">r<sub>ij</sub></th>
                      </tr>
                    </thead>
                    <tbody>
                      {criterion.cells.map((cell) => (
                        <tr key={cell.plantId}>
                          <td className="whitespace-nowrap font-semibold text-ink-800">{cell.plantName}</td>
                          <td className="text-center font-mono text-[11px]">{fmt(cell.input, 2)}</td>
                          <td className="text-center font-mono text-[11px] text-leaf-700">{fmt(criterion.denominator, 4)}</td>
                          <td className="font-mono text-[11px] text-slate-600">{cell.formula}</td>
                          <td className="text-center font-mono text-[11px] font-bold text-ink-800">{fmt(cell.output, 4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ))}
          </div>
        </Stage>

        {/* TAHAP 3 — Matriks terbobot Y */}
        <Stage index={3} title={STAGES[2].title} description={STAGES[2].description}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Formula>y<sub>ij</sub> = r<sub>ij</sub> × (w<sub>j</sub> / 100)</Formula>
            <Hint tone="leaf">
              Bobot persen diubah ke desimal terlebih dahulu, misalnya 20% menjadi 0,20. Hasil Y selalu lebih kecil atau
              sama dengan nilai R karena dikalikan dengan bobot.
            </Hint>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="table-modern min-w-[760px]">
              <caption className="sr-only">Matriks terbobot Y</caption>
              <thead>
                <tr>
                  <th>#</th>
                  <th className="sticky left-0 bg-slate-50">Tanaman</th>
                  {criteria.map((criterion) => (
                    <th key={criterion.code} className="text-center">{criterion.code}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ranking.map((row) => (
                  <tr key={row.plantId}>
                    <td className="font-bold text-slate-400">{row.rank}</td>
                    <td className="sticky left-0 whitespace-nowrap bg-white font-semibold text-ink-800">{row.plantName}</td>
                    {criteria.map((criterion) => (
                      <td key={criterion.code} className="text-center font-mono text-[11px] text-slate-600">
                        {fmt(row.weighted?.[criterion.code], 4)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 space-y-2">
            {weights.map((criterion) => (
              <details key={criterion.code} className="rounded-xl border border-slate-200">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-semibold text-ink-800 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                  <span>{criterion.code} · {criterion.name}</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    bobot {criterion.weight}% = {fmt(criterion.weightDecimal, 4)}
                  </span>
                </summary>
                <div className="overflow-x-auto border-t border-slate-100">
                  <table className="table-modern min-w-[620px]">
                    <thead>
                      <tr>
                        <th>Tanaman</th>
                        <th className="text-center">r<sub>ij</sub></th>
                        <th className="text-center">w<sub>j</sub></th>
                        <th>Substitusi</th>
                        <th className="text-center">y<sub>ij</sub></th>
                      </tr>
                    </thead>
                    <tbody>
                      {criterion.cells.map((cell) => (
                        <tr key={cell.plantId}>
                          <td className="whitespace-nowrap font-semibold text-ink-800">{cell.plantName}</td>
                          <td className="text-center font-mono text-[11px]">{fmt(cell.normalized, 4)}</td>
                          <td className="text-center font-mono text-[11px] text-leaf-700">{fmt(criterion.weightDecimal, 4)}</td>
                          <td className="font-mono text-[11px] text-slate-600">{cell.formula}</td>
                          <td className="text-center font-mono text-[11px] font-bold text-ink-800">{fmt(cell.weighted, 4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ))}
          </div>
        </Stage>

        {/* TAHAP 4 — Solusi ideal */}
        <Stage index={4} title={STAGES[3].title} description={STAGES[3].description}>
          <p className="text-xs leading-relaxed text-slate-500">
            Setelah normalisasi, seluruh kriteria berorientasi &quot;semakin besar semakin baik&quot;. Karena itu A+
            adalah nilai terbesar pada setiap kolom matriks terbobot dan A− adalah nilai terkecilnya, baik untuk
            kriteria benefit maupun cost.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Formula>A+<sub>j</sub> = max(y<sub>ij</sub>); A−<sub>j</sub> = min(y<sub>ij</sub>)</Formula>
            <Hint tone="sky">
              Tanaman sumber pada kolom A+ / A− adalah alternatif yang benar-benar memiliki nilai tersebut pada snapshot
              ini. Jika ada nilai yang sama, tanaman pertama yang ditemukan ditampilkan.
            </Hint>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="table-modern min-w-[720px]">
              <thead>
                <tr>
                  <th>Kriteria</th>
                  <th className="text-center">Atribut</th>
                  <th className="text-center">A+</th>
                  <th>Sumber A+</th>
                  <th className="text-center">A−</th>
                  <th>Sumber A−</th>
                </tr>
              </thead>
              <tbody>
                {ideals.map((criterion) => (
                  <tr key={criterion.code}>
                    <td className="whitespace-nowrap font-semibold text-ink-800">{criterion.code} · {criterion.name}</td>
                    <td className="text-center">
                      <Badge tone={criterion.attribute === 'benefit' ? 'leaf' : 'amber'}>
                        {criterion.attribute === 'benefit' ? 'Benefit' : 'Cost'}
                      </Badge>
                    </td>
                    <td className="text-center font-mono text-[11px] font-bold text-leaf-700">{fmt(criterion.positiveValue, 4)}</td>
                    <td className="whitespace-nowrap text-[11px] text-slate-600">{criterion.positive?.plantName || '—'}</td>
                    <td className="text-center font-mono text-[11px] font-bold text-slate-600">{fmt(criterion.negativeValue, 4)}</td>
                    <td className="whitespace-nowrap text-[11px] text-slate-600">{criterion.negative?.plantName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Stage>

        {/* TAHAP 5 — Jarak D+ dan D− */}
        <Stage index={5} title={STAGES[4].title} description={STAGES[4].description}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Formula>D+<sub>i</sub> = √(Σ<sub>j</sub> (y<sub>ij</sub> − A+<sub>j</sub>)²)</Formula>
            <Formula>D−<sub>i</sub> = √(Σ<sub>j</sub> (y<sub>ij</sub> − A−<sub>j</sub>)²)</Formula>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="table-modern min-w-[520px]">
              <thead>
                <tr><th>#</th><th>Tanaman</th><th>Σ(y−A+)²</th><th>D+</th><th>Σ(y−A−)²</th><th>D−</th></tr>
              </thead>
              <tbody>
                {ranking.map((row) => (
                  <tr key={row.plantId}>
                    <td className="font-bold text-slate-400">{row.rank}</td>
                    <td className="font-semibold text-ink-800">{row.plantName}</td>
                    <td className="font-mono text-[11px]">{fmt(row.dPlusSum, 4)}</td>
                    <td className="font-mono text-[11px] font-bold text-ink-800">{fmt(row.dPlus, 4)}</td>
                    <td className="font-mono text-[11px]">{fmt(row.dMinusSum, 4)}</td>
                    <td className="font-mono text-[11px] font-bold text-ink-800">{fmt(row.dMinus, 4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 space-y-2">
            {ranking.map((row) => (
              <details key={row.plantId} open={row.rank === 1} className="rounded-xl border border-slate-200">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-semibold text-ink-800 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                  <span>{row.rank}. {row.plantName}</span>
                  <span className="font-mono text-[11px] text-slate-500">D+ {fmt(row.dPlus)} · D− {fmt(row.dMinus)}</span>
                </summary>
                <div className="overflow-x-auto border-t border-slate-100">
                  <table className="table-modern min-w-[760px]">
                    <thead>
                      <tr>
                        <th>Kriteria</th>
                        <th className="text-center">y<sub>ij</sub></th>
                        <th className="text-center">A+</th>
                        <th className="text-center">y − A+</th>
                        <th className="text-center">(y − A+)²</th>
                        <th className="text-center">A−</th>
                        <th className="text-center">y − A−</th>
                        <th className="text-center">(y − A−)²</th>
                      </tr>
                    </thead>
                    <tbody>
                      {criteria.map((criterion) => (
                        <tr key={criterion.code}>
                          <td className="font-semibold text-ink-800">{criterion.code} · {criterion.name}</td>
                          <td className="text-center font-mono text-[11px]">{fmt(row.weighted?.[criterion.code])}</td>
                          <td className="text-center font-mono text-[11px]">{fmt(detail.idealPositive?.[criterion.code])}</td>
                          <td className="text-center font-mono text-[11px]">{fmt(row.dPlusTerms?.[criterion.code]?.difference)}</td>
                          <td className="text-center font-mono text-[11px]">{fmt(row.dPlusTerms?.[criterion.code]?.squared, 6)}</td>
                          <td className="text-center font-mono text-[11px]">{fmt(detail.idealNegative?.[criterion.code])}</td>
                          <td className="text-center font-mono text-[11px]">{fmt(row.dMinusTerms?.[criterion.code]?.difference)}</td>
                          <td className="text-center font-mono text-[11px]">{fmt(row.dMinusTerms?.[criterion.code]?.squared, 6)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="grid gap-2 border-t border-slate-100 bg-slate-50/70 p-3 sm:grid-cols-2">
                  <p className="font-mono text-[11px] leading-relaxed text-slate-600">
                    D+ = √{fmt(row.dPlusSum, 6)} = <strong className="text-ink-900">{fmt(row.dPlus)}</strong>
                  </p>
                  <p className="font-mono text-[11px] leading-relaxed text-slate-600">
                    D− = √{fmt(row.dMinusSum, 6)} = <strong className="text-ink-900">{fmt(row.dMinus)}</strong>
                  </p>
                </div>
              </details>
            ))}
          </div>
        </Stage>

        {/* TAHAP 6 — Nilai preferensi Ci */}
        <Stage index={6} title={STAGES[5].title} description={STAGES[5].description}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Formula>C<sub>i</sub> = D−<sub>i</sub> / (D+<sub>i</sub> + D−<sub>i</sub>)</Formula>
            <Hint tone="leaf">
              Ci bernilai 0 sampai 1. Semakin dekat ke 1, semakin dekat alternatif tersebut ke solusi ideal positif dan
              semakin jauh dari solusi ideal negatif.
            </Hint>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="table-modern min-w-[620px]">
              <thead>
                <tr>
                  <th>#</th><th>Tanaman</th><th>D− (pembilang)</th><th>D+ + D− (penyebut)</th><th>Substitusi</th><th className="text-right">Ci</th>
                </tr>
              </thead>
              <tbody>
                {preferences.map((row) => (
                  <tr key={row.plantId} className={cx(row.rank === 1 && 'bg-leaf-50/70')}>
                    <td className="font-bold text-slate-400">{row.rank}</td>
                    <td className="font-semibold text-ink-800">{row.plantName}</td>
                    <td className="font-mono text-[11px]">{fmt(row.dMinus)}</td>
                    <td className="font-mono text-[11px]">{fmt(row.ciDenominator)}</td>
                    <td className="font-mono text-[11px] text-slate-600">{row.formula}</td>
                    <td className="text-right font-mono text-[11px] font-bold text-leaf-700">{fmt(row.preference)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Nilai Ci di atas adalah nilai yang tersimpan pada snapshot konsultasi. Persentase Ci ditampilkan pada Tahap 7.
          </p>
        </Stage>

        {/* TAHAP 7 — Peringkat */}
        <Stage index={7} title={STAGES[6].title} description={STAGES[6].description}>
          <p className="text-xs leading-relaxed text-slate-500">
            Alternatif diurutkan dari Ci terbesar ke terkecil. {detail.tieBreak} Nilai Ci yang sama tidak berarti dua
            tanaman identik; harga dipakai sebagai penentu urutan yang stabil.
          </p>

          <div className="mt-3 rounded-2xl border border-leaf-200 bg-leaf-50 p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-600 text-white">
                  <Crown className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-leaf-700">Rekomendasi utama</p>
                  <p className="font-display text-base font-bold text-leaf-950">{top?.plantName}</p>
                </div>
              </div>
              <p className="font-mono text-[11px] text-leaf-900">
                Ci = {fmt(top?.preference)} · {percent(top?.preference || 0, 2)}
              </p>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-leaf-900">{rankingReasons[0]}</p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="table-modern min-w-[720px]">
              <thead>
                <tr>
                  <th>Peringkat</th><th>Tanaman</th><th className="text-right">Harga</th>
                  <th className="text-right">Ci</th><th className="text-right">Persentase</th><th>Alasan urutan</th>
                </tr>
              </thead>
              <tbody>
                {preferences.map((row, index) => (
                  <tr key={row.plantId} className={cx(row.rank === 1 && 'bg-leaf-50/70')}>
                    <td>
                      <span className={cx(
                        'grid h-7 w-7 place-items-center rounded-lg text-xs font-bold',
                        row.rank === 1 ? 'bg-leaf-600 text-white' : 'bg-slate-100 text-slate-500'
                      )}>
                        {row.rank}
                      </span>
                    </td>
                    <td className="whitespace-nowrap font-semibold text-ink-800">
                      {row.plantName}
                      {row.rank === 1 ? <Badge tone="leaf" icon={Crown} className="ml-2">Terbaik</Badge> : null}
                    </td>
                    <td className="text-right">{rupiah(row.price)}</td>
                    <td className="text-right font-mono text-[11px] font-bold text-leaf-700">{fmt(row.preference)}</td>
                    <td className="text-right font-bold text-ink-900">{percent(row.preference, 2)}</td>
                    <td className="min-w-[280px] text-[11px] leading-relaxed text-slate-500">{rankingReasons[index]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Stage>
      </div>

      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between no-print">
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <CheckCircle2 className="h-4 w-4 text-leaf-600" />
          Snapshot {detail.hasStoredDistance ? 'memuat rincian jarak tersimpan' : 'lama; rincian jarak dihitung ulang dari angka tersimpan'} · {formatDate(consultation.createdAt, true)}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link to={backTo} className="btn-secondary btn-sm">
            <ArrowLeft className="h-3.5 w-3.5" /> Ringkasan hasil
          </Link>
          <Link to="/app/konsultasi" className="btn-primary btn-sm">
            <Calculator className="h-3.5 w-3.5" /> Konsultasi baru
          </Link>
        </div>
      </div>
    </div>
  );
}

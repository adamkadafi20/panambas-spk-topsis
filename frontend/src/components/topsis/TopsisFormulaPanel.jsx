import { ArrowDownRight, ArrowUpRight, Calculator, CheckCircle2, Info } from 'lucide-react';
import { Badge, cx } from '../ui';

const STEPS = [
  {
    number: '01',
    title: 'Validasi total bobot',
    description: 'Sebelum konsultasi diproses, server memastikan seluruh bobot berjumlah tepat 100%.',
    formula: 'Σ w[j] = 100%   (toleransi ±0,01)',
    note: 'Konsultasi ditolak bila total bukan 100%. Panel ini hanya menjelaskan aturan; ia tidak menjalankan TOPSIS.',
  },
  {
    number: '02',
    title: 'Normalisasi bobot',
    description: 'Bobot persentase diubah menjadi desimal agar penjumlahan bobot menjadi 1.',
    formula: 'W[j] = w[j] / 100        Σ W[j] = 1',
    note: 'Bobot lebih besar memberi pengaruh lebih besar pada jarak ke solusi ideal.',
  },
  {
    number: '03',
    title: 'Matriks keputusan (X)',
    description: 'Nilai awal adalah gabungan skor dasar admin dan skor kecocokan preferensi pelanggan.',
    formula: 'x[ij] = 0,5 · B[ij] + 0,5 · K[ij]',
    note: 'Kontribusi 50:50. Tanaman yang tidak aman untuk hewan peliharaan atau harganya melebihi 125% anggaran dikecualikan sebelum matriks dibentuk.',
  },
  {
    number: '04',
    title: 'Normalisasi matriks (R)',
    description: 'Atribut benefit dan cost dinormalisasi dengan aturan berbeda agar semua kolom searah.',
    formula: 'Benefit: r[ij] = x[ij] / maks(x[j])\nCost:    r[ij] = min(x[j]) / x[ij]',
    note: 'Panambas memakai rasio terhadap maks/min, BUKAN normalisasi vektor x / √Σx². Akar kuadrat hanya dipakai pada tahap jarak.',
  },
  {
    number: '05',
    title: 'Matriks ternormalisasi terbobot (Y)',
    description: 'Setiap nilai normalisasi dikalikan bobot desimal kriteria yang bersangkutan.',
    formula: 'y[ij] = r[ij] · W[j]',
    note: 'Karena Σ W[j] = 1, kriteria dengan bobot 0 tidak berpengaruh dan kriteria dengan bobot dominan mendominasi urutan.',
  },
  {
    number: '06',
    title: 'Solusi ideal A+ dan A−',
    description: 'Solusi ideal diambil dari nilai terbesar dan terkecil pada setiap kolom matriks Y.',
    formula: 'A+[j] = maks(y[ij])        A−[j] = min(y[ij])',
    note: 'Perlakuan benefit/cost sudah terjadi pada tahap normalisasi, sehingga aturan A+/A− seragam untuk semua kriteria.',
  },
  {
    number: '07',
    title: 'Jarak ke solusi ideal',
    description: 'Jarak Euclidean dihitung per alternatif terhadap A+ dan A−.',
    formula: 'D+[i] = √( Σ (y[ij] − A+[j])² )\nD−[i] = √( Σ (y[ij] − A−[j])² )',
    note: 'Semakin kecil D+ dan semakin besar D−, semakin dekat alternatif ke kondisi ideal.',
  },
  {
    number: '08',
    title: 'Nilai preferensi (Ci)',
    description: 'Kedekatan dirangkum menjadi satu nilai antara 0 dan 1.',
    formula: 'C[i] = D−[i] / ( D+[i] + D−[i] )\nJika penyebut 0 → C[i] = 0',
    note: 'Ci = 1 berarti identik dengan A+; Ci = 0 berarti identik dengan A−.',
  },
  {
    number: '09',
    title: 'Ranking akhir & tie-break',
    description: 'Alternatif diurutkan dari Ci terbesar. Bila Ci sama, harga lebih murah didahulukan.',
    formula: 'urutan = Ci menurun, lalu harga menaik',
    note: 'Tie-break harga membuat peringkat stabil dan dapat direproduksi dari snapshot yang sama.',
  },
];

const SYMBOLS = [
  ['i', 'alternatif tanaman yang dibandingkan'],
  ['j', 'kriteria penilaian (C1 … C8)'],
  ['w[j]', 'bobot kriteria dalam persentase'],
  ['W[j]', 'bobot kriteria setelah dinormalisasi (w[j]/100)'],
  ['B[ij]', 'skor dasar admin untuk alternatif i pada kriteria j'],
  ['K[ij]', 'skor kecocokan preferensi pelanggan'],
  ['x[ij]', 'nilai matriks keputusan gabungan (50% B + 50% K)'],
  ['r[ij]', 'nilai ternormalisasi'],
  ['y[ij]', 'nilai ternormalisasi terbobot'],
  ['A+[j] / A−[j]', 'solusi ideal positif / negatif'],
  ['D+[i] / D−[i]', 'jarak alternatif ke A+ / A−'],
  ['C[i]', 'koefisien kedekatan (nilai preferensi)'],
];

export default function TopsisFormulaPanel({ totalWeight }) {
  const valid = Math.abs(Number(totalWeight || 0) - 100) <= 0.01;

  return (
    <section className="card mb-5 overflow-hidden" aria-labelledby="topsis-formula-title">
      <div className="flex flex-col gap-4 border-b border-slate-100 bg-gradient-to-br from-white to-leaf-50/60 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink-950 text-leaf-300">
            <Calculator className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-leaf-700">Referensi perhitungan</p>
            <h2 id="topsis-formula-title" className="mt-0.5 font-display text-lg font-bold text-ink-900">Rumus Matematika TOPSIS</h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
              Rumus berikut mengikuti mesin perhitungan Panambas yang aktif, termasuk penggabungan skor 50:50,
              perlakuan benefit/cost, dan tie-break harga. Perubahan bobot tidak mengubah bentuk rumus ini.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={valid ? 'leaf' : 'amber'} icon={valid ? CheckCircle2 : Info}>
            Total bobot {totalWeight}%
          </Badge>
          <Badge tone="slate">Metode TOPSIS</Badge>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-2.5 rounded-xl border border-leaf-200 bg-leaf-50 p-3.5">
            <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-leaf-700" />
            <p className="text-[11px] leading-relaxed text-leaf-900">
              <strong>Benefit ↑</strong> — nilai lebih besar lebih baik. Pembaginya adalah nilai maksimum kolom.
            </p>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3.5">
            <ArrowDownRight className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
            <p className="text-[11px] leading-relaxed text-sky-900">
              <strong>Cost ↓</strong> — nilai lebih kecil lebih baik. Pembaginya adalah nilai minimum kolom.
            </p>
          </div>
        </div>

        <ol className="grid gap-3 md:grid-cols-2">
          {STEPS.map((step) => (
            <li key={step.number} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-ink-900 text-[11px] font-bold text-leaf-300">
                  {step.number}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-semibold text-ink-900">{step.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{step.description}</p>
                </div>
              </div>
              <pre className={cx(
                'mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-[11px] leading-relaxed text-ink-800',
                step.formula.includes('\n') ? 'whitespace-pre' : 'whitespace-pre-wrap'
              )}
              >
                {step.formula}
              </pre>
              <p className="mt-2 flex items-start gap-2 text-[10px] leading-relaxed text-slate-500">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-leaf-600" />
                <span>{step.note}</span>
              </p>
            </li>
          ))}
        </ol>

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
          <p className="font-display text-sm font-semibold text-ink-900">Definisi simbol</p>
          <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {SYMBOLS.map(([symbol, meaning]) => (
              <div key={symbol} className="flex items-start gap-2 text-[11px] leading-relaxed">
                <dt className="min-w-[92px] shrink-0 font-mono font-bold text-leaf-700">{symbol}</dt>
                <dd className="text-slate-600">{meaning}</dd>
              </div>
            ))}
          </dl>
        </div>

        {!valid ? (
          <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-800">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Total bobot saat ini {totalWeight}%. Rumus tetap berlaku, tetapi konsultasi baru hanya dapat diproses setelah total kembali ke 100%.
          </p>
        ) : null}
      </div>
    </section>
  );
}

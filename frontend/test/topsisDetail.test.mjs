/**
 * Uji unit penyusun detail perhitungan TOPSIS di frontend.
 * Memastikan angka yang ditampilkan halaman detail benar-benar berasal dari
 * snapshot dan mengikuti rumus backend: 50/50, x/max, min/x, Y = R × w,
 * A+ = max kolom, A− = min kolom, D = √Σ selisih², Ci = D−/(D++D−),
 * serta tie-break harga.
 *
 * Jalankan dari folder frontend: npm run test:detail
 */
import { buildTopsisDetail, TOPSIS_STAGES } from '../src/lib/topsisDetail.js';

let pass = 0;
let fail = 0;

function check(name, condition, detail = '') {
  if (condition) {
    pass += 1;
    console.log(`PASS  ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

const near = (a, b, epsilon = 0.0001) => Math.abs(Number(a) - Number(b)) <= epsilon;

const calculation = {
  criteria: [
    { code: 'C1', name: 'Cahaya', weight: 60, attribute: 'benefit' },
    { code: 'C2', name: 'Harga', weight: 40, attribute: 'cost' },
  ],
  rows: [
    {
      plantId: 1,
      plantName: 'Tanaman A',
      price: 100000,
      base: { C1: 5, C2: 2 },
      compat: { C1: 5, C2: 2 },
      values: { C1: 5, C2: 2 },
      normalized: { C1: 1, C2: 1 },
      weighted: { C1: 0.6, C2: 0.4 },
      dPlus: 0,
      dMinus: 0.3124,
      preference: 1,
      rank: 1,
      reasons: [],
    },
    {
      plantId: 2,
      plantName: 'Tanaman B',
      price: 90000,
      base: { C1: 3, C2: 4 },
      compat: { C1: 3, C2: 4 },
      values: { C1: 3, C2: 4 },
      normalized: { C1: 0.6, C2: 0.5 },
      weighted: { C1: 0.36, C2: 0.2 },
      dPlus: 0.3124,
      dMinus: 0,
      preference: 0,
      rank: 2,
      reasons: [],
    },
  ],
  denominators: { C1: 5, C2: 2 },
  idealPositive: { C1: 0.6, C2: 0.4 },
  idealNegative: { C1: 0.36, C2: 0.2 },
  totalWeight: 100,
  decisionScore: { formula: 'x = 50% skor dasar admin + 50% skor kecocokan preferensi' },
};

const detail = buildTopsisDetail(calculation);

check('tujuh tahap didefinisikan', TOPSIS_STAGES.length === 7, TOPSIS_STAGES.join(', '));
check('kriteria terurut C1..C8', detail.criteria.map((item) => item.code).join(',') === 'C1,C2');
check('total bobot 100%', near(detail.totalWeight, 100));
check('ranking mengikuti Ci tersimpan', detail.ranking[0].plantName === 'Tanaman A' && detail.ranking[1].plantName === 'Tanaman B');
check('peringkat terisi', detail.ranking.every((row, index) => row.rank === index + 1));

// Tahap 1 — matriks keputusan & komponen 50/50.
check('tahap 1 memuat semua alternatif', detail.decisions.length === 2);
check('tahap 1 memuat semua kriteria', detail.decisions.every((row) => row.cells.length === 2));
check(
  'substitusi X memakai 0,5 base + 0,5 compat',
  detail.decisions[0].cells[0].formula === '0,5 × 5.00 + 0,5 × 5.00 = 5.00',
  detail.decisions[0].cells[0].formula
);
check(
  'komponen dasar dan kecocokan ikut ditampilkan',
  detail.decisions[1].cells[1].base === 4 && detail.decisions[1].cells[1].compat === 4
);

// Tahap 2 — normalisasi aktual, bukan vektor.
check('tahap 2 memuat pembagi tiap kriteria', detail.normalizations.length === 2);
check('pembagi benefit memakai max', detail.normalizations[0].denominatorLabel === 'max' && near(detail.normalizations[0].denominator, 5));
check('pembagi cost memakai min', detail.normalizations[1].denominatorLabel === 'min' && near(detail.normalizations[1].denominator, 2));
check(
  'substitusi benefit x / max',
  detail.normalizations[0].cells[1].formula === '3.00 ÷ 5.0000 = 0.6000',
  detail.normalizations[0].cells[1].formula
);
check(
  'substitusi cost min / x',
  detail.normalizations[1].cells[1].formula === '2.0000 ÷ 4.00 = 0.5000',
  detail.normalizations[1].cells[1].formula
);

// Tahap 3 — matriks terbobot.
check('tahap 3 memuat bobot desimal', near(detail.weights[0].weightDecimal, 0.6));
check(
  'substitusi Y = R × w',
  detail.weights[1].cells[1].formula === '0.5000 × 0.4000 = 0.2000',
  detail.weights[1].cells[1].formula
);

// Tahap 4 — solusi ideal beserta sumbernya.
check('A+ adalah max kolom', near(detail.ideals[0].positiveValue, 0.6) && near(detail.ideals[1].positiveValue, 0.4));
check('A− adalah min kolom', near(detail.ideals[0].negativeValue, 0.36) && near(detail.ideals[1].negativeValue, 0.2));
check('sumber A+ tercatat', detail.ideals[0].positive.plantName === 'Tanaman A' && detail.ideals[1].positive.plantName === 'Tanaman A');
check('sumber A− tercatat', detail.ideals[0].negative.plantName === 'Tanaman B' && detail.ideals[1].negative.plantName === 'Tanaman B');

// Tahap 5 — jarak.
check('rincian selisih A+ tersedia', detail.ranking[1].dPlusTerms?.C1?.difference === -0.24);
check('kuadrat selisih tersedia', near(detail.ranking[1].dPlusTerms?.C1?.squared, 0.0576));
check('jumlah kuadrat tersedia', near(detail.ranking[1].dPlusSum, 0.0976));
check('D+ = akar jumlah kuadrat', near(detail.ranking[1].dPlus, 0.3124, 0.0002));
check('D− alternatif terbaik nol', near(detail.ranking[0].dMinus, 0.3124, 0.0002));

// Tahap 6 — preferensi.
check('penyebut Ci = D+ + D−', near(detail.preferences[0].ciDenominator, 0.3124, 0.0002));
check(
  'substitusi Ci lengkap',
  detail.preferences[0].formula === '0.3124 ÷ (0.0000 + 0.3124) = 1.0000',
  detail.preferences[0].formula
);

// Tahap 7 — alasan peringkat.
check('alasan peringkat tersedia', detail.rankingReasons.length === 2);
check('alasan peringkat 1 menyebut Ci tertinggi', /Ci tertinggi/i.test(detail.rankingReasons[0]));
check('alasan peringkat 2 membandingkan Ci', /lebih kecil/i.test(detail.rankingReasons[1]));

// Tie-break harga & snapshot.
const tied = buildTopsisDetail({
  ...calculation,
  rows: [
    { ...calculation.rows[0], plantId: 10, plantName: 'Mahal', price: 200000, preference: 0.5, dPlus: 1, dMinus: 1 },
    { ...calculation.rows[1], plantId: 11, plantName: 'Murah', price: 90000, preference: 0.5, dPlus: 1, dMinus: 1 },
  ],
});
check('tie-break harga lebih murah lebih dahulu', tied.ranking[0].plantName === 'Murah');
check('alasan tie-break jelas', /tie-break/i.test(tied.rankingReasons[1]));

const legacy = buildTopsisDetail({ ...calculation, rows: calculation.rows.map(({ dPlus, dMinus, ...row }) => row) });
check('snapshot tanpa jarak dihitung ulang', near(legacy.ranking[0].preference, 1) && near(legacy.ranking[1].preference, 0));

console.log(`\n=== DETAIL TOPSIS UNIT RESULT: ${pass} passed, ${fail} failed ===`);
process.exit(fail ? 1 : 0);

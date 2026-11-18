/**
 * Uji unit mesin TOPSIS Panambas.
 * Fokus: rumus yang dipakai halaman detail (normalisasi, A+/A−, D+/D−, Ci,
 * tie-break) benar-benar mereproduksi hasil mesin tanpa mengubahnya.
 *
 * Jalankan dari folder backend: npm run test:topsis
 */
import { calculateTopsis } from '../src/utils/topsis.js';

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

const criteria = [
  { id: 1, code: 'C1', name: 'Cahaya', weight: 50, attribute: 'benefit', sort_order: 1 },
  { id: 2, code: 'C2', name: 'Harga', weight: 30, attribute: 'cost', sort_order: 2 },
  { id: 3, code: 'C3', name: 'Perawatan', weight: 20, attribute: 'benefit', sort_order: 3 },
];

const plants = [
  { id: 1, name: 'Tanaman A', price: 100000, size: 'small', light: 'bright', water: 'weekly', humidity: 'medium', temp_min: 20, temp_max: 30, care: 'easy', pet_safe: 1 },
  { id: 2, name: 'Tanaman B', price: 150000, size: 'medium', light: 'medium', water: 'rare', humidity: 'low', temp_min: 18, temp_max: 26, care: 'medium', pet_safe: 0 },
  { id: 3, name: 'Tanaman C', price: 80000, size: 'large', light: 'full', water: 'frequent', humidity: 'high', temp_min: 22, temp_max: 32, care: 'hard', pet_safe: 1 },
];

const scoresMap = {
  1: { C1: 4, C2: 3, C3: 5 },
  2: { C1: 3, C2: 4, C3: 3 },
  3: { C1: 5, C2: 2, C3: 2 },
};

const consultation = {
  light: 'bright',
  temperature: 27,
  humidity: 'medium',
  area: 'medium',
  water: 'weekly',
  experience: 'beginner',
  budget: 500000,
  pet_owner: 0,
};

const result = calculateTopsis(plants, criteria, scoresMap, consultation);

check('three alternatives returned', result.rows.length === 3);
check('total weight 100', near(result.totalWeight, 100));
check('normalization metadata present', Boolean(result.normalization?.benefit && result.normalization?.cost));
check('no vector normalization claim', /tidak memakai normalisasi vektor/i.test(result.normalization.note));
check('denominators stored for every criterion', criteria.every((criterion) => Number.isFinite(Number(result.denominators[criterion.code]))));

check('decision score uses 50/50 weights', result.decisionScore?.baseWeight === 0.5 && result.decisionScore?.compatibilityWeight === 0.5);

for (const row of result.rows) {
  const label = `row #${row.rank} ${row.plant.name}`;

  // X = 0,5 base + 0,5 compat (dibulatkan 2 desimal)
  const expectedX = criteria.map((criterion) => Number((Number(row.base[criterion.code]) * 0.5 + Number(row.compat[criterion.code]) * 0.5).toFixed(2)));
  const actualX = criteria.map((criterion) => Number(row.values[criterion.code]));
  check(`${label}: X = 50% base + 50% compat`, expectedX.every((value, index) => near(value, actualX[index], 0.011)), `${expectedX} vs ${actualX}`);

  // Normalisasi benefit x/max, cost min/x
  const normalizationOk = criteria.every((criterion) => {
    const denominator = Number(result.denominators[criterion.code]);
    const expected = criterion.attribute === 'cost'
      ? Number((denominator / Number(row.values[criterion.code])).toFixed(4))
      : Number((Number(row.values[criterion.code]) / denominator).toFixed(4));
    return near(expected, row.normalized[criterion.code]);
  });
  check(`${label}: normalisasi sesuai atribut`, normalizationOk);

  // Y = R * weight/100
  const weightedOk = criteria.every((criterion) => {
    const expected = Number((Number(row.normalized[criterion.code]) * (criterion.weight / 100)).toFixed(4));
    return near(expected, row.weighted[criterion.code]);
  });
  check(`${label}: matriks terbobot Y`, weightedOk);

  // Rincian jarak: (Y − A)², jumlah, akar kuadrat
  const distanceOk = criteria.every((criterion) => {
    const plusDiff = Number((Number(row.weighted[criterion.code]) - Number(result.idealPositive[criterion.code])).toFixed(4));
    const minusDiff = Number((Number(row.weighted[criterion.code]) - Number(result.idealNegative[criterion.code])).toFixed(4));
    return near(row.distance.dPlusTerms[criterion.code].difference, plusDiff)
      && near(row.distance.dPlusTerms[criterion.code].squared, Number((plusDiff ** 2).toFixed(6)))
      && near(row.distance.dMinusTerms[criterion.code].difference, minusDiff)
      && near(row.distance.dMinusTerms[criterion.code].squared, Number((minusDiff ** 2).toFixed(6)));
  });
  check(`${label}: rincian selisih dan kuadrat`, distanceOk);

  const dPlusSum = criteria.reduce((sum, criterion) => sum + row.distance.dPlusTerms[criterion.code].squared, 0);
  const dMinusSum = criteria.reduce((sum, criterion) => sum + row.distance.dMinusTerms[criterion.code].squared, 0);
  check(`${label}: D+ = sqrt(sum)`, near(Number(Math.sqrt(dPlusSum).toFixed(4)), row.dPlus, 0.0002));
  check(`${label}: D− = sqrt(sum)`, near(Number(Math.sqrt(dMinusSum).toFixed(4)), row.dMinus, 0.0002));

  const expectedCi = row.dPlus + row.dMinus === 0 ? 0 : Number((row.dMinus / (row.dPlus + row.dMinus)).toFixed(4));
  check(`${label}: Ci = D−/(D++D−)`, near(expectedCi, row.preference));
}

check('A+ is column max', criteria.every((criterion) => {
  const values = result.rows.map((row) => Number(row.weighted[criterion.code]));
  return near(Math.max(...values), result.idealPositive[criterion.code]);
}));

check('A− is column min', criteria.every((criterion) => {
  const values = result.rows.map((row) => Number(row.weighted[criterion.code]));
  return near(Math.min(...values), result.idealNegative[criterion.code]);
}));

check('ranking descending by preference', result.rows.every((row, index) => index === 0 || result.rows[index - 1].preference >= row.preference));
check('ranks assigned sequentially', result.rows.every((row, index) => row.rank === index + 1));

// Tie-break: dua tanaman identik, harga berbeda -> yang lebih murah menang.
const tiePlants = [
  { ...plants[0], id: 10, name: 'Mahal', price: 200000 },
  { ...plants[0], id: 11, name: 'Murah', price: 90000 },
];
const tieScores = { 10: { ...scoresMap[1] }, 11: { ...scoresMap[1] } };
const tie = calculateTopsis(tiePlants, criteria, tieScores, consultation);
check('tie-break equal preference', near(tie.rows[0].preference, tie.rows[1].preference));
check('tie-break cheaper plant ranks first', tie.rows[0].plant.name === 'Murah', JSON.stringify(tie.rows.map((row) => [row.plant.name, row.plant.price, row.preference])));

// Filter hewan dan anggaran tidak mengubah data masukan.
const petResult = calculateTopsis(plants, criteria, scoresMap, { ...consultation, pet_owner: 1 });
check('pet owner filter excludes non-pet-safe plants', petResult.rows.every((row) => Boolean(row.plant.pet_safe)) && petResult.excluded.length === 1);
check('exclusion reason is informative', /hewan/i.test(petResult.excluded[0].reason));
check('input plants not mutated', plants.length === 3 && plants[0].name === 'Tanaman A');

console.log(`\n=== TOPSIS UNIT RESULT: ${pass} passed, ${fail} failed ===`);
process.exit(fail ? 1 : 0);

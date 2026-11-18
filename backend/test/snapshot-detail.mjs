/**
 * Uji integritas detail TOPSIS memakai snapshot konsultasi nyata di database.
 *
 * Skrip ini TIDAK mengubah data, tidak menjalankan seed, dan tidak mencetak
 * kredensial. Ia memastikan angka yang ditampilkan halaman detail benar-benar
 * mereproduksi snapshot tersimpan, baik snapshot baru (memuat rincian jarak)
 * maupun snapshot lama (rincian dihitung ulang oleh helper frontend).
 *
 * Jalankan dari folder backend: npm run test:snapshot
 */
import { query, pool } from '../src/config/db.js';
import { buildTopsisDetail } from '../../frontend/src/lib/topsisDetail.js';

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

const near = (a, b, epsilon = 0.00011) => Math.abs(Number(a) - Number(b)) <= epsilon;

function parseCalculation(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value;
}

function verifySnapshot(label, record) {
  const snapshot = parseCalculation(record.calculation);
  check(`${label}: snapshot terbaca`, Boolean(snapshot?.criteria?.length && snapshot?.rows?.length));
  if (!snapshot?.criteria?.length || !snapshot?.rows?.length) return;

  const detail = buildTopsisDetail(snapshot);
  check(`${label}: total bobot 100%`, near(detail.totalWeight, 100), String(detail.totalWeight));
  check(`${label}: kriteria terurut`, detail.criteria.every((criterion, index) =>
    index === 0 || detail.criteria[index - 1].code <= criterion.code));

  for (const criterion of detail.criteria) {
    const code = criterion.code;
    const column = detail.rows.map((row) => Number(row.values?.[code] ?? 0));
    const expectedDenominator = criterion.attribute === 'cost'
      ? Math.min(...column)
      : Math.max(...column);
    check(`${label}: ${code} pembagi normalisasi`, near(detail.denominators[code], expectedDenominator),
      `${detail.denominators[code]} vs ${expectedDenominator}`);

    const weightedColumn = detail.rows.map((row) => Number(row.weighted?.[code] ?? 0));
    check(`${label}: ${code} A+`, near(detail.idealPositive[code], Math.max(...weightedColumn)));
    check(`${label}: ${code} A−`, near(detail.idealNegative[code], Math.min(...weightedColumn)));

    for (const row of detail.rows) {
      const x = Number(row.values?.[code] ?? 0);
      const expectedR = criterion.attribute === 'cost'
        ? Number((Number(detail.denominators[code]) / x).toFixed(4))
        : Number((x / Number(detail.denominators[code])).toFixed(4));
      check(`${label}: ${row.plantName} ${code} R`, near(row.normalized?.[code], expectedR),
        `${row.normalized?.[code]} vs ${expectedR}`);
      const expectedY = Number((Number(row.normalized?.[code]) * Number(criterion.weight) / 100).toFixed(4));
      check(`${label}: ${row.plantName} ${code} Y`, near(row.weighted?.[code], expectedY),
        `${row.weighted?.[code]} vs ${expectedY}`);
    }
  }

  for (const row of detail.rows) {
    let plusSum = 0;
    let minusSum = 0;
    for (const criterion of detail.criteria) {
      const code = criterion.code;
      const y = Number(row.weighted?.[code] ?? 0);
      const plusDiff = Number((y - Number(detail.idealPositive[code])).toFixed(4));
      const minusDiff = Number((y - Number(detail.idealNegative[code])).toFixed(4));
      plusSum += plusDiff ** 2;
      minusSum += minusDiff ** 2;
      check(`${label}: ${row.plantName} ${code} selisih D+`, near(row.dPlusTerms?.[code]?.difference, plusDiff));
      check(`${label}: ${row.plantName} ${code} selisih D−`, near(row.dMinusTerms?.[code]?.difference, minusDiff));
    }
    check(`${label}: ${row.plantName} D+`, near(row.dPlus, Number(Math.sqrt(plusSum).toFixed(4))),
      `${row.dPlus} vs ${Math.sqrt(plusSum).toFixed(4)}`);
    check(`${label}: ${row.plantName} D−`, near(row.dMinus, Number(Math.sqrt(minusSum).toFixed(4))),
      `${row.dMinus} vs ${Math.sqrt(minusSum).toFixed(4)}`);
    const ci = row.dPlus + row.dMinus === 0
      ? 0
      : Number((row.dMinus / (row.dPlus + row.dMinus)).toFixed(4));
    check(`${label}: ${row.plantName} Ci`, near(row.preference, ci), `${row.preference} vs ${ci}`);
  }

  check(`${label}: ranking menurun`, detail.ranking.every((row, index) =>
    index === 0 || detail.ranking[index - 1].preference >= row.preference));
  check(`${label}: peringkat 1..n`, detail.ranking.every((row, index) => row.rank === index + 1));

  const top = detail.ranking[0];
  const first = detail.criteria[0];
  console.log(`  Ringkasan #${record.id}: ${detail.ranking.length} alternatif · juara ${top.plantName} · D+ ${top.dPlus} · D− ${top.dMinus} · Ci ${top.preference}`);
  console.log(`  Contoh ${first.code}: pembagi ${detail.denominators[first.code]} · x=${top.values[first.code]} → r=${top.normalized[first.code]} → y=${top.weighted[first.code]}`);
  console.log(`  Rincian jarak tersimpan: ${detail.hasStoredDistance}`);
}

const latest = await query(
  'SELECT id, created_at AS createdAt, calculation FROM consultations WHERE calculation IS NOT NULL ORDER BY id DESC LIMIT 1'
);
const oldest = await query(
  'SELECT id, created_at AS createdAt, calculation FROM consultations WHERE calculation IS NOT NULL ORDER BY id ASC LIMIT 1'
);

check('terdapat snapshot konsultasi', latest.length > 0);
if (latest.length) verifySnapshot('snapshot terbaru', latest[0]);
if (oldest.length && oldest[0].id !== latest[0].id) verifySnapshot('snapshot lama', oldest[0]);

await pool.end();
console.log(`\n=== SNAPSHOT TOPSIS RESULT: ${pass} passed, ${fail} failed ===`);
process.exit(fail ? 1 : 0);

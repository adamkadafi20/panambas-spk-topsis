/**
 * Menyusun detail perhitungan TOPSIS dari snapshot konsultasi.
 *
 * Sumber utama: snapshot tersimpan (calculation) saat konsultasi dibuat.
 * Snapshot lama belum memiliki `denominators` dan rincian jarak, sehingga
 * nilai tersebut dihitung ulang dari angka yang tersimpan tanpa mengubah
 * rumus atau hasil akhir. Semua pembulatan mengikuti mesin TOPSIS backend.
 */

const round = (value, digits = 4) => Number(Number(value || 0).toFixed(digits));

function normalizeCriteria(criteria = []) {
  return [...criteria]
    .map((criterion) => ({
      code: criterion.code,
      name: criterion.name || criterion.code,
      weight: Number(criterion.weight || 0),
      attribute: criterion.attribute === 'cost' ? 'cost' : 'benefit',
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

function computeDenominators(rows, criteria) {
  const denominators = {};
  for (const criterion of criteria) {
    const column = rows.map((row) => Number(row.values?.[criterion.code] ?? 0));
    denominators[criterion.code] = criterion.attribute === 'cost'
      ? round(Math.min(...column), 4)
      : round(Math.max(...column), 4);
  }
  return denominators;
}

function computeDistance(row, criteria, idealPositive, idealNegative) {
  if (row.distance?.dPlusTerms && row.distance?.dMinusTerms) return row.distance;

  const dPlusTerms = {};
  const dMinusTerms = {};
  let dPlusSum = 0;
  let dMinusSum = 0;
  for (const criterion of criteria) {
    const value = Number(row.weighted?.[criterion.code] ?? 0);
    const positiveDiff = round(value - Number(idealPositive?.[criterion.code] ?? 0), 4);
    const negativeDiff = round(value - Number(idealNegative?.[criterion.code] ?? 0), 4);
    dPlusTerms[criterion.code] = { difference: positiveDiff, squared: round(positiveDiff ** 2, 6) };
    dMinusTerms[criterion.code] = { difference: negativeDiff, squared: round(negativeDiff ** 2, 6) };
    dPlusSum += positiveDiff ** 2;
    dMinusSum += negativeDiff ** 2;
  }
  return {
    dPlusTerms,
    dMinusTerms,
    dPlusSum: round(dPlusSum, 6),
    dMinusSum: round(dMinusSum, 6),
  };
}

const fixed = (value, digits = 4) => Number(value || 0).toFixed(digits);

function decisionSteps(ranking, criteria) {
  return ranking.map((row) => ({
    plantId: row.plantId,
    plantName: row.plantName,
    rank: row.rank,
    cells: criteria.map((criterion) => {
      const base = Number(row.base?.[criterion.code] ?? 0);
      const compat = Number(row.compat?.[criterion.code] ?? 0);
      const value = Number(row.values?.[criterion.code] ?? 0);
      return {
        code: criterion.code,
        name: criterion.name,
        base,
        compat,
        value,
        formula: `0,5 × ${fixed(base, 2)} + 0,5 × ${fixed(compat, 2)} = ${fixed(value, 2)}`,
      };
    }),
  }));
}

function normalizationSteps(ranking, criteria, denominators) {
  return criteria.map((criterion) => {
    const denominator = Number(denominators?.[criterion.code] ?? 0);
    return {
      ...criterion,
      denominator,
      denominatorLabel: criterion.attribute === 'cost' ? 'min' : 'max',
      cells: ranking.map((row) => {
        const input = Number(row.values?.[criterion.code] ?? 0);
        const output = Number(row.normalized?.[criterion.code] ?? 0);
        return {
          plantId: row.plantId,
          plantName: row.plantName,
          input,
          output,
          formula: criterion.attribute === 'cost'
            ? `${fixed(denominator, 4)} ÷ ${fixed(input, 2)} = ${fixed(output, 4)}`
            : `${fixed(input, 2)} ÷ ${fixed(denominator, 4)} = ${fixed(output, 4)}`,
        };
      }),
    };
  });
}

function weightedSteps(ranking, criteria) {
  return criteria.map((criterion) => {
    const weightDecimal = round(Number(criterion.weight || 0) / 100, 4);
    return {
      ...criterion,
      weightDecimal,
      cells: ranking.map((row) => {
        const normalized = Number(row.normalized?.[criterion.code] ?? 0);
        const weighted = Number(row.weighted?.[criterion.code] ?? 0);
        return {
          plantId: row.plantId,
          plantName: row.plantName,
          normalized,
          weighted,
          formula: `${fixed(normalized, 4)} × ${fixed(weightDecimal, 4)} = ${fixed(weighted, 4)}`,
        };
      }),
    };
  });
}

function idealSteps(ranking, criteria, idealPositive, idealNegative) {
  return criteria.map((criterion) => {
    const column = ranking.map((row) => ({
      plantId: row.plantId,
      plantName: row.plantName,
      value: Number(row.weighted?.[criterion.code] ?? 0),
    }));
    const positiveValue = Number(idealPositive?.[criterion.code] ?? Math.max(...column.map((item) => item.value)));
    const negativeValue = Number(idealNegative?.[criterion.code] ?? Math.min(...column.map((item) => item.value)));
    const positive = column.find((item) => item.value === positiveValue) || column[0] || null;
    const negative = column.find((item) => item.value === negativeValue) || column[0] || null;
    return {
      ...criterion,
      positiveValue,
      negativeValue,
      positive,
      negative,
      rule: 'A+ = nilai terbesar kolom Y; A− = nilai terkecil kolom Y.',
    };
  });
}

function rankingReasons(ranking) {
  return ranking.map((row, index) => {
    if (index === 0) {
      return `Ci tertinggi (${fixed(row.preference, 4)}); jarak ke A+ paling kecil dan jarak ke A− paling besar di antara alternatif.`;
    }
    const previous = ranking[index - 1];
    if (row.preference < previous.preference) {
      return `Ci ${fixed(row.preference, 4)} lebih kecil dari ${previous.plantName} (${fixed(previous.preference, 4)}), sehingga berada di peringkat ${index + 1}.`;
    }
    return `Ci sama dengan ${previous.plantName} (${fixed(previous.preference, 4)}); harga ${fixed(row.price, 0)} lebih rendah sehingga diurutkan setelahnya sesuai tie-break.`;
  });
}

export function buildTopsisDetail(calculation) {
  const criteria = normalizeCriteria(calculation?.criteria || []);
  const sourceRows = Array.isArray(calculation?.rows) ? calculation.rows : [];
  const excluded = Array.isArray(calculation?.excluded) ? calculation.excluded : [];
  const totalWeight = Number(calculation?.totalWeight ?? criteria.reduce((sum, item) => sum + item.weight, 0));

  const rows = sourceRows.map((row) => ({
    plantId: row.plantId,
    plantName: row.plantName || row.plant?.name || `Tanaman ${row.plantId}`,
    price: Number(row.price || row.plant?.price || 0),
    base: row.base || {},
    compat: row.compat || {},
    values: row.values || {},
    normalized: row.normalized || {},
    weighted: row.weighted || {},
    dPlus: Number(row.dPlus || 0),
    dMinus: Number(row.dMinus || 0),
    preference: Number(row.preference || 0),
    rank: Number(row.rank || 0),
    reasons: Array.isArray(row.reasons) ? row.reasons : [],
  }));

  const denominators = calculation?.denominators || computeDenominators(rows, criteria);
  const idealPositive = calculation?.idealPositive || {};
  const idealNegative = calculation?.idealNegative || {};

  const detailedRows = rows.map((row) => {
    const distance = computeDistance(row, criteria, idealPositive, idealNegative);
    const ciDenominator = round(row.dPlus + row.dMinus, 4);
    const computedPreference = ciDenominator === 0 ? 0 : round(row.dMinus / ciDenominator, 4);
    return {
      ...row,
      ...distance,
      ciNumerator: row.dMinus,
      ciDenominator,
      computedPreference,
      preference: row.preference || computedPreference,
    };
  });

  const ranking = [...detailedRows].sort((a, b) => {
    if (b.preference !== a.preference) return b.preference - a.preference;
    return a.price - b.price;
  });
  ranking.forEach((row, index) => {
    if (!row.rank) row.rank = index + 1;
  });

  const decisions = decisionSteps(ranking, criteria);
  const normalizations = normalizationSteps(ranking, criteria, denominators);
  const weights = weightedSteps(ranking, criteria);
  const ideals = idealSteps(ranking, criteria, idealPositive, idealNegative);
  const preferences = ranking.map((row) => ({
    ...row,
    formula: `${fixed(row.dMinus, 4)} ÷ (${fixed(row.dPlus, 4)} + ${fixed(row.dMinus, 4)}) = ${fixed(row.preference, 4)}`,
  }));
  const reasons = rankingReasons(ranking);

  return {
    criteria,
    rows: detailedRows,
    ranking,
    excluded,
    totalWeight: round(totalWeight, 2),
    denominators,
    idealPositive,
    idealNegative,
    decisions,
    normalizations,
    weights,
    ideals,
    preferences,
    rankingReasons: reasons,
    method: calculation?.method || 'TOPSIS',
    normalization: calculation?.normalization || {
      benefit: 'x / max(kolom)',
      cost: 'min(kolom) / x',
      note: 'Panambas tidak memakai normalisasi vektor (akar jumlah kuadrat) pada tahap normalisasi.',
    },
    decisionScore: calculation?.decisionScore || {
      formula: 'x = 50% skor dasar admin + 50% skor kecocokan preferensi',
    },
    tieBreak: calculation?.tieBreak || 'Nilai preferensi lebih tinggi; bila sama, harga lebih rendah.',
    calculatedAt: calculation?.calculatedAt || null,
    hasStoredDistance: sourceRows.some((row) => Boolean(row.distance)),
  };
}

/**
 * Snapshot dianggap lengkap bila kriteria, baris, matriks X/R/Y, jarak, dan
 * preferensi tersimpan. Helper ini dipakai UI untuk menolak menampilkan angka
 * perkiraan pada snapshot yang tidak lengkap.
 */
export function isTopsisDetailComplete(detail) {
  const criteria = detail?.criteria || [];
  const rows = detail?.rows || [];
  return criteria.length > 0
    && rows.length > 0
    && rows.every((row) => row.values
      && row.normalized
      && row.weighted
      && Object.prototype.hasOwnProperty.call(row, 'dPlus')
      && Object.prototype.hasOwnProperty.call(row, 'dMinus')
      && Object.prototype.hasOwnProperty.call(row, 'preference'));
}

export const TOPSIS_STAGES = [
  'Matriks keputusan (X)',
  'Normalisasi (R)',
  'Matriks terbobot (Y)',
  'Solusi ideal A+ dan A−',
  'Jarak D+ dan D−',
  'Nilai preferensi (Ci)',
  'Peringkat & tie-break',
];

export default buildTopsisDetail;

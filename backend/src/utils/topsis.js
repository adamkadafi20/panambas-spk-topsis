/**
 * Mesin perhitungan TOPSIS Panambas.
 * Rumus mengikuti tahapan standar TOPSIS:
 * 1. Matriks keputusan (skor dasar admin + skor kecocokan preferensi)
 * 2. Normalisasi (benefit: x/max, cost: min/x)
 * 3. Matriks normalisasi terbobot
 * 4. Solusi ideal positif (A+) dan negatif (A-)
 * 5. Jarak D+ dan D-
 * 6. Nilai preferensi Ci = D- / (D+ + D-)
 */

const SCORE_BY_DIFF = [5, 4, 2.5, 1];
const LIGHT = { low: 1, medium: 2, bright: 3, full: 4 };
const WATER = { rare: 1, weekly: 2, frequent: 3, daily: 4 };
const HUMIDITY = { low: 1, medium: 2, high: 3 };
const AREA = { small: 1, medium: 2, large: 3 };
const SIZE = { small: 1, medium: 2, large: 3 };

const LABELS = {
  light: { low: 'cahaya rendah', medium: 'cahaya sedang', bright: 'cahaya terang tidak langsung', full: 'cahaya matahari langsung' },
  water: { rare: 'penyiraman jarang', weekly: 'penyiraman mingguan', frequent: 'penyiraman 2–3x seminggu', daily: 'penyiraman harian' },
  humidity: { low: 'kelembapan rendah', medium: 'kelembapan sedang', high: 'kelembapan tinggi' },
  area: { small: 'area kecil', medium: 'area sedang', large: 'area luas' },
  care: { easy: 'mudah', medium: 'sedang', hard: 'sulit' },
  experience: { beginner: 'pemula', intermediate: 'menengah', expert: 'berpengalaman' },
};

const diffScore = (a, b, map) => {
  const diff = Math.abs((map[a] ?? 1) - (map[b] ?? 1));
  return SCORE_BY_DIFF[Math.min(diff, 3)];
};

const round = (value, digits = 4) => Number(Number(value).toFixed(digits));

function temperatureScore(plant, temperature) {
  if (temperature >= plant.temp_min && temperature <= plant.temp_max) return 5;
  const distance = temperature < plant.temp_min ? plant.temp_min - temperature : temperature - plant.temp_max;
  if (distance <= 3) return 4;
  if (distance <= 6) return 2;
  return 1;
}

function careScore(plantCare, experience) {
  const table = {
    beginner: { easy: 5, medium: 3, hard: 1 },
    intermediate: { easy: 5, medium: 4, hard: 2 },
    expert: { easy: 5, medium: 5, hard: 4 },
  };
  return table[experience]?.[plantCare] ?? 3;
}

function budgetScore(price, budget) {
  if (!budget) return 3;
  const ratio = price / budget;
  if (ratio <= 0.6) return 5;
  if (ratio <= 0.85) return 4.5;
  if (ratio <= 1) return 4;
  if (ratio <= 1.25) return 2.5;
  return 1;
}

function compatibility(plant, consultation, criterionCode) {
  switch (criterionCode) {
    case 'C1':
      return diffScore(plant.light, consultation.light, LIGHT);
    case 'C2':
      return temperatureScore(plant, Number(consultation.temperature));
    case 'C3':
      return diffScore(plant.humidity, consultation.humidity, HUMIDITY);
    case 'C4':
      return diffScore(plant.size, consultation.area, SIZE) * 0.8 + 1;
    case 'C5':
      return diffScore(plant.water, consultation.water, WATER);
    case 'C6':
      return careScore(plant.care, consultation.experience);
    case 'C7':
      return budgetScore(Number(plant.price), Number(consultation.budget));
    case 'C8':
      return consultation.pet_owner ? (plant.pet_safe ? 5 : 1) : plant.pet_safe ? 5 : 3.5;
    default:
      return 3;
  }
}

function reasonFor(code, plant, consultation) {
  switch (code) {
    case 'C1':
      return `Kebutuhan ${LABELS.light[plant.light]} sesuai dengan kondisi ruangan.`;
    case 'C2':
      return `Suhu ideal ${plant.temp_min}–${plant.temp_max}°C, ruangan Anda ${consultation.temperature}°C.`;
    case 'C3':
      return `Tanaman cocok pada ${LABELS.humidity[plant.humidity]}, sesuai kondisi ruangan.`;
    case 'C4':
      return `Ukuran tanaman pas untuk ${LABELS.area[consultation.area]}.`;
    case 'C5':
      return `Rutinitas ${LABELS.water[plant.water]} cocok dengan kebiasaan Anda.`;
    case 'C6':
      return `Tingkat perawatan ${LABELS.care[plant.care]} sesuai untuk perawat ${LABELS.experience[consultation.experience]}.`;
    case 'C7':
      return `Harga Rp ${Number(plant.price).toLocaleString('id-ID')} masih dalam anggaran.`;
    case 'C8':
      return consultation.pet_owner
        ? 'Aman untuk hewan peliharaan di rumah.'
        : 'Tidak menimbulkan risiko bagi hewan peliharaan.';
    default:
      return '';
  }
}

/**
 * @param {Array} plants daftar tanaman (object dengan atribut tanaman)
 * @param {Array} criteria daftar kriteria {code, weight, attribute}
 * @param {Object} scoresMap { [plantId]: { [criteriaCode]: score } }
 * @param {Object} consultation preferensi pelanggan
 */
export function calculateTopsis(plants, criteria, scoresMap, consultationInput) {
  // Normalisasi nama field: route mengirim `petOwner`, snapshot/history memakai `pet_owner`.
  const consultation = {
    ...consultationInput,
    pet_owner: Number(consultationInput.pet_owner ?? consultationInput.petOwner ?? 0) ? 1 : 0,
  };
  const petOwner = Boolean(consultation.pet_owner);
  const budget = Number(consultation.budget) || 0;
  const excluded = [];
  const eligible = [];

  for (const plant of plants) {
    if (petOwner && !plant.pet_safe) {
      excluded.push({ plantId: plant.id, name: plant.name, reason: 'Tidak aman untuk hewan peliharaan' });
      continue;
    }
    if (budget && Number(plant.price) > budget * 1.25) {
      excluded.push({ plantId: plant.id, name: plant.name, reason: 'Harga melebihi batas anggaran (+25%)' });
      continue;
    }
    eligible.push(plant);
  }

  const totalWeight = criteria.reduce((sum, c) => sum + Number(c.weight), 0);
  if (!eligible.length || !criteria.length) {
    return { rows: [], excluded, criteria, totalWeight, idealPositive: {}, idealNegative: {} };
  }

  const matrix = eligible.map((plant) => {
    const values = {};
    const base = {};
    const compat = {};
    for (const criterion of criteria) {
      const baseScore = Number(scoresMap[plant.id]?.[criterion.code] ?? 3);
      const compatScore = compatibility(plant, consultation, criterion.code);
      base[criterion.code] = round(baseScore, 2);
      compat[criterion.code] = round(compatScore, 2);
      values[criterion.code] = round(baseScore * 0.5 + compatScore * 0.5, 2);
    }
    return { plant, values, base, compat };
  });

  const denominators = {};
  for (const criterion of criteria) {
    const column = matrix.map((row) => row.values[criterion.code]);
    denominators[criterion.code] =
      criterion.attribute === 'cost' ? Math.min(...column) : Math.max(...column);
  }

  const normalized = matrix.map((row) => {
    const values = {};
    for (const criterion of criteria) {
      const denom = denominators[criterion.code] || 1;
      values[criterion.code] =
        criterion.attribute === 'cost'
          ? round(denom / (row.values[criterion.code] || denom), 4)
          : round(row.values[criterion.code] / denom, 4);
    }
    return { ...row, normalized: values };
  });

  const weighted = normalized.map((row) => {
    const values = {};
    for (const criterion of criteria) {
      values[criterion.code] = round(row.normalized[criterion.code] * (Number(criterion.weight) / 100), 4);
    }
    return { ...row, weighted: values };
  });

  const idealPositive = {};
  const idealNegative = {};
  for (const criterion of criteria) {
    const column = weighted.map((row) => row.weighted[criterion.code]);
    idealPositive[criterion.code] = round(Math.max(...column), 4);
    idealNegative[criterion.code] = round(Math.min(...column), 4);
  }

  const rows = weighted.map((row) => {
    let dPlus = 0;
    let dMinus = 0;
    const dPlusTerms = {};
    const dMinusTerms = {};
    for (const criterion of criteria) {
      const value = row.weighted[criterion.code];
      const positiveDiff = round(value - idealPositive[criterion.code], 4);
      const negativeDiff = round(value - idealNegative[criterion.code], 4);
      dPlusTerms[criterion.code] = { difference: positiveDiff, squared: round(positiveDiff ** 2, 6) };
      dMinusTerms[criterion.code] = { difference: negativeDiff, squared: round(negativeDiff ** 2, 6) };
      dPlus += (value - idealPositive[criterion.code]) ** 2;
      dMinus += (value - idealNegative[criterion.code]) ** 2;
    }
    const dPlusSum = round(dPlus, 6);
    const dMinusSum = round(dMinus, 6);
    dPlus = round(Math.sqrt(dPlus), 4);
    dMinus = round(Math.sqrt(dMinus), 4);
    const preference = dPlus + dMinus === 0 ? 0 : round(dMinus / (dPlus + dMinus), 4);

    const reasons = criteria
      .map((criterion) => ({
        code: criterion.code,
        name: criterion.name,
        compat: row.compat[criterion.code],
        text: reasonFor(criterion.code, row.plant, consultation),
      }))
      .filter((item) => item.compat >= 4)
      .sort((a, b) => b.compat - a.compat)
      .slice(0, 3);

    return {
      plantId: row.plant.id,
      plant: row.plant,
      base: row.base,
      compat: row.compat,
      values: row.values,
      normalized: row.normalized,
      weighted: row.weighted,
      distance: {
        dPlusTerms,
        dMinusTerms,
        dPlusSum,
        dMinusSum,
      },
      dPlus,
      dMinus,
      preference,
      reasons,
    };
  });

  rows.sort((a, b) => b.preference - a.preference || a.plant.price - b.plant.price);
  rows.forEach((row, index) => {
    row.rank = index + 1;
  });

  return {
    rows,
    excluded,
    criteria,
    totalWeight: round(totalWeight, 2),
    denominators,
    idealPositive,
    idealNegative,
    normalization: {
      benefit: 'x / max(kolom)',
      cost: 'min(kolom) / x',
      note: 'Panambas tidak memakai normalisasi vektor (akar jumlah kuadrat) pada tahap normalisasi.',
    },
    decisionScore: {
      formula: 'x = 50% skor dasar admin + 50% skor kecocokan preferensi',
      baseWeight: 0.5,
      compatibilityWeight: 0.5,
    },
    tieBreak: 'Nilai preferensi lebih tinggi; bila sama, harga lebih rendah.',
    calculatedAt: new Date().toISOString(),
  };
}

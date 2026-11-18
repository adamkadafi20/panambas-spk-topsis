import { Router } from 'express';
import { query, pool } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { calculateTopsis } from '../utils/topsis.js';

const router = Router();
router.use(requireAuth);

const ENUMS = {
  light: ['low', 'medium', 'bright', 'full'],
  humidity: ['low', 'medium', 'high'],
  area: ['small', 'medium', 'large'],
  water: ['rare', 'weekly', 'frequent', 'daily'],
  experience: ['beginner', 'intermediate', 'expert'],
};

function validate(body) {
  const errors = [];
  const data = {
    light: body.light,
    temperature: Number(body.temperature),
    humidity: body.humidity,
    area: body.area,
    water: body.water,
    experience: body.experience,
    budget: Number(body.budget),
    petOwner: body.petOwner ? 1 : 0,
    notes: String(body.notes || '').trim(),
    photo: String(body.photo || '').trim() || null,
  };
  for (const [field, options] of Object.entries(ENUMS)) {
    if (!options.includes(data[field])) errors.push(`Pilihan ${field} tidak valid.`);
  }
  if (!Number.isFinite(data.temperature) || data.temperature < 10 || data.temperature > 45) {
    errors.push('Suhu ruangan harus antara 10°C dan 45°C.');
  }
  if (!Number.isFinite(data.budget) || data.budget < 10000) {
    errors.push('Anggaran minimal Rp 10.000.');
  }
  if (data.notes.length > 1000) errors.push('Catatan maksimal 1000 karakter.');
  return { errors, data };
}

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

const CONSULTATION_FIELDS = `c.id, c.user_id AS userId, c.light, c.temperature, c.humidity, c.area,
  c.water, c.experience, c.budget, c.pet_owner AS petOwner, c.notes, c.photo,
  c.eligible_count AS eligibleCount, c.excluded_count AS excludedCount, c.created_at AS createdAt,
  u.name AS userName, u.email AS userEmail`;

router.post('/', asyncHandler(async (req, res) => {
  const { errors, data } = validate(req.body || {});
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  const weightRows = await query('SELECT COALESCE(SUM(weight), 0) AS total FROM criteria');
  const totalWeight = Number(Number(weightRows[0].total).toFixed(2));
  if (Math.abs(totalWeight - 100) > 0.01) {
    return res.status(422).json({
      message: `Perhitungan belum dapat dijalankan. Total bobot kriteria saat ini ${totalWeight}% dan harus 100%. Hubungi admin.`,
    });
  }

  const plants = await query('SELECT * FROM plants ORDER BY id');
  const criteria = await query('SELECT * FROM criteria ORDER BY sort_order');
  const scoreRows = await query('SELECT plant_id AS plantId, criteria_id AS criteriaId, score FROM plant_scores');
  const criteriaById = Object.fromEntries(criteria.map((item) => [item.id, item.code]));
  const scoresMap = {};
  for (const row of scoreRows) {
    scoresMap[row.plantId] ??= {};
    const code = criteriaById[row.criteriaId];
    if (code) scoresMap[row.plantId][code] = Number(row.score);
  }

  const result = calculateTopsis(plants, criteria, scoresMap, data);
  if (!result.rows.length) {
    return res.status(422).json({
      message: 'Tidak ada tanaman yang memenuhi kriteria kelayakan. Coba naikkan anggaran atau matikan filter hewan peliharaan.',
      excluded: result.excluded,
    });
  }

  const connection = await pool.getConnection();
  let consultationId;
  try {
    await connection.beginTransaction();
    const snapshot = {
      method: 'TOPSIS',
      criteria: result.criteria,
      idealPositive: result.idealPositive,
      idealNegative: result.idealNegative,
      denominators: result.denominators,
      normalization: result.normalization,
      decisionScore: result.decisionScore,
      tieBreak: result.tieBreak,
      totalWeight: result.totalWeight,
      excluded: result.excluded,
      rows: result.rows.map((row) => ({
        plantId: row.plantId,
        plantName: row.plant.name,
        price: row.plant.price,
        base: row.base,
        compat: row.compat,
        values: row.values,
        normalized: row.normalized,
        weighted: row.weighted,
        distance: row.distance,
        dPlus: row.dPlus,
        dMinus: row.dMinus,
        preference: row.preference,
        rank: row.rank,
        reasons: row.reasons.map((reason) => reason.text),
      })),
      calculatedAt: result.calculatedAt,
    };

    const [insert] = await connection.execute(
      `INSERT INTO consultations
       (user_id, light, temperature, humidity, area, water, experience, budget, pet_owner, notes, photo,
        eligible_count, excluded_count, calculation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, data.light, data.temperature, data.humidity, data.area, data.water, data.experience,
        data.budget, data.petOwner, data.notes || null, data.photo, result.rows.length,
        result.excluded.length, JSON.stringify(snapshot)]
    );
    consultationId = insert.insertId;

    for (const row of result.rows) {
      await connection.execute(
        'INSERT INTO recommendations (consultation_id, plant_id, score, rank_no, reason) VALUES (?, ?, ?, ?, ?)',
        [consultationId, row.plantId, row.preference, row.rank, row.reasons.map((reason) => reason.text).join(' ')]
      );
    }
    await connection.execute(
      'INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)',
      [req.user.id, 'consultation', `${req.user.name} menyelesaikan konsultasi tanaman`]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  const [consultation] = await query(
    `SELECT ${CONSULTATION_FIELDS} FROM consultations c JOIN users u ON u.id = c.user_id WHERE c.id = ?`,
    [consultationId]
  );
  res.status(201).json({
    message: 'Konsultasi berhasil diproses.',
    consultationId,
    consultation,
    result,
  });
}));

router.get('/', asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.user.role !== 'admin') {
    where.push('c.user_id = ?');
    params.push(req.user.id);
  }
  if (req.query.q) {
    where.push('(u.name LIKE ? OR c.notes LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`);
  }
  const limit = Math.min(Number(req.query.limit) || 100, 200);

  const rows = await query(
    `SELECT ${CONSULTATION_FIELDS},
      (SELECT p.name FROM recommendations r JOIN plants p ON p.id = r.plant_id
        WHERE r.consultation_id = c.id ORDER BY r.rank_no ASC LIMIT 1) AS topPlant,
      (SELECT p.image FROM recommendations r JOIN plants p ON p.id = r.plant_id
        WHERE r.consultation_id = c.id ORDER BY r.rank_no ASC LIMIT 1) AS topImage,
      (SELECT r.score FROM recommendations r WHERE r.consultation_id = c.id
        ORDER BY r.rank_no ASC LIMIT 1) AS topScore
     FROM consultations c JOIN users u ON u.id = c.user_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY c.created_at DESC LIMIT ${limit}`,
    params
  );
  res.json({ consultations: rows });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const rows = await query(
    `SELECT ${CONSULTATION_FIELDS}, c.calculation FROM consultations c
     JOIN users u ON u.id = c.user_id WHERE c.id = ?`,
    [id]
  );
  if (!rows.length) return res.status(404).json({ message: 'Riwayat konsultasi tidak ditemukan.' });
  const consultation = rows[0];
  if (req.user.role !== 'admin' && consultation.userId !== req.user.id) {
    return res.status(403).json({ message: 'Anda tidak memiliki akses ke konsultasi ini.' });
  }

  const recommendations = await query(
    `SELECT r.id, r.rank_no AS rankNo, r.score, r.reason, p.id AS plantId, p.slug, p.name, p.latin_name AS latinName,
      p.category, p.price, p.size, p.light, p.water, p.humidity, p.care, p.pet_safe AS petSafe,
      p.temp_min AS tempMin, p.temp_max AS tempMax, p.image
     FROM recommendations r JOIN plants p ON p.id = r.plant_id
     WHERE r.consultation_id = ? ORDER BY r.rank_no ASC`,
    [id]
  );

  const calculation = parseCalculation(consultation.calculation);
  delete consultation.calculation;

  res.json({
    consultation: {
      ...consultation,
      preferences: {
        light: consultation.light,
        temperature: consultation.temperature,
        humidity: consultation.humidity,
        area: consultation.area,
        water: consultation.water,
        experience: consultation.experience,
        budget: consultation.budget,
        petOwner: Boolean(consultation.petOwner),
        notes: consultation.notes,
        photo: consultation.photo,
      },
    },
    calculation,
    recommendations,
  });
}));

export default router;

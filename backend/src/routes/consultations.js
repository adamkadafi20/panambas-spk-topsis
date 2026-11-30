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

const MAX_BUDGET = 4294967295; // INT UNSIGNED
const MAX_PHOTO_LENGTH = 255; // VARCHAR(255)
const MAX_LIMIT = 200;

function parseBooleanField(value) {
  if (value === undefined) return { valid: true, value: 0 };
  if (typeof value === 'boolean') return { valid: true, value: value ? 1 : 0 };
  if (typeof value === 'number') {
    return value === 1 || value === 0
      ? { valid: true, value }
      : { valid: false, value: 0 };
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return { valid: true, value: 1 };
    if (normalized === 'false' || normalized === '0') return { valid: true, value: 0 };
  }
  return { valid: false, value: 0 };
}

function providedNumber(value) {
  if (value === undefined || value === null || value === '') return NaN;
  if (typeof value !== 'number' && typeof value !== 'string') return NaN;
  return Number(value);
}

function escapeLike(value) {
  return String(value).replace(/[!%_]/g, (character) => `!${character}`);
}

function parseLimit(value) {
  if (value === undefined || String(value).trim() === '') return { valid: true, value: 100 };
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return { valid: false, value: 100 };
  return { valid: true, value: Math.min(parsed, MAX_LIMIT) };
}

function parseConsultationId(value) {
  const text = String(value ?? '');
  if (!/^\d+$/.test(text)) return null;
  const id = Number(text);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function safeText(value, maxLength) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

/**
 * Audit skema: recommendations.consultation_id → consultations(id) ON DELETE CASCADE
 * di schema.sql maupun schema-tidb.sql. Pemeriksaan runtime menjaga deployment
 * yang skemanya berbeda: cascade dipakai bila ada, jika tidak baris turunan
 * dihapus eksplisit di dalam transaksi yang sama (tanpa double delete).
 */
async function hasRecommendationCascade(connection) {
  const [rows] = await connection.execute(
    `SELECT COUNT(*) AS total
       FROM information_schema.REFERENTIAL_CONSTRAINTS rc
       JOIN information_schema.KEY_COLUMN_USAGE kcu
         ON kcu.CONSTRAINT_SCHEMA = rc.CONSTRAINT_SCHEMA
        AND kcu.CONSTRAINT_NAME = rc.CONSTRAINT_NAME
      WHERE rc.CONSTRAINT_SCHEMA = DATABASE()
        AND kcu.TABLE_SCHEMA = DATABASE()
        AND kcu.TABLE_NAME = 'recommendations'
        AND kcu.COLUMN_NAME = 'consultation_id'
        AND rc.REFERENCED_TABLE_NAME = 'consultations'
        AND rc.DELETE_RULE = 'CASCADE'`
  );
  return Number(rows[0]?.total) > 0;
}

async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // Gagal rollback tidak boleh menutupi error asli untuk error handler.
    }
    throw error;
  } finally {
    connection.release();
  }
}

function validate(body) {
  const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const petOwner = parseBooleanField(source.petOwner);
  const data = {
    light: source.light,
    temperature: providedNumber(source.temperature),
    humidity: source.humidity,
    area: source.area,
    water: source.water,
    experience: source.experience,
    budget: providedNumber(source.budget),
    petOwner: petOwner.value,
    notes: String(source.notes ?? '').trim(),
    photo: String(source.photo ?? '').trim() || null,
  };
  const errors = [];
  for (const [field, options] of Object.entries(ENUMS)) {
    if (!options.includes(data[field])) errors.push(`Pilihan ${field} tidak valid.`);
  }
  if (!Number.isInteger(data.temperature) || data.temperature < 10 || data.temperature > 45) {
    errors.push('Suhu ruangan harus antara 10°C dan 45°C.');
  }
  if (!Number.isInteger(data.budget) || data.budget < 10000 || data.budget > MAX_BUDGET) {
    errors.push(`Anggaran harus bilangan bulat antara 10000 dan ${MAX_BUDGET}.`);
  }
  if (!petOwner.valid) errors.push('Nilai petOwner harus true/false, 1/0, atau "true"/"false".');
  if (data.notes.length > 1000) errors.push('Catatan maksimal 1000 karakter.');
  if (data.photo && data.photo.length > MAX_PHOTO_LENGTH) {
    errors.push(`Foto maksimal ${MAX_PHOTO_LENGTH} karakter.`);
  }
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

  let consultationId;
  await withTransaction(async (connection) => {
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
  });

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
    where.push("(u.name LIKE ? ESCAPE '!' OR c.notes LIKE ? ESCAPE '!')");
    const term = `%${escapeLike(req.query.q)}%`;
    params.push(term, term);
  }
  const limit = parseLimit(req.query.limit);
  if (!limit.valid) {
    return res.status(400).json({ message: 'Limit harus bilangan bulat positif.' });
  }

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
     ORDER BY c.created_at DESC LIMIT ?`,
    [...params, limit.value]
  );
  res.json({ consultations: rows });
}));

/**
 * Handler detail konsultasi dipakai ulang oleh rute customer (/api/consultations/:id)
 * dan rute admin (/api/analytics/reports/:id). Autentikasi/otorisasi tetap
 * dilakukan oleh middleware pada masing-masing router.
 */
export async function consultationDetailHandler(req, res) {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: 'ID konsultasi tidak valid.' });
  }

  const isAdmin = req.user.role === 'admin';
  // Kepemilikan ditekan ke SQL: data/calculation konsultasi orang lain tidak pernah dimuat.
  const rows = await query(
    `SELECT ${CONSULTATION_FIELDS}, c.calculation FROM consultations c
     JOIN users u ON u.id = c.user_id
     WHERE c.id = ?${isAdmin ? '' : ' AND c.user_id = ?'}`,
    isAdmin ? [id] : [id, req.user.id]
  );
  if (!rows.length) {
    if (!isAdmin) {
      // Cek murah hanya pada jalur gagal untuk membedakan 403 (ada, bukan milik) dan 404.
      const existing = await query('SELECT id FROM consultations WHERE id = ?', [id]);
      if (existing.length) {
        return res.status(403).json({ message: 'Anda tidak memiliki akses ke konsultasi ini.' });
      }
    }
    return res.status(404).json({ message: 'Riwayat konsultasi tidak ditemukan.' });
  }
  const consultation = rows[0];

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
}

router.get('/:id', asyncHandler(consultationDetailHandler));

/**
 * Hapus satu riwayat konsultasi secara permanen. Identitas pemilik selalu
 * berasal dari JWT (req.user), bukan dari body/query. Tidak ada rute hapus
 * semua: penghapusan hanya mungkin lewat :id yang valid.
 */
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseConsultationId(req.params.id);
  if (!id) return res.status(400).json({ message: 'ID konsultasi tidak valid.' });

  const isAdmin = req.user.role === 'admin';
  const result = await withTransaction(async (connection) => {
    const [rows] = await connection.execute(
      `SELECT c.id, c.user_id AS userId, c.created_at AS createdAt, u.name AS userName, u.email AS userEmail
         FROM consultations c JOIN users u ON u.id = c.user_id
        WHERE c.id = ?${isAdmin ? '' : ' AND c.user_id = ?'} FOR UPDATE`,
      isAdmin ? [id] : [id, req.user.id]
    );
    if (!rows.length) {
      if (!isAdmin) {
        const [existing] = await connection.execute(
          'SELECT id FROM consultations WHERE id = ? FOR UPDATE',
          [id]
        );
        if (existing.length) {
          return { status: 403, message: 'Anda tidak memiliki akses untuk menghapus konsultasi ini.' };
        }
      }
      return { status: 404, message: 'Riwayat konsultasi tidak ditemukan.' };
    }

    const consultation = rows[0];
    if (await hasRecommendationCascade(connection)) {
      // FK ON DELETE CASCADE sudah menghapus rekomendasi saat consultation dihapus.
    } else {
      await connection.execute('DELETE FROM recommendations WHERE consultation_id = ?', [id]);
    }

    const [removed] = await connection.execute('DELETE FROM consultations WHERE id = ?', [id]);
    if (removed?.affectedRows === 0) {
      return { status: 404, message: 'Riwayat konsultasi tidak ditemukan.' };
    }

    const ownerName = safeText(consultation.userName, 60) || 'Pelanggan';
    const actorName = safeText(req.user.name, 60) || 'Pengguna';
    const message = safeText(
      `Hapus permanen konsultasi #${id} milik ${ownerName} (user ${consultation.userId}) oleh ${actorName} (${isAdmin ? 'admin' : 'pelanggan'} #${req.user.id})`,
      255
    );
    await connection.execute(
      'INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)',
      [req.user.id, 'consultation_delete', message]
    );

    return {
      status: 200,
      payload: {
        message: 'Riwayat konsultasi dan rekomendasi terkait berhasil dihapus permanen.',
        consultation: {
          id: consultation.id,
          userId: consultation.userId,
          userName: consultation.userName,
          createdAt: consultation.createdAt,
        },
      },
    };
  });

  if (result.status !== 200) return res.status(result.status).json({ message: result.message });
  res.json(result.payload);
}));

export default router;

import { Router } from 'express';
import { query, pool } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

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

router.get('/', asyncHandler(async (req, res) => {
  const plants = await query('SELECT id, name, slug, image, price FROM plants ORDER BY name');
  const criteria = await query('SELECT id, code, name, weight, attribute FROM criteria ORDER BY sort_order');
  const scores = await query('SELECT plant_id AS plantId, criteria_id AS criteriaId, score FROM plant_scores');

  const matrix = {};
  for (const plant of plants) matrix[plant.id] = {};
  const criteriaById = Object.fromEntries(criteria.map((item) => [item.id, item.code]));
  for (const row of scores) {
    const code = criteriaById[row.criteriaId];
    if (code) matrix[row.plantId][code] = Number(row.score);
  }
  res.json({ plants, criteria, matrix });
}));

router.put('/:plantId', asyncHandler(async (req, res) => {
  const plantId = Number(req.params.plantId);
  if (!Number.isSafeInteger(plantId) || plantId <= 0) {
    return res.status(400).json({ message: 'ID tanaman tidak valid.' });
  }

  const { scores } = req.body || {};
  if (!scores || typeof scores !== 'object' || Array.isArray(scores)) {
    return res.status(400).json({ message: 'Data skor tidak valid.' });
  }
  const plants = await query('SELECT name FROM plants WHERE id = ?', [plantId]);
  if (!plants.length) return res.status(404).json({ message: 'Tanaman tidak ditemukan.' });

  const criteria = await query('SELECT id, code FROM criteria ORDER BY sort_order');
  const values = {};
  for (const criterion of criteria) {
    const raw = Object.hasOwn(scores, criterion.code) ? scores[criterion.code] : undefined;
    const isString = typeof raw === 'string';
    const value = isString ? Number(raw.trim()) : raw;
    if (
      (!isString && typeof raw !== 'number')
      || (isString && raw.trim() === '')
      || !Number.isFinite(value)
      || value < 1
      || value > 5
    ) {
      return res.status(400).json({ message: `Skor ${criterion.code} harus bernilai 1-5.` });
    }
    values[criterion.code] = value;
  }

  await withTransaction(async (connection) => {
    for (const criterion of criteria) {
      await connection.execute(
        `INSERT INTO plant_scores (plant_id, criteria_id, score) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE score = VALUES(score)`,
        [plantId, criterion.id, values[criterion.code]]
      );
    }
    await connection.execute(
      'INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)',
      [req.user.id, 'matrix', `Admin memperbarui matriks keputusan ${plants[0].name}`]
    );
  });
  res.json({ message: `Matriks ${plants[0].name} berhasil disimpan.` });
}));

export default router;

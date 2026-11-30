import { Router } from 'express';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { consultationDetailHandler } from './consultations.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function fillTrend(rows) {
  const result = [];
  const now = new Date();
  for (let index = 5; index >= 0; index -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const found = rows.find((row) => row.month === key);
    result.push({
      month: key,
      label: `${MONTHS[date.getMonth()]} ${String(date.getFullYear()).slice(2)}`,
      total: Number(found?.total || 0),
    });
  }
  return result;
}

router.get('/summary', asyncHandler(async (req, res) => {
  const [[plants], [criteria], [customers], [consultations], [recommendations], [favorites]] = await Promise.all([
    query('SELECT COUNT(*) AS total FROM plants'),
    query('SELECT COUNT(*) AS total FROM criteria'),
    query("SELECT COUNT(*) AS total FROM users WHERE role = 'customer'"),
    query('SELECT COUNT(*) AS total FROM consultations'),
    query('SELECT COUNT(*) AS total FROM recommendations'),
    query('SELECT COUNT(*) AS total FROM favorites'),
  ]);

  const avgRows = await query('SELECT ROUND(AVG(score), 4) AS avgScore FROM recommendations WHERE rank_no = 1');
  const recentActivity = await query(
    `SELECT a.id, a.type, a.message, a.created_at AS createdAt, u.name AS userName
     FROM activity_logs a LEFT JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC LIMIT 8`
  );
  const trendRows = await query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS total
     FROM consultations GROUP BY month ORDER BY month`
  );
  const topPlants = await query(
    `SELECT p.id, p.name, p.image, COUNT(*) AS total, ROUND(AVG(r.score), 4) AS avgScore
     FROM recommendations r JOIN plants p ON p.id = r.plant_id
     WHERE r.rank_no <= 3 GROUP BY p.id, p.name, p.image
     ORDER BY total DESC, avgScore DESC LIMIT 6`
  );
  const distribution = await query(
    `SELECT p.name, COUNT(*) AS total FROM recommendations r JOIN plants p ON p.id = r.plant_id
     WHERE r.rank_no = 1 GROUP BY p.id, p.name ORDER BY total DESC LIMIT 6`
  );
  const scoreBuckets = await query(
    `SELECT
       SUM(CASE WHEN score >= 0.8 THEN 1 ELSE 0 END) AS sangatSesuai,
       SUM(CASE WHEN score >= 0.6 AND score < 0.8 THEN 1 ELSE 0 END) AS sesuai,
       SUM(CASE WHEN score >= 0.4 AND score < 0.6 THEN 1 ELSE 0 END) AS cukup,
       SUM(CASE WHEN score < 0.4 THEN 1 ELSE 0 END) AS kurang
     FROM recommendations WHERE rank_no = 1`
  );
  const recentConsultations = await query(
    `SELECT c.id, c.created_at AS createdAt, u.name AS userName,
       (SELECT p.name FROM recommendations r JOIN plants p ON p.id = r.plant_id
        WHERE r.consultation_id = c.id ORDER BY r.rank_no LIMIT 1) AS topPlant,
       (SELECT r.score FROM recommendations r WHERE r.consultation_id = c.id ORDER BY r.rank_no LIMIT 1) AS topScore
     FROM consultations c JOIN users u ON u.id = c.user_id
     ORDER BY c.created_at DESC LIMIT 5`
  );

  res.json({
    stats: {
      plants: plants.total,
      criteria: criteria.total,
      customers: customers.total,
      consultations: consultations.total,
      recommendations: recommendations.total,
      favorites: favorites.total,
      avgPreference: Number(avgRows[0].avgScore || 0),
    },
    trend: fillTrend(trendRows),
    topPlants,
    distribution,
    scoreBuckets: scoreBuckets[0],
    recentActivity,
    recentConsultations,
  });
}));

router.get('/reports', asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const where = [];
  const params = [];
  if (from) {
    where.push('c.created_at >= ?');
    params.push(`${from} 00:00:00`);
  }
  if (to) {
    where.push('c.created_at <= ?');
    params.push(`${to} 23:59:59`);
  }
  const rows = await query(
    `SELECT c.id, c.created_at AS createdAt, u.name AS userName, u.email AS userEmail,
       c.budget, c.light, c.temperature, c.humidity, c.area, c.water, c.experience,
       c.pet_owner AS petOwner, c.eligible_count AS eligibleCount, c.excluded_count AS excludedCount,
       (SELECT p.name FROM recommendations r JOIN plants p ON p.id = r.plant_id
        WHERE r.consultation_id = c.id ORDER BY r.rank_no LIMIT 1) AS topPlant,
       (SELECT r.score FROM recommendations r WHERE r.consultation_id = c.id ORDER BY r.rank_no LIMIT 1) AS topScore
     FROM consultations c JOIN users u ON u.id = c.user_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY c.created_at DESC`,
    params
  );
  res.json({ reports: rows });
}));

// Admin-only alias: memakai handler yang sama dengan detail customer sehingga
// bentuk respons dan angka snapshot tidak pernah berbeda.
router.get('/reports/:id', asyncHandler(consultationDetailHandler));

export default router;

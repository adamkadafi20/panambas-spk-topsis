import { Router } from 'express';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const PLANT_FIELDS = `p.id, p.slug, p.name, p.latin_name AS latinName, p.category, p.price, p.size,
  p.light, p.water, p.humidity, p.temp_min AS tempMin, p.temp_max AS tempMax, p.care,
  p.pet_safe AS petSafe, p.stock, p.description, p.tips, p.warning, p.image, f.created_at AS favoritedAt`;

router.get('/', asyncHandler(async (req, res) => {
  const rows = await query(
    `SELECT ${PLANT_FIELDS} FROM favorites f JOIN plants p ON p.id = f.plant_id
     WHERE f.user_id = ? ORDER BY f.created_at DESC`,
    [req.user.id]
  );
  res.json({ favorites: rows });
}));

router.post('/:plantId', asyncHandler(async (req, res) => {
  const plantId = Number(req.params.plantId);
  const plants = await query('SELECT name FROM plants WHERE id = ?', [plantId]);
  if (!plants.length) return res.status(404).json({ message: 'Tanaman tidak ditemukan.' });

  await query(
    'INSERT INTO favorites (user_id, plant_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE created_at = created_at',
    [req.user.id, plantId]
  );
  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    req.user.id, 'favorite', `${req.user.name} menambahkan ${plants[0].name} ke favorit`,
  ]);
  res.status(201).json({ message: `${plants[0].name} ditambahkan ke favorit.` });
}));

router.delete('/:plantId', asyncHandler(async (req, res) => {
  const plantId = Number(req.params.plantId);
  const plants = await query('SELECT name FROM plants WHERE id = ?', [plantId]);
  if (!plants.length) return res.status(404).json({ message: 'Tanaman tidak ditemukan.' });
  await query('DELETE FROM favorites WHERE user_id = ? AND plant_id = ?', [req.user.id, plantId]);
  res.json({ message: `${plants[0].name} dihapus dari favorit.` });
}));

export default router;

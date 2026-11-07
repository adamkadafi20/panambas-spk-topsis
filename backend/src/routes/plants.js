import { Router } from 'express';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

const PLANT_FIELDS = `id, slug, name, latin_name AS latinName, category, price, size, light, water,
  humidity, temp_min AS tempMin, temp_max AS tempMax, care, pet_safe AS petSafe, stock,
  description, tips, warning, image, created_at AS createdAt`;

const ENUMS = {
  size: ['small', 'medium', 'large'],
  light: ['low', 'medium', 'bright', 'full'],
  water: ['rare', 'weekly', 'frequent', 'daily'],
  humidity: ['low', 'medium', 'high'],
  care: ['easy', 'medium', 'hard'],
};

const slugify = (value) =>
  String(value).toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

function validate(body) {
  const errors = [];
  const data = {
    name: String(body.name || '').trim(),
    latinName: String(body.latinName || '').trim() || null,
    category: String(body.category || '').trim(),
    price: Number(body.price),
    size: body.size,
    light: body.light,
    water: body.water,
    humidity: body.humidity,
    tempMin: Number(body.tempMin),
    tempMax: Number(body.tempMax),
    care: body.care,
    petSafe: body.petSafe ? 1 : 0,
    stock: Number(body.stock),
    description: String(body.description || '').trim() || null,
    tips: String(body.tips || '').trim() || null,
    warning: String(body.warning || '').trim() || null,
    image: String(body.image || '').trim() || null,
  };

  if (data.name.length < 2) errors.push('Nama tanaman minimal 2 karakter.');
  if (!data.category) errors.push('Kategori wajib dipilih.');
  if (!Number.isFinite(data.price) || data.price <= 0) errors.push('Harga harus lebih dari 0.');
  if (!Number.isInteger(data.stock) || data.stock < 0) errors.push('Stok tidak valid.');
  if (!Number.isFinite(data.tempMin) || !Number.isFinite(data.tempMax)) errors.push('Suhu minimal dan maksimal wajib diisi.');
  if (data.tempMin >= data.tempMax) errors.push('Suhu minimal harus lebih kecil dari suhu maksimal.');
  for (const [field, options] of Object.entries(ENUMS)) {
    if (!options.includes(data[field])) errors.push(`Nilai ${field} tidak valid.`);
  }
  return { errors, data };
}

router.get('/', asyncHandler(async (req, res) => {
  const { search = '', category = '', care = '', petSafe = '', maxPrice = '', sort = 'name' } = req.query;
  const where = [];
  const params = [];
  if (search) {
    where.push('(name LIKE ? OR latin_name LIKE ? OR category LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }
  if (category) {
    where.push('category = ?');
    params.push(category);
  }
  if (care) {
    where.push('care = ?');
    params.push(care);
  }
  if (petSafe === '1') where.push('pet_safe = 1');
  if (maxPrice) {
    where.push('price <= ?');
    params.push(Number(maxPrice));
  }
  const order = {
    name: 'name ASC', priceAsc: 'price ASC', priceDesc: 'price DESC', newest: 'created_at DESC',
  }[sort] || 'name ASC';

  const rows = await query(
    `SELECT ${PLANT_FIELDS} FROM plants ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${order}`,
    params
  );
  const categories = await query('SELECT DISTINCT category FROM plants ORDER BY category');
  res.json({ plants: rows, categories: categories.map((row) => row.category) });
}));

router.get('/:identifier', asyncHandler(async (req, res) => {
  const { identifier } = req.params;
  const rows = await query(
    `SELECT ${PLANT_FIELDS} FROM plants WHERE id = ? OR slug = ? LIMIT 1`,
    [Number(identifier) || 0, identifier]
  );
  if (!rows.length) return res.status(404).json({ message: 'Tanaman tidak ditemukan.' });

  const scores = await query(
    `SELECT c.code, ps.score FROM plant_scores ps
     JOIN criteria c ON c.id = ps.criteria_id WHERE ps.plant_id = ? ORDER BY c.sort_order`,
    [rows[0].id]
  );
  res.json({ plant: rows[0], scores });
}));

router.post('/', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const { errors, data } = validate(req.body || {});
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  let slug = slugify(data.name);
  const existing = await query('SELECT id FROM plants WHERE slug = ?', [slug]);
  if (existing.length) slug = `${slug}-${Date.now().toString().slice(-5)}`;

  const result = await query(
    `INSERT INTO plants
     (slug, name, latin_name, category, price, size, light, water, humidity, temp_min, temp_max, care, pet_safe, stock, description, tips, warning, image)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [slug, data.name, data.latinName, data.category, data.price, data.size, data.light, data.water,
      data.humidity, data.tempMin, data.tempMax, data.care, data.petSafe, data.stock,
      data.description, data.tips, data.warning, data.image]
  );

  const criteria = await query('SELECT id FROM criteria');
  for (const criterion of criteria) {
    await query('INSERT INTO plant_scores (plant_id, criteria_id, score) VALUES (?, ?, 3)', [result.insertId, criterion.id]);
  }

  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    req.user.id, 'plant', `Admin menambahkan tanaman ${data.name}`,
  ]);

  const created = await query(`SELECT ${PLANT_FIELDS} FROM plants WHERE id = ?`, [result.insertId]);
  res.status(201).json({ message: 'Tanaman berhasil ditambahkan.', plant: created[0] });
}));

router.put('/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await query('SELECT id FROM plants WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ message: 'Tanaman tidak ditemukan.' });

  const { errors, data } = validate(req.body || {});
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  await query(
    `UPDATE plants SET name = ?, latin_name = ?, category = ?, price = ?, size = ?, light = ?,
     water = ?, humidity = ?, temp_min = ?, temp_max = ?, care = ?, pet_safe = ?, stock = ?,
     description = ?, tips = ?, warning = ?, image = ? WHERE id = ?`,
    [data.name, data.latinName, data.category, data.price, data.size, data.light, data.water,
      data.humidity, data.tempMin, data.tempMax, data.care, data.petSafe, data.stock,
      data.description, data.tips, data.warning, data.image, id]
  );
  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    req.user.id, 'plant', `Admin memperbarui tanaman ${data.name}`,
  ]);
  const updated = await query(`SELECT ${PLANT_FIELDS} FROM plants WHERE id = ?`, [id]);
  res.json({ message: 'Data tanaman berhasil diperbarui.', plant: updated[0] });
}));

router.delete('/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const rows = await query('SELECT name FROM plants WHERE id = ?', [id]);
  if (!rows.length) return res.status(404).json({ message: 'Tanaman tidak ditemukan.' });

  await query('DELETE FROM plants WHERE id = ?', [id]);
  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    req.user.id, 'plant', `Admin menghapus tanaman ${rows[0].name}`,
  ]);
  res.json({ message: 'Tanaman berhasil dihapus.' });
}));

export default router;

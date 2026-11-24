import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { query, pool } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

const PLANT_FIELDS = `id, slug, name, latin_name AS latinName, category, price, size, light, water,
  humidity, temp_min AS tempMin, temp_max AS tempMax, care, pet_safe AS petSafe, stock,
  description, tips, warning, image, created_at AS createdAt`;

// Batas ini mengikuti tipe kolom di schema.sql (VARCHAR/INT UNSIGNED/INT/TINYINT/TEXT).
const LIMITS = {
  slug: 120,
  name: 100,
  latinName: 120,
  category: 60,
  price: 4294967295,
  stock: 2147483647,
  temperatureMin: -128,
  temperatureMax: 127,
  image: 255,
  textBytes: 65535,
};

const ENUMS = {
  size: ['small', 'medium', 'large'],
  light: ['low', 'medium', 'bright', 'full'],
  water: ['rare', 'weekly', 'frequent', 'daily'],
  humidity: ['low', 'medium', 'high'],
  care: ['easy', 'medium', 'hard'],
};

const slugify = (value) =>
  String(value).toLowerCase().trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

function buildSlug(name) {
  const ascii = slugify(name);
  if (ascii) return ascii.slice(0, LIMITS.slug).replace(/-+$/, '');
  // Nama non-Latin tetap menghasilkan slug ASCII yang stabil dan tidak kosong.
  const hex = Buffer.from(String(name), 'utf8').toString('hex').slice(0, 24);
  return `plant-${hex || 'tanaman'}`;
}

function withSlugSuffix(base, suffix) {
  const tail = `-${suffix}`;
  const head = base.slice(0, LIMITS.slug - tail.length).replace(/-+$/, '');
  return `${head || 'plant'}${tail}`;
}

function isDuplicateKeyError(error) {
  return Boolean(error && (error.code === 'ER_DUP_ENTRY' || error.errno === 1062));
}

// Menerima boolean asli, angka 1/0, dan string "true"/"false"/"1"/"0" (kompatibilitas frontend).
// Nilainilai lain ditolak; field yang tidak dikirim tetap default false seperti perilaku lama.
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
  const petSafe = parseBooleanField(source.petSafe);
  const data = {
    name: String(source.name ?? '').trim(),
    latinName: String(source.latinName ?? '').trim() || null,
    category: String(source.category ?? '').trim(),
    price: providedNumber(source.price),
    size: source.size,
    light: source.light,
    water: source.water,
    humidity: source.humidity,
    tempMin: providedNumber(source.tempMin),
    tempMax: providedNumber(source.tempMax),
    care: source.care,
    petSafe: petSafe.value,
    stock: providedNumber(source.stock),
    description: String(source.description ?? '').trim() || null,
    tips: String(source.tips ?? '').trim() || null,
    warning: String(source.warning ?? '').trim() || null,
    image: String(source.image ?? '').trim() || null,
  };

  const errors = [];
  if (data.name.length < 2) errors.push('Nama tanaman minimal 2 karakter.');
  if (data.name.length > LIMITS.name) errors.push(`Nama tanaman maksimal ${LIMITS.name} karakter.`);
  if (data.latinName && data.latinName.length > LIMITS.latinName) {
    errors.push(`Nama latin maksimal ${LIMITS.latinName} karakter.`);
  }
  if (!data.category) errors.push('Kategori wajib dipilih.');
  if (data.category.length > LIMITS.category) errors.push(`Kategori maksimal ${LIMITS.category} karakter.`);
  if (!Number.isInteger(data.price) || data.price <= 0 || data.price > LIMITS.price) {
    errors.push('Harga harus berupa bilangan bulat antara 1 dan 4294967295.');
  }
  if (!Number.isInteger(data.stock) || data.stock < 0 || data.stock > LIMITS.stock) {
    errors.push('Stok tidak valid.');
  }
  if (!Number.isInteger(data.tempMin) || !Number.isInteger(data.tempMax)
    || data.tempMin < LIMITS.temperatureMin || data.tempMax > LIMITS.temperatureMax) {
    errors.push('Suhu minimal dan maksimal harus bilangan bulat antara -128 dan 127.');
  } else if (data.tempMin >= data.tempMax) {
    errors.push('Suhu minimal harus lebih kecil dari suhu maksimal.');
  }
  for (const [field, options] of Object.entries(ENUMS)) {
    if (!options.includes(data[field])) errors.push(`Nilai ${field} tidak valid.`);
  }
  if (!petSafe.valid) errors.push('Nilai petSafe harus true/false, 1/0, atau "true"/"false".');
  for (const field of ['description', 'tips', 'warning']) {
    if (data[field] && Buffer.byteLength(data[field], 'utf8') > LIMITS.textBytes) {
      errors.push(`${field} maksimal ${LIMITS.textBytes} byte.`);
    }
  }
  if (data.image && data.image.length > LIMITS.image) {
    errors.push(`Path gambar maksimal ${LIMITS.image} karakter.`);
  }
  return { errors, data };
}

router.get('/', asyncHandler(async (req, res) => {
  const { search = '', category = '', care = '', petSafe = '', maxPrice = '', sort = 'name' } = req.query;
  const where = [];
  const params = [];
  if (search) {
    where.push("(name LIKE ? ESCAPE '!' OR latin_name LIKE ? ESCAPE '!' OR category LIKE ? ESCAPE '!')");
    const term = `%${escapeLike(search)}%`;
    params.push(term, term, term);
  }
  if (category) {
    where.push('category = ?');
    params.push(category);
  }
  if (care) {
    if (!ENUMS.care.includes(care)) {
      return res.status(400).json({ message: 'Nilai care tidak valid.' });
    }
    where.push('care = ?');
    params.push(care);
  }
  if (petSafe !== '') {
    const parsed = parseBooleanField(petSafe);
    if (!parsed.valid) {
      return res.status(400).json({ message: 'Nilai petSafe tidak valid.' });
    }
    if (parsed.value === 1) where.push('pet_safe = 1');
  }
  if (maxPrice !== '') {
    const parsed = Number(maxPrice);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > LIMITS.price) {
      return res.status(400).json({ message: 'Harga maksimum tidak valid.' });
    }
    where.push('price <= ?');
    params.push(parsed);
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

  const baseSlug = buildSlug(data.name);
  let created;
  await withTransaction(async (connection) => {
    let result = null;
    // UNIQUE database tetap menjadi penjaga akhir; retry hanya membuat slug baru,
    // tidak pernah menghapus atau menimpa baris tanaman lain.
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const slug = attempt === 0
        ? baseSlug
        : withSlugSuffix(baseSlug, `${attempt}-${randomBytes(4).toString('hex')}`);
      try {
        [result] = await connection.execute(
          `INSERT INTO plants
           (slug, name, latin_name, category, price, size, light, water, humidity, temp_min, temp_max, care, pet_safe, stock, description, tips, warning, image)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [slug, data.name, data.latinName, data.category, data.price, data.size, data.light, data.water,
            data.humidity, data.tempMin, data.tempMax, data.care, data.petSafe, data.stock,
            data.description, data.tips, data.warning, data.image]
        );
        break;
      } catch (error) {
        if (!isDuplicateKeyError(error) || attempt === 7) throw error;
      }
    }
    if (!result) throw new Error('Gagal membuat slug tanaman yang unik.');

    const [criteria] = await connection.execute('SELECT id FROM criteria ORDER BY id');
    for (const criterion of criteria) {
      await connection.execute(
        'INSERT INTO plant_scores (plant_id, criteria_id, score) VALUES (?, ?, 3)',
        [result.insertId, criterion.id]
      );
    }

    await connection.execute('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
      req.user.id, 'plant', `Admin menambahkan tanaman ${data.name}`,
    ]);

    const [rows] = await connection.execute(
      `SELECT ${PLANT_FIELDS} FROM plants WHERE id = ?`,
      [result.insertId]
    );
    created = rows[0];
  });

  res.status(201).json({ message: 'Tanaman berhasil ditambahkan.', plant: created });
}));

router.put('/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: 'ID tanaman tidak valid.' });
  }

  const { errors, data } = validate(req.body || {});
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  const existing = await query('SELECT id FROM plants WHERE id = ?', [id]);
  if (!existing.length) return res.status(404).json({ message: 'Tanaman tidak ditemukan.' });

  let updated;
  await withTransaction(async (connection) => {
    const [result] = await connection.execute(
      `UPDATE plants SET name = ?, latin_name = ?, category = ?, price = ?, size = ?, light = ?,
       water = ?, humidity = ?, temp_min = ?, temp_max = ?, care = ?, pet_safe = ?, stock = ?,
       description = ?, tips = ?, warning = ?, image = ? WHERE id = ?`,
      [data.name, data.latinName, data.category, data.price, data.size, data.light, data.water,
        data.humidity, data.tempMin, data.tempMax, data.care, data.petSafe, data.stock,
        data.description, data.tips, data.warning, data.image, id]
    );
    if (result.affectedRows === 0) {
      const error = new Error('Tanaman tidak ditemukan.');
      error.status = 404;
      throw error;
    }
    await connection.execute('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
      req.user.id, 'plant', `Admin memperbarui tanaman ${data.name}`,
    ]);
    const [rows] = await connection.execute(`SELECT ${PLANT_FIELDS} FROM plants WHERE id = ?`, [id]);
    updated = rows[0];
  });

  res.json({ message: 'Data tanaman berhasil diperbarui.', plant: updated });
}));

router.delete('/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: 'ID tanaman tidak valid.' });
  }

  let plantName;
  await withTransaction(async (connection) => {
    const [rows] = await connection.execute('SELECT name FROM plants WHERE id = ?', [id]);
    if (!rows.length) {
      const error = new Error('Tanaman tidak ditemukan.');
      error.status = 404;
      throw error;
    }
    plantName = rows[0].name;
    // plant_scores, favorites, dan recommendations dihapus database via ON DELETE CASCADE.
    await connection.execute('DELETE FROM plants WHERE id = ?', [id]);
    await connection.execute('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
      req.user.id, 'plant', `Admin menghapus tanaman ${plantName}`,
    ]);
  });

  res.json({ message: 'Tanaman berhasil dihapus.' });
}));

export default router;

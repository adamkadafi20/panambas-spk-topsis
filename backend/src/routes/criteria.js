import { Router } from 'express';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

const FIELDS = 'id, code, name, description, weight, attribute, sort_order AS sortOrder';

async function getAll() {
  const criteria = await query(`SELECT ${FIELDS} FROM criteria ORDER BY sort_order ASC`);
  const totalWeight = Number(criteria.reduce((sum, item) => sum + Number(item.weight), 0).toFixed(2));
  return { criteria, totalWeight };
}

router.get('/', asyncHandler(async (req, res) => {
  res.json(await getAll());
}));

router.put('/weights', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const { weights } = req.body || {};
  if (!Array.isArray(weights) || !weights.length) {
    return res.status(400).json({ message: 'Data bobot tidak valid.' });
  }
  const total = weights.reduce((sum, item) => sum + Number(item.weight || 0), 0);
  if (Math.abs(total - 100) > 0.01) {
    return res.status(400).json({ message: `Total bobot harus tepat 100%. Saat ini ${total.toFixed(2)}%.` });
  }
  for (const item of weights) {
    if (!item.id || Number(item.weight) < 0 || Number(item.weight) > 100) {
      return res.status(400).json({ message: 'Setiap bobot harus berada di antara 0% dan 100%.' });
    }
    await query('UPDATE criteria SET weight = ? WHERE id = ?', [Number(item.weight), item.id]);
  }
  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    req.user.id, 'criteria', 'Admin memperbarui bobot kriteria',
  ]);
  const data = await getAll();
  res.json({ message: 'Bobot kriteria berhasil disimpan.', ...data });
}));

router.post('/', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const { name, description = '', weight = 0, attribute = 'benefit' } = req.body || {};
  if (!name || String(name).trim().length < 3) {
    return res.status(400).json({ message: 'Nama kriteria minimal 3 karakter.' });
  }
  if (!['benefit', 'cost'].includes(attribute)) {
    return res.status(400).json({ message: 'Atribut kriteria tidak valid.' });
  }
  const numericWeight = Number(weight);
  if (!Number.isFinite(numericWeight) || numericWeight < 0 || numericWeight > 100) {
    return res.status(400).json({ message: 'Bobot harus di antara 0% dan 100%.' });
  }
  const { totalWeight } = await getAll();
  if (totalWeight + numericWeight > 100.01) {
    return res.status(400).json({ message: `Total bobot akan melebihi 100%. Sisa kapasitas ${(100 - totalWeight).toFixed(2)}%.` });
  }
  const codes = await query('SELECT code FROM criteria');
  // Turunkan nomor dari kode tertinggi agar tidak bentrok setelah ada kriteria yang dihapus.
  const nextNumber = codes.reduce((max, row) => {
    const match = /^C(\d+)$/i.exec(row.code || '');
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0) + 1;
  const nextCode = `C${nextNumber}`;
  const result = await query(
    'INSERT INTO criteria (code, name, description, weight, attribute, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
    [nextCode, String(name).trim(), String(description).trim(), numericWeight, attribute, nextNumber]
  );
  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    req.user.id, 'criteria', `Admin menambahkan kriteria ${name}`,
  ]);
  const created = await query(`SELECT ${FIELDS} FROM criteria WHERE id = ?`, [result.insertId]);
  res.status(201).json({ message: 'Kriteria berhasil ditambahkan. Lengkapi bobot hingga total 100%.', criterion: created[0] });
}));

router.put('/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const rows = await query('SELECT * FROM criteria WHERE id = ?', [id]);
  if (!rows.length) return res.status(404).json({ message: 'Kriteria tidak ditemukan.' });

  const { name, description = '', weight, attribute = rows[0].attribute } = req.body || {};
  if (!name || String(name).trim().length < 3) {
    return res.status(400).json({ message: 'Nama kriteria minimal 3 karakter.' });
  }
  const numericWeight = weight === undefined ? Number(rows[0].weight) : Number(weight);
  if (!Number.isFinite(numericWeight) || numericWeight < 0 || numericWeight > 100) {
    return res.status(400).json({ message: 'Bobot harus di antara 0% dan 100%.' });
  }
  if (!['benefit', 'cost'].includes(attribute)) {
    return res.status(400).json({ message: 'Atribut kriteria tidak valid.' });
  }
  const { totalWeight } = await getAll();
  const nextTotal = totalWeight - Number(rows[0].weight) + numericWeight;
  if (nextTotal > 100.01) {
    return res.status(400).json({ message: `Total bobot akan melebihi 100%. Sisa kapasitas ${(100 - totalWeight + Number(rows[0].weight)).toFixed(2)}%.` });
  }
  await query('UPDATE criteria SET name = ?, description = ?, weight = ?, attribute = ? WHERE id = ?', [
    String(name).trim(), String(description).trim(), numericWeight, attribute, id,
  ]);
  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    req.user.id, 'criteria', `Admin memperbarui kriteria ${name}`,
  ]);
  const updated = await query(`SELECT ${FIELDS} FROM criteria WHERE id = ?`, [id]);
  res.json({ message: 'Kriteria berhasil diperbarui.', criterion: updated[0] });
}));

router.delete('/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const rows = await query('SELECT name FROM criteria WHERE id = ?', [id]);
  if (!rows.length) return res.status(404).json({ message: 'Kriteria tidak ditemukan.' });
  const count = await query('SELECT COUNT(*) AS total FROM criteria');
  if (count[0].total <= 1) {
    return res.status(400).json({ message: 'Minimal satu kriteria harus tersisa.' });
  }
  await query('DELETE FROM criteria WHERE id = ?', [id]);
  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    req.user.id, 'criteria', `Admin menghapus kriteria ${rows[0].name}`,
  ]);
  res.json({ message: 'Kriteria berhasil dihapus.' });
}));

export default router;
